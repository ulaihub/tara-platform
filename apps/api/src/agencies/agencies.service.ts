import { Inject, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import type { Redis } from 'ioredis';
import type { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/auth.types.js';
import { AppError } from '../common/errors/app-error.js';
import { Prisma, type Agency } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { REDIS } from '../redis/redis.constants.js';
import { newAgencyCode, normalizeAgencyCode } from './agency-code.js';
import type {
  AgencyDto,
  AgencyListDto,
  AgencyLookupDto,
  AgencyRefDto,
  CreateAgencyBody,
  UpdateAgencyBody,
} from './agencies.schemas.js';

/** Erreurs de code tolérées avant le blocage, et durée du blocage (plan validé le 09/12). */
export const MAX_AGENCY_CODE_FAILURES = 5;
const LOCK_SECONDS = 3600;

/** Clé Redis des erreurs de code d'un compte. */
export const agencyCodeFailuresKey = (userId: string): string => `agency-code-failures:${userId}`;

/** Champs modifiables, pour le journal (avant et après). */
const pick = (agency: Agency) => ({
  name: agency.name,
  taraShareBps: agency.taraShareBps,
  status: agency.status,
  managerName: agency.managerName,
  managerPhone: agency.managerPhone,
  rccm: agency.rccm,
  niu: agency.niu,
  address: agency.address,
});

export function toAgencyRef(agency: Pick<Agency, 'id' | 'name' | 'code'> | null) {
  return agency ? { id: agency.id, name: agency.name, code: agency.code } : null;
}

/** Agences partenaires (H11-1) : création et réglages par l'équipe Tara, code d'inscription. */
@Injectable()
export class AgenciesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  async list(): Promise<z.output<typeof AgencyListDto>> {
    const agencies = await this.prisma.agency.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { riders: true, merchants: true } } },
    });
    return { items: agencies.map((agency) => this.toDto(agency, agency._count)) };
  }

  async create(
    actor: AuthUser,
    body: z.output<typeof CreateAgencyBody>,
    request: Request,
  ): Promise<z.output<typeof AgencyDto>> {
    // Un code déjà pris (rare) : on en tire un autre.
    for (let attempt = 0; ; attempt++) {
      try {
        const agency = await this.prisma.$transaction(async (tx) => {
          const created = await tx.agency.create({
            data: {
              name: body.name,
              taraShareBps: body.taraShareBps,
              managerName: body.managerName,
              managerPhone: body.managerPhone,
              rccm: body.rccm ?? null,
              niu: body.niu ?? null,
              address: body.address ?? null,
              code: newAgencyCode(),
            },
          });
          await this.audit.record(
            {
              actor,
              action: 'agency.created',
              entityType: 'agency',
              entityId: created.id,
              after: created,
              request,
            },
            tx,
          );
          return created;
        });
        return this.toDto(agency, { riders: 0, merchants: 0 });
      } catch (error) {
        const taken =
          error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
        if (!taken || attempt >= 5) throw error;
      }
    }
  }

  async update(
    actor: AuthUser,
    id: string,
    body: z.output<typeof UpdateAgencyBody>,
    request: Request,
  ): Promise<z.output<typeof AgencyDto>> {
    const before = await this.prisma.agency.findUnique({ where: { id } });
    if (!before) throw AppError.notFound('AGENCY_NOT_FOUND');
    const after = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.agency.update({ where: { id }, data: body });
      await this.audit.record(
        {
          actor,
          action: 'agency.updated',
          entityType: 'agency',
          entityId: id,
          before: pick(before),
          after: pick(updated),
          request,
        },
        tx,
      );
      return updated;
    });
    return this.toDto(after, await this.counts(id));
  }

  /**
   * Agence d'un code tapé par le livreur (inscription). Code inconnu ou agence suspendue :
   * même refus, compté ; après 5 erreurs, plus aucun essai pendant une heure.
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
      ? await this.prisma.agency.findFirst({ where: { code, status: 'ACTIVE' } })
      : null;
    if (agency) return agency;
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

  /** Agence choisie par l'équipe pour un rattachement : elle doit exister et être active. */
  async activeForAssignment(
    agencyId: string | null,
  ): Promise<z.output<typeof AgencyRefDto> | null> {
    if (agencyId === null) return null;
    const agency = await this.prisma.agency.findUnique({ where: { id: agencyId } });
    if (!agency) throw AppError.notFound('AGENCY_NOT_FOUND');
    if (agency.status !== 'ACTIVE') throw AppError.conflict('AGENCY_SUSPENDED');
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
    await this.activeForAssignment(agencyId);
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
  ): z.output<typeof AgencyDto> {
    return {
      id: agency.id,
      name: agency.name,
      code: agency.code,
      taraShareBps: agency.taraShareBps,
      status: agency.status,
      managerName: agency.managerName,
      managerPhone: agency.managerPhone,
      rccm: agency.rccm,
      niu: agency.niu,
      address: agency.address,
      riders: counts.riders,
      merchants: counts.merchants,
      createdAt: agency.createdAt.toISOString(),
    };
  }
}
