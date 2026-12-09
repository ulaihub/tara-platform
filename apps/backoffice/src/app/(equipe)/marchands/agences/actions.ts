'use server';

import { revalidatePath } from 'next/cache';
import { shareBpsFrom } from '@/lib/agencies';
import { ApiError } from '@/lib/api';
import { requireStaff, staffApi } from '@/lib/dal';
import { PRICING_ROLES } from '@/lib/merchants';
import { cameroonMobile } from '@/lib/phone';
import { RIDER_ROLES } from '@/lib/riders';

/** Résultat d'une action, affiché sous le bouton. */
export interface ActionState {
  error: string | null;
  done: boolean;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

function failure(error: unknown): ActionState {
  if (error instanceof ApiError) return { error: error.message, done: false };
  return { error: 'Action impossible pour le moment, réessayez.', done: false };
}

/** Nom, responsable, RCCM, NIU et adresse tapés dans le formulaire, ou le problème à corriger. */
function detailsFrom(form: FormData):
  | {
      name: string;
      managerName: string;
      managerPhone: string;
      rccm: string;
      niu: string;
      address: string;
    }
  | { problem: string } {
  const name = field(form, 'name');
  if (name.length < 2) return { problem: 'Donnez le nom de l’agence.' };
  const managerName = field(form, 'managerName');
  if (managerName.length < 2) return { problem: 'Donnez le nom du responsable.' };
  const managerPhone = cameroonMobile(field(form, 'managerPhone'));
  if (!managerPhone) return { problem: 'Téléphone du responsable : un mobile camerounais.' };
  // Vides : non renseignés (le serveur les enregistre comme absents).
  return {
    name,
    managerName,
    managerPhone,
    rccm: field(form, 'rccm'),
    niu: field(form, 'niu'),
    address: field(form, 'address'),
  };
}

const SHARE_PROBLEM = 'Part de Tara : un pourcentage entre 0 et 100 (par exemple 20).';

/** Nouvelle agence partenaire : le serveur lui donne son code. */
export async function createAgency(_: ActionState, form: FormData): Promise<ActionState> {
  await requireStaff(PRICING_ROLES);
  const details = detailsFrom(form);
  if ('problem' in details) return { error: details.problem, done: false };
  const share = field(form, 'share');
  const taraShareBps = share === '' ? 2000 : shareBpsFrom(share);
  if (taraShareBps === null) return { error: SHARE_PROBLEM, done: false };
  try {
    await staffApi('/admin/agencies', { method: 'POST', body: { ...details, taraShareBps } });
  } catch (error) {
    return failure(error);
  }
  revalidatePath('/marchands/agences');
  return { error: null, done: true };
}

/** Nom, responsable, RCCM, NIU et adresse d'une agence. */
export async function updateAgencyDetails(_: ActionState, form: FormData): Promise<ActionState> {
  await requireStaff(PRICING_ROLES);
  const id = field(form, 'agencyId');
  if (!UUID.test(id)) return { error: 'Agence inconnue.', done: false };
  const details = detailsFrom(form);
  if ('problem' in details) return { error: details.problem, done: false };
  try {
    await staffApi(`/admin/agencies/${id}`, { method: 'PATCH', body: details });
  } catch (error) {
    return failure(error);
  }
  revalidatePath('/marchands/agences');
  revalidatePath(`/marchands/agences/${id}`);
  return { error: null, done: true };
}

/** Part de Tara d'une agence. */
export async function setAgencyShare(_: ActionState, form: FormData): Promise<ActionState> {
  await requireStaff(PRICING_ROLES);
  const id = field(form, 'agencyId');
  if (!UUID.test(id)) return { error: 'Agence inconnue.', done: false };
  const taraShareBps = shareBpsFrom(field(form, 'share'));
  if (taraShareBps === null) return { error: SHARE_PROBLEM, done: false };
  try {
    await staffApi(`/admin/agencies/${id}`, { method: 'PATCH', body: { taraShareBps } });
  } catch (error) {
    return failure(error);
  }
  revalidatePath('/marchands/agences');
  return { error: null, done: true };
}

/** Suspend une agence (son code ne permet plus l'inscription) ou la rétablit. */
export async function setAgencyStatus(_: ActionState, form: FormData): Promise<ActionState> {
  await requireStaff(PRICING_ROLES);
  const id = field(form, 'agencyId');
  const status = field(form, 'status');
  if (!UUID.test(id)) return { error: 'Agence inconnue.', done: false };
  if (status !== 'ACTIVE' && status !== 'SUSPENDED') return { error: 'État inconnu.', done: false };
  try {
    await staffApi(`/admin/agencies/${id}`, { method: 'PATCH', body: { status } });
  } catch (error) {
    return failure(error);
  }
  revalidatePath('/marchands/agences');
  return { error: null, done: true };
}

/** Agence choisie dans la liste (« » : aucune agence, Tara). */
function agencyIdFrom(form: FormData): string | null | undefined {
  const value = field(form, 'agencyId');
  if (value === '') return null;
  return UUID.test(value) ? value : undefined;
}

/** Agence d'un livreur, corrigée par l'équipe (le livreur ne la change jamais lui-même). */
export async function setRiderAgency(_: ActionState, form: FormData): Promise<ActionState> {
  await requireStaff(RIDER_ROLES);
  const riderId = field(form, 'ownerId');
  const agencyId = agencyIdFrom(form);
  if (!UUID.test(riderId) || agencyId === undefined) {
    return { error: 'Choix inconnu.', done: false };
  }
  try {
    await staffApi(`/admin/riders/${riderId}/agency`, { method: 'PUT', body: { agencyId } });
  } catch (error) {
    return failure(error);
  }
  revalidatePath(`/livreurs/${riderId}`);
  revalidatePath('/livreurs');
  return { error: null, done: true };
}

/** Agence d'une boutique, rattachée par l'administrateur. */
export async function setMerchantAgency(_: ActionState, form: FormData): Promise<ActionState> {
  await requireStaff(PRICING_ROLES);
  const merchantId = field(form, 'ownerId');
  const agencyId = agencyIdFrom(form);
  if (!UUID.test(merchantId) || agencyId === undefined) {
    return { error: 'Choix inconnu.', done: false };
  }
  try {
    await staffApi(`/admin/merchants/${merchantId}/agency`, { method: 'PUT', body: { agencyId } });
  } catch (error) {
    return failure(error);
  }
  revalidatePath(`/marchands/${merchantId}`);
  revalidatePath('/marchands/agences');
  return { error: null, done: true };
}
