import { z } from 'zod';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

export const GrowthQuery = z.object({
  /** Nombre de mois montrés (mois en cours compris), heure du Cameroun : 6 ou 12. */
  months: z.coerce
    .number()
    .int()
    .refine((value) => [6, 12].includes(value), '6 ou 12')
    .default(6),
  /** Mois du classement des agences (AAAA-MM) ; par défaut le mois en cours. */
  month: z.string().regex(MONTH, 'AAAA-MM').optional(),
});

export const AgencyActivityQuery = z.object({
  months: z.coerce
    .number()
    .int()
    .refine((value) => [6, 12].includes(value), '6 ou 12')
    .default(6),
});

/** Ce qu'une agence a fait et versé à Tara sur une période (grand livre, courses terminées). */
const AgencyFigures = z.object({
  /** Courses de l'agence terminées par ses livreurs. */
  byOwnRiders: z.int(),
  /** Courses de l'agence terminées par des livreurs Tara (l'agence ne touche rien). */
  byTaraRiders: z.int(),
  /** Prix des courses faites par ses livreurs (chiffre d'affaires), en FCFA. */
  turnover: z.int(),
  /** Part de Tara prise sur ces courses : taux de l'agence, SMS, frais Mobile Money. */
  taraShare: z.int(),
});

export const GrowthDto = z
  .object({
    months: z.array(
      z.object({
        /** AAAA-MM, heure du Cameroun. */
        month: z.string(),
        /** Gains de Tara du mois (comptes de produits du grand livre), par origine. */
        revenue: z.object({
          /** Commission sur les courses des livreurs Tara. */
          taraOrders: z.int(),
          /** Part de Tara sur les courses faites par les livreurs des agences. */
          agencies: z.int(),
          /** Frais de SMS payés par les agences. */
          agencySms: z.int(),
          codFees: z.int(),
          /** Frais Mobile Money facturés aux clients. */
          mobileMoneyFees: z.int(),
          total: z.int(),
        }),
        /** Coûts du mois (comptes de charges du grand livre). */
        costs: z.object({
          /** Frais Mobile Money payés au prestataire. */
          providerFees: z.int(),
          promotions: z.int(),
          goodwill: z.int(),
          riderBonuses: z.int(),
          unpaidReturns: z.int(),
          total: z.int(),
        }),
        /** Gains − coûts. */
        net: z.int(),
        delivered: z.int(),
        /** Expéditeurs dont la première course date de ce mois. */
        newSenders: z.int(),
        /** Livreurs validés ce mois. */
        newRiders: z.int(),
      }),
    ),
    /** Classement des agences sur le mois choisi, chiffre d'affaires décroissant. */
    agencies: z.object({
      month: z.string(),
      items: z.array(
        AgencyFigures.extend({
          agencyId: z.uuid(),
          name: z.string(),
          status: z.enum(['PENDING', 'STARTER', 'VERIFIED', 'SUSPENDED']),
          /** Livreurs actifs rattachés à l'agence aujourd'hui. */
          riders: z.int(),
        }),
      ),
    }),
    /** Derniers virements « Recettes Tara » (8 semaines au plus), du plus récent au plus ancien. */
    sweeps: z.array(
      z.object({
        week: z.string(),
        status: z.enum([
          'SENT',
          'NOTHING_DUE',
          'TOO_SMALL',
          'NOT_COVERED',
          'PAUSED',
          'NOT_CONFIGURED',
        ]),
        due: z.int(),
        amount: z.int(),
        /** Issue du virement envoyé ; null sans envoi. */
        payoutStatus: z
          .enum(['PENDING', 'AWAITING_APPROVAL', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'CANCELLED'])
          .nullable(),
      }),
    ),
  })
  .meta({ id: 'Growth' });

/** « Mon activité » de la page agence (H11b) : ses chiffres seulement, jamais ceux des autres. */
export const AgencyActivityDto = z
  .object({
    months: z.array(
      AgencyFigures.extend({
        month: z.string(),
        /** Chiffre d'affaires − part de Tara : ce qui revient à l'agence. */
        net: z.int(),
      }),
    ),
    /** Ses livreurs (jamais les livreurs Tara), courses terminées sur la période. */
    topRiders: z.array(
      z.object({
        riderId: z.uuid(),
        fullName: z.string().nullable(),
        delivered: z.int(),
        /** Délai médian de l'enlèvement à la remise, en minutes ; null sans données. */
        deliveryMinutes: z.number().nullable(),
        /** Note moyenne reçue depuis le début (sur 5) ; null sans note. */
        rating: z.number().nullable(),
      }),
    ),
  })
  .meta({ id: 'AgencyActivity' });
