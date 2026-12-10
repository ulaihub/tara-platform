import Link from 'next/link';
import { Pills } from '@/components/pills';
import { cx } from '@/components/ui';
import { staffApi } from '@/lib/dal';
import { money } from '@/lib/format';
import {
  COST_LABELS,
  GROWTH_MONTHS,
  type GrowthMonths,
  growthTiles,
  monthLabel,
  REVENUE_SERIES,
  sweepOutcome,
} from '@/lib/growth';
import type { Growth } from '@/lib/schemas';
import { RevenueChart } from './revenue-chart';

const TONE = {
  ok: 'bg-ok-bg text-ok',
  warn: 'bg-warn-bg text-warn',
  danger: 'bg-danger-bg text-danger',
  muted: 'bg-panel-soft text-muted',
} as const;

const AGENCY_STATUS: Record<Growth['agencies']['items'][number]['status'], string> = {
  PENDING: 'En attente',
  STARTER: 'Niveau 1',
  VERIFIED: 'Vérifiée',
  SUSPENDED: 'Suspendue',
};

const weekLabel = (week: string) =>
  new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(
    new Date(`${week}T12:00:00Z`),
  );

/**
 * Évolution de Tara (H11b), sous les indicateurs : gains mois par mois et leur origine, coûts,
 * croissance, classement des agences et virements « Recettes Tara ». Chiffres du grand livre.
 */
export async function GrowthSection({
  months,
  rankMonth,
  href,
}: {
  months: GrowthMonths;
  rankMonth?: string | undefined;
  /** Adresse de la page avec ces réglages (les autres paramètres conservés). */
  href: (change: { mois?: GrowthMonths; classement?: string | null }) => string;
}) {
  const g = await staffApi<Growth>('/admin/metrics/growth', {
    query: { months, ...(rankMonth ? { month: rankMonth } : {}) },
  });
  const growth = growthTiles(g.months);
  const recent = g.months.slice(-3).reverse();

  return (
    <section id="evolution" className="mt-8">
      <div className="mb-3 flex flex-wrap items-baseline gap-3">
        <h2 className="flex-1 font-display text-[22px] font-bold">Évolution de Tara</h2>
        <p className="text-[13px] text-muted">Chiffres du grand livre, mois du Cameroun</p>
      </div>
      <Pills
        label="Durée"
        items={GROWTH_MONTHS.map((value) => ({
          href: href({ mois: value }),
          label: `${value} mois`,
          active: value === months,
        }))}
      />

      {growth ? (
        <div className="mb-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {growth.tiles.map((tile) => (
            <div key={tile.label} className="bo-glass rounded-[22px] p-5 shadow-card">
              <p className="text-[13px] font-bold text-muted">{tile.label}</p>
              <p className="mt-2 font-display text-[30px] font-bold tabular-nums">
                {tile.money ? money(tile.value) : tile.value}
              </p>
              <p className="mt-1 text-[13px] text-muted">
                {tile.change ? (
                  <span className={tile.change.up ? 'text-ok' : 'text-danger'}>
                    {tile.change.text}
                  </span>
                ) : (
                  'rien à comparer'
                )}{' '}
                en {monthLabel(growth.month)} vs {monthLabel(growth.previous)}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      <section className="mb-5 bo-glass rounded-[22px] p-5 shadow-card">
        <div className="mb-3 flex flex-wrap items-baseline gap-3">
          <h3 className="flex-1 font-display text-[17px] font-bold">
            Gains par mois et leur origine
          </h3>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted">
            {REVENUE_SERIES.map((series) => (
              <li key={series.key} className="flex items-center gap-1.5">
                <span className={cx('size-2.5 rounded-full', series.dot)} />
                {series.label}
              </li>
            ))}
            <li className="flex items-center gap-1.5">
              <span className="h-0.5 w-3 rounded-full bg-danger" />
              Coûts
            </li>
          </ul>
        </div>
        <RevenueChart months={g.months} />
        <details className="mt-2 text-[13px]">
          <summary className="cursor-pointer font-bold text-accent">Voir le tableau</summary>
          <div className="relative overflow-x-auto">
            <table className="mt-2 w-full text-left">
              <thead className="text-[12px] font-bold text-faint uppercase">
                <tr>
                  <th className="py-1">Mois</th>
                  {REVENUE_SERIES.map((series) => (
                    <th key={series.key} className="py-1 text-right">
                      {series.label}
                    </th>
                  ))}
                  <th className="py-1 text-right">Gains</th>
                  <th className="py-1 text-right">Coûts</th>
                  <th className="py-1 text-right">Net</th>
                  <th className="py-1 text-right">Courses</th>
                </tr>
              </thead>
              <tbody>
                {[...g.months].reverse().map((row) => (
                  <tr key={row.month} className="border-t border-line">
                    <td className="py-1 capitalize">{monthLabel(row.month)}</td>
                    {REVENUE_SERIES.map((series) => (
                      <td key={series.key} className="py-1 text-right tabular-nums">
                        {money(row.revenue[series.key])}
                      </td>
                    ))}
                    <td className="py-1 text-right font-bold tabular-nums">
                      {money(row.revenue.total)}
                    </td>
                    <td className="py-1 text-right tabular-nums">{money(row.costs.total)}</td>
                    <td
                      className={cx(
                        'py-1 text-right font-bold tabular-nums',
                        row.net < 0 && 'text-danger',
                      )}
                    >
                      {money(row.net)}
                    </td>
                    <td className="py-1 text-right tabular-nums">{row.delivered}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <div className="mb-5 grid items-start gap-5 lg:grid-cols-2">
        <section className="bo-glass rounded-[22px] p-5 shadow-card">
          <h3 className="mb-2 font-display text-[17px] font-bold">Coûts des derniers mois</h3>
          <div className="relative overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="text-[12px] font-bold text-faint uppercase">
                <tr>
                  <th className="py-1" />
                  {recent.map((row) => (
                    <th key={row.month} className="py-1 text-right capitalize">
                      {monthLabel(row.month)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(Object.keys(COST_LABELS) as (keyof typeof COST_LABELS)[]).map((key) => (
                  <tr key={key} className="border-t border-line">
                    <td className="py-1.5">{COST_LABELS[key]}</td>
                    {recent.map((row) => (
                      <td key={row.month} className="py-1.5 text-right tabular-nums">
                        {money(row.costs[key])}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="border-t border-line font-bold">
                  <td className="py-1.5">Reste net (gains − coûts)</td>
                  {recent.map((row) => (
                    <td
                      key={row.month}
                      className={cx('py-1.5 text-right tabular-nums', row.net < 0 && 'text-danger')}
                    >
                      {money(row.net)}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="bo-glass rounded-[22px] p-5 shadow-card">
          <div className="mb-2 flex items-baseline gap-3">
            <h3 className="flex-1 font-display text-[17px] font-bold">
              Virements « Recettes Tara »
            </h3>
            <Link href="/finance" className="text-[13px] font-bold text-accent hover:underline">
              Finance
            </Link>
          </div>
          {g.sweeps.length === 0 ? (
            <p className="text-[13px] text-muted">Aucun virement pour l’instant.</p>
          ) : (
            <ul className="divide-y divide-line text-[13px]">
              {g.sweeps.map((sweep) => {
                const outcome = sweepOutcome(sweep);
                return (
                  <li key={sweep.week} className="flex items-center gap-3 py-2">
                    <span className="flex-1">Lundi {weekLabel(sweep.week)}</span>
                    <span
                      className={cx(
                        'rounded-full px-2.5 py-0.5 text-[12px] font-bold',
                        TONE[outcome.tone],
                      )}
                    >
                      {outcome.label}
                    </span>
                    <span className="w-28 text-right font-bold tabular-nums">
                      {money(sweep.status === 'SENT' ? sweep.amount : sweep.due)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <section className="bo-glass rounded-[22px] p-5 shadow-card">
        <div className="mb-2 flex flex-wrap items-baseline gap-3">
          <h3 className="flex-1 font-display text-[17px] font-bold">
            Classement des agences ·{' '}
            <span className="capitalize">{monthLabel(g.agencies.month)}</span>
          </h3>
          <nav aria-label="Mois du classement" className="flex gap-2 text-[13px]">
            {g.months
              .slice(-3)
              .reverse()
              .map((row) => (
                <Link
                  key={row.month}
                  href={href({
                    classement: row.month === g.months.at(-1)?.month ? null : row.month,
                  })}
                  className={cx(
                    'rounded-full px-3 py-1 font-bold capitalize',
                    row.month === g.agencies.month
                      ? 'bg-accent-bg text-accent'
                      : 'text-muted hover:text-text',
                  )}
                >
                  {monthLabel(row.month).split(' ')[0]}
                </Link>
              ))}
          </nav>
        </div>
        {g.agencies.items.length === 0 ? (
          <p className="text-[13px] text-muted">Aucune course d’agence ce mois-ci.</p>
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="text-[12px] font-bold text-faint uppercase">
                <tr>
                  <th className="py-1">#</th>
                  <th className="py-1">Agence</th>
                  <th className="py-1 text-right">Courses (ses livreurs)</th>
                  <th className="py-1 text-right">Par des livreurs Tara</th>
                  <th className="py-1 text-right">Chiffre d’affaires</th>
                  <th className="py-1 text-right">Part de Tara</th>
                  <th className="py-1 text-right">Livreurs</th>
                </tr>
              </thead>
              <tbody>
                {g.agencies.items.map((row, index) => (
                  <tr key={row.agencyId} className="border-t border-line">
                    <td className="py-1.5 text-faint tabular-nums">{index + 1}</td>
                    <td className="py-1.5">
                      <Link
                        href={`/marchands/agences/${row.agencyId}`}
                        className="font-semibold text-accent hover:underline"
                      >
                        {row.name}
                      </Link>{' '}
                      <span className="text-[12px] text-muted">{AGENCY_STATUS[row.status]}</span>
                    </td>
                    <td className="py-1.5 text-right font-bold tabular-nums">{row.byOwnRiders}</td>
                    <td className="py-1.5 text-right tabular-nums">{row.byTaraRiders}</td>
                    <td className="py-1.5 text-right tabular-nums">{money(row.turnover)}</td>
                    <td className="py-1.5 text-right font-bold tabular-nums">
                      {money(row.taraShare)}
                    </td>
                    <td className="py-1.5 text-right tabular-nums">{row.riders}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}
