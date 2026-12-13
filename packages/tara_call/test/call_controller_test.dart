import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:tara_call/tara_call.dart';
import 'package:tara_core/api/api_client.dart';
import 'package:tara_core/api/models.dart';
import 'package:tara_core/realtime/realtime_client.dart';
import 'package:tara_core/session/session_store.dart';

Json _call(String status, {bool mine = true}) => {'id': 'c1', 'orderId': 'o1', 'mine': mine, 'status': status};

class FakeCallApi extends CallApi {
  FakeCallApi() : super(ApiClient(baseUrl: 'http://x', store: SessionStore(MemoryKeyValueStore())));
  final log = <String>[];

  CallSession _session(String status, {bool mine = true}) => CallSession.fromJson({
    'call': _call(status, mine: mine),
    'peerName': 'Marie N.',
    'iceServers': [
      {
        'urls': ['stun:x'],
      },
    ],
  });

  @override
  Future<CallSession> start(String orderId) async {
    log.add('start $orderId');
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

void main() {
  late FakeCallApi api;
  late FakeRealtime realtime;
  late FakeMedia media;
  late CallController controller;

  setUp(() {
    api = FakeCallApi();
    realtime = FakeRealtime();
    media = FakeMedia();
    controller = CallController(api: api, realtime: realtime, createMedia: () => media);
  });

  Future<void> emit(String name, Json payload) async {
    realtime.events.add(RealtimeEvent(name, payload));
    await pumpEventQueue();
  }

  test('j’appelle : sonnerie, réponse, offre envoyée, conversation, raccrocher', () async {
    await controller.start(orderId: 'o1', subtitle: 'Expéditrice · TR-1');
    expect(controller.phase, CallPhase.calling);
    expect(controller.peerName, 'Marie N.');
    expect(media.log, ['open 1']);

    await emit('call.answered', {'call': _call('ONGOING')});
    expect(controller.phase, CallPhase.connecting);
    expect(realtime.sent.single, {'callId': 'c1', 'type': 'offer', 'sdp': 'offre'});

    await emit('call.signal', {'callId': 'c1', 'type': 'answer', 'sdp': 'rép'});
    expect(media.log.last, 'answer rép');
    media.connect();
    await pumpEventQueue();
    expect(controller.phase, CallPhase.ongoing);

    await controller.toggleMute();
    expect(controller.muted, isTrue);
    await controller.hangUp();
    expect(controller.phase, CallPhase.idle);
    expect(media.closed, isTrue);
    expect(api.log.last, 'end');
  });

  test('pas de réponse : « ne répond pas » pour proposer l’appel normal', () async {
    await controller.start(orderId: 'o1', subtitle: '');
    await emit('call.ended', {'call': _call('MISSED')});
    expect(controller.phase, CallPhase.noAnswer);
    expect(media.closed, isTrue);
    controller.dismiss();
    expect(controller.phase, CallPhase.idle);
  });

  test('on m’appelle : je décroche, l’offre reçue obtient une réponse', () async {
    final rings = <String>[];
    controller.incoming.listen(rings.add);
    await emit('call.incoming', {
      'call': _call('RINGING', mine: false),
      'peerName': 'Kevin T.',
      'reference': 'TR-1',
      'iceServers': <Object?>[],
    });
    expect(controller.phase, CallPhase.incoming);
    expect(rings, ['c1']);
    await controller.answer();
    // Micro ouvert avant de prévenir l'appelant.
    expect(media.log.first, 'open 0');
    expect(api.log, ['answer']);
    await emit('call.signal', {'callId': 'c1', 'type': 'offer', 'sdp': 'o'});
    expect(realtime.sent.last, {'callId': 'c1', 'type': 'answer', 'sdp': 'réponse'});
    // Signal d'un autre appel : ignoré.
    await emit('call.signal', {'callId': 'autre', 'type': 'offer', 'sdp': 'x'});
    expect(media.log.where((l) => l.startsWith('offer')), ['offer o']);
  });

  test('coupure réseau : appel noté « coupé », proposition d’appel normal', () async {
    await controller.start(orderId: 'o1', subtitle: '');
    await emit('call.answered', {'call': _call('ONGOING')});
    media.fail();
    await pumpEventQueue();
    expect(controller.phase, CallPhase.noAnswer);
    expect(api.log.last, 'end failed');
  });

  test('déjà au téléphone : un second appel est refusé', () async {
    await controller.start(orderId: 'o1', subtitle: '');
    await emit('call.incoming', {
      'call': {'id': 'c2', 'orderId': 'o2', 'mine': false, 'status': 'RINGING'},
      'peerName': 'X',
      'iceServers': <Object?>[],
    });
    expect(controller.phase, CallPhase.calling);
    expect(api.log.last, 'decline');
  });
}
