import { Injectable, Logger } from '@nestjs/common';
import type { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import { AppError } from '../common/errors/app-error.js';
import { maskPhone } from '../common/phone.js';
import type { Agency, RiderProfile } from '../generated/prisma/client.js';
import { NotificationService } from '../notifications/notification.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MediaService } from '../storage/media.service.js';
import type { AgencyRiderDto, AgencyRiderStateEnum } from './agencies.schemas.js';

type RiderState = z.output<typeof AgencyRiderStateEnum>;

/** Où en est le livreur, vu par son agence. */
export function agencyRiderState(
  rider: Pick<RiderProfile, 'status' | 'agencyVouchedAt'>,
): RiderState {
  if (rider.status === 'PENDING') return rider.agencyVouchedAt ? 'WAITING_TARA' : 'TO_CONFIRM';
  return rider.status;
}

/** Photo du visage montrée à l'agence : la dernière déposée, sauf refusée. */
const PHOTO_WHERE = { type: 'SELFIE', status: { not: 'REJECTED' } } as const;

/** Version du texte d'attestation affiché sur /agence (textes de l'avocat, 2026-12.5). */
export const ATTESTATION_VERSION = '2026-12.5';
/** Début de cette version : le 21/12/2026 à 0 h, heure de Douala. */
export const ATTESTATION_SINCE = new Date('2026-12-20T23:00:00Z');

/** Date de l'attestation de l'agence si elle porte sur le texte en vigueur, sinon null. */
export function currentAttestation(agency: Pick<Agency, 'ridersAttestedAt'>): Date | null {
  const at = agency.ridersAttestedAt;
  return at && at >= ATTESTATION_SINCE ? at : null;
}

/**
 * « Mes livreurs » de l'espace agence (H11-4, décision du 09/12) : l'agence voit les livreurs
 * qui ont tapé son code et **les reconnaît d'abord** (« pièces et véhicule vus », attestation
 * datée) ; Tara ne les valide qu'ensuite. Un livreur qu'elle ne reconnaît pas est rendu à
 * Tara (son inscription continue sans agence). Elle ne voit jamais les pièces du livreur.
 */
@Injectable()
export class AgencyRidersService {
  private readonly logger = new Logger(AgencyRidersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationService,
    private readonly media: MediaService,
  ) {}

  async list(agency: Agency): Promise<{ items: z.output<typeof AgencyRiderDto>[] }> {
    const riders = await this.prisma.riderProfile.findMany({
      where: { agencyId: agency.id },
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { fullName: true, phone: true } },
        documents: { where: PHOTO_WHERE, select: { id: true }, take: 1 },
      },
    });
    const order: Record<RiderState, number> = {
      TO_CONFIRM: 0,
      WAITING_TARA: 1,
      ACTIVE: 2,
      SUSPENDED: 3,
      REJECTED: 4,
    };
    return {
      items: riders
        .map((rider) => ({
          id: rider.id,
          fullName: rider.user.fullName,
          phone: rider.user.phone,
          hasPhoto: rider.documents.length > 0,
          vehicleType: rider.vehicleType,
          vehicleBrand: rider.vehicleBrand,
          vehicleBrandOther: rider.vehicleBrandOther,
          vehicleColor: rider.vehicleColor,
          plateNumber: rider.plateNumber,
          state: agencyRiderState(rider),
          vouchedAt: rider.agencyVouchedAt?.toISOString() ?? null,
          createdAt: rider.createdAt.toISOString(),
        }))
        .sort((a, b) => order[a.state] - order[b.state]),
    };
  }

  /** Photo du visage d'un livreur de l'agence, pour le reconnaître. */
  async photo(agency: Agency, riderId: string): Promise<{ buffer: Buffer; mimeType: string }> {
    const doc = await this.prisma.kycDocument.findFirst({
      where: { ...PHOTO_WHERE, rider: { id: riderId, agencyId: agency.id } },
      orderBy: { createdAt: 'desc' },
    });
    if (!doc) throw AppError.notFound('MEDIA_NOT_FOUND');
    return this.media.read(doc.storageKey);
  }

  /**
   * Attestation générale, datée, une fois par version du texte : « je vérifie les pièces de mes
   * livreurs » et, depuis la version 2026-12.5 de l'avocat, « j'assume seule la responsabilité
   * de mes livreurs, de leurs colis et du règlement de tout litige ». Une attestation plus
   * ancienne ne compte plus : l'agence atteste de nouveau.
   */
  async attest(agency: Agency, phone: string): Promise<void> {
    if (currentAttestation(agency)) return;
    const at = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.agency.update({ where: { id: agency.id }, data: { ridersAttestedAt: at } });
      await this.audit.record(
        {
          actor: null,
          action: 'agency.riders_attested',
          entityType: 'agency',
          entityId: agency.id,
          after: {
            ridersAttestedAt: at.toISOString(),
            text: ATTESTATION_VERSION,
            phone: maskPhone(phone),
          },
        },
        tx,
      );
    });
  }

  /** « C'est mon livreur » : pièces et véhicule vus. Tara peut ensuite le valider. */
  async vouch(agency: Agency, phone: string, riderId: string): Promise<void> {
    this.assertOpen(agency);
    if (!currentAttestation(agency)) throw AppError.unprocessable('AGENCY_ATTESTATION_REQUIRED');
    const rider = await this.riderOf(agency, riderId);
    if (rider.agencyVouchedAt) throw AppError.conflict('AGENCY_RIDER_ALREADY_VOUCHED');
    const at = new Date();
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.riderProfile.updateMany({
        where: { id: rider.id, agencyId: agency.id, agencyVouchedAt: null },
        data: { agencyVouchedAt: at, agencyVouchedByPhone: phone },
      });
      if (count !== 1) throw AppError.conflict('AGENCY_RIDER_ALREADY_VOUCHED');
      await this.audit.record(
        {
          actor: null,
          action: 'rider.agency_vouched',
          entityType: 'rider_profile',
          entityId: rider.id,
          // Attestation datée : ce que l'agence a déclaré, et par quel numéro.
          after: {
            agencyId: agency.id,
            vouchedAt: at.toISOString(),
            statement: 'pieces_et_vehicule_vus',
            phone: maskPhone(phone),
          },
        },
        tx,
      );
    });
    try {
      await this.notifications.toOps('OPS_AGENCY_RIDER_VOUCHED', { agency: agency.name });
    } catch (error) {
      this.logger.warn(`Équipe non prévenue (livreur ${rider.id}) : ${String(error)}`);
    }
  }

  /**
   * « Je ne le connais pas » : le livreur quitte l'agence et redevient livreur de Tara, avec
   * un SMS. Un livreur déjà validé par Tara le reste ; il ne reçoit plus les courses de
   * l'agence et n'est plus payé par elle.
   */
  async disown(agency: Agency, phone: string, riderId: string): Promise<void> {
    const rider = await this.riderOf(agency, riderId);
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.riderProfile.updateMany({
        where: { id: rider.id, agencyId: agency.id },
        data: { agencyId: null, agencyVouchedAt: null, agencyVouchedByPhone: null },
      });
      if (count !== 1) throw AppError.notFound('AGENCY_RIDER_NOT_FOUND');
      await this.audit.record(
        {
          actor: null,
          action: 'rider.agency_disowned',
          entityType: 'rider_profile',
          entityId: rider.id,
          before: { agencyId: agency.id, vouchedAt: rider.agencyVouchedAt?.toISOString() ?? null },
          after: { agencyId: null, phone: maskPhone(phone) },
        },
        tx,
      );
    });
    try {
      await this.notifications.toPhone({
        phone: rider.user.phone,
        template: 'RIDER_AGENCY_DISOWNED',
        locale: 'fr',
        params: { agency: agency.name },
        smsOnly: true,
      });
    } catch (error) {
      this.logger.warn(`Livreur ${rider.id} non prévenu : ${String(error)}`);
    }
  }

  private assertOpen(agency: Agency): void {
    if (agency.status === 'SUSPENDED') throw AppError.conflict('AGENCY_SUSPENDED');
  }

  private async riderOf(agency: Agency, riderId: string) {
    const rider = await this.prisma.riderProfile.findFirst({
      where: { id: riderId, agencyId: agency.id },
      include: { user: { select: { phone: true } } },
    });
    if (!rider) throw AppError.notFound('AGENCY_RIDER_NOT_FOUND');
    return rider;
  }
}
