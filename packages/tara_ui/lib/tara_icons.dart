import 'package:flutter/widgets.dart';
import 'package:path_parsing/path_parsing.dart';

/// Icônes de la maquette (style « trait » 2 px, extrémités arrondies, grille 24 × 24),
/// reprises tracé pour tracé des fichiers `.dc.html`. Aucune police d'icônes à télécharger.
abstract final class TaraIcons {
  static const navigation = TaraIconData([_P('M3 11l18-8-8 18-2-8z')]);
  static const home = TaraIconData([_P('M4 11l8-7 8 7v9h-5v-6H9v6H4z')]);

  /// Maison des étiquettes de la présentation (« Boutique Awa ») et repère de la carte en relief.
  static const homeSoft = TaraIconData([
    _P('M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-5H9v5H5.5A1.5 1.5 0 0 1 4 19z'),
  ]);
  static const homeFlat = TaraIconData([_P('M4 10.5 12 4l8 6.5V20H4z')]);
  static const activity = TaraIconData([_P('M4 20V10M10 20V4M16 20v-7M22 20H2')]);

  /// Onglet « Course » du livreur : itinéraire entre deux points (maquette).
  static const route = TaraIconData([_C(6, 18, 2.2), _C(18, 6, 2.2), _P('M8.2 18H15a3 3 0 000-6H9a3 3 0 010-6h6.8')]);

  /// Onglet « Gains » du livreur : barres et courbe qui monte (maquette).
  static const earnings = TaraIconData([_P('M4.5 20v-6M10 20V10M15.5 20v-4M21 20V6'), _P('M3 9.5L9 5l5 3.5L20.5 3')]);

  /// Contact d'urgence : deux personnes (maquette Livreur-Profil).
  static const contacts = TaraIconData([
    _C(9, 8, 3.2),
    _P('M3 19c.8-3 3.2-4.6 6-4.6s5.2 1.6 6 4.6M16 4.5a3 3 0 010 6M21 19c-.4-1.8-1.4-3.1-2.8-3.8'),
  ]);

  /// Fermer mon compte : croix dans un cercle (maquette Livreur-Profil).
  static const closeCircle = TaraIconData([_C(12, 12, 8.5), _P('M9 9l6 6M15 9l-6 6')]);
  static const user = TaraIconData([_C(12, 8, 4), _P('M4.5 20c1.4-3.2 4.2-5 7.5-5s6.1 1.8 7.5 5')]);
  static const bell = TaraIconData([_P('M6 9a6 6 0 1112 0c0 5 2 6.5 2 6.5H4S6 14 6 9zM10 19.5a2 2 0 004 0')]);
  static const power = TaraIconData([_P('M12 3v8'), _P('M6.3 6.8a8 8 0 1011.4 0')]);
  static const shield = TaraIconData([_P('M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z')]);
  static const close = TaraIconData([_P('M6 6l12 12M18 6L6 18')]);

  /// Bulle de discussion pleine (WhatsApp, maquette du code reçu).
  static const chatBubble = TaraIconData([_P('M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z')]);

  /// Logo WhatsApp (bulle et combiné), à dessiner plein (`filled: true`) : bouton
  /// « Envoyer par WhatsApp » (logo fourni par le porteur, redessiné en tracé).
  static const whatsapp = TaraIconData([
    _P(
      'M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08'
      '-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17'
      '.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37'
      '-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.22 1.36'
      '.19 1.87.12.57-.09 1.76-.72 2-1.42.25-.69.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35z'
      'M12.05 21.79h-.01a9.87 9.87 0 01-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 01-1.51-5.26'
      'c0-5.45 4.44-9.88 9.89-9.88a9.82 9.82 0 016.99 2.9 9.82 9.82 0 012.89 6.99c0 5.45-4.44 9.88-9.88 9.88z'
      'M20.46 3.49A11.82 11.82 0 0012.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65'
      'a11.88 11.88 0 005.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.16-3.48-8.42z',
    ),
  ]);
  static const message = TaraIconData([_P('M4 5h16v11H9l-5 4z'), _P('M8 9.5h8M8 12.5h5')]);
  static const mapPin = TaraIconData([_P('M12 21s-7-6.2-7-12a7 7 0 0114 0c0 5.8-7 12-7 12z'), _C(12, 9, 2.5)]);
  static const headset = TaraIconData([_P('M4 14v-2a8 8 0 0116 0v2'), _R(3, 14, 4, 6, 1.5), _R(17, 14, 4, 6, 1.5)]);
  static const phone = TaraIconData([
    _P('M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2'),
  ]);

  /// Double chevron du bouton à glisser de la maquette.
  static const chevronsRight = TaraIconData([_P('M6 6l6 6-6 6M13 6l6 6-6 6')]);
  static const chevronLeft = TaraIconData([_P('M15 6l-6 6 6 6')]);
  static const chevronRight = TaraIconData([_P('M9 6l6 6-6 6')]);
  static const timer = TaraIconData([_C(12, 13, 8), _P('M12 9v4l2.5 2M9 2h6')]);
  static const phoneMissed = TaraIconData([
    _P('M16 3l5 5M21 3l-5 5M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2'),
  ]);
  static const camera = TaraIconData([_P('M4 8h3l2-3h6l2 3h3v11H4z'), _C(12, 13, 3.5)]);
  static const check = TaraIconData([_P('M5 12.5l4.5 4.5L19 7.5')]);

  /// Crayon : montant tapé à la main (puce « Autre »).
  static const edit = TaraIconData([_P('M16 4l4 4L8 20H4v-4z'), _P('M13 7l4 4')]);
  static const alertTriangle = TaraIconData([_P('M12 4 2.5 20h19zM12 10v4M12 17h.01')]);
  static const trend = TaraIconData([_P('M4.5 20v-6M10 20V10M15.5 20v-4M21 20V6M3 9.5 9 5l5 3.5L20.5 3')]);
  static const bolt = TaraIconData([_P('M13 3 5 13h6l-1 8 8-10h-6z')]);

  /// Scanner un QR : coins du cadre de visée et ligne (maquette Livreur-Enlèvement).
  static const scan = TaraIconData([
    _P('M4 8V6a2 2 0 012-2h2M16 4h2a2 2 0 012 2v2M20 16v2a2 2 0 01-2 2h-2M8 20H6a2 2 0 01-2-2v-2M7 12h10'),
  ]);

  /// Taper des chiffres : pavé numérique.
  static const keypad = TaraIconData([
    _C(6, 5, 1.2),
    _C(12, 5, 1.2),
    _C(18, 5, 1.2),
    _C(6, 11, 1.2),
    _C(12, 11, 1.2),
    _C(18, 11, 1.2),
    _C(6, 17, 1.2),
    _C(12, 17, 1.2),
    _C(18, 17, 1.2),
    _C(12, 22, 1.2),
  ]);
  static const calendar = TaraIconData([_P('M3.5 5h17v15h-17zM3.5 10h17M8 3v4M16 3v4')]);
  static const link = TaraIconData([
    _P('M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'),
  ]);
  static const returnArrow = TaraIconData([_P('M9 14L4 9l5-5'), _P('M4 9h10a6 6 0 010 12h-3')]);
  static const wifiOff = TaraIconData([
    _P('M2 8.5a15 15 0 0120 0M5 12a10.5 10.5 0 0114 0M8.5 15.5a5 5 0 017 0'),
    _C(12, 19, 1),
    _P('M3 3l18 18'),
  ]);
  static const package = TaraIconData([_P('M3 7.5L12 3l9 4.5v9L12 21l-9-4.5z'), _P('M3 7.5L12 12l9-4.5M12 12v9')]);
  static const clock = TaraIconData([_C(12, 12, 9), _P('M12 7v5l3 2')]);
  static const cash = TaraIconData([_R(2.5, 6, 19, 12, 2.5), _C(12, 12, 2.5), _P('M6 9.5v5M18 9.5v5')]);

  /// Portefeuille (solde prépayé) : absent de la maquette, dessiné dans le même trait.
  static const wallet = TaraIconData([_R(3, 7, 18, 13, 2.5), _P('M6 7l9.5-3.4a1.5 1.5 0 012 1.4V7'), _P('M16 13.5h2')]);
  static const refresh = TaraIconData([_P('M20 12a8 8 0 11-2.3-5.7M20 4v5h-5')]);
  static const arrowRight = TaraIconData([_P('M5 12h14M13 6l6 6-6 6')]);
  static const chevronDown = TaraIconData([_P('M6 9l6 6 6-6')]);
  static const idCard = TaraIconData([
    _R(3, 5, 18, 14, 3),
    _C(9, 11, 2),
    _P('M6.5 16c.6-1.4 1.5-2 2.5-2s1.9.6 2.5 2M14 10h4M14 13.5h3'),
  ]);
  static const license = TaraIconData([_R(3, 5, 18, 14, 3), _P('M7 10h6M7 14h10')]);
  static const upload = TaraIconData([_P('M12 16V4M7 9l5-5 5 5M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2')]);
  static const mic = TaraIconData([
    _P('M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3z'),
    _P('M5 11a7 7 0 0014 0M12 18v3M9 21h6'),
  ]);

  /// Micro coupé (appel gratuit, A1).
  static const micOff = TaraIconData([
    _P('M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3z'),
    _P('M5 11a7 7 0 0014 0M12 18v3M9 21h6'),
    _P('M3 3l18 18'),
  ]);

  /// Haut-parleur (appel gratuit, A1).
  static const speaker = TaraIconData([_P('M11 5L6 9H2v6h4l5 4z'), _P('M15.5 8.5a5 5 0 010 7M19 5a10 10 0 010 14')]);

  /// Connexion internet (étiquette « Appel gratuit Tara »).
  static const wifi = TaraIconData([
    _P('M5 12.5a10 10 0 0114 0M8.5 16a5 5 0 017 0M2 9a15 15 0 0120 0'),
    _C(12, 19.5, 1),
  ]);
  static const play = TaraIconData([_P('M8 5v14l11-7z')]);
  static const stop = TaraIconData([_P('M7 7h10v10H7z')]);
  static const download = TaraIconData([_P('M12 4v12M7 11l5 5 5-5M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2')]);
  static const selfie = TaraIconData([_C(12, 9, 4), _P('M4.5 20c1.4-3.2 4.2-5 7.5-5s6.1 1.8 7.5 5')]);
  static const shieldCheck = TaraIconData([
    _P('M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z'),
    _P('M9 12l2 2 4-4'),
  ]);
  static const alertCircle = TaraIconData([_C(12, 12, 9), _P('M12 8v5M12 16.5v.5')]);

  /// Moto du livreur sur la carte de suivi : absente de la maquette, même trait.
  static const moto = TaraIconData([
    _C(5.5, 16.5, 3),
    _C(18.5, 16.5, 3),
    _P('M8.5 16.5h5l3.5-7'),
    _P('M17 9.5l-1.6-4H18'),
    _P('M3.5 11.5h6.5l1.5 2.5'),
  ]);

  /// Voiture du livreur (R12) : absente de la maquette, même trait que la moto.
  static const car = TaraIconData([
    _C(7, 17, 2),
    _C(17, 17, 2),
    _P('M5 17H3.5v-4.5l2-4.5h10l3.5 4.5H21V17h-2M9 17h6'),
    _P('M5.5 12.5h13'),
  ]);

  /// Utilitaire, fourgon ou camionnette (R12) : caisse haute, même trait.
  static const van = TaraIconData([
    _C(7, 17.5, 2),
    _C(17, 17.5, 2),
    _P('M5 17.5H3V6.5h11.5v11M9 17.5h6M14.5 9.5h3.5l3 3.5v4.5h-2'),
  ]);

  /// Tricycle de livraison (gros objets) : caisse à l'arrière, même trait.
  static const tricycle = TaraIconData([
    _C(5.5, 17, 2.2),
    _C(18.5, 17, 2.2),
    _P('M7.7 17h8.6M13 8h8v7.5M13 8v9M5.5 14.8 9 9h4'),
  ]);

  /// Icône du véhicule d'un livreur : moto, tricycle, voiture ou utilitaire.
  static TaraIconData vehicle(String type) => switch (type) {
    'CAR' => car,
    'VAN' => van,
    'TRICYCLE' => tricycle,
    _ => moto,
  };

  /// Avion en papier (lien envoyé au destinataire) : absent de la maquette, même trait.
  static const send = TaraIconData([_P('M21 3L3 10.5l7.5 3L14 21z'), _P('M10.5 13.5L21 3')]);

  /// Code secret et solde masqué : dessinés dans le même trait.
  static const lock = TaraIconData([_R(5, 11, 14, 10, 2.5), _P('M8 11V8a4 4 0 018 0v3'), _P('M12 15.5v2')]);
  static const eye = TaraIconData([
    _P('M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z'),
    _C(12, 12, 3),
  ]);
  static const eyeOff = TaraIconData([
    _P(
      'M9.9 5.7A9.6 9.6 0 0112 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 01-2.6 3.4M6.6 6.6C3.9 8.3 2.5 12 2.5 12S6 18.5 12 18.5c1.9 0 3.5-.6 4.9-1.5',
    ),
    _P('M9.9 9.9a3 3 0 004.2 4.2'),
    _P('M3 3l18 18'),
  ]);
  static const fingerprint = TaraIconData([
    _P('M6.5 7.5A7 7 0 0119 12v1.5'),
    _P('M5 11.5v1a14 14 0 001.5 6.5'),
    _P('M9 20a11 11 0 01-1.5-5.5V12a4.5 4.5 0 019 0v1.5'),
    _P('M12 12v2.5a8 8 0 002 5.5'),
    _P('M16.5 17a14 14 0 01-.5-2'),
  ]);
  static const backspace = TaraIconData([_P('M9 5h11v14H9l-6-7z'), _P('M12.5 9.5l5 5M17.5 9.5l-5 5')]);

  /// Coller une liste (envoi en masse).
  static const clipboard = TaraIconData([_R(5, 4, 14, 17, 2.5), _P('M9 4V3h6v1'), _P('M8.5 10h7M8.5 14h5')]);

  /// Clients, contacts.
  static const users = TaraIconData([
    _C(9, 8, 3.5),
    _P('M2.5 20c1-3.2 3.6-5 6.5-5s5.5 1.8 6.5 5'),
    _P('M15.5 4.7a3.5 3.5 0 010 6.6M17.5 15.3c2 .7 3.4 2.4 4 4.7'),
  ]);
  static const plus = TaraIconData([_P('M12 5v14M5 12h14')]);

  /// Flèche qui sort en haut à droite (retrait).
  static const arrowUpRight = TaraIconData([_P('M7 17L17 7M9 7h8v8')]);

  /// Argent reçu (mouvement du portefeuille).
  static const arrowDownLeft = TaraIconData([_P('M17 7L7 17M15 17H7V9')]);

  /// Colis avec traits de vitesse (plusieurs colis).
  static const parcelsFast = TaraIconData([
    _P('M9.5 8 15 5.2 20.5 8v7L15 17.8 9.5 15zM9.5 8 15 10.8 20.5 8M15 10.8v7M2.5 9.5h4.5M3.5 13h3.5'),
  ]);

  /// Bulle avec un plus (demander l'adresse).
  static const askBubble = TaraIconData([_P('M4 5h16v11H9l-5 4z'), _P('M12 8.5v4M10 10.5h4')]);

  /// Ticket de caisse dentelé (reçus).
  static const receipt = TaraIconData([
    _P('M6 3h12v18l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4L6 21z'),
    _P('M9 8h6M9 11.5h6M9 15h3'),
  ]);

  /// Soleil (affichage).
  static const sun = TaraIconData([_P('M12 3v2M12 19v2M5 12H3M21 12h-2M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0z')]);

  /// Globe (langue).
  static const globe = TaraIconData([
    _P(
      'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z',
    ),
  ]);

  /// Porte de sortie (se déconnecter).
  static const logout = TaraIconData([_P('M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11')]);

  /// Document plié au coin (relevé).
  static const document = TaraIconData([_P('M7 3h7l4 4v14H7z'), _P('M14 3v4h4M10 12h5M10 16h5')]);
  static const search = TaraIconData([_C(11, 11, 7), _P('M20 20l-3.5-3.5')]);
}

sealed class _Shape {
  const _Shape();
  void addTo(Path path);
}

class _P extends _Shape {
  const _P(this.data);
  final String data;
  @override
  void addTo(Path path) => writeSvgPathDataToPath(data, _PathSink(path));
}

class _C extends _Shape {
  const _C(this.cx, this.cy, this.r);
  final double cx, cy, r;
  @override
  void addTo(Path path) => path.addOval(Rect.fromCircle(center: Offset(cx, cy), radius: r));
}

class _R extends _Shape {
  const _R(this.x, this.y, this.w, this.h, this.rx);
  final double x, y, w, h, rx;
  @override
  void addTo(Path path) => path.addRRect(RRect.fromRectAndRadius(Rect.fromLTWH(x, y, w, h), Radius.circular(rx)));
}

class _PathSink extends PathProxy {
  _PathSink(this.path);
  final Path path;
  @override
  void close() => path.close();
  @override
  void cubicTo(double x1, double y1, double x2, double y2, double x3, double y3) =>
      path.cubicTo(x1, y1, x2, y2, x3, y3);
  @override
  void lineTo(double x, double y) => path.lineTo(x, y);
  @override
  void moveTo(double x, double y) => path.moveTo(x, y);
}

/// Description d'une icône : ses formes sur la grille 24 × 24.
@immutable
class TaraIconData {
  const TaraIconData(this._shapes);
  final List<_Shape> _shapes;

  static final _cache = Expando<Path>();

  Path get path => _cache[this] ??= () {
    final path = Path();
    for (final shape in _shapes) {
      shape.addTo(path);
    }
    return path;
  }();
}

/// Icône en trait. `semanticLabel` est obligatoire quand l'icône est seule (bouton).
class TaraIcon extends StatelessWidget {
  const TaraIcon(
    this.icon, {
    super.key,
    this.size = 22,
    this.color,
    this.strokeWidth = 2,
    this.semanticLabel,
    this.filled = false,
  });

  final TaraIconData icon;
  final double size;
  final Color? color;
  final double strokeWidth;
  final String? semanticLabel;

  /// Forme pleine au lieu du trait (flèche du livreur sur la carte).
  final bool filled;

  @override
  Widget build(BuildContext context) {
    final color = this.color ?? DefaultTextStyle.of(context).style.color ?? const Color(0xFF000000);
    final glyph = SizedBox.square(
      dimension: size,
      child: CustomPaint(painter: _IconPainter(icon, color, strokeWidth, filled: filled)),
    );
    if (semanticLabel == null) return ExcludeSemantics(child: glyph);
    return Semantics(
      label: semanticLabel,
      child: ExcludeSemantics(child: glyph),
    );
  }
}

class _IconPainter extends CustomPainter {
  _IconPainter(this.icon, this.color, this.strokeWidth, {this.filled = false});
  final TaraIconData icon;
  final Color color;
  final double strokeWidth;
  final bool filled;

  @override
  void paint(Canvas canvas, Size size) {
    final scale = size.width / 24;
    canvas.scale(scale);
    canvas.drawPath(
      icon.path,
      Paint()
        ..color = color
        ..style = filled ? PaintingStyle.fill : PaintingStyle.stroke
        ..strokeWidth = strokeWidth
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round,
    );
  }

  @override
  bool shouldRepaint(_IconPainter old) =>
      old.icon != icon || old.color != color || old.strokeWidth != strokeWidth || old.filled != filled;
}
