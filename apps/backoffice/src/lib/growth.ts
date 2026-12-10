import type { Growth } from './schemas';
import type { StaffRole } from './session';
import { change } from './metrics';

/** Évolution de Tara (H11b) : de l'argent, donc direction et finance seulement, comme l'API. */
export const GROWTH_ROLES: readonly StaffRole[] = ['ADMIN', 'FINANCE'];

export const GROWTH_MONTHS = [6, 12] as const;
export type GrowthMonths = (typeof GROWTH_MONTHS)[number];

/** Nombre de mois demandé dans l'adresse (?mois=12) ; 6 par défaut. */
export function monthsOf(value: string | undefined): GrowthMonths {
  return Number(value) === 12 ? 12 : 6;
}

const monthFormat = new Intl.DateTimeFormat('fr-FR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const shortFormat = new Intl.DateTimeFormat('fr-FR', { month: 'short', timeZone: 'UTC' });

/** « 2026-12 » → « décembre 2026 ». */
export function monthLabel(month: string): string {
  return monthFormat.format(new Date(`${month}-15T12:00:00Z`));
}

/** « 2026-12 » → « déc. » (axe du graphique). */
export function monthShort(month: string): string {
  return shortFormat.format(new Date(`${month}-15T12:00:00Z`));
}

type Month = Growth['months'][number];
type RevenueKey = Exclude<keyof Month['revenue'], 'total'>;

/** Origines des gains, dans l'ordre d'empilement (de bas en haut) et leur couleur. */
export const REVENUE_SERIES: { key: RevenueKey; label: string; fill: string; dot: string }[] = [
  { key: 'taraOrders', label: 'Courses Tara', fill: 'fill-accent', dot: 'bg-accent' },
  { key: 'agencies', label: 'Agences', fill: 'fill-ok', dot: 'bg-ok' },
  { key: 'agencySms', label: 'SMS des agences', fill: 'fill-ok/45', dot: 'bg-ok/45' },
  { key: 'codFees', label: 'Frais d’encaissement', fill: 'fill-warn', dot: 'bg-warn' },
  {
    key: 'mobileMoneyFees',
    label: 'Frais Mobile Money facturés',
    fill: 'fill-faint',
    dot: 'bg-faint',
  },
];

export const COST_LABELS: Record<Exclude<keyof Month['costs'], 'total'>, string> = {
  providerFees: 'Frais Mobile Money payés',
  promotions: 'Promotions',
  goodwill: 'Avoirs commerciaux',
  riderBonuses: 'Primes des livreurs',
  unpaidReturns: 'Retours non payés',
};

export interface GrowthTile {
  label: string;
  value: number;
  money: boolean;
  change: { text: string; up: boolean } | null;
}

/**
 * Croissance d'un mois sur l'autre : le dernier mois terminé comparé au précédent (le mois en
 * cours n'est pas fini, le comparer tromperait). Null s'il n'y a pas deux mois terminés.
 */
export function growthTiles(
  months: Month[],
): { month: string; previous: string; tiles: GrowthTile[] } | null {
  const last = months.at(-2);
  const before = months.at(-3);
  if (!last || !before) return null;
  const tile = (label: string, pick: (m: Month) => number, money = false): GrowthTile => ({
    label,
    value: pick(last),
    money,
    change: change(pick(last), pick(before)),
  });
  return {
    month: last.month,
    previous: before.month,
    tiles: [
      tile('Courses livrées', (m) => m.delivered),
      tile('Gains de Tara', (m) => m.revenue.total, true),
      tile('Nouveaux expéditeurs', (m) => m.newSenders),
      tile('Nouveaux livreurs', (m) => m.newRiders),
    ],
  };
}

export const SWEEP_STATUS: Record<
  Growth['sweeps'][number]['status'],
  { label: string; tone: 'ok' | 'warn' | 'danger' | 'muted' }
> = {
  SENT: { label: 'Envoyé', tone: 'ok' },
  NOTHING_DUE: { label: 'Rien à virer', tone: 'muted' },
  TOO_SMALL: { label: 'Reporté (sous le minimum)', tone: 'warn' },
  NOT_COVERED: { label: 'Bloqué : argent insuffisant', tone: 'danger' },
  PAUSED: { label: 'Suspendu', tone: 'warn' },
  NOT_CONFIGURED: { label: 'Numéro non réglé', tone: 'warn' },
};

/** Issue d'un virement envoyé : réussi, en cours ou échoué. */
export function sweepOutcome(sweep: Growth['sweeps'][number]): {
  label: string;
  tone: 'ok' | 'warn' | 'danger' | 'muted';
} {
  if (sweep.status !== 'SENT') return SWEEP_STATUS[sweep.status];
  if (sweep.payoutStatus === 'SUCCEEDED') return { label: 'Reçu', tone: 'ok' };
  if (sweep.payoutStatus === 'FAILED' || sweep.payoutStatus === 'CANCELLED') {
    return { label: 'Échoué', tone: 'danger' };
  }
  return { label: 'En cours', tone: 'warn' };
}
