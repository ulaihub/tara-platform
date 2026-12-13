import { describe, expect, it } from 'vitest';
import { deviceWarning } from '../src/lib/device';

describe('deviceWarning (L10)', () => {
  it('rien pour un téléphone vérifié, jamais contrôlé ou Google injoignable', () => {
    expect(deviceWarning(null)).toBeNull();
    expect(deviceWarning({ verdict: 'OK', checkedAt: '2026-12-13T09:00:00.000Z' })).toBeNull();
    expect(
      deviceWarning({ verdict: 'UNVERIFIED', checkedAt: '2026-12-13T09:00:00.000Z' }),
    ).toBeNull();
  });

  it('téléphone modifié ou app copiée : pastille datée', () => {
    const warning = deviceWarning({
      verdict: 'DEVICE_MODIFIED',
      checkedAt: '2026-12-13T09:00:00.000Z',
    });
    expect(warning?.label).toBe('Téléphone modifié');
    expect(warning?.title).toMatch(/^Dernier contrôle le /);
    expect(
      deviceWarning({ verdict: 'APP_NOT_FROM_PLAY', checkedAt: '2026-12-13T09:00:00.000Z' })?.label,
    ).toBe('App hors Google Play');
  });
});
