import type { Agency } from './schemas';

/** États des agences partenaires (H11-1). */
export const AGENCY_STATUS_LABELS: Record<Agency['status'], string> = {
  ACTIVE: 'Active',
  SUSPENDED: 'Suspendue',
};

/**
 * Part de Tara tapée en pourcentage (« 20 », « 12,5 », « 20 % ») en points de base ;
 * null si ce n'est pas un pourcentage entre 0 et 100 au demi-point près.
 */
export function shareBpsFrom(typed: string): number | null {
  const raw = typed.replace(/\s|%/g, '').replace(',', '.');
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(raw)) return null;
  const bps = Math.round(Number(raw) * 100);
  return bps >= 0 && bps <= 10_000 ? bps : null;
}

/** Agences proposées dans un choix : les actives, par nom, plus l'agence actuelle si suspendue. */
export function agencyChoices(agencies: Agency[], currentId: string | null): Agency[] {
  return agencies
    .filter((agency) => agency.status === 'ACTIVE' || agency.id === currentId)
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}
