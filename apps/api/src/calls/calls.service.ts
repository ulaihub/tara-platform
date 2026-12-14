import { createHmac } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import type { Redis } from 'ioredis';
import type { z } from 'zod';
import type { AuthUser } from '../auth/auth.types.js';
import { AppError } from '../common/errors/app-error.js';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import type { Order, OrderCall } from '../generated/prisma/client.js';
import { NotificationService } from '../notifications/notification.service.js';
import { shortName } from '../orders/orders.service.js';
import { trackingUrl } from '../orders/tracking-url.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { REDIS } from '../redis/redis.constants.js';
import { type RealtimeEvent, RealtimeService } from '../realtime/realtime.service.js';
import type {
  CallDto,
  CallSessionDto,
  CallSignalBody,
  IceServerDto,
  OrderCallsDto,
  RecipientCallPollDto,
} from './calls.schemas.js';

/** Étapes où l'on peut s'appeler (les mêmes que pour les messages). */
const OPEN_STATUSES = ['ASSIGNED', 'PICKED_UP', 'IN_DELIVERY', 'DELIVERY_FAILED'] as const;
const STAFF_ROLES = ['ADMIN', 'DISPATCHER', 'SUPPORT'];
/** Sans réponse au bout de ce délai, l'appel est manqué (l'app propose « Appel normal »). */
export const RING_SECONDS = 30;
/** Un appel décroché qui n'a pas été raccroché (téléphone éteint) est clos après ce délai. */
const MAX_CALL_MINUTES = 120;
const PUBLIC_STUN = 'stun:stun.l.google.com:19302';
/** Un SMS « Votre livreur vous appelle » au plus toutes les 2 minutes par course (A2). */
export const CALL_SMS_COOLDOWN_SECONDS = 120;
/** La page de suivi demande toutes les 3 s : vue depuis moins de 10 s, elle est ouverte. */
const PAGE_OPEN_SECONDS = 10;
/** Boîte aux lettres du destinataire : messages gardés le temps d'un appel. */
const MAILBOX_SECONDS = 15 * 60;
const MAILBOX_MAX = 400;

type Role = 'SENDER' | 'RIDER' | 'RECIPIENT';
/** Une personne de l'appel : un compte, ou le destinataire (sans compte, lien de suivi). */
type Party = { role: Role; userId: string | null };
type Viewer = Party;

const mailboxKey = (callId: string): string => `call:${callId}:recipient`;
const seenKey = (orderId: string): string => `tracking:${orderId}:seen`;
const smsKey = (orderId: string): string => `call:${orderId}:sms`;

/**
 * Appels gratuits par internet entre les personnes d'une course en cours : expéditeur ↔
 * livreur dans les apps (A1), livreur ↔ destinataire par la page de suivi (A2). Le serveur ne
 * transporte pas la voix : il garde la trace de l'appel, prévient l'autre personne (temps réel,
 * notification, ou SMS au destinataire) et relaie les messages WebRTC. Le destinataire n'a pas
 * de connexion temps réel : ses messages l'attendent dans une boîte relue par la page.
 */
@Injectable()
export class CallsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
    private readonly notifications: NotificationService,
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Appel lancé depuis une app : l'expéditeur appelle le livreur, le livreur l'un ou l'autre. */
  async start(
    user: AuthUser,
    orderId: string,
    to?: 'SENDER' | 'RIDER' | 'RECIPIENT',
  ): Promise<z.output<typeof CallSessionDto>> {
    const order = await this.orderOf(orderId);
    const me = this.partyOf(order, user);
    if (!me) throw AppError.notFound('ORDER_NOT_FOUND');
    if (!this.isOpen(order)) throw AppError.conflict('CALL_CLOSED');
    // L'expéditeur n'appelle que le livreur ; le livreur, l'expéditeur ou le destinataire.
    if (me.role === 'SENDER' && to && to !== 'RIDER') throw AppError.forbidden();
    const target: Role =
      me.role === 'SENDER' ? 'RIDER' : to === 'RECIPIENT' ? 'RECIPIENT' : 'SENDER';
    return this.open(order, me, this.party(order, target));
  }

  /** Le destinataire appelle le livreur depuis la page de suivi (A2). */
  async startAsRecipient(token: string): Promise<z.output<typeof CallSessionDto>> {
    const order = await this.orderByToken(token);
    if (!this.isOpen(order)) throw AppError.conflict('CALL_CLOSED');
    return this.open(order, RECIPIENT, this.party(order, 'RIDER'));
  }

  /** Appel ouvert depuis la notification (app fermée au moment de l'appel). */
  async get(user: AuthUser, callId: string): Promise<z.output<typeof CallSessionDto>> {
    const { call, me } = await this.find(user, callId);
    return this.session(call, me);
  }

  async answer(user: AuthUser, callId: string): Promise<z.output<typeof CallSessionDto>> {
    const { call, me } = await this.find(user, callId);
    return this.answerAs(call, me);
  }

  async decline(user: AuthUser, callId: string): Promise<z.output<typeof CallDto>> {
    const { call, me } = await this.find(user, callId);
    if (!isCallee(call, me)) throw AppError.forbidden();
    return this.close(call, me, 'DECLINED', ['RINGING']);
  }

  /** Raccrocher : avant la réponse, l'appel est manqué ; après, il est fini (ou coupé). */
  async end(
    user: AuthUser,
    callId: string,
    reason: 'hangup' | 'failed',
  ): Promise<z.output<typeof CallDto>> {
    const { call, me } = await this.find(user, callId);
    return this.endAs(call, me, reason);
  }

  /** Relais d'un message WebRTC à l'autre personne, tant que l'appel est vivant. */
  async signal(user: AuthUser, body: z.output<typeof CallSignalBody>): Promise<void> {
    const { call, me } = await this.find(user, body.callId);
    await this.relay(call, me, body);
  }

  // ---- Destinataire, par le lien de suivi (A2) ----

  /**
   * Relu toutes les 3 s par la page de suivi ouverte : l'appel en cours de la course (ou
   * null) et les messages arrivés depuis [after]. Marque aussi la page comme ouverte.
   */
  async poll(token: string, after: number): Promise<z.output<typeof RecipientCallPollDto>> {
    const order = await this.orderByToken(token);
    await this.redis.set(seenKey(order.id), '1', 'EX', PAGE_OPEN_SECONDS);
    if (!this.isOpen(order)) return { session: null, signals: [], next: 0 };
    await this.expire();
    const call = await this.prisma.orderCall.findFirst({
      where: {
        orderId: order.id,
        status: { in: ['RINGING', 'ONGOING'] },
        OR: [{ callerRole: 'RECIPIENT' }, { calleeRole: 'RECIPIENT' }],
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!call) return { session: null, signals: [], next: 0 };
    const raw = await this.redis.lrange(mailboxKey(call.id), Math.max(0, after), -1);
    const signals = raw.flatMap((item) => {
      try {
        return [JSON.parse(item) as { event: string; payload: Record<string, unknown> }];
      } catch {
        return [];
      }
    });
    return {
      session: await this.session(call, RECIPIENT),
      signals: signals.map((s) => ({ event: s.event, payload: s.payload })),
      next: Math.max(0, after) + raw.length,
    };
  }

  async answerAsRecipient(token: string, callId: string): Promise<z.output<typeof CallSessionDto>> {
    return this.answerAs(await this.recipientCall(token, callId), RECIPIENT);
  }

  async declineAsRecipient(token: string, callId: string): Promise<z.output<typeof CallDto>> {
    const call = await this.recipientCall(token, callId);
    if (!isCallee(call, RECIPIENT)) throw AppError.forbidden();
    return this.close(call, RECIPIENT, 'DECLINED', ['RINGING']);
  }

  async endAsRecipient(
    token: string,
    callId: string,
    reason: 'hangup' | 'failed',
  ): Promise<z.output<typeof CallDto>> {
    return this.endAs(await this.recipientCall(token, callId), RECIPIENT, reason);
  }

  async signalAsRecipient(token: string, body: z.output<typeof CallSignalBody>): Promise<void> {
    await this.relay(await this.recipientCall(token, body.callId), RECIPIENT, body);
  }

  /** Trace des appels d'une course : les personnes de la course et l'équipe (litiges). */
  async list(user: AuthUser, orderId: string): Promise<z.output<typeof OrderCallsDto>> {
    const order = await this.orderOf(orderId);
    const staff = user.roles.some((role) => STAFF_ROLES.includes(role));
    const me = this.partyOf(order, user);
    if (!staff && !me) throw AppError.notFound('ORDER_NOT_FOUND');
    const calls = await this.prisma.orderCall.findMany({
      where: {
        orderId,
        // L'expéditeur ne voit pas les appels entre le livreur et le destinataire.
        ...(!staff && me?.role === 'SENDER'
          ? { OR: [{ callerRole: 'SENDER' }, { calleeRole: 'SENDER' }] }
          : {}),
      },
      orderBy: { createdAt: 'asc' },
      take: 200,
    });
    const viewer: Viewer = me ?? { role: 'SENDER', userId: user.id };
    return { calls: calls.map((call) => this.toDto(call, viewer)) };
  }

  /** Appels sans réponse au bout de 30 s : manqués ; appels oubliés : clos. */
  @Cron('*/10 * * * * *', { name: 'call-expiry' })
  async expire(now = new Date()): Promise<number> {
    const ringLimit = new Date(now.getTime() - RING_SECONDS * 1000);
    const talkLimit = new Date(now.getTime() - MAX_CALL_MINUTES * 60_000);
    const due = await this.prisma.orderCall.findMany({
      where: {
        OR: [
          { status: 'RINGING', createdAt: { lte: ringLimit } },
          { status: 'ONGOING', answeredAt: { lte: talkLimit } },
        ],
      },
      take: 100,
    });
    let closed = 0;
    for (const call of due) {
      const status = call.status === 'RINGING' ? 'MISSED' : 'ENDED';
      const { count } = await this.prisma.orderCall.updateMany({
        where: { id: call.id, status: call.status },
        data: { status, endedAt: now },
      });
      if (count === 0) continue;
      closed += 1;
      const updated = { ...call, status, endedAt: now } as OrderCall;
      for (const party of [callerOf(call), calleeOf(call)])
        await this.emit(updated, party, 'call.ended', { call: this.toDto(updated, party) });
      if (status === 'MISSED') await this.notifyMissed(updated);
    }
    return closed;
  }

  /**
   * Serveurs pour établir la connexion : STUN public, puis notre coturn avec des
   * identifiants temporaires (méthode « REST API » de coturn : nom = expiration:utilisateur,
   * mot de passe = HMAC-SHA1 du nom avec le secret partagé).
   */
  iceServers(userId: string, now = Date.now()): z.output<typeof IceServerDto>[] {
    const servers: z.output<typeof IceServerDto>[] = [{ urls: [PUBLIC_STUN] }];
    const urls = this.env.TURN_URLS.split(',')
      .map((url) => url.trim())
      .filter((url) => url.length > 0);
    if (urls.length === 0 || !this.env.TURN_SECRET) return servers;
    const username = `${Math.floor(now / 1000) + this.env.TURN_TTL_SECONDS}:${userId}`;
    const credential = createHmac('sha1', this.env.TURN_SECRET).update(username).digest('base64');
    servers.push({ urls, username, credential });
    return servers;
  }

  // ---- Commun ----

  private async open(
    order: OrderWithRider,
    me: Party,
    peer: Party,
  ): Promise<z.output<typeof CallSessionDto>> {
    if (peer.role !== 'RECIPIENT' && !peer.userId) throw AppError.conflict('CALL_CLOSED');
    await this.expire();
    const busy = await this.prisma.orderCall.findFirst({
      where: { orderId: order.id, status: { in: ['RINGING', 'ONGOING'] } },
    });
    if (busy) throw AppError.conflict('CALL_BUSY');
    const call = await this.prisma.orderCall.create({
      data: {
        orderId: order.id,
        callerId: me.userId,
        callerRole: me.role,
        calleeId: peer.userId,
        calleeRole: peer.role,
      },
    });
    const myName = await this.nameOf(order, me);
    if (peer.userId) {
      this.realtime.toUser(peer.userId, 'call.incoming', {
        call: this.toDto(call, peer),
        reference: order.reference,
        peerName: myName,
        iceServers: this.iceServers(peer.userId),
      });
      await this.notifications.toUser(peer.userId, {
        template: 'CALL_INCOMING',
        params: { name: myName || order.reference, reference: order.reference },
        data: { type: 'call.incoming', callId: call.id, orderId: order.id },
        orderId: order.id,
        urgent: true,
        ttlSeconds: RING_SECONDS,
      });
    } else {
      await this.smsRecipient(order, myName);
    }
    return this.session(call, me);
  }

  /** Page de suivi fermée : SMS avec le lien, au plus un toutes les 2 minutes par course. */
  private async smsRecipient(order: OrderWithRider, riderName: string): Promise<void> {
    if (await this.redis.exists(seenKey(order.id))) return;
    const first = await this.redis.set(
      smsKey(order.id),
      '1',
      'EX',
      CALL_SMS_COOLDOWN_SECONDS,
      'NX',
    );
    if (first !== 'OK') return;
    await this.notifications.toPhone({
      phone: order.recipientPhone,
      locale: 'fr',
      orderId: order.id,
      template: 'CALL_RECIPIENT',
      params: {
        name: riderName || 'Tara',
        reference: order.reference,
        url: trackingUrl(this.env, order.trackingToken),
      },
      smsOnly: true,
    });
  }

  private async answerAs(call: OrderCall, me: Party): Promise<z.output<typeof CallSessionDto>> {
    if (!isCallee(call, me)) throw AppError.forbidden();
    const now = new Date();
    const fresh = new Date(now.getTime() - RING_SECONDS * 1000);
    const { count } = await this.prisma.orderCall.updateMany({
      where: { id: call.id, status: 'RINGING', createdAt: { gt: fresh } },
      data: { status: 'ONGOING', answeredAt: now },
    });
    if (count === 0) throw AppError.conflict('CALL_NOT_FOUND');
    const updated = await this.prisma.orderCall.findUniqueOrThrow({ where: { id: call.id } });
    const caller = callerOf(call);
    await this.emit(updated, caller, 'call.answered', { call: this.toDto(updated, caller) });
    return this.session(updated, me);
  }

  private async endAs(
    call: OrderCall,
    me: Party,
    reason: 'hangup' | 'failed',
  ): Promise<z.output<typeof CallDto>> {
    if (call.status === 'RINGING')
      return this.close(call, me, isCallee(call, me) ? 'DECLINED' : 'MISSED', ['RINGING']);
    return this.close(call, me, reason === 'failed' ? 'FAILED' : 'ENDED', ['ONGOING']);
  }

  private async relay(
    call: OrderCall,
    me: Party,
    body: z.output<typeof CallSignalBody>,
  ): Promise<void> {
    if (call.status !== 'RINGING' && call.status !== 'ONGOING')
      throw AppError.conflict('CALL_NOT_FOUND');
    await this.emit(call, peerOf(call, me), 'call.signal', {
      callId: call.id,
      type: body.type,
      sdp: body.sdp ?? null,
      candidate: body.candidate ?? null,
    });
  }

  /** Événement vers une personne : temps réel pour un compte, boîte aux lettres sinon. */
  private async emit(
    call: OrderCall,
    party: Party,
    event: RealtimeEvent,
    payload: Record<string, unknown>,
  ): Promise<void> {
    if (party.userId) {
      this.realtime.toUser(party.userId, event, payload);
      return;
    }
    const key = mailboxKey(call.id);
    const size = await this.redis.rpush(key, JSON.stringify({ event, payload }));
    await this.redis.expire(key, MAILBOX_SECONDS);
    if (size > MAILBOX_MAX) throw AppError.tooMany('RATE_LIMITED');
  }

  private async close(
    call: OrderCall,
    by: Party,
    status: 'ENDED' | 'MISSED' | 'DECLINED' | 'FAILED',
    from: ('RINGING' | 'ONGOING')[],
  ): Promise<z.output<typeof CallDto>> {
    const now = new Date();
    const { count } = await this.prisma.orderCall.updateMany({
      where: { id: call.id, status: { in: from } },
      data: { status, endedAt: now },
    });
    const updated = await this.prisma.orderCall.findUniqueOrThrow({ where: { id: call.id } });
    if (count > 0) {
      const peer = peerOf(call, by);
      await this.emit(updated, peer, 'call.ended', { call: this.toDto(updated, peer) });
      if (status === 'MISSED') await this.notifyMissed(updated);
    }
    return this.toDto(updated, by);
  }

  /** Appel manqué : notification à la personne appelée (le destinataire a déjà eu le SMS). */
  private async notifyMissed(call: OrderCall): Promise<void> {
    if (!call.calleeId) return;
    const order = await this.orderOf(call.orderId);
    await this.notifications.toUser(call.calleeId, {
      template: 'CALL_MISSED',
      params: {
        name: (await this.nameOf(order, callerOf(call))) || order.reference,
        reference: order.reference,
      },
      data: { type: 'call.missed', callId: call.id, orderId: call.orderId },
      orderId: call.orderId,
    });
  }

  private async session(call: OrderCall, me: Party): Promise<z.output<typeof CallSessionDto>> {
    const order = await this.orderOf(call.orderId);
    return {
      call: this.toDto(call, me),
      peerName: await this.nameOf(order, peerOf(call, me)),
      reference: order.reference,
      iceServers: this.iceServers(me.userId ?? `recipient-${call.orderId}`),
    };
  }

  private isOpen(order: Order): boolean {
    return order.riderId !== null && (OPEN_STATUSES as readonly string[]).includes(order.status);
  }

  private async orderOf(orderId: string): Promise<OrderWithRider> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { rider: { select: { userId: true } } },
    });
    if (!order) throw AppError.notFound('ORDER_NOT_FOUND');
    return order;
  }

  private async orderByToken(token: string): Promise<OrderWithRider> {
    const order = await this.prisma.order.findUnique({
      where: { trackingToken: token },
      include: { rider: { select: { userId: true } } },
    });
    if (!order) throw AppError.notFound('ORDER_NOT_FOUND');
    return order;
  }

  /** Place d'un compte dans la course (null : il n'en fait pas partie). */
  private partyOf(order: OrderWithRider, user: AuthUser): Party | null {
    const riderUserId = order.rider?.userId ?? null;
    if (riderUserId === user.id) return { role: 'RIDER', userId: user.id };
    if (order.senderId === user.id) return { role: 'SENDER', userId: user.id };
    return null;
  }

  private party(order: OrderWithRider, role: Role): Party {
    if (role === 'RECIPIENT') return RECIPIENT;
    if (role === 'SENDER') return { role, userId: order.senderId };
    return { role, userId: order.rider?.userId ?? null };
  }

  /** Un appel n'est visible que par ses deux personnes. */
  private async find(user: AuthUser, callId: string): Promise<{ call: OrderCall; me: Party }> {
    const call = await this.prisma.orderCall.findUnique({ where: { id: callId } });
    if (call?.callerId === user.id) return { call, me: callerOf(call) };
    if (call?.calleeId === user.id) return { call, me: calleeOf(call) };
    throw AppError.notFound('CALL_NOT_FOUND');
  }

  /** Appel du destinataire : seulement avec le lien de suivi de cette course. */
  private async recipientCall(token: string, callId: string): Promise<OrderCall> {
    const order = await this.orderByToken(token);
    const call = await this.prisma.orderCall.findUnique({ where: { id: callId } });
    if (
      !call ||
      call.orderId !== order.id ||
      (call.callerRole !== 'RECIPIENT' && call.calleeRole !== 'RECIPIENT')
    )
      throw AppError.notFound('CALL_NOT_FOUND');
    return call;
  }

  /** Prénom et initiale ; pour le destinataire, celui donné par l'expéditeur. */
  private async nameOf(order: Order, party: Party): Promise<string> {
    if (!party.userId) return shortName(order.recipientName);
    const user = await this.prisma.user.findUnique({
      where: { id: party.userId },
      select: { fullName: true },
    });
    return shortName(user?.fullName ?? '');
  }

  private toDto(call: OrderCall, viewer: Viewer): z.output<typeof CallDto> {
    const duration =
      call.answeredAt && call.endedAt
        ? Math.max(0, Math.round((call.endedAt.getTime() - call.answeredAt.getTime()) / 1000))
        : 0;
    return {
      id: call.id,
      orderId: call.orderId,
      mine: sameParty(callerOf(call), viewer),
      callerRole: asRole(call.callerRole),
      calleeRole: asRole(call.calleeRole),
      status: call.status,
      createdAt: call.createdAt.toISOString(),
      answeredAt: call.answeredAt?.toISOString() ?? null,
      endedAt: call.endedAt?.toISOString() ?? null,
      durationSeconds: duration,
    };
  }
}

type OrderWithRider = Order & { rider: { userId: string } | null };

const RECIPIENT: Party = { role: 'RECIPIENT', userId: null };

function asRole(role: string): Role {
  return role === 'RIDER' || role === 'RECIPIENT' ? role : 'SENDER';
}

function callerOf(call: OrderCall): Party {
  return { role: asRole(call.callerRole), userId: call.callerId };
}

function calleeOf(call: OrderCall): Party {
  return { role: asRole(call.calleeRole), userId: call.calleeId };
}

function sameParty(a: Party, b: Party): boolean {
  return a.role === b.role && a.userId === b.userId;
}

function isCallee(call: OrderCall, me: Party): boolean {
  return sameParty(calleeOf(call), me);
}

function peerOf(call: OrderCall, me: Party): Party {
  return isCallee(call, me) ? callerOf(call) : calleeOf(call);
}
