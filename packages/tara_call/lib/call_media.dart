import 'dart:async';

import 'package:flutter_webrtc/flutter_webrtc.dart';
import 'package:tara_core/api/models.dart';

/// État de la connexion audio entre les deux téléphones.
enum MediaLink { connecting, connected, failed }

/// Connexion audio d'un appel. Séparée du déroulé de l'appel pour être remplacée dans les
/// tests (aucun micro ni réseau en test).
abstract class CallMedia {
  /// Prépare le micro et la connexion avec les serveurs STUN/TURN donnés par l'API.
  Future<void> open(List<Json> iceServers);

  /// Appelant : offre à envoyer à l'autre téléphone.
  Future<String> createOffer();

  /// Personne appelée : reçoit l'offre, rend la réponse.
  Future<String> acceptOffer(String sdp);

  Future<void> acceptAnswer(String sdp);
  Future<void> addCandidate(Json candidate);

  /// Candidats locaux à envoyer à l'autre téléphone.
  Stream<Json> get candidates;
  Stream<MediaLink> get link;

  Future<void> setMuted(bool muted);
  Future<void> setSpeaker(bool on);
  Future<void> close();
}

/// Audio seulement, par WebRTC (codec Opus). La voix passe d'un téléphone à l'autre, ou par
/// notre serveur coturn ; elle n'est jamais enregistrée.
class WebRtcCallMedia implements CallMedia {
  RTCPeerConnection? _pc;
  MediaStream? _mic;
  final _candidates = StreamController<Json>.broadcast();
  final _link = StreamController<MediaLink>.broadcast();

  /// Candidats reçus avant la description de l'autre téléphone : gardés pour plus tard.
  final _pending = <RTCIceCandidate>[];
  bool _remoteSet = false;

  @override
  Stream<Json> get candidates => _candidates.stream;
  @override
  Stream<MediaLink> get link => _link.stream;

  @override
  Future<void> open(List<Json> iceServers) async {
    _mic = await navigator.mediaDevices.getUserMedia({
      'audio': {'echoCancellation': true, 'noiseSuppression': true, 'autoGainControl': true},
      'video': false,
    });
    final pc = await createPeerConnection({'iceServers': iceServers, 'sdpSemantics': 'unified-plan'});
    for (final track in _mic!.getAudioTracks()) {
      await pc.addTrack(track, _mic!);
    }
    pc
      ..onIceCandidate = (candidate) {
        if (candidate.candidate == null) return;
        _candidates.add({
          'candidate': candidate.candidate,
          'sdpMid': candidate.sdpMid,
          'sdpMLineIndex': candidate.sdpMLineIndex,
        });
      }
      ..onConnectionState = (state) {
        switch (state) {
          case RTCPeerConnectionState.RTCPeerConnectionStateConnected:
            _link.add(MediaLink.connected);
          case RTCPeerConnectionState.RTCPeerConnectionStateFailed:
            _link.add(MediaLink.failed);
          default:
            break;
        }
      };
    _pc = pc;
    await Helper.setSpeakerphoneOn(false);
  }

  @override
  Future<String> createOffer() async {
    final pc = _pc!;
    final offer = await pc.createOffer({'offerToReceiveAudio': true, 'offerToReceiveVideo': false});
    await pc.setLocalDescription(offer);
    return offer.sdp!;
  }

  @override
  Future<String> acceptOffer(String sdp) async {
    final pc = _pc!;
    await pc.setRemoteDescription(RTCSessionDescription(sdp, 'offer'));
    await _flush();
    final answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    return answer.sdp!;
  }

  @override
  Future<void> acceptAnswer(String sdp) async {
    await _pc!.setRemoteDescription(RTCSessionDescription(sdp, 'answer'));
    await _flush();
  }

  @override
  Future<void> addCandidate(Json candidate) async {
    final ice = RTCIceCandidate(
      candidate['candidate'] as String?,
      candidate['sdpMid'] as String?,
      (candidate['sdpMLineIndex'] as num?)?.toInt(),
    );
    if (!_remoteSet) {
      _pending.add(ice);
      return;
    }
    await _pc?.addCandidate(ice);
  }

  Future<void> _flush() async {
    _remoteSet = true;
    for (final ice in _pending) {
      await _pc?.addCandidate(ice);
    }
    _pending.clear();
  }

  @override
  Future<void> setMuted(bool muted) async {
    for (final track in _mic?.getAudioTracks() ?? const <MediaStreamTrack>[]) {
      track.enabled = !muted;
    }
  }

  @override
  Future<void> setSpeaker(bool on) => Helper.setSpeakerphoneOn(on);

  @override
  Future<void> close() async {
    for (final track in _mic?.getTracks() ?? const <MediaStreamTrack>[]) {
      await track.stop();
    }
    await _mic?.dispose();
    await _pc?.close();
    _mic = null;
    _pc = null;
    await _candidates.close();
    await _link.close();
  }
}
