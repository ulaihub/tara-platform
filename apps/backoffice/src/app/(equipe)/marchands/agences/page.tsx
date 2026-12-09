import type { Metadata } from 'next';
import Link from 'next/link';
import { AGENCY_STATUS_LABELS } from '@/lib/agencies';
import { requireStaff, staffApi } from '@/lib/dal';
import { longDate } from '@/lib/douala';
import { PRICING_ROLES } from '@/lib/merchants';
import { displayPhone } from '@/lib/phone';
import type { AgencyList } from '@/lib/schemas';
import { MerchantsHeader } from '../tabs';
import { AgencyForm, AgencyShareForm, AgencyStatusToggle } from './agency-forms';

export const metadata: Metadata = { title: 'Agences partenaires' };

const CELL = 'bg-track px-3 py-3 first:rounded-l-[14px] last:rounded-r-[14px]';

/**
 * Agences partenaires (H11-1) : chacune a un code que ses livreurs tapent à l'inscription,
 * et la part de Tara sur ses courses. Jamais montrées aux expéditeurs ni aux destinataires.
 */
export default async function AgenciesPage() {
  await requireStaff(PRICING_ROLES);
  const { items } = await staffApi<AgencyList>('/admin/agencies');

  return (
    <div className="mx-auto max-w-[1280px]">
      <MerchantsHeader
        current="/marchands/agences"
        aside="Le livreur tape le code de son agence à l’inscription ; Tara le valide ensuite."
      />
      <section className="mb-5 bo-glass rounded-[22px] p-5 shadow-card">
        <h2 className="mb-3 font-display text-[17px] font-bold">Nouvelle agence</h2>
        <AgencyForm />
      </section>
      {items.length === 0 ? (
        <div className="bo-glass rounded-[22px] px-6 py-16 text-center">
          <p className="font-display text-[18px] font-bold">Aucune agence partenaire</p>
          <p className="mt-1 text-muted">Créez la première ci-dessus.</p>
        </div>
      ) : (
        <div className="relative overflow-x-auto bo-glass rounded-[22px] px-2 pb-1 sm:px-3">
          <table className="w-full min-w-[900px] border-separate border-spacing-y-1.5 text-left text-[13px]">
            <thead className="text-[11px] font-extrabold tracking-[.06em] text-faint uppercase">
              <tr>
                <th className="px-3 pb-1">Agence</th>
                <th className="px-3 pb-1">Responsable</th>
                <th className="px-3 pb-1">Code d’inscription</th>
                <th className="px-3 pb-1 text-right">Livreurs</th>
                <th className="px-3 pb-1 text-right">Boutiques</th>
                <th className="px-3 pb-1 text-right">Part de Tara</th>
                <th className="px-3 pb-1 text-right">État</th>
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
                    {agency.code}
                  </td>
                  <td className={`${CELL} text-right tabular-nums`}>{agency.riders}</td>
                  <td className={`${CELL} text-right tabular-nums`}>{agency.merchants}</td>
                  <td className={CELL}>
                    <AgencyShareForm agency={agency} />
                  </td>
                  <td className={CELL}>
                    <span className="sr-only">{AGENCY_STATUS_LABELS[agency.status]}</span>
                    <AgencyStatusToggle agency={agency} />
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
