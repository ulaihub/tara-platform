import type { Child, FC } from 'hono/jsx';
import type {
  AccountLine,
  AgencyAccount,
  AgencyActivity,
  AgencyDocumentType,
  AgencyRider,
  AgencyRiderState,
  PortalAgency,
} from '../agency-api.js';
import { vehicleLine } from '../format.js';

/**
 * Page « Devenir agence partenaire » (H11-1b), en français : le responsable confirme son
 * numéro par un code SMS, inscrit son agence et dépose ses pièces ; l'équipe Tara les vérifie.
 * Formulaires classiques, aucun script.
 */

/** Pièces dont on demande la date de fin (rappel avant expiration). */
const EXPIRING = new Set<AgencyDocumentType>(['MANAGER_ID', 'TAX_COMPLIANCE', 'BUSINESS_LICENSE']);

/** Libellés courts des pièces au choix (« ACF ou patente »). */
const LABELS: Record<AgencyDocumentType, string> = {
  MANAGER_ID: 'CNI du gérant',
  LOCATION_PLAN: 'Plan de localisation signé',
  PARTNERSHIP_CONTRACT: 'Contrat de partenariat Tara signé',
  RIDER_LIST: 'Liste des livreurs (1 ou 2)',
  RCCM: 'RCCM',
  NIU: 'NIU',
  TAX_COMPLIANCE: 'Attestation de conformité fiscale (ACF)',
  BUSINESS_LICENSE: 'Patente (ou patente exonérée)',
  OFFICE_PROOF: 'Justificatif du siège ou du bureau',
  BANK_DETAILS: 'RIB de l’entreprise',
  MERCHANT_MOBILE_MONEY: 'Compte Mobile Money marchand',
};

const STATUS: Record<NonNullable<PortalAgency['agency']>['status'], string> = {
  PENDING: 'En attente de vérification',
  STARTER: 'Démarrage encadré (niveau 1)',
  VERIFIED: 'Agence vérifiée (niveau 2)',
  SUSPENDED: 'Suspendue',
};

const DOC_STATUS = {
  PENDING: 'En cours de vérification',
  APPROVED: 'Validée',
  REJECTED: 'Refusée',
  EXPIRED: 'Expirée',
} as const;

/** Où en est le livreur, et la couleur de son étiquette. */
const RIDER_STATE: Record<AgencyRiderState, { label: string; tag: string }> = {
  TO_CONFIRM: { label: 'À reconnaître', tag: 'pending' },
  WAITING_TARA: { label: 'Reconnu · Tara vérifie', tag: 'waiting' },
  ACTIVE: { label: 'Validé', tag: 'approved' },
  SUSPENDED: { label: 'Suspendu', tag: 'rejected' },
  REJECTED: { label: 'Refusé par Tara', tag: 'rejected' },
};

const VEHICLE: Record<AgencyRider['vehicleType'], string> = {
  MOTORBIKE: 'Moto',
  TRICYCLE: 'Tricycle',
  CAR: 'Voiture',
  VAN: 'Camionnette',
};

const initials = (name: string | null): string =>
  (name ?? '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join('') || '?';

const Alert: FC<{ error?: string | null; ok?: string | null }> = ({ error, ok }) =>
  error ? (
    <p class="note error" role="alert">
      {error}
    </p>
  ) : ok ? (
    <p class="note ok" role="status">
      {ok}
    </p>
  ) : null;

/** Étape 1 : numéro du responsable. */
export const AgencyPhoneStep: FC<{ error?: string | null; phone?: string }> = ({
  error,
  phone,
}) => (
  <div class="agency">
    <h1>Devenir agence partenaire</h1>
    <p class="small">
      Votre agence de livraison utilise Tara pour recevoir des courses. Commencez par votre numéro :
      vous recevrez un code par SMS. Revenez ici à tout moment avec ce même numéro pour suivre vos
      pièces.
    </p>
    <Alert error={error} />
    <form method="post" action="/agence/code" class="card">
      <label class="field" for="phone">
        Téléphone du responsable de l’agence
      </label>
      <input
        id="phone"
        name="phone"
        type="tel"
        inputmode="tel"
        autocomplete="tel"
        required
        maxlength={20}
        placeholder="6XX XX XX XX"
        value={phone ?? ''}
      />
      <button type="submit" class="btn primary block big gap">
        Recevoir le code par SMS
      </button>
    </form>
  </div>
);

/** Étape 2 : code reçu par SMS. */
export const AgencyCodeStep: FC<{ error?: string | null; phone: string }> = ({ error, phone }) => (
  <div class="agency">
    <h1>Code reçu par SMS</h1>
    <p class="small">Tapez le code à 6 chiffres envoyé au {phone}.</p>
    <Alert error={error} />
    <form method="post" action="/agence/session" class="card">
      <label class="field" for="code">
        Code à 6 chiffres
      </label>
      <input
        id="code"
        name="code"
        type="text"
        inputmode="numeric"
        autocomplete="one-time-code"
        pattern="[0-9]{6}"
        maxlength={6}
        required
      />
      <button type="submit" class="btn primary block big gap">
        Continuer
      </button>
    </form>
    <p class="small center">
      <a href="/agence">Changer de numéro ou recevoir un nouveau code</a>
    </p>
  </div>
);

export interface RegisterValues {
  name: string;
  managerName: string;
  address: string;
  rccm: string;
  niu: string;
}

/** Étape 3 : fiche de l'agence et information sur les données (case à cocher). */
export const AgencyRegisterStep: FC<{
  phone: string;
  values: RegisterValues;
  error?: string | null;
}> = ({ phone, values, error }) => (
  <div class="agency">
    <h1>Votre agence</h1>
    <p class="small">Numéro confirmé : {phone}. Il recevra les messages de Tara.</p>
    <Alert error={error} />
    <form method="post" action="/agence/inscription" class="card">
      <label class="field" for="name">
        Nom de l’agence
      </label>
      <input id="name" name="name" type="text" required maxlength={80} value={values.name} />
      <label class="field" for="managerName">
        Nom du responsable
      </label>
      <input
        id="managerName"
        name="managerName"
        type="text"
        required
        maxlength={80}
        autocomplete="name"
        value={values.managerName}
      />
      <label class="field" for="address">
        Adresse ou quartier du bureau
      </label>
      <input
        id="address"
        name="address"
        type="text"
        required
        maxlength={160}
        placeholder="Ex. : Bépanda, face pharmacie"
        value={values.address}
      />
      <label class="field" for="rccm">
        RCCM <span class="soft">(si vous l’avez déjà)</span>
      </label>
      <input id="rccm" name="rccm" type="text" maxlength={40} value={values.rccm} />
      <label class="field" for="niu">
        NIU <span class="soft">(si vous l’avez déjà)</span>
      </label>
      <input id="niu" name="niu" type="text" maxlength={40} value={values.niu} />

      <div class="note notice">
        <b>Vos données.</b> Tara (rattachée à l’écosystème Ulaï, exploitée à titre provisoire par
        Harissone à Douala, Bali — tél. : 640-1140-64, dans l’attente de la SARLU) garde les
        informations et les pièces de votre agence pour vérifier qu’elle peut travailler avec Tara,
        et pour la durée du partenariat puis le temps exigé par la loi. Les pièces sont chiffrées ;
        seule l’équipe Tara chargée de la vérification les ouvre, et chaque ouverture est
        enregistrée. Vous pouvez demander à les voir, les corriger ou les supprimer auprès de Tara
        (loi n° 2024/017).
      </div>
      <label class="check">
        <input type="checkbox" name="acceptedNotice" value="yes" required />
        <span>J’ai lu cette information.</span>
      </label>
      <button type="submit" class="btn primary block big gap">
        Inscrire mon agence
      </button>
    </form>
  </div>
);

/** Dépôt d'une pièce pour une exigence (au choix si plusieurs types). */
const UploadForm: FC<{ types: AgencyDocumentType[]; id: string }> = ({ types, id }) => (
  <form method="post" action="/agence/pieces" enctype="multipart/form-data" class="upload">
    {types.length === 1 ? (
      <input type="hidden" name="type" value={types[0]} />
    ) : (
      <>
        <label class="field" for={`type-${id}`}>
          Pièce
        </label>
        <select id={`type-${id}`} name="type" required>
          {types.map((type) => (
            <option value={type}>{LABELS[type]}</option>
          ))}
        </select>
      </>
    )}
    <label class="field" for={`file-${id}`}>
      Photo nette ou PDF (5 Mo au plus)
    </label>
    <input
      id={`file-${id}`}
      name="file"
      type="file"
      required
      accept="image/jpeg,image/png,image/webp,application/pdf"
    />
    {types.some((type) => EXPIRING.has(type)) ? (
      <>
        <label class="field" for={`exp-${id}`}>
          Date de fin de validité <span class="soft">(si elle est écrite)</span>
        </label>
        <input id={`exp-${id}`} name="expiresOn" type="date" />
      </>
    ) : null}
    <button type="submit" class="btn ghost block gap">
      Envoyer
    </button>
  </form>
);

function shortDate(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Africa/Douala',
  }).format(new Date(iso));
}

const fcfa = (amount: number): string =>
  `${new Intl.NumberFormat('fr-FR').format(amount).replace(/\u202f|\u00a0/g, ' ')} F`;

function shortDateTime(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Africa/Douala',
  }).format(new Date(iso));
}

const PinInput: FC<{ id: string; name?: string; label: string }> = ({ id, name, label }) => (
  <>
    <label class="field" for={id}>
      {label}
    </label>
    <input
      id={id}
      name={name ?? 'pin'}
      type="password"
      inputmode="numeric"
      autocomplete="off"
      pattern="[0-9]{4}"
      maxlength={4}
      required
    />
  </>
);

const OperatorSelect: FC<{ id: string; value?: string | null }> = ({ id, value }) => (
  <>
    <label class="field" for={id}>
      Opérateur
    </label>
    <select id={id} name="operator" required>
      <option value="MTN" selected={value !== 'ORANGE'}>
        MTN Mobile Money
      </option>
      <option value="ORANGE" selected={value === 'ORANGE'}>
        Orange Money
      </option>
    </select>
  </>
);

/** « 6 77 12 34 56 » */
const shownPhone = (phone: string): string =>
  phone.replace(/^\+237/, '').replace(/^(\d)(\d{2})(\d{2})(\d{2})(\d{2})$/, '$1 $2 $3 $4 $5');

/**
 * Compte de l'agence (H11-2) : solde, part de Tara mise de côté, recharge par Mobile Money,
 * numéro de retrait et retrait avec le code PIN, derniers mouvements.
 */
export const AgencyAccountSection: FC<{
  account: AgencyAccount;
  lines: AccountLine[];
  /** Clé de la demande, générée à l'affichage : un double envoi ne débite qu'une fois. */
  formKey: string;
  /** Code PIN oublié : un code SMS vient d'être envoyé. */
  resetting: boolean;
}> = ({ account, lines, formKey, resetting }) => (
  <section class="card account" id="compte">
    <h2>Mon compte</h2>
    <div class="balance">
      <span class="small">Solde disponible</span>
      <b>{fcfa(account.balance)}</b>
    </div>
    {account.lowBalance.below ? (
      <p class="note error" role="alert">
        Solde bas : il couvre moins d’environ 10 courses en espèces (seuil{' '}
        {fcfa(account.lowBalance.threshold)}). Sans recharge, vos prochaines courses en espèces
        iront aux livreurs Tara.
      </p>
    ) : null}
    <ul class="figures">
      <li>
        <span>Part de Tara mise de côté (courses en espèces en cours)</span>
        <b>{fcfa(account.reserved)}</b>
      </li>
      <li>
        <span>Espèces des courses en cours chez vos livreurs</span>
        <b>{fcfa(account.cashWithRiders)}</b>
      </li>
    </ul>
    <p class="small">
      Par course : {account.taraSharePercent} % pour Tara et {fcfa(account.smsFeePerOrder)} de SMS.
      Pour une course en espèces, cette part est mise de côté sur votre compte avant la course :
      sans solde suffisant, la course est confiée aux livreurs Tara.
    </p>
    {account.frozen === 'RESTRICTED' ? (
      <p class="note error">
        Retraits gelés tant que le RCCM et le NIU ne sont pas validés. Votre argent reste sur votre
        compte.
      </p>
    ) : null}

    <h3>Recharger</h3>
    <form method="post" action="/agence/recharge" class="sub">
      <input type="hidden" name="key" value={formKey} />
      <label class="field" for="topup-amount">
        Montant (1 000 F au moins)
      </label>
      <input id="topup-amount" name="amount" type="number" min={1000} step={1} required />
      <label class="field" for="topup-phone">
        Numéro Mobile Money qui paie
      </label>
      <input id="topup-phone" name="phone" type="tel" inputmode="tel" maxlength={20} required />
      <OperatorSelect id="topup-op" />
      <p class="small">Les frais Mobile Money s’ajoutent au montant.</p>
      <button type="submit" class="btn primary block">
        Recharger
      </button>
    </form>

    {!account.pin.set ? (
      <>
        <h3>Choisir votre code PIN</h3>
        <p class="small">4 chiffres, demandés pour chaque retrait et pour changer de numéro.</p>
        <form method="post" action="/agence/pin" class="sub">
          <PinInput id="pin-new" label="Code PIN" />
          <PinInput id="pin-again" name="pinAgain" label="Retapez le code" />
          <button type="submit" class="btn primary block">
            Enregistrer le code
          </button>
        </form>
      </>
    ) : (
      <>
        {account.pin.lockedUntil ? (
          <p class="note error">
            Code PIN bloqué après 5 erreurs jusqu’à {shortDateTime(account.pin.lockedUntil)}.
          </p>
        ) : null}
        <h3>Retirer</h3>
        {account.payoutPhone ? (
          <p class="small">
            Vers le {shownPhone(account.payoutPhone)} (
            {account.payoutOperator === 'ORANGE' ? 'Orange Money' : 'MTN Mobile Money'}). Retrait
            minimum : {fcfa(account.minimumWithdrawal)}, frais Mobile Money retenus.
            {account.withdrawalsLeft !== null
              ? ` Niveau 1 : ${account.withdrawalsPerWeek} retrait par semaine (reste ${account.withdrawalsLeft}).`
              : ''}
          </p>
        ) : (
          <p class="small">Donnez d’abord le numéro qui recevra vos retraits.</p>
        )}
        {account.payoutHoldUntil ? (
          <p class="note">
            Numéro changé récemment : retraits possibles à partir du{' '}
            {shortDateTime(account.payoutHoldUntil)}.
          </p>
        ) : null}
        {account.openPayout ? (
          <p class="note">Retrait de {fcfa(account.openPayout.amount)} en cours.</p>
        ) : account.payoutPhone && account.frozen === null ? (
          <form method="post" action="/agence/retrait" class="sub">
            <input type="hidden" name="key" value={formKey} />
            <label class="field" for="out-amount">
              Montant <span class="soft">(vide : tout le solde)</span>
            </label>
            <input id="out-amount" name="amount" type="number" min={1} step={1} />
            <PinInput id="out-pin" label="Code PIN" />
            <button type="submit" class="btn primary block">
              Retirer
            </button>
          </form>
        ) : null}
        <details>
          <summary>
            {account.payoutPhone ? 'Changer le numéro de retrait' : 'Numéro de retrait'}
          </summary>
          <form method="post" action="/agence/numero" class="sub">
            <label class="field" for="payout-phone">
              Numéro Mobile Money de l’agence
            </label>
            <input
              id="payout-phone"
              name="phone"
              type="tel"
              inputmode="tel"
              maxlength={20}
              required
            />
            <OperatorSelect id="payout-op" value={account.payoutOperator} />
            <PinInput id="payout-pin" label="Code PIN" />
            <p class="small">Après un changement, les retraits attendent 48 heures (sécurité).</p>
            <button type="submit" class="btn ghost block">
              Enregistrer le numéro
            </button>
          </form>
        </details>
        <details open={resetting}>
          <summary>Code PIN oublié ou bloqué</summary>
          {resetting ? (
            <form method="post" action="/agence/pin" class="sub">
              <label class="field" for="reset-code">
                Code reçu par SMS
              </label>
              <input
                id="reset-code"
                name="code"
                inputmode="numeric"
                autocomplete="one-time-code"
                pattern="[0-9]{6}"
                maxlength={6}
                required
              />
              <PinInput id="reset-pin" label="Nouveau code PIN" />
              <PinInput id="reset-again" name="pinAgain" label="Retapez le code" />
              <button type="submit" class="btn primary block">
                Enregistrer le nouveau code
              </button>
            </form>
          ) : (
            <form method="post" action="/agence/pin-oublie" class="sub">
              <p class="small">Un code vous est envoyé par SMS pour choisir un nouveau code PIN.</p>
              <button type="submit" class="btn ghost block">
                Recevoir un code par SMS
              </button>
            </form>
          )}
        </details>
      </>
    )}

    <h3>Derniers mouvements</h3>
    {lines.length === 0 ? (
      <p class="small">Aucun mouvement pour l’instant.</p>
    ) : (
      <ul class="lines">
        {lines.map((line) => (
          <li>
            <span>
              {line.description}
              <span class="soft"> · {shortDateTime(line.at)}</span>
            </span>
            <b class={line.amount >= 0 ? 'plus' : 'minus'}>
              {line.amount >= 0 ? '+' : '−'}
              {fcfa(Math.abs(line.amount))}
            </b>
          </li>
        ))}
      </ul>
    )}
  </section>
);

/**
 * Mes livreurs (H11-4) : l'agence reconnaît d'abord chaque livreur qui a tapé son code
 * (« pièces et véhicule vus »), Tara le valide ensuite. Sinon, il redevient livreur de Tara.
 */
export const AgencyRidersSection: FC<{
  riders: AgencyRider[];
  attestedAt: string | null;
  suspended: boolean;
}> = ({ riders, attestedAt, suspended }) => {
  const waiting = riders.filter((rider) => rider.state === 'TO_CONFIRM').length;
  return (
    <section class="card riders" id="livreurs">
      <h2>
        Mes livreurs{' '}
        {waiting > 0 ? <span class="tag t-pending">{waiting} à reconnaître</span> : null}
      </h2>
      {attestedAt ? (
        <p class="small">
          Attestation du {shortDate(attestedAt)} : vous vérifiez les pièces de vos livreurs.
        </p>
      ) : (
        <form method="post" action="/agence/attestation" class="sub">
          <label class="check">
            <input type="checkbox" name="checksRiders" value="1" required />
            <span>
              Je vérifie moi-même les pièces (CNI, permis, carte grise) et le véhicule de chaque
              livreur avant de le reconnaître. En tant qu’agence partenaire, j’assume seule la
              responsabilité de mes livreurs, de leurs colis et du règlement direct de tout litige
              lié à mes courses.
            </span>
          </label>
          <button type="submit" class="btn primary block">
            J’atteste
          </button>
        </form>
      )}
      {riders.length === 0 ? (
        <p class="small">
          Aucun livreur pour l’instant. Donnez-leur le code de l’agence : ils le tapent en
          s’inscrivant dans l’app Tara Livreur.
        </p>
      ) : (
        <ul class="rider-list">
          {riders.map((rider) => {
            const state = RIDER_STATE[rider.state];
            return (
              <li>
                <div class="who">
                  {rider.hasPhoto ? (
                    <img
                      class="face"
                      src={`/agence/livreurs/${rider.id}/photo`}
                      alt=""
                      width={48}
                      height={48}
                      loading="lazy"
                    />
                  ) : (
                    <span class="face">{initials(rider.fullName)}</span>
                  )}
                  <span class="id">
                    <b>{rider.fullName ?? 'Sans nom'}</b>
                    <span class="small">{shownPhone(rider.phone)}</span>
                    <span class="small">
                      {vehicleLine(rider, VEHICLE[rider.vehicleType], 'fr')}
                    </span>
                    <span class="state">
                      <span class={`tag t-${state.tag}`}>{state.label}</span>
                      {rider.vouchedAt ? (
                        <span class="small soft">Reconnu le {shortDate(rider.vouchedAt)}</span>
                      ) : null}
                    </span>
                  </span>
                </div>
                {rider.state === 'TO_CONFIRM' && attestedAt && !suspended ? (
                  <div class="decide">
                    <form method="post" action={`/agence/livreurs/${rider.id}/reconnaitre`}>
                      <label class="check">
                        <input type="checkbox" name="seen" value="1" required />
                        <span>J’ai vu ses pièces et son véhicule</span>
                      </label>
                      <button type="submit" class="btn primary block">
                        C’est mon livreur
                      </button>
                    </form>
                    <form method="post" action={`/agence/livreurs/${rider.id}/refuser`}>
                      <button type="submit" class="btn ghost block">
                        Je ne le connais pas
                      </button>
                    </form>
                  </div>
                ) : null}
                {rider.state !== 'TO_CONFIRM' ? (
                  <details>
                    <summary>Il ne travaille plus pour l’agence</summary>
                    <form method="post" action={`/agence/livreurs/${rider.id}/refuser`}>
                      <p class="small">
                        Il redevient livreur de Tara et ne prend plus les courses de l’agence.
                      </p>
                      <button type="submit" class="btn ghost block">
                        Le retirer de l’agence
                      </button>
                    </form>
                  </details>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      <p class="small">
        Un livreur que vous ne connaissez pas redevient livreur de Tara : il est prévenu par SMS.
      </p>
    </section>
  );
};

const monthName = (month: string, style: 'long' | 'short'): string =>
  new Intl.DateTimeFormat('fr-FR', { month: style, timeZone: 'UTC' }).format(
    new Date(`${month}-15T12:00:00Z`),
  );

/** Hauteur du graphique « Mon activité » (barres en SVG : la page refuse les styles écrits). */
const CHART_HEIGHT = 120;

/**
 * Mon activité (H11b) : courses par mois, faites par ses livreurs ou par des livreurs Tara,
 * chiffre d'affaires et part versée à Tara, ses meilleurs livreurs. Ses chiffres seulement.
 */
export const AgencyActivitySection: FC<{ activity: AgencyActivity }> = ({ activity }) => {
  const { months, topRiders } = activity;
  const current = months.at(-1);
  const max = Math.max(1, ...months.map((m) => m.byOwnRiders + m.byTaraRiders));
  const slot = 100 / Math.max(1, months.length);
  const y = (value: number) => (value / max) * (CHART_HEIGHT - 4);
  return (
    <section class="card activity" id="activite">
      <h2>Mon activité</h2>
      {current ? (
        <ul class="figures">
          <li>
            <span>Courses ce mois-ci par vos livreurs</span>
            <b>{current.byOwnRiders}</b>
          </li>
          <li>
            <span>Chiffre d’affaires du mois</span>
            <b>{fcfa(current.turnover)}</b>
          </li>
          <li>
            <span>Part versée à Tara (avec les SMS)</span>
            <b>{fcfa(current.taraShare)}</b>
          </li>
          <li>
            <span>Ce qui vous revient</span>
            <b>{fcfa(current.net)}</b>
          </li>
        </ul>
      ) : null}
      <h3>Courses des 6 derniers mois</h3>
      <svg
        class="bars"
        viewBox={`0 0 100 ${CHART_HEIGHT}`}
        preserveAspectRatio="none"
        role="img"
        aria-label="Courses par mois : vos livreurs et les livreurs Tara"
      >
        {months.map((m, index) => {
          const own = y(m.byOwnRiders);
          const tara = y(m.byTaraRiders);
          const x = index * slot + slot * 0.2;
          const width = slot * 0.6;
          return (
            <g>
              <rect class="own" x={x} y={CHART_HEIGHT - own} width={width} height={own} />
              <rect class="tara" x={x} y={CHART_HEIGHT - own - tara} width={width} height={tara} />
            </g>
          );
        })}
      </svg>
      <ol class="months">
        {months.map((m) => (
          <li>{monthName(m.month, 'short')}</li>
        ))}
      </ol>
      <ul class="legend small">
        <li>
          <span class="dot own" /> Vos livreurs
        </li>
        <li>
          <span class="dot tara" /> Livreurs Tara : vos livreurs n’ont pas pris la course à temps,
          rien pour l’agence
        </li>
      </ul>
      <details>
        <summary>Voir le détail par mois</summary>
        <table class="months-table">
          <thead>
            <tr>
              <th>Mois</th>
              <th>Vos livreurs</th>
              <th>Livreurs Tara</th>
              <th>Chiffre d’affaires</th>
              <th>Part de Tara</th>
            </tr>
          </thead>
          <tbody>
            {[...months].reverse().map((m) => (
              <tr>
                <td>{monthName(m.month, 'long')}</td>
                <td>{m.byOwnRiders}</td>
                <td>{m.byTaraRiders}</td>
                <td>{fcfa(m.turnover)}</td>
                <td>{fcfa(m.taraShare)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <h3>Mes meilleurs livreurs</h3>
      {topRiders.length === 0 ? (
        <p class="small">Aucune course de vos livreurs sur ces 6 mois.</p>
      ) : (
        <ol class="top">
          {topRiders.map((rider) => (
            <li>
              <b>{rider.fullName ?? 'Sans nom'}</b>
              <span class="small">
                {rider.delivered} course{rider.delivered > 1 ? 's' : ''}
                {rider.deliveryMinutes !== null
                  ? ` · ${rider.deliveryMinutes} min de l’enlèvement à la remise`
                  : ''}
                {rider.rating !== null
                  ? ` · ${String(rider.rating).replace('.', ',')}/5`
                  : ' · pas encore noté'}
              </span>
            </li>
          ))}
        </ol>
      )}
      <p class="small">
        Le solde et l’historique de votre compte sont dans « Mon compte » ci-dessous.
      </p>
    </section>
  );
};

/** Numéro du service client, choisi par l'agence et montré aux destinataires. */
const CustomerPhone: FC<{ phone: string | null }> = ({ phone }) => (
  <section class="card account" id="service-client">
    <h2>Mon service client</h2>
    <p class="small">
      Le destinataire voit le nom de votre agence sur la page de suivi de vos livreurs. Donnez le
      numéro qu’il peut appeler en cas de problème : <b>il sera visible par lui</b>, de la prise de
      la course jusqu’à la fin du délai de réclamation. Sans numéro, il appelle le support Tara.
    </p>
    <form method="post" action="/agence/service-client" class="sub">
      <label for="service-client-numero">Numéro du service client (vide pour le retirer)</label>
      <input
        id="service-client-numero"
        name="phone"
        type="tel"
        inputmode="tel"
        autocomplete="off"
        maxlength={20}
        placeholder="6XX XX XX XX"
        value={phone ? shownPhone(phone) : ''}
      />
      <button type="submit" class="btn primary block">
        Enregistrer
      </button>
    </form>
  </section>
);

/** Suivi de l'agence : niveau, code, délai des papiers, pièces par niveau. */
export const AgencyDashboard: FC<{
  view: PortalAgency & { agency: NonNullable<PortalAgency['agency']> };
  error?: string | null;
  ok?: string | null;
  /** Compte de l'agence (H11-2), montré dès le niveau 1. */
  account?: Child;
  /** Mes livreurs (H11-4), montré dès le niveau 1. */
  riders?: Child;
  /** Mon activité (H11b), montrée dès le niveau 1. */
  activity?: Child;
}> = ({ view, error, ok, account, riders, activity }) => {
  const { agency } = view;
  const levels = [1, 2] as const;
  return (
    <div class="agency">
      <h1>{agency.name}</h1>
      <p class={`pill s-${agency.status.toLowerCase()}`}>{STATUS[agency.status]}</p>
      <Alert error={error} ok={ok} />
      {agency.status === 'PENDING' ? (
        <p class="note">
          Déposez les pièces du niveau 1. Dès qu’elles sont validées, vous recevez par SMS le code à
          donner à vos livreurs.
        </p>
      ) : null}
      {agency.code ? (
        <div class="card codebox">
          <span class="small">Code à donner à vos livreurs</span>
          <b>{agency.code}</b>
        </div>
      ) : null}
      {agency.restricted ? (
        <p class="note error">
          RCCM et NIU pas encore validés : plus d’ajout de livreurs ni de boutiques, retraits gelés.
          Vos livreurs continuent de travailler. Déposez-les ci-dessous.
        </p>
      ) : agency.papersDueAt && agency.status === 'STARTER' ? (
        <p class="note">
          RCCM et NIU à déposer avant le <b>{shortDate(agency.papersDueAt)}</b>.
        </p>
      ) : null}
      {agency.status === 'SUSPENDED' ? (
        <p class="note error">Votre agence est suspendue. Contactez Tara.</p>
      ) : null}

      {agency.code && agency.status !== 'SUSPENDED' ? (
        <CustomerPhone phone={agency.customerPhone} />
      ) : null}

      {activity ?? null}

      {riders ?? null}

      {account ?? null}

      {levels.map((level) => (
        <section class="card level" id={level === 1 ? 'pieces' : undefined}>
          <h2>
            {level === 1 ? 'Niveau 1 · pour démarrer' : 'Niveau 2 · agence vérifiée (sans limite)'}
          </h2>
          <ul>
            {agency.requirements
              .filter((requirement) => requirement.level === level)
              .map((requirement, index) => {
                const latest = agency.documents.find((doc) => requirement.types.includes(doc.type));
                const state = requirement.met ? 'APPROVED' : latest?.status;
                const canSend =
                  agency.status !== 'SUSPENDED' && !requirement.met && latest?.status !== 'PENDING';
                return (
                  <li>
                    <span class="req">
                      <b>{requirement.label}</b>
                      <span class={`tag t-${(state ?? 'missing').toLowerCase()}`}>
                        {state ? DOC_STATUS[state] : 'À déposer'}
                      </span>
                    </span>
                    {latest?.status === 'REJECTED' && latest.rejectionReason && !requirement.met ? (
                      <span class="why">Motif : {latest.rejectionReason}</span>
                    ) : null}
                    {canSend ? (
                      <UploadForm types={requirement.types} id={`${level}-${index}`} />
                    ) : null}
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
      <p class="small">
        Niveau 1 : nombre de livreurs et de boutiques limité, retraits une fois par semaine. Les
        autorisations d’exercer pourront être demandées plus tard.
      </p>
      <form method="post" action="/agence/sortir" class="center">
        <button type="submit" class="btn ghost">
          Se déconnecter
        </button>
      </form>
    </div>
  );
};
