'use server';

import { revalidatePath } from 'next/cache';
import { shareBpsFrom } from '@/lib/agencies';
import { ApiError } from '@/lib/api';
import { requireStaff, staffApi } from '@/lib/dal';
import { PRICING_ROLES } from '@/lib/merchants';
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

const SHARE_PROBLEM = 'Part de Tara : un pourcentage entre 0 et 100 (par exemple 20).';

/** Nouvelle agence partenaire : le serveur lui donne son code. */
export async function createAgency(_: ActionState, form: FormData): Promise<ActionState> {
  await requireStaff(PRICING_ROLES);
  const name = field(form, 'name');
  if (name.length < 2) return { error: 'Donnez le nom de l’agence.', done: false };
  const share = field(form, 'share');
  const taraShareBps = share === '' ? 2000 : shareBpsFrom(share);
  if (taraShareBps === null) return { error: SHARE_PROBLEM, done: false };
  try {
    await staffApi('/admin/agencies', { method: 'POST', body: { name, taraShareBps } });
  } catch (error) {
    return failure(error);
  }
  revalidatePath('/marchands/agences');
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
