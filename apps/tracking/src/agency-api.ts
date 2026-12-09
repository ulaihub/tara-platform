import { ApiUnavailableError } from './api.js';

/** Statut d'une agence partenaire (schéma `AgencyStatus` de apps/api/openapi.json). */
export type AgencyStatus = 'PENDING' | 'STARTER' | 'VERIFIED' | 'SUSPENDED';

export type AgencyDocumentType =
  | 'MANAGER_ID'
  | 'LOCATION_PLAN'
  | 'PARTNERSHIP_CONTRACT'
  | 'RIDER_LIST'
  | 'RCCM'
  | 'NIU'
  | 'TAX_COMPLIANCE'
  | 'BUSINESS_LICENSE'
  | 'OFFICE_PROOF'
  | 'BANK_DETAILS'
  | 'MERCHANT_MOBILE_MONEY';

/** Ce que voit le responsable (schéma `AgencyPortal`). */
export interface PortalAgency {
  phone: string;
  agency: {
    name: string;
    status: AgencyStatus;
    code: string | null;
    papersDueAt: string | null;
    restricted: boolean;
    documents: {
      id: string;
      type: AgencyDocumentType;
      label: string;
      status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED';
      expiresOn: string | null;
      rejectionReason: string | null;
      createdAt: string;
    }[];
    requirements: {
      types: AgencyDocumentType[];
      label: string;
      level: 1 | 2;
      met: boolean;
    }[];
  } | null;
}

/** Champs lus par la page (vérifiés contre le contrat de l'API par les tests). */
export const PORTAL_AGENCY_FIELDS = [
  'name',
  'status',
  'code',
  'papersDueAt',
  'restricted',
  'documents',
  'requirements',
] as const;

export interface PortalRegister {
  name: string;
  managerName: string;
  address: string;
  rccm?: string;
  niu?: string;
  acceptedNotice: true;
}

/** Échec expliqué par l'API (message en français), ou session expirée. */
export type Failure = { error: string } | 'expired';

/** Page « Devenir agence partenaire » (H11-1b) : appels à l'API publique. */
export interface AgencyPortalApi {
  requestCode(phone: string, clientIp?: string): Promise<{ challengeId: string } | Failure>;
  openSession(
    challengeId: string,
    code: string,
    clientIp?: string,
  ): Promise<{ token: string } | Failure>;
  me(token: string, clientIp?: string): Promise<PortalAgency | 'expired'>;
  register(token: string, body: PortalRegister, clientIp?: string): Promise<'ok' | Failure>;
  upload(
    token: string,
    input: { type: AgencyDocumentType; file: File; expiresOn?: string },
    clientIp?: string,
  ): Promise<'ok' | Failure>;
  close(token: string): Promise<void>;
}

const TIMEOUT_MS = 6_000;
const UPLOAD_TIMEOUT_MS = 60_000;
const SESSION_HEADER = 'x-agency-session';

export function httpAgencyPortalApi(
  baseUrl: string,
  fetcher: typeof fetch = fetch,
): AgencyPortalApi {
  const root = `${baseUrl.replace(/\/$/, '')}/v1/public/agency-portal`;
  const headers = (clientIp?: string, token?: string): Record<string, string> => ({
    accept: 'application/json',
    'accept-language': 'fr',
    ...(clientIp ? { 'x-forwarded-for': clientIp } : {}),
    ...(token ? { [SESSION_HEADER]: token } : {}),
  });
  async function call(path: string, init: RequestInit, timeout = TIMEOUT_MS): Promise<Response> {
    let response: Response;
    try {
      response = await fetcher(`${root}${path}`, { ...init, signal: AbortSignal.timeout(timeout) });
    } catch (error) {
      throw new ApiUnavailableError('API injoignable', { cause: error });
    }
    if (response.status >= 500) throw new ApiUnavailableError(`API : ${response.status}`);
    return response;
  }
  /** Erreur de l'API lue pour l'afficher ; 401 : la session a expiré. */
  async function failure(response: Response): Promise<Failure> {
    if (response.status === 401) return 'expired';
    const body = (await response.json().catch(() => null)) as {
      error?: { message?: string };
    } | null;
    return { error: body?.error?.message ?? 'Demande refusée. Vérifiez et réessayez.' };
  }
  const json = (body: unknown) => ({
    'content-type': 'application/json',
    body: JSON.stringify(body),
  });
  return {
    async requestCode(phone, clientIp) {
      const { body, ...type } = json({ phone });
      const response = await call('/code', {
        method: 'POST',
        headers: { ...headers(clientIp), ...type },
        body,
      });
      if (!response.ok) return failure(response);
      return { challengeId: ((await response.json()) as { challengeId: string }).challengeId };
    },
    async openSession(challengeId, code, clientIp) {
      const { body, ...type } = json({ challengeId, code });
      const response = await call('/session', {
        method: 'POST',
        headers: { ...headers(clientIp), ...type },
        body,
      });
      if (!response.ok) return failure(response);
      return { token: ((await response.json()) as { token: string }).token };
    },
    async me(token, clientIp) {
      const response = await call('/me', { headers: headers(clientIp, token) });
      if (response.status === 401) return 'expired';
      if (!response.ok) throw new ApiUnavailableError(`API : ${response.status}`);
      return (await response.json()) as PortalAgency;
    },
    async register(token, input, clientIp) {
      const { body, ...type } = json(input);
      const response = await call('/agency', {
        method: 'POST',
        headers: { ...headers(clientIp, token), ...type },
        body,
      });
      return response.ok ? 'ok' : failure(response);
    },
    async upload(token, input, clientIp) {
      const form = new FormData();
      form.set('type', input.type);
      if (input.expiresOn) form.set('expiresOn', input.expiresOn);
      form.set('file', input.file, input.file.name || 'piece');
      const response = await call(
        '/documents',
        { method: 'POST', headers: headers(clientIp, token), body: form },
        UPLOAD_TIMEOUT_MS,
      );
      return response.ok ? 'ok' : failure(response);
    },
    async close(token) {
      await call('/session', { method: 'DELETE', headers: headers(undefined, token) }).catch(
        () => undefined,
      );
    },
  };
}
