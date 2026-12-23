import type { Metadata } from 'next';
import Link from 'next/link';
import { AGENCY_STATUS_LABELS, AGENCY_STATUS_TONE } from '@/lib/agencies';
import { cx } from '@/components/ui';
import { requireStaff, staffApi } from '@/lib/dal';
import { longDate } from '@/lib/douala';
import { PRICING_ROLES } from '@/lib/merchants';
import { displayPhone } from '@/lib/phone';
import type { AgencyList, AgencySettings } from '@/lib/schemas';
import { MerchantsHeader } from '../tabs';
import { AgencyForm, AgencySettingsForm, AgencyShareForm } from './agency-forms';

export const metadata: Metadata = { title: 'Agences partenaires' };

const CELL = 'bg-track px-3 py-3 first:rounded-l-[14px] last:rounded-r-[14px]';

/**
 * Agences partenaires (H11-1, H11-1b) : chacune a un code que ses livreurs tapent à
 * l'inscription, utilisable une fois le niveau 1 validé ; pièces à vérifier, limites du
 * démarrage encadré. Jamais montrées aux expéditeurs ; le destinataire ne voit que
 * le nom et le numéro du service client de l'agence de son livreur (page de suivi).
 */
export default async function AgenciesPage() {
  await requireStaff(PRICING_ROLES);
  const { items } = await staffApi<AgencyList>('/admin/agencies');
  const settings = await staffApi<AgencySettings>('/admin/agencies/settings');
  const toReview = items.reduce((sum, agency) => sum + agency.pendingDocuments, 0);

  return (
    <div className="mx-auto max-w-[1280px]">
      <MerchantsHeader
        current="/marchands/agences"
        aside={
          toReview > 0
            ? `${toReview} pièce${toReview > 1 ? 's' : ''} d’agence à vérifier.`
            : 'Les agences s’inscrivent sur la page « Devenir agence partenaire » (/agence).'
        }
      />
      <section className="mb-5 bo-glass rounded-[22px] p-5 shadow-card">
        <h2 className="mb-3 font-display text-[17px] font-bold">Nouvelle agence</h2>
        <AgencyForm />
      </section>
      <section className="mb-5 bo-glass rounded-[22px] p-5 shadow-card">
        <h2 className="mb-1 font-display text-[17px] font-bold">Limites du démarrage encadré</h2>
        <p className="mb-3 text-[13px] text-muted">
          Pour les agences au niveau 1, tant que le niveau 2 n’est pas validé.
        </p>
        <AgencySettingsForm settings={settings} />
      </section>
      {items.length === 0 ? (
        <div className="bo-glass rounded-[22px] px-6 py-16 text-center">
          <p className="font-display text-[18px] font-bold">Aucune agence partenaire</p>
          <p className="mt-1 text-muted">Créez la première ci-dessus.</p>
        </div>
      ) : (
        <div className="relative overflow-x-auto bo-glass rounded-[22px] px-2 pb-1 sm:px-3">
          <table className="w-full min-w-[1080px] border-separate border-spacing-y-1.5 text-left text-[13px]">
            <thead className="text-[11px] font-extrabold tracking-[.06em] text-faint uppercase">
              <tr>
                <th className="px-3 pb-1">Agence</th>
                <th className="px-3 pb-1">Responsable</th>
                <th className="px-3 pb-1">Code d’inscription</th>
                <th className="px-3 pb-1 text-right">Livreurs</th>
                <th className="px-3 pb-1 text-right">Boutiques</th>
                <th className="px-3 pb-1 text-right">Part de Tara</th>
                <th className="px-3 pb-1">Niveau</th>
                <th className="px-3 pb-1 text-right">Pièces à vérifier</th>
              </tr>
            </thead>
            <tbody>
              {items.map((agency) => (
                <tr key={agency.id}>
                  <td className={CELL}>
                    <Link
                      href={`/marchands/agences/${agency.id}`}
                      className="font-bold text-accent hover:underline"
                    >
                      {agency.name}
                    </Link>
                    <span className="block text-[12px] text-muted">
                      depuis le {longDate.format(new Date(agency.createdAt))}
                    </span>
                  </td>
                  <td className={CELL}>
                    {agency.managerName}
                    <span className="block text-[12px] whitespace-nowrap text-muted">
                      {displayPhone(agency.managerPhone)}
                    </span>
                  </td>
                  <td className={`${CELL} font-mono text-[15px] font-bold tracking-wider`}>
                    <span
                      className={
                        agency.status === 'STARTER' || agency.status === 'VERIFIED'
                          ? ''
                          : 'text-faint line-through'
                      }
                    >
                      {agency.code}
                    </span>
                  </td>
                  <td className={`${CELL} text-right tabular-nums`}>{agency.riders}</td>
                  <td className={`${CELL} text-right tabular-nums`}>{agency.merchants}</td>
                  <td className={CELL}>
                    <AgencyShareForm agency={agency} />
                  </td>
                  <td className={CELL}>
                    <span
                      className={cx(
                        'rounded-full px-2 py-0.5 text-[12px] font-bold whitespace-nowrap',
                        AGENCY_STATUS_TONE[agency.status],
                      )}
                    >
                      {AGENCY_STATUS_LABELS[agency.status]}
                    </span>
                    {agency.restricted ? (
                      <span className="mt-1 block text-[12px] font-bold text-danger">
                        Mode restreint
                      </span>
                    ) : agency.selfRegistered && agency.status === 'PENDING' ? (
                      <span className="mt-1 block text-[12px] text-muted">inscrite seule</span>
                    ) : null}
                  </td>
                  <td
                    className={cx(
                      CELL,
                      'text-right tabular-nums',
                      agency.pendingDocuments > 0 && 'font-bold text-warn',
                    )}
                  >
                    {agency.pendingDocuments}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
