# VFORGE 포트폴리오 웹사이트

문서·PPT·엑셀·홈페이지·자동화를 전문가 시세의 30%로 진행하는 1인 제작 스튜디오 **VFORGE**의 포트폴리오 겸 단가 안내 사이트입니다.
빌드 도구 없이 HTML · CSS · JavaScript만으로 만들었기 때문에 폴더를 통째로 올리면 바로 공개됩니다.

## 폴더 구성

```
vforge-portfolio/
├── index.html            페이지 본문 (히어로 · 서비스/단가 · 계산기 · 포트폴리오 · 과정 · 문의 · FAQ)
├── css/style.css         전체 스타일 (라이트/다크 테마, 반응형)
├── js/main.js            테마 전환, 견적 계산기, 포트폴리오 필터·라이트박스, 문의 문구 생성
├── assets/
│   ├── avatar.png                     VFORGE 캐릭터 로고
│   ├── favicon.svg                    SVG 파비콘
│   ├── og-image.jpg                   SNS 공유 미리보기 (1200×630)
│   └── portfolio-*.jpg                 포트폴리오 이미지 8장
└── README.md
```

## 로컬에서 확인하기

```bash
cd projects/vforge-portfolio
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000 열기
```

`index.html`을 더블클릭해도 대부분 동작하지만, 클립보드 복사는 `http://` 주소에서 더 안정적입니다.

## 배포 방법

### GitHub 저장소 + GitHub Pages (현재 쓰는 방식)

```bash
cd projects/vforge-portfolio
git push origin main
```

푸시하면 `main` 브랜치를 그대로 올리는 GitHub Pages 빌드가 돌고, 1분 안팎 뒤
`https://dondo9700-png.github.io/vforge-portfolio/`에 반영됩니다.
저장소는 Public이고 **Settings → Pages**에서 Source `Deploy from a branch`,
Branch `main` / `(root)`로 설정되어 있습니다. `.nojekyll` 파일 때문에 Jekyll 처리를 건너뜁니다.

> 2026-12-04 이전에는 Netlify(`vforge-portfolio.netlify.app`)로 배포했습니다.
> Netlify 무료 플랜 크레딧(301/300)을 다 써서 그곳 배포는 12-17까지 멈춰 있었고,
> 모바일 'Powered by Netlify' 배지가 하단 바를 가리는 문제도 있었습니다.
> Pages로 옮기면서 둘 다 해결됐습니다. `vforge-kr.netlify.app`은 별개 사이트로 그대로입니다.

### (보관) Netlify 드래그 앤 드롭

더 이상 쓰지 않습니다. Netlify 크레딧이 회복된 뒤 필요하면
<https://app.netlify.com/drop>에 폴더를 끌어다 놓으면 됩니다.

## 무료 견적·상담 신청 폼

`index.html`의 `#quote` 섹션이 실제로 동작하는 상담 접수 폼입니다.

- 저장 위치: 장원님 Supabase(`ymnwgrhuhdujvsqjsopt`, pixel-fanpage 프로젝트)의 **`portfolio_leads`** 테이블
  (`https://ymnwgrhuhdujvsqjsopt.supabase.co/rest/v1/portfolio_leads`).
- 공개 키는 publishable(anon) 키이고, 이 테이블은 RLS로 **insert만** 허용합니다.
  select 권한은 anon에 주지 않았으므로 신청 내용은 Supabase 대시보드(Table Editor)에서만 보입니다.
- 보기: Supabase → Table Editor → `portfolio_leads` (최근 순).
- 도배 방지: 숨김 칸(honeypot), 제출 최소 시간 2.5초, DB 칸 길이 제한(check).
- 전송이 막히면 화면에 같은 내용을 담은 `mailto:` 링크가 나타납니다.
- 폼을 바꿀 때는 `index.html`의 `id`/칸 이름과 `js/main.js`의 `quoteFields()`를 함께 고치세요.
  (컬럼을 늘리면 Supabase 테이블에도 같은 이름의 컬럼이 있어야 합니다.)

## 배포 후 꼭 바꿀 것

- [x] **주소**: `og:url`·`og:image`·`twitter:image`·JSON-LD·`sitemap.xml`·`robots.txt`·`llms.txt` 모두 `https://dondo9700-png.github.io/vforge-portfolio/`로 맞춤 (2026-12-04)
- [ ] 카카오톡 채널 링크(`pf.kakao.com/_xnCrxeX/chat`)가 열리는지 휴대폰에서 확인
- [ ] 리틀리·크티·인스타·스레드·블로그 링크 5개 확인
- [ ] 실제 휴대폰에서 계산기·무료 견적 폼이 동작하는지 확인

## 단가·납기 수정 위치

| 항목 | 파일 | 위치 |
|---|---|---|
| 화면에 보이는 단가 문구 | `index.html` | `#services` 카드의 `.service-price` |
| 계산기 계산식 | `js/main.js` | `SERVICES` 객체 (`price`, `breakdown`, `days`) |
| 계산기 선택 버튼 | `index.html` | `#serviceChips`, `#optionChips`(자동 생성) |
| FAQ 내용 | `index.html` | `#faq` |

현재 계산 규칙(2026-11-28 기준 단가표와 동일):

- 문서 교정·보고서: **장당 1,000원**
- PPT 제작·리디자인: **장당 2,000원**, 발표용 패키지 **8~10장 18,000원** (11장부터 장당 2,000원 추가)
- 엑셀 수식·데이터 정리: **파일당 6,000원**
- 엑셀 자동화·대시보드: **파일당 15,000원**
- 홈페이지: 일반형 **99,000원**, 3D 인터랙션형 **290,000원**, 프리미엄 보안형 **490,000원**
- PC 자동화 프로그램: 범위 확인 후 별도 견적

예상 납기는 문서 1~3일, PPT 1~4일, 엑셀 1~2일, 홈페이지 3~10일, PC 프로그램 협의로 계산됩니다.

## 개인정보·노출 원칙

- 집 주소, 전화번호, 주민·사업자 정보는 넣지 않았습니다. 연락은 무료 견적 폼, 카카오톡 채널, 이메일(`dondo9700@gmail.com`)로만 받습니다.
- 포트폴리오 이미지는 실제 작업물과 같은 방식으로 만든 샘플이고, 이미지 안의 업체명·전화번호는 샘플 값입니다.

## 품질 확인 기록

- 로컬 headless Chromium으로 데스크톱 1440×900, 모바일 390×844 렌더링 확인
- 콘솔 에러 0건, 모바일 가로 스크롤 없음
- 계산기·필터·라이트박스·테마 전환·문구 복사 동작 확인
