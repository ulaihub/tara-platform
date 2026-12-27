import { payerFee, payerFeeBps, payoutCharge } from './mobile-money-fees.js';

describe('Frais Mobile Money répercutés', () => {
  it('agrégateur qui ajoute ses frais : son taux tel quel, constaté chez Sebpay', () => {
    const bps = payerFeeBps(600, true);
    expect(bps).toBe(600);
    expect(payerFee(100, bps)).toBe(6);
    expect(payerFee(500, bps)).toBe(30);
    expect(payerFee(152_000, bps)).toBe(9120);
    expect(payerFee(1550, bps)).toBe(93);
    // Arrondi supérieur : jamais annoncer moins que ce qui sera demandé.
    expect(payerFee(101, bps)).toBe(7);
    expect(payerFee(1500, payerFeeBps(0, true))).toBe(0);
    expect(payerFee(0, bps)).toBe(0);
  });

  it('agrégateur qui retient ses frais : Tara garde au moins le montant entier', () => {
    expect(payerFee(10_000, payerFeeBps(600, false))).toBe(639);
    for (const amount of [100, 1000, 1500, 2350, 6000, 49_999, 500_000]) {
      for (const bps of [250, 350, 600]) {
        const asked = amount + payerFee(amount, payerFeeBps(bps, false));
        expect(asked - (asked * bps) / 10_000).toBeGreaterThanOrEqual(amount);
      }
    }
  });

  it('reversement : les frais du prestataire sont couverts par la retenue', () => {
    expect(payoutCharge(10_000, 250)).toBe(244);
    expect(payoutCharge(10_000, 0)).toBe(0);
    for (const amount of [500, 2000, 9999, 50_000, 200_000]) {
      const charge = payoutCharge(amount, 250);
      const sent = amount - charge;
      expect(charge).toBeGreaterThanOrEqual((sent * 250) / 10_000);
      expect(charge - (sent * 250) / 10_000).toBeLessThan(1);
    }
  });
});
