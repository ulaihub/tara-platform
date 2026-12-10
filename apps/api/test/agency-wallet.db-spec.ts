import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { newAgencyCode } from '../src/agencies/agency-code.js';
import {
  agencyCash,
  agencyReserved,
  agencyTaraShare,
  agencyWallet,
  customerWallet,
  PLATFORM_ACCOUNTS,
  riderPayable,
} from '../src/finance/ledger.accounts.js';
import { LedgerService } from '../src/finance/ledger.service.js';
import { type FakePaymentProvider, PAYMENT_PROVIDER } from '../src/payments/payment.provider.js';
import {
  createTestApp,
  otpFrom,
  randomPhone,
  type SignedIn,
  staffUser,
  type TestContext,
} from './helpers/app.js';
import { merchant, type PlacedOrder, placeOrder, setupDouala } from './helpers/orders.js';
import { activeRider, RIDER_START_BALANCE, type TestRider } from './helpers/riders.js';

/** Frais de SMS par course (décision du 10/12). */
const SMS_FEE = 50;

describe('Compte des agences partenaires (H11-2)', () => {
  let ctx: TestContext;
  let admin: SignedIn;
  let ops: SignedIn;
  let ledger: LedgerService;
  let provider: FakePaymentProvider;

  beforeAll(async () => {
    // Frais Mobile Money activés : l'agence les paie sur ses recharges et ses retraits.
    ctx = await createTestApp({ MOBILE_MONEY_FEE_BPS: '300', PAYOUT_FEE_BPS: '200' });
    admin = await staffUser(ctx, ['ADMIN']);
    ops = await staffUser(ctx, ['DISPATCHER']);
    await setupDouala(ctx, admin);
    ledger = ctx.app.get(LedgerService);
    provider = ctx.app.get<FakePaymentProvider>(PAYMENT_PROVIDER);
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  const key = (): string => randomUUID().replaceAll('-', '');

  /** Agence au niveau 1 (démarrage encadré), papiers à rendre dans 30 jours. */
  async function agency(options: { status?: 'STARTER' | 'VERIFIED'; papersDueAt?: Date } = {}) {
    const phone = randomPhone();
    const created = await ctx.prisma.agency.create({
      data: {
        name: `Agence ${randomUUID().slice(0, 4)}`,
        code: newAgencyCode(),
        managerName: 'Responsable Fictif',
        managerPhone: phone,
        status: options.status ?? 'STARTER',
        starterAt: new Date(),
        papersDueAt: options.papersDueAt ?? new Date(Date.now() + 30 * 86_400_000),
      },
    });
    return { ...created, phone };
  }

  async function portal(phone: string) {
    const challenge = await request(ctx.http)
      .post('/v1/public/agency-portal/code')
      .send({ phone })
      .expect(201);
    const session = await request(ctx.http)
      .post('/v1/public/agency-portal/session')
      .send({ challengeId: challenge.body.challengeId, code: otpFrom(ctx.sms, phone) })
      .expect(200);
    return { 'x-agency-session': session.body.token as string };
  }

  async function settlePayment(paymentId: string) {
    const payment = await ctx.prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
    const { body, signature } = await provider.settle(payment.providerReference ?? '', 'SUCCEEDED');
    await request(ctx.http)
      .post('/v1/webhooks/payments/fake')
      .set('Content-Type', 'application/json')
      .set('X-Fake-Signature', signature)
      .send(body)
      .expect(200);
  }

  /** Argent mis directement sur le compte (comme une recharge confirmée). */
  async function fund(agencyId: string, amount: number) {
    await ctx.prisma.$transaction((tx) =>
      ledger.post(tx, {
        kind: 'PAYMENT_RECEIVED',
        description: 'Recharge de test',
        idempotencyKey: `test:${randomUUID()}`,
        postings: [
          { account: PLATFORM_ACCOUNTS.mobileMoney, amount },
          { account: agencyWallet(agencyId), amount: -amount },
        ],
      }),
    );
  }

  async function shopOf(agencyId: string) {
    const shop = await merchant(ctx);
    await ctx.prisma.merchantProfile.update({
      where: { userId: shop.userId },
      data: { agencyId },
    });
    return shop;
  }

  async function riderOf(agencyId: string | null): Promise<TestRider> {
    const rider = await activeRider(ctx);
    if (agencyId) {
      await ctx.prisma.riderProfile.update({ where: { id: rider.riderId }, data: { agencyId } });
    }
    return rider;
  }

  async function deliver(placed: PlacedOrder, rider: TestRider) {
    for (const to of ['ASSIGNED', 'PICKED_UP', 'IN_DELIVERY', 'DELIVERED']) {
      await request(ctx.http)
        .post(`/v1/admin/orders/${placed.id}/transition`)
        .set(ops.auth)
        .send({ to, ...(to === 'ASSIGNED' ? { riderId: rider.riderId } : {}) })
        .expect(200);
    }
  }

  const order = (id: string) => ctx.prisma.order.findUniqueOrThrow({ where: { id } });
  const balance = (spec: Parameters<LedgerService['balance']>[0]) => ledger.balance(spec);

  it('course en espèces faite par un livreur de l’agence : part de Tara mise de côté puis prise', async () => {
    const a = await agency();
    await fund(a.id, 10_000);
    const shop = await shopOf(a.id);
    const placed = await placeOrder(ctx, shop);
    const created = await order(placed.id);
    const share = agencyTaraShare(created.totalPrice, 2000);
    expect(created).toMatchObject({
      agencyId: a.id,
      agencyShareBps: 2000,
      agencySmsFee: SMS_FEE,
      agencyHold: share + SMS_FEE,
    });
    expect(await balance(agencyWallet(a.id))).toBe(10_000 - share - SMS_FEE);
    expect(await balance(agencyReserved(a.id))).toBe(share + SMS_FEE);

    const rider = await riderOf(a.id);
    const commissionBefore = await balance(PLATFORM_ACCOUNTS.commission);
    await deliver(placed, rider);
    // Les espèces sont à l'agence : le livreur n'est pas payé par Tara, son solde ne bouge pas.
    expect(await balance(riderPayable(rider.riderId))).toBe(RIDER_START_BALANCE);
    expect(await balance(agencyCash(a.id))).toBe(0);
    expect(await balance(agencyReserved(a.id))).toBe(0);
    expect(await balance(agencyWallet(a.id))).toBe(10_000 - share - SMS_FEE);
    expect((await balance(PLATFORM_ACCOUNTS.commission)) - commissionBefore).toBe(share);

    const lines = await request(ctx.http)
      .get('/v1/public/agency-portal/account/history')
      .set(await portal(a.phone))
      .expect(200);
    expect(lines.body.items[0]).toMatchObject({
      kind: 'AGENCY_SHARE_HELD',
      amount: -(share + SMS_FEE),
      orderReference: placed.reference,
    });
  });

  it('solde insuffisant : la course reste une course de Tara, l’agence ne touche rien', async () => {
    const a = await agency();
    await fund(a.id, 100);
    const shop = await shopOf(a.id);
    const placed = await placeOrder(ctx, shop);
    expect(await order(placed.id)).toMatchObject({ agencyId: null, agencyHold: 0 });
    const rider = await riderOf(a.id);
    await deliver(placed, rider);
    const done = await order(placed.id);
    // Payé par Tara à 70 %, comme tout livreur.
    expect(await balance(riderPayable(rider.riderId))).toBe(
      RIDER_START_BALANCE - done.totalPrice + done.riderEarning,
    );
    expect(await balance(agencyWallet(a.id))).toBe(100);
  });

  it('course payée par le solde de la boutique : l’agence reçoit le prix moins la part de Tara', async () => {
    const a = await agency({ status: 'VERIFIED' });
    const shop = await shopOf(a.id);
    // Solde Tara de la boutique.
    await ctx.prisma.$transaction((tx) =>
      ledger.post(tx, {
        kind: 'PAYMENT_RECEIVED',
        description: 'Recharge de test',
        idempotencyKey: `test:${randomUUID()}`,
        postings: [
          { account: PLATFORM_ACCOUNTS.mobileMoney, amount: 20_000 },
          { account: customerWallet(shop.userId), amount: -20_000 },
        ],
      }),
    );
    const placed = await placeOrder(ctx, shop, { feePaymentMethod: 'WALLET' });
    const created = await order(placed.id);
    expect(created).toMatchObject({ agencyId: a.id, agencyHold: 0 });
    const rider = await riderOf(a.id);
    await deliver(placed, rider);
    const share = agencyTaraShare(created.totalPrice, 2000);
    expect(await balance(agencyWallet(a.id))).toBe(created.totalPrice - share - SMS_FEE);
    expect(await balance(riderPayable(rider.riderId))).toBe(RIDER_START_BALANCE);
  });

  it('course de l’agence faite par un livreur Tara : payé à 70 %, part mise de côté rendue', async () => {
    const a = await agency();
    await fund(a.id, 5_000);
    const shop = await shopOf(a.id);
    const placed = await placeOrder(ctx, shop);
    const rider = await riderOf(null);
    await deliver(placed, rider);
    const done = await order(placed.id);
    expect(await balance(agencyWallet(a.id))).toBe(5_000);
    expect(await balance(agencyReserved(a.id))).toBe(0);
    expect(await balance(riderPayable(rider.riderId))).toBe(
      RIDER_START_BALANCE - done.totalPrice + done.riderEarning,
    );
  });

  it('course annulée : part mise de côté rendue', async () => {
    const a = await agency();
    await fund(a.id, 5_000);
    const shop = await shopOf(a.id);
    const placed = await placeOrder(ctx, shop);
    await request(ctx.http)
      .post(`/v1/orders/${placed.id}/cancel`)
      .set(shop.auth)
      .send({ reason: 'Le client a changé d’avis' })
      .expect(200);
    const cancelled = await order(placed.id);
    expect(cancelled.status).toBe('CANCELLED');
    expect(await balance(agencyWallet(a.id))).toBe(5_000);
    expect(await balance(agencyReserved(a.id))).toBe(0);
  });

  it('la base refuse tout solde négatif sur le compte d’une agence', async () => {
    const a = await agency();
    await fund(a.id, 1_000);
    await expect(
      ctx.prisma.$transaction((tx) =>
        ledger.post(tx, {
          kind: 'ADJUSTMENT',
          description: 'Essai de dette',
          idempotencyKey: `test:${randomUUID()}`,
          postings: [
            { account: agencyWallet(a.id), amount: 1_001 },
            { account: PLATFORM_ACCOUNTS.mobileMoney, amount: -1_001 },
          ],
        }),
      ),
    ).rejects.toThrow(/négatif/);
    expect(await balance(agencyWallet(a.id))).toBe(1_000);
  });

  it('page agence : code PIN, recharge, numéro de retrait et un retrait par semaine au niveau 1', async () => {
    const a = await agency();
    const headers = await portal(a.phone);
    const first = await request(ctx.http)
      .get('/v1/public/agency-portal/account')
      .set(headers)
      .expect(200);
    expect(first.body).toMatchObject({
      balance: 0,
      taraSharePercent: 20,
      smsFeePerOrder: SMS_FEE,
      withdrawalsPerWeek: 1,
      withdrawalsLeft: 1,
      frozen: null,
      pin: { set: false, lockedUntil: null },
    });

    // Recharge : l'agence paie les frais Mobile Money en plus.
    const topUp = await request(ctx.http)
      .post('/v1/public/agency-portal/account/topups')
      .set(headers)
      .send({ amount: 50_000, phone: a.phone, operator: 'MTN', key: key() })
      .expect(201);
    expect(topUp.body).toMatchObject({ purpose: 'AGENCY_TOPUP', amount: 50_000 });
    expect(topUp.body.mobileMoneyFee).toBeGreaterThan(0);
    await settlePayment(topUp.body.id);
    expect(await balance(agencyWallet(a.id))).toBe(50_000);

    // Code PIN : trop simple refusé ; ensuite exigé pour le numéro et le retrait.
    await request(ctx.http)
      .put('/v1/public/agency-portal/account/pin')
      .set(headers)
      .send({ pin: '1234' })
      .expect(400);
    await request(ctx.http)
      .put('/v1/public/agency-portal/account/pin')
      .set(headers)
      .send({ pin: '2580' })
      .expect(204);
    const noPhone = await request(ctx.http)
      .post('/v1/public/agency-portal/account/withdrawals')
      .set(headers)
      .send({ amount: 10_000, pin: '2580', key: key() })
      .expect(422);
    expect(noPhone.body.error.code).toBe('AGENCY_PAYOUT_PHONE_REQUIRED');
    await request(ctx.http)
      .put('/v1/public/agency-portal/account/payout-phone')
      .set(headers)
      .send({ phone: a.phone, operator: 'ORANGE', pin: '9999' })
      .expect(403);
    await request(ctx.http)
      .put('/v1/public/agency-portal/account/payout-phone')
      .set(headers)
      .send({ phone: a.phone, operator: 'ORANGE', pin: '2580' })
      .expect(204);

    const first_ = await request(ctx.http)
      .post('/v1/public/agency-portal/account/withdrawals')
      .set(headers)
      .send({ amount: 10_000, pin: '2580', key: key() })
      .expect(201);
    expect(first_.body).toMatchObject({ beneficiary: 'AGENCY', amount: 10_000 });
    // L'agence paie les frais de retrait.
    expect(first_.body.withdrawalFee).toBeGreaterThan(0);
    expect(await balance(agencyWallet(a.id))).toBe(40_000);
    await ctx.prisma.payout.update({
      where: { id: first_.body.id },
      data: { status: 'SUCCEEDED', completedAt: new Date() },
    });
    const second = await request(ctx.http)
      .post('/v1/public/agency-portal/account/withdrawals')
      .set(headers)
      .send({ amount: 10_000, pin: '2580', key: key() })
      .expect(422);
    expect(second.body.error.code).toBe('AGENCY_WITHDRAWAL_LIMIT');

    // Vue de l'équipe dans le back-office.
    const staff = await request(ctx.http)
      .get(`/v1/admin/agencies/${a.id}/account`)
      .set(ops.auth)
      .expect(200);
    expect(staff.body).toMatchObject({
      balance: 40_000,
      withdrawalsLeft: 0,
      payoutOperator: 'ORANGE',
    });
  });

  it('mode restreint : retraits gelés, l’argent reste sur le compte', async () => {
    const a = await agency({ papersDueAt: new Date(Date.now() - 86_400_000) });
    await fund(a.id, 40_000);
    await ctx.prisma.agency.update({
      where: { id: a.id },
      data: { payoutPhone: a.phone, payoutOperator: 'MTN' },
    });
    const headers = await portal(a.phone);
    await request(ctx.http)
      .put('/v1/public/agency-portal/account/pin')
      .set(headers)
      .send({ pin: '4826' })
      .expect(204);
    const view = await request(ctx.http)
      .get('/v1/public/agency-portal/account')
      .set(headers)
      .expect(200);
    expect(view.body.frozen).toBe('RESTRICTED');
    const frozen = await request(ctx.http)
      .post('/v1/public/agency-portal/account/withdrawals')
      .set(headers)
      .send({ pin: '4826', key: key() })
      .expect(422);
    expect(frozen.body.error.code).toBe('AGENCY_WITHDRAWALS_FROZEN');
    expect(await balance(agencyWallet(a.id))).toBe(40_000);
  });

  it('code PIN : 5 erreurs le bloquent 30 minutes ; un code SMS permet d’en choisir un autre', async () => {
    const a = await agency({ status: 'VERIFIED' });
    const headers = await portal(a.phone);
    await request(ctx.http)
      .put('/v1/public/agency-portal/account/pin')
      .set(headers)
      .send({ pin: '7391' })
      .expect(204);
    const tries: string[] = [];
    for (let i = 0; i < 5; i += 1) {
      const res = await request(ctx.http)
        .put('/v1/public/agency-portal/account/payout-phone')
        .set(headers)
        .send({ phone: a.phone, operator: 'MTN', pin: '0000' })
        .expect(403);
      tries.push(res.body.error.code as string);
    }
    expect(tries).toEqual([
      'PIN_INVALID',
      'PIN_INVALID',
      'PIN_INVALID',
      'PIN_INVALID',
      'AGENCY_PIN_LOCKED',
    ]);
    // Même le bon code est refusé pendant le blocage.
    const locked = await request(ctx.http)
      .put('/v1/public/agency-portal/account/payout-phone')
      .set(headers)
      .send({ phone: a.phone, operator: 'MTN', pin: '7391' })
      .expect(403);
    expect(locked.body.error.code).toBe('AGENCY_PIN_LOCKED');
    const fresh = await ctx.prisma.agency.findUniqueOrThrow({ where: { id: a.id } });
    expect(fresh.pinLockedUntil?.getTime()).toBeGreaterThan(Date.now() + 29 * 60_000);

    // Code oublié : nouveau code par SMS au numéro du responsable (le délai entre deux codes
    // est simulé comme écoulé).
    await ctx.prisma.otpChallenge.updateMany({
      where: { phone: a.phone },
      data: { createdAt: new Date(Date.now() - 10 * 60_000) },
    });
    const challenge = await request(ctx.http)
      .post('/v1/public/agency-portal/code')
      .send({ phone: a.phone })
      .expect(201);
    await request(ctx.http)
      .put('/v1/public/agency-portal/account/pin')
      .set(headers)
      .send({
        pin: '5172',
        challengeId: challenge.body.challengeId,
        code: otpFrom(ctx.sms, a.phone),
      })
      .expect(204);
    await request(ctx.http)
      .put('/v1/public/agency-portal/account/payout-phone')
      .set(headers)
      .send({ phone: a.phone, operator: 'MTN', pin: '5172' })
      .expect(204);
  });
});
