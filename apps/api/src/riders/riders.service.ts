import { deviceCheckSummary } from '../device-integrity/device-check.dto.js';
import type { DeviceVerdict } from '../generated/prisma/client.js';
import { Injectable, Logger } from '@nestjs/common';
import type { Request } from 'express';
import type { z } from 'zod';
import { AgenciesService, toAgencyRef } from '../agencies/agencies.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/auth.types.js';
import { addRole } from '../auth/roles.js';
import { AppError } from '../common/errors/app-error.js';
import { pageOf } from '../common/pagination.js';
import { cameroonDate } from '../common/time.js';
import type { KycDocument, Prisma, RiderProfile } from '../generated/prisma/client.js';
import type { KycDocumentType, VehicleType } from '../generated/prisma/enums.js';
import { NotificationService } from '../notifications/notification.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MediaService, type UploadedMedia } from '../storage/media.service.js';
import {
  type AdminRiderDto,
  type AdminRiderListQuery,
  type AdminRiderPageDto,
  AdminRiderViewEnum,
  type ApplyRiderBody,
  DOCUMENT_LABELS,
  type EmergencyContactBody,
  type KycDocumentDto,
  requiredDocuments,
  brandFits,
  type ReviewDocumentBody,
  type RiderDecisionBody,
  type RiderProfileDto,
  type UploadDocumentBody,
  type VehicleBody,
  VehicleBrandEnum,
  VehicleColorEnum,
} from './riders.schemas.js';

type AgencyRow = { id: string; name: string; code: string };
type RiderWithDocuments = RiderProfile & { documents: KycDocument[]; agency: AgencyRow | null };

const AGENCY_SELECT = { select: { id: true, name: true, code: true } } as const;

const ADMIN_INCLUDE = {
  documents: true,
  agency: AGENCY_SELECT,
  user: {
    select: {
      id: true,
      phone: true,
      fullName: true,
      status: true,
      deviceVerdict: true,
      deviceCheckedAt: true,
    },
  },
} as const;

type AdminRider = RiderWithDocuments & {
  user: {
    id: string;
    phone: string;
    fullName: string | null;
    status: string;
    deviceVerdict: DeviceVerdict | null;
    deviceCheckedAt: Date | null;
  };
};

const DAY = 86_400_000;
const daysAgo = (days: number): Date => new Date(Date.now() - days * DAY);
const daysAhead = (days: number): Date => new Date(Date.now() + days * DAY);
const round1 = (value: number): number => Math.round(value * 10) / 10;

/** Livreurs d'une vue de la liste du back-office. */
function viewFilter(view: z.output<typeof AdminRiderViewEnum>): Prisma.RiderProfileWhereInput {
  switch (view) {
    case 'TO_REVIEW':
      // Candidature à traiter, ou pièce envoyée qui attend l'examen.
      return {
        OR: [{ status: 'PENDING' }, { documents: { some: { status: 'PENDING' } } }],
        NOT: { status: 'REJECTED' },
      };
    case 'ALL':
      return {};
    default:
      return { status: view };
  }
}

/** Nom (sans tenir compte des majuscules), numéro de téléphone, ou plaque déjà trouvée. */
function searchFilter(q: string, plateIds: string[]): Prisma.RiderProfileWhereInput {
  // Numéro seulement si la saisie n'est faite que de chiffres (« LT 123 » est une plaque).
  const digits = /^[+\d\s]+$/.test(q) ? q.replace(/\D/g, '') : '';
  return {
    OR: [
      { user: { fullName: { contains: q, mode: 'insensitive' } } },
      ...(plateIds.length > 0 ? [{ id: { in: plateIds } }] : []),
      ...(digits.length >= 2 ? [{ user: { phone: { contains: digits } } }] : []),
    ],
  };
}

function toDocumentDto(doc: KycDocument): z.output<typeof KycDocumentDto> {
  return {
    id: doc.id,
    type: doc.type,
    status: doc.status,
    expiresOn: doc.expiresOn ? doc.expiresOn.toISOString().slice(0, 10) : null,
    rejectionReason: doc.rejectionReason,
    createdAt: doc.createdAt.toISOString(),
    reviewedAt: doc.reviewedAt?.toISOString() ?? null,
  };
}

/** Dernière pièce envoyée pour chaque type. */
function latestByType(documents: KycDocument[]): Map<KycDocumentType, KycDocument> {
  const latest = new Map<KycDocumentType, KycDocument>();
  for (const doc of [...documents].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())) {
    if (!latest.has(doc.type)) latest.set(doc.type, doc);
  }
  return latest;
}

function isValidOn(doc: KycDocument | undefined, statuses: string[], today: string): boolean {
  if (!doc || !statuses.includes(doc.status)) return false;
  return !doc.expiresOn || doc.expiresOn.toISOString().slice(0, 10) >= today;
}

/** Groupes de pièces non couverts par une pièce aux statuts donnés et non expirée. */
export function uncoveredDocuments(
  documents: KycDocument[],
  vehicleType: VehicleType,
  statuses: string[],
  today: string,
): KycDocumentType[] {
  const latest = latestByType(documents);
  return requiredDocuments(vehicleType)
    .filter((group) => !group.some((type) => isValidOn(latest.get(type), statuses, today)))
    .map((group) => group[0] as KycDocumentType);
}

@Injectable()
export class RidersService {
  private readonly logger = new Logger(RidersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly media: MediaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationService,
    private readonly agencies: AgenciesService,
  ) {}

  private toProfileDto(rider: RiderWithDocuments): z.output<typeof RiderProfileDto> {
    const today = cameroonDate(new Date());
    return {
      id: rider.id,
      status: rider.status,
      vehicleType: rider.vehicleType,
      plateNumber: rider.plateNumber,
      vehicleBrand: VehicleBrandEnum.safeParse(rider.vehicleBrand).data ?? null,
      vehicleBrandOther: rider.vehicleBrandOther,
      vehicleColor: VehicleColorEnum.safeParse(rider.vehicleColor).data ?? null,
      cashLimit: rider.cashLimit,
      guarantorName: rider.guarantorName,
      guarantorPhone: rider.guarantorPhone,
      emergencyContact:
        rider.emergencyContactName && rider.emergencyContactPhone
          ? { name: rider.emergencyContactName, phone: rider.emergencyContactPhone }
          : null,
      approvedAt: rider.approvedAt?.toISOString() ?? null,
      suspendedReason: rider.suspendedReason,
      documents: [...latestByType(rider.documents).values()].map(toDocumentDto),
      missingDocuments: uncoveredDocuments(
        rider.documents,
        rider.vehicleType,
        ['PENDING', 'APPROVED'],
        today,
      ),
      agency: rider.agency ? { name: rider.agency.name } : null,
    };
  }

  /** Le contact d'urgence doit pouvoir être joint à la place du livreur, pas le livreur. */
  private checkEmergencyContact(actor: AuthUser, phone: string): void {
    if (phone === actor.phone) throw AppError.unprocessable('EMERGENCY_CONTACT_IS_SELF');
  }

  /** Ajout, changement (contact donné) ou retrait (null) du contact d'urgence. */
  async setEmergencyContact(
    actor: AuthUser,
    contact: z.output<typeof EmergencyContactBody> | null,
    request: Request,
  ): Promise<z.output<typeof RiderProfileDto>> {
    if (contact) this.checkEmergencyContact(actor, contact.phone);
    const before = await this.load({ userId: actor.id });
    const rider = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.riderProfile.update({
        where: { id: before.id },
        data: {
          emergencyContactName: contact?.name ?? null,
          emergencyContactPhone: contact?.phone ?? null,
        },
        include: { documents: true, agency: AGENCY_SELECT },
      });
      await this.audit.record(
        {
          actor,
          action: 'rider.emergency_contact_changed',
          entityType: 'rider_profile',
          entityId: before.id,
          before: { emergencyContactName: before.emergencyContactName },
          after: { emergencyContactName: updated.emergencyContactName },
          request,
        },
        tx,
      );
      return updated;
    });
    return this.toProfileDto(rider);
  }

  /** Marque, couleur et plaque du véhicule, montrées à l'expéditeur pour reconnaître le livreur. */
  async setVehicle(
    actor: AuthUser,
    body: z.output<typeof VehicleBody>,
    request: Request,
  ): Promise<z.output<typeof RiderProfileDto>> {
    const before = await this.load({ userId: actor.id });
    const vehicleType = body.type ?? before.vehicleType;
    if (!brandFits(vehicleType, body.brand)) {
      throw AppError.unprocessable('VEHICLE_BRAND_MISMATCH');
    }
    const rider = await this.prisma.$transaction(async (tx) => {
      // Nouveau type : les pièces de ce véhicule (permis B, visite technique) sont demandées
      // avant de reprendre les courses (blocage DOCUMENT_… au passage en ligne).
      const updated = await tx.riderProfile.update({
        where: { id: before.id },
        data: {
          vehicleType,
          vehicleBrand: body.brand,
          vehicleBrandOther: body.brandOther ?? null,
          vehicleColor: body.color,
          ...(body.plateNumber === undefined ? {} : { plateNumber: body.plateNumber }),
        },
        include: { documents: true, agency: AGENCY_SELECT },
      });
      await this.audit.record(
        {
          actor,
          action: 'rider.vehicle_changed',
          entityType: 'rider_profile',
          entityId: before.id,
          before: {
            vehicleType: before.vehicleType,
            vehicleBrand: before.vehicleBrand,
            vehicleBrandOther: before.vehicleBrandOther,
            vehicleColor: before.vehicleColor,
            plateNumber: before.plateNumber,
          },
          after: {
            vehicleType: updated.vehicleType,
            vehicleBrand: updated.vehicleBrand,
            vehicleBrandOther: updated.vehicleBrandOther,
            vehicleColor: updated.vehicleColor,
            plateNumber: updated.plateNumber,
          },
          request,
        },
        tx,
      );
      return updated;
    });
    return this.toProfileDto(rider);
  }

  /** Photo du profil (R10) : dernière photo du visage validée du livreur lui-même. */
  async ownPhoto(userId: string): Promise<{ buffer: Buffer; mimeType: string }> {
    const photo = await this.prisma.kycDocument.findFirst({
      where: { rider: { userId }, type: 'SELFIE', status: 'APPROVED' },
      orderBy: { createdAt: 'desc' },
    });
    if (!photo) throw AppError.notFound('MEDIA_NOT_FOUND');
    return this.media.read(photo.storageKey);
  }

  private async load(where: { id: string } | { userId: string }): Promise<RiderWithDocuments> {
    const rider = await this.prisma.riderProfile.findUnique({
      where,
      include: { documents: true, agency: AGENCY_SELECT },
    });
    if (!rider) throw AppError.notFound('RIDER_NOT_FOUND');
    return rider;
  }

  /** Candidature livreur (A3) : le profil reste en attente jusqu'à validation. */
  async apply(
    actor: AuthUser,
    body: z.output<typeof ApplyRiderBody>,
    request: Request,
  ): Promise<z.output<typeof RiderProfileDto>> {
    const existing = await this.prisma.riderProfile.findUnique({ where: { userId: actor.id } });
    if (existing) throw AppError.conflict('RIDER_ALREADY_APPLIED');
    if (body.emergencyContact) this.checkEmergencyContact(actor, body.emergencyContact.phone);
    // Code d'agence vérifié avant toute création (erreur comptée, blocage après 5).
    const agency = body.agencyCode
      ? await this.agencies.findByCode(actor.id, body.agencyCode)
      : null;

    const rider = await this.prisma.$transaction(async (tx) => {
      const created = await tx.riderProfile.create({
        data: {
          userId: actor.id,
          vehicleType: body.vehicleType,
          plateNumber: body.plateNumber ?? null,
          vehicleBrand: body.vehicleBrand ?? null,
          vehicleBrandOther: body.vehicleBrandOther ?? null,
          vehicleColor: body.vehicleColor ?? null,
          guarantorName: body.guarantorName,
          guarantorPhone: body.guarantorPhone,
          emergencyContactName: body.emergencyContact?.name ?? null,
          emergencyContactPhone: body.emergencyContact?.phone ?? null,
          agencyId: agency?.id ?? null,
        },
        include: { documents: true, agency: AGENCY_SELECT },
      });
      // Rôle ajouté aux rôles en base : ceux de la session sont filtrés (rôles de l'équipe
      // sans second facteur) et ne doivent jamais remplacer les rôles du compte.
      await addRole(tx, actor.id, 'RIDER');
      await this.audit.record(
        {
          actor,
          action: 'rider.applied',
          entityType: 'rider_profile',
          entityId: created.id,
          after: created,
          request,
        },
        tx,
      );
      return created;
    });
    // L'agence est prévenue : elle doit reconnaître (ou non) ce livreur (H11-4).
    if (agency) {
      const user = await this.prisma.user.findUnique({
        where: { id: actor.id },
        select: { fullName: true },
      });
      await this.agencies.toManager(agency, 'AGENCY_RIDER_WAITING', {
        rider: user?.fullName ?? 'sans nom',
        url: this.agencies.portalUrl(),
      });
    }
    return this.toProfileDto(rider);
  }

  async myProfile(userId: string): Promise<z.output<typeof RiderProfileDto>> {
    return this.toProfileDto(await this.load({ userId }));
  }

  async uploadDocument(
    actor: AuthUser,
    body: z.output<typeof UploadDocumentBody>,
    file: UploadedMedia,
  ): Promise<z.output<typeof KycDocumentDto>> {
    const rider = await this.prisma.riderProfile.findUnique({ where: { userId: actor.id } });
    if (!rider) throw AppError.notFound('RIDER_NOT_FOUND');
    if (rider.status === 'REJECTED') throw AppError.forbidden();

    const stored = await this.media.store(actor.id, 'KYC_DOCUMENT', file);
    const doc = await this.prisma.kycDocument.create({
      data: {
        riderId: rider.id,
        type: body.type,
        storageKey: stored.key,
        expiresOn: body.expiresOn ? new Date(`${body.expiresOn}T00:00:00Z`) : null,
      },
    });
    return toDocumentDto(doc);
  }

  // --- Back-office (H3) -------------------------------------------------------------

  /** Livreurs d'une vue, recherche par nom, numéro ou plaque ; nombre par vue pour le menu. */
  async list(
    query: z.output<typeof AdminRiderListQuery>,
  ): Promise<z.output<typeof AdminRiderPageDto>> {
    const view = query.status ?? query.view;
    const rows = await this.prisma.riderProfile.findMany({
      where: {
        AND: [
          viewFilter(view),
          query.q ? searchFilter(query.q, await this.idsByPlate(query.q)) : {},
          query.cursor ? { id: { lt: query.cursor } } : {},
        ],
      },
      orderBy: { id: 'desc' },
      take: query.limit + 1,
      include: ADMIN_INCLUDE,
    });
    const page = pageOf(rows, query.limit);
    const delivered = await this.deliveredSince(
      page.items.map((rider) => rider.id),
      daysAgo(30),
    );
    // Une requête après l'autre : le pool reste disponible pour les autres écrans.
    const counts = {} as Record<z.output<typeof AdminRiderViewEnum>, number>;
    for (const name of AdminRiderViewEnum.options) {
      counts[name] = await this.prisma.riderProfile.count({ where: viewFilter(name) });
    }
    return {
      items: page.items.map((rider) => this.toAdminDto(rider, delivered.get(rider.id) ?? 0)),
      nextCursor: page.nextCursor,
      counts,
    };
  }

  async get(riderId: string): Promise<z.output<typeof AdminRiderDto>> {
    const rider = await this.prisma.riderProfile.findUnique({
      where: { id: riderId },
      include: ADMIN_INCLUDE,
    });
    if (!rider) throw AppError.notFound('RIDER_NOT_FOUND');
    const delivered = await this.deliveredSince([rider.id], daysAgo(30));
    return this.toAdminDto(rider, delivered.get(rider.id) ?? 0);
  }

  /** Plaque saisie avec ou sans espaces (« LT123 » trouve « LT 123 AB »). */
  private async idsByPlate(q: string): Promise<string[]> {
    const needle = q
      .replace(/\s+/g, '')
      .toUpperCase()
      .replace(/[\\%_]/g, '\\$&');
    if (needle.length < 2) return [];
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM rider_profiles
      WHERE replace(upper(plate_number), ' ', '') LIKE ${`%${needle}%`}
      LIMIT 200`;
    return rows.map((row) => row.id);
  }

  /** Courses livrées depuis une date, par livreur. */
  private async deliveredSince(riderIds: string[], since: Date): Promise<Map<string, number>> {
    if (riderIds.length === 0) return new Map();
    const groups = await this.prisma.order.groupBy({
      by: ['riderId'],
      where: { riderId: { in: riderIds }, status: 'DELIVERED', deliveredAt: { gte: since } },
      _count: { _all: true },
    });
    return new Map(groups.map((group) => [group.riderId ?? '', group._count._all]));
  }

  private toAdminDto(
    rider: AdminRider,
    deliveredLast30Days: number,
  ): z.output<typeof AdminRiderDto> {
    const today = cameroonDate(new Date());
    const soon = cameroonDate(daysAhead(30));
    const latest = [...latestByType(rider.documents).values()];
    return {
      ...this.toProfileDto(rider),
      agency: toAgencyRef(rider.agency),
      agencyVouchedAt: rider.agencyVouchedAt?.toISOString() ?? null,
      user: {
        id: rider.user.id,
        phone: rider.user.phone,
        fullName: rider.user.fullName,
        closed: rider.user.status === 'DELETED',
        device: deviceCheckSummary(rider.user),
      },
      createdAt: rider.createdAt.toISOString(),
      documentHistory: [...rider.documents]
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .map(toDocumentDto),
      pendingDocuments: latest.filter((doc) => doc.status === 'PENDING').length,
      expiringSoon: latest
        .filter((doc) => doc.status === 'APPROVED' && doc.expiresOn)
        .map((doc) => ({
          type: doc.type,
          expiresOn: (doc.expiresOn as Date).toISOString().slice(0, 10),
        }))
        .filter((doc) => doc.expiresOn >= today && doc.expiresOn <= soon)
        .sort((a, b) => a.expiresOn.localeCompare(b.expiresOn)),
      rating: {
        average: rider.ratingCount > 0 ? round1(rider.ratingSum / rider.ratingCount) : null,
        count: rider.ratingCount,
      },
      deliveredLast30Days,
      cashSuspendedAt: rider.cashSuspendedAt?.toISOString() ?? null,
    };
  }

  /** Contenu déchiffré d'une pièce. Chaque consultation est tracée. */
  async documentFile(
    actor: AuthUser,
    documentId: string,
    request: Request,
  ): Promise<{ buffer: Buffer; mimeType: string }> {
    const doc = await this.prisma.kycDocument.findUnique({ where: { id: documentId } });
    if (!doc) throw AppError.notFound('KYC_DOCUMENT_NOT_FOUND');
    await this.audit.record({
      actor,
      action: 'kyc_document.viewed',
      entityType: 'kyc_document',
      entityId: doc.id,
      request,
    });
    return this.media.read(doc.storageKey);
  }

  async reviewDocument(
    actor: AuthUser,
    documentId: string,
    body: z.output<typeof ReviewDocumentBody>,
    request: Request,
  ): Promise<z.output<typeof KycDocumentDto>> {
    const reviewed = await this.prisma.$transaction(async (tx) => {
      const before = await tx.kycDocument.findUnique({ where: { id: documentId } });
      if (!before) throw AppError.notFound('KYC_DOCUMENT_NOT_FOUND');
      const { count } = await tx.kycDocument.updateMany({
        where: { id: documentId, status: 'PENDING' },
        data: {
          status: body.decision,
          reviewedById: actor.id,
          reviewedAt: new Date(),
          rejectionReason: body.decision === 'REJECTED' ? (body.rejectionReason ?? null) : null,
          ...(body.expiresOn ? { expiresOn: new Date(`${body.expiresOn}T00:00:00Z`) } : {}),
        },
      });
      if (count !== 1) throw AppError.conflict('KYC_DOCUMENT_ALREADY_REVIEWED');
      const after = await tx.kycDocument.findUniqueOrThrow({ where: { id: documentId } });
      await this.audit.record(
        {
          actor,
          action: `kyc_document.${body.decision.toLowerCase()}`,
          entityType: 'kyc_document',
          entityId: documentId,
          before,
          after,
          request,
        },
        tx,
      );
      return after;
    });
    if (reviewed.status === 'REJECTED') await this.notifyRejected(reviewed);
    return toDocumentDto(reviewed);
  }

  /**
   * Pièce refusée : le livreur est prévenu avec le motif, pour la renvoyer depuis son
   * profil. Un échec d'envoi n'annule pas la décision.
   */
  private async notifyRejected(doc: KycDocument): Promise<void> {
    try {
      const rider = await this.prisma.riderProfile.findUniqueOrThrow({
        where: { id: doc.riderId },
        select: { userId: true },
      });
      const label = DOCUMENT_LABELS[doc.type];
      await this.notifications.toUser(rider.userId, {
        template: 'RIDER_DOCUMENT_REJECTED',
        params: {
          documentFr: label.fr,
          documentEn: label.en,
          reason: (doc.rejectionReason ?? '').trim().replace(/[.\s]+$/, ''),
        },
        data: { type: 'kyc.document_rejected', documentType: doc.type },
      });
    } catch (error) {
      this.logger.warn(`Pièce ${doc.id} refusée, livreur non prévenu : ${String(error)}`);
    }
  }

  /**
   * Agence du livreur corrigée par l'équipe Tara (H11-1) : le livreur ne la change jamais
   * lui-même. Journalisée.
   */
  async setAgency(
    actor: AuthUser,
    riderId: string,
    agencyId: string | null,
    request: Request,
  ): Promise<z.output<typeof AdminRiderDto>> {
    const before = await this.load({ id: riderId });
    await this.agencies.activeForAssignment(agencyId, 'rider', before.agencyId);
    await this.prisma.$transaction(async (tx) => {
      // Nouvelle agence : elle doit reconnaître le livreur à son tour (H11-4).
      const changed = agencyId !== before.agencyId;
      await tx.riderProfile.update({
        where: { id: riderId },
        data: changed
          ? { agencyId, agencyVouchedAt: null, agencyVouchedByPhone: null }
          : { agencyId },
      });
      await this.audit.record(
        {
          actor,
          action: 'rider.agency_changed',
          entityType: 'rider_profile',
          entityId: riderId,
          before: { agencyId: before.agencyId },
          after: { agencyId },
          request,
        },
        tx,
      );
    });
    return this.get(riderId);
  }

  /** Décision sur le livreur : validation, refus, suspension ou réactivation (H3). */
  async decide(
    actor: AuthUser,
    riderId: string,
    body: z.output<typeof RiderDecisionBody>,
    request: Request,
  ): Promise<z.output<typeof AdminRiderDto>> {
    const rider = await this.load({ id: riderId });
    const allowed: Record<typeof body.decision, string[]> = {
      APPROVE: ['PENDING'],
      REJECT: ['PENDING'],
      SUSPEND: ['ACTIVE'],
      REACTIVATE: ['SUSPENDED'],
    };
    if (!allowed[body.decision].includes(rider.status)) {
      throw AppError.conflict('RIDER_DECISION_INVALID', { status: rider.status });
    }
    // Livreur d'agence : l'agence le reconnaît d'abord, Tara confirme ensuite (H11-4).
    if (body.decision === 'APPROVE' && rider.agencyId && !rider.agencyVouchedAt) {
      throw AppError.unprocessable('RIDER_AGENCY_NOT_VOUCHED');
    }
    if (body.decision === 'APPROVE' || body.decision === 'REACTIVATE') {
      const missing = uncoveredDocuments(
        rider.documents,
        rider.vehicleType,
        ['APPROVED'],
        cameroonDate(new Date()),
      );
      if (missing.length > 0) {
        throw AppError.unprocessable(
          'RIDER_DOCUMENTS_INCOMPLETE',
          { missing: missing.join(', ') },
          { missing },
        );
      }
    }

    const now = new Date();
    const data =
      body.decision === 'APPROVE'
        ? { status: 'ACTIVE' as const, approvedAt: now, approvedById: actor.id }
        : body.decision === 'REJECT'
          ? { status: 'REJECTED' as const }
          : body.decision === 'SUSPEND'
            ? { status: 'SUSPENDED' as const, suspendedReason: body.reason ?? null }
            : { status: 'ACTIVE' as const, suspendedReason: null };

    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.riderProfile.updateMany({
        where: { id: riderId, status: rider.status },
        data,
      });
      if (count !== 1) throw AppError.conflict('RIDER_DECISION_INVALID', { status: rider.status });
      await this.audit.record(
        {
          actor,
          action: `rider.${body.decision.toLowerCase()}`,
          entityType: 'rider_profile',
          entityId: riderId,
          before: { status: rider.status },
          after: { ...data, reason: body.reason ?? null },
          request,
        },
        tx,
      );
    });
    return this.get(riderId);
  }
}
