import { z } from 'zod';
import type { DeviceVerdict } from '../generated/prisma/client.js';

/** Dernier contrôle du téléphone (L10) vu par l'équipe ; null : jamais contrôlé. */
export const DeviceCheckSummaryDto = z
  .object({
    verdict: z.enum(['OK', 'DEVICE_MODIFIED', 'APP_NOT_FROM_PLAY', 'INVALID', 'UNVERIFIED']),
    checkedAt: z.iso.datetime(),
  })
  .nullable()
  .meta({ id: 'DeviceCheckSummary' });

export function deviceCheckSummary(user: {
  deviceVerdict: DeviceVerdict | null;
  deviceCheckedAt: Date | null;
}): z.output<typeof DeviceCheckSummaryDto> {
  return user.deviceVerdict && user.deviceCheckedAt
    ? { verdict: user.deviceVerdict, checkedAt: user.deviceCheckedAt.toISOString() }
    : null;
}
