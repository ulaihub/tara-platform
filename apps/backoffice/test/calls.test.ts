import { describe, expect, it } from 'vitest';
import { callOutcome } from '@/lib/orders';

describe('Appels dans l’app (A1)', () => {
  it('dit l’issue de l’appel en mots simples', () => {
    expect(callOutcome({ status: 'ENDED', durationSeconds: 84 })).toBe('Répondu · 1 min 24 s');
    expect(callOutcome({ status: 'ENDED', durationSeconds: 9 })).toBe('Répondu · 9 s');
    expect(callOutcome({ status: 'MISSED', durationSeconds: 0 })).toBe('Manqué');
    expect(callOutcome({ status: 'DECLINED', durationSeconds: 0 })).toBe('Refusé');
    expect(callOutcome({ status: 'FAILED', durationSeconds: 30 })).toBe('Coupé (réseau) · 30 s');
  });
});
