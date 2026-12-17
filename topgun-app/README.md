# TOPGUN [TOPG] 작전앱 (PWA)

워독스 항공팀 클랜 **TOPGUN `[TOPG]`** 클랜원용 설치형 모바일 웹앱입니다.
홈 화면에 추가하면 주소창 없이 앱처럼 열리고, 한 번 열어 두면 오프라인에서도 작전 정보가 보입니다.

- 기준 화면: **390×844 (모바일)**. 태블릿·데스크톱에서는 가운데 정렬 컬럼으로 표시
- 외부 라이브러리·웹폰트 없음 → 첫 로딩이 가볍고 오프라인에서도 디자인이 그대로
- 서버를 안 붙여도 데모 데이터로 바로 동작, Supabase를 연결하면 디스코드 봇·클랜페이지와 같은 DB를 읽습니다

---

## 1. 화면 구성 (하단 4탭)

| 탭 | 내용 |
|---|---|
| 📅 **작전** | 가장 가까운 출격 카운트다운(초 단위), 오늘/이번 주/전체 + 편대(하복·리틀버드·수송·비버·전투기) 필터, 카드마다 **출격 / 예비 / 불참** 원터치 토글, 간부 모드에서 작전 일정 추가·삭제 |
| 📢 **공지** | 클랜 공지(📌 상단 고정), 간부 모드에서 공지 추가·고정·삭제, **워독스 Steam 패치노트 요약 피드**(App ID `1867240`) |
| 🪖 **편대** | `[TOPG]` 팀원 로스터, 병과 필터 8종(하복 파일럿·하복 사수·리틀버드 미니건·리틀버드 로켓·수송 파일럿·수송 사수·비버 FOB건설·전투기 파일럿) + 전체, 콜사인·병과 검색, 병과별 인원 요약 5칸 |
| ⚙️ **내 정보** | 내 콜사인(`[TOPG] …`)·주 병과 저장(이 기기), 내 출격 응답 모아 보기, 오버레이·최적화 툴(클랜원 전용 · 디스코드 `#오버레이-자료` `/툴`)·클랜페이지·디스코드·Steam 바로가기, 간부 PIN 변경, 데이터 초기화 |

공통: iOS Safari / Android Chrome **홈 화면에 추가 안내 배너**, 오프라인 표시줄, 토스트 안내.

---

## 2. 파일 구조

```
topgun-mobile-app/
├─ index.html                 앱 셸 (4탭 마크업)
├─ styles.css                 다크 HUD 스타일 (390 기준, 가로 스크롤 0)
├─ app.js                     화면·저장·Supabase·Steam 피드 로직 (CONFIG 는 맨 위)
├─ manifest.webmanifest       name "TOPGUN [TOPG] 작전앱", standalone, 테마 #0A0C0F
├─ sw.js                      Service Worker — 앱 셸 오프라인 캐시
├─ data/patches.json          워독스 패치노트 한국어 요약 스냅샷
├─ assets/
│  ├─ icon-192.png / icon-512.png      PWA 아이콘 (any)
│  ├─ icon-maskable-512.png            안드로이드 마스커블 아이콘
│  ├─ apple-touch-icon.png             180×180 (iOS 홈 화면)
│  ├─ patch.png / favicon.png / og-image.png
└─ supabase_optional_rsvp_status.sql   (선택) '불참' 응답까지 DB에 남길 때
```

아이콘은 `downloads/topgun-soar-patch-v2.png`(1024×1024 패치 원본)를 `#0A0C0F` 배경에 합성해 만들었습니다.

---

## 3. 실행 · 배포

### 로컬에서 보기 (Service Worker 포함)

```bash
cd projects/topgun-mobile-app
python3 -m http.server 8899
# 브라우저에서 http://localhost:8899
```

`file://`로 열면 Service Worker·manifest가 동작하지 않습니다. 반드시 http(s)로 여세요.

### 배포

| 방법 | 순서 |
|---|---|
| **GitHub Pages** | 저장소에 이 폴더를 올리고 Settings → Pages → Branch `main` / `/ (root)` → 주소 `https://<id>.github.io/<repo>/` |
| **Netlify** | https://app.netlify.com/drop 에 폴더를 끌어다 놓으면 끝 (HTTPS 자동) |
| **Vercel** | `vercel` CLI로 폴더 배포, 프레임워크 없음(정적)으로 선택 |

`start_url`·`scope`가 상대 경로(`./`)라서 하위 경로 배포에서도 그대로 동작합니다.
HTTPS(mkcert·ngrok 포함) 또는 localhost에서만 설치형 PWA로 인식됩니다.

---

## 4. Supabase 연결 (디코 봇 · 클랜페이지와 같은 DB)

`app.js` 맨 위 `CONFIG.supabase`에 URL과 **anon(publishable) 키**만 넣으면 됩니다.

```js
supabase: {
  url: 'https://<프로젝트>.supabase.co',
  anonKey: '<anon public key>',
  membersTable: 'topgun_members',
  schedulesTable: 'topgun_schedules',
  rsvpsTable: 'topgun_rsvps',
  patchesTable: 'topgun_patches',
  refreshMs: 60000
}
```

읽는 컬럼 구조는 `projects/topgun-discord-bot/supabase_schema.sql`과 같습니다.

- 명단: `user_id · ingame_name · branch · position · rank_role · status · roles`
  - `roles`는 쉼표 구분 문자열(예: `하복(파일럿), 수송(파일럿), 비버(FOB건설)`)로, 한 클랜원이 여러 병과 역할을 함께 가질 때 씁니다. 비어 있으면 `branch`·`position` 단일 역할로 표시하고, 값이 있으면 역할 배지가 모두 표시되며 역할 칩·인원 요약·검색이 역할 전체를 기준으로 동작합니다.
- 일정: `id · kind · team · title · starts_at · note · status · message_url`
- 참가: `schedule_id · user_id · display_name · slot` (앱은 `rsvp_status`가 있으면 우선 사용, 없으면 `slot='예비'`를 예비로 해석)
- 소식: `gid · title · url · published_at · is_patch` → 패치 탭에 봇이 기록한 소식으로 합쳐 표시

**주의**

- 스키마는 anon 키에 **SELECT만** 허용합니다(쓰기 회수). 그래서 앱은 읽기 전용입니다.
- `service_role` 키는 절대 이 앱(브라우저)에 넣지 마세요. 그 키는 봇(내 PC)에만 둡니다.
- 앱에서 누른 출격/예비/불참 응답은 **이 기기(localStorage)** 에 저장됩니다. 서버 반영은 디스코드 봇이 담당합니다.
  '불참'까지 DB에 남기려면 `supabase_optional_rsvp_status.sql`을 참고하세요(컬럼 추가는 선택 사항, 기존 봇과 충돌 없음).
- URL을 비워 두면 **LOCAL 데모**: 주간 반복 편성 + 예시 명단으로 즉시 동작하고, 상단 배지가 `LOCAL 데모`로 표시됩니다.

---

## 5. 간부 모드

- 상단 오른쪽 **간부** 버튼 → PIN 입력. 기본값 **`1600`** (클랜페이지와 동일)
- 열리면: 작전 일정 추가/삭제, 공지 추가/고정/삭제
- PIN 변경: 내 정보 → 설정 → **간부 PIN 변경** (이 기기에만 저장, 숫자 4~8자리)
- 간부 모드는 새로고침하면 다시 잠깁니다(기기에 저장하지 않음)

---

## 6. 패치노트 피드

- 기본은 `data/patches.json` **스냅샷**입니다. Steam 공지(App ID `1867240`)를 한국어로 요약해 두었습니다.
- 최신으로 갱신하려면 `data/patches.json`을 새로 만들거나(같은 형식), 아래처럼 실시간 연결을 켭니다.
- Steam API는 브라우저 CORS를 허용하지 않으므로, 실시간을 원하면 Cloudflare Worker / Vercel 함수 같은 얇은 프록시를 하나 두고 주소를 넣으세요.

```js
steam: {
  appId: '1867240',
  feedEndpoint: 'https://<내-프록시>/steam-news', // ?url=<Steam API 주소> 형태로 호출
  newsUrl: 'https://store.steampowered.com/news/app/1867240',
  storeUrl: 'https://store.steampowered.com/app/1867240/'
}
```

프록시가 없으면 `새로고침`은 스냅샷을 다시 읽습니다(배지: `STEAM 스냅샷`).

---

## 7. 설치 (클랜원 안내용)

- **아이폰(Safari)**: 공유 버튼 → **홈 화면에 추가** → 추가
- **안드로이드(Chrome)**: 오른쪽 위 ⋮ → **앱 설치** / **홈 화면에 추가** (사이트를 한 번 이상 열면 상단 배너의 `설치` 버튼도 사용 가능)
- 설치하면 전체 화면(standalone)으로 열리고, 최근에 본 앱 셸은 오프라인에서도 표시됩니다.

---

## 8. 고칠 때

| 하고 싶은 것 | 고칠 곳 |
|---|---|
| 수치·링크·테이블 이름 | `app.js` 맨 위 `CONFIG` |
| 디스코드 초대 / 클랜페이지 주소 | `CONFIG.links.discord`, `CONFIG.links.clanPage` |
| 데모 명단·주간 편성·공지 | `app.js`의 `DEMO_MEMBERS` · `DEMO_TEMPLATES` · `DEMO_NOTICES` |
| 패치 요약 | `data/patches.json` |
| 색·간격 | `styles.css` 상단 `:root` 변수 |
| 앱 업데이트 배포 | `sw.js`의 `VERSION`을 올리기 (`topgun-app-v1.0.5` → `v1.0.6`) |

데이터는 전부 `textContent`로만 그립니다(XSS 방지). 링크는 `https://`만 통과시킵니다.

---

## 9. 검증 기록 (2026-12-16, 헤드리스 Chromium 390×844)

43개 항목 전부 통과 — 결과 JSON `work/topgun-mobile-app-build/report.json`

- manifest 200 · `name`/`short_name`/`display`/`theme_color`/`background_color` 확인
- 아이콘 192·512·maskable·apple-touch 180 로드 및 실제 픽셀 크기 일치
- Service Worker `activated`, 앱 셸 캐시 13개 항목
- 4개 탭 전환 + `aria-selected`, 병과 필터 7종, 명단 15명 렌더
- RSVP `출격`→`예비` 전환, 카운트 변화, 콜사인 저장(`[TOPG] 매버릭`)
- 간부 PIN `1600` 잠금해제 → 일정 추가 → 잠금 복귀
- XSS 페이로드 제목이 텍스트로만 표시(`window.__xss` 미실행, `#opList img` 0)
- 모든 탭에서 **가로 스크롤 0** (`scrollWidth == innerWidth == 390`)
- **콘솔 오류 0 · 페이지 예외 0 · 요청 실패 0**
- 오프라인 전환 후 새로고침해도 앱 셸·일정 7건 표시
- 아이폰 사파리 UA에서 홈 화면 추가 안내 배너 노출

스크린샷: `work/topgun-mobile-app-1.png`(작전) · `-2.png`(공지·패치) · `-3.png`(편대) · `-4.png`(내 정보) · `-5.png`(iOS 설치 배너)
