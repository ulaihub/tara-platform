import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Request } from 'express';
import type { Redis } from 'ioredis';
import type { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/auth.types.js';
import { AppError } from '../common/errors/app-error.js';
import type { SmsTemplate } from '../common/i18n/sms-templates.js';
import { addDays, shortDate } from '../common/time.js';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import {
  Prisma,
  type Agency,
  type AgencyDocument,
  type AgencySettings,
} from '../generated/prisma/client.js';
import { NotificationService } from '../notifications/notification.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { REDIS } from '../redis/redis.constants.js';
import { MediaService, type UploadedMedia } from '../storage/media.service.js';
import { newAgencyCode, normalizeAgencyCode } from './agency-code.js';
import {
  AGENCY_DOCUMENT_LABELS,
  LEVEL_1_REQUIREMENTS,
  LEVEL_2_REQUIREMENTS,
  missingRequirements,
  PAPERS_DAYS,
  PAPERS_REQUIREMENTS,
} from './agency-documents.js';
import type {
  AgencyDetailDto,
  AgencyDocumentDto,
  AgencyDto,
  AgencyListDto,
  AgencyLookupDto,
  AgencyRefDto,
  AgencyRequirementDto,
  AgencySettingsDto,
  CreateAgencyBody,
  ReviewAgencyDocumentBody,
  UpdateAgencyBody,
  UpdateAgencySettingsBody,
  UploadAgencyDocumentBody,
} from './agencies.schemas.js';

/** Erreurs de code tolérées avant le blocage, et durée du blocage (plan validé le 09/12). */
export const MAX_AGENCY_CODE_FAILURES = 5;
const LOCK_SECONDS = 3600;

/** Clé Redis des erreurs de code d'un compte. */
export const agencyCodeFailuresKey = (userId: string): string => `agency-code-failures:${userId}`;

/** États où le code de l'agence inscrit des livreurs (niveaux 1 et 2). */
const OPEN_STATUSES = ['STARTER', 'VERIFIED'] as const;

/** Champs modifiables, pour le journal (avant et après). */
const pick = (agency: Agency) => ({
  name: agency.name,
  taraShareBps: agency.taraShareBps,
  status: agency.status,
  managerName: agency.managerName,
  managerPhone: agency.managerPhone,
  customerPhone: agency.customerPhone,
  rccm: agency.rccm,
  niu: agency.niu,
  address: agency.address,
});

export function toAgencyRef(agency: Pick<Agency, 'id' | 'name' | 'code'> | null) {
  return agency ? { id: agency.id, name: agency.name, code: agency.code } : null;
}

type DocState = Pick<AgencyDocument, 'type' | 'status' | 'createdAt'>;

/**
 * Mode restreint (H11-1b) : niveau 1, délai des papiers dépassé et RCCM ou NIU pas encore
 * validés. Calculé à chaque lecture : les papiers validés débloquent tout aussitôt.
 */
export function isRestricted(
  agency: Pick<Agency, 'status' | 'papersDueAt'>,
  docs: DocState[],
  now = new Date(),
): boolean {
  return (
    agency.status === 'STARTER' &&
    agency.papersDueAt !== null &&
    agency.papersDueAt <= now &&
    missingRequirements(PAPERS_REQUIREMENTS, docs).length > 0
  );
}

/** Exigences des deux niveaux, remplies ou non. */
export function requirementsOf(docs: DocState[]): z.output<typeof AgencyRequirementDto>[] {
  const rows = [
    ...LEVEL_1_REQUIREMENTS.map((types) => ({ types, level: 1 as const })),
    ...LEVEL_2_REQUIREMENTS.map((types) => ({ types, level: 2 as const })),
  ];
  return rows.map(({ types, level }) => ({
    types,
    level,
    label: types.map((type) => AGENCY_DOCUMENT_LABELS[type]).join(' ou '),
    met: missingRequirements([types], docs).length === 0,
  }));
}

const DOCUMENT_INCLUDE = {
  uploadedBy: { select: { fullName: true } },
  reviewedBy: { select: { fullName: true } },
} as const;

type DocumentWithNames = AgencyDocument & {
  uploadedBy: { fullName: string | null } | null;
  reviewedBy: { fullName: string | null } | null;
};

export function toAgencyDocumentDto(doc: DocumentWithNames): z.output<typeof AgencyDocumentDto> {
  return {
    id: doc.id,
    type: doc.type,
    label: AGENCY_DOCUMENT_LABELS[doc.type],
    status: doc.status,
    expiresOn: doc.expiresOn?.toISOString().slice(0, 10) ?? null,
    uploadedBy: doc.uploadedById ? (doc.uploadedBy?.fullName ?? 'Équipe Tara') : null,
    reviewedBy: doc.reviewedById ? (doc.reviewedBy?.fullName ?? 'Équipe Tara') : null,
    reviewedAt: doc.reviewedAt?.toISOString() ?? null,
    rejectionReason: doc.rejectionReason,
    createdAt: doc.createdAt.toISOString(),
  };
}

/**
 * Agences partenaires (H11-1, H11-1b) : création et réglages par l'équipe Tara, pièces et
 * niveaux (en attente, démarrage encadré, vérifiée), code d'inscription et limites du niveau 1.
 */
@Injectable()
export class AgenciesService {
  private readonly logger = new Logger(AgenciesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly media: MediaService,
    private readonly notifications: NotificationService,
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Adresse de la page « Devenir agence partenaire », donnée dans les SMS. */
  portalUrl(): string {
    return `${this.env.PUBLIC_WEB_URL.replace(/\/$/, '')}/agence`;
  }

  async list(): Promise<z.output<typeof AgencyListDto>> {
    const agencies = await this.prisma.agency.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: { select: { riders: true, merchants: true } },
        documents: { select: { type: true, status: true, createdAt: true } },
      },
    });
    return {
      items: agencies.map((agency) => this.toDto(agency, agency._count, agency.documents)),
    };
  }

  async detail(id: string): Promise<z.output<typeof AgencyDetailDto>> {
    const agency = await this.prisma.agency.findUnique({
      where: { id },
      include: {
        _count: { select: { riders: true, merchants: true } },
        documents: { include: DOCUMENT_INCLUDE, orderBy: { createdAt: 'desc' } },
        levelChangedBy: { select: { fullName: true } },
      },
    });
    if (!agency) throw AppError.notFound('AGENCY_NOT_FOUND');
    return {
      ...this.toDto(agency, agency._count, agency.documents),
      documents: agency.documents.map(toAgencyDocumentDto),
      requirements: requirementsOf(agency.documents),
      extendedAt: agency.extendedAt?.toISOString() ?? null,
      extensionReason: agency.extensionReason,
      verifiedAt: agency.verifiedAt?.toISOString() ?? null,
      levelChangedAt: agency.levelChangedAt?.toISOString() ?? null,
      levelChangedBy: agency.levelChangedById
        ? (agency.levelChangedBy?.fullName ?? 'Équipe Tara')
        : null,
    };
  }

  /** Nouvelle agence « en attente » ; un code déjà pris (rare) : on en tire un autre. */
  async createAgency(
    data: Omit<Prisma.AgencyUncheckedCreateInput, 'code'>,
    audit: (tx: Prisma.TransactionClient, created: Agency) => Promise<void>,
  ): Promise<Agency> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.prisma.$transaction(async (tx) => {
          const created = await tx.agency.create({ data: { ...data, code: newAgencyCode() } });
          await audit(tx, created);
          return created;
        });
      } catch (error) {
        const taken =
          error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
        if (!taken || attempt >= 5) throw error;
      }
    }
  }

  async create(
    actor: AuthUser,
    body: z.output<typeof CreateAgencyBody>,
    request: Request,
  ): Promise<z.output<typeof AgencyDto>> {
    const agency = await this.createAgency(
      {
        name: body.name,
        taraShareBps: body.taraShareBps,
        managerName: body.managerName,
        managerPhone: body.managerPhone,
        customerPhone: body.customerPhone ?? null,
        rccm: body.rccm ?? null,
        niu: body.niu ?? null,
        address: body.address ?? null,
      },
      (tx, created) =>
        this.audit.record(
          {
            actor,
            action: 'agency.created',
            entityType: 'agency',
            entityId: created.id,
            after: created,
            request,
          },
          tx,
        ),
    );
    return this.toDto(agency, { riders: 0, merchants: 0 }, []);
  }

  /**
   * Fiche, part de Tara ou suspension. Suspendue : ses livreurs et ses boutiques passent
   * chez Tara (conditions de Tara), décision du 09/12 ; le nombre est gardé au journal.
   */
  async update(
    actor: AuthUser,
    id: string,
    body: z.output<typeof UpdateAgencyBody>,
    request: Request,
  ): Promise<z.output<typeof AgencyDto>> {
    const before = await this.prisma.agency.findUnique({ where: { id } });
    if (!before) throw AppError.notFound('AGENCY_NOT_FOUND');
    const suspending = body.status === 'SUSPENDED' && before.status !== 'SUSPENDED';
    const after = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.agency.update({ where: { id }, data: body });
      let released: { riders: number; merchants: number } | undefined;
      if (suspending) {
        const riders = await tx.riderProfile.updateMany({
          where: { agencyId: id },
          data: { agencyId: null },
        });
        const merchants = await tx.merchantProfile.updateMany({
          where: { agencyId: id },
          data: { agencyId: null },
        });
        released = { riders: riders.count, merchants: merchants.count };
      }
      await this.audit.record(
        {
          actor,
          action: suspending ? 'agency.suspended' : 'agency.updated',
          entityType: 'agency',
          entityId: id,
          before: pick(before),
          after: { ...pick(updated), ...(released ? { releasedToTara: released } : {}) },
          request,
        },
        tx,
      );
      return updated;
    });
    return this.toDto(after, await this.counts(id), await this.docStates(id));
  }

  /**
   * Passage de niveau par un administrateur, pièces du niveau validées. Niveau 1 : départ
   * des 30 jours du RCCM et du NIU (sauf s'ils sont déjà validés), code envoyé par SMS au
   * responsable. Date et administrateur gardés (fiche et journal d'audit).
   */
  async setLevel(
    actor: AuthUser,
    id: string,
    level: 'STARTER' | 'VERIFIED',
    request: Request,
  ): Promise<z.output<typeof AgencyDetailDto>> {
    const before = await this.prisma.agency.findUnique({ where: { id } });
    if (!before) throw AppError.notFound('AGENCY_NOT_FOUND');
    if (before.status === level || (level === 'STARTER' && before.status === 'VERIFIED')) {
      throw AppError.conflict('AGENCY_LEVEL_UNCHANGED');
    }
    const docs = await this.docStates(id);
    const missing = missingRequirements(
      level === 'STARTER'
        ? LEVEL_1_REQUIREMENTS
        : [...LEVEL_1_REQUIREMENTS, ...LEVEL_2_REQUIREMENTS],
      docs,
    );
    if (missing.length > 0) {
      throw AppError.conflict('AGENCY_DOCUMENTS_MISSING', { documents: missing.join(', ') });
    }

    const now = new Date();
    const papersDone = missingRequirements(PAPERS_REQUIREMENTS, docs).length === 0;
    const data: Prisma.AgencyUncheckedUpdateInput =
      level === 'STARTER'
        ? {
            status: 'STARTER',
            starterAt: now,
            papersDueAt: papersDone ? null : addDays(now, PAPERS_DAYS),
            papersAlertStage: 0,
            extendedAt: null,
            extensionReason: null,
          }
        : { status: 'VERIFIED', verifiedAt: now, papersDueAt: null };
    const after = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.agency.update({
        where: { id },
        data: { ...data, levelChangedById: actor.id, levelChangedAt: now },
      });
      await this.audit.record(
        {
          actor,
          action: 'agency.level_changed',
          entityType: 'agency',
          entityId: id,
          before: { status: before.status },
          after: { status: updated.status, papersDueAt: updated.papersDueAt },
          request,
        },
        tx,
      );
      return updated;
    });

    await this.toManager(
      after,
      level === 'STARTER' ? 'AGENCY_STARTER' : 'AGENCY_VERIFIED',
      level === 'STARTER'
        ? {
            code: after.code,
            due: after.papersDueAt ? shortDate(after.papersDueAt) : '-',
          }
        : {},
    );
    return this.detail(id);
  }

  /** Prolongation unique de 30 jours du délai des papiers, avec motif (journal). */
  async extend(
    actor: AuthUser,
    id: string,
    reason: string,
    request: Request,
  ): Promise<z.output<typeof AgencyDetailDto>> {
    const before = await this.prisma.agency.findUnique({ where: { id } });
    if (!before) throw AppError.notFound('AGENCY_NOT_FOUND');
    if (before.status !== 'STARTER' || !before.papersDueAt) {
      throw AppError.conflict('AGENCY_EXTENSION_NOT_APPLICABLE');
    }
    if (before.extendedAt) throw AppError.conflict('AGENCY_EXTENSION_USED');
    const now = new Date();
    // Prolongée depuis la date limite, ou depuis aujourd'hui si elle est déjà passée.
    const from = before.papersDueAt > now ? before.papersDueAt : now;
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.agency.update({
        where: { id },
        data: {
          papersDueAt: addDays(from, PAPERS_DAYS),
          papersAlertStage: 0,
          extendedAt: now,
          extensionReason: reason,
        },
      });
      await this.audit.record(
        {
          actor,
          action: 'agency.papers_extended',
          entityType: 'agency',
          entityId: id,
          before: { papersDueAt: before.papersDueAt },
          after: { papersDueAt: updated.papersDueAt, reason },
          request,
        },
        tx,
      );
    });
    return this.detail(id);
  }

  // --- Pièces -------------------------------------------------------------------------

  /** Pièce déposée par l'agence (uploadedById null) ou par l'équipe à sa place. */
  async addDocument(
    agencyId: string,
    body: z.output<typeof UploadAgencyDocumentBody>,
    file: UploadedMedia,
    uploadedById: string | null,
  ): Promise<z.output<typeof AgencyDocumentDto>> {
    const stored = await this.media.store(null, 'AGENCY_DOCUMENT', file);
    const doc = await this.prisma.agencyDocument.create({
      data: {
        agencyId,
        type: body.type,
        storageKey: stored.key,
        expiresOn: body.expiresOn ? new Date(`${body.expiresOn}T00:00:00Z`) : null,
        uploadedById,
      },
      include: DOCUMENT_INCLUDE,
    });
    return toAgencyDocumentDto(doc);
  }

  async uploadByTeam(
    actor: AuthUser,
    agencyId: string,
    body: z.output<typeof UploadAgencyDocumentBody>,
    file: UploadedMedia,
    request: Request,
  ): Promise<z.output<typeof AgencyDocumentDto>> {
    const agency = await this.prisma.agency.findUnique({ where: { id: agencyId } });
    if (!agency) throw AppError.notFound('AGENCY_NOT_FOUND');
    const doc = await this.addDocument(agencyId, body, file, actor.id);
    await this.audit.record({
      actor,
      action: 'agency_document.uploaded',
      entityType: 'agency_document',
      entityId: doc.id,
      after: { agencyId, type: doc.type, byTeam: true },
      request,
    });
    return doc;
  }

  /** Contenu déchiffré d'une pièce. Chaque consultation est tracée. */
  async documentFile(
    actor: AuthUser,
    documentId: string,
    request: Request,
  ): Promise<{ buffer: Buffer; mimeType: string }> {
    const doc = await this.prisma.agencyDocument.findUnique({ where: { id: documentId } });
    if (!doc) throw AppError.notFound('AGENCY_DOCUMENT_NOT_FOUND');
    await this.audit.record({
      actor,
      action: 'agency_document.viewed',
      entityType: 'agency_document',
      entityId: doc.id,
      request,
    });
    return this.media.read(doc.storageKey);
  }

  async reviewDocument(
    actor: AuthUser,
    documentId: string,
    body: z.output<typeof ReviewAgencyDocumentBody>,
    request: Request,
  ): Promise<z.output<typeof AgencyDocumentDto>> {
    const reviewed = await this.prisma.$transaction(async (tx) => {
      const before = await tx.agencyDocument.findUnique({ where: { id: documentId } });
      if (!before) throw AppError.notFound('AGENCY_DOCUMENT_NOT_FOUND');
      const { count } = await tx.agencyDocument.updateMany({
        where: { id: documentId, status: 'PENDING' },
        data: {
          status: body.decision,
          reviewedById: actor.id,
          reviewedAt: new Date(),
          rejectionReason: body.decision === 'REJECTED' ? (body.rejectionReason ?? null) : null,
          ...(body.expiresOn ? { expiresOn: new Date(`${body.expiresOn}T00:00:00Z`) } : {}),
        },
      });
      if (count !== 1) throw AppError.conflict('AGENCY_DOCUMENT_ALREADY_REVIEWED');
      const after = await tx.agencyDocument.findUniqueOrThrow({
        where: { id: documentId },
        include: { ...DOCUMENT_INCLUDE, agency: true },
      });
      await this.audit.record(
        {
          actor,
          action: `agency_document.${body.decision.toLowerCase()}`,
          entityType: 'agency_document',
          entityId: documentId,
          before: { status: before.status },
          after: { status: after.status, rejectionReason: after.rejectionReason },
          request,
        },
        tx,
      );
      return after;
    });
    if (reviewed.status === 'REJECTED') {
      await this.toManager(reviewed.agency, 'AGENCY_DOCUMENT_REJECTED', {
        document: AGENCY_DOCUMENT_LABELS[reviewed.type],
        reason: (reviewed.rejectionReason ?? '').replace(/[.\s]+$/, ''),
        url: this.portalUrl(),
      });
    }
    return toAgencyDocumentDto(reviewed);
  }

  // --- Réglages du niveau 1 -----------------------------------------------------------

  async settings(): Promise<AgencySettings> {
    return this.prisma.agencySettings.upsert({ where: { id: 1 }, create: {}, update: {} });
  }

  async exists(agencyId: string): Promise<boolean> {
    return (await this.prisma.agency.count({ where: { id: agencyId } })) > 0;
  }

  async getSettings(): Promise<z.output<typeof AgencySettingsDto>> {
    return pickSettings(await this.settings());
  }

  async updateSettings(
    actor: AuthUser,
    body: z.output<typeof UpdateAgencySettingsBody>,
    request: Request,
  ): Promise<z.output<typeof AgencySettingsDto>> {
    const before = await this.settings();
    const after = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.agencySettings.update({ where: { id: 1 }, data: body });
      await this.audit.record(
        {
          actor,
          action: 'agency.settings_updated',
          entityType: 'agency_settings',
          entityId: '1',
          before: pickSettings(before),
          after: pickSettings(updated),
          request,
        },
        tx,
      );
      return updated;
    });
    return pickSettings(after);
  }

  // --- Code d'agence et rattachements -------------------------------------------------

  /**
   * Agence d'un code tapé par le livreur (inscription). Code inconnu, agence en attente ou
   * suspendue : même refus, compté ; après 5 erreurs, plus aucun essai pendant une heure.
   * Agence au niveau 1 pleine ou en mode restreint : refus non compté (AGENCY_FULL).
   */
  async findByCode(userId: string, typed: string): Promise<Agency> {
    const key = agencyCodeFailuresKey(userId);
    const failures = Number((await this.redis.get(key)) ?? 0);
    if (failures >= MAX_AGENCY_CODE_FAILURES) {
      const ttl = await this.redis.ttl(key);
      throw AppError.tooMany('AGENCY_CODE_LOCKED', {
        minutes: Math.max(1, Math.ceil((ttl > 0 ? ttl : LOCK_SECONDS) / 60)),
      });
    }
    const code = normalizeAgencyCode(typed);
    const agency = code
      ? await this.prisma.agency.findFirst({
          where: { code, status: { in: [...OPEN_STATUSES] } },
        })
      : null;
    if (agency) {
      await this.assertCanAdd(agency, 'rider');
      return agency;
    }
    const count = await this.redis.incr(key);
    if (count === 1) await this.redis.expire(key, LOCK_SECONDS);
    throw new AppError('AGENCY_CODE_UNKNOWN', 404, {
      remaining: Math.max(0, MAX_AGENCY_CODE_FAILURES - count),
    });
  }

  async lookup(userId: string, typed: string): Promise<z.output<typeof AgencyLookupDto>> {
    const agency = await this.findByCode(userId, typed);
    return { code: agency.code, name: agency.name };
  }

  /**
   * Limites du démarrage encadré (validées le 09/12, réglables) : 5 livreurs et 10
   * boutiques au plus, aucun ajout en mode restreint. Niveau 2 : sans limite.
   */
  async assertCanAdd(agency: Agency, kind: 'rider' | 'merchant'): Promise<void> {
    if (agency.status === 'SUSPENDED') throw AppError.conflict('AGENCY_SUSPENDED');
    if (agency.status === 'PENDING') throw AppError.conflict('AGENCY_NOT_ACTIVE');
    if (agency.status === 'VERIFIED') return;
    if (isRestricted(agency, await this.docStates(agency.id))) {
      throw AppError.conflict('AGENCY_FULL');
    }
    const settings = await this.settings();
    const [count, max] =
      kind === 'rider'
        ? [
            await this.prisma.riderProfile.count({ where: { agencyId: agency.id } }),
            settings.starterMaxRiders,
          ]
        : [
            await this.prisma.merchantProfile.count({ where: { agencyId: agency.id } }),
            settings.starterMaxMerchants,
          ];
    if (count >= max) throw AppError.conflict('AGENCY_FULL');
  }

  /**
   * Agence choisie par l'équipe pour un rattachement : elle doit être validée (niveau 1 ou
   * 2) et pouvoir accueillir un livreur ou une boutique de plus. Inchangée : rien à vérifier.
   */
  async activeForAssignment(
    agencyId: string | null,
    kind: 'rider' | 'merchant',
    currentAgencyId: string | null = null,
  ): Promise<z.output<typeof AgencyRefDto> | null> {
    if (agencyId === null) return null;
    const agency = await this.prisma.agency.findUnique({ where: { id: agencyId } });
    if (!agency) throw AppError.notFound('AGENCY_NOT_FOUND');
    if (agencyId !== currentAgencyId) await this.assertCanAdd(agency, kind);
    return toAgencyRef(agency);
  }

  /** Rattache (ou détache) une boutique : réservé à l'administrateur, journalisé. */
  async setMerchantAgency(
    actor: AuthUser,
    merchantId: string,
    agencyId: string | null,
    request: Request,
  ): Promise<void> {
    const before = await this.prisma.merchantProfile.findUnique({ where: { id: merchantId } });
    if (!before) throw AppError.notFound('MERCHANT_NOT_FOUND');
    await this.activeForAssignment(agencyId, 'merchant', before.agencyId);
    await this.prisma.$transaction(async (tx) => {
      await tx.merchantProfile.update({ where: { id: merchantId }, data: { agencyId } });
      await this.audit.record(
        {
          actor,
          action: 'merchant.agency_changed',
          entityType: 'merchant_profile',
          entityId: merchantId,
          before: { agencyId: before.agencyId },
          after: { agencyId },
          request,
        },
        tx,
      );
    });
  }

  /** SMS au responsable de l'agence ; un échec d'envoi n'annule rien. */
  async toManager(
    agency: Pick<Agency, 'id' | 'name' | 'managerPhone'>,
    template: SmsTemplate,
    params: Record<string, string>,
  ): Promise<void> {
    try {
      await this.notifications.toPhone({
        phone: agency.managerPhone,
        template,
        locale: 'fr',
        params: { agency: agency.name, ...params },
        smsOnly: true,
      });
    } catch (error) {
      this.logger.warn(`SMS ${template} non envoyé à l'agence ${agency.id} : ${String(error)}`);
    }
  }

  async docStates(agencyId: string): Promise<DocState[]> {
    return this.prisma.agencyDocument.findMany({
      where: { agencyId },
      select: { type: true, status: true, createdAt: true },
    });
  }

  private async counts(id: string): Promise<{ riders: number; merchants: number }> {
    const [riders, merchants] = [
      await this.prisma.riderProfile.count({ where: { agencyId: id } }),
      await this.prisma.merchantProfile.count({ where: { agencyId: id } }),
    ];
    return { riders, merchants };
  }

  private toDto(
    agency: Agency,
    counts: { riders: number; merchants: number },
    docs: DocState[],
  ): z.output<typeof AgencyDto> {
    return {
      id: agency.id,
      name: agency.name,
      code: agency.code,
      taraShareBps: agency.taraShareBps,
      status: agency.status,
      managerName: agency.managerName,
      managerPhone: agency.managerPhone,
      customerPhone: agency.customerPhone,
      rccm: agency.rccm,
      niu: agency.niu,
      address: agency.address,
      riders: counts.riders,
      merchants: counts.merchants,
      selfRegistered: agency.selfRegistered,
      starterAt: agency.starterAt?.toISOString() ?? null,
      papersDueAt: agency.papersDueAt?.toISOString() ?? null,
      restricted: isRestricted(agency, docs),
      pendingDocuments: docs.filter((doc) => doc.status === 'PENDING').length,
      createdAt: agency.createdAt.toISOString(),
    };
  }
}

function pickSettings(settings: AgencySettings): z.output<typeof AgencySettingsDto> {
  return {
    starterMaxRiders: settings.starterMaxRiders,
    starterMaxMerchants: settings.starterMaxMerchants,
    starterDailyCashLimit: settings.starterDailyCashLimit,
    starterWithdrawalsPerWeek: settings.starterWithdrawalsPerWeek,
    smsFeePerOrder: settings.smsFeePerOrder,
  };
}
