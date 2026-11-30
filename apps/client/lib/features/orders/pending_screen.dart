import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tara_ui/components/glass.dart';
import 'package:tara_ui/components/layout.dart';
import 'package:tara_ui/components/title_bar.dart';
import 'package:tara_ui/format.dart';
import 'package:tara_ui/motion/liquid_background.dart';
import 'package:tara_ui/motion/liquid_wave.dart';
import 'package:tara_ui/tara_colors.dart';
import 'package:tara_ui/tara_typography.dart';

import '../../app/providers.dart';
import '../../core/api/client_models.dart';
import '../../l10n/app_localizations.dart';
import '../common/error_text.dart';
import 'pending_section.dart';

/// Durée du lien envoyé au client (`PENDING_LINK_TTL_HOURS` du serveur : 72 h).
const pendingLinkTtl = Duration(hours: 72);

/// Envoi en masse · « En attente d'adresse » : chaque colis qui attend le point de son client,
/// avec une jauge liquide du temps qui reste avant l'expiration du lien, et ce qu'on peut faire
/// (relancer, renvoyer le lien, payer un départ bloqué, annuler).
class PendingScreen extends ConsumerWidget {
  const PendingScreen({super.key, required this.onOpenOrder, this.now});

  /// Ouvre la commande créée (paiement Mobile Money à valider).
  final ValueChanged<String> onOpenOrder;
  final DateTime Function()? now;

  static const _blobs = [BlobSpec(alignment: Alignment(1.25, -1.05), size: 240, colors: BlobSpec.brand, blur: 70)];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    final pending = ref.watch(pendingDeliveriesProvider).value ?? const <PendingDelivery>[];
    final at = now?.call() ?? DateTime.now();
    return TaraScreen(
      blobs: _blobs,
      safeBottom: false,
      child: Column(
        children: [
          TitleBar(
            title: l.pendingScreenTitle,
            subtitle: l.pendingScreenSubtitle(pending.length),
            backLabel: l.back,
            onBack: () => Navigator.of(context).pop(),
          ),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(20, 14, 20, 24),
              children: [
                Text(l.pendingIntro, style: TaraText.label.copyWith(color: c.textSecondary, height: 1.5)),
                const SizedBox(height: 10),
                for (final item in pending) ...[
                  PendingCard(key: ValueKey(item.id), item: item, now: at, onOpenOrder: onOpenOrder),
                  const SizedBox(height: 10),
                ],
                Text(
                  l.pendingGaugeNote(pendingLinkTtl.inDays),
                  style: TaraText.small.copyWith(color: c.textTertiary, height: 1.5),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Un colis en attente : jauge, nom et numéro, état, montant à encaisser, deux boutons.
class PendingCard extends ConsumerStatefulWidget {
  const PendingCard({super.key, required this.item, required this.now, required this.onOpenOrder});

  final PendingDelivery item;
  final DateTime now;
  final ValueChanged<String> onOpenOrder;

  @override
  ConsumerState<PendingCard> createState() => _PendingCardState();
}

class _PendingCardState extends ConsumerState<PendingCard> {
  bool _busy = false;
  String? _error;

  PendingDelivery get _item => widget.item;

  Future<void> _run(Future<void> Function() action) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await action();
    } catch (error) {
      if (mounted) setState(() => _error = errorMessage(context, error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _share() {
    final text = AppLocalizations.of(context).pendingShareText(_item.firstName, _item.linkUrl);
    return _run(() => ref.read(shareProvider)(text, null));
  }

  Future<void> _resend() {
    final l = AppLocalizations.of(context);
    final messenger = ScaffoldMessenger.maybeOf(context);
    return _run(() async {
      await ref.read(clientApiProvider).resendPending(_item.id);
      ref.invalidate(pendingDeliveriesProvider);
      messenger?.showSnackBar(SnackBar(content: Text(l.pendingResent(_item.firstName))));
    });
  }

  Future<void> _pay() => showModalBottomSheet<void>(
    context: context,
    backgroundColor: Colors.transparent,
    isScrollControlled: true,
    // La feuille s'ouvre au-dessus de l'écran : même accès à l'API que lui.
    builder: (_) => UncontrolledProviderScope(
      container: ProviderScope.containerOf(context, listen: false),
      child: PendingActions(item: _item, onOpenOrder: widget.onOpenOrder),
    ),
  );

  Future<void> _remove() async {
    final l = AppLocalizations.of(context);
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        content: Text(l.pendingRemoveConfirm(_item.batchNumber, _item.firstName)),
        actions: [
          TextButton(onPressed: () => Navigator.of(context).pop(false), child: Text(l.cancel)),
          TextButton(onPressed: () => Navigator.of(context).pop(true), child: Text(l.pendingRemove)),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    await _run(() async {
      await ref.read(clientApiProvider).cancelPending(_item.id);
      ref.invalidate(pendingDeliveriesProvider);
    });
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    final left = _item.linkExpiresAt.difference(widget.now);
    final hours = (left.inMinutes / 60).ceil().clamp(0, 9999);
    final days = (left.inMinutes / (60 * 24)).ceil().clamp(0, 9999);
    final (detail, danger) = switch (_item.status) {
      'EXPIRED' => (l.pendingExpired, true),
      'BLOCKED' when _item.blockedReason == 'INSUFFICIENT_BALANCE' => (l.pendingBlockedBalance, true),
      'BLOCKED' => (l.pendingBlocked, true),
      _ => (hours >= 24 ? l.pendingValidDays(days) : l.pendingValidHours(hours), false),
    };
    final (action, onAction) = switch (_item.status) {
      'EXPIRED' => (l.pendingResend, _resend),
      'BLOCKED' => (l.pendingPay, _pay),
      _ => (l.pendingRelaunch, _share),
    };
    return GlassCard(
      radius: 22,
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              _TimeGauge(
                level: _item.status == 'BLOCKED' ? 1 : left.inMinutes / pendingLinkTtl.inMinutes,
                label: switch (_item.status) {
                  'BLOCKED' => '!',
                  _ when hours >= 24 => l.pendingLeftDays(days),
                  _ => l.pendingLeftHours(hours),
                },
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      l.pendingNameNumber(_item.recipientName, _item.batchNumber),
                      style: TaraText.text.copyWith(color: c.textPrimary, fontWeight: FontWeight.w800),
                    ),
                    Text(
                      detail,
                      style: TaraText.small.copyWith(color: danger ? c.dangerText : c.textSecondary, height: 1.35),
                    ),
                  ],
                ),
              ),
              if (_item.codAmount > 0) ...[
                const SizedBox(width: 8),
                Text(
                  '${formatAmount(_item.codAmount)} F',
                  style: TaraText.label.copyWith(color: c.textPrimary, fontWeight: FontWeight.w800),
                ),
              ],
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: _CardButton(label: action, filled: true, onPressed: _busy ? null : () => unawaited(onAction())),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _CardButton(
                  label: l.pendingCancel,
                  filled: false,
                  onPressed: _busy ? null : () => unawaited(_remove()),
                ),
              ),
            ],
          ),
          if (_error != null) ...[const SizedBox(height: 8), ErrorLine(_error!)],
        ],
      ),
    );
  }
}

/// Rond de 46 : le liquide descend avec le temps qui reste avant l'expiration du lien.
class _TimeGauge extends StatelessWidget {
  const _TimeGauge({required this.level, required this.label});

  final double level;
  final String label;

  @override
  Widget build(BuildContext context) {
    // Liquide bas : le chiffre est sur le fond de la carte, écrit dans la couleur du texte.
    final onLiquid = level >= .5;
    final c = TaraColors.of(context);
    return ExcludeSemantics(
      child: Container(
        width: 46,
        height: 46,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          border: Border.all(color: const Color.fromRGBO(255, 177, 92, .5), width: 2),
        ),
        child: ClipOval(
          child: Stack(
            fit: StackFit.expand,
            children: [
              LiquidFill(
                level: level.clamp(0, 1),
                front: const LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [TaraBrand.amber, TaraBrand.orange, TaraBrand.red],
                  stops: [0, .4, 1],
                ),
                back: const Color.fromRGBO(255, 61, 0, .5),
                frontPeriod: const Duration(seconds: 5),
                backPeriod: const Duration(seconds: 8),
                amplitude: 3,
              ),
              Center(
                child: Text(
                  label,
                  style: TaraText.small.copyWith(
                    color: onLiquid ? Colors.white : c.textPrimary,
                    fontWeight: FontWeight.w800,
                    fontSize: 11,
                    shadows: onLiquid
                        ? const [Shadow(color: Color.fromRGBO(0, 0, 0, .4), blurRadius: 4, offset: Offset(0, 1))]
                        : null,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Bouton de carte (40 de haut, coins 12) : teinté orange, ou simplement bordé.
class _CardButton extends StatelessWidget {
  const _CardButton({required this.label, required this.filled, required this.onPressed});

  final String label;
  final bool filled;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final c = TaraColors.of(context);
    return Semantics(
      button: true,
      enabled: onPressed != null,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onPressed,
        child: Opacity(
          opacity: onPressed == null ? .5 : 1,
          child: Container(
            constraints: const BoxConstraints(minHeight: 40),
            alignment: Alignment.center,
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
            decoration: BoxDecoration(
              color: filled ? const Color.fromRGBO(255, 177, 92, .14) : null,
              border: filled ? null : Border.all(color: c.textPrimary.withValues(alpha: .14)),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Text(
              label,
              textAlign: TextAlign.center,
              style: TaraText.small.copyWith(color: filled ? c.accentText : c.textPrimary, fontWeight: FontWeight.w800),
            ),
          ),
        ),
      ),
    );
  }
}
