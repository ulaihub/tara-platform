#!/bin/bash
# Captures de référence et tests d'une app Flutter sous Linux, comme la CI (Ubuntu, Flutter
# 3.47.9) : sous Windows ou macOS, les flous et les polices sortent un peu autrement et les
# captures ne correspondent plus. À lancer dans Docker depuis la racine du dépôt :
#
#   docker run --rm -v tara-flutter:/opt -v "<racine du dépôt>":/repo ubuntu:24.04 \
#     bash /repo/tools/design/captures-linux.sh rider [fichiers de test à mettre à jour…]
#
# Le volume tara-flutter garde Flutter et les paquets d'un lancement à l'autre. Sans fichier :
# lance seulement tous les tests. Avec des fichiers (test/…_golden_test.dart) : met d'abord
# à jour leurs captures. Ensuite, sous Windows, relancer `flutter pub get` dans l'app.
set -e
app=${1:?Usage : captures-linux.sh <client|rider> [fichiers de test…]}
shift
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq >/dev/null
apt-get install -y -qq curl git xz-utils unzip ca-certificates >/dev/null
if [ ! -x /opt/flutter/bin/flutter ]; then
  curl -sL https://storage.googleapis.com/flutter_infra_release/releases/stable/linux/flutter_linux_3.47.9-stable.tar.xz |
    tar -xJ -C /opt
fi
git config --global --add safe.directory '*'
export PATH=/opt/flutter/bin:$PATH PUB_CACHE=/opt/pub-cache
flutter --version | head -1
cd "/repo/apps/$app"
flutter pub get >/dev/null
flutter gen-l10n
if [ $# -gt 0 ]; then
  flutter test --update-goldens "$@" 2>&1 | tail -3
fi
flutter test 2>&1 | grep -E "\[E\]|All tests passed|Some tests failed" | tail -30
