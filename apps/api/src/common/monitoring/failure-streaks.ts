import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { REDIS } from '../../redis/redis.constants.js';

export type StreakKind = 'sms' | 'payment';
export type StreakAlert = (kind: StreakKind, count: number) => Promise<void> | void;

/** Une alerte au plus par heure et par type, même si les échecs continuent (décision du 11/12). */
export const STREAK_ALERT_COOLDOWN_SECONDS = 3_600;

/**
 * Alertes en série (L7) : compte les échecs qui se suivent (SMS non envoyés, paiements
 * échoués), toutes instances confondues. Un succès remet le compte à zéro. Au seuil
 * (`FAILURE_STREAK_ALERT`, 5), les alertes inscrites sont prévenues, au plus une fois par heure.
 * Le comptage ne fait jamais échouer l'envoi ou le paiement qu'il observe.
 */
@Injectable()
export class FailureStreaks {
  private readonly logger = new Logger('FailureStreaks');
  private readonly alerts: StreakAlert[] = [];

  constructor(
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Inscrit une alerte (SMS à l'équipe, plantage remonté…). */
  onAlert(alert: StreakAlert): void {
    this.alerts.push(alert);
  }

  async record(kind: StreakKind, succeeded: boolean): Promise<void> {
    try {
      const key = `alert:streak:${kind}`;
      if (succeeded) {
        await this.redis.del(key);
        return;
      }
      const count = await this.redis.incr(key);
      if (count === 1) await this.redis.expire(key, 7 * 86_400);
      if (count < this.env.FAILURE_STREAK_ALERT) return;
      const fresh = await this.redis.set(
        `${key}:sent`,
        '1',
        'EX',
        STREAK_ALERT_COOLDOWN_SECONDS,
        'NX',
      );
      if (fresh !== 'OK') return;
      this.logger.error(
        `${count} ${kind === 'sms' ? 'SMS non envoyés' : 'paiements échoués'} à la suite`,
      );
      for (const alert of this.alerts) {
        // L'alerte part sans faire attendre l'envoi observé (elle peut elle-même envoyer un SMS).
        void Promise.resolve()
          .then(() => alert(kind, count))
          .catch((error: unknown) =>
            this.logger.warn(`Alerte en série non envoyée : ${String(error)}`),
          );
      }
    } catch (error) {
      this.logger.warn(`Comptage des échecs indisponible : ${String(error)}`);
    }
  }
}
