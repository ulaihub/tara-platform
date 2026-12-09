import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tara_client/features/onboarding/intro_art.dart';
import 'package:tara_client/features/onboarding/intro_screen.dart';

import 'helpers/harness.dart';

/// R6 : sur « Envoyer », l'étiquette « 1 minute pour commander » ne passe jamais sous la carte
/// « Marie · livrée en 38 min », quelle que soit la largeur ou la taille du texte.
void main() {
  setUpAll(loadAppFonts);

  for (final width in [360.0, 393.0, 412.0]) {
    for (final scale in [1.0, 1.3, 1.5, 2.0]) {
      goldenTest('étiquette et carte séparées · largeur $width · texte ${(scale * 100).round()} %', (tester) async {
        await pumpVariant(
          tester,
          Variant(Brightness.light, ScreenSize.regular, scale),
          ClientIntroScreen(onDone: () {}),
          surface: Size(width, 844),
        );
        await settle(tester);
        final chip = tester.getRect(find.byKey(introSendChipKey));
        final card = tester.getRect(find.byKey(introSendToKey));
        expect(chip.overlaps(card), isFalse, reason: 'étiquette $chip, carte $card');
      });
    }
  }

  for (final (width, scale) in [(360.0, 1.3), (412.0, 1.3), (390.0, 2.0)]) {
    goldenTest('capture envoyer $width texte ${(scale * 100).round()}', (tester) async {
      await pumpVariant(
        tester,
        Variant(Brightness.light, ScreenSize.regular, scale),
        ClientIntroScreen(onDone: () {}),
        surface: Size(width, 844),
      );
      await settle(tester);
      await expectLater(
        capture,
        matchesGoldenFile('goldens/00_presentation/1_envoyer_w${width.round()}_text${(scale * 100).round()}.png'),
      );
    });
  }
}
