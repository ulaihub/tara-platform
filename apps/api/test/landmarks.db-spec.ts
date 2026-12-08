import { readFileSync } from 'node:fs';
import request from 'supertest';
import {
  createTestApp,
  type SignedIn,
  signIn,
  staffUser,
  type TestContext,
} from './helpers/app.js';
import { importOsmLandmarks, type OsmLandmark } from '../src/geo/landmarks-import.js';
import { nearAkwa, setupDouala } from './helpers/orders.js';
import { activeRider } from './helpers/riders.js';
import { LANDMARK_PROPOSALS_PER_DAY } from '../src/geo/landmarks.controller.js';

describe('Repères de Douala (carrefours, lieux connus)', () => {
  let ctx: TestContext;
  let admin: SignedIn;

  beforeAll(async () => {
    ctx = await createTestApp();
    admin = await staffUser(ctx, ['ADMIN']);
    await setupDouala(ctx, admin);
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  it('l’équipe ajoute un repère, les apps le voient, il peut être retiré', async () => {
    const created = await request(ctx.http)
      .post('/v1/admin/landmarks')
      .set(admin.auth)
      .send({ name: '  Carrefour Nkongmondo ', ...nearAkwa(0.001) })
      .expect(201);
    expect(created.body).toMatchObject({ name: 'Carrefour Nkongmondo' });

    const user = await signIn(ctx);
    const seen = await request(ctx.http).get('/v1/map/landmarks').set(user.auth).expect(200);
    expect(seen.body.items).toContainEqual(
      expect.objectContaining({ name: 'Carrefour Nkongmondo' }),
    );
    const before = seen.body.version as string;

    // Hors de Douala : refusé ; un simple utilisateur ne peut rien ajouter.
    await request(ctx.http)
      .post('/v1/admin/landmarks')
      .set(admin.auth)
      .send({ name: 'Ailleurs', latitude: 3.87, longitude: 11.52 })
      .expect(422);
    await request(ctx.http)
      .post('/v1/admin/landmarks')
      .set(user.auth)
      .send({ name: 'Mon repère', ...nearAkwa(0.002) })
      .expect(403);

    // La page web lit les mêmes repères sans compte (noms de lieux seulement).
    const open = await request(ctx.http).get('/v1/public/landmarks').expect(200);
    expect(open.body.items).toContainEqual(
      expect.objectContaining({ name: 'Carrefour Nkongmondo' }),
    );
    expect(Object.keys(open.body.items[0]).sort()).toEqual(['id', 'latitude', 'longitude', 'name']);

    await request(ctx.http)
      .delete(`/v1/admin/landmarks/${created.body.id}`)
      .set(admin.auth)
      .expect(204);
    const after = await request(ctx.http).get('/v1/map/landmarks').set(user.auth).expect(200);
    expect(after.body.items.map((l: { id: string }) => l.id)).not.toContain(created.body.id);
    expect(after.body.version).not.toBe(before);
  });
});

describe('Import des repères OpenStreetMap', () => {
  let ctx: TestContext;
  let admin: SignedIn;

  beforeAll(async () => {
    ctx = await createTestApp();
    admin = await staffUser(ctx, ['ADMIN']);
    await setupDouala(ctx, admin);
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  it('relançable sans doublon, hors zone écarté, repères de l’équipe jamais touchés', async () => {
    const tag = Date.now().toString(36);
    const team = await request(ctx.http)
      .post('/v1/admin/landmarks')
      .set(admin.auth)
      .send({ name: `Carrefour Équipe ${tag}`, ...nearAkwa(0.003) })
      .expect(201);
    const items = [
      { osmId: `node/${tag}1`, category: 'marche', name: `Marché Test ${tag}`, ...nearAkwa(0.004) },
      // Même nom qu'un repère de l'équipe, au même endroit : pas ajouté.
      {
        osmId: `node/${tag}2`,
        category: 'carrefour',
        name: `carrefour équipe ${tag}`,
        ...nearAkwa(0.003),
      },
      // Yaoundé : hors de la zone desservie.
      {
        osmId: `node/${tag}3`,
        category: 'ecole',
        name: `École Ailleurs ${tag}`,
        latitude: 3.87,
        longitude: 11.52,
      },
    ];
    expect(await importOsmLandmarks(ctx.prisma, items)).toBe(1);
    expect(await importOsmLandmarks(ctx.prisma, items)).toBe(0);

    // L'équipe retire le repère importé : un nouvel import ne le remet pas.
    const imported = await ctx.prisma.landmark.findUniqueOrThrow({
      where: { osmId: `node/${tag}1` },
    });
    await request(ctx.http)
      .delete(`/v1/admin/landmarks/${imported.id}`)
      .set(admin.auth)
      .expect(204);
    expect(await importOsmLandmarks(ctx.prisma, items)).toBe(0);
    expect(
      (await ctx.prisma.landmark.findUniqueOrThrow({ where: { id: imported.id } })).active,
    ).toBe(false);

    const teamRow = await ctx.prisma.landmark.findUniqueOrThrow({ where: { id: team.body.id } });
    expect(teamRow).toMatchObject({ osmId: null, active: true, name: `Carrefour Équipe ${tag}` });
  });

  it('le fichier livré dans le dépôt est propre : identifiants uniques, noms, dans Douala', () => {
    const file = JSON.parse(
      readFileSync(new URL('../prisma/data/douala-reperes-osm.json', import.meta.url), 'utf8'),
    ) as { attribution: string; items: OsmLandmark[] };
    expect(file.attribution).toBe('© contributeurs OpenStreetMap');
    expect(new Set(file.items.map((i) => i.osmId)).size).toBe(file.items.length);
    for (const item of file.items) {
      expect(item.name.trim().length).toBeGreaterThanOrEqual(3);
      expect(item.latitude).toBeGreaterThan(3.8);
      expect(item.latitude).toBeLessThan(4.3);
      expect(item.longitude).toBeGreaterThan(9.5);
      expect(item.longitude).toBeLessThan(9.95);
    }
  });
});

describe('Repères proposés par les livreurs', () => {
  let ctx: TestContext;
  let admin: SignedIn;

  beforeAll(async () => {
    ctx = await createTestApp();
    admin = await staffUser(ctx, ['ADMIN']);
    await setupDouala(ctx, admin);
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  it('le livreur propose, l’équipe valide (nom corrigé) ou refuse ; rien ne s’affiche avant', async () => {
    const rider = await activeRider(ctx);
    const tag = Date.now().toString(36);
    const sent = await request(ctx.http)
      .post('/v1/rider/landmarks')
      .set(rider.auth)
      .send({ name: `carrefour excellence ${tag}`, ...nearAkwa(0.005) })
      .expect(201);
    expect(sent.body).toEqual({ status: 'SENT' });
    // Le même, au même endroit : déjà connu, rien d'ajouté.
    const again = await request(ctx.http)
      .post('/v1/rider/landmarks')
      .set(rider.auth)
      .send({ name: `Carrefour Excellence ${tag}`, ...nearAkwa(0.0051) })
      .expect(201);
    expect(again.body).toEqual({ status: 'ALREADY_KNOWN' });
    await request(ctx.http)
      .post('/v1/rider/landmarks')
      .set(rider.auth)
      .send({ name: `Entrée Linda ${tag}`, ...nearAkwa(0.006) })
      .expect(201);
    // Hors de Douala : refusé ; un expéditeur ne peut pas proposer.
    await request(ctx.http)
      .post('/v1/rider/landmarks')
      .set(rider.auth)
      .send({ name: 'Ailleurs', latitude: 3.87, longitude: 11.52 })
      .expect(422);
    const sender = await signIn(ctx);
    await request(ctx.http)
      .post('/v1/rider/landmarks')
      .set(sender.auth)
      .send({ name: 'Mon repère', ...nearAkwa(0.002) })
      .expect(403);

    // Pas encore sur les cartes.
    const before = await request(ctx.http).get('/v1/public/landmarks').expect(200);
    expect(JSON.stringify(before.body)).not.toContain(tag);

    const pending = await request(ctx.http)
      .get('/v1/admin/landmarks/pending')
      .set(admin.auth)
      .expect(200);
    const mine = (
      pending.body.items as { id: string; name: string; proposedBy: string | null }[]
    ).filter((i) => i.name.includes(tag));
    expect(mine).toHaveLength(2);
    expect(mine[0]?.proposedBy).toBeTruthy();
    const [excellence, linda] = mine;

    await request(ctx.http)
      .post(`/v1/admin/landmarks/${excellence!.id}/approve`)
      .set(admin.auth)
      .send({ name: `Carrefour Excellence ${tag}` })
      .expect(200);
    await request(ctx.http)
      .post(`/v1/admin/landmarks/${linda!.id}/reject`)
      .set(admin.auth)
      .expect(204);
    // Déjà traité : refusé une seconde fois.
    await request(ctx.http)
      .post(`/v1/admin/landmarks/${linda!.id}/approve`)
      .set(admin.auth)
      .send({})
      .expect(409);

    const after = await request(ctx.http).get('/v1/public/landmarks').expect(200);
    const names = (after.body.items as { name: string }[]).map((i) => i.name);
    expect(names).toContain(`Carrefour Excellence ${tag}`);
    expect(names).not.toContain(`Entrée Linda ${tag}`);
    const left = await request(ctx.http)
      .get('/v1/admin/landmarks/pending')
      .set(admin.auth)
      .expect(200);
    expect(JSON.stringify(left.body)).not.toContain(tag);
  });

  it('au plus 10 propositions par jour et par livreur', async () => {
    const rider = await activeRider(ctx);
    const tag = Date.now().toString(36);
    for (let i = 0; i < LANDMARK_PROPOSALS_PER_DAY; i += 1) {
      await request(ctx.http)
        .post('/v1/rider/landmarks')
        .set(rider.auth)
        .send({ name: `Repère ${tag} ${i}`, ...nearAkwa(0.001 * i) })
        .expect(201);
    }
    const limited = await request(ctx.http)
      .post('/v1/rider/landmarks')
      .set(rider.auth)
      .send({ name: `Repère ${tag} de trop`, ...nearAkwa(0.02) })
      .expect(429);
    expect(limited.body.error.code).toBe('LANDMARK_PROPOSAL_LIMIT');
  });
});
