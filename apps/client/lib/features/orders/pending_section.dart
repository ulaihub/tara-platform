import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tara_ui/components/buttons.dart';
import 'package:tara_ui/components/glass.dart';
import 'package:tara_ui/components/layout.dart';
import 'package:tara_ui/tara_colors.dart';
import 'package:tara_ui/tara_icons.dart';
import 'package:tara_ui/tara_typography.dart';

import '../../app/providers.dart';
import '../../core/api/client_models.dart';
import '../../l10n/app_localizations.dart';
import '../common/error_text.dart';
import '../common/scoped_page.dart';
import '../home/home_screen.dart';
import 'pending_screen.dart';

/// Colis d'un envoi en masse qui attendent l'adresse de leur client (ou dont le départ est
/// bloqué), relus à chaque retour sur l'onglet Commandes.
final pendingDeliveriesProvider = FutureProvider<List<PendingDelivery>>(
  (ref) => ref.read(clientApiProvider).pendingDeliveries(),
);

/// En tête de l'onglet Commandes : « 2 colis attendent l'adresse du client › », qui ouvre
/// l'écran « En attente d'adresse ». Rien quand aucun colis n'attend.
class PendingSection extends ConsumerWidget {
  const PendingSection({super.key, required this.onOpenOrder, this.now});

  /// Ouvre la commande créée (paiement Mobile Money à valider).
  final ValueChanged<String> onOpenOrder;
  final DateTime Function()? now;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    final pending = ref.watch(pendingDeliveriesProvider).value ?? const <PendingDelivery>[];
    if (pending.isEmpty) return const SizedBox.shrink();
    final blocked = pending.any((p) => p.status != 'WAITING');
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Semantics(
        button: true,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: () => unawaited(
            Navigator.of(context)
                .push(scopedPage<void>(context, (_) => PendingScreen(onOpenOrder: onOpenOrder, now: now))),
          ),
          child: GlassCard(
            radius: 22,
            shadow: false,
            padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
            child: Row(
              children: [
                IconTile(
                  icon: TaraIcons.clock,
                  size: 38,
                  radius: 12,
                  tone: blocked ? TintTone.danger : TintTone.accent,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        l.pendingTitle,
                        style: TaraText.text.copyWith(color: c.textPrimary, fontWeight: FontWeight.w700),
                      ),
                      Text(l.pendingEntry(pending.length), style: TaraText.small.copyWith(color: c.textSecondary)),
                    ],
                  ),
                ),
                TaraIcon(TaraIcons.chevronRight, size: 18, color: c.textTertiary),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Départ bloqué (point reçu, mais ventes insuffisantes) : nouvel essai avec les ventes, ou
/// Mobile Money — la commande est créée et s'ouvre sur son paiement.
class PendingActions extends ConsumerStatefulWidget {
  const PendingActions({super.key, required this.item, required this.onOpenOrder});

  final PendingDelivery item;
  final ValueChanged<String> onOpenOrder;

  @override
  ConsumerState<PendingActions> createState() => _PendingActionsState();
}

class _PendingActionsState extends ConsumerState<PendingActions> {
  bool _busy = false;
  String? _error;

  PendingDelivery get _item => widget.item;

  Future<void> _release(String? method) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final result = await ref.read(clientApiProvider).releasePending(_item.id, feePaymentMethod: method);
      final orderId = result.orderId;
      ref
        ..invalidate(pendingDeliveriesProvider)
        ..invalidate(activeOrdersProvider);
      if (!mounted) return;
      if (orderId != null) {
        Navigator.of(context).pop();
        widget.onOpenOrder(orderId);
      } else if (result.status == 'BLOCKED') {
        setState(() => _error = AppLocalizations.of(context).pendingBlockedBalance);
      }
    } catch (error) {
      if (mounted) setState(() => _error = errorMessage(context, error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    return SafeArea(
      child: GlassPanel(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              l.pendingParcel(_item.batchNumber, _item.recipientName),
              style: TaraText.cardTitle.copyWith(color: c.textPrimary),
            ),
            const SizedBox(height: 14),
            GlassButton(
              label: l.pendingRetry,
              icon: TaraIcons.refresh,
              color: c.accentText,
              onPressed: _busy ? null : () => unawaited(_release(null)),
            ),
            const SizedBox(height: 8),
            GlassButton(
              label: '${l.pendingPayMomo} · ${l.payMtn}',
              icon: TaraIcons.phone,
              color: c.accentText,
              onPressed: _busy ? null : () => unawaited(_release('MOMO_MTN')),
            ),
            const SizedBox(height: 8),
            GlassButton(
              label: '${l.pendingPayMomo} · ${l.payOrange}',
              icon: TaraIcons.phone,
              color: c.accentText,
              onPressed: _busy ? null : () => unawaited(_release('MOMO_ORANGE')),
            ),
            if (_error != null) ...[const SizedBox(height: 10), ErrorLine(_error!)],
          ],
        ),
      ),
    );
  }
}
