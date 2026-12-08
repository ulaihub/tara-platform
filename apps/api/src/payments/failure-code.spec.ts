import { failureCodeOf } from './payments.service.js';

describe('Raison codée d’un paiement échoué (R1)', () => {
  it('reconnaît un solde insuffisant, quelle que soit la langue du prestataire', () => {
    expect(failureCodeOf('Solde insuffisant')).toBe('INSUFFICIENT_FUNDS');
    expect(failureCodeOf('Insufficient funds')).toBe('INSUFFICIENT_FUNDS');
    expect(failureCodeOf('LOW_BALANCE')).toBe('INSUFFICIENT_FUNDS');
    expect(failureCodeOf('Payer has not enough money')).toBe('INSUFFICIENT_FUNDS');
  });

  it('refus de Sebpay sans cause précise : refus de l’opérateur, pas « solde insuffisant »', () => {
    expect(
      failureCodeOf(
        'Refusée par l’opérateur (solde insuffisant, code incorrect ou validation refusée)',
      ),
    ).toBe('OPERATOR_REFUSED');
    expect(
      failureCodeOf(
        "Refusée par l'opérateur (solde insuffisant, code incorrect ou validation refusée)",
      ),
    ).toBe('OPERATOR_REFUSED');
  });

  it('délai dépassé, refus, puis cause inconnue', () => {
    expect(failureCodeOf('Délai de validation dépassé')).toBe('EXPIRED');
    expect(failureCodeOf('Transaction expired')).toBe('EXPIRED');
    expect(failureCodeOf('Rejected by payer')).toBe('DECLINED');
    expect(failureCodeOf(undefined)).toBe('DECLINED');
    expect(failureCodeOf('Error: socket hang up')).toBe('UNKNOWN');
  });
});
