import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tara_core/api/api_client.dart';
import 'package:tara_core/security/device_integrity.dart';
import 'package:tara_core/session/session_store.dart';

import 'api_client_test.dart' show FakeServer, json;

class _Platform implements DevicePlatform {
  _Platform({this.token, this.modified = false});
  final String? token;
  final bool modified;
  final nonces = <String>[];

  @override
  Future<String?> integrityToken(String nonce) async {
    nonces.add(nonce);
    return token;
  }

  @override
  Future<bool> looksModified() async => modified;
}

/// Protections du téléphone (L10) : l'app transmet, le serveur juge.
void main() {
  Future<ApiClient> client(FakeServer server) async {
    final store = SessionStore(MemoryKeyValueStore());
    await store.write(
      StoredSession(
        accessToken: 'access',
        refreshToken: 'refresh-0123456789abcdef',
        accessExpiresAt: DateTime.now().add(const Duration(minutes: 10)),
      ),
    );
    final dio = Dio(BaseOptions(baseUrl: 'https://api.test/v1'))..httpClientAdapter = server;
    return ApiClient(baseUrl: 'https://api.test', store: store, dio: dio);
  }

  test('contrôle coupé : aucune preuve, Google n’est pas appelé', () async {
    final platform = _Platform(token: 'jeton');
    final server = FakeServer((_) => json(200, {'nonce': null}));
    final integrity = DeviceIntegrity(await client(server), platform: platform);
    expect(await integrity.proof(), isNull);
    expect(platform.nonces, isEmpty);
    await integrity.report('client');
    expect(server.requests.map((r) => r.path), isNot(contains('/me/device-integrity/check')));
  });

  test('preuve du serveur donnée à Google ; jeton et constat local transmis', () async {
    final platform = _Platform(token: 'jeton-google', modified: true);
    final server = FakeServer(
      (options) => options.path.endsWith('/nonce') ? json(200, {'nonce': 'preuve-1'}) : json(200, {'verdict': 'OK'}),
    );
    final integrity = DeviceIntegrity(await client(server), platform: platform);
    final proof = await integrity.proof();
    expect(platform.nonces, ['preuve-1']);
    expect(proof!.toJson(), {'integrityToken': 'jeton-google', 'deviceModified': true});

    await integrity.report('client');
    final check = server.requests.last;
    expect(check.path, endsWith('/me/device-integrity/check'));
    expect(check.data, {'app': 'client', 'integrityToken': 'jeton-google', 'deviceModified': true});
  });

  test('sans réseau : rien ne bloque l’app', () async {
    final server = FakeServer(
      (_) => throw DioException.connectionError(requestOptions: RequestOptions(), reason: 'hors ligne'),
    );
    final integrity = DeviceIntegrity(await client(server), platform: _Platform());
    expect(await integrity.proof(), isNull);
    await integrity.report('client');
  });
}
