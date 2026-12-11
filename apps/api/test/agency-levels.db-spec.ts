import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import request from 'supertest';
import { AgencyPapersService } from '../src/agencies/agency-papers.service.js';
import { addDays, cameroonDate } from '../src/common/time.js';
import {
  createTestApp,
  otpFrom,
  randomPhone,
  signIn,
  staffUser,
  type SignedIn,
  type TestContext,
} from './helpers/app.js';
import { merchant, setupDouala } from './helpers/orders.js';

/** Plus petit JPEG reconnu par le contrôle de type (premiers octets). */
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 7)]);
const PDF = Buffer.from('%PDF-1.4\n% piece fictive\n');
const OPS_PHONE = '+237699999001';

const LEVEL_1 = ['MANAGER_ID', 'LOCATION_PLAN', 'PARTNERSHIP_CONTRACT', 'RIDER_LIST'];
const LEVEL_2 = ['RCCM', 'NIU', 'BUSINESS_LICENSE', 'OFFICE_PROOF', 'MERCHANT_MOBILE_MONEY'];

/**
 * Agences partenaires, pièces et niveaux (H11-1b) : inscription par la page « Devenir
 * agence partenaire » (code SMS), pièces chiffrées vérifiées par l'équipe, niveau 1
 * (démarrage encadré, limites), délai de 30 jours du RCCM et du NIU, niveau 2.
 */
describe('Agences partenaires : pièces et niveaux (H11-1b)', () => {
  let ctx: TestContext;
  let admin: SignedIn;
  let ops: SignedIn;
  let finance: SignedIn;

  beforeAll(async () => {
    ctx = await createTestApp({ OPS_ALERT_PHONES: OPS_PHONE });
    admin = await staffUser(ctx, ['ADMIN']);
    ops = await staffUser(ctx, ['DISPATCHER']);
    finance = await staffUser(ctx, ['FINANCE']);
    await setupDouala(ctx, admin);
  });
  afterAll(async () => {
    await ctx.prisma.agencySettings.update({
      where: { id: 1 },
      data: { starterMaxRiders: 5, starterMaxMerchants: 10 },
    });
    await ctx.app.close();
  });

  /** Session de la page agence pour un numéro (code SMS reçu). */
  async function portalSession(phone = randomPhone()) {
    const challenge = await request(ctx.http)
      .post('/v1/public/agency-portal/code')
      .send({ phone })
      .expect(201);
    expect(ctx.sms.lastTo(phone)?.text).toContain('AGENCE PARTENAIRE');
    const session = await request(ctx.http)
      .post('/v1/public/agency-portal/session')
      .send({ challengeId: challenge.body.challengeId, code: otpFrom(ctx.sms, phone) })
      .expect(200);
    return { phone, headers: { 'x-agency-session': session.body.token as string } };
  }

  async function registered(name = 'Agence Fictive') {
    const session = await portalSession();
    await request(ctx.http)
      .post('/v1/public/agency-portal/agency')
      .set(session.headers)
      .send({ name, managerName: 'Paul Essomba', address: 'Bépanda', acceptedNotice: true })
      .expect(201);
    const agency = await ctx.prisma.agency.findFirstOrThrow({
      where: { managerPhone: session.phone },
    });
    return { ...session, id: agency.id, code: agency.code };
  }

  function portalUpload(
    headers: Record<string, string>,
    type: string,
    file = JPEG,
    filename = 'piece.jpg',
  ) {
    return request(ctx.http)
      .post('/v1/public/agency-portal/documents')
      .set(headers)
      .field('type', type)
      .attach('file', file, filename);
  }

  /** Dépose et valide des pièces, comme l'équipe le ferait. */
  async function approved(agencyId: string, types: string[]) {
    for (const type of types) {
      const doc = await request(ctx.http)
        .post(`/v1/admin/agencies/${agencyId}/documents`)
        .set(ops.auth)
        .field('type', type)
        .attach('file', PDF, 'piece.pdf')
        .expect(201);
      await request(ctx.http)
        .post(`/v1/admin/agency-documents/${doc.body.id}/review`)
        .set(ops.auth)
        .send({ decision: 'APPROVED' })
        .expect(200);
    }
  }

  it('le responsable s’inscrit seul avec un code SMS, puis dépose ses pièces chiffrées', async () => {
    // Sans session, rien n'est accessible.
    const anonymous = await request(ctx.http).get('/v1/public/agency-portal/me').expect(401);
    expect(anonymous.body.error.code).toBe('AGENCY_PORTAL_SESSION_EXPIRED');
    await request(ctx.http)
      .get('/v1/public/agency-portal/me')
      .set('x-agency-session', 'jeton-invente-0123456789abcdef')
      .expect(401);

    const session = await portalSession();
    const empty = await request(ctx.http)
      .get('/v1/public/agency-portal/me')
      .set(session.headers)
      .expect(200);
    expect(empty.body).toEqual({ phone: session.phone, agency: null });

    // L'information sur les données doit être acceptée.
    await request(ctx.http)
      .post('/v1/public/agency-portal/agency')
      .set(session.headers)
      .send({ name: 'Moto Express Bépanda', managerName: 'Paul Essomba', address: 'Bépanda' })
      .expect(400);
    const created = await request(ctx.http)
      .post('/v1/public/agency-portal/agency')
      .set(session.headers)
      .send({
        name: 'Moto Express Bépanda',
        managerName: 'Paul Essomba',
        address: 'Bépanda, face pharmacie',
        acceptedNotice: true,
      })
      .expect(201);
    // En attente : pas encore de code à donner aux livreurs.
    expect(created.body.agency).toMatchObject({
      name: 'Moto Express Bépanda',
      status: 'PENDING',
      code: null,
      documents: [],
    });
    expect(created.body.agency.requirements).toHaveLength(9);
    expect(ctx.sms.lastTo(OPS_PHONE)?.text).toContain('Moto Express Bépanda');
    // Une seule agence par numéro.
    const again = await request(ctx.http)
      .post('/v1/public/agency-portal/agency')
      .set(session.headers)
      .send({ name: 'Autre', managerName: 'Paul Essomba', address: 'Akwa', acceptedNotice: true })
      .expect(409);
    expect(again.body.error.code).toBe('AGENCY_ALREADY_REGISTERED');

    const agency = await ctx.prisma.agency.findFirstOrThrow({
      where: { managerPhone: session.phone },
    });
    expect(agency.selfRegistered).toBe(true);
    expect(
      await ctx.prisma.auditLog.count({
        where: { entityId: agency.id, action: 'agency.self_registered' },
      }),
    ).toBe(1);

    // Pièce : photo ou PDF, rien d'autre ; stockée chiffrée.
    const doc = await portalUpload(session.headers, 'MANAGER_ID').expect(201);
    expect(doc.body).toMatchObject({ type: 'MANAGER_ID', status: 'PENDING', uploadedBy: null });
    await portalUpload(session.headers, 'RIDER_LIST', Buffer.from('pas une image'), 'x.txt').expect(
      400,
    );
    await portalUpload(session.headers, 'INCONNU').expect(400);
    const row = await ctx.prisma.agencyDocument.findUniqueOrThrow({ where: { id: doc.body.id } });
    const media = await ctx.prisma.mediaFile.findUniqueOrThrow({
      where: { storageKey: row.storageKey },
    });
    expect(media).toMatchObject({ kind: 'AGENCY_DOCUMENT', encrypted: true, ownerId: null });
    const stored = await findStored(row.storageKey);
    expect(stored.includes(JPEG.subarray(4, 40))).toBe(false);

    const me = await request(ctx.http)
      .get('/v1/public/agency-portal/me')
      .set(session.headers)
      .expect(200);
    expect(me.body.agency.documents).toHaveLength(1);
    // Jamais le nom de l'équipe côté agence.
    expect(me.body.agency.documents[0]).not.toHaveProperty('reviewedBy');

    // Fin de session.
    await request(ctx.http)
      .delete('/v1/public/agency-portal/session')
      .set(session.headers)
      .expect(204);
    await request(ctx.http).get('/v1/public/agency-portal/me').set(session.headers).expect(401);
  });

  it('l’équipe vérifie les pièces (motif de refus, consultation tracée) et valide le niveau 1', async () => {
    const agency = await registered('Rapide Ndokoti');
    const first = await portalUpload(agency.headers, 'MANAGER_ID').expect(201);

    const list = await request(ctx.http).get('/v1/admin/agencies').set(finance.auth).expect(200);
    expect(list.body.items.find((a: { id: string }) => a.id === agency.id)).toMatchObject({
      status: 'PENDING',
      selfRegistered: true,
      pendingDocuments: 1,
      restricted: false,
    });

    // Fichier : opérations et administrateur seulement, chaque consultation au journal.
    await request(ctx.http)
      .get(`/v1/admin/agency-documents/${first.body.id}/file`)
      .set(finance.auth)
      .expect(403);
    const file = await request(ctx.http)
      .get(`/v1/admin/agency-documents/${first.body.id}/file`)
      .set(ops.auth)
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => done(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(Buffer.compare(file.body as Buffer, JPEG)).toBe(0);
    expect(
      await ctx.prisma.auditLog.count({
        where: { entityId: first.body.id, action: 'agency_document.viewed' },
      }),
    ).toBe(1);

    // Refus sans motif : impossible ; avec motif, le responsable est prévenu par SMS.
    await request(ctx.http)
      .post(`/v1/admin/agency-documents/${first.body.id}/review`)
      .set(ops.auth)
      .send({ decision: 'REJECTED' })
      .expect(400);
    const rejected = await request(ctx.http)
      .post(`/v1/admin/agency-documents/${first.body.id}/review`)
      .set(ops.auth)
      .send({ decision: 'REJECTED', rejectionReason: 'Photo floue.' })
      .expect(200);
    expect(rejected.body).toMatchObject({ status: 'REJECTED', rejectionReason: 'Photo floue.' });
    expect(ctx.sms.lastTo(agency.phone)?.text).toContain('Photo floue');
    expect(ctx.sms.lastTo(agency.phone)?.text).toContain('https://tara.test/agence');
    await request(ctx.http)
      .post(`/v1/admin/agency-documents/${first.body.id}/review`)
      .set(ops.auth)
      .send({ decision: 'APPROVED' })
      .expect(409);

    // Niveau 1 refusé tant que les pièces ne sont pas validées ; réservé à l'administrateur.
    const missing = await request(ctx.http)
      .post(`/v1/admin/agencies/${agency.id}/level`)
      .set(admin.auth)
      .send({ level: 'STARTER' })
      .expect(409);
    expect(missing.body.error.code).toBe('AGENCY_DOCUMENTS_MISSING');
    expect(missing.body.error.message).toContain('CNI du gérant');

    // L'équipe dépose une pièce à la place de l'agence (secours), avec son nom.
    await approved(agency.id, LEVEL_1);
    await request(ctx.http)
      .post(`/v1/admin/agencies/${agency.id}/level`)
      .set(ops.auth)
      .send({ level: 'STARTER' })
      .expect(403);
    const before = Date.now();
    const starter = await request(ctx.http)
      .post(`/v1/admin/agencies/${agency.id}/level`)
      .set(admin.auth)
      .send({ level: 'STARTER' })
      .expect(200);
    expect(starter.body).toMatchObject({ status: 'STARTER', levelChangedBy: expect.any(String) });
    expect(
      starter.body.documents.find((d: { status: string }) => d.status === 'APPROVED'),
    ).toMatchObject({ uploadedBy: expect.any(String), reviewedBy: expect.any(String) });
    const due = new Date(starter.body.papersDueAt as string).getTime();
    expect(due - before).toBeGreaterThan(29.9 * 86_400_000);
    expect(due - before).toBeLessThan(30.1 * 86_400_000);
    // Code envoyé par SMS au responsable, visible sur sa page.
    expect(ctx.sms.lastTo(agency.phone)?.text).toContain(agency.code);
    const me = await request(ctx.http)
      .get('/v1/public/agency-portal/me')
      .set(agency.headers)
      .expect(200);
    expect(me.body.agency).toMatchObject({ status: 'STARTER', code: agency.code });
    const log = await ctx.prisma.auditLog.findFirstOrThrow({
      where: { entityId: agency.id, action: 'agency.level_changed' },
    });
    expect(log.actorId).toBe(admin.userId);
  });

  it('le code n’inscrit personne en attente ; au niveau 1, 5 livreurs et 10 boutiques au plus', async () => {
    const agency = await registered('Agence Limites');
    const rider = await signIn(ctx);
    const pending = await request(ctx.http)
      .get('/v1/riders/agency')
      .query({ code: agency.code })
      .set(rider.auth)
      .expect(404);
    expect(pending.body.error.code).toBe('AGENCY_CODE_UNKNOWN');

    await approved(agency.id, LEVEL_1);
    await request(ctx.http)
      .post(`/v1/admin/agencies/${agency.id}/level`)
      .set(admin.auth)
      .send({ level: 'STARTER' })
      .expect(200);

    // Limites réglables par l'administrateur seulement.
    await request(ctx.http).get('/v1/admin/agencies/settings').set(finance.auth).expect(200);
    await request(ctx.http)
      .patch('/v1/admin/agencies/settings')
      .set(ops.auth)
      .send({ starterMaxRiders: 1 })
      .expect(403);
    const settings = await request(ctx.http)
      .patch('/v1/admin/agencies/settings')
      .set(admin.auth)
      .send({ starterMaxRiders: 1, starterMaxMerchants: 1 })
      .expect(200);
    expect(settings.body).toEqual({
      starterMaxRiders: 1,
      starterMaxMerchants: 1,
      starterDailyCashLimit: 150_000,
      starterWithdrawalsPerWeek: 1,
      smsFeePerOrder: 50,
    });

    await request(ctx.http)
      .post('/v1/riders/apply')
      .set(rider.auth)
      .send({ agencyCode: agency.code })
      .expect(201);
    const second = await signIn(ctx);
    const full = await request(ctx.http)
      .post('/v1/riders/apply')
      .set(second.auth)
      .send({ agencyCode: agency.code })
      .expect(409);
    expect(full.body.error.code).toBe('AGENCY_FULL');

    const shops = [await merchant(ctx), await merchant(ctx)];
    const profiles = await Promise.all(
      shops.map((shop) =>
        ctx.prisma.merchantProfile.findUniqueOrThrow({ where: { userId: shop.userId } }),
      ),
    );
    await request(ctx.http)
      .put(`/v1/admin/merchants/${profiles[0]?.id}/agency`)
      .set(admin.auth)
      .send({ agencyId: agency.id })
      .expect(200);
    // Inchangée : toujours acceptée.
    await request(ctx.http)
      .put(`/v1/admin/merchants/${profiles[0]?.id}/agency`)
      .set(admin.auth)
      .send({ agencyId: agency.id })
      .expect(200);
    const shopFull = await request(ctx.http)
      .put(`/v1/admin/merchants/${profiles[1]?.id}/agency`)
      .set(admin.auth)
      .send({ agencyId: agency.id })
      .expect(409);
    expect(shopFull.body.error.code).toBe('AGENCY_FULL');

    // Niveau 2 : pièces du niveau 2 exigées, puis plus de limite.
    const refused = await request(ctx.http)
      .post(`/v1/admin/agencies/${agency.id}/level`)
      .set(admin.auth)
      .send({ level: 'VERIFIED' })
      .expect(409);
    expect(refused.body.error.message).toContain('RCCM');
    await approved(agency.id, LEVEL_2);
    const verified = await request(ctx.http)
      .post(`/v1/admin/agencies/${agency.id}/level`)
      .set(admin.auth)
      .send({ level: 'VERIFIED' })
      .expect(200);
    expect(verified.body).toMatchObject({ status: 'VERIFIED', papersDueAt: null });
    expect(verified.body.requirements.every((r: { met: boolean }) => r.met)).toBe(true);
    await request(ctx.http)
      .post('/v1/riders/apply')
      .set(second.auth)
      .send({ agencyCode: agency.code })
      .expect(201);

    await request(ctx.http)
      .patch('/v1/admin/agencies/settings')
      .set(admin.auth)
      .send({ starterMaxRiders: 5, starterMaxMerchants: 10 })
      .expect(200);
  });

  it('RCCM et NIU sous 30 jours : rappels jours 20 et 27, mode restreint au jour 30, alerte au jour 60', async () => {
    const agency = await registered('Agence Papiers');
    await approved(agency.id, LEVEL_1);
    await request(ctx.http)
      .post(`/v1/admin/agencies/${agency.id}/level`)
      .set(admin.auth)
      .send({ level: 'STARTER' })
      .expect(200);
    const papers = ctx.app.get(AgencyPapersService);
    const start = new Date();
    const smsTo = (phone: string) => ctx.sms.outbox.filter((sms) => sms.to === phone).length;

    // Jour 20 : rappel au responsable et alerte à l'équipe, une seule fois.
    const manager = smsTo(agency.phone);
    await papers.run(addDays(start, 20));
    expect(smsTo(agency.phone)).toBe(manager + 1);
    expect(ctx.sms.lastTo(agency.phone)?.text).toContain('10 jours');
    expect(
      ctx.sms.outbox.some(
        (sms) =>
          sms.to === OPS_PHONE &&
          sms.text.includes('Agence Papiers, RCCM et NIU non valides, jour 21'),
      ),
    ).toBe(true);
    await papers.run(addDays(start, 20.5));
    expect(smsTo(agency.phone)).toBe(manager + 1);
    await papers.run(addDays(start, 27.1));
    expect(ctx.sms.lastTo(agency.phone)?.text).toContain('3 jours');

    // Avant le jour 30 : les ajouts restent possibles.
    const fiche = () =>
      request(ctx.http).get(`/v1/admin/agencies/${agency.id}`).set(ops.auth).expect(200);
    expect((await fiche()).body.restricted).toBe(false);

    // Jour 30 : mode restreint (date limite passée : simulée en base).
    await ctx.prisma.agency.update({
      where: { id: agency.id },
      data: { papersDueAt: addDays(new Date(), -1) },
    });
    await papers.run(new Date());
    expect(ctx.sms.lastTo(agency.phone)?.text).toContain('retraits geles');
    expect((await fiche()).body.restricted).toBe(true);
    const rider = await signIn(ctx);
    const blocked = await request(ctx.http)
      .post('/v1/riders/apply')
      .set(rider.auth)
      .send({ agencyCode: agency.code })
      .expect(409);
    expect(blocked.body.error.code).toBe('AGENCY_FULL');
    const me = await request(ctx.http)
      .get('/v1/public/agency-portal/me')
      .set(agency.headers)
      .expect(200);
    expect(me.body.agency.restricted).toBe(true);

    // Jour 60 : alerte à l'équipe, aucune suspension automatique.
    await papers.run(addDays(new Date(), 30));
    // D'autres agences des tests peuvent être alertées dans le même passage.
    const opsTexts = ctx.sms.outbox.filter((sms) => sms.to === OPS_PHONE).map((sms) => sms.text);
    expect(
      opsTexts.some(
        (sms) => sms.includes('Agence Papiers') && sms.includes('Aucune suspension automatique'),
      ),
    ).toBe(true);
    expect((await fiche()).body.status).toBe('STARTER');

    // Prolongation unique de 30 jours, avec motif : tout se débloque.
    await request(ctx.http)
      .post(`/v1/admin/agencies/${agency.id}/extension`)
      .set(admin.auth)
      .send({ reason: '' })
      .expect(400);
    const extended = await request(ctx.http)
      .post(`/v1/admin/agencies/${agency.id}/extension`)
      .set(admin.auth)
      .send({ reason: 'RCCM en cours au greffe' })
      .expect(200);
    expect(extended.body).toMatchObject({
      restricted: false,
      extensionReason: 'RCCM en cours au greffe',
    });
    const twice = await request(ctx.http)
      .post(`/v1/admin/agencies/${agency.id}/extension`)
      .set(admin.auth)
      .send({ reason: 'Encore' })
      .expect(409);
    expect(twice.body.error.code).toBe('AGENCY_EXTENSION_USED');

    // Délai de nouveau dépassé, puis RCCM et NIU validés : débloquée aussitôt.
    await ctx.prisma.agency.update({
      where: { id: agency.id },
      data: { papersDueAt: addDays(new Date(), -1) },
    });
    expect((await fiche()).body.restricted).toBe(true);
    await approved(agency.id, ['RCCM', 'NIU']);
    expect((await fiche()).body.restricted).toBe(false);
    await request(ctx.http)
      .post('/v1/riders/apply')
      .set(rider.auth)
      .send({ agencyCode: agency.code })
      .expect(201);
  });

  it('suspendue : livreurs et boutiques passent chez Tara ; pièces expirées et rappels', async () => {
    const agency = await registered('Agence Suspendue Bis');
    await approved(agency.id, LEVEL_1);
    await request(ctx.http)
      .post(`/v1/admin/agencies/${agency.id}/level`)
      .set(admin.auth)
      .send({ level: 'STARTER' })
      .expect(200);
    const rider = await signIn(ctx);
    await request(ctx.http)
      .post('/v1/riders/apply')
      .set(rider.auth)
      .send({ agencyCode: agency.code })
      .expect(201);

    // Rappel avant expiration d'une pièce datée.
    const papers = ctx.app.get(AgencyPapersService);
    // Même jour que le service : celui du Cameroun (UTC+1), pas celui de Londres.
    const today = new Date(`${cameroonDate(new Date())}T00:00:00Z`);
    const doc = await ctx.prisma.agencyDocument.findFirstOrThrow({
      where: { agencyId: agency.id, type: 'MANAGER_ID' },
    });
    await ctx.prisma.agencyDocument.update({
      where: { id: doc.id },
      data: { expiresOn: addDays(today, 7) },
    });
    const reminded = await papers.expiry(new Date());
    expect(reminded.reminded).toBeGreaterThanOrEqual(1);
    expect(ctx.sms.lastTo(agency.phone)?.text).toContain('CNI du gérant');
    await ctx.prisma.agencyDocument.update({
      where: { id: doc.id },
      data: { expiresOn: addDays(today, -1) },
    });
    await papers.expiry(new Date());
    expect(
      (await ctx.prisma.agencyDocument.findUniqueOrThrow({ where: { id: doc.id } })).status,
    ).toBe('EXPIRED');

    // Les niveaux ne se donnent pas par la fiche.
    await request(ctx.http)
      .patch(`/v1/admin/agencies/${agency.id}`)
      .set(admin.auth)
      .send({ status: 'VERIFIED' })
      .expect(400);
    await request(ctx.http)
      .patch(`/v1/admin/agencies/${agency.id}`)
      .set(admin.auth)
      .send({ status: 'SUSPENDED' })
      .expect(200);
    expect(await ctx.prisma.riderProfile.count({ where: { agencyId: agency.id } })).toBe(0);
    const log = await ctx.prisma.auditLog.findFirstOrThrow({
      where: { entityId: agency.id, action: 'agency.suspended' },
    });
    expect(JSON.stringify(log.after)).toContain('"riders":1');
    // Suspendue : plus de dépôt depuis la page.
    await portalUpload(agency.headers, 'RCCM').expect(409);
  });
});

/** Contenu brut d'un fichier du stockage local des tests (chiffré). */
async function findStored(key: string): Promise<Buffer> {
  const root = process.env['STORAGE_LOCAL_DIR'] ?? '';
  const direct = join(root, key);
  try {
    return await readFile(direct);
  } catch {
    const names = await readdir(root, { recursive: true });
    const match = names.find((name) => String(name).endsWith(key.split('/').at(-1) ?? ''));
    return readFile(join(root, String(match)));
  }
}
