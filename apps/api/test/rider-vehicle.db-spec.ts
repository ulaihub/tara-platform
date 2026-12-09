import request from 'supertest';
import {
  createTestApp,
  type SignedIn,
  signIn,
  staffUser,
  type TestContext,
} from './helpers/app.js';
import {
  merchant,
  nearAkwa,
  placeOrder,
  setupDouala,
  type TestMerchant,
} from './helpers/orders.js';
import { activeRider, goOnline, resetPresence } from './helpers/riders.js';

/** Plus petit PNG valide (1 × 1 pixel). */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

describe('Ma moto (R11) et photo du profil (R10)', () => {
  let ctx: TestContext;
  let admin: SignedIn;
  let ops: SignedIn;
  let shop: TestMerchant;

  beforeAll(async () => {
    ctx = await createTestApp();
    admin = await staffUser(ctx, ['ADMIN']);
    ops = await staffUser(ctx, ['DISPATCHER']);
    await setupDouala(ctx, admin);
    shop = await merchant(ctx);
  });
  beforeEach(async () => {
    await resetPresence();
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  function setVehicle(rider: SignedIn, body: Record<string, unknown>) {
    return request(ctx.http).put('/v1/riders/me/vehicle').set(rider.auth).send(body);
  }

  it('marque « Autre » : le nom tapé est gardé, nettoyé, et seulement avec « Autre »', async () => {
    const rider = await activeRider(ctx);
    const saved = await setVehicle(rider, {
      brand: 'OTHER',
      brandOther: '  Zongshen   Super\u0007  ',
      color: 'WHITE',
    }).expect(200);
    expect(saved.body).toMatchObject({
      vehicleBrand: 'OTHER',
      vehicleBrandOther: 'Zongshen Super',
      vehicleColor: 'WHITE',
    });

    // « Autre » sans nom, nom avec une marque de la liste, nom trop long : refusés.
    await setVehicle(rider, { brand: 'OTHER', color: 'WHITE' }).expect(400);
    await setVehicle(rider, { brand: 'OTHER', brandOther: '   ', color: 'WHITE' }).expect(400);
    await setVehicle(rider, { brand: 'HONDA', brandOther: 'Zongshen', color: 'WHITE' }).expect(400);
    await setVehicle(rider, { brand: 'OTHER', brandOther: 'x'.repeat(31), color: 'WHITE' }).expect(
      400,
    );

    // Une marque de la liste efface l'ancien nom tapé.
    const listed = await setVehicle(rider, { brand: 'ZONGSHEN', color: 'WHITE' }).expect(200);
    expect(listed.body).toMatchObject({ vehicleBrand: 'ZONGSHEN', vehicleBrandOther: null });
  });

  it('marque et couleur obligatoires', async () => {
    const rider = await activeRider(ctx);
    await setVehicle(rider, { brand: null, color: 'RED' }).expect(400);
    await setVehicle(rider, { brand: 'HAOJUE', color: null }).expect(400);
    await setVehicle(rider, { color: 'RED' }).expect(400);
  });

  it('l’expéditeur voit le nom tapé à la place de « Autre »', async () => {
    const rider = await activeRider(ctx);
    await setVehicle(rider, { brand: 'OTHER', brandOther: 'Zongshen', color: 'BLUE' }).expect(200);
    await goOnline(ctx, rider, nearAkwa(0.001));
    const order = await placeOrder(ctx, shop);
    const offer = await ctx.prisma.dispatchOffer.findFirstOrThrow({
      where: { orderId: order.id, riderId: rider.riderId, outcome: 'PENDING' },
    });
    await request(ctx.http).post(`/v1/rider/offers/${offer.id}/accept`).set(rider.auth).expect(200);
    const seen = await request(ctx.http).get(`/v1/orders/${order.id}`).set(shop.auth).expect(200);
    expect(seen.body.rider).toMatchObject({
      vehicleBrand: 'OTHER',
      vehicleBrandOther: 'Zongshen',
      vehicleColor: 'BLUE',
    });
  });

  it('livreur déjà inscrit sans marque ni couleur : bloqué hors ligne jusqu’à les donner', async () => {
    const rider = await activeRider(ctx, { vehicle: false });
    const refused = await request(ctx.http)
      .put('/v1/rider/presence')
      .set(rider.auth)
      .send({ online: true, ...nearAkwa(0) })
      .expect(422);
    expect(refused.body.error.code).toBe('RIDER_NOT_ELIGIBLE');
    const state = await request(ctx.http).get('/v1/rider/presence').set(rider.auth).expect(200);
    expect(state.body.blockers).toEqual(['VEHICLE']);

    // « Autre » sans nom tapé (ancienne donnée) : toujours incomplet.
    await ctx.prisma.riderProfile.update({
      where: { id: rider.riderId },
      data: { vehicleBrand: 'OTHER', vehicleColor: 'RED' },
    });
    const still = await request(ctx.http).get('/v1/rider/presence').set(rider.auth).expect(200);
    expect(still.body.blockers).toEqual(['VEHICLE']);

    await setVehicle(rider, { brand: 'HAOJUE', color: 'RED' }).expect(200);
    await goOnline(ctx, rider, nearAkwa(0));
  });

  it('photo du profil : la dernière photo du visage validée, au livreur seulement', async () => {
    const rider = await activeRider(ctx);
    const other = await activeRider(ctx);

    // Photo envoyée mais pas encore validée : pas de photo (l'ancienne pièce de test n'a pas
    // de fichier, la nouvelle est en attente).
    await ctx.prisma.kycDocument.deleteMany({ where: { riderId: rider.riderId, type: 'SELFIE' } });
    const doc = await request(ctx.http)
      .post('/v1/riders/me/documents')
      .set(rider.auth)
      .field('type', 'SELFIE')
      .attach('file', PNG, { filename: 'visage.png', contentType: 'image/png' })
      .expect(201);
    await request(ctx.http).get('/v1/rider/me/photo').set(rider.auth).expect(404);

    await request(ctx.http)
      .post(`/v1/admin/kyc-documents/${doc.body.id}/review`)
      .set(ops.auth)
      .send({ decision: 'APPROVED' })
      .expect(200);
    const photo = await request(ctx.http).get('/v1/rider/me/photo').set(rider.auth).expect(200);
    expect(photo.headers['content-type']).toContain('image/png');
    expect(photo.headers['cache-control']).toContain('private');
    expect(Buffer.compare(photo.body as Buffer, PNG)).toBe(0);

    // L'autre livreur lit sa propre photo (ici sans fichier), jamais celle du premier.
    const theirs = await request(ctx.http).get('/v1/rider/me/photo').set(other.auth);
    expect(theirs.status).not.toBe(200);

    // Un expéditeur sans dossier de livreur : rien.
    const stranger = await signIn(ctx);
    await request(ctx.http).get('/v1/rider/me/photo').set(stranger.auth).expect(403);
    await request(ctx.http).get('/v1/rider/me/photo').expect(401);
  });
});
