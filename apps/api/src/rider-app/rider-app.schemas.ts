import { DeviceProofFields } from '../device-integrity/device-integrity.schemas.js';
import { z } from 'zod';
import { PageQuery } from '../common/pagination.js';
import { AddressDto, Latitude, Longitude } from '../geo/geo.schemas.js';
import {
  FailureDecisionEnum,
  FailureReasonEnum,
  OrderStatusEnum,
  PackageContentsEnum,
  RatingDto,
} from '../orders/orders.schemas.js';
import { PackageSizeEnum } from '../pricing/pricing.schemas.js';

const Code4 = z.string().regex(/^\d{4}$/, 'quatre chiffres attendus');
const MediaKey = z.string().min(1).max(200);

/**
 * Champs communs aux actions du livreur. Hors réseau, l'app les met en file avec l'heure
 * et la position du moment, et un identifiant unique : renvoyer la même action au retour
 * du réseau ne la refait pas (E7).
 */
const ActionContext = {
  latitude: Latitude,
  longitude: Longitude,
  /** Heure de l'action sur le téléphone, si elle a été faite hors ligne. */
  occurredAt: z.iso.datetime().optional(),
  /** Identifiant unique de l'action généré par l'app (UUID conseillé). */
  clientEventId: z
    .string()
    .regex(/^[A-Za-z0-9_-]{8,100}$/)
    .optional(),
};

export const PositionBody = z.object({
  latitude: Latitude,
  longitude: Longitude,
  /** Cap en degrés, vitesse en m/s, précision en mètres. */
  heading: z.number().min(0).max(360).optional(),
  speed: z.number().min(0).max(100).optional(),
  accuracy: z.number().min(0).max(10_000).optional(),
  recordedAt: z.iso.datetime().optional(),
  /** Position simulée signalée par le téléphone (application de fausse position). */
  mocked: z.boolean().optional(),
});

/** En ligne : preuve du téléphone jointe quand le contrôle est en service (L10). */
export const PresenceBody = PositionBody.extend({ online: z.boolean(), ...DeviceProofFields });

export const PresenceDto = z
  .object({
    online: z.boolean(),
    /**
     * Raisons qui empêchent de recevoir des courses, vide sinon : `TERMS` (conditions à
     * signer), `VEHICLE` (marque ou couleur à donner), `CASH_OVERDUE`, `STATUS_*`,
     * `DOCUMENT_*` (pièce manquante ou expirée).
     */
    blockers: z.array(z.string()),
  })
  .meta({ id: 'RiderPresence' });

export const PickupBody = z.object({
  pickupCode: Code4,
  photoKey: MediaKey,
  ...ActionContext,
});

export const PositionActionBody = z.object({ ...ActionContext });

export const DeliverBody = z.object({
  /** Code donné par le destinataire : obligatoire, il n'y a pas de remise sans code (R3). */
  deliveryCode: Code4,
  photoKey: MediaKey,
  ...ActionContext,
});

export const CallLogEntry = z.object({
  to: z.enum(['RECIPIENT', 'SENDER']),
  at: z.iso.datetime(),
  durationSeconds: z.int().min(0).max(3_600),
});

/** Pourquoi le livreur refuse le colis à l'enlèvement (il ne correspond pas à la commande). */
export const ParcelRefusalReasonEnum = z
  .enum(['TOO_BIG', 'TOO_HEAVY', 'NOT_AS_DECLARED', 'FORBIDDEN_ITEM'])
  .meta({ id: 'ParcelRefusalReason' });

export const RefuseParcelBody = z.object({
  reason: ParcelRefusalReasonEnum,
  note: z.string().trim().max(300).optional(),
  /** Photo du colis, preuve pour l'expéditeur et le support. */
  photoKey: MediaKey,
  ...ActionContext,
});

/**
 * Enlèvement d'une tournée (2c) : les colis cochés, un seul code d'enlèvement (celui de
 * l'envoi) et une seule photo pour tous.
 */
export const TourPickupBody = z.object({
  orderIds: z.array(z.uuid()).min(1).max(20),
  pickupCode: Code4,
  photoKey: MediaKey,
  ...ActionContext,
});

/** Expéditeur absent (D) : après l'attente maximale, sur place, avec les appels passés. */
export const SenderAbsentBody = z.object({
  callLog: z.array(CallLogEntry).max(20).default([]),
  ...ActionContext,
});

export const FailBody = z.object({
  reason: FailureReasonEnum,
  note: z.string().trim().max(300).optional(),
  photoKey: MediaKey,
  /**
   * Appels passés depuis l'app avant de déclarer l'échec (E6). Exigés selon le motif :
   * absent, injoignable, adresse introuvable : FAILURE_MIN_CALLS appels au destinataire
   * étalés sur FAILURE_CALL_SPACING_MINUTES ; autre motif : un appel ; colis ou paiement
   * refusé : aucun (le client est sur place).
   */
  callLog: z.array(CallLogEntry).max(20).default([]),
  ...ActionContext,
});

export const ReturnBody = z.object({
  /** Code de l'expéditeur, celui donné à l'enlèvement. */
  senderCode: Code4,
  photoKey: MediaKey.optional(),
  ...ActionContext,
});

/** Retour non payé : dépôt du colis au bureau Tara, avec la photo du colis déposé. */
export const OfficeDropBody = z.object({
  photoKey: MediaKey,
  ...ActionContext,
});

/** Bureau Tara où sont gardés les colis dont le retour n'est pas payé. */
export const OfficeDto = z
  .object({
    address: z.string(),
    /** Jours et heures d'ouverture, en français et en anglais. */
    hours: z.string(),
    hoursEn: z.string(),
    latitude: z.number(),
    longitude: z.number(),
  })
  .meta({ id: 'Office' });

export const ReleaseBody = z.object({ reason: z.string().trim().min(3).max(300) });

export const SafetyAlertBody = z.object({
  latitude: Latitude,
  longitude: Longitude,
  /** Précision de la position, en mètres. */
  accuracy: z.number().min(0).max(10_000).optional(),
  orderId: z.uuid().optional(),
  note: z.string().trim().max(300).optional(),
  /** Identifiant généré par l'app : l'alerte renvoyée au retour du réseau n'est pas doublée. */
  clientEventId: ActionContext.clientEventId,
});

/** Position actuelle du livreur, d'où part l'itinéraire. */
export const RouteQuery = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
});

/** Itinéraire vers la prochaine étape de la course (E2), à dessiner sur la carte. */
export const RiderRouteDto = z
  .object({
    /** Étape visée : le vendeur (enlèvement ou retour) ou le destinataire. */
    stop: z.enum(['PICKUP', 'DROPOFF', 'OFFICE']),
    meters: z.int(),
    seconds: z.int().nullable(),
    /** « osrm » : tracé routier ; « estimate » : ligne droite, distance estimée. */
    source: z.enum(['osrm', 'estimate']),
    /** Tracé en paires [longitude, latitude] (ordre GeoJSON). */
    path: z.array(z.tuple([z.number(), z.number()])).min(2),
  })
  .meta({ id: 'RiderRoute' });

export const RiderOrdersQuery = PageQuery.extend({
  scope: z.enum(['active', 'history']).default('active'),
});

const Party = z.object({ name: z.string().nullable(), phone: z.string().nullable() });

/** Course vue par le livreur (E2) : contacts visibles seulement tant qu'elle est en cours. */
export const RiderOrderDto = z
  .object({
    id: z.uuid(),
    reference: z.string(),
    status: OrderStatusEnum,
    /** Numéro écrit sur le colis quand l'expéditeur en envoie plusieurs (null sinon). */
    batchNumber: z.int().nullable(),
    packageSize: PackageSizeEnum,
    /** Nature du contenu (C1) et précision de l'expéditeur. */
    packageContents: PackageContentsEnum.nullable(),
    packageDescription: z.string().nullable(),
    isFragile: z.boolean(),
    /** Gros objet : venir à deux, aide au chargement demandée. */
    loadingHelp: z.boolean(),
    /** Photo du colis jointe par l'expéditeur (GET /rider/orders/{id}/parcel-photo). */
    hasParcelPhoto: z.boolean(),
    /** Objets interdits que l'analyse de cette photo a cru voir : à vérifier à l'enlèvement. */
    parcelWarning: z.string().nullable(),
    isExpress: z.boolean(),
    instructions: z.string().nullable(),
    pickup: AddressDto,
    dropoff: AddressDto,
    sender: Party,
    recipient: Party,
    /** Gain total du livreur : sa part plus les primes payées par Tara, figées à l'acceptation. */
    riderEarning: z.int(),
    /** Dont prime d'approche (vendeur éloigné) et prime de renfort (pluie, heures de pointe). */
    approachBonus: z.int(),
    boostBonus: z.int(),
    /** Espèces à encaisser à l'enlèvement (frais payés par l'expéditeur en espèces). */
    collectAtPickup: z.int(),
    /** Espèces ou Mobile Money à encaisser à la livraison (frais du destinataire + COD). */
    collectAtDelivery: z.int(),
    /** Liens d'itinéraire vers la prochaine étape (E2). */
    navigation: z.object({ googleMaps: z.url(), waze: z.url() }).nullable(),
    failureDecision: FailureDecisionEnum.nullable(),
    /** Dernier échec de livraison : motif et heure (E6). */
    failureReason: FailureReasonEnum.nullable(),
    failedAt: z.iso.datetime().nullable(),
    /** Échec sans décision de l'expéditeur : heure du retour automatique. */
    failureDecisionDueAt: z.iso.datetime().nullable(),
    /** Retour non payé (OFFICE) : déposer le colis à ce bureau, pas chez l'expéditeur. */
    office: OfficeDto.nullable(),
    /**
     * Ancienne remise sans code déclarée avant la R3, en attente de la validation du support.
     * Plus aucune n'est créée ; l'app livreur propose la remise avec le code à la place.
     */
    awaitingSupportValidation: z.boolean(),
    /** Arrivée signalée chez le destinataire pour cette tentative (R3), null sinon. */
    arrivedDropoffAt: z.iso.datetime().nullable(),
    /**
     * Heure à partir de laquelle « Livraison impossible » (client absent ou injoignable,
     * adresse introuvable, autre motif) est permis : arrivée + 10 minutes (R3).
     */
    failureAllowedAt: z.iso.datetime().nullable(),
    /** Renvois du code au destinataire encore possibles (3 par course, page de suivi comprise). */
    deliveryCodeResendsLeft: z.int(),
    assignedAt: z.iso.datetime().nullable(),
    /** Arrivée signalée au point d'enlèvement : l'attente payante compte depuis là (D). */
    arrivedPickupAt: z.iso.datetime().nullable(),
    /** Tournée (2c) : colis confiés ensemble, et rang de ce client parmi les arrêts. */
    tourId: z.uuid().nullable(),
    stopSeq: z.int().nullable(),
    pickedUpAt: z.iso.datetime().nullable(),
    deliveredAt: z.iso.datetime().nullable(),
    /** Fin de la course : livrée, rendue à l'expéditeur ou annulée (historique, E9). */
    completedAt: z.iso.datetime().nullable(),
    /** Argent encaissé auprès du destinataire, et comment (historique, E9). */
    collected: z.object({ amount: z.int(), method: z.enum(['CASH', 'MOBILE_MONEY']) }).nullable(),
    /** Note donnée à l'expéditeur par le livreur (F4), null tant qu'il n'a pas noté. */
    rating: RatingDto.nullable(),
  })
  .meta({ id: 'RiderOrder' });

export const EarningsQuery = z.object({ period: z.enum(['day', 'week', 'month']).default('day') });

export const EarningsDto = z
  .object({
    period: z.enum(['day', 'week', 'month']),
    from: z.iso.datetime(),
    to: z.iso.datetime(),
    delivered: z.int(),
    failed: z.int(),
    returned: z.int(),
    /** Gains des courses terminées sur la période, en FCFA. */
    earnings: z.int(),
    /** Espèces encaissées sur la période (à déposer). */
    cashCollected: z.int(),
    /** Temps passé en ligne sur la période, en secondes. */
    onlineSeconds: z.int(),
    /**
     * Histogramme : tranches de 2 h de 6 h à 22 h (jour), jours du lundi au dimanche
     * (semaine), semaines du mois à partir du 1er, 8, 15, 22 et 29 (mois). L'app
     * affiche les libellés dans la langue du livreur.
     */
    bucket: z.enum(['two_hours', 'day', 'week']),
    series: z.array(z.object({ start: z.iso.datetime(), earnings: z.int(), delivered: z.int() })),
  })
  .meta({ id: 'RiderEarnings' });

export const SafetyAlertDto = z
  .object({
    id: z.uuid(),
    riderId: z.uuid(),
    riderName: z.string().nullable(),
    riderPhone: z.string(),
    /** Immatriculation de la moto, à donner à la police. */
    riderPlate: z.string().nullable(),
    orderId: z.uuid().nullable(),
    latitude: z.number(),
    longitude: z.number(),
    accuracy: z.number().nullable(),
    /** Quartier où se trouve le livreur, s'il est connu. */
    neighborhood: z.string().nullable(),
    note: z.string().nullable(),
    createdAt: z.iso.datetime(),
    /** Prise en charge par un agent Tara. */
    acknowledgedAt: z.iso.datetime().nullable(),
    /** Police appelée par l'agent Tara (livreur injoignable ou danger confirmé). */
    policeCalledAt: z.iso.datetime().nullable(),
    resolvedAt: z.iso.datetime().nullable(),
    /** Annulée par le livreur : l'équipe le rappelle avant de clore. */
    cancelledAt: z.iso.datetime().nullable(),
    resolution: z.string().nullable(),
  })
  .meta({ id: 'SafetyAlert' });

export const SafetyAlertListQuery = z.object({ status: z.enum(['open', 'all']).default('open') });
export const ResolveAlertBody = z.object({ resolution: z.string().trim().min(3).max(500) });
export const PoliceCalledBody = z.object({
  /** Ce qui a été dit à la police, numéro d'intervention s'il est donné. */
  note: z.string().trim().min(3).max(500),
});
export const ValidateDeliveryBody = z.object({ note: z.string().trim().min(3).max(300) });
export const FailureDecisionBody = z.object({ decision: z.enum(['RETRY', 'RETURN']) });
/** Le support peut aussi envoyer directement le colis au bureau Tara. */
export const SupportFailureDecisionBody = z.object({ decision: FailureDecisionEnum });

/** Réglages de l'app livreur venant du serveur : rien de propre au pays n'est codé dans l'app. */
export const RiderConfigDto = z
  .object({
    country: z.object({
      code: z.string().length(2),
      dialCode: z.string(),
      currency: z.string(),
    }),
    safetyHotline: z.string(),
    supportPhone: z.string().nullable(),
    /** Échec de livraison (E6) : appels exigés et délai de décision de l'expéditeur. */
    failurePolicy: z.object({
      minCalls: z.int(),
      callSpacingMinutes: z.number(),
      decisionTimeoutMinutes: z.number(),
    }),
    /** Numéros d'urgence du pays, composés depuis l'écran d'alerte. */
    emergencyNumbers: z.object({ police: z.string(), fire: z.string(), medical: z.string() }),
    mobileMoneyOperators: z.array(z.object({ code: z.string(), name: z.string() })),
    offerTimeoutSeconds: z.number(),
    /** Sans signe du téléphone pendant ce délai, une course pas encore enlevée est retirée. */
    silentWithdrawSeconds: z.int(),
    /** Frais Mobile Money payés par le client en plus du montant encaissé, en points de base. */
    mobileMoneyFeeBps: z.int(),
    /** Attente au point d'enlèvement : minutes gratuites, puis montant par tranche (D). */
    waiting: z.object({
      freeMinutes: z.int(),
      stepMinutes: z.int(),
      feePerStep: z.int(),
      riderPercent: z.int(),
      /** Plafond des frais d'attente : l'attente n'est comptée que jusqu'à `maxMinutes`. */
      maxFee: z.int(),
      maxMinutes: z.int(),
      /** Expéditeur absent après `maxMinutes` : ce qu'il paie, et la part du livreur. */
      absentFee: z.int(),
      absentRiderPart: z.int(),
    }),
  })
  .meta({ id: 'RiderConfig' });
