'use server';

import { revalidatePath } from 'next/cache';
import { shareBpsFrom } from '@/lib/agencies';
import { ApiError } from '@/lib/api';
import { config } from '@/lib/config';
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
      customerPhone: string | null;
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
  const typedCustomer = field(form, 'customerPhone');
  const customerPhone = typedCustomer ? cameroonMobile(typedCustomer) : null;
  if (typedCustomer && !customerPhone)
    return { problem: 'Numéro du service client : un mobile camerounais, ou vide.' };
  // Vides : non renseignés (le serveur les enregistre comme absents).
  return {
    name,
    managerName,
    managerPhone,
    customerPhone,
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

/**
 * Suspend une agence : son code ne permet plus l'inscription, ses livreurs et ses boutiques
 * passent chez Tara. Elle revient ensuite par « Valider le niveau 1 ».
 */
export async function suspendAgency(_: ActionState, form: FormData): Promise<ActionState> {
  await requireStaff(PRICING_ROLES);
  const id = field(form, 'agencyId');
  if (!UUID.test(id)) return { error: 'Agence inconnue.', done: false };
  if (field(form, 'confirm') !== 'SUSPENDRE') {
    return { error: 'Tapez SUSPENDRE pour confirmer.', done: false };
  }
  try {
    await staffApi(`/admin/agencies/${id}`, { method: 'PATCH', body: { status: 'SUSPENDED' } });
  } catch (error) {
    return failure(error);
  }
  return refreshed(id);
}

function refreshed(id: string): ActionState {
  revalidatePath('/marchands/agences');
  revalidatePath(`/marchands/agences/${id}`);
  return { error: null, done: true };
}

/** Passage au niveau 1 (démarrage encadré) ou 2 (vérifiée), par un administrateur. */
export async function setAgencyLevel(_: ActionState, form: FormData): Promise<ActionState> {
  await requireStaff(PRICING_ROLES);
  const id = field(form, 'agencyId');
  const level = field(form, 'level');
  if (!UUID.test(id)) return { error: 'Agence inconnue.', done: false };
  if (level !== 'STARTER' && level !== 'VERIFIED') return { error: 'Niveau inconnu.', done: false };
  try {
    await staffApi(`/admin/agencies/${id}/level`, { method: 'POST', body: { level } });
  } catch (error) {
    return failure(error);
  }
  return refreshed(id);
}

/** Prolongation unique de 30 jours du délai du RCCM et du NIU, avec motif. */
export async function extendAgencyPapers(_: ActionState, form: FormData): Promise<ActionState> {
  await requireStaff(PRICING_ROLES);
  const id = field(form, 'agencyId');
  const reason = field(form, 'reason');
  if (!UUID.test(id)) return { error: 'Agence inconnue.', done: false };
  if (reason.length < 3)
    return { error: 'Indiquez le motif, il est gardé au journal.', done: false };
  try {
    await staffApi(`/admin/agencies/${id}/extension`, { method: 'POST', body: { reason } });
  } catch (error) {
    return failure(error);
  }
  return refreshed(id);
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Pièce validée, ou refusée avec un motif envoyé par SMS au responsable. */
export async function reviewAgencyDocument(_: ActionState, form: FormData): Promise<ActionState> {
  await requireStaff(RIDER_ROLES);
  const agencyId = field(form, 'agencyId');
  const documentId = field(form, 'documentId');
  const decision = field(form, 'decision');
  const reason = field(form, 'reason');
  const expiresOn = field(form, 'expiresOn');
  if (!UUID.test(agencyId) || !UUID.test(documentId)) {
    return { error: 'Pièce inconnue.', done: false };
  }
  if (decision !== 'APPROVED' && decision !== 'REJECTED') {
    return { error: 'Décision inconnue.', done: false };
  }
  if (decision === 'REJECTED' && reason.length < 3) {
    return { error: 'Indiquez à l’agence pourquoi la pièce est refusée.', done: false };
  }
  if (expiresOn && !DAY.test(expiresOn)) return { error: 'Date invalide.', done: false };
  try {
    await staffApi(`/admin/agency-documents/${documentId}/review`, {
      method: 'POST',
      body:
        decision === 'APPROVED'
          ? { decision, ...(expiresOn ? { expiresOn } : {}) }
          : { decision, rejectionReason: reason },
    });
  } catch (error) {
    return failure(error);
  }
  return refreshed(agencyId);
}

/** Pièce déposée par l'équipe à la place de l'agence (reçue par WhatsApp, par exemple). */
export async function uploadAgencyDocument(_: ActionState, form: FormData): Promise<ActionState> {
  const session = await requireStaff(RIDER_ROLES);
  const agencyId = field(form, 'agencyId');
  const type = field(form, 'type');
  const expiresOn = field(form, 'expiresOn');
  const file = form.get('file');
  if (!UUID.test(agencyId)) return { error: 'Agence inconnue.', done: false };
  if (!/^[A-Z_]{2,40}$/.test(type)) return { error: 'Choisissez la pièce.', done: false };
  if (!(file instanceof File) || file.size === 0) {
    return { error: 'Choisissez le fichier (photo ou PDF).', done: false };
  }
  if (file.size > 5_000_000) return { error: 'Fichier trop lourd : 5 Mo au plus.', done: false };
  if (expiresOn && !DAY.test(expiresOn)) return { error: 'Date invalide.', done: false };
  const body = new FormData();
  body.set('type', type);
  if (expiresOn) body.set('expiresOn', expiresOn);
  body.set('file', file, file.name || 'piece');
  try {
    const response = await fetch(`${config.apiUrl}/v1/admin/agencies/${agencyId}/documents`, {
      method: 'POST',
      headers: { authorization: `Bearer ${session.accessToken}` },
      body,
      cache: 'no-store',
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      return { error: payload?.error?.message ?? 'Envoi impossible, réessayez.', done: false };
    }
  } catch {
    return { error: 'L’API Tara ne répond pas.', done: false };
  }
  return refreshed(agencyId);
}

/** Limites du démarrage encadré (niveau 1). */
export async function updateAgencySettings(_: ActionState, form: FormData): Promise<ActionState> {
  await requireStaff(PRICING_ROLES);
  const numbers: Record<string, number> = {};
  for (const name of [
    'starterMaxRiders',
    'starterMaxMerchants',
    'starterDailyCashLimit',
    'starterWithdrawalsPerWeek',
    'smsFeePerOrder',
  ]) {
    const raw = field(form, name).replace(/\s/g, '');
    if (!/^\d{1,9}$/.test(raw)) return { error: 'Des nombres entiers, sans signe.', done: false };
    numbers[name] = Number(raw);
  }
  try {
    await staffApi('/admin/agencies/settings', { method: 'PATCH', body: numbers });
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
