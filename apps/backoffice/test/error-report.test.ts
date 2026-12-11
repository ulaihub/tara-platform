import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { reportRequestError } from '@/lib/request-errors';

describe('remontée des plantages (L7)', () => {
  it('reprend mot pour mot le fichier de l’API (même nettoyage des données)', () => {
    const here = readFileSync(new URL('../src/lib/error-report.ts', import.meta.url), 'utf8');
    const api = readFileSync(
      new URL('../../api/src/common/monitoring/error-report.ts', import.meta.url),
      'utf8',
    );
    expect(here).toBe(api);
  });

  it('n’envoie que la page type, jamais l’adresse ni les en-têtes', async () => {
    const sent: unknown[] = [];
    await reportRequestError(
      new Error('x'),
      { method: 'GET' },
      { routePath: '/app/riders/[id]', routeType: 'render' },
      {
        capture: (_error, extra) => {
          sent.push(extra);
          return Promise.resolve(true);
        },
      },
    );
    expect(sent).toEqual([{ tags: { route: 'GET /app/riders/[id]', kind: 'render' } }]);
  });
});
