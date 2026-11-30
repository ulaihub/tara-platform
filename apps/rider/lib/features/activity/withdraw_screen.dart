import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tara_core/api/api_exception.dart';
import 'package:tara_core/phone/phone_format.dart';
import 'package:tara_core/realtime/realtime_client.dart';
import 'package:tara_ui/components/buttons.dart';
import 'package:tara_ui/components/glass.dart';
import 'package:tara_ui/components/inputs.dart';
import 'package:tara_ui/components/layout.dart';
import 'package:tara_ui/components/money.dart';
import 'package:tara_ui/components/operator_logo.dart';
import 'package:tara_ui/components/pin_flow.dart';
import 'package:tara_ui/feedback/tara_feedback.dart';
import 'package:tara_ui/format.dart';
import 'package:tara_ui/tara_colors.dart';
import 'package:tara_ui/tara_icons.dart';
import 'package:tara_ui/tara_typography.dart';

import '../../app/providers.dart';
import '../../core/api/models.dart';
import '../../core/offline/action_queue.dart' show newEventId;
import '../../l10n/app_localizations.dart';
import '../common/error_text.dart';
import '../common/pin.dart';
import '../course/course_page.dart';

/// Plus petit retrait partiel (comme le serveur) ; tout le solde peut toujours être retiré.
const withdrawMin = 500;

enum _WithdrawState { idle, sending, processing, approval, done, failed }

/// Retrait des gains vers le Mobile Money du livreur (G5) : tout le disponible par défaut ou
/// un autre montant, frais et montant reçu affichés avant de confirmer. Le retrait part sur
/// le numéro du compte, le seul permis.
class WithdrawScreen extends ConsumerStatefulWidget {
  const WithdrawScreen({super.key, required this.wallet, required this.onBack, required this.onDone, this.proof});

  final RiderWallet wallet;

  /// Code secret déjà donné pour afficher le solde : confirme le retrait sans le redemander.
  final PinProof? proof;
  final VoidCallback onBack;

  /// Fermeture après une demande envoyée : le solde est relu.
  final VoidCallback onDone;

  @override
  ConsumerState<WithdrawScreen> createState() => _WithdrawScreenState();
}

class _WithdrawScreenState extends ConsumerState<WithdrawScreen> {
  /// Puce choisie : tout le solde, le minimum du prestataire, ou l'autre montant tapé.
  String _choice = 'all';
  int? _custom;
  String? _phone;
  String? _operator;
  _WithdrawState _state = _WithdrawState.idle;
  String? _error;
  Payout? _payout;

  /// Même demande renvoyée (réponse perdue) : pas de second retrait. Une demande changée
  /// (montant, opérateur) en est une autre.
  String _key = newEventId();
  String? _sentWith;
  StreamSubscription<RealtimeEvent>? _events;

  @override
  void initState() {
    super.initState();
    unawaited(_loadPhone());
  }

  @override
  void dispose() {
    unawaited(_events?.cancel());
    super.dispose();
  }

  int get _available => widget.wallet.available;

  /// Montant de la puce choisie (tout le disponible par défaut).
  int get _amount => switch (_choice) {
    'floor' when _floor > 0 && _floor < _available => _floor,
    'other' => _custom ?? _available,
    _ => _available,
  };

  /// Minimum du prestataire Mobile Money : en dessous, l'envoi serait refusé.
  int get _floor => widget.wallet.withdrawalMinimum;
  bool get _belowFloor => _available < _floor;
  bool get _amountValid => _valid(_amount);

  Future<void> _loadPhone() async {
    try {
      final phone = (await ref.read(riderApiProvider).me())['phone'] as String?;
      if (!mounted || phone == null) return;
      setState(() {
        _phone = phone;
        _operator ??= guessOperator(digitsOf(phone).replaceFirst(RegExp('^237'), ''));
      });
    } catch (_) {
      // Sans réseau : le bouton attend le numéro.
    }
  }

  Future<void> _send() async {
    final l = AppLocalizations.of(context);
    final phone = _phone;
    final operator = _operator;
    if (phone == null || operator == null) return;
    if (!_amountValid) {
      setState(() => _error = l.withdrawRange(_f(_floor > withdrawMin ? _floor : withdrawMin), _f(_available)));
      return;
    }
    final amount = _amount;
    final request = '$amount|$operator';
    if (_sentWith != null && _sentWith != request) _key = newEventId();
    _sentWith = request;
    setState(() {
      _state = _WithdrawState.sending;
      _error = null;
    });
    unawaited(_events?.cancel());
    _events = ref.read(realtimeProvider).stream.listen(_onEvent);
    final key = _key;
    try {
      Future<Payout> send(PinProof proof) => ref
          .read(riderApiProvider)
          .withdraw(
            // Tout le disponible : le serveur le recalcule (rien ne reste si le solde a bougé).
            amount: amount == _available ? null : amount,
            phone: phone,
            operator: operator,
            idempotencyKey: key,
            proof: proof,
          );
      // Confirmé par le code secret (ou l'empreinte), comme un retrait MoMo : celui donné pour
      // afficher le solde, sinon il est demandé maintenant.
      Payout? payout;
      if (widget.proof case final given?) {
        try {
          payout = await send(given);
        } on ApiException catch (error) {
          if (!error.code.startsWith('PIN_') && error.code != 'BIOMETRIC_INVALID') rethrow;
        }
      }
      if (!mounted) return;
      payout ??= await withPin<Payout>(
        context,
        pinServices(context, ref),
        reason: l.pinReasonWithdraw(_f(amount)),
        action: send,
      );
      if (!mounted) return;
      if (payout == null) {
        // Code secret abandonné : rien n'est parti.
        setState(() => _state = _WithdrawState.idle);
        return;
      }
      _payout = payout;
      _apply(payout.status);
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _state = _WithdrawState.idle;
        _error = errorMessage(context, error);
      });
    }
  }

  void _onEvent(RealtimeEvent event) {
    if (event.name != 'payout.status' || event.payload['payoutId'] != _payout?.id) return;
    _apply(event.payload['status'] as String?);
  }

  void _apply(String? status) {
    if (!mounted) return;
    switch (status) {
      case 'SUCCEEDED':
        if (_state != _WithdrawState.done) TaraFeedback.play(context, TaraSound.cash);
        setState(() => _state = _WithdrawState.done);
      case 'FAILED' || 'CANCELLED':
        setState(() {
          _state = _WithdrawState.failed;
          // Nouvelle demande : nouvel identifiant.
          _key = newEventId();
          _sentWith = null;
        });
      case 'AWAITING_APPROVAL':
        setState(() => _state = _WithdrawState.approval);
      case 'PENDING' || 'PROCESSING':
        setState(() => _state = _WithdrawState.processing);
    }
  }

  static String _f(int amount) => '${formatAmount(amount)} F';

  bool _valid(int amount) =>
      amount >= _floor && (amount == _available || (amount >= withdrawMin && amount <= _available));

  /// « Autre » : pavé de montant, avec ce que le livreur recevra une fois les frais retenus.
  Future<void> _pickOther() async {
    final l = AppLocalizations.of(context);
    final value = await showAmountSheet(
      context,
      strings: AmountSheetStrings(title: l.withdrawSheetTitle, confirm: l.amountValidate, erase: l.amountKeypadErase),
      check: (value) => _valid(value)
          ? AmountCheck(ok: true, hint: l.withdrawSheetReceive(_f(value - widget.wallet.withdrawalFeeFor(value))))
          : AmountCheck(
              ok: false,
              hint: l.withdrawRange(_f(_floor > withdrawMin ? _floor : withdrawMin), _f(_available)),
              warn: true,
            ),
    );
    if (value != null && mounted) {
      setState(() {
        _choice = 'other';
        _custom = value;
        _error = null;
      });
    }
  }

  /// Numéro d'un autre opérateur (portabilité) : on passe au suivant.
  void _nextOperator(List<MobileMoneyOperator> operators) {
    if (operators.length < 2) return;
    final index = operators.indexWhere((operator) => operator.code == _operator);
    setState(() => _operator = operators[(index + 1) % operators.length].code);
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    final operators = ref.watch(riderConfigProvider).value?.operators ?? const <MobileMoneyOperator>[];
    final wallet = widget.wallet;
    final busy = _state == _WithdrawState.sending;
    final sent = switch (_state) {
      _WithdrawState.processing || _WithdrawState.approval || _WithdrawState.done => true,
      _ => false,
    };
    final amount = _payout?.amount ?? _amount;
    final fee = _payout?.withdrawalFee ?? wallet.withdrawalFeeFor(amount);
    final received = _payout?.received ?? amount - fee;
    final operatorName = operators.where((operator) => operator.code == _operator).firstOrNull?.name;
    // Puce du minimum du prestataire (30 000 F) quand le solde le dépasse.
    final floorChip = _floor > 0 && _floor < _available;

    return TaraScreen(
      safeBottom: false,
      blobs: moneyBlobs,
      child: ScrollWithFooter(
        horizontal: 20,
        top: 8,
        content: [
          CourseHeader(
            kicker: l.myEarnings,
            title: l.withdrawTitle,
            subtitle: l.withdrawSubtitle,
            onBack: busy ? () {} : widget.onBack,
          ),
          const SizedBox(height: 18),
          MoneyCard(
            label: l.balanceAvailable,
            amount: Text(_f(sent ? _available - amount : _available)),
            sub: l.withdrawCardSub,
          ),
          const SizedBox(height: 16),
          if (sent)
            _state == _WithdrawState.done
                ? TintBox(
                    tone: TintTone.success,
                    child: Semantics(
                      liveRegion: true,
                      child: Text(l.withdrawSent(_f(received)), style: TaraText.text.copyWith(color: c.textPrimary)),
                    ),
                  )
                : _LiquidNote(
                    text: _state == _WithdrawState.approval
                        ? l.withdrawApproval(_f(received))
                        : l.withdrawProcessing(_f(received)),
                  )
          else if (_belowFloor)
            // Rien ne peut partir avant le minimum du prestataire : on dit combien il manque.
            TintBox(
              child: Text(
                l.withdrawBelowMinimum(_f(_floor), _f(_floor - _available)),
                style: TaraText.text.copyWith(color: c.textPrimary),
              ),
            )
          else ...[
            IgnorePointer(
              ignoring: busy,
              child: ChoiceChips<String>(
                // Sans la puce du minimum : deux puces plus larges (« Tout · 29 500 » sur une ligne).
                columns: floorChip ? 3 : 2,
                height: 46,
                options: [
                  ChoiceOption('all', l.withdrawAll(formatAmount(_available))),
                  if (floorChip) ChoiceOption('floor', formatAmount(_floor)),
                  switch ((_choice, _custom)) {
                    ('other', final custom?) => ChoiceOption('other', formatAmount(custom), icon: TaraIcons.edit),
                    _ => ChoiceOption('other', l.amountOther),
                  },
                ],
                selected: _choice == 'floor' && !floorChip ? 'all' : _choice,
                onSelected: (value) {
                  if (value == 'other') {
                    unawaited(_pickOther());
                  } else {
                    setState(() {
                      _choice = value;
                      _error = null;
                    });
                  }
                },
              ),
            ),
            const SizedBox(height: 12),
            Semantics(
              button: operators.length > 1,
              label: operatorName == null ? null : l.operatorChangeLabel(operatorName),
              child: GestureDetector(
                onTap: busy ? null : () => _nextOperator(operators),
                child: GlassCard(
                  radius: 22,
                  padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
                  shadow: false,
                  child: Row(
                    children: [
                      if (_operator case final code?) ...[OperatorLogo(code, size: 36), const SizedBox(width: 12)],
                      Expanded(
                        child: Text(
                          _phone == null ? '' : l.withdrawTo(displayPhone(_phone!)),
                          style: TaraText.small.copyWith(color: c.textSecondary, height: 1.45),
                        ),
                      ),
                      if (operators.length > 1) ...[
                        const SizedBox(width: 8),
                        ExcludeSemantics(
                          child: Text(l.operatorChange, style: TaraText.smallStrong.copyWith(color: c.accentText)),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ),
            const SizedBox(height: 10),
            GlassCard(
              radius: 22,
              padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
              shadow: false,
              child: MergeSemantics(
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            l.withdrawReceive,
                            style: TaraText.text.copyWith(color: c.textPrimary, fontWeight: FontWeight.w700),
                          ),
                          const SizedBox(height: 2),
                          if (fee == 0)
                            Text(l.withdrawFree, style: TaraText.small.copyWith(color: c.success))
                          else ...[
                            Text(l.withdrawFeeFull(_f(fee)), style: TaraText.small.copyWith(color: c.textSecondary)),
                            Text(
                              l.withdrawFreeFrom(_f(wallet.withdrawalFreeFrom)),
                              style: TaraText.small.copyWith(color: c.textSecondary),
                            ),
                          ],
                        ],
                      ),
                    ),
                    const SizedBox(width: 10),
                    Text(
                      _f(_amountValid ? received : 0),
                      style: TaraText.titlePanel.copyWith(
                        fontSize: 22,
                        fontWeight: FontWeight.w800,
                        color: c.textPrimary,
                        fontFeatures: TaraText.tabular,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            if (_state == _WithdrawState.failed) ...[const SizedBox(height: 12), ErrorLine(l.withdrawFailed)],
          ],
          if (_error != null) ...[const SizedBox(height: 12), ErrorLine(_error!)],
        ],
        footer: sent
            ? PrimaryButton(label: l.close, icon: TaraIcons.check, height: 58, strong: true, onPressed: widget.onDone)
            : PrimaryButton(
                label: l.withdrawConfirm(_f(_amountValid ? received : 0)),
                height: 58,
                strong: true,
                loading: busy,
                onPressed: _phone == null || _operator == null || _available <= 0 || _belowFloor ? null : _send,
              ),
      ),
    );
  }
}

/// Retrait parti : le texte sur un liquide qui avance (maquette Retirer, « en cours »).
class _LiquidNote extends StatelessWidget {
  const _LiquidNote({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    final c = TaraColors.of(context);
    final radius = BorderRadius.circular(20);
    return Container(
      decoration: BoxDecoration(
        borderRadius: radius,
        color: c.textPrimary.withValues(alpha: .06),
        border: Border.all(color: const Color.fromRGBO(255, 177, 92, .4)),
      ),
      child: ClipRRect(
        borderRadius: radius,
        child: Stack(
          children: [
            const Positioned.fill(
              child: ExcludeSemantics(child: Opacity(opacity: .35, child: LiquidProgressFill())),
            ),
            Padding(
              padding: const EdgeInsets.all(14),
              child: Semantics(
                liveRegion: true,
                child: Text(text, style: TaraText.label.copyWith(color: c.textPrimary, height: 1.5)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
