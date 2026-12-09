import 'package:flutter/widgets.dart';

/// Couleurs de véhicule proposées au livreur (même liste que le serveur), avec la teinte
/// de la pastille montrée à côté du nom.
const vehicleColors = <String, Color>{
  'BLACK': Color(0xFF1B1B1F),
  'RED': Color(0xFFD62B2B),
  'BLUE': Color(0xFF2357C9),
  'WHITE': Color(0xFFF4F4F2),
  'GREY': Color(0xFF8C8F96),
  'GREEN': Color(0xFF2E8B4E),
  'YELLOW': Color(0xFFF2C230),
  'ORANGE': Color(0xFFF07A1E),
  'BROWN': Color(0xFF7A4B2A),
  'VIOLET': Color(0xFF7446B8),
};

const _colorNames = {
  'fr': {
    'BLACK': 'Noire',
    'RED': 'Rouge',
    'BLUE': 'Bleue',
    'WHITE': 'Blanche',
    'GREY': 'Grise',
    'GREEN': 'Verte',
    'YELLOW': 'Jaune',
    'ORANGE': 'Orange',
    'BROWN': 'Marron',
    'VIOLET': 'Violette',
  },
  'en': {
    'BLACK': 'Black',
    'RED': 'Red',
    'BLUE': 'Blue',
    'WHITE': 'White',
    'GREY': 'Grey',
    'GREEN': 'Green',
    'YELLOW': 'Yellow',
    'ORANGE': 'Orange',
    'BROWN': 'Brown',
    'VIOLET': 'Purple',
  },
};

const _masculineColorNames = {
  'BLACK': 'Noir',
  'RED': 'Rouge',
  'BLUE': 'Bleu',
  'WHITE': 'Blanc',
  'GREY': 'Gris',
  'GREEN': 'Vert',
  'YELLOW': 'Jaune',
  'ORANGE': 'Orange',
  'BROWN': 'Marron',
  'VIOLET': 'Violet',
};

/// Véhicules des livreurs (même liste que le serveur, R12).
const vehicleTypes = ['MOTORBIKE', 'TRICYCLE', 'CAR', 'VAN'];

/// Marques de motos (et de tricycles) courantes au Cameroun (même liste que le serveur).
const vehicleBrands = [
  'NANFANG',
  'HAOJUE',
  'SANYA',
  'LIFAN',
  'DAYUN',
  'JIALING',
  'KYMCO',
  'HONDA',
  'YAMAHA',
  'SUZUKI',
  'TVS',
  'BAJAJ',
  'ZONGSHEN',
  'OTHER',
];

/// Marques de voitures (R12, même liste que le serveur).
const carBrands = [
  'TOYOTA',
  'HYUNDAI',
  'KIA',
  'NISSAN',
  'HONDA',
  'MERCEDES',
  'PEUGEOT',
  'RENAULT',
  'MITSUBISHI',
  'SUZUKI',
  'VOLKSWAGEN',
  'OTHER',
];

/// Marques d'utilitaires, fourgons et camionnettes (R12, même liste que le serveur).
const vanBrands = [
  'TOYOTA',
  'NISSAN',
  'HYUNDAI',
  'KIA',
  'MITSUBISHI',
  'MERCEDES',
  'PEUGEOT',
  'RENAULT',
  'ISUZU',
  'FORD',
  'FOTON',
  'OTHER',
];

/// Marques proposées pour un véhicule (« Autre » en dernier).
List<String> vehicleBrandsFor(String vehicleType) => switch (vehicleType) {
  'CAR' => carBrands,
  'VAN' => vanBrands,
  _ => vehicleBrands,
};

/// « Rouge », « Red »…
String vehicleColorName(String code, Locale locale) =>
    (_colorNames[locale.languageCode] ?? _colorNames['fr']!)[code] ?? code;

/// « Nanfang », « TVS » ; pour OTHER, la marque tapée par le livreur ([other]), sinon « Autre ».
String vehicleBrandName(String code, Locale locale, {String? other}) {
  if (code == 'OTHER') return other ?? (locale.languageCode == 'en' ? 'Other' : 'Autre');
  // Sigles : TVS ; Kia s'écrit comme un nom.
  if (code.length <= 3 && code != 'KIA') return code;
  return code[0] + code.substring(1).toLowerCase();
}

const _typeNames = {
  'fr': {'MOTORBIKE': 'Moto', 'TRICYCLE': 'Tricycle', 'CAR': 'Voiture', 'VAN': 'Camionnette'},
  'en': {'MOTORBIKE': 'motorbike', 'TRICYCLE': 'tricycle', 'CAR': 'car', 'VAN': 'van'},
};

/// Véhicule tel que l'expéditeur le reconnaît (R12) : « Camionnette blanche Toyota · LT 456 CC »,
/// « Tricycle rouge Haojue », « White Toyota van · LT 456 CC ». Couleur ou marque absentes : omises.
String vehicleDescription(
  String vehicleType,
  Locale locale, {
  String? brand,
  String? brandOther,
  String? color,
  String? plate,
}) {
  final en = locale.languageCode == 'en';
  final type = (_typeNames[en ? 'en' : 'fr']!)[vehicleType] ?? vehicleType;
  final brandName = brand == null ? null : vehicleBrandName(brand, locale, other: brandOther);
  final String model;
  if (en) {
    final colorName = color == null ? null : vehicleColorName(color, locale);
    final words = [?colorName, ?brandName, type].join(' ');
    model = words[0].toUpperCase() + words.substring(1);
  } else {
    // Tricycle : masculin ; moto, voiture, camionnette : féminin.
    final colorName = color == null
        ? null
        : (vehicleType == 'TRICYCLE' ? _masculineColorNames[color] : vehicleColorName(color, locale))
              ?.toLowerCase();
    model = [type, ?colorName, ?brandName].join(' ');
  }
  return [model, ?plate].join(' · ');
}
