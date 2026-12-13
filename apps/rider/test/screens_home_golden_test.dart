import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tara_core/api/api_exception.dart';
import 'package:tara_core/session/session_store.dart';
import 'package:tara_rider/app/providers.dart';
import 'package:tara_rider/core/api/models.dart';
import 'package:tara_rider/core/location/location_tracker.dart';
import 'package:tara_rider/core/location/online_controller.dart';
import 'package:tara_rider/features/account/vehicle_screen.dart';
import 'package:tara_rider/features/common/status_screen.dart';
import 'package:tara_rider/features/home/home_offline_screen.dart';
import 'package:tara_rider/features/home/home_summary.dart';
import 'package:tara_rider/features/onboarding/documents_controller.dart';
import 'package:tara_test/fake_legal_api.dart';

import 'helpers/fake_rider_api.dart';
import 'helpers/fonts.dart';
import 'helpers/harness.dart';
import 'screens_auth_golden_test.dart' show scoped, settle;
import 'screens_onboarding_golden_test.dart' show FakeDocuments;

const summary = HomeSummary(
  fullName: 'Awa Ngono',
  earnings: 8750,
  delivered: 6,
  onlineSeconds: 4 * 3600 + 35 * 60,
  available: 23500,
);

Widget home({OnlineController? online, Uint8List? photo, FakeRiderApi? api}) => ProviderScope(
  overrides: [
    keyValueStoreProvider.overrideWithValue(MemoryKeyValueStore()),
    riderPhotoProvider.overrideWith((ref) => Stream.value(photo)),
    if (api != null) riderApiProvider.overrideWithValue(api),
    documentsControllerProvider.overrideWith(
      () => FakeDocuments(const DocumentsState(requirements: [], profile: incompleteVehicle)),
    ),
    homeSummaryProvider.overrideWith((ref) async => summary),
    documentLabelsProvider.overrideWith((ref) async => {}),
    legalApiProvider.overrideWithValue(FakeLegalApi(app: 'rider', status: newVersion('rider'))),
    if (online != null) onlineControllerProvider.overrideWithValue(online),
  ],
  child: tabs(0, HomeOfflineScreen(onWentOnline: () {}, onDetails: () {}, now: DateTime(2026, 11, 3, 19))),
);

class _Positions implements PositionSource {
  @override
  Future<LocationAccess> ensureAccess() async => LocationAccess.granted;
  @override
  Future<GeoPoint?> current() async => GeoPoint(latitude: 4.05, longitude: 9.7, recordedAt: DateTime.utc(2026, 11, 3));
  @override
  Stream<GeoPoint> watch({
    required Duration interval,
    required String notificationTitle,
    required String notificationText,
  }) => const Stream.empty();
}

/// Livreur inscrit avant que la marque et la couleur soient obligatoires (R11).
const incompleteVehicle = RiderProfile(
  status: 'ACTIVE',
  vehicleType: 'MOTORBIKE',
  plateNumber: 'LT 482 KQ',
  documents: [],
  missingDocuments: [],
  emergencyContactName: null,
  emergencyContactPhone: null,
);

/// Serveur qui refuse le passage en ligne pour [reasons] (`TERMS`, `VEHICLE`…).
OnlineController blocked(String reasons) => OnlineController(
  positions: _Positions(),
  setPresence: ({required online, required position}) async => throw ApiException(
    code: 'RIDER_NOT_ELIGIBLE',
    message: 'Pas encore éligible',
    status: 422,
    details: {'reasons': reasons},
  ),
  sendPosition: (_) async {},
);

/// Serveur qui refuse le passage en ligne : nouvelle version des conditions à signer.
OnlineController termsBlocked() => OnlineController(
  positions: _Positions(),
  setPresence: ({required online, required position}) async => throw const ApiException(
    code: 'RIDER_NOT_ELIGIBLE',
    message: 'Pas encore éligible',
    status: 422,
    details: {'reasons': 'TERMS'},
  ),
  sendPosition: (_) async {},
);

/// Laisse les photos se décoder (hors de l'horloge simulée du test), puis redessine.
Future<void> decodeImages(WidgetTester tester) async {
  await settle(tester);
  await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 300)));
  await settle(tester);
}

void main() {
  setUpAll(loadAppFonts);

  goldenTest('05 accueil hors ligne : nouvelles conditions à accepter', (tester) async {
    const variant = Variant(Brightness.light, ScreenSize.regular, 1);
    await pumpVariant(tester, variant, home(online: termsBlocked()));
    await settle(tester);
    await tester.tap(find.text('Passer en ligne'));
    await settle(tester);
    expect(
      find.text('Nos conditions ont changé : lisez-les et acceptez-les pour recevoir des courses.'),
      findsOneWidget,
    );
    expect(find.text('Pièces à renouveler avant de passer en ligne'), findsNothing);
    await expectLater(capture, matchesGoldenFile('goldens/05_accueil_hors_ligne/conditions_${variant.name}.png'));

    await tester.tap(find.text('Lire et accepter'));
    await settle(tester);
    expect(find.text('Nos conditions ont changé'), findsOneWidget);
    await tester.tap(find.text('Plus tard'));
    await settle(tester);
    expect(find.text('Lire et accepter'), findsNothing);
  });

  for (final brightness in Brightness.values) {
    goldenTest('05 accueil hors ligne : marque et couleur de la moto à donner ${brightness.name}', (tester) async {
      final api = FakeRiderApi();
      final variant = Variant(brightness, ScreenSize.regular, 1);
      await pumpVariant(tester, variant, home(online: blocked('VEHICLE'), api: api));
      await settle(tester);
      await tester.tap(find.text('Passer en ligne'));
      await settle(tester);
      expect(
        find.text(
          "Indiquez la marque et la couleur de votre véhicule : l'expéditeur s'en sert pour vous reconnaître. "
          'Vous pourrez ensuite passer en ligne.',
        ),
        findsOneWidget,
      );
      expect(find.text('Pièces à renouveler avant de passer en ligne'), findsNothing);
      await expectLater(capture, matchesGoldenFile('goldens/05_accueil_hors_ligne/moto_${brightness.name}.png'));

      // « Compléter mon véhicule » : Mon véhicule s'ouvre ; une fois enregistrée, le blocage disparaît.
      await tester.tap(find.text('Compléter mon véhicule'));
      await settle(tester);
      expect(find.byType(VehicleScreen), findsOneWidget);
      await tester.tap(find.text('Rouge'));
      await tester.ensureVisible(find.text('Haojue'));
      await tester.tap(find.text('Haojue'));
      await tester.tap(find.text('Enregistrer'));
      await settle(tester);
      expect(api.vehicles, [('HAOJUE', null, 'RED', 'LT 482 KQ')]);
      expect(find.byType(VehicleScreen), findsNothing);
      expect(find.text('Compléter mon véhicule'), findsNothing);
    });

    goldenTest('05 accueil hors ligne avec la photo du livreur ${brightness.name}', (tester) async {
      final photo = File('test/fixtures/visage.jpg').readAsBytesSync();
      await pumpVariant(tester, Variant(brightness, ScreenSize.regular, 1), home(photo: photo));
      await decodeImages(tester);
      expect(find.text('AN'), findsNothing);
      await expectLater(capture, matchesGoldenFile('goldens/05_accueil_hors_ligne/photo_${brightness.name}.png'));
    });
  }

  for (final brightness in Brightness.values) {
    goldenTest('05 accueil hors ligne : téléphone modifié refusé (L10) ${brightness.name}', (tester) async {
      await pumpVariant(
        tester,
        Variant(brightness, ScreenSize.regular, 1),
        home(online: blocked('DEVICE_MODIFIED'), api: FakeRiderApi()),
      );
      await settle(tester);
      await tester.tap(find.text('Passer en ligne'));
      await settle(tester);
      expect(
        find.text(
          '• Ce téléphone a été modifié. Pour la sécurité des colis et de l’argent, Tara ne fonctionne pas '
          'dessus. Utilisez un téléphone d’origine.',
        ),
        findsOneWidget,
      );
      await expectLater(
        capture,
        matchesGoldenFile('goldens/05_accueil_hors_ligne/telephone_modifie_${brightness.name}.png'),
      );
    });
  }

  goldenTest('05 accueil hors ligne : conditions et moto à la fois', (tester) async {
    const variant = Variant(Brightness.light, ScreenSize.compact, 1.3);
    await pumpVariant(tester, variant, home(online: blocked('TERMS, VEHICLE'), api: FakeRiderApi()));
    await settle(tester);
    await tester.tap(find.text('Passer en ligne'));
    await settle(tester);
    expect(find.text('Lire et accepter'), findsOneWidget);
    expect(find.text('Compléter mon véhicule'), findsOneWidget);
    expect(tester.takeException(), isNull);
    await expectLater(
      capture,
      matchesGoldenFile('goldens/05_accueil_hors_ligne/conditions_et_moto_${variant.name}.png'),
    );
  });

  for (final variant in Variant.matrix) {
    goldenTest('05 accueil hors ligne ${variant.name}', (tester) async {
      await pumpVariant(tester, variant, home());
      await settle(tester);
      expect(tester.takeException(), isNull);
      await expectLater(capture, matchesGoldenFile('goldens/05_accueil_hors_ligne/${variant.name}.png'));
    });
  }

  for (final brightness in Brightness.values) {
    goldenTest('dossier en vérification ${brightness.name}', (tester) async {
      await pumpVariant(
        tester,
        Variant(brightness, ScreenSize.regular, 1),
        scoped(
          StatusScreen(
            title: 'Dossier en cours de vérification',
            body: 'Nous vérifions vos pièces, en général sous 48 h. Vous recevrez un SMS dès que vous pourrez prendre des courses.',
            actionLabel: 'Réessayer',
            onAction: () {},
            linkLabel: 'Se déconnecter',
            onLink: () {},
          ),
        ),
      );
      await settle(tester);
      await expectLater(capture, matchesGoldenFile('goldens/00_verification/${brightness.name}.png'));
    });
  }
}
