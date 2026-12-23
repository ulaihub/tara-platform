'use client';

import { useActionState, useState } from 'react';
import { cx } from '@/components/ui';
import { AGENCY_DOCUMENT_LABELS, AGENCY_STATUS_LABELS, isOpen } from '@/lib/agencies';
import { displayPhone } from '@/lib/phone';
import type { Agency, AgencyRequirement, AgencySettings } from '@/lib/schemas';
import {
  type ActionState,
  createAgency,
  extendAgencyPapers,
  reviewAgencyDocument,
  setAgencyLevel,
  setAgencyShare,
  suspendAgency,
  updateAgencyDetails,
  updateAgencySettings,
  uploadAgencyDocument,
  setMerchantAgency,
  setRiderAgency,
} from './actions';

const IDLE: ActionState = { error: null, done: false };

const INPUT =
  'block w-full rounded-xl border border-line bg-panel px-3 py-2 text-[14px] focus:border-accent-line focus:outline-none';
const BUTTON =
  'min-h-10 rounded-xl bg-brand px-4 text-[14px] font-extrabold text-on-brand disabled:opacity-60';

function Feedback({ state, done }: { state: ActionState; done?: string }) {
  if (state.error) {
    return (
      <p role="alert" className="mt-2 text-[13px] font-bold text-danger">
        {state.error}
      </p>
    );
  }
  return state.done && done ? (
    <p role="status" className="mt-2 text-[13px] font-bold text-ok">
      {done}
    </p>
  ) : null;
}

function Field({
  label,
  name,
  value,
  placeholder,
  required,
  inputMode,
}: {
  label: string;
  name: string;
  value?: string | null;
  placeholder?: string;
  required?: boolean;
  inputMode?: 'tel' | 'decimal';
}) {
  return (
    <label className="block">
      <span className="text-[12px] font-bold text-muted">
        {label}
        {required ? null : <span className="font-normal text-faint"> (facultatif)</span>}
      </span>
      <input
        name={name}
        required={required}
        defaultValue={value ?? ''}
        placeholder={placeholder}
        inputMode={inputMode}
        className={cx(INPUT, 'mt-1')}
      />
    </label>
  );
}

/** Nom, responsable (obligatoires), RCCM, NIU et adresse (facultatifs). */
function DetailsFields({ agency }: { agency?: Agency }) {
  return (
    <>
      <Field
        label="Nom de l’agence"
        name="name"
        value={agency?.name}
        placeholder="Express Douala"
        required
      />
      <Field
        label="Responsable"
        name="managerName"
        value={agency?.managerName}
        placeholder="Prénom et nom"
        required
      />
      <Field
        label="Téléphone du responsable"
        name="managerPhone"
        value={agency ? displayPhone(agency.managerPhone) : null}
        placeholder="6XX XX XX XX"
        inputMode="tel"
        required
      />
      <Field
        label="Service client (visible par les destinataires)"
        name="customerPhone"
        value={agency?.customerPhone ? displayPhone(agency.customerPhone) : null}
        placeholder="Avec l’accord de l’agence"
        inputMode="tel"
      />
      <Field label="RCCM" name="rccm" value={agency?.rccm} placeholder="RC/DLA/2026/B/123" />
      <Field label="NIU" name="niu" value={agency?.niu} placeholder="M012600012345A" />
      <Field
        label="Adresse ou quartier"
        name="address"
        value={agency?.address}
        placeholder="Akwa, rue Joss"
      />
    </>
  );
}

/**
 * Nouvelle agence : nom, responsable (alertes de solde, espace agence), RCCM, NIU, adresse
 * et part de Tara (20 % si vide).
 */
export function AgencyForm() {
  const [state, action, pending] = useActionState(createAgency, IDLE);
  return (
    <form action={action}>
      <div className="grid gap-3 md:grid-cols-3">
        <DetailsFields />
        <Field label="Part de Tara (%)" name="share" placeholder="20" inputMode="decimal" />
        <div className="flex items-end justify-end md:col-span-2">
          <button type="submit" disabled={pending} className={BUTTON}>
            {pending ? 'Création…' : 'Créer l’agence'}
          </button>
        </div>
      </div>
      <Feedback
        state={state}
        done="Agence créée « en attente » : son code servira une fois le niveau 1 validé."
      />
    </form>
  );
}

/** Fiche d'une agence : nom, responsable, RCCM, NIU et adresse modifiables. */
export function AgencyDetailsForm({ agency }: { agency: Agency }) {
  const [state, action, pending] = useActionState(updateAgencyDetails, IDLE);
  return (
    <form action={action}>
      <input type="hidden" name="agencyId" value={agency.id} />
      <div className="grid gap-3 md:grid-cols-2">
        <DetailsFields agency={agency} />
      </div>
      <div className="mt-4 flex justify-end">
        <button type="submit" disabled={pending} className={BUTTON}>
          {pending ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </div>
      <Feedback state={state} done="Informations enregistrées." />
    </form>
  );
}

/** Part de Tara modifiable sur la ligne de l'agence. */
export function AgencyShareForm({ agency }: { agency: Agency }) {
  const [state, action, pending] = useActionState(setAgencyShare, IDLE);
  return (
    <form action={action} className="flex flex-col items-end">
      <input type="hidden" name="agencyId" value={agency.id} />
      <div className="flex items-center gap-2">
        <label className="sr-only" htmlFor={`share-${agency.id}`}>
          Part de Tara pour {agency.name}
        </label>
        <input
          id={`share-${agency.id}`}
          name="share"
          inputMode="decimal"
          defaultValue={String(agency.taraShareBps / 100).replace('.', ',')}
          className="block w-[72px] rounded-xl border border-line bg-panel px-3 py-2 text-right text-[14px] tabular-nums focus:border-accent-line focus:outline-none"
        />
        <span className="text-muted">%</span>
        <button
          type="submit"
          disabled={pending}
          className="min-h-9 rounded-xl bg-track px-3 text-[13px] font-extrabold disabled:opacity-60"
        >
          {pending ? '…' : 'Changer'}
        </button>
      </div>
      <Feedback state={state} done="Enregistré." />
    </form>
  );
}

/** Passage au niveau 1 ou 2 (administrateur), possible une fois les pièces validées. */
export function AgencyLevelButton({
  agencyId,
  level,
  ready,
}: {
  agencyId: string;
  level: 'STARTER' | 'VERIFIED';
  ready: boolean;
}) {
  const [state, action, pending] = useActionState(setAgencyLevel, IDLE);
  return (
    <form action={action}>
      <input type="hidden" name="agencyId" value={agencyId} />
      <input type="hidden" name="level" value={level} />
      <button type="submit" disabled={pending || !ready} className={BUTTON}>
        {pending
          ? 'Validation…'
          : level === 'STARTER'
            ? 'Valider le niveau 1 (démarrage encadré)'
            : 'Valider le niveau 2 (vérifiée)'}
      </button>
      <Feedback state={state} done="Niveau enregistré : le responsable est prévenu par SMS." />
    </form>
  );
}

/** Prolongation unique de 30 jours, avec motif gardé au journal. */
export function AgencyExtensionForm({ agencyId }: { agencyId: string }) {
  const [state, action, pending] = useActionState(extendAgencyPapers, IDLE);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="agencyId" value={agencyId} />
      <label className="block min-w-[240px] flex-1">
        <span className="text-[12px] font-bold text-muted">Motif de la prolongation</span>
        <input
          name="reason"
          required
          minLength={3}
          maxLength={300}
          placeholder="Ex. : RCCM déposé au greffe, en attente"
          className={cx(INPUT, 'mt-1')}
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="min-h-10 rounded-xl bg-track px-4 text-[14px] font-extrabold disabled:opacity-60"
      >
        {pending ? '…' : 'Prolonger de 30 jours'}
      </button>
      <div className="w-full">
        <Feedback state={state} done="Délai prolongé de 30 jours." />
      </div>
    </form>
  );
}

/** Suspension confirmée en tapant SUSPENDRE : livreurs et boutiques passent chez Tara. */
export function AgencySuspendForm({ agencyId }: { agencyId: string }) {
  const [state, action, pending] = useActionState(suspendAgency, IDLE);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="agencyId" value={agencyId} />
      <label className="block">
        <span className="text-[12px] font-bold text-muted">Tapez SUSPENDRE</span>
        <input name="confirm" autoComplete="off" className={cx(INPUT, 'mt-1 w-[170px]')} />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="min-h-10 rounded-xl bg-danger px-4 text-[14px] font-extrabold text-white disabled:opacity-60"
      >
        {pending ? '…' : 'Suspendre l’agence'}
      </button>
      <div className="w-full">
        <Feedback state={state} done="Agence suspendue." />
      </div>
    </form>
  );
}

/** Valider (avec date de fin si demandée) ou refuser une pièce avec motif. */
export function AgencyDocumentReview({
  agencyId,
  documentId,
  asksExpiry,
  expiresOn,
}: {
  agencyId: string;
  documentId: string;
  asksExpiry: boolean;
  expiresOn: string | null;
}) {
  const [mode, setMode] = useState<'idle' | 'reject'>('idle');
  const [state, action, pending] = useActionState(reviewAgencyDocument, IDLE);
  const hidden = (
    <>
      <input type="hidden" name="agencyId" value={agencyId} />
      <input type="hidden" name="documentId" value={documentId} />
    </>
  );
  if (mode === 'reject') {
    return (
      <form action={action} className="mt-3 rounded-2xl border border-danger/30 bg-danger-bg p-3">
        {hidden}
        <input type="hidden" name="decision" value="REJECTED" />
        <label className="block">
          <span className="text-[13px] font-bold">Motif envoyé au responsable par SMS</span>
          <input
            name="reason"
            required
            minLength={3}
            maxLength={300}
            autoFocus
            placeholder="Ex. : photo floue, contrat non signé, document expiré"
            className={cx(INPUT, 'mt-1')}
          />
        </label>
        <div className="mt-2 flex gap-2">
          <button
            type="submit"
            disabled={pending}
            className="min-h-10 rounded-xl bg-danger px-4 text-[13px] font-extrabold text-white disabled:opacity-60"
          >
            {pending ? 'Envoi…' : 'Refuser la pièce'}
          </button>
          <button
            type="button"
            onClick={() => setMode('idle')}
            className="min-h-10 rounded-xl px-3 text-[13px] font-bold text-muted hover:text-text"
          >
            Retour
          </button>
        </div>
        <Feedback state={state} />
      </form>
    );
  }
  return (
    <form action={action} className="mt-3 flex flex-wrap items-end gap-2">
      {hidden}
      <input type="hidden" name="decision" value="APPROVED" />
      {asksExpiry ? (
        <label className="block">
          <span className="text-[12px] font-bold text-muted">Expire le</span>
          <input
            type="date"
            name="expiresOn"
            defaultValue={expiresOn ?? ''}
            className={cx(INPUT, 'mt-1 w-[170px] py-2')}
          />
        </label>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="min-h-10 rounded-xl bg-ok px-4 text-[13px] font-extrabold text-white disabled:opacity-60"
      >
        {pending ? '…' : 'Valider'}
      </button>
      <button
        type="button"
        onClick={() => setMode('reject')}
        className="min-h-10 rounded-xl bg-danger-bg px-4 text-[13px] font-extrabold text-danger"
      >
        Refuser
      </button>
      <div className="w-full">
        <Feedback state={state} />
      </div>
    </form>
  );
}

/** Dépôt d'une pièce par l'équipe à la place de l'agence (secours). */
export function AgencyDocumentUpload({
  agencyId,
  requirements,
}: {
  agencyId: string;
  requirements: AgencyRequirement[];
}) {
  const [state, action, pending] = useActionState(uploadAgencyDocument, IDLE);
  const options = requirements.flatMap((requirement) =>
    requirement.types.map((type) => ({
      type,
      label: AGENCY_DOCUMENT_LABELS[type],
      level: requirement.level,
    })),
  );
  return (
    <form action={action}>
      <input type="hidden" name="agencyId" value={agencyId} />
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_170px]">
        <label className="block">
          <span className="text-[12px] font-bold text-muted">Pièce</span>
          <select name="type" required defaultValue="" className={cx(INPUT, 'mt-1')}>
            <option value="" disabled>
              Choisir…
            </option>
            {options.map((option) => (
              <option key={option.type} value={option.type}>
                Niveau {option.level} · {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-[12px] font-bold text-muted">Fichier (photo ou PDF, 5 Mo)</span>
          <input
            type="file"
            name="file"
            required
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className={cx(
              INPUT,
              'mt-1 cursor-pointer border-dashed py-1.5 text-[13px] text-muted file:mr-3 file:min-h-8 file:cursor-pointer file:rounded-lg file:border-0 file:bg-accent-bg file:px-3 file:text-[13px] file:font-extrabold file:text-accent',
            )}
          />
        </label>
        <label className="block">
          <span className="text-[12px] font-bold text-muted">
            Expire le <span className="font-normal text-faint">(si daté)</span>
          </span>
          <input type="date" name="expiresOn" className={cx(INPUT, 'mt-1 py-2')} />
        </label>
      </div>
      <div className="mt-3 flex justify-end">
        <button type="submit" disabled={pending} className={BUTTON}>
          {pending ? 'Envoi…' : 'Déposer la pièce'}
        </button>
      </div>
      <Feedback state={state} done="Pièce déposée : elle est à vérifier comme les autres." />
    </form>
  );
}

/** Limites du démarrage encadré (validées le 09/12), modifiables par l'administrateur. */
export function AgencySettingsForm({ settings }: { settings: AgencySettings }) {
  const [state, action, pending] = useActionState(updateAgencySettings, IDLE);
  const fields: { name: keyof AgencySettings; label: string; hint?: string }[] = [
    { name: 'starterMaxRiders', label: 'Livreurs au plus' },
    { name: 'starterMaxMerchants', label: 'Boutiques au plus' },
    {
      name: 'starterDailyCashLimit',
      label: 'Espèces par jour (F)',
      hint: 'avec la répartition des courses (H11-3)',
    },
    {
      name: 'starterWithdrawalsPerWeek',
      label: 'Retraits par semaine',
    },
    {
      name: 'smsFeePerOrder',
      label: 'Frais de SMS par course (F)',
      hint: 'à toutes les agences, niveau 1 et 2',
    },
  ];
  return (
    <form action={action}>
      <div className="grid gap-3 md:grid-cols-5">
        {fields.map((item) => (
          <label key={item.name} className="block">
            <span className="text-[12px] font-bold text-muted">{item.label}</span>
            <input
              name={item.name}
              inputMode="numeric"
              defaultValue={String(settings[item.name])}
              className={cx(INPUT, 'mt-1 tabular-nums')}
            />
            {item.hint ? (
              <span className="mt-1 block text-[11px] text-faint">Appliqué {item.hint}</span>
            ) : null}
          </label>
        ))}
      </div>
      <div className="mt-3 flex justify-end">
        <button type="submit" disabled={pending} className={BUTTON}>
          {pending ? 'Enregistrement…' : 'Enregistrer les réglages'}
        </button>
      </div>
      <Feedback state={state} done="Réglages enregistrés." />
    </form>
  );
}

/**
 * Choix de l'agence d'un livreur ou d'une boutique par l'équipe Tara (« Aucune agence » :
 * Tara). Seules les agences validées (niveau 1 ou 2) sont proposées, plus l'agence actuelle.
 */
export function AgencyPicker({
  kind,
  ownerId,
  currentId,
  choices,
}: {
  kind: 'rider' | 'merchant';
  ownerId: string;
  currentId: string | null;
  choices: Agency[];
}) {
  const [state, action, pending] = useActionState(
    kind === 'rider' ? setRiderAgency : setMerchantAgency,
    IDLE,
  );
  return (
    <form action={action}>
      <input type="hidden" name="ownerId" value={ownerId} />
      <label className="block">
        <span className="text-[12px] font-bold text-muted">Agence partenaire</span>
        <select name="agencyId" defaultValue={currentId ?? ''} className={cx(INPUT, 'mt-1')}>
          <option value="">Aucune agence (Tara)</option>
          {choices.map((agency) => (
            <option key={agency.id} value={agency.id} disabled={!isOpen(agency)}>
              {agency.name} · {agency.code}
              {isOpen(agency) ? '' : ` (${AGENCY_STATUS_LABELS[agency.status].toLowerCase()})`}
            </option>
          ))}
        </select>
      </label>
      <div className="mt-3 flex justify-end">
        <button type="submit" disabled={pending} className={BUTTON}>
          {pending ? 'Enregistrement…' : 'Changer l’agence'}
        </button>
      </div>
      <Feedback state={state} done="Agence enregistrée." />
    </form>
  );
}
