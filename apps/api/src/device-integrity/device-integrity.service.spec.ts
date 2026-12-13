import type { Env } from '../config/env.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { DeviceIntegrityService, verdictOf } from './device-integrity.service.js';
import { FakePlayIntegrityVerifier, type IntegrityPayload } from './play-integrity.verifier.js';

const PACKAGE = 'cm.tara.rider';
const NOW = Date.UTC(2026, 11, 13, 9);

function payload(overrides: Partial<IntegrityPayload> = {}): IntegrityPayload {
  return {
    requestDetails: {
      requestPackageName: PACKAGE,
      nonce: 'n1',
      timestampMillis: String(NOW - 1000),
    },
    appIntegrity: { appRecognitionVerdict: 'PLAY_RECOGNIZED' },
    deviceIntegrity: {
      deviceRecognitionVerdict: ['MEETS_BASIC_INTEGRITY', 'MEETS_DEVICE_INTEGRITY'],
    },
    ...overrides,
  };
}

describe('verdictOf (lecture de la réponse de Google)', () => {
  it('téléphone d’origine et app de Google Play : OK', () => {
    expect(verdictOf(payload(), PACKAGE, 'n1', NOW)).toBe('OK');
  });

  it('refuse une preuve rejouée, pour une autre app ou trop ancienne', () => {
    expect(verdictOf(payload(), PACKAGE, 'autre', NOW)).toBe('INVALID');
    expect(verdictOf(payload(), 'cm.tara.app', 'n1', NOW)).toBe('INVALID');
    expect(verdictOf(payload(), PACKAGE, 'n1', NOW + 11 * 60_000)).toBe('INVALID');
    expect(verdictOf({}, PACKAGE, 'n1', NOW)).toBe('INVALID');
  });

  it('téléphone modifié ou émulateur : seulement l’intégrité de base', () => {
    const rooted = payload({
      deviceIntegrity: { deviceRecognitionVerdict: ['MEETS_BASIC_INTEGRITY'] },
    });
    expect(verdictOf(rooted, PACKAGE, 'n1', NOW)).toBe('DEVICE_MODIFIED');
  });

  it('app installée hors de Google Play', () => {
    const copy = payload({ appIntegrity: { appRecognitionVerdict: 'UNRECOGNIZED_VERSION' } });
    expect(verdictOf(copy, PACKAGE, 'n1', NOW)).toBe('APP_NOT_FROM_PLAY');
  });
});

describe('DeviceIntegrityService', () => {
  function setup(mode: Env['DEVICE_INTEGRITY_MODE']) {
    const store = new Map<string, string>();
    const redis = {
      set: (key: string, value: string) => (store.set(key, value), Promise.resolve('OK')),
      getdel: (key: string) => {
        const value = store.get(key) ?? null;
        store.delete(key);
        return Promise.resolve(value);
      },
    };
    const updates: unknown[] = [];
    const prisma = {
      user: { update: (args: unknown) => (updates.push(args), Promise.resolve({})) },
    };
    const service = new DeviceIntegrityService(
      { DEVICE_INTEGRITY_MODE: mode } as Env,
      redis as never,
      new FakePlayIntegrityVerifier(),
      prisma as unknown as PrismaService,
    );
    return { service, updates };
  }

  async function riderCheck(
    mode: Env['DEVICE_INTEGRITY_MODE'],
    kind: string | null,
    deviceModified = false,
  ) {
    const { service, updates } = setup(mode);
    const nonce = await service.nonce('u1');
    const integrityToken = kind && nonce ? `fake:${kind}:${nonce}` : undefined;
    return {
      blockers: await service.riderBlockers('u1', { integrityToken, deviceModified }),
      updates,
    };
  }

  it('coupé : ni preuve, ni contrôle, ni note', async () => {
    const { service, updates } = setup('off');
    expect(await service.nonce('u1')).toBeNull();
    expect(await service.riderBlockers('u1', {})).toEqual([]);
    expect(updates).toEqual([]);
  });

  it('bloque le livreur au téléphone modifié, à l’app copiée ou sans preuve', async () => {
    expect((await riderCheck('enforce', 'ok')).blockers).toEqual([]);
    expect((await riderCheck('enforce', 'rooted')).blockers).toEqual(['DEVICE_MODIFIED']);
    expect((await riderCheck('enforce', 'sideloaded')).blockers).toEqual(['APP_NOT_FROM_PLAY']);
    expect((await riderCheck('enforce', null)).blockers).toEqual(['DEVICE_UNCHECKED']);
    expect((await riderCheck('enforce', 'ok', true)).blockers).toEqual(['DEVICE_MODIFIED']);
  });

  it('Google injoignable : le livreur passe, le résultat est noté', async () => {
    const { blockers, updates } = await riderCheck('enforce', 'error');
    expect(blockers).toEqual([]);
    expect(updates).toEqual([
      expect.objectContaining({
        data: expect.objectContaining({ deviceVerdict: 'UNVERIFIED', deviceCheckApp: 'rider' }),
      }),
    ]);
  });

  it('« observe » : note sans bloquer', async () => {
    const { blockers, updates } = await riderCheck('observe', 'rooted');
    expect(blockers).toEqual([]);
    expect(updates).toEqual([
      expect.objectContaining({
        data: expect.objectContaining({ deviceVerdict: 'DEVICE_MODIFIED' }),
      }),
    ]);
  });

  it('une preuve ne sert qu’une fois', async () => {
    const { service } = setup('enforce');
    const nonce = await service.nonce('u1');
    const proof = { integrityToken: `fake:ok:${nonce}` };
    expect(await service.check('u1', 'rider', proof)).toBe('OK');
    expect(await service.check('u1', 'rider', proof)).toBe('INVALID');
  });
});
