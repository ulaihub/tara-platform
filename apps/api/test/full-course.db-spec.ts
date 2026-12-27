import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { cameroonDate } from '../src/common/time.js';
import { DispatchService } from '../src/dispatch/dispatch.service.js';
import { merchantPayable, riderPayable } from '../src/finance/ledger.accounts.js';
import { PayoutsService } from '../src/finance/payouts.service.js';
import { LEGAL_TEXTS } from '../src/legal/legal-texts.generated.js';
import { type FakePaymentProvider, PAYMENT_PROVIDER } from '../src/payments/payment.provider.js';
import { PaymentsService } from '../src/payments/payments.service.js';
import { requiredDocuments } from '../src/riders/riders.schemas.js';
import {
  createTestApp,
  type SignedIn,
  signIn,
  staffUser,
  type TestContext,
} from './helpers/app.js';
import { ownDiscrepancies } from './helpers/finance.js';
import { ensureDoualaServiceArea, PLACES } from './helpers/geo.js';
import { merchant, nearAkwa, placeOrder } from './helpers/orders.js';
import { goOnline, proofPhoto, resetPresence, TINY_JPEG } from './helpers/riders.js';

/**
 * Grille validée par le porteur (docs/DECISIONS.md, « Prix et partage ») : 1 000 F jusqu'à
 * 5 km, +100 F/km jusqu'à 10 km, +50 F/km au-delà, 70 % au livreur. Sans supplément de nuit :
 * les montants attendus sont les mêmes à toute heure.
 */
const VALIDATED_GRID = {
  name: 'Douala moto (course complète)',
  city: 'Douala',
  riderShareBps: 7000,
  perKmBeyondLastTier: 50,
  tiers: [
    { upToMeters: 5_000, price: 1000 },
    { upToMeters: 6_000, price: 1100 },
    { upToMeters: 7_000, price: 1200 },
    { upToMeters: 8_000, price: 1300 },
    { upToMeters: 9_000, price: 1400 },
    { upToMeters: 10_000, price: 1500 },
  ],
  surcharges: [],
  activate: true,
};

/**
 * Montants attendus, écrits à la main d'après les règles validées : jamais relus du serveur,
 * sinon une erreur de calcul passerait inaperçue.
 */
const SALE = 10_000; // Vente encaissée chez le destinataire.
const PRICE = 1_400; // Akwa → Bonamoussadi : 8,9 km.
const RIDER_SHARE = 980; // 70 % de 1 400.
const TARA_SHARE = 420; // 30 % de 1 400.
const SALE_FEE = 250; // 2 % de 10 000 = 200, minimum 250.
const SHOP_NET = 9_750; // 10 000 − 250.

const OFFICE_TOP_UP = 5_000; // Premier solde : trop bas pour 11 400 F d'espèces.
const FIRST_TOP_UP = 6_000; // Total 11 000 : couvre la vente, pas les frais ; il manque 400 F.
const SECOND_TOP_UP = 1_000; // Total 12 000 : suffisant.
const RIDER_FINAL = 1_580; // 12 000 − 1 400 − 10 000 + 980.

const binary = (
  res: request.Response,
  callback: (error: Error | null, body: Buffer) => void,
): void => {
  const chunks: Buffer[] = [];
  res.on('data', (chunk: Buffer) => chunks.push(chunk));
  res.on('end', () => callback(null, Buffer.concat(chunks)));
};

/** Textes du relevé, dans l'ordre (PDF non compressé, écrit par `finance/pdf.ts`). */
function pdfTexts(pdf: Buffer): string[] {
  return [...pdf.toString('latin1').matchAll(/ Td \((.*)\) Tj ET/g)].map((match) =>
    (match[1] ?? '').replace(/\\(.)/g, '$1').replaceAll('\u0092', '’'),
  );
}

const otherCode = (code: string): string => (code === '0000' ? '1111' : '0000');

/**
 * Course complète d'une seule traite (L13, recette C1) : inscription du livreur, commande,
 * solde du livreur trop bas puis rechargé, attribution, enlèvement, livraison, reversement et
 * relevé. Tout passe par les routes de l'API, comme les apps ; la base n'est que relue, à la
 * fin, pour contrôler le grand livre. Seuls les comptes de l'équipe sont créés en base, et les
 * tâches de fond (recherche, reversement de 18 h) lancées à la main : elles sont coupées ici.
 */
describe('Course complète, de la commande au relevé (L13, recette C1)', () => {
  let ctx: TestContext;
  let admin: SignedIn;
  let ops: SignedIn;
  let finance: SignedIn;
  let provider: FakePaymentProvider;
  const since = new Date();

  beforeAll(async () => {
    ctx = await createTestApp();
    admin = await staffUser(ctx, ['ADMIN']);
    ops = await staffUser(ctx, ['DISPATCHER']);
    finance = await staffUser(ctx, ['FINANCE']);
    provider = ctx.app.get<FakePaymentProvider>(PAYMENT_PROVIDER);
    await ensureDoualaServiceArea(ctx, admin);
    await request(ctx.http)
      .post('/v1/admin/pricing-grids')
      .set(admin.auth)
      .send(VALIDATED_GRID)
      .expect(201);
    await resetPresence();
  });
  afterAll(async () => {
    await resetPresence();
    await ctx.app.close();
  });

  const get = async (user: SignedIn, path: string) =>
    (await request(ctx.http).get(path).set(user.auth).expect(200)).body;

  /** Inscription comme dans l'app livreur : nom, conditions, moto, pièces, puis validation. */
  async function registerRider(): Promise<SignedIn & { riderId: string }> {
    const user = await signIn(ctx);
    await request(ctx.http)
      .patch('/v1/me')
      .set(user.auth)
      .send({ fullName: 'Livreur Fictif' })
      .expect(200);
    const applied = await request(ctx.http)
      .post('/v1/riders/apply')
      .set(user.auth)
      .send({
        vehicleType: 'MOTORBIKE',
        plateNumber: `LT ${randomUUID().slice(0, 6).toUpperCase()}`,
        vehicleBrand: 'HAOJUE',
        vehicleColor: 'RED',
      })
      .expect(201);
    const riderId = applied.body.id as string;
    await request(ctx.http)
      .post('/v1/me/terms?app=rider')
      .set(user.auth)
      .send({ versions: { livreurs: LEGAL_TEXTS.livreurs.version } })
      .expect(204);
    for (const group of requiredDocuments('MOTORBIKE')) {
      await request(ctx.http)
        .post('/v1/riders/me/documents')
        .set(user.auth)
        .field('type', group[0] ?? '')
        .field('expiresOn', cameroonDate(new Date(Date.now() + 365 * 86_400_000)))
        .attach('file', TINY_JPEG, { filename: 'piece.jpg', contentType: 'image/jpeg' })
        .expect(201);
    }
    // Pas de validation tant que les pièces ne sont pas examinées.
    const approve = () =>
      request(ctx.http)
        .post(`/v1/admin/riders/${riderId}/decision`)
        .set(admin.auth)
        .send({ decision: 'APPROVE' });
    await approve().expect(422);
    const file = await get(ops, `/v1/admin/riders/${riderId}`);
    for (const { id } of file.documentHistory as { id: string }[]) {
      await request(ctx.http)
        .post(`/v1/admin/kyc-documents/${id}/review`)
        .set(ops.auth)
        .send({ decision: 'APPROVED' })
        .expect(200);
    }
    await approve().expect(200);
    return { ...user, riderId };
  }

  /** Recharge Mobile Money du livreur, confirmée sur son téléphone (notification signée). */
  async function topUp(rider: SignedIn, amount: number): Promise<void> {
    const asked = await request(ctx.http)
      .post('/v1/rider/topups')
      .set(rider.auth)
      .set('Idempotency-Key', randomUUID())
      .send({ amount, phone: rider.phone, operator: 'MTN' })
      .expect(201);
    const operation = [...provider.operations.values()].find(
      (candidate) => candidate.reference === asked.body.id,
    );
    if (!operation) throw new Error('Demande de paiement absente chez le prestataire');
    const { body, signature } = await provider.settle(operation.providerReference, 'SUCCEEDED');
    await request(ctx.http)
      .post('/v1/webhooks/payments/fake')
      .set('Content-Type', 'application/json')
      .set('X-Fake-Signature', signature)
      .send(body)
      .expect(200);
  }

  it('commande, solde trop bas, recharge, attribution, enlèvement, livraison, reversement, relevé', async () => {
    // --- Préparation : boutique et livreur inscrits, 5 000 F remis au bureau ---------------
    const shop = await merchant(ctx);
    const rider = await registerRider();
    await request(ctx.http)
      .post(`/v1/admin/finance/riders/${rider.riderId}/topups`)
      .set(finance.auth)
      .set('Idempotency-Key', randomUUID())
      .send({ amount: OFFICE_TOP_UP, note: 'Espèces remises au bureau (test)' })
      .expect(201);
    await goOnline(ctx, rider, nearAkwa(0.001));

    // --- Commande ---------------------------------------------------------------------------
    const order = await placeOrder(ctx, shop, { codAmount: SALE });
    const statusForShop = async () => (await get(shop, `/v1/orders/${order.id}`)).status;
    expect(await statusForShop()).toBe('SEARCHING_RIDER');
    expect((await get(shop, `/v1/orders/${order.id}`)).pricing.totalPrice).toBe(PRICE);

    // --- Solde du livreur trop bas ------------------------------------------------------------
    // Nouvelle recherche, comme la tâche de fond, pour cette commande seulement : d'autres tests
    // laissent des courses sans livreur dans la base partagée.
    const search = () => ctx.app.get(DispatchService).runRound(order.id);
    const offers = () => get(rider, '/v1/rider/offers');
    const wallet = () => get(rider, '/v1/rider/wallet');
    const whyNot = async (): Promise<string[] | undefined> =>
      (
        (await get(ops, `/v1/admin/orders/${order.id}/candidates`)) as {
          riderId: string;
          ineligibleBecause: string[];
        }[]
      ).find((candidate) => candidate.riderId === rider.riderId)?.ineligibleBecause;
    const assignByHand = () =>
      request(ctx.http)
        .post(`/v1/admin/orders/${order.id}/assign`)
        .set(ops.auth)
        .send({ riderId: rider.riderId });

    const expectNotOffered = async (balance: number) => {
      await search();
      expect(await offers()).toEqual([]);
      expect(await whyNot()).toEqual(['BALANCE_TOO_LOW']);
      // Le dispatch ne peut pas non plus la lui confier de force.
      const refused = await assignByHand().expect(422);
      expect(refused.body.error.code).toBe('RIDER_BALANCE_TOO_LOW');
      // La commande attend toujours un livreur, et rien n'a bougé sur le solde.
      expect(await statusForShop()).toBe('SEARCHING_RIDER');
      expect(await wallet()).toMatchObject({ earnings: balance, reserved: 0, available: balance });
    };
    await expectNotOffered(OFFICE_TOP_UP);
    // 11 000 F : assez pour la vente, pas pour la vente et les frais en espèces.
    await topUp(rider, FIRST_TOP_UP);
    await expectNotOffered(OFFICE_TOP_UP + FIRST_TOP_UP);

    // --- Recharge suffisante : la même course lui est proposée, il l'accepte --------------------
    await topUp(rider, SECOND_TOP_UP);
    const funded = OFFICE_TOP_UP + FIRST_TOP_UP + SECOND_TOP_UP;
    await search();
    const [offer, ...others] = await offers();
    expect(others).toEqual([]);
    expect(offer).toMatchObject({
      orderId: order.id,
      riderEarning: RIDER_SHARE,
      approachBonus: 0,
      boostBonus: 0,
      codAmount: SALE,
      cashFee: PRICE,
    });
    await request(ctx.http).post(`/v1/rider/offers/${offer.id}/accept`).set(rider.auth).expect(200);
    expect(await statusForShop()).toBe('ASSIGNED');
    expect(await wallet()).toMatchObject({
      earnings: funded,
      reserved: SALE + PRICE,
      available: funded - SALE - PRICE,
    });

    // --- Enlèvement : code exigé --------------------------------------------------------------
    const act = (action: string, body: Record<string, unknown>) =>
      request(ctx.http).post(`/v1/rider/orders/${order.id}/${action}`).set(rider.auth).send(body);
    const parcelPhoto = await proofPhoto(ctx, rider);
    await act('arrived', PLACES.akwa).expect(200);
    const pickup = { photoKey: parcelPhoto, ...PLACES.akwa };
    const wrongPickup = await act('pickup', {
      ...pickup,
      pickupCode: otherCode(order.pickupCode),
    }).expect(422);
    expect(wrongPickup.body.error.code).toBe('PICKUP_CODE_INVALID');
    expect(await statusForShop()).toBe('ASSIGNED');
    await act('pickup', { ...pickup, pickupCode: order.pickupCode }).expect(200);
    expect(await statusForShop()).toBe('PICKED_UP');
    // Frais reçus en espèces : pris sur son solde ; seule la vente reste mise de côté.
    expect(await wallet()).toMatchObject({ earnings: funded - PRICE, reserved: SALE });
    await act('depart', PLACES.akwa).expect(200);
    expect(await statusForShop()).toBe('IN_DELIVERY');

    // --- Livraison : argent encaissé d'abord, puis code du SMS et photo --------------------------
    const text = ctx.sms.lastTo(order.recipientPhone)?.text ?? '';
    const deliveryCode = /le code au livreur : (\d{4})/.exec(text)?.[1] ?? '';
    expect(deliveryCode).toMatch(/^\d{4}$/);
    // Le code n'est montré ni à l'expéditeur, ni au livreur.
    for (const seen of [
      await get(shop, `/v1/orders/${order.id}`),
      await get(rider, `/v1/rider/orders/${order.id}`),
    ])
      expect(seen).not.toHaveProperty('deliveryCode');
    await act('arrived-dropoff', PLACES.bonamoussadi).expect(200);
    const handover = { photoKey: await proofPhoto(ctx, rider), ...PLACES.bonamoussadi };
    // Bon code, mais la vente n'est pas encore payée.
    const unpaid = await act('deliver', { ...handover, deliveryCode }).expect(409);
    expect(unpaid.body.error.code).toBe('COLLECTION_REQUIRED');
    expect((await get(rider, `/v1/rider/orders/${order.id}/collection`)).due).toEqual({
      fee: 0,
      cod: SALE,
      total: SALE,
    });
    await act('collect', { method: 'CASH' }).expect(200);
    const wrongDelivery = await act('deliver', {
      ...handover,
      deliveryCode: otherCode(deliveryCode),
    }).expect(422);
    expect(wrongDelivery.body.error.code).toBe('DELIVERY_CODE_INVALID');
    expect(await statusForShop()).toBe('IN_DELIVERY');
    await act('deliver', { ...handover, deliveryCode }).expect(200);
    expect(await statusForShop()).toBe('DELIVERED');

    // --- Partage de l'argent --------------------------------------------------------------------
    expect(await wallet()).toMatchObject({
      earnings: RIDER_FINAL,
      reserved: 0,
      cashHeld: 0,
      available: RIDER_FINAL,
    });
    expect(await get(rider, '/v1/rider/earnings?period=day')).toMatchObject({
      delivered: 1,
      earnings: RIDER_SHARE,
    });
    expect((await get(shop, '/v1/me/wallet')).merchant).toMatchObject({
      balance: SHOP_NET,
      todaySales: SALE,
      todayDeliveries: 1,
    });

    // --- Reversement du soir : une seule fois, même relancé -----------------------------------------
    const payouts = ctx.app.get(PayoutsService);
    await payouts.dailyMerchantPayouts();
    await payouts.dailyMerchantPayouts();
    const sent = (await get(shop, '/v1/me/payouts')).items;
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      beneficiary: 'MERCHANT',
      amount: SHOP_NET,
      withdrawalFee: 0,
      received: SHOP_NET,
      status: 'SUCCEEDED',
    });
    expect(provider.disbursementsFor(sent[0].id)).toBe(1);
    expect((await get(shop, '/v1/me/wallet')).merchant.balance).toBe(0);

    // --- Relevé du mois : mêmes montants que dans l'app -----------------------------------------------
    const today = cameroonDate(new Date());
    const statement = await request(ctx.http)
      .get(`/v1/me/merchant/statements/${today.slice(0, 7)}`)
      .set(shop.auth)
      .buffer(true)
      .parse(binary)
      .expect(200);
    const texts = pdfTexts(statement.body as Buffer);
    const valueOf = (label: string) => texts[texts.indexOf(label) + 1];
    expect(valueOf('Solde d’ouverture')).toBe('0 FCFA');
    expect(valueOf('Encaissements (net des frais)')).toBe('+9 750 FCFA');
    expect(valueOf('Reversements')).toBe('-9 750 FCFA');
    expect(valueOf('Contre-remboursements encaissés (1)')).toBe('10 000 FCFA');
    expect(valueOf('dont frais d’encaissement Tara (2 %, min. 250 FCFA)')).toBe('250 FCFA');
    expect(valueOf('Solde de clôture')).toBe('0 FCFA');
    expect(texts).toContain('Détail (2 lignes)');
    expect(texts).toContain(order.reference);
    const lines = (await get(shop, '/v1/me/wallet/transactions?account=merchant')).items;
    expect(lines.map((line: { amount: number }) => line.amount)).toEqual([-SHOP_NET, SHOP_NET]);

    // --- Grand livre : toutes les écritures de cette course, et elles seules ---------------------------
    const { merchantId } = await ctx.prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    const riderAccount = riderPayable(rider.riderId).code;
    const shopAccount = merchantPayable(merchantId ?? '').code;
    const entries = await ctx.prisma.journalEntry.findMany({
      where: {
        OR: [
          { orderId: order.id },
          { payoutId: sent[0].id },
          { postings: { some: { account: { code: { in: [riderAccount, shopAccount] } } } } },
        ],
      },
      include: { postings: { include: { account: true } } },
    });
    const totals = new Map<string, number>();
    for (const entry of entries) {
      expect(entry.postings.reduce((sum, posting) => sum + posting.amount, 0)).toBe(0);
      for (const { account, amount } of entry.postings)
        totals.set(account.code, (totals.get(account.code) ?? 0) + amount);
    }
    // Débit positif, crédit négatif ; les comptes revenus à zéro ne sont pas listés. Tara a
    // reçu 12 000 F, envoyé 9 750 F : il lui reste 2 250 F, dont 1 580 F au livreur.
    expect(Object.fromEntries([...totals].filter(([, total]) => total !== 0))).toEqual({
      'platform:office_cash': OFFICE_TOP_UP,
      'platform:mobile_money': FIRST_TOP_UP + SECOND_TOP_UP - SHOP_NET,
      'platform:revenue:commission': -TARA_SHARE,
      'platform:revenue:cod_fees': -SALE_FEE,
      [riderAccount]: -RIDER_FINAL,
    });

    // --- Rapprochement avec le prestataire de paiement : aucun écart -------------------------------------
    await ctx.app.get(PaymentsService).refreshPending(new Date(Date.now() + 3_600_000));
    const report = await request(ctx.http)
      .post(`/v1/admin/finance/reconciliations/${today}/run`)
      .set(finance.auth)
      .expect(200);
    expect(await ownDiscrepancies(ctx.prisma, report.body.discrepancies, since)).toEqual([]);
  });
});
