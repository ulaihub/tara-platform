import type { VehicleType } from './api.js';

/** Heure de Douala (UTC+1), où vivent les destinataires. */
const TIME_ZONE = 'Africa/Douala';

const clock = new Intl.DateTimeFormat('fr-FR', {
  timeZone: TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
});

/** « 10:42 ». */
export function formatClock(iso: string | Date): string {
  return clock.format(typeof iso === 'string' ? new Date(iso) : iso);
}

/** « 12 500 F » avec des espaces insécables, comme dans les apps. */
export function formatAmount(amount: number): string {
  const digits = Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${digits} F`;
}

/**
 * Jour d'une livraison programmée, relatif à aujourd'hui (heure de Douala) : `today`,
 * `tomorrow` ou la date « 05/11 ».
 */
export function dayOf(iso: string, now: Date): string {
  const day = (date: Date) =>
    new Intl.DateTimeFormat('fr-CA', { timeZone: TIME_ZONE }).format(date);
  const target = day(new Date(iso));
  if (target === day(now)) return 'today';
  if (target === day(new Date(now.getTime() + 86_400_000))) return 'tomorrow';
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
  }).format(new Date(iso));
}

/** « Jean M. » → « JM ». */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part[0] ?? '')
    .join('')
    .replace(/[^\p{L}]/gu, '')
    .slice(0, 2)
    .toUpperCase();
}

/** « 6 novembre à 18:00 » (heure de Douala), « 6 November at 18:00 » en anglais. */
export function formatDayTime(iso: string, locale: 'fr' | 'en'): string {
  const day = new Intl.DateTimeFormat(locale === 'fr' ? 'fr-FR' : 'en-GB', {
    timeZone: TIME_ZONE,
    day: 'numeric',
    month: 'long',
  }).format(new Date(iso));
  return `${day} ${locale === 'fr' ? 'à' : 'at'} ${formatClock(iso)}`;
}

/** « 06/11 » (heure de Douala) : en-tête de la page du lien de localisation. */
export function formatShortDay(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
  }).format(new Date(iso));
}

/** « 19/11/2026 » (heure de Douala) : dates du reçu. */
export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(iso));
}

const COLORS: Record<string, { f: string; m: string; en: string }> = {
  BLACK: { f: 'noire', m: 'noir', en: 'black' },
  RED: { f: 'rouge', m: 'rouge', en: 'red' },
  BLUE: { f: 'bleue', m: 'bleu', en: 'blue' },
  WHITE: { f: 'blanche', m: 'blanc', en: 'white' },
  GREY: { f: 'grise', m: 'gris', en: 'grey' },
  GREEN: { f: 'verte', m: 'vert', en: 'green' },
  YELLOW: { f: 'jaune', m: 'jaune', en: 'yellow' },
  ORANGE: { f: 'orange', m: 'orange', en: 'orange' },
  BROWN: { f: 'marron', m: 'marron', en: 'brown' },
  VIOLET: { f: 'violette', m: 'violet', en: 'purple' },
};

/** « Toyota », « TVS », « Kia » ; OTHER : la marque tapée par le livreur. */
function brandName(code: string, other: string | null): string | null {
  if (code === 'OTHER') return other;
  if (code.length <= 3 && code !== 'KIA') return code;
  return code[0] + code.slice(1).toLowerCase();
}

/**
 * Véhicule tel que le destinataire le reconnaît (R12), comme dans l'app expéditeur :
 * « Camionnette blanche Toyota · LT 456 CC », « White Toyota van · LT 456 CC ».
 */
export function vehicleLine(
  rider: {
    vehicleType: VehicleType;
    vehicleBrand: string | null;
    vehicleBrandOther: string | null;
    vehicleColor: string | null;
    plateNumber: string | null;
  },
  type: string,
  locale: 'fr' | 'en',
): string {
  const color = rider.vehicleColor ? COLORS[rider.vehicleColor] : undefined;
  const brand = rider.vehicleBrand ? brandName(rider.vehicleBrand, rider.vehicleBrandOther) : null;
  let model: string;
  if (locale === 'en') {
    const words = [color?.en, brand, type.toLowerCase()].filter(Boolean).join(' ');
    model = words[0]!.toUpperCase() + words.slice(1);
  } else {
    // Tricycle : masculin ; moto, voiture, camionnette : féminin.
    const colorName = color ? (rider.vehicleType === 'TRICYCLE' ? color.m : color.f) : null;
    model = [type, colorName, brand].filter(Boolean).join(' ');
  }
  return [model, rider.plateNumber].filter(Boolean).join(' · ');
}
