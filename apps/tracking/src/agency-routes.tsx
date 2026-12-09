import type { Context, Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { Child } from 'hono/jsx';
import type { AgencyDocumentType, AgencyPortalApi, Failure } from './agency-api.js';
import { ApiUnavailableError } from './api.js';
import { cameroonMobile } from './cameroon-mobile.js';
import { strings } from './i18n.js';
import { renderPage } from './render.js';
import {
  AgencyCodeStep,
  AgencyDashboard,
  AgencyPhoneStep,
  AgencyRegisterStep,
  type RegisterValues,
} from './views/agency.js';
import { Message } from './views/message.js';

/** Cookies de la page agence : session (2 h) et demande de code en cours (10 min). */
const SESSION_COOKIE = 'tara_agence';
const CHALLENGE_COOKIE = 'tara_agence_code';
const SESSION_SECONDS = 2 * 3600;
const CHALLENGE_SECONDS = 10 * 60;
const MAX_FILE_BYTES = 5_000_000;

const DOCUMENT_TYPES = new Set<AgencyDocumentType>([
  'MANAGER_ID',
  'LOCATION_PLAN',
  'PARTNERSHIP_CONTRACT',
  'RIDER_LIST',
  'RCCM',
  'NIU',
  'TAX_COMPLIANCE',
  'BUSINESS_LICENSE',
  'OFFICE_PROOF',
  'BANK_DETAILS',
  'MERCHANT_MOBILE_MONEY',
]);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SESSION_TOKEN = /^[A-Za-z0-9_-]{20,100}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const EMPTY_REGISTER: RegisterValues = {
  name: '',
  managerName: '',
  address: '',
  rccm: '',
  niu: '',
};

/** Messages après une action réussie (lus dans l'adresse, rien d'autre n'est accepté). */
const OK_MESSAGES: Record<string, string> = {
  inscrite: 'Agence inscrite. Déposez maintenant les pièces du niveau 1.',
  piece: 'Pièce envoyée. Tara la vérifie et vous prévient par SMS en cas de refus.',
};

/** « 6 77 12 34 56 » : numéro lisible pour l'écran du code. */
function displayPhone(phone: string): string {
  const digits = phone.replace(/^\+237/, '');
  return digits.replace(/^(\d)(\d{2})(\d{2})(\d{2})(\d{2})$/, '$1 $2 $3 $4 $5');
}

/**
 * Page « Devenir agence partenaire » (H11-1b), sur /agence. Formulaires classiques ; la
 * session de l'API est gardée dans un cookie HttpOnly, jamais visible par un script.
 */
export function mountAgencyPortal(
  app: Hono,
  options: {
    portal: AgencyPortalApi;
    clientIp: (c: Context) => string | undefined;
    nonce: (c: Context) => string;
  },
): void {
  const { portal, clientIp, nonce } = options;
  const page = (c: Context, body: Child, status: 200 | 400 | 422 | 503 = 200) =>
    c.html(renderPage.agency(c, strings('fr'), nonce(c), body), status);
  const secure = (c: Context) =>
    new URL(c.req.url).protocol === 'https:' || c.req.header('x-forwarded-proto') === 'https';
  const cookie = (c: Context, name: string, value: string, maxAge: number) =>
    setCookie(c, name, value, {
      httpOnly: true,
      secure: secure(c),
      sameSite: 'Lax',
      path: '/agence',
      maxAge,
    });
  const session = (c: Context): string | null => {
    const token = getCookie(c, SESSION_COOKIE);
    return token && SESSION_TOKEN.test(token) ? token : null;
  };
  const unavailable = (c: Context) =>
    page(
      c,
      <Message
        icon="clock"
        title="Service momentanément indisponible"
        body="Réessayez dans quelques minutes."
      />,
      503,
    );
  /** Session expirée : retour à l'étape du numéro. */
  const expired = (c: Context) => {
    deleteCookie(c, SESSION_COOKIE, { path: '/agence' });
    return c.redirect('/agence', 303);
  };
  const errorOf = (failure: Failure) => (failure === 'expired' ? null : failure.error);

  /** Page selon la session : numéro, fiche à remplir ou suivi des pièces. */
  async function home(
    c: Context,
    extra: { error?: string | null; ok?: string | null; values?: RegisterValues } = {},
    status: 200 | 400 | 422 = 200,
  ) {
    const token = session(c);
    if (!token) return page(c, <AgencyPhoneStep error={extra.error ?? null} />, status);
    const view = await portal.me(token, clientIp(c));
    if (view === 'expired') return expired(c);
    const phone = displayPhone(view.phone);
    if (!view.agency) {
      return page(
        c,
        <AgencyRegisterStep
          phone={phone}
          values={extra.values ?? EMPTY_REGISTER}
          error={extra.error ?? null}
        />,
        status,
      );
    }
    return page(
      c,
      <AgencyDashboard
        view={{ ...view, agency: view.agency }}
        error={extra.error ?? null}
        ok={extra.ok ?? null}
      />,
      status,
    );
  }

  const guarded =
    (handler: (c: Context) => Promise<Response>) =>
    async (c: Context): Promise<Response> => {
      try {
        return await handler(c);
      } catch (error) {
        if (error instanceof ApiUnavailableError) return unavailable(c);
        throw error;
      }
    };

  app.get(
    '/agence',
    guarded((c) => home(c, { ok: OK_MESSAGES[c.req.query('ok') ?? ''] ?? null })),
  );

  app.post(
    '/agence/code',
    guarded(async (c) => {
      const form = await c.req.parseBody();
      const typed = typeof form['phone'] === 'string' ? form['phone'].slice(0, 20) : '';
      const phone = cameroonMobile(typed);
      if (!phone) {
        return page(
          c,
          <AgencyPhoneStep error="Tapez un numéro de mobile camerounais." phone={typed} />,
          422,
        );
      }
      const result = await portal.requestCode(phone, clientIp(c));
      if (typeof result === 'string' || 'error' in result) {
        return page(
          c,
          <AgencyPhoneStep error={errorOf(result) ?? 'Réessayez.'} phone={typed} />,
          422,
        );
      }
      cookie(c, CHALLENGE_COOKIE, `${result.challengeId}.${phone}`, CHALLENGE_SECONDS);
      return page(c, <AgencyCodeStep phone={displayPhone(phone)} />);
    }),
  );

  app.post(
    '/agence/session',
    guarded(async (c) => {
      const [challengeId, phone] = (getCookie(c, CHALLENGE_COOKIE) ?? '').split('.');
      if (!challengeId || !UUID.test(challengeId) || !phone) return c.redirect('/agence', 303);
      const form = await c.req.parseBody();
      const code = typeof form['code'] === 'string' ? form['code'].replace(/\D/g, '') : '';
      const result = await portal.openSession(challengeId, code, clientIp(c));
      if (typeof result === 'string' || 'error' in result) {
        return page(
          c,
          <AgencyCodeStep
            phone={displayPhone(phone)}
            error={errorOf(result) ?? 'Code incorrect.'}
          />,
          422,
        );
      }
      deleteCookie(c, CHALLENGE_COOKIE, { path: '/agence' });
      cookie(c, SESSION_COOKIE, result.token, SESSION_SECONDS);
      return c.redirect('/agence', 303);
    }),
  );

  app.post(
    '/agence/inscription',
    guarded(async (c) => {
      const token = session(c);
      if (!token) return c.redirect('/agence', 303);
      const form = await c.req.parseBody();
      const text = (name: string, max: number) => {
        const value = form[name];
        return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
      };
      const values: RegisterValues = {
        name: text('name', 80),
        managerName: text('managerName', 80),
        address: text('address', 160),
        rccm: text('rccm', 40),
        niu: text('niu', 40),
      };
      const problem =
        values.name.length < 2
          ? 'Donnez le nom de l’agence.'
          : values.managerName.length < 2
            ? 'Donnez le nom du responsable.'
            : values.address.length < 3
              ? 'Donnez l’adresse ou le quartier du bureau.'
              : form['acceptedNotice'] !== 'yes'
                ? 'Cochez « J’ai lu cette information » pour continuer.'
                : null;
      if (problem) return home(c, { error: problem, values }, 422);
      const result = await portal.register(
        token,
        {
          name: values.name,
          managerName: values.managerName,
          address: values.address,
          ...(values.rccm ? { rccm: values.rccm } : {}),
          ...(values.niu ? { niu: values.niu } : {}),
          acceptedNotice: true,
        },
        clientIp(c),
      );
      if (result === 'expired') return expired(c);
      if (result !== 'ok') return home(c, { error: result.error, values }, 422);
      return c.redirect('/agence?ok=inscrite#pieces', 303);
    }),
  );

  app.post(
    '/agence/pieces',
    guarded(async (c) => {
      const token = session(c);
      if (!token) return c.redirect('/agence', 303);
      const form = await c.req.parseBody();
      const type = form['type'];
      const file = form['file'];
      const expiresOn = typeof form['expiresOn'] === 'string' ? form['expiresOn'] : '';
      const problem =
        typeof type !== 'string' || !DOCUMENT_TYPES.has(type as AgencyDocumentType)
          ? 'Choisissez la pièce.'
          : !(file instanceof File) || file.size === 0
            ? 'Choisissez le fichier : photo ou PDF.'
            : file.size > MAX_FILE_BYTES
              ? 'Fichier trop lourd : 5 Mo au plus. Reprenez la photo de plus loin.'
              : expiresOn !== '' && !DAY.test(expiresOn)
                ? 'Date de fin de validité invalide.'
                : null;
      if (problem) return home(c, { error: problem }, 422);
      const result = await portal.upload(
        token,
        {
          type: type as AgencyDocumentType,
          file: file as File,
          ...(expiresOn ? { expiresOn } : {}),
        },
        clientIp(c),
      );
      if (result === 'expired') return expired(c);
      if (result !== 'ok') return home(c, { error: result.error }, 422);
      return c.redirect('/agence?ok=piece#pieces', 303);
    }),
  );

  app.post('/agence/sortir', async (c) => {
    const token = session(c);
    if (token) await portal.close(token);
    deleteCookie(c, SESSION_COOKIE, { path: '/agence' });
    return c.redirect('/agence', 303);
  });
}
