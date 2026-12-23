import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AgencyBalanceAlertService } from '../src/agencies/agency-balance-alert.service.js';
import { newAgencyCode } from '../src/agencies/agency-code.js';
import { agencyWallet, PLATFORM_ACCOUNTS } from '../src/finance/ledger.accounts.js';
import { LedgerService } from '../src/finance/ledger.service.js';
import { requiredDocuments } from '../src/riders/riders.schemas.js';
import {
  createTestApp,
  otpFrom,
  randomPhone,
  type SignedIn,
  signIn,
  staffUser,
  type TestContext,
} from './helpers/app.js';
import { setupDouala } from './helpers/orders.js';

/** Plus petit PNG valide (1 × 1 pixel). */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

/** Midi à Douala (UTC+1) : heure où les alertes de solde partent. */
const NOON = new Date('2026-12-10T11:00:00.000Z');

/**
 * Espace agence (H11-4) : l'agence reconnaît d'abord ses livreurs, Tara les valide ensuite ;
 * un livreur non reconnu redevient livreur de Tara ; alerte de solde bas.
 */
describe('Espace agence (H11-4)', () => {
  let ctx: TestContext;
  let ops: SignedIn;
  let ledger: LedgerService;

  beforeAll(async () => {
    ctx = await createTestApp();
    const admin = await staffUser(ctx, ['ADMIN']);
    ops = await staffUser(ctx, ['DISPATCHER']);
    await setupDouala(ctx, admin);
    ledger = ctx.app.get(LedgerService);
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  async function agency(status: 'STARTER' | 'VERIFIED' | 'PENDING' = 'STARTER') {
    const phone = randomPhone();
    const created = await ctx.prisma.agency.create({
      data: {
        name: `Agence ${randomUUID().slice(0, 4)}`,
        code: newAgencyCode(),
        managerName: 'Responsable Fictif',
        managerPhone: phone,
        status,
        starterAt: new Date(),
        papersDueAt: new Date(Date.now() + 30 * 86_400_000),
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

  /** Candidat inscrit avec le code d'une agence, toutes ses pièces envoyées et validées. */
  async function candidate(code: string | null) {
    const session = await signIn(ctx);
    await ctx.prisma.user.update({
      where: { id: session.userId },
      data: { fullName: 'Paul Essomba' },
    });
    const res = await request(ctx.http)
      .post('/v1/riders/apply')
      .set(session.auth)
      .send({ plateNumber: 'LT 123 AB', ...(code ? { agencyCode: code } : {}) })
      .expect(201);
    for (const group of requiredDocuments('MOTORBIKE')) {
      await request(ctx.http)
        .post('/v1/riders/me/documents')
        .set(session.auth)
        .field('type', group[0] as string)
        .field('expiresOn', '2030-12-31')
        .attach('file', PNG, { filename: 'piece.png', contentType: 'image/png' })
        .expect(201);
    }
    const docs = await ctx.prisma.kycDocument.findMany({
      where: { riderId: res.body.id, status: 'PENDING' },
    });
    for (const doc of docs) {
      await request(ctx.http)
        .post(`/v1/admin/kyc-documents/${doc.id}/review`)
        .set(ops.auth)
        .send({ decision: 'APPROVED' })
        .expect(200);
    }
    return { ...session, riderId: res.body.id as string };
  }

  const approve = (riderId: string) =>
    request(ctx.http)
      .post(`/v1/admin/riders/${riderId}/decision`)
      .set(ops.auth)
      .send({ decision: 'APPROVE' });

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

  it('l’agence reconnaît d’abord son livreur, Tara le valide ensuite', async () => {
    const a = await agency();
    const rider = await candidate(a.code);
    // L'agence est prévenue par SMS qu'un livreur attend.
    expect(ctx.sms.lastTo(a.phone)?.text).toContain('Paul Essomba');

    // Tara ne peut pas valider avant l'agence.
    const early = await approve(rider.riderId).expect(422);
    expect(early.body.error.code).toBe('RIDER_AGENCY_NOT_VOUCHED');
    const fiche = await request(ctx.http)
      .get(`/v1/admin/riders/${rider.riderId}`)
      .set(ops.auth)
      .expect(200);
    expect(fiche.body.agencyVouchedAt).toBeNull();

    const session = await portal(a.phone);
    const list = await request(ctx.http)
      .get('/v1/public/agency-portal/riders')
      .set(session)
      .expect(200);
    expect(list.body.items).toEqual([
      expect.objectContaining({
        id: rider.riderId,
        fullName: 'Paul Essomba',
        plateNumber: 'LT 123 AB',
        hasPhoto: true,
        state: 'TO_CONFIRM',
        vouchedAt: null,
      }),
    ]);
    // Le minimum : jamais les pièces, ni le garant.
    expect(Object.keys(list.body.items[0])).not.toContain('documents');
    expect(JSON.stringify(list.body)).not.toContain('guarantor');

    // Photo du visage, pour le reconnaître.
    const photo = await request(ctx.http)
      .get(`/v1/public/agency-portal/riders/${rider.riderId}/photo`)
      .set(session)
      .expect(200);
    expect(photo.headers['content-type']).toBe('image/png');
    expect(photo.headers['cache-control']).toContain('no-store');

    // Attestation générale d'abord.
    const noAttest = await request(ctx.http)
      .post(`/v1/public/agency-portal/riders/${rider.riderId}/vouch`)
      .set(session)
      .send({ seen: true })
      .expect(422);
    expect(noAttest.body.error.code).toBe('AGENCY_ATTESTATION_REQUIRED');
    await request(ctx.http)
      .post('/v1/public/agency-portal/riders/attestation')
      .set(session)
      .send({ checksRiders: true })
      .expect(204);
    const me = await request(ctx.http).get('/v1/public/agency-portal/me').set(session).expect(200);
    expect(me.body.agency.ridersAttestedAt).not.toBeNull();

    // Une attestation d'avant le texte 2026-12.5 de l'avocat ne compte plus : à refaire.
    await ctx.prisma.agency.update({
      where: { id: a.id },
      data: { ridersAttestedAt: new Date('2026-12-01T09:00:00Z') },
    });
    const old = await request(ctx.http).get('/v1/public/agency-portal/me').set(session).expect(200);
    expect(old.body.agency.ridersAttestedAt).toBeNull();
    const oldVouch = await request(ctx.http)
      .post(`/v1/public/agency-portal/riders/${rider.riderId}/vouch`)
      .set(session)
      .send({ seen: true })
      .expect(422);
    expect(oldVouch.body.error.code).toBe('AGENCY_ATTESTATION_REQUIRED');
    await request(ctx.http)
      .post('/v1/public/agency-portal/riders/attestation')
      .set(session)
      .send({ checksRiders: true })
      .expect(204);
    const renewed = await ctx.prisma.agency.findUniqueOrThrow({ where: { id: a.id } });
    expect(renewed.ridersAttestedAt!.getTime()).toBeGreaterThan(Date.parse('2026-12-20T23:00:00Z'));

    // La case « pièces et véhicule vus » est exigée.
    await request(ctx.http)
      .post(`/v1/public/agency-portal/riders/${rider.riderId}/vouch`)
      .set(session)
      .send({})
      .expect(400);
    await request(ctx.http)
      .post(`/v1/public/agency-portal/riders/${rider.riderId}/vouch`)
      .set(session)
      .send({ seen: true })
      .expect(204);
    const twice = await request(ctx.http)
      .post(`/v1/public/agency-portal/riders/${rider.riderId}/vouch`)
      .set(session)
      .send({ seen: true })
      .expect(409);
    expect(twice.body.error.code).toBe('AGENCY_RIDER_ALREADY_VOUCHED');

    // Attestation datée, gardée au journal avec le numéro masqué.
    const audit = await ctx.prisma.auditLog.findFirst({
      where: { action: 'rider.agency_vouched', entityId: rider.riderId },
    });
    expect(audit?.after).toMatchObject({ agencyId: a.id, statement: 'pieces_et_vehicule_vus' });
    expect(JSON.stringify(audit?.after)).not.toContain(a.phone);

    const waiting = await request(ctx.http)
      .get('/v1/public/agency-portal/riders')
      .set(session)
      .expect(200);
    expect(waiting.body.items[0].state).toBe('WAITING_TARA');

    await approve(rider.riderId).expect(200);
    const done = await request(ctx.http)
      .get('/v1/public/agency-portal/riders')
      .set(session)
      .expect(200);
    expect(done.body.items[0].state).toBe('ACTIVE');
  });

  it('« Je ne le connais pas » : le livreur redevient livreur de Tara, prévenu par SMS', async () => {
    const a = await agency();
    const rider = await candidate(a.code);
    const session = await portal(a.phone);
    await request(ctx.http)
      .post(`/v1/public/agency-portal/riders/${rider.riderId}/disown`)
      .set(session)
      .expect(204);
    const profile = await ctx.prisma.riderProfile.findUniqueOrThrow({
      where: { id: rider.riderId },
    });
    expect(profile.agencyId).toBeNull();
    expect(profile.status).toBe('PENDING');
    expect(ctx.sms.lastTo(rider.phone)?.text).toContain('ne vous a pas reconnu');
    // Livreur de Tara : Tara peut le valider sans agence.
    await approve(rider.riderId).expect(200);
    const list = await request(ctx.http)
      .get('/v1/public/agency-portal/riders')
      .set(session)
      .expect(200);
    expect(list.body.items).toEqual([]);
  });

  it('une agence ne voit ni ne touche les livreurs d’une autre', async () => {
    const mine = await agency();
    const other = await agency();
    const rider = await candidate(other.code);
    const session = await portal(mine.phone);
    await request(ctx.http)
      .post('/v1/public/agency-portal/riders/attestation')
      .set(session)
      .send({ checksRiders: true })
      .expect(204);
    const list = await request(ctx.http)
      .get('/v1/public/agency-portal/riders')
      .set(session)
      .expect(200);
    expect(list.body.items).toEqual([]);
    for (const action of ['vouch', 'disown']) {
      const res = await request(ctx.http)
        .post(`/v1/public/agency-portal/riders/${rider.riderId}/${action}`)
        .set(session)
        .send({ seen: true })
        .expect(404);
      expect(res.body.error.code).toBe('AGENCY_RIDER_NOT_FOUND');
    }
    await request(ctx.http)
      .get(`/v1/public/agency-portal/riders/${rider.riderId}/photo`)
      .set(session)
      .expect(404);
    // Sans session : refusé.
    await request(ctx.http).get('/v1/public/agency-portal/riders').expect(401);
    const profile = await ctx.prisma.riderProfile.findUniqueOrThrow({
      where: { id: rider.riderId },
    });
    expect(profile.agencyId).toBe(other.id);
    expect(profile.agencyVouchedAt).toBeNull();
  });

  it('l’équipe change l’agence : la nouvelle agence doit reconnaître le livreur à son tour', async () => {
    const first = await agency();
    const second = await agency();
    const rider = await candidate(first.code);
    const session = await portal(first.phone);
    await request(ctx.http)
      .post('/v1/public/agency-portal/riders/attestation')
      .set(session)
      .send({ checksRiders: true })
      .expect(204);
    await request(ctx.http)
      .post(`/v1/public/agency-portal/riders/${rider.riderId}/vouch`)
      .set(session)
      .send({ seen: true })
      .expect(204);
    const admin = await staffUser(ctx, ['ADMIN']);
    await request(ctx.http)
      .put(`/v1/admin/riders/${rider.riderId}/agency`)
      .set(admin.auth)
      .send({ agencyId: second.id })
      .expect(200);
    const res = await approve(rider.riderId).expect(422);
    expect(res.body.error.code).toBe('RIDER_AGENCY_NOT_VOUCHED');
  });

  it('alerte de solde : seuil de 10 courses, bandeau et un SMS par jour au plus', async () => {
    const a = await agency('VERIFIED');
    const session = await portal(a.phone);
    // Sans course récente : 10 × (20 % de 1 500 F + 50 F de SMS) = 3 500 F.
    await fund(a.id, 3_000);
    const low = await request(ctx.http)
      .get('/v1/public/agency-portal/account')
      .set(session)
      .expect(200);
    expect(low.body.lowBalance).toEqual({ threshold: 3_500, below: true });

    const alerts = ctx.app.get(AgencyBalanceAlertService);
    const before = ctx.sms.outbox.filter((sms) => sms.to === a.phone).length;
    await alerts.run(NOON);
    expect(ctx.sms.lastTo(a.phone)?.text).toContain('3 000 F');
    // Le même jour : pas de second SMS ; la nuit : jamais.
    await alerts.run(new Date(NOON.getTime() + 3 * 3_600_000));
    expect(ctx.sms.outbox.filter((sms) => sms.to === a.phone).length).toBe(before + 1);

    // Seuil calculé sur les parts mises de côté des 30 derniers jours.
    await ctx.prisma.agency.update({
      where: { id: a.id },
      data: { lowBalanceAlertedAt: null },
    });
    await fund(a.id, 2_000);
    const ok = await request(ctx.http)
      .get('/v1/public/agency-portal/account')
      .set(session)
      .expect(200);
    expect(ok.body.lowBalance).toEqual({ threshold: 3_500, below: false });
    await alerts.run(NOON);
    expect(ctx.sms.outbox.filter((sms) => sms.to === a.phone).length).toBe(before + 1);
  });

  it('pas d’alerte la nuit, ni pour une agence en attente', async () => {
    const pending = await agency('PENDING');
    const active = await agency('VERIFIED');
    const alerts = ctx.app.get(AgencyBalanceAlertService);
    // 23 h à Douala.
    await alerts.run(new Date('2026-12-10T22:00:00.000Z'));
    expect(ctx.sms.lastTo(active.phone)).toBeUndefined();
    await alerts.run(NOON);
    expect(ctx.sms.lastTo(pending.phone)).toBeUndefined();
    expect(ctx.sms.lastTo(active.phone)?.text).toContain('compte de');
  });
});
