import { serve } from '@hono/node-server';
import { getConnInfo } from '@hono/node-server/conninfo';
import { httpAgencyPortalApi } from './agency-api.js';
import { httpApi } from './api.js';
import { createApp, forwardedClientIp } from './app.js';
import { ErrorReporter } from './error-report.js';

const port = Number(process.env['PORT'] ?? 3001);
const apiUrl = process.env['API_URL'] ?? 'http://localhost:3000';
/** Derrière un relais (hébergeur), l'adresse du visiteur arrive dans X-Forwarded-For. */
const behindProxy = process.env['TRUST_PROXY'] === 'true';

/** Remontée des plantages (L7) : même adresse Sentry que l'API, vide = rien n'est envoyé. */
const reporter = new ErrorReporter({
  dsn: process.env['SENTRY_DSN'],
  service: 'tracking',
  environment: process.env['NODE_ENV'] ?? 'development',
  ...(process.env['APP_RELEASE'] ? { release: process.env['APP_RELEASE'] } : {}),
});
process.on('unhandledRejection', (reason) => {
  process.stderr.write(`Promesse rejetée sans traitement : ${String(reason)}\n`);
  void reporter.capture(reason, { tags: { origin: 'unhandledRejection' } });
});

const app = createApp({
  reporter,
  api: httpApi(apiUrl),
  agencyPortal: httpAgencyPortalApi(apiUrl),
  clientIp: (c) =>
    behindProxy
      ? forwardedClientIp(c.req.header('x-forwarded-for'))
      : getConnInfo(c).remote.address,
});

serve({ fetch: app.fetch, port }, (info) => {
  process.stdout.write(`Page de suivi sur http://localhost:${info.port} (API : ${apiUrl})\n`);
});
