import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:tara_core/api/api_exception.dart';
import 'package:tara_core/session/session_store.dart';
import 'package:tara_rider/app/providers.dart';
import 'package:tara_rider/core/api/models.dart';
import 'package:tara_rider/core/course/active_order.dart';
import 'package:tara_rider/core/offline/action_queue.dart';
import 'package:tara_rider/features/account/account_screen.dart';
import 'package:tara_rider/features/account/close_account_screen.dart';
import 'package:tara_rider/features/account/emergency_contact_screen.dart';
import 'package:tara_rider/features/onboarding/documents_controller.dart';
import 'package:tara_rider/features/onboarding/documents_screen.dart';
import 'package:tara_test/fake_legal_api.dart';
import 'package:tara_test/fake_pin.dart';

import 'helpers/fake_rider_api.dart';
import 'helpers/fonts.dart';
import 'helpers/harness.dart';
import 'screens_auth_golden_test.dart' show settle;
import 'screens_home_golden_test.dart' show decodeImages;
import 'screens_onboarding_golden_test.dart' show FakeDocuments, requirement;

final accountRequirements = [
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
];

/// Dossier du livreur : pièces validées, sauf la carte grise refusée si [rejected].
RiderProfile accountProfile({bool rejected = true, String? contactName = 'Paul Ekwalla'}) => RiderProfile(
  status: 'ACTIVE',
  vehicleType: 'MOTORBIKE',
  plateNumber: 'LT 482 KQ',
  documents: [
    for (final group in accountRequirements)
      KycDocument(
        type: group.options.first.type,
        status: rejected && group.options.first.type == 'VEHICLE_REGISTRATION' ? 'REJECTED' : 'APPROVED',
        rejectionReason: rejected && group.options.first.type == 'VEHICLE_REGISTRATION'
            ? 'Photo floue : reprenez-la en pleine lumière.'
            : null,
      ),
  ],
  missingDocuments: const [],
  emergencyContactName: contactName,
  emergencyContactPhone: contactName == null ? null : '+237699112233',
);

/// Services du profil, sans réseau ni minuterie.
class AccountHarness {
  AccountHarness({bool rejected = true, String? contactName = 'Paul Ekwalla'})
    : api = FakeRiderApi(),
      documents = DocumentsState(
        requirements: accountRequirements,
        profile: accountProfile(rejected: rejected, contactName: contactName),
      ) {
    store.values['tara.rider-config'] = jsonEncode({
      'country': {'code': 'CM', 'dialCode': '+237', 'currency': 'XAF'},
      'safetyHotline': '+237640114064',
      'supportPhone': '+237233420000',
      'mobileMoneyOperators': [
        {'code': 'MTN', 'name': 'MTN MoMo'},
        {'code': 'ORANGE', 'name': 'Orange Money'},
      ],
      'offerTimeoutSeconds': 30,
    });
  }

  final store = MemoryKeyValueStore();
  final FakeRiderApi api;
  final DocumentsState documents;
  late final queue = ActionQueue(store: store, send: (_, _) async => null, upload: (path) async => path);
  late final active = ActiveOrderController(
    store: store,
    fetchActive: () async => [],
    fetchOrder: (_) async => throw const ApiException(code: ApiException.network, message: ''),
    hasPendingActions: (id) => queue.forOrder(id).any((a) => !a.failed),
  );

  /// Photo du profil (R10) ; null : initiales.
  Uint8List? photo;

  List<Override> get overrides => [
    keyValueStoreProvider.overrideWithValue(store),
    riderPhotoProvider.overrideWith((ref) => Stream.value(photo)),
    riderApiProvider.overrideWithValue(api),
    documentsControllerProvider.overrideWith(() => FakeDocuments(documents)),
    appVersionProvider.overrideWith((ref) async => '1.0.0 (12)'),
    actionQueueProvider.overrideWithValue(queue),
    activeOrderProvider.overrideWithValue(active),
    legalApiProvider.overrideWithValue(FakeLegalApi(app: 'rider')),
    // Code secret choisi, empreinte disponible sur ce téléphone.
    pinApiProvider.overrideWithValue(api.pins ??= FakePinApi()),
    biometricsProvider.overrideWithValue(FakeBiometrics()),
    smsCodeReaderProvider.overrideWithValue(FakeSmsCodeReader()),
  ];

  Widget screen({List<Override> extra = const []}) => ProviderScope(
    overrides: [...overrides, ...extra],
    child: tabs(2, AccountScreen(pickPhoto: ({required selfie}) async => null)),
  );
}

/// Solde sous le minimum de retrait du prestataire (décision du 30/11).
const smallBalance = RiderWallet(
  earnings: 1200,
  available: 1200,
  cashHeld: 0,
  cashLimit: 25000,
  withdrawalMinimum: 30000,
);

/// Profil, puis « Fermer mon compte ».
Future<void> openCloseAccount(WidgetTester tester, Brightness brightness, AccountHarness harness) async {
  await pumpVariant(tester, Variant(brightness, ScreenSize.regular, 1), harness.screen());
  await settle(tester);
  await tester.scrollUntilVisible(find.text('Fermer mon compte'), 120, scrollable: find.byType(Scrollable).first);
  await settle(tester);
  await tester.tap(find.text('Fermer mon compte'));
  await settle(tester);
  expect(tester.takeException(), isNull);
  expect(find.byType(CloseAccountScreen), findsOneWidget);
}

void main() {
  setUpAll(loadAppFonts);

  testWidgets('fermer le compte : chaque blocage dit quoi faire, le petit solde mène au service client', (
    tester,
  ) async {
    final calls = <Uri>[];
    final harness = AccountHarness()..api.wallet0 = smallBalance;
    await pumpVariant(
      tester,
      Variant.matrix.first,
      harness.screen(
        extra: [
          launcherProvider.overrideWithValue((uri) async {
            calls.add(uri);
            return true;
          }),
        ],
      ),
    );
    await settle(tester);
    await tester.scrollUntilVisible(find.text('Fermer mon compte'), 120, scrollable: find.byType(Scrollable).first);
    await settle(tester);
    await tester.tap(find.text('Fermer mon compte'));
    await settle(tester);
    expect(find.text('Aucune course en cours'), findsOneWidget);
    expect(find.text('Rien à reverser à Tara'), findsOneWidget);
    expect(
      find.text(
        'Moins que le plus petit retrait Mobile Money (30 000 F) : appelez le service client de Tara '
        'pour les récupérer avant de fermer votre compte.',
      ),
      findsOneWidget,
    );
    // Plus de « retirez-les d'abord » sous le minimum.
    expect(find.textContaining('Retirez-les'), findsNothing);
    await tester.tap(find.text('Appeler le service client'));
    expect(calls, [Uri(scheme: 'tel', path: '+237233420000')]);
  });

  testWidgets('fermer le compte : solde retirable, dette', (tester) async {
    final harness = AccountHarness()
      ..api.wallet0 = const RiderWallet(
        earnings: 45000,
        available: 45000,
        cashHeld: 3000,
        cashLimit: 25000,
        withdrawalMinimum: 30000,
      );
    await openCloseAccount(tester, Brightness.light, harness);
    expect(find.text('Vous devez 3 000 F à Tara'), findsOneWidget);
    expect(find.text('Il vous reste 45 000 F'), findsOneWidget);
    expect(find.text('Retirez-les d’abord vers votre Mobile Money (onglet Activité).'), findsOneWidget);
    expect(find.text('Appeler le service client'), findsNothing);
  });

  for (final variant in Variant.matrix) {
    goldenTest('16 profil ${variant.name}', (tester) async {
      await pumpVariant(tester, variant, AccountHarness().screen());
      await settle(tester);
      expect(tester.takeException(), isNull);
      expect(find.text('1 pièce à renvoyer'), findsOneWidget);
      await expectLater(capture, matchesGoldenFile('goldens/16_profil/${variant.name}.png'));
    });

    goldenTest('16 contact d’urgence ${variant.name}', (tester) async {
      await pumpVariant(tester, variant, AccountHarness().screen());
      await settle(tester);
      await tester.scrollUntilVisible(find.text('Contact d’urgence'), 120, scrollable: find.byType(Scrollable).first);
      await Scrollable.ensureVisible(tester.element(find.text('Contact d’urgence')), alignment: .3);
      await tester.pump();
      await settle(tester);
      await tester.tap(find.text('Contact d’urgence'));
      await settle(tester);
      expect(tester.takeException(), isNull);
      expect(find.byType(EmergencyContactScreen), findsOneWidget);
      await expectLater(capture, matchesGoldenFile('goldens/16_contact_urgence/${variant.name}.png'));
    });

    goldenTest('16 pièces depuis le profil ${variant.name}', (tester) async {
      await pumpVariant(tester, variant, AccountHarness().screen());
      await settle(tester);
      await tester.scrollUntilVisible(find.text('Renvoyer'), 120, scrollable: find.byType(Scrollable).first);
      await settle(tester);
      await tester.tap(find.text('Renvoyer'));
      await settle(tester);
      expect(tester.takeException(), isNull);
      expect(find.byType(DocumentsScreen), findsOneWidget);
      await expectLater(capture, matchesGoldenFile('goldens/16_pieces_profil/${variant.name}.png'));
    });
  }

  for (final brightness in Brightness.values) {
    goldenTest('16 fermer mon compte ${brightness.name}', (tester) async {
      // Maquette : 1 200 F restent, moins que le plus petit retrait (30 000 F).
      final harness = AccountHarness()..api.wallet0 = smallBalance;
      await openCloseAccount(tester, brightness, harness);
      expect(find.text('Il vous reste 1 200 F'), findsOneWidget);
      expect(find.text('Appeler le service client'), findsOneWidget);
      await expectLater(capture, matchesGoldenFile('goldens/16_fermer_compte/${brightness.name}.png'));
    });

    goldenTest('16 fermer mon compte, solde à 0 F ${brightness.name}', (tester) async {
      final harness = AccountHarness()
        ..api.wallet0 = const RiderWallet(
          earnings: 0,
          available: 0,
          cashHeld: 0,
          cashLimit: 25000,
          withdrawalMinimum: 30000,
        );
      await openCloseAccount(tester, brightness, harness);
      expect(find.text('Solde à 0 F'), findsOneWidget);
      expect(find.text('Appeler le service client'), findsNothing);
      await expectLater(capture, matchesGoldenFile('goldens/16_fermer_compte/vide_${brightness.name}.png'));
    });

    goldenTest('16 profil complet ${brightness.name}', (tester) async {
      await pumpVariant(
        tester,
        Variant(brightness, ScreenSize.regular, 1),
        AccountHarness(rejected: false).screen(),
        surface: const Size(390, 1840),
      );
      await settle(tester);
      expect(tester.takeException(), isNull);
      expect(find.text('1 pièce à renvoyer'), findsNothing);
      expect(find.text('Compte actif'), findsOneWidget);
      await expectLater(capture, matchesGoldenFile('goldens/16_profil/complet_${brightness.name}.png'));
    });

    goldenTest('16 profil avec la photo du livreur ${brightness.name}', (tester) async {
      final harness = AccountHarness(rejected: false)..photo = File('test/fixtures/visage.jpg').readAsBytesSync();
      await pumpVariant(tester, Variant(brightness, ScreenSize.regular, 1), harness.screen());
      await decodeImages(tester);
      expect(tester.takeException(), isNull);
      // La photo remplace les initiales, dans le même anneau.
      expect(find.text('AN'), findsNothing);
      expect(find.byType(Image), findsWidgets);
      await expectLater(capture, matchesGoldenFile('goldens/16_profil/photo_${brightness.name}.png'));
    });
  }
}
