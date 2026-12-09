import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tara_ui/components/buttons.dart';
import 'package:tara_ui/components/title_bar.dart';

import 'helpers/harness.dart';

/// R7 : un seul bouton retour, rond (44), dans l'en-tête et partout ailleurs.
void main() {
  goldenTest('l\'en-tête utilise le bouton retour rond de 44', (tester) async {
    await pumpVariant(
      tester,
      const Variant(Brightness.light, ScreenSize.regular, 1),
      TitleBar(title: 'Liste d\'envoi', backLabel: 'Retour', onBack: () {}),
    );
    final back = find.byType(BackButtonRound);
    expect(back, findsOneWidget);
    final circle = find.descendant(of: back, matching: find.byType(Container)).first;
    expect(tester.getSize(circle), const Size(44, 44));
    final box = tester.widget<Container>(circle);
    final decoration = box.decoration! as BoxDecoration;
    expect(decoration.borderRadius, BorderRadius.circular(22));
    expect(find.bySemanticsLabel('Retour'), findsOneWidget);
  });

  test('aucun retour fait à la main : la flèche de retour vient toujours de BackButtonRound', () {
    final offenders = <String>[];
    for (final dir in ['lib', '../rider/lib', '../../packages/tara_ui/lib']) {
      for (final file in Directory(dir).listSync(recursive: true).whereType<File>()) {
        if (!file.path.endsWith('.dart') || file.path.endsWith('tara_icons.dart')) continue;
        if (file.path.endsWith('buttons.dart')) continue; // définition de BackButtonRound
        if (file.path.contains('onboarding/intro_art.dart')) continue; // dessin « glissez », pas un retour
        if (file.readAsStringSync().contains('TaraIcons.chevronLeft')) offenders.add(file.path);
      }
    }
    expect(offenders, isEmpty);
  });
}
