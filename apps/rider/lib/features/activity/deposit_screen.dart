import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tara_core/api/api_exception.dart';
import 'package:tara_core/money/mobile_money_fees.dart';
import 'package:tara_core/phone/phone_format.dart';
import 'package:tara_core/realtime/realtime_client.dart';
import 'package:tara_ui/components/inputs.dart';
import 'package:tara_ui/components/layout.dart';
import 'package:tara_ui/components/money.dart';
import 'package:tara_ui/components/operator_logo.dart';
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
import '../course/course_scaffold.dart' show CourseFieldLabel;

enum _DepositState { idle, sending, waiting, done, failed }

/// Montants de recharge proposés ; un autre montant peut être tapé.
const topUpAmounts = [5000, 10000, 20000];
const topUpMin = 500;
const topUpMax = 500000;

/// Paiement Mobile Money à Tara depuis le téléphone du livreur (G5), confirmé en direct
/// (sinon relu toutes les 5 s) : recharge du solde prépayé, ou dépôt des espèces encore
/// dues (ancien fonctionnement).
class DepositScreen extends ConsumerStatefulWidget {
  /// Dépôt des espèces détenues, en une fois.
  const DepositScreen({super.key, required this.amount, required this.onBack, required this.onDone, this.deadline})
    : topUp = false,
      available = 0,
      withdrawalMinimum = 0;

  /// Recharge du solde prépayé : montant au choix (frais de l'opérateur pour Tara).
  const DepositScreen.topUp({
    super.key,
    required this.available,
    required this.onBack,
    required this.onDone,
    this.withdrawalMinimum = 0,
  }) : topUp = true,
       amount = 0,
       deadline = null;

  /// Espèces à déposer (dépôt).
  final int amount;

  /// Recharge plutôt que dépôt.
  final bool topUp;

  /// Solde disponible avant la recharge.
  final int available;

  /// Échéance des espèces (« À déposer avant 18:00 »), en sous-titre.
  final String? deadline;

  /// Plus petit retrait Mobile Money (minimum du prestataire), dit avant de recharger.
  final int withdrawalMinimum;
  final VoidCallback onBack;
  final VoidCallback onDone;

  @override
  ConsumerState<DepositScreen> createState() => _DepositScreenState();
}

class _DepositScreenState extends ConsumerState<DepositScreen> {
  final _phone = TextEditingController();
  String? _operator;

  /// Montant choisi parmi les puces (l'autre montant tapé l'emporte).
  int _chip = topUpAmounts[1];

  /// Autre montant validé au pavé : l'emporte sur les puces.
  int? _custom;
  _DepositState _state = _DepositState.idle;
  String? _error;
  String? _paymentId;

  /// Raison du dernier échec (INSUFFICIENT_FUNDS : solde Mobile Money insuffisant ; OPERATOR_REFUSED : refus de l'opérateur, R1).
  String? _failureCode;

  /// Même demande renvoyée (réponse perdue) : pas de second paiement. Une demande changée
  /// (montant, numéro, opérateur) en est une autre.
  String _key = newEventId();
  String? _sentWith;

  /// Montant de la dernière demande envoyée (affiché une fois payé).
  int _sent = 0;
  StreamSubscription<RealtimeEvent>? _events;
  Timer? _poll;

  @override
  void initState() {
    super.initState();
    _phone.addListener(() {
      final guess = guessOperator(digitsOf(_phone.text));
      setState(() {
        _error = null;
        if (guess != null && _state == _DepositState.idle) _operator = guess;
      });
    });
    unawaited(_prefillPhone());
  }

  int get _amount => widget.topUp ? (_custom ?? _chip) : widget.amount;
  bool get _amountValid => widget.topUp ? _amount >= topUpMin && _amount <= topUpMax : _amount > 0;

  /// Numéro du livreur proposé par défaut (modifiable).
  Future<void> _prefillPhone() async {
    try {
      final me = await ref.read(riderApiProvider).me();
      final digits = digitsOf(me['phone'] as String? ?? '').replaceFirst(RegExp('^237'), '');
      if (!mounted || _phone.text.isNotEmpty) return;
      _phone.text = PhoneInputFormatter().formatEditUpdate(TextEditingValue.empty, TextEditingValue(text: digits)).text;
    } catch (_) {
      // Sans réseau : le livreur tape son numéro.
    }
  }

  @override
  void dispose() {
    unawaited(_events?.cancel());
    _poll?.cancel();
    _phone.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final l = AppLocalizations.of(context);
    final digits = digitsOf(_phone.text);
    final operator = _operator;
    if (!isCameroonMobile(digits) || operator == null) {
      setState(() => _error = l.phoneInvalid);
      return;
    }
    if (!_amountValid) {
      setState(() => _error = l.topUpRange('${formatAmount(topUpMin)} F', '${formatAmount(topUpMax)} F'));
      return;
    }
    final request = '$_amount|$digits|$operator';
    if (_sentWith != null && _sentWith != request) _key = newEventId();
    _sentWith = request;
    _sent = _amount;
    setState(() {
      _state = _DepositState.sending;
      _error = null;
    });
    unawaited(_events?.cancel());
    _events = ref.read(realtimeProvider).stream.listen(_onEvent);
    try {
      final api = ref.read(riderApiProvider);
      final payment = widget.topUp
          ? await api.topUp(amount: _amount, phone: '+237$digits', operator: operator, idempotencyKey: _key)
          : await api.depositCash(amount: _amount, phone: '+237$digits', operator: operator, idempotencyKey: _key);
      if (!mounted) return;
      _paymentId = payment.id;
      _apply(payment.status, payment.failureCode);
      if (_state == _DepositState.sending) setState(() => _state = _DepositState.waiting);
      _poll?.cancel();
      _poll = Timer.periodic(const Duration(seconds: 5), (_) => unawaited(_check()));
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _state = _DepositState.idle;
        _error = error.isNetwork ? l.momoNeedsNetwork : errorMessage(context, error);
      });
    }
  }

  void _onEvent(RealtimeEvent event) {
    if (event.name != 'payment.status' || event.payload['paymentId'] != _paymentId) return;
    _apply(event.payload['status'] as String?, event.payload['failureCode'] as String?);
  }

  Future<void> _check() async {
    final id = _paymentId;
    if (id == null || _state != _DepositState.waiting) return;
    try {
      final payment = await ref.read(riderApiProvider).payment(id);
      _apply(payment.status, payment.failureCode);
    } catch (_) {
      // Réseau coupé : prochain passage.
    }
  }

  void _apply(String? status, [String? failureCode]) {
    if (!mounted) return;
    switch (status) {
      case 'SUCCEEDED':
        _poll?.cancel();
        setState(() => _state = _DepositState.done);
      case 'FAILED' || 'CANCELLED':
        _poll?.cancel();
        setState(() {
          _state = _DepositState.failed;
          _failureCode = failureCode;
          // Nouvelle demande : nouvel identifiant.
          _key = newEventId();
        });
    }
  }

  /// « Autre » : pavé de montant ; le montant validé remplace les puces.
  Future<void> _pickOther() async {
    final l = AppLocalizations.of(context);
    final visible = ref.read(balanceVisibilityProvider).visible;
    final value = await showAmountSheet(
      context,
      strings: AmountSheetStrings(title: l.topUpSheetTitle, confirm: l.amountValidate, erase: l.amountKeypadErase),
      check: (value) => value < topUpMin || value > topUpMax
          ? AmountCheck(ok: false, hint: l.topUpRange(_f(topUpMin), _f(topUpMax)), warn: true)
          : AmountCheck(
              ok: true,
              hint: visible ? l.topUpSheetAfter(_f(widget.available + value)) : l.topUpSheetAdds(_f(value)),
            ),
    );
    if (value != null && mounted) {
      setState(() {
        _custom = value;
        _error = null;
      });
    }
  }

  static String _f(int amount) => '${formatAmount(amount)} F';

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    final operators = ref.watch(riderConfigProvider).value?.operators ?? const <MobileMoneyOperator>[];
    final topUp = widget.topUp;
    final busy = _state == _DepositState.sending || _state == _DepositState.waiting;
    final done = _state == _DepositState.done;
    final paid = done ? _sent : _amount;
    final amount = _f(paid);
    // Le livreur paie les frais de l'agrégateur en plus de sa recharge (décision du 27/12).
    final fee = mobileMoneyFee(paid, ref.watch(riderConfigProvider).value?.mobileMoneyFeeBps ?? 0);
    final body = topUp
        ? [
            fee > 0 ? l.topUpBodyFee(_f(paid + fee), _f(fee), amount) : l.topUpBody(amount),
            if (widget.withdrawalMinimum > 0) l.topUpWithdrawRule(_f(widget.withdrawalMinimum)),
            l.topUpOffice,
          ]
        : [l.depositBody(amount), l.depositOffice];

    return TaraScreen(
      safeBottom: false,
      blobs: moneyBlobs,
      child: ScrollWithFooter(
        horizontal: 20,
        top: 8,
        content: [
          CourseHeader(
            kicker: topUp ? l.prepaidTitle : l.cashToDepositKicker,
            title: topUp ? l.topUpTitle : l.depositTitle,
            subtitle: topUp ? l.prepaidCoversMoney : widget.deadline ?? l.depositSubtitle,
            onBack: busy ? () {} : widget.onBack,
          ),
          const SizedBox(height: 18),
          MoneyCard(
            label: topUp ? l.prepaidTitle : l.cashToDeposit,
            amount: topUp
                ? MaskedBalance(
                    widget.available + (done ? _sent : 0),
                    style: MoneyCard.amountStyle,
                    color: Colors.white,
                  )
                : Text(_f(done ? 0 : widget.amount)),
            sub: topUp ? (done ? l.topUpJustNow(_f(_sent)) : l.prepaidCovers) : l.depositSubtitle,
          ),
          const SizedBox(height: 16),
          IgnorePointer(
            ignoring: busy || done,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (topUp) ...[
                  CourseFieldLabel(l.topUpAmount),
                  const SizedBox(height: 8),
                  ChoiceChips<int>(
                    columns: 4,
                    height: 46,
                    options: [
                      for (final value in topUpAmounts) ChoiceOption(value, formatAmount(value)),
                      switch (_custom) {
                        final custom? => ChoiceOption(-1, formatAmount(custom), icon: TaraIcons.edit),
                        null => ChoiceOption(-1, l.amountOther),
                      },
                    ],
                    selected: _custom == null ? _chip : -1,
                    onSelected: (value) {
                      if (value == -1) {
                        unawaited(_pickOther());
                      } else {
                        setState(() {
                          _custom = null;
                          _chip = value;
                          _error = null;
                        });
                      }
                    },
                  ),
                  const SizedBox(height: 14),
                ],
                CourseFieldLabel(l.payWith),
                const SizedBox(height: 8),
                ChoiceChips<String>(
                  height: 54,
                  options: [for (final operator in operators) operatorChoice(operator.code, operator.name)],
                  selected: _operator,
                  onSelected: (value) => setState(() => _operator = value),
                ),
                const SizedBox(height: 12),
                PhoneField(
                  label: l.depositNumber,
                  countryLabel: l.countryLabel,
                  countrySemanticLabel: l.countryCodeLabel('+237'),
                  hint: l.phoneHint,
                  controller: _phone,
                  inputFormatters: [PhoneInputFormatter()],
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Text(body.join(' '), style: TaraText.small.copyWith(color: c.textSecondary, height: 1.5)),
          if (done) ...[
            const SizedBox(height: 12),
            DoneBox(
              title: topUp ? l.topUpDoneTitle : l.depositDoneTitle,
              body: topUp ? l.topUpDone(amount) : '${l.depositDone(amount)} ${l.depositResume}',
            ),
          ],
          if (_state == _DepositState.failed) ...[
            const SizedBox(height: 12),
            // Solde insuffisant ou refus de l'opérateur : messages clairs validés (R1).
            ErrorLine(switch (_failureCode) {
              'INSUFFICIENT_FUNDS' => l.paymentInsufficientFunds,
              'OPERATOR_REFUSED' => l.paymentOperatorRefused,
              _ => topUp ? l.topUpFailed : l.depositFailed,
            }),
          ],
          if (_error != null) ...[const SizedBox(height: 12), ErrorLine(_error!)],
        ],
        footer: MoneyActionButton(
          state: done
              ? MoneyActionState.done
              : busy
              ? MoneyActionState.waiting
              : MoneyActionState.idle,
          label: done
              ? (topUp ? l.topUpDoneButton : l.depositDoneButton)
              : busy
              ? l.depositWaiting
              : l.depositSend,
          onPressed: done
              ? widget.onDone
              : _operator == null || _amount <= 0
              ? null
              : _send,
        ),
      ),
    );
  }
}
