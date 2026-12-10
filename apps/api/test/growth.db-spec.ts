import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { newAgencyCode } from '../src/agencies/agency-code.js';
import {
  agencyTaraShare,
  agencyWallet,
  PLATFORM_ACCOUNTS,
} from '../src/finance/ledger.accounts.js';
import { LedgerService } from '../src/finance/ledger.service.js';
import { cameroonDate } from '../src/common/time.js';
import {
  EXPENSE_ACCOUNT_CODES,
  monthRange,
  REVENUE_ACCOUNT_CODES,
} from '../src/metrics/growth.service.js';
import {
  createTestApp,
  otpFrom,
  randomPhone,
  type SignedIn,
  staffUser,
  type TestContext,
} from './helpers/app.js';
import { merchant, type PlacedOrder, placeOrder, setupDouala } from './helpers/orders.js';
import { activeRider, type TestRider } from './helpers/riders.js';

const SMS_FEE = 50;
const month = (): string => cameroonDate(new Date()).slice(0, 7);

/**
 * Tableaux de bord (H11b) : évolution de Tara (gains par origine, coûts, croissance,
 * classement des agences, virements) et « Mon activité » de chaque agence.
 */
describe('Tableaux de bord (H11b)', () => {
  let ctx: TestContext;
  let admin: SignedIn;
  let finance: SignedIn;
  let ops: SignedIn;
  let ledger: LedgerService;

  beforeAll(async () => {
    ctx = await createTestApp();
    admin = await staffUser(ctx, ['ADMIN']);
    finance = await staffUser(ctx, ['FINANCE']);
    ops = await staffUser(ctx, ['DISPATCHER']);
    await setupDouala(ctx, admin);
    ledger = ctx.app.get(LedgerService);
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  async function agency() {
    const phone = randomPhone();
    const created = await ctx.prisma.agency.create({
      data: {
        name: `Agence ${randomUUID().slice(0, 4)}`,
        code: newAgencyCode(),
        managerName: 'Responsable Fictif',
        managerPhone: phone,
        status: 'VERIFIED',
      },
    });
    await ctx.prisma.$transaction((tx) =>
      ledger.post(tx, {
        kind: 'PAYMENT_RECEIVED',
        description: 'Recharge de test',
        idempotencyKey: `test:${randomUUID()}`,
        postings: [
          { account: PLATFORM_ACCOUNTS.mobileMoney, amount: 20_000 },
          { account: agencyWallet(created.id), amount: -20_000 },
        ],
      }),
    );
    const shop = await merchant(ctx);
    await ctx.prisma.merchantProfile.update({
      where: { userId: shop.userId },
      data: { agencyId: created.id },
    });
    return { ...created, phone, shop };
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

  /** Gains et coûts du mois en cours, lus directement dans le grand livre. */
  async function ledgerTotals() {
    const from = monthRange(1, new Date()).from;
    const [row] = await ctx.prisma.$queryRaw<{ revenue: bigint | null; expense: bigint | null }[]>`
      SELECT SUM(CASE WHEN a.type = 'REVENUE' THEN -p.amount END)::bigint AS revenue,
             SUM(CASE WHEN a.type = 'EXPENSE' THEN p.amount END)::bigint AS expense
        FROM ledger_postings p JOIN ledger_accounts a ON a.id = p.account_id
       WHERE a.owner_type = 'PLATFORM' AND p.created_at >= ${from}`;
    return { revenue: Number(row?.revenue ?? 0), expense: Number(row?.expense ?? 0) };
  }

  const growth = async (who: SignedIn = finance, query = '') =>
    (await request(ctx.http).get(`/v1/admin/metrics/growth${query}`).set(who.auth).expect(200))
      .body;

  it('tous les comptes de produits et de charges sont classés par origine', async () => {
    const accounts = await ctx.prisma.ledgerAccount.findMany({
      where: { ownerType: 'PLATFORM', type: { in: ['REVENUE', 'EXPENSE'] } },
      select: { code: true, type: true },
    });
    for (const account of accounts) {
      const known = account.type === 'REVENUE' ? REVENUE_ACCOUNT_CODES : EXPENSE_ACCOUNT_CODES;
      expect(known).toContain(account.code);
    }
  });

  it('gains par origine : course d’agence et course Tara, totaux égaux au grand livre', async () => {
    const before = (await growth()).months.at(-1);
    const a = await agency();
    // Course de l'agence faite par son livreur : part de l'agence.
    const own = await placeOrder(ctx, a.shop);
    await deliver(own, await riderOf(a.id));
    // Course d'un expéditeur sans agence : commission de Tara.
    const plain = await placeOrder(ctx, await merchant(ctx));
    await deliver(plain, await riderOf(null));

    const body = await growth(admin);
    expect(body.months).toHaveLength(6);
    const now = body.months.at(-1);
    expect(now.month).toBe(month());
    const ownOrder = await ctx.prisma.order.findUniqueOrThrow({ where: { id: own.id } });
    const plainOrder = await ctx.prisma.order.findUniqueOrThrow({ where: { id: plain.id } });
    expect(now.revenue.agencies - before.revenue.agencies).toBe(
      agencyTaraShare(ownOrder.totalPrice, 2000),
    );
    expect(now.revenue.agencySms - before.revenue.agencySms).toBe(SMS_FEE);
    expect(now.revenue.taraOrders - before.revenue.taraOrders).toBe(
      plainOrder.totalPrice - plainOrder.riderEarning,
    );
    expect(now.delivered - before.delivered).toBe(2);

    // Les totaux par origine retombent exactement sur le grand livre.
    const totals = await ledgerTotals();
    expect(now.revenue.total).toBe(totals.revenue);
    expect(now.costs.total).toBe(totals.expense);
    expect(now.net).toBe(totals.revenue - totals.expense);
    const parts = now.revenue;
    expect(
      parts.taraOrders + parts.agencies + parts.agencySms + parts.codFees + parts.mobileMoneyFees,
    ).toBe(parts.total);

    // Classement : l'agence y figure avec sa course, son chiffre d'affaires et la part de Tara.
    const row = body.agencies.items.find((item: { agencyId: string }) => item.agencyId === a.id);
    expect(row).toMatchObject({
      byOwnRiders: 1,
      byTaraRiders: 0,
      turnover: ownOrder.totalPrice,
      taraShare: agencyTaraShare(ownOrder.totalPrice, 2000) + SMS_FEE,
      riders: 1,
    });
    expect(body.agencies.month).toBe(month());
    expect(Array.isArray(body.sweeps)).toBe(true);
  });

  it('période de 12 mois, mois du classement au choix, réservé à la direction et la finance', async () => {
    const body = await growth(finance, '?months=12&month=2020-01');
    expect(body.months).toHaveLength(12);
    expect(body.agencies).toEqual({ month: '2020-01', items: [] });
    await request(ctx.http).get('/v1/admin/metrics/growth?months=7').set(admin.auth).expect(400);
    await request(ctx.http)
      .get('/v1/admin/metrics/growth?month=2026-13')
      .set(admin.auth)
      .expect(400);
    await request(ctx.http).get('/v1/admin/metrics/growth').set(ops.auth).expect(403);
  });

  it('Mon activité : ses courses par livreur, sa part, ses meilleurs livreurs, jamais ceux des autres', async () => {
    const a = await agency();
    const other = await agency();
    const mine = await riderOf(a.id);
    const theirs = await riderOf(other.id);
    const tara = await riderOf(null);
    const first = await placeOrder(ctx, a.shop);
    await deliver(first, mine);
    const second = await placeOrder(ctx, a.shop);
    await deliver(second, mine);
    // Course de l'agence prise par un livreur Tara : comptée à part, rien pour l'agence.
    const third = await placeOrder(ctx, a.shop);
    await deliver(third, tara);
    // Course de l'autre agence : jamais visible.
    await deliver(await placeOrder(ctx, other.shop), theirs);

    const session = await portal(a.phone);
    const res = await request(ctx.http)
      .get('/v1/public/agency-portal/activity')
      .set(session)
      .expect(200);
    expect(res.body.months).toHaveLength(6);
    const prices = await ctx.prisma.order.findMany({
      where: { id: { in: [first.id, second.id] } },
      select: { totalPrice: true },
    });
    const turnover = prices.reduce((sum, row) => sum + row.totalPrice, 0);
    const share = prices.reduce(
      (sum, row) => sum + agencyTaraShare(row.totalPrice, 2000) + SMS_FEE,
      0,
    );
    expect(res.body.months.at(-1)).toEqual({
      month: month(),
      byOwnRiders: 2,
      byTaraRiders: 1,
      turnover,
      taraShare: share,
      net: turnover - share,
    });
    expect(res.body.topRiders).toEqual([
      expect.objectContaining({ riderId: mine.riderId, delivered: 2 }),
    ]);
    const ids = res.body.topRiders.map((rider: { riderId: string }) => rider.riderId);
    expect(ids).not.toContain(tara.riderId);
    expect(ids).not.toContain(theirs.riderId);

    await request(ctx.http).get('/v1/public/agency-portal/activity').expect(401);
    await request(ctx.http)
      .get('/v1/public/agency-portal/activity?months=3')
      .set(session)
      .expect(400);
  });
});
