import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:tara_core/phone/phone_format.dart';
import 'package:tara_core/realtime/realtime_client.dart';
import 'package:tara_ui/components/buttons.dart';
import 'package:tara_ui/components/glass.dart';
import 'package:tara_ui/components/inputs.dart';
import 'package:tara_ui/components/layout.dart';
import 'package:tara_ui/components/title_bar.dart';
import 'package:tara_ui/feedback/tara_feedback.dart';
import 'package:tara_ui/motion/effects.dart';
import 'package:tara_ui/motion/liquid_background.dart';
import 'package:tara_ui/motion/liquid_wave.dart';
import 'package:tara_ui/tara_colors.dart';
import 'package:tara_ui/tara_icons.dart';
import 'package:tara_ui/tara_typography.dart';

import '../../app/providers.dart';
import '../../core/api/client_models.dart';
import '../../l10n/app_localizations.dart';
import '../common/error_text.dart';

/// Adresses demandées par lien (B3), les plus récentes d'abord.
final locationLinksProvider = FutureProvider<List<LocationLink>>((ref) => ref.read(clientApiProvider).locationLinks());

/// « Demander l'adresse » depuis l'accueil (B3) : le lien part par WhatsApp ou SMS ; le
/// destinataire place son point sur la page web ; l'expéditeur est prévenu et crée la
/// livraison avec cette adresse, sans rien ressaisir.
class AskAddressScreen extends ConsumerStatefulWidget {
  const AskAddressScreen({super.key, required this.me, required this.onBack, required this.onCreateOrder});

  final Me me;
  final VoidCallback onBack;

  /// Livraison à créer avec le destinataire et l'adresse (ou le lien en attente).
  final ValueChanged<LocationLink> onCreateOrder;

  @override
  ConsumerState<AskAddressScreen> createState() => _AskAddressScreenState();
}

class _AskAddressScreenState extends ConsumerState<AskAddressScreen> {
  static const _blobs = [
    BlobSpec(alignment: Alignment(1.25, -1.05), size: 280, colors: BlobSpec.brand, blur: 70),
    BlobSpec(alignment: Alignment(-1.3, 0.8), size: 230, colors: BlobSpec.soft, blur: 64, delay: Duration(seconds: 5)),
  ];

  final _name = TextEditingController();
  final _phone = TextEditingController();
  bool _sending = false;
  String? _error;
  String? _notice;
  StreamSubscription<RealtimeEvent>? _events;

  @override
  void initState() {
    super.initState();
    _name.addListener(() => setState(() => _error = null));
    _phone.addListener(() => setState(() => _error = null));
    // Point placé par un destinataire : la liste est relue, le son l'annonce.
    _events = ref.read(realtimeProvider).stream.listen((event) {
      if (event.name != 'location-link.submitted' || !mounted) return;
      TaraFeedback.play(context, TaraSound.received);
      ref.invalidate(locationLinksProvider);
    });
  }

  @override
  void dispose() {
    unawaited(_events?.cancel());
    _name.dispose();
    _phone.dispose();
    super.dispose();
  }

  String get _senderName => widget.me.merchant?.shopName ?? widget.me.fullName ?? '';

  static String _firstName(String name) => name.trim().split(RegExp(r'\s+')).first;

  /// Message prêt dans WhatsApp ou les SMS du téléphone, au numéro du destinataire.
  Future<bool> _open(LocationLink link, String name, String phone, {required bool whatsapp}) {
    final l = AppLocalizations.of(context);
    final text = l.locationLinkMessage(_firstName(name), _senderName, link.url);
    final uri = whatsapp
        ? Uri.parse('https://wa.me/237$phone?text=${Uri.encodeComponent(text)}')
        : Uri.parse('sms:+237$phone?body=${Uri.encodeComponent(text)}');
    return ref.read(launcherProvider)(uri);
  }

  Future<void> _send({required bool whatsapp}) async {
    final l = AppLocalizations.of(context);
    final name = _name.text.trim();
    final phone = digitsOf(_phone.text);
    if (name.length < 2 || !isCameroonMobile(phone)) {
      setState(() => _error = l.recipientFirst);
      return;
    }
    setState(() {
      _sending = true;
      _error = null;
      _notice = null;
    });
    try {
      final link = await ref
          .read(clientApiProvider)
          .createLocationLink(recipientName: name, recipientPhone: '+237$phone');
      if (!mounted) return;
      final opened = await _open(link, name, phone, whatsapp: whatsapp);
      if (!mounted) return;
      ref.invalidate(locationLinksProvider);
      setState(() {
        if (!opened) _error = whatsapp ? l.whatsappUnavailable : l.smsUnavailable;
        _notice = l.askSent(_firstName(name));
        _name.clear();
        _phone.clear();
      });
    } catch (error) {
      if (mounted) setState(() => _error = errorMessage(context, error));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  /// Lien expiré : un nouveau lien au même destinataire, renvoyé par WhatsApp.
  Future<void> _resend(LocationLink old) async {
    final phone = digitsOf(old.recipientPhone ?? '').replaceFirst(RegExp('^237'), '');
    final name = old.recipientName ?? '';
    try {
      final link = await ref
          .read(clientApiProvider)
          .createLocationLink(recipientName: name, recipientPhone: '+237$phone');
      await _open(link, name, phone, whatsapp: true);
      ref.invalidate(locationLinksProvider);
    } catch (error) {
      if (mounted) setState(() => _error = errorMessage(context, error));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    final links = ref.watch(locationLinksProvider);
    return TaraScreen(
      blobs: _blobs,
      child: Column(
        children: [
          TitleBar(title: l.askTitle, subtitle: l.askSubtitle, backLabel: l.back, onBack: widget.onBack),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () async {
                ref.invalidate(locationLinksProvider);
                await ref.read(locationLinksProvider.future).catchError((_) => <LocationLink>[]);
              },
              child: ListView(
                padding: const EdgeInsets.fromLTRB(20, 14, 20, 32),
                children: [
                  Text(l.askIntro, style: TaraText.label.copyWith(color: c.textSecondary, height: 1.5)),
                  const SizedBox(height: 12),
                  // Maquette : nom et numéro côte à côte ; le +237 est ajouté à l'envoi.
                  LayoutBuilder(
                    builder: (context, constraints) {
                      final name = BoxedField(
                        label: l.askClientName,
                        hint: l.recipientNameHint,
                        controller: _name,
                        textInputAction: TextInputAction.next,
                        textCapitalization: TextCapitalization.words,
                        autofillHints: const [AutofillHints.name],
                      );
                      final phone = BoxedField(
                        label: l.recipientPhone,
                        hint: l.phoneHint,
                        controller: _phone,
                        keyboardType: TextInputType.phone,
                        inputFormatters: [PhoneInputFormatter()],
                      );
                      if (_narrow(context, constraints.maxWidth)) {
                        return Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [name, const SizedBox(height: 8), phone],
                        );
                      }
                      return Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(child: name),
                          const SizedBox(width: 8),
                          Expanded(child: phone),
                        ],
                      );
                    },
                  ),
                  if (_error != null) ...[const SizedBox(height: 10), ErrorLine(_error!)],
                  const SizedBox(height: 12),
                  LayoutBuilder(
                    builder: (context, constraints) {
                      final whatsapp = WhatsAppButton(
                        label: l.askSendWhatsapp,
                        loading: _sending,
                        onPressed: () => unawaited(_send(whatsapp: true)),
                      );
                      final sms = GlassButton(
                        label: l.askSendSms,
                        height: 54,
                        radius: 18,
                        onPressed: _sending ? null : () => unawaited(_send(whatsapp: false)),
                      );
                      // Grand texte : l'un sous l'autre plutôt qu'un texte écrasé.
                      if (_narrow(context, constraints.maxWidth)) {
                        return Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [whatsapp, const SizedBox(height: 8), sms],
                        );
                      }
                      return Row(
                        children: [
                          Expanded(flex: 14, child: whatsapp),
                          const SizedBox(width: 8),
                          Expanded(flex: 10, child: sms),
                        ],
                      );
                    },
                  ),
                  if (_notice != null) ...[
                    const SizedBox(height: 12),
                    TintBox(
                      tone: TintTone.success,
                      child: Semantics(
                        liveRegion: true,
                        child: Text(
                          _notice!,
                          style: TaraText.label.copyWith(color: c.success, fontWeight: FontWeight.w700),
                        ),
                      ),
                    ),
                  ],
                  const SizedBox(height: 16),
                  Semantics(
                    header: true,
                    child: Text(
                      l.askRequested,
                      style: TaraText.label.copyWith(color: c.textPrimary, fontWeight: FontWeight.w800),
                    ),
                  ),
                  const SizedBox(height: 10),
                  switch (links) {
                    AsyncData(:final value) when value.isEmpty => GlassCard(
                      radius: 22,
                      shadow: false,
                      padding: const EdgeInsets.all(16),
                      child: Text(l.askNone, style: TaraText.label.copyWith(color: c.textSecondary)),
                    ),
                    AsyncData(:final value) => Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        for (final link in value.take(20)) ...[
                          _LinkRow(
                            link: link,
                            onCreate: () => widget.onCreateOrder(link),
                            onResend: () => unawaited(_resend(link)),
                          ),
                          const SizedBox(height: 10),
                        ],
                      ],
                    ),
                    AsyncError() => Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        ErrorLine(l.genericError),
                        const SizedBox(height: 8),
                        GlassButton(label: l.retry, height: 44, onPressed: () => ref.invalidate(locationLinksProvider)),
                      ],
                    ),
                    _ => const Padding(
                      padding: EdgeInsets.symmetric(vertical: 20),
                      child: Center(child: GooLoader(compact: true)),
                    ),
                  },
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Une adresse demandée : en attente, reçue (repère affiché) ou expirée.
class _LinkRow extends StatelessWidget {
  const _LinkRow({required this.link, required this.onCreate, required this.onResend});

  final LocationLink link;
  final VoidCallback onCreate;
  final VoidCallback onResend;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = TaraColors.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final until = DateFormat(locale == 'fr' ? "d MMM 'à' HH'h'mm" : "d MMM 'at' HH:mm", locale);
    final received = link.status == 'SUBMITTED';
    final expired = link.status == 'EXPIRED';
    final grey = c.textPrimary.withValues(alpha: .35);
    // Couleurs de la maquette : vert reçu ; en attente, anneau orange et texte gris ;
    // expiré, anneau gris et texte orange.
    final (ring, subColor, status) = received
        ? (c.success, c.success, l.askReceived(link.address?.landmark ?? ''))
        : expired
        ? (grey, c.accentText, l.askExpired)
        : (c.accentText, c.textSecondary, l.askPending(until.format(link.expiresAt.toLocal())));
    final texts = MergeSemantics(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            link.recipientName ?? '',
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TaraText.text.copyWith(color: c.textPrimary, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 2),
          Text(
            status,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: TaraText.small.copyWith(color: subColor, fontWeight: received ? FontWeight.w700 : null),
          ),
        ],
      ),
    );
    // Petit bouton à droite (maquette) : texte seul quand le point est reçu, carte sinon.
    final action = _SmallAction(
      label: expired ? l.askResend : l.askCreateOrder,
      card: !received,
      onPressed: expired ? onResend : onCreate,
    );
    return GlassCard(
      radius: 22,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final row = Row(
            children: [
              _Gauge(ring: ring, waiting: !received && !expired),
              const SizedBox(width: 12),
              Expanded(child: texts),
              if (!_narrow(context, constraints.maxWidth)) ...[const SizedBox(width: 10), action],
            ],
          );
          if (!_narrow(context, constraints.maxWidth)) return row;
          // Petit écran ou grand texte : le bouton passe sous la ligne.
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              row,
              const SizedBox(height: 8),
              Align(alignment: Alignment.centerRight, child: action),
            ],
          );
        },
      ),
    );
  }
}

/// Place trop juste pour mettre côte à côte (largeur ramenée à la taille du texte).
bool _narrow(BuildContext context, double width, {double min = 300}) =>
    width / MediaQuery.textScalerOf(context).scale(1) < min;

/// Jauge ronde d'une adresse demandée : anneau vert (point reçu), orange avec du liquide
/// (en attente) ou gris (expiré).
class _Gauge extends StatelessWidget {
  const _Gauge({required this.ring, required this.waiting});

  final Color ring;
  final bool waiting;

  @override
  Widget build(BuildContext context) {
    final dark = TaraColors.of(context).isDark;
    return Container(
      width: 40,
      height: 40,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(color: ring, width: 2),
      ),
      child: ClipOval(
        child: Stack(
          alignment: Alignment.center,
          children: [
            if (waiting)
              Positioned.fill(
                child: LiquidFill(
                  level: .45,
                  levelDuration: Duration.zero,
                  amplitude: 3,
                  front: const LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [TaraBrand.amber, TaraBrand.orange],
                  ),
                  back: TaraLiquid.back(dark: dark),
                ),
              ),
            TaraIcon(TaraIcons.mapPin, size: 18, strokeWidth: 2.2, color: waiting ? TaraBrand.red : ring),
          ],
        ),
      ),
    );
  }
}

/// Petit bouton d'une ligne : carte de verre, ou texte seul.
class _SmallAction extends StatelessWidget {
  const _SmallAction({required this.label, required this.card, required this.onPressed});

  final String label;
  final bool card;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final c = TaraColors.of(context);
    return Semantics(
      button: true,
      child: Squish(
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: onPressed,
          child: Container(
            constraints: const BoxConstraints(minHeight: 40),
            padding: const EdgeInsets.symmetric(horizontal: 12),
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: card ? c.glass : null,
              border: card ? Border.all(color: c.glassBorder) : null,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Text(
              label,
              style: TaraText.small.copyWith(color: c.textPrimary, fontSize: 12, fontWeight: FontWeight.w800),
            ),
          ),
        ),
      ),
    );
  }
}
