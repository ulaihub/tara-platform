import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tara_core/api/api_exception.dart';
import 'package:tara_core/api/models.dart';
import 'package:tara_core/session/session_store.dart';
import 'package:tara_rider/app/providers.dart';
import 'package:tara_rider/core/location/location_tracker.dart';
import 'package:tara_rider/features/home/home_online_screen.dart';
import 'package:tara_rider/features/home/home_summary.dart';
import 'package:tara_rider/features/map/propose_landmark_sheet.dart';
import 'package:tara_rider/features/map/tara_map.dart';

import 'helpers/fake_rider_api.dart';
import 'helpers/fonts.dart';
import 'helpers/harness.dart';
import 'screens_auth_golden_test.dart' show settle;
import 'screens_home_golden_test.dart' show summary;

class _Positions implements PositionSource {
  _Positions(this.point);
  final GeoPoint? point;
  @override
  Future<LocationAccess> ensureAccess() async => LocationAccess.granted;
  @override
  Future<GeoPoint?> current() async => point;
  @override
  Stream<GeoPoint> watch({
    required Duration interval,
    required String notificationTitle,
    required String notificationText,
  }) => const Stream.empty();
}

/// API sans réseau : garde les repères proposés.
class _Api extends FakeRiderApi {
  final sent = <(String, double, double)>[];
  bool known = false;
  ApiException? failure;

  @override
  Future<bool> proposeLandmark(String name, GeoPoint position) async {
    if (failure != null) throw failure!;
    sent.add((name, position.latitude, position.longitude));
    return known;
  }
}

final _here = GeoPoint(latitude: 4.0512, longitude: 9.7006, recordedAt: DateTime.utc(2026, 12, 8));

Widget _screen(_Api api, {GeoPoint? position}) => ProviderScope(
  overrides: [
    keyValueStoreProvider.overrideWithValue(MemoryKeyValueStore()),
    riderApiProvider.overrideWithValue(api),
    positionSourceProvider.overrideWithValue(_Positions(position)),
  ],
  child: Scaffold(
    body: Builder(
      builder: (context) => Center(
        child: TextButton(onPressed: () => showProposeLandmarkSheet(context), child: const Text('ouvrir')),
      ),
    ),
  ),
);

void main() {
  setUpAll(loadAppFonts);

  testWidgets('le livreur envoie un repère à sa position : merci, l’équipe va vérifier', (tester) async {
    final api = _Api();
    await pumpVariant(tester, Variant.matrix.first, _screen(api, position: _here));
    await tester.tap(find.text('ouvrir'));
    await settle(tester);
    expect(find.text('Proposer un repère'), findsOneWidget);

    // Nom trop court : rien n'est envoyé.
    await tester.enterText(find.byType(TextField), 'Ca');
    await tester.tap(find.text('Envoyer'));
    await tester.pump();
    expect(find.text('Donnez le nom du lieu (3 lettres au moins).'), findsOneWidget);
    expect(api.sent, isEmpty);

    await tester.enterText(find.byType(TextField), '  Carrefour Excellence ');
    await tester.tap(find.text('Envoyer'));
    await settle(tester);
    expect(api.sent, [('Carrefour Excellence', 4.0512, 9.7006)]);
    expect(find.text('Merci ! L’équipe Tara va vérifier ce repère.'.replaceAll('’', "'")), findsOneWidget);
  });

  Future<void> sendFrom(WidgetTester tester, _Api api, {GeoPoint? position}) async {
    await pumpVariant(tester, Variant.matrix.first, _screen(api, position: position));
    await tester.tap(find.text('ouvrir'));
    await settle(tester);
    await tester.enterText(find.byType(TextField), 'Entrée Linda');
    await tester.tap(find.text('Envoyer'));
    await settle(tester);
  }

  testWidgets('déjà connu à cet endroit : merci quand même', (tester) async {
    await sendFrom(tester, _Api()..known = true, position: _here);
    expect(find.text('Ce repère est déjà connu ici. Merci !'), findsOneWidget);
  });

  testWidgets('limite du jour atteinte : le message du serveur, la feuille reste ouverte', (tester) async {
    final api = _Api()
      ..failure = const ApiException(
        code: 'LANDMARK_PROPOSAL_LIMIT',
        message: 'Vous avez déjà proposé 10 repères aujourd’hui. Merci ! Réessayez demain.',
        status: 429,
      );
    await sendFrom(tester, api, position: _here);
    expect(find.textContaining('Réessayez demain'), findsOneWidget);
    expect(find.text('Proposer un repère'), findsOneWidget);
  });

  testWidgets('sans position : rien n’est envoyé, le livreur sait quoi faire', (tester) async {
    final api = _Api();
    await sendFrom(tester, api);
    expect(find.text('Position introuvable. Activez la localisation puis réessayez.'), findsOneWidget);
    expect(api.sent, isEmpty);
  });

  for (final variant in Variant.matrix) {
    goldenTest('19 proposer un repère ${variant.name}', (tester) async {
      // La feuille telle qu'elle s'ouvre sur l'accueil en ligne (carte dessinée, sans réseau).
      await pumpVariant(
        tester,
        variant,
        ProviderScope(
          overrides: [
            keyValueStoreProvider.overrideWithValue(MemoryKeyValueStore()),
            realMapProvider.overrideWithValue(false),
            homeSummaryProvider.overrideWith((ref) async => summary),
            riderApiProvider.overrideWithValue(_Api()),
            positionSourceProvider.overrideWithValue(_Positions(_here)),
          ],
          child: Stack(
            children: [
              tabs(0, HomeOnlineScreen(onWentOffline: () {}, onDetails: () {}, onSos: () {})),
              const Positioned.fill(child: ColoredBox(color: Color(0x66000000))),
              const Align(
                alignment: Alignment.bottomCenter,
                child: Material(type: MaterialType.transparency, child: ProposeLandmarkSheet()),
              ),
            ],
          ),
        ),
      );
      await settle(tester);
      await tester.enterText(find.byType(TextField), 'Carrefour Excellence');
      await settle(tester);
      expect(tester.takeException(), isNull);
      await expectLater(capture, matchesGoldenFile('goldens/19_proposer_un_repere/${variant.name}.png'));
    });
  }
}
