import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  createTestApp,
  type SignedIn,
  signIn,
  staffUser,
  type TestContext,
} from './helpers/app.js';
import { merchant, placeOrder, setupDouala } from './helpers/orders.js';
import { activeRider } from './helpers/riders.js';

/** Attribution : refus des cas rares (L9, recette N19). Aucune règle changée. */
describe('Attribution : cas rares (L9)', () => {
  let ctx: TestContext;
  let admin: SignedIn;
  let ops: SignedIn;

  beforeAll(async () => {
    ctx = await createTestApp();
    admin = await staffUser(ctx, ['ADMIN']);
    ops = await staffUser(ctx, ['DISPATCHER']);
    await setupDouala(ctx, admin);
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  it('une offre inconnue ne peut être ni acceptée ni refusée ; un client n’a pas d’offres', async () => {
    const rider = await activeRider(ctx);
    for (const action of ['accept', 'decline']) {
      const response = await request(ctx.http)
        .post(`/v1/rider/offers/${randomUUID()}/${action}`)
        .set(rider.auth)
        .expect(404);
      expect(response.body.error.code).toBe('OFFER_NOT_FOUND');
    }
    const customer = await signIn(ctx);
    await request(ctx.http)
      .post(`/v1/rider/offers/${randomUUID()}/accept`)
      .set(customer.auth)
      .expect(403);
  });

  it('attribution à la main : course inconnue, livreur inactif, même livreur', async () => {
    const shop = await merchant(ctx);
    const placed = await placeOrder(ctx, shop);
    const rider = await activeRider(ctx);
    const assign = (orderId: string, riderId: string) =>
      request(ctx.http).post(`/v1/admin/orders/${orderId}/assign`).set(ops.auth).send({ riderId });
    expect((await assign(randomUUID(), rider.riderId).expect(404)).body.error.code).toBe(
      'ORDER_NOT_FOUND',
    );
    expect((await assign(placed.id, randomUUID()).expect(422)).body.error.code).toBe(
      'RIDER_NOT_FOUND',
    );
    const suspended = await activeRider(ctx);
    await ctx.prisma.riderProfile.update({
      where: { id: suspended.riderId },
      data: { status: 'SUSPENDED' },
    });
    expect((await assign(placed.id, suspended.riderId).expect(422)).body.error.code).toBe(
      'RIDER_NOT_FOUND',
    );
    await assign(placed.id, rider.riderId).expect(200);
    expect((await assign(placed.id, rider.riderId).expect(409)).body.error.code).toBe(
      'ORDER_ALREADY_ASSIGNED_TO_RIDER',
    );
  });
});
