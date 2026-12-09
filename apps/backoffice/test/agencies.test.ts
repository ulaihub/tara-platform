import { describe, expect, it } from 'vitest';
import { agencyChoices, shareBpsFrom } from '../src/lib/agencies';
import type { Agency } from '../src/lib/schemas';

const agency = (id: string, name: string, status: Agency['status'] = 'ACTIVE'): Agency => ({
  id,
  name,
  code: 'KMR-4825',
  taraShareBps: 2000,
  status,
  managerName: 'Jean Mbarga',
  managerPhone: '+237677000021',
  rccm: null,
  niu: null,
  address: null,
  riders: 0,
  merchants: 0,
  createdAt: '2026-12-09T08:00:00.000Z',
});

describe('Agences partenaires (H11-1)', () => {
  it('lit la part de Tara tapée en pourcentage', () => {
    expect(shareBpsFrom('20')).toBe(2000);
    expect(shareBpsFrom(' 12,5 % ')).toBe(1250);
    expect(shareBpsFrom('0')).toBe(0);
    expect(shareBpsFrom('100')).toBe(10_000);
    expect(shareBpsFrom('101')).toBeNull();
    expect(shareBpsFrom('-5')).toBeNull();
    expect(shareBpsFrom('vingt')).toBeNull();
    expect(shareBpsFrom('')).toBeNull();
  });

  it('propose les agences actives par nom, et garde l’agence actuelle même suspendue', () => {
    const list = [agency('b', 'Zeta'), agency('a', 'Alpha'), agency('c', 'Coupée', 'SUSPENDED')];
    expect(agencyChoices(list, null).map((a) => a.name)).toEqual(['Alpha', 'Zeta']);
    expect(agencyChoices(list, 'c').map((a) => a.name)).toEqual(['Alpha', 'Coupée', 'Zeta']);
  });
});
