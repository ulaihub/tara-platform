import { z } from 'zod';

export const LandmarkDto = z
  .object({
    id: z.uuid(),
    name: z.string(),
    latitude: z.number(),
    longitude: z.number(),
  })
  .meta({ id: 'Landmark' });

export const LandmarkListDto = z
  .object({
    /** Change quand un repère est ajouté ou retiré : l'app ne recharge que si besoin. */
    version: z.string(),
    items: z.array(LandmarkDto),
  })
  .meta({ id: 'LandmarkList' });

export const LandmarkBody = z.object({
  /** « Carrefour Nkongmondo », « Rond-point Deido », « Face Collège des Nations »… */
  name: z.string().trim().min(3).max(80),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

/** Repère proposé par un livreur, vu par l'équipe (onglet « Repères », « À vérifier »). */
export const PendingLandmarkDto = z
  .object({
    id: z.uuid(),
    name: z.string(),
    latitude: z.number(),
    longitude: z.number(),
    /** Prénom et initiale du livreur qui l'a proposé (null si son compte a été supprimé). */
    proposedBy: z.string().nullable(),
    proposedAt: z.iso.datetime(),
  })
  .meta({ id: 'PendingLandmark' });

export const PendingLandmarkListDto = z
  .object({ items: z.array(PendingLandmarkDto) })
  .meta({ id: 'PendingLandmarkList' });

/** Validation par l'équipe : le nom peut être corrigé au passage. */
export const ApproveLandmarkBody = z.object({
  name: z.string().trim().min(3).max(80).optional(),
});

/** SENT : envoyé à l'équipe ; ALREADY_KNOWN : ce repère existe déjà à cet endroit. */
export const ProposalResultDto = z
  .object({ status: z.enum(['SENT', 'ALREADY_KNOWN']) })
  .meta({ id: 'LandmarkProposalResult' });
