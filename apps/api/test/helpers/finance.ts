import type { PrismaService } from '../../src/prisma/prisma.service.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Écarts du rapprochement qui concernent le test en cours (L9).
 *
 * Le rapprochement porte sur toute la journée du Cameroun, dans une base de test partagée :
 * les paiements et reversements laissés le même jour par des lancements précédents (relevé du
 * prestataire factice perdu au redémarrage de Redis, données forcées par un autre test) y
 * apparaissent aussi. On écarte seulement ceux créés avant `since` ; tout le reste (grand livre
 * déséquilibré, opérations du test, opérations inconnues) est gardé.
 */
export async function ownDiscrepancies<T extends { reference: string }>(
  prisma: Pick<PrismaService, 'payment' | 'payout'>,
  discrepancies: T[],
  since: Date,
): Promise<T[]> {
  const ids = [...new Set(discrepancies.map((d) => d.reference).filter((r) => UUID.test(r)))];
  if (ids.length === 0) return discrepancies;
  const older = new Set(
    [
      ...(await prisma.payment.findMany({
        where: { id: { in: ids }, createdAt: { lt: since } },
        select: { id: true },
      })),
      ...(await prisma.payout.findMany({
        where: { id: { in: ids }, requestedAt: { lt: since } },
        select: { id: true },
      })),
    ].map((row) => row.id),
  );
  return discrepancies.filter((d) => !older.has(d.reference));
}
