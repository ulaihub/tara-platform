import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AGENCY_STATUS_LABELS } from '@/lib/agencies';
import { requireStaff, staffApi } from '@/lib/dal';
import { longDate } from '@/lib/douala';
import { percent, PRICING_ROLES } from '@/lib/merchants';
import type { AgencyList } from '@/lib/schemas';
import { AgencyDetailsForm } from '../agency-forms';

export const metadata: Metadata = { title: 'Agence partenaire' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Fiche d'une agence partenaire (H11-1) : responsable (alertes de solde, futur espace
 * agence), RCCM, NIU et adresse. Part de Tara et état se changent dans la liste.
 */
export default async function AgencyPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff(PRICING_ROLES);
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const { items } = await staffApi<AgencyList>('/admin/agencies');
  const agency = items.find((item) => item.id === id);
  if (!agency) notFound();

  return (
    <div className="mx-auto max-w-[900px]">
      <Link href="/marchands/agences" className="text-[14px] font-bold text-accent hover:underline">
        ← Agences
      </Link>
      <header className="mt-3 mb-6">
        <h1 className="font-display text-[28px] font-bold tracking-tight">{agency.name}</h1>
        <p className="text-muted">
          Code <strong className="font-mono">{agency.code}</strong> · part de Tara{' '}
          {percent(agency.taraShareBps)} · {AGENCY_STATUS_LABELS[agency.status].toLowerCase()} ·{' '}
          {agency.riders} livreur{agency.riders > 1 ? 's' : ''} · {agency.merchants} boutique
          {agency.merchants > 1 ? 's' : ''} · depuis le{' '}
          {longDate.format(new Date(agency.createdAt))}
        </p>
      </header>
      <section className="bo-glass rounded-[22px] p-5 shadow-card">
        <h2 className="mb-1 font-display text-[17px] font-bold">Informations</h2>
        <p className="mb-4 text-[13px] text-muted">
          Le téléphone du responsable recevra les alertes de solde de l’agence et servira à ouvrir
          son espace.
        </p>
        <AgencyDetailsForm agency={agency} />
      </section>
    </div>
  );
}
