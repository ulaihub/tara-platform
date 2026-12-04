import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tara_core/api/support_api.dart';
import 'package:tara_ui/components/buttons.dart';
import 'package:tara_ui/components/glass.dart';
import 'package:tara_ui/components/layout.dart';
import 'package:tara_ui/components/money.dart';
import 'package:tara_ui/format.dart';
import 'package:tara_ui/motion/effects.dart';
import 'package:tara_ui/motion/liquid_background.dart';
import 'package:tara_ui/tara_colors.dart';
import 'package:tara_ui/tara_icons.dart';
import 'package:tara_ui/tara_typography.dart';

import '../../app/providers.dart';
import '../../core/api/models.dart';
import '../../l10n/app_localizations.dart';
import '../common/error_text.dart';
import '../course/course_page.dart';

/// Fermeture du compte livreur : demandée à l'équipe Tara (service client), qui la fait
/// depuis le back-office après vérification. Rien ne part tant qu'une course, de l'argent
/// dû à Tara, un solde ou un retrait en cours empêche la fermeture.
class CloseAccountScreen extends ConsumerStatefulWidget {
  const CloseAccountScreen({super.key, required this.onBack});

  final VoidCallback onBack;

  @override
  ConsumerState<CloseAccountScreen> createState() => _CloseAccountScreenState();
}

class _CloseAccountScreenState extends ConsumerState<CloseAccountScreen> {
  static const _blobs = [BlobSpec(alignment: Alignment(1.2, -1.05), size: 300, colors: BlobSpec.brand, blur: 70)];

  late Future<RiderWallet> _wallet = ref.read(riderApiProvider).riderWallet();
  bool _sending = false;
  bool _sent = false;
  String? _error;

  /// Les 3 contrôles de la maquette, dans l'ordre où le livreur peut les régler : course,
  /// argent dû à Tara, solde (ou retrait en cours). Sous le minimum du prestataire, le solde
  /// ne peut pas être retiré : le service client aide à le récupérer (décision du 30/11,
  /// texte seulement, aucune règle d'argent nouvelle).
  List<_Check> _checks(AppLocalizations l, RiderWallet wallet, bool onCourse) {
    String f(int amount) => '${formatAmount(amount)} F';
    final debt = (wallet.earnings < 0 ? -wallet.earnings : 0) + wallet.cashHeld;
    final left = wallet.earnings;
    return [
      if (onCourse)
        _Check.warn(l.closeAccountCourseBusy, l.closeAccountCourse)
      else
        _Check.ok(l.closeAccountCourseOk, l.closeAccountCourseOkSub),
      if (debt > 0)
        _Check.warn(l.closeAccountOwed(f(debt)), l.closeAccountOwedSub)
      else
        _Check.ok(l.closeAccountCashOk, l.closeAccountCashOkSub),
      if (wallet.openPayout != null)
        _Check.warn(l.closeAccountPayoutTitle, l.closeAccountPayout)
      else if (left > 0 && left < wallet.withdrawalMinimum)
        _Check.warn(
          l.closeAccountBalanceLeft(f(left)),
          l.closeAccountSmallBalanceSub(f(wallet.withdrawalMinimum)),
          callSupport: true,
        )
      else if (left > 0)
        _Check.warn(l.closeAccountBalanceLeft(f(left)), l.closeAccountBalanceLeftSub)
      else
        // Solde négatif : la dette est dite au-dessus, il n'y a rien à récupérer.
        _Check.ok(left == 0 ? l.closeAccountBalanceEmpty : l.closeAccountBalanceNothing, l.closeAccountBalanceEmptySub),
    ];
  }

  Future<void> _send() async {
    final l = AppLocalizations.of(context);
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      await ref
          .read(supportBackendProvider)
          .open(
            category: SupportCategory.other,
            subject: l.closeAccountTicketSubject,
            message: l.closeAccountTicketMessage,
          );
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
    final activeOrder = ref.watch(activeOrderProvider);

    final supportPhone = ref.watch(riderConfigProvider).value?.supportPhone;

    return TaraScreen(
      safeBottom: false,
      blobs: _blobs,
      child: FutureBuilder<RiderWallet>(
        future: _wallet,
        builder: (context, snapshot) {
          final wallet = snapshot.data;
          return ListenableBuilder(
            listenable: activeOrder,
            builder: (context, _) {
              final checks = wallet == null ? const <_Check>[] : _checks(l, wallet, activeOrder.order != null);
              final blocked = wallet == null || checks.any((check) => !check.ok);
              return ScrollWithFooter(
                horizontal: 20,
                top: 8,
                content: [
                  CourseHeader(
                    kicker: l.myAccount,
                    title: l.closeAccountTitle,
                    subtitle: l.closeAccountRowSubtitle,
                    onBack: _sending ? () {} : widget.onBack,
                  ),
                  const SizedBox(height: 20),
                  Text(
                    l.closeAccountBody,
                    style: TaraText.text.copyWith(color: c.textPrimary.withValues(alpha: .82), height: 1.5),
                  ),
                  const SizedBox(height: 12),
                  if (snapshot.hasError) ...[
                    Row(
                      children: [
                        Expanded(child: ErrorLine(errorMessage(context, snapshot.error!))),
                        TaraLink(
                          label: l.retry,
                          onPressed: () => setState(() => _wallet = ref.read(riderApiProvider).riderWallet()),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                  ] else if (wallet == null)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 16),
                      child: Center(child: GooLoader(compact: true)),
                    )
                  else
                    for (final check in checks) ...[
                      _CheckRow(check),
                      if (check.callSupport && supportPhone != null)
                        Align(
                          alignment: AlignmentDirectional.centerStart,
                          child: TaraLink(
                            label: l.closeAccountCallSupport,
                            onPressed: () =>
                                unawaited(ref.read(launcherProvider)(Uri(scheme: 'tel', path: supportPhone))),
                          ),
                        ),
                      const SizedBox(height: 12),
                    ],
                  GlassCard(
                    radius: 22,
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                    child: Text(
                      l.closeAccountErased,
                      style: TaraText.small.copyWith(
                        fontSize: 12,
                        height: 1.5,
                        color: c.textPrimary.withValues(alpha: .75),
                      ),
                    ),
                  ),
                  if (_sent) ...[
                    const SizedBox(height: 12),
                    DoneBox(title: l.closeAccountSentTitle, body: l.closeAccountSentBody),
                  ],
                  if (_error != null) ...[const SizedBox(height: 12), ErrorLine(_error!)],
                ],
                footer: _sent
                    ? PrimaryButton(label: l.close, icon: TaraIcons.check, onPressed: widget.onBack)
                    : PrimaryButton(
                        label: l.closeAccountSend,
                        icon: TaraIcons.arrowRight,
                        loading: _sending,
                        onPressed: blocked ? null : () => unawaited(_send()),
                      ),
              );
            },
          );
        },
      ),
    );
  }
}

/// Un contrôle de la maquette : coche verte quand c'est réglé, « ! » orange sinon.
@immutable
class _Check {
  const _Check.ok(this.title, this.detail) : ok = true, callSupport = false;
  const _Check.warn(this.title, this.detail, {this.callSupport = false}) : ok = false;

  final String title;
  final String detail;
  final bool ok;

  /// Solde trop petit pour un retrait : lien « Appeler le service client » dessous.
  final bool callSupport;
}

class _CheckRow extends StatelessWidget {
  const _CheckRow(this.check);

  final _Check check;

  @override
  Widget build(BuildContext context) {
    final c = TaraColors.of(context);
    final ok = check.ok;
    return MergeSemantics(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: ok ? const Color.fromRGBO(74, 222, 155, .06) : const Color.fromRGBO(255, 138, 61, .08),
          borderRadius: BorderRadius.circular(18),
          border: Border.all(
            color: ok ? const Color.fromRGBO(74, 222, 155, .30) : const Color.fromRGBO(255, 138, 61, .45),
          ),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 26,
              height: 26,
              decoration: BoxDecoration(
                color: ok ? const Color(0xFF10A06E) : const Color(0xFFE5732A),
                shape: BoxShape.circle,
              ),
              alignment: Alignment.center,
              child: ok
                  ? const TaraIcon(TaraIcons.check, size: 15, strokeWidth: 2.6, color: Color(0xFFFFFFFF))
                  : ExcludeSemantics(
                      child: Text(
                        '!',
                        style: TaraText.small.copyWith(
                          fontSize: 13,
                          fontWeight: FontWeight.w800,
                          color: const Color(0xFFFFFFFF),
                        ),
                      ),
                    ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(check.title, style: TaraText.bodyStrong.copyWith(fontSize: 14, color: c.textPrimary)),
                  const SizedBox(height: 3),
                  Text(
                    check.detail,
                    style: TaraText.small.copyWith(
                      fontSize: 12,
                      height: 1.45,
                      color: c.textPrimary.withValues(alpha: .72),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
