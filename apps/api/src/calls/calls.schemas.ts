import { z } from 'zod';

/** Serveur STUN/TURN, au format attendu par WebRTC (`RTCIceServer`). */
export const IceServerDto = z
  .object({
    urls: z.array(z.string()),
    username: z.string().optional(),
    credential: z.string().optional(),
  })
  .meta({ id: 'IceServer' });

export const CallDto = z
  .object({
    id: z.uuid(),
    orderId: z.uuid(),
    /** L'appel a été lancé par la personne qui lit. */
    mine: z.boolean(),
    callerRole: z.enum(['SENDER', 'RIDER']),
    status: z.enum(['RINGING', 'ONGOING', 'ENDED', 'MISSED', 'DECLINED', 'FAILED']),
    createdAt: z.iso.datetime(),
    answeredAt: z.iso.datetime().nullable(),
    endedAt: z.iso.datetime().nullable(),
    /** Durée de la conversation en secondes (0 si personne n'a décroché). */
    durationSeconds: z.number().int(),
  })
  .meta({ id: 'Call' });

export const CallSessionDto = z
  .object({
    call: CallDto,
    /** Prénom et initiale de l'autre personne. */
    peerName: z.string(),
    /** Référence de la course (« TR-48301 »). */
    reference: z.string(),
    iceServers: z.array(IceServerDto),
  })
  .meta({ id: 'CallSession' });

export const OrderCallsDto = z.object({ calls: z.array(CallDto) }).meta({ id: 'OrderCalls' });

export const EndCallBody = z.object({
  /** « failed » : la connexion n'a pas pu s'établir ou a été coupée. */
  reason: z.enum(['hangup', 'failed']).default('hangup'),
});

/** Message WebRTC relayé à l'autre personne (événement temps réel `call.signal`). */
export const CallSignalBody = z.object({
  callId: z.uuid(),
  type: z.enum(['offer', 'answer', 'candidate']),
  /** Description de session (offer, answer). */
  sdp: z.string().max(12_000).optional(),
  /** Candidat ICE. */
  candidate: z
    .object({
      candidate: z.string().max(1_000),
      sdpMid: z.string().max(64).nullable().optional(),
      sdpMLineIndex: z.number().int().min(0).max(16).nullable().optional(),
    })
    .optional(),
});
