import { randomBytes } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { DeviceVerdict } from '../generated/prisma/client.js';
import type { Redis } from 'ioredis';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { REDIS } from '../redis/redis.constants.js';
import {
  PLAY_INTEGRITY_VERIFIER,
  type IntegrityPayload,
  type PlayIntegrityVerifier,
} from './play-integrity.verifier.js';

export type IntegrityApp = 'client' | 'rider';

/** Identifiants Android des deux apps (`applicationId`). */
export const PACKAGE_NAMES: Record<IntegrityApp, string> = {
  client: 'cm.tara.app',
  rider: 'cm.tara.rider',
};

/** Une preuve sert une fois et vaut 5 minutes : une ancienne ne peut pas être rejouée. */
const NONCE_TTL_SECONDS = 300;
const MAX_TOKEN_AGE_MS = 10 * 60_000;

export interface DeviceProof {
  /** Jeton Play Integrity demandé par l'app avec la preuve à usage unique du serveur. */
  integrityToken?: string;
  /** Contrôle fait par l'app elle-même (fichiers « su », Magisk…) : en plus de Google. */
  deviceModified?: boolean;
}

/** Raisons de blocage du livreur, affichées par l'app (comme les pièces manquantes). */
const BLOCKING: Partial<Record<DeviceVerdict, string>> = {
  DEVICE_MODIFIED: 'DEVICE_MODIFIED',
  APP_NOT_FROM_PLAY: 'APP_NOT_FROM_PLAY',
  INVALID: 'DEVICE_UNCHECKED',
};

/**
 * Protections du téléphone (L10, OWASP MASVS-RESILIENCE) : Google Play Integrity dit si l'app
 * vient de Google Play et si le téléphone est d'origine. Le serveur seul juge ; l'app ne fait
 * que transmettre la preuve. Coupé par défaut (`DEVICE_INTEGRITY_MODE`).
 */
@Injectable()
export class DeviceIntegrityService {
  private readonly logger = new Logger(DeviceIntegrityService.name);

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(PLAY_INTEGRITY_VERIFIER) private readonly verifier: PlayIntegrityVerifier,
    private readonly prisma: PrismaService,
  ) {}

  get enabled(): boolean {
    return this.env.DEVICE_INTEGRITY_MODE !== 'off';
  }

  /** Preuve à usage unique à joindre à la demande faite à Google ; null : contrôle coupé. */
  async nonce(userId: string): Promise<string | null> {
    if (!this.enabled) return null;
    const value = randomBytes(24).toString('base64url');
    await this.redis.set(this.nonceKey(userId), value, 'EX', NONCE_TTL_SECONDS);
    return value;
  }

  /** Contrôle et note le résultat ; null : contrôle coupé. */
  async check(
    userId: string,
    app: IntegrityApp,
    proof: DeviceProof,
  ): Promise<DeviceVerdict | null> {
    if (!this.enabled) return null;
    const verdict = await this.judge(userId, app, proof);
    await this.prisma.user.update({
      where: { id: userId },
      data: { deviceVerdict: verdict, deviceCheckedAt: new Date(), deviceCheckApp: app },
    });
    if (verdict !== 'OK') this.logger.warn(`Contrôle du téléphone (${app}) : ${verdict}`);
    return verdict;
  }

  /**
   * Passage en ligne du livreur : raisons de blocage (vide si rien ne bloque). En mode
   * « observe », le résultat est noté mais rien n'est bloqué.
   */
  async riderBlockers(userId: string, proof: DeviceProof): Promise<string[]> {
    const verdict = await this.check(userId, 'rider', proof);
    if (!verdict || this.env.DEVICE_INTEGRITY_MODE !== 'enforce') return [];
    const reason = BLOCKING[verdict];
    return reason ? [reason] : [];
  }

  private async judge(
    userId: string,
    app: IntegrityApp,
    proof: DeviceProof,
  ): Promise<DeviceVerdict> {
    if (proof.deviceModified) return 'DEVICE_MODIFIED';
    // Lue et effacée d'un coup : une preuve ne sert qu'une fois.
    const expected = await this.redis.getdel(this.nonceKey(userId));
    if (!proof.integrityToken || !expected) return 'INVALID';
    const packageName = PACKAGE_NAMES[app];
    let payload: IntegrityPayload;
    try {
      payload = await this.verifier.decode(packageName, proof.integrityToken);
    } catch (error) {
      // Panne chez Google : on ne bloque pas les livraisons (décision du 13/12).
      this.logger.warn(`Play Integrity injoignable : ${(error as Error).message}`);
      return 'UNVERIFIED';
    }
    return verdictOf(payload, packageName, expected, Date.now());
  }

  private nonceKey(userId: string): string {
    return `integrity:nonce:${userId}`;
  }
}

/** Lecture de la réponse de Google (fonction pure, testée seule). */
export function verdictOf(
  payload: IntegrityPayload,
  packageName: string,
  nonce: string,
  now: number,
): DeviceVerdict {
  const request = payload.requestDetails;
  const at = Number(request?.timestampMillis);
  if (
    request?.requestPackageName !== packageName ||
    request.nonce !== nonce ||
    !Number.isFinite(at) ||
    Math.abs(now - at) > MAX_TOKEN_AGE_MS
  ) {
    return 'INVALID';
  }
  if (!payload.deviceIntegrity?.deviceRecognitionVerdict?.includes('MEETS_DEVICE_INTEGRITY')) {
    return 'DEVICE_MODIFIED';
  }
  if (payload.appIntegrity?.appRecognitionVerdict !== 'PLAY_RECOGNIZED') return 'APP_NOT_FROM_PLAY';
  return 'OK';
}
