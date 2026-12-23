import request from 'supertest';
import { newAgencyCode } from '../src/agencies/agency-code.js';
import { PublicTrackingService } from '../src/public-tracking/public-tracking.service.js';
import {
  createTestApp,
  otpFrom,
  randomPhone,
  type SignedIn,
  staffUser,
  type TestContext,
} from './helpers/app.js';
import { merchant, nearAkwa, placeOrder, setupDouala } from './helpers/orders.js';
import { activeRider, goOnline, resetPresence } from './helpers/riders.js';

const TARA = '+237640114064';
const PUBLIC_PHONE = '+237699112233';

/** Contact du destinataire sur la page de suivi : agence du livreur, sinon support Tara. */
describe('Contact du destinataire', () => {
  let ctx: TestContext;
  let admin: SignedIn;

  beforeAll(async () => {
    ctx = await createTestApp();
    admin = await staffUser(ctx, ['ADMIN']);
    await setupDouala(ctx, admin);
  });
  beforeEach(async () => {
    await resetPresence();
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  const agency = (customerPhone: string | null) =>
    ctx.prisma.agency.create({
      data: {
        name: 'Express Akwa',
        code: newAgencyCode(),
        managerName: 'Responsable Fictif',
        managerPhone: randomPhone(),
        customerPhone,
        status: 'VERIFIED',
        starterAt: new Date(),
      },
    });

  /** Course prise par un livreur (de l'agence donnée), par la vraie route d'acceptation. */
  async function taken(agencyId: string | null) {
    const rider = await activeRider(ctx);
    if (agencyId) {
      await ctx.prisma.riderProfile.update({ where: { id: rider.riderId }, data: { agencyId } });
    }
    await goOnline(ctx, rider, nearAkwa(0.001));
    const placed = await placeOrder(ctx, await merchant(ctx));
    const { trackingToken: token } = await ctx.prisma.order.findUniqueOrThrow({
      where: { id: placed.id },
    });
    const before = await view(token);
    const offer = await ctx.prisma.dispatchOffer.findFirstOrThrow({
      where: { orderId: placed.id, outcome: 'PENDING' },
    });
    await request(ctx.http).post(`/v1/rider/offers/${offer.id}/accept`).set(rider.auth).expect(200);
    return { rider, orderId: placed.id, token, before };
  }

  const view = async (token: string) =>
    (await request(ctx.http).get(`/v1/public/tracking/${token}`).expect(200)).body;

  it('personne avant qu’un livreur prenne la course, puis son agence ; jamais le responsable', async () => {
    const a = await agency(PUBLIC_PHONE);
    const { token, before, rider } = await taken(a.id);
    expect(before.contact).toBeNull();
    const page = await view(token);
    expect(page.contact).toEqual({ agency: 'Express Akwa', who: 'AGENCY', phone: PUBLIC_PHONE });
    expect(JSON.stringify(page)).not.toContain(a.managerPhone);

    // Le livreur change d'agence : la course garde l'agence qui l'a faite.
    const other = await agency('+237699445566');
    await ctx.prisma.riderProfile.update({
      where: { id: rider.riderId },
      data: { agencyId: other.id },
    });
    expect((await view(token)).contact.phone).toBe(PUBLIC_PHONE);

    // Agence suspendue : le support Tara prend le relais.
    await ctx.prisma.agency.update({ where: { id: a.id }, data: { status: 'SUSPENDED' } });
    expect((await view(token)).contact).toEqual({
      agency: 'Express Akwa',
      who: 'TARA',
      phone: TARA,
    });
  });

  it('agence sans numéro : son nom et le support Tara ; livreur indépendant : le support Tara', async () => {
    const a = await agency(null);
    expect((await view((await taken(a.id)).token)).contact).toEqual({
      agency: 'Express Akwa',
      who: 'TARA',
      phone: TARA,
    });
    await resetPresence();
    expect((await view((await taken(null)).token)).contact).toEqual({
      agency: null,
      who: 'TARA',
      phone: TARA,
    });
  });

  it('livré : contact gardé pendant le délai de réclamation, puis retiré', async () => {
    const a = await agency(PUBLIC_PHONE);
    const { token, orderId } = await taken(a.id);
    const tracking = ctx.app.get(PublicTrackingService);
    const deliveredAt = new Date('2026-11-02T10:00:00Z');
    await ctx.prisma.order.update({
      where: { id: orderId },
      data: { status: 'DELIVERED', deliveredAt },
    });
    const day = (n: number) => new Date(deliveredAt.getTime() + n * 86_400_000);
    expect((await tracking.view(token, day(7))).contact?.phone).toBe(PUBLIC_PHONE);
    expect((await tracking.view(token, day(15))).contact).toBeNull();
  });

  it('l’agence choisit, change et retire son numéro depuis sa page ; tout est au journal', async () => {
    const a = await agency(null);
    const challenge = await request(ctx.http)
      .post('/v1/public/agency-portal/code')
      .send({ phone: a.managerPhone })
      .expect(201);
    const session = await request(ctx.http)
      .post('/v1/public/agency-portal/session')
      .send({
        challengeId: challenge.body.challengeId,
        code: otpFrom(ctx.sms, a.managerPhone),
      })
      .expect(200);
    const auth = { 'x-agency-session': session.body.token as string };
    const put = (phone: string | null) =>
      request(ctx.http).put('/v1/public/agency-portal/customer-phone').set(auth).send({ phone });
    await put('12345').expect(400);
    await request(ctx.http)
      .put('/v1/public/agency-portal/customer-phone')
      .send({ phone: PUBLIC_PHONE })
      .expect(401);
    await put(PUBLIC_PHONE).expect(204);
    const me = await request(ctx.http).get('/v1/public/agency-portal/me').set(auth).expect(200);
    expect(me.body.agency.customerPhone).toBe(PUBLIC_PHONE);
    await put(null).expect(204);
    expect(
      (await ctx.prisma.agency.findUniqueOrThrow({ where: { id: a.id } })).customerPhone,
    ).toBeNull();
    expect(
      await ctx.prisma.auditLog.count({
        where: { entityId: a.id, action: 'agency.customer_phone_changed' },
      }),
    ).toBe(2);
  });
});
