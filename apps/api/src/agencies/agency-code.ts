import { randomInt } from 'node:crypto';

/** Lettres et chiffres des codes d'agence : sans O, 0, I ni 1, qui se confondent à la saisie. */
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const DIGITS = '23456789';

/** Format des codes : « KMR-4825 » (vérifié aussi en base). */
export const AGENCY_CODE_PATTERN = /^[A-HJ-NP-Z]{3}-[2-9]{4}$/;

/** Nouveau code tiré au hasard. */
export function newAgencyCode(): string {
  const pick = (alphabet: string, count: number): string =>
    Array.from({ length: count }, () => alphabet[randomInt(alphabet.length)]).join('');
  return `${pick(LETTERS, 3)}-${pick(DIGITS, 4)}`;
}

/**
 * Code tapé par le livreur, remis au format : majuscules, sans espace ni tiret, puis le tiret
 * après les trois lettres. null si ce n'est pas un code possible.
 */
export function normalizeAgencyCode(typed: string): string | null {
  const compact = typed.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (compact.length !== 7) return null;
  const code = `${compact.slice(0, 3)}-${compact.slice(3)}`;
  return AGENCY_CODE_PATTERN.test(code) ? code : null;
}
