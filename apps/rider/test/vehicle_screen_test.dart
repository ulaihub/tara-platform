import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tara_rider/app/providers.dart';
import 'package:tara_rider/core/api/models.dart';
import 'package:tara_rider/features/account/vehicle_screen.dart';

import 'helpers/fake_rider_api.dart';
import 'helpers/fonts.dart';
import 'helpers/harness.dart';
import 'screens_auth_golden_test.dart' show settle;

/// Moto déjà décrite : Haojue blanche.
const vehicleProfile = RiderProfile(
  status: 'ACTIVE',
  vehicleType: 'MOTORBIKE',
  plateNumber: 'LT 482 KQ',
  vehicleBrand: 'HAOJUE',
  vehicleColor: 'WHITE',
  documents: [],
  missingDocuments: [],
  emergencyContactName: null,
  emergencyContactPhone: null,
);

Widget vehicleScreen(FakeRiderApi api, {RiderProfile profile = vehicleProfile, ValueChanged<RiderProfile>? onSaved}) =>
    ProviderScope(
      overrides: [riderApiProvider.overrideWithValue(api)],
      child: VehicleScreen(profile: profile, onBack: () {}, onSaved: onSaved ?? (_) {}),
    );

void main() {
  setUpAll(loadAppFonts);
  vehicleBehaviour();

  for (final variant in Variant.matrix) {
    goldenTest('16 ma moto ${variant.name}', (tester) async {
      await pumpVariant(tester, variant, vehicleScreen(FakeRiderApi()));
      await settle(tester);
      expect(tester.takeException(), isNull);
      await expectLater(capture, matchesGoldenFile('goldens/16_ma_moto/${variant.name}.png'));
    });
  }

  for (final brightness in Brightness.values) {
    goldenTest('16 ma moto « Autre » sans nom ${brightness.name}', (tester) async {
      await pumpVariant(tester, Variant(brightness, ScreenSize.regular, 1), vehicleScreen(FakeRiderApi()));
      await settle(tester);
      await tester.ensureVisible(find.text('Autre'));
      await tester.tap(find.text('Autre'));
      await tester.tap(find.text('Enregistrer'));
      await settle(tester);
      await tester.ensureVisible(find.text('Tapez la marque de votre moto (2 lettres au moins).'));
      await settle(tester);
      expect(tester.takeException(), isNull);
      await expectLater(capture, matchesGoldenFile('goldens/16_ma_moto/autre_${brightness.name}.png'));
    });
  }
}

/// Nombre de lignes d'un texte affiché (1 : aucun mot coupé ni renvoyé à la ligne).
int lines(WidgetTester tester, String text) => tester
    .renderObject<RenderParagraph>(find.text(text))
    .getBoxesForSelection(TextSelection(baseOffset: 0, extentOffset: text.length))
    .map((box) => box.top.round())
    .toSet()
    .length;

void vehicleBehaviour() {
  testWidgets('aucun mot coupé dans les pastilles, petit écran et texte à 130 %', (tester) async {
    await pumpVariant(tester, const Variant(Brightness.light, ScreenSize.compact, 1.3), vehicleScreen(FakeRiderApi()));
    await settle(tester);
    for (final word in ['Blanche', 'Violette', 'Marron', 'Orange', 'Rouge', 'Jialing', 'Zongshen', 'Nanfang']) {
      await tester.ensureVisible(find.text(word));
      expect(lines(tester, word), 1, reason: word);
    }
  });

  testWidgets('marque et couleur obligatoires : rien n’est envoyé sans elles', (tester) async {
    final api = FakeRiderApi();
    const empty = RiderProfile(
      status: 'ACTIVE',
      vehicleType: 'MOTORBIKE',
      plateNumber: 'LT 482 KQ',
      documents: [],
      missingDocuments: [],
      emergencyContactName: null,
      emergencyContactPhone: null,
    );
    await pumpVariant(tester, Variant.matrix.first, vehicleScreen(api, profile: empty));
    await settle(tester);
    await tester.tap(find.text('Enregistrer'));
    await settle(tester);
    expect(api.vehicles, isEmpty);
    expect(find.text('Choisissez la couleur de votre moto.'), findsOneWidget);
    expect(find.text('Choisissez la marque de votre moto.'), findsOneWidget);
  });

  testWidgets('« Autre » ouvre la saisie de la marque, envoyée avec le choix', (tester) async {
    final api = FakeRiderApi();
    RiderProfile? saved;
    await pumpVariant(tester, Variant.matrix.first, vehicleScreen(api, onSaved: (profile) => saved = profile));
    await settle(tester);
    expect(find.byKey(const ValueKey('vehicle-brand-other')), findsNothing);
    await tester.ensureVisible(find.text('Autre'));
    await tester.tap(find.text('Autre'));
    await settle(tester);
    final field = find.byKey(const ValueKey('vehicle-brand-other'));
    expect(field, findsOneWidget);

    // Sans nom tapé : refusé, avec la raison.
    await tester.tap(find.text('Enregistrer'));
    await settle(tester);
    expect(api.vehicles, isEmpty);
    expect(find.text('Tapez la marque de votre moto (2 lettres au moins).'), findsOneWidget);

    await tester.enterText(find.descendant(of: field, matching: find.byType(EditableText)), '  Zongshen  Max ');
    await tester.tap(find.text('Enregistrer'));
    await settle(tester);
    expect(api.vehicles, [('OTHER', 'Zongshen Max', 'WHITE', 'LT 482 KQ')]);
    expect(saved?.vehicleBrandOther, 'Zongshen Max');
  });

  testWidgets('une marque de la liste n’envoie pas de nom tapé', (tester) async {
    final api = FakeRiderApi();
    await pumpVariant(tester, Variant.matrix.first, vehicleScreen(api));
    await settle(tester);
    await tester.ensureVisible(find.text('Zongshen'));
    await tester.tap(find.text('Zongshen'));
    await tester.tap(find.text('Enregistrer'));
    await settle(tester);
    expect(api.vehicles, [('ZONGSHEN', null, 'WHITE', 'LT 482 KQ')]);
  });
}
