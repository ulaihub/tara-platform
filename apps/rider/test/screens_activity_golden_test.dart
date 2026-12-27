import 'dart:convert';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:tara_core/session/session_store.dart';
import 'package:tara_rider/app/providers.dart';
import 'package:tara_rider/core/api/models.dart';
import 'package:tara_rider/features/activity/activity_screen.dart';
import 'package:tara_rider/features/activity/deposit_screen.dart';
import 'package:tara_rider/features/activity/withdraw_screen.dart';
import 'package:tara_rider/features/common/pin.dart';
import 'package:tara_test/fake_pin.dart';
import 'package:tara_ui/components/pin_flow.dart';

import 'helpers/fake_rider_api.dart';
import 'helpers/fonts.dart';
import 'helpers/harness.dart';
import 'helpers/orders.dart';
import 'screens_auth_golden_test.dart' show settle;

/// Mercredi 4 novembre 2026, 15:10 (heure du téléphone).
final activityNow = DateTime(2026, 11, 4, 15, 10);

Earnings earningsOf(String period, String bucket, List<(DateTime, int, int)> series) => Earnings(
  period: period,
  delivered: series.fold(0, (sum, item) => sum + item.$3),
  failed: 0,
  earnings: series.fold(0, (sum, item) => sum + item.$2),
  cashCollected: 0,
  onlineSeconds: 0,
  bucket: bucket,
  series: [for (final (start, earnings, delivered) in series) EarningsBucket(start, earnings, delivered)],
);

RiderOrder finished({
  required String id,
  required String status,
  required DateTime at,
  required String from,
  required String to,
  int earning = 1500,
  Json? collected,
}) {
  final json = orderJson(id: id, status: status);
  return RiderOrder.fromJson({
    ...json,
    'riderEarning': earning,
    'completedAt': at.toUtc().toIso8601String(),
    'collected': collected,
    'pickup': {
      ...json['pickup']! as Json,
      'neighborhood': {'id': 'n1', 'name': from},
    },
    'dropoff': {
      ...json['dropoff']! as Json,
      'neighborhood': {'id': 'n2', 'name': to},
    },
  });
}

/// [legacyCash] : espèces encaissées avant le solde prépayé, encore à reverser.
FakeRiderApi activityApi({bool legacyCash = false}) {
  final api = FakeRiderApi()
    ..wallet0 = legacyCash
        ? RiderWallet(
            earnings: 9000,
            available: 0,
            cashHeld: 37500,
            cashLimit: 50000,
            cashDueBy: DateTime(2026, 11, 5, 9, 40),
          )
        : const RiderWallet(
            earnings: 42000,
            reserved: 12500,
            available: 29500,
            cashHeld: 0,
            cashLimit: 50000,
            withdrawalFreeFrom: 50000,
            withdrawalFeeBps: 250,
            withdrawalFeeSharePercent: 50,
          )
    ..earningsByPeriod['day'] = earningsOf('day', 'two_hours', [
      for (final (hour, value, count) in [
        (6, 0, 0),
        (8, 1500, 1),
        (10, 0, 0),
        (12, 2250, 1),
        (14, 3000, 2),
        (16, 0, 0),
        (18, 0, 0),
        (20, 0, 0),
      ])
        (DateTime(2026, 11, 4, hour), value, count),
    ])
    ..earningsByPeriod['week'] = earningsOf('week', 'day', [
      for (final (day, value, count) in [
        (2, 7800, 5),
        (3, 11250, 8),
        (4, 6750, 4),
        (5, 0, 0),
        (6, 0, 0),
        (7, 0, 0),
        (8, 0, 0),
      ])
        (DateTime(2026, 11, day), value, count),
    ])
    ..earningsByPeriod['month'] = earningsOf('month', 'week', [
      for (final (day, value, count) in [(1, 9300, 6), (8, 0, 0), (15, 0, 0), (22, 0, 0), (29, 0, 0)])
        (DateTime(2026, 11, day), value, count),
    ])
    ..finished = [
      finished(
        id: '00000000-0000-4000-8000-0000000000c1',
        status: 'DELIVERED',
        at: DateTime(2026, 11, 4, 14, 52),
        from: 'Akwa',
        to: 'Bonapriso',
        collected: {'amount': 12500, 'method': 'CASH'},
      ),
      finished(
        id: '00000000-0000-4000-8000-0000000000c2',
        status: 'DELIVERED',
        at: DateTime(2026, 11, 4, 13, 20),
        from: 'Bali',
        to: 'Deïdo',
        earning: 1250,
        collected: {'amount': 8000, 'method': 'MOBILE_MONEY'},
      ),
      finished(
        id: '00000000-0000-4000-8000-0000000000c3',
        status: 'RETURNED',
        at: DateTime(2026, 11, 4, 11, 5),
        from: 'Bonamoussadi',
        to: 'Makepe',
        earning: 750,
      ),
      finished(
        id: '00000000-0000-4000-8000-0000000000c4',
        status: 'CANCELLED',
        at: DateTime(2026, 11, 3, 18, 40),
        from: 'Akwa',
        to: 'Bépanda',
      ),
    ];
  return api;
}

/// Activité ; [shown] : solde déjà affiché (code secret donné plus tôt), sinon masqué.
Widget activity(FakeRiderApi api, {bool shown = false, int feeBps = 0}) => ProviderScope(
  overrides: [
    keyValueStoreProvider.overrideWithValue(
      MemoryKeyValueStore()
        ..values['tara.rider-config'] = jsonEncode({...RiderConfigController.fallback, 'mobileMoneyFeeBps': feeBps}),
    ),
    riderApiProvider.overrideWithValue(api),
    ...pinOverrides(api, shown: shown),
  ],
  child: tabs(1, ActivityScreen(now: () => activityNow)),
);

/// Code secret, empreinte et lecture du SMS sans réseau : code « 2580 » déjà choisi.
List<Override> pinOverrides(FakeRiderApi api, {bool shown = false}) => [
  pinApiProvider.overrideWithValue(api.pins ??= FakePinApi()),
  biometricsProvider.overrideWithValue(FakeBiometrics(present: false)),
  smsCodeReaderProvider.overrideWithValue(FakeSmsCodeReader()),
  balanceVisibilityProvider.overrideWith((ref) {
    final visibility = BalanceVisibility();
    if (shown) visibility.show();
    ref.onDispose(visibility.dispose);
    return visibility;
  }),
];

void main() {
  setUpAll(loadAppFonts);

  for (final variant in Variant.matrix) {
    goldenTest('13 activité ${variant.name}', (tester) async {
      await pumpVariant(tester, variant, activity(activityApi()));
      await settle(tester);
      expect(tester.takeException(), isNull);
      expect(find.text('Mes gains'), findsOneWidget);
      // Semaine du lundi 2 au dimanche 8 novembre : mercredi 4 allumé, jours à venir en pointillés.
      expect(find.text('Mercredi 4 nov. · aujourd’hui'), findsOneWidget);
      expect(find.text('25\u00a0800\u00a0F'), findsOneWidget);
      await expectLater(capture, matchesGoldenFile('goldens/13_activite/${variant.name}.png'));
    });

    goldenTest('13 activité jour touché ${variant.name}', (tester) async {
      await pumpVariant(tester, variant, activity(activityApi()));
      await settle(tester);
      await tester.tap(find.text('Mar'));
      await settle(tester);
      expect(tester.takeException(), isNull);
      expect(find.text('Mardi 3 nov.'), findsOneWidget);
      await expectLater(capture, matchesGoldenFile('goldens/13_activite_semaine/${variant.name}.png'));
    });

    goldenTest('13 recharger ${variant.name}', (tester) async {
      await pumpVariant(tester, variant, activity(activityApi(), feeBps: 600));
      await settle(tester);
      await Scrollable.ensureVisible(tester.element(find.text('Recharger')), alignment: .3);
      await tester.pump();
      await settle(tester);
      await tester.tap(find.text('Recharger'));
      await settle(tester);
      expect(tester.takeException(), isNull);
      expect(find.byType(DepositScreen), findsOneWidget);
      expect(find.text('Recharger mon solde'), findsOneWidget);
      await expectLater(capture, matchesGoldenFile('goldens/13_recharger/${variant.name}.png'));
    });

    goldenTest('13 code secret ${variant.name}', (tester) async {
      // Écran rendu seul (la capture ne voit pas les pages ouvertes par-dessus) : empreinte
      // activée sur ce téléphone, deux chiffres tapés.
      final biometrics = FakeBiometrics(accept: false);
      await pumpVariant(
        tester,
        variant,
        Builder(
          builder: (context) => PinScreen<bool>(
            services: PinServices(
              api: FakePinApi(key: 'cle-empreinte'),
              biometrics: biometrics,
              sms: FakeSmsCodeReader(),
              strings: pinStrings(context),
            ),
            reason: 'Pour voir votre solde',
            action: (_) async => true,
          ),
        ),
      );
      await settle(tester);
      await enterPin(tester, '25');
      expect(biometrics.prompts, 1);
      expect(tester.takeException(), isNull);
      await expectLater(capture, matchesGoldenFile('goldens/13_code_secret/${variant.name}.png'));
    });

    goldenTest('13 retirer ${variant.name}', (tester) async {
      // Solde déjà affiché avec le code secret : l'écran de retrait s'ouvre directement.
      await pumpVariant(tester, variant, activity(activityApi(), shown: true));
      await settle(tester);
      await Scrollable.ensureVisible(tester.element(find.text('Retirer')), alignment: .3);
      await tester.pump();
      await settle(tester);
      await tester.tap(find.text('Retirer'));
      await settle(tester);
      expect(tester.takeException(), isNull);
      expect(find.byType(WithdrawScreen), findsOneWidget);
      // 29 500 F sous le seuil gratuit : 720 F de frais Mobile Money, 360 F à la charge du livreur.
      expect(find.text('Recevoir 29\u00a0140\u00a0F'), findsOneWidget);
      await expectLater(capture, matchesGoldenFile('goldens/13_retirer/${variant.name}.png'));
    });

    goldenTest('13 reverser ${variant.name}', (tester) async {
      await pumpVariant(tester, variant, activity(activityApi(legacyCash: true)));
      await settle(tester);
      await Scrollable.ensureVisible(tester.element(find.text('Reverser')), alignment: .3);
      await tester.pump();
      await settle(tester);
      await tester.tap(find.text('Reverser'));
      await settle(tester);
      expect(tester.takeException(), isNull);
      expect(find.byType(DepositScreen), findsOneWidget);
      await expectLater(capture, matchesGoldenFile('goldens/13_reverser/${variant.name}.png'));
    });
  }
}
