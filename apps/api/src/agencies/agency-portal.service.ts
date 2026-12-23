import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Redis } from 'ioredis';
import type { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import { OtpService } from '../auth/otp.service.js';
import { AppError } from '../common/errors/app-error.js';
import { randomToken, sha256 } from '../common/crypto.js';
import { maskPhone } from '../common/phone.js';
import { NotificationService } from '../notifications/notification.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { REDIS } from '../redis/redis.constants.js';
import type { UploadedMedia } from '../storage/media.service.js';
import {
  AgenciesService,
  isRestricted,
  requirementsOf,
  toAgencyDocumentDto,
} from './agencies.service.js';
import { currentAttestation } from './agency-riders.service.js';
import type { OtpChallengeDto } from '../auth/auth.schemas.js';
import type {
  AgencyDocumentDto,
  PortalAgencyDto,
  PortalRegisterBody,
  PortalSessionDto,
  UploadAgencyDocumentBody,
} from './agencies.schemas.js';

/** Durée d'une session de la page « Devenir agence partenaire ». */
export const PORTAL_SESSION_SECONDS = 2 * 3600;
/** Pièces en attente de vérification au plus, par agence (contre les envois en masse). */
export const MAX_PENDING_DOCUMENTS = 20;

const sessionKey = (token: string): string => `agency-portal:${sha256(token)}`;

/**
 * Page « Devenir agence partenaire » (H11-1b) : le responsable confirme son numéro par un
 * code SMS, inscrit son agence (« en attente ») et dépose ses pièces, chiffrées ; l'équipe
 * Tara les vérifie. Aucun compte de l'app : une session courte, gardée dans Redis.
 */
@Injectable()
export class AgencyPortalService {
  private readonly logger = new Logger(AgencyPortalService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly otp: OtpService,
    private readonly audit: AuditService,
    private readonly agencies: AgenciesService,
    private readonly notifications: NotificationService,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  requestCode(phone: string, ip: string | undefined): Promise<z.output<typeof OtpChallengeDto>> {
    return this.otp.request(phone, 'fr', ip, 'AGENCY_PORTAL', { channel: 'SMS' });
  }

  async openSession(challengeId: string, code: string): Promise<z.output<typeof PortalSessionDto>> {
    const phone = await this.otp.consume(challengeId, code, 'AGENCY_PORTAL');
    const token = randomToken(32);
    await this.redis.set(sessionKey(token), phone, 'EX', PORTAL_SESSION_SECONDS);
    return {
      token,
      expiresAt: new Date(Date.now() + PORTAL_SESSION_SECONDS * 1000).toISOString(),
    };
  }

  /** Numéro confirmé d'une session ; expirée ou inconnue : 401. */
  async phoneOf(token: string | undefined): Promise<string> {
    const phone =
      token && /^[A-Za-z0-9_-]{20,100}$/.test(token)
        ? await this.redis.get(sessionKey(token))
        : null;
    if (!phone) throw AppError.unauthorized('AGENCY_PORTAL_SESSION_EXPIRED');
    return phone;
  }

  async closeSession(token: string | undefined): Promise<void> {
    if (token) await this.redis.del(sessionKey(token));
  }

  async view(phone: string): Promise<z.output<typeof PortalAgencyDto>> {
    const agency = await this.agencyOf(phone);
    if (!agency) return { phone, agency: null };
    const documents = await this.prisma.agencyDocument.findMany({
      where: { agencyId: agency.id },
      orderBy: { createdAt: 'desc' },
      include: {
        uploadedBy: { select: { fullName: true } },
        reviewedBy: { select: { fullName: true } },
      },
    });
    const open = agency.status === 'STARTER' || agency.status === 'VERIFIED';
    return {
      phone,
      agency: {
        name: agency.name,
        status: agency.status,
        code: open ? agency.code : null,
        papersDueAt: agency.papersDueAt?.toISOString() ?? null,
        restricted: isRestricted(agency, documents),
        // Ni le nom de l'équipe ni qui a déposé : seulement l'état de chaque pièce.
        documents: documents.map((doc) => {
          const dto = toAgencyDocumentDto(doc);
          return {
            id: dto.id,
            type: dto.type,
            label: dto.label,
            status: dto.status,
            expiresOn: dto.expiresOn,
            rejectionReason: dto.rejectionReason,
            createdAt: dto.createdAt,
          };
        }),
        requirements: requirementsOf(documents),
        ridersAttestedAt: currentAttestation(agency)?.toISOString() ?? null,
        customerPhone: agency.customerPhone,
      },
    };
  }

  /** Inscription : une agence par numéro, « en attente » ; l'équipe est prévenue par SMS. */
  async register(
    phone: string,
    body: z.output<typeof PortalRegisterBody>,
    ip: string | undefined,
  ): Promise<z.output<typeof PortalAgencyDto>> {
    if (await this.agencyOf(phone)) throw AppError.conflict('AGENCY_ALREADY_REGISTERED');
    const agency = await this.agencies.createAgency(
      {
        name: body.name,
        managerName: body.managerName,
        managerPhone: phone,
        address: body.address,
        rccm: body.rccm ?? null,
        niu: body.niu ?? null,
        selfRegistered: true,
      },
      (tx, created) =>
        this.audit.record(
          {
            actor: null,
            action: 'agency.self_registered',
            entityType: 'agency',
            entityId: created.id,
            // Information sur les données lue et acceptée (case cochée), avec l'adresse IP.
            after: { ...created, noticeAccepted: true, ip: ip ?? null },
          },
          tx,
        ),
    );
    try {
      await this.notifications.toOps('OPS_AGENCY_REGISTERED', { agency: agency.name });
    } catch (error) {
      this.logger.warn(`Équipe non prévenue de l'agence ${agency.id} : ${String(error)}`);
    }
    this.logger.log(`Agence inscrite par ${maskPhone(phone)} : ${agency.id}`);
    return this.view(phone);
  }

  async upload(
    phone: string,
    body: z.output<typeof UploadAgencyDocumentBody>,
    file: UploadedMedia,
  ): Promise<z.output<typeof AgencyDocumentDto>> {
    const agency = await this.agencyOf(phone);
    if (!agency) throw AppError.notFound('AGENCY_NOT_FOUND');
    if (agency.status === 'SUSPENDED') throw AppError.conflict('AGENCY_SUSPENDED');
    const pending = await this.prisma.agencyDocument.count({
      where: { agencyId: agency.id, status: 'PENDING' },
    });
    if (pending >= MAX_PENDING_DOCUMENTS) throw AppError.tooMany('AGENCY_TOO_MANY_DOCUMENTS');
    const doc = await this.agencies.addDocument(agency.id, body, file, null);
    await this.audit.record({
      actor: null,
      action: 'agency_document.uploaded',
      entityType: 'agency_document',
      entityId: doc.id,
      after: { agencyId: agency.id, type: doc.type, byTeam: false },
    });
    return doc;
  }

  /** Numéro du service client, choisi par l'agence et montré aux destinataires ; null : retiré. */
  async setCustomerPhone(phone: string, customerPhone: string | null): Promise<void> {
    const agency = await this.requireAgency(phone);
    if (agency.status === 'SUSPENDED') throw AppError.conflict('AGENCY_SUSPENDED');
    await this.prisma.$transaction(async (tx) => {
      await tx.agency.update({ where: { id: agency.id }, data: { customerPhone } });
      await this.audit.record(
        {
          actor: null,
          action: 'agency.customer_phone_changed',
          entityType: 'agency',
          entityId: agency.id,
          before: { customerPhone: agency.customerPhone },
          after: { customerPhone, byManager: true },
        },
        tx,
      );
    });
  }

  /** Agence du responsable connecté ; aucune : 404. */
  async requireAgency(phone: string) {
    const agency = await this.agencyOf(phone);
    if (!agency) throw AppError.notFound('AGENCY_NOT_FOUND');
    return agency;
  }

  private agencyOf(phone: string) {
    return this.prisma.agency.findFirst({
      where: { managerPhone: phone },
      orderBy: { createdAt: 'desc' },
    });
  }
}
