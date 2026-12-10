import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { newAgencyCode } from '../src/agencies/agency-code.js';
import { DispatchService } from '../src/dispatch/dispatch.service.js';
import { agencyWallet, customerWallet, PLATFORM_ACCOUNTS } from '../src/finance/ledger.accounts.js';
import { LedgerService } from '../src/finance/ledger.service.js';
import { createTestApp, type SignedIn, staffUser, type TestContext } from './helpers/app.js';
import { merchant, nearAkwa, placeOrder, setupDouala } from './helpers/orders.js';
import { activeRider, goOnline, resetPresence, type TestRider } from './helpers/riders.js';

/** Réservé aux livreurs de l'agence pendant 2 minutes (décision du 09/12). */
const AGENCY_FIRST_MS = 120_000;

describe('Répartition des courses d’agence (H11-3)', () => {
  let ctx: TestContext;
  let admin: SignedIn;
  let dispatch: DispatchService;
  let ledger: LedgerService;

  beforeAll(async () => {
    ctx = await createTestApp();
    admin = await staffUser(ctx, ['ADMIN']);
    await setupDouala(ctx, admin);
    dispatch = ctx.app.get(DispatchService);
    ledger = ctx.app.get(LedgerService);
  });
  beforeEach(async () => {
    await resetPresence();
  });
  afterAll(async () => {
    await ctx.prisma.agencySettings.updateMany({ data: { starterDailyCashLimit: 150_000 } });
    await ctx.app.close();
  });

  async function agency(funds: number, status: 'STARTER' | 'VERIFIED' = 'VERIFIED') {
    const created = await ctx.prisma.agency.create({
      data: {
        name: `Agence ${randomUUID().slice(0, 4)}`,
        code: newAgencyCode(),
        managerName: 'Responsable Fictif',
        managerPhone: `+2376${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`,
        status,
        starterAt: new Date(),
        papersDueAt: new Date(Date.now() + 30 * 86_400_000),
      },
    });
    if (funds > 0) {
      await ctx.prisma.$transaction((tx) =>
        ledger.post(tx, {
          kind: 'PAYMENT_RECEIVED',
          description: 'Recharge de test',
          idempotencyKey: `test:${randomUUID()}`,
          postings: [
            { account: PLATFORM_ACCOUNTS.mobileMoney, amount: funds },
            { account: agencyWallet(created.id), amount: -funds },
          ],
        }),
      );
    }
    return created;
  }

  async function shopOf(agencyId: string) {
    const shop = await merchant(ctx);
    await ctx.prisma.merchantProfile.update({ where: { userId: shop.userId }, data: { agencyId } });
    return shop;
  }

  async function online(
    offset: number,
    agencyId: string | null,
    options: { balance?: number } = {},
  ): Promise<TestRider> {
    const rider = await activeRider(ctx, options);
    if (agencyId) {
      await ctx.prisma.riderProfile.update({ where: { id: rider.riderId }, data: { agencyId } });
    }
    await goOnline(ctx, rider, nearAkwa(offset));
    return rider;
  }

  const pending = (orderId: string) =>
    ctx.prisma.dispatchOffer.findMany({ where: { orderId, outcome: 'PENDING' } });

  it('course d’agence : proposée d’abord à son livreur, même plus loin qu’un livreur Tara', async () => {
    const a = await agency(10_000);
    await online(0.001, null);
    const own = await online(0.01, a.id);
    const placed = await placeOrder(ctx, await shopOf(a.id));
    const offers = await pending(placed.id);
    expect(offers.map((offer) => offer.riderId)).toEqual([own.riderId]);
  });

  it('personne dans l’agence : les livreurs Tara l’ont après 2 minutes, pas avant', async () => {
    const a = await agency(10_000);
    const tara = await online(0.001, null);
    const placed = await placeOrder(ctx, await shopOf(a.id));
    expect(await pending(placed.id)).toHaveLength(0);
    const order = await ctx.prisma.order.findUniqueOrThrow({ where: { id: placed.id } });
    const start = (order.searchingSince ?? new Date()).getTime();
    expect(await dispatch.runRound(placed.id, new Date(start + AGENCY_FIRST_MS - 1_000))).toBe(
      'none',
    );
    expect(await dispatch.runRound(placed.id, new Date(start + AGENCY_FIRST_MS + 1_000))).toBe(
      'offered',
    );
    expect((await pending(placed.id)).map((offer) => offer.riderId)).toEqual([tara.riderId]);
  });

  it('solde de l’agence trop bas : course de Tara, proposée tout de suite à tous', async () => {
    const a = await agency(0);
    const tara = await online(0.001, null);
    const placed = await placeOrder(ctx, await shopOf(a.id));
    const order = await ctx.prisma.order.findUniqueOrThrow({ where: { id: placed.id } });
    expect(order.agencyId).toBeNull();
    expect((await pending(placed.id)).map((offer) => offer.riderId)).toEqual([tara.riderId]);
  });

  it('livreur d’agence : course Tara proposée ; espèces de son agence hors de son solde', async () => {
    const a = await agency(10_000);
    // Livreur de l'agence sans solde prépayé.
    const own = await online(0.001, a.id, { balance: 0 });
    // Course de Tara en espèces : il lui faudrait un solde (comme tout livreur Tara).
    const taraShop = await merchant(ctx);
    const taraOrder = await placeOrder(ctx, taraShop);
    expect(await pending(taraOrder.id)).toHaveLength(0);
    // Course de Tara payée par le solde de la boutique : proposée au livreur d'agence.
    const paidShop = await merchant(ctx);
    await ctx.prisma.$transaction((tx) =>
      ledger.post(tx, {
        kind: 'PAYMENT_RECEIVED',
        description: 'Recharge de test',
        idempotencyKey: `test:${randomUUID()}`,
        postings: [
          { account: PLATFORM_ACCOUNTS.mobileMoney, amount: 20_000 },
          { account: customerWallet(paidShop.userId), amount: -20_000 },
        ],
      }),
    );
    const paid = await placeOrder(ctx, paidShop, { feePaymentMethod: 'WALLET' });
    const [taraOffer] = await pending(paid.id);
    expect(taraOffer?.riderId).toBe(own.riderId);
    await request(ctx.http)
      .post(`/v1/rider/offers/${taraOffer?.id}/decline`)
      .set(own.auth)
      .expect((res) => expect(res.status).toBeLessThan(300));
    for (const [id, shop] of [
      [taraOrder.id, taraShop],
      [paid.id, paidShop],
    ] as const) {
      await request(ctx.http)
        .post(`/v1/orders/${id}/cancel`)
        .set(shop.auth)
        .send({ reason: 'Course de test' })
        .expect(200);
    }

    // Course de son agence en espèces : les frais sont à l'agence, rien sur son solde.
    const placed = await placeOrder(ctx, await shopOf(a.id));
    const [offer] = await pending(placed.id);
    expect(offer?.riderId).toBe(own.riderId);
    await request(ctx.http).post(`/v1/rider/offers/${offer?.id}/accept`).set(own.auth).expect(200);
    expect(
      await ctx.prisma.riderBalanceHold.count({ where: { orderId: placed.id, releasedAt: null } }),
    ).toBe(0);
  });

  it('niveau 1 : au-delà de 150 000 F d’espèces par jour, la course va aux livreurs Tara', async () => {
    const a = await agency(50_000, 'STARTER');
    const shop = await shopOf(a.id);
    const first = await placeOrder(ctx, shop);
    const firstOrder = await ctx.prisma.order.findUniqueOrThrow({ where: { id: first.id } });
    expect(firstOrder.agencyId).toBe(a.id);
    // Plafond réglé juste au-dessus de la première course : la deuxième le dépasse.
    await ctx.prisma.agencySettings.upsert({
      where: { id: 1 },
      create: { id: 1, starterDailyCashLimit: firstOrder.totalPrice + 1 },
      update: { starterDailyCashLimit: firstOrder.totalPrice + 1 },
    });
    const second = await placeOrder(ctx, shop);
    expect(
      (await ctx.prisma.order.findUniqueOrThrow({ where: { id: second.id } })).agencyId,
    ).toBeNull();
    // Agence vérifiée : pas de plafond.
    const verified = await agency(50_000, 'VERIFIED');
    const verifiedShop = await shopOf(verified.id);
    await placeOrder(ctx, verifiedShop);
    const third = await placeOrder(ctx, verifiedShop);
    expect((await ctx.prisma.order.findUniqueOrThrow({ where: { id: third.id } })).agencyId).toBe(
      verified.id,
    );
    await ctx.prisma.agencySettings.update({
      where: { id: 1 },
      data: { starterDailyCashLimit: 150_000 },
    });
  });
});
