# Page de suivi destinataire (web)

Page publique ouverte depuis le lien reçu par SMS ou WhatsApp (`/t/{jeton}`), sans compte ni
installation (exigence F2) : statut, livreur à appeler, heure d'arrivée estimée, somme à
payer à la porte et demande Mobile Money en cours, confirmation de disponibilité (C5).

- **Rendue côté serveur** avec [Hono](https://hono.dev) (JSX côté serveur), sans framework
  côté navigateur. Le seul JavaScript (moins de 1 Ko) relit toutes les 20 s l'empreinte de
  l'état (`/t/{jeton}/etat`) et recharge la page quand elle change, sauf pendant une saisie.
  Sans JavaScript, tout fonctionne (lien « Actualiser », formulaires classiques).
- **Appel gratuit avec le livreur** (A2) : bouton « Appel gratuit » (appel normal en dessous) et
  écran d'appel (sonnerie, décrocher, micro, raccrocher), WebRTC du navigateur sans bibliothèque
  (`src/call-script.ts`). Pendant la course seulement, la page relit `/t/{jeton}/appel` toutes
  les 3 s (chaque seconde pendant un appel), relayé à l'API ; elle ne se recharge pas pendant
  un appel. Micro demandé seulement au moment de l'appel.
- **Légère** : environ 4 Ko compressés pour la page, 12 Ko par police (Plus Jakarta Sans 500
  et 800, sous-ensemble latin), 2,5 Ko pour le logo complet (tracés simplifiés depuis
  `docs/design/brand`, version claire ou sombre selon le téléphone). Un test garde le total
  sous 200 Ko.
- **Vraie carte** (rues de Douala, style des apps) : MapLibre est servi par la page
  (`/carte/…`, 30 jours en cache, environ 450 Ko compressés la première fois) et chargé après
  elle ; sans WebGL ou sans réseau, la ville dessinée reste. Suivi : point de livraison et
  livreur (position relue toutes les 20 s) ; « Mon point » : la carte bouge sous l'épingle,
  un point placé à la main compte comme la position GPS. Tuiles : `MAP_TILES_URL`,
  `MAP_GLYPHS_URL` (OpenFreeMap par défaut, comme les apps). Repères de Douala (carrefours,
  marchés, écoles… © contributeurs OpenStreetMap et équipe Tara) : `/carte/reperes.json`,
  lu dans l'API (`GET /v1/public/landmarks`) et gardé 10 minutes ; API en panne : liste vide.
- **Véhicule du livreur** (PR 119) : « Camionnette blanche Toyota · LT 456 CC »
  (`vehicleLine`, `format.ts`), avec marque et couleur.
- **Code de livraison** : jamais affiché (le lien peut circuler) ; la page dit à quel numéro
  (masqué) et à quelle heure il est parti, et « Je n'ai pas reçu le code » en renvoie un
  nouveau au même numéro (3 fois au plus par course, renvois du livreur compris, 2 minutes
  d'écart ; l'ancien ne marche plus). Le colis n'est jamais remis sans ce code.
- **Paiement refusé** : si la dernière demande Mobile Money a échoué (30 min), la page le dit,
  avec « Solde Mobile Money insuffisant… » quand c'est la raison, ou « Paiement refusé par
  l'opérateur… » et ses trois causes possibles (`paymentFailed`).
- **Retour non payé** : « Colis rapporté chez Tara » (sans montant : les frais ne regardent que
  l'expéditeur).
- **Thème clair ou sombre** selon le téléphone ; français ou anglais selon le navigateur,
  ou `?lang=fr|en`.
- **Sécurité** : CSP stricte à nonce, `Referrer-Policy: no-referrer` (le jeton est dans
  l'adresse), pas de cache, pas d'indexation. Seuls les jetons au bon format vont jusqu'à
  l'API.

## Lien de localisation (B3)

`/l/{jeton}` : l'expéditeur envoie ce lien au destinataire, qui place lui-même son point de
livraison, sans compte.

1. **Sa position** : bouton « Utiliser ma position » (GPS du téléphone, précision affichée ;
   au-delà de 100 m, la page conseille de la reprendre). Seule page autorisée à lire la
   position (`Permissions-Policy: geolocation=(self)`), seulement après le toucher.
2. **Son repère** écrit, obligatoire (3 à 300 caractères).
3. **Facultatif** : son nom (prérempli) et un autre numéro, vérifié (mobile camerounais).

Envoi par formulaire classique ; l'API refuse un point hors de la zone desservie, un lien
déjà utilisé (`409`) ou expiré (`410`). Après l'envoi : remerciement, et l'expéditeur est
prévenu dans son app. Sans JavaScript, la page explique qu'il faut l'activer : la position
ne peut pas être lue autrement.

## Devenir agence partenaire (H11-1b)

`/agence` : le responsable d'une agence confirme son numéro par un code SMS, inscrit son
agence et dépose ses pièces (photo ou PDF, 5 Mo) ; il revient avec le même numéro pour suivre
les vérifications. Session de l'API dans un cookie HttpOnly limité à `/agence`. En français
seulement, aucun script. Code : `src/agency-routes.tsx`, `src/agency-api.ts`,
`src/views/agency.tsx`.

Dès le niveau 1, « Mon compte » (H11-2) : solde, part de Tara mise de côté, recharge par
Mobile Money, code PIN (oublié : code SMS), numéro de retrait et retrait, 15 derniers
mouvements. Chaque formulaire d'argent porte une clé tirée à l'affichage : un double envoi
ne débite qu'une fois.

Mes livreurs (H11-4) : liste des livreurs inscrits avec le code de l'agence, attestation
« je vérifie les pièces de mes livreurs », puis « C'est mon livreur » (case « pièces et
véhicule vus ») ou « Je ne le connais pas » ; photo servie par `/agence/livreurs/:id/photo`
sans cache. Bandeau « Solde bas » sur le compte sous le seuil de 10 courses.

## Politique de confidentialité (L12)

`/confidentialite` : page publique (sans compte, sans cookie, sans script, lisible par les
moteurs) demandée par Google Play. Une seule source : `docs/juridique/politique-confidentialite.md`,
copiée dans `dist/juridique/` par `pnpm build` (et par le `Dockerfile`), lue dans `docs/` en
développement. Les blancs « [À COMPLÉTER…] » sont surlignés en jaune. Texte en français
seulement tant que l'avocat n'a pas fourni la traduction. Test : `test/privacy.test.ts`.

## À savoir pour le destinataire

`/a-savoir` : même principe, texte de `docs/juridique/conditions-destinataires.md`, lien en bas de
la page de suivi (toutes les étapes). Pas proposée aux moteurs de recherche. Un nouveau texte affiché
doit être ajouté à trois endroits : `build` du `package.json`, `Dockerfile` et `.dockerignore`.

## Lancer

```sh
pnpm --filter @tara/tracking dev      # http://localhost:3001, API sur http://localhost:3000
pnpm --filter @tara/tracking test
pnpm --filter @tara/tracking build && pnpm --filter @tara/tracking start
```

| Variable      | Défaut                  | Rôle                                                                                                   |
| ------------- | ----------------------- | ------------------------------------------------------------------------------------------------------ |
| `PORT`        | `3001`                  | Port d'écoute                                                                                          |
| `API_URL`     | `http://localhost:3000` | API Tara (routes `/v1/public/tracking/…`)                                                              |
| `TRUST_PROXY` | (non)                   | `true` derrière un hébergeur : l'adresse du visiteur est lue dans `X-Forwarded-For`                    |
| `SENTRY_DSN`  | (vide)                  | Remontée des plantages (L7) : un plantage affiche « réessayer » et part à Sentry sans le jeton du lien |

Côté API, `PUBLIC_WEB_URL` doit pointer vers cette page (liens des SMS).

## Limite de débit

L'API limite chaque adresse IP à 120 requêtes par minute. La page transmet l'adresse du
visiteur dans `X-Forwarded-For` ; en production, l'API doit faire confiance à ce relais
(`TRUST_PROXY` de l'API : adresse ou plage du serveur de la page), sinon tous les
destinataires partagent la limite d'une seule adresse.
