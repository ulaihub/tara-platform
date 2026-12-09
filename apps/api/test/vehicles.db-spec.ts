import request from 'supertest';
import { createTestApp, type SignedIn, staffUser, type TestContext } from './helpers/app.js';
import { PLACES } from './helpers/geo.js';
import {
  DOUALA_CAR_GRID,
  DOUALA_TRICYCLE_GRID,
  DOUALA_VAN_GRID,
  merchant,
  nearAkwa,
  placeOrder,
  setupDouala,
  type TestMerchant,
} from './helpers/orders.js';
import { activeRider, goOnline, resetPresence, type TestRider } from './helpers/riders.js';

/**
 * Livreurs en voiture et en utilitaire (R12) : grilles par véhicule créées inactives, choix
 * du véhicule par l'expéditeur, motos d'abord puis voitures en renfort (refus sans effet sur
 * la fiabilité), pièces selon le véhicule, « Mon véhicule ».
 */
describe('Voitures et utilitaires (R12)', () => {
  let ctx: TestContext;
  let admin: SignedIn;
  let ops: SignedIn;
  let shop: TestMerchant;

  beforeAll(async () => {
    ctx = await createTestApp();
    admin = await staffUser(ctx, ['ADMIN']);
    ops = await staffUser(ctx, ['DISPATCHER']);
    await setupDouala(ctx, admin);
    await deactivate();
    shop = await merchant(ctx);
  });
  beforeEach(async () => {
    await resetPresence();
  });
  afterAll(async () => {
    await resetPresence();
    await deactivate();
    await ctx.app.close();
  });

  /** Base partagée entre les fichiers : seules les grilles moto restent actives. */
  async function deactivate(): Promise<void> {
    await ctx.prisma.pricingGrid.updateMany({
      where: { city: 'Douala', vehicleType: { in: ['TRICYCLE', 'CAR', 'VAN'] }, active: true },
      data: { active: false },
    });
  }

  async function openGrid(grid: Record<string, unknown>): Promise<void> {
    await request(ctx.http).post('/v1/admin/pricing-grids').set(admin.auth).send(grid).expect(201);
  }

  async function onlineRider(
    offset: number,
    vehicleType: 'MOTORBIKE' | 'TRICYCLE' | 'CAR' | 'VAN',
  ): Promise<TestRider> {
    const rider = await activeRider(ctx, { vehicleType });
    await goOnline(ctx, rider, nearAkwa(offset));
    return rider;
  }

  const quote = (extra: Record<string, unknown>) =>
    request(ctx.http)
      .post('/v1/orders/quote')
      .set(shop.auth)
      .send({ pickup: PLACES.akwa, dropoff: PLACES.bonamoussadi, packageSize: 'M', ...extra });

  it('prix voiture et utilitaire seulement une fois leur grille activée', async () => {
    // Grilles en pause : la moto seule, la voiture refusée avec un message clair.
    const moto = await quote({}).expect(200);
    expect(moto.body).toMatchObject({ vehicleType: 'MOTORBIKE', vehicleOptions: ['MOTORBIKE'] });
    const closed = await quote({ vehicleType: 'CAR' }).expect(422);
    expect(closed.body.error.code).toBe('VEHICLE_UNAVAILABLE');

    await openGrid(DOUALA_CAR_GRID);
    await openGrid(DOUALA_VAN_GRID);
    const options = await quote({}).expect(200);
    expect(options.body.vehicleOptions).toEqual(['MOTORBIKE', 'CAR']);
    // Prix voiture : 3 000 F entre 5 et 10 km (montants du 08/12).
    const car = await quote({ vehicleType: 'CAR' }).expect(200);
    expect(car.body).toMatchObject({ vehicleType: 'CAR', basePrice: 3000 });

    // Pas d'utilitaire pour un colis ordinaire, pas de voiture pour un gros objet.
    const vanForM = await quote({ vehicleType: 'VAN' }).expect(422);
    expect(vanForM.body.error.code).toBe('VEHICLE_NOT_FOR_SIZE');
    const carForBulky = await quote({ packageSize: 'BULKY', vehicleType: 'CAR' }).expect(422);
    expect(carForBulky.body.error.code).toBe('VEHICLE_NOT_FOR_SIZE');

    // Gros objet sans tricycle : l'utilitaire directement, manutention 2 500 F.
    const bulky = await quote({ packageSize: 'BULKY', loadingHelp: true }).expect(200);
    expect(bulky.body).toMatchObject({
      vehicleType: 'VAN',
      vehicleOptions: ['VAN'],
      basePrice: 7500,
      surcharges: [{ code: 'HANDLING', amount: 2500 }],
      totalPrice: 10_000,
    });
    // Tricycle ouvert : il passe en premier (moins cher), l'utilitaire au choix.
    await openGrid(DOUALA_TRICYCLE_GRID);
    const cheaper = await quote({ packageSize: 'BULKY' }).expect(200);
    expect(cheaper.body).toMatchObject({
      vehicleType: 'TRICYCLE',
      vehicleOptions: ['TRICYCLE', 'VAN'],
    });
    const chosen = await quote({ packageSize: 'BULKY', vehicleType: 'VAN' }).expect(200);
    expect(chosen.body.vehicleType).toBe('VAN');
  });

  it('une course voiture va à une voiture, avec 70 % au livreur', async () => {
    const moto = await onlineRider(0.001, 'MOTORBIKE');
    const car = await onlineRider(0.006, 'CAR');
    const order = await placeOrder(ctx, shop, { vehicleType: 'CAR', isFragile: true });
    const stored = await ctx.prisma.order.findUniqueOrThrow({
      where: { id: order.id },
      include: { pricingGrid: true },
    });
    expect(stored.pricingGrid.vehicleType).toBe('CAR');
    expect(stored.riderEarning).toBe(Math.floor(stored.totalPrice * 0.7));
    const offers = await ctx.prisma.dispatchOffer.findMany({
      where: { orderId: order.id, outcome: 'PENDING' },
    });
    expect(offers.map((offer) => [offer.riderId, offer.backup])).toEqual([[car.riderId, false]]);
    // Acceptée : la page de suivi montre type, marque, couleur et plaque.
    const offer = await ctx.prisma.dispatchOffer.findFirstOrThrow({
      where: { orderId: order.id, riderId: car.riderId },
    });
    await request(ctx.http).post(`/v1/rider/offers/${offer.id}/accept`).set(car.auth).expect(200);
    const tracked = await request(ctx.http)
      .get(`/v1/public/tracking/${stored.trackingToken}`)
      .expect(200);
    expect(tracked.body.rider).toMatchObject({
      vehicleType: 'CAR',
      vehicleBrand: 'TOYOTA',
      vehicleColor: 'RED',
    });
    // La moto, même plus proche, ne la reçoit jamais, même à la main.
    const manual = await request(ctx.http)
      .post(`/v1/admin/orders/${order.id}/assign`)
      .set(ops.auth)
      .send({ riderId: moto.riderId })
      .expect(422);
    expect(manual.body.error.code).toBe('VEHICLE_NOT_SUITABLE');
  });

  it('course moto : la moto d’abord, même plus loin que la voiture', async () => {
    await onlineRider(0.001, 'CAR');
    const moto = await onlineRider(0.008, 'MOTORBIKE');
    const order = await placeOrder(ctx, shop);
    const offers = await ctx.prisma.dispatchOffer.findMany({
      where: { orderId: order.id, outcome: 'PENDING' },
    });
    expect(offers.map((offer) => offer.riderId)).toEqual([moto.riderId]);
  });

  it('aucune moto : la voiture en renfort, au prix moto, refus sans effet sur la fiabilité', async () => {
    const car = await onlineRider(0.002, 'CAR');
    const order = await placeOrder(ctx, shop);
    const stored = await ctx.prisma.order.findUniqueOrThrow({
      where: { id: order.id },
      include: { pricingGrid: true },
    });
    expect(stored.pricingGrid.vehicleType).toBe('MOTORBIKE');
    const offer = await ctx.prisma.dispatchOffer.findFirstOrThrow({
      where: { orderId: order.id, outcome: 'PENDING' },
    });
    expect(offer).toMatchObject({ riderId: car.riderId, backup: true });

    await request(ctx.http).post(`/v1/rider/offers/${offer.id}/decline`).set(car.auth).expect(204);
    const reliability = await request(ctx.http)
      .get(`/v1/admin/riders/${car.riderId}/reliability`)
      .set(admin.auth)
      .expect(200);
    expect(reliability.body.last30Days.offers).toMatchObject({ declined: 0 });
  });

  it('Mon véhicule : passer en voiture demande le permis B et la visite technique', async () => {
    const rider = await activeRider(ctx);
    const vehicle = (body: Record<string, unknown>) =>
      request(ctx.http).put('/v1/riders/me/vehicle').set(rider.auth).send(body);
    // Une marque de moto ne va pas avec une voiture.
    const mismatch = await vehicle({ type: 'CAR', brand: 'HAOJUE', color: 'WHITE' }).expect(422);
    expect(mismatch.body.error.code).toBe('VEHICLE_BRAND_MISMATCH');

    const saved = await vehicle({
      type: 'CAR',
      brand: 'TOYOTA',
      color: 'WHITE',
      plateNumber: 'lt 456 cc',
    }).expect(200);
    expect(saved.body).toMatchObject({
      vehicleType: 'CAR',
      vehicleBrand: 'TOYOTA',
      plateNumber: 'LT 456 CC',
    });
    expect(saved.body.missingDocuments).toEqual(['DRIVING_LICENSE_B', 'TECHNICAL_INSPECTION']);
    const state = await request(ctx.http).get('/v1/rider/presence').set(rider.auth).expect(200);
    expect(state.body.blockers).toEqual([
      'DOCUMENT_DRIVING_LICENSE_B',
      'DOCUMENT_TECHNICAL_INSPECTION',
    ]);
    // Sans type : le véhicule actuel est gardé.
    const same = await vehicle({ brand: 'HYUNDAI', color: 'GREY' }).expect(200);
    expect(same.body.vehicleType).toBe('CAR');
  });

  it('pièces à fournir selon le véhicule, assurance des marchandises conseillée', async () => {
    const rider = await activeRider(ctx);
    const res = await request(ctx.http)
      .get('/v1/riders/requirements?vehicleType=VAN')
      .set(rider.auth)
      .expect(200);
    const types = (res.body as { types: { type: string }[]; optional: boolean }[]).map((group) => [
      group.types.map((t) => t.type).join('|'),
      group.optional,
    ]);
    expect(types).toContainEqual(['DRIVING_LICENSE_B', false]);
    expect(types).toContainEqual(['TECHNICAL_INSPECTION', false]);
    expect(types).toContainEqual(['GOODS_INSURANCE', true]);
    expect(types).not.toContainEqual(['DRIVING_LICENSE', false]);
    const moto = await request(ctx.http).get('/v1/riders/requirements').set(rider.auth).expect(200);
    expect(JSON.stringify(moto.body)).not.toContain('TECHNICAL_INSPECTION');
  });
});
