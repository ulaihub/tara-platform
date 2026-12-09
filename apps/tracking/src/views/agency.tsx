import type { FC } from 'hono/jsx';
import type { AgencyDocumentType, PortalAgency } from '../agency-api.js';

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
        <b>Vos données.</b> Tara (exploitant de la plateforme, Douala) garde les informations et les
        pièces de votre agence pour vérifier qu’elle peut travailler avec Tara, et pour la durée du
        partenariat puis le temps exigé par la loi. Les pièces sont chiffrées ; seule l’équipe Tara
        chargée de la vérification les ouvre, et chaque ouverture est enregistrée. Vous pouvez
        demander à les voir, les corriger ou les supprimer auprès de Tara (loi n° 2024/017).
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

/** Suivi de l'agence : niveau, code, délai des papiers, pièces par niveau. */
export const AgencyDashboard: FC<{
  view: PortalAgency & { agency: NonNullable<PortalAgency['agency']> };
  error?: string | null;
  ok?: string | null;
}> = ({ view, error, ok }) => {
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
