import 'package:flutter_test/flutter_test.dart';
import 'package:tara_core/money/mobile_money_fees.dart';

/// Mêmes exemples que le serveur (mobile-money-fees.spec.ts) : l'app annonce ce qui sera demandé.
void main() {
  test('frais Mobile Money payés par le client', () {
    expect(mobileMoneyFee(1500, 600), 90);
    expect(mobileMoneyFee(6000, 600), 360);
    expect(mobileMoneyFee(10000, 600), 600);
    expect(mobileMoneyFee(152000, 600), 9120);
    expect(mobileMoneyFee(101, 600), 7);
    expect(mobileMoneyFee(1500, 0), 0);
  });

  test('frais de retrait sous le seuil gratuit, rien au-dessus', () {
    expect(withdrawalFee(10000, 250, 20000), 244);
    expect(withdrawalFee(4000, 250, 20000), 98);
    expect(withdrawalFee(20000, 250, 20000), 0);
    expect(withdrawalFee(10000, 0, 20000), 0);
    // Frais partagés : le bénéficiaire en paie la moitié (arrondi inférieur), Tara le reste.
    expect(withdrawalFee(10000, 250, 20000, sharePercent: 50), 122);
    expect(withdrawalFee(4000, 250, 20000, sharePercent: 50), 49);
    expect(withdrawalFee(10000, 250, 20000, sharePercent: 0), 0);
  });
}
