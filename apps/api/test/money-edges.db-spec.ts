import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { LedgerService } from '../src/finance/ledger.service.js';
import { PLATFORM_ACCOUNTS, riderCashHeld } from '../src/finance/ledger.accounts.js';
import { type FakePaymentProvider, PAYMENT_PROVIDER } from '../src/payments/payment.provider.js';
import {
  createTestApp,
  type SignedIn,
  signIn,
  staffUser,
  type TestContext,
} from './helpers/app.js';
import { merchant, placeOrder, setupDouala } from './helpers/orders.js';
import { activeRider } from './helpers/riders.js';

/**
 * Cas rares des règles d'argent (L9, recette N19) : demandes refusées, requêtes rejouées,
 * pages d'historique, virements de trésorerie dans les deux sens. Tests seulement : aucune
 * règle n'est changée, on vérifie celles qui existent.
 */
describe('Argent : cas rares (L9)', () => {
  let ctx: TestContext;
  let admin: SignedIn;
  let finance: SignedIn;
  let ledger: LedgerService;

  beforeAll(async () => {
    ctx = await createTestApp();
    admin = await staffUser(ctx, ['ADMIN']);
    finance = await staffUser(ctx, ['FINANCE']);
    await setupDouala(ctx, admin);
    ledger = ctx.app.get(LedgerService);
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  const key = (): string => randomUUID();

  it('virement de trésorerie dans les deux sens, rejoué sans double écriture', async () => {
    const office = await ledger.balance(PLATFORM_ACCOUNTS.officeCash);
    const momo = await ledger.balance(PLATFORM_ACCOUNTS.mobileMoney);
    const once = key();
    const send = (direction: string, amount: number, idempotency: string) =>
      request(ctx.http)
        .post('/v1/admin/finance/treasury-transfers')
        .set(finance.auth)
        .set('Idempotency-Key', idempotency)
        .send({ direction, amount, note: 'Versement à la banque' });
    const first = await send('OFFICE_TO_MOBILE_MONEY', 7_000, once).expect(201);
    const again = await send('OFFICE_TO_MOBILE_MONEY', 7_000, once).expect(201);
    expect(again.body.entryId).toBe(first.body.entryId);
    await send('MOBILE_MONEY_TO_OFFICE', 2_000, key()).expect(201);
    expect(await ledger.balance(PLATFORM_ACCOUNTS.officeCash)).toBe(office - 5_000);
    expect(await ledger.balance(PLATFORM_ACCOUNTS.mobileMoney)).toBe(momo + 5_000);
  });

  it('crédit d’un client : rejoué une fois, refusé pour un compte inconnu', async () => {
    const customer = await signIn(ctx);
    const once = key();
    const grant = () =>
      request(ctx.http)
        .post(`/v1/admin/finance/users/${customer.userId}/credits`)
        .set(finance.auth)
        .set('Idempotency-Key', once)
        .send({ amount: 1_500, reason: 'Geste commercial' });
    const first = await grant().expect(201);
    const again = await grant().expect(201);
    expect(again.body).toEqual(first.body);
    expect(first.body.balance).toBe(1_500);
    await request(ctx.http)
      .post(`/v1/admin/finance/users/${randomUUID()}/credits`)
      .set(finance.auth)
      .set('Idempotency-Key', key())
      .send({ amount: 1_500, reason: 'Geste commercial' })
      .expect(404);
  });

  it('espèces au bureau : rejouées sans double écriture, jamais plus que détenu', async () => {
    const rider = await activeRider(ctx);
    // 3 000 F d'espèces détenues par le livreur.
    await ledger.post(ctx.prisma, {
      kind: 'COD_COLLECTED',
      description: 'Espèces encaissées (test)',
      idempotencyKey: `test-cash:${rider.riderId}`,
      postings: [
        { account: riderCashHeld(rider.riderId), amount: 3_000 },
        { account: PLATFORM_ACCOUNTS.officeCash, amount: -3_000 },
      ],
    });
    const deposit = (amount: number, idempotency: string) =>
      request(ctx.http)
        .post(`/v1/admin/finance/riders/${rider.riderId}/cash-deposits`)
        .set(finance.auth)
        .set('Idempotency-Key', idempotency)
        .send({ amount, note: 'Remis au guichet' });
    const tooMuch = await deposit(3_001, key()).expect(422);
    expect(tooMuch.body.error.code).toBe('DEPOSIT_TOO_LARGE');
    const once = key();
    const first = await deposit(1_000, once).expect(201);
    const again = await deposit(1_000, once).expect(201);
    expect(again.body).toEqual({ entryId: first.body.entryId, cashHeld: 2_000 });
    await request(ctx.http)
      .post(`/v1/admin/finance/riders/${randomUUID()}/cash-deposits`)
      .set(finance.auth)
      .set('Idempotency-Key', key())
      .send({ amount: 1_000, note: 'Remis au guichet' })
      .expect(404);
    await request(ctx.http)
      .post(`/v1/admin/finance/riders/${randomUUID()}/topups`)
      .set(finance.auth)
      .set('Idempotency-Key', key())
      .send({ amount: 1_000, note: 'Recharge au guichet' })
      .expect(404);

    // Historique des espèces du livreur, page par page.
    const page = await request(ctx.http)
      .get('/v1/rider/wallet/transactions?account=cash&limit=1')
      .set(rider.auth)
      .expect(200);
    expect(page.body.items).toHaveLength(1);
    expect(page.body.nextCursor).toBe(page.body.items[0].id);
    const next = await request(ctx.http)
      .get(`/v1/rider/wallet/transactions?account=cash&limit=1&cursor=${page.body.nextCursor}`)
      .set(rider.auth)
      .expect(200);
    expect(next.body.items).toHaveLength(1);
    expect(next.body.items[0].id).not.toBe(page.body.items[0].id);
  });

  it('un compte sans boutique ni livreur ne voit rien d’autre que son portefeuille', async () => {
    const customer = await signIn(ctx);
    // Portefeuille encore jamais utilisé : historique vide.
    const empty = await request(ctx.http)
      .get('/v1/me/wallet/transactions?account=customer')
      .set(customer.auth)
      .expect(200);
    expect(empty.body).toEqual({ items: [], nextCursor: null });
    await request(ctx.http)
      .get('/v1/me/wallet/transactions?account=merchant')
      .set(customer.auth)
      .expect(404);
    await request(ctx.http)
      .get('/v1/me/merchant/statements/2026-11')
      .set(customer.auth)
      .expect(404);
    await request(ctx.http)
      .post('/v1/me/merchant/payouts')
      .set(customer.auth)
      .set('Idempotency-Key', key())
      .send({ amount: 30_000, phone: customer.phone, operator: 'MTN' })
      .expect((response) => expect([403, 404]).toContain(response.status));
    await request(ctx.http).get('/v1/rider/wallet/transactions').set(customer.auth).expect(403);
    await request(ctx.http).get(`/v1/payments/${randomUUID()}`).set(customer.auth).expect(404);
  });

  it('réglages de reversement gratuit : seulement boutiques et livreurs', async () => {
    const shop = await merchant(ctx);
    const profile = await ctx.prisma.merchantProfile.findUniqueOrThrow({
      where: { userId: shop.userId },
    });
    await request(ctx.http)
      .get(`/v1/admin/finance/customers/${profile.id}/free-payout`)
      .set(finance.auth)
      .expect(404);
    const rider = await activeRider(ctx);
    const set = await request(ctx.http)
      .put(`/v1/admin/finance/riders/${rider.riderId}/free-payout`)
      .set(finance.auth)
      .send({ freeFrom: 15_000 })
      .expect(200);
    expect(set.body.custom).toBe(15_000);
  });

  it('rapprochement : un jour à venir ou mal écrit est refusé', async () => {
    for (const day of ['2099-01-01', 'hier']) {
      await request(ctx.http)
        .post(`/v1/admin/finance/reconciliations/${day}/run`)
        .set(finance.auth)
        .expect(400);
    }
  });

  it('liste des reversements par statut, page par page', async () => {
    const page = await request(ctx.http)
      .get('/v1/admin/finance/payouts?status=SUCCEEDED&limit=1')
      .set(finance.auth)
      .expect(200);
    expect(page.body.counts).toBeDefined();
    if (page.body.nextCursor) {
      await request(ctx.http)
        .get(`/v1/admin/finance/payouts?status=SUCCEEDED&limit=1&cursor=${page.body.nextCursor}`)
        .set(finance.auth)
        .expect(200);
    }
  });
  it('rapprochement : opérations du prestataire inconnues de Tara ou au statut différent', async () => {
    const provider = ctx.app.get<FakePaymentProvider>(PAYMENT_PROVIDER);
    // Journée passée, choisie pour ce test : rien d'autre n'y est enregistré.
    const day = '2025-06-10';
    const at = new Date(`${day}T09:00:00Z`);
    const phone = '+237650000000';
    const unknownCollect = `fake-collect-${randomUUID()}`;
    const unknownDisburse = `fake-disburse-${randomUUID()}`;
    const refused = `fake-collect-${randomUUID()}`;
    const payment = await ctx.prisma.payment.create({
      data: {
        purpose: 'WALLET_TOPUP',
        method: 'MOMO_ORANGE',
        amount: 900,
        provider: 'fake',
        providerReference: refused,
        idempotencyKey: `edge-${randomUUID()}`,
        status: 'SUCCEEDED',
        confirmedAt: at,
        createdAt: at,
      },
    });
    const operations = [
      {
        providerReference: unknownCollect,
        reference: null,
        kind: 'COLLECT' as const,
        amount: 1_200,
      },
      {
        providerReference: unknownDisburse,
        reference: randomUUID(),
        kind: 'DISBURSE' as const,
        amount: 3_400,
      },
    ];
    for (const operation of operations) {
      provider.operations.set(operation.providerReference, {
        ...operation,
        fee: 0,
        status: 'SUCCEEDED',
        at,
        phone,
      });
    }
    provider.operations.set(refused, {
      providerReference: refused,
      reference: payment.id,
      kind: 'COLLECT',
      amount: 900,
      fee: 0,
      status: 'FAILED',
      at,
      phone,
    });
    // Opération échouée chez le prestataire, inconnue de Tara : ce n'est pas un écart.
    const failed = `fake-collect-${randomUUID()}`;
    provider.operations.set(failed, {
      providerReference: failed,
      reference: null,
      kind: 'COLLECT',
      amount: 500,
      fee: 0,
      status: 'FAILED',
      at,
      phone,
    });
    try {
      const report = await request(ctx.http)
        .post(`/v1/admin/finance/reconciliations/${day}/run`)
        .set(finance.auth)
        .expect(200);
      expect(report.body.status).toBe('DISCREPANCIES');
      const found = report.body.discrepancies as {
        type: string;
        reference: string;
        detail: string;
      }[];
      expect(found).toContainEqual(
        expect.objectContaining({
          type: 'PROVIDER_ONLY',
          reference: unknownCollect,
          actual: 1_200,
        }),
      );
      expect(found).toContainEqual(
        expect.objectContaining({
          type: 'PROVIDER_ONLY',
          reference: unknownDisburse,
          actual: 3_400,
        }),
      );
      expect(found.find((d) => d.reference === unknownDisburse)?.detail).toMatch(/^Envoi/);
      expect(found).toContainEqual(
        expect.objectContaining({ type: 'PROVIDER_STATUS_MISMATCH', reference: payment.id }),
      );
      expect(found.some((d) => d.reference === failed)).toBe(false);
    } finally {
      for (const reference of [unknownCollect, unknownDisburse, refused, failed]) {
        provider.operations.delete(reference);
      }
    }
  });

  it('validation des gros reversements : inconnu ou déjà traité', async () => {
    const missing = randomUUID();
    const approve = await request(ctx.http)
      .post(`/v1/admin/finance/payouts/${missing}/approve`)
      .set(finance.auth)
      .expect(404);
    expect(approve.body.error.code).toBe('PAYOUT_NOT_FOUND');
    await request(ctx.http)
      .post(`/v1/admin/finance/payouts/${missing}/reject`)
      .set(finance.auth)
      .send({ reason: 'Numéro douteux' })
      .expect((response) => expect([404, 409]).toContain(response.status));

    const rider = await activeRider(ctx);
    const done = await ctx.prisma.payout.create({
      data: {
        beneficiary: 'RIDER',
        riderId: rider.riderId,
        amount: 60_000,
        phone: rider.phone,
        operator: 'MTN',
        provider: 'fake',
        idempotencyKey: `edge-${randomUUID()}`,
        status: 'SUCCEEDED',
        completedAt: new Date(),
      },
    });
    const twice = await request(ctx.http)
      .post(`/v1/admin/finance/payouts/${done.id}/approve`)
      .set(finance.auth)
      .expect(409);
    expect(twice.body.error.code).toBe('PAYOUT_NOT_AWAITING_APPROVAL');
    const late = await request(ctx.http)
      .post(`/v1/admin/finance/payouts/${done.id}/reject`)
      .set(finance.auth)
      .send({ reason: 'Numéro douteux' })
      .expect(409);
    expect(late.body.error.code).toBe('PAYOUT_NOT_AWAITING_APPROVAL');
  });

  it('reversement gratuit : boutique lue, livreur inconnu refusé', async () => {
    const shop = await merchant(ctx);
    const profile = await ctx.prisma.merchantProfile.findUniqueOrThrow({
      where: { userId: shop.userId },
    });
    const read = await request(ctx.http)
      .get(`/v1/admin/finance/merchants/${profile.id}/free-payout`)
      .set(finance.auth)
      .expect(200);
    expect(read.body).toHaveProperty('custom');
    await request(ctx.http)
      .get(`/v1/admin/finance/riders/${randomUUID()}/free-payout`)
      .set(finance.auth)
      .expect(404);
    await request(ctx.http)
      .put(`/v1/admin/finance/riders/${randomUUID()}/free-payout`)
      .set(finance.auth)
      .send({ freeFrom: 15_000 })
      .expect(404);
  });
  it('recharge et dépôt d’espèces par Orange Money : la bonne méthode est demandée', async () => {
    const rider = await activeRider(ctx);
    const topUp = await request(ctx.http)
      .post('/v1/rider/topups')
      .set(rider.auth)
      .set('Idempotency-Key', key())
      .send({ amount: 1_000, phone: rider.phone, operator: 'ORANGE' })
      .expect(201);
    const deposit = await request(ctx.http)
      .post('/v1/rider/cash-deposits')
      .set(rider.auth)
      .set('Idempotency-Key', key())
      .send({ amount: 1_000, phone: rider.phone, operator: 'ORANGE' })
      .expect((response) => expect([201, 422]).toContain(response.status));
    const ids = [topUp.body.id, deposit.body.id].filter(Boolean);
    const rows = await ctx.prisma.payment.findMany({ where: { id: { in: ids } } });
    for (const row of rows) expect(row.method).toBe('MOMO_ORANGE');
    expect(rows.length).toBeGreaterThan(0);
  });
  it('encaissement à la porte : refusé hors de sa course ou avant la route', async () => {
    const shop = await merchant(ctx);
    const placed = await placeOrder(ctx, shop, { codAmount: 5_000 });
    const rider = await activeRider(ctx);
    const stranger = await activeRider(ctx);
    const collect = (who: { auth: { Authorization: string } }) =>
      request(ctx.http)
        .post(`/v1/rider/orders/${placed.id}/collect`)
        .set(who.auth)
        .send({ method: 'CASH' });
    expect((await collect(rider).expect(404)).body.error.code).toBe('ORDER_NOT_FOUND');
    await ctx.prisma.order.update({
      where: { id: placed.id },
      data: { status: 'ASSIGNED', riderId: rider.riderId, assignedAt: new Date() },
    });
    expect((await collect(stranger).expect(404)).body.error.code).toBe('ORDER_NOT_FOUND');
    expect((await collect(rider).expect(409)).body.error.code).toBe('ORDER_TRANSITION_INVALID');
    await request(ctx.http)
      .get(`/v1/rider/orders/${placed.id}/collection`)
      .set(stranger.auth)
      .expect(404);

    // Prépaiement : seulement par l'expéditeur, et seulement s'il est attendu.
    await request(ctx.http)
      .post(`/v1/orders/${placed.id}/pay`)
      .set(rider.auth)
      .send({ phone: rider.phone, operator: 'MTN' })
      .expect(404);
    await request(ctx.http)
      .post(`/v1/orders/${placed.id}/pay`)
      .set(shop.auth)
      .send({ phone: shop.phone, operator: 'MTN' })
      .expect(409);
  });
  it('relevés et journal : boutique inconnue, mois vide, dates manquantes', async () => {
    await request(ctx.http)
      .get(`/v1/admin/finance/merchants/${randomUUID()}/statements/2026-11`)
      .set(finance.auth)
      .expect(404);
    const shop = await merchant(ctx);
    const profile = await ctx.prisma.merchantProfile.findUniqueOrThrow({
      where: { userId: shop.userId },
    });
    // Mois sans aucune opération : le relevé est quand même édité.
    const empty = await request(ctx.http)
      .get(`/v1/admin/finance/merchants/${profile.id}/statements/2026-01`)
      .set(finance.auth)
      .expect(200);
    expect(empty.headers['content-type']).toContain('application/pdf');
    expect(Buffer.from(empty.body).subarray(0, 4).toString()).toBe('%PDF');
    const history = await request(ctx.http)
      .get('/v1/me/wallet/transactions?account=merchant&limit=1')
      .set(shop.auth)
      .expect(200);
    expect(history.body).toHaveProperty('nextCursor');
    await request(ctx.http)
      .get('/v1/admin/finance/journal.csv')
      .set(finance.auth)
      .expect((response) => expect([400, 422]).toContain(response.status));
  });
});
