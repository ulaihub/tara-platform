import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { FakeApi, NOW, TOKEN } from './fixtures.js';

describe('remontée des plantages (L7)', () => {
  it('reprend mot pour mot le fichier de l’API (même nettoyage des données)', () => {
    const here = readFileSync(new URL('../src/error-report.ts', import.meta.url), 'utf8');
    const api = readFileSync(
      new URL('../../api/src/common/monitoring/error-report.ts', import.meta.url),
      'utf8',
    );
    expect(here).toBe(api);
  });

  it('un plantage affiche « réessayer » et part sans le jeton du lien', async () => {
    const api = new FakeApi();
    api.view = () => Promise.reject(new Error('Panne inattendue'));
    const captured: { error: unknown; tags?: Record<string, string> }[] = [];
    const app = createApp({
      api,
      now: () => NOW,
      reporter: {
        capture: (error, extra) => {
          captured.push({ error, ...(extra?.tags ? { tags: extra.tags } : {}) });
          return Promise.resolve(true);
        },
      },
    });
    const res = await app.request(`/t/${TOKEN}`);
    expect(res.status).toBe(503);
    expect(captured).toHaveLength(1);
    expect(captured[0]!.tags).toEqual({ route: 'GET /t/:token' });
    expect(JSON.stringify(captured[0]!.tags)).not.toContain(TOKEN);
  });
});
