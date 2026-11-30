import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tara_core/api/api_exception.dart';
import 'package:tara_ui/components/buttons.dart';
import 'package:tara_ui/components/glass.dart';
import 'package:tara_ui/components/layout.dart';
import 'package:tara_ui/components/pin_flow.dart';
import 'package:tara_ui/components/title_bar.dart';
import 'package:tara_ui/format.dart';
import 'package:tara_ui/motion/effects.dart';
import 'package:tara_ui/motion/liquid_background.dart';
import 'package:tara_ui/tara_colors.dart';
import 'package:tara_ui/tara_icons.dart';
import 'package:tara_ui/tara_typography.dart';

import '../../app/providers.dart';
import '../../core/api/client_models.dart';
import '../../l10n/app_localizations.dart';
import '../common/error_text.dart';
import '../common/pin.dart';
import '../common/scoped_page.dart';
import '../home/home_screen.dart' show walletProvider;
import '../wallet/wallet_screen.dart';
import 'profile_screen.dart' show exportMyData;

/// Refus du serveur que le portefeuille permet de régler (solde, dette, retrait en cours).
const _walletErrors = {'ACCOUNT_HAS_BALANCE', 'ACCOUNT_HAS_DEBT', 'ACCOUNT_HAS_PAYOUT_IN_PROGRESS'};

/// Suppression du compte (droit à l'effacement) : ce qui est effacé, ce qui bloque (argent
/// encore chez Tara, retrait en cours), puis code secret (ou empreinte) et suppression
/// définitive. Le serveur refuse de toute façon tant qu'une commande, une dette, un solde ou
/// un retrait reste.
class DeleteAccountScreen extends ConsumerStatefulWidget {
  const DeleteAccountScreen({super.key, required this.me, required this.onBack});

  final Me me;
  final VoidCallback onBack;

  @override
  ConsumerState<DeleteAccountScreen> createState() => _DeleteAccountScreenState();
}

class _DeleteAccountScreenState extends ConsumerState<DeleteAccountScreen> {
  static const _blobs = [BlobSpec(alignment: Alignment(1.2, -1.05), size: 300, colors: BlobSpec.brand, blur: 70)];

  bool _busy = false;
  String? _error;

  /// Le refus porte sur l'argent : lien vers le portefeuille.
  bool _walletError = false;

  /// Téléchargement des données en cours.
  bool _exporting = false;

  /// Ce qui empêche la suppression, d'après le portefeuille (le serveur vérifie aussi), et
  /// si c'est un solde trop petit pour être retiré (décision du 30/11 : texte seulement).
  ({String text, bool small})? _blocker(AppLocalizations l, Wallet wallet) {
    String f(int amount) => '${formatAmount(amount)} F';
    final shop = wallet.merchantBalance ?? 0;
    if (shop < 0) return (text: l.deleteAccountDebt(f(-shop)), small: false);
    if (wallet.openPayout != null) return (text: l.deleteAccountPayout, small: false);
    final left = wallet.customerBalance + (shop > 0 ? shop : 0);
    if (left > 0) {
      // Sous le minimum d'un envoi Mobile Money, il ne peut pas être retiré : il sert aux
      // livraisons, ou le service client aide à le récupérer.
      final small =
          (wallet.customerBalance > 0 && wallet.customerBalance < wallet.customerWithdrawalMinimum) ||
          (shop > 0 && shop < wallet.withdrawalMinimum);
      if (!small) return (text: l.deleteAccountBalance(f(left)), small: false);
      final minimum = wallet.withdrawalMinimum > wallet.customerWithdrawalMinimum
          ? wallet.withdrawalMinimum
          : wallet.customerWithdrawalMinimum;
      return (text: l.deleteAccountSmallBalance(f(left), f(minimum)), small: true);
    }
    return null;
  }

  Future<void> _export() async {
    setState(() {
      _exporting = true;
      _error = null;
    });
    try {
      await exportMyData(ref, AppLocalizations.of(context).exportDataShare);
    } catch (error) {
      if (mounted) setState(() => _error = errorMessage(context, error));
    } finally {
      if (mounted) setState(() => _exporting = false);
    }
  }

  Future<void> _run(Future<void> Function() action) async {
    setState(() {
      _busy = true;
      _error = null;
      _walletError = false;
    });
    try {
      await action();
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _error = errorMessage(context, error);
        _walletError = _walletErrors.contains(error.code);
      });
      if (_walletError) ref.invalidate(walletProvider);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _delete() => _run(() async {
    final api = ref.read(clientApiProvider);
    final deleted = await withPin<bool>(
      context,
      pinServices(context, ref),
      reason: AppLocalizations.of(context).pinReasonDelete,
      action: (proof) async {
        await api.deleteAccount(proof: proof);
        return true;
      },
    );
    if (deleted != true) return;
    // Compte effacé : session révoquée par le serveur, l'app revient à l'accueil.
    try {
      await ref.read(authControllerProvider.notifier).logout();
    } catch (_) {
      // Jeton déjà révoqué : la session locale est effacée quand même.
    }
  });

  void _openWallet() => unawaited(
    Navigator.of(
      context,
    ).push(scopedPage<void>(context, (route) => WalletScreen(me: widget.me, onBack: () => Navigator.of(route).pop()))),
  );

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    final wallet = ref.watch(walletProvider);
    final blocked = switch (wallet.value) {
      final data? => _blocker(l, data),
      null => null,
    };
    final blocker = blocked?.text;

    final supportPhone = ref.watch(appConfigProvider).value?.supportPhone;
    final body = TaraText.label.copyWith(color: c.textPrimary.withValues(alpha: .8), height: 1.5);

    return TaraScreen(
      safeBottom: false,
      blobs: _blobs,
      child: Column(
        children: [
          TitleBar(
            title: l.accountDataTitle,
            subtitle: l.accountDataSubtitle,
            backLabel: l.back,
            onBack: _busy ? null : widget.onBack,
          ),
          Expanded(
            child: ScrollWithFooter(
              horizontal: 20,
              top: 14,
              content: [
                // Maquette : la copie des données en tête, la suppression dessous.
                _ExportCard(
                  title: l.exportDataRow,
                  subtitle: l.exportDataRowSubtitle,
                  busy: _exporting,
                  onTap: _busy || _exporting ? null : () => unawaited(_export()),
                ),
                const SizedBox(height: 18),
                Semantics(
                  header: true,
                  child: Text(
                    l.deleteAccountTitle,
                    style: TaraText.bodyStrong.copyWith(color: c.dangerText, fontSize: 16, fontWeight: FontWeight.w800),
                  ),
                ),
                const SizedBox(height: 8),
                Text('${l.deleteAccountBody} ${l.deleteAccountFinal}', style: body),
                const SizedBox(height: 12),
                if (wallet.isLoading && wallet.value == null)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 16),
                    child: Center(child: GooLoader(compact: true)),
                  )
                else if (blocker != null) ...[
                  // Encadré orange de la maquette : ce qui reste chez Tara, et quoi faire.
                  TintBox(
                    tone: TintTone.accent,
                    child: Semantics(
                      liveRegion: true,
                      child: Text(blocker, style: TaraText.label.copyWith(color: c.textPrimary, height: 1.5)),
                    ),
                  ),
                  const SizedBox(height: 4),
                  Wrap(
                    spacing: 18,
                    children: [
                      if ((blocked?.small ?? false) && supportPhone != null)
                        TaraLink(
                          label: l.callSupport,
                          onPressed: () =>
                              unawaited(ref.read(launcherProvider)(Uri(scheme: 'tel', path: supportPhone))),
                        ),
                      TaraLink(label: l.openWallet, onPressed: _openWallet),
                    ],
                  ),
                ],
                if (_error != null) ...[
                  const SizedBox(height: 12),
                  ErrorLine(_error!),
                  if (_walletError && blocker == null) ...[
                    const SizedBox(height: 4),
                    TaraLink(label: l.openWallet, onPressed: _openWallet),
                  ],
                ],
              ],
              footer: _DeleteButton(
                label: l.deleteAccountConfirmPin,
                loading: _busy,
                onPressed: wallet.value == null || blocker != null ? null : () => unawaited(_delete()),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// « Télécharger mes données » (maquette) : carte en tête de l'écran.
class _ExportCard extends StatelessWidget {
  const _ExportCard({required this.title, required this.subtitle, required this.busy, required this.onTap});

  final String title;
  final String subtitle;
  final bool busy;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final c = TaraColors.of(context);
    return Semantics(
      button: true,
      enabled: onTap != null,
      child: Squish(
        enabled: onTap != null,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: onTap,
          child: GlassCard(
            radius: 22,
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            child: MergeSemantics(
              child: Row(
                children: [
                  Container(
                    width: 40,
                    height: 40,
                    decoration: BoxDecoration(color: c.accentTintBg, borderRadius: BorderRadius.circular(12)),
                    child: Center(
                      child: busy
                          ? const GooLoader(compact: true)
                          : TaraIcon(TaraIcons.download, size: 20, color: c.accentText),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          title,
                          style: TaraText.text.copyWith(color: c.textPrimary, fontWeight: FontWeight.w700),
                        ),
                        Text(subtitle, style: TaraText.small.copyWith(color: c.textSecondary)),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Bouton de la suppression (maquette) : contour rouge, fond transparent ; gris tant que
/// quelque chose bloque.
class _DeleteButton extends StatelessWidget {
  const _DeleteButton({required this.label, required this.loading, required this.onPressed});

  final String label;
  final bool loading;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final c = TaraColors.of(context);
    final enabled = onPressed != null && !loading;
    final ink = onPressed == null ? c.textPrimary.withValues(alpha: .35) : c.dangerText;
    return Semantics(
      button: true,
      enabled: enabled,
      label: label,
      excludeSemantics: true,
      child: Squish(
        enabled: enabled,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: enabled ? onPressed : null,
          child: Container(
            height: 56,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: ink, width: 2),
            ),
            child: loading
                ? const GooLoader(compact: true)
                : Text(
                    label,
                    style: TaraText.button.copyWith(color: ink, fontSize: 15, fontWeight: FontWeight.w800),
                  ),
          ),
        ),
      ),
    );
  }
}
