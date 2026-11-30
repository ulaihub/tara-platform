import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tara_core/api/support_api.dart';
import 'package:tara_rider/features/support/support.dart';
import 'package:tara_test/fake_support.dart';
import 'package:tara_ui/components/support_flow.dart';

import 'helpers/fonts.dart';
import 'helpers/harness.dart';
import 'screens_auth_golden_test.dart' show settle;

/// Les demandes de la maquette Livreur-Support (la plus ancienne d'abord : la liste montre
/// la plus récente en haut).
final _tickets = [
  sampleTicket(
    1001,
    subject: 'L’app se ferme seule',
    category: SupportCategory.appBug,
    status: SupportStatus.closed,
    at: DateTime.utc(2026, 11, 2, 9),
  ),
  sampleTicket(
    1002,
    subject: 'Colis abîmé · TR-48211',
    category: SupportCategory.damagedParcel,
    status: SupportStatus.resolved,
    at: DateTime.utc(2026, 11, 14, 9),
  ),
  sampleTicket(
    1003,
    subject: 'Retrait non reçu',
    category: SupportCategory.payment,
    status: SupportStatus.inProgress,
    at: DateTime.utc(2026, 11, 29, 9),
    answered: true,
  ),
];

void main() {
  setUpAll(loadAppFonts);

  for (final brightness in Brightness.values) {
    goldenTest('service client : demandes du livreur ${brightness.name}', (tester) async {
      await pumpVariant(
        tester,
        Variant(brightness, ScreenSize.regular, 1),
        Builder(
          builder: (context) => SupportHomeScreen(
            backend: FakeSupportBackend(tickets: _tickets),
            strings: supportStrings(context),
            categories: riderCategories,
            onBack: () {},
            supportPhone: '+237 2 33 42 00 00',
            onCall: () {},
          ),
        ),
      );
      await settle(tester);
      await expectLater(capture, matchesGoldenFile('goldens/18_service_client/${brightness.name}.png'));
    });
  }
}
