import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:tara_core/api/support_api.dart';

import '../motion/effects.dart';
import '../motion/liquid_background.dart';
import '../tara_colors.dart';
import '../tara_icons.dart';
import '../tara_typography.dart';
import 'buttons.dart';
import 'glass.dart';
import 'inputs.dart';
import 'layout.dart';
import 'title_bar.dart';

/// Libellés du service client, traduits par chaque app.
class SupportStrings {
  const SupportStrings({
    required this.back,
    required this.retry,
    required this.title,
    required this.subtitle,
    required this.intro,
    required this.newRequest,
    required this.empty,
    required this.callUs,
    required this.category,
    required this.status,
    required this.newTitle,
    required this.reasonLabel,
    required this.subjectLabel,
    required this.subjectHint,
    required this.messageLabel,
    required this.messageHint,
    required this.orderLine,
    required this.send,
    required this.replyHint,
    required this.replySend,
    required this.closedNote,
    required this.fromTara,
    required this.newAnswer,
    required this.waitingNote,
    required this.when,
    required this.day,
    required this.errorText,
  });

  final String back;
  final String retry;
  final String title;

  /// Sous le titre : « L'équipe Tara vous répond ici ».
  final String subtitle;
  final String intro;
  final String newRequest;
  final String empty;

  /// « Urgent ? Appelez le service client », en bas de la liste.
  final String callUs;
  final String Function(SupportCategory category) category;
  final String Function(SupportStatus status) status;
  final String newTitle;
  final String reasonLabel;
  final String subjectLabel;
  final String subjectHint;
  final String messageLabel;
  final String messageHint;

  /// « Commande TR-7K3P9Q ».
  final String Function(String reference) orderLine;
  final String send;
  final String replyHint;
  final String replySend;
  final String closedNote;
  final String fromTara;
  final String newAnswer;

  /// Rappel sous une demande qui attend l'équipe.
  final String waitingNote;

  /// Date et heure lisibles (« 12 nov., 14:05 »).
  final String Function(DateTime at) when;

  /// Jour seul, sous une demande de la liste (« 14 nov. »).
  final String Function(DateTime at) day;

  /// Message d'une erreur (celui du serveur, ou réseau).
  final String Function(Object error) errorText;
}

const _blobs = [
  BlobSpec(alignment: Alignment(1.25, -1.0), size: 280, colors: BlobSpec.brand, blur: 70),
  BlobSpec(alignment: Alignment(-1.3, 0.9), size: 220, colors: BlobSpec.soft, blur: 64, delay: Duration(seconds: 6)),
];

const _subjectMin = 3;
const _messageMin = 2;

/// Aide et service client : les demandes de l'utilisateur (une réponse de Tara est
/// signalée), une nouvelle demande, et le numéro à appeler en cas d'urgence.
class SupportHomeScreen extends StatefulWidget {
  const SupportHomeScreen({
    super.key,
    required this.backend,
    required this.strings,
    required this.categories,
    required this.onBack,
    this.supportPhone,
    this.onCall,
    this.updates,
  });

  final SupportBackend backend;
  final SupportStrings strings;

  /// Demandes qui viennent de recevoir une réponse (temps réel) : relues aussitôt.
  final Stream<String>? updates;

  /// Motifs proposés, dans l'ordre (ceux d'un expéditeur ou d'un livreur).
  final List<SupportCategory> categories;
  final VoidCallback onBack;

  /// Numéro du service client, déjà mis en forme, et l'appel.
  final String? supportPhone;
  final VoidCallback? onCall;

  @override
  State<SupportHomeScreen> createState() => _SupportHomeScreenState();
}

class _SupportHomeScreenState extends State<SupportHomeScreen> {
  late Future<List<SupportTicket>> _tickets = widget.backend.tickets();
  StreamSubscription<String>? _live;

  @override
  void initState() {
    super.initState();
    _live = widget.updates?.listen((_) {
      if (mounted) _reload();
    });
  }

  @override
  void dispose() {
    unawaited(_live?.cancel());
    super.dispose();
  }

  void _reload() {
    final tickets = widget.backend.tickets();
    setState(() {
      _tickets = tickets;
    });
  }

  Future<void> _open(SupportTicket ticket) async {
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (route) => SupportThreadScreen(
          backend: widget.backend,
          strings: widget.strings,
          ticket: ticket,
          updates: widget.updates,
          onBack: () => Navigator.of(route).pop(),
        ),
      ),
    );
    if (mounted) _reload();
  }

  Future<void> _new() async {
    final navigator = Navigator.of(context);
    final created = await navigator.push<SupportTicket>(
      MaterialPageRoute(
        builder: (route) => SupportNewScreen(
          backend: widget.backend,
          strings: widget.strings,
          categories: widget.categories,
          onBack: () => Navigator.of(route).pop(),
          onCreated: (ticket) => Navigator.of(route).pop(ticket),
        ),
      ),
    );
    if (!mounted) return;
    _reload();
    if (created != null) await _open(created);
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.strings;
    final c = TaraColors.of(context);
    final phone = widget.supportPhone;
    final onCall = widget.onCall;
    return TaraScreen(
      blobs: _blobs,
      child: Column(
        children: [
          TitleBar(title: s.title, subtitle: s.subtitle, backLabel: s.back, onBack: widget.onBack),
          Expanded(
            child: CustomScrollView(
              slivers: [
                SliverPadding(
                  padding: const EdgeInsets.fromLTRB(20, 14, 20, 0),
                  sliver: SliverList.list(
                    children: [
                      Text(s.intro, style: TaraText.label.copyWith(color: c.textSecondary, height: 1.5)),
                      const SizedBox(height: 12),
                      // Maquette : la nouvelle demande en grand bouton, en haut de la liste.
                      PrimaryButton(label: s.newRequest, height: 54, strong: true, onPressed: () => unawaited(_new())),
                      const SizedBox(height: 12),
                      FutureBuilder<List<SupportTicket>>(future: _tickets, builder: _list),
                    ],
                  ),
                ),
                // « Urgent ? Appelez le service client » : tout en bas, même avec peu de demandes.
                SliverFillRemaining(
                  hasScrollBody: false,
                  child: Align(
                    alignment: Alignment.bottomCenter,
                    child: phone != null && onCall != null
                        ? Padding(
                            padding: const EdgeInsets.fromLTRB(20, 8, 20, 8),
                            child: _CallLink(label: s.callUs, phone: phone, onPressed: onCall),
                          )
                        : const SizedBox(height: 16),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _list(BuildContext context, AsyncSnapshot<List<SupportTicket>> snapshot) {
    final s = widget.strings;
    final c = TaraColors.of(context);
    if (snapshot.hasError) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(s.errorText(snapshot.error!), style: TaraText.label.copyWith(color: c.dangerText)),
          const SizedBox(height: 8),
          TaraLink(label: s.retry, onPressed: _reload),
        ],
      );
    }
    final tickets = snapshot.data;
    if (tickets == null) {
      return const Center(
        child: Padding(padding: EdgeInsets.all(24), child: GooLoader(compact: true)),
      );
    }
    if (tickets.isEmpty) {
      return GlassCard(
        radius: 22,
        shadow: false,
        padding: const EdgeInsets.all(18),
        child: Row(
          children: [
            const IconTile(icon: TaraIcons.headset),
            const SizedBox(width: 12),
            Expanded(
              child: Text(s.empty, style: TaraText.label.copyWith(color: c.textSecondary)),
            ),
          ],
        ),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final ticket in tickets) ...[
          _TicketCard(ticket: ticket, strings: s, onTap: () => unawaited(_open(ticket))),
          const SizedBox(height: 10),
        ],
      ],
    );
  }
}

/// Une demande de la liste (maquette) : titre, motif et jour, pastille de l'état, et
/// « ● Réponse » quand l'équipe a répondu.
class _TicketCard extends StatelessWidget {
  const _TicketCard({required this.ticket, required this.strings, required this.onTap});

  final SupportTicket ticket;
  final SupportStrings strings;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final s = strings;
    final c = TaraColors.of(context);
    final answered = ticket.answered && ticket.status.acceptsReplies;
    final (chipBg, chipInk) = switch (ticket.status) {
      SupportStatus.resolved => (c.successTintBg, c.success),
      SupportStatus.closed => (c.textPrimary.withValues(alpha: .08), c.textSecondary),
      SupportStatus.open || SupportStatus.inProgress => (c.accentTintBg, c.accentText),
    };
    final small = TaraText.small.copyWith(fontSize: 11, fontWeight: FontWeight.w800);
    return Semantics(
      button: true,
      child: Squish(
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: onTap,
          child: GlassCard(
            radius: 22,
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            child: MergeSemantics(
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          ticket.subject,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: TaraText.text.copyWith(color: c.textPrimary, fontWeight: FontWeight.w700),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          '${s.category(ticket.category)} · ${s.day(ticket.updatedAt.toLocal())}',
                          style: TaraText.small.copyWith(color: c.textSecondary),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 12),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                        decoration: BoxDecoration(color: chipBg, borderRadius: BorderRadius.circular(999)),
                        child: Text(s.status(ticket.status), style: small.copyWith(color: chipInk)),
                      ),
                      if (answered) ...[
                        const SizedBox(height: 4),
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Container(
                              width: 6,
                              height: 6,
                              decoration: BoxDecoration(color: c.accentText, shape: BoxShape.circle),
                            ),
                            const SizedBox(width: 4),
                            Text(s.newAnswer, style: small.copyWith(color: c.accentText)),
                          ],
                        ),
                      ],
                    ],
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

/// Lien d'appel du bas de la liste : icône du téléphone et texte de la marque.
class _CallLink extends StatelessWidget {
  const _CallLink({required this.label, required this.phone, required this.onPressed});

  final String label;

  /// Numéro mis en forme, lu par le lecteur d'écran.
  final String phone;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final c = TaraColors.of(context);
    return Semantics(
      link: true,
      label: '$label, $phone',
      excludeSemantics: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onPressed,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 48),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              TaraIcon(TaraIcons.phone, size: 18, color: c.accentText),
              const SizedBox(width: 8),
              Flexible(
                child: Text(
                  label,
                  style: TaraText.label.copyWith(color: c.accentText, fontWeight: FontWeight.w800),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Nouvelle demande : motif, titre, message ; sur une commande quand elle est ouverte
/// depuis le suivi d'une livraison.
class SupportNewScreen extends StatefulWidget {
  const SupportNewScreen({
    super.key,
    required this.backend,
    required this.strings,
    required this.categories,
    required this.onBack,
    required this.onCreated,
    this.orderId,
    this.orderReference,
  });

  final SupportBackend backend;
  final SupportStrings strings;
  final List<SupportCategory> categories;
  final VoidCallback onBack;
  final ValueChanged<SupportTicket> onCreated;
  final String? orderId;
  final String? orderReference;

  @override
  State<SupportNewScreen> createState() => _SupportNewScreenState();
}

class _SupportNewScreenState extends State<SupportNewScreen> {
  final _subject = TextEditingController();
  final _message = TextEditingController();
  SupportCategory? _category;
  bool _sending = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _subject.addListener(() => setState(() {}));
    _message.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _subject.dispose();
    _message.dispose();
    super.dispose();
  }

  bool get _ready =>
      _category != null && _subject.text.trim().length >= _subjectMin && _message.text.trim().length >= _messageMin;

  Future<void> _send() async {
    final category = _category;
    if (category == null || !_ready) return;
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      final ticket = await widget.backend.open(
        category: category,
        subject: _subject.text.trim(),
        message: _message.text.trim(),
        orderId: widget.orderId,
      );
      if (mounted) widget.onCreated(ticket);
    } catch (error) {
      if (mounted) setState(() => _error = widget.strings.errorText(error));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.strings;
    final c = TaraColors.of(context);
    return TaraScreen(
      blobs: _blobs,
      child: Column(
        children: [
          TitleBar(title: s.newTitle, subtitle: s.subtitle, backLabel: s.back, onBack: widget.onBack),
          Expanded(
            child: ScrollWithFooter(
              horizontal: 20,
              top: 14,
              content: [
                // Maquette : la commande liée en carte, en tête du formulaire.
                if (widget.orderReference case final reference?) ...[
                  GlassCard(
                    radius: 22,
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
                    child: Row(
                      children: [
                        TaraIcon(TaraIcons.package, size: 18, color: c.accentText),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            s.orderLine(reference),
                            style: TaraText.label.copyWith(color: c.textPrimary, fontWeight: FontWeight.w700),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                ],
                Text(
                  s.reasonLabel,
                  style: TaraText.label.copyWith(color: c.textPrimary, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 8),
                ChoiceChips<SupportCategory>(
                  options: [for (final category in widget.categories) ChoiceOption(category, s.category(category))],
                  selected: _category,
                  onSelected: (category) => setState(() => _category = category),
                ),
                const SizedBox(height: 12),
                BoxedField(
                  label: s.subjectLabel,
                  hint: s.subjectHint,
                  controller: _subject,
                  maxLength: 120,
                  textCapitalization: TextCapitalization.sentences,
                  textInputAction: TextInputAction.next,
                ),
                const SizedBox(height: 10),
                BoxedField(
                  label: s.messageLabel,
                  hint: s.messageHint,
                  controller: _message,
                  minLines: 3,
                  maxLines: 8,
                  maxLength: 2000,
                  keyboardType: TextInputType.multiline,
                  textCapitalization: TextCapitalization.sentences,
                  valueStyle: TaraText.body.copyWith(color: c.textPrimary, height: 1.45),
                ),
                if (_error case final error?) ...[
                  const SizedBox(height: 10),
                  Text(error, style: TaraText.label.copyWith(color: c.dangerText)),
                ],
              ],
              footer: PrimaryButton(
                label: s.send,
                icon: TaraIcons.send,
                loading: _sending,
                onPressed: _ready ? () => unawaited(_send()) : null,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Échanges d'une demande : messages de l'utilisateur et réponses de Tara, et sa réponse
/// tant que la demande n'est pas close.
class SupportThreadScreen extends StatefulWidget {
  const SupportThreadScreen({
    super.key,
    required this.backend,
    required this.strings,
    required this.ticket,
    required this.onBack,
    this.updates,
  });

  final SupportBackend backend;
  final SupportStrings strings;
  final SupportTicket ticket;
  final VoidCallback onBack;

  /// Demandes qui viennent de recevoir une réponse (temps réel) : celle-ci est relue.
  final Stream<String>? updates;

  @override
  State<SupportThreadScreen> createState() => _SupportThreadScreenState();
}

class _SupportThreadScreenState extends State<SupportThreadScreen> {
  late SupportTicket _ticket = widget.ticket;
  final _reply = TextEditingController();
  bool _sending = false;
  String? _error;

  StreamSubscription<String>? _live;

  @override
  void initState() {
    super.initState();
    _reply.addListener(() => setState(() {}));
    // Relue à l'ouverture : une réponse a pu arriver depuis la liste.
    _refresh();
    // Réponse de l'équipe en direct : elle apparaît sans quitter l'écran.
    _live = widget.updates?.listen((ticketId) {
      if (ticketId != _ticket.id) return;
      HapticFeedback.lightImpact();
      _refresh();
    });
  }

  void _refresh() {
    unawaited(
      widget.backend.ticket(_ticket.id).then((fresh) {
        if (mounted) setState(() => _ticket = fresh);
      }, onError: (Object _) {}),
    );
  }

  @override
  void dispose() {
    unawaited(_live?.cancel());
    _reply.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final body = _reply.text.trim();
    if (body.length < _messageMin) return;
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      final updated = await widget.backend.reply(_ticket.id, body);
      if (!mounted) return;
      _reply.clear();
      setState(() => _ticket = updated);
    } catch (error) {
      if (mounted) setState(() => _error = widget.strings.errorText(error));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.strings;
    final ticket = _ticket;
    final waiting = ticket.status.acceptsReplies && !ticket.answered;
    return TaraScreen(
      blobs: _blobs,
      child: Column(
        children: [
          TitleBar(
            title: ticket.subject,
            subtitle: [
              ticket.reference,
              s.status(ticket.status),
              if (ticket.orderReference case final reference?) s.orderLine(reference),
            ].join(' · '),
            backLabel: s.back,
            onBack: widget.onBack,
          ),
          Expanded(child: _thread(context, ticket, waiting)),
        ],
      ),
    );
  }

  Widget _thread(BuildContext context, SupportTicket ticket, bool waiting) {
    final s = widget.strings;
    final c = TaraColors.of(context);
    return ScrollWithFooter(
      horizontal: 20,
      top: 14,
      content: [
        for (final message in ticket.messages) ...[
          Align(
            alignment: message.fromTara ? Alignment.centerLeft : Alignment.centerRight,
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 320),
              child: message.fromTara
                  ? GlassCard(
                      radius: 18,
                      shadow: false,
                      padding: const EdgeInsets.fromLTRB(14, 10, 14, 12),
                      child: _Bubble(title: s.fromTara, message: message, when: s.when, accent: true),
                    )
                  : TintBox(
                      radius: 18,
                      padding: const EdgeInsets.fromLTRB(14, 10, 14, 12),
                      child: _Bubble(title: null, message: message, when: s.when, accent: false),
                    ),
            ),
          ),
          const SizedBox(height: 10),
        ],
        if (waiting) ...[
          const SizedBox(height: 4),
          Text(s.waitingNote, style: TaraText.small.copyWith(color: c.textTertiary)),
        ],
        if (!ticket.status.acceptsReplies) ...[
          const SizedBox(height: 8),
          InfoNote(text: s.closedNote, icon: TaraIcons.alertCircle),
        ],
        if (_error case final error?) ...[
          const SizedBox(height: 10),
          Text(error, style: TaraText.label.copyWith(color: c.dangerText)),
        ],
      ],
      footer: ticket.status.acceptsReplies
          ? TaraTextField(
              hint: s.replyHint,
              controller: _reply,
              maxLines: 4,
              maxLength: 2000,
              keyboardType: TextInputType.multiline,
              textCapitalization: TextCapitalization.sentences,
              trailing: _SendButton(
                label: s.replySend,
                busy: _sending,
                onPressed: _sending || _reply.text.trim().length < _messageMin ? null : () => unawaited(_send()),
              ),
            )
          : const SizedBox.shrink(),
    );
  }
}

/// Clé du bouton d'envoi d'une réponse (tests des apps).
const supportSendKey = ValueKey('support-send');

/// Envoi d'une réponse, dans le champ à droite : bouton de la marque, atténué tant que
/// le message est vide.
class _SendButton extends StatelessWidget {
  const _SendButton({required this.label, required this.busy, required this.onPressed});

  final String label;
  final bool busy;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final c = TaraColors.of(context);
    final enabled = onPressed != null;
    return Semantics(
      button: true,
      enabled: enabled,
      label: label,
      excludeSemantics: true,
      child: GestureDetector(
        key: supportSendKey,
        onTap: enabled
            ? () {
                HapticFeedback.selectionClick();
                onPressed!();
              }
            : null,
        child: AnimatedOpacity(
          duration: const Duration(milliseconds: 160),
          opacity: enabled || busy ? 1 : .45,
          child: Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              gradient: TaraBrand.gradient,
              borderRadius: BorderRadius.circular(13),
              boxShadow: enabled ? c.brandShadow : null,
            ),
            child: Center(
              child: busy
                  ? const Spin(
                      period: Duration(milliseconds: 900),
                      child: TaraIcon(TaraIcons.refresh, size: 18, strokeWidth: 2.2, color: TaraBrand.onBrand),
                    )
                  : const TaraIcon(TaraIcons.send, size: 19, strokeWidth: 2.2, color: TaraBrand.onBrand),
            ),
          ),
        ),
      ),
    );
  }
}

class _Bubble extends StatelessWidget {
  const _Bubble({required this.title, required this.message, required this.when, required this.accent});

  final String? title;
  final SupportMessage message;
  final String Function(DateTime at) when;
  final bool accent;

  @override
  Widget build(BuildContext context) {
    final c = TaraColors.of(context);
    return MergeSemantics(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (title case final title?)
            Text(
              title,
              style: TaraText.small.copyWith(color: c.accentText, fontWeight: FontWeight.w700),
            ),
          Text(message.body, style: TaraText.body.copyWith(color: c.textPrimary, height: 1.35)),
          const SizedBox(height: 4),
          Text(when(message.at.toLocal()), style: TaraText.small.copyWith(color: c.textTertiary)),
        ],
      ),
    );
  }
}
