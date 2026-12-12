import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:image/image.dart' as img;

/// Poids maximal d'une photo envoyée (cahier des charges N5 : moins de 150 Ko).
const maxPhotoBytes = 150 * 1024;

/// Réglages d'une sorte de photo : plus grand côté de départ et poids visé.
class PhotoBudget {
  const PhotoBudget({required this.maxSide, required this.maxBytes});

  final int maxSide;
  final int maxBytes;

  /// Preuve de livraison, façade, colis : 150 Ko.
  static const proof = PhotoBudget(maxSide: 960, maxBytes: maxPhotoBytes);

  /// Pièces justificatives (CNI, permis, carte grise, selfie) : plus grandes pour rester
  /// lisibles, même limite de 150 Ko (L8 : lisible sur une fausse carte, voir RECETTE.md).
  static const document = PhotoBudget(maxSide: 1600, maxBytes: maxPhotoBytes);
}

/// Qualités JPEG essayées dans l'ordre ; si la plus basse ne suffit pas, l'image rapetisse.
const _qualities = [75, 65, 55, 45, 38];

/// Réduit [bytes] (photo JPEG ou PNG) jusqu'à passer sous [budget] : d'abord la qualité, puis
/// la taille (côté × 0,8), jamais sous 480 px. Une photo déjà assez légère est rendue telle
/// quelle. Calcul pur, testable sans téléphone.
Uint8List fitPhotoBytes(Uint8List bytes, PhotoBudget budget) {
  if (bytes.length <= budget.maxBytes) return bytes;
  final decoded = img.decodeImage(bytes);
  if (decoded == null) return bytes;
  // Les photos de téléphone portent leur sens dans les données EXIF : on l'applique.
  var image = img.bakeOrientation(decoded);
  var side = budget.maxSide;
  Uint8List best = bytes;
  while (true) {
    final longest = image.width > image.height ? image.width : image.height;
    if (longest > side) {
      image = image.width >= image.height
          ? img.copyResize(image, width: side, interpolation: img.Interpolation.average)
          : img.copyResize(image, height: side, interpolation: img.Interpolation.average);
    }
    for (final quality in _qualities) {
      final out = img.encodeJpg(image, quality: quality);
      if (out.length < best.length) best = out;
      if (out.length <= budget.maxBytes) return out;
    }
    if (side <= 480) return best;
    side = (side * 0.8).round().clamp(480, side);
  }
}

/// Même réduction sur un fichier, faite hors de l'écran (isolat) ; le fichier est réécrit.
Future<String> fitPhotoFile(String path, PhotoBudget budget) async {
  final file = File(path);
  final bytes = await file.readAsBytes();
  if (bytes.length <= budget.maxBytes) return path;
  final fitted = await compute(_fit, (bytes, budget.maxSide, budget.maxBytes));
  await file.writeAsBytes(fitted, flush: true);
  return path;
}

Uint8List _fit((Uint8List, int, int) args) => fitPhotoBytes(args.$1, PhotoBudget(maxSide: args.$2, maxBytes: args.$3));
