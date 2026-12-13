# App Tara Livreur (Flutter, Android)

Construite en **phase 4** (exigences A3, E1 à E9).

Contraintes clés : hors ligne d'abord (file d'actions locale chiffrée), Android 8+ avec 2 Go de RAM,
moins de 25 Mo à télécharger et au plus 32 Mo installée (carte comprise), moins de 5 Mo de données
par heure, GPS adaptatif.
Voir `docs/CAHIER_DES_CHARGES.md` et `docs/ARCHITECTURE.md`.

**Retour sans dette** (PR 94) : le livreur n'encaisse plus rien chez l'expéditeur (retour payé
d'avance). Retour non payé : écran « Déposer au bureau Tara » (adresse, horaires, photo du
dépôt, action gardée hors réseau comme les autres).

**Écrans d'argent et pièces** (PR 96, maquettes Livreur-Recharger, -Retirer, -Reverser,
-Pieces) : composants communs de `tara_ui/components/money.dart`. Les montants et les frais
restent ceux du serveur (`docs/DECISIONS.md`). Captures de référence produites sous Linux
(`tools/design/captures-linux.sh`).

**Fermer le compte, Gain, Noter** (PR 103, maquettes Livreur-Fermer-Compte, -Gain, -Noter) :
contrôles cochés avant la fermeture (solde sous le minimum de retrait : appeler le service
client) ; détail du gain lu dans `approachBonus` et `boostBonus` de la course ; écran Noter
ouvert depuis le gain, pastilles envoyées dans le mot pour l'équipe (`comment` de
`POST /rider/orders/{id}/rating`, en français).

**Proposer un repère** (PR 105, sans maquette) : bouton épingle sur l'accueil en ligne, au-dessus
de « Recentrer », caché pendant une course ; feuille « Proposer un repère » (nom, Envoyer),
placé à la dernière position suivie, sinon celle du téléphone ; `POST /rider/landmarks`.
Capture de référence : `test/goldens/19_proposer_un_repere`.

**Remise toujours avec le code** (PR 114, R1 à R3) : plus de « le client n'a pas de code ».
Sur place, `POST /rider/orders/{id}/arrived-dropoff` note l'arrivée (« Je suis arrivé » ou à
150 m de l'adresse, action gardée hors réseau ; refusée, elle ne bloque pas la file). Carte
« Le client n'a pas le code ? » : « Renvoyer le code par SMS » (3 fois au plus par course, avec
la page de suivi) et « Appeler le client ». « Livraison impossible » n'apparaît qu'après 10 min
sur place ; avant, « Le client refuse le colis ou de payer » ouvre l'écran d'échec avec les
seuls refus. Paiement refusé faute de solde (Recharger, Reverser, encaissement Mobile Money) :
message « solde insuffisant », ou « refusé par l'opérateur » avec ses trois causes possibles
(`failureCode` / `lastFailureCode` du serveur). Captures :
`test/goldens/09_livraison`, `09_client_sans_code`.

**Mon véhicule** (PR 119, R12) : « Ma moto » devient « Mon véhicule » : type (moto, tricycle,
voiture, utilitaire), puis marque selon le type, couleur, plaque (`vehicle_screen.dart`,
`VehicleTypeChips` et `VehicleDocsNote` dans `vehicle_fields.dart`). Pièces demandées selon le
véhicule du profil (`GET /riders/requirements?vehicleType=`) ; une pièce conseillée
(assurance des marchandises) est écrite « Conseillé » et ne bloque pas. Captures :
`test/goldens/16_mon_vehicule`, `04_pieces/utilitaire_*`.

**Ma moto et photo du profil** (PR 118, R11 et R10) : couleur et marque obligatoires, à
l'inscription et dans « Ma moto » (`features/account/vehicle_fields.dart`, réutilisé par les
deux écrans) ; « Autre » ouvre « Nom de la marque » (`brandOther`). Livreur sans elles : blocage
`VEHICLE` au passage en ligne, carte « Compléter ma moto » qui ouvre Ma moto. Photo du profil :
photo du visage validée (`GET /rider/me/photo`), gardée dans le dossier privé de l'app
(`core/profile/rider_photo.dart`, effacée à la déconnexion), dans l'avatar de l'accueil et du
profil ; initiales sans photo. Captures : `test/goldens/16_mon_vehicule` (ex-`16_ma_moto`), `16_profil/photo_*`,
`05_accueil_hors_ligne/moto_*` et `photo_*`.

**Paquets Firebase** (PR 126, L4) : `firebase_core` 5.2.0 et `firebase_messaging` 17.1.0, mêmes
versions dans l'app expéditeur et `packages/tara_core` ; `pubspec.lock` refait avec Flutter 3.47.9.

**Plantages remontés** (L7) : `tara_core/monitoring` envoie à Sentry les erreurs Dart
(sans numéro, nom, position ni code) quand l'app est construite avec `TARA_SENTRY_DSN`
(`tara apk`, `tara aab`) ; sans adresse, rien ne part.

**Protections du téléphone** (L10) : au passage en ligne, l'app demande au serveur une preuve
à usage unique, la fait signer par Google Play Integrity et cherche elle-même les signes d'un
téléphone modifié (`android/…/DeviceIntegrityChannel.kt`) ; le serveur juge. Refusé :
« Ce téléphone ne peut pas passer en ligne » sur l'accueil, avec la raison. Coupé tant que le
serveur ne le demande pas (`DEVICE_INTEGRITY_MODE`).

**Photos sous 150 Ko** (L8) : chaque photo est réduite par `tara_core/media/photo_size.dart`
avant l'envoi (qualité, puis taille) ; testé sans téléphone.
