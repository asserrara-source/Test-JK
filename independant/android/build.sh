#!/bin/bash
# Construit Recolte-independant.apk (paquets Debian/Ubuntu : aapt apksigner zipalign dalvik-exchange android-sdk-platform-23)
# 1. python3 ../generer.py   2. mettre la configuration Firebase dans ../www/config.js   3. ./build.sh
set -e
cd "$(dirname "$0")"
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
KS=${KEYSTORE:-recolte-ferme.keystore}
rm -rf build && mkdir -p build/gen build/obj build/assets
cp -r ../www build/assets/www
# configuration de la ferme intégrée à l'APK (fichier gardé hors du dépôt public) : CONFIG_JS=/chemin/config.js ./build.sh
[ -n "$CONFIG_JS" ] && cp "$CONFIG_JS" build/assets/www/config.js && echo "Configuration intégrée : $CONFIG_JS"
aapt package -f -m -J build/gen -M AndroidManifest.xml -S res -I $JAR
javac -source 8 -target 8 -bootclasspath $JAR -d build/obj src/ma/recolte/ferme/*.java build/gen/ma/recolte/ferme/R.java
dalvik-exchange --dex --output=build/classes.dex build/obj
aapt package -f -M AndroidManifest.xml -S res -A build/assets -I $JAR -F build/unsigned.apk -0 js
(cd build && aapt add unsigned.apk classes.dex >/dev/null)
zipalign -f 4 build/unsigned.apk build/aligned.apk
[ -f "$KS" ] || keytool -genkeypair -keystore "$KS" -storepass recolte -keypass recolte -alias recolte -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Recolte Ferme" >/dev/null 2>&1
apksigner sign --ks "$KS" --ks-pass pass:recolte --ks-key-alias recolte --v4-signing-enabled false --out ../Recolte-independant.apk build/aligned.apk
apksigner verify ../Recolte-independant.apk && echo "OK -> independant/Recolte-independant.apk"
