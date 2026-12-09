import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:tara_core/api/api_exception.dart';
import 'package:tara_rider/core/profile/rider_photo.dart';

void main() {
  late Directory folder;
  setUp(() => folder = Directory.systemTemp.createTempSync('photo-profil'));
  tearDown(() => folder.deleteSync(recursive: true));

  RiderPhotoCache cache(Future<Uint8List> Function() fetch) =>
      RiderPhotoCache(fetch: fetch, folder: () async => folder);

  final first = Uint8List.fromList([1, 2, 3]);
  final second = Uint8List.fromList([4, 5, 6]);

  test('photo du serveur affichée puis gardée sur le téléphone', () async {
    expect(await cache(() async => first).watch().toList(), [first]);
    // Ouverture suivante : la photo gardée d'abord, puis celle du serveur.
    expect(await cache(() async => second).watch().toList(), [first, second]);
  });

  test('sans réseau : la photo gardée reste ; sans rien gardé : initiales', () async {
    Future<Uint8List> offline() async => throw const ApiException(code: ApiException.network, message: '');
    expect(await cache(offline).watch().toList(), [null]);
    await cache(() async => first).watch().drain<void>();
    expect(await cache(offline).watch().toList(), [first]);
  });

  test('plus de photo validée (404) : retour aux initiales, photo effacée', () async {
    await cache(() async => first).watch().drain<void>();
    Future<Uint8List> gone() async => throw const ApiException(code: 'MEDIA_NOT_FOUND', message: '', status: 404);
    expect(await cache(gone).watch().toList(), [first, null]);
    expect(folder.listSync(), isEmpty);
  });

  test('déconnexion : la photo est effacée du téléphone', () async {
    final photos = cache(() async => first);
    await photos.watch().drain<void>();
    await photos.clear();
    expect(folder.listSync(), isEmpty);
  });
}
