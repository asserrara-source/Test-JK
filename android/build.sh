#!/bin/bash
# Construit Recolte.apk (outils Debian/Ubuntu : aapt apksigner zipalign dalvik-exchange android-sdk-platform-23)
set -e
cd "$(dirname "$0")"
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
KS=${KEYSTORE:-recolte.keystore}
rm -rf build && mkdir -p build/gen build/obj
aapt package -f -m -J build/gen -M AndroidManifest.xml -S res -I $JAR
javac -source 8 -target 8 -bootclasspath $JAR -d build/obj src/ma/recolte/app/*.java build/gen/ma/recolte/app/R.java 2>&1 | grep -v "warning" || true
dalvik-exchange --dex --output=build/classes.dex build/obj
aapt package -f -M AndroidManifest.xml -S res -I $JAR -F build/unsigned.apk
(cd build && aapt add unsigned.apk classes.dex >/dev/null)
zipalign -f 4 build/unsigned.apk build/aligned.apk
[ -f "$KS" ] || keytool -genkeypair -keystore "$KS" -storepass recolte -keypass recolte -alias recolte -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Recolte" >/dev/null 2>&1
apksigner sign --ks "$KS" --ks-pass pass:recolte --ks-key-alias recolte --out ../Recolte.apk build/aligned.apk --v4-signing-enabled false
apksigner verify --print-certs ../Recolte.apk | head -1
