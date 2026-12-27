# API Tara — guide pour les développeurs des applications

Le contrat complet est dans [`apps/api/openapi.json`](../apps/api/openapi.json), généré depuis le code et vérifié par la CI. En développement, l'interface Swagger est servie sur <http://localhost:3000/docs>.

Pour générer le client Dart des applications Flutter :

```bash
npx @openapitools/openapi-generator-cli generate -i apps/api/openapi.json -g dart-dio -o packages/api_client_dart
```

## Conventions

| Sujet       | Règle                                                                                                                                                                                                                                                                            |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Adresse     | Toutes les routes sont sous `/v1`, sauf `/health`.                                                                                                                                                                                                                               |
| Connexion   | `Authorization: Bearer <accessToken>` sur toutes les routes, sauf `auth/*`, `public/*` et `/health`.                                                                                                                                                                             |
| Langue      | `Accept-Language: fr` ou `en`. Pour un utilisateur connecté, la langue de son compte prime.                                                                                                                                                                                      |
| Erreurs     | Toujours `{ "error": { "code", "message", "details?", "requestId?" } }`. L'app se fie à `code` (liste fermée dans le schéma `ErrorBody`) ; `message` est prêt à afficher ; `requestId` est à communiquer au support.                                                             |
| Argent      | Montants en FCFA entiers, devise `XAF`. Jamais de décimales.                                                                                                                                                                                                                     |
| Dates       | ISO 8601 en UTC (`2026-11-03T09:00:00.000Z`). L'app affiche l'heure du Cameroun (UTC+1).                                                                                                                                                                                         |
| Téléphones  | Toutes les écritures courantes sont acceptées (`690 00 00 00`, `+237690000000`…) et renvoyées au format `+2376XXXXXXXX`.                                                                                                                                                         |
| Pagination  | `?limit=20&cursor=<nextCursor>` ; la réponse contient `items` et `nextCursor` (`null` à la fin).                                                                                                                                                                                 |
| Idempotence | En-tête `Idempotency-Key` (UUID) : facultatif sur `POST /v1/orders` et `POST /v1/orders/batch`, **obligatoire** sur toute opération qui déplace de l'argent (recharge, retrait, dépôt, reversement, avoir). Renvoyer la même requête avec la même clé ne refait pas l'opération. |
| Fichiers    | `multipart/form-data`, champ `file`. Photos et notes vocales : 1 Mo au plus (compresser côté app, viser moins de 150 Ko). Pièces KYC : 5 Mo, JPEG, PNG, WebP ou PDF ; le contenu réel est vérifié.                                                                               |
| Limitation  | 120 requêtes par minute et par compte connecté ; sur les routes publiques, par adresse IP avec des seuils larges (les opérateurs partagent une même IP entre abonnés). Au-delà : `429` avec le code `RATE_LIMITED`.                                                              |

## Connexion par code WhatsApp ou SMS (A1)

1. `POST /v1/auth/otp` avec `{ phone, appHash?, channel? }` : un code à 6 chiffres, valable 5 minutes, part par WhatsApp quand `WHATSAPP_OTP` est activé (modèle `tara_otp`, bouton « Copier le code »), sinon par SMS. `channel: "SMS"` force le SMS (« Recevoir par SMS »). Si WhatsApp refuse le message, si Meta signale plus tard un échec, ou si Meta n'a pas confirmé la remise au bout de 45 secondes, le SMS part en secours (une seule fois) tant que le code est valable. `appHash` : empreinte de l'app Android (11 caractères) ; si elle figure dans `SMS_APP_HASHES`, elle termine le SMS et Android remet le code à l'app sans rien demander. Réponse : `channel` (`WHATSAPP` ou `SMS`) et `autoRead` (empreinte ajoutée). Nouvelle demande possible après 60 secondes, 5 au plus par quart d'heure.
2. `POST /v1/auth/otp/verify` avec `{ challengeId, code, device }`. Pour un nouveau compte, la réponse est `422 TERMS_REQUIRED` : afficher les conditions puis renvoyer **le même code** avec `terms` (et `referralCode` si l'utilisateur en a un). Après 5 codes faux, il faut en demander un nouveau.
3. La réponse contient `accessToken` (15 minutes), `refreshToken` (90 jours, prolongés à chaque renouvellement) et `isNewUser`.
4. `POST /v1/auth/refresh` remplace la paire de jetons. Un jeton de rafraîchissement ne sert qu'une fois : le réutiliser ferme toutes les sessions du compte. Stocker le nouveau jeton avant toute autre action.
5. `POST /v1/auth/logout` ferme la session de l'appareil.

## Conditions d’utilisation acceptées et signées

Textes rédigés dans `docs/juridique` et copiés dans l’API par `pnpm --filter @tara/api legal` (un test vérifie la copie). Chaque app affiche **le texte complet**, lu jusqu’en bas, et une case à cocher non cochée par défaut. À l’inscription, le code SMS de connexion signe l’acceptation ; une nouvelle version s’accepte ensuite avec la case seule, la session de l’utilisateur connecté faisant foi.

| Étape                       | Route                                                                                                                      | Points d’attention                                                                                                                                                                                                                                               |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lire un texte (sans compte) | `GET /v1/legal/{expediteurs\|livreurs\|destinataires\|confidentialite}`                                                    | `version` (« 2026-11 »), `title`, `markdown` (titres `#`, listes `-`, tableaux, gras `**`).                                                                                                                                                                      |
| Inscription                 | `POST /v1/auth/otp/verify` avec `terms: { expediteurs: "2026-11", confidentialite: "2026-11" }` (app livreur : `livreurs`) | Le code de connexion signe l’acceptation. Version qui n’est plus en vigueur, confidentialité manquante ou conditions des deux apps à la fois : `409 TERMS_OUTDATED`, le code reste valable.                                                                      |
| À l’ouverture de l’app      | `GET /v1/me/terms?app=client\|rider`                                                                                       | `required` : textes à accepter (vide si tout est à jour) ; `accepted` : versions acceptées et date (copie consultable dans le profil).                                                                                                                           |
| Accepter                    | `POST /v1/me/terms?app=…` avec `{ versions, installationId }`                                                              | Sans code : la session suffit. `versions` : celles affichées ; une version dépassée entre-temps donne `409 TERMS_OUTDATED`. Anciennes apps : `POST /v1/me/terms/code` puis `challengeId` et `code` en plus, encore vérifiés (les deux ou aucun).                 |
| Sans acceptation            | —                                                                                                                          | Expéditeur : `403 TERMS_ACCEPTANCE_REQUIRED` sur `POST /v1/orders` et `/batch`. Livreur : blocage `TERMS` dans `GET /v1/rider/presence`, passage en ligne refusé (`RIDER_NOT_ELIGIBLE`), plus aucune proposition de course, `403` sur l’acceptation d’une offre. |

Preuve gardée sur chaque consentement : version (`expediteurs:2026-11`), date et heure, adresse IP, application et appareil (`user_agent`, `installation_id`), plus une ligne `terms.accepted` au journal d’audit. `POST /v1/me/consents` ne sert plus qu’aux choix `LOCATION` et `MARKETING`.

## Code secret et empreinte digitale

Code à 4 chiffres, comme Orange Money et MTN MoMo, demandé dans les apps pour afficher le solde, retirer de l'argent et supprimer le compte. Haché (scrypt et secret du serveur), jamais gardé en clair.

| Route                                                          | Effet                                                                                                                                                                         |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /v1/me/pin`                                               | `set`, `locked`, `remainingAttempts`.                                                                                                                                         |
| `PUT /v1/me/pin` `{ pin, currentPin? \| challengeId + code? }` | Premier code librement ; ensuite avec le code actuel, ou avec un code `PIN_RESET` reçu (`POST /v1/me/pin/code`). Codes trop simples refusés (`PIN_TOO_SIMPLE` : 1111, 1234…). |
| `POST /v1/me/pin/verify` `{ pin \| biometricKey }`             | Vérifie avant d'afficher le solde.                                                                                                                                            |
| `POST /v1/me/pin/biometric` `{ pin, installationId }`          | Active l'empreinte sur ce téléphone : renvoie une clé gardée dans le stockage chiffré, libérée par le capteur, qui remplace le code.                                          |
| `DELETE /v1/me/pin/biometric?installationId=`                  | Désactive l'empreinte de ce téléphone.                                                                                                                                        |

Une fois le code choisi, `pin` ou `biometricKey` est exigé dans le corps des retraits (`/v1/rider/withdrawals`, `/v1/me/wallet/refund`, `/v1/me/merchant/payouts`) et de la suppression du compte (`/v1/me/deletion`, qui accepte encore le code SMS des anciennes apps). Erreurs : `PIN_REQUIRED`, `PIN_INVALID` (essais restants), `PIN_LOCKED` après 5 erreurs (nouveau code via `PIN_RESET` ; les clés d'empreinte sont effacées), `BIOMETRIC_INVALID`. Sans code choisi, les retraits passent comme avant (anciennes apps) ; les nouvelles apps le font choisir à la première action d'argent.

## Double authentification de l’équipe

Les comptes ayant un rôle d’équipe (`DISPATCHER`, `SUPPORT`, `FINANCE`, `ADMIN`) doivent confirmer un code TOTP (Google Authenticator, Microsoft Authenticator, Aegis…). Sans vérification depuis moins de 12 heures, l’API répond `403 MFA_REQUIRED` sur le back-office, avec `details.enrolled`, et le compte n’a aucun droit d’équipe ailleurs.

1. Premier passage (`enrolled: false`) : `POST /v1/auth/mfa/setup` renvoie `otpauthUrl`, à afficher en QR code, puis `POST /v1/auth/mfa/activate` avec `{ code, refreshToken }`.
2. Ensuite (`enrolled: true`) : `POST /v1/auth/mfa/verify` avec `{ code, refreshToken }`.
3. Les deux renvoient une nouvelle paire de jetons, à utiliser à la place de l’ancienne.

Après 5 codes faux, le second facteur est bloqué 15 minutes (`MFA_LOCKED`). Téléphone perdu : un administrateur appelle `POST /v1/admin/users/{id}/mfa/reset`.

## Données personnelles (loi n° 2024/017)

- `GET /v1/me/export` : toutes les données du compte, en fichier JSON (3 fois par heure au plus).
- Suppression du compte : `POST /v1/me/deletion/code` envoie un code SMS dédié, puis `POST /v1/me/deletion` avec `{ challengeId, code }`. Refusée pour un livreur ou l’équipe (passer par le support), et tant qu’une commande est en cours.
- Les coordonnées des destinataires sont masquées 30 jours après la fin de la commande.
- Trajet des courses : points détaillés effacés 90 jours après la course, sauf litige (ticket ouvert) ou incident (alerte non traitée) ; le résumé (distance, durées, arrêts) reste avec la commande. Le livreur retrouve ses trajets dans `GET /v1/me/export`.

## Trajet des courses (sécurité, litiges, fraude)

Chaque position reçue pendant une course (de l'acceptation à la livraison, au retour ou à l'annulation) est enregistrée, un point toutes les ~10 s ; jamais en dehors d'une course. Les points ne sont jamais modifiés (le compte de l'API n'en a pas le droit).

| Qui     | Route                                                                                                              | Points d'attention                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Livreur | `POST /v1/rider/orders/{id}/track` `{ points: [{ latitude, longitude, recordedAt, accuracy?, speed?, mocked? }] }` | Positions gardées sur le téléphone sans réseau (720 au plus par envoi). Seuls les points de la course sont gardés (`ignored` pour les autres) ; un renvoi est sans effet. `mocked` : position simulée signalée par Android.                                                                                                                                                                                                                                                                          |
| Équipe  | `GET /v1/admin/orders/{id}/track`                                                                                  | Support, dispatch, administrateur : points, résumé et alertes. Chaque consultation est tracée dans le journal d'audit.                                                                                                                                                                                                                                                                                                                                                                               |
| Équipe  | `GET /v1/admin/course-alerts?status=open\|all`, `POST /v1/admin/course-alerts/{id}/acknowledge`                    | Alertes (une par sujet et par course, aussi en temps réel : `ops.course-alert`) : `ACTION_FAR` (enlèvement, livraison, échec ou retour déclaré à plus de 200 m de l'adresse), `LONG_STOP` (plus de 15 min au même endroit avec le colis, loin du vendeur et du client), `MOCK_LOCATION` (position simulée), `TRACK_GAP` (aucune position pendant 20 min), `APPROACH_BONUS` (prime d'approche payée alors que le trajet enregistré jusqu'au vendeur fait moins de la moitié de la distance annoncée). |

## Back-office d'exploitation (H1 à H8)

Le back-office (`apps/backoffice`) appelle l'API depuis son serveur avec le jeton du membre
de l'équipe (second facteur vérifié) ; le navigateur ne voit jamais ce jeton. `GET /me`
indique où en est le second facteur (`staff.mfaEnrolled`, `staff.mfaVerified`).

**Livreur trouvé : qui il est** — `OrderDto.rider` donne nom, téléphone (pendant la course),
type, marque (`vehicleBrand`, liste fixe : Nanfang, Haojue, Sanya… Zongshen, `OTHER`), marque
tapée par le livreur avec `OTHER` (`vehicleBrandOther`, à montrer à la place de « Autre »),
couleur (`vehicleColor`), plaque, et `hasPhoto`. La photo est la pièce « selfie » validée par
l'équipe : `GET /orders/:id/rider-photo` (expéditeur et équipe seulement). Le livreur déclare
sa moto avec `PUT /riders/me/vehicle` : `brand` et `color` **obligatoires**, `brandOther`
(2 à 30 caractères, nettoyé) seulement avec `brand: OTHER` (sinon `400`) ; une marque de la
liste efface l'ancien nom tapé. `POST /riders/apply` accepte aussi `vehicleBrand`,
`vehicleBrandOther` et `vehicleColor` (facultatifs pour les anciennes versions de l'app ; sans
eux, blocage `VEHICLE`). Le livreur lit sa propre photo validée avec `GET /rider/me/photo`
(`404` sans photo validée ; `Cache-Control: private`).

**Véhicules** (PR 119) — `vehicleType` : `MOTORBIKE`, `TRICYCLE`, `CAR`, `VAN` (utilitaire).
`PUT /riders/me/vehicle` accepte `type` (facultatif) ; la marque doit aller avec le type
(`VEHICLE_BRAND_MISMATCH`). `GET /riders/requirements?vehicleType=` donne les pièces de ce
véhicule (par défaut celui du livreur), puis les pièces conseillées avec `optional: true`
(assurance des marchandises de l'utilitaire, `GOODS_INSURANCE`). Nouvelles pièces :
`DRIVING_LICENSE_B`, `TECHNICAL_INSPECTION`. `POST /orders/quote` et chaque livraison de
`POST /orders` acceptent `vehicleType` (facultatif : sans lui, moto, ou tricycle pour un gros
objet) ; le devis renvoie `vehicleOptions` (véhicules ouverts pour cette taille). Erreurs :
`VEHICLE_UNAVAILABLE` (grille en pause), `VEHICLE_NOT_FOR_SIZE` (utilitaire hors gros objet,
voiture pour un gros objet). Le suivi public (`rider`) donne aussi `vehicleBrand`,
`vehicleBrandOther` et `vehicleColor` ; la commande du back-office donne `parcel.vehicleType`
(véhicule prévu). Activer une grille : `POST /admin/pricing-grids/{id}/activate`.

**Preuves montrées à l'expéditeur** — Colis livré : `OrderDto.delivery` (`hasPhoto`,
`codeVerified`, `at`). Livraison impossible : `failure.hasPhoto` et `failure.calls` (appels
au destinataire). La photo de remise ou du lieu : `GET /orders/:id/proof-photo`, pour
l'expéditeur seulement (404 une fois la photo effacée après 90 jours).

**Page de suivi du destinataire** — `PublicTracking.map` : point de livraison, et position du
livreur seulement quand il roule vers le destinataire (jamais l'adresse d'enlèvement).
`deliveryCode` : numéro masqué, heure d'envoi, renvois restants ; le code n'est jamais renvoyé
par l'API. `POST /public/tracking/:token/delivery-code` : nouveau code au numéro du
destinataire (3 fois au plus, 2 min d'écart ; `DELIVERY_CODE_RESEND_LIMIT`,
`DELIVERY_CODE_RESEND_TOO_SOON`, `DELIVERY_CODE_NOT_ACTIVE`), compteur partagé avec le renvoi
demandé par le livreur. `paymentFailed` : dernière demande Mobile Money refusée (30 min), avec
sa raison codée `failureCode` : `INSUFFICIENT_FUNDS` (solde insuffisant), `OPERATOR_REFUSED`
(refus de l'opérateur sans cause précise : solde, code secret ou demande refusée ; texte de
Sebpay), `DECLINED`, `EXPIRED`, `UNKNOWN`. Mêmes valeurs dans `failureCode` des paiements et
`lastFailureCode` de l'encaissement.

**Chiffres du profil** — `GET /me/stats` : livraisons réussies (`delivered`), taux de
réussite (`successRate`, livrées sur livrées + retournées, null avant la première course
terminée) et date d'arrivée (`memberSince`).

**Messages expéditeur ↔ livreur** — `GET/POST /orders/:id/messages` (500 caractères, 20 par
minute). Écriture tant que la course est en cours (`CONVERSATION_CLOSED` ensuite) ; l'équipe
lit sans écrire. Chaque message part en direct (`order.message`) et en notification ; ouvrir la
conversation marque lus les messages reçus. Effacés après 90 jours, et avec le compte.

**Support en direct** — une réponse de l'équipe envoie `support.message` (`ticketId`) à
l'utilisateur : la demande ouverte se met à jour seule. L'équipe reçoit `ops.support-message` ;
le back-office relit la demande ouverte toutes les 4 s.

**Livreur muet pendant une course** (balayage toutes les 15 s) : aucun signe du téléphone
(position, même ancienne rejouée au retour du réseau) depuis `RIDER_SILENT_WITHDRAW_SECONDS`
(180 par défaut) :

- colis pas encore enlevé (`ASSIGNED`) : la course repart en recherche sans frais pour
  l'expéditeur, l'argent mis de côté sur le solde du livreur est libéré, une alerte
  `RIDER_SILENT` est créée (comptée dans `silentWithdrawals` de la fiabilité), le livreur ne
  revoit pas la course ; il reçoit `RIDER_ORDER_SILENT_WITHDRAWN`, l'expéditeur
  `ORDER_RIDER_REPLACED` ;
- colis à bord : rien n'est réattribué ; l'expéditeur reçoit une fois `ORDER_RIDER_NO_SIGNAL`
  (l'équipe suit le livreur « sans signal » sur la carte).

L'app livreur renvoie sa dernière position toutes les 30 s même immobile, et affiche hors
réseau le temps restant avant le retrait (`silentWithdrawSeconds` dans `GET /rider/config`).

**Choix du livreur** : les plus proches d'abord ; pour les 10 mieux placés, l'ordre suit la
distance par les rues (OSRM, table), le vol d'oiseau en repli. La distance annoncée et la
prime d'approche ne changent pas.

**Carte en direct (H1)** : `GET /admin/live-map` (`ADMIN`, `DISPATCHER`, `SUPPORT`), lue
toutes les 5 secondes par le back-office. Elle donne :

- les livreurs validés et ceux en course : `FREE` (en ligne, sans course), `ON_COURSE`,
  `OFFLINE`, dernière position (gardée 15 min), `signalLost` quand un livreur en ligne
  n'envoie plus de position depuis `RIDER_POSITION_TTL_SECONDS` ;
- les commandes en cours (les programmées une heure avant leur départ) avec leur retard :
  `NO_RIDER` (recherche au-delà de `DISPATCH_ALERT_AFTER_SECONDS`), `PICKUP` (pas enlevée
  `LATE_PICKUP_MINUTES` après l'attribution, 25 par défaut), `DELIVERY` (pas livrée après
  le trajet estimé à 300 m/min plus `LATE_DELIVERY_MARGIN_MINUTES`, 15 par défaut ; après
  un échec, le compte repart de l'échec) ; `awaitingValidation` (remise sans code à valider)
  et `awaitingDecision` (échec, choix de l'expéditeur attendu) ;
- les alertes de sécurité non closes et les alertes de trajet pas encore vues.

Avec OSRM (`OSRM_URL`), chaque livreur porte aussi `roadPosition` : sa position ramenée sur
la rue la plus proche (à moins de 40 m, sinon null), calculée une fois par nouvelle position.

**Course d'un livreur sur la carte** : `GET /admin/riders/{riderId}/trail?orderId=`
(mêmes rôles). Pour la course en cours (la plus récente, ou `orderId`) : `traveled`, le
chemin parcouru depuis l'acceptation, recalé sur les rues par OSRM (`match`) ou, à défaut,
les positions GPS reliées (`onRoads: false`) ; `remaining`, l'itinéraire routier jusqu'au
prochain arrêt (vendeur, client, ou rien si une décision est attendue après un échec), avec
distance et durée prudente (au moins 18 km/h de moyenne). Rien en dehors des courses : seul
le trajet enregistré pendant la course est lu.

**Livreurs (H3)** (dispatch et administrateurs) :

- `GET /admin/riders?view=&q=&limit=&cursor=` : vues `TO_REVIEW` (candidature en attente ou
  pièce envoyée à examiner), `PENDING`, `ACTIVE`, `SUSPENDED`, `REJECTED`, `ALL` ; recherche
  par nom, numéro (saisie en chiffres) ou plaque (avec ou sans espaces) ; `counts` donne le
  nombre de livreurs par vue. Chaque livreur porte ses pièces, la note moyenne,
  les courses livrées en 30 jours et les pièces qui expirent dans les 30 jours.
- Un candidat est validé (`decision: APPROVE`) dès que toutes ses pièces exigées sont
  validées ; aucun entretien n'est demandé.
- `GET /admin/riders/{id}/reliability` : sur 30 jours et depuis l'inscription, propositions
  acceptées, refusées ou sans réponse, courses livrées et à l'heure, échecs déclarés, colis
  refusés à l'enlèvement, notes, temps en ligne, alertes de course et SOS ; historique des
  décisions lu dans le journal d'audit (pièces examinées, validation, refus,
  suspension, réactivation, suspension faute de dépôt, seuil de retrait gratuit).
- Le back-office ouvre une pièce (`GET /admin/kyc-documents/{id}/file`, consultation tracée)
  dans un onglet isolé : images seulement affichées, PDF téléchargés.

**Service client (H6)** :

- Apps (tout utilisateur connecté) : `POST /support/tickets` (`category`, `subject`,
  `message`, `orderId` d'une commande qu'il envoie, reçoit ou livre), `GET /support/tickets`,
  `GET /support/tickets/{id}`, `POST /support/tickets/{id}/messages`. Cinq demandes en cours
  au plus (`TICKET_LIMIT_REACHED`) ; colis perdu et paiement en priorité haute ; une demande
  résolue est rouverte par une réponse du client, une demande close ne l'est plus
  (`TICKET_CLOSED`). Les notes internes ne sont jamais renvoyées.
- Back-office (support et administrateurs) : `GET /admin/support/tickets?view=&q=` (vues
  `TO_HANDLE`, `MINE`, `URGENT`, `RESOLVED`, `ALL` ; recherche par `SUP-…`, commande,
  téléphone ou sujet ; urgentes puis plus anciennes d'abord ; `counts` par vue),
  `POST /admin/support/tickets` (après un appel : `phone` et/ou `orderReference`, même pour une
  personne sans compte ; la demande est confiée à qui l'ouvre), `GET /admin/support/tickets/{id}`,
  `POST /admin/support/tickets/{id}/messages` (`internal` : note interne ; sinon le client est
  prévenu par notification, à défaut par SMS `SUPPORT_REPLY` ; sans l'app, `requesterHasApp`
  est faux et le back-office demande à l'équipe d'appeler la personne), `PATCH /admin/support/tickets/{id}`
  (`status`, `priority`, `assigneeId`, tracé).
- Litiges (support, dispatch, administrateurs) : `GET /admin/support/orders/{id}/evidence`
  (preuves : heure, position, code vérifié, photo, appels du livreur avant un échec ; notes ;
  photo du colis ; points du trajet), `GET /admin/support/proofs/{id}/photo` et
  `GET /admin/support/orders/{id}/parcel-photo` (consultations tracées).

**Commandes (H2)** :

- `GET /admin/orders?q=&view=&from=&to=&riderId=&limit=&cursor=` (dispatch, support,
  administrateurs) : recherche par référence, numéro ou nom du destinataire, expéditeur ou
  boutique ; vues `all`, `active`, `problems` (échec en attente, recherche sans livreur
  signalée, remise sans code, alerte de trajet non vue, retard), `delivered`, `cancelled`
  (annulées ou retournées) ; jours de création à l'heure de Douala ; du plus récent au plus
  ancien, avec le total.
- `GET /admin/orders/{id}` : fiche complète (colis, personnes, arrêts, prix et parts,
  encaissement, échec, historique des statuts avec l'auteur, preuves, alertes de trajet,
  notes internes, actions possibles).
- `POST /admin/orders/{id}/notes` : note interne (jamais montrée aux clients ni aux
  livreurs).
- `POST /admin/orders/{id}/cancel` (dispatch, administrateurs) : annulation avant
  l'enlèvement, raison obligatoire, tracée et envoyée à l'expéditeur. Aussi après
  l'enlèvement (`PICKED_UP`, `IN_DELIVERY`, `DELIVERY_FAILED`, décision du 14/12) : tout ce
  que l'expéditeur avait payé lui revient (solde Tara, ou compte habituel), le livreur n'est
  pas payé (frais reçus en espèces repris sur son solde), notification
  `RIDER_ORDER_CANCELLED_CARRIED` au livreur ; refusé (409 `ORDER_CANCEL_PAYMENT_STARTED`)
  si le destinataire a déjà payé (frais ou vente, espèces comprises) ou a un paiement Mobile
  Money en cours. La réattribution
  passe par `GET /admin/orders/{id}/candidates` et `POST /admin/orders/{id}/assign`.

## Couverture des exigences de la phase 1

| Exigence | Routes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A1       | `POST /auth/otp`, `POST /auth/otp/verify`, `POST /auth/refresh`, `POST /auth/logout` ; réglages de l'app expéditeur sans connexion : `GET /public/config`                                                                                                                                                                                                                                                                                                                                                    |
| A2       | `GET /me`, `PATCH /me`, `PUT /me/merchant`                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| A3       | `GET /riders/requirements` (pièces exigées, libellés FR/EN, alternatives, date d'expiration demandée), `POST /riders/apply` (garant facultatif, contact d'urgence facultatif), pièce refusée : push `RIDER_DOCUMENT_REJECTED` au livreur avec le motif, `GET /riders/me`, `POST /riders/me/documents`, `PUT` et `DELETE /riders/me/emergency-contact` ; back-office : `GET /admin/riders`, `POST /admin/kyc-documents/{id}/review`, `POST /admin/riders/{id}/decision`, `GET /admin/kyc-documents/{id}/file` |
| A4       | `PATCH /me` (`locale`) et `Accept-Language`                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| A5       | Tâche quotidienne à 7 h : pièces échues en `EXPIRED`, SMS 30, 7 et 1 jours avant                                                                                                                                                                                                                                                                                                                                                                                                                             |
| B1, B6   | `GET /zones`, `POST /addresses` (refus `OUT_OF_SERVICE_AREA`, quartier déduit, `motorbikeRestricted`) ; back-office : `POST /admin/zones`, `PATCH /admin/zones/{id}`                                                                                                                                                                                                                                                                                                                                         |
| B2       | `POST /media` puis `photoKey` / `voiceNoteKey` dans l'adresse                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| B3       | `POST /location-links`, `GET /location-links`, `GET /location-links/{id}` ; page publique : `GET` et `POST /public/location-links/{token}` ; point placé : push `LOCATION_LINK_SUBMITTED` et événement temps réel `location-link.submitted` à l'expéditeur                                                                                                                                                                                                                                                   |
| B4, B5   | `GET /addresses`, `DELETE /addresses/{id}`, `GET /recipients` (`lastAddress.verifiedAt` après une livraison réussie)                                                                                                                                                                                                                                                                                                                                                                                         |
| C1, C3   | `POST /orders` (`scheduledFor` entre 30 minutes et 7 jours ; nature du contenu `packageContents` et précision `packageDescription`, montrées au livreur), `GET /orders` (`scope=active` en cours, `scope=history` terminées), `GET /orders/{id}`, `POST /orders/{id}/cancel`, `POST /orders/{id}/pickup-code`                                                                                                                                                                                                |
| C2       | `POST /orders/quote`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| C4       | `POST /orders/batch` (1 à 10 livraisons, un seul code d'enlèvement)                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| C5, F2   | SMS au destinataire ; page publique (apps/tracking) : `GET /public/tracking/{token}` (statut, étapes, livreur et son numéro quand il vient vers le destinataire, heure estimée d'après sa dernière position, somme à payer à la porte, demande Mobile Money en cours), `POST /public/tracking/{token}/response`                                                                                                                                                                                              |
| C6       | `promoCode` dans le devis et la commande, `referralCode` à l'inscription ; back-office : `/admin/promo-codes`                                                                                                                                                                                                                                                                                                                                                                                                |
| C7       | Back-office : `GET` et `POST /admin/pricing-grids`, `POST /admin/pricing-grids/{id}/activate`, `PATCH /admin/pricing-grids/{id}/surcharges/{code}`                                                                                                                                                                                                                                                                                                                                                           |

`POST /admin/orders/{id}/transition` permet aux opérations de forcer un statut en cas d'incident (tracé dans le journal d'audit).

## Repères de la carte (PR 83, 104, 105)

- `GET /v1/map/landmarks` (apps, connecté) et `GET /v1/public/landmarks` (page web, sans
  connexion, 60 par minute) : repères actifs `{ id, name, latitude, longitude }` et `version`,
  qui change à chaque ajout ou retrait.
- `GET/POST /v1/admin/landmarks`, `DELETE /v1/admin/landmarks/{id}` : l'équipe (ADMIN,
  DISPATCHER) ajoute un repère dans la zone desservie ou le retire (gardé pour l'historique).
- `POST /v1/rider/landmarks` (livreur) `{ name, latitude, longitude }` : propose un repère ;
  `{ status: 'SENT' }`, ou `ALREADY_KNOWN` (même nom à moins de 150 m, publié ou en attente) ;
  hors zone `OUT_OF_SERVICE_AREA` (422) ; au plus 10 par 24 h `LANDMARK_PROPOSAL_LIMIT` (429).
  Le repère reste inactif (`pending`) jusqu'à la décision de l'équipe.
- `GET /v1/admin/landmarks/pending`, `POST /v1/admin/landmarks/{id}/approve` `{ name? }`,
  `POST /v1/admin/landmarks/{id}/reject` (ADMIN, DISPATCHER) : propositions à vérifier, avec le
  prénom et l'initiale du livreur ; déjà traité : `LANDMARK_NOT_PENDING` (409) ; actions tracées.
- Pré-remplissage OpenStreetMap : `pnpm --filter @tara/api db:landmarks` (lancé aussi par
  `tara update`), depuis `apps/api/prisma/data/douala-reperes-osm.json` ; un repère importé
  porte son identifiant OSM (`osm_id`), n'est jamais ajouté deux fois ni remis après un retrait.

## Cycle de vie d'une commande à sa création

- Paiement en espèces ou par le destinataire, sans créneau : la commande passe aussitôt en `SEARCHING_RIDER`.
- Prépaiement Mobile Money ou portefeuille : elle reste en `CREATED` jusqu'au paiement (phase 3).
- Créneau programmé : elle reste en `CREATED` et part en recherche de livreur 20 minutes avant le créneau.

Le code d'enlèvement (4 chiffres) n'est renvoyé qu'une fois, à la création ; s'il est perdu, `POST /orders/{id}/pickup-code` en génère un nouveau. Le code de livraison est créé à l'enlèvement et envoyé au destinataire (WhatsApp, ou SMS en repli). Après 5 codes faux saisis par le livreur, le code est bloqué : nouveau code d'enlèvement par l'expéditeur, validation de la livraison par le support.

## Photo du colis analysée

1. L'app envoie la photo : `POST /v1/media` avec `kind=PARCEL_PHOTO` (image, 1 Mo au plus).
2. `POST /v1/orders/parcel-analysis` `{ photoKey }` renvoie une proposition à faire confirmer : `suggestion` (taille `S`…`XL` ou `BULKY`, nature, précision en quelques mots, fragile), `prohibited` (objets interdits que la photo semble montrer, avec leur libellé), `isParcel` (faux : photo à reprendre) et `confidence`. Une photo n'est analysée qu'une fois (la même réponse ensuite). `503 PARCEL_ANALYSIS_UNAVAILABLE` ou `429 PARCEL_ANALYSIS_LIMIT` (`PARCEL_ANALYSIS_PER_HOUR` par compte) : l'expéditeur choisit lui-même.
3. La commande porte `parcelPhotoKey`. Si l'analyse a signalé un objet interdit, l'avertissement suit la commande : `parcelWarning` pour le livreur (avec `hasParcelPhoto` et `GET /v1/rider/orders/{id}/parcel-photo` tant que la course est en cours) et `parcel.aiWarning` au back-office.

Moteur : `PARCEL_VISION_PROVIDER=claude` (vision de Claude, `ANTHROPIC_API_KEY`, modèle `PARCEL_VISION_MODEL`, `claude-opus-5-5` par défaut, effort bas, sortie structurée), `fake` en développement, `none` pour couper l'analyse. Seule la photo est envoyée, jamais le nom ni le numéro.

## Modèle de prix : tarif pro et primes des livreurs (H4)

Tout se règle au back-office, sans nouvelle version des apps : le devis est toujours calculé par le serveur et affiché avant la commande.

- **Grille de lancement de Douala** (moto) : 1 000 F jusqu'à 5 km, +100 F par km commencé jusqu'à 10 km (paliers d'un km), puis +50 F par km (`perKmBeyondLastTier`). Part du livreur : 70 % (`riderShareBps: 7000`, valeur par défaut d'une grille).
- **Tarif pro** : une boutique (mode marchand) a une remise selon ses livraisons réussies du mois en cours, heure du Cameroun (par défaut −10 % dès 100, −15 % dès 300). Arrondie à 50 F, prise sur la part de Tara (la part du livreur ne change pas). Jamais cumulée avec un code promo : le plus avantageux est retenu, et un code moins avantageux n'est pas consommé. Le devis renvoie `discountSource` (`PROMO`, `VOLUME` ou `null`) et `proDiscountBps` ; la commande garde `proDiscountBps`.
- **Prime d'approche** : quand le vendeur est au-delà d'une distance (3 km par défaut) du livreur au moment de la proposition, Tara ajoute un montant (200 F par défaut).
- **Prime de renfort** : montant ajouté à chaque course proposée pendant une période (pluie, heures de pointe), au lieu d'augmenter le prix du client. Plusieurs primes qui se chevauchent ne se cumulent pas : la plus forte s'applique.
- Les primes sont annoncées dans la proposition (`approachBonus`, `boostBonus` ; `riderEarning` est le gain total), figées sur la commande quand le livreur accepte (ou quand le dispatch l'attribue, depuis sa dernière position), remises à zéro s'il rend la course, et payées à la livraison sur le compte `platform:expense:rider_bonuses`. La course vue par le livreur (`GET /rider/orders/{id}`) en donne aussi le détail (`approachBonus`, `boostBonus`, compris dans `riderEarning`), pour l'écran de gain.

Routes (`ADMIN`, double authentification) : `GET` et `PUT /admin/pricing-settings/{ville}` (paliers du tarif pro, montant et seuil de la prime d'approche ; `updatedAt: null` tant que les valeurs validées s'appliquent), `POST /admin/pricing-grids/simulate` (prix, part du livreur et part de Tara d'une grille en projet pour quelques distances). Primes de renfort (`ADMIN` ou `DISPATCHER`) : `GET` et `POST /admin/rider-boosts`, `POST /admin/rider-boosts/{id}/cancel` (les courses déjà acceptées gardent leur prime). Une prime créée par un répartiteur est signalée par SMS aux administrateurs.

Boutiques (`ADMIN`, `FINANCE`) : `GET /admin/merchants?q&page` (les plus actives du mois d'abord : livraisons réussies du mois, tarif pro atteint, solde, dernière commande ; `onProRate` compte les boutiques au tarif pro), `GET /admin/merchants/{id}` (30 derniers jours, prochain palier du tarif pro, dernières commandes et reversements). Zones : `GET /admin/zones` liste aussi les zones coupées ; `GET /admin/zones/map` donne les contours de toutes les zones (quartiers et zones coupées compris) pour la carte où l'équipe dessine une nouvelle zone (`POST /admin/zones`, contour vérifié : `422 ZONE_GEOMETRY_INVALID` s'il se croise).

## Indicateurs (H7)

`GET /admin/metrics?days=7|30|90` (toute l'équipe ; 30 par défaut), heure du Cameroun, comparés à la période précédente de même durée : livraisons réussies par jour (avec échecs, retours, annulations), taux de réussite (livrées / livrées + retournées) et réussite au premier passage, délais médians et « 9 sur 10 » (trouver un livreur, trajet, total ; hors courses programmées, horodatages incohérents écartés), reversements aux boutiques faits le jour même, livreurs actifs et courses par livreur et par jour, cinq livreurs les plus actifs, fidélité des boutiques (actives la période d'avant et encore actives), journées du contrôle des comptes avec écarts, note moyenne reçue par les livreurs et livreurs sous 4/5.

`GET /admin/metrics/growth?months=6|12&month=AAAA-MM` → `Growth` (H11b, **ADMIN et FINANCE**
seulement ; 6 mois par défaut, mois du classement par défaut : le mois en cours). Par mois du
Cameroun : gains lus dans le grand livre et classés par origine (`taraOrders`, `agencies` :
commission des écritures `AGENCY_SETTLED`, `agencySms`, `codFees`, `mobileMoneyFees`), coûts
(`providerFees`, `promotions`, `goodwill`, `riderBonuses`, `unpaidReturns`), `net`, courses
livrées, nouveaux expéditeurs (première course du mois), nouveaux livreurs (validés dans le
mois) ; classement des agences du mois (`byOwnRiders`, `byTaraRiders`, `turnover`, `taraShare`,
`riders`) ; 8 derniers virements « Recettes Tara » avec l'issue de l'envoi.

## Équipe et audit (H8)

Routes `ADMIN` (double authentification) :

- `GET /admin/team` : membres de l'équipe, rôles, double authentification configurée ou non, dernière connexion.
- `POST /admin/team` `{ phone, fullName, roles }` : donne l'accès à un numéro (compte créé s'il n'existe pas, sinon rôles ajoutés). La personne se connecte ensuite au back-office avec son numéro et configure sa double authentification.
- `PUT /admin/team/{userId}/roles` : remplace les rôles d'équipe ; les sessions du membre sont fermées pour que les nouveaux droits s'appliquent tout de suite.
- `DELETE /admin/team/{userId}` : retire l'accès (rôles d'équipe, sessions, double authentification). Il reste toujours un administrateur (`422 TEAM_LAST_ADMIN`) et personne ne retire ses propres droits d'administrateur (`422 TEAM_SELF_DEMOTION`).
- `GET /admin/audit-log?entityType&entityId&actorId&cursor&limit` : journal des actions sensibles, les plus récentes d'abord, avec l'auteur, l'avant et l'après ; `entityTypes` liste les types d'objets présents pour le filtre. Le journal ne peut être ni modifié ni effacé (règle de la base de données).

## Agences partenaires (H11-1)

Seule la marque Tara est visible : rien de ces routes n'est renvoyé aux expéditeurs, aux
destinataires ni à la page de suivi.

- `GET /riders/agency?code=` (compte connecté) : agence d'un code tapé à l'inscription,
  `{ code, name }` ; saisie souple (minuscules, espaces, sans tiret). Code inconnu ou agence
  suspendue : même réponse `404 AGENCY_CODE_UNKNOWN`. Après 5 erreurs en une heure (ici ou à
  l'inscription), `429 AGENCY_CODE_LOCKED` pendant une heure, même pour un bon code.
- `POST /riders/apply` accepte `agencyCode` (facultatif, mêmes vérifications, compte comme
  essai) ; `RiderProfile.agency` donne `{ name }` ou `null`.
- `GET /admin/agencies` (ADMIN, DISPATCHER, FINANCE) : agences avec code, part de Tara
  (`taraShareBps`, 2000 = 20 %), état, nombre de livreurs et de boutiques.
- `POST /admin/agencies` `{ name, managerName, managerPhone, rccm?, niu?, address?, taraShareBps? }`
  (ADMIN) : responsable obligatoire (mobile camerounais, renvoyé en `+237…`), RCCM, NIU et
  adresse facultatifs (texte vide : non renseigné) ; code tiré au hasard
  (« ABC-2345 », sans O, 0, I ni 1) ; 20 % par défaut.
- `PATCH /admin/agencies/{id}` `{ name?, taraShareBps?, status?, managerName?, managerPhone?,
rccm?, niu?, address? }` (ADMIN) : journalisé (avant et après).
- `PUT /admin/riders/{riderId}/agency` `{ agencyId | null }` (ADMIN, DISPATCHER) : correction
  par l'équipe ; `409 AGENCY_SUSPENDED` vers une agence suspendue. Journalisé
  (`rider.agency_changed`). `AdminRider.agency` : `{ id, name, code }` ou `null`.
- `PUT /admin/merchants/{merchantId}/agency` `{ agencyId | null }` (ADMIN) : journalisé
  (`merchant.agency_changed`). `AdminMerchant(Row).agency` comme ci-dessus.

## Agences partenaires : pièces et niveaux (H11-1b)

États : `PENDING` (en attente, code inactif), `STARTER` (démarrage encadré, niveau 1),
`VERIFIED` (vérifiée, niveau 2), `SUSPENDED`. Un code n'inscrit personne hors `STARTER` et
`VERIFIED` (`404 AGENCY_CODE_UNKNOWN`, comme un code inconnu). Niveau 1 : `409 AGENCY_FULL`
au-delà des limites ou en mode restreint (inscription par code, rattachement par l'équipe).

- `GET /admin/agencies` ajoute `selfRegistered`, `starterAt`, `papersDueAt`, `restricted`,
  `pendingDocuments`. `GET /admin/agencies/{id}` (ADMIN, DISPATCHER, FINANCE) : fiche complète
  (`documents`, `requirements` des deux niveaux, prolongation, dernier changement de niveau).
- `PATCH /admin/agencies/{id}` : `status` n'accepte plus que `SUSPENDED` ; livreurs et
  boutiques passent chez Tara (`agency.suspended`, nombre au journal).
- `POST /admin/agencies/{id}/level` `{ level: STARTER | VERIFIED }` (ADMIN) : `409
AGENCY_DOCUMENTS_MISSING` (liste des pièces) ; niveau 1 : délai de 30 jours pour RCCM et NIU,
  code envoyé par SMS au responsable.
- `POST /admin/agencies/{id}/extension` `{ reason }` (ADMIN) : +30 jours, une seule fois
  (`409 AGENCY_EXTENSION_USED`).
- `POST /admin/agencies/{id}/documents` (multipart `file`, `type`, `expiresOn?`, ADMIN,
  DISPATCHER) : dépôt par l'équipe ; `GET /admin/agency-documents/{id}/file` (consultation
  tracée) ; `POST /admin/agency-documents/{id}/review` `{ decision, rejectionReason?, expiresOn? }`.
- `GET|PATCH /admin/agencies/settings` : limites du niveau 1 (`starterMaxRiders` 5,
  `starterMaxMerchants` 10, `starterDailyCashLimit` 150 000 (appliqué avec H11-3),
  `starterWithdrawalsPerWeek` 1, `smsFeePerOrder` 50).
- Page publique (sans compte, en-tête `x-agency-session`) : `POST /public/agency-portal/code`
  `{ phone }` (code SMS), `POST /public/agency-portal/session` `{ challengeId, code }` (session
  de 2 h), `DELETE /public/agency-portal/session`, `GET /public/agency-portal/me`,
  `POST /public/agency-portal/agency` `{ name, managerName, address, rccm?, niu?,
acceptedNotice: true }` (une agence par numéro), `POST /public/agency-portal/documents`
  (multipart, 20 pièces en attente au plus).

## Compte des agences partenaires (H11-2)

Page publique (en-tête `x-agency-session`, agence du numéro de la session) :

- `PUT /public/agency-portal/customer-phone` `{ phone | null }` → 204 : numéro du service client,
  montré aux destinataires (`customerPhone` dans `AgencyPortal` et `Agency`) ; `null` le retire.
  `GET /public/tracking/{token}` rend `contact` `{ agency, who: AGENCY | TARA, phone }` : agence du
  livreur, sinon support Tara (`SUPPORT_PHONE`, à défaut `SAFETY_HOTLINE_PHONE`) ; `null` avant
  qu'un livreur ait la course et après le délai de réclamation.
- `GET /public/agency-portal/account` → `AgencyAccount` : `balance`, `reserved` (part de Tara
  mise de côté), `cashWithRiders`, `taraSharePercent`, `smsFeePerOrder`, `payoutPhone`,
  `payoutOperator`, `payoutHoldUntil`, `minimumWithdrawal`, `withdrawalsPerWeek` et
  `withdrawalsLeft` (niveau 1 ; `null` : sans limite), `frozen` (`RESTRICTED` ou `null`),
  `openPayout`, `pin { set, lockedUntil }`.
- `GET /public/agency-portal/account/history?limit&cursor` → mouvements (`WalletLine`).
- `PUT /public/agency-portal/account/pin` `{ pin, currentPin? | challengeId? + code? }` : le
  premier librement, ensuite avec l'actuel ou un code SMS (`POST /public/agency-portal/code`).
  `400 PIN_TOO_SIMPLE`, `403 PIN_INVALID { remaining }`, `403 AGENCY_PIN_LOCKED { until }`
  (5 erreurs : 30 minutes).
- `POST /public/agency-portal/account/topups` `{ amount ≥ 1000, phone, operator, key }` →
  `Payment` (`AGENCY_TOPUP`, frais Mobile Money en plus).
- `PUT /public/agency-portal/account/payout-phone` `{ phone, operator, pin }` : un changement
  gèle les retraits `PAYOUT_HOLD_HOURS`.
- `POST /public/agency-portal/account/withdrawals` `{ amount?, pin, key }` → `Payout`
  (`AGENCY`, frais de retrait payés par l'agence). `422 AGENCY_PAYOUT_PHONE_REQUIRED`,
  `PAYOUT_ON_HOLD`, `AGENCY_WITHDRAWAL_LIMIT { perWeek }` (niveau 1),
  `AGENCY_WITHDRAWALS_FROZEN` (mode restreint), `PAYOUT_TOO_SMALL`, `INSUFFICIENT_BALANCE`.

**Mes livreurs et alerte de solde (H11-4)**, même session `x-agency-session` :

- `GET /public/agency-portal/activity?months=6|12` → `AgencyActivity` (H11b) : par mois,
  courses de l'agence faites par ses livreurs (`byOwnRiders`, réglées à l'agence) et par des
  livreurs Tara (`byTaraRiders`), chiffre d'affaires (`turnover`), part de Tara prise
  (`taraShare` : taux, SMS, frais Mobile Money), `net` ; ses 5 meilleurs livreurs (courses,
  délai médian enlèvement → remise, note). Jamais les chiffres d'une autre agence.
- `GET /public/agency-portal/riders` → `AgencyRiderList` : livreurs inscrits avec le code de
  l'agence (nom, téléphone, véhicule, `state` `TO_CONFIRM` | `WAITING_TARA` | `ACTIVE` |
  `SUSPENDED` | `REJECTED`, `vouchedAt`) ; jamais leurs pièces.
- `GET /public/agency-portal/riders/:id/photo` : dernière photo du visage (non refusée),
  `Cache-Control: no-store` ; `404` hors de l'agence.
- `POST /public/agency-portal/riders/attestation` `{ checksRiders: true }` → 204 : attestation
  « je vérifie les pièces de mes livreurs » et « j'assume seule la responsabilité de mes livreurs,
  de leurs colis et du règlement de tout litige », datée (`AgencyPortal.agency.ridersAttestedAt`).
  Une attestation d'avant le 21/12/2026 (texte 2026-12.5 de l'avocat) ne compte plus : `null`,
  et l'agence atteste de nouveau.
- `POST /public/agency-portal/riders/:id/vouch` `{ seen: true }` → 204 : « c'est mon livreur,
  pièces et véhicule vus ». `422 AGENCY_ATTESTATION_REQUIRED`, `409
AGENCY_RIDER_ALREADY_VOUCHED`, `404 AGENCY_RIDER_NOT_FOUND`, `409 AGENCY_SUSPENDED`.
- `POST /public/agency-portal/riders/:id/disown` → 204 : le livreur quitte l'agence et
  redevient livreur de Tara (SMS `RIDER_AGENCY_DISOWNED`).
- `AgencyAccount.lowBalance { threshold, below }` : seuil de 10 courses en espèces.
- Back-office : `AdminRider.agencyVouchedAt` ; `POST /admin/riders/:id/decision`
  `APPROVE` d'un livreur d'agence non reconnu : `422 RIDER_AGENCY_NOT_VOUCHED`.

Back-office (ADMIN, DISPATCHER, FINANCE) : `GET /admin/agencies/{id}/account` et
`GET /admin/agencies/{id}/account/history`. `AgencySettings.smsFeePerOrder` (50 F) dans
`GET|PATCH /admin/agencies/settings`. `AdminPayout.beneficiary` peut valoir `AGENCY` (le nom
de l'agence dans `owner.shopName`).

Commandes : une course d'un expéditeur rattaché à une agence active est réglée comme décrit
dans `docs/DECISIONS.md` (« Compte de l'agence »), sans changement des routes de commande.

## Gros objets (frigo, cuisinière, matelas…)

- Taille `BULKY` (« Gros objet ») : la course se fait en tricycle ou en voiture, jamais à moto. Le prix vient de la grille **tricycle** de la ville (`vehicleType: TRICYCLE` dans `POST /admin/pricing-grids`), distincte de la grille moto ; le devis renvoie `vehicleType`.
- `loadingHelp: true` (devis et commande) : l'expéditeur demande deux personnes pour charger ; le supplément `HANDLING` de la grille s'ajoute. Sans effet sur un colis ordinaire.
- Pas de grille tricycle active dans la ville : devis et commande refusés (`422 BULKY_UNAVAILABLE`).
- Attribution : un livreur à moto est écarté (`VEHICLE` dans `GET /admin/orders/{id}/candidates`), y compris à la main (`422 VEHICLE_NOT_SUITABLE`).
- Colis non conforme à l'enlèvement (trop grand, trop lourd, pas ce qui a été déclaré, objet interdit) : le livreur le refuse par `POST /v1/rider/orders/{id}/refuse-parcel` (motif, photo obligatoire, note facultative), pour tout colis et pas seulement les gros objets. La commande est annulée, la photo gardée comme preuve (`PICKUP_REFUSED`), et l'expéditeur paie le déplacement : le montant des frais de nouvelle tentative figés à la commande (`retryFee`), partagé comme une course entre le livreur et Tara. Après l'enlèvement : `409 PARCEL_REFUSAL_NOT_ALLOWED`.

## Attribution des courses (D1 à D4)

1. Dès qu'une commande passe en `SEARCHING_RIDER`, elle est proposée au livreur en ligne le mieux placé : distance d'approche, courses en cours, espèces détenues et note.
2. Il a 30 secondes pour répondre. Refus ou silence : la course part au suivant. Après 3 tours sans preneur, elle est diffusée à 5 livreurs à la fois ; le premier qui accepte l'emporte.
3. Le rayon de recherche s'élargit (3, 5, 8 puis 12 km). Sans livreur, nouvelle tentative toutes les 20 secondes ; après 5 minutes, le dispatch est alerté (temps réel et SMS d'astreinte), une seule fois.
4. Sont exclus : pièces manquantes ou expirées, plafond d'espèces atteint (en comptant les espèces de la course), 2 courses déjà en cours, une autre proposition en attente, véhicule trop petit pour un gros objet, alerte SOS encore ouverte (le livreur redevient disponible quand l'équipe clôt l'alerte). Un livreur qui a refusé ou rendu la course ne la revoit pas.

Le dispatcheur voit les livreurs proches et la raison de chaque exclusion (`GET /admin/orders/{id}/candidates`), l'historique des propositions (`GET /admin/orders/{id}/dispatch`), et peut attribuer ou réattribuer à la main (`POST /admin/orders/{id}/assign`) ; le livreur retiré est prévenu.

Tous les délais sont réglables par variables d'environnement (`DISPATCH_*`, voir `.env.example`).

## Application livreur (E1 à E9)

Toutes les routes sont sous `/v1/rider` et réservées au rôle `RIDER`.

| Étape                 | Route                                                                                                                                                                  | Points d'attention                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Réglages de l'app     | `GET /config`                                                                                                                                                          | Pays, indicatif, devise, opérateurs Mobile Money, délai des propositions, ligne de secours Tara (`SAFETY_HOTLINE_PHONE`) et du support (`SUPPORT_PHONE`, facultatif), règles d'échec (`failurePolicy` : appels exigés, écart, délai de décision), numéros d'urgence (`emergencyNumbers` : police 117, pompiers 118, SAMU 119 par défaut, `EMERGENCY_*_NUMBER`). Gardés sur le téléphone pour l'usage hors connexion.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| En ligne / hors ligne | `PUT /presence`, `GET /presence`                                                                                                                                       | Passage en ligne refusé (`RIDER_NOT_ELIGIBLE`) si une pièce manque ou a expiré, si des espèces n'ont pas été déposées dans le délai (`CASH_OVERDUE`), si les conditions ne sont pas acceptées (`TERMS`) ou si la marque ou la couleur de la moto manque (`VEHICLE`) ; `blockers` dit laquelle (aussi dans `details.reasons` de l'erreur). Contrôle du téléphone en service (L10, `DEVICE_INTEGRITY_MODE=enforce`) : joindre `integrityToken` (jeton Play Integrity demandé avec la preuve de `GET /v1/me/device-integrity/nonce`) et `deviceModified` ; refus `DEVICE_MODIFIED`, `APP_NOT_FROM_PLAY` ou `DEVICE_UNCHECKED` (preuve absente, périmée ou rejouée). Google injoignable : accepté. Hors ligne : les propositions en cours sont refusées.                                                                                                                                                                                                                                                                                              |
| Position              | `POST /location` ou événement `rider.location`                                                                                                                         | Toutes les 10 à 15 s. Sans position depuis 90 s, le livreur ne reçoit plus de propositions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Propositions          | `GET /offers`, `POST /offers/{id}/accept`, `POST /offers/{id}/decline`                                                                                                 | `OFFER_EXPIRED` ou `OFFER_NO_LONGER_AVAILABLE` si un autre a été plus rapide. La proposition ne contient aucune donnée du destinataire.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Courses               | `GET /orders?scope=active\|history`, `GET /orders/{id}` Historique : heure de fin (`completedAt`) et argent encaissé (`collected` : montant, espèces ou Mobile Money). | Contacts et liens Google Maps / Waze visibles seulement pendant la course.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Itinéraire            | `GET /orders/{id}/route?latitude=…&longitude=…`                                                                                                                        | Prochaine étape (`PICKUP` : vendeur, à l'enlèvement comme au retour ; `DROPOFF` : destinataire), distance, durée et tracé simplifié en paires `[longitude, latitude]` calculé par OSRM. Sans OSRM : ligne droite et distance estimée (`source: estimate`). `ORDER_NOT_IN_PROGRESS` si la course est terminée. 30 demandes par minute.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Aide à l'adresse (B2) | `GET /orders/{id}/address-media/{pickup\|dropoff}/{photo\|voice}`                                                                                                      | Photo de façade ou note vocale laissée par l'expéditeur, fichier brut, pour le livreur de la course tant qu'elle est en cours (sinon `404 MEDIA_NOT_FOUND`). L'adresse indique `photoKey` / `voiceNoteKey` quand elles existent.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Enlèvement (E3)       | `POST /orders/{id}/pickup`                                                                                                                                             | Code de l'expéditeur + `photoKey` (photo envoyée avant par `POST /media` avec `kind=PROOF_PHOTO`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Colis non conforme    | `POST /orders/{id}/refuse-parcel`                                                                                                                                      | Avant l'enlèvement seulement. Motif (`TOO_BIG`, `TOO_HEAVY`, `NOT_AS_DECLARED`, `FORBIDDEN_ITEM`), `photoKey` obligatoire, note facultative. La commande est annulée et l'expéditeur paie le déplacement (voir « Gros objets »).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Départ                | `POST /orders/{id}/depart`                                                                                                                                             |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Livraison (E4)        | `POST /orders/{id}/deliver`                                                                                                                                            | Code du destinataire (`deliveryCode`, **obligatoire** depuis R3) + photo. Plus de remise sans code : `awaitingSupportValidation` ne concerne que les anciennes déclarations, validées par le support. Arrivée chez le client : `POST /orders/{id}/arrived-dropoff` (position à 300 m au plus du point de livraison, sinon `NOT_AT_DROPOFF` ; `DROPOFF_ARRIVAL_NOT_EXPECTED` hors livraison) ; la course donne `arrivedDropoffAt` et `failureAllowedAt` (10 min plus tard). Client sans code : `POST /orders/{id}/resend-delivery-code` (mêmes limites et compteur que la page de suivi : 3 renvois en tout, 2 min d'écart ; `deliveryCodeResendsLeft` dans la course).                                                                                                                                                                                                                                                                                                                                                                            |
| Échec (E6)            | `POST /orders/{id}/fail`                                                                                                                                               | Motif, photo du lieu et journal des appels passés depuis l'app. Client absent, injoignable, adresse introuvable ou autre motif : seulement après 10 min d'attente sur place depuis l'arrivée (`ARRIVAL_AT_DROPOFF_REQUIRED`, `DELIVERY_WAIT_REQUIRED` avec `allowedAt`) ; refus du colis, refus de payer, colis abîmé : tout de suite. Appels exigés : client absent, injoignable ou adresse introuvable, 2 appels au destinataire à 5 min d'écart au moins (`FAILURE_MIN_CALLS`, `FAILURE_CALL_SPACING_MINUTES`, sinon `FAILURE_CALLS_REQUIRED`) ; autre motif, 1 appel et une note ; colis ou paiement refusé, aucun. L'expéditeur choisit ensuite : `POST /v1/orders/{id}/failure-decision` (`RETRY` ou `RETURN`) ; sans réponse après 15 min (`FAILURE_DECISION_TIMEOUT_MINUTES`, heure dans `failureDecisionDueAt` pour le livreur, `failure.decisionDueAt` dans `GET /v1/orders/{id}` pour l'expéditeur), retour automatique et expéditeur prévenu. Le choix de l'expéditeur est définitif (409 ensuite) ; seul le support peut le changer. |
| Nouvelle tentative    | `POST /orders/{id}/retry`                                                                                                                                              |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Retour                | `POST /orders/{id}/return`                                                                                                                                             | Code de retour de l'expéditeur (envoyé par SMS à l'échec). Retour payé d'avance : rien à encaisser. `OFFICE_DROP_REQUIRED` si le retour n'est pas payé.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Dépôt au bureau Tara  | `POST /orders/{id}/office-drop`                                                                                                                                        | Retour non payé (`failureDecision: OFFICE`) : photo du dépôt obligatoire ; statut `HELD_AT_OFFICE`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Rendre une course     | `POST /orders/{id}/release`                                                                                                                                            | Avant l'enlèvement seulement ; motif obligatoire.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Notation (F4)         | `POST /orders/{id}/rating`                                                                                                                                             | Le livreur note l'expéditeur (1 à 5, mot facultatif pour l'équipe : l'app livreur y met les pastilles choisies, « Colis prêt à temps, Bien emballé », lues dans la fiche d'une demande au service client), une fois, dans les 7 jours après la fin de la course ; l'expéditeur note le livreur par `POST /v1/orders/{id}/rating` (même règle, note visible dans `rating` de `GET /v1/orders/{id}`). La note du livreur entre dans son score d'attribution (D1).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Gains (E9)            | `GET /earnings?period=day\|week\|month`                                                                                                                                | Périodes à l'heure du Cameroun, la semaine commence le lundi. `onlineSeconds` : temps en ligne (sessions arrêtées à la dernière position reçue). `series` : histogramme dont la somme égale le total (tranches de 2 h de 6 h à 22 h, jours, ou semaines du mois).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Alerte (E8)           | `POST /alerts`, `POST /alerts/{id}/cancel`                                                                                                                             | Position (avec précision) envoyée au dispatch (temps réel) et par SMS aux numéros d'astreinte (nom, téléphone, plaque, quartier, lien carte) et au contact d'urgence. `clientEventId` : l'alerte renvoyée au retour du réseau n'est pas doublée. Suivi de la prise en charge par `safety-alert.status`. Une alerte annulée par le livreur reste ouverte au dispatch, qui le rappelle avant de la clore.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

**Hors ligne (E7).** Chaque action accepte `latitude`, `longitude`, `occurredAt` (heure de l'action sur le téléphone, 72 h au plus) et `clientEventId` (identifiant unique généré par l'app). L'app met les actions en file sans réseau et les renvoie au retour du réseau : une action déjà reçue n'est pas refaite et la réponse donne l'état actuel de la course.

Back-office : `POST /admin/orders/{id}/validate-delivery` (support ; au-delà de `SUPPORT_VALIDATION_LIMIT` FCFA à encaisser, administrateur), `POST /admin/orders/{id}/failure-decision` (le support choisit à la place de l'expéditeur après un échec ; action tracée), `GET /admin/safety-alerts`, `POST /admin/safety-alerts/{id}/acknowledge`, `POST /admin/safety-alerts/{id}/police-called` (police appelée par l'agent quand le livreur est injoignable ou le danger confirmé : heure, agent et note gardés, action tracée), `POST /admin/safety-alerts/{id}/resolve`.

## Protections du téléphone (L10)

Routes `/v1/me/device-integrity`, pour tout compte connecté. Coupé par défaut (`DEVICE_INTEGRITY_MODE=off`).

- `GET /nonce` : preuve à usage unique, valable 5 minutes, à donner à Google Play Integrity (`nonce`) ; `null` quand le contrôle est coupé (rien à envoyer). 10 par minute.
- `POST /check` : `{ app: "client" | "rider", integrityToken?, deviceModified? }` ; répond `{ verdict }` (`OK`, `DEVICE_MODIFIED`, `APP_NOT_FROM_PLAY`, `INVALID`, `UNVERIFIED` si Google ne répond pas ; `null` si coupé). Seulement noté, jamais bloquant : l'app expéditeur l'appelle à l'ouverture. Le livreur joint sa preuve à `PUT /v1/rider/presence`.
- Back-office : dernier résultat dans `user.device` de `GET /v1/admin/riders/{id}` et `requesterDevice` de `GET /v1/admin/support/tickets/{id}`.

## Appels gratuits (A1)

Appel par internet entre le livreur et l'expéditeur d'une course, sans montrer les numéros. Seulement pendant une course ouverte (`ASSIGNED`, `PICKED_UP`, `IN_DELIVERY`, `DELIVERY_FAILED`), sinon `CALL_CLOSED`. La voix passe d'un téléphone à l'autre (WebRTC), jamais par l'API ; rien n'est enregistré.

- `POST /v1/orders/{id}/calls` : lance l'appel vers l'autre participant (10 par minute). Répond `CallSession` : `call`, `peerName`, `reference`, `iceServers` (STUN public et TURN de Tara, identifiants valables 10 minutes). `CALL_BUSY` si un appel de la course sonne ou est en cours. L'appelé reçoit `call.incoming` et une notification prioritaire (canal Android `calls`, `data.type = call.incoming`).
- `GET /v1/orders/{id}/calls` : trace des appels de la course (participants et équipe).
- `GET /v1/calls/{id}` : un appel, avec `peerName`, `reference` et des `iceServers` neufs (ouverture depuis la notification).
- `POST /v1/calls/{id}/answer` (dans les 30 s), `/decline`, `/end` (`{ reason: "hangup" | "failed" }`).
- Issues : `RINGING`, `ONGOING`, `ENDED`, `MISSED` (sans réponse en 30 s : notification `CALL_MISSED` à l'appelé), `DECLINED`, `FAILED` (coupé par le réseau). Un appel en cours depuis plus de 2 heures est terminé d'office.
- Codes : `CALL_CLOSED`, `CALL_NOT_FOUND`, `CALL_BUSY`.
- `Call` porte `callerRole` et `calleeRole` (`SENDER`, `RIDER`, `RECIPIENT`). L'expéditeur ne voit
  dans la trace que ses propres appels ; l'équipe voit tout.

### Avec le destinataire, par la page de suivi (A2)

Le destinataire n'a pas de compte : il appelle et répond depuis la page de suivi, avec le WebRTC
du navigateur. L'accès tient au jeton du lien de suivi et ne vaut que pendant la course ouverte.
Le code de livraison n'y figure jamais.

- Le livreur l'appelle par `POST /v1/orders/{id}/calls` avec `{ "to": "RECIPIENT" }` (sans corps :
  l'expéditeur, comme avant ; l'expéditeur ne peut appeler que le livreur, sinon 403). Si la
  page n'a pas été relue depuis 10 s, SMS `CALL_RECIPIENT` avec le lien de suivi (« Votre livreur
  Tara vous appelle »), **un au plus toutes les 2 minutes par course**.
- Routes publiques (`/v1/public/tracking/{token}/calls`, 240 par minute) :
  - `GET ?after=N` : relue toutes les 3 s par la page ouverte (chaque seconde pendant un appel).
    Répond `RecipientCallPoll` : `session` (l'appel en cours avec le destinataire, ou `null`),
    `signals` (événements arrivés depuis `N` : `call.signal`, `call.answered`, `call.ended`), `next`.
  - `POST` : le destinataire appelle son livreur (10 par minute) ; le livreur reçoit
    `call.incoming` et la notification prioritaire, comme pour l'expéditeur.
  - `POST /{callId}/answer`, `/decline`, `/end` (`{ reason }`), `/signal`
    (`{ type, sdp?, candidate? }`, 204, 120 par minute) : vers le livreur en temps réel.
- Les messages du livreur vers le destinataire attendent dans une boîte Redis (15 minutes,
  400 messages au plus) relue par la page.
- La page de suivi relaie ces routes sous `/t/{token}/appel` (même origine, rien d'autre n'est
  relayé).

## Temps réel (F1)

Connexion Socket.IO sur l'espace `/realtime` (même hôte que l'API), avec le jeton d'accès :

```js
const socket = io('https://api.tara.cm/realtime', {
  auth: { token: accessToken },
  transports: ['websocket'],
});
```

Jeton absent ou invalide : erreur de connexion `UNAUTHENTICATED`. À l'expiration du jeton, le serveur envoie `session.expired` puis coupe : se reconnecter avec un jeton renouvelé.

| Sens          | Événement                     | Contenu                                                                                     | Destinataires                               |
| ------------- | ----------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------- |
| app → serveur | `order.subscribe`             | `{ orderId }` ; accusé `{ ok, status, position }` (dernière position connue)                | Expéditeur, livreur de la course, équipe    |
| app → serveur | `order.unsubscribe`           | `{ orderId }`                                                                               |                                             |
| app → serveur | `rider.location`              | Comme `POST /v1/rider/location` ; une toutes les 2 s au plus                                | Livreurs                                    |
| serveur → app | `order.status`                | `{ orderId, reference, status, riderId, failureDecision, at }`                              | Abonnés de la commande, expéditeur, livreur |
| serveur → app | `rider.position`              | `{ orderId, latitude, longitude, heading, speed, at }`                                      | Abonnés de la commande                      |
| serveur → app | `offer.new`                   | Schéma `DispatchOffer`                                                                      | Livreur sollicité                           |
| serveur → app | `offer.closed`                | `{ offerId, orderId, outcome }`                                                             | Livreur sollicité                           |
| serveur → app | `payment.status`              | `{ paymentId, purpose, status, amount, orderId, failureCode }`                              | Payeur connecté, abonnés de la commande     |
| serveur → app | `payout.status`               | `{ payoutId, status, amount }`                                                              | Bénéficiaire                                |
| serveur → app | `safety-alert.status`         | Schéma `SafetyAlert` (prise en charge, police appelée, close)                               | Livreur qui a lancé l'alerte                |
| app → serveur | `call.signal`                 | `{ callId, type: offer \| answer \| candidate, sdp?, candidate? }` ; 120 par minute         | Participants d'un appel ouvert              |
| serveur → app | `call.incoming`               | Schéma `Call` + `peerName`, `reference`                                                     | Appelé                                      |
| serveur → app | `call.answered`, `call.ended` | Schéma `Call`                                                                               | Les deux participants                       |
| serveur → app | `call.signal`                 | Message de l'autre téléphone, relayé tel quel                                               | L'autre participant                         |
| serveur → app | `ops.*`                       | `dispatch-alert`, `safety-alert`, `delivery-validation`, `rider-position` (toutes les 10 s) | Équipe (`ADMIN`, `DISPATCHER`, `SUPPORT`)   |

Les événements servent à rafraîchir l'écran ; l'état qui fait foi reste celui de l'API REST (à relire après une reconnexion).

## Notifications (F3)

- **Push** (Firebase Cloud Messaging) : l'app envoie son jeton après la connexion et à chaque renouvellement, `PUT /v1/me/devices/{installationId}/push-token` (`null` pour arrêter). Les propositions de course sont en priorité haute sur le canal Android `offers` (son et réveil écran verrouillé) ; les autres sur le canal `orders`. `data.type` indique l'écran à ouvrir.
- **Cloche de l'app** : chaque notification adressée à un compte (sauf les propositions de course) entre aussi dans sa boîte de réception, même sans téléphone joignable. `GET /v1/me/notifications` : 50 dernières (`kind` = modèle, `title`, `body` dans la langue du compte, `orderId`, `read`) et `unread` ; `POST /v1/me/notifications/read` les marque toutes lues. Effacées après 90 jours et avec le compte.
- **Destinataire** (sans compte) : WhatsApp d'abord, avec des modèles approuvés par Meta nommés `tara_<modèle>` ; SMS si WhatsApp refuse le message ou signale plus tard un échec (webhook `POST /v1/webhooks/whatsapp`, signé).
- Messages par statut : confirmation au destinataire à la création ; push à l'expéditeur à l'attribution, à l'enlèvement, au départ, à la livraison, à l'échec, au retour et à l'annulation ; code de livraison puis reçu au destinataire ; au livreur, annulation ou retrait de sa course.

## Argent (G1 à G8, E5)

Montants en FCFA entiers. Chaque mouvement est une écriture du grand livre ; les soldes affichés en sont tirés.

**Frais Mobile Money.** Celui qui paie par Mobile Money (client : course, recharge, encaissement à la porte, frais de retour ; livreur et agence : recharge) paie les frais de l'agrégateur en plus, Tara n'ajoute rien (décision du 27/12) : `mobileMoneyFee` = arrondi supérieur de montant × taux / 10 000, taux `MOBILE_MONEY_FEE_BPS` (600 pour un compte Sebpay particulier). Sebpay ajoute lui-même ses frais (compte réglé sur « Client supporte les frais » pour l'API) : Tara lui demande le montant seul (`payments.payer_fee` garde les frais annoncés) et reçoit le montant entier. Un agrégateur qui retient ses frais (CamPay, `addsFeeToPayer` faux) reçoit une demande frais compris (`payments.surcharge`). Le taux payé est donné aux apps par `mobileMoneyFeeBps` de `GET /v1/public/config` ; un paiement renvoie `amount` (dû à Tara), `mobileMoneyFee` et `total` (demandé sur le téléphone), l'encaissement à la porte donne `mobileMoneyFee`. Une recharge de 500 F par un livreur : 530 F payés, 500 F sur son solde. Un reversement (boutique, livreur) est gratuit à partir du seuil du bénéficiaire (`FREE_PAYOUT_FROM`, ou celui fixé par la finance : `GET/PUT /v1/admin/finance/{merchants|riders}/{id}/free-payout`, avec la moyenne mensuelle des retraits pour repère, action tracée) ; en dessous, les frais Mobile Money (taux `PAYOUT_FEE_BPS`) sont partagés : le bénéficiaire en paie `PAYOUT_FEE_SHARE_PERCENT` % (50 par défaut, arrondi en sa faveur), retenus comme `withdrawalFee`, Tara le reste ; il reçoit `received` (`withdrawal.feeSharePercent` dans les portefeuilles). Tout le disponible peut être retiré, même sous le minimum de 500 F ; une boutique à l'offre gratuite peut se faire reverser ainsi un petit solde. Jamais sous le **minimum d'envoi du prestataire** (montant reçu, frais déduits) : `PAYOUT_PROVIDER_MIN_AMOUNT`, sinon 30 000 F avec Sebpay (refus `AMOUNT_TOO_LOW`), aucun sinon ; en dessous, un retrait est refusé avant l'envoi (`PAYOUT_TOO_SMALL`, montant à atteindre) et le reversement de 18 h attend que les ventes l'atteignent. Les apps le lisent dans `withdrawal.minimum` (boutique, livreur) et `customer.withdrawalMinimum` (solde Tara). La suppression d'un compte est refusée tant qu'il reste un solde (`ACCOUNT_HAS_BALANCE`) ou un retrait en cours (`ACCOUNT_HAS_PAYOUT_IN_PROGRESS`) ; un livreur la demande au support, un administrateur la fait (`POST /v1/admin/riders/{id}/close-account`, mêmes garanties). Les remboursements des clients restent gratuits. Grand livre : frais facturés au compte `revenue:mobile_money_fees`, en face des frais du prestataire.

**Agrégateur Mobile Money.** `PAYMENT_PROVIDER=sebpay` (MTN Money et Orange Money au Cameroun, en XAF) avec `SEBPAY_PUBLIC_KEY`, `SEBPAY_SECRET_KEY` (clés `_test_` sur le bac à sable `SEBPAY_BASE_URL`, `_live_` sur `https://newapi.sebpay.bj/api/v1`) et `PUBLIC_API_URL` : Sebpay rappelle `POST {PUBLIC_API_URL}/v1/webhooks/payments/sebpay`, signé (`X-SebPay-Signature`, HMAC-SHA256 du corps brut avec la clé secrète), puis la transaction est relue par l'API avant d'être crue. L'opérateur suit le choix du payeur, sinon les premiers chiffres du numéro. Les frais d'encaissement sont payés par le client en plus (réglage « Frais — API Développeur : Client supporte les frais », voir `docs/DEPLOIEMENT.md`), ceux des reversements lus dans la réponse de Sebpay. L'adresse IP du serveur doit être déclarée dans le tableau de bord Sebpay (« Adresses IP autorisées », avec l'adresse du site) et validée par Sebpay : sinon `403 IP_NOT_ALLOWED`. Il faut donc un serveur à adresse sortante fixe.

**Paiement des frais d'une commande (G1).**

| `feePaymentMethod` (payé par l'expéditeur) | Ce qui se passe                                                                                                                                                                                                                                                                                              |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `CASH`                                     | Payé au livreur à l'enlèvement ; la commande part tout de suite.                                                                                                                                                                                                                                             |
| `WALLET`                                   | Débité du solde Tara à la création (`INSUFFICIENT_BALANCE` sinon) ; pour un marchand, de son portefeuille.                                                                                                                                                                                                   |
| `MOMO_MTN`, `MOMO_ORANGE`                  | La commande reste `CREATED` ; `POST /orders/{id}/pay` envoie la demande au téléphone ; elle part à la confirmation. Lot (C4) : `POST /orders/batches/{id}/pay`, une seule demande pour toutes les commandes encore à payer, réparties à la confirmation (une commande annulée entre-temps revient au solde). |

Avec `feePayer: RECIPIENT`, le destinataire paie à la porte. Une commande annulée avant l'enlèvement rend ses frais au solde (avoir). Un retour que le destinataire devait payer est facturé à l'expéditeur. Un client dont le solde est négatif doit le régler avant de commander (`WALLET_IN_DEBT`) ; une boutique peut devoir jusqu'à 3 000 FCFA (`MERCHANT_DEBT_LIMIT`), au-delà ses nouvelles commandes attendent le règlement (`MERCHANT_DEBT_LIMIT`). Un compte endetté ne peut pas être supprimé (`ACCOUNT_HAS_DEBT`).

**Frais d'échec (E6).** Figés à la commande et annoncés au devis (`retryFee`, `returnFee` du devis et de `pricing`) : nouvelle tentative (supplément `FAILED_ATTEMPT` de la grille, 500 FCFA) et retour (supplément `RETURN`, la moitié du prix de base), à la charge de l'expéditeur et partagés comme la course (part du livreur de la grille). Une seule nouvelle tentative (`failure.retryAllowed`, sinon `RETRY_LIMIT_REACHED`). La tentative est prise sur le solde de l'expéditeur jusqu'à son plafond de dette (0 pour un particulier) ; au-delà, `RETRY_PAYMENT_REQUIRED` indique le montant à recharger (`POST /v1/me/wallet/topup`) avant de choisir.

**Retour sans dette (PR 94).** Le retour ne crée jamais de dette et rien n'est encaissé à la porte de l'expéditeur.

- `GET /v1/orders/{id}/return-quote` (après un échec, ou colis au bureau) : `fee` (frais de retour, plus la course si le destinataire devait la payer), `fromBalance` (part payée par l'argent positif de l'expéditeur : solde Tara, puis ventes d'une boutique) et `toPay` (reste à payer maintenant).
- `POST /v1/orders/{id}/failure-decision` avec `RETURN` : les frais sont pris tout de suite (`returnPaidAt`) ; s'ils ne sont pas couverts, `422 RETURN_PAYMENT_REQUIRED` (`details.amount` à recharger par `POST /v1/me/wallet/topup`, puis rappeler) et rien n'est enregistré. `failureDecision` vaut alors `RETURN`.
- Sans paiement à temps (retour automatique) ou par choix du support (`OFFICE` accepté par `POST /admin/orders/{id}/failure-decision`) : `failureDecision: OFFICE`. Le livreur voit `office` (adresse, horaires fr/en, position) dans sa course et l'itinéraire mène au bureau (`stop: OFFICE`) ; `POST /rider/orders/{id}/return` répond `OFFICE_DROP_REQUIRED`. Un retour payé ne peut plus être changé (`RETURN_ALREADY_PAID`).
- `POST /rider/orders/{id}/office-drop` (photo obligatoire, position, `clientEventId`) : statut `HELD_AT_OFFICE`. Le livreur est payé comme pour un retour ; Tara avance les frais (compte `platform:office_receivables`). L'expéditeur voit `office` dans `GET /v1/orders/{id}` (`heldSince`, `until` = dépôt + `OFFICE_HOLD_DAYS`, `due`, `paidAt`) ; la commande reste « en cours ».
- `POST /v1/orders/{id}/office-payment` : frais payés avec le solde (`RETURN_PAYMENT_REQUIRED` s'il ne suffit pas) ; un **code de retrait** part par SMS (`POST /v1/orders/{id}/pickup-code` en donne un nouveau une fois payé).
- Équipe (`ADMIN`, `DISPATCHER`, `SUPPORT`) : `GET /v1/admin/office-returns` (jours restants, montant dû, rappels), `POST /v1/admin/office-returns/{id}/hand-over` avec `{ "code" }` (payé dans l'app ; `PICKUP_CODE_INVALID`, bloqué après 5 erreurs) ou `{ "cashReceived": true }` (espèces au bureau, compte `platform:office_cash`) → `RETURNED` ; `POST /v1/admin/office-returns/{id}/unclaimed` avec `{ "note" }` après la garde (`OFFICE_HOLD_NOT_OVER` avant) → `UNCLAIMED`, frais abandonnés (`expense:unpaid_returns`). Actions tracées dans le journal.
- Rappels à l'expéditeur (push et SMS) au dépôt, aux jours `OFFICE_REMINDER_DAYS` (1, 7, 25) et à la fin de la garde, une fois chacun. La page publique montre « Colis rapporté chez Tara », sans montant.

**Encaissement à la porte (E5).** `GET /rider/orders/{id}/collection` donne ce qui reste dû (frais du destinataire et contre-remboursement). `POST /rider/orders/{id}/collect` avec `{ "method": "CASH" }` l'enregistre tout de suite (faisable hors connexion : `clientEventId`, `occurredAt`, position ; renvoyé, il est sans effet) ; avec `{ "method": "MOBILE_MONEY", "phone", "operator" }`, une demande part au téléphone du destinataire et la confirmation arrive par l'événement `payment.status` (ou `GET /payments/{id}`). La livraison est refusée (`COLLECTION_REQUIRED`) tant que tout n'est pas encaissé. Demande refusée : `lastFailureCode` dans la réponse (raison de la dernière demande refusée tant que rien n'est encaissé). Frais d'encaissement : 2 %, minimum 250 FCFA, déduits du montant reversé au marchand.

**Portefeuilles.**

| Qui      | Routes                                                                                                                                                                                                                                                                                                                                                            |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Client   | `GET /me/wallet` (boutique : encaissé aujourd'hui et livraisons du jour), `GET /me/wallet/transactions`, `POST /me/wallet/topup`, `POST /me/wallet/refund` (vers Mobile Money), `GET /me/merchant/activity?period=day\|week\|month` (boutique : livraisons, encaissé, réussite, délai, quartiers ; évolution par rapport au même moment de la période précédente) |
| Marchand | Idem avec `account=merchant` ; `POST /me/merchant/payouts` (à la demande, offres Pro et Business) ; `GET /me/payouts` ; `GET /me/merchant/statements/{AAAA-MM}` (PDF)                                                                                                                                                                                             |
| Livreur  | `GET /rider/wallet` (solde prépayé `earnings`, mis de côté `reserved`, disponible ; espèces d'avant le solde prépayé : `cashHeld`, `cashDueBy`, `cashOverdue`), `POST /rider/topups` (recharge Mobile Money, frais payés par le livreur), `GET /rider/wallet/transactions?account=earnings\|cash`, `POST /rider/withdrawals`, `POST /rider/cash-deposits`         |

Le livreur garde sa part sur les espèces qu'il encaisse : son disponible au retrait vaut ses gains moins les espèces qu'il détient. Au-delà de son plafond d'espèces, il ne reçoit plus de courses tant qu'il n'a pas déposé.

**Reversements (G3).** Chaque jour à 18 h (heure du Cameroun), le portefeuille de chaque marchand en reversement quotidien part vers son numéro Mobile Money (500 FCFA minimum). Au-delà de 200 000 FCFA, un responsable financier valide d'abord. Un reversement échoué rend le montant au portefeuille.

**Solde prépayé du livreur (G5, décision 36).** Le solde (`earnings`) reçoit les gains et les recharges (`POST /rider/topups` par Mobile Money, crédité du montant demandé ; il paie les frais de l'agrégateur en plus ; au bureau : `POST /admin/finance/riders/{riderId}/topups`). Une course avec encaissement (contre-remboursement, frais payés en espèces) n'est proposée qu'à un livreur dont le disponible la couvre (`BALANCE_TOO_LOW` sinon) ; à l'acceptation, le montant est mis de côté (`reserved`, `RIDER_BALANCE_TOO_LOW` si le solde a baissé entre-temps) ; à l'encaissement en espèces, il est pris sur le solde et le marchand est crédité aussitôt ; la réservation est libérée à la fin de la course sans remise (annulée, rendue, gardée au bureau, non réclamée) ou si elle est retirée au livreur ; après un échec, elle est libérée quand l'expéditeur choisit le retour ou le bureau et remise de côté s'il choisit une nouvelle tentative (`RIDER_BALANCE_TOO_LOW` si le solde ne suffit plus). À l'enlèvement, les frais payés en espèces par l'expéditeur sont pris sur le solde et sortent de la réservation (plus de double compte, R2). Le solde ne devient jamais négatif. Disponible au retrait : solde − mis de côté.

**Espèces d'avant le solde prépayé.** Les espèces encore dues (`cashHeld`) se déposent sous 24 h (`CASH_DEPOSIT_DEADLINE_HOURS`), par Mobile Money (`POST /rider/cash-deposits`) ou au bureau ; rappel à 18 h ; en retard, plus de courses ni de passage en ligne (`CASH_OVERDUE`) ; 72 h de retard (`CASH_OVERDUE_SUSPEND_HOURS`) : compte suspendu, gains retenus sur la dette, SMS à l'équipe ; suspension levée par la finance.

**Back-office finance** (`ADMIN`, `FINANCE`, double authentification) : `GET /admin/finance/overview`, `GET /admin/finance/payouts?view=TO_APPROVE|IN_PROGRESS|FAILED|SENT|ALL` (bénéficiaire avec nom, téléphone et boutique, qui a validé et quand, nombre par vue dans `counts` ; `ALL` par défaut), `POST /admin/finance/payouts/{id}/approve` et `/reject`, `POST /admin/finance/riders/{riderId}/cash-deposits` (dépôt au bureau), `POST /admin/finance/users/{userId}/credits` (avoir), `POST /admin/finance/treasury-transfers`, `GET /admin/finance/reconciliations`, `POST /admin/finance/reconciliations/{jour}/run`, `GET /admin/finance/journal.csv?from&to` (export comptable, séparateur point-virgule), `GET /admin/finance/merchants/{merchantId}/statements/{AAAA-MM}`. Compte « Recettes Tara » (H11a) : `GET /admin/finance/revenue-sweeps` (numéro du compte masqué, suspendu ou non, heure, part à virer à ce jour `dueNow`, virements par semaine avec la décision `status` : `SENT`, `NOTHING_DUE`, `TOO_SMALL`, `NOT_COVERED`, `PAUSED`, `NOT_CONFIGURED`, et l'issue de l'envoi `payoutStatus`), `GET /admin/finance/revenue-sweeps/export.csv` (relevé, tracé), `PUT /admin/finance/revenue-sweeps/pause` `{ paused }` (tracé), `POST /admin/finance/revenue-sweeps/run` (relance la semaine en cours ; sans effet si son virement est envoyé ou en cours ; tracé). Les reversements ont un bénéficiaire `PLATFORM` pour ces virements.

Notifications de l'agrégateur : `GET` ou `POST /v1/webhooks/payments/{prestataire}`, signées.

## Couverture des exigences de la phase 3

| Exigence | Réalisation                                                                                           |
| -------- | ----------------------------------------------------------------------------------------------------- |
| G1       | Espèces, Mobile Money (Sebpay, CamPay en secours), solde Tara, destinataire payeur                    |
| G2       | Portefeuille marchand ligne par ligne                                                                 |
| G3       | Reversement quotidien à 18 h, à la demande pour Pro et Business, validation au-delà d'un seuil        |
| G4       | Portefeuille livreur : gains, espèces détenues, retrait                                               |
| G5       | Plafond d'espèces appliqué à l'attribution, dépôt par Mobile Money ou au bureau                       |
| G6       | Rapprochement chaque nuit à 1 h 30, relance manuelle, liste des écarts                                |
| G7       | Relevé mensuel PDF                                                                                    |
| G8       | Avoirs automatiques (annulation) ou accordés par la finance, remboursement du solde vers Mobile Money |
| E5       | Encaissement espèces ou Mobile Money à la porte, livraison bloquée tant que ce n'est pas fait         |
| H5       | Validation des reversements, rapprochement, export comptable CSV                                      |

## Couverture des exigences de la phase 2

| Exigence | Réalisation                                                                                                                                                                                                                                                                       |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1       | Score du livreur (`rider-scoring.ts`), positions Redis GEO                                                                                                                                                                                                                        |
| D2       | Tours de proposition, diffusion, élargissement du rayon, alerte après 5 min (`dispatch.service.ts`) ; simulateur : 95 % en moins de 2 min                                                                                                                                         |
| D3       | `GET /admin/orders/{id}/candidates`, `GET /admin/orders/{id}/dispatch`, `POST /admin/orders/{id}/assign`                                                                                                                                                                          |
| D4       | Pièces, plafond d'espèces, courses en cours, au passage en ligne et à chaque proposition                                                                                                                                                                                          |
| E1 à E9  | Côté serveur : routes `/v1/rider/*` ci-dessus (l'app livreur arrive en phase 4)                                                                                                                                                                                                   |
| F1       | Socket.IO `/realtime` partagé entre instances par Redis ; suivi de l'expéditeur : `order.subscribe` (dernière position dans la réponse), `rider.position`, `order.status` ; `GET /orders/{id}` donne le livreur (prénom et initiale, véhicule, plaque ; numéro pendant la course) |
| F3       | Push, WhatsApp, SMS avec repli et nouvelles tentatives (file BullMQ) ; canaux Android au son de la marque : `offers`, `orders`, `money`                                                                                                                                           |
