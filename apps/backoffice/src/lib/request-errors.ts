import { ErrorReporter } from './error-report';

/** Remontée des plantages du back-office (L7) : même adresse Sentry que l'API, vide = rien. */
export const reporter = new ErrorReporter({
  dsn: process.env['SENTRY_DSN'],
  service: 'backoffice',
  environment: process.env['NODE_ENV'] ?? 'development',
  ...(process.env['APP_RELEASE'] ? { release: process.env['APP_RELEASE'] } : {}),
});

/**
 * Plantage côté serveur : seul le fichier de la page (« /app/riders/[id] ») part, jamais
 * l'adresse réelle, les en-têtes (cookie de session) ni le contenu de la page.
 */
export async function reportRequestError(
  error: unknown,
  request: { method: string },
  context: { routePath: string; routeType: string },
  target: Pick<ErrorReporter, 'capture'> = reporter,
): Promise<void> {
  await target.capture(error, {
    tags: { route: `${request.method} ${context.routePath}`, kind: context.routeType },
  });
}
