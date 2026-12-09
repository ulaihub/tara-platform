import type { AgencyDocumentType, KycDocumentStatus } from '../generated/prisma/enums.js';

/**
 * Pièces d'une agence partenaire (H11-1b), par niveau. Chaque ligne est une exigence ;
 * plusieurs types sur une ligne : l'un d'eux suffit (ACF ou patente, RIB ou Mobile Money).
 * Liste facile à compléter : les autorisations d'exercer viendront après l'avis de l'avocat.
 */
export const LEVEL_1_REQUIREMENTS: AgencyDocumentType[][] = [
  ['MANAGER_ID'],
  ['LOCATION_PLAN'],
  ['PARTNERSHIP_CONTRACT'],
  ['RIDER_LIST'],
];

export const LEVEL_2_REQUIREMENTS: AgencyDocumentType[][] = [
  ['RCCM'],
  ['NIU'],
  ['TAX_COMPLIANCE', 'BUSINESS_LICENSE'],
  ['OFFICE_PROOF'],
  ['BANK_DETAILS', 'MERCHANT_MOBILE_MONEY'],
];

/** Papiers à valider sous 30 jours après le passage au niveau 1. */
export const PAPERS_REQUIREMENTS: AgencyDocumentType[][] = [['RCCM'], ['NIU']];

/** Pièces dont on demande la date de fin (rappel avant expiration, comme pour les livreurs). */
export const EXPIRING_AGENCY_DOCUMENTS = new Set<AgencyDocumentType>([
  'MANAGER_ID',
  'TAX_COMPLIANCE',
  'BUSINESS_LICENSE',
]);

export const AGENCY_DOCUMENT_LABELS: Record<AgencyDocumentType, string> = {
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

/** Durée du délai des papiers, et de la prolongation unique (jours). */
export const PAPERS_DAYS = 30;

interface DocumentState {
  type: AgencyDocumentType;
  status: KycDocumentStatus;
  createdAt: Date;
}

/** Dernière pièce déposée pour chaque type. */
export function latestByType<T extends DocumentState>(docs: T[]): Map<AgencyDocumentType, T> {
  const latest = new Map<AgencyDocumentType, T>();
  for (const doc of docs) {
    const current = latest.get(doc.type);
    if (!current || doc.createdAt > current.createdAt) latest.set(doc.type, doc);
  }
  return latest;
}

/** Types déjà validés : au moins une pièce validée (une pièce plus récente en attente n'annule rien). */
function approvedTypes(docs: DocumentState[]): Set<AgencyDocumentType> {
  return new Set(docs.filter((doc) => doc.status === 'APPROVED').map((doc) => doc.type));
}

/** Exigences non remplies, en libellés lisibles (« ACF ou Patente »). */
export function missingRequirements(
  requirements: AgencyDocumentType[][],
  docs: DocumentState[],
): string[] {
  const approved = approvedTypes(docs);
  return requirements
    .filter((group) => !group.some((type) => approved.has(type)))
    .map((group) => group.map((type) => AGENCY_DOCUMENT_LABELS[type]).join(' ou '));
}

/** Jour du démarrage encadré (1 le jour du passage au niveau 1). */
export function starterDay(starterAt: Date, now: Date): number {
  return Math.floor((now.getTime() - starterAt.getTime()) / 86_400_000) + 1;
}

/**
 * Étape d'alerte des papiers atteinte : 1 à 10 jours de la limite (jour 20), 2 à 3 jours
 * (jour 27), 3 à la limite (jour 30, mode restreint), 4 un mois après (jour 60).
 */
export function papersStage(papersDueAt: Date, now: Date): number {
  const days = (papersDueAt.getTime() - now.getTime()) / 86_400_000;
  if (days <= -PAPERS_DAYS) return 4;
  if (days <= 0) return 3;
  if (days <= 3) return 2;
  if (days <= 10) return 1;
  return 0;
}
