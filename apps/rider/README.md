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
