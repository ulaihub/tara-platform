#!/usr/bin/env bash
# Construit une app (APP=rider ou client) pointant vers API_URL.
# - FORMAT=apk (par défaut, `tara apk`) : une seule APK pour tous les téléphones Android 8+,
#   signée avec la clé de test (installation hors Google Play).
# - FORMAT=aab (`tara aab`) : fichier .aab pour Google Play, signé avec la clé d'envoi
#   (TARA_<APP>_KEYSTORE_BASE64… fournies par `tara aab`, jamais dans le dépôt), numéro de
#   version BUILD_NUMBER (il doit monter à chaque envoi).
set -euo pipefail
: "${APP:?rider ou client}" "${API_URL:?}"
FORMAT=${FORMAT:-apk}
name=$([[ $APP == rider ]] && echo tara-livreur || echo tara-expediteur)
work=/tmp/tara
rm -rf "$work" && mkdir -p "$work"
# Copie du code (le dépôt est monté en lecture seule).
cp -r /src/apps /src/packages "$work"/
rm -rf "$work"/apps/{api,backoffice,tracking}
# Mémoire de Gradle adaptée au serveur (le projet demande 8 Go, un KVM 1 n'en a que 4) : ce
# réglage du dossier Gradle de l'utilisateur l'emporte sur celui du projet.
ram_mb=$(awk '/MemTotal/ {print int($2 / 1024)}' /proc/meminfo)
heap_mb=$((ram_mb / 2 > 4096 ? 4096 : ram_mb / 2))
mkdir -p "$GRADLE_USER_HOME"
cat >"$GRADLE_USER_HOME/gradle.properties" <<PROPS
org.gradle.jvmargs=-Xmx${heap_mb}m -XX:MaxMetaspaceSize=768m -XX:ReservedCodeCacheSize=256m
org.gradle.workers.max=2
kotlin.daemon.jvmargs=-Xmx1g
PROPS
cd "$work/apps/$APP"
# Remontée des plantages (L7) : adresse Sentry (vide : rien n'envoyé) et version déployée.
defines=(--dart-define=TARA_API_URL="$API_URL" --dart-define=TARA_SENTRY_DSN="${SENTRY_DSN:-}" --dart-define=TARA_RELEASE="${RELEASE:-}")
flutter pub get --enforce-lockfile

if [[ $FORMAT == aab ]]; then
  : "${BUILD_NUMBER:?numéro de version}"
  key_var="TARA_${APP^^}_KEYSTORE_BASE64"
  # Sans clé d'envoi, Gradle signerait avec la clé de test : Google Play refuserait le fichier.
  [[ -n ${!key_var:-} ]] || { echo "Clé d'envoi absente ($key_var)" >&2; exit 1; }
  flutter build appbundle --release --build-number="$BUILD_NUMBER" "${defines[@]}"
  out="/out/$name-$BUILD_NUMBER.aab"
  cp build/app/outputs/bundle/release/app-release.aab "$out.tmp"
  unzip -tq "$out.tmp" >/dev/null || { rm -f "$out.tmp"; echo "Fichier .aab abîmé" >&2; exit 1; }
  mv -f "$out.tmp" "$out"
  echo "OK : $out ($(du -h "$out" | cut -f1))"
  exit 0
fi

flutter build apk --release "${defines[@]}"
# Publication sans fichier à moitié écrit : copie à côté, vérification de l'archive, puis
# remplacement d'un coup (un téléchargement en cours finit avec l'ancienne version, intacte).
tmp="/out/.$name.apk.tmp"
cp build/app/outputs/flutter-apk/app-release.apk "$tmp"
unzip -tq "$tmp" >/dev/null || { rm -f "$tmp"; echo "APK abîmée, non publiée" >&2; exit 1; }
# Poids (cahier des charges N2, L8) : moins de 25 Mo à télécharger, sinon pas de publication.
# Place prise une fois installée : estimée par le contenu décompressé (objectif 45 Mo au plus).
max_mb=${MAX_APK_MB:-25}
size=$(stat -c %s "$tmp")
installed=$(unzip -l "$tmp" | tail -1 | awk '{print $1}')
echo "Poids : $((size / 1048576)),$(((size % 1048576) * 10 / 1048576)) Mo à télécharger, environ $((installed / 1048576)) Mo une fois installée"
if ((size > max_mb * 1048576)); then
  rm -f "$tmp"
  echo "APK trop lourde (plus de $max_mb Mo) : non publiée. Voir docs/RECETTE.md (N2)." >&2
  exit 1
fi
((installed <= 45 * 1048576)) || echo "Attention : plus de 45 Mo une fois installée (objectif N2)." >&2
mv -f "$tmp" "/out/$name.apk"
echo "OK : /out/$name.apk ($(du -h "/out/$name.apk" | cut -f1))"

# Empreinte de l'app pour la lecture automatique du code SMS (SMS Retriever de Google) :
# nom du paquet et certificat de signature (clé de test gardée dans le cache), SHA-256,
# 9 premiers octets en base64. `tara apk` la donne à l'API, qui l'ajoute aux SMS de code.
keystore="$ANDROID_USER_HOME/debug.keystore"
if [[ -f $keystore ]]; then
  package=$([[ $APP == rider ]] && echo cm.tara.rider || echo cm.tara.app)
  cert=$(keytool -exportcert -alias androiddebugkey -keystore "$keystore" -storepass android 2>/dev/null |
    od -An -v -tx1 | tr -d ' \n')
  digest=$(printf '%s %s' "$package" "$cert" | sha256sum | cut -c1-18)
  echo "SMS_APP_HASH=$(printf '%b' "$(printf '%s' "$digest" | sed 's/../\\x&/g')" | base64 | cut -c1-11)"
fi
