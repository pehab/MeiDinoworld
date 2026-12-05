#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
variant="${1:-debug}"
sdk="${ANDROID_SDK_ROOT:-${ANDROID_HOME:?Android SDK is required}}"
tools="$sdk/build-tools/${MEIDINO_BUILD_TOOLS:-36.0.0}"
platform="$sdk/platforms/${MEIDINO_PLATFORM:-android-35}/android.jar"
version_name=$(sed -n 's/^versionName=//p' version.properties)
version_code=$(sed -n 's/^versionCode=//p' version.properties)
[[ $version_name =~ ^[0-9]+\.[0-9]+\.[0-9]+$ && $version_code =~ ^[1-9][0-9]*$ ]]

mkdir -p build
work=$(mktemp -d "$PWD/build/android.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
mkdir "$work/classes" "$work/dex"
manifest=app/AndroidManifest.xml
output="$PWD/build/MeiDinoWorld-$version_name-$variant.apk"

case "$variant" in
  debug)
    sed 's/<application /<application android:debuggable="true" /' "$manifest" > "$work/AndroidManifest.xml"
    manifest="$work/AndroidManifest.xml"
    signer="$PWD/build/debug.p12"
    export MEIDINO_KEY_PASSWORD=android
    if [[ ! -s $signer ]]; then
      keytool -genkeypair -storetype PKCS12 -keystore "$signer" -storepass:env MEIDINO_KEY_PASSWORD \
        -alias meidinoworld -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=MeiDinoWorld Debug"
    fi
    ;;
  release)
    signer="${MEIDINO_KEYSTORE:?Release keystore is required}"
    : "${MEIDINO_KEY_PASSWORD:?Release keystore password is required}"
    : "${MEIDINO_CERT_SHA256:?Expected release certificate SHA-256 is required}"
    output="$PWD/build/MeiDinoWorld-$version_name.apk"
    ;;
  *) echo "Use debug or release" >&2; exit 2 ;;
esac

"$tools/aapt2" compile --dir app/res -o "$work/resources.zip"
"$tools/aapt2" link -I "$platform" --manifest "$manifest" --version-name "$version_name" \
  --version-code "$version_code" -A app/assets -o "$work/unsigned.apk" "$work/resources.zip"

mapfile -t sources < <(find app/src -name '*.java' -type f | sort)
java -m jdk.compiler/com.sun.tools.javac.Main -source 11 -target 11 -Xlint:-options -encoding UTF-8 -classpath "$platform" -d "$work/classes" "${sources[@]}"
(cd "$work/classes" && java -m jdk.jartool/sun.tools.jar.Main cf "$work/classes.jar" .)
"$tools/d8" --min-api 26 --lib "$platform" --output "$work/dex" "$work/classes.jar"
(cd "$work/dex" && zip -q "$work/unsigned.apk" classes.dex)
"$tools/zipalign" -f -p 4 "$work/unsigned.apk" "$work/aligned.apk"
"$tools/apksigner" sign --ks "$signer" --ks-key-alias meidinoworld --ks-pass env:MEIDINO_KEY_PASSWORD \
  --key-pass env:MEIDINO_KEY_PASSWORD --out "$work/signed.apk" "$work/aligned.apk"
report=$("$tools/apksigner" verify --verbose --print-certs "$work/signed.apk")
if [[ $variant == release ]]; then
  certificate=$(sed -n 's/^Signer #1 certificate SHA-256 digest: //p' <<< "$report")
  [[ $certificate == "$MEIDINO_CERT_SHA256" ]] || { echo "Release certificate mismatch" >&2; exit 3; }
fi
printf '%s\n' "$report"
"$tools/zipalign" -c -p 4 "$work/signed.apk"
mv "$work/signed.apk" "$output"
printf 'APK: %s\n' "$output"
