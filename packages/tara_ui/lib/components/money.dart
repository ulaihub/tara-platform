import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../format.dart';
import '../motion/liquid_background.dart';
import '../motion/liquid_wave.dart';
import '../motion/motion_clock.dart';
import '../tara_colors.dart';
import '../tara_icons.dart';
import '../tara_typography.dart';
import 'buttons.dart';
import 'glass.dart';
import 'three_d.dart';

/// Carte de solde des maquettes Recharger, Retirer et Reverser : carte sombre en relief
/// (dégradé brun → noir, filet ambré), inclinée, avec un reflet qui passe. Mêmes couleurs
/// dans les deux thèmes : libellé, montant en grand, précision dessous.
class MoneyCard extends StatelessWidget {
  const MoneyCard({super.key, required this.label, required this.amount, this.sub});

  final String label;

  /// Montant (texte ou solde masqué), écrit en blanc.
  final Widget amount;
  final String? sub;

  /// Style du montant : Sora 38, blanc.
  static final amountStyle = TaraText.amountL.copyWith(fontSize: 38, color: Colors.white);

  @override
  Widget build(BuildContext context) {
    return TiltCard(
      radius: 26,
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(26),
          gradient: const LinearGradient(
            begin: Alignment(-.5, -1),
            end: Alignment(.5, 1),
            colors: [Color(0xFF2A170A), Color(0xFF16120E)],
            stops: [0, .62],
          ),
          border: Border.all(color: const Color.fromRGBO(255, 177, 92, .3)),
          boxShadow: const [BoxShadow(color: Color.fromRGBO(0, 0, 0, .4), blurRadius: 44, offset: Offset(0, 24))],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: TaraText.smallStrong.copyWith(color: Colors.white.withValues(alpha: .74))),
            const SizedBox(height: 4),
            DefaultTextStyle.merge(style: amountStyle, child: amount),
            if (sub case final sub?) ...[
              const SizedBox(height: 4),
              Text(sub, style: TaraText.small.copyWith(color: Colors.white.withValues(alpha: .72))),
            ],
          ],
        ),
      ),
    );
  }
}

/// Liquide de la marque qui remplit son parent de gauche à droite puis se retire, en
/// boucle (demande envoyée, en attente). Sans animations : à moitié rempli.
class LiquidProgressFill extends StatelessWidget {
  const LiquidProgressFill({super.key, this.period = const Duration(seconds: 6)});

  final Duration period;

  @override
  Widget build(BuildContext context) {
    final dark = TaraColors.of(context).isDark;
    return MotionBuilder(
      period: period,
      stillPhase: .25,
      builder: (context, t, _) => LiquidFill(
        level: .5 - .5 * math.cos(t * 2 * math.pi),
        levelDuration: Duration.zero,
        horizontal: true,
        amplitude: 5,
        front: const LinearGradient(colors: [TaraBrand.amber, TaraBrand.orange, TaraBrand.red], stops: [0, .55, 1]),
        back: TaraLiquid.back(dark: dark),
      ),
    );
  }
}

/// État du bouton d'une demande Mobile Money.
enum MoneyActionState { idle, waiting, done }

/// Bouton du bas des écrans d'argent (maquettes Recharger, Reverser) : orange pour
/// envoyer, puis rempli de liquide pendant l'attente (« Validez la demande… »), puis vert
/// une fois payé (« Rechargé » et sa coche), qui ferme l'écran.
class MoneyActionButton extends StatelessWidget {
  const MoneyActionButton({super.key, required this.label, required this.state, required this.onPressed, this.icon});

  final String label;
  final MoneyActionState state;
  final VoidCallback? onPressed;
  final TaraIconData? icon;

  static const _height = 58.0;

  @override
  Widget build(BuildContext context) {
    final c = TaraColors.of(context);
    if (state == MoneyActionState.idle) {
      return PrimaryButton(label: label, icon: icon, height: _height, strong: true, onPressed: onPressed);
    }
    final done = state == MoneyActionState.done;
    final radius = BorderRadius.circular(20);
    final text = Text(
      label,
      textAlign: TextAlign.center,
      style: TaraText.buttonStrong.copyWith(fontSize: 15, color: done ? Colors.white : c.textPrimary),
    );
    return Semantics(
      button: done,
      enabled: done,
      liveRegion: true,
      child: GestureDetector(
        onTap: done ? onPressed : null,
        child: Container(
          constraints: const BoxConstraints(minHeight: _height),
          decoration: BoxDecoration(
            borderRadius: radius,
            color: done ? const Color(0xFF0E7F57) : c.textPrimary.withValues(alpha: .10),
          ),
          child: ClipRRect(
            borderRadius: radius,
            child: Stack(
              alignment: Alignment.center,
              children: [
                if (!done) const Positioned.fill(child: ExcludeSemantics(child: LiquidProgressFill())),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Flexible(child: text),
                      // Coche en icône : le glyphe « ✓ » manque aux polices.
                      if (done) ...[
                        const SizedBox(width: 8),
                        const TaraIcon(TaraIcons.check, size: 18, strokeWidth: 2.4, color: Colors.white),
                      ],
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Réponse du contrôle d'un montant tapé : accepté ou non, ligne d'aide sous le montant,
/// en orange quand le montant est refusé.
@immutable
class AmountCheck {
  const AmountCheck({required this.ok, required this.hint, this.warn = false});

  final bool ok;
  final String hint;
  final bool warn;
}

/// Textes du pavé de montant (traduits par l'app).
@immutable
class AmountSheetStrings {
  const AmountSheetStrings({required this.title, required this.confirm, required this.erase});

  final String title;
  final String confirm;
  final String erase;
}

/// Ouvre le pavé « Autre montant » (maquettes Recharger, Retirer) : le montant tapé en
/// grand, la ligne d'aide, le pavé 1 à 9, 00, 0, effacer, puis « Valider ». Rend le
/// montant validé, ou null si le livreur ferme le panneau.
Future<int?> showAmountSheet(
  BuildContext context, {
  required AmountSheetStrings strings,
  required AmountCheck Function(int amount) check,
  int maxDigits = 7,
}) => showModalBottomSheet<int>(
  context: context,
  isScrollControlled: true,
  backgroundColor: Colors.transparent,
  builder: (context) => AmountSheet(strings: strings, check: check, maxDigits: maxDigits),
);

class AmountSheet extends StatefulWidget {
  const AmountSheet({super.key, required this.strings, required this.check, this.maxDigits = 7});

  final AmountSheetStrings strings;
  final AmountCheck Function(int amount) check;
  final int maxDigits;

  @override
  State<AmountSheet> createState() => _AmountSheetState();
}

class _AmountSheetState extends State<AmountSheet> {
  String _typed = '';

  int get _value => int.tryParse(_typed) ?? 0;

  void _press(String key) {
    HapticFeedback.selectionClick();
    setState(() {
      if (key == '⌫') {
        if (_typed.isNotEmpty) _typed = _typed.substring(0, _typed.length - 1);
        return;
      }
      final next = (_typed + key).replaceFirst(RegExp('^0+'), '');
      if (next.length <= widget.maxDigits) _typed = next;
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = TaraColors.of(context);
    final result = widget.check(_value);
    final amountStyle = TaraText.amountL.copyWith(fontSize: 34, color: c.textPrimary);
    Widget key(String label) => Expanded(
      child: Padding(
        padding: const EdgeInsets.all(4),
        child: Semantics(
          button: true,
          label: label == '⌫' ? widget.strings.erase : label,
          excludeSemantics: true,
          child: Material(
            color: c.textPrimary.withValues(alpha: .07),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(14),
              side: BorderSide(color: c.textPrimary.withValues(alpha: .10)),
            ),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: () => _press(label),
              child: SizedBox(
                height: 48,
                child: Center(
                  child: label == '⌫'
                      ? TaraIcon(TaraIcons.backspace, size: 22, color: c.textSecondary)
                      : Text(label, style: TaraText.titlePanel.copyWith(fontSize: 20, color: c.textPrimary)),
                ),
              ),
            ),
          ),
        ),
      ),
    );
    const rows = [
      ['1', '2', '3'],
      ['4', '5', '6'],
      ['7', '8', '9'],
      ['00', '0', '⌫'],
    ];
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: GlassPanel(
        child: SafeArea(
          top: false,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(widget.strings.title, style: TaraText.bodyStrong.copyWith(fontSize: 16, color: c.textPrimary)),
              const SizedBox(height: 12),
              Semantics(
                liveRegion: true,
                label: '${formatAmount(_value)} F',
                excludeSemantics: true,
                child: Container(
                  height: 66,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: const Color(0xFFFF8A00), width: 2),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(formatAmount(_value), style: amountStyle),
                      const SizedBox(width: 4),
                      const _Caret(),
                      const SizedBox(width: 8),
                      Text(
                        'F',
                        style: TaraText.titlePanel.copyWith(fontSize: 20, color: c.textPrimary.withValues(alpha: .55)),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 12),
              Text(
                result.hint,
                style: TaraText.smallStrong.copyWith(
                  color: result.warn && _value > 0 ? const Color(0xFFFF8A3D) : c.textSecondary,
                ),
              ),
              const SizedBox(height: 8),
              for (final row in rows) Row(children: [for (final label in row) key(label)]),
              const SizedBox(height: 12),
              PrimaryButton(
                label: widget.strings.confirm,
                height: 56,
                strong: true,
                onPressed: result.ok ? () => Navigator.pop(context, _value) : null,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Curseur orange qui clignote après le montant tapé (fixe sans animations).
class _Caret extends StatelessWidget {
  const _Caret();

  @override
  Widget build(BuildContext context) {
    return MotionBuilder(
      period: const Duration(seconds: 1),
      builder: (context, t, child) => Opacity(opacity: t < .5 ? 1 : 0, child: child),
      child: Container(
        width: 3,
        height: 34,
        decoration: BoxDecoration(color: const Color(0xFFFF6A00), borderRadius: BorderRadius.circular(2)),
      ),
    );
  }
}

/// Fond des écrans d'argent (maquettes Recharger, Retirer, Reverser) : grande forme orange
/// en haut à gauche, une plus douce à droite, une en bas à gauche.
const moneyBlobs = [
  BlobSpec(alignment: Alignment(-1.25, -.72), size: 300, colors: BlobSpec.warm, blur: 46, opacity: 1.2),
  BlobSpec(alignment: Alignment(1.35, -.05), size: 260, colors: BlobSpec.soft, blur: 46, delay: Duration(seconds: 4)),
  BlobSpec(alignment: Alignment(-1.1, 1.05), size: 240, colors: BlobSpec.warm, blur: 46, delay: Duration(seconds: 9)),
];

/// Encadré vert « c'est fait » (solde rechargé, espèces reversées) : coche dans un rond
/// vert, titre, précision.
class DoneBox extends StatelessWidget {
  const DoneBox({super.key, required this.title, required this.body});

  final String title;
  final String body;

  @override
  Widget build(BuildContext context) {
    final c = TaraColors.of(context);
    return Semantics(
      liveRegion: true,
      container: true,
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: const Color.fromRGBO(14, 127, 87, .16),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: const Color.fromRGBO(74, 222, 155, .45)),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: const BoxDecoration(color: Color(0xFF10A06E), shape: BoxShape.circle),
              child: const Center(child: TaraIcon(TaraIcons.check, size: 18, strokeWidth: 2.4, color: Colors.white)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: TaraText.text.copyWith(color: c.textPrimary, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 2),
                  Text(body, style: TaraText.label.copyWith(color: c.textPrimary.withValues(alpha: .8), height: 1.45)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
