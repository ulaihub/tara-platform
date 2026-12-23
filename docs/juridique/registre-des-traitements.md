# Registre des traitements de données personnelles

Dossier de conformité à la loi n° 2024/017 relative à la protection des données à caractère personnel, à remettre au juriste puis à l'Autorité de protection des données personnelles (APDP). Version officielle 2026-12.5 · Établi le 13 novembre 2026, mis à jour le 21 décembre 2026 (en vigueur à compter du 20 décembre 2026) à partir du code de la plateforme : chaque durée et chaque destinataire cités ci-dessous correspondent à ce que le logiciel fait réellement.

Exploitation provisoire sous Harissone (Douala, Bali — tél. : 640-1140-64), rattachée à l'écosystème Ulaï, dans l'attente de l'immatriculation de la SARLU. Le RCCM et le NIU de la SARLU seront indiqués dès son immatriculation. Le registre est à tenir à jour à chaque nouvelle fonction qui touche des données personnelles.

## Responsable du traitement

| Rubrique                              | Valeur                                                                                                                                                         |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Société                               | Exploitation provisoire : Harissone (écosystème Ulaï), Douala, Bali (Cameroun) — SARLU en cours d'immatriculation (RCCM et NIU indiqués dès l'immatriculation) |
| Représentant                          | Harissone (exploitant provisoire, futur gérant)                                                                                                                |
| Contact pour les personnes concernées | téléphone 640-1140-64 (Douala, Bali) ; aussi depuis les apps (Profil, « Signaler un problème »)                                                                |
| Délégué à la protection des données   | désigné par prudence (traitement à grande échelle : positions, pièces d'identité) : Harissone (référent provisoire, 640-1140-64)                               |

## Les traitements

### 1. Comptes et connexion

| Rubrique      | Contenu                                                                                                                                                                                                                                                                                         |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Personnes     | expéditeurs (particuliers et boutiques), livreurs, équipe Tara                                                                                                                                                                                                                                  |
| Données       | numéro de téléphone, nom, langue, appareil (identifiant d'installation, système), adresse IP, sessions ; pour l'équipe : rôles et secret de double authentification (chiffré) ; résultat du contrôle du téléphone (L10 : téléphone d'origine ou modifié, app venue de Google Play ou non, date) |
| Finalité      | créer le compte, se connecter par code SMS, sécuriser les accès                                                                                                                                                                                                                                 |
| Base légale   | consentement (conditions et politique acceptées par case à cocher et code SMS) et exécution du contrat                                                                                                                                                                                          |
| Durée         | tant que le compte existe ; codes SMS et sessions expirées supprimés après 30 jours ; compte supprimé à la demande (données effacées ou anonymisées)                                                                                                                                            |
| Destinataires | équipe Tara selon son rôle ; opérateur SMS (Orange Cameroun, Twilio en secours) pour l'envoi du code ; Google (contrôle Play Integrity, L10 : jeton du téléphone, sans nom ni numéro ; Google peut traiter hors du Cameroun, à faire valider par l'avocat)                                      |

### 2. Commandes et livraisons

| Rubrique      | Contenu                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Personnes     | expéditeurs, destinataires (sans compte), livreurs                                                                                                                                                                                                                                                                                                                                                                                                           |
| Données       | adresses et points placés sur la carte, repères (dont ceux proposés par un livreur, avec leur auteur), photo de façade et note vocale d'une adresse, nom et numéro du destinataire, contenu déclaré et photo du colis, réponse « serez-vous là ? », codes d'enlèvement et de livraison (hachés), photos de preuve, notes données                                                                                                                             |
| Finalité      | prendre, attribuer et suivre les livraisons, prouver la remise du colis                                                                                                                                                                                                                                                                                                                                                                                      |
| Base légale   | exécution du contrat avec l'expéditeur, au bénéfice du destinataire, informé par la page de suivi ; données limitées à la livraison et masquées après 30 jours                                                                                                                                                                                                                                                                                               |
| Durée         | coordonnées du destinataire **masquées 30 jours** après la fin de la commande ; commande elle-même gardée avec la comptabilité ; photos de preuve et du colis **90 jours**, sauf litige ou incident ouvert sur la commande                                                                                                                                                                                                                                   |
| Destinataires | livreur de la course (numéro du destinataire tant que la course est en cours), expéditeur, équipe Tara ; destinataire par SMS ou WhatsApp (lien de suivi ; pour un envoi de plusieurs colis, lien pour placer son point, envoyé au nom de l'expéditeur, nombre limité par compte et par jour, 300 par défaut). Les contacts du téléphone et les listes collées sont lus sur le téléphone de l'expéditeur : seuls les clients qu'il envoie parviennent à Tara |

### 3. Livreurs : validation et suivi des courses

| Rubrique      | Contenu                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Personnes     | livreurs, leurs garants et contacts d'urgence                                                                                                                                                                                                                                                                                                                                                                                                      |
| Données       | pièces d'identité et du véhicule (dont permis B, visite technique et assurance des marchandises selon le véhicule, PR 119), selfie (**chiffrés**), dates d'expiration, garant (nom, numéro), contact d'urgence ; dernière position en ligne (effacée 15 minutes après le dernier envoi) ; **trajet de chaque course** (une position toutes les 10 s, de l'acceptation à la fin) ; alertes de sécurité (SOS) ; notes et fiabilité                   |
| Finalité      | vérifier l'identité et le droit de conduire, attribuer les courses aux plus proches, sécurité du livreur et des colis, preuves en cas de litige, lutte contre la fraude ; selfie validé montré à l'expéditeur de la course (le reconnaître) et au livreur lui-même sur son profil (PR 118, gardé sur son téléphone, effacé à la déconnexion) ; type, marque, couleur et plaque du véhicule montrés à l'expéditeur et sur la page de suivi (PR 119) |
| Base légale   | consentement et exécution du contrat de partenariat (trajet : sécurité du livreur, preuve en cas de litige, lutte contre la fraude)                                                                                                                                                                                                                                                                                                                |
| Durée         | pièces : tant que le compte existe, effacées à sa suppression, et **90 jours** après le refus d'une candidature ; trajets détaillés **90 jours**, sauf litige ou incident ouvert (résumé gardé avec la commande)                                                                                                                                                                                                                                   |
| Destinataires | équipe Tara (validation, support, répartition ; chaque consultation d'un trajet est tracée) ; la police, appelée par l'équipe, seulement en cas d'alerte SOS déclenchée par le livreur                                                                                                                                                                                                                                                             |

### 4. Paiements, portefeuilles et comptabilité

| Rubrique      | Contenu                                                                                                                                                                                                                                 |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Personnes     | expéditeurs, boutiques, destinataires qui paient, livreurs                                                                                                                                                                              |
| Données       | montants, numéro Mobile Money et opérateur, références de l'agrégateur, soldes, reversements, retraits, écritures du grand livre                                                                                                        |
| Finalité      | encaisser, reverser aux boutiques, payer les livreurs, tenir la comptabilité, contrôler les comptes chaque jour                                                                                                                         |
| Base légale   | exécution du contrat ; obligation légale (comptabilité)                                                                                                                                                                                 |
| Durée         | 10 ans, durée légale de conservation des pièces comptables (Acte uniforme OHADA relatif au droit comptable et à l'information financière, 2017) ; écritures rattachées à un compte anonyme après suppression du compte                  |
| Destinataires | équipe finance de Tara ; agrégateur Mobile Money (Sebpay) : numéro, montant, nom du bénéficiaire d'un reversement (répartition : 20 % Tara / 80 % agence sur les courses d'agence ; 30 % Tara sur le réseau direct, 25 % en utilitaire) |

### 5. Notifications

| Rubrique      | Contenu                                                                                                                                        |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Personnes     | toutes                                                                                                                                         |
| Données       | numéro ou jeton de notification de l'appareil, contenu du message                                                                              |
| Finalité      | prévenir de l'état des livraisons, des propositions de course, des paiements                                                                   |
| Durée         | numéro effacé de l'historique des messages après 30 jours ; codes à transmettre (chiffrés) effacés après 1 jour                                |
| Destinataires | opérateurs SMS (Orange Cameroun ; Twilio, États-Unis, en secours), WhatsApp (Meta), notifications des téléphones (Google Firebase, États-Unis) |

### 6. Support et litiges

| Rubrique      | Contenu                                                                                                    |
| ------------- | ---------------------------------------------------------------------------------------------------------- |
| Données       | demandes, échanges, preuves jointes, décisions                                                             |
| Finalité      | répondre aux demandes et assurer le suivi de la mise en relation (Tara ne gère ni ne tranche aucun litige) |
| Durée         | **90 jours** après la clôture de la demande (messages et pièces jointes)                                   |
| Destinataires | équipe support de Tara                                                                                     |

### 7. Analyse automatique de la photo du colis

| Rubrique      | Contenu                                                                                                                                 |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Données       | la photo seule, sans nom ni numéro                                                                                                      |
| Finalité      | proposer la taille et la nature du colis, signaler un objet interdit visible ; l'expéditeur confirme ou corrige, rien n'est décidé seul |
| Destinataires | Anthropic (États-Unis)                                                                                                                  |

### 8. Sécurité et journal d'audit

| Rubrique    | Contenu                                                                                                                                |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Données     | actions sensibles de l'équipe et des utilisateurs (qui, quoi, quand, adresse IP, appareil), journaux techniques sans numéros ni jetons |
| Finalité    | sécurité, preuve des acceptations des conditions, enquête en cas d'incident                                                            |
| Base légale | obligation de sécurité ; intérêt légitime                                                                                              |
| Durée       | journal d'audit non modifiable, conservé 5 ans (prescription commerciale) ; purge à programmer avant la fin 2031                       |

### 8 bis. Remontée des plantages (L7)

| Rubrique      | Contenu                                                                                                                                                                                        |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Données       | aucune donnée personnelle voulue : type et message nettoyé de l'erreur, fichier et ligne du code, service, version ; numéros, adresses électroniques, positions et codes retirés avant l'envoi |
| Finalité      | savoir qu'une app ou le serveur plante, pour corriger                                                                                                                                          |
| Base légale   | intérêt légitime (fiabilité du service)                                                                                                                                                        |
| Durée         | 30 jours chez Sentry (offre gratuite)                                                                                                                                                          |
| Destinataires | Sentry (Functional Software, région Union européenne, Allemagne) ; équipe technique de Tara                                                                                                    |

Un nom glissé dans un message d'erreur ne peut pas être reconnu automatiquement : le risque est
réduit (message coupé, une ligne, aucune donnée de requête) mais pas nul. **À faire voir par
l'avocat** avec les autres transferts.

### 8 ter. Appels gratuits dans les apps (A1) et la page de suivi (A2)

| Rubrique      | Contenu                                                                                                                                                            |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Personnes     | livreurs, expéditeurs, destinataires (sans compte, par la page de suivi ; SMS « votre livreur vous appelle » au numéro donné par l'expéditeur)                     |
| Données       | trace de l'appel : course, qui appelle, qui reçoit, heures, issue, durée ; **la voix n'est jamais enregistrée** ni gardée ; les numéros ne sont pas montrés        |
| Finalité      | se joindre pendant la course sans crédit ; régler un litige (« il ne m'a pas appelé »)                                                                             |
| Base légale   | exécution du contrat                                                                                                                                               |
| Durée         | proposée : celle de la course (**à fixer avec l'avocat**)                                                                                                          |
| Destinataires | équipe Tara (fiche de la course) ; la voix passe par notre serveur (coturn, sur notre VPS) quand les téléphones ne se joignent pas directement, sans y être gardée |

### 9. Agences partenaires (H11-1)

| Rubrique      | Contenu                                                                                                                                                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Données       | nom et téléphone du responsable de l'agence ; RCCM, NIU et adresse de l'agence (facultatifs) ; agence de chaque livreur et boutique                                                                                      |
| Finalité      | gérer le partenariat : alertes de solde par SMS, accès à l'espace agence, contrat et factures ; rattacher les livreurs et les boutiques                                                                                  |
| Base légale   | exécution du contrat « agence partenaire » (à faire relire par l'avocat)                                                                                                                                                 |
| Destinataires | équipe Tara (administrateurs, opérations, finance) ; jamais montrées aux expéditeurs ; le destinataire voit seulement le nom de l'agence de son livreur et le numéro de service client qu'elle a choisi de rendre public |
| Durée         | durée du partenariat, puis 5 ans (prescription commerciale)                                                                                                                                                              |

Ajout du 24/12 (**à faire valider par l'avocat**) : **numéro du service client de l'agence**,
facultatif, donné par elle en sachant qu'il est visible. Montré sur la page de suivi, avec le nom
de l'agence, dès que son livreur prend la course et jusqu'à la fin du délai de réclamation, puis
retiré. Le numéro du responsable n'est jamais montré. Chaque changement est au journal d'audit.
Finalité : le destinataire peut joindre le transporteur en cas de problème.

Ajout H11-1b : **pièces de l'agence** (CNI du gérant, plan de localisation, contrat signé,
liste des livreurs, RCCM, NIU, ACF ou patente, justificatif du bureau, RIB ou compte Mobile
Money marchand), déposées par le responsable sur la page « Devenir agence partenaire »
(numéro confirmé par code SMS) ou par l'équipe. Chiffrées au stockage, ouvertes par les
opérations et les administrateurs seulement, chaque ouverture au journal d'audit.
Information affichée sur la page et case « J'ai lu » gardée au journal (avec l'adresse IP).
**Texte de l'information à faire relire par l'avocat.** Même durée que ci-dessus.

Ajout H11-2 : **compte de l'agence** : numéro Mobile Money de retrait, recharges et
retraits, mouvements liés à ses courses. Finalité : payer l'agence et prendre la part de
Tara. Vus par le responsable (page `/agence`) et par l'équipe Tara (opérations, finance,
administrateurs). Pièces comptables : 10 ans (comme les autres écritures).

Ajout H11-4 : **l'agence voit ses livreurs** (nom, téléphone, véhicule, photo du visage,
état de l'inscription) pour les reconnaître ; **attestation datée** du responsable (« pièces
et véhicule vus ») et son numéro, au journal. Finalité : vérifier que le livreur travaille
bien pour l'agence avant sa validation par Tara. Durée : celle du compte livreur. **À faire
relire par l'avocat** (information des livreurs d'agence).

Ajout H11b : **« Mon activité » de l'agence** : pour **ses** livreurs seulement (jamais les
livreurs Tara qui ont fait ses courses), nombre de courses, délai médian de l'enlèvement à
la remise et note moyenne reçue. Finalité : suivre son activité avec Tara. Calculé à la
demande, rien de plus n'est gardé. **À faire relire par l'avocat** avec l'attestation H11-4.

## Transferts hors du Cameroun

| Prestataire                        | Pays                                           | Données                                                | Pourquoi                                                                        |
| ---------------------------------- | ---------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Twilio                             | États-Unis                                     | numéro, message                                        | secours si l'opérateur SMS camerounais échoue                                   |
| Google Firebase                    | États-Unis                                     | jeton de l'appareil, titre et texte de la notification | notifications des téléphones                                                    |
| Meta (WhatsApp)                    | Union européenne, États-Unis                   | numéro, message                                        | messages aux destinataires (si activé)                                          |
| Anthropic                          | États-Unis                                     | photo du colis                                         | analyse automatique                                                             |
| Sentry                             | Union européenne (Allemagne)                   | plantages, sans donnée personnelle voulue              | remontée des plantages (L7)                                                     |
| Hébergeur et stockage des fichiers | Hostinger, centre de données de Paris (France) | toutes les données                                     | serveurs de la plateforme ; le stockage compatible S3 permet de choisir le pays |

Tout transfert hors du Cameroun demande l'autorisation préalable de l'APDP (loi n° 2024/017) : demande à déposer pour chaque prestataire ci-dessus, avec les conditions de confidentialité et de sécurité de chacun (contrats ou conditions de traitement des données publiés par Twilio, Google, Meta, Anthropic, Sentry et Hostinger). Alternative à étudier : héberger la plateforme au Cameroun, ce qui supprimerait le transfert le plus large (toutes les données).

## Mesures de sécurité

Détail dans [`docs/SECURITE.md`](../SECURITE.md). En résumé : connexion par code SMS, double authentification pour l'équipe, droits par rôle vérifiés sur chaque route, pièces d'identité et secrets chiffrés (AES-256-GCM), échanges chiffrés, base de données à moindre privilège, journal d'audit non modifiable, masquage automatique des destinataires après 30 jours, revue de sécurité sans défaut critique ni majeur (13 novembre 2026).

## Droits des personnes

| Droit                     | Comment                                                                                                                                                                                                                                                               |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Information               | politique de confidentialité affichée en entier dans les apps et sur la page de suivi, acceptée par case à cocher et code SMS                                                                                                                                         |
| Accès et portabilité      | depuis l'app : téléchargement de toutes ses données (fichier lisible)                                                                                                                                                                                                 |
| Effacement                | depuis l'app : suppression du compte, confirmée par code SMS (livreurs : fermeture demandée depuis l'app, faite par un administrateur) ; refusée tant qu'une commande est en cours, qu'une somme reste due, qu'un solde reste chez Tara ou qu'un retrait est en cours |
| Rectification, opposition | auprès du contact ci-dessus, réponse sous 30 jours                                                                                                                                                                                                                    |
| Destinataires sans compte | service client indiqué sur la page de suivi ; leurs données sont masquées 30 jours après la livraison                                                                                                                                                                 |

## Violation de données

Procédure dans [`docs/SECURITE.md`](../SECURITE.md) (« Réponse à un incident ») : détecter, contenir, évaluer avec le journal d'audit, notifier, corriger. Notification à l'APDP dans les 72 heures après la découverte, et aux personnes concernées sans tarder en cas de risque pour elles : ce qui s'est passé, les données touchées, les risques et les mesures prises.

## Démarches et points ouverts

1. **Déclaration à l'APDP** de chacun des traitements ci-dessus, et demande d'autorisation des transferts hors du Cameroun, dès que l'autorité reçoit les dossiers (la loi est applicable depuis le 23 juin 2026).
2. **Référent pour la protection des données** : à désigner (le gérant au début) ; son contact figure dans la politique de confidentialité.
3. **Hébergement** : le serveur est en France ; un hébergement au Cameroun réduirait le risque lié aux transferts (sanctions élevées en cas de transfert sans autorisation).
4. **Purges** : 30 et 90 jours appliqués chaque nuit par le logiciel ; 5 ans (journal d'audit) et 10 ans (comptabilité) à programmer avant les échéances.
5. **Mise à jour de la politique** : version 2026-11.5 (code secret, empreinte digitale gardée sur le téléphone, codes par WhatsApp), présentée à tous les utilisateurs, qui l'acceptent de nouveau (case cochée, sans nouveau code SMS). Version 2026-11.6 : envoi de plusieurs colis (contacts et listes lus sur le téléphone, lien envoyé au destinataire pour placer son point).

Le logiciel applique ces durées automatiquement chaque nuit : destinataires (30 jours) ; trajets, photos, demandes au support et pièces des livreurs refusés (90 jours).
