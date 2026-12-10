import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import { OtpService } from '../auth/otp.service.js';
import { AppError } from '../common/errors/app-error.js';
import { CAMEROON_TIME_ZONE } from '../common/time.js';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { toPayoutDto } from '../finance/finance.controller.js';
import { AgencyWalletService } from '../finance/agency-wallet.service.js';
import type { Agency } from '../generated/prisma/client.js';
import type { MobileMoneyOperator } from '../generated/prisma/enums.js';
import { MAX_PIN_FAILURES, tooSimplePin } from '../pin/pin.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { isRestricted } from './agencies.service.js';
import type { AgencyAccountDto } from './agencies.schemas.js';

const scryptAsync = promisify(scrypt) as (
  password: Buffer,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>;
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

const lockedError = (until: Date): AppError =>
  new AppError('AGENCY_PIN_LOCKED', HttpStatus.FORBIDDEN, {
    until: until.toLocaleTimeString('fr-FR', {
      timeZone: CAMEROON_TIME_ZONE,
      hour: '2-digit',
      minute: '2-digit',
    }),
  });

/** Blocage du code PIN de l'agence après 5 erreurs (décision du 09/12). */
export const AGENCY_PIN_LOCK_MINUTES = 30;

/**
 * Compte d'une agence vu par son responsable (H11-2) : code PIN, recharge, numéro de retrait,
 * retraits. Le PIN est demandé pour retirer et pour changer le numéro ; 5 erreurs le bloquent
 * 30 minutes. Au niveau 1, un retrait par semaine ; en mode restreint, retraits gelés
 * (l'argent reste sur le compte).
 */
@Injectable()
export class AgencyAccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly wallet: AgencyWalletService,
    private readonly otp: OtpService,
    private readonly audit: AuditService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  // --- Code PIN -----------------------------------------------------------------------------

  private async derive(agencyId: string, pin: string, salt: Buffer): Promise<Buffer> {
    const peppered = createHmac('sha256', this.env.CODE_HASH_SECRET)
      .update(`agency-pin:${agencyId}:${pin}`)
      .digest();
    return scryptAsync(peppered, salt, 32, SCRYPT);
  }

  private async hash(agencyId: string, pin: string): Promise<string> {
    const salt = randomBytes(16);
    const derived = await this.derive(agencyId, pin, salt);
    return `s1$${salt.toString('base64')}$${derived.toString('base64')}`;
  }

  private async matches(agencyId: string, pin: string, stored: string): Promise<boolean> {
    const [version, salt, expected] = stored.split('$');
    if (version !== 's1' || !salt || !expected) return false;
    const derived = await this.derive(agencyId, pin, Buffer.from(salt, 'base64'));
    const wanted = Buffer.from(expected, 'base64');
    return derived.length === wanted.length && timingSafeEqual(derived, wanted);
  }

  /** Contrôle le code PIN ; une erreur compte un essai, la cinquième bloque 30 minutes. */
  async assertPin(agency: Agency, pin: string | undefined, now = new Date()): Promise<void> {
    if (!agency.pinHash) throw AppError.forbidden('PIN_NOT_SET');
    if (agency.pinLockedUntil && agency.pinLockedUntil > now) {
      throw lockedError(agency.pinLockedUntil);
    }
    if (!pin) throw AppError.forbidden('PIN_REQUIRED');
    if (await this.matches(agency.id, pin, agency.pinHash)) {
      if (agency.pinFailedAttempts > 0 || agency.pinLockedUntil) {
        await this.prisma.agency.update({
          where: { id: agency.id },
          data: { pinFailedAttempts: 0, pinLockedUntil: null },
        });
      }
      return;
    }
    // Après un blocage terminé, on repart de zéro ; l'erreur est comptée en une écriture.
    const updated = await this.prisma.agency.update({
      where: { id: agency.id },
      data: agency.pinLockedUntil
        ? { pinFailedAttempts: 1, pinLockedUntil: null }
        : { pinFailedAttempts: { increment: 1 } },
      select: { pinFailedAttempts: true },
    });
    if (updated.pinFailedAttempts >= MAX_PIN_FAILURES) {
      const until = new Date(now.getTime() + AGENCY_PIN_LOCK_MINUTES * 60_000);
      await this.prisma.agency.update({
        where: { id: agency.id },
        data: { pinLockedUntil: until, pinFailedAttempts: 0 },
      });
      await this.audit.record({
        actor: null,
        action: 'agency.pin_locked',
        entityType: 'agency',
        entityId: agency.id,
      });
      throw lockedError(until);
    }
    throw new AppError('PIN_INVALID', HttpStatus.FORBIDDEN, {
      remaining: MAX_PIN_FAILURES - updated.pinFailedAttempts,
    });
  }

  /**
   * Choix du code PIN : le premier librement (numéro confirmé par SMS à l'ouverture de la
   * page) ; ensuite avec le code actuel, ou, s'il est oublié ou bloqué, avec un nouveau code
   * reçu par SMS sur le numéro du responsable.
   */
  async setPin(
    phone: string,
    body: { pin: string; currentPin?: string | undefined; challengeId?: string; code?: string },
  ): Promise<void> {
    const agency = await this.agencyOf(phone);
    if (tooSimplePin(body.pin)) throw AppError.badRequest('PIN_TOO_SIMPLE');
    let action = 'agency.pin_set';
    if (body.challengeId && body.code) {
      await this.otp.confirm(phone, body.challengeId, body.code, 'AGENCY_PORTAL');
      action = 'agency.pin_reset';
    } else if (agency.pinHash) {
      await this.assertPin(agency, body.currentPin);
      action = 'agency.pin_changed';
    }
    await this.prisma.agency.update({
      where: { id: agency.id },
      data: {
        pinHash: await this.hash(agency.id, body.pin),
        pinFailedAttempts: 0,
        pinLockedUntil: null,
      },
    });
    await this.audit.record({
      actor: null,
      action,
      entityType: 'agency',
      entityId: agency.id,
      after: { by: 'manager' },
    });
  }

  // --- Compte ---------------------------------------------------------------------------------

  /** Le compte tel que le voit le responsable (ou l'équipe dans le back-office). */
  async view(agencyId: string, now = new Date()): Promise<z.output<typeof AgencyAccountDto>> {
    const agency = await this.prisma.agency.findUniqueOrThrow({ where: { id: agencyId } });
    const balances = await this.wallet.balances(agencyId);
    const settings = await this.prisma.agencySettings.findUnique({ where: { id: 1 } });
    const perWeek = agency.status === 'STARTER' ? (settings?.starterWithdrawalsPerWeek ?? 1) : null;
    const used = await this.wallet.withdrawalsThisWeek(agencyId, now);
    const open = await this.wallet.openPayout(agencyId);
    const holdUntil = this.wallet.holdUntil(agency.payoutPhoneChangedAt, now);
    const frozen = (await this.restricted(agency, now)) ? 'RESTRICTED' : null;
    const smsFee = settings?.smsFeePerOrder ?? 50;
    const threshold = await this.wallet.lowBalanceThreshold(agency, smsFee, now);
    return {
      ...balances,
      taraSharePercent: agency.taraShareBps / 100,
      smsFeePerOrder: smsFee,
      payoutPhone: agency.payoutPhone,
      payoutOperator: agency.payoutOperator,
      payoutHoldUntil: holdUntil?.toISOString() ?? null,
      minimumWithdrawal: await this.wallet.minimum(agencyId),
      withdrawalsPerWeek: perWeek,
      withdrawalsLeft: perWeek === null ? null : Math.max(0, perWeek - used),
      frozen,
      openPayout: open ? toPayoutDto(open) : null,
      pin: {
        set: agency.pinHash !== null,
        lockedUntil:
          agency.pinLockedUntil && agency.pinLockedUntil > now
            ? agency.pinLockedUntil.toISOString()
            : null,
      },
      lowBalance: { threshold, below: balances.balance < threshold },
    };
  }

  async viewByPhone(phone: string): Promise<z.output<typeof AgencyAccountDto>> {
    return this.view((await this.agencyOf(phone)).id);
  }

  historyOf(agencyId: string, page: { limit: number; cursor?: string | undefined }) {
    return this.wallet.history(agencyId, page);
  }

  history(phone: string, page: { limit: number; cursor?: string | undefined }) {
    return this.agencyOf(phone).then((agency) => this.wallet.history(agency.id, page));
  }

  /** Recharge depuis un téléphone Mobile Money (pas de PIN : l'argent entre). */
  async topUp(
    phone: string,
    input: { amount: number; phone: string; operator: MobileMoneyOperator; key: string },
  ) {
    const agency = await this.agencyOf(phone);
    if (agency.status === 'SUSPENDED') throw AppError.conflict('AGENCY_SUSPENDED');
    return this.wallet.topUp(agency.id, input);
  }

  /** Numéro Mobile Money des retraits : avec le PIN ; un changement gèle les retraits 48 h. */
  async setPayoutPhone(
    phone: string,
    input: { phone: string; operator: MobileMoneyOperator; pin: string },
  ): Promise<void> {
    const agency = await this.agencyOf(phone);
    await this.assertPin(agency, input.pin);
    if (agency.payoutPhone === input.phone && agency.payoutOperator === input.operator) return;
    await this.prisma.agency.update({
      where: { id: agency.id },
      data: {
        payoutPhone: input.phone,
        payoutOperator: input.operator,
        // Le premier numéro n'est pas un changement : rien n'est gelé.
        payoutPhoneChangedAt: agency.payoutPhone ? new Date() : null,
      },
    });
    await this.audit.record({
      actor: null,
      action: 'agency.payout_phone_changed',
      entityType: 'agency',
      entityId: agency.id,
      before: { payoutPhone: agency.payoutPhone, payoutOperator: agency.payoutOperator },
      after: { payoutPhone: input.phone, payoutOperator: input.operator },
    });
  }

  /** Retrait vers le numéro de l'agence, avec le PIN. */
  async withdraw(phone: string, input: { amount?: number | undefined; pin: string; key: string }) {
    const agency = await this.agencyOf(phone);
    await this.assertPin(agency, input.pin);
    // Mode restreint (H11-1b) : retraits gelés, l'argent reste sur le compte.
    if (await this.restricted(agency)) throw AppError.unprocessable('AGENCY_WITHDRAWALS_FROZEN');
    const settings = await this.prisma.agencySettings.findUnique({ where: { id: 1 } });
    const payout = await this.wallet.withdraw(agency, {
      amount: input.amount,
      key: input.key,
      maxPerWeek: agency.status === 'STARTER' ? (settings?.starterWithdrawalsPerWeek ?? 1) : null,
    });
    await this.audit.record({
      actor: null,
      action: 'agency.withdrawal_requested',
      entityType: 'agency',
      entityId: agency.id,
      after: { payoutId: payout.id, amount: payout.amount },
    });
    return toPayoutDto(payout);
  }

  private async restricted(agency: Agency, now = new Date()): Promise<boolean> {
    const docs = await this.prisma.agencyDocument.findMany({
      where: { agencyId: agency.id },
      select: { type: true, status: true, createdAt: true },
    });
    return isRestricted(agency, docs, now);
  }

  private async agencyOf(phone: string): Promise<Agency> {
    const agency = await this.prisma.agency.findFirst({
      where: { managerPhone: phone },
      orderBy: { createdAt: 'desc' },
    });
    if (!agency) throw AppError.notFound('AGENCY_NOT_FOUND');
    return agency;
  }
}
