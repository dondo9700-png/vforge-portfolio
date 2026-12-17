# TOPGUN 작전앱 — 안드로이드 APK

워독스 항공팀 **TOPGUN `[TOPG]`** 작전앱(<https://topgun-app.vercel.app>)의 안드로이드 설치 파일(`.apk`)을
GitHub Actions 에서 만들어 GitHub Releases 로 배포하는 폴더입니다.

| 항목 | 값 |
|---|---|
| 앱 이름 | TOPGUN 작전앱 |
| 패키지 | `com.vforge.topgunapp` |
| 버전 | 1.0.0 (versionCode 1) |
| 최소 안드로이드 | 7.0 (API 24) / target 34 |
| 서명 | 릴리스 키(저장소 Secret) — v1 + v2 + v3 |
| 크기 | 약 380KB |

## 내려받기 (고정 주소)

```
https://github.com/dondo9700-png/vforge-portfolio/releases/download/topgun-apk/TOPGUN-App.apk
```

폰에서 열면 바로 내려받아 설치할 수 있습니다. "출처를 알 수 없는 앱 설치" 허용이 필요할 수 있습니다.
디스코드 봇 `/툴` 자료실도 이 주소를 그대로 씁니다(태그 `topgun-apk` 는 고정, 파일만 갱신).

## 이 앱은 무엇인가

웹앱을 WebView 로 감싼 얇은 껍데기입니다. 화면·데이터·기능은 전부 웹앱에서 오고,
웹앱을 고치면 앱을 다시 설치하지 않아도 다음에 열 때 최신 상태로 뜹니다.

- 앱 주소(`topgun-app.vercel.app`)는 앱 안에서 열림 — 주소창 없는 전체 화면
- 그 밖의 링크(디스코드 초대, Steam 상점·패치노트, 클랜페이지)는 기기의 해당 앱/브라우저로 넘김
- 뒤로가기: 웹 히스토리가 있으면 뒤로, 없으면 앱 종료
- 출격 응답·콜사인·간부 PIN 은 기기 저장소(localStorage)에 그대로 저장
- 인터넷이 끊기면 다크 테마 안내 화면 + "다시 시도" (한 번 열어 둔 작전 정보는 오프라인에서도 표시)
- 상태바·내비게이션바까지 웹앱과 같은 `#0A0C0F`, 런처 아이콘은 작전앱 패치(PWA 아이콘 기반)

## 빌드

Gradle 없이 Android SDK 도구(aapt2 → javac → d8 → zipalign → apksigner)만으로 빌드합니다.

```bash
export JAVA_HOME=/path/to/jdk17
export ANDROID_SDK_ROOT=/path/to/android-sdk     # build-tools 35.0.0, platforms/android-34
bash build-apk.sh                                 # → dist/TOPGUN-App.apk (서명 완료)
```

키스토어가 없으면 로컬 테스트용 키를 새로 만듭니다(`keys/topgun-release.jks`, git 제외).
배포용 서명은 아래 환경변수로 지정합니다.

```bash
KEYSTORE_PATH=keys/topgun-release.jks KEYSTORE_PASSWORD=*** KEY_ALIAS=topgun bash build-apk.sh
```

### GitHub Actions

`.github/workflows/build-topgun-apk.yml` — 이 폴더가 바뀐 커밋을 `main` 에 푸시하면
빌드 → 검증 → `topgun-apk` 태그 릴리스에 `TOPGUN-App.apk` 업로드까지 자동으로 합니다.
다른 작업과 섞이지 않도록 이 폴더(`android/topgun-app/**`)나 워크플로우 파일이 바뀔 때만 돕니다.

필요한 저장소 Secret:

| Secret | 내용 |
|---|---|
| `TOPGUN_KEYSTORE_BASE64` | 릴리스 키스토어 파일을 base64 로 인코딩한 값 |
| `TOPGUN_KEYSTORE_PASSWORD` | 키스토어 비밀번호 |
| `TOPGUN_KEY_PASSWORD` | 키 비밀번호 (보통 키스토어와 동일) |

Secret 이 없으면 임시 키로 빌드합니다(설치는 되지만 다음 버전으로 덮어 설치가 안 됨).
키스토어 원본은 안전한 곳에 백업해 두세요 — 잃어버리면 같은 패키지명으로 덮어 설치할 수 없습니다.

## 버전 올리기

1. `app/src/main/AndroidManifest.xml` 의 `android:versionCode`(+1), `android:versionName` 수정
2. `.github/workflows/build-topgun-apk.yml` 의 `VERSION_NAME` 을 같은 값으로 수정
3. `main` 에 푸시 → 같은 태그에 새 APK 가 올라가고 다운로드 주소는 그대로 유지

## 구조

```
android/topgun-app/
├─ app/src/main/AndroidManifest.xml                          매니페스트(인터넷 권한, 런처 액티비티)
├─ app/src/main/java/com/vforge/topgunapp/MainActivity.java  WebView 앱 셸
├─ app/src/main/res/                                         아이콘(적응형 포함)·테마·문자열
├─ tools/make_icons.py                                       PWA 아이콘 → 안드로이드 mipmap 생성
└─ build-apk.sh                                              SDK 도구만으로 APK 빌드·서명
```

아이콘을 다시 만들려면 PWA 쪽 아이콘을 받아 실행합니다.

```bash
python3 tools/make_icons.py /path/to/topgun-app/assets
```
