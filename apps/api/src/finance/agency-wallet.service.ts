import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { AppError } from '../common/errors/app-error.js';
import { CAMEROON_TIME_ZONE } from '../common/time.js';
import type { Payment, Payout, Prisma } from '../generated/prisma/client.js';
import type { MobileMoneyOperator } from '../generated/prisma/enums.js';
import { PaymentsService } from '../payments/payments.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  agencyCash,
  agencyReserved,
  agencyTaraShare,
  agencyWallet,
  PLATFORM_ACCOUNTS,
} from './ledger.accounts.js';
import { LedgerService } from './ledger.service.js';
import { PayoutsService } from './payouts.service.js';
import { type WalletLine, WalletsService } from './wallets.service.js';

/** Retraits comptés pour la limite hebdomadaire : tous sauf ceux échoués ou refusés. */
const COUNTED_PAYOUTS = ['PENDING', 'AWAITING_APPROVAL', 'PROCESSING', 'SUCCEEDED'] as const;
const WEEK_MS = 7 * 86_400_000;

/** Alerte de solde (H11-4) : le solde couvre moins d'environ 10 courses en espèces. */
export const LOW_BALANCE_ORDERS = 10;
/** Période de la moyenne des parts mises de côté. */
const LOW_BALANCE_WINDOW_MS = 30 * 86_400_000;
/** Prix d'une course pris pour une agence sans course en espèces récente (accord du 10/12). */
export const LOW_BALANCE_DEFAULT_PRICE = 1500;

export interface AgencyBalances {
  /** Ce que l'agence peut retirer ou engager sur de nouvelles courses en espèces. */
  balance: number;
  /** Part de Tara mise de côté pour ses courses en espèces en cours. */
  reserved: number;
  /** Frais de livraison encaissés en espèces par ses livreurs, courses pas encore finies. */
  cashWithRiders: number;
}

/**
 * Compte d'une agence partenaire (H11-2) : soldes, historique, recharge par Mobile Money et
 * retraits. Les règles propres aux agences (code PIN, niveau, mode restreint) sont appliquées
 * par l'appelant (`AgencyAccountService`), qui les connaît.
 */
@Injectable()
export class AgencyWalletService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly payments: PaymentsService,
    private readonly payouts: PayoutsService,
    private readonly wallets: WalletsService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  onModuleInit(): void {
    this.payments.on('AGENCY_TOPUP', (tx, payment) => this.onTopUp(tx, payment));
  }

  async balances(agencyId: string): Promise<AgencyBalances> {
    const specs = [agencyWallet(agencyId), agencyReserved(agencyId), agencyCash(agencyId)];
    const found = await this.ledger.balances(specs);
    const [wallet, reserved, cash] = specs.map((spec) => found.get(spec.code) ?? 0);
    return { balance: wallet ?? 0, reserved: reserved ?? 0, cashWithRiders: cash ?? 0 };
  }

  /**
   * Seuil de l'alerte de solde (accord du 10/12) : 10 fois la part de Tara moyenne mise de
   * côté sur les courses en espèces de l'agence des 30 derniers jours ; sans course, 10 fois
   * la part d'une course de 1 500 F (taux de l'agence + frais de SMS), soit 3 500 F à 20 %.
   */
  async lowBalanceThreshold(
    agency: { id: string; taraShareBps: number },
    smsFee: number,
    now = new Date(),
  ): Promise<number> {
    const recent = await this.prisma.order.aggregate({
      where: {
        agencyId: agency.id,
        agencyHold: { gt: 0 },
        createdAt: { gte: new Date(now.getTime() - LOW_BALANCE_WINDOW_MS) },
      },
      _avg: { agencyHold: true },
    });
    const perOrder =
      recent._avg.agencyHold ??
      agencyTaraShare(LOW_BALANCE_DEFAULT_PRICE, agency.taraShareBps) + smsFee;
    return Math.round(perOrder * LOW_BALANCE_ORDERS);
  }

  history(
    agencyId: string,
    page: { limit: number; cursor?: string | undefined },
  ): Promise<{ items: WalletLine[]; nextCursor: string | null }> {
    return this.wallets.history(agencyWallet(agencyId), page);
  }

  /** Retraits de la semaine glissante (7 jours), pour la limite du niveau 1. */
  withdrawalsThisWeek(agencyId: string, now = new Date()): Promise<number> {
    return this.prisma.payout.count({
      where: {
        agencyId,
        status: { in: [...COUNTED_PAYOUTS] },
        requestedAt: { gt: new Date(now.getTime() - WEEK_MS) },
      },
    });
  }

  openPayout(agencyId: string): Promise<Payout | null> {
    return this.prisma.payout.findFirst({
      where: { agencyId, status: { in: ['PENDING', 'AWAITING_APPROVAL', 'PROCESSING'] } },
      orderBy: { requestedAt: 'desc' },
    });
  }

  lastPayouts(agencyId: string, take = 10): Promise<Payout[]> {
    return this.prisma.payout.findMany({
      where: { agencyId },
      orderBy: { requestedAt: 'desc' },
      take,
    });
  }

  /** Plus petit retrait possible (minimum du prestataire, frais de retrait déduits). */
  async minimum(agencyId: string): Promise<number> {
    return Math.max(this.env.PAYOUT_MIN_AMOUNT, await this.payouts.minimumFor('AGENCY', agencyId));
  }

  /** Fin du gel des retraits après un changement du numéro, ou null. */
  holdUntil(changedAt: Date | null, now = new Date()): Date | null {
    if (!changedAt) return null;
    const until = new Date(changedAt.getTime() + this.env.PAYOUT_HOLD_HOURS * 3_600_000);
    return until > now ? until : null;
  }

  /** Recharge du compte : l'agence paie les frais Mobile Money en plus (décision du 10/12). */
  topUp(
    agencyId: string,
    input: { amount: number; phone: string; operator: MobileMoneyOperator; key: string },
  ): Promise<Payment> {
    return this.payments.request({
      purpose: 'AGENCY_TOPUP',
      amount: input.amount,
      phone: input.phone,
      method: input.operator === 'ORANGE' ? 'MOMO_ORANGE' : 'MOMO_MTN',
      agencyId,
      idempotencyKey: `agency-topup:${agencyId}:${input.key}`,
      description: 'Tara recharge du compte agence',
    });
  }

  private async onTopUp(tx: Prisma.TransactionClient, payment: Payment): Promise<void> {
    if (!payment.agencyId) throw new Error(`Recharge d'agence sans agence (${payment.id})`);
    await this.ledger.post(tx, {
      kind: 'PAYMENT_RECEIVED',
      description: 'Recharge du compte par Mobile Money',
      idempotencyKey: `payment:${payment.id}`,
      paymentId: payment.id,
      postings: [
        { account: PLATFORM_ACCOUNTS.mobileMoney, amount: payment.amount },
        { account: agencyWallet(payment.agencyId), amount: -payment.amount },
      ],
    });
  }

  /**
   * Retrait vers le numéro de l'agence. [maxPerWeek] : limite du niveau 1 (null : aucune).
   * Le contrôle de la limite et la demande ne sont pas dans la même transaction : deux
   * demandes simultanées sont déjà empêchées par la base (un seul retrait en cours).
   */
  async withdraw(
    agency: {
      id: string;
      payoutPhone: string | null;
      payoutOperator: MobileMoneyOperator | null;
      payoutPhoneChangedAt: Date | null;
    },
    input: { amount?: number | undefined; key: string; maxPerWeek: number | null },
  ): Promise<Payout> {
    const key = `agency:${agency.id}:withdraw:${input.key}`;
    // Demande renvoyée (double clic, réponse perdue) : la même réponse, sans nouveau contrôle.
    const replay = await this.prisma.payout.findUnique({ where: { idempotencyKey: key } });
    if (replay) return replay;
    if (!agency.payoutPhone || !agency.payoutOperator) {
      throw AppError.unprocessable('AGENCY_PAYOUT_PHONE_REQUIRED');
    }
    const until = this.holdUntil(agency.payoutPhoneChangedAt);
    if (until) {
      throw AppError.unprocessable('PAYOUT_ON_HOLD', {
        until: until.toLocaleString('fr-FR', { timeZone: CAMEROON_TIME_ZONE }),
      });
    }
    if (
      input.maxPerWeek !== null &&
      (await this.withdrawalsThisWeek(agency.id)) >= input.maxPerWeek
    ) {
      throw AppError.unprocessable('AGENCY_WITHDRAWAL_LIMIT', { perWeek: input.maxPerWeek });
    }
    return this.payouts.request({
      beneficiary: 'AGENCY',
      ownerId: agency.id,
      amount: input.amount,
      phone: agency.payoutPhone,
      operator: agency.payoutOperator,
      idempotencyKey: key,
    });
  }
}
