# TOPGUN `[TOPG]` · WARDOGS 항공팀 클랜 페이지

워독스(WARDOGS) 항공팀 클랜 **TOPGUN `[TOPG]`** 의 공식 클랜 홈페이지입니다.
빌드 도구 없이 `index.html` + `assets/` 만으로 동작하는 정적 사이트라서
GitHub Pages · Netlify · Vercel 어디에나 그대로 올릴 수 있습니다.

- 테마: ELITE PILOTS 블랙·골드 (`#0A0C0F` · `#D4AF37` · `#141820`) · 택티컬 HUD
- 클랜 마크: `assets/topgun-emblem.png` (1024×1024 투명 PNG) → 히어로 · 네비게이션 · 파비콘 · 공유 카드
- 디스코드 봇 패키지(`../topgun-discord-bot/`)와 같은 DB 스키마(`supabase_schema.sql`)를 공유합니다.

## 파일 구조

```
projects/topgun-clan-page/
├─ index.html                 페이지 본문 (히어로 · 병과/편대 · 스케줄 · 로스터 · 유틸리티 · 입대)
├─ assets/
│  ├─ style.css               디자인 (블랙·골드 HUD 테마, 반응형)
│  ├─ app.js                  스케줄·로스터·관리자·Supabase 연동  ← 수정할 곳은 맨 위 CONFIG
│  ├─ topgun-emblem.png       클랜 마크 (히어로·네비게이션)
│  ├─ favicon.png             파비콘 (64×64)
│  ├─ apple-touch-icon.png    애플 터치 아이콘 (180×180)
│  └─ og-image.png            카톡·디스코드·X 공유 카드 (1200×630)
└─ README.md
```

## 로컬에서 보기

```bash
cd projects/topgun-clan-page
python3 -m http.server 8830
# 브라우저에서 http://localhost:8830
```

## 1. CONFIG — 한 곳에서 설정

`assets/app.js` 맨 위의 `CONFIG` 만 고치면 됩니다.

```js
const CONFIG = {
  clanName: 'TOPGUN',
  clanTag: '[TOPG]',

  discordInvite: 'https://discord.gg/yWkQj83Gy',  // 비우면 합류 버튼이 '준비 중' 안내 창

  admin: { pin: '1600' },         // 관리자 기본 PIN (숫자 4~8자리)

  overlay: {
    version: 'v1.3.0',            // 표시용 버전 — 프로그램은 클랜원 전용, 입대 승인 후 디스코드 #오버레이-자료(/툴)에서 배포
    channel: '#오버레이-자료'
  },

  supabase: {                     // 비우면 로컬(브라우저) 모드
    url: '',                      // 예: 'https://<프로젝트>.supabase.co'
    anonKey: '',                  // anon(publishable) 키 — 읽기 전용
    schedulesTable: 'topgun_schedules',
    membersTable: 'topgun_members',
    rsvpsTable: 'topgun_rsvps',
    refreshMs: 60000
  }
};
```

### 디스코드 합류 CTA

- `CONFIG.discordInvite` 에 주소를 넣으면 네비게이션·히어로·입대 안내의 **디스코드 합류** 버튼이 새 탭으로 초대 링크를 엽니다.
- 비어 있으면 “디스코드 초대 링크 준비 중” 안내 창이 뜨고, 입대 안내 섹션으로 안내합니다.

## 2. 항공 병과 & 편대 (5개 파트)

| 번호 | 편대 | 포지션 |
|---|---|---|
| 01 | 공격헬기 **HAVOC** | `하복(파일럿)` · `하복(사수)` |
| 02 | 경량 공격헬기 **LITTLE BIRD** | `리틀버드 미니건(파일럿)` · `리틀버드 로켓(파일럿)` |
| 03 | 항공수송 **TRANSPORT** | `수송(파일럿)` · `수송(사수)` |
| 04 | 건설·보급 **BEAVER FOB** | `비버(FOB건설)` |
| 05 | 전투기 **FIGHTER · 예정** | `전투기(파일럿)` |

> 리틀버드 두 포지션은 사수 없이 파일럿 단독 운용입니다(미니건 = 저고도 침투·연사 화력, 로켓 = 초저고도 기동·폭발 화력).

## 3. 작전·훈련 스케줄 보드

| 모드 | 표시 | 설명 |
|---|---|---|
| 로컬 | `LOCAL 기본 일정` | 매주 반복되는 주간 기본 일정 6개(다음 회차 자동 계산). 관리자 모드에서 추가·삭제·초기화(localStorage) |
| 서버 | `SUPABASE 실시간` | `CONFIG.supabase` 연결 시 `topgun_schedules`(+`topgun_rsvps` 참가 수)를 읽어 표시. 60초마다 자동 새로고침 · 수동 새로고침 버튼 |

- 편대 필터(전체/하복/리틀버드/수송/비버/전투기), D-DAY 배지, `kind`(출격 모집 / 작전·훈련), `status`(모집 중/마감/취소) 표시.
- 서버 행의 `message_url` 은 `https://` 주소일 때만 “디스코드 모집 카드” 링크로 표시됩니다.
- 서버 연결에 실패하면 자동으로 로컬 모드로 떨어지고 배지가 `LOCAL · 서버 연결 실패` 로 바뀝니다.

### Supabase 연결 순서

1. 디스코드 봇 패키지의 `../topgun-discord-bot/supabase_schema.sql` 을 Supabase SQL Editor에서 실행
2. `CONFIG.supabase.url` 과 `anonKey` 에 프로젝트 URL·anon(publishable) 키 입력
3. 페이지를 새로고침하면 배지가 **`SUPABASE 실시간`** 으로 바뀝니다

> 스키마상 anon 키는 **읽기 전용**입니다(RLS + grant 회수). 명단·일정 쓰기는 디스코드 봇(service_role)만 합니다.
> 그래서 서버 모드에서는 페이지의 로컬 편집 폼이 숨겨지고 읽기 전용 안내가 표시됩니다.

## 4. 파일럿 로스터

- 모든 이름은 `[TOPG] 닉네임` 형태로 자동 표시됩니다(입력에 `[TOPG]` 가 붙어 있어도 중복 부착하지 않음).
- 병과별 필터(전체/하복/리틀버드/수송/비버/전투기, 인원수 표시)와 닉네임·포지션 검색.
- **중복 병과(다중 역할)**: `topgun_members.roles` 컬럼(쉼표 구분, 예: `하복(파일럿), 수송(파일럿), 비버(FOB건설)`)에 역할이 여러 개면 카드에 역할 배지가 모두 표시되고, 해당 병과 탭·카운트·검색에 모두 잡힙니다. 컬럼이 비어 있으면 기존 `branch`·`position` 단일 역할로 표시합니다.
- **관리자 모드**: `관리자 모드` 버튼 → PIN(기본 `1600`) → 클랜원 추가/삭제, JSON 내보내기/가져오기, PIN 변경.
- 계급: `클랜장 · 교관 · 정규팀원 · 훈련생 · 게스트` / 포지션은 병과에 따라 자동으로 바뀝니다(비버=건설·보급, 리틀버드=미니건·로켓).
- 기본 명단은 비어 있으며, 없는 클랜원을 지어 넣지 않았습니다. 관리자 모드에서 추가하면 됩니다.
- **XSS 방지**: 모든 동적 텍스트는 `textContent` 로만 화면에 들어갑니다. `innerHTML` 을 쓰지 않습니다.
- PIN·명단은 이 브라우저(localStorage)에만 저장됩니다. 클라이언트 PIN은 화면 잠금 용도이며 실제 보안 경계가 아닙니다 — 공개 명단은 Supabase(봇) 쪽을 권장합니다.

## 5. 항공팀 유틸리티 / 오버레이

- `160th SOAR Overlay v1.3.0` + 워독스 최적화 툴 — **클랜원 전용**(공개 다운로드 링크 없음). 입대 신청 승인 후 디스코드 `#오버레이-자료` 채널(`/툴`)에서 내려받습니다.
- 버전 배지 · 기능 목록 · HUD 스코프 미리보기(장식) · `디스코드에서 입대 신청하기`(`CONFIG.discordInvite`) 버튼
- 디스코드 봇 / 공용 DB 안내 카드

## 6. 입대 안내

4단계 절차(디스코드 합류 → 입대 신청 → 승인·`[TOPG]` 태그 → 편대 참여), 클랜 수칙, 디스코드 합류 CTA.

## 검증

`1440×900` · `390×844` (Playwright/Chromium) 에서 렌더링, 가로 스크롤 0, 콘솔 오류 0, 이미지 로드,
관리자 PIN·명단 추가/삭제(XSS 포함)·일정 추가/삭제·필터·모달·모바일 메뉴를 확인했습니다.
스크린샷: `work/topgun-clan-page-desktop.png` · `work/topgun-clan-page-mobile.png`
