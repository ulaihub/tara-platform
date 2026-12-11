import { ErrorReporter, parseDsn, parseStack, scrub } from './error-report.js';

const DSN = 'https://abc123@o42.ingest.de.sentry.io/4507';

describe('remontée des plantages (L7)', () => {
  it('lit l’adresse Sentry', () => {
    expect(parseDsn(DSN)).toEqual({
      url: 'https://o42.ingest.de.sentry.io/api/4507/envelope/',
      key: 'abc123',
    });
    expect(parseDsn('')).toBeNull();
    expect(parseDsn('pas une adresse')).toBeNull();
  });

  it.each([
    ['Échec pour +237 690 12 34 56', 'Échec pour [numéro]'],
    ['Échec pour 690123456', 'Échec pour [numéro]'],
    ['Échec pour 00237690123456', 'Échec pour [numéro]'],
    ['contact jean.dupont@exemple.cm', 'contact [courriel]'],
    ['position 4.051056, 9.767869', 'position [position], [position]'],
    ['code 4821 refusé, 15000 FCFA', 'code [nombre] refusé, [nombre] FCFA'],
    ['GET /v1/orders?phone=690123456&name=Awa', 'GET /v1/orders?[…]'],
    ['Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl', 'Bearer [jeton]'],
    ['https://suivi.tara.cm/t/AbCdEfGhIjKlMnOpQrStUv', 'https://suivi.tara.cm/t/[jeton]'],
    ['Pourquoi ? Commande TR-7K3P9Q', 'Pourquoi ? Commande TR-7K3P9Q'],
  ])('nettoie « %s »', (input, expected) => {
    expect(scrub(input)).toBe(expected);
  });

  it('lit la pile d’appels, la plus ancienne en premier', () => {
    const frames = parseStack(
      'Error: x\n    at Service.run (/app/apps/api/dist/orders/orders.service.js:12:5)\n    at /app/node_modules/x/index.js:3:1',
    );
    expect(frames).toEqual([
      { filename: 'node_modules/x/index.js', lineno: 3, colno: 1 },
      {
        filename: 'apps/api/dist/orders/orders.service.js',
        function: 'Service.run',
        lineno: 12,
        colno: 5,
      },
    ]);
  });

  it('n’envoie aucune donnée personnelle', async () => {
    const sent: { url: string; body: string; headers: Record<string, string> }[] = [];
    const reporter = new ErrorReporter({
      dsn: DSN,
      service: 'api',
      environment: 'production',
      release: 'abc',
      send: (url, init) => {
        sent.push({ url, body: init.body, headers: init.headers });
        return Promise.resolve();
      },
    });
    const error = new Error('Livreur Awa Mbarga (+237690123456) à 4.0510,9.7678, code 4821');
    expect(
      await reporter.capture(error, { tags: { route: 'POST /v1/orders?phone=690123456' } }),
    ).toBe(true);
    expect(sent).toHaveLength(1);
    const [, header, payload] = sent[0]!.body.split('\n');
    expect(JSON.parse(header!)).toEqual({ type: 'event' });
    const event = JSON.parse(payload!);
    expect(event.exception.values[0].value).toBe(
      'Livreur Awa Mbarga ([numéro]) à [position],[position], code [nombre]',
    );
    expect(event.tags).toEqual({ service: 'api', route: 'POST /v1/orders?[…]' });
    expect(Object.keys(event).sort()).toEqual(
      [
        'environment',
        'event_id',
        'exception',
        'level',
        'platform',
        'release',
        'tags',
        'timestamp',
      ].sort(),
    );
    expect(sent[0]!.body).not.toMatch(/690123456|4\.0510|4821/);
    expect(sent[0]!.headers['X-Sentry-Auth']).toContain('sentry_key=abc123');
  });

  it('coupe les messages des erreurs de base de données à la première ligne', () => {
    const error = new Error(
      'Invalid `prisma.user.create()` invocation:\n{ data: { name: "Awa Mbarga" } }',
    );
    error.name = 'PrismaClientKnownRequestError';
    Object.assign(error, { code: 'P2002' });
    const event = new ErrorReporter({ dsn: DSN, service: 'api', environment: 'test' }).build(error);
    expect(event.exception.values[0]!.value).toBe(
      'P2002 Invalid `prisma.user.create()` invocation:',
    );
  });

  it('n’envoie pas deux fois la même erreur dans la minute, ni sans adresse', async () => {
    let count = 0;
    const send = () => {
      count += 1;
      return Promise.resolve();
    };
    const reporter = new ErrorReporter({ dsn: DSN, service: 'api', environment: 'test', send });
    const error = new Error('Panne');
    await reporter.capture(error);
    await reporter.capture(error);
    expect(count).toBe(1);
    const off = new ErrorReporter({ dsn: undefined, service: 'api', environment: 'test', send });
    expect(off.enabled).toBe(false);
    expect(await off.capture(error)).toBe(false);
    expect(count).toBe(1);
  });

  it('ne lève jamais d’exception si l’envoi échoue', async () => {
    const reporter = new ErrorReporter({
      dsn: DSN,
      service: 'api',
      environment: 'test',
      send: () => Promise.reject(new Error('réseau')),
    });
    expect(await reporter.capture(new Error('x'))).toBe(false);
  });
});
