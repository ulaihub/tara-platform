import { importPKCS8, SignJWT } from 'jose';

interface ServiceAccountJson {
  project_id: string;
  client_email: string;
  private_key: string;
  token_uri?: string;
}

const DEFAULT_TOKEN_URI = 'https://oauth2.googleapis.com/token';

/**
 * Compte de service Google (JSON encodé en base64) : jeton OAuth obtenu par assertion JWT
 * signée RS256, réutilisé jusqu'à cinq minutes de son expiration. Sans SDK Google.
 * Sert aux notifications (FCM) et au contrôle des téléphones (Play Integrity, L10).
 */
export class GoogleServiceAccount {
  readonly projectId: string;
  private readonly account: ServiceAccountJson;
  private readonly tokens = new Map<string, { value: string; expiresAt: number }>();

  constructor(base64: string, label = 'Compte de service Google') {
    const parsed = JSON.parse(
      Buffer.from(base64, 'base64').toString('utf8'),
    ) as Partial<ServiceAccountJson>;
    if (!parsed.project_id || !parsed.client_email || !parsed.private_key) {
      throw new Error(`${label} incomplet`);
    }
    this.account = parsed as ServiceAccountJson;
    this.projectId = parsed.project_id;
  }

  async token(scope: string): Promise<string> {
    const cached = this.tokens.get(scope);
    if (cached && cached.expiresAt > Date.now() + 300_000) return cached.value;
    const tokenUri = this.account.token_uri ?? DEFAULT_TOKEN_URI;
    const key = await importPKCS8(this.account.private_key, 'RS256');
    const assertion = await new SignJWT({ scope })
      .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
      .setIssuer(this.account.client_email)
      .setAudience(tokenUri)
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(key);
    const response = await fetch(tokenUri, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Jeton Google refusé (${response.status})`);
    const body = (await response.json()) as { access_token: string; expires_in: number };
    this.tokens.set(scope, {
      value: body.access_token,
      expiresAt: Date.now() + body.expires_in * 1000,
    });
    return body.access_token;
  }
}
