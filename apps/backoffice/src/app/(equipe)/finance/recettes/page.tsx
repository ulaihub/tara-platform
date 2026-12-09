import type { Metadata } from 'next';
import { cx } from '@/components/ui';
import { requireStaff, staffApi } from '@/lib/dal';
import { longDate } from '@/lib/douala';
import { dateTime, money } from '@/lib/format';
import { FINANCE_ROLES, sweepOutcome } from '@/lib/finance';
import type { RevenueSweep, RevenueSweepPage } from '@/lib/schemas';
import { SweepPause, SweepRun } from '../finance-actions';
import { FinanceHeader } from '../tabs';

export const metadata: Metadata = { title: 'Recettes Tara' };

const weekLabel = (week: string) => longDate.format(new Date(`${week}T12:00:00Z`));

/**
 * Compte « Recettes Tara » (H11a) : chaque lundi, la part de Tara de la semaine part vers le
 * Mobile Money de la société, si l'argent chez Sebpay couvre ce qui est dû aux autres.
 */
export default async function RevenueSweepsPage() {
  await requireStaff(FINANCE_ROLES);
  const page = await staffApi<RevenueSweepPage>('/admin/finance/revenue-sweeps');
  const state = !page.account
    ? { label: 'Numéro non réglé', tone: 'text-danger' }
    : page.paused
      ? { label: 'Suspendus', tone: 'text-warn' }
      : { label: 'Actifs', tone: 'text-ok' };

  return (
    <div className="mx-auto max-w-[1280px]">
      <FinanceHeader current="/finance/recettes" aside={`Chaque lundi à ${page.hour} h`} />

      <div className="mb-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_420px]">
        <section className="bo-glass rounded-[22px] p-5 shadow-card">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-[13px] font-bold text-muted">Virements</p>
              <p className={cx('mt-1 font-display text-[24px] font-bold', state.tone)}>
                {state.label}
              </p>
            </div>
            <div>
              <p className="text-[13px] font-bold text-muted">Compte de la société</p>
              <p className="mt-1 font-display text-[24px] font-bold tabular-nums">
                {page.account ?? '—'}
              </p>
            </div>
            <div>
              <p className="text-[13px] font-bold text-muted">Part de Tara à virer</p>
              <p className="mt-1 font-display text-[24px] font-bold tabular-nums">
                {money(page.dueNow)}
              </p>
            </div>
          </div>
          <p className="mt-4 text-[13px] text-muted">
            Chaque lundi à {page.hour} h : commissions et frais d’encaissement des courses
            terminées, moins les frais Mobile Money et les promotions. Avant l’envoi, Tara vérifie
            que l’argent chez Sebpay couvre tout ce qui est dû aux livreurs, aux boutiques et aux
            clients ; sinon rien ne part et l’équipe finance reçoit une alerte. Moins de 30 000 F :
            le montant s’ajoute à la semaine suivante.
          </p>
          {!page.account ? (
            <p className="mt-3 text-[13px] font-bold text-danger">
              Le numéro du compte se règle sur le serveur (« tara config », REVENUE_SWEEP_PHONE).
            </p>
          ) : null}
        </section>

        <section className="bo-glass space-y-4 rounded-[22px] p-5 shadow-card">
          <h2 className="font-display text-[17px] font-bold">Actions</h2>
          <SweepRun />
          <SweepPause paused={page.paused} />
          <a
            href="/finance/recettes/export"
            className="inline-flex min-h-10 items-center text-[14px] font-bold text-accent hover:underline"
          >
            Télécharger le relevé (CSV)
          </a>
        </section>
      </div>

      {page.items.length === 0 ? (
        <div className="bo-glass rounded-[22px] px-6 py-16 text-center">
          <p className="font-display text-[18px] font-bold">Aucun virement pour l’instant</p>
          <p className="mt-1 text-muted">Le premier part lundi prochain à {page.hour} h.</p>
        </div>
      ) : (
        <div className="relative overflow-x-auto bo-glass rounded-[22px] px-2 pb-1 sm:px-3">
          <table className="w-full min-w-[820px] border-separate border-spacing-y-1.5 text-left text-[13px]">
            <thead className="text-[11px] font-extrabold tracking-[.06em] text-faint uppercase">
              <tr>
                <th className="px-3 pb-1">Semaine du</th>
                <th className="px-3 pb-1 text-right">Part due</th>
                <th className="px-3 pb-1 text-right">Viré</th>
                <th className="px-3 pb-1 text-right">Chez Sebpay</th>
                <th className="px-3 pb-1 text-right">Dû aux autres</th>
                <th className="px-3 pb-1">Résultat</th>
              </tr>
            </thead>
            <tbody>
              {page.items.map((sweep) => (
                <SweepRow key={sweep.id} sweep={sweep} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const CELL = 'bg-track px-3 py-3 first:rounded-l-[14px] last:rounded-r-[14px]';

function SweepRow({ sweep }: { sweep: RevenueSweep }) {
  const outcome = sweepOutcome(sweep);
  return (
    <tr className="align-top">
      <td className={cx(CELL, 'font-bold whitespace-nowrap')}>
        {weekLabel(sweep.week)}
        <span className="block text-[12px] font-normal text-muted">
          vérifié le {dateTime(sweep.createdAt)}
        </span>
      </td>
      <td className={cx(CELL, 'text-right whitespace-nowrap tabular-nums')}>{money(sweep.due)}</td>
      <td className={cx(CELL, 'text-right font-bold whitespace-nowrap tabular-nums')}>
        {money(sweep.amount)}
        {sweep.fee > 0 ? (
          <span className="block text-[12px] font-normal text-faint">frais {money(sweep.fee)}</span>
        ) : null}
      </td>
      <td className={cx(CELL, 'text-right whitespace-nowrap text-muted tabular-nums')}>
        {money(sweep.mobileMoneyBalance)}
      </td>
      <td className={cx(CELL, 'text-right whitespace-nowrap text-muted tabular-nums')}>
        {money(sweep.owedToOthers)}
      </td>
      <td className={CELL}>
        <span
          className={cx(
            'rounded-full px-2 py-0.5 text-[12px] font-bold whitespace-nowrap',
            outcome.tone,
          )}
        >
          {outcome.label}
        </span>
        {sweep.failureReason ? (
          <span className="mt-1 block max-w-[240px] text-[12px] text-danger">
            {sweep.failureReason}
          </span>
        ) : null}
      </td>
    </tr>
  );
}
