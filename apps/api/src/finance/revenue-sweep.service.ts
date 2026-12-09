import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { CAMEROON_TIME_ZONE, cameroonDate, cameroonHour, periodStart } from '../common/time.js';
import type { Prisma, RevenueSweep } from '../generated/prisma/client.js';
import { NotificationService } from '../notifications/notification.service.js';
import { cameroonOperator } from '../payments/sebpay.provider.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import { PLATFORM_ACCOUNTS } from './ledger.accounts.js';
import { LedgerService } from './ledger.service.js';
import { PayoutsService } from './payouts.service.js';

/** Gains de Tara : commissions, frais d'encaissement, frais Mobile Money facturés. */
const REVENUE_CODES = [
  PLATFORM_ACCOUNTS.commission.code,
  PLATFORM_ACCOUNTS.codFees.code,
  PLATFORM_ACCOUNTS.mobileMoneyFeesCharged.code,
];
/** Coûts de Tara : frais Mobile Money, promotions, avoirs, retours non payés, primes. */
const EXPENSE_CODES = [
  PLATFORM_ACCOUNTS.providerFees.code,
  PLATFORM_ACCOUNTS.promotions.code,
  PLATFORM_ACCOUNTS.goodwill.code,
  PLATFORM_ACCOUNTS.unpaidReturns.code,
  PLATFORM_ACCOUNTS.riderBonuses.code,
];

export interface SweepFigures {
  /** Part de Tara restant à virer à la fin de la période. */
  due: number;
  /**
   * Gains − coûts − déjà viré, signé : négatif quand les coûts dépassent les gains depuis le
   * dernier virement (la perte est reprise sur les semaines suivantes).
   */
  unswept: number;
  /** Mobile Money chez le prestataire selon le grand livre. */
  mobileMoneyBalance: number;
  /** Ce qui est dû aux autres : soldes créditeurs de tous les comptes de passif. */
  owedToOthers: number;
}

/**
 * Compte « Recettes Tara » (H11a, décisions du 09/12) : chaque lundi à 8 h, la part de Tara
 * des courses terminées jusqu'au lundi 0 h part vers le Mobile Money de la société.
 *
 * - Part de Tara = gains − coûts (grand livre) − ce qui a déjà été viré. Les frais d'un
 *   virement sont des frais Mobile Money : ils réduisent le virement suivant.
 * - Avant l'envoi, l'argent chez le prestataire doit couvrir tout ce qui est dû aux autres
 *   plus le virement ; sinon rien ne part et l'équipe finance est alertée.
 * - Sous le minimum du prestataire, rien ne part : le montant s'ajoute à la semaine suivante.
 * - Envoi par le circuit des reversements (bénéficiaire PLATFORM) : suivi, nouvel essai sans
 *   doublon, montant rendu à la part de Tara en cas d'échec.
 */
@Injectable()
export class RevenueSweepService {
  private readonly logger = new Logger(RevenueSweepService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly payouts: PayoutsService,
    private readonly realtime: RealtimeService,
    private readonly notifications: NotificationService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Lundi de la semaine en cours (AAAA-MM-JJ) et son début, heure du Cameroun. */
  static week(now: Date): { week: string; periodEnd: Date } {
    const periodEnd = periodStart('week', now);
    // periodEnd est minuit au Cameroun (23 h UTC la veille) : la date locale est le lundi.
    return { week: cameroonDate(periodEnd), periodEnd };
  }

  get configured(): boolean {
    return Boolean(this.env.REVENUE_SWEEP_PHONE);
  }

  async paused(db: Prisma.TransactionClient | PrismaService = this.prisma): Promise<boolean> {
    return (await db.revenueSweepSettings.findUnique({ where: { id: 1 } }))?.paused ?? false;
  }

  async setPaused(paused: boolean, staffId: string): Promise<void> {
    await this.prisma.revenueSweepSettings.upsert({
      where: { id: 1 },
      create: { id: 1, paused, updatedById: staffId },
      update: { paused, updatedById: staffId },
    });
  }

  /** Chiffres du contrôle : part due à la fin de la période, argent disponible, dû aux autres. */
  async figures(
    periodEnd: Date,
    db: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<SweepFigures> {
    const [income] = await db.$queryRaw<{ revenue: bigint | null; expense: bigint | null }[]>`
      SELECT SUM(CASE WHEN a.code = ANY(${REVENUE_CODES}::text[]) THEN -p.amount END)::bigint
               AS revenue,
             SUM(CASE WHEN a.code = ANY(${EXPENSE_CODES}::text[]) THEN p.amount END)::bigint
               AS expense
        FROM ledger_postings p
        JOIN ledger_accounts a ON a.id = p.account_id
       WHERE a.code = ANY(${[...REVENUE_CODES, ...EXPENSE_CODES]}::text[])
         AND p.created_at < ${periodEnd}`;
    const [owed] = await db.$queryRaw<{ total: bigint | null }[]>`
      SELECT SUM(-balance)::bigint AS total
        FROM (SELECT SUM(p.amount) AS balance
                FROM ledger_postings p
                JOIN ledger_accounts a ON a.id = p.account_id
               WHERE a.type = 'LIABILITY'
               GROUP BY a.id) AS liabilities
       WHERE balance < 0`;
    const balances = await this.ledger.balances(
      [PLATFORM_ACCOUNTS.mobileMoney, PLATFORM_ACCOUNTS.revenueAccount],
      db,
    );
    const net = Number(income?.revenue ?? 0) - Number(income?.expense ?? 0);
    const swept = balances.get(PLATFORM_ACCOUNTS.revenueAccount.code) ?? 0;
    return {
      due: Math.max(0, net - swept),
      unswept: net - swept,
      mobileMoneyBalance: balances.get(PLATFORM_ACCOUNTS.mobileMoney.code) ?? 0,
      owedToOthers: Number(owed?.total ?? 0),
    };
  }

  @Cron('0 5 * * * *', { name: 'revenue-sweep', timeZone: CAMEROON_TIME_ZONE })
  async scheduled(): Promise<void> {
    if (!this.env.JOBS_ENABLED) return;
    try {
      await this.weekly();
    } catch (error) {
      this.logger.error('Virement « Recettes Tara » impossible', error);
    }
  }

  /**
   * Virement de la semaine, à partir du lundi à l'heure prévue (rattrapé plus tard dans la
   * semaine si le serveur était arrêté). Une seule décision par semaine ; la finance peut
   * relancer avec `run`.
   */
  async weekly(now = new Date()): Promise<RevenueSweep | null> {
    const { week, periodEnd } = RevenueSweepService.week(now);
    const sameDay = cameroonDate(now) === week;
    if (sameDay && cameroonHour(now) < this.env.REVENUE_SWEEP_HOUR) return null;
    if (await this.prisma.revenueSweep.findUnique({ where: { week } })) return null;
    return this.sweep(week, periodEnd);
  }

  /**
   * Relance par la finance du virement de la semaine (après une alerte, une suspension
   * levée ou un échec) : impossible si un virement de la semaine est envoyé ou en cours.
   */
  async run(now = new Date()): Promise<RevenueSweep> {
    const { week, periodEnd } = RevenueSweepService.week(now);
    return this.sweep(week, periodEnd);
  }

  private async sweep(week: string, periodEnd: Date): Promise<RevenueSweep> {
    const result = await this.prisma.$transaction(async (tx) => {
      // Verrou : deux lancements simultanés ne virent jamais deux fois la même part.
      await this.ledger.lock(tx, [PLATFORM_ACCOUNTS.revenueAccount, PLATFORM_ACCOUNTS.mobileMoney]);
      const existing = await tx.revenueSweep.findUnique({
        where: { week },
        include: { payout: true },
      });
      if (existing?.payout && existing.payout.status !== 'FAILED') {
        return { sweep: existing, send: false };
      }
      const figures = await this.figures(periodEnd, tx);
      const status = await this.decide(figures, tx);
      let payoutId: string | null = null;
      if (status === 'SENT') {
        const phone = this.env.REVENUE_SWEEP_PHONE ?? '';
        const payout = await tx.payout.create({
          data: {
            beneficiary: 'PLATFORM',
            amount: figures.due,
            charge: 0,
            phone,
            operator: cameroonOperator(phone) ?? 'MTN', // vérifié par decide()
            provider: this.payouts.providerName,
            idempotencyKey: `revenue-sweep:${week}:${randomUUID()}`,
            status: 'PENDING',
          },
        });
        await this.ledger.post(tx, {
          kind: 'PAYOUT_REQUESTED',
          description: `Virement de ${figures.due} FCFA vers le compte « Recettes Tara »`,
          idempotencyKey: `payout:${payout.id}:request`,
          payoutId: payout.id,
          postings: [
            { account: PLATFORM_ACCOUNTS.revenueAccount, amount: figures.due },
            { account: PLATFORM_ACCOUNTS.payoutsInTransit, amount: -figures.due },
          ],
        });
        payoutId = payout.id;
      }
      const data = {
        periodEnd,
        status,
        due: figures.due,
        amount: status === 'SENT' ? figures.due : 0,
        mobileMoneyBalance: figures.mobileMoneyBalance,
        owedToOthers: figures.owedToOthers,
        payoutId,
      };
      const sweep = await tx.revenueSweep.upsert({
        where: { week },
        create: { week, ...data },
        update: data,
      });
      return { sweep, send: status === 'SENT' };
    });
    const { sweep } = result;
    if (result.send && sweep.payoutId) {
      await this.payouts.dispatch(sweep.payoutId);
    } else if (sweep.status === 'NOT_COVERED') {
      await this.alert(sweep);
    }
    return this.prisma.revenueSweep.findUniqueOrThrow({ where: { id: sweep.id } });
  }

  private async decide(
    figures: SweepFigures,
    tx: Prisma.TransactionClient,
  ): Promise<RevenueSweep['status']> {
    const phone = this.env.REVENUE_SWEEP_PHONE;
    // Numéro absent, ou d'un opérateur inconnu : rien ne part.
    if (!phone || !cameroonOperator(phone)) return 'NOT_CONFIGURED';
    if (await this.paused(tx)) return 'PAUSED';
    if (figures.due <= 0) return 'NOTHING_DUE';
    if (figures.due < Math.max(this.env.PAYOUT_MIN_AMOUNT, this.payouts.providerMinimum)) {
      return 'TOO_SMALL';
    }
    if (figures.mobileMoneyBalance - figures.owedToOthers < figures.due) return 'NOT_COVERED';
    return 'SENT';
  }

  private async alert(sweep: RevenueSweep): Promise<void> {
    this.logger.error(
      `Virement « Recettes Tara » du ${sweep.week} bloqué : ${sweep.mobileMoneyBalance} FCFA ` +
        `ne couvrent pas ${sweep.owedToOthers} FCFA dus aux autres + ${sweep.due} FCFA`,
    );
    this.realtime.toOps('ops.finance-alert', {
      type: 'REVENUE_SWEEP_NOT_COVERED',
      week: sweep.week,
      due: sweep.due,
      mobileMoneyBalance: sweep.mobileMoneyBalance,
      owedToOthers: sweep.owedToOthers,
    });
    await this.notifications
      .toOps('OPS_REVENUE_SWEEP_BLOCKED', {
        week: sweep.week.split('-').reverse().join('/'),
        due: String(sweep.due),
        balance: String(sweep.mobileMoneyBalance),
        owed: String(sweep.owedToOthers),
      })
      .catch(() => undefined);
  }
}
