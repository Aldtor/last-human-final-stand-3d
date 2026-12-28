#!/usr/bin/env bash
set -euo pipefail

BASE="/home/antigravity/last_human_android"
APP="$BASE/android_app/app/src/main"
OUT="$BASE/build_out"
SDK="/opt/android-sdk"
BT="$SDK/build-tools/35.0.0"
PLATFORM="$SDK/platforms/android-35/android.jar"
APK_FINAL="$BASE/LastHumanFinalStand.apk"

echo "[1/7] Re-bundling Three.js 3D web app..."
mkdir -p "$BASE/web/dist/models"
cp "$BASE/web/public/index.html" "$BASE/web/dist/index.html"
cp "$BASE/web/public/design-system.css" "$BASE/web/dist/design-system.css"
cp "$BASE/web/public/models/"*.glb "$BASE/web/dist/models/"
node "$BASE/web/node_modules/esbuild/bin/esbuild" \
  "$BASE/web/src/game3d.js" \
  --bundle --minify --format=iife --target=es2020 \
  --outfile="$BASE/web/dist/app.bundle.js"
rm -rf "$APP/assets/www"
mkdir -p "$APP/assets/www"
cp -r "$BASE/web/dist/"* "$APP/assets/www/"

echo "[2/7] Preparing build directory..."
rm -rf "$OUT"
mkdir -p "$OUT/compiled" "$OUT/gen" "$OUT/classes" "$OUT/dex"

echo "[3/7] Compiling Android resources (aapt2)..."
"$BT/aapt2" compile --dir "$APP/res" -o "$OUT/res.zip"
"$BT/aapt2" link \
  -I "$PLATFORM" \
  --manifest "$APP/AndroidManifest.xml" \
  --java "$OUT/gen" \
  -o "$OUT/unsigned.apk" \
  -A "$APP/assets" \
  -0 .glb -0 .gltf -0 .bin \
  "$OUT/res.zip"

echo "[4/7] Compiling Java sources (javac)..."
javac --release 11 -cp "$PLATFORM" \
  -d "$OUT/classes" \
  "$OUT/gen/com/lasthuman/finalstand/R.java" \
  "$APP/java/com/lasthuman/finalstand/MainActivity.java"

echo "[5/7] Converting bytecode to DEX (d8)..."
"$BT/d8" --lib "$PLATFORM" --min-api 24 \
  --output "$OUT/dex" \
  $(find "$OUT/classes" -name '*.class')

echo "[6/7] Adding classes.dex and aligning APK (zipalign)..."
cp "$OUT/unsigned.apk" "$OUT/with_dex.apk"
python3 -c '
import zipfile
with zipfile.ZipFile("'"$OUT"'/with_dex.apk", "a", compression=zipfile.ZIP_DEFLATED) as z:
    z.write("'"$OUT"'/dex/classes.dex", "classes.dex")
'
"$BT/zipalign" -f -p 4 "$OUT/with_dex.apk" "$OUT/aligned.apk"

echo "[7/7] Signing APK with debug keystore (apksigner)..."
KS="$BASE/debug.keystore"
if [ ! -f "$KS" ]; then
  keytool -genkeypair -v -keystore "$KS" -storepass android -alias androiddebugkey \
    -keypass android -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Android Debug,O=LastHuman,C=US" >/dev/null 2>&1
fi
"$BT/apksigner" sign \
  --ks "$KS" --ks-pass pass:android --key-pass pass:android \
  --ks-key-alias androiddebugkey \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
  --out "$APK_FINAL" \
  "$OUT/aligned.apk"

"$BT/apksigner" verify --print-certs "$APK_FINAL"
ls -lh "$APK_FINAL"
echo "APK BUILD COMPLETE: $APK_FINAL"
