import 'dart:convert';
import 'dart:typed_data';

import 'package:tara_core/api/api_client.dart';
import 'package:tara_core/api/api_exception.dart';
import 'package:tara_core/session/session_store.dart';
import 'package:tara_rider/core/api/models.dart';
import 'package:tara_rider/core/api/rider_api.dart';
import 'package:tara_test/fake_pin.dart';

import 'orders.dart' show orderJson;

/// API livreur sans réseau pour les tests d'écrans : encaissement et portefeuille.
class FakeRiderApi extends RiderApi {
  FakeRiderApi() : super(ApiClient(baseUrl: 'http://test.invalid', store: SessionStore(MemoryKeyValueStore())));

  RiderWallet wallet0 = const RiderWallet(
    earnings: 42000,
    reserved: 12500,
    available: 29500,
    cashHeld: 0,
    cashLimit: 50000,
  );

  /// Photos et notes d'adresse téléchargées : (course, étape, photo|voice).
  final mediaFetched = <(String, String, String)>[];

  /// Arrivées signalées au point d'enlèvement, et heure renvoyée par le serveur (D).
  final arrivals = <String>[];
  String arrivedAt = '2026-11-03T13:32:00Z';

  /// Départs sans le colis (expéditeur absent) : course et nombre d'appels joints.
  final absences = <(String, int)>[];

  @override
  Future<RiderOrder> senderAbsent(
    String orderId, {
    required double latitude,
    required double longitude,
    required List<Json> callLog,
  }) async {
    absences.add((orderId, callLog.length));
    return RiderOrder.fromJson({...orderJson(id: orderId), 'status': 'CANCELLED'});
  }

  /// Renvois du code de livraison demandés (R3) et renvois encore possibles.
  final codeResends = <String>[];
  int resendsLeft = 3;

  @override
  Future<RiderOrder> resendDeliveryCode(String orderId) async {
    codeResends.add(orderId);
    resendsLeft -= 1;
    return RiderOrder.fromJson({
      ...orderJson(id: orderId, status: 'IN_DELIVERY'),
      'deliveryCodeResendsLeft': resendsLeft,
    });
  }

  @override
  Future<RiderOrder> arrived(String orderId, {required double latitude, required double longitude}) async {
    arrivals.add(orderId);
    return RiderOrder.fromJson({...orderJson(id: orderId), 'arrivedPickupAt': arrivedAt});
  }

  @override
  Future<Uint8List> addressMedia(String orderId, String stop, String kind) async {
    mediaFetched.add((orderId, stop, kind));
    return base64Decode(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    );
  }

  /// Notes données aux expéditeurs : (course, étoiles, pastilles).
  final ratings = <(String, int, String?)>[];

  @override
  Future<void> rateSender(String orderId, int score, {String? comment}) async => ratings.add((orderId, score, comment));

  /// Propositions acceptées ; erreur renvoyée à la prochaine acceptation.
  final accepted = <String>[];
  Object? acceptError;

  @override
  Future<Json> acceptOffer(String offerId) async {
    accepted.add(offerId);
    final error = acceptError;
    if (error != null) {
      acceptError = null;
      throw error;
    }
    return {'id': offerId};
  }

  /// États successifs renvoyés par GET /collection (le dernier est répété).
  List<Collection> collections = [const Collection(total: 12500, complete: false, paymentId: 'p1')];
  final requests = <(String phone, String operator)>[];

  @override
  Future<RiderWallet> riderWallet() async => wallet0;

  /// Gains par période (GET /rider/earnings) et périodes demandées.
  final earningsByPeriod = <String, Earnings>{};
  final periods = <String>[];

  @override
  Future<Earnings> earnings(String period) async {
    periods.add(period);
    return earningsByPeriod[period]!;
  }

  /// Courses terminées (GET /rider/orders?scope=history).
  List<RiderOrder> finished = [];

  @override
  Future<List<RiderOrder>> history() async => finished;

  @override
  Future<Json> me() async => {'fullName': 'Awa Ngono', 'phone': '+237677123456'};

  /// Langues envoyées au serveur (PATCH /me).
  final locales = <String>[];

  @override
  Future<void> updateLocale(String languageCode) async => locales.add(languageCode);

  /// Contacts d'urgence enregistrés ; [profileAfter] : dossier renvoyé par le serveur.
  final contacts = <(String name, String phone)>[];
  RiderProfile Function(String name, String phone)? profileAfter;

  @override
  Future<RiderProfile> setEmergencyContact(String name, String phone) async {
    contacts.add((name, phone));
    return profileAfter!(name, phone);
  }

  /// Candidatures envoyées (inscription), avec le nom choisi.
  final applications = <Map<String, Object?>>[];

  @override
  Future<void> updateName(String fullName) async => applications.add({'fullName': fullName});

  @override
  Future<RiderProfile> apply({
    required String vehicleType,
    String? plateNumber,
    String? vehicleBrand,
    String? vehicleBrandOther,
    String? vehicleColor,
    ({String name, String phone})? guarantor,
    ({String name, String phone})? emergencyContact,
    String? agencyCode,
  }) async {
    applications.add({
      'agencyCode': agencyCode,
      'vehicleType': vehicleType,
      'plateNumber': plateNumber,
      'vehicleBrand': vehicleBrand,
      'vehicleBrandOther': vehicleBrandOther,
      'vehicleColor': vehicleColor,
    });
    return RiderProfile(
      status: 'PENDING',
      vehicleType: vehicleType,
      documents: const [],
      missingDocuments: const [],
      emergencyContactName: null,
      emergencyContactPhone: null,
    );
  }

  /// Agences connues par code (H11-1) ; un autre code est refusé comme par le serveur.
  final agencies = <String, String>{'KMR-4825': 'Express Douala'};
  final agencyLookups = <String>[];

  @override
  Future<({String code, String name})> agencyByCode(String code) async {
    agencyLookups.add(code);
    final normalized = code.toUpperCase().replaceAll(RegExp('[^A-Z0-9]'), '');
    for (final MapEntry(key: known, value: name) in agencies.entries) {
      if (known.replaceAll('-', '') == normalized) return (code: known, name: name);
    }
    throw const ApiException(
      code: 'AGENCY_CODE_UNKNOWN',
      message: 'Ce code d’agence n’existe pas. Vérifiez-le auprès de votre agence.',
      status: 404,
    );
  }

  /// Véhicules enregistrés : (marque, nom tapé, couleur, plaque).
  final vehicles = <(String brand, String? other, String color, String? plate)>[];

  /// Types envoyés avec chaque enregistrement (R12) ; null : inchangé.
  final vehicleTypes = <String?>[];

  @override
  Future<RiderProfile> setVehicle({
    String? type,
    required String brand,
    String? brandOther,
    required String color,
    String? plateNumber,
  }) async {
    vehicles.add((brand, brandOther, color, plateNumber));
    vehicleTypes.add(type);
    return RiderProfile(
      status: 'ACTIVE',
      vehicleType: type ?? 'MOTORBIKE',
      plateNumber: plateNumber,
      vehicleBrand: brand,
      vehicleBrandOther: brandOther,
      vehicleColor: color,
      documents: const [],
      missingDocuments: const [],
      emergencyContactName: null,
      emergencyContactPhone: null,
    );
  }

  /// Photo du profil renvoyée par le serveur ; null : pas de photo validée (404).
  Uint8List? photo;
  int photoRequests = 0;

  @override
  Future<Uint8List> myPhoto() async {
    photoRequests++;
    if (photo case final bytes?) return bytes;
    throw const ApiException(code: 'MEDIA_NOT_FOUND', message: '', status: 404);
  }

  /// Dépôts demandés, et états successifs du paiement (le dernier est répété).
  final deposits = <(int amount, String phone, String operator, String key)>[];
  List<String> paymentStatuses = ['PENDING'];

  /// Raison codée renvoyée avec un paiement échoué (par exemple `INSUFFICIENT_FUNDS`).
  String? paymentFailureCode;

  @override
  Future<PaymentRequest> depositCash({
    required int amount,
    required String phone,
    required String operator,
    required String idempotencyKey,
  }) async {
    deposits.add((amount, phone, operator, idempotencyKey));
    return PaymentRequest(id: 'dep1', status: 'PENDING', amount: amount);
  }

  /// Recharges demandées ; [topUpErrors] : erreurs renvoyées d'abord, une par demande.
  final topUps = <(int amount, String phone, String operator, String key)>[];
  final topUpErrors = <ApiException>[];

  @override
  Future<PaymentRequest> topUp({
    required int amount,
    required String phone,
    required String operator,
    required String idempotencyKey,
  }) async {
    topUps.add((amount, phone, operator, idempotencyKey));
    if (topUpErrors.isNotEmpty) throw topUpErrors.removeAt(0);
    return PaymentRequest(id: 'top1', status: 'PENDING', amount: amount);
  }

  /// Retraits demandés (montant absent : tout le disponible) et état renvoyé par le serveur.
  final withdrawals = <(int? amount, String phone, String operator, String key)>[];
  String withdrawStatus = 'PENDING';

  /// Code secret contrôlé comme le serveur ; preuves reçues avec les retraits.
  FakePinApi? pins;
  final withdrawProofs = <PinProof?>[];

  @override
  Future<Payout> withdraw({
    int? amount,
    required String phone,
    required String operator,
    required String idempotencyKey,
    PinProof? proof,
  }) async {
    if (proof != null) pins?.check(proof);
    withdrawProofs.add(proof);
    withdrawals.add((amount, phone, operator, idempotencyKey));
    final taken = amount ?? wallet0.available;
    final fee = wallet0.withdrawalFeeFor(taken);
    return Payout(id: 'pay1', amount: taken, withdrawalFee: fee, received: taken - fee, status: withdrawStatus);
  }

  /// Copies de données demandées.
  int exports = 0;

  @override
  Future<Json> exportData() async {
    exports++;
    return {
      'user': {'phone': '+237677123456', 'fullName': 'Awa Ngono'},
    };
  }

  @override
  Future<PaymentRequest> payment(String id) async {
    final status = paymentStatuses.length > 1 ? paymentStatuses.removeAt(0) : paymentStatuses.single;
    return PaymentRequest(
      id: id,
      status: status,
      amount: 0,
      failureCode: status == 'FAILED' ? paymentFailureCode : null,
    );
  }

  @override
  Future<Collection> collectMobileMoney(String orderId, {required String phone, required String operator}) async {
    requests.add((phone, operator));
    return const Collection(total: 12500, complete: false, paymentId: 'p1', paymentStatus: 'PENDING');
  }

  /// Espèces enregistrées (frais de retour).
  final cashCollected = <String>[];

  @override
  Future<Collection> collectCash(String orderId) async {
    cashCollected.add(orderId);
    return const Collection(total: 0, complete: true);
  }

  @override
  Future<Collection> collection(String orderId) async =>
      collections.length > 1 ? collections.removeAt(0) : collections.single;
}
