# Documents juridiques de Tara

Textes rédigés en langage simple au regard du droit camerounais et du droit OHADA (sources
ci-dessous). Tara est exploitée à titre provisoire en attendant l'immatriculation de la SARLU : son
RCCM et son NIU seront ajoutés dès qu'ils existent (nouvelle version des textes). Les points à faire confirmer par un avocat sont regroupés en fin de document.

| Document                                                         | Pour qui                    | Où il apparaît                                           |
| ---------------------------------------------------------------- | --------------------------- | -------------------------------------------------------- |
| [Conditions expéditeurs](conditions-expediteurs.md)              | particuliers et boutiques   | app Tara : inscription, puis à chaque version            |
| [Conditions livreurs](conditions-livreurs.md)                    | livreurs partenaires        | app Tara Livreur + contrat papier au bureau              |
| [À savoir pour le destinataire](conditions-destinataires.md)     | destinataires (sans compte) | page de suivi web, lien des SMS                          |
| [Politique de confidentialité](politique-confidentialite.md)     | tous                        | les deux apps et la page de suivi                        |
| [Textes affichés aux agences](textes-agences.md)                 | agences partenaires         | page `/agence` (inscription, « Mes livreurs »)           |
| [Registre des traitements](registre-des-traitements.md)          | juriste, APDP               | dossier de déclaration (pas affiché dans les apps)       |
| [Contrat de partenariat livreur](contrat-partenariat-livreur.md) | livreurs et leurs garants   | imprimé et signé au bureau (avec l'engagement du garant) |

## Acceptation « dûment signée » (en place dans les deux apps)

Les textes de ce dossier sont ceux que les apps affichent : après une modification, lancer
`pnpm --filter @tara/api legal` (un test refuse une copie pas à jour). Changer la ligne
« Version AAAA-MM » d'un texte le fait accepter de nouveau par tous.

1. **Texte complet dans l'app**, pas seulement un lien : l'utilisateur fait défiler le texte.
2. **Case à cocher explicite**, non cochée par défaut : « J'ai lu et j'accepte les conditions
   (version 2026-11) et la politique de confidentialité ».
3. **Numéro vérifié** : à l'inscription, le code reçu sur le numéro (WhatsApp ou SMS) confirme l'acceptation ;
   la personne qui accepte est celle qui détient le numéro. Une nouvelle version s'accepte
   ensuite depuis la session ouverte avec ce numéro (case cochée, sans nouveau code).
4. **Preuve conservée** : version, date et heure, numéro vérifié, appareil et adresse IP, mode
   de confirmation (code SMS ou session), enregistrés au journal d'audit (non modifiable).
5. **Copie consultable** à tout moment dans l'app (Profil › Conditions acceptées).
6. **Nouvelle version** : présentée à l'ouverture de l'app, acceptée d'un geste (case cochée) ;
   sans acceptation, plus de nouvelle commande (expéditeurs) ni de nouvelle course (livreurs).
7. **Livreurs** : en plus, contrat de partenariat signé sur papier au bureau lors de la
   validation des pièces.

## Points clés rendus explicites (retours contre paiement)

Le paiement des frais avant de récupérer un colis retourné est écrit dans les conditions
expéditeurs (article 8) et rappelé à trois moments dans l'app :

- au récapitulatif, avant de commander : « En cas d'échec de livraison : nouvelle tentative
  500 F, retour du colis 750 F, à votre charge. Le colis retourné vous est rendu contre
  paiement de ce que votre solde Tara ne couvre pas. » ;
- au moment de choisir après un échec : prix sur chaque choix ;
- une fois le retour choisi : rappel des frais et du paiement à la remise.

## Conditions expéditeurs 2026-12.5 (version officielle de l'avocat, 20/12/2026)

Texte relu et validé par l'avocat (fichier Word « Conditions générales expéditeurs officiel »),
repris avec les ajustements décidés par le porteur le 20/12 pour coller à ce que fait l'app :

- **Tara est une plateforme de mise en relation et ne répond d'aucun colis** : le transporteur
  effectif est l'agence partenaire ou le livreur indépendant. Les règles AUCTMR (plafonds,
  exclusions, délais) encadrent la relation entre l'expéditeur et ce transporteur.
- **Exploitant provisoire** : Harissone, Douala, Bali, en attendant la SARLU ; service client
  640-1140-64 ; bureau Tara : Douala, Bali.
- **Agences** : 2 minutes réservées aux livreurs de l'agence (comme l'app ; l'avocat avait
  écrit « 5 à 15 minutes ») ; commission 20 % agence, 30 % réseau Tara ; l'agence paie ses
  frais de paiement et de SMS, Tara paie les SMS des livreurs indépendants.
- **Frais de retrait** (indépendants, sous le montant gratuit) : moitié pour la personne qui
  retire, moitié pour Tara (comme l'app).
- **1 % au-delà de 25 000 F** : renommés « frais de déclaration de valeur », payés à Tara ; la
  valeur déclarée fixe le plafond de ce que doit l'agence ou le livreur ; ni assurance ni
  remboursement par Tara.
- **Réclamations** : « Signaler un problème » reste dans l'app ; le service client enregistre,
  répond et transmet les preuves, sans trancher ni indemniser ; avoir possible à titre
  commercial, sans reconnaissance de responsabilité.
- **Encore vides** : raison sociale, forme, capital, RCCM, NIU (SARLU à immatriculer),
  e-mail du service client, adresse précise du bureau.

## Conditions livreurs 2026-12.5 (version officielle de l'avocat, 20/12/2026)

Texte de l'avocat repris avec les ajustements du porteur (20/12) pour suivre l'app :

- Deux réseaux (agences partenaires, réseau direct Tara) ; commission 30 % (**25 % en
  utilitaire**, le livreur y reçoit 75 %) sur le réseau direct, 20 % sur les courses d'agence
  (80 % à l'agence, qui paie ses frais).
- Frais de retrait sous le montant gratuit : moitié pour le livreur, moitié pour Tara.
- **Article 8** : Tara ne répond d'aucun colis ; le livreur indépendant répond directement
  envers l'expéditeur (toute la valeur en cas de vol, fraude ou faute volontaire ; en cas de
  négligence, 25 000 F par course au plus ou plafonds AUCTMR). Tara ne prend rien sur son
  solde et ne demande rien au garant pour un colis ; un avoir commercial accordé à un
  expéditeur n'est jamais repris au livreur. Les deux anciennes lignes laissées par l'avocat
  (« ce que Tara a payé », « la moitié ») sont retirées.
- **Garant** : ne répond plus que des sommes dues à Tara (espèces d'avant le solde prépayé).
  Contrat de partenariat papier et engagement du garant mis d'accord (articles 5 et 9).
- Colis abîmé : le service client enregistre et transmet, sans trancher ni indemniser.
- Fin des 30 jours d'accord amiable (texte de l'avocat).

## Perte, vol et dommage (version 2026-11.3, remplacée pour les expéditeurs par 2026-12.5)

Rédigé à partir de l'Acte uniforme OHADA relatif aux contrats de transport de marchandises par
route (AUCTMR, 2003), de la loi-cadre n° 2011/012 du 6 mai 2011 portant protection du
consommateur et de l'Acte uniforme OHADA portant organisation des sûretés (2010) :

- **Tara répond du colis** de l'enlèvement à la remise (AUCTMR, obligation de résultat) ;
  exonérations : emballage insuffisant, défaut propre, déclaration fausse, force majeure.
- **Remboursement** : valeur prouvée, plafonnée par la valeur déclarée (500 000 FCFA au plus dans
  l'app) ; sans déclaration, 25 000 FCFA par colis ou 5 000 FCFA/kg si plus élevé (plafond
  légal, art. 18) ; pas de plafond en cas de faute volontaire ou inexcusable (art. 21).
- **Délais** : dommage visible à la remise ou le jour ouvrable suivant ; dommage caché sous
  7 jours, dimanches et jours fériés non compris (art. 14, appliqué dans l'API avec une marge
  pour les fêtes à date mobile) ; prescription d'un an, trois en cas de dol (art. 25).
- **Livreur** : garde du colis, remboursement à Tara (totalité en cas de faute volontaire,
  moitié plafonnée à 25 000 FCFA en cas de négligence), droit de réponse de 7 jours, retenue sur
  le solde puis appel au garant ; retraits gelés pendant une suspension.
- **Garant** : engagement écrit avec mention manuscrite du montant maximal en chiffres et en
  lettres (Acte uniforme sur les sûretés, art. 14), 100 000 FCFA proposés.

## Données personnelles, contrat en ligne, encaissements (version 2026-11.3)

- **Loi n° 2024/017 du 23 décembre 2024** (applicable depuis le 23 juin 2026) : accord des
  personnes recueilli par case à cocher (et code SMS à l'inscription) ; référent pour la protection des données ;
  déclaration des traitements à l'APDP ; **tout transfert hors du Cameroun soumis à son
  autorisation préalable** (hébergement en France, Twilio, Google, Meta, Anthropic), sanctions
  élevées sinon ; notification d'une violation à l'APDP sous 72 heures (engagement de Tara) ;
  réponse aux demandes sous 30 jours.
- **Conservation** : pièces comptables 10 ans (Acte uniforme OHADA relatif au droit comptable, 2017) ; journal d'audit 5 ans (prescription commerciale).
- **Contrat en ligne** : loi n° 2010/021 du 21 décembre 2010 sur le commerce électronique (le
  document électronique conservé fait foi comme l'écrit ; l'offre en ligne s'accompagne des
  conditions contractuelles).
- **Encaissements des boutiques** : Tara agit comme mandataire de la boutique, via un
  prestataire de paiement agréé (règlement n° 04/18/CEMAC/UMAC/COBAC relatif aux services de
  paiement : seuls les établissements agréés fournissent des services de paiement).

## Compte des agences partenaires (H11-2, à mettre dans le contrat « agence partenaire »)

Règles d'argent appliquées par l'app, à reprendre dans le contrat de l'agence et à faire
relire par l'avocat : part de Tara de 20 % par course (modifiable par agence) ; **frais de
SMS de 50 F par course** ; frais Mobile Money restés à la charge de Tara repris sur la course ;
recharges et retraits : frais Mobile Money payés par l'agence ; pour une course en espèces,
part de Tara mise de côté sur le compte de l'agence avant la course, rendue si la course est
annulée ou faite par un livreur Tara ; sans solde suffisant, la course est confiée aux
livreurs Tara aux conditions de Tara ; aucune dette ; espèces encaissées par les livreurs de
l'agence : à l'agence, qui paie ses livreurs ; code PIN ; un retrait par semaine au niveau 1 ;
retraits gelés en mode restreint (l'argent reste sur le compte).

## À faire confirmer par un avocat avant l'ouverture au public

1. Texte exact des articles cités : le Journal officiel de l'OHADA et celui du Cameroun
   n'étaient pas accessibles pendant la rédaction ; les règles viennent de commentaires
   concordants.
2. Qualification de Tara comme transporteur (et non simple intermédiaire) et plafonds de
   remboursement.
3. Indépendance des livreurs (risque de requalification en contrat de travail) et retenue sur
   le solde d'un partenaire.
4. Encaissement pour les boutiques : confirmation écrite par Sebpay de son agrément et du
   statut de Tara dans ce montage (marchand, mandataire ou distributeur).
5. Formalités auprès de l'APDP : forme exacte de la déclaration et des demandes d'autorisation
   de transfert, une fois l'autorité en état de les recevoir.
6. Acceptation d'une nouvelle version sans nouveau code SMS (version 2026-11.4) : la case
   cochée dans une session ouverte avec le numéro vérifié, et la preuve gardée, suffisent-elles
   comme signature électronique au sens de la loi n° 2010/021 ? Pratique courante des
   applications ; à défaut, remettre le code pour les seuls changements importants.
7. Code secret à 4 chiffres et empreinte digitale (version 2026-11.5) : le code secret, demandé
   pour le solde, les retraits et la suppression du compte, et la suppression sans code SMS sont
   à faire confirmer ; la connexion sur un nouveau téléphone reste confirmée par un code reçu
   sur le numéro (WhatsApp ou SMS).
8. Envoi de plusieurs colis (version 2026-11.6) : SMS envoyé par Tara au destinataire, au nom
   de l'expéditeur, pour qu'il place son point. L'expéditeur garantit que ces personnes
   attendent un colis de lui ; nombre de SMS limité par jour, jamais de publicité. À faire
   confirmer au regard de la loi n° 2024/017 (information du destinataire) et de la loi
   n° 2010/021 (communications électroniques non sollicitées).
9. Solde Tara des boutiques et réserve (version 2026-11.7) : les recharges d'une boutique et la
   réserve qu'elle choisit (0 à 100 000 FCFA, gardée sur ses ventes au reversement du soir)
   restent sur son solde Tara, qui ne sert qu'à payer les services de Tara et se retire à tout
   moment. À faire confirmer : qu'un tel crédit prépayé, limité aux services de Tara, n'est pas
   de la monnaie électronique au sens du règlement n° 04/18/CEMAC/UMAC/COBAC (exclusion des
   moyens de paiement à usage limité), et que garder la réserve sur les ventes, à la demande
   de la boutique, reste compatible avec le mandat d'encaissement.
10. Garantie, annulation et attente payantes (version 2026-11.8) : le supplément de 1 % au-delà
    de 25 000 FCFA est présenté comme une déclaration de valeur du transporteur (Acte uniforme
    relatif aux contrats de transport de marchandises par route), et non comme une assurance,
    que Tara ne peut pas vendre sans agrément (Code CIMA) ; à faire confirmer, avec l'article
    exact. Frais d'annulation (300 FCFA) et d'attente (100 FCFA par 5 minutes après 10 minutes) :
    annoncés avant d'être dus, proportionnés au déplacement et au temps du livreur ; à vérifier
    au regard de la loi-cadre n° 2011/012 sur la protection du consommateur (clauses abusives).
11. Expéditeur absent (version 2026-11.9) : après 30 minutes d'attente, prévenu à 25 minutes,
    appelé deux fois, l'expéditeur paie 700 FCFA (annulation et attente plafonnée). Preuve :
    position du livreur sur place et journal d'appels gardés avec la course. À faire confirmer
    comme indemnité de déplacement proportionnée, contestable auprès du service client.
12. Tournée (version 2026-11.10) : un livreur emporte plusieurs colis d'un même envoi ; chaque
    colis garde son prix, son code de livraison et sa preuve de remise, et la prime d'approche
    n'est payée qu'une fois. Un seul code et une seule photo à l'enlèvement valent remise de
    tous les colis cochés : à faire confirmer comme preuve de prise en charge de chacun.
13. Minimum d'envoi du prestataire (version 2026-11.11) : Sebpay refuse les envois de moins de
    30 000 FCFA. Les ventes encaissées pour une boutique (en mandataire) et les soldes des
    livreurs restent alors chez Tara jusqu'à ce minimum. À faire vérifier : délai de reversement
    acceptable pour un mandataire, et absence de requalification en réception de fonds du public
    (réglementation COBAC / BEAC des services de paiement). Restitution à la fermeture d'un compte
    par le service client.
14. Retour du colis sans dette (version 2026-11.12) : le retour se paie d'avance (solde Tara,
    puis Mobile Money dans l'app) ; plus aucun encaissement à la porte. Non payé dans les 15
    minutes : colis déposé au bureau Tara (adresse provisoire à Bonabéri, lundi au vendredi
    8 h - 17 h), gardé 30 jours sans frais, rendu contre paiement (app ou espèces) ; rappels
    au dépôt puis à J+1, J+7, J+25 et à la fin de la garde. Après 30 jours : don à une
    association, ou destruction s'il est périssable, dangereux ou sans valeur ; **jamais de
    vente** ; frais abandonnés, aucune dette. **À faire valider par l'avocat** : ce que Tara
    peut faire d'un bien non réclamé (droit de rétention du transporteur et sort des
    marchandises en souffrance, Acte uniforme OHADA relatif aux contrats de transport de
    marchandises par route ; règles du dépôt), durée et forme des mises en demeure (SMS et
    notification suffisent-ils ?), preuve du dépôt (photo, journal), et adresse définitive du
    bureau à inscrire dans les conditions.
15. Remise toujours avec le code et argent mis de côté (version 2026-12.1, conditions livreurs
    et destinataires) : plus de remise déclarée sans code ; renvoi du code par SMS, 3 fois au
    plus par course (livreur et destinataire ensemble) ; « Livraison impossible » pour un
    destinataire absent, injoignable ou une adresse introuvable seulement après 10 minutes
    d'attente sur place ; l'argent mis de côté sur le solde du livreur n'est pris que si le
    colis est remis avec le code, sinon il lui est rendu. **À faire valider par l'avocat** : le
    code reçu par SMS comme seule preuve de remise (valeur de preuve, contestation par un
    destinataire qui dit ne rien avoir reçu), ce qui se passe si le destinataire refuse de
    donner le code alors qu'il a le colis en main, et la durée d'attente imposée au livreur.
16. Voitures et utilitaires (versions 2026-12.1 expéditeurs, 2026-12.2 livreurs) : livreurs en
    voiture et en utilitaire (jusqu'à 3,5 t), permis B et visite technique exigés, assurance des
    marchandises conseillée (facultative) pour l'utilitaire ; l'expéditeur peut demander une
    voiture ou une camionnette, à un tarif propre affiché avant de commander (part du livreur
    70 % en voiture, 75 % en utilitaire) ; sans demande, la course reste au prix moto, même si
    une voiture vient en renfort (refus sans effet sur sa fiabilité). **À faire valider par
    l'avocat** : responsabilité de Tara pour un objet lourd ou fragile cassé au chargement
    (manutention), plafond de remboursement d'un gros objet, et s'il faut rendre l'assurance des
    marchandises obligatoire pour l'utilitaire.
17. Contrôle des téléphones (lot L10, coupé tant que le porteur ne l'allume pas) : Google Play
    Integrity dit à Tara si l'app vient de Google Play et si le téléphone est d'origine ; un
    livreur au téléphone modifié ne peut pas passer en ligne (mode « enforce »), un expéditeur
    n'est jamais bloqué. Le résultat est gardé sur le compte et visible de l'équipe ; un jeton
    du téléphone (sans nom ni numéro) part chez Google, qui peut le traiter hors du Cameroun.
    **À faire valider par l'avocat** : refus d'un livreur pour ce motif (à écrire dans les
    conditions livreurs ?), et la ligne à ajouter à la politique de confidentialité, dans le
    tableau des prestataires : « Google Play Integrity (contrôle du téléphone) · États-Unis ·
    jeton de l'appareil, résultat du contrôle ». Pas encore ajoutée : une nouvelle version de la
    politique doit être acceptée de nouveau par tous ; à faire avec la prochaine version.
18. Annulation par l'équipe après l'enlèvement (14/12) : l'expéditeur est remboursé de tout ce
    qu'il a payé pour la course, le livreur n'est pas payé et rend les frais reçus en espèces
    (repris sur son solde). **À faire valider par l'avocat** : faut-il l'écrire dans les
    conditions livreurs (course annulée sans paiement alors qu'il a roulé) et expéditeurs ?
19. Conditions expéditeurs 2026-12.5 (20/12) : **validées par l'avocat**, sauf les
    ajustements du porteur ci-dessus (« Conditions expéditeurs 2026-12.5 »). **À lui faire
    relire** : (a) les « frais de déclaration de valeur » de 1 % payés à Tara alors que Tara ne
    répond plus du colis (option A du porteur, plutôt que de supprimer ces frais) ; (b) l'avoir
    à titre commercial ; (c) la cohérence avec les conditions livreurs et le contrat de
    partenariat livreur, qui disent encore que le livreur rembourse Tara (à traiter avec les
    conditions livreurs) ; (d) la page « À savoir » du destinataire (2026-12.2) alignée.
20. Conditions livreurs 2026-12.5 (20/12) : **validées par l'avocat**, avec les ajustements
    ci-dessus. **À lui faire relire** : le contrat de partenariat et l'engagement du garant
    modifiés (le garant ne couvre plus les colis), la commission de 25 % en utilitaire, et le
    livreur qui répond seul envers l'expéditeur (point (c) du 19 réglé).
21. Registre des traitements 2026-12.5 (version officielle de l'avocat, 21/12) : responsable,
    représentant et référent provisoires (le porteur, Douala, Bali, 640-1140-64), répartition
    20/80 et 30 % (25 % en utilitaire) ajoutée, service client sans litige à trancher. Politique
    de confidentialité 2026-12.1 alignée (responsable et référent). Restent : adresse
    électronique dédiée, RCCM et NIU.
22. Textes affichés aux agences 2026-12.5 (version officielle de l'avocat, 21/12,
    `textes-agences.md`) : « Vos données » avec l'exploitant provisoire ; attestation avec
    l'engagement « j'assume seule la responsabilité de mes livreurs, de leurs colis et du
    règlement de tout litige » (les attestations d'avant le 21/12 sont à refaire). **Reste à
    faire rédiger** : le contrat et les CGU agences, sur la base de la partie 4.
23. Politique de confidentialité 2026-12.5 (version officielle de l'avocat, 23/12) : responsable
    reformulé (Harissone, Douala, Bali, 640-1140-64), cloisonnement par agence, Tara ne gère
    aucun litige, Sentry ajouté aux prestataires et aux transferts (Union européenne), répartition
    20/80, 30 % et 25 % en utilitaire (ajouté pour suivre l'app). Tout le monde l'accepte de
    nouveau à l'ouverture de l'app après `tara update`.
24. « À savoir pour le destinataire » 2026-12.5 (version officielle de l'avocat, 23/12) : Tara ne
    traite aucune réclamation, le destinataire s'adresse à l'expéditeur, à l'agence ou au
    livreur ; Tara (640-1140-64) n'aide que pour le suivi. Aucune acceptation demandée (pas de
    compte). Affiché sur `/a-savoir`, lien en bas
    de la page de suivi. Contact du destinataire : voir le point 25.
25. Contact du destinataire (décision du porteur, 24/12), « À savoir » 2026-12.6 : livreur
    d'agence, le destinataire appelle l'agence (nom et numéro de service client affichés sur la
    page de suivi) ; livreur indépendant ou agence sans numéro, il appelle le support Tara, qui
    enregistre et transmet **sans trancher ni indemniser** (déjà écrit dans les conditions
    expéditeurs et livreurs). **À faire valider par l'avocat** : (a) les points 2 et 6 du texte,
    qui modifient sa version officielle ; (b) le nom de l'agence visible du destinataire, même si
    elle n'a pas donné de numéro (à prévoir au contrat agences) ; (c) la ligne du registre ;
    (d) la durée d'affichage (délai de réclamation de 7 jours, avec 2 jours de marge).
26. Conditions livreurs 2026-12.6 (décision du porteur, 27/12) : le livreur paie lui-même les frais
    Mobile Money de ses recharges, affichés avant de valider (avant : payés par Tara). Tous les
    livreurs acceptent de nouveau leurs conditions. **À faire valider par l'avocat.**
