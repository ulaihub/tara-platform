import { describe, expect, it } from 'vitest';
import {
  discrepancyLabel,
  exportRange,
  lastCheck,
  ownerHref,
  payoutView,
  sweepOutcome,
} from '@/lib/finance';
import type { AdminPayout } from '@/lib/schemas';

describe('finance au back-office', () => {
  it('ouvre « à valider » par défaut', () => {
    expect(payoutView(undefined)).toBe('TO_APPROVE');
    expect(payoutView('in-progress')).toBe('IN_PROGRESS');
    expect(payoutView('sent')).toBe('SENT');
    expect(payoutView('nimporte')).toBe('TO_APPROVE');
  });

  it('mène au retrait d’une agence sur sa fiche (H11-2)', () => {
    const owner = { id: 'a1', name: 'Responsable', phone: '+237677000111', shopName: 'Agence' };
    const payout = (beneficiary: AdminPayout['beneficiary']) =>
      ({ beneficiary, owner }) as unknown as AdminPayout;
    expect(ownerHref(payout('AGENCY'))).toBe('/marchands/agences/a1');
    expect(ownerHref(payout('RIDER'))).toBe('/livreurs/a1');
    expect(ownerHref(payout('MERCHANT'))).toBeNull();
  });

  it('explique chaque écart, et garde le code s’il est inconnu', () => {
    expect(discrepancyLabel('PAYMENT_STUCK')).toBe('Paiement resté en attente');
    expect(discrepancyLabel('NOUVEAU')).toBe('NOUVEAU');
  });

  it('prend le contrôle le plus récent', () => {
    expect(lastCheck([])).toEqual({ report: null, issues: 0 });
    const report = {
      day: '2026-11-11',
      status: 'DISCREPANCIES' as const,
      totals: {},
      discrepancies: [{ type: 'PAYMENT_STUCK', reference: 'p1', detail: '…' }],
      updatedAt: '2026-11-12T01:00:00Z',
    };
    expect(lastCheck([report])).toEqual({ report, issues: 1 });
  });

  it('refuse une période d’export mal formée ou trop longue', () => {
    expect(exportRange('2026-11-01', '2026-11-30')).toBeNull();
    expect(exportRange('2026-11-30', '2026-11-01')).toMatch(/précéder/);
    expect(exportRange('2026-08-01', '2026-11-30')).toMatch(/Trois mois/);
    expect(exportRange('2026-09-01', '2026-11-30')).toBeNull();
    expect(exportRange('', '2026-11-30')).toMatch(/deux dates/);
  });
});

describe('sweepOutcome (Recettes Tara)', () => {
  const base = {
    id: '0193a000-0000-7000-8000-000000000001',
    week: '2026-12-14',
    periodEnd: '2026-12-13T23:00:00.000Z',
    due: 50_000,
    amount: 0,
    mobileMoneyBalance: 900_000,
    owedToOthers: 400_000,
    payoutStatus: null,
    fee: 0,
    failureReason: null,
    createdAt: '2026-12-14T07:05:00.000Z',
    completedAt: null,
  } as const;

  it('montre l’issue de l’envoi quand le virement est parti', () => {
    expect(
      sweepOutcome({ ...base, status: 'SENT', amount: 50_000, payoutStatus: 'SUCCEEDED' }).label,
    ).toBe('Reçu');
    expect(sweepOutcome({ ...base, status: 'SENT', payoutStatus: 'FAILED' }).label).toBe('Échoué');
  });

  it('dit en mots simples pourquoi rien n’est parti, en rouge si l’équipe doit agir', () => {
    const blocked = sweepOutcome({ ...base, status: 'NOT_COVERED' });
    expect(blocked.label).toBe('Bloqué : argent insuffisant');
    expect(blocked.tone).toContain('danger');
    expect(sweepOutcome({ ...base, status: 'TOO_SMALL' }).label).toMatch(/30 000 F/);
  });
});
