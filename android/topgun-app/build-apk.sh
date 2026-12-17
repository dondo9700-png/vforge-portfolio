#!/usr/bin/env bash
# TOPGUN 작전앱 — 안드로이드 APK 빌드 (Gradle 없이 SDK 도구만으로)
#
# 필요한 것: JDK 17+, Android SDK(build-tools + platforms/android-34)
#   export JAVA_HOME=/path/to/jdk17
#   export ANDROID_SDK_ROOT=/path/to/android-sdk
#
# 사용:
#   bash build-apk.sh              # 서명된 릴리즈 APK → dist/TOPGUN-App.apk
#   VERSION_NAME=1.0.1 bash build-apk.sh
set -euo pipefail

cd "$(dirname "$0")"

APP_ID="com.vforge.topgunapp"
MIN_SDK=24
TARGET_SDK=34
APK_NAME="${APK_NAME:-TOPGUN-App.apk}"

SDK="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}"
[ -n "$SDK" ] || { echo "ANDROID_SDK_ROOT(또는 ANDROID_HOME)가 없습니다." >&2; exit 1; }
[ -d "$SDK" ] || { echo "SDK 경로가 없습니다: $SDK" >&2; exit 1; }

# SDK 도구: 35.0.0/build-tools · android-34 플랫폼을 우선 쓰고, 없으면 가장 높은 버전
if [ -d "$SDK/build-tools/35.0.0" ]; then
  BT="$SDK/build-tools/35.0.0"
else
  BT="$(ls -d "$SDK"/build-tools/* 2>/dev/null | sort -V | tail -1)"
fi
if [ -d "$SDK/platforms/android-34" ]; then
  PLATFORM="$SDK/platforms/android-34"
else
  PLATFORM="$(ls -d "$SDK"/platforms/android-* 2>/dev/null | sort -V | tail -1)"
fi
[ -n "$BT" ] || { echo "build-tools 가 없습니다. sdkmanager 로 설치하세요." >&2; exit 1; }
[ -n "$PLATFORM" ] || { echo "platforms/android-XX 가 없습니다. sdkmanager 로 설치하세요." >&2; exit 1; }

AAPT2="$BT/aapt2"
D8="$BT/d8"
ZIPALIGN="$BT/zipalign"
APKSIGNER="$BT/apksigner"
ANDROID_JAR="$PLATFORM/android.jar"
[ -f "$ANDROID_JAR" ] || { echo "android.jar 없음: $ANDROID_JAR" >&2; exit 1; }

if [ -n "${JAVA_HOME:-}" ] && [ -x "$JAVA_HOME/bin/javac" ]; then
  JAVAC="$JAVA_HOME/bin/javac"
  KEYTOOL="$JAVA_HOME/bin/keytool"
  export PATH="$JAVA_HOME/bin:$PATH"   # d8/apksigner 내부 스크립트가 java 를 찾도록
else
  JAVAC="javac"
  KEYTOOL="keytool"
fi

echo "==> SDK : $SDK"
echo "==> BT  : $BT"
echo "==> PLAT: $PLATFORM"
"$JAVAC" -version

OUT="build"
DIST="dist"
rm -rf "$OUT"
mkdir -p "$OUT/compiled" "$OUT/gen" "$OUT/classes" "$OUT/dex" "$DIST"

# --- 버전 (매니페스트 기준, VERSION_NAME/VERSION_CODE 로 덮어쓰기 가능) -----------
VERSION_NAME="${VERSION_NAME:-$(grep -o 'android:versionName="[^"]*"' app/src/main/AndroidManifest.xml | head -1 | sed 's/.*="//;s/"//')}"
VERSION_CODE="${VERSION_CODE:-$(grep -o 'android:versionCode="[^"]*"' app/src/main/AndroidManifest.xml | head -1 | sed 's/.*="//;s/"//')}"
echo "==> version $VERSION_NAME ($VERSION_CODE)"

# --- 서명 키 (없으면 로컬 테스트용으로 생성) -------------------------------------
KS="${KEYSTORE_PATH:-keys/topgun-release.jks}"
KS_PASS="${KEYSTORE_PASSWORD:-topgun-local-only}"
KEY_ALIAS="${KEY_ALIAS:-topgun}"
KEY_PASS="${KEY_PASSWORD:-$KS_PASS}"
if [ ! -f "$KS" ]; then
  echo "==> 키스토어 생성: $KS"
  mkdir -p "$(dirname "$KS")"
  "$KEYTOOL" -genkeypair -v \
    -keystore "$KS" -storetype JKS -storepass "$KS_PASS" \
    -alias "$KEY_ALIAS" -keypass "$KEY_PASS" \
    -keyalg RSA -keysize 2048 -validity 10950 \
    -dname "CN=VFORGE, OU=TOPGUN, O=VFORGE, L=Pohang, ST=Gyeongbuk, C=KR" >/dev/null 2>&1
fi

# --- 1. 리소스 컴파일 -----------------------------------------------------------
echo "==> aapt2 compile"
"$AAPT2" compile --dir app/src/main/res -o "$OUT/compiled"

# --- 2. 리소스 링크 (R.java + 리소스 APK) ---------------------------------------
echo "==> aapt2 link"
FLATS=()
while IFS= read -r f; do FLATS+=("$f"); done < <(find "$OUT/compiled" -name '*.flat' | sort)
"$AAPT2" link \
  -o "$OUT/base.apk" \
  -I "$ANDROID_JAR" \
  --manifest app/src/main/AndroidManifest.xml \
  --java "$OUT/gen" \
  --min-sdk-version "$MIN_SDK" \
  --target-sdk-version "$TARGET_SDK" \
  --version-code "$VERSION_CODE" \
  --version-name "$VERSION_NAME" \
  --auto-add-overlay \
  "${FLATS[@]}"

# --- 3. 자바 컴파일 ------------------------------------------------------------
echo "==> javac"
R_JAVA="$(find "$OUT/gen" -name 'R.java' | head -1)"
[ -n "$R_JAVA" ] || { echo "R.java 생성 실패" >&2; exit 1; }
"$JAVAC" -encoding UTF-8 -source 11 -target 11 -Xlint:-options \
  -classpath "$ANDROID_JAR" \
  -d "$OUT/classes" \
  "$R_JAVA" \
  app/src/main/java/com/vforge/topgunapp/*.java

# --- 4. 덱스 변환 --------------------------------------------------------------
echo "==> d8"
CLASSES=()
while IFS= read -r f; do CLASSES+=("$f"); done < <(find "$OUT/classes" -name '*.class' | sort)
"$D8" --release --min-api "$MIN_SDK" --lib "$ANDROID_JAR" \
  --output "$OUT/dex" "${CLASSES[@]}"

# --- 5. classes.dex 를 APK 에 넣기 (zip 도구 없이 python 표준 라이브러리로) ------
echo "==> add classes.dex"
python3 - "$OUT/base.apk" "$OUT/dex/classes.dex" "$OUT/unaligned.apk" <<'PY'
import shutil, sys, zipfile

src, dex, dst = sys.argv[1], sys.argv[2], sys.argv[3]
shutil.copyfile(src, dst)
with zipfile.ZipFile(dst, "a", zipfile.ZIP_DEFLATED) as z:
    z.write(dex, "classes.dex")
print("  + classes.dex")
PY

# --- 6. 정렬 + 서명 ------------------------------------------------------------
echo "==> zipalign"
"$ZIPALIGN" -p -f 4 "$OUT/unaligned.apk" "$OUT/aligned.apk"
"$ZIPALIGN" -c -p 4 "$OUT/aligned.apk" >/dev/null

echo "==> apksigner"
"$APKSIGNER" sign \
  --ks "$KS" --ks-type JKS \
  --ks-pass "pass:$KS_PASS" --key-pass "pass:$KEY_PASS" \
  --ks-key-alias "$KEY_ALIAS" \
  --min-sdk-version "$MIN_SDK" \
  --out "$DIST/$APK_NAME" \
  "$OUT/aligned.apk"

echo "==> verify"
"$APKSIGNER" verify --verbose --print-certs "$DIST/$APK_NAME"
"$AAPT2" dump badging "$DIST/$APK_NAME" | head -6

echo
echo "완료: $DIST/$APK_NAME"
ls -l "$DIST/$APK_NAME"
