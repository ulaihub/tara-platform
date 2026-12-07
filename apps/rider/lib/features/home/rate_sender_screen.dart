import 'dart:async';

import 'package:flutter/material.dart';
import 'package:tara_ui/components/buttons.dart';
import 'package:tara_ui/components/layout.dart';
import 'package:tara_ui/components/money.dart';
import 'package:tara_ui/components/star_rating.dart';
import 'package:tara_ui/components/three_d.dart';
import 'package:tara_ui/motion/effects.dart';
import 'package:tara_ui/motion/liquid_background.dart';
import 'package:tara_ui/tara_colors.dart';
import 'package:tara_ui/tara_typography.dart';

import '../../l10n/app_localizations.dart';
import '../common/error_text.dart';
import '../course/course_page.dart';

/// Pastilles de la note (maquette Livreur-Noter) : 4 compliments à partir de 4 étoiles, 4
/// reproches à 3 étoiles ou moins. Elles partent dans le « mot pour l'équipe » de la note,
/// toujours en français (le serveur ne garde qu'un texte, lu par l'équipe Tara).
enum SenderTag {
  onTime('Colis prêt à temps'),
  wellPacked('Bien emballé'),
  friendly('Accueil aimable'),
  preciseAddress('Adresse précise'),
  longWait('Attente longue'),
  badPacking('Colis mal emballé'),
  unreachable('Injoignable'),
  vagueAddress('Adresse imprécise');

  const SenderTag(this.forTeam);

  /// Texte envoyé à l'équipe, quelle que soit la langue de l'app.
  final String forTeam;

  static const good = [onTime, wellPacked, friendly, preciseAddress];
  static const bad = [longWait, badPacking, unreachable, vagueAddress];

  /// Compliments tant qu'aucune étoile n'est choisie ou à partir de 4.
  static List<SenderTag> forStars(int stars) => stars == 0 || stars >= 4 ? good : bad;

  String label(AppLocalizations l) => switch (this) {
    onTime => l.rateTagOnTime,
    wellPacked => l.rateTagWellPacked,
    friendly => l.rateTagFriendly,
    preciseAddress => l.rateTagPreciseAddress,
    longWait => l.rateTagLongWait,
    badPacking => l.rateTagBadPacking,
    unreachable => l.rateTagUnreachable,
    vagueAddress => l.rateTagVagueAddress,
  };
}

/// Mot pour l'équipe : les pastilles choisies, dans l'ordre de l'écran (null : aucune).
String? senderTagsComment(Iterable<SenderTag> tags) {
  final ordered = SenderTag.values.where(tags.contains).map((tag) => tag.forTeam).toList();
  return ordered.isEmpty ? null : ordered.join(', ');
}

/// Noter l'expéditeur après la course (maquette Livreur-Noter), ouvert depuis l'écran de gain :
/// étoiles, mot (« Bien »), pastilles, « Envoyer ma note », « Plus tard ».
class RateSenderScreen extends StatefulWidget {
  const RateSenderScreen({
    super.key,
    required this.senderName,
    required this.onSend,
    required this.onBack,
    required this.onLater,
    required this.onDone,
    this.initialStars = 0,
  });

  final String senderName;
  final int initialStars;

  /// Envoi de la note et du mot pour l'équipe ; une erreur est montrée sous les pastilles.
  final Future<void> Function(int stars, String? comment) onSend;
  final VoidCallback onBack;

  /// « Plus tard » : sans note, on continue en ligne (comme la maquette).
  final VoidCallback onLater;

  /// Note envoyée : « Continuer · rester en ligne ».
  final VoidCallback onDone;

  @override
  State<RateSenderScreen> createState() => _RateSenderScreenState();
}

class _RateSenderScreenState extends State<RateSenderScreen> {
  static const _blobs = [BlobSpec(alignment: Alignment(-1.1, -.6), size: 300, colors: BlobSpec.brand, blur: 70)];

  late int _stars = widget.initialStars;
  final _picked = <SenderTag>{};
  bool _sending = false;
  bool _sent = false;
  String? _error;

  String _mood(AppLocalizations l) => switch (_stars) {
    1 => l.rateMood1,
    2 => l.rateMood2,
    3 => l.rateMood3,
    4 => l.rateMood4,
    5 => l.rateMood5,
    _ => l.ratePickStar,
  };

  Future<void> _send() async {
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      await widget.onSend(_stars, senderTagsComment(_picked));
      if (mounted) setState(() => _sent = true);
    } catch (error) {
      if (mounted) setState(() => _error = errorMessage(context, error));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    final locked = _sending || _sent;
    return TaraScreen(
      safeBottom: false,
      blobs: _blobs,
      child: ScrollWithFooter(
        horizontal: 20,
        top: 8,
        content: [
          CourseHeader(
            kicker: l.rateKicker,
            title: l.rateSenderTitle(widget.senderName),
            subtitle: l.rateSenderBody,
            onBack: _sending ? () {} : widget.onBack,
          ),
          const SizedBox(height: 18),
          const Center(child: Parcel3D(size: 92)),
          const SizedBox(height: 16),
          Center(
            child: StarRating(
              value: _stars,
              size: 44,
              labelOf: l.starsLabel,
              onChanged: locked
                  ? null
                  : (stars) => setState(() {
                      _stars = stars;
                      // Comme la maquette : changer d'étoiles vide les pastilles.
                      _picked.clear();
                    }),
            ),
          ),
          const SizedBox(height: 14),
          Semantics(
            liveRegion: true,
            child: Text(
              _mood(l),
              textAlign: TextAlign.center,
              style: TaraText.bodyStrong.copyWith(fontSize: 15, fontWeight: FontWeight.w800, color: c.accentText),
            ),
          ),
          const SizedBox(height: 14),
          Wrap(
            alignment: WrapAlignment.center,
            spacing: 6,
            runSpacing: 6,
            children: [
              for (final tag in SenderTag.forStars(_stars))
                _TagChip(
                  label: tag.label(l),
                  selected: _picked.contains(tag),
                  onTap: locked
                      ? null
                      : () => setState(() => _picked.contains(tag) ? _picked.remove(tag) : _picked.add(tag)),
                ),
            ],
          ),
          if (_sent) ...[const SizedBox(height: 16), DoneBox(title: l.rateThanksTitle, body: l.rateThanksBody)],
          if (_error != null) ...[const SizedBox(height: 12), ErrorLine(_error!)],
        ],
        footer: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (_sent)
              PrimaryButton(label: l.continueOnline, height: 56, strong: true, onPressed: widget.onDone)
            else ...[
              PrimaryButton(
                label: l.rateSend,
                height: 56,
                strong: true,
                loading: _sending,
                onPressed: _stars == 0 ? null : () => unawaited(_send()),
              ),
              const SizedBox(height: 4),
              Center(
                child: TaraLink(
                  label: l.rateLater,
                  onPressed: _sending ? null : widget.onLater,
                  style: TaraText.label.copyWith(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: c.textPrimary.withValues(alpha: .66),
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Pastille à cocher de la maquette : contour orange et fond teinté quand elle est choisie.
class _TagChip extends StatelessWidget {
  const _TagChip({required this.label, required this.selected, required this.onTap});

  final String label;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final c = TaraColors.of(context);
    return Semantics(
      button: true,
      toggled: selected,
      child: Squish(
        enabled: onTap != null,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: onTap,
          child: Container(
            constraints: const BoxConstraints(minHeight: 40),
            padding: const EdgeInsets.symmetric(horizontal: 12),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(999),
              color: selected ? const Color.fromRGBO(255, 138, 0, .14) : c.textPrimary.withValues(alpha: .05),
              border: Border.all(color: selected ? const Color(0xFFFF8A00) : c.textPrimary.withValues(alpha: .16)),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  label,
                  style: TaraText.label.copyWith(fontSize: 13, fontWeight: FontWeight.w700, color: c.textPrimary),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
