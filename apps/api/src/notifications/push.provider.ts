import { Logger } from '@nestjs/common';
import { GoogleServiceAccount } from '../common/google/service-account.js';

export const PUSH_PROVIDER = Symbol('PUSH_PROVIDER');

export interface PushMessage {
  title: string;
  body: string;
  /** Données lues par l'app (identifiants, type d'événement). Valeurs texte uniquement. */
  data: Record<string, string>;
  /**
   * Proposition de course (E1) : priorité haute et canal sonore, pour réveiller le
   * téléphone même écran verrouillé. Durée de vie courte : inutile de la livrer en retard.
   */
  urgent?: boolean;
  ttlSeconds?: number;
  /**
   * Canal Android créé par les apps, avec le son de la marque : `offers` (nouvelle course),
   * `money` (argent reçu ou reversé), `orders` (suivi, par défaut).
   */
  channel?: PushChannel;
}

export type PushChannel = 'offers' | 'orders' | 'money' | 'calls';

/** Jeton d'appareil refusé définitivement (app désinstallée) : à effacer. */
export class PushTokenInvalidError extends Error {}

export interface PushProvider {
  readonly name: string;
  send(token: string, message: PushMessage): Promise<{ providerReference: string }>;
}

/** Fournisseur factice (développement, tests) : garde les messages en mémoire. */
export class FakePushProvider implements PushProvider {
  readonly name = 'fake';
  readonly outbox: { token: string; message: PushMessage; at: Date }[] = [];
  /** Jetons à traiter comme invalides (tests). */
  readonly invalidTokens = new Set<string>();
  private readonly logger = new Logger('FakePush');
  private counter = 0;

  send(token: string, message: PushMessage): Promise<{ providerReference: string }> {
    if (this.invalidTokens.has(token)) return Promise.reject(new PushTokenInvalidError(token));
    this.outbox.push({ token, message, at: new Date() });
    if (this.outbox.length > 500) this.outbox.shift();
    this.logger.debug(`→ ${token.slice(0, 8)}… : ${message.title}`);
    this.counter += 1;
    return Promise.resolve({ providerReference: `fake-push-${this.counter}` });
  }

  lastTo(token: string): PushMessage | undefined {
    return this.outbox.filter((entry) => entry.token === token).at(-1)?.message;
  }
}

const FCM_SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';

/**
 * Firebase Cloud Messaging, API HTTP v1. Le jeton OAuth vient du compte de service
 * (`GoogleServiceAccount`). Aucun SDK : moins de dépendances, et l'API v1 est stable.
 */
export class FcmPushProvider implements PushProvider {
  readonly name = 'fcm';
  private readonly account: GoogleServiceAccount;

  constructor(serviceAccountBase64: string) {
    this.account = new GoogleServiceAccount(serviceAccountBase64, 'Compte de service Firebase');
  }

  private token(): Promise<string> {
    return this.account.token(FCM_SCOPE);
  }

  async send(token: string, message: PushMessage): Promise<{ providerReference: string }> {
    const ttl = `${message.ttlSeconds ?? 3600}s`;
    const response = await fetch(
      `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(this.account.projectId)}/messages:send`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${await this.token()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: {
            token,
            notification: { title: message.title, body: message.body },
            data: message.data,
            android: {
              priority: message.urgent ? 'HIGH' : 'NORMAL',
              ttl,
              notification: {
                channel_id: message.channel ?? (message.urgent ? 'offers' : 'orders'),
                sound: 'default',
              },
            },
            apns: {
              headers: { 'apns-priority': message.urgent ? '10' : '5' },
              payload: { aps: { sound: 'default' } },
            },
          },
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (response.ok) {
      const body = (await response.json()) as { name?: string };
      return { providerReference: body.name ?? '' };
    }
    const text = await response.text();
    if (response.status === 404 || text.includes('UNREGISTERED')) {
      throw new PushTokenInvalidError('Jeton d’appareil inconnu de FCM');
    }
    throw new Error(`Envoi FCM refusé (${response.status}) : ${text.slice(0, 200)}`);
  }
}
