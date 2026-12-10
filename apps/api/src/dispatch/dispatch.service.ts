import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import type { Job } from 'bullmq';
import type { z } from 'zod';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { AppError } from '../common/errors/app-error.js';
import { addMinutes, cameroonDate } from '../common/time.js';
import { type OrderChange, OrderEventsBus } from '../events/order-events.bus.js';
import type { DispatchOffer, Order, Prisma } from '../generated/prisma/client.js';
import type { DispatchOfferOutcome, VehicleType } from '../generated/prisma/enums.js';
import { RiderBalanceService } from '../finance/rider-balance.service.js';
import { NotificationService } from '../notifications/notification.service.js';
import { OrderTransitionsService } from '../orders/order-transitions.service.js';
import { readyForDispatch } from '../orders/orders.service.js';
import { requiredVersions, termsAccepted } from '../legal/legal-versions.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import { QueueService } from '../redis/queue.service.js';
import { approachBonusFor, isBackupVehicle, vehicleFits } from '../pricing/pricing.engine.js';
import { PricingSettingsService } from '../pricing/pricing-settings.service.js';
import { DistanceService, haversineMeters } from '../routing/distance.service.js';
import { uncoveredDocuments } from '../riders/riders.service.js';
import type { CandidateDto, OfferDto } from './dispatch.schemas.js';
import { PresenceService, type RiderPosition } from './presence.service.js';
import { stopOrder, tourMembers, tourMeters } from './tour.js';
import {
  agencyFeeCash,
  cashCarried,
  type CourseNeeds,
  type Ineligibility,
  type ValueRules,
  ineligibilities,
  offersForRound,
  type RiderSnapshot,
  score,
} from './rider-scoring.js';

/** Courses en cours pour un livreur (il a le colis ou doit aller le chercher). */
export const ACTIVE_RIDER_STATUSES = [
  'ASSIGNED',
  'PICKED_UP',
  'IN_DELIVERY',
  'DELIVERY_FAILED',
] as const;

/** Délai de grâce après l'échéance d'une offre : le réseau mobile peut retarder la réponse. */
const ACCEPT_GRACE_MS = 3_000;
/** Une commande programmée part en recherche de livreur ce délai avant son créneau. */
export const SCHEDULED_LEAD_MINUTES = 20;
/** Livreurs examinés autour du point d'enlèvement à chaque rayon. */
const NEARBY_LIMIT = 30;
/** Livreurs les mieux placés à vol d'oiseau dont on mesure le vrai trajet par les rues. */
const ROAD_CHECK = 10;

const OFFER_PLACES = {
  pickupAddress: { include: { neighborhood: true } },
  dropoffAddress: { include: { neighborhood: true } },
  merchant: { select: { shopName: true } },
} as const;

type OrderWithPlaces = Prisma.OrderGetPayload<{ include: typeof OFFER_PLACES }>;

const SIZE_RANK: Record<CourseNeeds['packageSize'], number> = { S: 0, M: 1, L: 2, XL: 3, BULKY: 4 };

/** Plus grand colis de la tournée : le véhicule doit pouvoir le porter. */
function largest(
  parcels: { packageSize: CourseNeeds['packageSize'] }[],
): CourseNeeds['packageSize'] {
  return parcels.reduce<CourseNeeds['packageSize']>(
    (big, parcel) => (SIZE_RANK[parcel.packageSize] > SIZE_RANK[big] ? parcel.packageSize : big),
    'S',
  );
}

interface Candidate extends RiderSnapshot {
  userId: string;
  score: number;
}

/** Véhicule prévu par la commande : celui de sa grille tarifaire (R12). */
async function wantedVehicle(
  tx: Prisma.TransactionClient,
  pricingGridId: string,
): Promise<VehicleType> {
  const grid = await tx.pricingGrid.findUnique({
    where: { id: pricingGridId },
    select: { vehicleType: true },
  });
  return grid?.vehicleType ?? 'MOTORBIKE';
}

type RoundResult =
  | { kind: 'inactive' }
  | { kind: 'waiting'; nextExpiry: Date; closed: DispatchOffer[]; order: Order }
  | { kind: 'none'; closed: DispatchOffer[]; order: Order }
  | {
      kind: 'offered';
      closed: DispatchOffer[];
      order: OrderWithPlaces;
      members: OrderWithPlaces[];
      offers: { offer: DispatchOffer; userId: string }[];
    };

/**
 * Attribution automatique des courses (D1, D2, D4) et manuelle (D3).
 *
 * Une recherche se fait par tours. Aux premiers tours (DISPATCH_SINGLE_OFFER_ROUNDS), la
 * course est proposée au livreur le mieux placé, qui a DISPATCH_OFFER_TIMEOUT_SECONDS pour
 * répondre ; après ces refus ou silences, elle est diffusée à DISPATCH_BROADCAST_SIZE
 * livreurs à la fois, le premier qui accepte l'emporte. Le rayon de recherche s'élargit
 * tant que personne n'est disponible, avec une nouvelle tentative régulière. Après
 * DISPATCH_ALERT_AFTER_SECONDS sans livreur, l'équipe des opérations est alertée.
 *
 * Chaque tour s'exécute sous un verrou PostgreSQL propre à la commande : plusieurs instances
 * de l'API, l'expiration d'une offre et la réponse d'un livreur ne se marchent pas dessus.
 * Les tâches différées (expiration, nouvelle tentative) passent par la file ; un balayage
 * périodique rattrape tout ce qu'une panne aurait laissé en suspens.
 */
@Injectable()
export class DispatchService implements OnModuleInit {
  private readonly logger = new Logger(DispatchService.name);
  private readonly radii: number[];
  private readonly valueRules: ValueRules;

  constructor(
    private readonly prisma: PrismaService,
    private readonly presence: PresenceService,
    private readonly realtime: RealtimeService,
    private readonly notifications: NotificationService,
    private readonly queue: QueueService,
    private readonly bus: OrderEventsBus,
    private readonly transitions: OrderTransitionsService,
    private readonly balances: RiderBalanceService,
    private readonly pricingSettings: PricingSettingsService,
    @Inject(ENV) private readonly env: Env,
    private readonly distance: DistanceService,
  ) {
    this.radii = env.DISPATCH_RADII_METERS.split(',').map(Number);
    this.valueRules = {
      newRiderDeliveries: env.DISPATCH_NEW_RIDER_DELIVERIES,
      newRiderMaxValue: env.DISPATCH_NEW_RIDER_MAX_VALUE,
      highValueFrom: env.DISPATCH_HIGH_VALUE_FROM,
      highValueMinDeliveries: env.DISPATCH_HIGH_VALUE_MIN_DELIVERIES,
      highValueMinRating: env.DISPATCH_HIGH_VALUE_MIN_RATING,
    };
  }

  onModuleInit(): void {
    this.bus.subscribe('dispatch', (change) => this.onOrderChange(change));
    this.queue.register('dispatch', (job: Job<{ orderId: string }>) =>
      this.runRound(job.data.orderId).then(() => undefined),
    );
  }

  private async onOrderChange(change: OrderChange): Promise<void> {
    if (change.to === 'SEARCHING_RIDER') {
      await this.runRound(change.order.id);
    } else if (change.from === 'SEARCHING_RIDER') {
      // Attribution manuelle ou annulation pendant la recherche : les offres sont retirées.
      await this.closePendingOffers(change.order.id, 'WITHDRAWN');
    }
  }

  // --- Tours de proposition -----------------------------------------------------------------

  /**
   * Fait avancer la recherche d'une commande : clôt les offres échues, puis propose la
   * course au tour suivant s'il n'y a plus d'offre en attente. Sans effet si la commande
   * n'est plus en recherche. Peut être rappelée à tout moment (idempotente).
   */
  async runRound(orderId: string, now = new Date()): Promise<RoundResult['kind']> {
    const result = await this.prisma.$transaction(async (tx) => {
      await lockOrder(tx, orderId);
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: {
          pickupAddress: { include: { neighborhood: true } },
          merchant: { select: { shopName: true } },
          dropoffAddress: { include: { neighborhood: true } },
        },
      });
      if (order?.status !== 'SEARCHING_RIDER') return { kind: 'inactive' } as const;

      // Déjà proposé dans la tournée d'un autre colis de l'envoi : on attend sa réponse.
      const covering = await tx.dispatchOffer.findFirst({
        where: { outcome: 'PENDING', bundleOrderIds: { has: orderId } },
        orderBy: { expiresAt: 'asc' },
      });
      if (covering) {
        const none: DispatchOffer[] = [];
        return { kind: 'waiting', nextExpiry: covering.expiresAt, closed: none, order } as const;
      }

      const closed = await tx.dispatchOffer.updateManyAndReturn({
        where: { orderId, outcome: 'PENDING', expiresAt: { lte: now } },
        data: { outcome: 'EXPIRED' },
      });
      const pending = await tx.dispatchOffer.findFirst({
        where: { orderId, outcome: 'PENDING' },
        orderBy: { expiresAt: 'asc' },
      });
      if (pending)
        return { kind: 'waiting', nextExpiry: pending.expiresAt, closed, order } as const;

      const history = await tx.dispatchOffer.findMany({
        where: { orderId },
        select: { riderId: true, outcome: true, round: true, offeredAt: true },
      });
      const since = order.searchingSince ?? order.updatedAt;
      const thisSearch = history.filter((offer) => offer.offeredAt >= since);
      // Un livreur qui a refusé ou rendu la course ne la revoit pas ; un silence, si
      // personne d'autre n'est disponible.
      const excluded = new Set(
        history
          .filter((offer) => offer.outcome === 'DECLINED' || offer.outcome === 'ACCEPTED')
          .map((offer) => offer.riderId),
      );
      for (const riderId of await releasedBy(tx, orderId)) excluded.add(riderId);
      // Livreur à qui la course a été retirée faute de signal : il ne la revoit pas.
      const withdrawn = await tx.courseAlert.findMany({
        where: { orderId, kind: 'RIDER_SILENT' },
        select: { riderId: true },
      });
      for (const { riderId } of withdrawn) excluded.add(riderId);
      const silent = new Set(
        thisSearch.filter((offer) => offer.outcome === 'EXPIRED').map((offer) => offer.riderId),
      );
      const searchRound = new Set(thisSearch.map((offer) => offer.round)).size + 1;
      const round = Math.max(0, ...history.map((offer) => offer.round)) + 1;
      const size = offersForRound(
        searchRound,
        this.env.DISPATCH_SINGLE_OFFER_ROUNDS,
        this.env.DISPATCH_BROADCAST_SIZE,
      );

      // Tournée (2c) : d'autres colis du même envoi, libres, partent avec celui-ci.
      const members = order.batchId ? await this.tourMatesOf(tx, order) : [];
      const tour = [order, ...members];
      const vehicle = await wantedVehicle(tx, order.pricingGridId);
      const needs: CourseNeeds = {
        vehicle,
        // Renfort (R12) : après les tours réservés au véhicule prévu, la voiture prend les
        // courses moto et l'utilitaire les courses tricycle, au même prix pour l'expéditeur.
        backup: searchRound > this.env.DISPATCH_SINGLE_OFFER_ROUNDS,
        cash: tour.reduce((sum, parcel) => sum + cashCarried(parcel), 0),
        packageSize: order.packageSize === 'BULKY' ? 'BULKY' : largest(tour),
        declaredValue: Math.max(0, ...tour.map((parcel) => parcel.declaredValue ?? 0)) || null,
        tourSize: tour.length,
        agencyId: order.agencyId,
        agencyCash: tour.reduce((sum, parcel) => sum + agencyFeeCash(parcel), 0),
      };
      // Course d'agence (H11-3) : d'abord à ses livreurs seuls, puis à tous les livreurs.
      const agencyUntil = order.agencyId
        ? since.getTime() + this.env.DISPATCH_AGENCY_FIRST_SECONDS * 1000
        : 0;
      const onlyAgency = now.getTime() < agencyUntil ? order.agencyId : null;
      let candidates = await this.findCandidates(order, needs, excluded, silent, size, onlyAgency);
      // Aucun livreur du véhicule prévu aux alentours : les renforts sans attendre (R12).
      if (candidates.length === 0 && !needs.backup) {
        needs.backup = true;
        candidates = await this.findCandidates(order, needs, excluded, silent, size, onlyAgency);
      }
      if (candidates.length === 0) {
        // Personne dans l'agence : on revient au plus tard à la fin de ses 2 minutes.
        const retryMs = onlyAgency
          ? Math.min(this.env.DISPATCH_RETRY_SECONDS * 1000, agencyUntil - now.getTime())
          : this.env.DISPATCH_RETRY_SECONDS * 1000;
        return { kind: 'none', closed, order, retryMs } as const;
      }

      const expiresAt = new Date(now.getTime() + this.env.DISPATCH_OFFER_TIMEOUT_SECONDS * 1000);
      // Primes annoncées avant d'accepter (H4) : approche selon la distance, renfort en cours.
      const city = await this.cityOf(tx, order.pickupAddressId);
      const settings = await this.pricingSettings.get(city, tx);
      const boostBonus = await this.pricingSettings.activeBoostAmount(city, now, tx);
      // Un livreur qui vient de recevoir une autre offre est ignoré (une offre à la fois).
      const offers = await tx.dispatchOffer.createManyAndReturn({
        data: candidates.map((candidate) => ({
          orderId,
          bundleOrderIds: members.map((member) => member.id),
          riderId: candidate.riderId,
          round,
          approachMeters: candidate.distanceMeters,
          approachBonus: approachBonusFor(settings, candidate.distanceMeters),
          boostBonus,
          backup: isBackupVehicle(candidate.vehicleType, vehicle),
          offeredAt: now,
          expiresAt,
        })),
        skipDuplicates: true,
      });
      if (offers.length === 0) {
        return {
          kind: 'none',
          closed,
          order,
          retryMs: this.env.DISPATCH_RETRY_SECONDS * 1000,
        } as const;
      }
      const userOf = new Map(candidates.map((candidate) => [candidate.riderId, candidate.userId]));
      return {
        kind: 'offered',
        closed,
        order,
        members,
        offers: offers.map((offer) => ({ offer, userId: userOf.get(offer.riderId) ?? '' })),
      } as const;
    });

    if (result.kind === 'inactive') return result.kind;
    await this.announceClosed(result.closed);
    switch (result.kind) {
      case 'waiting':
        // Expiration lancée trop tôt (horloges) : on reviendra à l'échéance.
        await this.schedule(result.order.id, result.nextExpiry.getTime() - now.getTime(), 'expiry');
        break;
      case 'none':
        await this.schedule(result.order.id, result.retryMs, 'retry');
        break;
      case 'offered':
        await this.schedule(
          result.order.id,
          this.env.DISPATCH_OFFER_TIMEOUT_SECONDS * 1000,
          'expiry',
        );
        await Promise.all(
          result.offers.map(({ offer, userId }) =>
            this.announceOffer(result.order, offer, userId, result.members),
          ),
        );
        break;
    }
    await this.alertIfLate(result.order, now);
    return result.kind;
  }

  /**
   * Colis du même envoi qui partent avec [order] (2c) : même point d'enlèvement, encore en
   * recherche, proposés à personne d'autre, dans la limite de charge. Le verrou de l'envoi
   * empêche deux tournées de prendre le même colis.
   */
  private async tourMatesOf(
    tx: Prisma.TransactionClient,
    order: OrderWithPlaces,
  ): Promise<OrderWithPlaces[]> {
    if (!order.batchId || this.env.TOUR_MAX_SMALL_PARCELS <= 1) return [];
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`dispatch-batch:${order.batchId}`}, 0))`;
    const siblings = await tx.order.findMany({
      where: {
        batchId: order.batchId,
        id: { not: order.id },
        status: 'SEARCHING_RIDER',
        pickupAddressId: order.pickupAddressId,
        packageSize: { in: ['S', 'M'] },
        // Même véhicule prévu (R12) : un colis voiture ne part pas dans une tournée moto.
        pricingGridId: order.pricingGridId,
      },
      include: OFFER_PLACES,
      orderBy: { batchNumber: 'asc' },
    });
    if (siblings.length === 0) return [];
    const ids = siblings.map((sibling) => sibling.id);
    const busy = await tx.dispatchOffer.findMany({
      where: {
        outcome: 'PENDING',
        OR: [{ orderId: { in: ids } }, { bundleOrderIds: { hasSome: ids } }],
      },
      select: { orderId: true, bundleOrderIds: true },
    });
    const taken = new Set(busy.flatMap((offer) => [offer.orderId, ...offer.bundleOrderIds]));
    return tourMembers(
      order,
      siblings.filter((sibling) => !taken.has(sibling.id)),
      this.env.TOUR_MAX_SMALL_PARCELS,
    );
  }

  private async findCandidates(
    order: OrderWithPlaces,
    needs: CourseNeeds,
    excluded: Set<string>,
    silent: Set<string>,
    size: number,
    /** Pendant les 2 premières minutes d'une course d'agence : ses livreurs seulement. */
    onlyAgency: string | null = null,
  ): Promise<Candidate[]> {
    const seen = new Set<string>();
    let eligible: Candidate[] = [];
    for (const radius of this.radii) {
      const nearby = await this.presence.nearby(
        order.pickupAddress.latitude,
        order.pickupAddress.longitude,
        radius,
        NEARBY_LIMIT,
      );
      const fresh = nearby.filter(
        (rider) => !excluded.has(rider.riderId) && !seen.has(rider.riderId),
      );
      fresh.forEach((rider) => seen.add(rider.riderId));
      // Lu hors de la transaction : le verrou de la commande reste court, et l'index unique
      // « une offre en attente par livreur » tranche si un livreur est sollicité entre-temps.
      const snapshots = await this.snapshots(this.prisma, fresh);
      eligible = eligible.concat(
        snapshots.filter(
          (rider) =>
            (!onlyAgency || rider.agencyId === onlyAgency) &&
            ineligibilities(rider, needs, this.valueRules).length === 0,
        ),
      );
      const preferred = eligible.filter((rider) => !silent.has(rider.riderId));
      if (preferred.length >= size) break;
    }
    const preferred = eligible.filter((rider) => !silent.has(rider.riderId));
    const pool = preferred.length > 0 ? preferred : eligible;
    const ranked = await this.byRoad(
      pool.sort((a, b) => a.score - b.score),
      order.pickupAddress,
    );
    // Le véhicule prévu d'abord, les renforts (voiture sur une course moto) ensuite (R12).
    const wanted = needs.vehicle ?? 'MOTORBIKE';
    const backup = (rider: Candidate) => (isBackupVehicle(rider.vehicleType, wanted) ? 1 : 0);
    return ranked
      .map((rider, index) => ({ rider, index }))
      .sort((a, b) => backup(a.rider) - backup(b.rider) || a.index - b.index)
      .map(({ rider }) => rider)
      .slice(0, size);
  }

  /**
   * Le plus proche par les rues d'abord : à Douala, un livreur proche à vol d'oiseau peut
   * être de l'autre côté du Wouri ou d'une voie sans passage. Seul l'ordre change : la
   * distance annoncée et la prime d'approche restent calculées comme avant.
   */
  private async byRoad(
    sorted: Candidate[],
    pickup: { latitude: number; longitude: number },
  ): Promise<Candidate[]> {
    if (sorted.length < 2) return sorted;
    const head = sorted.slice(0, ROAD_CHECK);
    const positions = await this.presence.positions(head.map((rider) => rider.riderId));
    const withPosition = head.filter((rider) => positions.has(rider.riderId));
    const road = await this.distance.roadMetersTo(
      withPosition.map((rider) => positions.get(rider.riderId) as RiderPosition),
      pickup,
    );
    if (!road) return sorted;
    const roadScore = new Map(
      withPosition.flatMap((rider, index) => {
        const meters = road[index];
        return meters === null || meters === undefined
          ? []
          : [[rider.riderId, score({ ...rider, distanceMeters: meters })] as const];
      }),
    );
    const rank = (rider: Candidate) => roadScore.get(rider.riderId) ?? rider.score;
    return [...head.sort((a, b) => rank(a) - rank(b)), ...sorted.slice(ROAD_CHECK)];
  }

  /** État de chaque livreur proche, lu en une fois (pièces, courses, offres, espèces). */
  private async snapshots(
    tx: Prisma.TransactionClient,
    nearby: { riderId: string; distanceMeters: number }[],
  ): Promise<Candidate[]> {
    if (nearby.length === 0) return [];
    const ids = nearby.map((rider) => rider.riderId);
    const riders = await tx.riderProfile.findMany({
      where: { id: { in: ids }, status: 'ACTIVE', user: { status: 'ACTIVE' } },
      include: {
        documents: true,
        orders: { where: { status: { in: [...ACTIVE_RIDER_STATUSES] } }, select: { id: true } },
        offers: { where: { outcome: 'PENDING' }, select: { id: true } },
        safetyAlerts: { where: { resolvedAt: null }, select: { id: true }, take: 1 },
        user: {
          select: {
            consents: {
              where: { granted: true, version: { in: requiredVersions('rider') } },
              select: { version: true },
            },
          },
        },
      },
    });
    const available = await this.balances.availableFor(ids);
    const delivered = new Map(
      (
        await tx.order.groupBy({
          by: ['riderId'],
          where: { riderId: { in: ids }, status: 'DELIVERED' },
          _count: { _all: true },
        })
      ).map((row) => [row.riderId, row._count._all]),
    );
    const distance = new Map(nearby.map((rider) => [rider.riderId, rider.distanceMeters]));
    const today = cameroonDate(new Date());
    return riders.map((rider) => {
      const snapshot: RiderSnapshot = {
        riderId: rider.id,
        vehicleType: rider.vehicleType,
        safetyAlertOpen: rider.safetyAlerts.length > 0,
        distanceMeters: distance.get(rider.id) ?? 0,
        activeOrders: rider.orders.length,
        hasPendingOffer: rider.offers.length > 0,
        documentsValid:
          uncoveredDocuments(rider.documents, rider.vehicleType, ['APPROVED'], today).length === 0,
        termsAccepted: termsAccepted(
          'rider',
          rider.user.consents.map((consent) => consent.version),
        ),
        availableBalance: available.get(rider.id) ?? 0,
        cashOverdue: rider.cashOverdueSince !== null,
        ratingSum: rider.ratingSum,
        ratingCount: rider.ratingCount,
        deliveredCount: delivered.get(rider.id) ?? 0,
        agencyId: rider.agencyId,
      };
      return { ...snapshot, userId: rider.userId, score: score(snapshot) };
    });
  }

  private async schedule(
    orderId: string,
    delayMs: number,
    kind: 'expiry' | 'retry',
  ): Promise<void> {
    if (!this.queue.workersEnabled) return; // Tests : le balayage fait avancer les tours.
    const at = Date.now() + Math.max(0, delayMs);
    await this.queue.add(
      'dispatch',
      kind,
      { orderId },
      {
        delay: Math.max(0, delayMs),
        // Une seule tâche par commande et par échéance, même si plusieurs instances planifient.
        jobId: `${kind}-${orderId}-${Math.ceil(at / 100)}`,
        attempts: 3,
        backoff: { type: 'fixed', delay: 1_000 },
      },
    );
  }

  // --- Réponses du livreur ------------------------------------------------------------------

  async pendingOffersFor(userId: string): Promise<z.output<typeof OfferDto>[]> {
    const rider = await this.prisma.riderProfile.findUnique({ where: { userId } });
    if (!rider) throw AppError.forbidden();
    const offers = await this.prisma.dispatchOffer.findMany({
      where: { riderId: rider.id, outcome: 'PENDING', expiresAt: { gt: new Date() } },
      include: { order: { include: OFFER_PLACES } },
      orderBy: { offeredAt: 'asc' },
    });
    const bundled = await this.prisma.order.findMany({
      where: { id: { in: offers.flatMap((offer) => offer.bundleOrderIds) } },
      include: OFFER_PLACES,
    });
    const byId = new Map(bundled.map((order) => [order.id, order]));
    return offers.map((offer) =>
      toOfferDto(
        offer.order,
        offer,
        offer.bundleOrderIds.flatMap((id) => byId.get(id) ?? []),
      ),
    );
  }

  /** Le livreur accepte : la course lui est attribuée si l'offre tient toujours. */
  async accept(offerId: string, userId: string, now = new Date()): Promise<Order> {
    const rider = await this.prisma.riderProfile.findUnique({ where: { userId } });
    if (!rider) throw AppError.forbidden();
    const { changes, withdrawn, leadId } = await this.prisma.$transaction(async (tx) => {
      const found = await tx.dispatchOffer.findUnique({ where: { id: offerId } });
      if (found?.riderId !== rider.id) throw AppError.notFound('OFFER_NOT_FOUND');
      await lockOrder(tx, found.orderId);
      const offer = await tx.dispatchOffer.findUniqueOrThrow({ where: { id: offerId } });
      if (offer.outcome !== 'PENDING') throw AppError.conflict('OFFER_NO_LONGER_AVAILABLE');
      if (offer.expiresAt.getTime() + ACCEPT_GRACE_MS < now.getTime()) {
        throw AppError.conflict('OFFER_EXPIRED');
      }
      if (rider.status !== 'ACTIVE') throw AppError.forbidden('RIDER_NOT_ACTIVE');
      const order = await tx.order.findUniqueOrThrow({
        where: { id: offer.orderId },
        include: OFFER_PLACES,
      });
      if (order.status !== 'SEARCHING_RIDER') throw AppError.conflict('OFFER_NO_LONGER_AVAILABLE');
      // Tournée (2c) : les autres colis encore en recherche partent avec celui-ci.
      for (const id of [...offer.bundleOrderIds].sort()) await lockOrder(tx, id);
      const members = await tx.order.findMany({
        where: { id: { in: offer.bundleOrderIds }, status: 'SEARCHING_RIDER' },
        include: OFFER_PLACES,
      });
      const stops =
        members.length > 0
          ? stopOrder(order.pickupAddress, [
              { id: order.id, dropoff: order.dropoffAddress, order },
              ...members.map((member) => ({
                id: member.id,
                dropoff: member.dropoffAddress,
                order: member,
              })),
            ])
          : [{ id: order.id, dropoff: order.dropoffAddress, order }];

      await tx.dispatchOffer.update({
        where: { id: offer.id },
        data: { outcome: 'ACCEPTED', respondedAt: now },
      });
      const withdrawn = await tx.dispatchOffer.updateManyAndReturn({
        where: { orderId: order.id, outcome: 'PENDING' },
        data: { outcome: 'WITHDRAWN', respondedAt: now },
      });
      const changes: OrderChange[] = [];
      for (const [index, stop] of stops.entries()) {
        const lead = stop.id === order.id;
        const { change } = await this.transitions.applyIn(
          tx,
          stop.order,
          'ASSIGNED',
          { id: userId, role: 'RIDER' },
          {
            riderId: rider.id,
            note: stops.length > 1 ? 'Tournée acceptée' : 'Proposition acceptée',
            // Les primes annoncées sont celles payées, une seule fois par tournée.
            bonuses: lead
              ? { approachBonus: offer.approachBonus, boostBonus: offer.boostBonus }
              : { approachBonus: 0, boostBonus: 0 },
          },
        );
        if (stops.length > 1) {
          await tx.order.update({
            where: { id: stop.id },
            data: { tourId: offer.id, stopSeq: index + 1 },
          });
        }
        changes.push(change);
      }
      return { changes, withdrawn, leadId: order.id };
    });
    await this.announceClosed(withdrawn);
    for (const change of changes) await this.bus.publish(change);
    const lead = changes.find((change) => change.order.id === leadId) ?? changes[0];
    if (!lead) throw AppError.conflict('OFFER_NO_LONGER_AVAILABLE');
    return lead.order;
  }

  /** Le livreur refuse : la course part aussitôt au suivant s'il n'y a plus d'offre en cours. */
  async decline(offerId: string, userId: string, now = new Date()): Promise<void> {
    const rider = await this.prisma.riderProfile.findUnique({ where: { userId } });
    if (!rider) throw AppError.forbidden();
    const orderId = await this.prisma.$transaction(async (tx) => {
      const found = await tx.dispatchOffer.findUnique({ where: { id: offerId } });
      if (found?.riderId !== rider.id) throw AppError.notFound('OFFER_NOT_FOUND');
      await lockOrder(tx, found.orderId);
      const { count } = await tx.dispatchOffer.updateMany({
        where: { id: offerId, outcome: 'PENDING' },
        data: { outcome: 'DECLINED', respondedAt: now },
      });
      return count === 1 ? found.orderId : null;
    });
    if (orderId) await this.runRound(orderId, now);
  }

  /** Le livreur passe hors ligne : ses offres en attente sont refusées. */
  async declineAllFor(riderId: string, now = new Date()): Promise<void> {
    const pending = await this.prisma.dispatchOffer.findMany({
      where: { riderId, outcome: 'PENDING' },
      include: { rider: { select: { userId: true } } },
    });
    for (const offer of pending) await this.decline(offer.id, offer.rider.userId, now);
  }

  private async closePendingOffers(orderId: string, outcome: DispatchOfferOutcome): Promise<void> {
    const closed = await this.prisma.dispatchOffer.updateManyAndReturn({
      where: { orderId, outcome: 'PENDING' },
      data: { outcome, respondedAt: new Date() },
    });
    await this.announceClosed(closed);
  }

  // --- Attribution manuelle (D3) --------------------------------------------------------------

  /**
   * Le dispatcheur confie la course à un livreur, y compris pour la retirer à un autre
   * (réattribution). Les deux changements de statut sont tracés dans l'historique.
   */
  async assignManually(
    orderId: string,
    riderId: string,
    actorId: string,
    note: string | undefined,
  ): Promise<{ order: Order; previousRiderUserId: string | null }> {
    const rider = await this.prisma.riderProfile.findUnique({
      where: { id: riderId },
      include: { documents: true },
    });
    if (rider?.status !== 'ACTIVE') throw AppError.unprocessable('RIDER_NOT_FOUND');
    // Le dispatcheur peut passer outre le plafond d'espèces ou la charge, jamais une pièce
    // manquante ou expirée (permis, assurance) : le livreur ne doit pas rouler (D4).
    const missing = uncoveredDocuments(
      rider.documents,
      rider.vehicleType,
      ['APPROVED'],
      cameroonDate(new Date()),
    );
    if (missing.length > 0) {
      throw AppError.unprocessable('RIDER_NOT_ELIGIBLE', { reasons: missing.join(', ') });
    }
    // Ni un gros objet sur une moto, ni une course à un livreur dont le SOS n'est pas clos.
    const target = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { packageSize: true, pricingGrid: { select: { vehicleType: true } } },
    });
    // Le dispatcheur peut envoyer un renfort (voiture sur une course moto), pas plus (R12).
    const fits =
      target &&
      vehicleFits(rider.vehicleType, target.pricingGrid.vehicleType, true) &&
      !(target.packageSize === 'BULKY' && ['MOTORBIKE', 'CAR'].includes(rider.vehicleType));
    if (target && !fits) {
      throw AppError.unprocessable('VEHICLE_NOT_SUITABLE');
    }
    const sos = await this.prisma.safetyAlert.count({ where: { riderId, resolvedAt: null } });
    if (sos > 0) {
      throw AppError.unprocessable('RIDER_NOT_ELIGIBLE', {
        reasons: 'alerte de sécurité en cours',
      });
    }
    const actor = { id: actorId, role: 'DISPATCHER' as const };
    const { changes, withdrawn, previousRiderUserId } = await this.prisma.$transaction(
      async (tx) => {
        await lockOrder(tx, orderId);
        let order = await tx.order.findUnique({
          where: { id: orderId },
          include: { rider: { select: { userId: true } } },
        });
        if (!order) throw AppError.notFound('ORDER_NOT_FOUND');
        if (order.riderId === riderId) throw AppError.conflict('ORDER_ALREADY_ASSIGNED_TO_RIDER');
        const changes: OrderChange[] = [];
        const previousRiderUserId = order.rider?.userId ?? null;
        if (order.status === 'CREATED') {
          // Frais Mobile Money pas encore payés : pas de livreur avant le paiement.
          if (!readyForDispatch(order)) throw AppError.conflict('ORDER_AWAITING_PAYMENT');
          // Commande programmée : le dispatch avance son départ.
          const started = await this.transitions.applyIn(tx, order, 'SEARCHING_RIDER', actor, {
            note: 'Départ avancé par le dispatch',
          });
          changes.push(started.change);
          order = { ...started.order, rider: null };
        }
        if (order.status === 'ASSIGNED') {
          const released = await this.transitions.applyIn(tx, order, 'SEARCHING_RIDER', actor, {
            note: note ?? 'Réattribution par le dispatch',
          });
          changes.push(released.change);
          order = { ...released.order, rider: null };
        }
        const withdrawn = await tx.dispatchOffer.updateManyAndReturn({
          where: { orderId, outcome: 'PENDING' },
          data: { outcome: 'WITHDRAWN', respondedAt: new Date() },
        });
        const assigned = await this.transitions.applyIn(tx, order, 'ASSIGNED', actor, {
          riderId,
          note,
          bonuses: await this.manualBonuses(tx, order.pickupAddressId, riderId),
        });
        changes.push(assigned.change);
        return { changes, withdrawn, previousRiderUserId };
      },
    );
    await this.announceClosed(withdrawn);
    // Seul le dernier changement compte pour les abonnés : l'attribution.
    const last = changes.at(-1) as OrderChange;
    await this.bus.publish(last);
    if (previousRiderUserId) {
      this.realtime.toUser(previousRiderUserId, 'order.status', {
        orderId,
        reference: last.order.reference,
        status: 'REASSIGNED',
        at: new Date().toISOString(),
      });
      await this.notifications.toUser(previousRiderUserId, {
        template: 'RIDER_ORDER_REASSIGNED',
        params: { reference: last.order.reference },
        data: { type: 'order.reassigned', orderId },
        orderId,
      });
    }
    return { order: last.order, previousRiderUserId };
  }

  private async cityOf(tx: Prisma.TransactionClient, addressId: string): Promise<string> {
    const address = await tx.address.findUniqueOrThrow({
      where: { id: addressId },
      select: { city: true },
    });
    return address.city;
  }

  /** Attribution par le dispatch : mêmes primes qu'une proposition, depuis la position connue. */
  private async manualBonuses(
    tx: Prisma.TransactionClient,
    pickupAddressId: string,
    riderId: string,
  ): Promise<{ approachBonus: number; boostBonus: number }> {
    const pickup = await tx.address.findUniqueOrThrow({
      where: { id: pickupAddressId },
      select: { city: true, latitude: true, longitude: true },
    });
    const position = await this.presence.position(riderId);
    const approachMeters = position ? Math.round(haversineMeters(position, pickup)) : null;
    return this.pricingSettings.offerBonuses(pickup.city, approachMeters, new Date(), tx);
  }

  /** Livreurs proches du point d'enlèvement, éligibles ou non, pour le dispatcheur (D3). */
  async candidatesFor(orderId: string): Promise<z.output<typeof CandidateDto>[]> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { pickupAddress: true },
    });
    if (!order) throw AppError.notFound('ORDER_NOT_FOUND');
    const maxRadius = Math.max(...this.radii);
    const nearby = await this.presence.nearby(
      order.pickupAddress.latitude,
      order.pickupAddress.longitude,
      maxRadius,
      50,
    );
    const snapshots = await this.snapshots(this.prisma, nearby);
    const riders = await this.prisma.riderProfile.findMany({
      where: { id: { in: snapshots.map((s) => s.riderId) } },
      include: { user: { select: { fullName: true, phone: true } } },
    });
    const byId = new Map(riders.map((rider) => [rider.id, rider]));
    const positions = await this.presence.positions(snapshots.map((s) => s.riderId));
    const needs: CourseNeeds = {
      cash: cashCarried(order),
      packageSize: order.packageSize,
      vehicle: await wantedVehicle(this.prisma, order.pricingGridId),
      // Le dispatcheur voit aussi les renforts (voiture sur une course moto).
      backup: true,
      declaredValue: order.declaredValue,
      agencyId: order.agencyId,
      agencyCash: agencyFeeCash(order),
    };
    return snapshots
      .sort((a, b) => a.score - b.score)
      .map((snapshot) => {
        const rider = byId.get(snapshot.riderId);
        const position = positions.get(snapshot.riderId);
        const reasons: Ineligibility[] = ineligibilities(snapshot, needs, this.valueRules);
        return {
          riderId: snapshot.riderId,
          name: rider?.user.fullName ?? null,
          phone: rider?.user.phone ?? '',
          vehicleType: rider?.vehicleType ?? 'MOTORBIKE',
          distanceMeters: snapshot.distanceMeters,
          score: snapshot.score,
          activeOrders: snapshot.activeOrders,
          rating: snapshot.ratingCount > 0 ? snapshot.ratingSum / snapshot.ratingCount : null,
          ineligibleBecause: reasons,
          position: position
            ? {
                latitude: position.latitude,
                longitude: position.longitude,
                at: position.at.toISOString(),
              }
            : null,
        };
      });
  }

  // --- Balayage et alertes ------------------------------------------------------------------

  @Cron('*/15 * * * * *', { name: 'dispatch-sweep' })
  async scheduledSweep(): Promise<void> {
    if (!this.env.JOBS_ENABLED) return;
    await this.sweep();
  }

  /**
   * Rattrapage périodique : commandes programmées arrivées à leur créneau, recherches
   * sans offre en cours (panne, file indisponible), offres échues, alertes au dispatch.
   */
  async sweep(now = new Date()): Promise<{ started: number; advanced: number }> {
    await this.presence.purgeStale();

    const due = await this.prisma.order.findMany({
      where: { status: 'CREATED', scheduledFor: { lte: addMinutes(now, SCHEDULED_LEAD_MINUTES) } },
      take: 200,
    });
    let started = 0;
    for (const order of due.filter(readyForDispatch)) {
      try {
        await this.transitions.apply(order.id, 'SEARCHING_RIDER', { id: null, role: 'SYSTEM' });
        started += 1;
      } catch (error) {
        if (!(error instanceof AppError)) throw error; // Déjà lancée par une autre instance.
      }
    }

    const searching = await this.prisma.order.findMany({
      where: {
        status: 'SEARCHING_RIDER',
        offers: { none: { outcome: 'PENDING', expiresAt: { gt: now } } },
      },
      select: { id: true },
      orderBy: { searchingSince: 'asc' },
      take: 500,
    });
    for (const { id } of searching) {
      try {
        await this.runRound(id, now);
      } catch (error) {
        this.logger.error(`Tour d'attribution en échec (${id})`, error);
      }
    }
    return { started, advanced: searching.length };
  }

  /** Alerte unique au dispatch quand une course attend un livreur depuis trop longtemps (D2). */
  private async alertIfLate(order: Order, now: Date): Promise<void> {
    if (!order.searchingSince) return;
    const waitedMs = now.getTime() - order.searchingSince.getTime();
    if (waitedMs < this.env.DISPATCH_ALERT_AFTER_SECONDS * 1000) return;
    const { count } = await this.prisma.order.updateMany({
      where: { id: order.id, status: 'SEARCHING_RIDER', dispatchAlertedAt: null },
      data: { dispatchAlertedAt: now },
    });
    if (count !== 1) return;
    const minutes = Math.floor(waitedMs / 60_000);
    this.realtime.toOps('ops.dispatch-alert', {
      orderId: order.id,
      reference: order.reference,
      searchingSince: order.searchingSince.toISOString(),
      waitedSeconds: Math.floor(waitedMs / 1000),
    });
    await this.notifications.toOps('OPS_DISPATCH_ALERT', {
      reference: order.reference,
      minutes: String(minutes),
    });
  }

  // --- Annonces -----------------------------------------------------------------------------

  private async announceOffer(
    order: OrderWithPlaces,
    offer: DispatchOffer,
    userId: string,
    members: OrderWithPlaces[] = [],
  ): Promise<void> {
    const dto = toOfferDto(order, offer, members);
    this.realtime.toUser(userId, 'offer.new', dto);
    await this.notifications
      .toUser(userId, {
        template: 'OFFER_NEW',
        params: {
          pickup: dto.pickup.neighborhood ?? dto.pickup.landmark,
          dropoff: dto.dropoff.neighborhood ?? dto.dropoff.city,
          earning: dto.riderEarning,
        },
        data: { type: 'offer.new', offerId: offer.id, orderId: order.id, expiresAt: dto.expiresAt },
        orderId: order.id,
        urgent: true,
        ttlSeconds: Math.ceil(this.env.DISPATCH_OFFER_TIMEOUT_SECONDS),
      })
      .catch((error: unknown) => {
        this.logger.warn(`Push de proposition non envoyé : ${String(error)}`);
      });
  }

  private async announceClosed(offers: DispatchOffer[]): Promise<void> {
    if (offers.length === 0) return;
    const riders = await this.prisma.riderProfile.findMany({
      where: { id: { in: offers.map((offer) => offer.riderId) } },
      select: { id: true, userId: true },
    });
    const userOf = new Map(riders.map((rider) => [rider.id, rider.userId]));
    for (const offer of offers) {
      const userId = userOf.get(offer.riderId);
      if (!userId) continue;
      this.realtime.toUser(userId, 'offer.closed', {
        offerId: offer.id,
        orderId: offer.orderId,
        outcome: offer.outcome,
      });
    }
  }
}

/** Livreurs qui ont rendu la course (attribuée à la main ou acceptée), à ne plus solliciter. */
async function releasedBy(tx: Prisma.TransactionClient, orderId: string): Promise<string[]> {
  const events = await tx.orderEvent.findMany({
    where: { orderId, fromStatus: 'ASSIGNED', toStatus: 'SEARCHING_RIDER', actorRole: 'RIDER' },
    select: { actorId: true },
  });
  const userIds = events.flatMap((event) => (event.actorId ? [event.actorId] : []));
  if (userIds.length === 0) return [];
  const riders = await tx.riderProfile.findMany({
    where: { userId: { in: userIds } },
    select: { id: true },
  });
  return riders.map((rider) => rider.id);
}

/** Verrou transactionnel propre à une commande : les tours d'attribution s'exécutent un à un. */
async function lockOrder(tx: Prisma.TransactionClient, orderId: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`dispatch:${orderId}`}, 0))`;
}

/** Durée estimée d'une course en moto en ville : 20 km/h de moyenne, arrondie à la minute. */
export function estimatedMinutes(distanceMeters: number): number {
  return Math.max(5, Math.round(distanceMeters / ((20 * 1000) / 60)));
}

export function toOfferDto(
  order: OrderWithPlaces,
  offer: DispatchOffer,
  members: OrderWithPlaces[] = [],
): z.output<typeof OfferDto> {
  const place = (address: OrderWithPlaces['pickupAddress']) => ({
    landmark: address.landmark,
    neighborhood: address.neighborhood?.name ?? null,
    latitude: address.latitude,
    longitude: address.longitude,
  });
  // Deux décimales : environ 1,1 km, assez pour juger la course, pas pour trouver la porte.
  const approximate = (value: number): number => Math.round(value * 100) / 100;
  const parcels = [order, ...members];
  const stops = stopOrder(
    order.pickupAddress,
    parcels.map((parcel) => ({ id: parcel.id, dropoff: parcel.dropoffAddress, parcel })),
  );
  const tourDistance =
    members.length === 0 ? order.distanceMeters : tourMeters(order.pickupAddress, stops);
  return {
    id: offer.id,
    orderId: order.id,
    reference: order.reference,
    expiresAt: offer.expiresAt.toISOString(),
    approachMeters: offer.approachMeters,
    // Nom de la boutique d'un commerçant ; jamais le nom d'un particulier avant acceptation.
    pickup: { ...place(order.pickupAddress), shopName: order.merchant?.shopName ?? null },
    dropoff: {
      city: order.dropoffAddress.city,
      neighborhood: order.dropoffAddress.neighborhood?.name ?? null,
      latitude: approximate(order.dropoffAddress.latitude),
      longitude: approximate(order.dropoffAddress.longitude),
    },
    distanceMeters: tourDistance,
    estimatedMinutes: estimatedMinutes(tourDistance),
    // Gain annoncé : la part du livreur sur chaque colis, plus les primes payées par Tara (H4),
    // une seule fois pour une tournée.
    riderEarning:
      parcels.reduce((sum, parcel) => sum + parcel.riderEarning, 0) +
      offer.approachBonus +
      offer.boostBonus,
    approachBonus: offer.approachBonus,
    boostBonus: offer.boostBonus,
    codAmount: parcels.reduce((sum, parcel) => sum + parcel.codAmount, 0),
    cashFee: parcels.reduce(
      (sum, parcel) => sum + (parcel.feePaymentMethod === 'CASH' ? parcel.totalPrice : 0),
      0,
    ),
    // Tournée (2c) : chaque colis dans l'ordre des arrêts ; vide pour une course seule.
    tourParcels:
      members.length === 0
        ? []
        : stops.map(({ parcel }) => ({
            orderId: parcel.id,
            batchNumber: parcel.batchNumber,
            packageSize: parcel.packageSize,
            packageContents: parcel.packageContents,
            neighborhood: parcel.dropoffAddress.neighborhood?.name ?? null,
            riderEarning: parcel.riderEarning,
            codAmount: parcel.codAmount,
          })),
    packageSize: order.packageSize,
    packageContents: order.packageContents,
    isFragile: order.isFragile,
    loadingHelp: order.loadingHelp,
    isExpress: order.isExpress,
  };
}
