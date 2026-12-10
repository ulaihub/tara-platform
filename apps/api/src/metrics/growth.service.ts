import { Injectable } from '@nestjs/common';
import type { z } from 'zod';
import { CAMEROON_TIME_ZONE, cameroonDate } from '../common/time.js';
import { PLATFORM_ACCOUNTS } from '../finance/ledger.accounts.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AgencyActivityDto, GrowthDto } from './growth.schemas.js';

const TZ = CAMEROON_TIME_ZONE;
const A = PLATFORM_ACCOUNTS;

/** Gains de Tara : tous les comptes de produits du grand livre. */
export const REVENUE_ACCOUNT_CODES = [
  A.commission.code,
  A.agencySmsFees.code,
  A.codFees.code,
  A.mobileMoneyFeesCharged.code,
];
/** Coûts de Tara : tous les comptes de charges du grand livre. */
export const EXPENSE_ACCOUNT_CODES = [
  A.providerFees.code,
  A.promotions.code,
  A.goodwill.code,
  A.riderBonuses.code,
  A.unpaidReturns.code,
];

/** Mois AAAA-MM au Cameroun, du plus ancien au plus récent, et le début (UTC) du premier. */
export function monthRange(count: number, now: Date): { keys: string[]; from: Date } {
  const [year, month] = cameroonDate(now).split('-').map(Number) as [number, number];
  const keys: string[] = [];
  for (let back = count - 1; back >= 0; back -= 1) {
    const at = new Date(Date.UTC(year, month - 1 - back, 1));
    keys.push(`${at.getUTCFullYear()}-${String(at.getUTCMonth() + 1).padStart(2, '0')}`);
  }
  return { keys, from: monthStart(keys[0] ?? '') };
}

/** Minuit du 1er du mois au Cameroun (UTC+1 toute l'année), en UTC. */
export function monthStart(key: string): Date {
  const [year, month] = key.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(year, month - 1, 1) - 3_600_000);
}

function nextMonth(key: string): string {
  const [year, month] = key.split('-').map(Number) as [number, number];
  const at = new Date(Date.UTC(year, month, 1));
  return `${at.getUTCFullYear()}-${String(at.getUTCMonth() + 1).padStart(2, '0')}`;
}

interface AgencyMonthRow {
  agency_id: string;
  month: string;
  own: bigint;
  turnover: bigint | null;
  share: bigint | null;
}

/**
 * Tableaux de bord (H11b) : évolution de Tara mois par mois et activité des agences. Lecture
 * seule ; l'argent est lu dans le grand livre (mêmes chiffres que Finance), les mois à
 * l'heure du Cameroun.
 *
 * Course d'agence : celles réglées à l'agence (écriture « AGENCY_SETTLED ») sont faites par
 * ses livreurs ; les autres courses de l'agence terminées l'ont été par des livreurs Tara.
 */
@Injectable()
export class GrowthService {
  constructor(private readonly prisma: PrismaService) {}

  async growth(
    query: { months: number; month?: string | undefined },
    now = new Date(),
  ): Promise<z.output<typeof GrowthDto>> {
    const { keys, from } = monthRange(query.months, now);
    const [ledger, counts, senders, riders] = await Promise.all([
      this.prisma.$queryRaw<{ month: string; code: string; agency: boolean; amount: bigint }[]>`
        SELECT to_char(p.created_at AT TIME ZONE ${TZ}, 'YYYY-MM') AS month, a.code,
               (e.kind = 'AGENCY_SETTLED') AS agency, SUM(p.amount)::bigint AS amount
          FROM ledger_postings p
          JOIN ledger_accounts a ON a.id = p.account_id
          JOIN journal_entries e ON e.id = p.entry_id
         WHERE a.code = ANY(${[...REVENUE_ACCOUNT_CODES, ...EXPENSE_ACCOUNT_CODES]}::text[])
           AND p.created_at >= ${from} AND p.created_at < ${now}
         GROUP BY 1, 2, 3`,
      this.prisma.$queryRaw<{ month: string; n: bigint }[]>`
        SELECT to_char(delivered_at AT TIME ZONE ${TZ}, 'YYYY-MM') AS month, COUNT(*)::bigint AS n
          FROM orders
         WHERE status = 'DELIVERED' AND delivered_at >= ${from} AND delivered_at < ${now}
         GROUP BY 1`,
      this.prisma.$queryRaw<{ month: string; n: bigint }[]>`
        SELECT to_char(first AT TIME ZONE ${TZ}, 'YYYY-MM') AS month, COUNT(*)::bigint AS n
          FROM (SELECT MIN(created_at) AS first FROM orders GROUP BY sender_id) AS senders
         WHERE first >= ${from} AND first < ${now}
         GROUP BY 1`,
      this.prisma.$queryRaw<{ month: string; n: bigint }[]>`
        SELECT to_char(approved_at AT TIME ZONE ${TZ}, 'YYYY-MM') AS month, COUNT(*)::bigint AS n
          FROM rider_profiles
         WHERE approved_at >= ${from} AND approved_at < ${now}
         GROUP BY 1`,
    ]);

    const count = (rows: { month: string; n: bigint }[], month: string): number =>
      Number(rows.find((row) => row.month === month)?.n ?? 0);
    const months = keys.map((month) => {
      const rows = ledger.filter((row) => row.month === month);
      // Produits : crédits (montants négatifs) ; charges : débits (positifs).
      const credit = (code: string, agency?: boolean): number =>
        -rows
          .filter((row) => row.code === code && (agency === undefined || row.agency === agency))
          .reduce((sum, row) => sum + Number(row.amount), 0);
      const debit = (code: string): number => -credit(code);
      const revenue = {
        taraOrders: credit(A.commission.code, false),
        agencies: credit(A.commission.code, true),
        agencySms: credit(A.agencySmsFees.code),
        codFees: credit(A.codFees.code),
        mobileMoneyFees: credit(A.mobileMoneyFeesCharged.code),
      };
      const costs = {
        providerFees: debit(A.providerFees.code),
        promotions: debit(A.promotions.code),
        goodwill: debit(A.goodwill.code),
        riderBonuses: debit(A.riderBonuses.code),
        unpaidReturns: debit(A.unpaidReturns.code),
      };
      const revenueTotal = Object.values(revenue).reduce((sum, value) => sum + value, 0);
      const costsTotal = Object.values(costs).reduce((sum, value) => sum + value, 0);
      return {
        month,
        revenue: { ...revenue, total: revenueTotal },
        costs: { ...costs, total: costsTotal },
        net: revenueTotal - costsTotal,
        delivered: count(counts, month),
        newSenders: count(senders, month),
        newRiders: count(riders, month),
      };
    });

    const rankMonth = query.month ?? keys.at(-1) ?? '';
    const [figures, sweeps] = await Promise.all([
      this.agencyFigures(monthStart(rankMonth), monthStart(nextMonth(rankMonth)), null),
      this.prisma.revenueSweep.findMany({
        orderBy: { week: 'desc' },
        take: 8,
        include: { payout: { select: { status: true } } },
      }),
    ]);
    const agencyIds = [...new Set(figures.map((row) => row.agencyId))];
    const [agencies, riderCounts] = await Promise.all([
      this.prisma.agency.findMany({
        where: { id: { in: agencyIds } },
        select: { id: true, name: true, status: true },
      }),
      this.prisma.riderProfile.groupBy({
        by: ['agencyId'],
        where: { agencyId: { in: agencyIds }, status: 'ACTIVE' },
        _count: { _all: true },
      }),
    ]);
    const items = agencies
      .map((agency) => {
        const rows = figures.filter((row) => row.agencyId === agency.id);
        return {
          agencyId: agency.id,
          name: agency.name,
          status: agency.status,
          riders: riderCounts.find((row) => row.agencyId === agency.id)?._count._all ?? 0,
          ...sumFigures(rows),
        };
      })
      .sort((a, b) => b.turnover - a.turnover || b.byOwnRiders - a.byOwnRiders);

    return {
      months,
      agencies: { month: rankMonth, items },
      sweeps: sweeps.map((sweep) => ({
        week: sweep.week,
        status: sweep.status,
        due: sweep.due,
        amount: sweep.amount,
        payoutStatus: sweep.payout?.status ?? null,
      })),
    };
  }

  /** « Mon activité » d'une agence : ses mois et ses meilleurs livreurs, rien d'autre. */
  async agencyActivity(
    agencyId: string,
    count: number,
    now = new Date(),
  ): Promise<z.output<typeof AgencyActivityDto>> {
    const { keys, from } = monthRange(count, now);
    const [figures, top] = await Promise.all([
      this.agencyFigures(from, now, agencyId),
      this.prisma.$queryRaw<
        {
          rider_id: string;
          name: string | null;
          delivered: bigint;
          minutes: number | null;
          rating: number | null;
        }[]
      >`
        SELECT r.id AS rider_id, u.full_name AS name, COUNT(*)::bigint AS delivered,
               percentile_cont(0.5) WITHIN GROUP (
                 ORDER BY EXTRACT(EPOCH FROM o.delivered_at - o.picked_up_at) / 60)
                 FILTER (WHERE o.picked_up_at IS NOT NULL AND o.picked_up_at <= o.delivered_at)
                 AS minutes,
               CASE WHEN r.rating_count > 0 THEN r.rating_sum::float / r.rating_count END AS rating
          FROM orders o
          JOIN rider_profiles r ON r.id = o.rider_id
          JOIN users u ON u.id = r.user_id
         WHERE r.agency_id = ${agencyId}::uuid
           AND o.status = 'DELIVERED' AND o.delivered_at >= ${from} AND o.delivered_at < ${now}
         GROUP BY r.id, u.full_name, r.rating_sum, r.rating_count
         ORDER BY delivered DESC, rating DESC NULLS LAST
         LIMIT 5`,
    ]);
    return {
      months: keys.map((month) => {
        const totals = sumFigures(figures.filter((row) => row.month === month));
        return { month, ...totals, net: totals.turnover - totals.taraShare };
      }),
      topRiders: top.map((row) => ({
        riderId: row.rider_id,
        fullName: row.name,
        delivered: Number(row.delivered),
        deliveryMinutes: row.minutes === null ? null : Math.round(row.minutes),
        rating: row.rating === null ? null : Math.round(row.rating * 10) / 10,
      })),
    };
  }

  /**
   * Par agence et par mois : courses réglées à l'agence (faites par ses livreurs), leur prix
   * et la part de Tara prise (grand livre), puis ses courses terminées par des livreurs Tara.
   */
  private async agencyFigures(from: Date, to: Date, agencyId: string | null) {
    const onlyEntries = agencyId ? Prisma.sql`AND o.agency_id = ${agencyId}::uuid` : Prisma.empty;
    const [settled, byTara] = await Promise.all([
      this.prisma.$queryRaw<AgencyMonthRow[]>`
        SELECT o.agency_id::text AS agency_id,
               to_char(e.posted_at AT TIME ZONE ${TZ}, 'YYYY-MM') AS month,
               COUNT(DISTINCT e.id)::bigint AS own,
               SUM(CASE WHEN a.code = ${A.ordersPrepaid.code} THEN p.amount END)::bigint
                 AS turnover,
               SUM(CASE WHEN a.code = ANY(${REVENUE_ACCOUNT_CODES}::text[]) THEN -p.amount END)::bigint
                 AS share
          FROM journal_entries e
          JOIN orders o ON o.id = e.order_id
          JOIN ledger_postings p ON p.entry_id = e.id
          JOIN ledger_accounts a ON a.id = p.account_id
         WHERE e.kind = 'AGENCY_SETTLED' AND e.posted_at >= ${from} AND e.posted_at < ${to}
               ${onlyEntries}
         GROUP BY 1, 2`,
      this.prisma.$queryRaw<{ agency_id: string; month: string; n: bigint }[]>`
        SELECT o.agency_id::text AS agency_id,
               to_char(o.delivered_at AT TIME ZONE ${TZ}, 'YYYY-MM') AS month,
               COUNT(*)::bigint AS n
          FROM orders o
         WHERE o.agency_id IS NOT NULL AND o.status = 'DELIVERED'
           AND o.delivered_at >= ${from} AND o.delivered_at < ${to}
           AND NOT EXISTS (SELECT 1 FROM journal_entries e
                            WHERE e.order_id = o.id AND e.kind = 'AGENCY_SETTLED')
               ${onlyEntries}
         GROUP BY 1, 2`,
    ]);
    return [
      ...settled.map((row) => ({
        agencyId: row.agency_id,
        month: row.month,
        byOwnRiders: Number(row.own),
        byTaraRiders: 0,
        turnover: Number(row.turnover ?? 0),
        taraShare: Number(row.share ?? 0),
      })),
      ...byTara.map((row) => ({
        agencyId: row.agency_id,
        month: row.month,
        byOwnRiders: 0,
        byTaraRiders: Number(row.n),
        turnover: 0,
        taraShare: 0,
      })),
    ];
  }
}

function sumFigures(
  rows: { byOwnRiders: number; byTaraRiders: number; turnover: number; taraShare: number }[],
) {
  return rows.reduce(
    (sum, row) => ({
      byOwnRiders: sum.byOwnRiders + row.byOwnRiders,
      byTaraRiders: sum.byTaraRiders + row.byTaraRiders,
      turnover: sum.turnover + row.turnover,
      taraShare: sum.taraShare + row.taraShare,
    }),
    { byOwnRiders: 0, byTaraRiders: 0, turnover: 0, taraShare: 0 },
  );
}
