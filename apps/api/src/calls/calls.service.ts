import { createHmac } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import type { z } from 'zod';
import type { AuthUser } from '../auth/auth.types.js';
import { AppError } from '../common/errors/app-error.js';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import type { Order, OrderCall } from '../generated/prisma/client.js';
import { NotificationService } from '../notifications/notification.service.js';
import { shortName } from '../orders/orders.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import type {
  CallDto,
  CallSessionDto,
  CallSignalBody,
  IceServerDto,
  OrderCallsDto,
} from './calls.schemas.js';

/** Étapes où l'expéditeur et le livreur peuvent s'appeler (les mêmes que pour les messages). */
const OPEN_STATUSES = ['ASSIGNED', 'PICKED_UP', 'IN_DELIVERY', 'DELIVERY_FAILED'] as const;
const STAFF_ROLES = ['ADMIN', 'DISPATCHER', 'SUPPORT'];
/** Sans réponse au bout de ce délai, l'appel est manqué (l'app propose « Appel normal »). */
export const RING_SECONDS = 30;
/** Un appel décroché qui n'a pas été raccroché (téléphone éteint) est clos après ce délai. */
const MAX_CALL_MINUTES = 120;
const PUBLIC_STUN = 'stun:stun.l.google.com:19302';

type Side = 'SENDER' | 'RIDER';

/**
 * Appels gratuits par internet (A1) entre l'expéditeur et le livreur d'une course en cours.
 * Le serveur ne transporte pas la voix : il garde la trace de l'appel, prévient l'autre
 * personne (temps réel et notification) et relaie les messages WebRTC. La voix passe
 * directement d'un téléphone à l'autre, ou par notre serveur coturn quand le réseau l'empêche.
 */
@Injectable()
export class CallsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
    private readonly notifications: NotificationService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async start(user: AuthUser, orderId: string): Promise<z.output<typeof CallSessionDto>> {
    const { order, side, peerId } = await this.participant(user, orderId);
    if (!this.isOpen(order)) throw AppError.conflict('CALL_CLOSED');
    await this.expire();
    const busy = await this.prisma.orderCall.findFirst({
      where: { orderId, status: { in: ['RINGING', 'ONGOING'] } },
    });
    if (busy) throw AppError.conflict('CALL_BUSY');
    const call = await this.prisma.orderCall.create({
      data: { orderId, callerId: user.id, callerRole: side, calleeId: peerId },
    });
    const [me, peer] = await Promise.all([this.name(user.id), this.name(peerId)]);
    this.realtime.toUser(peerId, 'call.incoming', {
      call: this.toDto(call, peerId),
      reference: order.reference,
      peerName: me,
      iceServers: this.iceServers(peerId),
    });
    await this.notifications.toUser(peerId, {
      template: 'CALL_INCOMING',
      params: { name: me || order.reference, reference: order.reference },
      data: { type: 'call.incoming', callId: call.id, orderId },
      orderId,
      urgent: true,
      ttlSeconds: RING_SECONDS,
    });
    return {
      call: this.toDto(call, user.id),
      peerName: peer,
      reference: order.reference,
      iceServers: this.iceServers(user.id),
    };
  }

  /** Appel ouvert depuis la notification (app fermée au moment de l'appel). */
  async get(user: AuthUser, callId: string): Promise<z.output<typeof CallSessionDto>> {
    const call = await this.find(user, callId);
    const peerId = call.callerId === user.id ? call.calleeId : call.callerId;
    return {
      call: this.toDto(call, user.id),
      peerName: await this.name(peerId),
      reference: await this.reference(call.orderId),
      iceServers: this.iceServers(user.id),
    };
  }

  async answer(user: AuthUser, callId: string): Promise<z.output<typeof CallSessionDto>> {
    const call = await this.find(user, callId);
    if (call.calleeId !== user.id) throw AppError.forbidden();
    const now = new Date();
    const fresh = new Date(now.getTime() - RING_SECONDS * 1000);
    const { count } = await this.prisma.orderCall.updateMany({
      where: { id: callId, status: 'RINGING', createdAt: { gt: fresh } },
      data: { status: 'ONGOING', answeredAt: now },
    });
    if (count === 0) throw AppError.conflict('CALL_NOT_FOUND');
    const updated = await this.prisma.orderCall.findUniqueOrThrow({ where: { id: callId } });
    this.realtime.toUser(call.callerId, 'call.answered', {
      call: this.toDto(updated, call.callerId),
    });
    return {
      call: this.toDto(updated, user.id),
      peerName: await this.name(call.callerId),
      reference: await this.reference(call.orderId),
      iceServers: this.iceServers(user.id),
    };
  }

  async decline(user: AuthUser, callId: string): Promise<z.output<typeof CallDto>> {
    const call = await this.find(user, callId);
    if (call.calleeId !== user.id) throw AppError.forbidden();
    return this.close(call, user.id, 'DECLINED', ['RINGING']);
  }

  /** Raccrocher : avant la réponse, l'appel est manqué ; après, il est fini (ou coupé). */
  async end(
    user: AuthUser,
    callId: string,
    reason: 'hangup' | 'failed',
  ): Promise<z.output<typeof CallDto>> {
    const call = await this.find(user, callId);
    if (call.status === 'RINGING') {
      if (call.callerId === user.id) return this.close(call, user.id, 'MISSED', ['RINGING']);
      return this.close(call, user.id, 'DECLINED', ['RINGING']);
    }
    return this.close(call, user.id, reason === 'failed' ? 'FAILED' : 'ENDED', ['ONGOING']);
  }

  /** Relais d'un message WebRTC à l'autre personne, tant que l'appel est vivant. */
  async signal(user: AuthUser, body: z.output<typeof CallSignalBody>): Promise<void> {
    const call = await this.find(user, body.callId);
    if (call.status !== 'RINGING' && call.status !== 'ONGOING')
      throw AppError.conflict('CALL_NOT_FOUND');
    const peerId = call.callerId === user.id ? call.calleeId : call.callerId;
    this.realtime.toUser(peerId, 'call.signal', {
      callId: call.id,
      type: body.type,
      sdp: body.sdp ?? null,
      candidate: body.candidate ?? null,
    });
  }

  /** Trace des appels d'une course : les deux personnes et l'équipe (litiges). */
  async list(user: AuthUser, orderId: string): Promise<z.output<typeof OrderCallsDto>> {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw AppError.notFound('ORDER_NOT_FOUND');
    const staff = user.roles.some((role) => STAFF_ROLES.includes(role));
    if (!staff) await this.participant(user, orderId);
    const calls = await this.prisma.orderCall.findMany({
      where: { orderId },
      orderBy: { createdAt: 'asc' },
      take: 200,
    });
    return { calls: calls.map((call) => this.toDto(call, user.id)) };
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
      for (const userId of [call.callerId, call.calleeId])
        this.realtime.toUser(userId, 'call.ended', { call: this.toDto(updated, userId) });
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

  private async close(
    call: OrderCall,
    byUserId: string,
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
      const peerId = call.callerId === byUserId ? call.calleeId : call.callerId;
      this.realtime.toUser(peerId, 'call.ended', { call: this.toDto(updated, peerId) });
      if (status === 'MISSED') await this.notifyMissed(updated);
    }
    return this.toDto(updated, byUserId);
  }

  private async notifyMissed(call: OrderCall): Promise<void> {
    const order = await this.prisma.order.findUniqueOrThrow({
      where: { id: call.orderId },
      select: { reference: true },
    });
    await this.notifications.toUser(call.calleeId, {
      template: 'CALL_MISSED',
      params: {
        name: (await this.name(call.callerId)) || order.reference,
        reference: order.reference,
      },
      data: { type: 'call.missed', callId: call.id, orderId: call.orderId },
      orderId: call.orderId,
    });
  }

  private isOpen(order: Order): boolean {
    return order.riderId !== null && (OPEN_STATUSES as readonly string[]).includes(order.status);
  }

  private async participant(
    user: AuthUser,
    orderId: string,
  ): Promise<{ order: Order; side: Side; peerId: string }> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { rider: { select: { userId: true } } },
    });
    if (!order) throw AppError.notFound('ORDER_NOT_FOUND');
    const riderUserId = order.rider?.userId ?? null;
    if (order.senderId === user.id && riderUserId)
      return { order, side: 'SENDER', peerId: riderUserId };
    if (riderUserId === user.id) return { order, side: 'RIDER', peerId: order.senderId };
    if (order.senderId === user.id) throw AppError.conflict('CALL_CLOSED');
    throw AppError.notFound('ORDER_NOT_FOUND');
  }

  /** Un appel n'est visible que par ses deux personnes. */
  private async find(user: AuthUser, callId: string): Promise<OrderCall> {
    const call = await this.prisma.orderCall.findUnique({ where: { id: callId } });
    if (!call || (call.callerId !== user.id && call.calleeId !== user.id))
      throw AppError.notFound('CALL_NOT_FOUND');
    return call;
  }

  private async reference(orderId: string): Promise<string> {
    const order = await this.prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      select: { reference: true },
    });
    return order.reference;
  }

  private async name(userId: string): Promise<string> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { fullName: true },
    });
    return shortName(user?.fullName ?? '');
  }

  private toDto(call: OrderCall, viewerId: string): z.output<typeof CallDto> {
    const duration =
      call.answeredAt && call.endedAt
        ? Math.max(0, Math.round((call.endedAt.getTime() - call.answeredAt.getTime()) / 1000))
        : 0;
    return {
      id: call.id,
      orderId: call.orderId,
      mine: call.callerId === viewerId,
      callerRole: call.callerRole === 'RIDER' ? 'RIDER' : 'SENDER',
      status: call.status,
      createdAt: call.createdAt.toISOString(),
      answeredAt: call.answeredAt?.toISOString() ?? null,
      endedAt: call.endedAt?.toISOString() ?? null,
      durationSeconds: duration,
    };
  }
}
