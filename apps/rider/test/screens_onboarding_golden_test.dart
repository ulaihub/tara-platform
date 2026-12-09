import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tara_core/session/session_store.dart';
import 'package:tara_rider/app/providers.dart';
import 'package:tara_rider/core/api/models.dart';
import 'package:tara_rider/features/onboarding/documents_controller.dart';
import 'package:tara_rider/features/onboarding/documents_screen.dart';
import 'package:tara_rider/features/onboarding/profile_screen.dart';

import 'helpers/fake_rider_api.dart';
import 'helpers/fonts.dart';
import 'helpers/harness.dart';
import 'screens_auth_golden_test.dart' show scoped, settle;

void main() {
  setUpAll(loadAppFonts);
  documentsGoldens();

  profileBehaviour();

  for (final variant in Variant.matrix) {
    goldenTest('03 profil ${variant.name}', (tester) async {
      await pumpVariant(tester, variant, scoped(ProfileScreen(onDone: () {}, onBack: () {})));
      await settle(tester);
      expect(tester.takeException(), isNull);
      await expectLater(capture, matchesGoldenFile('goldens/03_profil/${variant.name}.png'));
    });
  }

  // Écran entier (défilement déplié) avec les erreurs de saisie, pour la revue.
  for (final brightness in Brightness.values) {
    goldenTest('03 profil complet ${brightness.name}', (tester) async {
      final variant = Variant(brightness, ScreenSize.regular, 1);
      await pumpVariant(
        tester,
        variant,
        scoped(ProfileScreen(onDone: () {}, onBack: () {})),
        surface: const Size(390, 2080),
      );
      await tester.enterText(find.byType(EditableText).at(0), 'Awa');
      await tester.enterText(find.byType(EditableText).at(5), 'Mama');
      await tester.tap(find.text('Continuer'));
      await settle(tester);
      expect(find.text('Obligatoire'), findsWidgets);
      // Marque et couleur obligatoires (R11).
      expect(find.text('Choisissez la couleur de votre véhicule.'), findsOneWidget);
      expect(find.text('Choisissez la marque de votre véhicule.'), findsOneWidget);
      await expectLater(capture, matchesGoldenFile('goldens/03_profil/complet_erreurs_${brightness.name}.png'));
    });
  }
}

void profileBehaviour() {
  testWidgets('inscription : la couleur et la marque tapée (« Autre ») partent avec la candidature', (tester) async {
    final api = FakeRiderApi();
    var done = false;
    await pumpVariant(
      tester,
      Variant.matrix.first,
      ProviderScope(
        overrides: [
          keyValueStoreProvider.overrideWithValue(MemoryKeyValueStore()),
          riderApiProvider.overrideWithValue(api),
        ],
        child: ProfileScreen(onDone: () => done = true, onBack: () {}),
      ),
    );
    await settle(tester);
    await tester.enterText(find.byType(EditableText).at(0), 'Awa');
    await tester.enterText(find.byType(EditableText).at(1), 'Ngono');
    await tester.ensureVisible(find.text('Continuer'));
    await tester.tap(find.text('Continuer'));
    await settle(tester);
    // Sans couleur ni marque : rien n'est envoyé.
    expect(api.applications, isEmpty);
    await tester.ensureVisible(find.text('Violette'));
    await tester.tap(find.text('Violette'));
    await tester.ensureVisible(find.text('Autre'));
    await tester.tap(find.text('Autre'));
    await settle(tester);
    await tester.enterText(
      find.descendant(of: find.byKey(const ValueKey('vehicle-brand-other')), matching: find.byType(EditableText)),
      'Zongshen',
    );
    await tester.ensureVisible(find.text('Continuer'));
    await tester.tap(find.text('Continuer'));
    await settle(tester);
    expect(done, isTrue);
    expect(api.applications.last, containsPair('vehicleBrand', 'OTHER'));
    expect(api.applications.last, containsPair('vehicleBrandOther', 'Zongshen'));
    expect(api.applications.last, containsPair('vehicleColor', 'VIOLET'));
  });

  testWidgets('inscription en utilitaire : marques d’utilitaires, pièces annoncées (R12)', (tester) async {
    final api = FakeRiderApi();
    await pumpVariant(
      tester,
      Variant.matrix.first,
      ProviderScope(
        overrides: [
          keyValueStoreProvider.overrideWithValue(MemoryKeyValueStore()),
          riderApiProvider.overrideWithValue(api),
        ],
        child: ProfileScreen(onDone: () {}, onBack: () {}),
      ),
    );
    await settle(tester);
    await tester.enterText(find.byType(EditableText).at(0), 'Awa');
    await tester.enterText(find.byType(EditableText).at(1), 'Ngono');
    await tester.ensureVisible(find.text('Haojue'));
    await tester.tap(find.text('Haojue'));
    await tester.ensureVisible(find.text('Utilitaire'));
    await tester.tap(find.text('Utilitaire'));
    await settle(tester);
    expect(find.text('Haojue'), findsNothing);
    expect(find.textContaining('permis B et visite technique'), findsOneWidget);
    await tester.ensureVisible(find.text('Blanche'));
    await tester.tap(find.text('Blanche'));
    await tester.ensureVisible(find.text('Foton'));
    await tester.tap(find.text('Foton'));
    await tester.ensureVisible(find.text('Continuer'));
    await tester.tap(find.text('Continuer'));
    await settle(tester);
    expect(api.applications.last, containsPair('vehicleType', 'VAN'));
    expect(api.applications.last, containsPair('vehicleBrand', 'FOTON'));
  });
}

class FakeDocuments extends DocumentsController {
  FakeDocuments(this.fixed);
  final DocumentsState fixed;
  @override
  Future<DocumentsState> build() async => fixed;
}

DocumentRequirement requirement(List<(String, String, String, bool)> options) => DocumentRequirement([
  for (final (type, fr, en, expiry) in options)
    DocumentOption(type: type, labelFr: fr, labelEn: en, asksExpiry: expiry),
]);

final sampleDocuments = DocumentsState(
  requirements: [
    requirement([('NATIONAL_ID_FRONT', 'CNI (recto)', 'National ID (front)', true)]),
    requirement([('NATIONAL_ID_BACK', 'CNI (verso)', 'National ID (back)', false)]),
    requirement([('DRIVING_LICENSE', 'Permis de conduire', 'Driving licence', true)]),
    requirement([
      ('VEHICLE_REGISTRATION', 'Carte grise', 'Vehicle registration', false),
      ('VEHICLE_RENTAL_CONTRACT', 'Contrat de location', 'Rental contract', true),
    ]),
    requirement([('INSURANCE', 'Assurance', 'Insurance', true)]),
    requirement([('SELFIE', 'Photo du visage', 'Selfie', false)]),
    requirement([('CRIMINAL_RECORD', 'Casier judiciaire', 'Criminal record', false)]),
  ],
  profile: const RiderProfile(
    status: 'PENDING',
    vehicleType: 'MOTORBIKE',
    documents: [
      KycDocument(type: 'NATIONAL_ID_FRONT', status: 'APPROVED', rejectionReason: null),
      KycDocument(type: 'NATIONAL_ID_BACK', status: 'PENDING', rejectionReason: null),
      KycDocument(
        type: 'VEHICLE_REGISTRATION',
        status: 'REJECTED',
        rejectionReason: 'Photo floue : reprenez-la en pleine lumière.',
      ),
      KycDocument(type: 'CRIMINAL_RECORD', status: 'EXPIRED', rejectionReason: null),
    ],
    missingDocuments: [],
    emergencyContactName: null,
    emergencyContactPhone: null,
  ),
  uploads: const {'DRIVING_LICENSE': .62},
);

/// Utilitaire (R12) : permis B, visite technique ; assurance des marchandises conseillée.
final vanDocuments = DocumentsState(
  requirements: [
    requirement([('NATIONAL_ID_FRONT', 'CNI (recto)', 'National ID (front)', true)]),
    requirement([('NATIONAL_ID_BACK', 'CNI (verso)', 'National ID (back)', false)]),
    requirement([('DRIVING_LICENSE_B', 'Permis de conduire (B)', 'Driving licence (B)', true)]),
    requirement([
      ('VEHICLE_REGISTRATION', 'Carte grise', 'Vehicle registration', false),
      ('VEHICLE_RENTAL_CONTRACT', 'Contrat de location', 'Rental contract', true),
    ]),
    requirement([('INSURANCE', 'Assurance', 'Insurance', true)]),
    requirement([('TECHNICAL_INSPECTION', 'Visite technique', 'Roadworthiness test', true)]),
    requirement([('SELFIE', 'Photo du visage', 'Selfie', false)]),
    requirement([('CRIMINAL_RECORD', 'Casier judiciaire', 'Criminal record', false)]),
    const DocumentRequirement(optional: true, [
      DocumentOption(
        type: 'GOODS_INSURANCE',
        labelFr: 'Assurance des marchandises',
        labelEn: 'Goods-in-transit insurance',
        asksExpiry: true,
      ),
    ]),
  ],
  profile: const RiderProfile(
    status: 'PENDING',
    vehicleType: 'VAN',
    documents: [],
    missingDocuments: [],
    emergencyContactName: null,
    emergencyContactPhone: null,
  ),
);

Widget documents([DocumentsState? state]) => ProviderScope(
  overrides: [
    keyValueStoreProvider.overrideWithValue(MemoryKeyValueStore()),
    documentsControllerProvider.overrideWith(() => FakeDocuments(state ?? sampleDocuments)),
  ],
  child: DocumentsScreen(onDone: () {}, onBack: () {}),
);

void documentsGoldens() {
  for (final variant in Variant.matrix) {
    goldenTest('04 pièces ${variant.name}', (tester) async {
      await pumpVariant(tester, variant, documents());
      await settle(tester);
      expect(tester.takeException(), isNull);
      await expectLater(capture, matchesGoldenFile('goldens/04_pieces/${variant.name}.png'));
    });
  }
  for (final brightness in Brightness.values) {
    goldenTest('04 pièces complet ${brightness.name}', (tester) async {
      await pumpVariant(
        tester,
        Variant(brightness, ScreenSize.regular, 1),
        documents(),
        surface: const Size(390, 1500),
      );
      await settle(tester);
      await expectLater(capture, matchesGoldenFile('goldens/04_pieces/complet_${brightness.name}.png'));
    });
    goldenTest('04 pièces utilitaire ${brightness.name}', (tester) async {
      await pumpVariant(
        tester,
        Variant(brightness, ScreenSize.regular, 1),
        documents(vanDocuments),
        surface: const Size(390, 1700),
      );
      await settle(tester);
      expect(find.text('Conseillé'), findsOneWidget);
      // 8 pièces exigées : l'assurance des marchandises ne compte pas.
      expect(vanDocuments.requiredCount, 8);
      expect(vanDocuments.complete, isFalse);
      await expectLater(capture, matchesGoldenFile('goldens/04_pieces/utilitaire_${brightness.name}.png'));
    });
  }
}
