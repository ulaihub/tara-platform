import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tara_call/tara_call.dart';
import 'package:tara_call/testing.dart';
import 'package:tara_core/realtime/realtime_client.dart';
import 'package:tara_rider/features/course/free_call.dart';
import 'package:tara_rider/l10n/app_localizations_fr.dart';

import 'helpers/fonts.dart';
import 'helpers/harness.dart';
import 'screens_auth_golden_test.dart' show settle;

final strings = callStrings(AppLocalizationsFr());

/// Appel de démonstration : Marie N., expéditrice de TR-48301 (données fictives).
class DemoCall {
  DemoCall() {
    controller = CallController(api: api, realtime: realtime, createMedia: () => media, now: () => now);
  }

  final api = FakeCallApi();
  final realtime = FakeRealtime();
  final media = FakeMedia();
  DateTime now = DateTime.utc(2026, 12, 13, 10);
  late final CallController controller;

  Future<void> emit(String name, Map<String, Object?> payload) async {
    realtime.events.add(RealtimeEvent(name, payload));
    await pumpEventQueue();
  }

  Future<void> calling() =>
      controller.start(orderId: 'o1', subtitle: 'Expéditeur · TR-48301', fallbackPhone: '677000001');

  Future<void> ongoing() async {
    await calling();
    await emit('call.answered', {'call': fakeCallJson('ONGOING')});
    media.connect();
    await pumpEventQueue();
    now = now.add(const Duration(minutes: 1, seconds: 24));
  }

  Future<void> incoming() => emit('call.incoming', {
    'call': fakeCallJson('RINGING', mine: false),
    'peerName': 'Marie N.',
    'reference': 'Expéditeur · TR-48301',
    'iceServers': <Object?>[],
  });

  Future<void> noAnswer() async {
    await calling();
    await emit('call.ended', {'call': fakeCallJson('MISSED')});
  }
}

Widget screen(DemoCall call) => CallScreen(controller: call.controller, strings: strings, onNormalCall: () {});

void main() {
  setUpAll(loadAppFonts);

  for (final variant in Variant.matrix) {
    goldenTest('A1 choix de l’appel ${variant.name}', (tester) async {
      await pumpVariant(
        tester,
        variant,
        Align(
          alignment: Alignment.bottomCenter,
          child: CallChoiceSheet(strings: strings, name: 'Marie N.', subtitle: 'Expéditeur · TR-48301'),
        ),
      );
      await settle(tester);
      expect(tester.takeException(), isNull);
      expect(find.text('Appel gratuit (internet)'), findsOneWidget);
      expect(find.text('Recommandé · sans crédit'), findsOneWidget);
      await expectLater(capture, matchesGoldenFile('goldens/A1_appel_choix/${variant.name}.png'));
    });

    for (final (name, folder, setUpCall, text) in [
      ('en cours', 'A1_appel_en_cours', (DemoCall c) => c.ongoing(), '01:24'),
      ('entrant', 'A1_appel_entrant', (DemoCall c) => c.incoming(), 'vous appelle…'),
      ('sans réponse', 'A1_appel_sans_reponse', (DemoCall c) => c.noAnswer(), 'Ne répond pas'),
    ]) {
      goldenTest('A1 appel $name ${variant.name}', (tester) async {
        final call = DemoCall();
        await tester.runAsync(() => setUpCall(call));
        await pumpVariant(tester, variant, screen(call));
        await settle(tester);
        expect(tester.takeException(), isNull);
        expect(find.text(text), findsOneWidget);
        expect(find.text('Marie N.'), findsOneWidget);
        await expectLater(capture, matchesGoldenFile('goldens/$folder/${variant.name}.png'));
        await tester.pumpWidget(const SizedBox());
        call.controller.dispose();
      });
    }
  }

  testWidgets('décrocher puis raccrocher depuis l’écran', (tester) async {
    final call = DemoCall();
    await tester.runAsync(call.incoming);
    await pumpVariant(tester, Variant.matrix.first, screen(call));
    await settle(tester);
    await tester.tap(find.byKey(callAnswerKey));
    await tester.runAsync(pumpEventQueue);
    await tester.pump();
    expect(call.api.log, ['answer']);
    expect(find.text('Connexion…'), findsOneWidget);
    await tester.tap(find.byKey(callHangUpKey));
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 50)));
    await tester.pump();
    expect(call.api.log.last, 'end');
    await tester.pumpWidget(const SizedBox());
    unawaited(Future<void>.sync(call.controller.dispose));
  });
}
