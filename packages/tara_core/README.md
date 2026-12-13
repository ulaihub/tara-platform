# tara_core

Cœur partagé par l'app livreur (`apps/rider`) et l'app expéditeur (`apps/client`) :

- `api/` : client HTTP de l'API (jeton renouvelé seul, erreurs typées), connexion par code
  SMS (A1), modèles communs (session, utilisateur, position) ;
- `session/` : session et identifiant d'installation dans le stockage chiffré du téléphone ;
- `realtime/` : Socket.IO avec renouvellement du jeton ;
- `push/` : notifications Firebase reçues app ouverte ;
- `network/` : réseau coupé ou rétabli ;
- `phone/` : numéros mobiles camerounais (saisie, affichage) ;
- `media/` : photos réduites sous 150 Ko avant l'envoi (L8, `photo_size.dart`) ;
- `monitoring/` : remontée des plantages vers Sentry sans donnée personnelle (L7), branchée
  dans le `main.dart` de chaque app ; adresse donnée à la construction
  (`--dart-define=TARA_SENTRY_DSN`, posée par `tara apk` et `tara aab`) ;
- `security/device_integrity.dart` : protections du téléphone (L10), preuve du serveur signée
  par Google Play Integrity et constat local, par le canal Android `cm.tara/device_integrity`.

Ce qui ne concerne qu'une app (courses du livreur, commandes de l'expéditeur) reste dans
l'app.
