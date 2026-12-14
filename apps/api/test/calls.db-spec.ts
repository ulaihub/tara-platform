import { createHmac, randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { io, type Socket } from 'socket.io-client';
import { CallsService } from '../src/calls/calls.service.js';
import { type FakePushProvider, PUSH_PROVIDER } from '../src/notifications/push.provider.js';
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
import { activeRider, goOnline, resetPresence, type TestRider } from './helpers/riders.js';

function next<T>(socket: Socket, event: string, timeoutMs = 3_000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Pas d'événement ${event}`)), timeoutMs);
    socket.once(event, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

describe('Appels gratuits par internet (A1)', () => {
  let ctx: TestContext;
  let url: string;
  let admin: SignedIn;
  let shop: TestMerchant & { pushToken: string };
  let push: FakePushProvider;
  const sockets: Socket[] = [];

  beforeAll(async () => {
    ctx = await createTestApp({
      TURN_URLS: 'turn:turn.tara.test:3478, turns:turn.tara.test:5349',
      TURN_SECRET: 's'.repeat(40),
    });
    await ctx.app.listen(0);
    const { port } = ctx.app.getHttpServer().address() as AddressInfo;
    url = `http://127.0.0.1:${port}/realtime`;
    admin = await staffUser(ctx, ['ADMIN']);
    await setupDouala(ctx, admin);
    const pushToken = `push-${randomUUID()}`;
    const signed = await merchant(ctx);
    await request(ctx.http)
      .put(`/v1/me/devices/${signed.installationId}/push-token`)
      .set(signed.auth)
      .send({ pushToken })
      .expect(204);
    shop = { ...signed, pushToken };
    push = ctx.app.get<FakePushProvider>(PUSH_PROVIDER);
  });
  beforeEach(async () => {
    await resetPresence();
  });
  afterEach(() => {
    for (const socket of sockets.splice(0)) socket.disconnect();
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  async function connect(user: { accessToken: string }): Promise<Socket> {
    const socket = io(url, {
      transports: ['websocket'],
      auth: { token: user.accessToken },
      reconnection: false,
    });
    sockets.push(socket);
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', () => resolve());
      socket.once('connect_error', (error) => reject(error));
    });
    return socket;
  }

  async function assigned(): Promise<{ orderId: string; rider: TestRider }> {
    const rider = await activeRider(ctx);
    await goOnline(ctx, rider, nearAkwa(0.001));
    const order = await placeOrder(ctx, shop);
    const offer = await ctx.prisma.dispatchOffer.findFirstOrThrow({
      where: { orderId: order.id, riderId: rider.riderId, outcome: 'PENDING' },
    });
    await request(ctx.http).post(`/v1/rider/offers/${offer.id}/accept`).set(rider.auth).expect(200);
    return { orderId: order.id, rider };
  }

  it('le livreur appelle, l’expéditeur décroche, ils échangent, puis raccrochent', async () => {
    const { orderId, rider } = await assigned();
    const shopSocket = await connect(shop);
    const riderSocket = await connect(rider);
    const incoming = next<{ call: { id: string; mine: boolean }; iceServers: unknown[] }>(
      shopSocket,
      'call.incoming',
    );
    const started = await request(ctx.http)
      .post(`/v1/orders/${orderId}/calls`)
      .set(rider.auth)
      .expect(201);
    expect(started.body.call).toMatchObject({ mine: true, callerRole: 'RIDER', status: 'RINGING' });
    // Numéros jamais donnés : seulement un prénom.
    expect(JSON.stringify(started.body)).not.toMatch(/\+?237\d{6,}/);
    const callId: string = started.body.call.id;
    const ring = await incoming;
    expect(ring.call).toMatchObject({ id: callId, mine: false });
    expect(push.lastTo(shop.pushToken)).toMatchObject({
      data: { type: 'call.incoming', callId, orderId },
      channel: 'calls',
      urgent: true,
    });

    // Identifiants TURN temporaires, vérifiables par coturn avec le secret partagé.
    const turn = started.body.iceServers.find((s: { username?: string }) => s.username);
    expect(turn.urls).toEqual(['turn:turn.tara.test:3478', 'turns:turn.tara.test:5349']);
    expect(turn.credential).toBe(
      createHmac('sha1', 's'.repeat(40)).update(turn.username).digest('base64'),
    );
    expect(Number(turn.username.split(':')[0])).toBeGreaterThan(Date.now() / 1000);

    // Un deuxième appel sur la même course pendant que ça sonne : refusé.
    const busy = await request(ctx.http)
      .post(`/v1/orders/${orderId}/calls`)
      .set(shop.auth)
      .expect(409);
    expect(busy.body.error.code).toBe('CALL_BUSY');
    // App fermée : l'appel est relu depuis la notification.
    const fetched = await request(ctx.http).get(`/v1/calls/${callId}`).set(shop.auth).expect(200);
    expect(fetched.body).toMatchObject({
      call: { id: callId, status: 'RINGING' },
      reference: expect.stringMatching(/^TR-/),
    });
    // Seule la personne appelée décroche.
    await request(ctx.http).post(`/v1/calls/${callId}/answer`).set(rider.auth).expect(403);

    const answered = next<{ call: { status: string } }>(riderSocket, 'call.answered');
    await request(ctx.http).post(`/v1/calls/${callId}/answer`).set(shop.auth).expect(200);
    expect((await answered).call.status).toBe('ONGOING');

    // Messages WebRTC relayés à l'autre personne seulement.
    const offer = next<{ type: string; sdp: string }>(shopSocket, 'call.signal');
    const ack = await riderSocket.emitWithAck('call.signal', {
      callId,
      type: 'offer',
      sdp: 'v=0 offre',
    });
    expect(ack).toEqual({ ok: true });
    expect(await offer).toMatchObject({ callId, type: 'offer', sdp: 'v=0 offre' });
    const stranger = await signIn(ctx);
    const strangerSocket = await connect(stranger);
    expect(
      await strangerSocket.emitWithAck('call.signal', { callId, type: 'offer', sdp: 'x' }),
    ).toEqual({ ok: false, error: 'CALL_NOT_FOUND' });

    const ended = next<{ call: { status: string } }>(riderSocket, 'call.ended');
    const end = await request(ctx.http)
      .post(`/v1/calls/${callId}/end`)
      .set(shop.auth)
      .send({})
      .expect(200);
    expect(end.body.status).toBe('ENDED');
    expect((await ended).call.status).toBe('ENDED');

    // Trace : les deux personnes et l'équipe ; personne d'autre.
    const trace = await request(ctx.http)
      .get(`/v1/orders/${orderId}/calls`)
      .set(admin.auth)
      .expect(200);
    expect(trace.body.calls).toEqual([expect.objectContaining({ id: callId, status: 'ENDED' })]);
    await request(ctx.http).get(`/v1/orders/${orderId}/calls`).set(stranger.auth).expect(404);
    await request(ctx.http).post(`/v1/orders/${orderId}/calls`).set(stranger.auth).expect(404);
    await request(ctx.http).post(`/v1/calls/${callId}/end`).set(stranger.auth).send({}).expect(404);
    await request(ctx.http).get(`/v1/calls/${callId}`).set(stranger.auth).expect(404);
  });

  it('sans réponse en 30 s : appel manqué, l’autre est prévenu', async () => {
    const { orderId, rider } = await assigned();
    const started = await request(ctx.http)
      .post(`/v1/orders/${orderId}/calls`)
      .set(shop.auth)
      .expect(201);
    const callId: string = started.body.call.id;
    const calls = ctx.app.get(CallsService);
    expect(await calls.expire(new Date(Date.now() + 10_000))).toBe(0);
    expect(await calls.expire(new Date(Date.now() + 31_000))).toBeGreaterThanOrEqual(1);
    const call = await ctx.prisma.orderCall.findUniqueOrThrow({ where: { id: callId } });
    expect(call.status).toBe('MISSED');
    expect(push.lastTo(rider.pushToken)).toMatchObject({ data: { type: 'call.missed', callId } });
    // Trop tard pour décrocher.
    const late = await request(ctx.http)
      .post(`/v1/calls/${callId}/answer`)
      .set(rider.auth)
      .expect(409);
    expect(late.body.error.code).toBe('CALL_NOT_FOUND');
  });

  it('refuser, ou coupure réseau, sont notés tels quels', async () => {
    const { orderId, rider } = await assigned();
    const first = await request(ctx.http)
      .post(`/v1/orders/${orderId}/calls`)
      .set(shop.auth)
      .expect(201);
    const declined = await request(ctx.http)
      .post(`/v1/calls/${first.body.call.id}/decline`)
      .set(rider.auth)
      .expect(200);
    expect(declined.body.status).toBe('DECLINED');

    const second = await request(ctx.http)
      .post(`/v1/orders/${orderId}/calls`)
      .set(shop.auth)
      .expect(201);
    await request(ctx.http)
      .post(`/v1/calls/${second.body.call.id}/answer`)
      .set(rider.auth)
      .expect(200);
    const failed = await request(ctx.http)
      .post(`/v1/calls/${second.body.call.id}/end`)
      .set(rider.auth)
      .send({ reason: 'failed' })
      .expect(200);
    expect(failed.body.status).toBe('FAILED');
  });

  it('pas d’appel en dehors d’une course en cours', async () => {
    const { orderId, rider } = await assigned();
    await request(ctx.http)
      .post(`/v1/rider/orders/${orderId}/release`)
      .set(rider.auth)
      .send({ reason: 'Crevaison' })
      .expect(204);
    const closed = await request(ctx.http)
      .post(`/v1/orders/${orderId}/calls`)
      .set(shop.auth)
      .expect(409);
    expect(closed.body.error.code).toBe('CALL_CLOSED');
    // Commande sans livreur : rien à appeler.
    const waiting = await placeOrder(ctx, shop);
    const none = await request(ctx.http)
      .post(`/v1/orders/${waiting.id}/calls`)
      .set(shop.auth)
      .expect(409);
    expect(none.body.error.code).toBe('CALL_CLOSED');
  });

  describe('avec le destinataire, par la page de suivi (A2)', () => {
    async function tokenOf(orderId: string): Promise<string> {
      const order = await ctx.prisma.order.findUniqueOrThrow({ where: { id: orderId } });
      return order.trackingToken;
    }
    const smsCount = (orderId: string) =>
      ctx.prisma.notification.count({ where: { orderId, template: 'CALL_RECIPIENT' } });

    it('le livreur appelle : SMS si la page est fermée, la page décroche et échange', async () => {
      const { orderId, rider } = await assigned();
      const token = await tokenOf(orderId);
      const riderSocket = await connect(rider);
      const started = await request(ctx.http)
        .post(`/v1/orders/${orderId}/calls`)
        .set(rider.auth)
        .send({ to: 'RECIPIENT' })
        .expect(201);
      expect(started.body.call).toMatchObject({
        callerRole: 'RIDER',
        calleeRole: 'RECIPIENT',
        status: 'RINGING',
      });
      const callId: string = started.body.call.id;
      // Page fermée : SMS avec le lien de suivi, jamais le code de livraison.
      expect(await smsCount(orderId)).toBe(1);
      const sms = await ctx.prisma.notification.findFirstOrThrow({
        where: { orderId, template: 'CALL_RECIPIENT' },
      });
      expect(JSON.stringify(sms.payload)).toContain(`https://tara.test/t/${token}`);
      expect(sms.channel).toBe('SMS');

      // La page relit : l'appel sonne chez elle, avec le prénom du livreur seulement.
      const polled = await request(ctx.http).get(`/v1/public/tracking/${token}/calls`).expect(200);
      expect(polled.body.session.call).toMatchObject({ id: callId, mine: false });
      expect(polled.body.session.iceServers.length).toBeGreaterThan(0);
      expect(JSON.stringify(polled.body)).not.toMatch(/\+?237\d{6,}/);
      await request(ctx.http)
        .get(`/v1/public/tracking/${'x'.repeat(30)}/calls`)
        .expect(404);

      const answered = next<{ call: { status: string } }>(riderSocket, 'call.answered');
      await request(ctx.http)
        .post(`/v1/public/tracking/${token}/calls/${callId}/answer`)
        .expect(200);
      expect((await answered).call.status).toBe('ONGOING');

      // Livreur → page : dans la boîte relue par la page.
      expect(
        await riderSocket.emitWithAck('call.signal', { callId, type: 'offer', sdp: 'v=0 offre' }),
      ).toEqual({ ok: true });
      const mail = await request(ctx.http)
        .get(`/v1/public/tracking/${token}/calls?after=0`)
        .expect(200);
      expect(mail.body.signals).toEqual([
        expect.objectContaining({
          event: 'call.signal',
          payload: expect.objectContaining({ type: 'offer', sdp: 'v=0 offre' }),
        }),
      ]);
      const again = await request(ctx.http)
        .get(`/v1/public/tracking/${token}/calls?after=${mail.body.next}`)
        .expect(200);
      expect(again.body.signals).toEqual([]);
      // Page → livreur : temps réel.
      const answer = next<{ type: string; sdp: string }>(riderSocket, 'call.signal');
      await request(ctx.http)
        .post(`/v1/public/tracking/${token}/calls/${callId}/signal`)
        .send({ type: 'answer', sdp: 'v=0 reponse' })
        .expect(204);
      expect(await answer).toMatchObject({ callId, type: 'answer', sdp: 'v=0 reponse' });

      const ended = next<{ call: { status: string } }>(riderSocket, 'call.ended');
      await request(ctx.http)
        .post(`/v1/public/tracking/${token}/calls/${callId}/end`)
        .send({})
        .expect(200);
      expect((await ended).call.status).toBe('ENDED');

      // Rappel tout de suite, page ouverte depuis peu : pas de nouveau SMS.
      const second = await request(ctx.http)
        .post(`/v1/orders/${orderId}/calls`)
        .set(rider.auth)
        .send({ to: 'RECIPIENT' })
        .expect(201);
      await request(ctx.http)
        .post(`/v1/calls/${second.body.call.id}/end`)
        .set(rider.auth)
        .send({})
        .expect(200);
      expect(await smsCount(orderId)).toBe(1);

      // L'expéditeur ne voit pas ces appels ; l'équipe les voit tous.
      const shopTrace = await request(ctx.http)
        .get(`/v1/orders/${orderId}/calls`)
        .set(shop.auth)
        .expect(200);
      expect(shopTrace.body.calls).toEqual([]);
      const staffTrace = await request(ctx.http)
        .get(`/v1/orders/${orderId}/calls`)
        .set(admin.auth)
        .expect(200);
      expect(staffTrace.body.calls).toHaveLength(2);
      // L'expéditeur n'appelle pas le destinataire.
      await request(ctx.http)
        .post(`/v1/orders/${orderId}/calls`)
        .set(shop.auth)
        .send({ to: 'RECIPIENT' })
        .expect(403);
    });

    it('un SMS d’appel au plus toutes les 2 minutes par course', async () => {
      const { orderId, rider } = await assigned();
      for (let i = 0; i < 2; i += 1) {
        const started = await request(ctx.http)
          .post(`/v1/orders/${orderId}/calls`)
          .set(rider.auth)
          .send({ to: 'RECIPIENT' })
          .expect(201);
        await request(ctx.http)
          .post(`/v1/calls/${started.body.call.id}/end`)
          .set(rider.auth)
          .send({})
          .expect(200);
      }
      expect(await smsCount(orderId)).toBe(1);
    });

    it('le destinataire appelle son livreur ; plus rien après la course', async () => {
      const { orderId, rider } = await assigned();
      const token = await tokenOf(orderId);
      const incoming = next<{ call: { id: string }; peerName: string }>(
        await connect(rider),
        'call.incoming',
      );
      const started = await request(ctx.http)
        .post(`/v1/public/tracking/${token}/calls`)
        .expect(201);
      expect(started.body.call).toMatchObject({ mine: true, callerRole: 'RECIPIENT' });
      expect((await incoming).call.id).toBe(started.body.call.id);
      expect(push.lastTo(rider.pushToken)).toMatchObject({
        data: { type: 'call.incoming', callId: started.body.call.id },
      });
      // Sans réponse : manqué, le livreur est prévenu.
      await ctx.app.get(CallsService).expire(new Date(Date.now() + 31_000));
      expect(push.lastTo(rider.pushToken)).toMatchObject({ data: { type: 'call.missed' } });
      // Le lien ne donne pas accès aux appels des autres.
      const other = await assigned();
      const theirs = await request(ctx.http)
        .post(`/v1/orders/${other.orderId}/calls`)
        .set(other.rider.auth)
        .expect(201);
      await request(ctx.http)
        .post(`/v1/public/tracking/${token}/calls/${theirs.body.call.id}/answer`)
        .expect(404);

      await request(ctx.http)
        .post(`/v1/rider/orders/${orderId}/release`)
        .set(rider.auth)
        .send({ reason: 'Crevaison' })
        .expect(204);
      const closed = await request(ctx.http).post(`/v1/public/tracking/${token}/calls`).expect(409);
      expect(closed.body.error.code).toBe('CALL_CLOSED');
      const poll = await request(ctx.http).get(`/v1/public/tracking/${token}/calls`).expect(200);
      expect(poll.body.session).toBeNull();
    });
  });
});
