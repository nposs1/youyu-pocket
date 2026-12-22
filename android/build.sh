#!/usr/bin/env bash
# Linux, Build Tools 35, ECJ 3.42 and JDK 21. See docs/BUILD.md.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${SDK_TOOLS:?Set SDK_TOOLS to the Android build-tools directory}"
: "${ANDROID_JAR:?Set ANDROID_JAR to SDK 35 android.jar}"
: "${ECJ:?Set ECJ to the path of ecj.jar}"
printf '%s  %s\n' 29f6d3918ee02db4400c103bc25dd90a22491c3a395867d9393070cb96a7dd29 "$ECJ" | sha256sum -c -
node build.mjs
work="$(mktemp -d build/apk.XXXXXXXX)"
trap 'rm -rf -- "$work"' EXIT
mkdir -p "$work"/{assets,classes,dex}
cp build/assets/index.html "$work/assets/"
"$SDK_TOOLS/aapt2" compile --dir android/res -o "$work/res.zip"
"$SDK_TOOLS/aapt2" link -o "$work/app.apk" --manifest android/AndroidManifest.xml \
  -I "$ANDROID_JAR" -A "$work/assets" "$work/res.zip"
java -jar "$ECJ" -encoding UTF-8 -source 1.8 -target 1.8 -proc:none \
  -classpath "$ANDROID_JAR" -d "$work/classes" android/src/MainActivity.java
java -cp "$SDK_TOOLS/lib/d8.jar" com.android.tools.r8.D8 --min-api 28 --release \
  --lib "$ANDROID_JAR" --output "$work/dex" "$work"/classes/app/youyu/pocket/*.class
zip -qj "$work/app.apk" "$work/dex/classes.dex"
"$SDK_TOOLS/zipalign" -f -p 4 "$work/app.apk" build/Youyu-unsigned.apk
if [[ -z "${SIGNING:-}" ]]; then
  echo "Unsigned build/Youyu-unsigned.apk. Follow docs/BUILD.md to sign a personal build."
  exit 0
fi
java -jar "$SDK_TOOLS/lib/apksigner.jar" sign --ks "$SIGNING/pocket.p12" \
  --ks-pass "file:$SIGNING/pass" --ks-key-alias youyu --v4-signing-enabled false \
  --out release/Youyu.apk build/Youyu-unsigned.apk
java -jar "$SDK_TOOLS/lib/apksigner.jar" verify --verbose --print-certs release/Youyu.apk
"$SDK_TOOLS/zipalign" -c 4 release/Youyu.apk
"$SDK_TOOLS/aapt2" dump permissions release/Youyu.apk
