import 'package:flutter/foundation.dart';
import 'package:tara_core/money/mobile_money_fees.dart';

import '../../core/api/client_models.dart';

/// Natures de contenu proposées (C1), dans l'ordre d'affichage ; « OTHER » en dernier.
const packageContentsCodes = [
  'DOCUMENTS',
  'CLOTHING',
  'MEDICINE',
  'LAUNDRY',
  'HOUSEHOLD',
  'ELECTRONICS',
  'FOOD',
  'BEAUTY',
  'SECONDHAND',
  'OTHER',
];

/// Une livraison de la commande (C1) : destinataire, adresse, colis.
class DeliveryDraft {
  String recipientName = '';

  /// Chiffres nationaux (9) du destinataire.
  String recipientPhone = '';
  Address? dropoff;

  /// Adresse demandée au destinataire (B3) : remplie dès qu'il a placé son point.
  LocationLink? link;

  String? contents;
  String description = '';

  /// S, M, L, XL, ou BULKY (gros objet : tricycle ou camionnette, jamais à moto).
  String size = 'S';

  /// Véhicule choisi au récapitulatif (R12) ; null : le moins cher (moto, tricycle). Gardé
  /// seulement s'il convient à la taille du colis.
  String? vehicle;
  String? get chosenVehicle => switch ((vehicle, bulky)) {
    ('CAR', false) || ('VAN', true) => vehicle,
    _ => null,
  };
  bool fragile = false;

  /// Gros objet : l'expéditeur demande deux personnes pour charger (supplément manutention).
  bool loadingHelp = false;

  bool get bulky => size == 'BULKY';

  /// Taille et fragilité choisies par l'expéditeur : la nature du contenu ne les suggère
  /// plus ensuite.
  bool sizeChosen = false;
  bool fragileChosen = false;
  int? declaredValue;
  int codAmount = 0;
  String instructions = '';

  /// Photo du colis : fichier sur le téléphone, clé une fois envoyée, et ce que l'analyse en
  /// a tiré (null tant qu'elle n'a pas répondu).
  String? parcelPhotoPath;
  String? parcelPhotoKey;
  ParcelAnalysis? parcelAnalysis;

  /// Prix calculé au récapitulatif (null tant qu'il ne l'est pas).
  Quote? quote;
  String? quoteError;

  bool get hasRecipient => recipientName.trim().length >= 2 && RegExp(r'^6\d{8}$').hasMatch(recipientPhone);

  /// Adresse connue, ou demandée par lien (la commande attend alors qu'elle arrive).
  bool get hasAddress => dropoff != null || link != null;

  /// Montant à encaisser au plus par livraison (G5) ; valeur déclarée au plus.
  static const maxCod = 500000;

  /// Valeur déclarée la plus haute : plafond du remboursement en cas de perte (conditions, art. 13).
  static const maxDeclaredValue = 500000;

  /// Valeur garantie sans frais (conditions, art. 13).
  static const freeGuarantee = 25000;

  /// Garantie annoncée dès la saisie, comme le serveur la calcule : 1 % de la valeur au-delà
  /// de 25 000 F, arrondi aux 50 F supérieurs. Le récapitulatif donne le prix exact.
  int get valueFee {
    final above = (declaredValue ?? 0) - freeGuarantee;
    return above <= 0 ? 0 : (above / 100 / 50).ceil() * 50;
  }

  /// Nature choisie, précisée si « Autre », montants dans les plafonds.
  bool get hasPackage =>
      contents != null &&
      (contents != 'OTHER' || description.trim().length >= 2) &&
      codAmount <= maxCod &&
      (declaredValue ?? 0) <= maxDeclaredValue;

  /// Corps de la livraison pour l'API (C1). L'adresse doit être connue.
  Map<String, Object?> toJson() => {
    'dropoffAddressId': dropoff!.id,
    'recipientName': recipientName.trim(),
    'recipientPhone': '+237$recipientPhone',
    'packageSize': size,
    'packageContents': contents ?? 'OTHER',
    if (description.trim().isNotEmpty) 'packageDescription': description.trim(),
    'isFragile': fragile,
    if (bulky) 'loadingHelp': loadingHelp,
    'vehicleType': ?chosenVehicle,
    'parcelPhotoKey': ?parcelPhotoKey,
    'declaredValue': ?declaredValue,
    'codAmount': codAmount,
    if (instructions.trim().isNotEmpty) 'instructions': instructions.trim(),
  };
}

/// Brouillon de la nouvelle livraison, rempli étape par étape (enlèvement, destinataire,
/// colis, quand, récapitulatif). Jusqu'à 10 livraisons depuis le même point (C4).
class OrderDraft extends ChangeNotifier {
  Address? _pickup;
  final deliveries = <DeliveryDraft>[DeliveryDraft()];
  int _current = 0;

  /// Livraison programmée (C3) plutôt que tout de suite ; [scheduledFor] est alors l'heure
  /// de passage choisie (null tant qu'elle ne l'est pas).
  bool later = false;
  DateTime? scheduledFor;

  bool get hasWhen => !later || scheduledFor != null;

  /// Qui paie la course : l'expéditeur (SENDER) ou le destinataire à la livraison.
  String feePayer = 'SENDER';

  /// MOMO_MTN, MOMO_ORANGE, WALLET (solde Tara ou ventes de la boutique) ou CASH.
  String? paymentMethod;

  /// Numéro Mobile Money qui paie (chiffres nationaux).
  String payerPhone = '';

  /// Code promo appliqué (une seule livraison).
  String? promoCode;

  bool get senderPays => feePayer == 'SENDER';
  bool get momo => senderPays && (paymentMethod?.startsWith('MOMO_') ?? false);

  /// Toutes les livraisons ont leur adresse et leur prix.
  bool get allQuoted => deliveries.every((d) => d.dropoff != null && d.quote != null);
  int get total => deliveries.fold(0, (sum, d) => sum + (d.quote?.totalPrice ?? 0));

  /// Taux des frais Mobile Money (réglages de l'app), en points de base.
  int mobileMoneyFeeBps = 0;

  /// Payé par Mobile Money par l'expéditeur : frais en plus de la course ; sinon rien.
  int get mobileMoneyFeeAmount => momo ? mobileMoneyFee(total, mobileMoneyFeeBps) : 0;

  /// Ce que l'expéditeur paie maintenant : courses et frais Mobile Money éventuels.
  int get amountToPay => total + mobileMoneyFeeAmount;

  /// Moyen de paiement choisi et utilisable (Mobile Money : numéro valide).
  bool get hasPayment =>
      !senderPays ||
      switch (paymentMethod) {
        'MOMO_MTN' || 'MOMO_ORANGE' => RegExp(r'^6\d{8}$').hasMatch(payerPhone),
        'WALLET' || 'CASH' => true,
        _ => false,
      };

  /// Partie commune à toutes les livraisons pour l'API (C1, C3, C4).
  Map<String, Object?> sharedJson() => {
    'pickupAddressId': pickup!.id,
    'isExpress': false,
    if (later && scheduledFor != null) 'scheduledFor': scheduledFor!.toUtc().toIso8601String(),
    'feePayer': feePayer,
    // Le destinataire règle à la porte (espèces ou Mobile Money) : jamais le solde.
    'feePaymentMethod': senderPays ? paymentMethod : 'CASH',
  };

  void removeDelivery(int index) {
    if (deliveries.length <= 1) return;
    deliveries.removeAt(index);
    _current = _current.clamp(0, deliveries.length - 1);
    notifyListeners();
  }

  Address? get pickup => _pickup;
  set pickup(Address? value) {
    _pickup = value;
    notifyListeners();
  }

  DeliveryDraft get delivery => deliveries[_current];
  int get currentIndex => _current;

  /// Jusqu'à 10 livraisons dans la même commande (C4).
  static const maxDeliveries = 10;

  /// Ajoute une livraison (même point d'enlèvement) et la rend courante.
  void addDelivery() {
    if (deliveries.length >= maxDeliveries) return;
    deliveries.add(DeliveryDraft());
    _current = deliveries.length - 1;
    notifyListeners();
  }

  void select(int index) {
    _current = index.clamp(0, deliveries.length - 1);
    notifyListeners();
  }

  /// Toute modification d'une livraison passe par ici pour rafraîchir les écrans.
  void update(void Function(DeliveryDraft delivery) change) {
    change(delivery);
    notifyListeners();
  }

  void touch() => notifyListeners();
}
