'use client';

import { useActionState } from 'react';
import { cx } from '@/components/ui';
import { displayPhone } from '@/lib/phone';
import type { Agency } from '@/lib/schemas';
import {
  type ActionState,
  createAgency,
  setAgencyShare,
  setAgencyStatus,
  updateAgencyDetails,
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
      <Feedback state={state} done="Agence créée : donnez son code à ses livreurs." />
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

/** Interrupteur active / suspendue. */
export function AgencyStatusToggle({ agency }: { agency: Agency }) {
  const [state, action, pending] = useActionState(setAgencyStatus, IDLE);
  const active = agency.status === 'ACTIVE';
  return (
    <form action={action} className="flex flex-col items-end">
      <input type="hidden" name="agencyId" value={agency.id} />
      <input type="hidden" name="status" value={active ? 'SUSPENDED' : 'ACTIVE'} />
      <button
        type="submit"
        disabled={pending}
        aria-pressed={active}
        className={cx(
          'min-h-9 min-w-[104px] rounded-xl px-3 text-[13px] font-extrabold disabled:opacity-60',
          active ? 'bg-ok-bg text-ok' : 'bg-track text-muted',
        )}
      >
        {active ? 'Active' : 'Suspendue'}
      </button>
      <Feedback state={state} />
    </form>
  );
}

/**
 * Choix de l'agence d'un livreur ou d'une boutique par l'équipe Tara (« Aucune agence » :
 * Tara). Les agences suspendues ne sont pas proposées, sauf l'agence actuelle.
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
            <option key={agency.id} value={agency.id} disabled={agency.status !== 'ACTIVE'}>
              {agency.name} · {agency.code}
              {agency.status !== 'ACTIVE' ? ' (suspendue)' : ''}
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
