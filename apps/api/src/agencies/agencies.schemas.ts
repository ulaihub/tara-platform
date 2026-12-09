import { z } from 'zod';
import { CameroonMobile } from '../common/phone.js';

export const AgencyStatusEnum = z.enum(['ACTIVE', 'SUSPENDED']).meta({ id: 'AgencyStatus' });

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
  rccm: OptionalText(40).optional(),
  niu: OptionalText(40).optional(),
  /** Adresse ou quartier du bureau. */
  address: OptionalText(160).optional(),
});

export const UpdateAgencyBody = z
  .object({
    name: AgencyName.optional(),
    taraShareBps: TaraShareBps.optional(),
    status: AgencyStatusEnum.optional(),
    managerName: AgencyName.optional(),
    managerPhone: CameroonMobile.optional(),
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
    rccm: z.string().nullable(),
    niu: z.string().nullable(),
    address: z.string().nullable(),
    /** Livreurs et boutiques rattachés. */
    riders: z.int(),
    merchants: z.int(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'Agency' });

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
