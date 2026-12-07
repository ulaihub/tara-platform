import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tara_rider/features/home/course_done_screen.dart';
import 'package:tara_rider/features/home/home_summary.dart';
import 'package:tara_rider/features/home/rate_sender_screen.dart';
import 'package:tara_ui/feedback/tara_feedback.dart';

import 'helpers/fonts.dart';
import 'helpers/harness.dart';

const _summary = HomeSummary(fullName: 'Awa Ngono', earnings: 7500, delivered: 5, onlineSeconds: 3600, available: 0);

Widget done({
  required int delivered,
  int approachBonus = 100,
  int boostBonus = 0,
  List<(int, String?)>? rated,
  VoidCallback? onDone,
}) => ProviderScope(
  overrides: [homeSummaryProvider.overrideWith((ref) async => _summary)],
  child: CourseDoneScreen(
    reference: 'TR-48301',
    deliveredAt: DateTime(2026, 11, 20, 15, 26),
    earning: 1050,
    approachBonus: approachBonus,
    boostBonus: boostBonus,
    deliveredToday: delivered,
    senderName: 'Boutique Awa',
    onRate: (stars, comment) async => rated?.add((stars, comment)),
    onDone: onDone ?? () {},
  ),
);

void main() {
  setUpAll(loadAppFonts);

  test('célébrations : 5, 10, puis chaque dizaine ; la prochaine annoncée', () {
    expect(
      [
        for (var n = 1; n <= 31; n++)
          if (CourseDoneScreen.isMilestone(n)) n,
      ],
      [5, 10, 20, 30],
    );
    expect(
      [
        for (final n in [1, 4, 5, 9, 12]) CourseDoneScreen.nextMilestone(n),
      ],
      [5, 5, 10, 10, 20],
    );
  });

  test('pastilles : toujours en français, dans l’ordre de l’écran', () {
    expect(senderTagsComment(const []), isNull);
    expect(senderTagsComment({SenderTag.friendly, SenderTag.onTime}), 'Colis prêt à temps, Accueil aimable');
    expect(SenderTag.forStars(0), SenderTag.good);
    expect(SenderTag.forStars(4), SenderTag.good);
    expect(SenderTag.forStars(3), SenderTag.bad);
  });

  testWidgets('course livrée : gain et son détail, objectif, Noter puis continuer', (tester) async {
    final rated = <(int, String?)>[];
    var closed = 0;
    await pumpVariant(tester, Variant.matrix.first, done(delivered: 3, rated: rated, onDone: () => closed++));
    await tester.pump(const Duration(milliseconds: 300));
    expect(sounds.played, [TaraSound.cash]);
    expect(find.text('+1 050 F'), findsOneWidget);
    expect(find.text('3e COURSE DU JOUR · BRAVO AWA'), findsOneWidget);
    expect(find.text('950 F de course + 100 F de prime d’approche · ajoutés à vos gains'), findsOneWidget);
    expect(find.text('Objectif du jour : 5 courses'), findsOneWidget);
    expect(find.text('Encore 2 courses pour la prochaine célébration.'), findsOneWidget);

    // Une étoile touchée sur la carte ouvre Noter, déjà choisie.
    await tester.tap(find.bySemanticsLabel('4 étoiles'));
    await tester.pump();
    expect(find.byType(RateSenderScreen), findsOneWidget);
    expect(find.text('Bien'), findsOneWidget);
    await tester.tap(find.text('Colis prêt à temps'));
    await tester.tap(find.text('Adresse précise'));
    await tester.pump();
    // Moins d'étoiles : les reproches remplacent les compliments, le choix est vidé.
    await tester.tap(find.bySemanticsLabel('2 étoiles').last);
    await tester.pump();
    expect(find.text('Difficile'), findsOneWidget);
    expect(find.text('Colis prêt à temps'), findsNothing);
    await tester.tap(find.text('Attente longue'));
    await tester.pump();
    await tester.tap(find.text('Envoyer ma note'));
    await tester.pump();
    expect(rated, [(2, 'Attente longue')]);
    expect(find.text('Merci !'), findsOneWidget);

    await tester.tap(find.text('Continuer · rester en ligne').last);
    expect(closed, 1);
  });

  testWidgets('sans prime : la phrase courte ; renfort ajouté au détail', (tester) async {
    await pumpVariant(tester, Variant.matrix.first, done(delivered: 3, approachBonus: 0));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text('Ajoutés à vos gains du jour'), findsOneWidget);

    await pumpVariant(tester, Variant.matrix.first, done(delivered: 3, approachBonus: 100, boostBonus: 200));
    await tester.pump(const Duration(milliseconds: 300));
    expect(
      find.text('750 F de course + 100 F de prime d’approche + 200 F de prime de renfort · ajoutés à vos gains'),
      findsOneWidget,
    );
  });

  testWidgets('Noter : retour vers le gain, « Plus tard » continue sans note', (tester) async {
    final rated = <(int, String?)>[];
    var closed = 0;
    await pumpVariant(tester, Variant.matrix.first, done(delivered: 3, rated: rated, onDone: () => closed++));
    await tester.pump(const Duration(milliseconds: 300));
    await tester.tap(find.text('Notez Boutique Awa'));
    await tester.pump();
    expect(find.text('Touchez une étoile'), findsOneWidget);
    await tester.tap(find.bySemanticsLabel('Retour').last);
    await tester.pump();
    expect(find.byType(RateSenderScreen), findsNothing);

    await tester.tap(find.text('Notez Boutique Awa'));
    await tester.pump();
    await tester.tap(find.text('Plus tard'));
    expect(closed, 1);
    expect(rated, isEmpty);
  });

  for (final brightness in Brightness.values) {
    goldenTest('17 course livrée ${brightness.name}', (tester) async {
      await pumpVariant(tester, Variant(brightness, ScreenSize.regular, 1), done(delivered: 5));
      await tester.pump(const Duration(milliseconds: 600));
      // Maquette : à la 5e course, l'objectif annoncé est 10.
      expect(find.text('Encore 5 courses pour la prochaine célébration.'), findsOneWidget);
      await expectLater(capture, matchesGoldenFile('goldens/17_course_livree/${brightness.name}.png'));
      await tester.pump(const Duration(seconds: 3));
    });

    goldenTest('17 noter ${brightness.name}', (tester) async {
      await pumpVariant(tester, Variant(brightness, ScreenSize.regular, 1), done(delivered: 3));
      await tester.pump(const Duration(milliseconds: 600));
      // Maquette : 4 étoiles, « Colis prêt à temps » choisi.
      await tester.tap(find.bySemanticsLabel('4 étoiles'));
      await tester.pump();
      await tester.tap(find.text('Colis prêt à temps'));
      await tester.pump(const Duration(milliseconds: 600));
      expect(tester.takeException(), isNull);
      expect(find.byWidgetPredicate((w) => w is Semantics && w.properties.toggled == true), findsOneWidget);
      await expectLater(capture, matchesGoldenFile('goldens/17_noter/${brightness.name}.png'));
      await tester.pump(const Duration(seconds: 3));
    });
  }
}
