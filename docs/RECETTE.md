# Recette du MVP : état des lieux

Point fait le 09/12/2026 (lot L3), sans changer de code. Pour chaque critère de recette et
chaque exigence non fonctionnelle du [cahier des charges](CAHIER_DES_CHARGES.md) (sections 3
et 5), on dit s'il est :

- **Fait** : prouvé par une PR, un test ou un document, vérifié présent dans le dépôt ce jour ;
- **Pas fait** ;
- **En attente du porteur** : dépend de lui (avocat, Play Store, prestataires, téléphones…) ;
- **À vérifier** : en partie fait ou jamais mesuré ; la raison est donnée.

La phase 7 (`PLAN_DES_PHASES.md`) se termine quand les critères de recette sont tous cochés.

## 1. Critères de recette (section 5)

| N°  | Critère                                                                                       | État                  | Preuve ou raison                                                                                                                                                                                                                                                         |
| --- | --------------------------------------------------------------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| C1  | Scénario complet démontré : commande, attribution, enlèvement, livraison, reversement, relevé | À vérifier            | Chaque étape est testée à part (`orders`, `dispatch`, `rider-actions`, `finance`, `finance-reports` `.db-spec.ts`) et les essais sur téléphone R1 à R12 l'ont parcouru, mais aucune démonstration complète, de bout en bout, n'a été notée et validée par le porteur.    |
| C2  | Aucun plantage sur 100 courses simulées avec 3 Android réels de 2 Go de RAM                   | En attente du porteur | Jamais fait : il faut 3 téléphones réels de 2 Go et des testeurs. Rien ne compte les plantages (voir N18).                                                                                                                                                               |
| C3  | 20 actions faites sans réseau, synchronisées sans perte ni doublon                            | Fait (en test)        | `apps/rider/test/action_queue_test.dart` (« 20 actions sans réseau, toutes envoyées une fois… ») et `apps/api/test/rider-actions.db-spec.ts` (même `clientEventId` envoyé deux fois, une seule action). À refaire une fois sur un vrai téléphone pendant C2.             |
| C4  | 500 commandes simulées : rapprochement à 0 F d'écart, aucun reversement en double             | Fait                  | `apps/api/test/finance-simulator.db-spec.ts` (phase 3, lancé en CI à chaque PR).                                                                                                                                                                                         |
| C5  | Charge de 5 000 commandes/jour et 500 livreurs : 95 % des appels en moins de 500 ms           | Fait                  | [`TEST_DE_CHARGE.md`](TEST_DE_CHARGE.md), 13/11/2026 : 100 % sous 500 ms, aussi au triple. Outils présents (`apps/api/test/load/`). À refaire sur le serveur de production.                                                                                              |
| C6  | Revue de sécurité sans défaut critique ni majeur ; documents d'identité chiffrés              | Fait                  | [`SECURITE.md`](SECURITE.md), revue du 13/11/2026 ; tests `security`, `privacy`, `db-guards`, `route-guards`, `key-rotation` `.db-spec.ts`. Reste le test d'intrusion par un prestataire externe (porteur).                                                              |
| C7  | Tous les écrans disponibles en français et en anglais                                         | À vérifier            | Apps : fait (expéditeur 1 014 textes, livreur 838, tous traduits). Page de suivi : fait (`?lang=en`). Back-office : français seulement, **voulu** (décision du 09/12, outil de l'équipe). Conditions juridiques en français seulement : traduction à voir avec l'avocat. |
| C8  | Remise du code, des accès, de la documentation, et procédure de restauration testée           | Pas fait              | Code et documentation dans le dépôt ; accès au nom du porteur à confirmer (N20). Restauration : `tara restore` (essai dans une base à part, grand livre contrôlé), essayée en local le 11/12 (L6) ; **essai sur le serveur à faire par le porteur**.                     |
| C9  | Garantie de 3 mois si un prestataire externe développe                                        | En attente du porteur | **Sans objet** (décision du 09/12) tant qu'aucun prestataire externe ne développe.                                                                                                                                                                                       |

## 2. Exigences non fonctionnelles (section 3)

| N°  | Domaine              | Exigence                                                                                            | État                  | Preuve ou raison                                                                                                                                                                                                                                                                                                                                                                                                |
| --- | -------------------- | --------------------------------------------------------------------------------------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| N1  | Compatibilité        | Android 8.0 et plus, 2 Go de RAM, écrans de 5 pouces                                                | À vérifier            | Android 8 : fait (`minSdk = 26` dans les deux apps). 2 Go et 5 pouces : jamais essayé sur un tel téléphone (voir C2). iOS : prévu au mois 8 (`IOS.md`).                                                                                                                                                                                                                                                         |
| N2  | Poids                | Apps < 25 Mo au téléchargement, ≤ 45 Mo installées (appels A1 compris) ; suivi < 200 Ko             | En attente du porteur | L8 : `tara apk` refuse de publier une app de plus de 25 Mo et affiche son poids (et la place installée, estimée) ; page de suivi sous 200 Ko par un test. La carte de la page de suivi (MapLibre, environ 480 Ko compressés, chargée après la page puis gardée 30 jours) est en plus, plafonnée par un test. Reste au porteur : noter ici les poids affichés par `tara apk`.                                    |
| N3  | Performance (app)    | Ouverture en moins de 3 s sur un téléphone d'entrée de gamme                                        | En attente du porteur | À mesurer sur un téléphone de 2 Go : fiche de mesures ci-dessous (section 4).                                                                                                                                                                                                                                                                                                                                   |
| N4  | Performance (API)    | 95 % des appels en moins de 500 ms                                                                  | Fait                  | Voir C5.                                                                                                                                                                                                                                                                                                                                                                                                        |
| N5  | Réseau               | 2G/3G, requêtes compressées, images < 150 Ko, reprise des envois                                    | Fait                  | Compression : `encode zstd gzip` (`infra/production/Caddyfile`). Reprise : file d'actions (C3). Images : chaque photo (preuve, façade, colis, pièces) est réduite sous 150 Ko avant l'envoi (`tara_core/media/photo_size.dart`, testé) ; le serveur note au journal toute photo plus lourde. Essai en 2G : fiche de mesures (section 4).                                                                        |
| N6  | Hors ligne           | Course en cours gardée, actions enregistrées, synchro sans doublon                                  | Fait (en test)        | Voir C3.                                                                                                                                                                                                                                                                                                                                                                                                        |
| N7  | Data                 | Moins de 5 Mo par heure de travail pour un livreur                                                  | En attente du porteur | À mesurer sur un vrai téléphone : fiche de mesures ci-dessous (section 4).                                                                                                                                                                                                                                                                                                                                      |
| N8  | Batterie             | Position toutes les 10 s en course, 60 s à l'arrêt, coupée hors ligne ; < 8 %/h                     | En attente du porteur | 10 s : fait (`online_controller.dart`). À l'arrêt : 60 s (lot L11). Consommation : à mesurer, fiche ci-dessous (section 4).                                                                                                                                                                                                                                                                                     |
| N9  | Disponibilité        | 99,5 % par mois de 6 h à 23 h                                                                       | En attente du porteur | L7 : mode d'emploi UptimeRobot (`DEPLOIEMENT.md`, « Surveillance ») qui appelle `/health` toutes les 5 min. Reste au porteur : ouvrir le compte, créer les 3 surveillances, noter chaque mois la disponibilité ici.                                                                                                                                                                                             |
| N10 | Montée en charge     | 5 000 commandes/jour, 500 livreurs sans changement d'architecture                                   | Fait                  | Voir C5.                                                                                                                                                                                                                                                                                                                                                                                                        |
| N11 | Sécurité             | TLS, code SMS, jetons courts, limitation des essais, secrets hors code, OWASP MASVS                 | À vérifier            | Tout est fait et testé (`security.db-spec.ts`, gitleaks en CI) y compris MASVS (L10) : sessions dans le stockage chiffré des deux apps, Play Integrity et détection des téléphones modifiés (`device-integrity.db-spec.ts`). **Reste** : allumer le contrôle après la mise en ligne sur Google Play (`tara config`, partie 8, `DEPLOIEMENT.md`) et vérifier sur un vrai téléphone qu'un livreur passe en ligne. |
| N12 | Argent               | Grand livre en double entrée non modifiable ; idempotence                                           | Fait                  | `apps/api/test/db-guards.db-spec.ts` (écriture équilibrée, ajout seul, protections non désactivables) ; idempotence dans `finance.db-spec.ts` et `rider-actions.db-spec.ts`.                                                                                                                                                                                                                                    |
| N13 | Données personnelles | Loi 2024/017 : consentement, APDP, accès, suppression, pièces chiffrées, numéros masqués à 30 jours | En attente du porteur | Côté logiciel : fait (`privacy.db-spec.ts` : export, suppression, masquage à 30 jours, effacement à 90 jours ; conditions acceptées, `legal.db-spec.ts`). Déclarations à l'APDP et relecture de l'avocat : à faire par le porteur.                                                                                                                                                                              |
| N14 | Hébergement          | Lieu choisi après avis juridique sur les transferts hors du Cameroun                                | En attente du porteur | VPS Hostinger à Paris pour l'instant ; avis de l'avocat et autorisation de l'APDP à obtenir (`juridique/registre-des-traitements.md`).                                                                                                                                                                                                                                                                          |
| N15 | Sauvegardes          | Chaque jour, gardées 30 jours, restauration testée chaque trimestre                                 | Pas fait              | Chaque nuit : fait (`tara backup`). Gardées 30 jours et restauration outillée (`tara restore`, L6), essayée en local ; **essai trimestriel sur le serveur à faire par le porteur**.                                                                                                                                                                                                                             |
| N16 | Langues et montants  | Français et anglais ; FCFA sans décimales, espace des milliers                                      | Fait                  | Textes : voir C7. Montants : `apps/client/test/money_test.dart`, `apps/rider/test/format_test.dart`.                                                                                                                                                                                                                                                                                                            |
| N17 | Accessibilité        | Contraste AA, boutons d'au moins 48 px, icônes avec texte                                           | À vérifier            | Bouton principal à **40 px** par décision du porteur (R9, PR 120), cahier corrigé à 40 px (décision du 09/12). Contraste jamais mesuré.                                                                                                                                                                                                                                                                         |
| N18 | Supervision          | Plantages remontés, journaux centralisés, alertes paiement/SMS en série                             | En attente du porteur | L7 : plantages des 2 apps, de l'API, du back-office et de la page de suivi envoyés à Sentry sans donnée personnelle (tests) ; SMS à l'équipe après 5 SMS ou 5 paiements échoués de suite (test en base). Reste au porteur : compte Sentry et `tara config` partie 7, puis `tara apk`. Journaux : JSON masqués sur le serveur (`tara logs`), pas centralisés ailleurs.                                           |
| N19 | Qualité du code      | Tests sur tarification, attribution, portefeuilles (80 %) ; CI                                      | Fait                  | CI : `.github/workflows/ci.yml`, `rider.yml`, `client.yml`. Couverture mesurée et imposée (L9) : `pnpm --filter @tara/api test:rules-coverage`, 80 % des lignes, instructions et fonctions de `pricing`, `dispatch`, `finance` (mesuré : 94 à 95 % des lignes), 75 % des cas « si… sinon » (mesuré : 80 à 86 %).                                                                                                |
| N20 | Propriété            | Code, stores, domaines, prestataires au nom de la société du porteur                                | En attente du porteur | Dépôt GitHub, compte Google Play, domaine, Sebpay, Meta, Hostinger : à confirmer par le porteur.                                                                                                                                                                                                                                                                                                                |

## 3. Résumé

Sur 29 lignes : **11 faites**, **2 pas faites**, **11 en attente du porteur**, **5 à vérifier** (N19 faite par L9, le 12/12 ; N9 et N18 passées en attente du porteur par L7, le 11/12 ; N5 faite, N2, N3, N7 et N8 en attente du porteur par L8, le 12/12).
Lots validés le 09/12, dans l'ordre : L5, L11, L6, L7, L8, L9, L10 (détail dans [`LOTS_A_VENIR.md`](LOTS_A_VENIR.md)).

## Essai des appels gratuits (A1)

Après `tara update` et `tara apk`, sur deux téléphones de 2 Go, l'un en 3G (données mobiles),
l'autre sur un autre réseau : le livreur appelle l'expéditeur pendant une course d'essai, puis
l'inverse. À noter : la sonnerie arrive app fermée, le son est clair dans les deux sens,
haut-parleur et micro coupé marchent, sans réponse en 30 s « Appel normal » est proposé, et
l'appel apparaît sur la fiche de la course du back-office. Résultat : _à remplir_.

## Essai des appels gratuits avec le destinataire (A2)

Après `tara update`, pendant une course d'essai : le destinataire ouvre le lien de suivi sur un
téléphone de 2 Go (Chrome), en données mobiles. Le livreur l'appelle depuis l'écran de remise
(« Appel gratuit ») : ça sonne sur la page, il décroche, le son passe dans les deux sens. Puis
page fermée : le SMS « Votre livreur Tara vous appelle » arrive avec le lien ; un second appel
dans les 2 minutes n'envoie pas de second SMS. Enfin le destinataire appelle le livreur depuis la
page. L'appel apparaît sur la fiche de la course du back-office (« Livreur → Destinataire »).
Résultat : _à remplir_.

## 4. Fiche de mesures sur un vrai téléphone (L8)

À faire avec **un téléphone Android de 2 Go de mémoire** (le plus modeste visé), les apps
installées depuis `https://apps.<domaine>` après `tara apk`. Aucun outil technique : le
chronomètre et les réglages d'Android suffisent. Noter les résultats dans le tableau, avec la
date et le modèle du téléphone.

**Avant de commencer** : batterie chargée à 100 %, téléphone redémarré, aucune autre app
ouverte, données mobiles (pas de Wi-Fi) pour les mesures de data.

1. **Ouverture (N3, moins de 3 s).** Fermer complètement l'app (bouton des apps récentes,
   balayer l'app). Lancer le chronomètre d'un autre téléphone, toucher l'icône Tara, arrêter
   quand l'écran d'accueil est utilisable (carte ou liste affichée). Faire 3 essais pour
   chaque app et noter le plus lent.
2. **Data (N7, moins de 5 Mo par heure).** Réglages › Réseau › Utilisation des données ›
   remettre le compteur à zéro ou noter le chiffre de l'app Tara Livreur. Livreur en ligne
   pendant 1 heure avec au moins 2 courses d'essai (photos comprises). Relever le chiffre de
   l'app : la différence est la data de l'heure.
3. **Batterie (N8, moins de 8 % par heure).** Pendant la même heure : noter le pourcentage
   au début et à la fin, puis Réglages › Batterie › utilisation par app : part de Tara Livreur.
   Écran allumé comme en vrai (le livreur regarde la carte de temps en temps).
4. **Essai en 2G (N5).** Réglages › Réseau mobile › Type de réseau préféré : « 2G
   uniquement ». Faire une course complète (accepter, photo de l'enlèvement, remise avec le
   code). Noter si tout passe et le temps d'envoi de la photo. Remettre ensuite le réseau
   automatique.

| Mesure                         | Objectif | App livreur | App expéditeur | Date, téléphone |
| ------------------------------ | -------- | ----------- | -------------- | --------------- |
| Poids (affiché par `tara apk`) | < 25 Mo  |             |                |                 |
| Ouverture (plus lent de 3)     | < 3 s    |             |                |                 |
| Data en 1 heure                | < 5 Mo   |             | —              |                 |
| Batterie en 1 heure            | < 8 %    |             | —              |                 |
| Course complète en 2G          | réussie  |             |                |                 |
