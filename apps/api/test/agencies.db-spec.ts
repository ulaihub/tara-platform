import type { Redis } from 'ioredis';
import request from 'supertest';
import { REDIS } from '../src/redis/redis.constants.js';
import {
  createTestApp,
  signIn,
  staffUser,
  type SignedIn,
  type TestContext,
} from './helpers/app.js';
import { merchant, setupDouala } from './helpers/orders.js';

/**
 * Agences partenaires (H11-1) : créées par l'équipe Tara, code donné aux livreurs pour
 * l'inscription (confirmation du nom, 5 erreurs : blocage d'une heure), livreur et boutique
 * rattachés ou corrigés par l'équipe, jamais visibles côté expéditeur.
 */
describe('Agences partenaires (H11-1)', () => {
  let ctx: TestContext;
  let admin: SignedIn;
  let ops: SignedIn;
  let finance: SignedIn;

  beforeAll(async () => {
    ctx = await createTestApp();
    admin = await staffUser(ctx, ['ADMIN']);
    ops = await staffUser(ctx, ['DISPATCHER']);
    finance = await staffUser(ctx, ['FINANCE']);
    await setupDouala(ctx, admin);
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  /** Agence créée par l'équipe ; ouverte (vérifiée) sauf `pending` : pièces hors sujet ici. */
  async function createAgency(name: string, body: Record<string, unknown> = {}, pending = false) {
    const res = await request(ctx.http)
      .post('/v1/admin/agencies')
      .set(admin.auth)
      .send({ name, managerName: 'Jean Mbarga', managerPhone: '677 00 00 21', ...body })
      .expect(201);
    if (!pending) {
      await ctx.prisma.agency.update({ where: { id: res.body.id }, data: { status: 'VERIFIED' } });
    }
    return res.body as {
      id: string;
      name: string;
      code: string;
      taraShareBps: number;
      status: string;
    };
  }

  it('crée une agence avec un code lisible et 20 % pour Tara par défaut ; seul un administrateur', async () => {
    const agency = await createAgency('  Express   Douala ');
    // Créée « en attente » : son code n'inscrit personne avant la validation du niveau 1.
    expect(agency).toMatchObject({ name: 'Express Douala', taraShareBps: 2000, status: 'PENDING' });
    expect(agency.code).toMatch(/^[A-HJ-NP-Z]{3}-[2-9]{4}$/);
    // Responsable au format international ; RCCM, NIU et adresse facultatifs.
    expect(agency).toMatchObject({
      managerName: 'Jean Mbarga',
      managerPhone: '+237677000021',
      rccm: null,
      niu: null,
      address: null,
    });
    const full = await createAgency('Agence Complète', {
      rccm: ' RC/DLA/2026/B/123 ',
      niu: 'M012600012345A',
      address: 'Akwa, rue Joss',
    });
    expect(full).toMatchObject({
      rccm: 'RC/DLA/2026/B/123',
      niu: 'M012600012345A',
      address: 'Akwa, rue Joss',
    });

    await request(ctx.http)
      .post('/v1/admin/agencies')
      .set(ops.auth)
      .send({ name: 'X Y' })
      .expect(403);
    await request(ctx.http)
      .post('/v1/admin/agencies')
      .set(admin.auth)
      .send({ name: ' ', managerName: 'Jean Mbarga', managerPhone: '677000021' })
      .expect(400);
    // Responsable obligatoire, avec un mobile camerounais valide.
    await request(ctx.http)
      .post('/v1/admin/agencies')
      .set(admin.auth)
      .send({ name: 'Sans responsable' })
      .expect(400);
    await request(ctx.http)
      .post('/v1/admin/agencies')
      .set(admin.auth)
      .send({ name: 'Mauvais numéro', managerName: 'Jean Mbarga', managerPhone: '12345' })
      .expect(400);
    await request(ctx.http)
      .post('/v1/admin/agencies')
      .set(admin.auth)
      .send({ name: 'Trop cher', taraShareBps: 10_001 })
      .expect(400);

    // Lecture par l'équipe (opérations et finance), modification par l'administrateur seul.
    const list = await request(ctx.http).get('/v1/admin/agencies').set(ops.auth).expect(200);
    expect(list.body.items).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: agency.id, riders: 0, merchants: 0 })]),
    );
    await request(ctx.http).get('/v1/admin/agencies').set(finance.auth).expect(200);
    await request(ctx.http)
      .patch(`/v1/admin/agencies/${agency.id}`)
      .set(ops.auth)
      .send({ taraShareBps: 1500 })
      .expect(403);

    const changed = await request(ctx.http)
      .patch(`/v1/admin/agencies/${agency.id}`)
      .set(admin.auth)
      .send({
        taraShareBps: 2500,
        name: 'Express Douala Centre',
        managerName: 'Awa Ndzi',
        managerPhone: '+237 699 00 00 22',
        address: 'Bonapriso',
      })
      .expect(200);
    expect(changed.body).toMatchObject({
      taraShareBps: 2500,
      name: 'Express Douala Centre',
      managerName: 'Awa Ndzi',
      managerPhone: '+237699000022',
      address: 'Bonapriso',
    });
    // Champ facultatif vidé : non renseigné.
    const cleared = await request(ctx.http)
      .patch(`/v1/admin/agencies/${agency.id}`)
      .set(admin.auth)
      .send({ address: '  ' })
      .expect(200);
    expect(cleared.body.address).toBeNull();
    const log = await ctx.prisma.auditLog.findFirst({
      where: { entityId: agency.id, action: 'agency.updated' },
    });
    expect(log).not.toBeNull();
  });

  it('le livreur voit le nom de l’agence de son code, puis s’inscrit chez elle', async () => {
    const agency = await createAgency('Rapide Bonabéri');
    const rider = await signIn(ctx);

    // Saisie souple : minuscules, espaces, sans tiret.
    const typed = ` ${agency.code.replace('-', ' ').toLowerCase()} `;
    const found = await request(ctx.http)
      .get('/v1/riders/agency')
      .query({ code: typed })
      .set(rider.auth)
      .expect(200);
    expect(found.body).toEqual({ code: agency.code, name: 'Rapide Bonabéri' });

    const applied = await request(ctx.http)
      .post('/v1/riders/apply')
      .set(rider.auth)
      .send({ agencyCode: typed })
      .expect(201);
    expect(applied.body.agency).toEqual({ name: 'Rapide Bonabéri' });
    const profile = await ctx.prisma.riderProfile.findUniqueOrThrow({
      where: { id: applied.body.id },
    });
    expect(profile.agencyId).toBe(agency.id);
    expect(profile.status).toBe('PENDING');

    // Sans code : livreur de Tara, comme avant.
    const tara = await signIn(ctx);
    const plain = await request(ctx.http)
      .post('/v1/riders/apply')
      .set(tara.auth)
      .send({})
      .expect(201);
    expect(plain.body.agency).toBeNull();
  });

  it('refuse un code inconnu ou suspendu, et bloque une heure après 5 erreurs', async () => {
    const agency = await createAgency('Agence Suspendue');
    await request(ctx.http)
      .patch(`/v1/admin/agencies/${agency.id}`)
      .set(admin.auth)
      .send({ status: 'SUSPENDED' })
      .expect(200);
    const rider = await signIn(ctx);

    const suspended = await request(ctx.http)
      .get('/v1/riders/agency')
      .query({ code: agency.code })
      .set(rider.auth)
      .expect(404);
    // Même réponse qu'un code inconnu : rien n'indique qu'une agence existe.
    expect(suspended.body.error.code).toBe('AGENCY_CODE_UNKNOWN');
    for (let i = 0; i < 3; i++) {
      await request(ctx.http)
        .get('/v1/riders/agency')
        .query({ code: 'ZZZ-9999' })
        .set(rider.auth)
        .expect(404);
    }
    // Cinquième erreur, par l'inscription : refusée, sans profil créé.
    await request(ctx.http)
      .post('/v1/riders/apply')
      .set(rider.auth)
      .send({ agencyCode: 'ZZZ-9998' })
      .expect(404);
    expect(await ctx.prisma.riderProfile.count({ where: { userId: rider.userId } })).toBe(0);

    const locked = await request(ctx.http)
      .get('/v1/riders/agency')
      .query({ code: 'ZZZ-9997' })
      .set(rider.auth)
      .expect(429);
    expect(locked.body.error.code).toBe('AGENCY_CODE_LOCKED');

    // Même un bon code est refusé pendant le blocage ; sans code, l'inscription reste possible.
    const good = await createAgency('Agence Valide');
    await request(ctx.http)
      .get('/v1/riders/agency')
      .query({ code: good.code })
      .set(rider.auth)
      .expect(429);
    await request(ctx.http).post('/v1/riders/apply').set(rider.auth).send({}).expect(201);

    // Fin du blocage (clé effacée comme à l'expiration) : le bon code passe.
    const redis = ctx.app.get<Redis>(REDIS);
    await redis.del(`agency-code-failures:${rider.userId}`);
    const other = await signIn(ctx);
    await request(ctx.http)
      .get('/v1/riders/agency')
      .query({ code: good.code })
      .set(other.auth)
      .expect(200);
    await request(ctx.http)
      .get('/v1/riders/agency')
      .query({ code: 'pas un code' })
      .set(other.auth)
      .expect(404);
  });

  it('l’équipe corrige l’agence d’un livreur et rattache une boutique ; tout est journalisé', async () => {
    const first = await createAgency('Agence Une');
    const second = await createAgency('Agence Deux');
    const rider = await signIn(ctx);
    const applied = await request(ctx.http)
      .post('/v1/riders/apply')
      .set(rider.auth)
      .send({ agencyCode: first.code })
      .expect(201);
    const riderId = applied.body.id as string;

    const fiche = await request(ctx.http)
      .get(`/v1/admin/riders/${riderId}`)
      .set(ops.auth)
      .expect(200);
    expect(fiche.body.agency).toEqual({ id: first.id, name: 'Agence Une', code: first.code });

    const moved = await request(ctx.http)
      .put(`/v1/admin/riders/${riderId}/agency`)
      .set(ops.auth)
      .send({ agencyId: second.id })
      .expect(200);
    expect(moved.body.agency).toMatchObject({ id: second.id });
    const none = await request(ctx.http)
      .put(`/v1/admin/riders/${riderId}/agency`)
      .set(ops.auth)
      .send({ agencyId: null })
      .expect(200);
    expect(none.body.agency).toBeNull();
    const logs = await ctx.prisma.auditLog.findMany({
      where: { entityId: riderId, action: 'rider.agency_changed' },
    });
    expect(logs).toHaveLength(2);
    // Le livreur lui-même ne peut pas changer d'agence.
    await request(ctx.http)
      .put(`/v1/admin/riders/${riderId}/agency`)
      .set(rider.auth)
      .send({ agencyId: first.id })
      .expect(403);
    // Pas de rattachement à une agence suspendue.
    await request(ctx.http)
      .patch(`/v1/admin/agencies/${second.id}`)
      .set(admin.auth)
      .send({ status: 'SUSPENDED' })
      .expect(200);
    const refused = await request(ctx.http)
      .put(`/v1/admin/riders/${riderId}/agency`)
      .set(ops.auth)
      .send({ agencyId: second.id })
      .expect(409);
    expect(refused.body.error.code).toBe('AGENCY_SUSPENDED');

    // Boutique : rattachée par l'administrateur, visible dans la fiche du back-office.
    const shop = await merchant(ctx);
    const profile = await ctx.prisma.merchantProfile.findUniqueOrThrow({
      where: { userId: shop.userId },
    });
    await request(ctx.http)
      .put(`/v1/admin/merchants/${profile.id}/agency`)
      .set(finance.auth)
      .send({ agencyId: first.id })
      .expect(403);
    await request(ctx.http)
      .put(`/v1/admin/merchants/${profile.id}/agency`)
      .set(admin.auth)
      .send({ agencyId: first.id })
      .expect(200);
    const shopFiche = await request(ctx.http)
      .get(`/v1/admin/merchants/${profile.id}`)
      .set(admin.auth)
      .expect(200);
    expect(shopFiche.body.agency).toEqual({ id: first.id, name: 'Agence Une', code: first.code });
    expect(
      await ctx.prisma.auditLog.count({
        where: { entityId: profile.id, action: 'merchant.agency_changed' },
      }),
    ).toBe(1);

    const list = await request(ctx.http).get('/v1/admin/agencies').set(admin.auth).expect(200);
    expect(list.body.items.find((a: { id: string }) => a.id === first.id)).toMatchObject({
      riders: 0,
      merchants: 1,
    });

    // Seule la marque Tara : le profil de l'expéditeur ne dit rien de l'agence.
    const me = await request(ctx.http).get('/v1/me').set(shop.auth).expect(200);
    expect(JSON.stringify(me.body)).not.toContain('Agence Une');
  });
});
