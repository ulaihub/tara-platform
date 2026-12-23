import type { FC } from 'hono/jsx';
import type { OrderStatus, PublicTracking } from '../api.js';
import { dayOf, formatAmount, formatClock, vehicleLine } from '../format.js';
import type { Locale, Strings } from '../i18n.js';
import { routeStep } from './city.js';
import { Icon } from './icons.js';

/** Réponse au formulaire de disponibilité, affichée après la redirection. */
export type Flash = 'yes' | 'no' | 'already' | null;

/** Issue de « Je n'ai pas reçu le code », affichée après la redirection. */
export type CodeFlash = 'sent' | 'soon' | 'limit' | 'closed' | null;

type Props = {
  data: PublicTracking;
  t: Strings;
  locale: Locale;
  now: Date;
  actionHref: string;
  flash: Flash;
  /** Formulaire « Je n'ai pas reçu le code ». */
  codeHref: string;
  codeFlash: CodeFlash;
};

const FINAL: readonly OrderStatus[] = [
  'DELIVERED',
  'RETURNED',
  'CANCELLED',
  'HELD_AT_OFFICE',
  'UNCLAIMED',
];
const COMING: readonly OrderStatus[] = ['PICKED_UP', 'IN_DELIVERY'];

const reached = (data: PublicTracking, status: OrderStatus) =>
  data.timeline.find((step) => step.status === status)?.at ?? null;

/** Étapes où le destinataire et le livreur peuvent s'appeler gratuitement (A2). */
const CALL_OPEN: readonly OrderStatus[] = [
  'ASSIGNED',
  'PICKED_UP',
  'IN_DELIVERY',
  'DELIVERY_FAILED',
];

export const canCall = (data: PublicTracking): boolean =>
  data.rider !== null && CALL_OPEN.includes(data.status);

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

/**
 * Écran d'appel gratuit (A2), caché jusqu'à un appel : reprend les maquettes d'appel des
 * apps (halo, initiales, badge « Appel gratuit Tara »). Le script `CALL_SCRIPT` l'anime.
 * « Appel normal » reste toujours possible en dessous.
 */
const CallScreen: FC<{ data: PublicTracking; t: Strings; phone: string | null }> = ({
  data,
  t,
  phone,
}) => {
  const name = data.rider?.name ?? '';
  return (
    <section
      id="appel"
      class="call-screen"
      role="dialog"
      aria-modal="true"
      aria-labelledby="appel-nom"
      hidden
      data-ringing={t.callRinging}
      data-incoming={t.callIncoming}
      data-connecting={t.callConnecting}
      data-noanswer={t.callNoAnswer}
      data-cut={t.callCut}
      data-mic={t.callMicDenied}
    >
      <div class="call-glow" aria-hidden="true" />
      <div class="call-head">
        <div class="call-avatar" aria-hidden="true">
          <span class="ring r1" />
          <span class="ring r2" />
          <span class="ring r3" />
          <span class="face">{initials(name)}</span>
        </div>
        <h2 id="appel-nom" class="call-name">
          {name}
        </h2>
        <p class="call-sub">{t.callYourRider(data.reference)}</p>
        <p class="call-badge">
          <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0" />
            <circle cx="12" cy="19.5" r="1" />
          </svg>
          {t.callBadge}
        </p>
        <p class="call-state" id="appel-etat" aria-live="polite" />
      </div>
      <div class="call-buttons" data-for="incoming">
        <button type="button" class="call-btn red" id="appel-refuser">
          <span class="disc">
            <Icon name="phone" size={30} />
          </span>
          {t.callDecline}
        </button>
        <button type="button" class="call-btn green" id="appel-decrocher">
          <span class="disc">
            <Icon name="phone" size={30} />
          </span>
          {t.callAnswer}
        </button>
      </div>
      <div class="call-buttons" data-for="talk">
        <button type="button" class="call-btn glassy" id="appel-micro" aria-pressed="false">
          <span class="disc">
            <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="9" y="2" width="6" height="12" rx="3" />
              <path d="M5 11a7 7 0 0 0 14 0M12 18v4" />
            </svg>
          </span>
          {t.callMute}
        </button>
        <button type="button" class="call-btn red" id="appel-raccrocher">
          <span class="disc">
            <Icon name="phone" size={28} />
          </span>
          {t.callHangUp}
        </button>
      </div>
      <div class="call-buttons" data-for="over">
        <button type="button" class="btn glass" id="appel-fermer">
          {t.callClose}
        </button>
      </div>
      {phone ? (
        <p class="call-normal">
          {t.callSoundCut} <a href={`tel:${phone}`}>{t.callNormalLink}</a>
        </p>
      ) : null}
      <audio id="appel-son" autoplay />
    </section>
  );
};

/** Cran de la moto sur le trajet de la carte (null : pas de livreur en route). */
export function riderStep(data: PublicTracking): number | null {
  if (data.status === 'ASSIGNED') return 0;
  if (!COMING.includes(data.status)) return null;
  return routeStep(data.eta?.progress ?? (data.status === 'PICKED_UP' ? 0.1 : 0.5));
}

/**
 * Feuille de la maquette Web-Suivi : colis de qui, titre et minutes restantes, barre
 * d'étapes, rappel du code, somme à payer, adresse, réponse, puis « Appeler » et « Mon point ».
 * Le code de livraison n'est jamais affiché ici : il arrive par SMS.
 */
export const TrackingPage: FC<Props> = (props) => {
  const { data, t } = props;
  const settled = FINAL.includes(data.status);
  const failedHere =
    data.status === 'DELIVERY_FAILED' &&
    data.failureDecision !== 'RETURN' &&
    data.failureDecision !== 'OFFICE';
  const phone = data.rider && !settled ? data.rider.phone : null;
  const callable = canCall(data);
  return (
    <>
      <Lead {...props} />
      {data.deliveryCode ? (
        <DeliveryCode {...props} code={data.deliveryCode} />
      ) : COMING.includes(data.status) || failedHere ? (
        <p class="card note-card" role="note">
          {t.codeHint}
        </p>
      ) : null}
      {settled ? null : <Payment data={data} t={t} />}
      <section class="card row" id="point" aria-label={t.address}>
        <span class="tile">
          <Icon name="pin" />
        </span>
        <div class="grow">
          <p class="label">{t.address}</p>
          <p class="name">
            {[data.dropoffNeighborhood, data.dropoffLandmark].filter(Boolean).join(' · ')}
          </p>
        </div>
      </section>
      <Contact data={data} t={t} />
      <Availability {...props} />
      {settled ? null : (
        <>
          <div class={callable || phone ? 'actions' : 'actions one'}>
            {callable && data.rider ? (
              <button
                type="button"
                class="btn call"
                id="appel-gratuit"
                aria-label={t.freeCallLabel(data.rider.name)}
              >
                <Icon name="phone" size={18} />
                {t.freeCall}
              </button>
            ) : phone && data.rider ? (
              <a class="btn call" href={`tel:${phone}`} aria-label={t.callLabel(data.rider.name)}>
                <Icon name="phone" size={18} />
                {t.callName(firstName(data.rider.name))}
              </a>
            ) : null}
            <a class="btn glass" href="#point">
              <Icon name="pin" size={18} />
              {t.myPoint}
            </a>
          </div>
          {callable && phone && data.rider ? (
            <p class="normal-call">
              <a href={`tel:${phone}`}>{t.normalCall(firstName(data.rider.name))}</a>
            </p>
          ) : null}
        </>
      )}
      {callable && data.rider ? <CallScreen data={data} t={t} phone={phone} /> : null}
    </>
  );
};

/**
 * Code de livraison : jamais montré (le lien peut circuler), seulement où et quand il est
 * parti ; « Je n'ai pas reçu le code » en renvoie un nouveau au même numéro.
 */
const DeliveryCode: FC<Props & { code: NonNullable<PublicTracking['deliveryCode']> }> = ({
  t,
  code,
  codeHref,
  codeFlash,
}) => (
  <section class="card code-card" id="code" aria-labelledby="code-title">
    <div class="row">
      <span class="tile">
        <Icon name="lock" />
      </span>
      <div class="grow">
        <h2 id="code-title" class="name">
          {t.codeTitle}
        </h2>
        <p class="small">{t.codeSent(code.phone, formatClock(code.sentAt))}</p>
      </div>
    </div>
    <p class="small">{t.codeHint}</p>
    {codeFlash ? (
      <p class={`note${codeFlash === 'sent' ? ' ok' : ''}`} role="status">
        {t.codeFlash[codeFlash]}
      </p>
    ) : null}
    {code.resendsLeft > 0 && codeFlash !== 'limit' ? (
      <form method="post" action={codeHref}>
        <button type="submit" class="btn glass block">
          {t.codeResend}
        </button>
        <p class="small center">{t.codeResendsLeft(String(code.resendsLeft))}</p>
      </form>
    ) : null}
  </section>
);

/** Qui appeler en cas de problème : l'agence du livreur, sinon le support Tara. */
const Contact: FC<{ data: PublicTracking; t: Strings }> = ({ data, t }) => {
  const { contact } = data;
  if (!contact) return null;
  const byAgency = contact.who === 'AGENCY';
  return (
    <section class="card code-card" id="contact" aria-labelledby="contact-title">
      <div class="row">
        <span class="tile">
          <Icon name="phone" />
        </span>
        <div class="grow">
          <h2 id="contact-title" class="name">
            {contact.agency ? t.contactAgency(contact.agency) : t.contactTitle}
          </h2>
          <p class="small">
            {byAgency
              ? t.contactAgencyBody
              : contact.agency
                ? t.contactTaraAgencyBody
                : t.contactTaraBody}
          </p>
        </div>
      </div>
      <a class="btn glass block" href={`tel:${contact.phone}`}>
        {byAgency ? t.contactCallAgency : t.contactCallTara}
      </a>
    </section>
  );
};

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

/** Colis de qui, titre et minutes, détail, livreur, barre des étapes. */
const Lead: FC<Props> = ({ data, t, now, locale }) => {
  const scheduled =
    data.scheduledFor &&
    ['CREATED', 'SEARCHING_RIDER'].includes(data.status) &&
    new Date(data.scheduledFor) > now
      ? data.scheduledFor
      : null;
  const eta = data.eta;
  const title = scheduled
    ? t.scheduledFor(when(t, scheduled, now))
    : data.status === 'DELIVERY_FAILED' && data.failureDecision === 'RETRY'
      ? t.retrying
      : data.status === 'DELIVERY_FAILED' && data.failureDecision === 'RETURN'
        ? t.returning
        : data.status === 'DELIVERY_FAILED' && data.failureDecision === 'OFFICE'
          ? t.toOffice
          : data.status === 'IN_DELIVERY' && data.rider
            ? t.riderComing(data.rider.name)
            : t.status[data.status];
  const sub = eta ? null : subtitle(data, t, Boolean(scheduled));
  const rider = data.rider && !FINAL.includes(data.status) ? data.rider : null;
  return (
    <section class="lead" aria-live="polite">
      <p class="kicker">{data.senderName ? t.parcelOf(data.senderName) : t.yourParcel}</p>
      <div class="headline">
        <h1>{title}</h1>
        {eta ? <span class="chip">{t.minutes(Math.max(1, Math.round(eta.minutes)))}</span> : null}
      </div>
      {sub ? <p class="sub">{sub}</p> : null}
      {rider ? (
        <p class="small">{vehicleLine(rider, t.vehicle[rider.vehicleType], locale)}</p>
      ) : null}
      {data.status === 'CANCELLED' ? null : <Progress data={data} t={t} />}
    </section>
  );
};

function when(t: Strings, iso: string, now: Date): string {
  const day = dayOf(iso, now);
  const label = day === 'today' ? t.today : day === 'tomorrow' ? t.tomorrow : t.on(day);
  return t.at(label, formatClock(iso));
}

function subtitle(data: PublicTracking, t: Strings, scheduled: boolean): string | null {
  if (scheduled) return null;
  switch (data.status) {
    case 'CREATED':
    case 'SEARCHING_RIDER':
      return t.searchingBody;
    case 'ASSIGNED':
      return t.assignedBody;
    case 'PICKED_UP':
    case 'IN_DELIVERY':
      return t.etaPending;
    case 'DELIVERY_FAILED':
      return data.failureDecision ? null : t.failedBody;
    case 'DELIVERED': {
      const at = reached(data, 'DELIVERED');
      return at ? t.deliveredAt(formatClock(at)) : null;
    }
    case 'RETURNED':
      return t.returnedBody;
    case 'HELD_AT_OFFICE':
    case 'UNCLAIMED':
      return t.officeBody;
    case 'CANCELLED':
      return t.cancelledBody;
  }
}

/** Barre des étapes : Commande, Livreur, Récupéré, Livré (ou Échec, ou Rendu). */
const Progress: FC<{ data: PublicTracking; t: Strings }> = ({ data, t }) => {
  const failed = data.status === 'DELIVERY_FAILED';
  const k = STEP_OF[data.status];
  const labels = [
    t.steps[0],
    t.steps[1],
    t.steps[2],
    failed
      ? t.stepFailed
      : data.status === 'RETURNED'
        ? t.stepReturned
        : data.status === 'HELD_AT_OFFICE' || data.status === 'UNCLAIMED'
          ? t.stepOffice
          : t.steps[3],
  ];
  return (
    <div class={failed ? 'progress fail' : 'progress'}>
      <span class="rail">
        <span class={`flow k${k}`} />
      </span>
      <ol>
        {labels.map((label, i) => (
          <li class={i <= k ? 'on' : ''} aria-current={i === k ? 'step' : undefined}>
            {label}
          </li>
        ))}
      </ol>
    </div>
  );
};

const STEP_OF: Record<OrderStatus, number> = {
  CREATED: 0,
  SEARCHING_RIDER: 0,
  ASSIGNED: 1,
  PICKED_UP: 2,
  IN_DELIVERY: 2,
  DELIVERY_FAILED: 3,
  DELIVERED: 3,
  RETURNED: 3,
  CANCELLED: 0,
  HELD_AT_OFFICE: 3,
  UNCLAIMED: 3,
};

/** Somme à payer à la porte, et demande Mobile Money envoyée par le livreur. */
const Payment: FC<{ data: PublicTracking; t: Strings }> = ({ data, t }) => {
  const { due } = data;
  if (due.total === 0) {
    return (
      <section class="card row">
        <span class="tile">
          <Icon name="cash" />
        </span>
        <p class="grow sub">{t.nothingToPay}</p>
      </section>
    );
  }
  return (
    <section class="card pay" aria-label={t.toPay}>
      <div class="row">
        <div class="grow">
          <p class="name">{t.toPay}</p>
          <p class="small">{t.payShort}</p>
        </div>
        <img class="op" src="/static/orange-money.png" alt="Orange Money" width="26" height="26" />
        <img class="op" src="/static/mtn-momo.png" alt="MTN MoMo" width="26" height="26" />
        <b class="amount">{formatAmount(due.total)}</b>
      </div>
      {due.cod > 0 && due.fee > 0 ? (
        <div class="split">
          <div class="line">
            <span>{t.parcel}</span>
            <span>{formatAmount(due.cod)}</span>
          </div>
          <div class="line">
            <span>{t.delivery}</span>
            <span>{formatAmount(due.fee)}</span>
          </div>
        </div>
      ) : null}
      {data.mobileMoneyFee > 0 ? (
        <p class="small fee">{t.mobileMoneyFee(formatAmount(data.mobileMoneyFee))}</p>
      ) : null}
      {data.paymentPending ? (
        <p class="note" role="status">
          {t.paymentPending(formatAmount(data.paymentPending.amount))}
        </p>
      ) : data.paymentFailed ? (
        <p class="note error" role="status">
          {data.paymentFailed.failureCode === 'INSUFFICIENT_FUNDS'
            ? t.paymentInsufficientFunds
            : data.paymentFailed.failureCode === 'OPERATOR_REFUSED'
              ? t.paymentOperatorRefused
              : t.paymentFailed}
        </p>
      ) : null}
    </section>
  );
};

/** « Serez-vous là ? » avant l'enlèvement (C5) ; ensuite, le merci. */
const Availability: FC<Props> = ({ data, t, actionHref, flash }) => {
  if (flash === 'already') return <p class="note">{t.alreadyAnswered}</p>;
  if (
    flash === 'yes' ||
    flash === 'no' ||
    (data.recipientConfirmedAt && !FINAL.includes(data.status))
  ) {
    const available = flash ? flash === 'yes' : data.recipientAvailable !== false;
    return (
      <p class="note ok" role="status">
        {available ? t.thanksAvailable : t.thanksUnavailable}
      </p>
    );
  }
  if (!data.canRespond) return null;
  return (
    <section class="card">
      <form method="post" action={actionHref}>
        <h2>{t.available}</h2>
        <textarea
          name="note"
          maxlength={300}
          placeholder={t.notePlaceholder}
          aria-label={t.notePlaceholder}
        />
        <div class="choices">
          <button class="btn primary block" name="available" value="yes">
            {t.yes}
          </button>
          <button class="btn ghost block" name="available" value="no">
            {t.no}
          </button>
        </div>
      </form>
    </section>
  );
};
