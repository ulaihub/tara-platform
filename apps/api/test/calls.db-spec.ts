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
});
