import request from 'supertest';
import {
  createTestApp,
  type SignedIn,
  signIn,
  staffUser,
  type TestContext,
} from './helpers/app.js';
import { nearAkwa, setupDouala } from './helpers/orders.js';
import { activeRider, resetPresence } from './helpers/riders.js';

/**
 * Protections du téléphone (L10) avec le vérificateur factice : jeton `fake:<cas>:<preuve>`.
 * Mode « enforce » : le livreur au téléphone modifié ne passe pas en ligne ; l'expéditeur
 * n'est jamais bloqué ; l'équipe voit le dernier résultat.
 */
describe('Protections du téléphone (L10)', () => {
  let ctx: TestContext;
  let admin: SignedIn;

  beforeAll(async () => {
    ctx = await createTestApp({ DEVICE_INTEGRITY_MODE: 'enforce' });
    admin = await staffUser(ctx, ['ADMIN']);
    await setupDouala(ctx, admin);
  });
  beforeEach(async () => {
    await resetPresence();
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  async function nonce(session: SignedIn): Promise<string> {
    const response = await request(ctx.http)
      .get('/v1/me/device-integrity/nonce')
      .set(session.auth)
      .expect(200);
    return response.body.nonce as string;
  }

  function goOnline(rider: SignedIn, proof: Record<string, unknown>) {
    return request(ctx.http)
      .put('/v1/rider/presence')
      .set(rider.auth)
      .send({ online: true, ...nearAkwa(0.001), ...proof });
  }

  it('téléphone d’origine : en ligne ; modifié, copie ou sans preuve : refusé avec la raison', async () => {
    const rider = await activeRider(ctx);
    await goOnline(rider, { integrityToken: `fake:ok:${await nonce(rider)}` }).expect(200);

    // Une seule preuve valable à la fois : demandée juste avant chaque essai.
    const cases: [string | null, boolean, string][] = [
      ['rooted', false, 'DEVICE_MODIFIED'],
      ['sideloaded', false, 'APP_NOT_FROM_PLAY'],
      [null, false, 'DEVICE_UNCHECKED'],
      // Contrôle de l'app elle-même : refusé même si Google dit oui.
      ['ok', true, 'DEVICE_MODIFIED'],
    ];
    for (const [kind, deviceModified, reason] of cases) {
      const proof = kind ? { integrityToken: `fake:${kind}:${await nonce(rider)}` } : {};
      const refused = await goOnline(rider, { ...proof, deviceModified }).expect(422);
      expect(refused.body.error).toMatchObject({
        code: 'RIDER_NOT_ELIGIBLE',
        details: { reasons: reason },
      });
    }
  });

  it('preuve rejouée refusée ; Google injoignable : le livreur passe', async () => {
    const rider = await activeRider(ctx);
    const token = `fake:ok:${await nonce(rider)}`;
    await goOnline(rider, { integrityToken: token }).expect(200);
    const replay = await goOnline(rider, { integrityToken: token }).expect(422);
    expect(replay.body.error.details).toMatchObject({ reasons: 'DEVICE_UNCHECKED' });

    await goOnline(rider, { integrityToken: `fake:error:${await nonce(rider)}` }).expect(200);
  });

  it('expéditeur : noté sans blocage ; l’équipe voit le résultat sur la fiche livreur', async () => {
    const customer = await signIn(ctx);
    const checked = await request(ctx.http)
      .post('/v1/me/device-integrity/check')
      .set(customer.auth)
      .send({ app: 'client', integrityToken: `fake:rooted:${await nonce(customer)}` })
      .expect(200);
    expect(checked.body).toEqual({ verdict: 'DEVICE_MODIFIED' });
    const user = await ctx.prisma.user.findUniqueOrThrow({ where: { id: customer.userId } });
    expect(user).toMatchObject({ deviceVerdict: 'DEVICE_MODIFIED', deviceCheckApp: 'client' });

    const rider = await activeRider(ctx);
    await goOnline(rider, { integrityToken: `fake:sideloaded:${await nonce(rider)}` }).expect(422);
    const fiche = await request(ctx.http)
      .get(`/v1/admin/riders/${rider.riderId}`)
      .set(admin.auth)
      .expect(200);
    expect(fiche.body.user.device).toMatchObject({ verdict: 'APP_NOT_FROM_PLAY' });
  });
});

describe('Protections du téléphone coupées (par défaut)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
    await setupDouala(ctx, await staffUser(ctx, ['ADMIN']));
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  it('aucune preuve demandée, le livreur passe en ligne sans rien envoyer', async () => {
    await resetPresence();
    const rider = await activeRider(ctx);
    const response = await request(ctx.http)
      .get('/v1/me/device-integrity/nonce')
      .set(rider.auth)
      .expect(200);
    expect(response.body).toEqual({ nonce: null });
    await request(ctx.http)
      .put('/v1/rider/presence')
      .set(rider.auth)
      .send({ online: true, ...nearAkwa(0.001) })
      .expect(200);
  });
});
