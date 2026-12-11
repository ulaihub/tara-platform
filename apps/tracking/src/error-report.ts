/**
 * Remontée des plantages vers Sentry (L7), sans la bibliothèque de Sentry : un seul envoi
 * HTTP au format « envelope ». Ce fichier est recopié tel quel dans la page de suivi et le
 * back-office (un test vérifie que les copies sont identiques) : il ne dépend de rien.
 *
 * Aucune donnée personnelle ne part : seuls le type de l'erreur, son message nettoyé et la
 * pile d'appels (fichier, fonction, ligne) sont envoyés. Ni utilisateur, ni requête, ni
 * en-têtes, ni corps, ni adresse IP. Le message est nettoyé par `scrub` : numéros de
 * téléphone, adresses électroniques, positions, jetons, liens secrets et nombres de
 * 4 chiffres ou plus (codes, montants) sont remplacés.
 */

export interface ErrorReporterOptions {
  /** Adresse fournie par Sentry (« DSN »). Vide : rien n'est envoyé. */
  dsn: string | undefined;
  /** api, tracking, backoffice. */
  service: string;
  environment: string;
  release?: string;
  /** Envoi HTTP (remplaçable dans les tests). */
  send?: (
    url: string,
    init: { method: string; headers: Record<string, string>; body: string },
  ) => Promise<unknown>;
}

export interface ReportedFrame {
  filename: string;
  function?: string;
  lineno?: number;
  colno?: number;
}

export interface ReportedEvent {
  event_id: string;
  timestamp: number;
  platform: string;
  level: 'error' | 'fatal' | 'warning';
  environment: string;
  release?: string;
  server_name?: string;
  tags: Record<string, string>;
  exception: {
    values: { type: string; value: string; stacktrace?: { frames: ReportedFrame[] } }[];
  };
}

const SCRUB_RULES: [RegExp, string][] = [
  // Jetons et liens secrets d'abord (ils peuvent contenir des chiffres).
  [/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[jeton]'],
  [/(Bearer\s+)[\w.~+/=-]+/gi, '$1[jeton]'],
  [/(\/public\/(?:tracking|location-links)\/)[A-Za-z0-9_-]+/g, '$1[jeton]'],
  [/(\/(?:t|l)\/)[A-Za-z0-9_-]{16,}/g, '$1[jeton]'],
  // Paramètres d'adresse (?a=b) : peuvent porter un numéro, un nom, un code.
  [/\?[\w.-]+=[^\s"'<>]*/g, '?[…]'],
  [/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[courriel]'],
  // Numéros de téléphone : +237…, 00237…, 6XXXXXXXX, avec ou sans séparateurs.
  [/(?:\+|00)?(?:237[\s.-]?)?6(?:[\s.-]?\d){8}/g, '[numéro]'],
  [/\+\d[\d\s.-]{7,}\d/g, '[numéro]'],
  // Positions (latitude, longitude) : nombres à 4 décimales ou plus.
  [/-?\d{1,3}\.\d{4,}/g, '[position]'],
  // Codes, montants, identifiants numériques.
  [/(?<![A-Za-z])\d{4,}/g, '[nombre]'],
];

export function scrub(text: string): string {
  return SCRUB_RULES.reduce(
    (out, [pattern, replacement]) => out.replace(pattern, replacement),
    text,
  ).slice(0, 500);
}

/** Lit « https://clé@hôte/123 » ; null si l'adresse n'est pas reconnue. */
export function parseDsn(dsn: string | undefined): { url: string; key: string } | null {
  if (!dsn) return null;
  const match = /^(https?):\/\/([^@/]+)@([^/]+)\/(?:(.*)\/)?(\d+)\s*$/.exec(dsn.trim());
  if (!match) return null;
  const [, scheme, key, host, path, project] = match;
  return {
    url: `${scheme}://${host}/${path ? `${path}/` : ''}api/${project}/envelope/`,
    key: key ?? '',
  };
}

/** Pile d'appels V8 (Node, Chrome) : « at fonction (fichier:ligne:colonne) ». */
export function parseStack(stack: string | undefined): ReportedFrame[] {
  if (!stack) return [];
  const frames: ReportedFrame[] = [];
  for (const line of stack.split('\n').slice(1, 40)) {
    const match = /^\s*at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?\s*$/.exec(line);
    if (!match) continue;
    const [, fn, file, lineno, colno] = match;
    frames.push({
      filename: scrub((file ?? '').replace(/^.*\/(apps|packages|node_modules)\//, '$1/')),
      ...(fn ? { function: fn.slice(0, 120) } : {}),
      lineno: Number(lineno),
      colno: Number(colno),
    });
  }
  // Sentry attend l'appel le plus ancien en premier.
  return frames.reverse();
}

function eventId(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function describe(error: unknown): { type: string; message: string; stack?: string } {
  if (error instanceof Error) {
    // Erreurs de base de données : le message peut citer les valeurs de la requête.
    const firstLine = error.name.startsWith('PrismaClient')
      ? (error.message.split('\n')[0] ?? '')
      : error.message;
    const code = (error as { code?: unknown }).code;
    return {
      type: error.name || 'Error',
      message:
        typeof code === 'string' && error.name.startsWith('Prisma')
          ? `${code} ${firstLine}`
          : firstLine,
      ...(error.stack ? { stack: error.stack } : {}),
    };
  }
  return { type: 'Error', message: typeof error === 'string' ? error : 'Erreur sans détail' };
}

export class ErrorReporter {
  private readonly target: { url: string; key: string } | null;
  private readonly recent = new Map<string, number>();

  constructor(private readonly options: ErrorReporterOptions) {
    this.target = parseDsn(options.dsn);
  }

  get enabled(): boolean {
    return this.target !== null;
  }

  /** Construit l'évènement envoyé (exposé pour les tests : rien de personnel dedans). */
  build(
    error: unknown,
    extra: { level?: ReportedEvent['level']; tags?: Record<string, string> } = {},
  ): ReportedEvent {
    const { type, message, stack } = describe(error);
    const frames = parseStack(stack);
    const tags: Record<string, string> = { service: this.options.service };
    for (const [key, value] of Object.entries(extra.tags ?? {}))
      tags[key] = scrub(value).slice(0, 200);
    return {
      event_id: eventId(),
      timestamp: Date.now() / 1000,
      platform: 'javascript',
      level: extra.level ?? 'error',
      environment: this.options.environment,
      ...(this.options.release ? { release: this.options.release } : {}),
      tags,
      exception: {
        values: [
          {
            type: scrub(type).slice(0, 100),
            value: scrub(message),
            ...(frames.length ? { stacktrace: { frames } } : {}),
          },
        ],
      },
    };
  }

  /**
   * Envoie l'erreur ; ne lève jamais d'exception. Une même erreur (même type, même message,
   * même endroit) part au plus une fois par minute, pour ne pas épuiser l'offre gratuite.
   */
  async capture(
    error: unknown,
    extra: { level?: ReportedEvent['level']; tags?: Record<string, string> } = {},
  ): Promise<boolean> {
    if (!this.target) return false;
    try {
      const event = this.build(error, extra);
      const first = event.exception.values[0];
      const top = first?.stacktrace?.frames.at(-1);
      const fingerprint = `${first?.type}|${first?.value}|${top?.filename}:${top?.lineno}`;
      const now = Date.now();
      if ((this.recent.get(fingerprint) ?? 0) > now - 60_000) return false;
      this.recent.set(fingerprint, now);
      if (this.recent.size > 500) this.recent.clear();
      const body = [
        JSON.stringify({ event_id: event.event_id, sent_at: new Date(now).toISOString() }),
        JSON.stringify({ type: 'event' }),
        JSON.stringify(event),
      ].join('\n');
      const send = this.options.send ?? ((url, init) => fetch(url, init));
      await send(this.target.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-sentry-envelope',
          'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${this.target.key}, sentry_client=tara/1.0`,
        },
        body,
      });
      return true;
    } catch {
      return false;
    }
  }
}
