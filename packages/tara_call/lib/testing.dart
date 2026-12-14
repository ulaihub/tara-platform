import 'dart:async';

import 'package:tara_core/api/api_client.dart';
import 'package:tara_core/api/models.dart';
import 'package:tara_core/realtime/realtime_client.dart';
import 'package:tara_core/session/session_store.dart';

import 'call_api.dart';
import 'call_media.dart';

// ignore_for_file: close_sinks

/// Doublures pour les tests des apps : ni micro, ni réseau.
Json fakeCallJson(String status, {bool mine = true}) => {'id': 'c1', 'orderId': 'o1', 'mine': mine, 'status': status};

class FakeCallApi extends CallApi {
  FakeCallApi() : super(ApiClient(baseUrl: 'http://x', store: SessionStore(MemoryKeyValueStore())));
  final log = <String>[];

  /// Prénom renvoyé par le serveur.
  String peerName = 'Marie N.';

  CallSession _session(String status, {bool mine = true}) => CallSession.fromJson({
    'call': fakeCallJson(status, mine: mine),
    'peerName': peerName,
    'iceServers': [
      {
        'urls': ['stun:x'],
      },
    ],
  });

  @override
  Future<CallSession> start(String orderId, {String? to}) async {
    log.add(to == null ? 'start $orderId' : 'start $orderId to $to');
    return _session('RINGING');
  }

  @override
  Future<CallSession> fetch(String callId) async => _session('RINGING', mine: false);

  @override
  Future<CallSession> answer(String callId) async {
    log.add('answer');
    return _session('ONGOING', mine: false);
  }

  @override
  Future<void> decline(String callId) async => log.add('decline');

  @override
  Future<void> end(String callId, {bool failed = false}) async => log.add(failed ? 'end failed' : 'end');
}

class FakeRealtime extends RealtimeClient {
  FakeRealtime() : super(baseUrl: 'http://x', store: SessionStore(MemoryKeyValueStore()));
  final events = StreamController<RealtimeEvent>.broadcast();
  final sent = <Json>[];

  @override
  Stream<RealtimeEvent> get stream => events.stream;

  @override
  bool sendCallSignal(Json signal) {
    sent.add(signal);
    return true;
  }
}

class FakeMedia implements CallMedia {
  final _candidates = StreamController<Json>.broadcast();
  final _link = StreamController<MediaLink>.broadcast();
  final log = <String>[];
  bool closed = false;

  void connect() => _link.add(MediaLink.connected);
  void fail() => _link.add(MediaLink.failed);

  @override
  Stream<Json> get candidates => _candidates.stream;
  @override
  Stream<MediaLink> get link => _link.stream;
  @override
  Future<void> open(List<Json> iceServers) async => log.add('open ${iceServers.length}');
  @override
  Future<String> createOffer() async => 'offre';
  @override
  Future<String> acceptOffer(String sdp) async {
    log.add('offer $sdp');
    return 'réponse';
  }

  @override
  Future<void> acceptAnswer(String sdp) async => log.add('answer $sdp');
  @override
  Future<void> addCandidate(Json candidate) async => log.add('candidate');
  @override
  Future<void> setMuted(bool muted) async => log.add('muted $muted');
  @override
  Future<void> setSpeaker(bool on) async => log.add('speaker $on');
  @override
  Future<void> close() async => closed = true;
}
