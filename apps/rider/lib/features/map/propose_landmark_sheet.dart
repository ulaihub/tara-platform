import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tara_core/api/api_exception.dart';
import 'package:tara_core/api/models.dart';
import 'package:tara_ui/components/buttons.dart';
import 'package:tara_ui/components/glass.dart';
import 'package:tara_ui/components/inputs.dart';
import 'package:tara_ui/tara_colors.dart';
import 'package:tara_ui/tara_icons.dart';
import 'package:tara_ui/tara_typography.dart';

import '../../app/providers.dart';
import '../../l10n/app_localizations.dart';

/// « Proposer un repère » : le livreur, arrêté, donne le nom d'un lieu que tout le monde connaît
/// et que la carte ignore (« Carrefour Excellence »). Placé à sa position ; l'équipe Tara le
/// vérifie avant de l'afficher. Jamais obligatoire, jamais pendant une course.
Future<void> showProposeLandmarkSheet(BuildContext context) async {
  // La feuille s'ouvre au-dessus de l'écran : elle garde les mêmes réglages et la même API.
  final container = ProviderScope.containerOf(context);
  final message = await showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (context) => UncontrolledProviderScope(container: container, child: const ProposeLandmarkSheet()),
  );
  if (message != null && context.mounted) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
  }
}

class ProposeLandmarkSheet extends ConsumerStatefulWidget {
  const ProposeLandmarkSheet({super.key});

  @override
  ConsumerState<ProposeLandmarkSheet> createState() => _ProposeLandmarkSheetState();
}

class _ProposeLandmarkSheetState extends ConsumerState<ProposeLandmarkSheet> {
  final _name = TextEditingController();
  bool _sending = false;
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final l = AppLocalizations.of(context);
    final name = _name.text.trim();
    if (name.length < 3) {
      setState(() => _error = l.landmarkNameTooShort);
      return;
    }
    setState(() {
      _sending = true;
      _error = null;
    });
    // Dernière position suivie (en ligne), sinon celle que donne le téléphone maintenant.
    GeoPoint? position;
    try {
      position = ref.read(onlineControllerProvider).lastPosition;
    } catch (_) {
      position = null;
    }
    try {
      position ??= await ref.read(positionSourceProvider).current();
    } catch (_) {
      position = null;
    }
    if (!mounted) return;
    if (position == null) {
      setState(() {
        _sending = false;
        _error = l.landmarkNoPosition;
      });
      return;
    }
    try {
      final known = await ref.read(riderApiProvider).proposeLandmark(name, position);
      if (mounted) Navigator.pop(context, known ? l.landmarkAlreadyKnown : l.landmarkSent);
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _sending = false;
          _error = error.code == ApiException.network ? l.landmarkOffline : error.message;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: GlassPanel(
        child: SafeArea(
          top: false,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(l.proposeLandmark, style: TaraText.cardTitle.copyWith(color: c.textPrimary)),
              const SizedBox(height: 6),
              Text(l.proposeLandmarkHelp, style: TaraText.small.copyWith(color: c.textSecondary)),
              const SizedBox(height: 14),
              TaraTextField(
                controller: _name,
                hint: l.proposeLandmarkHint,
                autofocus: true,
                maxLength: 80,
                textCapitalization: TextCapitalization.sentences,
                textInputAction: TextInputAction.send,
                onSubmitted: (_) => _send(),
              ),
              if (_error != null) ...[
                const SizedBox(height: 8),
                Text(_error!, style: TaraText.small.copyWith(color: c.dangerText)),
              ],
              const SizedBox(height: 14),
              PrimaryButton(label: l.proposeLandmarkSend, icon: TaraIcons.mapPin, loading: _sending, onPressed: _send),
            ],
          ),
        ),
      ),
    );
  }
}
