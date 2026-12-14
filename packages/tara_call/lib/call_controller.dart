import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:tara_core/api/models.dart';
import 'package:tara_core/realtime/realtime_client.dart';

import 'call_api.dart';
import 'call_media.dart';

/// Étape de l'appel affichée à l'écran.
enum CallPhase {
  /// Aucun appel.
  idle,

  /// J'appelle : ça sonne chez l'autre.
  calling,

  /// On m'appelle.
  incoming,

  /// Décroché : connexion audio en cours.
  connecting,

  /// Conversation.
  ongoing,

  /// Pas de réponse, refus ou connexion impossible : proposer l'appel normal.
  noAnswer,
}

/// Déroulé d'un appel gratuit (A1) : routes de l'API, messages en temps réel et connexion
/// audio. Un seul appel à la fois. Les écrans écoutent ce contrôleur.
class CallController extends ChangeNotifier {
  CallController({required this.api, required this.realtime, required this.createMedia, DateTime Function()? now})
    : _now = now ?? DateTime.now {
    _events = realtime.stream.listen(_onEvent);
  }

  final CallApi api;
  final RealtimeClient realtime;
  final CallMedia Function() createMedia;
  final DateTime Function() _now;
  late final StreamSubscription<RealtimeEvent> _events;

  CallPhase _phase = CallPhase.idle;
  CallPhase get phase => _phase;

  String? _callId;
  String? get callId => _callId;
  String? _orderId;
  String? get orderId => _orderId;

  /// Prénom et initiale de l'autre personne.
  String peerName = '';

  /// Ligne sous le nom (« Votre livreur · TR-48301 »), fournie par l'app.
  String subtitle = '';

  /// Pour « Appel normal » : numéro composé par l'app Téléphone (jamais affiché ici).
  String? fallbackPhone;

  bool muted = false;
  bool speaker = false;
  DateTime? connectedAt;
  bool _mine = false;

  CallMedia? _media;
  StreamSubscription<Json>? _candidates;
  StreamSubscription<MediaLink>? _link;

  /// Appel entrant (pour la sonnerie et l'ouverture de l'écran par l'app).
  final _incoming = StreamController<String>.broadcast();
  Stream<String> get incoming => _incoming.stream;

  bool get busy => _phase != CallPhase.idle && _phase != CallPhase.noAnswer;

  /// Appeler l'autre personne de la course.
  Future<void> start({
    required String orderId,
    required String subtitle,
    String? peerName,
    String? fallbackPhone,
    String? to,
  }) async {
    if (busy) return;
    _reset();
    _orderId = orderId;
    _mine = true;
    this.subtitle = subtitle;
    this.peerName = peerName ?? '';
    this.fallbackPhone = fallbackPhone;
    _set(CallPhase.calling);
    try {
      final session = await api.start(orderId, to: to);
      _callId = session.call.id;
      if (session.peerName.isNotEmpty) this.peerName = session.peerName;
      await _openMedia(session.iceServers);
      notifyListeners();
    } catch (_) {
      await _closeMedia();
      _set(CallPhase.noAnswer);
    }
  }

  /// Appel reçu en temps réel, ou depuis la notification (app fermée).
  void ring(CallSession session, {required String subtitle, String? fallbackPhone}) {
    if (busy) {
      // Déjà au téléphone : l'autre entend « ne répond pas ».
      unawaited(api.decline(session.call.id).catchError((Object _) {}));
      return;
    }
    _reset();
    _callId = session.call.id;
    _orderId = session.call.orderId;
    _mine = false;
    peerName = session.peerName;
    this.subtitle = subtitle;
    this.fallbackPhone = fallbackPhone;
    _pendingIce = session.iceServers;
    _set(CallPhase.incoming);
    _incoming.add(session.call.id);
  }

  List<Json> _pendingIce = const [];

  /// Notification d'appel touchée alors que l'app était fermée.
  /// [subtitle] vide : la référence de la course.
  Future<void> openFromPush(String callId, {String subtitle = ''}) async {
    if (_callId == callId && busy) return;
    try {
      final session = await api.fetch(callId);
      if (session.call.status == CallStatus.ringing) {
        ring(session, subtitle: subtitle.isEmpty ? session.reference : subtitle);
      }
    } catch (_) {
      // Appel déjà fini : rien à montrer.
    }
  }

  Future<void> answer() async {
    final id = _callId;
    if (id == null || _phase != CallPhase.incoming) return;
    _set(CallPhase.connecting);
    try {
      // Micro prêt avant de prévenir l'appelant : son offre arrive juste après.
      await _openMedia(_pendingIce);
      await api.answer(id);
    } catch (_) {
      await _closeMedia();
      _set(CallPhase.idle);
    }
  }

  Future<void> decline() async {
    final id = _callId;
    _set(CallPhase.idle);
    if (id != null) await api.decline(id).catchError((Object _) {});
  }

  /// Raccrocher (ou annuler avant la réponse).
  Future<void> hangUp() async {
    final id = _callId;
    await _closeMedia();
    _set(CallPhase.idle);
    if (id != null) await api.end(id).catchError((Object _) {});
  }

  /// Fermer l'écran « ne répond pas ».
  void dismiss() {
    _reset();
    _set(CallPhase.idle);
  }

  Future<void> toggleMute() async {
    muted = !muted;
    notifyListeners();
    await _media?.setMuted(muted);
  }

  Future<void> toggleSpeaker() async {
    speaker = !speaker;
    notifyListeners();
    await _media?.setSpeaker(speaker);
  }

  Duration get elapsed => connectedAt == null ? Duration.zero : _now().difference(connectedAt!);

  Future<void> _openMedia(List<Json> iceServers) async {
    final media = createMedia();
    _media = media;
    await media.open(iceServers);
    _candidates = media.candidates.listen((candidate) {
      final id = _callId;
      if (id != null) realtime.sendCallSignal({'callId': id, 'type': 'candidate', 'candidate': candidate});
    });
    _link = media.link.listen((link) {
      if (link == MediaLink.connected && _phase != CallPhase.ongoing) {
        connectedAt = _now();
        _set(CallPhase.ongoing);
      } else if (link == MediaLink.failed) {
        unawaited(_fail());
      }
    });
  }

  Future<void> _fail() async {
    final id = _callId;
    await _closeMedia();
    _set(CallPhase.noAnswer);
    if (id != null) await api.end(id, failed: true).catchError((Object _) {});
  }

  Future<void> _onEvent(RealtimeEvent event) async {
    final payload = event.payload;
    switch (event.name) {
      case 'call.incoming':
        final session = CallSession.fromJson(payload);
        ring(session, subtitle: session.reference);
      case 'call.answered':
        final call = CallInfo.fromJson(payload['call']! as Json);
        if (call.id != _callId || !_mine) return;
        _set(CallPhase.connecting);
        final sdp = await _media?.createOffer();
        if (sdp != null) realtime.sendCallSignal({'callId': call.id, 'type': 'offer', 'sdp': sdp});
      case 'call.ended':
        final call = CallInfo.fromJson(payload['call']! as Json);
        if (call.id != _callId) return;
        await _closeMedia();
        final unanswered = call.status == CallStatus.missed || call.status == CallStatus.declined;
        final cut = call.status == CallStatus.failed;
        _set(_mine && unanswered || cut ? CallPhase.noAnswer : CallPhase.idle);
      case 'call.signal':
        if (payload['callId'] != _callId) return;
        final media = _media;
        if (media == null) return;
        switch (payload['type']) {
          case 'offer':
            final answer = await media.acceptOffer(payload['sdp']! as String);
            realtime.sendCallSignal({'callId': _callId, 'type': 'answer', 'sdp': answer});
          case 'answer':
            await media.acceptAnswer(payload['sdp']! as String);
          case 'candidate':
            final candidate = payload['candidate'];
            if (candidate is Map) await media.addCandidate(Map<String, Object?>.from(candidate));
        }
    }
  }

  void _set(CallPhase phase) {
    _phase = phase;
    notifyListeners();
  }

  void _reset() {
    _callId = null;
    _orderId = null;
    muted = false;
    speaker = false;
    connectedAt = null;
    _pendingIce = const [];
  }

  Future<void> _closeMedia() async {
    await _candidates?.cancel();
    await _link?.cancel();
    _candidates = null;
    _link = null;
    final media = _media;
    _media = null;
    await media?.close();
  }

  @override
  void dispose() {
    unawaited(_events.cancel());
    unawaited(_closeMedia());
    unawaited(_incoming.close());
    super.dispose();
  }
}
