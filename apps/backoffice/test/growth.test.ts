import { describe, expect, it } from 'vitest';
import { growthTiles, monthLabel, monthShort, monthsOf, sweepOutcome } from '../src/lib/growth';
import type { Growth } from '../src/lib/schemas';

type Month = Growth['months'][number];

const month = (key: string, delivered: number, revenue: number): Month => ({
  month: key,
  revenue: {
    taraOrders: revenue,
    agencies: 0,
    agencySms: 0,
    codFees: 0,
    mobileMoneyFees: 0,
    total: revenue,
  },
  costs: {
    providerFees: 0,
    promotions: 0,
    goodwill: 0,
    riderBonuses: 0,
    unpaidReturns: 0,
    total: 0,
  },
  net: revenue,
  delivered,
  newSenders: 2,
  newRiders: 0,
});

describe('Évolution de Tara (H11b)', () => {
  it('lit la durée, 6 mois par défaut', () => {
    expect(monthsOf('12')).toBe(12);
    expect(monthsOf('6')).toBe(6);
    expect(monthsOf('7')).toBe(6);
    expect(monthsOf(undefined)).toBe(6);
  });

  it('écrit les mois en français', () => {
    expect(monthLabel('2026-12')).toBe('décembre 2026');
    expect(monthShort('2026-01')).toBe('janv.');
  });

  it('compare le dernier mois terminé au précédent, jamais le mois en cours', () => {
    const result = growthTiles([
      month('2026-10', 100, 50_000),
      month('2026-11', 120, 40_000),
      month('2026-12', 3, 1_000),
    ]);
    expect(result?.month).toBe('2026-11');
    expect(result?.previous).toBe('2026-10');
    // Espace fine insécable avant « % », comme le reste des indicateurs.
    expect(
      result?.tiles.map(
        (tile) => tile.change && { ...tile.change, text: tile.change.text.replace(/\s/g, ' ') },
      ),
    ).toEqual([
      { text: '+20 %', up: true },
      { text: '−20 %', up: false },
      { text: 'stable', up: true },
      null,
    ]);
    expect(growthTiles([month('2026-11', 1, 1), month('2026-12', 1, 1)])).toBeNull();
  });

  it('dit l’issue de chaque virement « Recettes Tara »', () => {
    const sweep = { week: '2026-12-07', due: 50_000, amount: 50_000 } as const;
    expect(sweepOutcome({ ...sweep, status: 'SENT', payoutStatus: 'SUCCEEDED' }).label).toBe(
      'Reçu',
    );
    expect(sweepOutcome({ ...sweep, status: 'SENT', payoutStatus: 'FAILED' }).tone).toBe('danger');
    expect(sweepOutcome({ ...sweep, status: 'SENT', payoutStatus: 'PROCESSING' }).label).toBe(
      'En cours',
    );
    expect(sweepOutcome({ ...sweep, status: 'TOO_SMALL', payoutStatus: null }).label).toBe(
      'Reporté (sous le minimum)',
    );
  });
});
