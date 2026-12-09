import request from 'supertest';
import {
  type AccountSpec,
  merchantPayable,
  PLATFORM_ACCOUNTS,
} from '../src/finance/ledger.accounts.js';
import { LedgerService } from '../src/finance/ledger.service.js';
import { RevenueSweepService } from '../src/finance/revenue-sweep.service.js';
import { periodStart } from '../src/common/time.js';
import { type FakePaymentProvider, PAYMENT_PROVIDER } from '../src/payments/payment.provider.js';
import { createTestApp, type SignedIn, staffUser, type TestContext } from './helpers/app.js';

/**
 * Compte « Recettes Tara » (H11a) : chaque lundi à 8 h, la part de Tara (gains − coûts − déjà
 * viré) part vers le Mobile Money de la société, si l'argent chez le prestataire couvre tout
 * ce qui est dû aux autres. Sous 30 000 F : reporté. Frais du virement payés par Tara.
 */
describe('Compte « Recettes Tara » : virement chaque lundi', () => {
  const SWEEP_PHONE = '+237670000099';
  const OPS_PHONE = '+237690000098';
  const MARGIN = 5_000_000;
  let ctx: TestContext;
  let finance: SignedIn;
  let ledger: LedgerService;
  let sweeps: RevenueSweepService;
  let provider: FakePaymentProvider;
  // Semaines lointaines : d'autres tests datent des écritures dans les mois à venir.
  let weekIndex = 520;

  beforeAll(async () => {
    ctx = await createTestApp({
      REVENUE_SWEEP_PHONE: SWEEP_PHONE,
      REVENUE_SWEEP_NAME: 'Société Tara',
      PAYOUT_PROVIDER_MIN_AMOUNT: '30000',
      OPS_ALERT_PHONES: OPS_PHONE,
    });
    finance = await staffUser(ctx, ['FINANCE']);
    ledger = ctx.app.get(LedgerService);
    sweeps = ctx.app.get(RevenueSweepService);
    provider = ctx.app.get<FakePaymentProvider>(PAYMENT_PROVIDER);
    // Semaines futures : une base de test déjà utilisée garde ses lignes d'un lancement à l'autre.
    await ctx.prisma.revenueSweep.deleteMany();
    await ctx.prisma.revenueSweepSettings.deleteMany();
  });
  afterAll(async () => {
    await ctx.app.close();
  });
  beforeEach(async () => {
    provider.disburseFeeBps = 0;
    provider.refusingPhones.delete(SWEEP_PHONE);
    await startClean();
  });

  /** Un lundi futur à l'heure donnée (heure du Cameroun), différent pour chaque appel. */
  const nextMonday = (hour = 9): Date => {
    weekIndex += 1;
    return new Date(
      periodStart('week', new Date()).getTime() + (weekIndex * 7 * 24 + hour) * 3_600_000,
    );
  };
  const sameWeek = (monday: Date, plusHours: number) =>
    new Date(monday.getTime() + plusHours * 3_600_000);

  let entry = 0;
  const post = (postings: { account: AccountSpec; amount: number }[]) =>
    ctx.prisma.$transaction((tx) =>
      ledger.post(tx, {
        kind: 'ADJUSTMENT',
        description: 'Écriture de test (Recettes Tara)',
        idempotencyKey: `test:revenue-sweep:${Date.now()}:${(entry += 1)}`,
        postings,
      }),
    );
  /** Course terminée : la commission de Tara arrive sur le Mobile Money. */
  const commission = (amount: number) =>
    post([
      { account: PLATFORM_ACCOUNTS.mobileMoney, amount },
      { account: PLATFORM_ACCOUNTS.commission, amount: -amount },
    ]);

  /**
   * Point de départ connu malgré les autres tests : rien à virer, et l'argent chez le
   * prestataire dépasse de MARGIN ce qui est dû aux autres.
   */
  async function startClean(): Promise<void> {
    const far = new Date(Date.now() + 20 * 365 * 86_400_000);
    // Part non virée (ou perte reportée, négative) laissée par les autres tests : remise à 0.
    const before = await sweeps.figures(far);
    if (before.unswept !== 0) {
      await post([
        { account: PLATFORM_ACCOUNTS.revenueAccount, amount: before.unswept },
        { account: PLATFORM_ACCOUNTS.officeCash, amount: -before.unswept },
      ]);
    }
    const now = await sweeps.figures(far);
    const shift = MARGIN - (now.mobileMoneyBalance - now.owedToOthers);
    if (shift !== 0) {
      await post([
        { account: PLATFORM_ACCOUNTS.mobileMoney, amount: shift },
        { account: PLATFORM_ACCOUNTS.officeCash, amount: -shift },
      ]);
    }
    expect(await sweeps.figures(far)).toMatchObject({ due: 0, unswept: 0 });
  }

  it('le lundi à 8 h, la part de Tara part vers le compte de la société, une seule fois', async () => {
    const monday = nextMonday(9);
    await commission(120_000);
    // Coûts de Tara : promotions et frais Mobile Money retirés de sa part.
    await post([
      { account: PLATFORM_ACCOUNTS.promotions, amount: 15_000 },
      { account: PLATFORM_ACCOUNTS.providerFees, amount: 5_000 },
      { account: PLATFORM_ACCOUNTS.mobileMoney, amount: -20_000 },
    ]);
    const before = await ledger.balance(PLATFORM_ACCOUNTS.mobileMoney);

    // 7 h : pas encore.
    expect(await sweeps.weekly(sameWeek(monday, -2))).toBeNull();

    const sweep = await sweeps.weekly(monday);
    expect(sweep).toMatchObject({ status: 'SENT', due: 100_000, amount: 100_000 });
    const payout = await ctx.prisma.payout.findUniqueOrThrow({
      where: { id: sweep?.payoutId ?? '' },
    });
    expect(payout).toMatchObject({
      beneficiary: 'PLATFORM',
      amount: 100_000,
      charge: 0,
      phone: SWEEP_PHONE,
      operator: 'MTN',
      status: 'SUCCEEDED',
      merchantId: null,
      riderId: null,
      userId: null,
    });
    expect(await ledger.balance(PLATFORM_ACCOUNTS.mobileMoney)).toBe(before - 100_000);

    // Relancée plus tard dans la semaine, la tâche ne vire rien de plus.
    expect(await sweeps.weekly(sameWeek(monday, 30))).toBeNull();
    expect(
      await ctx.prisma.payout.count({ where: { beneficiary: 'PLATFORM', id: payout.id } }),
    ).toBe(1);
    expect((await sweeps.figures(sameWeek(monday, 30))).due).toBe(0);
  });

  it('serveur arrêté le lundi : le virement part au premier passage de la semaine', async () => {
    const monday = nextMonday(9);
    await commission(40_000);
    const sweep = await sweeps.weekly(sameWeek(monday, 24 * 2));
    expect(sweep).toMatchObject({ status: 'SENT', amount: 40_000 });
  });

  it('les frais Mobile Money du virement sont payés par Tara : retirés du virement suivant', async () => {
    provider.disburseFeeBps = 100; // 1 %
    await commission(50_000);
    const first = await sweeps.weekly(nextMonday());
    expect(first).toMatchObject({ status: 'SENT', amount: 50_000 });
    const fee = (
      await ctx.prisma.payout.findUniqueOrThrow({ where: { id: first?.payoutId ?? '' } })
    ).fee;
    expect(fee).toBe(500);

    provider.disburseFeeBps = 0;
    await commission(40_000);
    expect(await sweeps.weekly(nextMonday())).toMatchObject({ status: 'SENT', amount: 39_500 });
  });

  it('une perte (coûts plus grands que les gains) est reprise sur la semaine suivante', async () => {
    await post([
      { account: PLATFORM_ACCOUNTS.goodwill, amount: 20_000 },
      { account: PLATFORM_ACCOUNTS.mobileMoney, amount: -20_000 },
    ]);
    expect(await sweeps.weekly(nextMonday())).toMatchObject({ status: 'NOTHING_DUE', due: 0 });
    await commission(60_000);
    expect(await sweeps.weekly(nextMonday())).toMatchObject({ status: 'SENT', amount: 40_000 });
  });

  it('sous 30 000 F, rien ne part : le montant s’ajoute à la semaine suivante', async () => {
    await commission(10_000);
    const small = await sweeps.weekly(nextMonday());
    expect(small).toMatchObject({ status: 'TOO_SMALL', due: 10_000, amount: 0, payoutId: null });

    await commission(25_000);
    expect(await sweeps.weekly(nextMonday())).toMatchObject({ status: 'SENT', amount: 35_000 });
  });

  it('si l’argent ne couvre pas ce qui est dû aux autres : pas de virement et alerte', async () => {
    await commission(60_000);
    // Ventes dues à une boutique, dont l'argent manque chez le prestataire.
    const shortfall = MARGIN + 60_000 - 1;
    await post([
      { account: merchantPayable('0193a000-0000-7000-8000-000000000001'), amount: -shortfall },
      { account: PLATFORM_ACCOUNTS.officeCash, amount: shortfall },
    ]);
    const monday = nextMonday();
    const blocked = await sweeps.weekly(monday);
    expect(blocked).toMatchObject({
      status: 'NOT_COVERED',
      due: 60_000,
      amount: 0,
      payoutId: null,
    });
    expect(blocked?.mobileMoneyBalance).toBeLessThan((blocked?.owedToOthers ?? 0) + 60_000);
    await expect.poll(() => ctx.sms.lastTo(OPS_PHONE)?.text).toMatch(/Recettes Tara.*non envoye/);

    // La tâche ne relance pas seule ; l'argent revenu, la finance relance la semaine.
    expect(await sweeps.weekly(sameWeek(monday, 1))).toBeNull();
    // Dépôt au prestataire de l'argent qui manquait.
    await post([
      { account: PLATFORM_ACCOUNTS.mobileMoney, amount: 60_000 },
      { account: PLATFORM_ACCOUNTS.officeCash, amount: -60_000 },
    ]);
    expect(await sweeps.run(sameWeek(monday, 2))).toMatchObject({
      status: 'SENT',
      amount: 60_000,
      week: blocked?.week,
    });
    expect(await ctx.prisma.revenueSweep.count({ where: { week: blocked?.week ?? '' } })).toBe(1);
  });

  it('envoi refusé par l’opérateur : la part revient, la finance relance', async () => {
    provider.refusingPhones.add(SWEEP_PHONE);
    await commission(45_000);
    const monday = nextMonday();
    const failed = await sweeps.weekly(monday);
    const payout = await ctx.prisma.payout.findUniqueOrThrow({
      where: { id: failed?.payoutId ?? '' },
    });
    expect(payout.status).toBe('FAILED');
    expect((await sweeps.figures(monday)).due).toBe(45_000);

    provider.refusingPhones.delete(SWEEP_PHONE);
    const again = await sweeps.run(sameWeek(monday, 1));
    expect(again).toMatchObject({ status: 'SENT', amount: 45_000 });
    expect(again.payoutId).not.toBe(payout.id);
    // Un virement réussi ne se relance pas : aucune nouvelle demande.
    const twice = await sweeps.run(sameWeek(monday, 2));
    expect(twice.payoutId).toBe(again.payoutId);
  });

  it('la finance suspend les virements, voit le relevé et l’exporte', async () => {
    await request(ctx.http)
      .put('/v1/admin/finance/revenue-sweeps/pause')
      .set(finance.auth)
      .send({ paused: true })
      .expect(200)
      .expect(({ body }) => expect(body).toMatchObject({ paused: true, hour: 8 }));
    await commission(70_000);
    const monday = nextMonday();
    expect(await sweeps.weekly(monday)).toMatchObject({ status: 'PAUSED', amount: 0 });

    const page = await request(ctx.http)
      .put('/v1/admin/finance/revenue-sweeps/pause')
      .set(finance.auth)
      .send({ paused: false })
      .expect(200);
    expect(page.body.paused).toBe(false);
    // Numéro jamais affiché en entier.
    expect(page.body.account).toBe('+23767•••••99');
    expect(await sweeps.run(sameWeek(monday, 1))).toMatchObject({ status: 'SENT', amount: 70_000 });

    const list = await request(ctx.http)
      .get('/v1/admin/finance/revenue-sweeps')
      .set(finance.auth)
      .expect(200);
    expect(list.body.items[0]).toMatchObject({
      status: 'SENT',
      amount: 70_000,
      payoutStatus: 'SUCCEEDED',
    });
    const csv = await request(ctx.http)
      .get('/v1/admin/finance/revenue-sweeps/export.csv')
      .set(finance.auth)
      .expect(200)
      .expect('Content-Type', /text\/csv/);
    expect(csv.text).toMatch(/Semaine du;Décision;Part de Tara due/);
    expect(csv.text).toMatch(/;Envoyé;70000;70000;0;Reçu;/);

    // Réservé à la finance.
    const support = await staffUser(ctx, ['SUPPORT']);
    await request(ctx.http).get('/v1/admin/finance/revenue-sweeps').set(support.auth).expect(403);
  });

  it('la finance relance la semaine en cours depuis le back-office', async () => {
    const response = await request(ctx.http)
      .post('/v1/admin/finance/revenue-sweeps/run')
      .set(finance.auth)
      .expect(200);
    expect(response.body.status).toMatch(/SENT|NOTHING_DUE|TOO_SMALL/);
  });
});
