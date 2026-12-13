/* ============================================================
   MERCATI — 자본의 도시
   config.js · 브랜드 · 밸런스 수치 · 광고/스폰서 슬롯
   숫자를 바꾸려면 전부 이 파일에서 바꾸면 됩니다.
   ============================================================ */
(function (root) {
  'use strict';

  var BRAND = {
    name: 'MERCATI',
    tagline: '자본의 도시',
    sub: 'CAPITAL CITY · ECONOMY GAME',
    studio: 'A VFORGE STUDIO PROJECT',
    version: '1.0.0',
    site: 'vforge-kr.netlify.app',
    dailyName: 'MERCATI DAILY',
    saveKey: 'mercati.save.v1'
  };

  /* ---------------------------------------------------------------
     광고 / 스폰서 슬롯 (여기 한 곳만 고치면 사이트 전체에 반영됩니다)
     · enabled: 슬롯 켜기/끄기
     · label:   'AD' / '광고' / '스폰서'
     · title / body: 배너 문구
     · cta:     버튼 문구 (없으면 링크만)
     · href:    클릭 링크
     · imageUrl: 배너 이미지 ('' 이면 CSS 장식 배경 사용)
     · accent:  배너 강조색
     --------------------------------------------------------------- */
  var ADS = {
    enabled: true,                 // 전체 광고 스위치
    contact: 'https://vforge-kr.netlify.app',
    contactLabel: '광고 문의',
    slots: {
      top: {
        enabled: true,
        label: 'AD',
        title: 'VFORGE 스튜디오',
        body: '문서·엑셀·PPT 교정부터 홈페이지·자동화 프로그램까지. 원격으로 48시간 안에.',
        cta: '작업물 보기',
        href: 'https://vforge-kr.netlify.app',
        imageUrl: '',
        accent: '#CBA55A'
      },
      side: {
        enabled: true,
        label: 'SPONSOR',
        title: 'VFORGE에 광고를 싣고 싶다면',
        body: 'MERCATI 방문자에게 노출되는 스폰서 슬롯입니다. 문의는 아래 링크로.',
        cta: '광고 문의',
        href: 'https://vforge-kr.netlify.app',
        imageUrl: '',
        accent: '#3F7BE8'
      },
      daily: {
        enabled: true,
        label: 'AD',
        title: '이 지면의 스폰서',
        body: '메르카티 데일리 하단 브랜드 슬롯 — 게임 안에서 가장 오래 머무는 자리입니다.',
        cta: 'VFORGE 스튜디오',
        href: 'https://vforge-kr.netlify.app',
        imageUrl: '',
        accent: '#CBA55A'
      },
      /* 뉴스 피드에 섞이는 '스폰서 공시' (광고 표기 필수) */
      disclosure: {
        enabled: true,
        label: 'AD · 스폰서 공시',
        sponsor: 'VFORGE',
        title: 'VFORGE, 소상공인 자동화 수주 상시 접수',
        body: '문서 자동화·홈페이지·크롤링까지. 소상공인 대상 자동화 패키지를 상시 접수한다고 밝혔다. (본 문장은 광고입니다)',
        href: 'https://vforge-kr.netlify.app',
        ticker: 'VFG'
      }
    }
  };

  var T = {
    startCash: 10000000,
    apBase: 24,
    apBonusStart: 3,
    slots: 3,
    tickMs: 3500,
    hoursPerDay: 24,
    freeTradeLv: 5,          // Lv.5까지 매매 AP 0
    commission: 0.0015,
    sellTax: 0.0018,
    foreignFee: 0.0010,
    adAp: 5,
    adPerDay: 5,
    adSeconds: 3,
    salaryPerDay: 180000,
    loanRate: 0.042,
    loanTermDays: 4,
    loanGraceDays: 1,
    maxPriceMove: 0.09,
    dailyLimit: 0.30,
    officerAt: 0.002,
    majorityAt: 0.010,
    historyCap: 320,
    newsEveryMin: 2,
    newsEveryMax: 4,
    delistCrash: 30,
    crashTick: -0.06,
    crashWarn: [15, 22, 27],
    studyHours: 2,
    studyAp: 1,
    pbSalary: 40000,
    pbTicks: 3,
    analystTicks: 3,
    marketPublishMs: 12000,
    marketPollMs: 11000,
    saveMs: 11000,
    levelStep: 1.22
  };

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function roundTo(v, unit) { return Math.round(v / unit) * unit; }

  function tickSize(p) {
    if (p < 2000) return 1;
    if (p < 5000) return 5;
    if (p < 20000) return 10;
    if (p < 50000) return 50;
    if (p < 200000) return 100;
    if (p < 500000) return 500;
    return 1000;
  }

  var nf = new Intl.NumberFormat('ko-KR');
  var nf2 = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function num(n) { return nf.format(Math.round(n)); }

  function fmtWon(n) {
    var v = Math.round(n);
    if (v < 0) return '-' + nf.format(-v) + '원';
    return nf.format(v) + '원';
  }

  function fmtCompact(n) {
    var v = Math.abs(Math.round(n));
    var sign = n < 0 ? '-' : '';
    if (v >= 1e12) return sign + (v / 1e12).toFixed(2) + '조';
    if (v >= 1e8) {
      var eok = v / 1e8;
      return sign + (eok >= 100 ? eok.toFixed(0) : eok.toFixed(eok >= 10 ? 1 : 2)) + '억';
    }
    if (v >= 1e4) return sign + nf.format(Math.round(v / 1e4)) + '만';
    return sign + nf.format(v);
  }

  function fmtPct(p, digits) {
    var d = digits === undefined ? 2 : digits;
    var v = p * 100;
    if (Math.abs(v) < Math.pow(10, -d) / 2) v = 0;
    return (v > 0 ? '+' : '') + v.toFixed(d) + '%';
  }

  function fmtSigned(n) {
    return (n > 0 ? '+' : n < 0 ? '-' : '') + nf.format(Math.abs(Math.round(n)));
  }

  function dirClass(v) { return v > 0 ? 'up' : v < 0 ? 'down' : 'flat'; }

  function fmtClock(hour) {
    var h = ((hour % 24) + 24) % 24;
    return (h < 10 ? '0' : '') + h + ':00';
  }

  function fmtDay(day) { return 'D+' + day; }

  function randn() {
    var u = 1 - Math.random(), v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function uid(prefix) {
    return (prefix || 'id') + '_' + Math.random().toString(36).slice(2, 9);
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function rankTitle(assets) {
    if (assets >= 100000000000) return '억만장자';
    if (assets >= 20000000000) return '자산가';
    if (assets >= 5000000000) return '큰손';
    if (assets >= 1000000000) return '중수';
    if (assets >= 300000000) return '수익권';
    if (assets >= 100000000) return '소액 투자자';
    if (assets >= 30000000) return '개미';
    if (assets >= 13000000) return '견습 투자자';
    return '풋내기';
  }

  /* 레벨: 순자산 1,000만 원부터 1.22배씩 */
  function levelNeed(lv) {
    return Math.round(T.startCash * Math.pow(T.levelStep, lv - 1) / 100000) * 100000;
  }
  function levelOf(net) {
    var lv = 1;
    while (lv < 60 && net >= levelNeed(lv + 1)) lv++;
    return lv;
  }

  root.CFG = {
    BRAND: BRAND, ADS: ADS, T: T,
    clamp: clamp, roundTo: roundTo, tickSize: tickSize,
    num: num, nf2: nf2, fmtWon: fmtWon, fmtCompact: fmtCompact, fmtPct: fmtPct,
    fmtSigned: fmtSigned, dirClass: dirClass, fmtClock: fmtClock, fmtDay: fmtDay,
    randn: randn, pick: pick, uid: uid, esc: esc, rankTitle: rankTitle,
    levelNeed: levelNeed, levelOf: levelOf
  };
})(window);
