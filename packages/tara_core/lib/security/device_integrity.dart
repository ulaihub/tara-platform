import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import '../api/api_client.dart';

/// Ce que le téléphone sait dire de lui-même (L10). Code Android dans `MainActivity` de
/// chaque app : Google Play Integrity et recherche des signes d'un téléphone modifié.
abstract class DevicePlatform {
  /// Jeton Play Integrity pour la preuve donnée par le serveur ; null : Google Play absent
  /// ou erreur (le serveur décide alors).
  Future<String?> integrityToken(String nonce);

  /// Signes d'un téléphone modifié (« rooté ») : programme `su`, Magisk, système de test.
  Future<bool> looksModified();
}

class AndroidDevicePlatform implements DevicePlatform {
  const AndroidDevicePlatform([this._channel = const MethodChannel('cm.tara/device_integrity')]);
  final MethodChannel _channel;

  @override
  Future<String?> integrityToken(String nonce) async {
    if (defaultTargetPlatform != TargetPlatform.android) return null;
    try {
      return await _channel.invokeMethod<String>('integrityToken', {'nonce': nonce});
    } on PlatformException {
      return null;
    } on MissingPluginException {
      return null;
    }
  }

  @override
  Future<bool> looksModified() async {
    if (defaultTargetPlatform != TargetPlatform.android) return false;
    try {
      return await _channel.invokeMethod<bool>('looksModified') ?? false;
    } on PlatformException {
      return false;
    } on MissingPluginException {
      return false;
    }
  }
}

/// Preuve jointe aux demandes du serveur.
@immutable
class DeviceProof {
  const DeviceProof({this.integrityToken, this.deviceModified = false});

  final String? integrityToken;
  final bool deviceModified;

  Map<String, Object?> toJson() => {
    if (integrityToken != null) 'integrityToken': integrityToken,
    if (deviceModified) 'deviceModified': true,
  };
}

/// Protections du téléphone (L10) : le serveur donne une preuve à usage unique, Google la
/// signe avec son avis sur l'app et le téléphone, le serveur juge. L'app ne décide de rien.
class DeviceIntegrity {
  DeviceIntegrity(this._api, {this.platform = const AndroidDevicePlatform()});

  final ApiClient _api;
  final DevicePlatform platform;

  /// Preuve pour le serveur ; null si le contrôle est coupé ou le réseau absent (le serveur,
  /// s'il contrôle, refusera alors le passage en ligne et l'app le dira).
  Future<DeviceProof?> proof() async {
    final Object? response;
    try {
      response = await _api.get('/me/device-integrity/nonce');
    } on Object {
      return null;
    }
    final nonce = response is Map ? response['nonce'] : null;
    if (nonce is! String) return null;
    final results = await Future.wait([platform.integrityToken(nonce), platform.looksModified()]);
    return DeviceProof(integrityToken: results[0] as String?, deviceModified: results[1]! as bool);
  }

  /// App expéditeur, à l'ouverture : résultat seulement noté par le serveur, jamais bloquant.
  Future<void> report(String app) async {
    final proof = await this.proof();
    if (proof == null) return;
    try {
      await _api.post('/me/device-integrity/check', body: {'app': app, ...proof.toJson()});
    } on Object {
      // Sans réseau : ce sera à la prochaine ouverture.
    }
  }
}
