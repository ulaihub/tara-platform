import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import request from 'supertest';
import { type FakePaymentProvider, PAYMENT_PROVIDER } from '../src/payments/payment.provider.js';
import { OrderSupportService } from '../src/rider-app/order-support.service.js';
import {
  createTestApp,
  type SignedIn,
  signIn,
  staffUser,
  type TestContext,
} from './helpers/app.js';
import { createAddress, PLACES } from './helpers/geo.js';
import {
  merchant,
  type PlacedOrder,
  placeOrder,
  setupDouala,
  type TestMerchant,
} from './helpers/orders.js';
import { activeRider, proofPhoto, type TestRider } from './helpers/riders.js';

/** Bureau Tara par défaut (Bonabéri, valeurs réglables sur le serveur). */
const OFFICE = { latitude: 4.0717, longitude: 9.6625 };

/**
 * Argent mis de côté du livreur (R2, règle du porteur du 08/12) : retenu seulement tant que
 * le livreur peut encore remettre le colis au client ; rendu dès que la course n'est plus à
 * lui (retour choisi, colis au bureau, non réclamé, annulée, rendue) ou terminée.
 */
describe('Argent mis de côté du livreur (R2)', () => {
  let ctx: TestContext;
  let ops: SignedIn;
  let provider: FakePaymentProvider;
  let support: OrderSupportService;

  beforeAll(async () => {
    ctx = await createTestApp();
    const admin = await staffUser(ctx, ['ADMIN']);
    ops = await staffUser(ctx, ['DISPATCHER']);
    await setupDouala(ctx, admin);
    provider = ctx.app.get<FakePaymentProvider>(PAYMENT_PROVIDER);
    support = ctx.app.get(OrderSupportService);
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  async function customer(): Promise<TestMerchant> {
    const user = await signIn(ctx);
    const pickup = await createAddress(ctx, user, PLACES.akwa);
    const dropoff = await createAddress(ctx, user, PLACES.bonamoussadi);
    return { ...user, pickupId: pickup.id, dropoffId: dropoff.id };
  }

  const go = (placed: PlacedOrder, to: string, extra: Record<string, unknown> = {}) =>
    request(ctx.http)
      .post(`/v1/admin/orders/${placed.id}/transition`)
      .set(ops.auth)
      .send({ to, ...extra })
      .expect(200);

  async function failAtTheDoor(placed: PlacedOrder, rider: TestRider): Promise<void> {
    await go(placed, 'ASSIGNED', { riderId: rider.riderId });
    await go(placed, 'PICKED_UP');
    await go(placed, 'IN_DELIVERY');
    await go(placed, 'DELIVERY_FAILED', { failureReason: 'RECIPIENT_ABSENT' });
  }

  async function reserved(rider: TestRider): Promise<number> {
    const wallet = await request(ctx.http).get('/v1/rider/wallet').set(rider.auth).expect(200);
    return wallet.body.reserved as number;
  }

  async function topUp(sender: SignedIn, amount: number): Promise<void> {
    const res = await request(ctx.http)
      .post('/v1/me/wallet/topup')
      .set(sender.auth)
      .set('Idempotency-Key', randomUUID())
      .send({ amount, phone: sender.phone, operator: 'MTN' })
      .expect(201);
    const payment = await ctx.prisma.payment.findUniqueOrThrow({ where: { id: res.body.id } });
    const { body, signature } = await provider.settle(payment.providerReference ?? '', 'SUCCEEDED');
    await request(ctx.http)
      .post('/v1/webhooks/payments/fake')
      .set('Content-Type', 'application/json')
      .set('X-Fake-Signature', signature)
      .send(body)
      .expect(200);
  }

  it('frais payés en espèces à l’enlèvement : ils ne restent pas mis de côté une seconde fois', async () => {
    const shop = await merchant(ctx);
    const rider = await activeRider(ctx);
    const placed = await placeOrder(ctx, shop, { codAmount: 5_000 });
    const order = await ctx.prisma.order.findUniqueOrThrow({ where: { id: placed.id } });
    await go(placed, 'ASSIGNED', { riderId: rider.riderId });
    // Avant l'enlèvement : frais et contre-remboursement à encaisser.
    expect(await reserved(rider)).toBe(5_000 + order.totalPrice);
    await go(placed, 'PICKED_UP');
    // Les frais sont déjà pris sur le solde : seul le contre-remboursement reste de côté.
    expect(await reserved(rider)).toBe(5_000);
  });

  it('retour impayé : rendu dès le choix du bureau, rien de bloqué au bureau ni après', async () => {
    const sender = await customer();
    const rider = await activeRider(ctx);
    // Le destinataire devait payer la course : c'est l'argent à encaisser à la porte.
    const placed = await placeOrder(ctx, sender, { feePayer: 'RECIPIENT' });
    const order = await ctx.prisma.order.findUniqueOrThrow({ where: { id: placed.id } });
    await failAtTheDoor(placed, rider);
    // Échec en attente du choix : une nouvelle tentative reste possible, l'argent est gardé.
    expect(await reserved(rider)).toBe(order.totalPrice);

    // Sans réponse ni paiement : le colis part au bureau, l'argent est rendu tout de suite.
    await ctx.prisma.order.update({
      where: { id: placed.id },
      data: { failedAt: new Date(Date.now() - 60 * 60_000) },
    });
    await support.sweepFailures();
    expect(
      (await ctx.prisma.order.findUniqueOrThrow({ where: { id: placed.id } })).failureDecision,
    ).toBe('OFFICE');
    expect(await reserved(rider)).toBe(0);

    const photoKey = await proofPhoto(ctx, rider);
    await request(ctx.http)
      .post(`/v1/rider/orders/${placed.id}/office-drop`)
      .set(rider.auth)
      .send({ photoKey, ...OFFICE })
      .expect(200);
    expect(await reserved(rider)).toBe(0);
    // Garde finie sans que l'expéditeur vienne : toujours rien de bloqué.
    await ctx.prisma.order.update({
      where: { id: placed.id },
      data: { officeUntil: new Date(Date.now() - 60_000) },
    });
    await go(placed, 'UNCLAIMED', { note: 'Garde finie' });
    expect(await reserved(rider)).toBe(0);
  });

  it('nouvelle tentative : l’argent reste de côté ; retour choisi par le support : rendu ; puis de nouveau une tentative : remis de côté', async () => {
    const sender = await customer();
    const rider = await activeRider(ctx);
    const placed = await placeOrder(ctx, sender, { feePayer: 'RECIPIENT' });
    const order = await ctx.prisma.order.findUniqueOrThrow({ where: { id: placed.id } });
    await topUp(sender, 20_000);
    await failAtTheDoor(placed, rider);

    await request(ctx.http)
      .post(`/v1/orders/${placed.id}/failure-decision`)
      .set(sender.auth)
      .send({ decision: 'RETRY' })
      .expect(204);
    expect(await reserved(rider)).toBe(order.totalPrice);

    await request(ctx.http)
      .post(`/v1/admin/orders/${placed.id}/failure-decision`)
      .set(ops.auth)
      .send({ decision: 'OFFICE' })
      .expect(204);
    expect(await reserved(rider)).toBe(0);

    await request(ctx.http)
      .post(`/v1/admin/orders/${placed.id}/failure-decision`)
      .set(ops.auth)
      .send({ decision: 'RETRY' })
      .expect(204);
    expect(await reserved(rider)).toBe(order.totalPrice);
  });

  it('réparation : les montants restés bloqués sur des courses finies sont rendus', async () => {
    const sender = await customer();
    const rider = await activeRider(ctx);
    const placed = await placeOrder(ctx, sender, { feePayer: 'RECIPIENT' });
    await go(placed, 'ASSIGNED', { riderId: rider.riderId });
    await go(placed, 'CANCELLED', { note: 'Annulée pour le test' });
    expect(await reserved(rider)).toBe(0);
    // Montant resté bloqué avant la correction (course annulée, gardée au bureau…).
    await ctx.prisma.riderBalanceHold.create({
      data: { riderId: rider.riderId, orderId: placed.id, amount: 1_000 },
    });
    expect(await reserved(rider)).toBe(1_000);

    const sql = readFileSync(
      join(
        import.meta.dirname,
        '../prisma/migrations/20261209090000_rider_holds_released/migration.sql',
      ),
      'utf8',
    );
    for (const statement of sql
      .split(';')
      .map((part) => part.replace(/^\s*--.*$/gm, '').trim())
      .filter(Boolean)) {
      await ctx.prisma.$executeRawUnsafe(statement);
    }
    expect(await reserved(rider)).toBe(0);
  });
});
