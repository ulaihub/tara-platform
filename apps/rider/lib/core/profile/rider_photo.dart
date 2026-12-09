import 'dart:io';
import 'dart:typed_data';

import 'package:tara_core/api/api_exception.dart';

/// Photo du profil du livreur (R10) : sa photo du visage validée par l'équipe, gardée sur
/// le téléphone pour s'afficher tout de suite, même hors connexion. Effacée à la
/// déconnexion ; sans photo validée, l'app garde les initiales.
class RiderPhotoCache {
  RiderPhotoCache({required this.fetch, required this.folder});

  final Future<Uint8List> Function() fetch;
  final Future<Directory> Function() folder;

  Future<File> get _file async => File('${(await folder()).path}/photo-profil.img');

  /// Photo gardée d'abord (si elle existe), puis celle du serveur ; null sans photo validée.
  Stream<Uint8List?> watch() async* {
    final file = await _file;
    Uint8List? cached;
    try {
      if (file.existsSync()) cached = await file.readAsBytes();
    } on FileSystemException {
      cached = null;
    }
    if (cached != null) yield cached;
    try {
      final fresh = await fetch();
      await file.writeAsBytes(fresh, flush: true);
      yield fresh;
    } on ApiException catch (error) {
      // Plus de photo validée (refusée, remplacée) : retour aux initiales.
      if (error.status == 404) {
        await clear();
        yield null;
      } else if (cached == null) {
        yield null;
      }
    }
  }

  Future<void> clear() async {
    final file = await _file;
    if (file.existsSync()) await file.delete();
  }
}
