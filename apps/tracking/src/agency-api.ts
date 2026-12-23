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
    ridersAttestedAt: string | null;
    /** Numéro montré aux destinataires ; null : support Tara. */
    customerPhone: string | null;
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
  'ridersAttestedAt',
  'customerPhone',
] as const;

export interface PortalRegister {
  name: string;
  managerName: string;
  address: string;
  rccm?: string;
  niu?: string;
  acceptedNotice: true;
}

/** Compte de l'agence (schéma `AgencyAccount`, H11-2). */
export interface AgencyAccount {
  balance: number;
  reserved: number;
  cashWithRiders: number;
  taraSharePercent: number;
  smsFeePerOrder: number;
  payoutPhone: string | null;
  payoutOperator: 'MTN' | 'ORANGE' | null;
  payoutHoldUntil: string | null;
  minimumWithdrawal: number;
  withdrawalsPerWeek: number | null;
  withdrawalsLeft: number | null;
  frozen: 'RESTRICTED' | null;
  openPayout: { amount: number; received: number; status: string } | null;
  pin: { set: boolean; lockedUntil: string | null };
  /** Alerte de solde (H11-4) : environ 10 courses en espèces. */
  lowBalance: { threshold: number; below: boolean };
}

/** Champs du compte lus par la page (vérifiés contre le contrat de l'API par les tests). */
export const AGENCY_ACCOUNT_FIELDS = [
  'balance',
  'reserved',
  'cashWithRiders',
  'taraSharePercent',
  'smsFeePerOrder',
  'payoutPhone',
  'payoutOperator',
  'payoutHoldUntil',
  'minimumWithdrawal',
  'withdrawalsPerWeek',
  'withdrawalsLeft',
  'frozen',
  'openPayout',
  'pin',
  'lowBalance',
] as const;

/** Où en est un livreur de l'agence (schéma `AgencyRiderState`, H11-4). */
export type AgencyRiderState = 'TO_CONFIRM' | 'WAITING_TARA' | 'ACTIVE' | 'SUSPENDED' | 'REJECTED';

/** Livreur vu par son agence (schéma `AgencyRider`). */
export interface AgencyRider {
  id: string;
  fullName: string | null;
  phone: string;
  hasPhoto: boolean;
  vehicleType: 'MOTORBIKE' | 'TRICYCLE' | 'CAR' | 'VAN';
  vehicleBrand: string | null;
  vehicleBrandOther: string | null;
  vehicleColor: string | null;
  plateNumber: string | null;
  state: AgencyRiderState;
  vouchedAt: string | null;
  createdAt: string;
}

/** Champs d'un livreur lus par la page (vérifiés contre le contrat de l'API par les tests). */
export const AGENCY_RIDER_FIELDS = [
  'id',
  'fullName',
  'phone',
  'hasPhoto',
  'vehicleType',
  'vehicleBrand',
  'vehicleBrandOther',
  'vehicleColor',
  'plateNumber',
  'state',
  'vouchedAt',
  'createdAt',
] as const;

/** Mouvement du compte (schéma `WalletLine`). */
export interface AccountLine {
  id: string;
  at: string;
  description: string;
  amount: number;
  orderReference: string | null;
}

/** « Mon activité » (H11b, schéma `AgencyActivity`) : ses chiffres seulement. */
export interface AgencyActivity {
  months: {
    month: string;
    byOwnRiders: number;
    byTaraRiders: number;
    turnover: number;
    taraShare: number;
    net: number;
  }[];
  topRiders: {
    riderId: string;
    fullName: string | null;
    delivered: number;
    deliveryMinutes: number | null;
    rating: number | null;
  }[];
}

/** Champs lus dans `AgencyActivity` et dans ses mois (contrôlés contre le contrat de l'API). */
export const AGENCY_ACTIVITY_MONTH_FIELDS = [
  'month',
  'byOwnRiders',
  'byTaraRiders',
  'turnover',
  'taraShare',
  'net',
] as const;

export type Operator = 'MTN' | 'ORANGE';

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
  /** Numéro du service client montré aux destinataires ; null : le retirer. */
  setCustomerPhone(token: string, phone: string | null, clientIp?: string): Promise<'ok' | Failure>;
  /** Compte de l'agence et ses derniers mouvements (H11-2). */
  account(token: string, clientIp?: string): Promise<AgencyAccount | 'expired'>;
  history(token: string, clientIp?: string): Promise<AccountLine[] | 'expired'>;
  setPin(
    token: string,
    body: { pin: string; currentPin?: string; challengeId?: string; code?: string },
    clientIp?: string,
  ): Promise<'ok' | Failure>;
  topUp(
    token: string,
    body: { amount: number; phone: string; operator: Operator; key: string },
    clientIp?: string,
  ): Promise<{ mobileMoneyFee: number; total: number } | Failure>;
  setPayoutPhone(
    token: string,
    body: { phone: string; operator: Operator; pin: string },
    clientIp?: string,
  ): Promise<'ok' | Failure>;
  withdraw(
    token: string,
    body: { amount?: number; pin: string; key: string },
    clientIp?: string,
  ): Promise<{ amount: number; received: number } | Failure>;
  /** Mes livreurs (H11-4). */
  riders(token: string, clientIp?: string): Promise<AgencyRider[] | 'expired'>;
  /** Mon activité (H11b) : 6 derniers mois et meilleurs livreurs. */
  activity(token: string, clientIp?: string): Promise<AgencyActivity | 'expired'>;
  riderPhoto(
    token: string,
    riderId: string,
    clientIp?: string,
  ): Promise<{ body: ArrayBuffer; type: string } | 'expired' | null>;
  attest(token: string, clientIp?: string): Promise<'ok' | Failure>;
  vouch(token: string, riderId: string, clientIp?: string): Promise<'ok' | Failure>;
  disown(token: string, riderId: string, clientIp?: string): Promise<'ok' | Failure>;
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
    async setCustomerPhone(token, phone, clientIp) {
      const { body, ...type } = json({ phone });
      const response = await call('/customer-phone', {
        method: 'PUT',
        headers: { ...headers(clientIp, token), ...type },
        body,
      });
      return response.ok ? 'ok' : failure(response);
    },
    async account(token, clientIp) {
      const response = await call('/account', { headers: headers(clientIp, token) });
      if (response.status === 401) return 'expired';
      if (!response.ok) throw new ApiUnavailableError(`API : ${response.status}`);
      return (await response.json()) as AgencyAccount;
    },
    async history(token, clientIp) {
      const response = await call('/account/history?limit=15', {
        headers: headers(clientIp, token),
      });
      if (response.status === 401) return 'expired';
      if (!response.ok) throw new ApiUnavailableError(`API : ${response.status}`);
      return ((await response.json()) as { items: AccountLine[] }).items;
    },
    async setPin(token, input, clientIp) {
      const { body, ...type } = json(input);
      const response = await call('/account/pin', {
        method: 'PUT',
        headers: { ...headers(clientIp, token), ...type },
        body,
      });
      return response.ok ? 'ok' : failure(response);
    },
    async topUp(token, input, clientIp) {
      const { body, ...type } = json(input);
      const response = await call('/account/topups', {
        method: 'POST',
        headers: { ...headers(clientIp, token), ...type },
        body,
      });
      if (!response.ok) return failure(response);
      return (await response.json()) as { mobileMoneyFee: number; total: number };
    },
    async setPayoutPhone(token, input, clientIp) {
      const { body, ...type } = json(input);
      const response = await call('/account/payout-phone', {
        method: 'PUT',
        headers: { ...headers(clientIp, token), ...type },
        body,
      });
      return response.ok ? 'ok' : failure(response);
    },
    async withdraw(token, input, clientIp) {
      const { body, ...type } = json(input);
      const response = await call('/account/withdrawals', {
        method: 'POST',
        headers: { ...headers(clientIp, token), ...type },
        body,
      });
      if (!response.ok) return failure(response);
      return (await response.json()) as { amount: number; received: number };
    },
    async riders(token, clientIp) {
      const response = await call('/riders', { headers: headers(clientIp, token) });
      if (response.status === 401) return 'expired';
      if (!response.ok) throw new ApiUnavailableError(`API : ${response.status}`);
      return ((await response.json()) as { items: AgencyRider[] }).items;
    },
    async activity(token, clientIp) {
      const response = await call('/activity', { headers: headers(clientIp, token) });
      if (response.status === 401) return 'expired';
      if (!response.ok) throw new ApiUnavailableError(`API : ${response.status}`);
      return (await response.json()) as AgencyActivity;
    },
    async riderPhoto(token, riderId, clientIp) {
      const response = await call(`/riders/${encodeURIComponent(riderId)}/photo`, {
        headers: { ...headers(clientIp, token), accept: 'image/*' },
      });
      if (response.status === 401) return 'expired';
      if (!response.ok) return null;
      const type = response.headers.get('content-type') ?? '';
      if (!/^image\/(jpeg|png|webp)$/.test(type)) return null;
      return { body: await response.arrayBuffer(), type };
    },
    async attest(token, clientIp) {
      const { body, ...type } = json({ checksRiders: true });
      const response = await call('/riders/attestation', {
        method: 'POST',
        headers: { ...headers(clientIp, token), ...type },
        body,
      });
      return response.ok ? 'ok' : failure(response);
    },
    async vouch(token, riderId, clientIp) {
      const { body, ...type } = json({ seen: true });
      const response = await call(`/riders/${encodeURIComponent(riderId)}/vouch`, {
        method: 'POST',
        headers: { ...headers(clientIp, token), ...type },
        body,
      });
      return response.ok ? 'ok' : failure(response);
    },
    async disown(token, riderId, clientIp) {
      const response = await call(`/riders/${encodeURIComponent(riderId)}/disown`, {
        method: 'POST',
        headers: headers(clientIp, token),
      });
      return response.ok ? 'ok' : failure(response);
    },
    async close(token) {
      await call('/session', { method: 'DELETE', headers: headers(undefined, token) }).catch(
        () => undefined,
      );
    },
  };
}
