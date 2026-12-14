import 'package:flutter_test/flutter_test.dart';
import 'package:tara_call/tara_call.dart';
import 'package:tara_call/testing.dart';
import 'package:tara_core/api/models.dart';
import 'package:tara_core/realtime/realtime_client.dart';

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

    await emit('call.answered', {'call': fakeCallJson('ONGOING')});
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

  test('le livreur appelle le destinataire (A2) : la cible part au serveur', () async {
    await controller.start(orderId: 'o1', subtitle: 'Destinataire · TR-1', to: 'RECIPIENT');
    expect(api.log.single, 'start o1 to RECIPIENT');
    expect(controller.phase, CallPhase.calling);
  });

  test('pas de réponse : « ne répond pas » pour proposer l’appel normal', () async {
    await controller.start(orderId: 'o1', subtitle: '');
    await emit('call.ended', {'call': fakeCallJson('MISSED')});
    expect(controller.phase, CallPhase.noAnswer);
    expect(media.closed, isTrue);
    controller.dismiss();
    expect(controller.phase, CallPhase.idle);
  });

  test('on m’appelle : je décroche, l’offre reçue obtient une réponse', () async {
    final rings = <String>[];
    controller.incoming.listen(rings.add);
    await emit('call.incoming', {
      'call': fakeCallJson('RINGING', mine: false),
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
    await emit('call.answered', {'call': fakeCallJson('ONGOING')});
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

  test('on m’appelle, je décroche puis je raccroche', () async {
    await emit('call.incoming', {
      'call': fakeCallJson('RINGING', mine: false),
      'peerName': 'Kevin T.',
      'iceServers': <Object?>[],
    });
    await controller.answer();
    await controller.hangUp();
    expect(api.log, ['answer', 'end']);
    expect(controller.phase, CallPhase.idle);
  });
}
