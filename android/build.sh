#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_SDK_ROOT:?SDK Android com platform 35 e build-tools 35.0.0}"
: "${ECJ_JAR:?Eclipse compiler ECJ 3.32.0 .jar}"
: "${KEYSTORE:?Caminho da chave de assinatura}"
: "${APK_KEY_PASSWORD:?Senha da chave de assinatura}"
export APK_KEY_PASSWORD
B="$ANDROID_SDK_ROOT/build-tools/35.0.0"
P="$ANDROID_SDK_ROOT/platforms/android-35/android.jar"
T="$(mktemp -d)"
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/classes" "$T/dex"
java -jar "$ECJ_JAR" -source 1.7 -target 1.7 -bootclasspath "$P" -nowarn -d "$T/classes" src/com/ferrariassessoria/gestao/MainActivity.java
"$B/d8" --min-api 24 --lib "$P" --output "$T/dex" $(find "$T/classes" -name '*.class')
"$B/aapt2" compile --dir res -o "$T/resources.zip"
"$B/aapt2" link -I "$P" --manifest AndroidManifest.xml -o "$T/base.apk" "$T/resources.zip"
(cd "$T/dex"; zip -q "$T/base.apk" classes.dex)
"$B/zipalign" -f 4 "$T/base.apk" "$T/aligned.apk"
"$B/apksigner" sign --ks "$KEYSTORE" --ks-key-alias ferrarigestao --ks-pass env:APK_KEY_PASSWORD --out Gestao-Ferrari.apk "$T/aligned.apk"
"$B/apksigner" verify --verbose --print-certs Gestao-Ferrari.apk
"$B/aapt2" dump badging Gestao-Ferrari.apk | grep -E 'package:|SdkVersion|sdkVersion|Internet|INTERNET|application-label|launchable-activity'
sha256sum Gestao-Ferrari.apk > Gestao-Ferrari.apk.sha256
