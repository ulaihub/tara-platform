import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tara_core/phone/phone_format.dart';
import 'package:tara_ui/components/buttons.dart';
import 'package:tara_ui/components/glass.dart';
import 'package:tara_ui/components/layout.dart';
import 'package:tara_ui/components/title_bar.dart';
import 'package:tara_ui/format.dart';
import 'package:tara_ui/motion/liquid_background.dart';
import 'package:tara_ui/tara_colors.dart';
import 'package:tara_ui/tara_typography.dart';

import '../../app/providers.dart';
import '../../core/api/client_models.dart';
import '../../l10n/app_localizations.dart';
import 'bulk_draft.dart';
import 'paste_parser.dart';

/// Quartiers connus de Tara, pour écrire le quartier d'une liste collée comme il faut.
final neighborhoodNamesProvider = FutureProvider<List<String>>((ref) async {
  final all = await ref.read(clientApiProvider).neighborhoods();
  return [for (final n in all) n.name];
});

/// Envoi en masse · coller une liste (WhatsApp, notes) : Tara la lit sur le téléphone et
/// montre ce qu'il a compris, ligne par ligne, avant d'ajouter les clients.
class PasteScreen extends ConsumerStatefulWidget {
  const PasteScreen({super.key, required this.room, required this.known, this.initialText});

  /// Places encore libres dans la liste (100 au plus).
  final int room;

  /// Clients connus par numéro national : leur adresse est reprise.
  final Map<String, Recipient> known;

  /// Texte déjà collé (tests).
  final String? initialText;

  @override
  ConsumerState<PasteScreen> createState() => _PasteScreenState();
}

class _PasteScreenState extends ConsumerState<PasteScreen> {
  static const _blobs = [BlobSpec(alignment: Alignment(1.25, -1.05), size: 240, colors: BlobSpec.brand, blur: 70)];

  late final _text = TextEditingController(text: widget.initialText ?? '');

  @override
  void initState() {
    super.initState();
    _text.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _fromClipboard() async {
    final data = await Clipboard.getData(Clipboard.kTextPlain);
    final text = data?.text;
    if (text == null || text.trim().isEmpty || !mounted) return;
    _text.text = _text.text.trim().isEmpty ? text : '${_text.text.trimRight()}\n$text';
  }

  List<ParsedLine> _parsed(List<String> neighborhoods) =>
      parseList(_text.text, neighborhoods: neighborhoods, limit: widget.room);

  BulkLine _toLine(ParsedLine parsed) {
    final line = BulkLine.parsed(parsed);
    final known = widget.known[line.phone];
    if (known != null) line.dropoff = known.lastAddress;
    return line;
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    final neighborhoods = ref.watch(neighborhoodNamesProvider).value ?? const <String>[];
    final parsed = _parsed(neighborhoods);
    final ok = parsed.where((p) => p.ok).length;
    // Une ligne à corriger s'ajoute aussi : elle reste « à compléter » dans la liste.
    final addable = parsed.where((p) => p.name.isNotEmpty || p.phone != null).toList();
    return TaraScreen(
      blobs: _blobs,
      safeBottom: false,
      child: Column(
        children: [
          TitleBar(
            title: l.pasteTitle,
            subtitle: l.pasteSubtitle,
            backLabel: l.back,
            onBack: () => Navigator.of(context).pop(),
          ),
          Expanded(
            child: ScrollWithFooter(
              horizontal: 20,
              top: 14,
              content: [
                Text(l.pasteBody, style: TaraText.label.copyWith(color: c.textSecondary, height: 1.5)),
                const SizedBox(height: 10),
                _ListBox(controller: _text, label: l.pasteLabel, hint: l.pasteHint),
                const SizedBox(height: 4),
                Align(
                  alignment: Alignment.centerLeft,
                  child: TaraLink(label: l.pasteFromClipboard, onPressed: () => unawaited(_fromClipboard())),
                ),
                if (parsed.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          l.pasteUnderstood,
                          style: TaraText.text.copyWith(color: c.textPrimary, fontWeight: FontWeight.w800),
                        ),
                      ),
                      InfoPill(
                        label: l.pasteScore(ok, parsed.length),
                        tone: ok == parsed.length ? TintTone.success : TintTone.accent,
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  for (final line in parsed) ...[
                    _ParsedRow(line: line, known: widget.known.containsKey(line.phone)),
                    const SizedBox(height: 6),
                  ],
                  const SizedBox(height: 4),
                  Text(l.pastePrivacy, style: TaraText.small.copyWith(color: c.textTertiary, fontSize: 11)),
                ],
              ],
              footer: PrimaryButton(
                label: l.bulkAddCount(addable.length),
                height: 58,
                strong: true,
                onPressed: addable.isEmpty
                    ? null
                    : () => Navigator.of(context).pop([for (final p in addable) _toLine(p)]),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// La liste collée, telle quelle : une carte, des chiffres alignés (la maquette écrit en
/// police à chasse fixe ; l'app n'en embarque pas, les chiffres tabulaires en tiennent lieu).
class _ListBox extends StatelessWidget {
  const _ListBox({required this.controller, required this.label, required this.hint});

  final TextEditingController controller;
  final String label;
  final String hint;

  @override
  Widget build(BuildContext context) {
    final c = TaraColors.of(context);
    final style = TaraText.small.copyWith(
      color: c.textPrimary,
      fontWeight: FontWeight.w600,
      height: 1.6,
      fontFeatures: TaraText.tabular,
    );
    return GlassCard(
      radius: 22,
      padding: const EdgeInsets.fromLTRB(14, 10, 14, 10),
      child: Semantics(
        label: label,
        textField: true,
        child: TextField(
          controller: controller,
          keyboardType: TextInputType.multiline,
          minLines: 5,
          maxLines: 8,
          cursorColor: TaraBrand.orange,
          style: style,
          decoration: InputDecoration(
            isCollapsed: true,
            border: InputBorder.none,
            hintText: hint,
            hintStyle: style.copyWith(color: c.placeholder, fontWeight: FontWeight.w500),
          ),
        ),
      ),
    );
  }
}

class _ParsedRow extends StatelessWidget {
  const _ParsedRow({required this.line, required this.known});

  final ParsedLine line;
  final bool known;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    final problem = switch (line.problem) {
      LineProblem.phoneIncomplete => l.bulkPhoneIncomplete(line.rawPhone ?? ''),
      LineProblem.phoneMissing => l.bulkPhoneMissing,
      LineProblem.nameMissing => l.bulkNameMissing,
      null => null,
    };
    final hint = line.neighborhood ?? line.hint;
    // Vert : adresse connue, le colis part tout de suite. Orange : le client recevra le lien
    // (le quartier écrit n'est qu'une indication). Rouge orangé, fond teinté : à corriger.
    final (place, color) = problem != null
        ? (problem, c.warningText)
        : known
        ? (l.pasteKnownAddress, c.success)
        : (hint.isEmpty ? l.pasteLinkSent : hint, c.accentText);
    return Container(
      constraints: const BoxConstraints(minHeight: 38),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      decoration: BoxDecoration(
        color: problem != null ? c.accentTintBg : c.glassStrong,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          Expanded(
            flex: 12,
            child: Text(
              [line.name.isEmpty ? '—' : line.name, if (line.phone != null) displayPhone(line.phone!)].join(' · '),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TaraText.small.copyWith(color: c.textPrimary, fontWeight: FontWeight.w700),
            ),
          ),
          const SizedBox(width: 6),
          Expanded(
            flex: 10,
            child: Text(
              place,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TaraText.small.copyWith(color: color, fontWeight: FontWeight.w600),
            ),
          ),
          const SizedBox(width: 6),
          SizedBox(
            width: 70,
            child: Text(
              line.amount > 0 ? '${formatAmount(line.amount)} F' : '—',
              textAlign: TextAlign.right,
              style: TaraText.small.copyWith(color: c.textPrimary, fontWeight: FontWeight.w800),
            ),
          ),
        ],
      ),
    );
  }
}
