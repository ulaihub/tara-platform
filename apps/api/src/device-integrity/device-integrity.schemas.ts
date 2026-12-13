import { z } from 'zod';

/** Preuve jointe par l'app : jeton Play Integrity et contrôle local (L10). */
export const DeviceProofFields = {
  integrityToken: z.string().min(16).max(8192).optional(),
  deviceModified: z.boolean().optional(),
};

export const DeviceNonceDto = z
  .object({
    /** Preuve à usage unique (5 min) ; null : contrôle coupé, rien à envoyer. */
    nonce: z.string().nullable(),
  })
  .meta({ id: 'DeviceNonce' });

export const DeviceCheckBody = z
  .object({ app: z.enum(['client', 'rider']), ...DeviceProofFields })
  .meta({ id: 'DeviceCheckBody' });

export const DeviceCheckDto = z
  .object({
    /** Résultat noté ; null : contrôle coupé. L'expéditeur n'est jamais bloqué. */
    verdict: z
      .enum(['OK', 'DEVICE_MODIFIED', 'APP_NOT_FROM_PLAY', 'INVALID', 'UNVERIFIED'])
      .nullable(),
  })
  .meta({ id: 'DeviceCheck' });
