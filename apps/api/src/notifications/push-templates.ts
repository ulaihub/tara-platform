import { type AppLocale, interpolate } from '../common/i18n/locale.js';
import type { PushChannel } from './push.provider.js';

/** Titres et textes des notifications push, en français et en anglais. */
const TEMPLATES = {
  OFFER_NEW: {
    fr: {
      title: 'Nouvelle course',
      body: '{pickup} → {dropoff} · {earning} FCFA. Répondez vite !',
    },
    en: { title: 'New job', body: '{pickup} → {dropoff} · {earning} FCFA. Answer quickly!' },
  },
  ORDER_ASSIGNED: {
    fr: { title: 'Livreur trouvé', body: '{rider} récupère votre colis {reference}.' },
    en: { title: 'Rider found', body: '{rider} is picking up your parcel {reference}.' },
  },
  /** Envoi de plusieurs colis : quel colis donner à ce livreur. */
  ORDER_ASSIGNED_BATCH: {
    fr: {
      title: 'Livreur trouvé · colis n° {number}',
      body: '{rider} vient chercher le colis n° {number} (pour {recipient}).',
    },
    en: {
      title: 'Rider found · parcel no. {number}',
      body: '{rider} is coming for parcel no. {number} (for {recipient}).',
    },
  },
  /** Tournée (2c) : un seul message pour tous les colis que ce livreur emporte. */
  ORDER_ASSIGNED_TOUR: {
    fr: {
      title: 'Livreur trouvé · {count} colis',
      body: '{rider} vient chercher les colis n° {numbers} et {last} : donnez-les-lui avec le code d’enlèvement.',
    },
    en: {
      title: 'Rider found · {count} parcels',
      body: '{rider} is coming for parcels no. {numbers} and {last}: hand them over with the pickup code.',
    },
  },
  ORDER_PICKED_UP: {
    fr: { title: 'Colis enlevé', body: 'Votre colis {reference} est entre les mains du livreur.' },
    en: { title: 'Parcel picked up', body: 'Your parcel {reference} is with the rider.' },
  },
  ORDER_IN_DELIVERY: {
    fr: { title: 'En route', body: 'Le livreur part livrer {reference}.' },
    en: { title: 'On the way', body: 'The rider is delivering {reference}.' },
  },
  ORDER_DELIVERED: {
    fr: { title: 'Colis livré', body: 'Votre colis {reference} a été livré.' },
    en: { title: 'Parcel delivered', body: 'Your parcel {reference} has been delivered.' },
  },
  ORDER_DELIVERY_FAILED: {
    fr: {
      title: 'Livraison impossible',
      body: '{reference} n’a pas pu être livré : photo et appels du livreur dans l’app. Choisissez vite : nouvelle tentative ou retour payé. Sans paiement, le colis part au bureau Tara.',
    },
    en: {
      title: 'Delivery failed',
      body: '{reference} could not be delivered: the rider’s photo and calls are in the app. Choose quickly: try again or a paid return. Without payment, the parcel goes to the Tara office.',
    },
  },
  ORDER_RETURNED: {
    fr: { title: 'Colis retourné', body: 'Votre colis {reference} vous a été rendu.' },
    en: { title: 'Parcel returned', body: 'Your parcel {reference} has been returned to you.' },
  },
  ORDER_CANCELLED: {
    fr: { title: 'Commande annulée', body: 'La commande {reference} a été annulée.' },
    en: { title: 'Order cancelled', body: 'Order {reference} has been cancelled.' },
  },
  ORDER_PARCEL_REFUSED: {
    fr: {
      title: 'Colis refusé à l’enlèvement',
      body: '{reference} · {reason}. La commande est annulée et le déplacement du livreur ({fee} FCFA) est à votre charge.',
    },
    en: {
      title: 'Parcel refused at pickup',
      body: '{reference} · {reason}. The order is cancelled and the rider’s trip ({fee} FCFA) is charged to you.',
    },
  },
  RIDER_ORDER_CANCELLED: {
    fr: {
      title: 'Course annulée',
      body: 'La course {reference} a été annulée. Ne vous déplacez pas.',
    },
    en: { title: 'Job cancelled', body: 'Job {reference} has been cancelled. Do not go.' },
  },
  RIDER_ARRIVED_PICKUP: {
    fr: {
      title: 'Votre livreur est arrivé',
      body: '{reference} · Il vous attend. Attente gratuite {free} min, puis {fee} FCFA par {step} min ({max} FCFA au plus).',
    },
    en: {
      title: 'Your rider has arrived',
      body: '{reference} · They are waiting. Free for {free} min, then {fee} FCFA per {step} min ({max} FCFA at most).',
    },
  },
  SENDER_WAITING_WARNING: {
    fr: {
      title: 'Votre livreur va partir',
      body: '{reference} · Sans vous dans {minutes} min, il partira : la course sera annulée et {fee} FCFA vous seront facturés.',
    },
    en: {
      title: 'Your rider is about to leave',
      body: '{reference} · If you are not there within {minutes} min, they will leave: the order will be cancelled and {fee} FCFA charged to you.',
    },
  },
  ORDER_SENDER_ABSENT: {
    fr: {
      title: 'Course annulée : livreur parti',
      body: '{reference} · Le livreur vous a attendu {minutes} min et vous a appelé. {fee} FCFA vous sont facturés (annulation et attente).',
    },
    en: {
      title: 'Order cancelled: rider left',
      body: '{reference} · The rider waited {minutes} min and called you. {fee} FCFA are charged to you (cancellation and waiting).',
    },
  },
  RIDER_ORDER_CANCELLED_CARRIED: {
    fr: {
      title: 'Course annulée',
      body: 'L’équipe Tara a annulé {reference}. Gardez le colis avec vous : nous vous appelons pour le rapporter.',
    },
    en: {
      title: 'Job cancelled',
      body: 'The Tara team cancelled {reference}. Keep the parcel with you: we will call you to bring it back.',
    },
  },
  RIDER_ORDER_CANCELLED_PAID: {
    fr: {
      title: 'Course annulée, déplacement payé',
      body: 'L’expéditeur a annulé {reference}. {amount} FCFA sont ajoutés à votre solde pour votre déplacement.',
    },
    en: {
      title: 'Job cancelled, trip paid',
      body: 'The sender cancelled {reference}. {amount} FCFA have been added to your balance for your trip.',
    },
  },
  RIDER_ORDER_REASSIGNED: {
    fr: {
      title: 'Course retirée',
      body: 'La course {reference} a été confiée à un autre livreur.',
    },
    en: { title: 'Job withdrawn', body: 'Job {reference} has been given to another rider.' },
  },
  RIDER_ORDER_SILENT_WITHDRAWN: {
    fr: {
      title: 'Course retirée : pas de signal',
      body: 'Votre téléphone n’a plus donné signe de vie pendant 3 min : la course {reference} a été confiée à un autre livreur.',
    },
    en: {
      title: 'Job withdrawn: no signal',
      body: 'Your phone gave no sign of life for 3 min: job {reference} has been given to another rider.',
    },
  },
  ORDER_RIDER_REPLACED: {
    fr: {
      title: 'Nouveau livreur en recherche',
      body: '{reference} · Votre livreur ne répond plus : nous cherchons un autre livreur, sans frais pour vous.',
    },
    en: {
      title: 'Finding a new rider',
      body: '{reference} · Your rider stopped responding: we are finding another rider, at no cost to you.',
    },
  },
  ORDER_RIDER_NO_SIGNAL: {
    fr: {
      title: 'Livreur sans réseau',
      body: '{reference} · Le livreur traverse une zone sans réseau. Votre colis est suivi par l’équipe Tara.',
    },
    en: {
      title: 'Rider out of coverage',
      body: '{reference} · The rider is passing through an area without network. The Tara team is following your parcel.',
    },
  },
  MESSAGE_FROM_RIDER: {
    fr: { title: 'Message de {name} (livreur)', body: '{body}' },
    en: { title: 'Message from {name} (rider)', body: '{body}' },
  },
  /** Appel gratuit entrant (A1) : la sonnerie est jouée par l'app. */
  CALL_INCOMING: {
    fr: { title: 'Appel de {name}', body: 'Appel gratuit Tara · course {reference}' },
    en: { title: 'Call from {name}', body: 'Free Tara call · job {reference}' },
  },
  CALL_MISSED: {
    fr: { title: 'Appel manqué de {name}', body: 'Course {reference} : rappelez depuis l’app.' },
    en: { title: 'Missed call from {name}', body: 'Job {reference}: call back from the app.' },
  },
  MESSAGE_FROM_SENDER: {
    fr: { title: 'Message de {name} · {reference}', body: '{body}' },
    en: { title: 'Message from {name} · {reference}', body: '{body}' },
  },
  PAYOUT_SENT: {
    fr: { title: 'Argent envoyé', body: '{amount} FCFA envoyés sur votre Mobile Money.' },
    en: { title: 'Money sent', body: '{amount} XAF sent to your Mobile Money.' },
  },
  PAYOUT_FAILED: {
    fr: {
      title: 'Envoi impossible',
      body: 'L’envoi de {amount} FCFA a échoué : le montant reste sur votre solde Tara.',
    },
    en: {
      title: 'Payout failed',
      body: 'Sending {amount} XAF failed: the amount stays on your Tara balance.',
    },
  },
  RIDER_CASH_REMINDER: {
    fr: {
      title: 'Espèces à déposer',
      body: 'Déposez vos {amount} FCFA avant {time} (Mobile Money ou bureau Tara).',
    },
    en: {
      title: 'Cash to pay back',
      body: 'Pay back your {amount} XAF before {time} (Mobile Money or Tara office).',
    },
  },
  RIDER_CASH_OVERDUE: {
    fr: {
      title: 'Dépôt en retard',
      body: 'Plus de courses tant que vos {amount} FCFA ne sont pas déposés.',
    },
    en: {
      title: 'Cash overdue',
      body: 'No more jobs until your {amount} XAF are paid back.',
    },
  },
  RIDER_CASH_SUSPENDED: {
    fr: {
      title: 'Compte suspendu',
      body: 'Espèces non déposées : compte suspendu, {amount} FCFA restent dus. Contactez Tara.',
    },
    en: {
      title: 'Account suspended',
      body: 'Cash not paid back: account suspended, {amount} XAF still due. Contact Tara.',
    },
  },
  SENDER_FAILURE_DECISION: {
    fr: { title: 'Suite de votre livraison', body: '{reference} : {decision}.' },
    en: { title: 'Your delivery', body: '{reference}: {decision}.' },
  },
  // Le nom de la pièce est passé dans les deux langues ; le motif est celui de l'équipe.
  RIDER_DOCUMENT_REJECTED: {
    fr: {
      title: 'Pièce refusée',
      body: '{documentFr} — motif : {reason}. Renvoyez-la depuis votre profil.',
    },
    en: {
      title: 'Document rejected',
      body: '{documentEn} — reason: {reason}. Send it again from your profile.',
    },
  },
  // Le destinataire a placé son point depuis le lien de localisation (B3).
  /** Envoi en masse : le client a placé son point, son colis part tout seul. */
  PENDING_DELIVERY_RELEASED: {
    fr: {
      title: 'Colis n° {number} : il part',
      body: '{name} a placé son point. On cherche un livreur pour son colis.',
    },
    en: {
      title: 'Parcel no. {number} is leaving',
      body: '{name} placed their point. We are finding a rider for their parcel.',
    },
  },
  /** Point arrivé, mais la course se paie par Mobile Money : l'expéditeur valide le paiement. */
  PENDING_DELIVERY_TO_PAY: {
    fr: {
      title: 'Colis n° {number} : à payer',
      body: '{name} a placé son point. Payez {amount} FCFA pour que son colis parte.',
    },
    en: {
      title: 'Parcel no. {number}: payment needed',
      body: '{name} placed their point. Pay {amount} XAF so their parcel can leave.',
    },
  },
  /** Point arrivé, départ impossible (solde insuffisant…) : l'expéditeur choisit quoi faire. */
  PENDING_DELIVERY_BLOCKED: {
    fr: {
      title: 'Colis n° {number} : en attente',
      body: '{name} a placé son point, mais le colis ne peut pas partir : {reason}',
    },
    en: {
      title: 'Parcel no. {number} on hold',
      body: '{name} placed their point, but the parcel cannot leave: {reason}',
    },
  },
  LOCATION_LINK_SUBMITTED: {
    fr: {
      title: 'Adresse reçue',
      body: '{name} a placé son point : « {landmark} ». Vous pouvez valider la livraison.',
    },
    en: {
      title: 'Address received',
      body: '{name} placed their point: “{landmark}”. You can confirm the delivery.',
    },
  },
  LOCATION_LINK_SUBMITTED_ANONYMOUS: {
    fr: {
      title: 'Adresse reçue',
      body: 'Votre destinataire a placé son point : « {landmark} ». Vous pouvez valider la livraison.',
    },
    en: {
      title: 'Address received',
      body: 'Your recipient placed their point: “{landmark}”. You can confirm the delivery.',
    },
  },
  // Réponse du service client à une demande (H6).
  SUPPORT_REPLY: {
    fr: { title: 'Service client Tara', body: 'Demande {reference} : {excerpt}' },
    en: { title: 'Tara customer service', body: 'Request {reference}: {excerpt}' },
  },
  RIDER_FAILURE_DECISION: {
    fr: { title: 'Décision de l’expéditeur', body: '{reference} : {decision}.' },
    en: { title: 'Sender decision', body: '{reference}: {decision}.' },
  },
  // Retour sans dette : colis non payé gardé au bureau Tara.
  ORDER_HELD_AT_OFFICE: {
    fr: {
      title: 'Colis gardé au bureau Tara',
      body: '{reference} : payez {amount} FCFA dans l’app ou au bureau pour le récupérer, avant le {until}.',
    },
    en: {
      title: 'Parcel kept at the Tara office',
      body: '{reference}: pay {amount} XAF in the app or at the office to collect it, before {until}.',
    },
  },
  OFFICE_REMINDER: {
    fr: {
      title: 'Votre colis vous attend',
      body: '{reference} : encore {days} jours pour payer {amount} FCFA et le récupérer au bureau Tara.',
    },
    en: {
      title: 'Your parcel is waiting',
      body: '{reference}: {days} days left to pay {amount} XAF and collect it at the Tara office.',
    },
  },
  OFFICE_HOLD_OVER: {
    fr: {
      title: 'Délai de garde fini',
      body: '{reference} : le délai est fini, Tara peut disposer du colis (conditions). Contactez-nous vite.',
    },
    en: {
      title: 'Holding period over',
      body: '{reference}: the period is over, Tara may dispose of the parcel (terms). Contact us quickly.',
    },
  },
  OFFICE_PAID: {
    fr: {
      title: 'Frais payés',
      body: '{reference} : code de retrait envoyé par SMS. Bureau Tara : {hours}.',
    },
    en: {
      title: 'Fees paid',
      body: '{reference}: pickup code sent by SMS. Tara office: {hours}.',
    },
  },
  ORDER_UNCLAIMED: {
    fr: {
      title: 'Colis non réclamé',
      body: '{reference} n’a pas été récupéré au bureau Tara dans le délai. Plus rien n’est dû.',
    },
    en: {
      title: 'Parcel not collected',
      body: '{reference} was not collected at the Tara office in time. Nothing is owed anymore.',
    },
  },
} as const satisfies Record<string, Record<AppLocale, { title: string; body: string }>>;

export type PushTemplate = keyof typeof TEMPLATES;

/** Notifications d'argent : canal Android au son de pièce (créé par les apps). */
const MONEY_TEMPLATES = new Set<PushTemplate>(['PAYOUT_SENT']);

export function pushChannel(template: PushTemplate, urgent: boolean): PushChannel {
  if (template === 'CALL_INCOMING') return 'calls';
  if (urgent) return 'offers';
  return MONEY_TEMPLATES.has(template) ? 'money' : 'orders';
}

export function renderPush(
  template: PushTemplate,
  locale: AppLocale,
  params: Record<string, string | number>,
): { title: string; body: string } {
  const { title, body } = TEMPLATES[template][locale];
  return { title: interpolate(title, params), body: interpolate(body, params) };
}
