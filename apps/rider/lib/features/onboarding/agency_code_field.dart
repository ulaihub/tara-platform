import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tara_ui/components/buttons.dart';
import 'package:tara_ui/components/glass.dart';
import 'package:tara_ui/components/inputs.dart';
import 'package:tara_ui/tara_colors.dart';
import 'package:tara_ui/tara_icons.dart';
import 'package:tara_ui/tara_typography.dart';

import '../../app/providers.dart';
import '../../l10n/app_localizations.dart';
import '../common/error_text.dart';

/// Agence choisie : code (tel que l'agence l'a donné) et nom confirmé par le livreur.
typedef ConfirmedAgency = ({String code, String name});

/// Code de l'agence partenaire, facultatif (H11-1). Le livreur tape le code, l'app montre le
/// nom de l'agence trouvée et lui demande « C'est bien votre agence ? » : un code d'une autre
/// agence ne passe pas sans qu'il le voie. Le serveur bloque une heure après 5 erreurs.
class AgencyCodeCard extends ConsumerStatefulWidget {
  const AgencyCodeCard({super.key, required this.onChanged, this.showErrors = false});

  /// [typed] : un code est tapé ; [confirmed] : l'agence confirmée, ou null.
  final void Function({required bool typed, ConfirmedAgency? confirmed}) onChanged;

  /// Code tapé sans être confirmé au moment de « Continuer ».
  final bool showErrors;

  @override
  ConsumerState<AgencyCodeCard> createState() => _AgencyCodeCardState();
}

class _AgencyCodeCardState extends ConsumerState<AgencyCodeCard> {
  final _code = TextEditingController();
  ConfirmedAgency? _found;
  ConfirmedAgency? _confirmed;
  bool _checking = false;
  String? _error;

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  void _notify() => widget.onChanged(typed: _code.text.trim().isNotEmpty, confirmed: _confirmed);

  void _edited(String _) {
    setState(() {
      _found = null;
      _confirmed = null;
      _error = null;
    });
    _notify();
  }

  Future<void> _check() async {
    final typed = _code.text.trim();
    if (typed.isEmpty || _checking) return;
    FocusScope.of(context).unfocus();
    setState(() {
      _checking = true;
      _error = null;
    });
    try {
      final agency = await ref.read(riderApiProvider).agencyByCode(typed);
      if (mounted) setState(() => _found = agency);
    } catch (error) {
      if (mounted) setState(() => _error = errorMessage(context, error));
    } finally {
      if (mounted) setState(() => _checking = false);
    }
  }

  void _accept() {
    setState(() {
      _confirmed = _found;
      _found = null;
    });
    _notify();
  }

  /// « Non, corriger » ou « Changer » : on repart d'un champ vide.
  void _reset() {
    _code.clear();
    _edited('');
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    final confirmed = _confirmed;
    final found = _found;
    return GlassCard(
      radius: 26,
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(l.agencyTitle, style: TaraText.cardTitle.copyWith(color: c.textPrimary)),
          const SizedBox(height: 4),
          Text(l.agencyHelp, style: TaraText.small.copyWith(color: c.textTertiary)),
          const SizedBox(height: 14),
          if (confirmed != null)
            Container(
              key: const ValueKey('agency-confirmed'),
              padding: const EdgeInsets.fromLTRB(14, 12, 8, 12),
              decoration: BoxDecoration(
                color: c.successTintBg,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: c.successTintBorder),
              ),
              child: Row(
                children: [
                  TaraIcon(TaraIcons.check, size: 20, color: c.success),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          l.agencyConfirmed(confirmed.name),
                          style: TaraText.label.copyWith(color: c.textPrimary, fontWeight: FontWeight.w700),
                        ),
                        const SizedBox(height: 2),
                        Text(l.agencyConfirmedNote, style: TaraText.small.copyWith(color: c.textSecondary)),
                      ],
                    ),
                  ),
                  TextButton(onPressed: _reset, child: Text(l.agencyChange)),
                ],
              ),
            )
          else ...[
            TaraTextField(
              key: const ValueKey('agency-code'),
              label: l.agencyCodeLabel,
              hint: 'KMR-4825',
              controller: _code,
              textInputAction: TextInputAction.done,
              textCapitalization: TextCapitalization.characters,
              onChanged: _edited,
              onSubmitted: (_) => _check(),
            ),
            if (found != null) ...[
              const SizedBox(height: 12),
              Container(
                key: const ValueKey('agency-found'),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: c.accentTintBg,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: c.accentTintBorder),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      l.agencyFound(found.name),
                      style: TaraText.label.copyWith(color: c.textPrimary, fontWeight: FontWeight.w700),
                    ),
                    const SizedBox(height: 2),
                    Text(l.agencyConfirmQuestion, style: TaraText.small.copyWith(color: c.textSecondary)),
                    const SizedBox(height: 12),
                    GlassButton(label: l.agencyConfirmYes, icon: TaraIcons.check, onPressed: _accept),
                    const SizedBox(height: 4),
                    GlassButton(label: l.agencyConfirmNo, onPressed: _reset),
                  ],
                ),
              ),
            ] else if (_code.text.trim().isNotEmpty) ...[
              const SizedBox(height: 12),
              GlassButton(label: l.agencyCheck, icon: TaraIcons.search, onPressed: _checking ? null : _check),
            ],
            if (_error != null) ...[const SizedBox(height: 8), ErrorLine(_error!)],
            if (_error == null && widget.showErrors && _code.text.trim().isNotEmpty) ...[
              const SizedBox(height: 8),
              ErrorLine(l.agencyNotConfirmed),
            ],
          ],
        ],
      ),
    );
  }
}
