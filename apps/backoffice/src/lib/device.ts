import { dateTime } from './format';
import type { Schemas } from './schemas';

type DeviceCheck = Schemas['DeviceCheckSummary'];

const LABELS: Record<NonNullable<DeviceCheck>['verdict'], string> = {
  OK: 'Téléphone vérifié',
  DEVICE_MODIFIED: 'Téléphone modifié',
  APP_NOT_FROM_PLAY: 'App hors Google Play',
  INVALID: 'Contrôle du téléphone non abouti',
  UNVERIFIED: 'Google injoignable au contrôle',
};

/**
 * Pastille du dernier contrôle du téléphone (L10), seulement s'il signale un problème :
 * texte et infobulle datée ; null : rien à montrer.
 */
export function deviceWarning(check: DeviceCheck): { label: string; title: string } | null {
  if (!check || check.verdict === 'OK' || check.verdict === 'UNVERIFIED') return null;
  return {
    label: LABELS[check.verdict],
    title: `Dernier contrôle le ${dateTime(check.checkedAt)}`,
  };
}
