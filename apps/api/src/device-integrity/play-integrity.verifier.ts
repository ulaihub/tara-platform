import { GoogleServiceAccount } from '../common/google/service-account.js';

export const PLAY_INTEGRITY_VERIFIER = Symbol('PLAY_INTEGRITY_VERIFIER');

/** Partie utile de la réponse de Google (`tokenPayloadExternal`). */
export interface IntegrityPayload {
  requestDetails?: { requestPackageName?: string; nonce?: string; timestampMillis?: string };
  appIntegrity?: { appRecognitionVerdict?: string; packageName?: string };
  deviceIntegrity?: { deviceRecognitionVerdict?: string[] };
}

/** Lecture d'un jeton Play Integrity. Lève une erreur si Google ne répond pas. */
export interface PlayIntegrityVerifier {
  decode(packageName: string, token: string): Promise<IntegrityPayload>;
}

const SCOPE = 'https://www.googleapis.com/auth/playintegrity';

/** API Play Integrity de Google (`decodeIntegrityToken`), sans SDK. */
export class GooglePlayIntegrityVerifier implements PlayIntegrityVerifier {
  private readonly account: GoogleServiceAccount;

  constructor(serviceAccountBase64: string) {
    this.account = new GoogleServiceAccount(
      serviceAccountBase64,
      'Compte de service Play Integrity',
    );
  }

  async decode(packageName: string, token: string): Promise<IntegrityPayload> {
    const response = await fetch(
      `https://playintegrity.googleapis.com/v1/${encodeURIComponent(packageName)}:decodeIntegrityToken`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${await this.account.token(SCOPE)}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ integrity_token: token }),
        signal: AbortSignal.timeout(8_000),
      },
    );
    // 400 : jeton illisible (falsifié, autre app) : réponse vide, donc preuve refusée.
    if (response.status === 400) return {};
    if (!response.ok) throw new Error(`Play Integrity indisponible (${response.status})`);
    const body = (await response.json()) as { tokenPayloadExternal?: IntegrityPayload };
    return body.tokenPayloadExternal ?? {};
  }
}

/**
 * Vérificateur des tests et du développement. Jeton `fake:<cas>:<nonce>` : `ok`, `rooted`,
 * `sideloaded`, `error` (Google injoignable) ; tout autre jeton est illisible.
 */
export class FakePlayIntegrityVerifier implements PlayIntegrityVerifier {
  decode(packageName: string, token: string): Promise<IntegrityPayload> {
    const [prefix, kind, nonce] = token.split(':');
    if (prefix !== 'fake' || !nonce) return Promise.resolve({});
    if (kind === 'error') return Promise.reject(new Error('Play Integrity indisponible (factice)'));
    return Promise.resolve({
      requestDetails: {
        requestPackageName: packageName,
        nonce,
        timestampMillis: String(Date.now()),
      },
      appIntegrity: {
        appRecognitionVerdict: kind === 'sideloaded' ? 'UNRECOGNIZED_VERSION' : 'PLAY_RECOGNIZED',
      },
      deviceIntegrity: {
        deviceRecognitionVerdict: kind === 'rooted' ? [] : ['MEETS_DEVICE_INTEGRITY'],
      },
    });
  }
}
