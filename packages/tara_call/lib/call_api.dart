import 'package:flutter/foundation.dart';
import 'package:tara_core/api/api_client.dart';
import 'package:tara_core/api/models.dart';

/// État d'un appel côté serveur (schéma `Call`).
enum CallStatus { ringing, ongoing, ended, missed, declined, failed }

CallStatus _status(String value) => switch (value) {
  'RINGING' => CallStatus.ringing,
  'ONGOING' => CallStatus.ongoing,
  'ENDED' => CallStatus.ended,
  'MISSED' => CallStatus.missed,
  'DECLINED' => CallStatus.declined,
  _ => CallStatus.failed,
};

@immutable
class CallInfo {
  const CallInfo({required this.id, required this.orderId, required this.mine, required this.status});

  factory CallInfo.fromJson(Json json) => CallInfo(
    id: json['id']! as String,
    orderId: json['orderId']! as String,
    mine: json['mine']! as bool,
    status: _status(json['status']! as String),
  );

  final String id;
  final String orderId;

  /// Lancé par la personne qui lit.
  final bool mine;
  final CallStatus status;
}

/// Appel avec ce qu'il faut pour se connecter : prénom de l'autre et serveurs STUN/TURN.
@immutable
class CallSession {
  const CallSession({required this.call, required this.peerName, required this.iceServers, this.reference = ''});

  factory CallSession.fromJson(Json json) => CallSession(
    call: CallInfo.fromJson(json['call']! as Json),
    peerName: json['peerName'] as String? ?? '',
    reference: json['reference'] as String? ?? '',
    iceServers: [for (final item in json['iceServers']! as List<Object?>) Map<String, Object?>.from(item! as Map)],
  );

  final CallInfo call;
  final String peerName;

  /// Référence de la course (« TR-48301 »).
  final String reference;
  final List<Json> iceServers;
}

/// Routes des appels gratuits (A1), les mêmes pour l'expéditeur et le livreur.
class CallApi {
  const CallApi(this._api);
  final ApiClient _api;

  /// [to] : `RECIPIENT` pour que le livreur appelle le destinataire (A2, page de suivi) ;
  /// sinon l'autre personne de la course dans les apps.
  Future<CallSession> start(String orderId, {String? to}) async =>
      CallSession.fromJson(await _api.post('/orders/$orderId/calls', body: to == null ? null : {'to': to}) as Json);

  /// Appel reçu quand l'app était fermée (ouverte depuis la notification).
  Future<CallSession> fetch(String callId) async => CallSession.fromJson(await _api.get('/calls/$callId') as Json);

  Future<CallSession> answer(String callId) async =>
      CallSession.fromJson(await _api.post('/calls/$callId/answer') as Json);

  Future<void> decline(String callId) => _api.post('/calls/$callId/decline');

  Future<void> end(String callId, {bool failed = false}) =>
      _api.post('/calls/$callId/end', body: {'reason': failed ? 'failed' : 'hangup'});
}
