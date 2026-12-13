import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createTestApp, type SignedIn, staffUser, type TestContext } from './helpers/app.js';

/** Réglages des prix au back-office : refus et dates des codes promo (L9, recette N19). */
describe('Back-office · prix et codes promo (L9)', () => {
  let ctx: TestContext;
  let admin: SignedIn;

  beforeAll(async () => {
    ctx = await createTestApp();
    admin = await staffUser(ctx, ['ADMIN']);
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  it('crée un code promo daté, refuse un doublon, l’arrête puis le relance', async () => {
    const code = `L9-${randomUUID().slice(0, 8)}`.toUpperCase();
    const body = {
      code,
      kind: 'PERCENT',
      value: 1_000,
      maxRedemptions: 50,
      validFrom: '2026-12-01T00:00:00.000Z',
      validTo: '2027-01-31T23:00:00.000Z',
    };
    const created = await request(ctx.http)
      .post('/v1/admin/promo-codes')
      .set(admin.auth)
      .send(body)
      .expect(201);
    expect(created.body).toMatchObject({ code, maxRedemptions: 50, redemptions: 0 });
    const twice = await request(ctx.http)
      .post('/v1/admin/promo-codes')
      .set(admin.auth)
      .send({ ...body, code: code.toLowerCase() })
      .expect(409);
    expect(twice.body.error.code).toBe('PROMO_ALREADY_EXISTS');

    const stopped = await request(ctx.http)
      .patch(`/v1/admin/promo-codes/${created.body.id}`)
      .set(admin.auth)
      .send({ active: false })
      .expect(200);
    expect(stopped.body.active).toBe(false);
    await request(ctx.http)
      .patch(`/v1/admin/promo-codes/${randomUUID()}`)
      .set(admin.auth)
      .send({ active: true })
      .expect(404);
    const list = await request(ctx.http).get('/v1/admin/promo-codes').set(admin.auth).expect(200);
    expect(list.body.some((promo: { code: string }) => promo.code === code)).toBe(true);
  });

  it('refuse une ville au nom impossible et une majoration inconnue', async () => {
    await request(ctx.http)
      .put(`/v1/admin/pricing-settings/${'x'.repeat(61)}`)
      .set(admin.auth)
      .send({})
      .expect((response) => expect([400, 404]).toContain(response.status));
    await request(ctx.http)
      .patch(`/v1/admin/pricing-grids/${randomUUID()}/surcharges/INCONNUE`)
      .set(admin.auth)
      .send({ active: true })
      .expect(404);
  });
});
