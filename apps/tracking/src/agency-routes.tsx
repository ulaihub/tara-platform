import { randomUUID } from 'node:crypto';
import type { Context, Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { Child } from 'hono/jsx';
import type { AgencyDocumentType, AgencyPortalApi, Failure, Operator } from './agency-api.js';
import { ApiUnavailableError } from './api.js';
import { cameroonMobile } from './cameroon-mobile.js';
import { strings } from './i18n.js';
import { renderPage } from './render.js';
import {
  AgencyAccountSection,
  AgencyActivitySection,
  AgencyCodeStep,
  AgencyDashboard,
  AgencyPhoneStep,
  AgencyRegisterStep,
  AgencyRidersSection,
  type RegisterValues,
} from './views/agency.js';
import { Message } from './views/message.js';

/** Cookies de la page agence : session (2 h) et demande de code en cours (10 min). */
const SESSION_COOKIE = 'tara_agence';
const CHALLENGE_COOKIE = 'tara_agence_code';
/** Demande de code SMS pour un code PIN oublié (10 min). */
const PIN_RESET_COOKIE = 'tara_agence_pin';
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
  pin: 'Code PIN enregistré.',
  numero: 'Numéro de retrait enregistré.',
  retrait: 'Retrait demandé : l’argent arrive sur votre Mobile Money.',
  'pin-sms': 'Code envoyé par SMS : tapez-le ci-dessous avec votre nouveau code PIN.',
  atteste: 'Attestation enregistrée. Vous pouvez reconnaître vos livreurs.',
  reconnu: 'Livreur reconnu. Tara vérifie ses pièces avant sa première course.',
  contact: 'Numéro enregistré : les destinataires de vos livreurs le voient sur la page de suivi.',
  'contact-retire': 'Numéro retiré : les destinataires voient le support Tara.',
  retire: 'Livreur retiré de l’agence : il est prévenu par SMS.',
};

/** « 51 547 F », espaces ordinaires. */
const francs = (amount: number): string =>
  `${new Intl.NumberFormat('fr-FR').format(amount).replace(/\u202f|\u00a0/g, ' ')} F`;

const PIN = /^\d{4}$/;
const FORM_KEY = /^[A-Za-z0-9_-]{8,64}$/;
const OPERATORS = new Set<Operator>(['MTN', 'ORANGE']);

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
    // Compte de l'agence (H11-2) et ses livreurs (H11-4) : dès que l'agence est au niveau 1.
    let account = null;
    let riders = null;
    let activity = null;
    if (view.agency.status !== 'PENDING') {
      const [wallet, lines, list, figures] = await Promise.all([
        portal.account(token, clientIp(c)),
        portal.history(token, clientIp(c)),
        portal.riders(token, clientIp(c)),
        portal.activity(token, clientIp(c)),
      ]);
      if (wallet === 'expired' || lines === 'expired' || list === 'expired') return expired(c);
      if (figures === 'expired') return expired(c);
      activity = <AgencyActivitySection activity={figures} />;
      riders = (
        <AgencyRidersSection
          riders={list}
          attestedAt={view.agency.ridersAttestedAt}
          suspended={view.agency.status === 'SUSPENDED'}
        />
      );
      account = (
        <AgencyAccountSection
          account={wallet}
          lines={lines}
          formKey={randomUUID().replaceAll('-', '')}
          resetting={Boolean(getCookie(c, PIN_RESET_COOKIE))}
        />
      );
    }
    return page(
      c,
      <AgencyDashboard
        view={{ ...view, agency: view.agency }}
        error={extra.error ?? null}
        ok={extra.ok ?? null}
        account={account}
        riders={riders}
        activity={activity}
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

  /** Numéro du service client montré aux destinataires ; vide : retiré. */
  app.post(
    '/agence/service-client',
    guarded(async (c) => {
      const token = session(c);
      if (!token) return c.redirect('/agence', 303);
      const form = await c.req.parseBody();
      const typed = typeof form['phone'] === 'string' ? form['phone'].trim().slice(0, 20) : '';
      const phone = typed === '' ? null : cameroonMobile(typed);
      if (typed !== '' && !phone) {
        return home(c, { error: 'Tapez un numéro de mobile camerounais.' }, 422);
      }
      const result = await portal.setCustomerPhone(token, phone, clientIp(c));
      if (result === 'expired') return expired(c);
      if (result !== 'ok') return home(c, { error: result.error }, 422);
      return c.redirect(`/agence?ok=${phone ? 'contact' : 'contact-retire'}`, 303);
    }),
  );

  // --- Compte de l'agence (H11-2) ----------------------------------------------------------

  /** Champs texte d'un formulaire, bornés. */
  const fieldsOf = async (c: Context) => {
    const form = await c.req.parseBody();
    return (name: string, max = 40) => {
      const value = form[name];
      return typeof value === 'string' ? value.trim().slice(0, max) : '';
    };
  };
  const operatorOf = (value: string): Operator | null =>
    OPERATORS.has(value as Operator) ? (value as Operator) : null;
  const amountOf = (value: string): number | null => {
    const digits = value.replace(/[\s.]/g, '');
    return /^\d{1,9}$/.test(digits) ? Number(digits) : null;
  };
  /** Erreur affichée sur la page, ou retour à la partie « Mon compte » avec un message. */
  const after = (c: Context, result: 'ok' | Failure | object, ok: string) =>
    result === 'expired'
      ? expired(c)
      : typeof result === 'object' && 'error' in result
        ? home(c, { error: result.error }, 422)
        : c.redirect(`/agence?ok=${ok}#compte`, 303);

  app.post(
    '/agence/pin',
    guarded(async (c) => {
      const token = session(c);
      if (!token) return c.redirect('/agence', 303);
      const field = await fieldsOf(c);
      const pin = field('pin');
      if (!PIN.test(pin)) return home(c, { error: 'Le code PIN a 4 chiffres.' }, 422);
      if (pin !== field('pinAgain')) {
        return home(c, { error: 'Les deux codes ne sont pas les mêmes.' }, 422);
      }
      const code = field('code').replace(/\D/g, '');
      const challengeId = getCookie(c, PIN_RESET_COOKIE) ?? '';
      const reset = code !== '' && UUID.test(challengeId);
      const result = await portal.setPin(
        token,
        reset ? { pin, challengeId, code } : { pin },
        clientIp(c),
      );
      if (result === 'ok' && reset) deleteCookie(c, PIN_RESET_COOKIE, { path: '/agence' });
      return after(c, result, 'pin');
    }),
  );

  app.post(
    '/agence/pin-oublie',
    guarded(async (c) => {
      const token = session(c);
      if (!token) return c.redirect('/agence', 303);
      const view = await portal.me(token, clientIp(c));
      if (view === 'expired') return expired(c);
      const result = await portal.requestCode(view.phone, clientIp(c));
      if (typeof result === 'string' || 'error' in result) {
        return home(c, { error: errorOf(result) ?? 'Réessayez.' }, 422);
      }
      cookie(c, PIN_RESET_COOKIE, result.challengeId, CHALLENGE_SECONDS);
      return c.redirect('/agence?ok=pin-sms#compte', 303);
    }),
  );

  app.post(
    '/agence/recharge',
    guarded(async (c) => {
      const token = session(c);
      if (!token) return c.redirect('/agence', 303);
      const field = await fieldsOf(c);
      const amount = amountOf(field('amount', 12));
      const phone = cameroonMobile(field('phone', 20));
      const operator = operatorOf(field('operator'));
      const key = field('key', 64);
      const problem =
        amount === null || amount < 1000
          ? 'Rechargez 1 000 F au moins.'
          : !phone
            ? 'Tapez un numéro de mobile camerounais.'
            : !operator
              ? 'Choisissez l’opérateur.'
              : !FORM_KEY.test(key)
                ? 'Rechargez la page et réessayez.'
                : null;
      if (problem || amount === null || !phone || !operator) {
        return home(c, { error: problem ?? 'Réessayez.' }, 422);
      }
      const result = await portal.topUp(token, { amount, phone, operator, key }, clientIp(c));
      if (result === 'expired') return expired(c);
      if ('error' in result) return home(c, { error: result.error }, 422);
      return home(c, {
        ok: `Validez le paiement de ${francs(result.total)} sur le téléphone (dont ${francs(result.mobileMoneyFee)} de frais Mobile Money). Le solde se met à jour dès la confirmation.`,
      });
    }),
  );

  app.post(
    '/agence/numero',
    guarded(async (c) => {
      const token = session(c);
      if (!token) return c.redirect('/agence', 303);
      const field = await fieldsOf(c);
      const phone = cameroonMobile(field('phone', 20));
      const operator = operatorOf(field('operator'));
      const pin = field('pin');
      if (!phone) return home(c, { error: 'Tapez un numéro de mobile camerounais.' }, 422);
      if (!operator) return home(c, { error: 'Choisissez l’opérateur.' }, 422);
      if (!PIN.test(pin)) return home(c, { error: 'Tapez votre code PIN (4 chiffres).' }, 422);
      return after(
        c,
        await portal.setPayoutPhone(token, { phone, operator, pin }, clientIp(c)),
        'numero',
      );
    }),
  );

  app.post(
    '/agence/retrait',
    guarded(async (c) => {
      const token = session(c);
      if (!token) return c.redirect('/agence', 303);
      const field = await fieldsOf(c);
      const typed = field('amount', 12);
      const amount = typed === '' ? undefined : amountOf(typed);
      const pin = field('pin');
      const key = field('key', 64);
      if (amount === null || amount === 0) return home(c, { error: 'Montant invalide.' }, 422);
      if (!PIN.test(pin)) return home(c, { error: 'Tapez votre code PIN (4 chiffres).' }, 422);
      if (!FORM_KEY.test(key)) return home(c, { error: 'Rechargez la page et réessayez.' }, 422);
      const result = await portal.withdraw(
        token,
        { ...(amount !== undefined ? { amount } : {}), pin, key },
        clientIp(c),
      );
      return after(c, result, 'retrait');
    }),
  );

  // --- Mes livreurs (H11-4) -------------------------------------------------------------------

  const toRiders = (c: Context, result: 'ok' | Failure, ok: string) =>
    result === 'expired'
      ? expired(c)
      : typeof result === 'object'
        ? home(c, { error: result.error }, 422)
        : c.redirect(`/agence?ok=${ok}#livreurs`, 303);

  app.post(
    '/agence/attestation',
    guarded(async (c) => {
      const token = session(c);
      if (!token) return c.redirect('/agence', 303);
      const field = await fieldsOf(c);
      if (field('checksRiders') !== '1') {
        return home(c, { error: 'Cochez la case pour attester.' }, 422);
      }
      return toRiders(c, await portal.attest(token, clientIp(c)), 'atteste');
    }),
  );

  app.post(
    '/agence/livreurs/:id/reconnaitre',
    guarded(async (c) => {
      const token = session(c);
      if (!token) return c.redirect('/agence', 303);
      const id = c.req.param('id') ?? '';
      if (!UUID.test(id)) return c.redirect('/agence', 303);
      const field = await fieldsOf(c);
      if (field('seen') !== '1') {
        return home(c, { error: 'Cochez « J’ai vu ses pièces et son véhicule ».' }, 422);
      }
      return toRiders(c, await portal.vouch(token, id, clientIp(c)), 'reconnu');
    }),
  );

  app.post(
    '/agence/livreurs/:id/refuser',
    guarded(async (c) => {
      const token = session(c);
      if (!token) return c.redirect('/agence', 303);
      const id = c.req.param('id') ?? '';
      if (!UUID.test(id)) return c.redirect('/agence', 303);
      return toRiders(c, await portal.disown(token, id, clientIp(c)), 'retire');
    }),
  );

  /** Photo du visage du livreur, jamais mise en cache. */
  app.get(
    '/agence/livreurs/:id/photo',
    guarded(async (c) => {
      const token = session(c);
      const id = c.req.param('id') ?? '';
      if (!token || !UUID.test(id)) return c.body(null, 404);
      const photo = await portal.riderPhoto(token, id, clientIp(c));
      if (!photo || photo === 'expired') return c.body(null, 404);
      return c.body(photo.body, 200, {
        'content-type': photo.type,
        'cache-control': 'private, no-store',
        'x-content-type-options': 'nosniff',
      });
    }),
  );

  app.post('/agence/sortir', async (c) => {
    const token = session(c);
    if (token) await portal.close(token);
    deleteCookie(c, SESSION_COOKIE, { path: '/agence' });
    return c.redirect('/agence', 303);
  });
}
