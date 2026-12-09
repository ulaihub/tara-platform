import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  type AgencyPortalApi,
  httpAgencyPortalApi,
  PORTAL_AGENCY_FIELDS,
  type PortalAgency,
  type PortalRegister,
} from '../src/agency-api.js';
import { createApp } from '../src/app.js';
import { FakeApi, NOW } from './fixtures.js';

const CHALLENGE = '0193a5b2-1111-7aaa-8bbb-123456789abc';
const SESSION = 'session-fictive-0123456789abcdef';

const REQUIREMENTS: NonNullable<PortalAgency['agency']>['requirements'] = [
  { types: ['MANAGER_ID'], label: 'CNI du gérant', level: 1, met: true },
  { types: ['LOCATION_PLAN'], label: 'Plan de localisation signé', level: 1, met: false },
  {
    types: ['PARTNERSHIP_CONTRACT'],
    label: 'Contrat de partenariat Tara signé',
    level: 1,
    met: false,
  },
  { types: ['RIDER_LIST'], label: 'Liste des livreurs', level: 1, met: false },
  { types: ['RCCM'], label: 'RCCM', level: 2, met: false },
  { types: ['NIU'], label: 'NIU', level: 2, met: false },
  {
    types: ['TAX_COMPLIANCE', 'BUSINESS_LICENSE'],
    label: 'ACF ou Patente',
    level: 2,
    met: false,
  },
];

/** Fausse API de la page agence : garde ce qui lui est envoyé. */
class FakePortal implements AgencyPortalApi {
  agency: PortalAgency['agency'] = null;
  registered: PortalRegister[] = [];
  uploads: { type: string; name: string; size: number; expiresOn?: string }[] = [];
  closed: string[] = [];
  codeError: string | null = null;

  requestCode(phone: string) {
    if (this.codeError) return Promise.resolve({ error: this.codeError });
    return Promise.resolve(
      phone === '+237677000111' ? { challengeId: CHALLENGE } : ('expired' as const),
    );
  }
  openSession(challengeId: string, code: string) {
    if (challengeId !== CHALLENGE) return Promise.resolve({ error: 'Code incorrect.' });
    return Promise.resolve(code === '123456' ? { token: SESSION } : { error: 'Code incorrect.' });
  }
  me(token: string) {
    if (token !== SESSION) return Promise.resolve('expired' as const);
    return Promise.resolve({ phone: '+237677000111', agency: this.agency });
  }
  register(token: string, body: PortalRegister) {
    if (token !== SESSION) return Promise.resolve('expired' as const);
    this.registered.push(body);
    this.agency = {
      name: body.name,
      status: 'PENDING',
      code: null,
      papersDueAt: null,
      restricted: false,
      documents: [],
      requirements: REQUIREMENTS,
    };
    return Promise.resolve('ok' as const);
  }
  upload(
    token: string,
    input: { type: string; file: File; expiresOn?: string },
  ): Promise<'ok' | { error: string } | 'expired'> {
    if (token !== SESSION) return Promise.resolve('expired');
    this.uploads.push({
      type: input.type,
      name: input.file.name,
      size: input.file.size,
      ...(input.expiresOn ? { expiresOn: input.expiresOn } : {}),
    });
    return Promise.resolve('ok');
  }
  close(token: string) {
    this.closed.push(token);
    return Promise.resolve();
  }
}

function setup(portal = new FakePortal()) {
  const app = createApp({ api: new FakeApi(), agencyPortal: portal, now: () => NOW });
  return { app, portal };
}

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/[ \n]+/g, ' ');
const form = (fields: Record<string, string>) => new URLSearchParams(fields);
const withSession = { cookie: `tara_agence=${SESSION}` };

describe('page « Devenir agence partenaire » (H11-1b)', () => {
  it('numéro, code SMS, puis session gardée dans un cookie HttpOnly', async () => {
    const { app } = setup();
    const start = await app.request('/agence');
    expect(start.status).toBe(200);
    expect(text(await start.text())).toContain('Recevoir le code par SMS');

    const wrong = await app.request('/agence/code', {
      method: 'POST',
      body: form({ phone: '12345' }),
    });
    expect(wrong.status).toBe(422);
    expect(text(await wrong.text())).toContain('mobile camerounais');

    const sent = await app.request('/agence/code', {
      method: 'POST',
      body: form({ phone: '6 77 00 01 11' }),
    });
    expect(sent.status).toBe(200);
    expect(text(await sent.text())).toContain('envoyé au 6 77 00 01 11');
    const challenge = sent.headers.get('set-cookie') ?? '';
    expect(challenge).toContain('HttpOnly');
    expect(challenge).toContain('Path=/agence');
    const cookie = challenge.split(';')[0] ?? '';

    const bad = await app.request('/agence/session', {
      method: 'POST',
      headers: { cookie },
      body: form({ code: '000000' }),
    });
    expect(bad.status).toBe(422);
    expect(text(await bad.text())).toContain('Code incorrect');

    const ok = await app.request('/agence/session', {
      method: 'POST',
      headers: { cookie },
      body: form({ code: '123 456' }),
    });
    expect(ok.status).toBe(303);
    expect(ok.headers.get('location')).toBe('/agence');
    const cookies = ok.headers.get('set-cookie') ?? '';
    expect(cookies).toContain(`tara_agence=${SESSION}`);
    expect(cookies).toContain('SameSite=Lax');
  });

  it('montre l’erreur de l’API (trop de demandes, par exemple)', async () => {
    const portal = new FakePortal();
    portal.codeError = 'Trop de demandes. Réessayez dans 10 min.';
    const { app } = setup(portal);
    const res = await app.request('/agence/code', {
      method: 'POST',
      body: form({ phone: '677000111' }),
    });
    expect(res.status).toBe(422);
    expect(text(await res.text())).toContain('Réessayez dans 10 min');
  });

  it('inscrit l’agence après l’information sur les données, puis reçoit une pièce', async () => {
    const { app, portal } = setup();
    const empty = await app.request('/agence', { headers: withSession });
    const html = text(await empty.text());
    expect(html).toContain('Votre agence');
    expect(html).toContain('loi n° 2024/017');

    const noNotice = await app.request('/agence/inscription', {
      method: 'POST',
      headers: withSession,
      body: form({ name: 'Moto Express', managerName: 'Paul Essomba', address: 'Bépanda' }),
    });
    expect(noNotice.status).toBe(422);
    expect(text(await noNotice.text())).toContain('J’ai lu cette information');
    expect(portal.registered).toHaveLength(0);

    const done = await app.request('/agence/inscription', {
      method: 'POST',
      headers: withSession,
      body: form({
        name: '  Moto   Express ',
        managerName: 'Paul Essomba',
        address: 'Bépanda',
        acceptedNotice: 'yes',
      }),
    });
    expect(done.status).toBe(303);
    expect(portal.registered).toEqual([
      {
        name: 'Moto Express',
        managerName: 'Paul Essomba',
        address: 'Bépanda',
        acceptedNotice: true,
      },
    ]);

    const dashboard = await app.request('/agence?ok=inscrite', { headers: withSession });
    const page = await dashboard.text();
    expect(text(page)).toContain('En attente de vérification');
    expect(text(page)).toContain('Agence inscrite');
    expect(page).toContain('enctype="multipart/form-data"');
    // Pièce validée : plus de formulaire pour elle ; pièce au choix : liste des deux.
    expect(page).not.toContain('value="MANAGER_ID"');
    expect(page).toContain('value="LOCATION_PLAN"');
    expect(page).toContain('<option value="BUSINESS_LICENSE">');

    const body = new FormData();
    body.set('type', 'RCCM');
    body.set('file', new File([new Uint8Array([0xff, 0xd8, 0xff, 1])], 'rccm.jpg'));
    const uploaded = await app.request('/agence/pieces', {
      method: 'POST',
      headers: withSession,
      body,
    });
    expect(uploaded.status).toBe(303);
    expect(portal.uploads).toEqual([{ type: 'RCCM', name: 'rccm.jpg', size: 4 }]);

    const unknown = new FormData();
    unknown.set('type', 'AUTRE');
    unknown.set('file', new File([new Uint8Array([1])], 'x.jpg'));
    const refused = await app.request('/agence/pieces', {
      method: 'POST',
      headers: withSession,
      body: unknown,
    });
    expect(refused.status).toBe(422);
    expect(portal.uploads).toHaveLength(1);
  });

  it('niveau 1 : code à donner aux livreurs, délai des papiers, mode restreint, motif de refus', async () => {
    const portal = new FakePortal();
    portal.agency = {
      name: 'Rapide Ndokoti',
      status: 'STARTER',
      code: 'KMR-4825',
      papersDueAt: '2027-01-08T09:00:00.000Z',
      restricted: false,
      documents: [
        {
          id: 'd1',
          type: 'RCCM',
          label: 'RCCM',
          status: 'REJECTED',
          expiresOn: null,
          rejectionReason: 'Photo floue',
          createdAt: '2026-12-09T08:00:00.000Z',
        },
      ],
      requirements: REQUIREMENTS,
    };
    const { app } = setup(portal);
    const page = text(await (await app.request('/agence', { headers: withSession })).text());
    expect(page).toContain('KMR-4825');
    expect(page).toContain('avant le 8 janvier 2027');
    expect(page).toContain('Motif : Photo floue');

    portal.agency.restricted = true;
    const restricted = text(await (await app.request('/agence', { headers: withSession })).text());
    expect(restricted).toContain('retraits gelés');
  });

  it('session expirée : retour au numéro ; déconnexion ferme la session', async () => {
    const { app, portal } = setup();
    const expired = await app.request('/agence', {
      headers: { cookie: 'tara_agence=jeton-expire-0123456789abcd' },
    });
    expect(expired.status).toBe(303);
    const out = await app.request('/agence/sortir', { method: 'POST', headers: withSession });
    expect(out.status).toBe(303);
    expect(portal.closed).toEqual([SESSION]);
  });

  it('sans page agence configurée, /agence n’existe pas', async () => {
    const app = createApp({ api: new FakeApi(), now: () => NOW });
    expect((await app.request('/agence')).status).toBe(404);
  });

  it('transmet la session à l’API dans son en-tête, jamais dans l’adresse', async () => {
    const calls: { url: string; headers: Record<string, string> }[] = [];
    const fetcher = ((url: string, init: RequestInit) => {
      calls.push({ url, headers: init.headers as Record<string, string> });
      return Promise.resolve(Response.json({ phone: '+237677000111', agency: null }));
    }) as unknown as typeof fetch;
    await httpAgencyPortalApi('http://api/', fetcher).me(SESSION, '10.0.0.1');
    expect(calls[0]?.url).toBe('http://api/v1/public/agency-portal/me');
    expect(calls[0]?.headers).toMatchObject({
      'x-agency-session': SESSION,
      'x-forwarded-for': '10.0.0.1',
    });
  });

  it('lit des champs que le contrat de l’API publie', () => {
    const contract = JSON.parse(
      readFileSync(new URL('../../api/openapi.json', import.meta.url), 'utf8'),
    ) as {
      components: {
        schemas: Record<
          string,
          { properties?: Record<string, { properties?: Record<string, unknown> }> }
        >;
      };
    };
    const agency = contract.components.schemas['AgencyPortal']?.properties?.['agency'];
    expect(Object.keys(agency?.properties ?? {})).toEqual(
      expect.arrayContaining([...PORTAL_AGENCY_FIELDS]),
    );
  });
});
