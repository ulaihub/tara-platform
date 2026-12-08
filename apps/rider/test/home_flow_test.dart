import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tara_core/api/api_exception.dart';
import 'package:tara_core/network/network_status.dart';
import 'package:tara_core/session/session_store.dart';
import 'package:tara_rider/app/providers.dart';
import 'package:tara_rider/core/api/models.dart';
import 'package:tara_rider/core/course/active_order.dart';
import 'package:tara_rider/core/course/call_journal.dart';
import 'package:tara_rider/core/course/course_actions.dart';
import 'package:tara_rider/core/course/proof_photo.dart';
import 'package:tara_rider/core/location/location_tracker.dart';
import 'package:tara_rider/core/location/online_controller.dart';
import 'package:tara_rider/core/offline/action_queue.dart';
import 'package:tara_rider/features/activity/activity_screen.dart';
import 'package:tara_rider/features/course/collection_screen.dart';
import 'package:tara_rider/features/course/delivery_screen.dart';
import 'package:tara_rider/features/course/failure_screen.dart';
import 'package:tara_rider/features/course/pickup_screen.dart';
import 'package:tara_rider/features/course/refuse_parcel_screen.dart';
import 'package:tara_rider/features/course/return_screen.dart';
import 'package:tara_rider/features/home/home_flow.dart';
import 'package:tara_rider/features/home/home_summary.dart';
import 'package:tara_rider/features/map/tara_map.dart';
import 'package:tara_rider/features/offline/pending_actions_screen.dart';
import 'package:tara_rider/features/safety/sos_screen.dart';
import 'package:tara_test/fake_legal_api.dart';
import 'package:tara_ui/components/swipe_button.dart';

import 'helpers/fake_rider_api.dart';
import 'helpers/harness.dart';
import 'helpers/orders.dart';
import 'screens_auth_golden_test.dart' show settle;
import 'screens_home_golden_test.dart' show summary;
import 'screens_safety_golden_test.dart' show safetyAlert;

class _Positions implements PositionSource {
  @override
  Future<LocationAccess> ensureAccess() async => LocationAccess.granted;
  @override
  Future<GeoPoint?> current() async => GeoPoint(latitude: 4.05, longitude: 9.7, recordedAt: DateTime.utc(2026, 11, 3));
  @override
  Stream<GeoPoint> watch({
    required Duration interval,
    required String notificationTitle,
    required String notificationText,
  }) => const Stream.empty();
}

/// Accueil avec une course en cours : services sans réseau ni minuterie.
Future<({ActiveOrderController active, ActionQueue queue})> pumpHome(
  WidgetTester tester,
  RiderOrder order, {
  Future<Object?> Function(String path, Json body)? send,
  NetworkStatus? network,
}) async {
  final store = MemoryKeyValueStore();
  final queue = ActionQueue(store: store, send: send ?? (_, _) async => null, upload: (path) async => path);
  final active = ActiveOrderController(
    store: store,
    fetchActive: () async => [],
    fetchOrder: (_) async => throw const ApiException(code: ApiException.network, message: ''),
    hasPendingActions: (id) => queue.forOrder(id).any((a) => !a.failed),
  );
  await active.start(order);
  final online = OnlineController(
    positions: _Positions(),
    setPresence: ({required online, required position}) async => const Presence(online: true, blockers: []),
    sendPosition: (_) async {},
  );
  await online.goOnline();
  await pumpVariant(
    tester,
    Variant.matrix.first,
    ProviderScope(
      overrides: [
        keyValueStoreProvider.overrideWithValue(store),
        realMapProvider.overrideWithValue(false),
        homeSummaryProvider.overrideWith((ref) async => summary),
        actionQueueProvider.overrideWithValue(queue),
        activeOrderProvider.overrideWithValue(active),
        courseActionsProvider.overrideWithValue(
          CourseActions(queue: queue, activeOrder: active, locate: () async => _Positions().current()),
        ),
        onlineControllerProvider.overrideWithValue(online),
        takeProofPhotoProvider.overrideWithValue(() async => 'remise.jpg'),
        riderApiProvider.overrideWithValue(FakeRiderApi()),
        safetyAlertProvider.overrideWithValue(safetyAlert()),
        networkStatusProvider.overrideWithValue(network ?? NetworkStatus.fixed(offline: false)),
        callJournalProvider.overrideWithValue(CallJournal(store: store, dial: (_) async {})),
        legalApiProvider.overrideWithValue(FakeLegalApi(app: 'rider')),
      ],
      child: const HomeFlow(),
    ),
  );
  await settle(tester);
  return (active: active, queue: queue);
}

void main() {
  testWidgets('course acceptée : enlèvement, retour à l’accueil puis « Reprendre »', (tester) async {
    await pumpHome(tester, order());
    expect(find.byType(PickupScreen), findsOneWidget);

    await tester.tap(find.bySemanticsLabel('Retour'));
    await settle(tester);
    expect(find.byType(PickupScreen), findsNothing);
    expect(find.text('Course TR-48213 en cours'), findsOneWidget);
    expect(find.text('Recherche de courses…'), findsNothing);

    await tester.tap(find.text('Reprendre'));
    await settle(tester);
    expect(find.byType(PickupScreen), findsOneWidget);
  });

  testWidgets('SOS pendant la course : l’écran d’alerte s’ouvre par-dessus, fermer y revient', (tester) async {
    await pumpHome(tester, order());
    await tester.tap(find.bySemanticsLabel('Alerte de sécurité'));
    await settle(tester);
    expect(find.byType(SosScreen), findsOneWidget);
    expect(find.text('Police · 117'), findsOneWidget);

    await tester.tap(find.bySemanticsLabel('Retour').last);
    await settle(tester);
    expect(find.byType(SosScreen), findsNothing);
    expect(find.byType(PickupScreen), findsOneWidget);
  });

  testWidgets('colis à bord : écran de livraison ; ancienne remise sans code : de nouveau le code (R3)', (
    tester,
  ) async {
    final (:active, queue: _) = await pumpHome(tester, order(status: 'IN_DELIVERY'));
    expect(find.byType(DeliveryScreen), findsOneWidget);
    await tester.runAsync(() => active.update(active.order!.withChanges({'awaitingSupportValidation': true})));
    await settle(tester);
    // Plus d'écran « Livraison déclarée » sans issue : la remise se fait avec le code.
    expect(find.text('Livraison déclarée'), findsNothing);
    expect(find.byType(DeliveryScreen), findsOneWidget);
  });

  testWidgets('argent à encaisser : « Confirmer la livraison » ouvre d’abord l’encaissement', (tester) async {
    await pumpHome(tester, order(status: 'IN_DELIVERY'));
    // Loin de l'adresse : d'abord « en route », puis « Je suis arrivé » ouvre la remise.
    await tester.tap(find.text('Je suis arrivé'));
    await settle(tester);
    await tester.enterText(find.byType(EditableText).first, '4821');
    await tester.ensureVisible(find.text('Photographier la remise'));
    await tester.tap(find.text('Photographier la remise'));
    await settle(tester);
    await tester.drag(find.byType(SwipeButton), const Offset(600, 0));
    await settle(tester);
    expect(find.byType(CollectionScreen), findsOneWidget);
    expect(find.text('À encaisser auprès de Paul Ekwalla'), findsOneWidget);
    // Retour : la livraison préparée (code, photo) est toujours là.
    await tester.tap(find.bySemanticsLabel('Retour').last);
    await settle(tester);
    expect(find.byType(CollectionScreen), findsNothing);
    expect(find.textContaining('Photo de remise'), findsOneWidget);
  });

  testWidgets('enlèvement refusé plus tard (code faux) : l’écran 08 revient avec le message', (tester) async {
    final (:active, :queue) = await pumpHome(
      tester,
      order(status: 'IN_DELIVERY'),
      send: (path, body) async => throw const ApiException(
        code: 'PICKUP_CODE_INVALID',
        message: 'Code de l’expéditeur incorrect. Essais restants : 4.',
        status: 422,
      ),
    );
    await tester.runAsync(() async {
      await queue.enqueue(
        orderId: active.order!.id,
        kind: 'pickup',
        body: {'pickupCode': '0000', 'latitude': 4.05, 'longitude': 9.7},
        photoPath: 'colis.jpg',
      );
      await queue.flush();
    });
    await settle(tester);
    expect(find.byType(PickupScreen), findsOneWidget);
    expect(find.text('Code de l’expéditeur incorrect. Essais restants : 4.'), findsOneWidget);
  });
  testWidgets('« Colis non conforme ? » : refus avec motif et photo, la course s’annule', (tester) async {
    final sent = <(String, Json)>[];
    final home = await pumpHome(
      tester,
      order(packageSize: 'BULKY'),
      send: (path, body) async {
        sent.add((path, body));
        return null;
      },
    );
    await tester.ensureVisible(find.text('Colis non conforme'));
    await tester.tap(find.text('Colis non conforme'));
    await settle(tester);
    expect(find.byType(RefuseParcelScreen), findsOneWidget);
    // Retour : l'enlèvement est toujours là.
    await tester.tap(find.bySemanticsLabel('Retour').last);
    await settle(tester);
    expect(find.byType(RefuseParcelScreen), findsNothing);
    expect(find.byType(PickupScreen), findsOneWidget);

    await tester.tap(find.text('Colis non conforme'));
    await settle(tester);
    await tester.tap(find.text('Trop lourd'));
    // L'enlèvement, dessous, a aussi sa photo : celle du refus est au-dessus.
    await tester.ensureVisible(find.text('Photographier le colis').last);
    await tester.tap(find.text('Photographier le colis').last);
    await settle(tester);
    await tester.ensureVisible(find.text('Refuser le colis'));
    await tester.tap(find.text('Refuser le colis'));
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 50)));
    await settle(tester);

    expect(sent.single.$1, endsWith('/refuse-parcel'));
    expect(sent.single.$2, containsPair('reason', 'TOO_HEAVY'));
    expect(home.active.order, isNull);
    expect(find.byType(PickupScreen), findsNothing);
    expect(find.text('Colis refusé. Votre déplacement vous est payé.'), findsOneWidget);
    await tester.pump(const Duration(seconds: 5));
  });

  testWidgets('colis refusé sans réseau : « Refus enregistré », envoyé au retour du réseau', (tester) async {
    await pumpHome(tester, order().withChanges({RiderOrder.refusalQueuedKey: true}));
    expect(find.text('Refus enregistré'), findsOneWidget);
    expect(find.byType(PickupScreen), findsNothing);
  });

  testWidgets('avant 10 min chez le client : pas de « Livraison impossible », l’heure est annoncée (R3)', (
    tester,
  ) async {
    final arrived = DateTime.now().subtract(const Duration(minutes: 3));
    await pumpHome(tester, order(status: 'IN_DELIVERY').withChanges({'arrivedDropoffAt': isoUtc(arrived)}));
    expect(find.text('Livraison impossible'), findsNothing);
    expect(find.textContaining('« Livraison impossible » apparaîtra à'), findsOneWidget);
    expect(find.text('Le client refuse le colis ou de payer'), findsOneWidget);
  });

  testWidgets('« Livraison impossible ? » ouvre l’écran d’échec ; retour à la livraison', (tester) async {
    final arrived = DateTime.now().subtract(const Duration(minutes: 11));
    await pumpHome(tester, order(status: 'IN_DELIVERY').withChanges({'arrivedDropoffAt': isoUtc(arrived)}));
    await tester.ensureVisible(find.text('Livraison impossible'));
    await tester.tap(find.text('Livraison impossible'));
    await settle(tester);
    expect(find.byType(FailureScreen), findsOneWidget);
    expect(find.text('Encore 2 appels à passer.'), findsOneWidget);
    await tester.tap(find.bySemanticsLabel('Retour').last);
    await settle(tester);
    expect(find.byType(FailureScreen), findsNothing);
    expect(find.byType(DeliveryScreen), findsOneWidget);
  });

  testWidgets('colis abîmé : refus déclaré tout de suite, aucun appel exigé, réclamation annoncée', (tester) async {
    await pumpHome(tester, order(status: 'IN_DELIVERY'));
    await tester.tap(find.text('Je suis arrivé'));
    await settle(tester);
    await tester.ensureVisible(find.text('Le client refuse le colis ou de payer'));
    await tester.tap(find.text('Le client refuse le colis ou de payer'));
    await settle(tester);
    // Refus seulement : pas de « client absent » avant l'attente sur place.
    expect(find.text('Client absent'), findsNothing);
    await tester.ensureVisible(find.text('Colis abîmé, refusé'));
    await tester.tap(find.text('Colis abîmé, refusé'));
    await settle(tester);
    expect(find.textContaining('L’équipe Tara ouvre une réclamation pour l’expéditeur'), findsOneWidget);
    expect(find.text('Photo du colis abîmé · obligatoire'), findsOneWidget);
    expect(find.text('Encore 2 appels à passer.'), findsNothing);
  });

  testWidgets('échec sans décision : attente de l’expéditeur, heure du retour automatique', (tester) async {
    await pumpHome(
      tester,
      order(
        status: 'DELIVERY_FAILED',
        failureReason: 'RECIPIENT_ABSENT',
        failureDecisionDueAt: DateTime(2026, 11, 3, 15, 25).toUtc().toIso8601String(),
      ),
    );
    expect(find.text('Échec enregistré'), findsOneWidget);
    expect(find.textContaining('15:25'), findsOneWidget);
  });

  testWidgets('retour non payé : écran de dépôt au bureau Tara', (tester) async {
    await pumpHome(tester, order(status: 'DELIVERY_FAILED', failureDecision: 'OFFICE', failureReason: 'REFUSED'));
    expect(find.byType(OfficeDropScreen), findsOneWidget);
    expect(find.byType(ReturnScreen), findsNothing);
  });

  testWidgets('retour décidé : écran de retour vers le vendeur', (tester) async {
    await pumpHome(tester, order(status: 'DELIVERY_FAILED', failureDecision: 'RETURN', failureReason: 'REFUSED'));
    expect(find.byType(ReturnScreen), findsOneWidget);
    expect(find.text('Échec · Colis refusé'), findsOneWidget);
  });

  testWidgets('nouvelle tentative : repartir vers le destinataire ramène à la livraison', (tester) async {
    final sent = <String>[];
    await pumpHome(
      tester,
      order(status: 'DELIVERY_FAILED', failureDecision: 'RETRY', failureReason: 'RECIPIENT_ABSENT'),
      send: (path, body) async {
        sent.add(path);
        return null;
      },
    );
    await tester.tap(find.text('Repartir vers le destinataire'));
    await settle(tester);
    expect(sent.single, endsWith('/retry'));
    expect(find.byType(DeliveryScreen), findsOneWidget);
  });
  testWidgets('onglet Gains depuis l’onglet Course, puis retour à l’accueil', (tester) async {
    await pumpHome(tester, order());
    await tester.tap(find.bySemanticsLabel('Retour'));
    await settle(tester);
    await tester.tap(find.bySemanticsLabel('Gains'));
    await settle(tester);
    expect(find.byType(ActivityScreen), findsOneWidget);
    await tester.tap(find.bySemanticsLabel('Course'));
    await settle(tester);
    expect(find.byType(ActivityScreen), findsNothing);
    expect(find.text('Course TR-48213 en cours'), findsOneWidget);
  });
  testWidgets('hors connexion : bandeau sous l’en-tête, puis écran des actions en attente', (tester) async {
    final (:active, :queue) = await pumpHome(
      tester,
      order(status: 'IN_DELIVERY'),
      send: (path, body) async => throw const ApiException(code: ApiException.network, message: ''),
      network: NetworkStatus.fixed(offline: true),
    );
    await tester.runAsync(() async {
      await queue.enqueue(orderId: active.order!.id, kind: 'collect', body: {'method': 'CASH'});
      await queue.flush();
    });
    await settle(tester);
    expect(find.text('1 action en attente · enregistrées sur le téléphone'), findsOneWidget);
    await tester.tap(find.text('Hors connexion'));
    await settle(tester);
    expect(find.byType(PendingActionsScreen), findsOneWidget);
    expect(find.text('Encaissement espèces'), findsOneWidget);
    await tester.tap(find.text('Continuer la course'));
    await settle(tester);
    expect(find.byType(PendingActionsScreen), findsNothing);
    expect(find.byType(DeliveryScreen), findsOneWidget);
  });
}
