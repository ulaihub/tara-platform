# Historique du projet

Liste des tâches suivies : [historique/TACHES.md](historique/TACHES.md). Chaque demande de fusion (PR) fusionnée, avec son texte complet dans `docs/historique/PR-NNN.md`
(ce qui a été fait, pourquoi, vérifications, points restés ouverts). Les règles et décisions
qui en découlent sont résumées dans [DECISIONS.md](DECISIONS.md) ; les lots à venir dans
[LOTS_A_VENIR.md](LOTS_A_VENIR.md).

**À chaque fusion :** ajouter la ligne de la PR ici et son texte dans `docs/historique/`
(titre, date, branche, description sans les lignes de signature).

## Fondations et phases 0 à 5 (serveur, argent, apps, page de suivi)

| PR                         | Fusion     | Sujet                                                                                |
| -------------------------- | ---------- | ------------------------------------------------------------------------------------ |
| [1](historique/PR-001.md)  | 2026-11-03 | Phase 0 — fondations du monorepo et schéma de données                                |
| [2](historique/PR-002.md)  | 2026-11-03 | Phase 1 — back-end cœur (A1–A5, B1–B6, C1–C7)                                        |
| [3](historique/PR-003.md)  | 2026-11-03 | Sécurité — passe de durcissement avant la phase 2                                    |
| [4](historique/PR-004.md)  | 2026-11-03 | Phase 2 : attribution des courses et temps réel (D1–D4, F1, F3)                      |
| [5](historique/PR-005.md)  | 2026-11-03 | Phase 3 : argent — paiements, encaissements, portefeuilles, reversements (G1–G8, E5) |
| [6](historique/PR-006.md)  | 2026-11-06 | Phase 4 : app livreur (Flutter)                                                      |
| [7](historique/PR-007.md)  | 2026-11-03 | Bump actions/checkout from 5 to 7                                                    |
| [8](historique/PR-008.md)  | 2026-11-03 | Bump actions/setup-node from 5 to 7                                                  |
| [9](historique/PR-009.md)  | 2026-11-03 | Bump pnpm/action-setup from 4 to 5                                                   |
| [10](historique/PR-010.md) | 2026-11-03 | CI : recherche de secrets limitée à la branche testée                                |
| [11](historique/PR-011.md) | 2026-11-06 | Phase 5 : app expéditeur et page de suivi                                            |

## Back-office, pilote, mise en ligne, sécurité des colis

| PR                         | Fusion     | Sujet                                                                                    |
| -------------------------- | ---------- | ---------------------------------------------------------------------------------------- |
| [12](historique/PR-012.md) | 2026-11-26 | Bump actions/setup-java from 5 to 6                                                      |
| [13](historique/PR-013.md) | 2026-11-26 | Bump actions/upload-artifact from 4 to 7                                                 |
| [14](historique/PR-014.md) | 2026-11-26 | Bump pnpm/action-setup from 5 to 6                                                       |
| [21](historique/PR-021.md) | 2026-11-13 | Phase 6 : back-office d'exploitation (H1 à H8) et modèle de prix validé                  |
| [22](historique/PR-022.md) | 2026-11-13 | CI allégée : un workflow par partie, APK seulement à la fusion                           |
| [25](historique/PR-025.md) | 2026-11-13 | Phase 7 : test de charge, revue de sécurité, stockage S3, dossier APDP                   |
| [26](historique/PR-026.md) | 2026-11-13 | Pilote : conservation 90 jours, tout Douala, mise en ligne sur VPS                       |
| [27](historique/PR-027.md) | 2026-11-13 | Mise en ligne : serveur KVM 1 (4 Go) pris en charge                                      |
| [28](historique/PR-028.md) | 2026-11-13 | Téléphones de test : codes lisibles sur le serveur, sans crédit SMS                      |
| [29](historique/PR-029.md) | 2026-11-13 | Apps plus compactes, tara paiements, clé de test stable                                  |
| [30](historique/PR-030.md) | 2026-11-13 | Adresses : 134 quartiers de Douala et quartier affiché sous l'épingle                    |
| [31](historique/PR-031.md) | 2026-11-14 | Apps iPhone prêtes pour TestFlight (Codemagic)                                           |
| [32](historique/PR-032.md) | 2026-11-15 | Back-office sur téléphone : menu en tiroir, tableaux et carte adaptés                    |
| [33](historique/PR-033.md) | 2026-11-15 | Notifications de l'app expéditeur (Android et iPhone)                                    |
| [34](historique/PR-034.md) | 2026-11-15 | Temps réel : reconnexion après un jeton expiré pendant une coupure                       |
| [35](historique/PR-035.md) | 2026-11-15 | Retraits et fermeture de compte : frais partagés, solde protégé, données téléchargeables |
| [36](historique/PR-036.md) | 2026-11-15 | Sécurité des colis (vol, dommage) et volet juridique complet                             |
| [37](historique/PR-037.md) | 2026-11-15 | APK : publication d’un seul coup, après vérification de l’archive                        |

## Connexion, envoi en masse, tournée, solde des boutiques, frais validés

| PR                         | Fusion     | Sujet                                                                                  |
| -------------------------- | ---------- | -------------------------------------------------------------------------------------- |
| [38](historique/PR-038.md) | 2026-11-16 | Connexion : conditions sans code SMS, session de 90 jours                              |
| [39](historique/PR-039.md) | 2026-11-16 | Connexion : code secret, empreinte, solde masqué, code par WhatsApp et lecture du SMS  |
| [40](historique/PR-040.md) | 2026-11-16 | Commandes « créées » : paiement attendu visible, départ avancé par le dispatch         |
| [41](historique/PR-041.md) | 2026-11-16 | Connexion : le refus du code reste affiché, lecture du SMS limitée aux SMS de Tara     |
| [42](historique/PR-042.md) | 2026-11-17 | Mise à jour du serveur : migrations appliquées, rôles conservés                        |
| [43](historique/PR-043.md) | 2026-11-17 | Envoi de plusieurs colis : colis numérotés, frais justes, livreur guidé à l'enlèvement |
| [44](historique/PR-044.md) | 2026-11-17 | Envoi en masse : 100 colis, clients qui placent leur point, portefeuille boutique      |
| [45](historique/PR-045.md) | 2026-11-18 | Boutiques : solde Tara rechargeable, payé avant les ventes, réserve du soir            |
| [46](historique/PR-046.md) | 2026-11-18 | Garantie, annulation et attente payantes (idées A, C, D)                               |
| [47](historique/PR-047.md) | 2026-11-18 | Attente : 30 minutes comptées au plus (400 F)                                          |
| [48](historique/PR-048.md) | 2026-11-19 | Expéditeur absent : départ du livreur après 30 minutes, attente payée                  |
| [49](historique/PR-049.md) | 2026-11-19 | Tournée : plusieurs colis d'un envoi, un seul livreur (2c)                             |
| [50](historique/PR-050.md) | 2026-11-19 | Reversements : rien ne part sous le minimum du prestataire (Sebpay 30 000 F)           |

## Refonte visuelle (apps, web, back-office) et carte réelle

| PR                         | Fusion     | Sujet                                                                                                                           |
| -------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------- |
| [51](historique/PR-051.md) | 2026-11-20 | Refonte · socle visuel : verre réglable, rouge vif, vrais logos, liquide vif                                                    |
| [52](historique/PR-052.md) | 2026-11-20 | Refonte · éléments en relief et accueil de l’app expéditeur                                                                     |
| [53](historique/PR-053.md) | 2026-11-20 | Refonte · portefeuille et accueil fidèles aux maquettes                                                                         |
| [54](historique/PR-054.md) | 2026-11-20 | Refonte · onglet Commandes et barre du bas fidèles aux maquettes                                                                |
| [55](historique/PR-055.md) | 2026-11-20 | Recharge : dire avant de payer que le solde se retire à partir du minimum                                                       |
| [56](historique/PR-056.md) | 2026-11-20 | Refonte · Profil fidèle à la maquette                                                                                           |
| [57](historique/PR-057.md) | 2026-11-20 | Refonte livreur · accueils fidèles à la maquette                                                                                |
| [58](historique/PR-058.md) | 2026-11-20 | Refonte livreur · onglet Gains fidèle à la maquette                                                                             |
| [59](historique/PR-059.md) | 2026-11-20 | Refonte livreur · Profil fidèle à la maquette                                                                                   |
| [60](historique/PR-060.md) | 2026-11-20 | Refonte livreur · proposition de course fidèle à la maquette                                                                    |
| [61](historique/PR-061.md) | 2026-11-20 | Refonte livreur · enlèvement, en route et livraison fidèles aux maquettes                                                       |
| [62](historique/PR-062.md) | 2026-11-20 | Refonte livreur · encaissement, échec et course livrée                                                                          |
| [63](historique/PR-063.md) | 2026-11-20 | Refonte livreur · SOS, recharger, reverser et retirer                                                                           |
| [64](historique/PR-064.md) | 2026-11-20 | Refonte livreur · derniers écrans                                                                                               |
| [65](historique/PR-065.md) | 2026-11-20 | Refonte web · page de suivi du destinataire (Web-Suivi)                                                                         |
| [66](historique/PR-066.md) | 2026-11-20 | Refonte web · page « Mon point » (Web-Point)                                                                                    |
| [67](historique/PR-067.md) | 2026-11-20 | Refonte web · vérifier un reçu (Web-Verifier-Recu)                                                                              |
| [68](historique/PR-068.md) | 2026-11-20 | Refonte back-office · cadre, connexion et accueil                                                                               |
| [69](historique/PR-069.md) | 2026-11-20 | Refonte back-office · carte en direct, commandes, verre et téléphone                                                            |
| [70](historique/PR-070.md) | 2026-11-20 | Refonte back-office · livreurs, boutiques et tarifs                                                                             |
| [71](historique/PR-071.md) | 2026-11-20 | Refonte back-office · finance, contrôle, support, indicateurs, équipe                                                           |
| [72](historique/PR-072.md) | 2026-11-25 | Sécurité : Next.js à jour et dépendances corrigées                                                                              |
| [73](historique/PR-073.md) | 2026-11-25 | App livreur : barre de menu fine en pilule                                                                                      |
| [74](historique/PR-074.md) | 2026-11-25 | Livreur : carte réelle, carte déplaçable, retour à l’accueil ; suivi expéditeur sur les rues ; validation des remises sans code |
| [75](historique/PR-075.md) | 2026-11-25 | Livreur muet : course retirée après 3 min avant l’enlèvement ; livreur le plus proche par les rues                              |
| [76](historique/PR-076.md) | 2026-11-25 | Livreur trouvé : photo et moto ; messages expéditeur ↔ livreur et support en direct                                             |

## Fidélité aux maquettes, outils et mémoire du projet

| PR                          | Fusion     | Sujet                                                                                                                          |
| --------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------ |
| [77](historique/PR-077.md)  | 2026-11-26 | Présentation expéditeur et livreur refaite d'après les maquettes                                                               |
| [78](historique/PR-078.md)  | 2026-11-26 | Fidélité lot 1 : connexion, code, conditions, bienvenue ; WhatsApp avec repli SMS en 45 s                                      |
| [79](historique/PR-079.md)  | 2026-11-26 | Finesse : boutons et champs en pilule, barre d'onglets pilule dans l'app expéditeur                                            |
| [80](historique/PR-080.md)  | 2026-11-26 | Fidélité lot 2 : accueil, commandes et nouvelle livraison                                                                      |
| [81](historique/PR-081.md)  | 2026-11-26 | Cloche des notifications et « Mon activité » de la boutique                                                                    |
| [82](historique/PR-082.md)  | 2026-11-26 | Paiement en attente, suivi « livreur trouvé » ; logos Orange Money / MTN lisibles                                              |
| [83](historique/PR-083.md)  | 2026-11-26 | Carte : repères de Douala pour placer le point précisément                                                                     |
| [84](historique/PR-084.md)  | 2026-11-26 | Mises à jour des dépendances (API, back-office, apps)                                                                          |
| [87](historique/PR-087.md)  | 2026-11-26 | Lot 3 · Suivi (livré, échec, retour) et profil fidèles aux maquettes                                                           |
| [88](historique/PR-088.md)  | 2026-11-26 | Pages web : vraie carte et code de livraison avec renvoi                                                                       |
| [89](historique/PR-089.md)  | 2026-11-27 | Livreur lot A : scan du code d'enlèvement et écran En route fidèles aux maquettes                                              |
| [90](historique/PR-090.md)  | 2026-11-27 | Livreur lot B : Livraison impossible et Retour du colis fidèles aux maquettes                                                  |
| [91](historique/PR-091.md)  | 2026-11-27 | Maquettes de la refonte et outils de comparaison dans le projet                                                                |
| [92](historique/PR-092.md)  | 2026-11-27 | CLAUDE.md : consignes et état du projet, fichiers à tenir à jour                                                               |
| [93](historique/PR-093.md)  | 2026-11-27 | Mémoire du projet : décisions, historique complet, lots à venir                                                                |
| [94](historique/PR-094.md)  | 2026-11-27 | Retour du colis sans dette : payé d'avance, sinon gardé au bureau Tara                                                         |
| [95](historique/PR-095.md)  | 2026-11-27 | Démarrage sous Windows : chemin du back-office, étape generate dans le README                                                  |
| [96](historique/PR-096.md)  | 2026-11-30 | Livreur lot C : Recharger, Retirer, Reverser, Pièces fidèles aux maquettes                                                     |
| [97](historique/PR-097.md)  | 2026-11-30 | Mémoire du projet après le lot C : dates, décision sur les petits soldes (autre agrégateur)                                    |
| [98](historique/PR-098.md)  | 2026-11-30 | Expéditeur : envoi en masse fidèle aux maquettes, écran « En attente d'adresse »                                               |
| [99](historique/PR-099.md)  | 2026-11-30 | Expéditeur : portefeuille, demander l'adresse, supprimer le compte, service client fidèles aux maquettes                       |
| [103](historique/PR-103.md) | 2026-12-07 | Livreur : Fermer le compte, Gain, Noter fidèles aux maquettes ; capture « 02 code » stable                                     |
| [104](historique/PR-104.md) | 2026-12-08 | Repères de Douala tirés d'OpenStreetMap (893 lieux), aussi sur la page web                                                     |
| [105](historique/PR-105.md) | 2026-12-08 | Livreurs : « Proposer un repère », l'équipe valide dans l'onglet « Repères »                                                   |
| [106](historique/PR-106.md) | 2026-12-08 | Carte plus claire : sans points muets ni noms vagues ; Babylone rattaché à New Bell                                            |
| [107](historique/PR-107.md) | 2026-12-08 | Décision : code de livraison par SMS seulement, jamais en QR                                                                   |
| [108](historique/PR-108.md) | 2026-12-08 | Mises à jour de paquets (remplace les PR 100 à 102 de Dependabot)                                                              |
| [109](historique/PR-109.md) | 2026-12-08 | App livreur : retour à la carte 0.28.0 (débloque tara apk)                                                                     |
| [110](historique/PR-110.md) | 2026-12-08 | Mémoire : remarques R1 à R11 des essais sur téléphone, décisions du porteur                                                    |
| [111](historique/PR-111.md) | 2026-12-08 | Mémoire : R12 nouveaux véhicules (première version)                                                                            |
| [112](historique/PR-112.md) | 2026-12-08 | Mémoire : R12 voiture et utilitaire ; camion et déménagement en V2                                                             |
| [113](historique/PR-113.md) | 2026-12-08 | Décision : prix et pièces de la voiture et de l'utilitaire (R12)                                                               |
| [114](historique/PR-114.md) | 2026-12-08 | Argent et courses bloquées : remise toujours avec le code, argent mis de côté rendu, « solde insuffisant » (R1 à R3)           |
| [115](historique/PR-115.md) | 2026-12-08 | Contrôles GitHub au vert et économes : failles de paquets corrigées, fausses alertes de secrets, contrôles sur la PR seulement |
| [116](historique/PR-116.md) | 2026-12-08 | Portefeuille de l'app expéditeur : Recharger, Retirer et Recevoir s'ouvrent de nouveau (R5)                                    |
| [118](historique/PR-118.md) | 2026-12-09 | App livreur : Ma moto sans mot coupé, « Autre » avec saisie, marque et couleur obligatoires (R11) ; sa photo au profil (R10)   |
| [119](historique/PR-119.md) | 2026-12-09 | Livreurs en voiture et en utilitaire : Mon véhicule, pièces selon le véhicule, choix du véhicule, renfort (R12)                |
| [120](historique/PR-120.md) | 2026-12-09 | Bouton principal plus petit partout (R9) ; présentation sans chevauchement (R6) ; planche des écrans (R4)                      |
| [121](historique/PR-121.md) | 2026-12-09 | Mémoire : pas de retouche des écrans, le bouton plus petit suffit (R4 et R9 clos)                                              |
| [122](historique/PR-122.md) | 2026-12-09 | Bouton retour rond et champ téléphone avec drapeau, partout (R7 et R8)                                                         |
| [123](historique/PR-123.md) | 2026-12-09 | Mémoire : ordre des lots qui ne dépendent pas du porteur (L1 à L5)                                                             |
| [124](historique/PR-124.md) | 2026-12-09 | Trajet des courses : points non modifiables, même par le propriétaire de la table (L1)                                         |
| [125](historique/PR-125.md) | 2026-12-09 | Trois tests qui échouaient parfois rendus fiables (L2)                                                                         |
| [126](historique/PR-126.md) | 2026-12-09 | Notifications : firebase_core 5.2.0 et firebase_messaging 17.1.0 dans les deux apps (L4)                                       |
| [127](historique/PR-127.md) | 2026-12-09 | Liste de recette du cahier des charges : ce qui est fait, ce qui manque, lots L6 à L11 (L3)                                    |
| [128](historique/PR-128.md) | 2026-12-09 | Google Play : `tara aab` (apps signées avec la clé d'envoi) et fiche du Play Store (L5)                                        |
| [129](historique/PR-129.md) | 2026-12-09 | Agences partenaires cadrées : décisions H11, compte « Recettes Tara », lots H11a, H11 et H11b                                  |
| [130](historique/PR-130.md) | 2026-12-09 | Ordre de travail : une conversation par lot, agences (H11a à H11b) en premier                                                  |
| [131](historique/PR-131.md) | 2026-12-09 | Compte « Recettes Tara » : virement de la part de Tara chaque lundi à 8 h (H11a)                                               |
| [132](historique/PR-132.md) | 2026-12-09 | Agences partenaires en base, code d'agence à l'inscription du livreur, fiche de l'agence (H11-1)                               |
| [133](historique/PR-133.md) | 2026-12-09 | Pièces des agences et deux niveaux, page « Devenir agence partenaire » (H11-1b)                                                |
| [134](historique/PR-134.md) | 2026-12-10 | Compte des agences partenaires : code PIN, recharge, retraits, part de Tara mise de côté (H11-2)                               |
| [135](historique/PR-135.md) | 2026-12-10 | Répartition des courses d'agence : 2 minutes à ses livreurs, plafond du niveau 1 (H11-3)                                       |
| [136](historique/PR-136.md) | 2026-12-10 | Espace agence : livreurs reconnus par l'agence avant Tara, alerte de solde bas (H11-4)                                         |
| [137](historique/PR-137.md) | 2026-12-10 | Tableaux de bord : évolution de Tara et « Mon activité » des agences (H11b)                                                    |
| [138](historique/PR-138.md) | 2026-12-11 | Page publique de la politique de confidentialité (L12)                                                                         |
| [139](historique/PR-139.md) | 2026-12-11 | Inventaire des écrans : page de la politique de confidentialité (L12)                                                          |
| [140](historique/PR-140.md) | 2026-12-11 | Position du livreur toutes les 60 s à l'arrêt (L11)                                                                            |
| [141](historique/PR-141.md) | 2026-12-11 | Sauvegardes gardées 30 jours et restauration testée (L6)                                                                       |
| [142](historique/PR-142.md) | 2026-12-11 | Remontée des plantages, alertes en série et surveillance du serveur (L7)                                                       |
| [143](historique/PR-143.md) | 2026-12-12 | Mesures : poids des apps, photos sous 150 Ko, fiche de mesures (L8)                                                            |
| [144](historique/PR-144.md) | 2026-12-13 | Couverture des règles importantes mesurée et imposée (L9)                                                                      |
| [147](historique/PR-147.md) | 2026-12-13 | Protections du téléphone : Play Integrity et téléphones modifiés (L10)                                                         |
| [148](historique/PR-148.md) | 2026-12-14 | Appels gratuits livreur ↔ expéditeur dans les apps (A1)                                                                        |
| [149](historique/PR-149.md) | 2026-12-14 | Construction des images : politique de confidentialité gardée dans le contexte Docker                                          |
| [150](historique/PR-150.md) | 2026-12-14 | Appels gratuits livreur ↔ destinataire par la page de suivi (A2)                                                               |
| [151](historique/PR-151.md) | 2026-12-14 | Annulation d'une course après l'enlèvement (back-office)                                                                       |
| [152](historique/PR-152.md) | 2026-12-15 | Annulation après l'enlèvement : refusée si le destinataire a payé en espèces                                                   |
| [153](historique/PR-153.md) | 2026-12-17 | tara config : réponses vérifiées (fournisseur de SMS, WhatsApp, contrôle des téléphones)                                       |
| [154](historique/PR-154.md) | 2026-12-20 | Conditions expéditeurs officielles 2026-12.5 (texte de l'avocat, Tara ne répond d'aucun colis)                                 |
| [155](historique/PR-155.md) | 2026-12-20 | Conditions livreurs officielles 2026-12.5 (le livreur répond seul envers l'expéditeur)                                         |
| [156](historique/PR-156.md) | 2026-12-21 | Registre des traitements officiel 2026-12.5, politique de confidentialité 2026-12.1                                            |
| [157](historique/PR-157.md) | 2026-12-23 | Textes affichés aux agences 2026-12.5 (attestation à refaire)                                                                  |
| [158](historique/PR-158.md) | 2026-12-23 | Politique de confidentialité officielle 2026-12.5                                                                              |
| [159](historique/PR-159.md) | 2026-12-23 | « À savoir pour le destinataire » officiel 2026-12.5, affiché sur la page de suivi                                             |
| [160](historique/PR-160.md) | 2026-12-24 | Contact du destinataire : agence du livreur, sinon support Tara                                                                |
| [161](historique/PR-161.md) | 2026-12-27 | Failles de paquets corrigées : hono, semver et minimatch                                                                       |
| [162](historique/PR-162.md) | 2026-12-27 | Sauvegardes du serveur chiffrées, clé gardée par le porteur                                                                    |
| [163](historique/PR-163.md) | 2026-12-27 | L13 : course complète en un seul test, de la commande au relevé                                                                |
