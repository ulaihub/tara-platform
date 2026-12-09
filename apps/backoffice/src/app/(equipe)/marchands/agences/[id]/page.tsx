import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/icon';
import { cx } from '@/components/ui';
import {
  AGENCY_STATUS_LABELS,
  AGENCY_STATUS_TONE,
  EXPIRING_AGENCY_DOCUMENTS,
  levelReady,
  papersDaysLeft,
  requirementLines,
} from '@/lib/agencies';
import { requireStaff, staffApi } from '@/lib/dal';
import { longDate } from '@/lib/douala';
import { dateTime } from '@/lib/format';
import { percent } from '@/lib/merchants';
import {
  calendarDate,
  DOCUMENT_STATUS_LABELS,
  DOCUMENT_STATUS_TONE,
  RIDER_ROLES,
} from '@/lib/riders';
import type { AgencyDetail } from '@/lib/schemas';
import {
  AgencyDetailsForm,
  AgencyDocumentReview,
  AgencyDocumentUpload,
  AgencyExtensionForm,
  AgencyLevelButton,
  AgencySuspendForm,
} from '../agency-forms';

export const metadata: Metadata = { title: 'Agence partenaire' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function Section({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="bo-glass rounded-[22px] p-5 shadow-card">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-[17px] font-bold">{title}</h2>
        {aside ? <span className="text-[13px] font-bold text-muted">{aside}</span> : null}
      </div>
      {children}
    </section>
  );
}

/** Pièces d'un niveau : chaque exigence, la dernière pièce déposée et sa vérification. */
function Level({ detail, level }: { detail: AgencyDetail; level: 1 | 2 }) {
  const lines = requirementLines(detail, level);
  const met = lines.filter((line) => line.requirement.met).length;
  return (
    <Section
      title={
        level === 1 ? 'Pièces du niveau 1 · démarrage encadré' : 'Pièces du niveau 2 · vérifiée'
      }
      aside={`${met} sur ${lines.length} validées`}
    >
      <ul className="divide-y divide-line">
        {lines.map(({ requirement, documents }) => {
          const latest = documents[0];
          const status = requirement.met ? 'APPROVED' : (latest?.status ?? 'MISSING');
          return (
            <li key={requirement.label} className="py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <p className="min-w-[180px] flex-1 text-[15px] font-bold">{requirement.label}</p>
                <span
                  className={cx(
                    'rounded-full px-2 py-0.5 text-[12px] font-bold',
                    DOCUMENT_STATUS_TONE[status],
                  )}
                >
                  {DOCUMENT_STATUS_LABELS[status]}
                </span>
              </div>
              {documents.length === 0 ? (
                <p className="mt-1 text-[13px] text-muted">
                  L’agence la dépose sur sa page, ou l’équipe la dépose ci-dessous.
                </p>
              ) : (
                <ul className="mt-1 space-y-2">
                  {documents.slice(0, 3).map((doc) => (
                    <li key={doc.id} className="text-[13px] text-muted">
                      <span className="flex flex-wrap items-center gap-2">
                        <span>
                          {doc.label} · {DOCUMENT_STATUS_LABELS[doc.status].toLowerCase()} · déposée
                          le {dateTime(doc.createdAt)}
                          {doc.uploadedBy ? ` par ${doc.uploadedBy}` : ' par l’agence'}
                          {doc.expiresOn ? ` · expire le ${calendarDate(doc.expiresOn)}` : ''}
                          {doc.reviewedAt && doc.status !== 'PENDING'
                            ? ` · vérifiée le ${dateTime(doc.reviewedAt)}${doc.reviewedBy ? ` par ${doc.reviewedBy}` : ''}`
                            : ''}
                        </span>
                        <a
                          href={`/marchands/agences/pieces/${doc.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-8 items-center gap-1.5 rounded-xl border border-line px-2.5 text-[12px] font-bold text-text hover:border-accent-line"
                        >
                          <Icon name="idCard" size={14} />
                          Voir
                        </a>
                      </span>
                      {doc.status === 'REJECTED' && doc.rejectionReason ? (
                        <span className="mt-0.5 block font-bold text-danger">
                          Motif : {doc.rejectionReason}
                        </span>
                      ) : null}
                      {doc.status === 'PENDING' ? (
                        <AgencyDocumentReview
                          agencyId={detail.id}
                          documentId={doc.id}
                          asksExpiry={EXPIRING_AGENCY_DOCUMENTS.includes(doc.type)}
                          expiresOn={doc.expiresOn}
                        />
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/**
 * Fiche d'une agence partenaire (H11-1, H11-1b) : niveau et délai des papiers, pièces à
 * vérifier (consultation tracée), dépôt par l'équipe, informations et suspension.
 * Vérification des pièces : opérations et administrateur ; niveaux : administrateur.
 */
export default async function AgencyPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireStaff(RIDER_ROLES);
  const isAdmin = session.roles.includes('ADMIN');
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const agency = await staffApi<AgencyDetail>(`/admin/agencies/${id}`);
  const daysLeft = agency.papersDueAt ? papersDaysLeft(agency.papersDueAt) : null;

  return (
    <div className="mx-auto max-w-[960px]">
      <Link href="/marchands/agences" className="text-[14px] font-bold text-accent hover:underline">
        ← Agences
      </Link>
      <header className="mt-3 mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-[28px] font-bold tracking-tight">{agency.name}</h1>
          <span
            className={cx(
              'rounded-full px-2.5 py-0.5 text-[13px] font-bold',
              AGENCY_STATUS_TONE[agency.status],
            )}
          >
            {AGENCY_STATUS_LABELS[agency.status]}
          </span>
        </div>
        <p className="text-muted">
          Code <strong className="font-mono">{agency.code}</strong>
          {agency.status === 'STARTER' || agency.status === 'VERIFIED' ? '' : ' (inactif)'} · part
          de Tara {percent(agency.taraShareBps)} · {agency.riders} livreur
          {agency.riders > 1 ? 's' : ''} · {agency.merchants} boutique
          {agency.merchants > 1 ? 's' : ''} ·{' '}
          {agency.selfRegistered ? 'inscrite par son responsable' : 'créée par l’équipe'} le{' '}
          {longDate.format(new Date(agency.createdAt))}
        </p>
      </header>

      <div className="space-y-5">
        <Section title="Niveau">
          {agency.restricted ? (
            <p className="mb-3 rounded-2xl bg-danger-bg px-4 py-3 text-[14px] font-bold text-danger">
              Mode restreint : RCCM et NIU non validés à temps. Plus d’ajout de livreurs ni de
              boutiques, retraits gelés ; ses livreurs et boutiques continuent normalement.
            </p>
          ) : null}
          <ul className="space-y-1 text-[14px]">
            {agency.status === 'PENDING' ? (
              <li>
                En attente : son code n’inscrit personne tant que le niveau 1 n’est pas validé.
              </li>
            ) : null}
            {agency.starterAt ? (
              <li>Démarrage encadré depuis le {longDate.format(new Date(agency.starterAt))}.</li>
            ) : null}
            {agency.papersDueAt && daysLeft !== null ? (
              <li>
                RCCM et NIU à valider avant le{' '}
                <strong>{longDate.format(new Date(agency.papersDueAt))}</strong>
                {daysLeft > 0
                  ? ` (encore ${daysLeft} jour${daysLeft > 1 ? 's' : ''})`
                  : ' (délai dépassé)'}
                .
              </li>
            ) : null}
            {agency.extendedAt ? (
              <li>
                Prolongé le {longDate.format(new Date(agency.extendedAt))} :{' '}
                {agency.extensionReason}
              </li>
            ) : null}
            {agency.verifiedAt ? (
              <li>Vérifiée le {longDate.format(new Date(agency.verifiedAt))}.</li>
            ) : null}
            {agency.levelChangedAt ? (
              <li className="text-muted">
                Dernier changement de niveau le {dateTime(agency.levelChangedAt)}
                {agency.levelChangedBy ? ` par ${agency.levelChangedBy}` : ''}.
              </li>
            ) : null}
          </ul>
          {isAdmin ? (
            <div className="mt-4 flex flex-wrap gap-3">
              {agency.status === 'PENDING' || agency.status === 'SUSPENDED' ? (
                <AgencyLevelButton
                  agencyId={agency.id}
                  level="STARTER"
                  ready={levelReady(agency, 1)}
                />
              ) : null}
              {agency.status !== 'VERIFIED' ? (
                <AgencyLevelButton
                  agencyId={agency.id}
                  level="VERIFIED"
                  ready={levelReady(agency, 2)}
                />
              ) : null}
            </div>
          ) : null}
          {isAdmin && agency.status === 'STARTER' && agency.papersDueAt && !agency.extendedAt ? (
            <div className="mt-4 border-t border-line pt-4">
              <p className="mb-2 text-[13px] text-muted">
                Une seule prolongation de 30 jours est possible.
              </p>
              <AgencyExtensionForm agencyId={agency.id} />
            </div>
          ) : null}
        </Section>

        <Level detail={agency} level={1} />
        <Level detail={agency} level={2} />

        <Section title="Déposer une pièce à la place de l’agence">
          <p className="mb-3 text-[13px] text-muted">
            En secours seulement (pièce reçue par WhatsApp, par exemple) : votre nom est gardé.
            Chaque ouverture d’une pièce est inscrite au journal d’audit.
          </p>
          <AgencyDocumentUpload agencyId={agency.id} requirements={agency.requirements} />
        </Section>

        {isAdmin ? (
          <Section title="Informations">
            <p className="mb-4 text-[13px] text-muted">
              Le téléphone du responsable reçoit les SMS de Tara (code, rappels, alertes) et ouvre
              sa page agence.
            </p>
            <AgencyDetailsForm agency={agency} />
          </Section>
        ) : null}

        {isAdmin && agency.status !== 'SUSPENDED' ? (
          <Section title="Suspendre l’agence">
            <p className="mb-3 text-[13px] text-muted">
              Son code ne permet plus l’inscription ; ses livreurs et ses boutiques passent chez
              Tara (conditions de Tara). Aucune suspension n’est automatique.
            </p>
            <AgencySuspendForm agencyId={agency.id} />
          </Section>
        ) : null}
      </div>
    </div>
  );
}
