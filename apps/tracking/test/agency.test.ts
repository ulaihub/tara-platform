import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  AGENCY_ACCOUNT_FIELDS,
  AGENCY_ACTIVITY_MONTH_FIELDS,
  type AgencyActivity,
  AGENCY_RIDER_FIELDS,
  type AccountLine,
  type AgencyAccount,
  type AgencyRider,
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
  wallet: AgencyAccount = {
    balance: 42_500,
    reserved: 350,
    cashWithRiders: 1_500,
    taraSharePercent: 20,
    smsFeePerOrder: 50,
    payoutPhone: null,
    payoutOperator: null,
    payoutHoldUntil: null,
    minimumWithdrawal: 500,
    withdrawalsPerWeek: 1,
    withdrawalsLeft: 1,
    frozen: null,
    openPayout: null,
    pin: { set: false, lockedUntil: null },
    lowBalance: { threshold: 3_500, below: false },
  };
  riderList: AgencyRider[] = [];
  figures: AgencyActivity = {
    months: ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'].map((month) => ({
      month,
      byOwnRiders: 0,
      byTaraRiders: 0,
      turnover: 0,
      taraShare: 0,
      net: 0,
    })),
    topRiders: [],
  };
  attested = 0;
  vouched: string[] = [];
  disowned: string[] = [];
  lines: AccountLine[] = [
    {
      id: 'l1',
      at: '2026-12-10T09:00:00.000Z',
      description: 'Part de Tara mise de côté pour la course TR-ABC123 (espèces)',
      amount: -350,
      orderReference: 'TR-ABC123',
    },
  ];
  pins: Record<string, string>[] = [];
  topUps: Record<string, unknown>[] = [];
  phones: Record<string, string>[] = [];
  withdrawals: Record<string, unknown>[] = [];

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
      ridersAttestedAt: null,
      customerPhone: null,
    };
    return Promise.resolve('ok' as const);
  }
  setCustomerPhone(token: string, phone: string | null) {
    if (token !== SESSION || !this.agency) return Promise.resolve('expired' as const);
    this.agency.customerPhone = phone;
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
  account(token: string) {
    return Promise.resolve(token === SESSION ? this.wallet : ('expired' as const));
  }
  history(token: string) {
    return Promise.resolve(token === SESSION ? this.lines : ('expired' as const));
  }
  setPin(_token: string, body: Record<string, string>) {
    this.pins.push(body);
    this.wallet.pin.set = true;
    return Promise.resolve('ok' as const);
  }
  topUp(_token: string, body: { amount: number }) {
    this.topUps.push(body);
    return Promise.resolve({ mobileMoneyFee: 1_547, total: body.amount + 1_547 });
  }
  setPayoutPhone(_token: string, body: Record<string, string>) {
    if (body['pin'] !== '2580') {
      return Promise.resolve({ error: 'Code secret incorrect. Encore 4 essai(s) avant blocage.' });
    }
    this.phones.push(body);
    return Promise.resolve('ok' as const);
  }
  withdraw(_token: string, body: Record<string, unknown>) {
    this.withdrawals.push(body);
    return Promise.resolve({ amount: 10_000, received: 9_800 });
  }
  riders(token: string) {
    return Promise.resolve(token === SESSION ? this.riderList : ('expired' as const));
  }
  activity(token: string) {
    return Promise.resolve(token === SESSION ? this.figures : ('expired' as const));
  }
  riderPhoto(_token: string, riderId: string) {
    return Promise.resolve(
      riderId === RIDER_ID
        ? { body: new Uint8Array([0xff, 0xd8, 0xff]).buffer, type: 'image/jpeg' }
        : null,
    );
  }
  attest() {
    this.attested += 1;
    if (this.agency) this.agency.ridersAttestedAt = '2026-12-10T09:00:00.000Z';
    return Promise.resolve('ok' as const);
  }
  vouch(_token: string, riderId: string) {
    this.vouched.push(riderId);
    return Promise.resolve('ok' as const);
  }
  disown(_token: string, riderId: string) {
    this.disowned.push(riderId);
    return Promise.resolve('ok' as const);
  }
}

const RIDER_ID = '0193a5b2-2222-7aaa-8bbb-123456789abc';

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
      ridersAttestedAt: null,
      customerPhone: null,
    };
    const { app } = setup(portal);
    const page = text(await (await app.request('/agence', { headers: withSession })).text());
    expect(page).toContain('KMR-4825');
    expect(page).toContain('avant le 8 janvier 2027');
    expect(page).toContain('Motif : Photo floue');

    portal.agency!.restricted = true;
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

  it('compte de l’agence (H11-2) : solde, code PIN, recharge, numéro et retrait', async () => {
    const portal = new FakePortal();
    portal.agency = {
      name: 'Rapide Ndokoti',
      status: 'STARTER',
      code: 'KMR-4825',
      papersDueAt: '2027-01-08T09:00:00.000Z',
      restricted: false,
      documents: [],
      requirements: REQUIREMENTS,
      ridersAttestedAt: null,
      customerPhone: null,
    };
    const { app } = setup(portal);
    const page = text(await (await app.request('/agence', { headers: withSession })).text());
    expect(page).toContain('Mon compte');
    expect(page).toContain('42 500 F');
    expect(page).toContain('20 % pour Tara et 50 F de SMS');
    expect(page).toContain('Choisir votre code PIN');
    expect(page).toContain('Part de Tara mise de côté pour la course TR-ABC123');

    const post = (path: string, fields: Record<string, string>) =>
      app.request(path, {
        method: 'POST',
        headers: { ...withSession, 'content-type': 'application/x-www-form-urlencoded' },
        body: form(fields),
      });
    expect((await post('/agence/pin', { pin: '2580', pinAgain: '2581' })).status).toBe(422);
    const pin = await post('/agence/pin', { pin: '2580', pinAgain: '2580' });
    expect(pin.status).toBe(303);
    expect(portal.pins).toEqual([{ pin: '2580' }]);

    const topUp = await post('/agence/recharge', {
      amount: '50 000',
      phone: '677 00 01 11',
      operator: 'MTN',
      key: 'cle-de-test-0001',
    });
    expect(text(await topUp.text())).toContain('dont 1 547 F de frais Mobile Money');
    expect(portal.topUps).toEqual([
      { amount: 50_000, phone: '+237677000111', operator: 'MTN', key: 'cle-de-test-0001' },
    ]);

    const wrong = await post('/agence/numero', {
      phone: '699000111',
      operator: 'ORANGE',
      pin: '0000',
    });
    expect(wrong.status).toBe(422);
    expect(text(await wrong.text())).toContain('Encore 4 essai(s)');
    expect(
      (await post('/agence/numero', { phone: '699000111', operator: 'ORANGE', pin: '2580' }))
        .status,
    ).toBe(303);

    portal.wallet.payoutPhone = '+237699000111';
    portal.wallet.payoutOperator = 'ORANGE';
    const ready = text(await (await app.request('/agence', { headers: withSession })).text());
    expect(ready).toContain('Vers le 6 99 00 01 11 (Orange Money)');
    expect(ready).toContain('1 retrait par semaine (reste 1)');
    const out = await post('/agence/retrait', { amount: '', pin: '2580', key: 'cle-de-test-0002' });
    expect(out.status).toBe(303);
    expect(portal.withdrawals).toEqual([{ pin: '2580', key: 'cle-de-test-0002' }]);

    portal.wallet.frozen = 'RESTRICTED';
    const frozen = text(await (await app.request('/agence', { headers: withSession })).text());
    expect(frozen).toContain('Retraits gelés');
    expect(frozen).not.toContain('Montant (vide');
  });

  it('agence en attente : pas encore de compte', async () => {
    const portal = new FakePortal();
    portal.agency = {
      name: 'Nouvelle',
      status: 'PENDING',
      code: null,
      papersDueAt: null,
      restricted: false,
      documents: [],
      requirements: REQUIREMENTS,
      ridersAttestedAt: null,
      customerPhone: null,
    };
    const { app } = setup(portal);
    const page = text(await (await app.request('/agence', { headers: withSession })).text());
    expect(page).not.toContain('Mon compte');
    expect(page).not.toContain('Mon activité');
  });

  it('le compte lit des champs que le contrat de l’API publie', () => {
    const contract = JSON.parse(
      readFileSync(new URL('../../api/openapi.json', import.meta.url), 'utf8'),
    ) as { components: { schemas: Record<string, { properties?: Record<string, unknown> }> } };
    expect(Object.keys(contract.components.schemas['AgencyAccount']?.properties ?? {})).toEqual(
      expect.arrayContaining([...AGENCY_ACCOUNT_FIELDS]),
    );
  });

  it('mes livreurs (H11-4) : attestation, puis reconnaître ou refuser chaque livreur', async () => {
    const portal = new FakePortal();
    portal.agency = {
      name: 'Rapide Ndokoti',
      status: 'STARTER',
      code: 'KMR-4825',
      papersDueAt: '2027-01-08T09:00:00.000Z',
      restricted: false,
      documents: [],
      requirements: REQUIREMENTS,
      ridersAttestedAt: null,
      customerPhone: null,
    };
    portal.riderList = [
      {
        id: RIDER_ID,
        fullName: 'Paul Essomba',
        phone: '+237677112233',
        hasPhoto: true,
        vehicleType: 'MOTORBIKE',
        vehicleBrand: 'HONDA',
        vehicleBrandOther: null,
        vehicleColor: 'RED',
        plateNumber: 'LT 123 AB',
        state: 'TO_CONFIRM',
        vouchedAt: null,
        createdAt: '2026-12-09T08:00:00.000Z',
      },
    ];
    const { app } = setup(portal);
    const post = (path: string, fields: Record<string, string>) =>
      app.request(path, {
        method: 'POST',
        headers: { ...withSession, 'content-type': 'application/x-www-form-urlencoded' },
        body: form(fields),
      });

    const before = text(await (await app.request('/agence', { headers: withSession })).text());
    expect(before).toContain('Mes livreurs');
    expect(before).toContain('1 à reconnaître');
    expect(before).toContain('Paul Essomba');
    expect(before).toContain('Moto rouge Honda · LT 123 AB');
    // Sans attestation, pas de bouton « C'est mon livreur ».
    expect(before).not.toContain('C’est mon livreur');
    // Texte de l'avocat (2026-12.5) : l'agence répond seule de ses livreurs et de leurs colis.
    expect(before).toContain('j’assume seule la responsabilité de mes livreurs, de leurs colis');
    expect((await post('/agence/attestation', {})).status).toBe(422);
    expect((await post('/agence/attestation', { checksRiders: '1' })).status).toBe(303);
    expect(portal.attested).toBe(1);

    const after = text(await (await app.request('/agence', { headers: withSession })).text());
    expect(after).toContain('C’est mon livreur');
    expect(after).toContain('Je ne le connais pas');
    // La case « pièces et véhicule vus » est obligatoire.
    expect((await post(`/agence/livreurs/${RIDER_ID}/reconnaitre`, {})).status).toBe(422);
    const vouched = await post(`/agence/livreurs/${RIDER_ID}/reconnaitre`, { seen: '1' });
    expect(vouched.headers.get('location')).toBe('/agence?ok=reconnu#livreurs');
    expect(portal.vouched).toEqual([RIDER_ID]);
    expect((await post(`/agence/livreurs/${RIDER_ID}/refuser`, {})).status).toBe(303);
    expect(portal.disowned).toEqual([RIDER_ID]);
    // Adresse inventée : rien n'est envoyé à l'API.
    expect((await post('/agence/livreurs/pas-un-id/refuser', {})).status).toBe(303);
    expect(portal.disowned).toHaveLength(1);

    const photo = await app.request(`/agence/livreurs/${RIDER_ID}/photo`, { headers: withSession });
    expect(photo.status).toBe(200);
    expect(photo.headers.get('content-type')).toBe('image/jpeg');
    expect(photo.headers.get('cache-control')).toContain('no-store');
    expect((await app.request(`/agence/livreurs/${RIDER_ID}/photo`)).status).toBe(404);
  });

  it('alerte de solde bas (H11-4) : bandeau sur le compte', async () => {
    const portal = new FakePortal();
    portal.agency = {
      name: 'Rapide Ndokoti',
      status: 'VERIFIED',
      code: 'KMR-4825',
      papersDueAt: null,
      restricted: false,
      documents: [],
      requirements: REQUIREMENTS,
      ridersAttestedAt: '2026-12-10T09:00:00.000Z',
      customerPhone: null,
    };
    portal.wallet.balance = 1_200;
    portal.wallet.lowBalance = { threshold: 3_500, below: true };
    const { app } = setup(portal);
    const page = text(await (await app.request('/agence', { headers: withSession })).text());
    expect(page).toContain('Solde bas');
    expect(page).toContain('3 500 F');
    expect(page).toContain('Aucun livreur pour l’instant');
  });

  it('les livreurs lus sont publiés par le contrat de l’API', () => {
    const contract = JSON.parse(
      readFileSync(new URL('../../api/openapi.json', import.meta.url), 'utf8'),
    ) as { components: { schemas: Record<string, { properties?: Record<string, unknown> }> } };
    expect(Object.keys(contract.components.schemas['AgencyRider']?.properties ?? {})).toEqual(
      expect.arrayContaining([...AGENCY_RIDER_FIELDS]),
    );
  });

  it('mon activité (H11b) : courses par mois, part de Tara, meilleurs livreurs', async () => {
    const portal = new FakePortal();
    portal.agency = {
      name: 'Rapide Ndokoti',
      status: 'VERIFIED',
      code: 'KMR-4825',
      papersDueAt: null,
      restricted: false,
      documents: [],
      requirements: REQUIREMENTS,
      ridersAttestedAt: '2026-12-01T09:00:00.000Z',
      customerPhone: null,
    };
    portal.figures.months[5] = {
      month: '2026-12',
      byOwnRiders: 42,
      byTaraRiders: 3,
      turnover: 63_000,
      taraShare: 14_700,
      net: 48_300,
    };
    portal.figures.topRiders = [
      {
        riderId: '0193a5b2-2222-7aaa-8bbb-123456789abc',
        fullName: 'Paul Fictif',
        delivered: 30,
        deliveryMinutes: 24,
        rating: 4.8,
      },
      {
        riderId: '0193a5b2-3333-7aaa-8bbb-123456789abc',
        fullName: 'Awa Fictive',
        delivered: 12,
        deliveryMinutes: null,
        rating: null,
      },
    ];
    const { app } = setup(portal);
    const html = await (await app.request('/agence', { headers: withSession })).text();
    const page = text(html);
    expect(page).toContain('Mon activité');
    expect(page).toContain('Courses ce mois-ci par vos livreurs 42');
    expect(page).toContain('63 000 F');
    expect(page).toContain('14 700 F');
    expect(page).toContain('48 300 F');
    expect(page).toContain('Paul Fictif');
    expect(page).toContain('30 courses · 24 min de l’enlèvement à la remise · 4,8/5');
    expect(page).toContain('12 courses · pas encore noté');
    // Barres en SVG par attributs : aucun style écrit dans la page (politique de sécurité).
    expect(html).not.toMatch(/style="/);
  });

  it('les chiffres de mon activité sont publiés par le contrat de l’API', () => {
    const contract = JSON.parse(
      readFileSync(new URL('../../api/openapi.json', import.meta.url), 'utf8'),
    ) as {
      components: {
        schemas: Record<
          string,
          { properties?: Record<string, { items?: { properties?: Record<string, unknown> } }> }
        >;
      };
    };
    const months = contract.components.schemas['AgencyActivity']?.properties?.['months'];
    expect(Object.keys(months?.items?.properties ?? {})).toEqual(
      expect.arrayContaining([...AGENCY_ACTIVITY_MONTH_FIELDS]),
    );
  });
});

describe('service client de l’agence, montré aux destinataires', () => {
  const site = (status: 'STARTER' | 'PENDING') => {
    const portal = new FakePortal();
    portal.agency = {
      name: 'Express Akwa',
      status,
      code: status === 'STARTER' ? 'KMR-4825' : null,
      papersDueAt: null,
      restricted: false,
      documents: [],
      requirements: REQUIREMENTS,
      ridersAttestedAt: null,
      customerPhone: null,
    };
    const app = createApp({ api: new FakeApi(), agencyPortal: portal, now: () => NOW });
    const headers = { cookie: `tara_agence=${SESSION}` };
    const send = (phone: string) =>
      app.request('/agence/service-client', {
        method: 'POST',
        headers: { ...headers, 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ phone }).toString(),
      });
    const html = async () => (await app.request('/agence', { headers })).text();
    return { portal, send, html };
  };

  it('dit que le numéro est visible, l’enregistre, le retire', async () => {
    const { portal, send, html } = site('STARTER');
    expect(await html()).toContain('il sera visible par lui');
    expect((await send('12')).status).toBe(422);
    expect((await send('6 99 11 22 33')).headers.get('location')).toBe('/agence?ok=contact');
    expect(portal.agency?.customerPhone).toBe('+237699112233');
    expect((await send('')).headers.get('location')).toBe('/agence?ok=contact-retire');
    expect(portal.agency?.customerPhone).toBeNull();
  });

  it('pas proposé tant que l’agence est en attente', async () => {
    expect(await site('PENDING').html()).not.toContain('id="service-client"');
  });
});
