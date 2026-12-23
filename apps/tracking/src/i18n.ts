import type { OrderStatus } from './api.js';

export type Locale = 'fr' | 'en';

/** Langue du visiteur : `?lang=`, sinon son navigateur, sinon le français. */
export function pickLocale(query: string | undefined, acceptLanguage: string | undefined): Locale {
  if (query === 'fr' || query === 'en') return query;
  const first = acceptLanguage?.split(',')[0]?.trim().toLowerCase() ?? '';
  return first.startsWith('en') ? 'en' : 'fr';
}

const fr: Strings = {
  lang: 'fr',
  logoAlt: 'Tara, livraison à la demande',
  title: 'Suivi de votre colis',
  brandLine: 'Tara · livraison à Douala',
  brandSub: 'Lien de suivi envoyé par SMS',
  parcelOf: (sender: string) =>
    `Colis ${/^[aeiouyhàâéèêîïôû]/i.test(sender) ? 'd’' : 'de '}${sender}`,
  yourParcel: 'Votre colis',
  riderComing: (name: string) => `${name} arrive chez vous`,
  minutes: (n: number) => `${n} min`,
  status: {
    CREATED: 'Commande enregistrée',
    SEARCHING_RIDER: 'Recherche d’un livreur',
    ASSIGNED: 'Un livreur va chercher votre colis',
    PICKED_UP: 'Votre colis est en route',
    IN_DELIVERY: 'Votre colis arrive',
    DELIVERY_FAILED: 'Le livreur n’a pas pu vous livrer',
    DELIVERED: 'Colis livré',
    RETURNED: 'Colis rendu à l’expéditeur',
    CANCELLED: 'Livraison annulée',
    HELD_AT_OFFICE: 'Colis rapporté chez Tara',
    UNCLAIMED: 'Colis rapporté chez Tara',
  },
  retrying: 'Le livreur repasse vous livrer',
  returning: 'Le colis retourne chez l’expéditeur',
  toOffice: 'Le colis est rapporté chez Tara',
  officeBody: 'Le colis est gardé au bureau Tara, l’expéditeur viendra le chercher.',
  scheduledFor: (when: string) => `Livraison prévue ${when}`,
  today: 'aujourd’hui',
  tomorrow: 'demain',
  on: (day: string) => `le ${day}`,
  at: (day: string, time: string) => `${day} à ${time}`,
  searchingBody: 'Dès qu’un livreur accepte, son nom s’affiche ici.',
  assignedBody: 'Il récupère le colis, puis vient vers vous.',
  etaPending: 'Heure d’arrivée bientôt affichée',
  failedBody: 'Appelez-le vite : il attend la décision de l’expéditeur.',
  deliveredAt: (time: string) => `Remis à ${time}. Merci d’avoir été là !`,
  returnedBody: 'L’expéditeur a récupéré le colis.',
  cancelledBody: 'L’expéditeur a annulé cette livraison.',
  trackTo: 'Vous',
  steps: ['Commande', 'Livreur', 'Récupéré', 'Livré'],
  stepFailed: 'Échec',
  stepReturned: 'Rendu',
  stepOffice: 'Chez Tara',
  vehicle: { MOTORBIKE: 'Moto', TRICYCLE: 'Tricycle', CAR: 'Voiture', VAN: 'Camionnette' },
  callName: (first: string) => `Appeler ${first}`,
  callLabel: (name: string) => `Appeler ${name}, votre livreur`,
  myPoint: 'Mon point',
  freeCall: 'Appel gratuit',
  freeCallLabel: (name: string) => `Appel gratuit par internet à ${name}, votre livreur`,
  normalCall: (first: string) => `Appel normal à ${first}`,
  callBadge: 'Appel gratuit Tara',
  callYourRider: (reference: string) => `Votre livreur · ${reference}`,
  callRinging: 'Ça sonne…',
  callIncoming: 'vous appelle…',
  callConnecting: 'Connexion…',
  callAnswer: 'Décrocher',
  callDecline: 'Refuser',
  callHangUp: 'Raccrocher',
  callMute: 'Micro',
  callSoundCut: 'Le son coupe ?',
  callNormalLink: 'Passer un appel normal',
  callNoAnswer: 'Pas de réponse. Essayez l’appel normal.',
  callCut: 'L’appel a été coupé. Essayez l’appel normal.',
  callMicDenied: 'Autorisez le micro pour appeler gratuitement.',
  callClose: 'Fermer',
  toPay: 'À payer à la livraison',
  parcel: 'Colis',
  delivery: 'Livraison',
  payShort: 'Espèces ou Mobile Money',
  mobileMoneyFee: (fee: string) => `Par Mobile Money, ${fee} de frais de l’opérateur s’ajoutent.`,
  paymentPending: (amount: string) =>
    `Une demande de ${amount} est arrivée sur votre téléphone : validez-la avec votre code secret Mobile Money.`,
  paymentInsufficientFunds:
    'Solde Mobile Money insuffisant. Rechargez votre compte Orange Money ou MTN MoMo, puis demandez au livreur de renvoyer la demande (ou payez en espèces).',
  paymentOperatorRefused:
    'Paiement refusé par l’opérateur : solde insuffisant, code secret incorrect ou demande refusée. Vérifiez votre solde Orange Money ou MTN MoMo et votre code, puis demandez au livreur de renvoyer la demande (ou payez en espèces).',
  paymentFailed:
    'Le paiement Mobile Money n’a pas abouti. Le livreur peut renvoyer la demande, ou payez en espèces.',
  nothingToPay: 'Rien à payer : la livraison est réglée.',
  codeTitle: 'Votre code de livraison',
  codeSent: (phone: string, time: string) =>
    `Envoyé par SMS au ${phone} à ${time}. Donnez-le au livreur seulement à la remise, jamais au téléphone.`,
  codeResend: 'Je n’ai pas reçu le code',
  codeResendsLeft: (n: string) =>
    n === '1' ? 'Encore 1 renvoi possible.' : `Encore ${n} renvois possibles.`,
  codeFlash: {
    sent: 'Nouveau code envoyé par SMS. L’ancien ne marche plus.',
    soon: 'Code envoyé il y a moins de 2 minutes : attendez un peu, puis réessayez.',
    limit: 'Le code a déjà été renvoyé 3 fois. Appelez le livreur ou le service client.',
    closed: 'Le code ne peut plus être renvoyé pour ce colis.',
  },
  mapLabel: 'Carte : votre point de livraison et le livreur',
  codeHint:
    'À la remise, vérifiez d’abord l’état du colis, puis donnez au livreur le code à 4 chiffres reçu par SMS. Colis abîmé ? Refusez-le : le livreur le photographie et le ramène. Le numéro à appeler est plus bas sur cette page.',
  contactTitle: 'Un problème avec ce colis ?',
  contactAgency: (name: string) => `Livraison assurée par ${name}`,
  contactAgencyBody: 'Un problème avec ce colis ? Appelez directement l’agence.',
  contactTaraBody:
    'Tara enregistre votre signalement et le transmet au livreur et à l’expéditeur, sans trancher le litige. Du lundi au vendredi, de 8 h à 17 h.',
  contactTaraAgencyBody:
    'Un problème avec ce colis ? Tara enregistre votre signalement et le transmet à l’agence et à l’expéditeur, sans trancher le litige. Du lundi au vendredi, de 8 h à 17 h.',
  contactCallAgency: 'Appeler l’agence',
  contactCallTara: 'Appeler le support Tara',
  address: 'Adresse de livraison',
  available: 'Serez-vous là pour recevoir le colis ?',
  notePlaceholder: 'Précision pour le livreur (facultatif)',
  yes: 'Oui, je serai là',
  no: 'Je ne suis pas disponible',
  thanksAvailable: 'Merci ! L’expéditeur sait que vous serez là.',
  thanksUnavailable: 'Merci ! L’expéditeur est prévenu et vous recontactera.',
  alreadyAnswered: 'Votre réponse était déjà enregistrée.',
  refresh: 'Actualiser',
  liveHint: 'La page se met à jour toute seule.',
  footer: 'Tara · livraison à la demande à Douala',
  privacyTitle: 'Politique de confidentialité · Tara',
  noticeTitle: 'À savoir pour le destinataire · Tara',
  noticeLink: 'À savoir quand vous recevez un colis',
  switchLang: 'English',
  notFoundTitle: 'Lien introuvable',
  notFoundBody: 'Ce lien de suivi n’existe pas ou a expiré. Vérifiez le SMS reçu.',
  unavailableTitle: 'Suivi momentanément indisponible',
  unavailableBody: 'Nous n’arrivons pas à joindre Tara. Réessayez dans un instant.',
  retry: 'Réessayer',
  receipt: {
    title: 'Vérification d’un reçu',
    validTitle: 'Reçu authentique',
    validBody:
      'Ce reçu a bien été émis par Tara. Vérifiez que les informations correspondent au papier.',
    invalidTitle: 'Reçu introuvable',
    invalidBody:
      'Aucun reçu Tara ne porte ce numéro. Le document a peut-être été modifié : contactez l’expéditeur ou le service client.',
    number: 'Reçu',
    numberValue: (reference) => `N° ${reference}`,
    issued: 'Émis le',
    sender: 'Expéditeur',
    recipient: 'Destinataire',
    fee: 'Course',
    paid: 'payée',
    unpaid: 'à payer',
    delivered: 'Livré le',
    cancelled: 'Commande annulée',
    collected: 'Encaissé pour l’expéditeur',
    at: (day, time) => `${day} à ${time}`,
    note: 'Ce code sert seulement à vérifier le reçu ; il ne permet jamais de retirer un colis.',
  },
  place: {
    title: 'Votre point de livraison',
    from: (sender) => `${sender} vous envoie un colis`,
    fromUnknown: 'Un colis va vous être livré',
    bubble: 'Placez votre point pour que le livreur vous trouve.',
    pointTitle: 'Placez votre point',
    pointPlaced: 'Point placé',
    manual: 'Point placé à la main : vérifiez que l’épingle est bien sur votre porte.',
    dragHint: 'Déplacez la carte pour mettre l’épingle sur votre porte.',
    step1Body:
      'Placez-vous à l’endroit où vous voulez recevoir le colis (maison, boutique, bureau), puis touchez le bouton.',
    locate: 'Ma position',
    again: 'Reprendre',
    searching: 'Recherche de votre position…',
    found: 'Position trouvée, à {m} m près.',
    rough:
      'Position peu précise (à {m} m près) : activez la localisation précise ou sortez à découvert, puis reprenez-la.',
    denied:
      'Localisation refusée : autorisez-la pour ce site dans votre navigateur, puis réessayez.',
    failed: 'Position introuvable : vérifiez que la localisation est activée, puis réessayez.',
    unsupported: 'Votre navigateur ne donne pas la position : ouvrez ce lien dans Chrome.',
    noscript:
      'Cette page a besoin de JavaScript et de la localisation de votre téléphone pour trouver votre position.',
    landmarkLabel: 'Un repère pour le livreur',
    landmarkPlaceholder: 'Ex. : portail bleu après la pharmacie du carrefour',
    step3: 'Pour vous joindre (facultatif)',
    nameLabel: 'Votre nom',
    phoneLabel: 'Autre numéro à appeler',
    phonePlaceholder: '6XX XX XX XX',
    send: 'Valider mon point',
    validUntil: (when) => `Lien valable jusqu’au ${when}`,
    privacy: 'Votre position sert uniquement à cette livraison.',
    errorPosition: 'Touchez « Ma position » avant de valider.',
    errorLandmark: 'Décrivez un repère (au moins 3 caractères).',
    errorPhone: 'Numéro invalide : 9 chiffres commençant par 6.',
    errorArea:
      'Ce point est hors de la zone desservie par Tara (Douala). Vérifiez votre position, puis réessayez.',
    errorInvalid: 'Vérifiez les informations saisies, puis réessayez.',
    sentTitle: 'Merci, c’est noté !',
    sentBody: (sender) =>
      `${sender ?? 'L’expéditeur'} l’a reçu. Le livreur viendra directement à ce point : gardez votre téléphone allumé.`,
    usedTitle: 'Point déjà envoyé',
    usedBody: (sender) =>
      `Ce lien a déjà servi. Pour changer de point, contactez ${sender ?? 'l’expéditeur'}.`,
    expiredTitle: 'Ce lien a expiré',
    expiredBody: (sender) => `Demandez un nouveau lien à ${sender ?? 'l’expéditeur'}.`,
  },
};

const en: Strings = {
  lang: 'en',
  logoAlt: 'Tara, on-demand delivery',
  title: 'Track your parcel',
  brandLine: 'Tara · delivery in Douala',
  brandSub: 'Tracking link sent by SMS',
  parcelOf: (sender: string) => `Parcel from ${sender}`,
  yourParcel: 'Your parcel',
  riderComing: (name: string) => `${name} is on the way to you`,
  minutes: (n: number) => `${n} min`,
  status: {
    CREATED: 'Order received',
    SEARCHING_RIDER: 'Finding a rider',
    ASSIGNED: 'A rider is picking up your parcel',
    PICKED_UP: 'Your parcel is on its way',
    IN_DELIVERY: 'Your parcel is arriving',
    DELIVERY_FAILED: 'The rider couldn’t deliver',
    DELIVERED: 'Parcel delivered',
    RETURNED: 'Parcel returned to the sender',
    HELD_AT_OFFICE: 'Parcel brought back to Tara',
    UNCLAIMED: 'Parcel brought back to Tara',
    CANCELLED: 'Delivery cancelled',
  },
  retrying: 'The rider is coming back to deliver',
  returning: 'The parcel is going back to the sender',
  toOffice: 'The parcel is being brought back to Tara',
  officeBody: 'The parcel is kept at the Tara office, the sender will collect it.',
  scheduledFor: (when: string) => `Delivery planned ${when}`,
  today: 'today',
  tomorrow: 'tomorrow',
  on: (day: string) => `on ${day}`,
  at: (day: string, time: string) => `${day} at ${time}`,
  searchingBody: 'As soon as a rider accepts, their name shows here.',
  assignedBody: 'They pick up the parcel, then head to you.',
  etaPending: 'Arrival time shown soon',
  failedBody: 'Call them quickly: they are waiting for the sender’s decision.',
  deliveredAt: (time: string) => `Handed over at ${time}. Thanks for being there!`,
  returnedBody: 'The sender got the parcel back.',
  cancelledBody: 'The sender cancelled this delivery.',
  trackTo: 'You',
  steps: ['Ordered', 'Rider', 'Picked up', 'Delivered'],
  stepFailed: 'Failed',
  stepReturned: 'Returned',
  stepOffice: 'At Tara',
  vehicle: { MOTORBIKE: 'Motorbike', TRICYCLE: 'Tricycle', CAR: 'Car', VAN: 'Van' },
  callName: (first: string) => `Call ${first}`,
  callLabel: (name: string) => `Call ${name}, your rider`,
  myPoint: 'My spot',
  freeCall: 'Free call',
  freeCallLabel: (name: string) => `Free internet call to ${name}, your rider`,
  normalCall: (first: string) => `Regular call to ${first}`,
  callBadge: 'Free Tara call',
  callYourRider: (reference: string) => `Your rider · ${reference}`,
  callRinging: 'Ringing…',
  callIncoming: 'is calling you…',
  callConnecting: 'Connecting…',
  callAnswer: 'Answer',
  callDecline: 'Decline',
  callHangUp: 'Hang up',
  callMute: 'Mic',
  callSoundCut: 'Sound breaking up?',
  callNormalLink: 'Make a regular call',
  callNoAnswer: 'No answer. Try a regular call.',
  callCut: 'The call dropped. Try a regular call.',
  callMicDenied: 'Allow the microphone to call for free.',
  callClose: 'Close',
  toPay: 'To pay on delivery',
  parcel: 'Parcel',
  delivery: 'Delivery',
  payShort: 'Cash or Mobile Money',
  mobileMoneyFee: (fee: string) => `By Mobile Money, an operator fee of ${fee} is added.`,
  paymentPending: (amount: string) =>
    `A payment request of ${amount} reached your phone: approve it with your Mobile Money PIN.`,
  paymentInsufficientFunds:
    'Insufficient Mobile Money balance. Top up your Orange Money or MTN MoMo account, then ask the rider to send the request again (or pay in cash).',
  paymentOperatorRefused:
    'Payment refused by the operator: insufficient balance, wrong PIN or request declined. Check your Orange Money or MTN MoMo balance and PIN, then ask the rider to send the request again (or pay in cash).',
  paymentFailed:
    'The Mobile Money payment did not go through. The rider can send the request again, or pay in cash.',
  nothingToPay: 'Nothing to pay: the delivery is settled.',
  codeTitle: 'Your delivery code',
  codeSent: (phone: string, time: string) =>
    `Sent by SMS to ${phone} at ${time}. Give it to the rider only at handover, never over the phone.`,
  codeResend: 'I didn’t get the code',
  codeResendsLeft: (n: string) =>
    n === '1' ? '1 more resend possible.' : `${n} more resends possible.`,
  codeFlash: {
    sent: 'New code sent by SMS. The old one no longer works.',
    soon: 'Code sent less than 2 minutes ago: wait a little, then try again.',
    limit: 'The code has already been resent 3 times. Call the rider or customer service.',
    closed: 'The code can no longer be resent for this parcel.',
  },
  mapLabel: 'Map: your delivery point and the rider',
  codeHint:
    'At handover, first check the parcel, then give the rider the 4-digit code you got by SMS. Damaged parcel? Refuse it: the rider photographs it and takes it back. The number to call is further down this page.',
  contactTitle: 'A problem with this parcel?',
  contactAgency: (name: string) => `Delivered by ${name}`,
  contactAgencyBody: 'A problem with this parcel? Call the agency directly.',
  contactTaraBody:
    'Tara records your report and passes it on to the rider and the sender, without settling the dispute. Monday to Friday, 8 am to 5 pm.',
  contactTaraAgencyBody:
    'A problem with this parcel? Tara records your report and passes it on to the agency and the sender, without settling the dispute. Monday to Friday, 8 am to 5 pm.',
  contactCallAgency: 'Call the agency',
  contactCallTara: 'Call Tara support',
  address: 'Delivery address',
  available: 'Will you be there to receive the parcel?',
  notePlaceholder: 'Note for the rider (optional)',
  yes: 'Yes, I’ll be there',
  no: 'I’m not available',
  thanksAvailable: 'Thanks! The sender knows you’ll be there.',
  thanksUnavailable: 'Thanks! The sender has been told and will contact you.',
  alreadyAnswered: 'Your answer was already recorded.',
  refresh: 'Refresh',
  liveHint: 'This page updates by itself.',
  footer: 'Tara · on-demand delivery in Douala',
  // Texte en français tant que l'avocat n'a pas fourni la traduction.
  privacyTitle: 'Privacy policy · Tara',
  noticeTitle: 'Receiving a parcel · Tara',
  noticeLink: 'Good to know when you receive a parcel (in French)',
  switchLang: 'Français',
  notFoundTitle: 'Link not found',
  notFoundBody: 'This tracking link doesn’t exist or has expired. Check the SMS you received.',
  unavailableTitle: 'Tracking temporarily unavailable',
  unavailableBody: 'We can’t reach Tara right now. Try again in a moment.',
  retry: 'Try again',
  receipt: {
    title: 'Receipt check',
    validTitle: 'Genuine receipt',
    validBody: 'This receipt was issued by Tara. Check that the details match the paper.',
    invalidTitle: 'Receipt not found',
    invalidBody:
      'No Tara receipt has this number. The document may have been altered: contact the sender or customer service.',
    number: 'Receipt',
    numberValue: (reference) => `No. ${reference}`,
    issued: 'Issued on',
    sender: 'Sender',
    recipient: 'Recipient',
    fee: 'Delivery',
    paid: 'paid',
    unpaid: 'to pay',
    delivered: 'Delivered on',
    cancelled: 'Order cancelled',
    collected: 'Collected for the sender',
    at: (day, time) => `${day} at ${time}`,
    note: 'This code only checks the receipt; it can never be used to collect a parcel.',
  },
  place: {
    title: 'Your delivery point',
    from: (sender) => `${sender} is sending you a parcel`,
    fromUnknown: 'A parcel is coming your way',
    bubble: 'Place your spot so the rider finds you.',
    pointTitle: 'Place your spot',
    pointPlaced: 'Spot placed',
    manual: 'Spot placed by hand: check that the pin is right on your door.',
    dragHint: 'Move the map to put the pin on your door.',
    step1Body:
      'Stand where you want to receive the parcel (home, shop, office), then tap the button.',
    locate: 'My location',
    again: 'Locate again',
    searching: 'Finding your location…',
    found: 'Location found, accurate to {m} m.',
    rough: 'Imprecise location ({m} m): turn on precise location or step outside, then try again.',
    denied: 'Location refused: allow it for this site in your browser, then try again.',
    failed: 'Location not found: check that location is turned on, then try again.',
    unsupported: 'Your browser does not share your location: open this link in Chrome.',
    noscript: 'This page needs JavaScript and your phone’s location to find where you are.',
    landmarkLabel: 'A landmark for the rider',
    landmarkPlaceholder: 'E.g. blue gate after the pharmacy at the junction',
    step3: 'How to reach you (optional)',
    nameLabel: 'Your name',
    phoneLabel: 'Other number to call',
    phonePlaceholder: '6XX XX XX XX',
    send: 'Confirm my spot',
    validUntil: (when) => `Link valid until ${when}`,
    privacy: 'Your location is used for this delivery only.',
    errorPosition: 'Tap “My location” before confirming.',
    errorLandmark: 'Describe a landmark (at least 3 characters).',
    errorPhone: 'Invalid number: 9 digits starting with 6.',
    errorArea:
      'This point is outside the area Tara serves (Douala). Check your location, then try again.',
    errorInvalid: 'Check what you entered, then try again.',
    sentTitle: 'Thanks, all noted!',
    sentBody: (sender) =>
      `${sender ?? 'The sender'} has received it. The rider will come straight to this point: keep your phone on.`,
    usedTitle: 'Location already sent',
    usedBody: (sender) =>
      `This link was already used. To change the point, contact ${sender ?? 'the sender'}.`,
    expiredTitle: 'This link has expired',
    expiredBody: (sender) => `Ask ${sender ?? 'the sender'} for a new link.`,
  },
};

export function strings(locale: Locale): Strings {
  return locale === 'en' ? en : fr;
}

type Text = string;
type Template = (...args: string[]) => string;

/** Textes de la page, dans chaque langue. */
export interface Strings {
  lang: Locale;
  logoAlt: Text;
  title: Text;
  brandLine: Text;
  brandSub: Text;
  parcelOf: Template;
  yourParcel: Text;
  riderComing: Template;
  minutes: (n: number) => string;
  status: Record<OrderStatus, Text>;
  retrying: Text;
  returning: Text;
  toOffice: Text;
  officeBody: Text;
  scheduledFor: Template;
  today: Text;
  tomorrow: Text;
  on: Template;
  at: Template;
  searchingBody: Text;
  assignedBody: Text;
  etaPending: Text;
  failedBody: Text;
  deliveredAt: Template;
  returnedBody: Text;
  cancelledBody: Text;
  trackTo: Text;
  steps: [Text, Text, Text, Text];
  stepFailed: Text;
  stepReturned: Text;
  stepOffice: Text;
  vehicle: Record<'MOTORBIKE' | 'TRICYCLE' | 'CAR' | 'VAN', Text>;
  callName: Template;
  callLabel: Template;
  myPoint: Text;
  freeCall: Text;
  freeCallLabel: Template;
  normalCall: Template;
  callBadge: Text;
  callYourRider: Template;
  callRinging: Text;
  callIncoming: Text;
  callConnecting: Text;
  callAnswer: Text;
  callDecline: Text;
  callHangUp: Text;
  callMute: Text;
  callSoundCut: Text;
  callNormalLink: Text;
  callNoAnswer: Text;
  callCut: Text;
  callMicDenied: Text;
  callClose: Text;
  toPay: Text;
  parcel: Text;
  delivery: Text;
  payShort: Text;
  mobileMoneyFee: Template;
  paymentPending: Template;
  paymentInsufficientFunds: Text;
  paymentOperatorRefused: Text;
  paymentFailed: Text;
  nothingToPay: Text;
  codeHint: Text;
  codeTitle: Text;
  codeSent: Template;
  codeResend: Text;
  codeResendsLeft: Template;
  codeFlash: Record<'sent' | 'soon' | 'limit' | 'closed', Text>;
  mapLabel: Text;
  address: Text;
  available: Text;
  notePlaceholder: Text;
  yes: Text;
  no: Text;
  thanksAvailable: Text;
  thanksUnavailable: Text;
  alreadyAnswered: Text;
  refresh: Text;
  liveHint: Text;
  footer: Text;
  privacyTitle: string;
  noticeTitle: string;
  noticeLink: Text;
  contactTitle: Text;
  contactAgency: (name: string) => string;
  contactAgencyBody: Text;
  contactTaraBody: Text;
  contactTaraAgencyBody: Text;
  contactCallAgency: Text;
  contactCallTara: Text;
  switchLang: Text;
  notFoundTitle: Text;
  notFoundBody: Text;
  unavailableTitle: Text;
  unavailableBody: Text;
  retry: Text;
  place: PlaceStrings;
  receipt: ReceiptStrings;
}

type Sender = (sender: string | null) => string;

/** Textes de la page « Vérifier un reçu ». */
export interface ReceiptStrings {
  title: Text;
  validTitle: Text;
  validBody: Text;
  invalidTitle: Text;
  invalidBody: Text;
  number: Text;
  numberValue: Template;
  issued: Text;
  sender: Text;
  recipient: Text;
  fee: Text;
  paid: Text;
  unpaid: Text;
  delivered: Text;
  cancelled: Text;
  collected: Text;
  at: Template;
  note: Text;
}

/** Textes de la page du lien de localisation (B3). */
export interface PlaceStrings {
  title: Text;
  from: Template;
  fromUnknown: Text;
  bubble: Text;
  pointTitle: Text;
  pointPlaced: Text;
  manual: Text;
  dragHint: Text;
  step1Body: Text;
  locate: Text;
  again: Text;
  searching: Text;
  /** « {m} » : précision en mètres, remplie par le script. */
  found: Text;
  rough: Text;
  denied: Text;
  failed: Text;
  unsupported: Text;
  noscript: Text;
  landmarkLabel: Text;
  landmarkPlaceholder: Text;
  step3: Text;
  nameLabel: Text;
  phoneLabel: Text;
  phonePlaceholder: Text;
  send: Text;
  validUntil: Template;
  privacy: Text;
  errorPosition: Text;
  errorLandmark: Text;
  errorPhone: Text;
  errorArea: Text;
  errorInvalid: Text;
  sentTitle: Text;
  sentBody: Sender;
  usedTitle: Text;
  usedBody: Sender;
  expiredTitle: Text;
  expiredBody: Sender;
}
