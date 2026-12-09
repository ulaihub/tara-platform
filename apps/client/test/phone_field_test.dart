import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tara_ui/components/inputs.dart';

import 'helpers/harness.dart';

/// R8 : un seul champ téléphone, case « Pays » avec le drapeau et +237, puis le numéro.
void main() {
  goldenTest('case pays avec drapeau, +237 fixe, numéro à côté', (tester) async {
    final phone = TextEditingController();
    await pumpVariant(
      tester,
      const Variant(Brightness.light, ScreenSize.regular, 1),
      Material(
        type: MaterialType.transparency,
        child: Align(
          alignment: Alignment.topCenter,
          child: Padding(
            padding: const EdgeInsets.all(20),
            child: PhoneField(
              label: 'Numéro de téléphone',
              countryLabel: 'Pays',
              countrySemanticLabel: 'Indicatif du pays +237',
              controller: phone,
            ),
          ),
        ),
      ),
    );
    expect(find.byType(CameroonFlag), findsOneWidget);
    expect(find.text('+237'), findsOneWidget);
    expect(find.bySemanticsLabel('Indicatif du pays +237'), findsOneWidget);
    await tester.enterText(find.byType(EditableText), '690123456');
    expect(phone.text, '690123456');
  });

  test('plus de bouton « +237 ⌄ » : PhonePrefixButton a disparu', () {
    for (final dir in ['lib', '../rider/lib', '../../packages/tara_ui/lib']) {
      for (final file in Directory(dir).listSync(recursive: true).whereType<File>()) {
        if (file.path.endsWith('.dart')) expect(file.readAsStringSync(), isNot(contains('PhonePrefixButton')));
      }
    }
  });
}
