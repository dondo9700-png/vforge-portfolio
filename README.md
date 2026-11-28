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

### 1) Netlify 드래그 앤 드롭 (가장 빠름, 1~2분)

1. <https://app.netlify.com/drop> 접속
2. 이 폴더(`vforge-portfolio`)를 통째로 끌어다 놓기
3. 생긴 주소(예: `https://vforge-portfolio.netlify.app`)를 확인
4. `Site settings → Change site name`에서 주소를 원하는 이름으로 변경

### 2) GitHub 저장소 + GitHub Pages (기록이 남음)

```bash
# GitHub에서 새 저장소를 만든 뒤 (README 추가하지 말고 빈 저장소로)
cd projects/vforge-portfolio
git remote add origin https://github.com/<계정>/vforge-portfolio.git
git branch -M main
git push -u origin main
```

그다음 저장소 → **Settings → Pages → Build and deployment**에서
Source `Deploy from a branch`, Branch `main` / `(root)`를 선택하면
`https://<계정>.github.io/vforge-portfolio/`로 공개됩니다.

## 배포 후 꼭 바꿀 것

- [ ] **주소 3곳**: `index.html`의 `https://vforge-portfolio.netlify.app/`을 실제 주소로 교체
      (`og:url`, `og:image`, `twitter:image`, JSON-LD의 `url`·`logo` — 파일 안 `배포 후 SITE_URL` 주석 참고)
- [ ] 카카오톡 채널 링크(`pf.kakao.com/_xnCrxeX/chat`)가 열리는지 휴대폰에서 확인
- [ ] 리틀리·크티·인스타·스레드·블로그 링크 5개 확인
- [ ] 실제 휴대폰에서 계산기와 문의 문구 복사가 되는지 확인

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

- 집 주소, 전화번호, 주민·사업자 정보는 넣지 않았습니다. 연락은 카카오톡 채널과 판매 채널 링크로만 받습니다.
- 픽셀네트워크 팬페이지는 사적인 팬 작업이라 포트폴리오에서 제외했습니다.
- 포트폴리오 이미지는 실제 작업물과 같은 방식으로 만든 샘플이며, 고객사 이름·연락처는 가려 두었습니다.

## 품질 확인 기록

- 로컬 headless Chromium으로 데스크톱 1440×900, 모바일 390×844 렌더링 확인
- 콘솔 에러 0건, 모바일 가로 스크롤 없음
- 계산기·필터·라이트박스·테마 전환·문구 복사 동작 확인
