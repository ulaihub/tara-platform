import { z } from 'zod';
import { CameroonMobile } from '../common/phone.js';
import { PageQuery } from '../common/pagination.js';
import { MobileMoneyPayer, PayoutDto } from '../finance/finance.schemas.js';
import { PinCode } from '../pin/pin.schemas.js';

/** En attente, démarrage encadré (niveau 1), vérifiée (niveau 2), suspendue (H11-1b). */
export const AgencyStatusEnum = z
  .enum(['PENDING', 'STARTER', 'VERIFIED', 'SUSPENDED'])
  .meta({ id: 'AgencyStatus' });

export const AgencyDocumentTypeEnum = z
  .enum([
    'MANAGER_ID',
    'LOCATION_PLAN',
    'PARTNERSHIP_CONTRACT',
    'RIDER_LIST',
    'RCCM',
    'NIU',
    'TAX_COMPLIANCE',
    'BUSINESS_LICENSE',
    'OFFICE_PROOF',
    'BANK_DETAILS',
    'MERCHANT_MOBILE_MONEY',
  ])
  .meta({ id: 'AgencyDocumentType' });

/** Nom de l'agence : espaces resserrés, 2 à 80 caractères. */
const AgencyName = z
  .string()
  .transform((text) => text.replace(/\s+/g, ' ').trim())
  .pipe(z.string().min(2).max(80));

/** Texte court facultatif : espaces resserrés ; vide = non renseigné. */
const OptionalText = (max: number) =>
  z
    .string()
    .transform((text) => text.replace(/\s+/g, ' ').trim())
    .pipe(z.string().max(max))
    .transform((text) => (text === '' ? null : text));

/** Part de Tara en points de base (2000 = 20 %), de 0 à 100 %. */
const TaraShareBps = z.int().min(0).max(10_000);

export const CreateAgencyBody = z.object({
  name: AgencyName,
  /** 20 % si non donné (décision du 09/12). */
  taraShareBps: TaraShareBps.default(2000),
  /** Responsable : alertes de solde par SMS (H11-2) et accès à l'espace agence (H11-4). */
  managerName: AgencyName,
  managerPhone: CameroonMobile,
  /** Service client de l'agence, montré aux destinataires (avec son accord). */
  customerPhone: CameroonMobile.nullable().optional(),
  rccm: OptionalText(40).optional(),
  niu: OptionalText(40).optional(),
  /** Adresse ou quartier du bureau. */
  address: OptionalText(160).optional(),
});

export const UpdateAgencyBody = z
  .object({
    name: AgencyName.optional(),
    taraShareBps: TaraShareBps.optional(),
    /** Suspension seulement : les niveaux se donnent par POST /admin/agencies/{id}/level. */
    status: z.literal('SUSPENDED').optional(),
    managerName: AgencyName.optional(),
    managerPhone: CameroonMobile.optional(),
    customerPhone: CameroonMobile.nullable().optional(),
    rccm: OptionalText(40).optional(),
    niu: OptionalText(40).optional(),
    address: OptionalText(160).optional(),
  })
  .refine((body) => Object.keys(body).length > 0, { message: 'Rien à changer' });

export const AgencyDto = z
  .object({
    id: z.uuid(),
    name: z.string(),
    code: z.string(),
    taraShareBps: z.int(),
    status: AgencyStatusEnum,
    managerName: z.string(),
    managerPhone: z.string(),
    /** Numéro public du service client ; null : le support Tara est montré. */
    customerPhone: z.string().nullable(),
    rccm: z.string().nullable(),
    niu: z.string().nullable(),
    address: z.string().nullable(),
    /** Livreurs et boutiques rattachés. */
    riders: z.int(),
    merchants: z.int(),
    selfRegistered: z.boolean(),
    starterAt: z.iso.datetime().nullable(),
    /** Date limite du RCCM et du NIU au niveau 1 (null : pas de délai en cours). */
    papersDueAt: z.iso.datetime().nullable(),
    /** Mode restreint : délai dépassé, plus d'ajout de livreurs ni de boutiques, retraits gelés. */
    restricted: z.boolean(),
    /** Pièces en attente de vérification. */
    pendingDocuments: z.int(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'Agency' });

export const AgencyDocumentDto = z
  .object({
    id: z.uuid(),
    type: AgencyDocumentTypeEnum,
    label: z.string(),
    status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED']),
    expiresOn: z.iso.date().nullable(),
    /** Déposée par l'équipe à la place de l'agence (nom), sinon null. */
    uploadedBy: z.string().nullable(),
    reviewedBy: z.string().nullable(),
    reviewedAt: z.iso.datetime().nullable(),
    rejectionReason: z.string().nullable(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'AgencyDocument' });

/** Exigence d'un niveau : l'un des types suffit. */
export const AgencyRequirementDto = z
  .object({
    types: z.array(AgencyDocumentTypeEnum),
    label: z.string(),
    level: z.union([z.literal(1), z.literal(2)]),
    met: z.boolean(),
  })
  .meta({ id: 'AgencyRequirement' });

export const AgencyDetailDto = AgencyDto.extend({
  documents: z.array(AgencyDocumentDto),
  requirements: z.array(AgencyRequirementDto),
  extendedAt: z.iso.datetime().nullable(),
  extensionReason: z.string().nullable(),
  verifiedAt: z.iso.datetime().nullable(),
  levelChangedAt: z.iso.datetime().nullable(),
  levelChangedBy: z.string().nullable(),
}).meta({ id: 'AgencyDetail' });

/** Passage de niveau par un administrateur. */
export const SetAgencyLevelBody = z.object({ level: z.enum(['STARTER', 'VERIFIED']) });

/** Prolongation unique de 30 jours, avec motif. */
export const ExtendAgencyBody = z.object({
  reason: z
    .string()
    .transform((text) => text.replace(/\s+/g, ' ').trim())
    .pipe(z.string().min(3).max(300)),
});

export const ReviewAgencyDocumentBody = z
  .object({
    decision: z.enum(['APPROVED', 'REJECTED']),
    rejectionReason: z
      .string()
      .transform((text) => text.replace(/\s+/g, ' ').trim())
      .pipe(z.string().max(300))
      .optional(),
    expiresOn: z.iso.date().optional(),
  })
  .refine((body) => body.decision === 'APPROVED' || (body.rejectionReason ?? '').length >= 3, {
    message: 'Motif obligatoire pour un refus',
    path: ['rejectionReason'],
  });

/** Champs du formulaire d'envoi d'une pièce (le fichier est à part, champ « file »). */
export const UploadAgencyDocumentBody = z.object({
  type: AgencyDocumentTypeEnum,
  expiresOn: z.iso.date().optional(),
});

/** Limites du démarrage encadré (niveau 1), modifiables par l'administrateur. */
export const AgencySettingsDto = z
  .object({
    starterMaxRiders: z.int().min(0).max(1000),
    starterMaxMerchants: z.int().min(0).max(1000),
    /** F CFA par jour, tous livreurs de l'agence (appliqué avec H11-3). */
    starterDailyCashLimit: z.int().min(0).max(100_000_000),
    /** Retraits de l'agence par semaine au niveau 1 (H11-2). */
    starterWithdrawalsPerWeek: z.int().min(0).max(7),
    /** Frais de SMS payés par l'agence sur chaque course (H11-2, 50 F au départ). */
    smsFeePerOrder: z.int().min(0).max(1000),
  })
  .meta({ id: 'AgencySettings' });

export const UpdateAgencySettingsBody = AgencySettingsDto.partial().refine(
  (body) => Object.keys(body).length > 0,
  { message: 'Rien à changer' },
);

// --- Page « Devenir agence partenaire » (publique, H11-1b) ---------------------------

export const PortalCodeBody = z.object({ phone: CameroonMobile });

export const PortalSessionBody = z.object({
  challengeId: z.uuid(),
  code: z.string().regex(/^\d{6}$/),
});

export const PortalSessionDto = z
  .object({ token: z.string(), expiresAt: z.iso.datetime() })
  .meta({ id: 'AgencyPortalSession' });

export const PortalRegisterBody = z.object({
  name: AgencyName,
  managerName: AgencyName,
  address: OptionalText(160).pipe(z.string().min(3, 'Adresse obligatoire')),
  rccm: OptionalText(40).optional(),
  niu: OptionalText(40).optional(),
  /** Case « J'ai lu l'information sur mes données » cochée. */
  acceptedNotice: z.literal(true),
});

/** Ce que voit le responsable : jamais le nom de l'équipe ni les autres agences. */
export const PortalAgencyDto = z
  .object({
    phone: z.string(),
    agency: z
      .object({
        name: z.string(),
        status: AgencyStatusEnum,
        /** Donné seulement une fois le niveau 1 validé. */
        code: z.string().nullable(),
        papersDueAt: z.iso.datetime().nullable(),
        restricted: z.boolean(),
        documents: z.array(
          AgencyDocumentDto.pick({
            id: true,
            type: true,
            label: true,
            status: true,
            expiresOn: true,
            rejectionReason: true,
            createdAt: true,
          }),
        ),
        requirements: z.array(AgencyRequirementDto),
        /** Attestation « je vérifie les pièces de mes livreurs » (H11-4), datée. */
        ridersAttestedAt: z.iso.datetime().nullable(),
        /** Numéro montré aux destinataires ; null : support Tara. */
        customerPhone: z.string().nullable(),
      })
      .nullable(),
  })
  .meta({ id: 'AgencyPortal' });

/**
 * Où en est un livreur de l'agence (H11-4) : TO_CONFIRM, l'agence doit le reconnaître ;
 * WAITING_TARA, reconnu, Tara vérifie ; ACTIVE, validé ; SUSPENDED ; REJECTED, refusé par Tara.
 */
export const AgencyRiderStateEnum = z
  .enum(['TO_CONFIRM', 'WAITING_TARA', 'ACTIVE', 'SUSPENDED', 'REJECTED'])
  .meta({ id: 'AgencyRiderState' });

/** Livreur vu par son agence : le minimum (accord du 10/12), jamais ses pièces. */
export const AgencyRiderDto = z
  .object({
    id: z.uuid(),
    fullName: z.string().nullable(),
    phone: z.string(),
    hasPhoto: z.boolean(),
    vehicleType: z.enum(['MOTORBIKE', 'TRICYCLE', 'CAR', 'VAN']),
    /** Codes des listes fixes (`VehicleBrand`, `VehicleColor`) ; OTHER : marque tapée. */
    vehicleBrand: z.string().nullable(),
    vehicleBrandOther: z.string().nullable(),
    vehicleColor: z.string().nullable(),
    plateNumber: z.string().nullable(),
    state: AgencyRiderStateEnum,
    vouchedAt: z.iso.datetime().nullable(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'AgencyRider' });

export const AgencyRiderListDto = z
  .object({ items: z.array(AgencyRiderDto) })
  .meta({ id: 'AgencyRiderList' });

/** « C'est mon livreur » : case « pièces et véhicule vus » cochée. */
export const AgencyVouchBody = z.object({ seen: z.literal(true) }).meta({ id: 'AgencyVouch' });

/** Attestation générale, cochée une fois. */
export const AgencyAttestBody = z
  .object({ checksRiders: z.literal(true) })
  .meta({ id: 'AgencyAttest' });

/** Numéro du service client montré aux destinataires ; null : le retirer. */
export const AgencyCustomerPhoneBody = z
  .object({ phone: CameroonMobile.nullable() })
  .meta({ id: 'AgencyCustomerPhoneBody' });

export const AgencyListDto = z.object({ items: z.array(AgencyDto) }).meta({ id: 'AgencyList' });

/** Agence montrée dans les fiches du back-office. */
export const AgencyRefDto = z
  .object({ id: z.uuid(), name: z.string(), code: z.string() })
  .meta({ id: 'AgencyRef' });

/** Rattachement (ou retrait : null) d'un livreur ou d'une boutique par l'équipe Tara. */
export const SetAgencyBody = z.object({ agencyId: z.uuid().nullable() });

/** Code tapé par le livreur à l'inscription. */
export const AgencyLookupQuery = z.object({ code: z.string().max(40) });

/** Agence trouvée : le livreur confirme que c'est bien la sienne. */
export const AgencyLookupDto = z
  .object({ code: z.string(), name: z.string() })
  .meta({ id: 'AgencyLookup' });

// --- Compte de l'agence (H11-2) ---------------------------------------------------------------

export const AgencyAccountDto = z
  .object({
    /** Ce que l'agence peut retirer ou engager sur de nouvelles courses en espèces. */
    balance: z.int(),
    /** Part de Tara mise de côté pour ses courses en espèces en cours. */
    reserved: z.int(),
    /** Frais de livraison encaissés en espèces par ses livreurs, courses pas encore finies. */
    cashWithRiders: z.int(),
    /** Part de Tara sur chaque course (20 par défaut). */
    taraSharePercent: z.number(),
    /** Frais de SMS payés par l'agence sur chaque course. */
    smsFeePerOrder: z.int(),
    payoutPhone: z.string().nullable(),
    payoutOperator: z.enum(['MTN', 'ORANGE']).nullable(),
    /** Retraits gelés jusqu'à cette date après un changement du numéro. */
    payoutHoldUntil: z.iso.datetime().nullable(),
    minimumWithdrawal: z.int(),
    /** Retraits permis par semaine (niveau 1) ; null : sans limite. */
    withdrawalsPerWeek: z.int().nullable(),
    withdrawalsLeft: z.int().nullable(),
    /** RESTRICTED : mode restreint, retraits gelés (l'argent reste sur le compte). */
    frozen: z.enum(['RESTRICTED']).nullable(),
    openPayout: PayoutDto.nullable(),
    pin: z.object({ set: z.boolean(), lockedUntil: z.iso.datetime().nullable() }),
    /**
     * Alerte de solde (H11-4) : seuil d'environ 10 courses en espèces (10 fois la part de Tara
     * moyenne des 30 derniers jours) et solde en dessous ou non.
     */
    lowBalance: z.object({ threshold: z.int(), below: z.boolean() }),
  })
  .meta({ id: 'AgencyAccount' });

export const AgencyPinBody = z
  .object({
    pin: PinCode,
    /** Changement : code actuel… */
    currentPin: PinCode.optional(),
    /** … ou code oublié : nouveau code reçu par SMS (`POST /public/agency-portal/code`). */
    challengeId: z.uuid().optional(),
    code: z
      .string()
      .regex(/^\d{6}$/)
      .optional(),
  })
  .meta({ id: 'AgencyPinBody' });

/** Recharge du compte : 1 000 F au moins (frais Mobile Money en plus, payés par l'agence). */
export const AgencyTopUpBody = MobileMoneyPayer.extend({
  amount: z.int().min(1000).max(5_000_000),
  /** Clé de la demande (un double envoi ne débite qu'une fois). */
  key: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
}).meta({ id: 'AgencyTopUpBody' });

export const AgencyPayoutPhoneBody = MobileMoneyPayer.extend({ pin: PinCode }).meta({
  id: 'AgencyPayoutPhoneBody',
});

export const AgencyWithdrawBody = z
  .object({
    /** Montant retiré du compte ; absent : tout le solde. */
    amount: z.int().min(1).max(5_000_000).optional(),
    pin: PinCode,
    key: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  })
  .meta({ id: 'AgencyWithdrawBody' });

export const AgencyHistoryQuery = PageQuery;
