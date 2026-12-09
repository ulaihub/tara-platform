import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tara_core/phone/phone_format.dart';
import 'package:tara_ui/components/buttons.dart';
import 'package:tara_ui/components/glass.dart';
import 'package:tara_ui/components/inputs.dart';
import 'package:tara_ui/components/operator_logo.dart';
import 'package:tara_ui/components/progress.dart';
import 'package:tara_ui/format.dart';
import 'package:tara_ui/motion/effects.dart';
import 'package:tara_ui/tara_colors.dart';
import 'package:tara_ui/tara_icons.dart';
import 'package:tara_ui/tara_typography.dart';

import '../../app/providers.dart';
import '../../core/api/client_models.dart';
import '../../l10n/app_localizations.dart';
import '../common/error_text.dart';
import '../common/wallet_choice.dart';
import '../home/home_screen.dart';
import 'order_draft.dart';
import 'package_step.dart';
import 'pickup_step.dart';
import 'when_step.dart';

/// Étape 5 · Récapitulatif : livraisons (jusqu'à 10), prix calculé par le serveur, code
/// promo, qui paie et comment. La commande part ensuite d'un geste (bouton à glisser du
/// parcours).
class SummaryStep extends ConsumerStatefulWidget {
  const SummaryStep({
    super.key,
    required this.draft,
    required this.me,
    required this.now,
    required this.showErrors,
    required this.onEdit,
    required this.onAdd,
    this.error,
  });

  final OrderDraft draft;
  final Me me;
  final DateTime Function() now;
  final bool showErrors;

  /// Modifier une livraison (retour à son destinataire).
  final ValueChanged<int> onEdit;
  final VoidCallback onAdd;

  /// Refus du serveur à la création de la commande.
  final String? error;

  @override
  ConsumerState<SummaryStep> createState() => _SummaryStepState();
}

class _SummaryStepState extends ConsumerState<SummaryStep> {
  late final _promo = TextEditingController(text: widget.draft.promoCode ?? '');
  late final _phone = TextEditingController();
  bool _applying = false;
  String? _promoError;

  OrderDraft get _draft => widget.draft;
  bool get _batch => _draft.deliveries.length > 1;

  @override
  void initState() {
    super.initState();
    final draft = _draft;
    if (draft.payerPhone.isEmpty) {
      draft.payerPhone = digitsOf(widget.me.phone).replaceFirst(RegExp(r'^237(?=\d{9}$)'), '');
    }
    _phone.text = PhoneInputFormatter()
        .formatEditUpdate(TextEditingValue.empty, TextEditingValue(text: draft.payerPhone))
        .text;
    _phone.addListener(() {
      final digits = digitsOf(_phone.text);
      if (digits == _draft.payerPhone) return;
      _draft
        ..payerPhone = digits
        ..touch();
    });
    // Codes promo : une seule livraison à la fois.
    if (_batch) draft.promoCode = null;
    draft.paymentMethod ??= _momoGuess;
    // Après la première image : le calcul des prix rafraîchit le parcours.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) unawaited(_quoteAll());
    });
  }

  @override
  void dispose() {
    _promo.dispose();
    _phone.dispose();
    super.dispose();
  }

  /// Le moyen choisi par l'expéditeur n'est plus remplacé par la suggestion.
  bool _methodChosen = false;

  String get _momoGuess => switch (guessOperator(_draft.payerPhone)) {
    'ORANGE' => 'MOMO_ORANGE',
    'MTN' => 'MOMO_MTN',
    _ => 'CASH',
  };

  /// Suggestion : une boutique dont les ventes couvrent la course paie avec elles (rien
  /// à valider sur le téléphone, rien à sortir) ; sinon Mobile Money de son opérateur.
  void _suggestMethod() {
    if (_methodChosen) return;
    // Boutique : son solde Tara puis ses ventes paient la course.
    final balance = ref.read(walletProvider).value?.spendable;
    final total = _draft.total;
    final enough = widget.me.merchant != null && balance != null && _draft.allQuoted && total > 0 && balance >= total;
    final pick = enough ? 'WALLET' : _momoGuess;
    if (_draft.paymentMethod == pick) return;
    _draft
      ..paymentMethod = pick
      ..touch();
  }

  Future<Quote> _quote(DeliveryDraft delivery, {String? promoCode}) => ref
      .read(clientApiProvider)
      .quote(
        pickupAddressId: _draft.pickup!.id,
        dropoffAddressId: delivery.dropoff!.id,
        packageSize: delivery.size,
        loadingHelp: delivery.bulky && delivery.loadingHelp,
        scheduledFor: _draft.later ? _draft.scheduledFor : null,
        promoCode: promoCode,
        declaredValue: delivery.declaredValue,
        vehicleType: delivery.chosenVehicle,
      );

  /// Prix de chaque livraison dont l'adresse est connue.
  Future<void> _quoteAll() async {
    for (final delivery in List.of(_draft.deliveries)) {
      delivery
        ..quote = null
        ..quoteError = null;
    }
    _draft.touch();
    for (final delivery in List.of(_draft.deliveries)) {
      if (delivery.dropoff == null) continue;
      try {
        delivery.quote = await _quote(delivery, promoCode: _batch ? null : _draft.promoCode);
      } catch (error) {
        if (!mounted) return;
        delivery.quoteError = errorMessage(context, error);
      }
      if (!mounted) return;
      _draft.touch();
    }
    _suggestMethod();
  }

  Future<void> _applyPromo() async {
    final code = _promo.text.trim().toUpperCase();
    final delivery = _draft.deliveries.first;
    if (code.isEmpty || delivery.dropoff == null) return;
    FocusScope.of(context).unfocus();
    setState(() {
      _applying = true;
      _promoError = null;
    });
    try {
      final quote = await _quote(delivery, promoCode: code);
      delivery.quote = quote;
      if (quote.discountSource == 'VOLUME') {
        // Le tarif pro de la boutique est plus avantageux : le code n'est pas utilisé.
        _draft.touch();
        if (mounted) {
          setState(() => _promoError = AppLocalizations.of(context).promoBeatenByPro(percent(quote.proDiscountBps)));
        }
      } else {
        _draft
          ..promoCode = code
          ..touch();
      }
    } catch (error) {
      if (mounted) setState(() => _promoError = errorMessage(context, error));
    } finally {
      if (mounted) setState(() => _applying = false);
    }
  }

  Future<void> _removePromo() async {
    _promo.clear();
    _draft.promoCode = null;
    setState(() => _promoError = null);
    await _quoteAll();
  }

  void _setPayer(String payer) {
    HapticFeedback.selectionClick();
    _draft
      ..feePayer = payer
      ..touch();
  }

  /// Autre véhicule : le prix est recalculé avec sa grille (R12).
  void _setVehicle(String vehicle) {
    final delivery = _draft.deliveries.first;
    if (delivery.quote?.vehicleType == vehicle) return;
    HapticFeedback.selectionClick();
    delivery.vehicle = vehicle;
    unawaited(_quoteAll());
  }

  void _setMethod(String method) {
    HapticFeedback.selectionClick();
    _methodChosen = true;
    _draft
      ..paymentMethod = method
      ..touch();
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    final locale = Localizations.localeOf(context).toLanguageTag();
    final draft = _draft;
    // Taux des frais Mobile Money : la ligne s'affiche dès que Mobile Money est choisi.
    draft.mobileMoneyFeeBps = ref.watch(appConfigProvider).value?.mobileMoneyFeeBps ?? 0;
    final pickup = draft.pickup!;
    final shop = widget.me.merchant != null;
    final wallet = ref.watch(walletProvider).value;
    // Ventes connues après le prix : la suggestion peut changer.
    ref.listen(walletProvider, (_, _) => _suggestMethod());
    final walletOption = walletChoice(l, shop: shop, wallet: wallet, total: draft.total);
    final pending = draft.deliveries.where((d) => d.dropoff == null).toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          header: true,
          child: Text(l.summaryTitle, style: TaraText.titleForm.copyWith(color: c.textPrimary, fontSize: 22)),
        ),
        const SizedBox(height: 10),
        if (!_batch && draft.deliveries.length == 1)
          _RouteCard(
            pickup: pickup,
            delivery: draft.deliveries.first,
            when: draft.later && draft.scheduledFor != null
                ? scheduleText(l, locale, draft.scheduledFor!, widget.now())
                : l.whenNowShort,
            onEdit: () => widget.onEdit(0),
          )
        else ...[
          _RouteCard(
            pickup: pickup,
            when: draft.later && draft.scheduledFor != null
                ? scheduleText(l, locale, draft.scheduledFor!, widget.now())
                : l.whenNowShort,
          ),
          const SizedBox(height: 10),
        ],
        for (final (i, delivery) in draft.deliveries.indexed)
          if (_batch || draft.deliveries.length > 1) ...[
            _DeliveryCard(
              index: i,
              delivery: delivery,
              numbered: _batch,
              onEdit: () => widget.onEdit(i),
              onRemove: _batch ? () => draft.removeDelivery(i) : null,
            ),
            const SizedBox(height: 10),
          ],
        if (draft.deliveries.length < OrderDraft.maxDeliveries) ...[
          if (!_batch && draft.deliveries.length == 1) const SizedBox(height: 10),
          DashedAction(label: l.addDelivery, icon: TaraIcons.package, onTap: widget.onAdd),
          const SizedBox(height: 6),
          Text(l.addDeliveryHint, style: TaraText.small.copyWith(color: c.textTertiary)),
        ],
        if (pending.isNotEmpty) ...[
          const SizedBox(height: 10),
          ErrorLine(l.linkPendingBlock(pending.first.recipientName.trim().split(RegExp(r'\s+')).first)),
        ],
        // Choix du véhicule (R12) : une livraison, et plus d'un véhicule ouvert pour ce colis.
        if (!_batch && draft.deliveries.length == 1)
          if (draft.deliveries.first.quote?.vehicleOptions case final options? when options.length > 1) ...[
            const SizedBox(height: 18),
            Text(
              l.vehicleChoiceTitle,
              style: TaraText.label.copyWith(color: c.textSecondary, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 8),
            for (final option in options) ...[
              AddressChoice(
                icon: TaraIcons.vehicle(option),
                title: vehicleName(l, option),
                subtitle: switch (option) {
                  'CAR' => l.vehicleChoiceCar,
                  'TRICYCLE' => l.vehicleChoiceTricycle,
                  'VAN' => l.vehicleChoiceVan,
                  _ => l.vehicleChoiceMotorbike,
                },
                selected: draft.deliveries.first.quote?.vehicleType == option,
                onTap: () => _setVehicle(option),
              ),
              const SizedBox(height: 10),
            ],
          ],
        const SizedBox(height: 18),
        _PriceCard(draft: draft),
        // Frais d'échec (E6), annoncés avant de commander : rien ne se découvre après. Plusieurs
        // colis : chacun annonce les siens sur sa carte (moto et tricycle n'ont pas les mêmes).
        if (_batch && draft.deliveries.any((d) => (d.quote?.retryFee ?? 0) > 0 || (d.quote?.returnFee ?? 0) > 0)) ...[
          const SizedBox(height: 8),
          Text(l.batchFailureFeesNote, style: TaraText.small.copyWith(color: c.textTertiary)),
          const SizedBox(height: 6),
          Text(l.batchRefusalFeeNote, style: TaraText.small.copyWith(color: c.textTertiary)),
        ] else if (draft.deliveries.map((d) => d.quote).whereType<Quote>().firstOrNull case final quote?
            when quote.retryFee > 0 || quote.returnFee > 0) ...[
          const SizedBox(height: 8),
          Text(
            l.failureFeesNote('${formatAmount(quote.retryFee)} F', '${formatAmount(quote.returnFee)} F'),
            style: TaraText.small.copyWith(color: c.textTertiary),
          ),
          // Colis non conforme refusé à l'enlèvement : le déplacement se paie, annoncé ici.
          if (quote.retryFee > 0) ...[
            const SizedBox(height: 6),
            Text(
              l.refusalFeeNote('${formatAmount(quote.retryFee)} F'),
              style: TaraText.small.copyWith(color: c.textTertiary),
            ),
          ],
        ],
        if (!_batch) ...[
          const SizedBox(height: 18),
          if (draft.promoCode case final code?)
            Row(
              children: [
                TaraIcon(TaraIcons.check, size: 18, color: c.success),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    l.promoApplied(code),
                    style: TaraText.label.copyWith(color: c.success, fontWeight: FontWeight.w700),
                  ),
                ),
                TaraLink(label: l.removeDelivery, onPressed: () => unawaited(_removePromo())),
              ],
            )
          else
            Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Expanded(
                  child: TaraTextField(
                    label: l.promoLabel,
                    hint: l.promoHint,
                    controller: _promo,
                    textCapitalization: TextCapitalization.characters,
                    textInputAction: TextInputAction.done,
                    onSubmitted: (_) => unawaited(_applyPromo()),
                  ),
                ),
                const SizedBox(width: 10),
                SizedBox(
                  width: 110,
                  child: GlassButton(
                    label: l.applyPromo,
                    color: c.accentText,
                    onPressed: _applying ? null : () => unawaited(_applyPromo()),
                  ),
                ),
              ],
            ),
          if (_promoError != null) ...[const SizedBox(height: 6), ErrorLine(_promoError!)],
        ],
        const SizedBox(height: 18),
        Semantics(
          label: l.whoPays,
          child: LiquidSegmented<String>(
            segments: [('SENDER', l.payerMe), ('RECIPIENT', l.payerRecipient)],
            selected: draft.feePayer,
            onChanged: _setPayer,
          ),
        ),
        const SizedBox(height: 10),
        if (!draft.senderPays)
          Container(
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
            decoration: BoxDecoration(
              color: const Color.fromRGBO(255, 177, 92, .12),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Text(
              l.recipientPaysBody,
              style: TaraText.label.copyWith(color: c.textPrimary, fontSize: 13, height: 1.5),
            ),
          )
        else ...[
          for (final (method, icon, title, body) in [
            ('WALLET', TaraIcons.wallet, walletOption.title, walletOption.body),
            ('MOMO_ORANGE', TaraIcons.phone, l.payOrange, l.payMomoBody),
            ('MOMO_MTN', TaraIcons.phone, l.payMtn, l.payMomoBody),
            ('CASH', TaraIcons.cash, l.payCash, l.payCashBody),
          ]) ...[
            AddressChoice(
              icon: icon,
              leading: method.startsWith('MOMO_') ? OperatorLogo(method, size: 40) : null,
              title: title,
              subtitle: body,
              selected: draft.paymentMethod == method,
              onTap: () => _setMethod(method),
            ),
            const SizedBox(height: 10),
          ],
          if (draft.momo) ...[
            PhoneField(
              label: l.payerPhoneLabel,
              countryLabel: l.countryLabel,
              countrySemanticLabel: l.countryCodeLabel('+237'),
              hint: l.phoneHint,
              controller: _phone,
              inputFormatters: [PhoneInputFormatter()],
            ),
            if (widget.showErrors && !isCameroonMobile(draft.payerPhone)) ...[
              const SizedBox(height: 6),
              ErrorLine(l.phoneInvalid),
            ],
          ],
          if (widget.showErrors && !draft.hasPayment && !draft.momo) ...[
            const SizedBox(height: 6),
            ErrorLine(l.paymentRequired),
          ],
        ],
        // Boutique : ce que le livreur encaisse et qui revient sur les ventes (maquette).
        if (!_batch && draft.deliveries.length == 1 && draft.deliveries.first.codAmount > 0) ...[
          const SizedBox(height: 10),
          _CodCard(delivery: draft.deliveries.first),
        ],
        if (widget.error != null) ...[const SizedBox(height: 14), ErrorLine(widget.error!)],
      ],
    );
  }
}

/// Trajet de la maquette : A (enlèvement), B (destinataire, distance), puis le colis et
/// l'heure. Un toucher reprend la livraison.
class _RouteCard extends StatelessWidget {
  const _RouteCard({required this.pickup, required this.when, this.delivery, this.onEdit});

  final Address pickup;
  final DeliveryDraft? delivery;
  final String when;
  final VoidCallback? onEdit;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    final d = delivery;
    Widget stop(String letter, String name, String place, {String? trailing, bool brand = false}) => Row(
      children: [
        Container(
          width: 24,
          height: 24,
          decoration: BoxDecoration(
            gradient: brand ? TaraBrand.gradient : null,
            color: brand ? null : c.textPrimary,
            borderRadius: BorderRadius.circular(8),
          ),
          alignment: Alignment.center,
          child: Text(
            letter,
            style: TaraText.small.copyWith(
              color: brand ? TaraBrand.onBrand : c.bg,
              fontSize: 11,
              fontWeight: FontWeight.w800,
            ),
          ),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Text.rich(
            TextSpan(
              children: [
                TextSpan(
                  text: name,
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
                if (place.isNotEmpty) TextSpan(text: ' · $place'),
              ],
            ),
            style: TaraText.label.copyWith(color: c.textPrimary, fontSize: 13),
          ),
        ),
        if (trailing != null) ...[
          const SizedBox(width: 8),
          Text(trailing, style: TaraText.small.copyWith(color: c.textTertiary, fontSize: 12)),
        ],
      ],
    );
    final package = d == null
        ? when
        : [
            if (d.bulky) l.sizeBulky else l.parcelSize(d.size),
            if (d.contents case final code?) contentsText(l, code),
            if (d.declaredValue case final value? when value > 0) '${formatAmount(value)}\u00a0F',
            when,
          ].join(' · ');
    final card = Container(
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
      decoration: BoxDecoration(
        color: boxedFieldFill(c),
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: boxedFieldBorder(c)),
        boxShadow: const [BoxShadow(color: Color.fromRGBO(140, 70, 10, .08), blurRadius: 28, offset: Offset(0, 12))],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          stop('A', pickup.label ?? l.stepPickup, pickup.landmark),
          if (d != null) ...[
            const SizedBox(height: 8),
            stop(
              'B',
              d.recipientName.trim(),
              d.dropoff?.landmark ?? l.waitingPoint(d.recipientName.trim().split(RegExp(r'\s+')).first),
              trailing: d.quote == null ? null : formatDistance(d.quote!.distanceMeters),
              brand: true,
            ),
          ],
          const SizedBox(height: 8),
          Text(package, style: TaraText.small.copyWith(color: c.textTertiary, fontSize: 12)),
          if (d?.quoteError case final error?) ...[const SizedBox(height: 6), ErrorLine(error)],
        ],
      ),
    );
    if (onEdit == null) return card;
    return Semantics(
      button: true,
      hint: l.change,
      child: GestureDetector(behavior: HitTestBehavior.opaque, onTap: onEdit, child: card),
    );
  }
}

/// « À encaisser auprès de Marie » : montant que le livreur récupère pour la boutique.
class _CodCard extends StatelessWidget {
  const _CodCard({required this.delivery});
  final DeliveryDraft delivery;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    return MergeSemantics(
      child: Container(
        padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
        decoration: BoxDecoration(
          color: boxedFieldFill(c),
          borderRadius: BorderRadius.circular(22),
          border: Border.all(color: boxedFieldBorder(c)),
          boxShadow: const [BoxShadow(color: Color.fromRGBO(140, 70, 10, .08), blurRadius: 28, offset: Offset(0, 12))],
        ),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    l.codToCollectFrom(delivery.recipientName.trim().split(RegExp(r'\s+')).first),
                    style: TaraText.label.copyWith(color: c.textPrimary, fontSize: 13, fontWeight: FontWeight.w700),
                  ),
                  Text(l.codPaidToSales, style: TaraText.small.copyWith(color: c.textTertiary, fontSize: 12)),
                ],
              ),
            ),
            const SizedBox(width: 10),
            Text(
              '${formatAmount(delivery.codAmount)}\u00a0F',
              style: TaraText.titlePanel.copyWith(color: c.textPrimary, fontSize: 18, fontFeatures: TaraText.tabular),
            ),
          ],
        ),
      ),
    );
  }
}

/// Une livraison du récapitulatif : destinataire, adresse (ou attente de son point), colis.
class _DeliveryCard extends StatelessWidget {
  const _DeliveryCard({
    required this.index,
    required this.delivery,
    required this.numbered,
    required this.onEdit,
    this.onRemove,
  });

  final int index;
  final DeliveryDraft delivery;
  final bool numbered;
  final VoidCallback onEdit;
  final VoidCallback? onRemove;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    final d = delivery;
    final first = d.recipientName.trim().split(RegExp(r'\s+')).first;
    final package = [
      contentsText(l, d.contents ?? 'OTHER'),
      d.bulky ? l.sizeBulky : d.size,
      if (d.bulky && d.loadingHelp) l.loadingHelpShort,
      if (d.fragile) l.fragileTitle,
      if (d.codAmount > 0) '${l.codLabel} : ${formatAmount(d.codAmount)} F',
    ].join(' · ');
    return GlassCard(
      radius: 20,
      shadow: false,
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (numbered)
                      Text(
                        l.deliveryNumber(index + 1).toUpperCase(),
                        style: TaraText.overline.copyWith(color: c.accentText),
                      ),
                    Text(
                      d.recipientName.trim(),
                      style: TaraText.text.copyWith(color: c.textPrimary, fontWeight: FontWeight.w700),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      [
                        displayPhone(d.recipientPhone),
                        if (d.dropoff case final address?) address.summary else l.waitingPoint(first),
                      ].join(' · '),
                      style: TaraText.small.copyWith(color: d.dropoff == null ? c.dangerText : c.textSecondary),
                    ),
                    const SizedBox(height: 2),
                    Text(package, style: TaraText.small.copyWith(color: c.textTertiary)),
                    // Plusieurs colis : les frais d'échec de chacun (moto ≠ tricycle).
                    if (d.quote case final quote? when numbered && (quote.retryFee > 0 || quote.returnFee > 0)) ...[
                      const SizedBox(height: 2),
                      Text(
                        l.cardFailureFees(
                          '${formatAmount(quote.retryFee)}\u00a0F',
                          '${formatAmount(quote.returnFee)}\u00a0F',
                        ),
                        style: TaraText.small.copyWith(color: c.textTertiary),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(width: 10),
              if (d.quote case final quote?)
                Text(
                  '${formatAmount(quote.totalPrice)} F',
                  style: TaraText.text.copyWith(color: c.textPrimary, fontWeight: FontWeight.w800),
                )
              else if (d.dropoff != null && d.quoteError == null)
                const GooLoader(compact: true),
            ],
          ),
          if (d.quoteError != null) ...[const SizedBox(height: 6), ErrorLine(d.quoteError!)],
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              if (onRemove != null) TaraLink(label: l.removeDelivery, onPressed: onRemove),
              const SizedBox(width: 12),
              TaraLink(label: l.change, onPressed: onEdit),
            ],
          ),
        ],
      ),
    );
  }
}

/// Détail du prix : course, suppléments, réduction (une livraison) ou prix de chaque
/// livraison (lot), puis le total.
class _PriceCard extends StatelessWidget {
  const _PriceCard({required this.draft});

  final OrderDraft draft;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    String amount(int value) => '${formatAmount(value)} F';
    Widget line(String label, String value, {Color? color}) => Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        children: [
          Expanded(
            child: Text(label, style: TaraText.label.copyWith(color: c.textSecondary)),
          ),
          Text(
            value,
            style: TaraText.label.copyWith(color: color ?? c.textPrimary, fontWeight: FontWeight.w700),
          ),
        ],
      ),
    );
    final deliveries = draft.deliveries;
    final single = deliveries.length == 1 ? deliveries.first.quote : null;
    return GlassCard(
      radius: 22,
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (single != null) ...[
            line(switch (single.vehicleType) {
              'TRICYCLE' => l.priceBaseTricycle,
              'CAR' => l.priceBaseCar,
              'VAN' => l.priceBaseVan,
              _ => l.priceBase,
            }, amount(single.basePrice)),
            for (final surcharge in single.surcharges)
              line(switch (surcharge.code) {
                'EXPRESS' => l.surchargeExpress,
                'HEAVY_PARCEL' => l.surchargeHeavy,
                'HANDLING' => l.surchargeHandling,
                'NIGHT' => l.surchargeNight,
                'WEATHER' => l.surchargeWeather,
                _ => l.surchargeOther,
              }, '+${amount(surcharge.amount)}'),
            if (single.discountTotal > 0)
              line(
                single.discountSource == 'VOLUME' ? l.proDiscountLine(percent(single.proDiscountBps)) : l.discount,
                '−${amount(single.discountTotal)}',
                color: c.success,
              ),
            if (single.valueFee > 0) line(l.valueFeeLine, '+${amount(single.valueFee)}'),
          ] else if (deliveries.length > 1)
            for (final (i, d) in deliveries.indexed)
              line('${i + 1}. ${d.recipientName.trim()}', d.quote == null ? '…' : amount(d.quote!.totalPrice)),
          // Frais de l'opérateur, payés en plus seulement par Mobile Money.
          if (draft.allQuoted && draft.mobileMoneyFeeAmount > 0)
            line(l.mobileMoneyFeeLine, '+${amount(draft.mobileMoneyFeeAmount)}'),
          if (single != null || deliveries.length > 1) Divider(height: 18, color: c.glassBorder),
          Row(
            children: [
              Expanded(
                child: Text(
                  deliveries.length > 1 ? '${l.totalLabel} · ${l.deliveriesCount(deliveries.length)}' : l.totalLabel,
                  style: TaraText.text.copyWith(color: c.textPrimary, fontWeight: FontWeight.w700),
                ),
              ),
              if (draft.allQuoted)
                Text(
                  amount(draft.amountToPay),
                  style: TaraText.titlePanel.copyWith(color: c.textPrimary, fontFeatures: TaraText.tabular),
                )
              else
                Text(l.quoting, style: TaraText.label.copyWith(color: c.textTertiary)),
            ],
          ),
        ],
      ),
    );
  }
}

/// Pourcentage lisible depuis des points de base : 1000 → « 10 % », 1250 → « 12,5 % ».
String percent(int bps) {
  final whole = bps % 100 == 0;
  final value = whole ? '${bps ~/ 100}' : (bps / 100).toStringAsFixed(1).replaceAll('.', ',');
  return '$value %';
}

/// « Moto », « Voiture », « Tricycle », « Camionnette ».
String vehicleName(AppLocalizations l, String type) => switch (type) {
  'CAR' => l.vehicleCar,
  'TRICYCLE' => l.vehicleTricycle,
  'VAN' => l.vehicleVan,
  _ => l.vehicleMotorbike,
};
