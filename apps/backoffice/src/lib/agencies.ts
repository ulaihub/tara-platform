import type { Agency, AgencyDetail, AgencyDocument, AgencyRequirement } from './schemas';

/** États des agences partenaires (H11-1b). */
export const AGENCY_STATUS_LABELS: Record<Agency['status'], string> = {
  PENDING: 'En attente',
  STARTER: 'Démarrage encadré',
  VERIFIED: 'Vérifiée',
  SUSPENDED: 'Suspendue',
};

export const AGENCY_STATUS_TONE: Record<Agency['status'], string> = {
  PENDING: 'bg-warn-bg text-warn',
  STARTER: 'bg-accent-bg text-accent',
  VERIFIED: 'bg-ok-bg text-ok',
  SUSPENDED: 'bg-track text-muted',
};

/** Libellés des pièces (comme le serveur). */
export const AGENCY_DOCUMENT_LABELS: Record<AgencyDocument['type'], string> = {
  MANAGER_ID: 'CNI du gérant',
  LOCATION_PLAN: 'Plan de localisation signé',
  PARTNERSHIP_CONTRACT: 'Contrat de partenariat Tara signé',
  RIDER_LIST: 'Liste des livreurs',
  RCCM: 'RCCM',
  NIU: 'NIU',
  TAX_COMPLIANCE: 'Attestation de conformité fiscale (ACF)',
  BUSINESS_LICENSE: 'Patente',
  OFFICE_PROOF: 'Justificatif du siège ou du bureau',
  BANK_DETAILS: 'RIB de l’entreprise',
  MERCHANT_MOBILE_MONEY: 'Compte Mobile Money marchand',
};

/** Pièces dont on demande la date de fin (comme le serveur). */
export const EXPIRING_AGENCY_DOCUMENTS: readonly AgencyDocument['type'][] = [
  'MANAGER_ID',
  'TAX_COMPLIANCE',
  'BUSINESS_LICENSE',
];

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

/** L'agence accepte des livreurs et des boutiques (niveau 1 ou 2). */
export function isOpen(agency: Pick<Agency, 'status'>): boolean {
  return agency.status === 'STARTER' || agency.status === 'VERIFIED';
}

/** Agences proposées dans un choix : les validées, par nom, plus l'agence actuelle. */
export function agencyChoices(agencies: Agency[], currentId: string | null): Agency[] {
  return agencies
    .filter((agency) => isOpen(agency) || agency.id === currentId)
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

export interface RequirementLine {
  requirement: AgencyRequirement;
  /** Pièces déposées pour cette exigence, la plus récente d'abord. */
  documents: AgencyDocument[];
}

/** Exigences d'un niveau, avec les pièces déposées pour chacune. */
export function requirementLines(detail: AgencyDetail, level: 1 | 2): RequirementLine[] {
  return detail.requirements
    .filter((requirement) => requirement.level === level)
    .map((requirement) => ({
      requirement,
      documents: detail.documents
        .filter((doc) => requirement.types.includes(doc.type))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    }));
}

/** Toutes les exigences d'un niveau sont remplies. */
export function levelReady(detail: AgencyDetail, level: 1 | 2): boolean {
  return detail.requirements
    .filter((requirement) => requirement.level <= level)
    .every((requirement) => requirement.met);
}

/** Jours restants avant la date limite des papiers (négatif : dépassée). */
export function papersDaysLeft(papersDueAt: string, now = new Date()): number {
  return Math.ceil((new Date(papersDueAt).getTime() - now.getTime()) / 86_400_000);
}
