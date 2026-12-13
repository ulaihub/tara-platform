import type { PromoCode } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { PromoService } from './promo.service.js';

/** Règles d'utilisation des codes promo (C6), sans base : chaque refus a sa raison. */
describe('codes promo : qui peut les utiliser', () => {
  const now = new Date('2026-12-12T10:00:00Z');
  const base: PromoCode = {
    id: 'promo-1',
    code: 'BIENVENUE',
    kind: 'FIXED_AMOUNT',
    value: 500,
    maxRedemptions: null,
    perUserLimit: 1,
    newCustomersOnly: false,
    active: true,
    validFrom: new Date('2026-12-01T00:00:00Z'),
    validTo: null,
    createdAt: new Date('2026-12-01T00:00:00Z'),
  };

  function service(
    promo: Partial<PromoCode> | null,
    counts: { all?: number; mine?: number; orders?: number } = {},
  ) {
    const prisma = {
      promoCode: {
        findUnique: vi.fn(async () => (promo ? { ...base, ...promo } : null)),
      },
      promoRedemption: {
        count: vi.fn(async ({ where }: { where: { userId?: string } }) =>
          where.userId ? (counts.mine ?? 0) : (counts.all ?? 0),
        ),
      },
      order: { count: vi.fn(async () => counts.orders ?? 0) },
    };
    return { promos: new PromoService(prisma as unknown as PrismaService), prisma };
  }
  const refused = async (promos: PromoService, code: string) => {
    await expect(promos.validate(' bienvenue ', 'user-1', now)).rejects.toMatchObject({
      code,
    });
  };

  it('accepte un code valable, écrit en minuscules avec des espaces', async () => {
    const { promos, prisma } = service({});
    await expect(promos.validate(' bienvenue ', 'user-1', now)).resolves.toMatchObject({
      code: 'BIENVENUE',
    });
    expect(prisma.promoCode.findUnique).toHaveBeenCalledWith({ where: { code: 'BIENVENUE' } });
    // Sans plafond général ni réservé aux nouveaux : seul l'usage personnel est compté.
    expect(prisma.promoRedemption.count).toHaveBeenCalledTimes(1);
    expect(prisma.order.count).not.toHaveBeenCalled();
  });

  it('refuse un code inconnu', async () => {
    await refused(service(null).promos, 'PROMO_INVALID');
  });

  it('refuse un code arrêté, pas encore commencé ou terminé', async () => {
    await refused(service({ active: false }).promos, 'PROMO_EXPIRED');
    await refused(service({ validFrom: new Date('2026-12-13T00:00:00Z') }).promos, 'PROMO_EXPIRED');
    await refused(service({ validTo: now }).promos, 'PROMO_EXPIRED');
    await expect(
      service({ validTo: new Date('2026-12-31T00:00:00Z') }).promos.validate('BIENVENUE', 'u', now),
    ).resolves.toBeDefined();
  });

  it('refuse un code épuisé pour tous ou déjà utilisé par ce client', async () => {
    await refused(service({ maxRedemptions: 10 }, { all: 10 }).promos, 'PROMO_EXHAUSTED');
    await expect(
      service({ maxRedemptions: 10 }, { all: 9 }).promos.validate('BIENVENUE', 'u', now),
    ).resolves.toBeDefined();
    await refused(service({ perUserLimit: 2 }, { mine: 2 }).promos, 'PROMO_EXHAUSTED');
  });

  it('réservé aux nouveaux clients : refusé après une première commande', async () => {
    await refused(service({ newCustomersOnly: true }, { orders: 1 }).promos, 'PROMO_NOT_ELIGIBLE');
    await expect(
      service({ newCustomersOnly: true }, { orders: 0 }).promos.validate('BIENVENUE', 'u', now),
    ).resolves.toBeDefined();
  });
});
