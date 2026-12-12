import 'dart:math';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:image/image.dart' as img;
import 'package:tara_core/media/photo_size.dart';

/// Photo fictive « difficile » : dégradé et grain, comme une photo de téléphone (beaucoup de
/// détails, donc lourde en JPEG).
Uint8List fakePhoto(int width, int height, {int quality = 95, int seed = 1}) {
  final random = Random(seed);
  final image = img.Image(width: width, height: height);
  for (var y = 0; y < height; y++) {
    for (var x = 0; x < width; x++) {
      final grain = random.nextInt(60);
      image.setPixelRgb(x, y, (x * 255 ~/ width + grain) % 256, (y * 255 ~/ height + grain) % 256, (grain * 3) % 256);
    }
  }
  return img.encodeJpg(image, quality: quality);
}

void main() {
  test('une photo de téléphone lourde passe sous 150 Ko (preuve, façade, colis)', () {
    final shot = fakePhoto(1600, 1200);
    expect(shot.length, greaterThan(maxPhotoBytes));
    final fitted = fitPhotoBytes(shot, PhotoBudget.proof);
    expect(fitted.length, lessThanOrEqualTo(maxPhotoBytes));
    final decoded = img.decodeJpg(fitted)!;
    expect(max(decoded.width, decoded.height), greaterThanOrEqualTo(480));
    expect(max(decoded.width, decoded.height), lessThanOrEqualTo(960));
  });

  test('une photo déjà légère est gardée telle quelle', () {
    final small = fakePhoto(320, 240, quality: 50);
    expect(small.length, lessThan(maxPhotoBytes));
    expect(identical(fitPhotoBytes(small, PhotoBudget.proof), small), isTrue);
  });

  test('photo verticale : le plus grand côté est limité', () {
    final fitted = fitPhotoBytes(fakePhoto(900, 1600), PhotoBudget.proof);
    final decoded = img.decodeJpg(fitted)!;
    expect(decoded.height, greaterThan(decoded.width));
    expect(fitted.length, lessThanOrEqualTo(maxPhotoBytes));
  });
}
