/* ============================================================
   MERCATI — ui.js
   화면 렌더링 · 이벤트 · 차트 · 사운드 · 온보딩
   ============================================================ */
(function (root) {
  'use strict';
  var C = root.CFG, T = C.T, D = root.DATA, G = root.Game;

  var ui = {
    tab: 'lobby',
    stock: 'HBE',
    mktFilter: 'all',
    chartRange: '1d',
    orderSide: 'buy',
    newsFilter: 'all',
    tier: 'research',
    anStock: 'MNG',
    anStake: 300000,
    anHint: null,
    hover: null,
    boardTicker: '',
    authTab: 'login',
    onboardStep: 0
  };

  function $(id) { return document.getElementById(id); }
  function qs(s, r) { return (r || document).querySelector(s); }
  function qsa(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function h(s) { return C.esc(s); }
  function app() { return root.App || { ranking: [], posts: [], loggedIn: false }; }

  /* ------------------------------------------------------------ icons */
  var ICONS = {
    lobby: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2" y="2" width="5" height="5"/><rect x="9" y="2" width="5" height="5"/><rect x="2" y="9" width="5" height="5"/><rect x="9" y="9" width="5" height="5"/></svg>',
    market: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M2 12l3-4 3 2 4-6 2 2"/><path d="M2 14h12"/></svg>',
    analyst: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><circle cx="8" cy="8" r="6"/><circle cx="8" cy="8" r="2.2"/><path d="M8 1v3M8 12v3M1 8h3M12 8h3"/></svg>',
    pb: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="3" y="5" width="10" height="8"/><path d="M8 2v3M5.5 9h.01M10.5 9h.01M2 8v2M14 8v2"/></svg>',
    daily: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2" y="3" width="12" height="10"/><path d="M4.5 6h5M4.5 8.5h7M4.5 11h4"/></svg>',
    bank: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M2 6l6-4 6 4"/><path d="M3 6v7M8 6v7M13 6v7M2 13h12"/></svg>',
    estate: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M2 7l6-5 6 5v7H2z"/><path d="M6 14v-4h4v4"/></svg>',
    company: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M2 14V7l4 2V5l4 2V3h4v11z"/><path d="M2 14h12"/></svg>',
    rank: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M3 13h10M4 9h2v4H4zM7 5h2v8H7zM10 7h2v6h-2z"/></svg>',
    board: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M2 3h12v8H7l-3 2v-2H2z"/></svg>',
    desk: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><circle cx="8" cy="5.5" r="2.7"/><path d="M3 14c.6-3 2.6-4.4 5-4.4S12.4 11 13 14"/></svg>'
  };

  var NAV = [
    { group: '도시', items: [
      { id: 'lobby', label: '광장', icon: 'lobby', idx: '01' },
      { id: 'market', label: '증권거래소', icon: 'market', idx: '02' },
      { id: 'analyst', label: '리서치 하우스', icon: 'analyst', idx: '03' },
      { id: 'pb', label: 'AI 비서', icon: 'pb', idx: '04' },
      { id: 'daily', label: '메르카티 데일리', icon: 'daily', idx: '05' }
    ] },
    { group: '자본', items: [
      { id: 'bank', label: '은행', icon: 'bank', idx: '06' },
      { id: 'estate', label: '부동산', icon: 'estate', idx: '07' },
      { id: 'company', label: '기업', icon: 'company', idx: '08' }
    ] },
    { group: '도시 사람들', items: [
      { id: 'rank', label: '랭킹', icon: 'rank', idx: '09' },
      { id: 'board', label: '광장 게시판', icon: 'board', idx: '10' },
      { id: 'desk', label: '내 정보', icon: 'desk', idx: '11' }
    ] }
  ];

  /* ------------------------------------------------------------ sound */
  var actx = null, soundOn = true;
  try { soundOn = localStorage.getItem('mercati.sound') !== '0'; } catch (e) { soundOn = true; }
  function tone(freq, dur, type, gain, delay) {
    if (!soundOn) return;
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      var t0 = actx.currentTime + (delay || 0);
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'triangle';
      o.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain || 0.032, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(actx.destination);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch (e) { /* 무음 실패 무시 */ }
  }
  var SFX = {
    click: function () { tone(720, 0.03, 'square', 0.01); },
    buy: function () { tone(520, 0.07, 'triangle', 0.04); tone(780, 0.09, 'triangle', 0.03, 0.06); },
    sell: function () { tone(620, 0.07, 'triangle', 0.04); tone(420, 0.1, 'triangle', 0.03, 0.06); },
    news: function () { tone(980, 0.05, 'sine', 0.024); tone(1240, 0.07, 'sine', 0.018, 0.05); },
    money: function () { tone(880, 0.06, 'sine', 0.028); tone(1320, 0.09, 'sine', 0.02, 0.05); },
    error: function () { tone(190, 0.12, 'sawtooth', 0.028); }
  };

  /* ------------------------------------------------------------ helpers */
  function pctOf(st) { return st && st.prevClose ? st.price / st.prevClose - 1 : 0; }
  function unitOf(def, p) { return def.currency === 'USD' ? '$' + p.toFixed(2) : C.num(p); }
  function capText(def, st) {
    var v = st.shares * st.price;
    if (def.currency === 'USD') return v >= 1e9 ? '$' + (v / 1e9).toFixed(1) + 'B' : '$' + (v / 1e6).toFixed(0) + 'M';
    return C.fmtCompact(v);
  }
  function curClockText() { return 'D+' + G.state.clock.day + ' ' + C.fmtClock(G.state.clock.hour); }
  function marketStatus() {
    var hh = G.state.clock.hour;
    if (hh >= 9 && hh < 18) return { txt: '장중', cls: '' };
    if (hh >= 18) return { txt: '시간외', cls: 'night' };
    return { txt: '프리마켓', cls: 'night' };
  }
  function indexPct() {
    var idx = G.state.market.index;
    return idx.prev ? idx.val / idx.prev - 1 : 0;
  }

  function propArt(type) {
    var shapes = {
      '상가': '<path d="M18 24h124M18 24v24h124V24"/><path d="M18 24l10-9h104l10 9"/><path d="M30 31h34v17H30z"/><path d="M74 31h26v8H74z"/><path d="M74 43h26v5H74z"/><path d="M108 31h20v17h-20z"/>',
      '주거': '<path d="M52 50V12h56v38"/><path d="M46 50h68"/><path d="M64 20h10v9H64zM84 20h10v9H84zM64 35h10v9H64zM84 35h10v9H84z"/><path d="M74 50V42h12v8"/>',
      '물류': '<path d="M20 50V26l16-12h88l16 12v24"/><path d="M12 50h136"/><path d="M40 50V30h36v20"/><path d="M84 32h40v18"/><path d="M84 40h40"/>',
      '토지': '<path d="M12 40h136"/><path d="M22 40c6-6 12-6 18 0M58 40c6-7 12-7 18 0M96 40c6-6 12-6 18 0"/><path d="M30 30v10M70 28v12M108 30v10"/><path d="M124 40V26h10v14"/>',
      '리조트': '<path d="M96 50V24h40v26"/><path d="M86 50h60"/><path d="M106 32h8v7h-8zM122 32h8v7h-8zM106 42h8v8h-8z"/><path d="M20 26v10"/><path d="M8 26h24L20 16z"/><path d="M26 50c4-4 8-4 12 0M52 50c4-4 8-4 12 0M78 50c4-4 8-4 12 0"/>',
      '빌딩': '<path d="M56 50V10h48v40"/><path d="M46 50h68"/><path d="M64 18h8v7h-8zM80 18h8v7h-8zM96 18h8v7h-8zM64 30h8v7h-8zM80 30h8v7h-8zM96 30h8v7h-8zM64 42h8v8h-8zM80 42h8v8h-8zM96 42h8v8h-8z"/>'
    };
    var body = shapes[type] || '<path d="M24 50V28l16-12h80l16 12v22"/><path d="M12 50h136"/>';
    return '<svg viewBox="0 0 160 56" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  }

  function isoMap() {
    // 등각 도시 지도(장식). 실제 위치 데이터가 아니라 지면 일러스트입니다.
    return '<svg viewBox="0 0 320 168" fill="none" aria-hidden="true">' +
      '<g stroke="#2A323D" stroke-width="1">' +
      '<path d="M0 120l160-56 160 56-160 56z" fill="#0E141B"/>' +
      '<path d="M24 116l70-24 66 24-66 24z" fill="#121A23"/>' +
      '</g>' +
      '<g stroke="#CBA55A" stroke-width="1" opacity="0.75">' +
      '<path d="M96 108l30-10 30 10-30 10z" fill="#1B2430"/>' +
      '<path d="M96 108v-22l30-10v22z" fill="#172029"/>' +
      '<path d="M126 98v22l30-10V88z" fill="#141C24"/>' +
      '</g>' +
      '<g stroke="#4A5665" stroke-width="1">' +
      '<path d="M46 128l18-6 18 6-18 6z" fill="#151E27"/><path d="M46 128v-16l18-6v16z" fill="#111820"/><path d="M64 122v16l18-6v-16z" fill="#0F161D"/>' +
      '<path d="M196 122l22-8 22 8-22 8z" fill="#151E27"/><path d="M196 122v-14l22-8v14z" fill="#111820"/><path d="M218 116v14l22-8v-14z" fill="#0F161D"/>' +
      '<path d="M150 134l14-5 14 5-14 5z" fill="#141C25"/>' +
      '</g>' +
      '<path d="M96 58l30-10 30 10" stroke="#5FB08A" stroke-width="1.2" opacity="0.9"/>' +
      '<path d="M118 52l8-14 8 14" stroke="#5FB08A" stroke-width="1.2" fill="rgba(95,176,138,0.08)"/>' +
      '</svg>';
  }

  /* ------------------------------------------------------------ ads */
  function renderAd(slotId, opts) {
    opts = opts || {};
    var A = C.ADS;
    if (!A || !A.enabled) return '';
    var slot = A.slots && A.slots[slotId];
    if (!slot || !slot.enabled) return '';
    var img = slot.imageUrl ? '<img class="ad-img" src="' + h(slot.imageUrl) + '" alt="">' : '';
    var cta = slot.cta ? '<a class="ad-cta" href="' + h(slot.href || A.contact) + '" target="_blank" rel="noopener">' + h(slot.cta) + '</a>' : '';
    return '<div class="ad-slot ' + (opts.variant || '') + '" data-ad="' + slotId + '">' +
      '<span class="ad-label">' + h(slot.label || 'AD') + '</span>' + img +
      '<div class="ad-body"><div class="ad-title">' + h(slot.title) + '</div><div class="ad-text">' + h(slot.body) + '</div></div>' + cta +
      '</div>';
  }

  function sponsoredNewsHtml() {
    var A = C.ADS;
    if (!A || !A.enabled) return '';
    var s = A.slots && A.slots.disclosure;
    if (!s || !s.enabled) return '';
    return '<div class="news-item sponsored">' +
      '<div class="news-meta"><span class="tag filing">' + h(s.label || 'AD · 스폰서 공시') + '</span>' +
      '<span class="news-time">' + h(s.sponsor || 'SPONSOR') + '</span></div>' +
      '<div class="news-title">' + h(s.title) + '</div>' +
      '<div class="news-body">' + h(s.body) + '</div>' +
      (s.href ? '<a class="news-target" href="' + h(s.href) + '" target="_blank" rel="noopener">' + h(s.cta || '자세히') + ' →</a>' : '') +
      '</div>';
  }

  /* 지면 안의 'AD · 스폰서 공시' 한 칸 (config.js ADS.slots.disclosure 로 켜고 끔) */
  function sponsoredPaperHtml() {
    var A = C.ADS;
    if (!A || !A.enabled) return '';
    var s = A.slots && A.slots.disclosure;
    if (!s || !s.enabled) return '';
    return '<div class="paper-sponsor">' +
      '<div class="paper-k" style="border-bottom:0;padding-bottom:2px;margin-bottom:4px"><span>' + h(s.label || 'AD · 스폰서 공시') + '</span><span>' + h(s.sponsor || 'SPONSOR') + '</span></div>' +
      '<div class="ps-title">' + h(s.title) + '</div>' +
      '<div class="ps-body">' + h(s.body) + '</div>' +
      (s.href ? '<a class="ps-link" href="' + h(s.href) + '" target="_blank" rel="noopener">' + h(s.cta || '자세히') + ' →</a>' : '') +
      '</div>';
  }

  /* ------------------------------------------------------------ toasts/modal */
  function showToast(text, kind) {
    var r = $('toasts');
    if (!r) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.textContent = text;
    r.appendChild(el);
    while (r.children.length > 4) r.removeChild(r.firstChild);
    setTimeout(function () {
      el.classList.add('out');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 280);
    }, 3400);
  }

  var pendingConfirm = null;
  function openModal(html, opts) {
    opts = opts || {};
    var r = $('modal-root');
    r.innerHTML = '<div class="modal-back"><div class="modal ' + (opts.cls || '') + '" role="dialog" aria-modal="true">' + html + '</div></div>';
    var back = qs('.modal-back', r);
    back.addEventListener('click', function (e) { if (e.target === back) closeModal(); });
    if (opts.onOpen) opts.onOpen(back);
    return back;
  }
  function closeModal() {
    var r = $('modal-root');
    if (r) r.innerHTML = '';
    pendingConfirm = null;
  }
  function confirmModal(o, cb) {
    pendingConfirm = cb;
    openModal(
      '<h3>' + h(o.title) + '</h3>' +
      '<p class="modal-sub">' + (o.sub || '') + '</p>' +
      (o.detail ? '<div class="hr"></div>' + o.detail : '') +
      '<div class="modal-actions"><button class="btn" data-act="close-modal">취소</button>' +
      '<button class="btn ' + (o.danger ? 'btn-buy' : 'btn-primary') + '" data-act="confirm-yes">' + h(o.confirm || '확인') + '</button></div>'
    );
  }

  /* ------------------------------------------------------------ charts */
  function prepCanvas(cv) {
    var rect = cv.getBoundingClientRect();
    var dpr = window.devicePixelRatio || 1;
    var w = Math.max(10, rect.width), hh = Math.max(10, rect.height);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(hh * dpr)) {
      cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr);
    }
    var ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, hh);
    return { ctx: ctx, w: w, h: hh };
  }

  function drawSpark(cv, series, color) {
    var c = prepCanvas(cv);
    if (!series || series.length < 2) return;
    var min = Math.min.apply(null, series), max = Math.max.apply(null, series);
    var span = max - min || 1;
    var ctx = c.ctx, w = c.w, hh = c.h;
    ctx.beginPath();
    series.forEach(function (v, i) {
      var x = (i / (series.length - 1)) * (w - 2) + 1;
      var y = hh - 2 - ((v - min) / span) * (hh - 4);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = color; ctx.lineWidth = 1.2; ctx.stroke();
  }

  function drawArea(cv, series, opts) {
    opts = opts || {};
    var c = prepCanvas(cv);
    var ctx = c.ctx, w = c.w, hh = c.h;
    if (!series || series.length < 2) {
      ctx.strokeStyle = '#242B35'; ctx.beginPath(); ctx.moveTo(0, hh / 2); ctx.lineTo(w, hh / 2); ctx.stroke();
      return;
    }
    var showLabels = opts.labels !== false;
    var padT = 8, padB = 12, padR = showLabels ? 42 : 4;
    var min = Math.min.apply(null, series), max = Math.max.apply(null, series);
    if (opts.baseline !== undefined) { min = Math.min(min, opts.baseline); max = Math.max(max, opts.baseline); }
    var span = max - min || Math.max(1, max * 0.01);
    min -= span * 0.08; max += span * 0.08; span = max - min;

    var color = opts.color || '#CBA55A';
    var plotW = w - padR, plotH = hh - padT - padB;
    function X(i) { return (i / (series.length - 1)) * plotW; }
    function Y(v) { return padT + (1 - (v - min) / span) * plotH; }

    ctx.save();
    ctx.strokeStyle = 'rgba(232,228,218,0.055)';
    ctx.fillStyle = '#5A6270';
    ctx.font = '9px Pretendard, sans-serif';
    ctx.textAlign = 'left';
    for (var g = 0; g <= 3; g++) {
      var gy = padT + (plotH / 3) * g;
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(plotW, gy); ctx.stroke();
      if (showLabels) {
        var val = max - (span / 3) * g;
        ctx.fillText(opts.fmt ? opts.fmt(val) : Math.round(val).toLocaleString('ko-KR'), plotW + 6, gy + 3);
      }
    }
    if (opts.baseline !== undefined) {
      var by = Y(opts.baseline);
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(203,165,90,0.35)';
      ctx.beginPath(); ctx.moveTo(0, by); ctx.lineTo(plotW, by); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    var grad = ctx.createLinearGradient(0, padT, 0, hh - padB);
    grad.addColorStop(0, opts.fill || 'rgba(203,165,90,0.18)');
    grad.addColorStop(1, 'rgba(203,165,90,0)');
    ctx.beginPath();
    ctx.moveTo(X(0), Y(series[0]));
    for (var i = 1; i < series.length; i++) ctx.lineTo(X(i), Y(series[i]));
    ctx.lineTo(X(series.length - 1), hh - padB);
    ctx.lineTo(X(0), hh - padB);
    ctx.closePath();
    ctx.fillStyle = grad; ctx.fill();

    ctx.beginPath();
    ctx.moveTo(X(0), Y(series[0]));
    for (var j = 1; j < series.length; j++) ctx.lineTo(X(j), Y(series[j]));
    ctx.strokeStyle = color; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.stroke();

    var lx = X(series.length - 1), ly = Y(series[series.length - 1]);
    ctx.beginPath(); ctx.arc(lx, ly, 2.4, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();

    if (opts.hover !== undefined && opts.hover !== null && opts.hover >= 0 && opts.hover < series.length) {
      var hx = X(opts.hover), hy = Y(series[opts.hover]);
      ctx.strokeStyle = 'rgba(232,228,218,0.28)';
      ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.moveTo(hx, padT); ctx.lineTo(hx, hh - padB); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(hx, hy, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#E8E4DA'; ctx.fill();
    }
  }

  /* ------------------------------------------------------------ chrome */
  function renderNav() {
    var html = '';
    NAV.forEach(function (grp, gi) {
      html += '<div class="rail-group"><div class="rail-eyebrow"><span>' + grp.group + '</span><span>0' + (gi + 1) + '</span></div>';
      grp.items.forEach(function (it) {
        var badge = '';
        if (it.id === 'daily') badge = '<span class="nav-badge">' + (432 + G.state.clock.day) + '호</span>';
        if (it.id === 'board' && app().posts && app().posts.length) badge = '<span class="nav-badge">' + app().posts.length + '</span>';
        html += '<button class="nav-item' + (ui.tab === it.id ? ' active' : '') + '" data-act="tab" data-tab="' + it.id + '">' +
          '<span class="nav-idx">' + it.idx + '</span>' + ICONS[it.icon] +
          '<span class="nav-label">' + it.label + '</span>' + badge + '</button>';
      });
      html += '</div>';
    });
    html += '<div class="rail-foot"><b>MERCATI</b> ' + C.BRAND.tagline + '<br>v' + C.BRAND.version + ' · 1시간 = ' + (T.tickMs / 1000) + '초<br>' + C.BRAND.studio + '</div>';
    $('rail').innerHTML = html;
  }

  function tickerHtml() {
    var out = '';
    D.STOCKS.forEach(function (def) {
      var st = G.state.market.stocks[def.id];
      var p = pctOf(st);
      out += '<button class="ticker-item" data-act="pick-stock" data-id="' + def.id + '">' +
        '<span class="tk-name">' + h(def.name) + '</span>' +
        '<span class="tk-price ' + C.dirClass(p) + '">' + unitOf(def, st.price) + '</span>' +
        '<span class="tk-chg ' + C.dirClass(p) + '">' + C.fmtPct(p) + '</span></button>';
    });
    return out;
  }
  function paintTicker() {
    var t = $('ticker-track');
    if (!t) return;
    var html = tickerHtml();
    t.innerHTML = html + html;
  }

  function paintChrome() {
    var t = G.totals();
    var lv = G.level();
    var ap = G.apTotal();
    var rank = G.ranking(app().ranking);
    $('hud-net').textContent = C.fmtCompact(t.net);
    var d = $('hud-delta');
    d.textContent = C.fmtPct(t.pnlPct);
    d.className = C.dirClass(t.pnlPct);
    $('hud-rank').textContent = rank.rank;
    $('hud-ap').textContent = G.state.ap.base;
    $('hud-apbonus').textContent = G.state.ap.bonus > 0 ? '+' + G.state.ap.bonus : '';
    $('hud-ap-cell').classList.toggle('low', ap <= 4);
    $('hud-ap-sub').textContent = '자정 회복 · 광고 +' + T.adAp;
    $('hud-slot').textContent = G.slotUsed();
    $('hud-slot-sub').textContent = G.state.pb.hired ? '비서 1칸 사용 중' : '비서 · 예측 · 임대';
    $('hud-clock').textContent = 'D+' + G.state.clock.day + ' ' + C.fmtClock(G.state.clock.hour);
    $('hud-lv').textContent = 'Lv.' + lv;
    $('hud-credit').textContent = '신용 ' + G.state.player.credit;
    $('clk-day').textContent = 'D+' + G.state.clock.day;
    $('clk-hour').textContent = C.fmtClock(G.state.clock.hour);
    var ms = marketStatus();
    $('market-status').className = 'market-status ' + ms.cls;
    $('market-status-txt').textContent = ms.txt;
    $('sound-btn').classList.toggle('on', soundOn);
    var badge = qs('.nav-item[data-tab="daily"] .nav-badge');
    if (badge) badge.textContent = (432 + G.state.clock.day) + '호';

    var A = app();
    var btn = $('acct-btn');
    if (A.loggedIn) {
      btn.classList.add('online');
      $('acct-name').textContent = A.nickname || '플레이어';
      $('acct-sub').textContent = A.saveState || '저장됨';
      $('foot-mode').textContent = A.nickname || '로그인';
    } else {
      btn.classList.remove('online');
      $('acct-name').textContent = '게스트 체험';
      $('acct-sub').textContent = '로그인';
      $('foot-mode').textContent = '게스트 모드 (브라우저 저장)';
    }
  }

  /* ------------------------------------------------------------ lobby */
  function holdingsRows() {
    var ids = Object.keys(G.state.holdings);
    if (!ids.length) {
      return '<div class="empty" style="margin:10px"><b>아직 담은 종목이 없습니다</b>증권거래소에서 첫 매수를 하면 여기에 쌓입니다.<br><button class="btn btn-sm" style="margin-top:8px" data-act="tab" data-tab="market">거래소 열기</button></div>';
    }
    var body = ids.map(function (id) {
      var def = D.stock(id), hd = G.state.holdings[id];
      var price = G.priceOf(id);
      var value = hd.qty * price;
      var avg = hd.cost / hd.qty;
      var pnl = value - hd.cost;
      var pct = hd.cost ? pnl / hd.cost : 0;
      var crash = G.crashLevel(id);
      return '<tr data-act="pick-stock" data-id="' + id + '">' +
        '<td><div class="tk-cell"><span class="n">' + h(def.name) + (crash >= 2 ? ' <span class="tag hot">' + G.crashLabel(id) + '</span>' : '') + '</span>' +
        '<span class="c">' + def.ticker + ' · ' + def.market + '</span></div></td>' +
        '<td class="num">' + C.num(hd.qty) + '주</td>' +
        '<td class="num hide-m">' + C.num(avg) + '</td>' +
        '<td class="num">' + C.num(price) + '</td>' +
        '<td class="num ' + C.dirClass(pnl) + '">' + (pnl >= 0 ? '+' : '') + C.fmtCompact(pnl) + '</td>' +
        '<td class="num ' + C.dirClass(pnl) + '">' + C.fmtPct(pct) + '</td></tr>';
    }).join('');
    return '<table class="table"><thead><tr><th>종목</th><th>수량</th><th class="hide-m">평단</th><th>현재가</th><th>평가손익</th><th>수익률</th></tr></thead><tbody>' + body + '</tbody></table>';
  }

  function slotsHtml() {
    var out = '';
    if (G.state.pb.hired) {
      var pb = G.state.pb;
      out += '<div class="slot pb"><div class="s-k">SLOT 1</div><div class="s-v">AI 비서 ' + h(pb.name) + '</div>' +
        '<div class="s-m">' + (pb.rule.active ? '가동 중' : '대기') + ' · Lv.' + pb.lv + '</div></div>';
    }
    G.state.slots.slice(0, T.slots).forEach(function (s) {
      if (s.type === 'analyst') {
        var tier = D.analyst(s.tier);
        var def = D.stock(s.stockId);
        out += '<div class="slot used"><div class="s-k">' + h(tier ? tier.name : '예측') + '</div>' +
          '<div class="s-v">' + h(def ? def.name : '') + '</div><div class="s-m">' + s.ticks + '시간 남음 · ' + C.fmtCompact(s.stake) + '</div></div>';
      } else if (s.type === 'rent') {
        var p = D.property(s.propertyId);
        out += '<div class="slot used"><div class="s-k">임대 관리</div><div class="s-v">' + h(p ? p.name : '') + '</div>' +
          '<div class="s-m">임대료 +30% · <button data-act="manage-prop" data-id="' + s.propertyId + '">해제</button></div></div>';
      }
    });
    var used = G.slotUsed();
    for (var i = used; i < T.slots; i++) {
      out += '<div class="slot empty-slot"><div class="s-k">SLOT ' + (i + 1) + '</div><div class="s-v">비어 있음</div><div class="s-m">예측 · 임대</div></div>';
    }
    return out;
  }

  function ledgerHtml(n) {
    var rows = G.state.ledger.slice(0, n);
    if (!rows.length) return '<div class="empty" style="margin:10px"><b>체결 내역이 없습니다</b>첫 거래가 기록되면 여기에 남습니다.</div>';
    return rows.map(function (r) {
      var amt = r.amount || 0;
      return '<div class="list-row"><span class="lr-main"><span class="lr-title">' + h(r.note) + '</span>' +
        '<span class="lr-sub">D+' + r.day + ' ' + C.fmtClock(r.hour) + '</span></span>' +
        '<span class="lr-side"><span class="lr-value ' + C.dirClass(amt) + '">' + (amt > 0 ? '+' : '') + C.fmtCompact(amt) + '</span>' +
        '<span class="lr-meta">원</span></span></div>';
    }).join('');
  }

  function moversHtml() {
    var arr = D.STOCKS.map(function (def) {
      var st = G.state.market.stocks[def.id];
      return { def: def, st: st, pct: pctOf(st) };
    });
    arr.sort(function (a, b) { return b.pct - a.pct; });
    var m = { up: arr.slice(0, 3), down: arr.slice(-3).reverse() };
    function row(x) {
      return '<button class="list-row" style="width:100%;background:none;border:0;border-bottom:1px solid var(--line-soft);text-align:left" data-act="pick-stock" data-id="' + x.def.id + '">' +
        '<span class="lr-main"><span class="lr-title">' + h(x.def.name) + '</span>' +
        '<span class="lr-sub">' + h(D.sectorName(x.def.sector)) + ' · ' + x.def.market + '</span></span>' +
        '<span class="lr-side"><span class="lr-value ' + C.dirClass(x.pct) + '">' + C.fmtPct(x.pct) + '</span>' +
        '<span class="lr-meta">' + unitOf(x.def, x.st.price) + '</span></span></button>';
    }
    return m.up.map(row).join('') + m.down.map(row).join('');
  }

  function statsHtml() {
    var t = G.totals();
    var s = G.daySummary();
    return '' +
      '<div class="stat"><div class="k">메르카티 지수 · MCT200</div><div class="v ' + C.dirClass(indexPct()) + '">' + C.num(G.state.market.index.val) + '</div><div class="d ' + C.dirClass(indexPct()) + '">' + C.fmtPct(indexPct()) + ' 오늘</div></div>' +
      '<div class="stat"><div class="k">오늘의 손익</div><div class="v ' + C.dirClass(s.delta) + '">' + (s.delta >= 0 ? '+' : '') + C.fmtCompact(s.delta) + '</div><div class="d muted">D+' + s.day + ' 시작 대비 ' + C.fmtPct(s.pct) + '</div></div>' +
      '<div class="stat"><div class="k">신용도</div><div class="v">' + G.state.player.credit + ' <span class="dim" style="font-size:9px;font-weight:400">/100</span></div><div class="d muted">대출 한도 ' + C.fmtCompact(G.loanLimit()) + '</div></div>' +
      '<div class="stat"><div class="k">총자산</div><div class="v">' + C.fmtCompact(t.assets) + '</div><div class="d ' + (t.debt > 0 ? 'down' : 'muted') + '">부채 ' + C.fmtCompact(t.debt) + '</div></div>';
  }

  function pbMiniHtml() {
    var pb = G.state.pb;
    if (!pb.hired) {
      return '<div class="note" style="margin-bottom:8px">아직 비서가 없습니다. 규칙 하나만 맡겨도 하루가 달라집니다.</div>' +
        '<button class="btn btn-primary btn-sm btn-block" data-act="pb-hire">AI 비서 고용하기 · 무료</button>';
    }
    return '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
      '<div><div style="font-size:13px;font-weight:800">' + h(pb.name) + ' <span class="dim" style="font-size:9px;font-weight:400">Lv.' + pb.lv + '</span></div>' +
      '<div class="note">' + h(D.pbTrigger(pb.rule.trigger).label) + ' · 현금 ' + pb.rule.pct + '%</div></div>' +
      '<span class="pb-status ' + (pb.rule.active ? 'on' : '') + '"><i></i>' + (pb.rule.active ? '가동' : '대기') + '</span></div>' +
      '<div class="kv" style="margin-top:6px"><span class="k">오늘 체결</span><span class="v">' + ((pb.report && pb.report.trades) || 0) + '건</span></div>' +
      '<div class="kv"><span class="k">오늘 실현</span><span class="v ' + C.dirClass((pb.report && pb.report.pnl) || 0) + '">' + (((pb.report && pb.report.pnl) || 0) >= 0 ? '+' : '') + C.fmtCompact((pb.report && pb.report.pnl) || 0) + '</span></div>' +
      '<button class="btn btn-sm btn-block" style="margin-top:8px" data-act="tab" data-tab="pb">비서 관리</button>';
  }

  function dailyTeaserHtml() {
    var head = G.state.news[0];
    var d = Daily.build(G);
    return (head ? '<div class="note" style="color:var(--brass);letter-spacing:.1em;font-size:8.5px">' + h(head.tag) + '</div>' +
      '<div style="font-size:13px;font-weight:700;line-height:1.45;margin-top:3px">' + h(head.title) + '</div>' +
      '<div class="note" style="margin-top:4px">' + h(head.body) + '</div>'
      : '<div class="note">오늘의 헤드라인을 준비 중입니다.</div>') +
      '<div class="hr"></div><div class="kv"><span class="k">유망주</span><span class="v up">' + h(d.hot[0].def.name) + ' ' + C.fmtPct(d.hot[0].pct) + '</span></div>' +
      '<div class="kv"><span class="k">조심주</span><span class="v down">' + h(d.cold[0].def.name) + ' ' + C.fmtPct(d.cold[0].pct) + '</span></div>' +
      '<button class="btn btn-sm btn-block" style="margin-top:8px" data-act="tab" data-tab="daily">신문 열기</button>';
  }

  function renderLobby() {
    var t = G.totals();
    var rank = G.ranking(app().ranking);
    var s = G.daySummary();
    var head = G.state.news[0];
    return '' +
      '<div class="page-head"><div><div class="page-eyebrow">CITY PLAZA / 01</div><h1 class="page-title">광장</h1>' +
      '<div class="page-sub">' + curClockText() + ' · 하루 24번, 3개의 슬롯. 오늘 무엇을 움직일까요.</div></div>' +
      '<div class="page-actions"><button class="btn btn-ap btn-sm" data-act="open-ad">광고 보고 AP +5</button>' +
      '<button class="btn btn-sm" data-act="tab" data-tab="daily">오늘의 지면</button></div></div>' +

      '<section class="hero"><div class="hero-top"><div>' +
      '<div class="hero-label">순자산 · NET WORTH</div>' +
      '<div class="hero-value"><span>' + C.num(t.net) + '</span><span class="unit">원</span></div>' +
      '<div class="hero-delta"><span class="' + C.dirClass(t.pnl) + '">' + (t.pnl >= 0 ? '+' : '') + C.num(t.pnl) + '원 (' + C.fmtPct(t.pnlPct) + ')</span>' +
      '<span class="muted">시작 자본 1,000만 원 대비</span></div></div>' +
      '<div class="hero-rank">RANK<b>' + rank.rank + '</b><span>/ ' + rank.total + '명 · Lv.' + G.level() + '</span></div></div>' +
      '<div class="hero-chart"><canvas id="net-chart"></canvas></div>' +
      '<div class="hero-split">' +
      '<div><div class="k">현금</div><div class="v">' + C.fmtCompact(t.cash) + '</div></div>' +
      '<div><div class="k">주식</div><div class="v">' + C.fmtCompact(t.stocks) + '</div></div>' +
      '<div><div class="k">부동산</div><div class="v">' + C.fmtCompact(t.properties) + '</div></div>' +
      '<div><div class="k">예금</div><div class="v">' + C.fmtCompact(t.deposits) + '</div></div>' +
      (t.bets > 0 ? '<div><div class="k">예측 중</div><div class="v">' + C.fmtCompact(t.bets) + '</div></div>' : '') +
      '</div></section>' +

      '<div class="statgrid" style="margin-top:12px">' + statsHtml() + '</div>' +

      '<div class="grid grid-2" style="margin-top:12px">' +
      '<div class="panel"><div class="panel-hd"><div class="panel-title">보유 종목</div><div class="panel-meta">' + Object.keys(G.state.holdings).length + '종목</div></div>' +
      '<div class="panel-body tight">' + holdingsRows() + '</div></div>' +
      '<div><div class="panel"><div class="panel-hd"><div class="panel-title">액션 슬롯</div><div class="panel-meta">' + G.slotUsed() + ' / ' + T.slots + '</div></div>' +
      '<div class="panel-body"><div class="slot-row">' + slotsHtml() + '</div>' +
      '<div class="note" style="margin-top:9px">비서를 고용하면 슬롯 1칸을 씁니다. 예측·임대는 남은 칸에만 걸 수 있습니다.</div></div></div>' +
      '<div class="panel"><div class="panel-hd"><div class="panel-title">AI 비서</div><div class="panel-meta">' + (G.state.pb.hired ? '자동매매' : '미고용') + '</div></div>' +
      '<div class="panel-body">' + pbMiniHtml() + '</div></div></div></div>' +

      '<div class="grid grid-2e" style="margin-top:12px">' +
      '<div class="panel"><div class="panel-hd"><div class="panel-title">최근 체결</div><div class="panel-meta">최근 6건</div></div>' +
      '<div class="panel-body tight">' + ledgerHtml(6) + '</div></div>' +
      '<div><div class="panel"><div class="panel-hd"><div class="panel-title">오늘의 지면</div><div class="panel-meta" id="teaser-meta">제 ' + (432 + G.state.clock.day) + '호</div></div>' +
      '<div class="panel-body" id="teaser-body">' + dailyTeaserHtml() + '</div></div>' +
      '<div class="panel"><div class="panel-hd"><div class="panel-title">오늘의 움직임</div><div class="panel-meta">상승 · 하락</div></div>' +
      '<div class="panel-body tight" id="movers-body">' + moversHtml() + '</div></div></div></div>';
  }

  function drawNetChart() {
    var cv = $('net-chart');
    if (!cv) return;
    var series = G.state.history.map(function (p) { return p.value; });
    if (series.length < 3) {
      var c = prepCanvas(cv), ctx = c.ctx;
      ctx.strokeStyle = 'rgba(232,228,218,0.06)';
      for (var i = 0; i <= 3; i++) {
        var y = 8 + (c.h - 20) / 3 * i;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(c.w - 42, y); ctx.stroke();
      }
      ctx.fillStyle = '#5A6270'; ctx.font = '10px Pretendard, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('자산 기록 수집 중 · 매시간 한 점씩 쌓입니다', (c.w - 42) / 2, c.h - 6);
      return;
    }
    drawArea(cv, series, { color: '#CBA55A', fill: 'rgba(203,165,90,0.16)', labels: window.innerWidth > 760, fmt: function (v) { return C.fmtCompact(v); } });
  }

  function paintLobby() {
    if (!$('net-chart')) return;
    var t = G.totals();
    var rank = G.ranking(app().ranking);
    var heroV = qs('.hero-value span');
    if (heroV) heroV.textContent = C.num(t.net);
    var d = qs('.hero-delta .' + (t.pnl >= 0 ? 'up' : t.pnl < 0 ? 'down' : 'flat'));
    if (d && d.parentNode) {
      d.textContent = (t.pnl >= 0 ? '+' : '') + C.num(t.pnl) + '원 (' + C.fmtPct(t.pnlPct) + ')';
      d.className = C.dirClass(t.pnl);
    }
    var hr = qs('.hero-rank b');
    if (hr) hr.textContent = rank.rank;
    var hTotal = qs('.hero-rank span');
    if (hTotal) hTotal.textContent = '/ ' + rank.total + '명 · Lv.' + G.level();
    var split = qsa('.hero-split .v');
    if (split.length >= 4) {
      split[0].textContent = C.fmtCompact(t.cash);
      split[1].textContent = C.fmtCompact(t.stocks);
      split[2].textContent = C.fmtCompact(t.properties);
      split[3].textContent = C.fmtCompact(t.deposits);
    }
    var sub = qs('.page-head .page-sub');
    if (sub) sub.textContent = curClockText() + ' · 하루 24번, 3개의 슬롯. 오늘 무엇을 움직일까요.';
    var sg = qs('.statgrid');
    if (sg) sg.innerHTML = statsHtml();
    var holdPanel = qsa('.panel .panel-body.tight')[0];
    if (holdPanel && ui.tab === 'lobby') holdPanel.innerHTML = holdingsRows();
    var slotRow = qs('.slot-row');
    if (slotRow) slotRow.innerHTML = slotsHtml();
    var holdMeta = qsa('.panel-hd .panel-meta');
    if (holdMeta.length) holdMeta[0].textContent = Object.keys(G.state.holdings).length + '종목';
    var ledger = qsa('.panel-body.tight')[1];
    if (ledger && ledger.children.length) ledger.innerHTML = ledgerHtml(6);
    var teaser = $('teaser-body');
    if (teaser) teaser.innerHTML = dailyTeaserHtml();
    var tm = $('teaser-meta');
    if (tm) tm.textContent = '제 ' + (432 + G.state.clock.day) + '호';
    var movers = $('movers-body');
    if (movers) movers.innerHTML = moversHtml();
    drawNetChart();
  }

  /* ------------------------------------------------------------ market */
  function filteredStocks() {
    return D.STOCKS.filter(function (d) {
      if (ui.mktFilter === 'KR') return d.currency === 'KRW';
      if (ui.mktFilter === 'OS') return d.currency === 'USD';
      return true;
    });
  }

  function renderMarket() {
    var def = D.stock(ui.stock) || D.STOCKS[0];
    var st = G.state.market.stocks[def.id];
    var rows = filteredStocks().map(function (d) {
      var s = G.state.market.stocks[d.id];
      var p = pctOf(s);
      var hd = G.state.holdings[d.id];
      return '<tr class="' + (d.id === def.id ? 'selected' : '') + '" data-act="pick-stock" data-id="' + d.id + '">' +
        '<td><div class="tk-cell"><span class="n">' + h(d.name) + '</span><span class="c">' + d.ticker + ' · <b>' + d.market + '</b></span></div></td>' +
        '<td class="num ' + C.dirClass(p) + '" id="mp-' + d.id + '">' + unitOf(d, s.price) + '</td>' +
        '<td class="num ' + C.dirClass(p) + '" id="mc-' + d.id + '">' + C.fmtPct(p) + '</td>' +
        '<td class="hide-m"><canvas class="spark" id="sp-' + d.id + '"></canvas></td>' +
        '<td class="num hide-m" style="color:var(--muted)" id="mv-' + d.id + '">' + C.fmtCompact(s.volume) + '</td>' +
        '<td class="num" style="color:' + (hd ? 'var(--text)' : 'var(--dim)') + '" id="mq-' + d.id + '">' + (hd ? C.num(hd.qty) + '주' : '—') + '</td></tr>';
    }).join('');

    return '' +
      '<div class="page-head"><div><div class="page-eyebrow">EXCHANGE / 02</div><h1 class="page-title">증권거래소</h1>' +
      '<div class="page-sub">국내 12 · 해외 4 종목. 1게임시간마다 시세가 갱신되고 2~4시간마다 공시가 뜹니다. Lv.' + T.freeTradeLv + '까지 매매 AP 0.</div></div>' +
      '<div class="page-actions"><button class="chip ' + (ui.mktFilter === 'all' ? 'on' : '') + '" data-act="mkt-filter" data-v="all">전체</button>' +
      '<button class="chip ' + (ui.mktFilter === 'KR' ? 'on' : '') + '" data-act="mkt-filter" data-v="KR">국내</button>' +
      '<button class="chip ' + (ui.mktFilter === 'OS' ? 'on' : '') + '" data-act="mkt-filter" data-v="OS">해외</button></div></div>' +
      '<div class="grid grid-2">' +
      '<div class="panel" style="align-self:start"><div class="panel-hd"><div class="panel-title">시세</div><div class="panel-meta"><span class="live-dot"></span> LIVE · ' + filteredStocks().length + ' 종목</div></div>' +
      '<div class="panel-body tight mkt-table-wrap"><table class="table"><thead><tr><th>종목</th><th>현재가</th><th>등락</th><th class="hide-m">흐름</th><th class="hide-m">거래량</th><th>보유</th></tr></thead>' +
      '<tbody id="mkt-body">' + rows + '</tbody></table></div></div>' +
      '<div>' + detailHtml(def, st) + orderHtml(def, st) + positionHtml(def, st) + '</div></div>';
  }

  function detailHtml(def, st) {
    var p = pctOf(st);
    var crash = G.crashLevel(def.id);
    var crashN = G.state.market.crash[def.id] || 0;
    var quote = '<div class="detail-quote"><span>시가 <b>' + unitOf(def, st.open) + '</b></span>' +
      '<span>고가 <b class="up">' + unitOf(def, st.high) + '</b></span>' +
      '<span>저가 <b class="down">' + unitOf(def, st.low) + '</b></span>' +
      '<span>거래량 <b>' + C.fmtCompact(st.volume) + '</b></span>' +
      '<span>시총 <b>' + capText(def, st) + '</b></span>' +
      (def.currency === 'USD' ? '<span>환율 <b>' + C.num(G.state.market.fx) + '원</b></span>' : '') + '</div>';
    var risk = '<div style="margin-top:10px"><div style="display:flex;justify-content:space-between;font-size:9.5px;color:var(--dim);margin-bottom:4px">' +
      '<span>투자주의보 · 급락 ' + crashN + ' / ' + T.delistCrash + '</span><span>' + G.crashLabel(def.id) + '</span></div>' +
      '<div class="riskbar">' +
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (i) {
        var fill = crashN / T.delistCrash * 10;
        var cls = i < fill ? (crash >= 3 ? 'on3' : crash === 2 ? 'on2' : 'on1') : '';
        return '<i class="' + cls + '"></i>';
      }).join('') + '</div>' +
      '<div class="note" style="margin-top:4px">' + (crash >= 2 ? '위험: 임계치 도달 시 상장폐지되며 보유 주식은 소각됩니다.' : '급락이 누적되면 상장폐지됩니다. ' + T.delistCrash + '회에서 소각.') + '</div></div>';

    return '<div class="panel"><div class="panel-body">' +
      '<div class="detail-head"><div><div class="detail-name">' + h(def.name) + ' <span class="code">' + def.ticker + '</span></div>' +
      '<div class="detail-sub">' + def.market + ' · ' + h(D.sectorName(def.sector)) + ' · ' + h(def.desc) + '</div></div>' +
      '<div class="detail-price"><div class="p ' + C.dirClass(p) + '" id="dt-price">' + unitOf(def, st.price) + '</div>' +
      '<div class="c ' + C.dirClass(p) + '" id="dt-chg">' + (p >= 0 ? '▲' : '▼') + ' ' + unitOf(def, Math.abs(st.price - st.prevClose)) + ' (' + C.fmtPct(p) + ')</div></div></div>' +
      quote + risk +
      '<div class="chart-wrap"><div class="chart-tip" id="dt-tip"></div><canvas id="price-chart"></canvas></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
      '<div class="chart-tabs"><button data-act="range" data-v="1d" class="' + (ui.chartRange === '1d' ? 'on' : '') + '">1일</button>' +
      '<button data-act="range" data-v="3d" class="' + (ui.chartRange === '3d' ? 'on' : '') + '">3일</button>' +
      '<button data-act="range" data-v="all" class="' + (ui.chartRange === 'all' ? 'on' : '') + '">전체</button></div>' +
      '<div class="note">1봉 = 1게임시간 · 기준가 ' + unitOf(def, st.prevClose) + '</div></div>' +
      orderBookHtml(def, st) + '</div></div>';
  }

  function orderBookHtml(def, st) {
    var step = def.currency === 'USD' ? 0.05 : C.tickSize(st.price);
    var rows = '';
    for (var i = 5; i >= 1; i--) {
      rows += '<div class="ob-row ask"><span>' + unitOf(def, st.price + step * i) + '</span><i style="width:' + (14 + Math.random() * 60) + '%"></i><b>' + C.num(Math.round(st.volume * (0.02 + Math.random() * 0.06))) + '</b></div>';
    }
    for (var j = 1; j <= 5; j++) {
      rows += '<div class="ob-row bid"><span>' + unitOf(def, Math.max(step, st.price - step * j)) + '</span><i style="width:' + (14 + Math.random() * 60) + '%"></i><b>' + C.num(Math.round(st.volume * (0.02 + Math.random() * 0.06))) + '</b></div>';
    }
    return '<div class="ob-wrap" style="margin-top:12px"><div class="ob-head"><span>매도호가</span><span>잔량</span></div>' + rows + '</div>';
  }

  function orderHtml(def, st) {
    var isBuy = ui.orderSide === 'buy';
    var maxQty = 0;
    if (isBuy) {
      var unitKrw = G.priceOf(def.id);
      maxQty = Math.floor(G.state.cash / (unitKrw * (1 + T.commission + (def.currency === 'USD' ? T.foreignFee : 0))));
    } else {
      var hd = G.state.holdings[def.id];
      maxQty = hd ? hd.qty : 0;
    }
    var apc = G.apCostTrade();
    return '<div class="panel"><div class="panel-hd"><div class="panel-title">주문</div><div class="panel-meta">즉시 체결 · AP ' + apc + (apc === 0 ? ' (Lv.' + T.freeTradeLv + '까지 무료)' : '') + '</div></div>' +
      '<div class="panel-body order">' +
      '<div class="side-btns"><button class="btn ' + (isBuy ? 'btn-buy' : 'btn-ghost') + '" data-act="side" data-v="buy">매수</button>' +
      '<button class="btn ' + (!isBuy ? 'btn-sell' : 'btn-ghost') + '" data-act="side" data-v="sell">매도</button></div>' +
      '<div><div class="field-lbl" style="margin-bottom:4px">수량</div>' +
      '<div class="input-wrap"><input id="ord-qty" type="number" inputmode="numeric" min="1" step="1" placeholder="0" value=""><span class="suffix">주</span></div>' +
      '<div class="qty-chips" style="margin-top:5px"><button data-act="qty" data-v="1">1</button><button data-act="qty" data-v="10">10</button>' +
      '<button data-act="qty" data-v="50">50</button><button data-act="qty" data-v="max">최대 ' + C.num(maxQty) + '</button></div></div>' +
      '<div class="order-calc"><div class="line"><span>주문 가능</span><b>' + (isBuy ? C.fmtWon(G.state.cash) : C.num(maxQty) + '주') + '</b></div>' +
      '<div class="line"><span>수수료' + (isBuy ? '' : ' + 세금') + '</span><b id="ord-fee">0원</b></div>' +
      '<div class="line total"><span>체결 금액</span><b id="ord-total">0원</b></div></div>' +
      '<button class="btn btn-block ' + (isBuy ? 'btn-buy' : 'btn-sell') + '" data-act="trade" data-side="' + (isBuy ? 'buy' : 'sell') + '" id="ord-submit">' + (isBuy ? '매수 주문' : '매도 주문') + ' · AP ' + apc + '</button>' +
      '<div class="note">해외 종목은 달러 시세를 환율로 환산해 원화 결제합니다. 임원 0.2% · 대주주 1.0%.</div>' +
      '</div></div>';
  }

  function positionHtml(def, st) {
    var hd = G.state.holdings[def.id];
    if (!hd) {
      return '<div class="panel"><div class="panel-hd"><div class="panel-title">내 포지션</div><div class="panel-meta">미보유</div></div>' +
        '<div class="panel-body"><div class="note">아직 담지 않은 종목입니다. 지분 0.2%를 넘기면 임원 명단에 오르고 배당이 두 배가 됩니다.</div></div></div>';
    }
    var price = G.priceOf(def.id);
    var value = hd.qty * price;
    var avg = hd.cost / hd.qty;
    var pnl = value - hd.cost;
    var pct = hd.cost ? pnl / hd.cost : 0;
    var ratio = G.membershipRatio(def.id);
    var toOfficer = Math.max(0, T.officerAt - ratio);
    return '<div class="panel"><div class="panel-hd"><div class="panel-title">내 포지션</div><div class="panel-meta">' +
      (ratio >= T.majorityAt ? '<span class="tag good">대주주</span>' : ratio >= T.officerAt ? '<span class="tag good">임원</span>' : '') + '</div></div>' +
      '<div class="panel-body">' +
      '<div class="kv"><span class="k">보유 수량</span><span class="v">' + C.num(hd.qty) + '주</span></div>' +
      '<div class="kv"><span class="k">평균 단가</span><span class="v">' + C.fmtWon(avg) + '</span></div>' +
      '<div class="kv"><span class="k">평가 금액</span><span class="v">' + C.fmtWon(value) + '</span></div>' +
      '<div class="kv"><span class="k">평가 손익</span><span class="v ' + C.dirClass(pnl) + '">' + (pnl >= 0 ? '+' : '') + C.fmtWon(pnl) + ' (' + C.fmtPct(pct) + ')</span></div>' +
      '<div class="hr"></div><div class="kv"><span class="k">내 지분율</span><span class="v">' + (ratio * 100).toFixed(3) + '%</span></div>' +
      '<div class="progress" style="margin:6px 0 4px"><i style="width:' + Math.min(100, ratio / T.officerAt * 100) + '%"></i></div>' +
      '<div class="note">' + (toOfficer > 0 ? '임원까지 ' + C.num(Math.ceil(toOfficer * G.sharesOutstanding(def))) + '주 남음' : '임원 등재 완료 · 배당 2배') + '</div>' +
      '</div></div>';
  }

  function paintMarket() {
    if (!$('mkt-body')) return;
    var def = D.stock(ui.stock);
    if (!def) return;
    var st = G.state.market.stocks[def.id];
    filteredStocks().forEach(function (d) {
      var s = G.state.market.stocks[d.id];
      var p = pctOf(s);
      var pEl = $('mp-' + d.id), cEl = $('mc-' + d.id), qEl = $('mq-' + d.id);
      if (pEl) { pEl.textContent = unitOf(d, s.price); pEl.className = 'num ' + C.dirClass(p); }
      if (cEl) { cEl.textContent = C.fmtPct(p); cEl.className = 'num ' + C.dirClass(p); }
      if (qEl) {
        var hd = G.state.holdings[d.id];
        qEl.textContent = hd ? C.num(hd.qty) + '주' : '—';
        qEl.style.color = hd ? 'var(--text)' : 'var(--dim)';
      }
    });
    var pct = pctOf(st);
    var priceEl = $('dt-price'), chgEl = $('dt-chg');
    if (priceEl) {
      priceEl.textContent = unitOf(def, st.price);
      priceEl.className = 'p ' + C.dirClass(pct);
      chgEl.textContent = (pct >= 0 ? '▲' : '▼') + ' ' + unitOf(def, Math.abs(st.price - st.prevClose)) + ' (' + C.fmtPct(pct) + ')';
      chgEl.className = 'c ' + C.dirClass(pct);
    }
    paintSparks();
    drawPriceChart();
  }

  function paintSparks() {
    filteredStocks().forEach(function (d) {
      var cv = $('sp-' + d.id);
      if (!cv) return;
      var st = G.state.market.stocks[d.id];
      drawSpark(cv, st.hist.slice(-24), pctOf(st) >= 0 ? '#E0574B' : '#3F7BE8');
    });
  }

  function chartSeries() {
    var st = G.state.market.stocks[ui.stock];
    var n = ui.chartRange === '1d' ? 24 : ui.chartRange === '3d' ? 72 : st.hist.length;
    var series = st.hist.slice(-n);
    if (series.length < 2) series = [st.prevClose, st.price];
    return series;
  }

  function drawPriceChart() {
    var cv = $('price-chart');
    if (!cv) return;
    var def = D.stock(ui.stock);
    var st = G.state.market.stocks[def.id];
    var up = st.price >= st.prevClose;
    drawArea(cv, chartSeries(), {
      color: up ? '#E0574B' : '#3F7BE8',
      fill: up ? 'rgba(224,87,75,0.14)' : 'rgba(63,123,232,0.14)',
      baseline: st.prevClose, hover: ui.hover,
      fmt: function (v) { return def.currency === 'USD' ? '$' + v.toFixed(1) : C.num(v); }
    });
    var tip = $('dt-tip');
    if (!tip) return;
    var series = chartSeries();
    if (ui.hover !== null && ui.hover >= 0 && ui.hover < series.length) {
      var rect = cv.getBoundingClientRect();
      var x = (ui.hover / (series.length - 1)) * (rect.width - 42);
      var val = series[ui.hover];
      tip.innerHTML = '<b>' + unitOf(def, val) + '</b>';
      tip.style.left = Math.max(36, Math.min(rect.width - 46, x)) + 'px';
      tip.style.top = (rect.height * 0.4) + 'px';
      tip.style.opacity = '1';
    } else {
      tip.style.opacity = '0';
    }
  }

  function bindChart() {
    var cv = $('price-chart');
    if (!cv) return;
    cv.addEventListener('mousemove', function (e) {
      var rect = cv.getBoundingClientRect();
      var series = chartSeries();
      var x = C.clamp(e.clientX - rect.left, 0, rect.width - 42);
      var idx = Math.round(x / (rect.width - 42) * (series.length - 1));
      if (idx !== ui.hover) { ui.hover = idx; drawPriceChart(); }
    });
    cv.addEventListener('mouseleave', function () { ui.hover = null; drawPriceChart(); });
  }

  function updateOrderCalc() {
    var input = $('ord-qty');
    if (!input) return;
    var def = D.stock(ui.stock);
    var qty = Math.max(0, Math.floor(Number(input.value) || 0));
    var unitKrw = G.priceOf(def.id);
    var feeRate = T.commission + (def.currency === 'USD' ? T.foreignFee : 0);
    var taxRate = ui.orderSide === 'sell' ? (def.currency === 'USD' ? 0 : T.sellTax) : 0;
    var gross = unitKrw * qty;
    var fee = gross * (feeRate + taxRate);
    var total = ui.orderSide === 'sell' ? gross - fee : gross + fee;
    var feeEl = $('ord-fee'), totalEl = $('ord-total');
    if (feeEl) feeEl.textContent = C.fmtWon(fee);
    if (totalEl) totalEl.textContent = (ui.orderSide === 'sell' ? '+' : '') + C.fmtWon(total);
    var btn = $('ord-submit');
    if (btn) btn.textContent = (ui.orderSide === 'sell' ? '매도 주문' : '매수 주문') + (qty ? ' · ' + C.num(qty) + '주' : '') + ' · AP ' + G.apCostTrade();
  }

  /* ------------------------------------------------------------ analyst */
  function tierCardsHtml() {
    var lv = G.level();
    return D.ANALYSTS.map(function (t) {
      var locked = lv < t.minLv;
      var cls = t.role === '안전' ? 'safe' : t.role === '균형' ? 'bal' : t.role === '공격' ? 'atk' : 'gamble';
      var ev = (t.mean * (1 - t.fee)) * 100;
      return '<div class="tier ' + (ui.tier === t.id ? 'on' : '') + (locked ? ' locked' : '') + '" data-act="tier-select" data-id="' + t.id + '">' +
        '<div class="tier-hd"><div><div class="tier-name">' + h(t.name) + '</div><div class="tier-role ' + cls + '">' + t.role + ' · Lv.' + t.minLv + '+</div></div>' +
        '<span class="tier-ap">AP ' + t.ap + '</span></div>' +
        '<div class="tier-quote">"' + h(t.quote) + '"</div>' +
        '<div class="tier-nums"><div><span>수익 범위</span><b>' + (t.range[0] * 100).toFixed(0) + '~+' + (t.range[1] * 100).toFixed(0) + '%</b></div>' +
        '<div><span>평균 기대</span><b>' + (t.mean >= 0 ? '+' : '') + (t.mean * 100).toFixed(1) + '%</b></div>' +
        '<div><span>수수료</span><b>' + (t.fee * 100).toFixed(0) + '%</b></div>' +
        '<div><span>net 기대</span><b class="' + (ev >= 0 ? 'up' : 'down') + '">' + (ev >= 0 ? '+' : '') + ev.toFixed(1) + '%</b></div>' +
        '<div><span>크리티컬</span><b>' + (t.crit * 100).toFixed(0) + '%</b></div></div>' +
        '<div class="note" style="font-size:9.5px;line-height:1.5">' + h(t.desc) + '</div>' +
        (locked ? '<div class="note" style="color:var(--up)">Lv.' + t.minLv + ' 필요</div>' : '') +
        '</div>';
    }).join('');
  }

  function activeBetsHtml() {
    var list = G.state.slots.filter(function (s) { return s.type === 'analyst'; });
    if (!list.length) return '<div class="empty"><b>진행 중인 위탁이 없습니다</b>애널리스트를 고르고 종목을 맡기면 3게임시간 뒤 판정합니다.</div>';
    return list.map(function (s) {
      var tier = D.analyst(s.tier);
      var def = D.stock(s.stockId);
      var cur = G.unitPrice(s.stockId);
      var chg = s.entry ? cur / s.entry - 1 : 0;
      return '<div class="list-row"><span class="lr-main"><span class="lr-title">' + h(tier ? tier.name : '') + ' · ' + h(def ? def.name : '') + '</span>' +
        '<span class="lr-sub">진입 ' + unitOf(def, s.entry) + ' → 현재 ' + unitOf(def, cur) + ' · ' + C.fmtPct(chg) + '</span></span>' +
        '<span class="lr-side"><span class="lr-value">' + s.ticks + '시간</span><span class="lr-meta">' + C.fmtCompact(s.stake) + ' 위탁</span></span></div>';
    }).join('');
  }

  function renderAnalyst() {
    var tier = D.analyst(ui.tier) || D.ANALYSTS[0];
    var stakeVal = ui.anStake || 300000;
    if (stakeVal < tier.minStake) stakeVal = tier.minStake;
    var opts = D.STOCKS.map(function (d) {
      return '<option value="' + d.id + '"' + (d.id === ui.anStock ? ' selected' : '') + '>' + h(d.name) + ' · ' + d.market + '</option>';
    }).join('');
    var def = D.stock(ui.anStock) || D.STOCKS[0];
    var st = G.state.market.stocks[def.id];
    if (!ui.anHint || ui.anHint.stock !== ui.anStock) { ui.anHint = G.analystHint(ui.anStock); ui.anHint.stock = ui.anStock; }
    var hint = ui.anHint;
    var stat = G.state.stats;

    return '<div class="page-head"><div><div class="page-eyebrow">RESEARCH HOUSE / 03</div><h1 class="page-title">리서치 하우스</h1>' +
      '<div class="page-sub">AP로 위험을 삽니다. 안전한 봇은 AP 0, 도박은 AP 20. 수수료와 손실 범위를 숫자로 확인하세요.</div></div>' +
      '<div class="page-actions"><span class="chip">슬롯 ' + G.state.slots.length + ' / ' + G.slotCap() + '</span></div></div>' +
      '<div class="tier-grid">' + tierCardsHtml() + '</div>' +
      '<div class="grid grid-2" style="margin-top:12px">' +
      '<div class="panel"><div class="panel-hd"><div class="panel-title">' + h(tier.name) + '에게 맡기기</div><div class="panel-meta">' + T.analystTicks + '게임시간 판정 · AP ' + tier.ap + ' · 수수료 ' + (tier.fee * 100).toFixed(0) + '%</div></div>' +
      '<div class="panel-body" style="display:grid;gap:10px">' +
      '<div><div class="field-lbl" style="margin-bottom:4px">종목</div>' +
      '<select id="an-stock" data-input="an-stock" style="width:100%;height:34px;background:#0B0E13;border:1px solid var(--line);padding:0 9px;outline:0">' + opts + '</select>' +
      '<div class="note" style="margin-top:5px">현재가 ' + unitOf(def, st.price) + ' · 오늘 ' + C.fmtPct(pctOf(st)) + '</div></div>' +
      '<div class="hintbox" style="border:1px solid var(--line);background:#0B0E13;padding:10px 11px">' +
      '<div class="note" style="color:var(--brass);letter-spacing:.16em;font-size:8.5px;margin-bottom:5px">수석 애널리스트 · 코멘트</div>' +
      '<div style="font-size:11.5px;line-height:1.6">"' + h(hint.text) + '"</div>' +
      '<button class="btn btn-sm" style="margin-top:7px" data-act="new-hint">다른 의견 듣기</button></div>' +
      '<div><div class="field-lbl" style="margin-bottom:4px">위탁 금액 (최소 ' + C.fmtWon(tier.minStake) + ')</div>' +
      '<div class="input-wrap"><input id="an-stake" data-input="stake" type="number" inputmode="numeric" min="' + tier.minStake + '" step="100000" value="' + stakeVal + '"><span class="suffix">원</span></div>' +
      '<div class="qty-chips" style="margin-top:5px">' + [100000, 500000, 1000000, 3000000].map(function (v) {
        return '<button data-act="an-stake" data-v="' + v + '">' + C.fmtCompact(v) + '</button>';
      }).join('') + '<button data-act="an-stake" data-v="max">최대</button></div></div>' +
      '<div class="order-calc"><div class="line"><span>적중 시 예상</span><b>' + C.fmtWon(stakeVal * (1 + tier.mean) * (1 - tier.fee)) + '</b></div>' +
      '<div class="line"><span>최대 손실</span><b class="down">' + C.fmtWon(stakeVal * Math.abs(tier.range[0])) + '</b></div>' +
      '<div class="line total"><span>AP 소모</span><b>AP ' + tier.ap + '</b></div></div>' +
      '<button class="btn btn-primary btn-block" data-act="an-start">' + h(tier.name) + '에게 맡기기 · AP ' + tier.ap + '</button>' +
      '<div class="note">판정 결과는 위탁 금액 × (1 + 수익률)에서 수수료를 뺀 금액으로 돌려받습니다. 원금 전액 손실도 가능합니다.</div>' +
      '</div></div>' +
      '<div><div class="panel"><div class="panel-hd"><div class="panel-title">진행 중 위탁</div><div class="panel-meta">' + G.state.slots.length + ' / ' + G.slotCap() + '</div></div>' +
      '<div class="panel-body tight" id="an-active">' + activeBetsHtml() + '</div></div>' +
      '<div class="panel"><div class="panel-hd"><div class="panel-title">전적</div><div class="panel-meta">승률</div></div>' +
      '<div class="panel-body"><div class="kv"><span class="k">시도</span><span class="v">' + stat.analystPlays + '회</span></div>' +
      '<div class="kv"><span class="k">수익 판정</span><span class="v up">' + stat.analystWins + '회</span></div>' +
      '<div class="kv"><span class="k">승률</span><span class="v">' + (stat.analystPlays ? Math.round(stat.analystWins / stat.analystPlays * 100) : 0) + '%</span></div>' +
      '<div class="note" style="margin-top:6px">3회 수익이면 ‘삼연승’, 마이다스로 2배 이상이면 ‘마이다스의 손’ 업적이 열립니다.</div></div></div>' +
      '<div class="panel"><div class="panel-hd"><div class="panel-title">액션 슬롯</div><div class="panel-meta">' + T.slots + '칸</div></div>' +
      '<div class="panel-body"><div class="slot-row">' + slotsHtml() + '</div></div></div></div></div>';
  }

  function paintAnalyst() {
    var el = $('an-active');
    if (!el) return;
    el.innerHTML = activeBetsHtml();
  }

  /* ------------------------------------------------------------ PB */
  function pbFace() {
    return '<div class="pb-face"><svg viewBox="0 0 64 64" fill="none" stroke="#CBA55A" stroke-width="1.5">' +
      '<rect x="14" y="20" width="36" height="28" rx="3"/><path d="M32 12v8M24 32h.01M40 32h.01M26 40h12"/>' +
      '<path d="M8 28v10M56 28v10" stroke="#5A6270"/><path d="M20 54h24" stroke="#5A6270"/></svg></div>';
  }

  function pbStatsHtml() {
    var pb = G.state.pb;
    return D.PB_STATS.map(function (s) {
      var v = pb.stats[s.id] || 0;
      return '<div class="pb-stat"><span>' + s.name + '</span><div class="progress"><i style="width:' + (v * 5) + '%"></i></div><b>' + v + '</b></div>';
    }).join('');
  }

  function renderPB() {
    var pb = G.state.pb;
    if (!pb.hired) {
      return '<div class="page-head"><div><div class="page-eyebrow">ASSISTANT / 04</div><h1 class="page-title">AI 비서</h1>' +
        '<div class="page-sub">규칙 하나만 걸어두면 내 대신 매매합니다. 하루 급여 ' + C.fmtWon(T.pbSalary) + ', 슬롯 1칸.</div></div></div>' +
        '<div class="panel"><div class="panel-body pad-lg" style="max-width:560px">' +
        '<div style="font-size:15px;font-weight:800">자동화의 시작</div>' +
        '<div class="note" style="margin-top:6px;font-size:11px;line-height:1.7">비서는 공시를 읽고, 정해진 규칙에 따라 매수·매도를 대신합니다. 스탯 5종이 성공률과 손실 완화를 결정하고, 매일 아침 어제의 성과를 신문에 올립니다.</div>' +
        '<div class="hr"></div><div class="kv"><span class="k">고용 비용</span><span class="v">무료</span></div>' +
        '<div class="kv"><span class="k">일일 급여</span><span class="v">' + C.fmtWon(T.pbSalary) + '</span></div>' +
        '<div class="kv"><span class="k">사용 슬롯</span><span class="v">1 / ' + T.slots + '</span></div>' +
        '<div class="kv"><span class="k">매매 AP</span><span class="v">0 (비서가 처리)</span></div>' +
        '<button class="btn btn-primary btn-block" style="margin-top:12px" data-act="pb-hire">AI 비서 고용하기</button>' +
        '</div></div>';
    }
    var tr = D.pbTrigger(pb.rule.trigger);
    return '<div class="page-head"><div><div class="page-eyebrow">ASSISTANT / 04</div><h1 class="page-title">AI 비서</h1>' +
      '<div class="page-sub">' + h(pb.name) + ' · Lv.' + pb.lv + ' · 성공률 ' + Math.round(G.pbSuccessRate() * 100) + '% · 슬롯 1칸 사용 중</div></div>' +
      '<div class="page-actions"><button class="btn btn-sm ' + (pb.rule.active ? '' : 'btn-primary') + '" data-act="pb-toggle">' + (pb.rule.active ? '가동 중지' : '가동 시작') + '</button></div></div>' +
      '<div class="grid grid-2">' +
      '<div class="panel"><div class="panel-hd"><div class="panel-title">비서</div><div class="panel-meta">' + (pb.rule.active ? '가동 중' : '대기') + '</div></div>' +
      '<div class="panel-body"><div class="pb-card">' + pbFace() + '<div><div class="pb-name">' + h(pb.name) + '</div>' +
      '<div class="pb-role">PERSONAL BROKER · Lv.' + pb.lv + '</div>' +
      '<div class="pb-stats">' + pbStatsHtml() + '</div></div></div>' +
      '<div class="hr"></div><div class="kv"><span class="k">누적 체결</span><span class="v">' + pb.trades + '건</span></div>' +
      '<div class="kv"><span class="k">경험치</span><span class="v">' + pb.exp + ' / ' + (50 * pb.lv) + '</span></div>' +
      '<div class="kv"><span class="k">일일 급여</span><span class="v">' + C.fmtWon(T.pbSalary) + '</span></div></div></div>' +

      '<div class="panel"><div class="panel-hd"><div class="panel-title">자동매매 규칙</div><div class="panel-meta">조건 1개 + 금액 1개</div></div>' +
      '<div class="panel-body pb-rule">' +
      '<div class="pb-rule-line"><span class="muted">만약</span>' +
      '<select id="pb-trigger" data-input="pb-trigger">' + D.PB_TRIGGERS.map(function (t) {
        return '<option value="' + t.id + '"' + (pb.rule.trigger === t.id ? ' selected' : '') + '>' + h(t.label) + '</option>';
      }).join('') + '</select></div>' +
      '<div class="pb-rule-line"><span class="muted">그러면 현금의</span>' +
      '<select id="pb-pct" data-input="pb-pct">' + [10, 20, 30, 50, 80].map(function (v) {
        return '<option value="' + v + '"' + (pb.rule.pct === v ? ' selected' : '') + '>' + v + '%</option>';
      }).join('') + '</select><span class="muted">만큼 ' + (tr.side === 'buy' ? '매수' : '매도') + '</span></div>' +
      '<div class="note">' + h(tr.desc) + '</div>' +
      '<button class="btn btn-sm btn-ap" data-act="pb-rule">규칙 저장</button>' +
      '<div class="hr"></div>' +
      '<div class="kv"><span class="k">오늘 체결</span><span class="v">' + ((pb.report && pb.report.trades) || 0) + '건</span></div>' +
      '<div class="kv"><span class="k">오늘 실현 손익</span><span class="v ' + C.dirClass((pb.report && pb.report.pnl) || 0) + '">' + (((pb.report && pb.report.pnl) || 0) >= 0 ? '+' : '') + C.fmtWon((pb.report && pb.report.pnl) || 0) + '</span></div>' +
      '<div class="pb-log" style="margin-top:8px">' + ((pb.report && pb.report.notes && pb.report.notes.length) ? pb.report.notes.map(function (n) { return '<div>' + h(n) + '</div>'; }).join('') : '<div>오늘의 기록이 아직 없습니다.</div>') + '</div>' +
      '</div></div></div>' +

      '<div class="panel" style="margin-top:12px"><div class="panel-hd"><div class="panel-title">일일 리포트</div><div class="panel-meta">최근 5일</div></div>' +
      '<div class="panel-body tight">' + ((pb.history && pb.history.length) ? pb.history.slice(0, 5).map(function (r) {
        return '<div class="list-row"><span class="lr-main"><span class="lr-title">D+' + r.day + ' 리포트</span>' +
          '<span class="lr-sub">' + (r.notes && r.notes[0] ? h(r.notes[0]) : '체결 없음') + '</span></span>' +
          '<span class="lr-side"><span class="lr-value ' + C.dirClass(r.pnl) + '">' + (r.pnl >= 0 ? '+' : '') + C.fmtCompact(r.pnl) + '</span>' +
          '<span class="lr-meta">' + r.trades + '건</span></span></div>';
      }).join('') : '<div class="empty" style="margin:10px"><b>아직 리포트가 없습니다</b>첫 게임일이 끝나면 어제의 성과가 여기에 쌓입니다.</div>') + '</div></div>';
  }

  /* ------------------------------------------------------------ DAILY */
  function renderDaily() {
    var d = Daily.build(G);
    var paper = '' +
      '<div class="paper">' +
      '<div class="paper-top"><span class="issue">제 ' + d.issue + ' 호</span><span>자본의 도시 · MERCATI</span><span>' + curClockText() + ' 발행</span></div>' +
      '<div class="paper-mast"><h2>MERCATI DAILY</h2><div class="tagline">자본의 도시 · 메르카티 데일리</div>' +
      '<div class="meta"><span>D+' + d.day + '</span><span>순자산 ' + C.fmtCompact(d.totals.net) + '원</span><span>Lv.' + d.level + '</span><span>' + h(d.name) + '</span></div></div>' +

      '<div class="paper-grid">' +
      '<div class="paper-col">' +
      '<div class="paper-k"><span>오늘의 결산</span><span>SETTLEMENT</span></div>' +
      '<div class="paper-num">' + C.num(d.totals.net) + '<span style="font-size:13px;font-weight:600"> 원</span></div>' +
      '<div class="paper-delta ' + (d.settlement.delta >= 0 ? 'paper-up' : 'paper-down') + '">' + (d.settlement.delta >= 0 ? '▲ +' : '▼ -') + C.fmtCompact(Math.abs(d.settlement.delta)) + ' (' + C.fmtPct(d.settlement.pct) + ')</div>' +
      '<div class="paper-lead-sub" style="margin-top:8px">D+' + d.day + ' 시작 대비. 오늘 거래 ' + d.settlement.trades + '회, 자산가 순위 ' + d.rank.rank + '위 / ' + d.rank.total + '명.<br>' +
      '현금 ' + C.fmtCompact(d.totals.cash) + ' · 주식 ' + C.fmtCompact(d.totals.stocks) + ' · 부동산 ' + C.fmtCompact(d.totals.properties) + ' · 예금 ' + C.fmtCompact(d.totals.deposits) + '</div>' +
      '<div class="paper-k" style="margin-top:12px"><span>오늘의 유망주</span><span>TOP 3</span></div>' +
      d.hot.map(function (r) {
        return '<div class="paper-mover"><div><div class="nm">' + h(r.def.name) + '</div><div class="cd">' + r.def.ticker + ' · ' + h(D.sectorName(r.def.sector)) + '</div></div>' +
          '<div><div class="pc paper-up">' + C.fmtPct(r.pct) + '</div><div class="cd" style="text-align:right">' + unitOf(r.def, r.st.price) + '</div></div></div>';
      }).join('') +
      '</div>' +

      '<div class="paper-col">' +
      '<div class="paper-k"><span>오늘의 조심주</span><span>WATCH</span></div>' +
      d.cold.map(function (r) {
        return '<div class="paper-mover"><div><div class="nm">' + h(r.def.name) + '</div><div class="cd">' + r.def.ticker + ' · ' + h(D.sectorName(r.def.sector)) + '</div></div>' +
          '<div><div class="pc paper-down">' + C.fmtPct(r.pct) + '</div><div class="cd" style="text-align:right">' + unitOf(r.def, r.st.price) + '</div></div></div>';
      }).join('') +
      '<div class="paper-k" style="margin-top:12px"><span>부동산 전망</span><span>ESTATE</span></div>' +
      '<div class="paper-lead" style="font-size:17px">' + h(d.forecast.def.name) + '</div>' +
      '<div class="paper-lead-sub">' + h(d.forecast.line) + '. 임대 수익률 연 ' + d.forecast.yieldPct.toFixed(1) + '%, 매입가 ' + C.fmtCompact(d.forecast.def.price) + '원. 학습 ' + d.forecast.def.studyNeed + '회 필요.</div>' +
      '<div class="paper-k" style="margin-top:12px"><span>어제의 비서</span><span>AI</span></div>' +
      (d.pb ? '<div class="paper-lead-sub"><b>' + (d.pb.trades || 0) + '건 체결</b> · ' + ((d.pb.pnl || 0) >= 0 ? '+' : '') + C.fmtCompact(d.pb.pnl || 0) + '원<br> ' + h((d.pb.notes && d.pb.notes[0]) || '특이 기록 없음') + '</div>'
        : '<div class="paper-lead-sub">비서가 아직 없습니다. 광장에서 고용할 수 있습니다.</div>') +
      '</div>' +

      '<div class="paper-col">' +
      '<div class="paper-k"><span>헤드라인</span><span>NEWS</span></div>' +
      (d.headlines.length ? d.headlines.map(function (n, i) {
        return '<div class="paper-headline"><div class="no">' + (i + 1) + '</div><div>' +
          '<div class="ttl">' + h(n.title) + ' <span class="paper-tag' + (n.truth === '허위' ? ' hoax' : '') + '">' + (n.truth === '허위' ? '허위공시' : n.tag) + '</span></div>' +
          '<div class="bd">' + h(n.body) + '</div></div></div>';
      }).join('') : '<div class="paper-lead-sub">아직 오늘의 공시가 없습니다.</div>') +
      sponsoredPaperHtml() +
      '<div class="paper-k" style="margin-top:12px"><span>지면 안내</span><span>NOTICE</span></div>' +
      '<div class="paper-lead-sub">급락 30회 누적 종목은 상장폐지되어 보유 주식이 소각됩니다. 대출은 4게임일 만기, 하루 늦으면 자동 상환됩니다. 부동산은 학습 후 매입할 수 있습니다.</div>' +
      '</div>' +
      '</div>' +

      renderAd('daily').replace('ad-slot', 'ad-slot paper-ad') +
      '<div class="paper-foot"><span>MERCATI DAILY · 발행인 VFORGE STUDIO</span><span>' + C.BRAND.site + '</span><span>제 ' + d.issue + ' 호</span></div>' +
      '</div>';

    return '<div class="page-head"><div><div class="page-eyebrow">MERCATI DAILY / 05</div><h1 class="page-title">메르카티 데일리</h1>' +
      '<div class="page-sub">오늘의 유망주·조심주·부동산 전망과 하루 결산. 이미지로 저장해 SNS에 올릴 수 있습니다.</div></div></div>' +
      '<div class="paper-actions"><button class="btn btn-sm" data-act="share-preview">공유 카드 미리보기</button>' +
      '<button class="btn btn-sm btn-primary" data-act="share-download">이미지로 저장 (1080×1350)</button>' +
      '<span class="note" style="margin-left:auto">' + C.BRAND.dailyName + ' · 제 ' + d.issue + '호</span></div>' +
      paper;
  }

  /* ------------------------------------------------------------ bank */
  function renderBank() {
    var t = G.totals();
    var products = D.DEPOSITS.map(function (p) {
      return '<div class="panel" style="margin-bottom:0"><div class="panel-hd"><div class="panel-title">' + h(p.name) + '</div>' +
        '<div class="panel-meta"><b class="up">일 ' + (p.rate * 100).toFixed(1) + '%</b></div></div>' +
        '<div class="panel-body">' +
        '<div class="note">' + h(p.desc) + '</div>' +
        '<div class="kv" style="margin-top:5px"><span class="k">' + (p.daily ? '1회 납입' : '최소 금액') + '</span><span class="v">' + C.fmtWon(p.min) + '</span></div>' +
        '<div class="kv"><span class="k">묶이는 기간</span><span class="v">' + (p.days ? p.days + '게임일' : '없음') + '</span></div>' +
        '<div style="display:grid;grid-template-columns:1fr auto;gap:5px;margin-top:7px">' +
        '<div class="input-wrap" style="height:32px"><input data-input="dep" data-product="' + p.id + '" type="number" inputmode="numeric" placeholder="' + (p.daily ? '납입액' : '최소 ' + C.fmtCompact(p.min)) + '" style="font-size:12px"><span class="suffix">원</span></div>' +
        '<button class="btn btn-sm btn-primary" data-act="deposit" data-product="' + p.id + '">가입</button></div>' +
        '</div></div>';
    }).join('');

    var deposits = G.state.deposits.length ? G.state.deposits.map(function (d) {
      var p = D.deposit(d.productId);
      var early = d.days > 0 && (G.state.clock.tick - d.openedTick) < d.days * T.hoursPerDay;
      var matured = d.days > 0 && !early;
      return '<div class="list-row"><span class="lr-main"><span class="lr-title">' + h(p.name) + ' ' +
        (matured ? '<span class="tag good">만기</span>' : early ? '<span class="tag">' + (d.days * T.hoursPerDay - (G.state.clock.tick - d.openedTick)) + '시간 남음</span>' : '') + '</span>' +
        '<span class="lr-sub">' + (d.daily ? '자동 납입 ' + C.fmtCompact(d.daily) + ' × ' + (d.payments || 1) + '회 · ' : '') +
        '원금 ' + C.fmtWon(d.principal) + ' · 이자 ' + C.fmtWon(d.interest * (early ? 0.3 : 1)) + '</span></span>' +
        '<span class="lr-side"><span class="lr-value">' + C.fmtCompact(d.principal + d.interest * (early ? 0.3 : 1)) + '</span>' +
        '<button class="btn btn-sm" style="margin-top:3px" data-act="withdraw" data-id="' + d.id + '">출금</button></span></div>';
    }).join('') : '<div class="empty" style="margin:10px"><b>예금이 없습니다</b>현금을 묶어두면 시간이 돈을 벌어옵니다.</div>';

    var loan = G.state.loan;
    var loanInfo = '';
    if (loan) {
      var leftTicks = (loan.dueTick || 0) - G.state.clock.tick;
      var leftDays = Math.ceil(leftTicks / T.hoursPerDay);
      loanInfo = '<div class="kv"><span class="k">원금</span><span class="v">' + C.fmtWon(loan.principal) + '</span></div>' +
        '<div class="kv"><span class="k">미납 이자</span><span class="v up">' + C.fmtWon(loan.interest) + '</span></div>' +
        '<div class="kv"><span class="k">만기</span><span class="v ' + (loan.warned ? 'up' : '') + '">' + (leftTicks > 0 ? leftDays + '게임일 남음' : '만기 지남') + '</span></div>' +
        '<div class="kv"><span class="k">상환액</span><span class="v">' + C.fmtWon(loan.principal + loan.interest) + '</span></div>' +
        (loan.warned ? '<div class="note" style="color:var(--up);margin-top:6px">연체 예고 상태입니다. 다음 게임일이 지나면 예금·주식·부동산이 자동으로 매각됩니다.</div>' : '') +
        '<button class="btn btn-block btn-sm" style="margin-top:8px" data-act="repay">전액 상환</button>';
    } else {
      loanInfo = '<div class="note">대출 한도는 신용도 × 40만 원. ' + T.loanTermDays + '게임일 만기이며, 하루 늦으면 예고 후 자동 상환됩니다.</div>' +
        '<div class="input-wrap" style="margin-top:9px"><input id="loan-amt" type="number" inputmode="numeric" placeholder="최대 ' + C.num(G.loanLimit()) + '"><span class="suffix">원</span></div>' +
        '<button class="btn btn-block btn-sm btn-ap" style="margin-top:7px" data-act="loan">대출 실행</button>';
    }

    return '<div class="page-head"><div><div class="page-eyebrow">BANK / 06</div><h1 class="page-title">은행</h1>' +
      '<div class="page-sub">예금으로 현금을 굴리고 신용도만큼 대출을 받습니다. 이자는 매일 0시에 정산됩니다.</div></div>' +
      '<div class="page-actions"><button class="btn btn-sm" data-act="attendance">오늘 출석 · 신용 +2</button></div></div>' +
      '<div class="statgrid"><div class="stat"><div class="k">현금</div><div class="v">' + C.fmtCompact(t.cash) + '</div><div class="d muted">즉시 사용</div></div>' +
      '<div class="stat"><div class="k">예금</div><div class="v">' + C.fmtCompact(t.deposits) + '</div><div class="d muted">원금 + 이자</div></div>' +
      '<div class="stat"><div class="k">부채</div><div class="v ' + (t.debt ? 'down' : '') + '">' + C.fmtCompact(t.debt) + '</div><div class="d muted">대출 원금 + 이자</div></div>' +
      '<div class="stat"><div class="k">신용도</div><div class="v">' + G.state.player.credit + '</div><div class="d muted">한도 ' + C.fmtCompact(G.loanLimit()) + '</div></div></div>' +
      '<div class="grid grid-2" style="margin-top:12px">' +
      '<div class="panel"><div class="panel-hd"><div class="panel-title">예금 상품</div><div class="panel-meta">시간당 이자 적립</div></div>' +
      '<div class="panel-body" style="display:grid;gap:9px">' + products + '</div></div>' +
      '<div><div class="panel"><div class="panel-hd"><div class="panel-title">내 예금</div><div class="panel-meta">' + G.state.deposits.length + '건</div></div>' +
      '<div class="panel-body tight">' + deposits + '</div></div>' +
      '<div class="panel"><div class="panel-hd"><div class="panel-title">대출</div><div class="panel-meta">일 ' + (T.loanRate * 100).toFixed(1) + '%</div></div>' +
      '<div class="panel-body">' + loanInfo + '</div></div></div></div>';
  }

  /* ------------------------------------------------------------ estate */
  function renderEstate() {
    var owned = G.state.properties.map(function (o) {
      var def = D.property(o.id);
      var managed = G.state.slots.some(function (s) { return s.type === 'rent' && s.propertyId === o.id; });
      var rent = def.dailyRent * (managed ? 1.3 : 1);
      return '<div class="prop-card"><div class="prop-top"><div><div class="prop-name">' + h(def.name) + '</div>' +
        '<div class="prop-meta">' + def.region + ' · ' + def.type + '</div></div>' +
        (managed ? '<span class="tag good">관리 중</span>' : '<span class="tag">자동</span>') + '</div>' +
        '<div class="prop-art">' + propArt(def.type) + '</div>' +
        '<div class="kv"><span class="k">보유 가치</span><span class="v">' + C.fmtCompact(def.price) + '</span></div>' +
        '<div class="kv"><span class="k">일 임대료</span><span class="v up">+' + C.fmtWon(rent) + '</span></div>' +
        '<div style="display:flex;gap:5px"><button class="btn btn-sm" style="flex:1" data-act="manage-prop" data-id="' + def.id + '">' + (managed ? '관리 해제' : '임대 관리') + '</button>' +
        '<button class="btn btn-sm" data-act="sell-prop" data-id="' + def.id + '" style="flex:1">매도</button></div></div>';
    }).join('');

    var market = D.PROPERTIES.filter(function (p) {
      return !G.state.properties.some(function (o) { return o.id === p.id; });
    }).map(function (p) {
      var st = G.studyOf(p.id);
      var done = st.done || 0;
      var studying = st.startedTick !== null && st.startedTick !== undefined;
      var ready = done >= p.studyNeed;
      var yieldPct = p.dailyRent / p.price * 100;
      return '<div class="prop-card"><div class="prop-top"><div><div class="prop-name">' + h(p.name) + '</div>' +
        '<div class="prop-meta">' + p.region + ' · ' + p.type + '</div></div>' +
        (ready ? '<span class="tag good">매입 가능</span>' : '<span class="tag">학습 필요</span>') + '</div>' +
        '<div class="prop-art">' + propArt(p.type) + '</div>' +
        '<div class="note">' + h(p.desc) + '</div>' +
        '<div class="kv"><span class="k">매입가</span><span class="v">' + C.fmtCompact(p.price) + '</span></div>' +
        '<div class="kv"><span class="k">일 임대료</span><span class="v up">+' + C.fmtCompact(p.dailyRent) + ' <span class="dim">(' + yieldPct.toFixed(1) + '%)</span></span></div>' +
        '<div class="study-row"><span class="note" style="white-space:nowrap">학습 ' + done + '/' + p.studyNeed + '</span>' +
        '<div class="progress"><i style="width:' + (done / p.studyNeed * 100) + '%"></i></div>' +
        (ready ? '' : '<button class="btn btn-sm" data-act="study" data-id="' + p.id + '" ' + (studying ? 'disabled' : '') + '>' + (studying ? '학습 중' : '학습 · AP ' + T.studyAp) + '</button>') + '</div>' +
        '<button class="btn btn-sm btn-ap" data-act="buy-prop" data-id="' + p.id + '" ' + (ready ? '' : 'disabled') + '>매입 · AP 2</button></div>';
    }).join('');

    return '<div class="page-head"><div><div class="page-eyebrow">ESTATE / 07</div><h1 class="page-title">부동산</h1>' +
      '<div class="page-sub">매입 전에 학습이 필요합니다. 학습 1회 = AP 1 + 게임 2시간. 학습을 마쳐야 계약할 수 있습니다.</div></div>' +
      '<div class="page-actions"><span class="chip">보유 ' + G.state.properties.length + ' · ' + C.fmtCompact(G.totals().properties) + '</span></div></div>' +
      '<div class="grid grid-2" style="margin-bottom:12px">' +
      '<div class="panel" style="margin:0"><div class="panel-hd"><div class="panel-title">도시 지도</div><div class="panel-meta">MERCATI CADASTRE</div></div>' +
      '<div class="panel-body" style="padding:0"><div class="iso-map">' + isoMap() + '</div></div></div>' +
      '<div class="panel" style="margin:0"><div class="panel-hd"><div class="panel-title">학습 진행</div><div class="panel-meta">누적 ' + G.state.stats.studies + '회</div></div>' +
      '<div class="panel-body">' + D.PROPERTIES.slice(0, 5).map(function (p) {
        var st = G.studyOf(p.id);
        return '<div class="kv"><span class="k">' + h(p.name) + '</span><span class="v">' + (st.done || 0) + ' / ' + p.studyNeed + (st.startedTick !== null && st.startedTick !== undefined ? ' <span class="dim">(진행 중)</span>' : '') + '</span></div>';
      }).join('') + '<div class="note" style="margin-top:6px">5회 학습하면 ‘공부하는 건물주’ 업적이 열립니다.</div></div></div></div>' +
      (G.state.properties.length ? '<div class="panel"><div class="panel-hd"><div class="panel-title">내 매물</div>' +
        '<div class="panel-meta">일 수익 ' + C.fmtWon(G.state.properties.reduce(function (a, o) {
          var def = D.property(o.id);
          var m = G.state.slots.some(function (s) { return s.type === 'rent' && s.propertyId === o.id; });
          return a + def.dailyRent * (m ? 1.3 : 1);
        }, 0)) + '</div></div><div class="panel-body prop-grid">' + owned + '</div></div>' : '') +
      '<div class="panel"><div class="panel-hd"><div class="panel-title">매물 시장</div><div class="panel-meta">' + (D.PROPERTIES.length - G.state.properties.length) + '건</div></div>' +
      '<div class="panel-body prop-grid">' + market + '</div></div>';
  }

  /* ------------------------------------------------------------ company */
  function renderCompany() {
    var stage = G.state.company.stage;
    var def = D.COMPANIES[stage];
    var next = stage < 3 ? D.COMPANIES[stage + 1] : null;
    var income = stage > 0 ? def.daily * (1 + 0.22 * G.state.company.level) : 0;
    var steps = D.COMPANIES.map(function (c, i) {
      return '<div class="cs-step ' + (i < stage ? 'done' : '') + (i === stage ? ' current' : '') + '">' +
        '<div class="n">' + (i === 0 ? 'START' : 'STAGE ' + i) + '</div><div class="t">' + c.name + '</div>' +
        '<div class="d">' + (c.daily ? '일 +' + C.fmtCompact(c.daily) : '—') + '</div></div>';
    }).join('');
    var upgradeCost = stage > 0 ? Math.round(D.COMPANIES[stage].cost * 0.4 * Math.pow(1.9, G.state.company.level)) : 0;
    var maxed = stage > 0 && G.state.company.level >= def.level;

    return '<div class="page-head"><div><div class="page-eyebrow">COMPANY / 08</div><h1 class="page-title">기업</h1>' +
      '<div class="page-sub">개인사업 → 법인 → 상장사. 회사는 매시간 매출을 만들어 냅니다.</div></div>' +
      '<div class="page-actions"><span class="chip">회사 가치 ' + C.fmtCompact(G.totals().company) + '</span></div></div>' +
      '<div class="company-stage">' + steps + '</div>' +
      '<div class="grid grid-2"><div class="panel"><div class="panel-hd"><div class="panel-title">' + h(def.name) + '</div>' +
      '<div class="panel-meta">' + (stage ? 'Lv.' + G.state.company.level + ' / ' + def.level : '미설립') + '</div></div>' +
      '<div class="panel-body"><div class="note">' + h(def.desc) + '</div>' +
      '<div class="statgrid" style="margin:10px 0;grid-template-columns:1fr 1fr">' +
      '<div class="stat"><div class="k">일 순이익</div><div class="v ' + (income ? 'up' : '') + '">' + (income ? '+' + C.fmtCompact(income) : '—') + '</div><div class="d muted">매시간 입금</div></div>' +
      '<div class="stat"><div class="k">회사 가치</div><div class="v">' + (G.totals().company ? C.fmtCompact(G.totals().company) : '—') + '</div><div class="d muted">단계 · 레벨 반영</div></div></div>' +
      (stage === 0 ? '<button class="btn btn-primary btn-block" data-act="company-start">개인사업 시작 · ' + C.fmtWon(D.COMPANIES[1].cost) + ' · AP 1</button>'
        : '<div style="display:grid;gap:6px"><button class="btn btn-block" data-act="company-upgrade" ' + (maxed ? 'disabled' : '') + '>' + (maxed ? '최대 레벨' : '직원 채용 · Lv.' + (G.state.company.level + 1) + ' · ' + C.fmtWon(upgradeCost)) + '</button>' +
        (next ? '<button class="btn btn-primary btn-block" data-act="company-advance">' + next.name + ' 전환 · ' + C.fmtWon(next.cost) + '</button>' : '<button class="btn btn-block" disabled>상장 완료</button>') + '</div>') +
      '</div></div>' +
      '<div class="panel"><div class="panel-hd"><div class="panel-title">다음 단계</div><div class="panel-meta">조건</div></div>' +
      '<div class="panel-body">' + (next ? '<div class="kv"><span class="k">필요 자금</span><span class="v ' + (G.state.cash >= next.cost ? 'up' : 'down') + '">' + C.fmtCompact(next.cost) + ' / 보유 ' + C.fmtCompact(G.state.cash) + '</span></div>' +
        '<div class="kv"><span class="k">필요 신용도</span><span class="v ' + (G.state.player.credit >= next.credit ? 'up' : 'down') + '">' + next.credit + ' / ' + G.state.player.credit + '</span></div>' +
        (next.stage === 3 ? '<div class="kv"><span class="k">필요 총자산</span><span class="v ' + (G.totals().assets >= 150000000 ? 'up' : 'down') + '">1억 5천만 / ' + C.fmtCompact(G.totals().assets) + '</span></div>' : '') +
        '<div class="hr"></div><div class="note">' + h(next.desc) + '</div><div class="note" style="margin-top:6px">전환하면 레벨이 초기화되지만 일 매출이 크게 늘어납니다.</div>'
        : '<div class="kv"><span class="k">상태</span><span class="v up">상장사</span></div><div class="note" style="margin-top:6px">축하합니다. 이제 시장이 당신의 회사를 봅니다.</div>') +
      '</div></div></div>';
  }

  /* ------------------------------------------------------------ rank */
  function renderRank() {
    var r = G.ranking(app().ranking);
    var rows = r.list.map(function (x) {
      return '<div class="rank-row ' + (x.me ? 'me' : '') + '"><span class="r">' + x.rank + '</span>' +
        '<span class="n">' + h(x.name) + (x.me ? ' <span class="tag filing">나</span>' : x.real ? '<span class="u">USER</span>' : '') + '</span>' +
        '<span class="t">' + C.rankTitle(x.assets) + '</span><span class="a">' + C.fmtCompact(x.assets) + '</span></div>';
    }).join('');

    var officer = D.STOCKS.filter(function (d) { return G.membershipRatio(d.id) >= T.officerAt; }).map(function (d) {
      return '<div class="list-row"><span class="lr-main"><span class="lr-title">' + h(d.name) + '</span><span class="lr-sub">지분 ' + (G.membershipRatio(d.id) * 100).toFixed(3) + '% · 배당 2배</span></span>' +
        '<span class="lr-side"><span class="lr-value up">임원</span></span></div>';
    }).join('');

    return '<div class="page-head"><div><div class="page-eyebrow">RANKING / 09</div><h1 class="page-title">랭킹</h1>' +
      '<div class="page-sub">실제 유저와 도시의 시민이 같은 표에서 경쟁합니다. 순위는 서버에 저장된 순자산 기준입니다.</div></div>' +
      '<div class="page-actions"><span class="chip on">내 순위 ' + r.rank + ' / ' + r.total + '</span>' +
      '<button class="btn btn-sm" data-act="rank-refresh">새로고침</button></div></div>' +
      '<div class="grid grid-2"><div class="panel"><div class="panel-hd"><div class="panel-title">자산 순위</div><div class="panel-meta">' + curClockText() + ' 기준</div></div>' +
      '<div class="panel-body tight" id="rank-list">' + rows + '</div></div>' +
      '<div><div class="panel"><div class="panel-hd"><div class="panel-title">명예의 전당</div><div class="panel-meta">임원 등재</div></div>' +
      '<div class="panel-body tight">' + (officer || '<div class="empty" style="margin:10px"><b>아직 임원이 아닙니다</b>한 종목 지분 0.2%를 넘기면 명단에 오르고 배당이 두 배가 됩니다.</div>') + '</div></div>' +
      '<div class="panel"><div class="panel-hd"><div class="panel-title">내 기록</div><div class="panel-meta">누적</div></div>' +
      '<div class="panel-body"><div class="kv"><span class="k">순자산</span><span class="v">' + C.fmtWon(G.totals().net) + '</span></div>' +
      '<div class="kv"><span class="k">수익률</span><span class="v ' + C.dirClass(G.totals().pnl) + '">' + C.fmtPct(G.totals().pnlPct) + '</span></div>' +
      '<div class="kv"><span class="k">실현 손익</span><span class="v ' + C.dirClass(G.state.stats.realized) + '">' + (G.state.stats.realized >= 0 ? '+' : '') + C.fmtWon(G.state.stats.realized) + '</span></div>' +
      '<div class="kv"><span class="k">칭호</span><span class="v">' + C.rankTitle(G.totals().net) + '</span></div>' +
      '<div class="kv"><span class="k">레벨</span><span class="v">Lv.' + G.level() + '</span></div></div></div></div></div>';
  }

  /* ------------------------------------------------------------ board */
  function postsHtml() {
    var posts = app().posts || [];
    var filtered = ui.boardTicker ? posts.filter(function (p) { return p.ticker === ui.boardTicker; }) : posts;
    if (!filtered.length) return '<div class="empty" style="margin:12px"><b>아직 글이 없습니다</b>첫 글을 남겨 도시에 이름을 올리세요.</div>';
    return filtered.map(function (p) {
      var mine = app().userId && p.user_id === app().userId;
      var t = p.created_at ? new Date(p.created_at) : null;
      var when = t ? (t.getMonth() + 1) + '/' + t.getDate() + ' ' + ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2) : '';
      return '<div class="post"><div class="post-hd"><span class="post-author">' + h(p.author) + '</span>' +
        (p.ticker ? '<span class="tag filing">' + h(p.ticker) + '</span>' : '<span class="tag">자유</span>') +
        '<span>' + when + '</span>' +
        (mine ? '<span class="post-actions"><button data-act="post-delete" data-id="' + p.id + '">삭제</button></span>' : '') +
        '</div><div class="post-body">' + h(p.content) + '</div></div>';
    }).join('');
  }

  function renderBoard() {
    var opts = '<option value="">자유 게시판</option>' + D.STOCKS.map(function (d) {
      return '<option value="' + d.ticker + '"' + (ui.boardTicker === d.ticker ? ' selected' : '') + '>' + h(d.name) + ' · ' + d.ticker + '</option>';
    }).join('');
    return '<div class="page-head"><div><div class="page-eyebrow">PLAZA BOARD / 10</div><h1 class="page-title">광장 게시판</h1>' +
      '<div class="page-sub">종목 이야기와 잡담. 로그인한 유저의 글이 모든 플레이어에게 보입니다.</div></div>' +
      '<div class="page-actions"><button class="btn btn-sm" data-act="posts-refresh">새로고침</button></div></div>' +
      '<div class="panel"><div class="panel-hd"><div class="panel-title">한 줄 남기기</div><div class="panel-meta">' + (app().loggedIn ? h(app().nickname || '') : '게스트 · 읽기만 가능') + '</div></div>' +
      '<div class="panel-body"><div class="post-form">' +
      '<textarea id="post-text" placeholder="' + (app().loggedIn ? '오늘의 시장 이야기를 남겨보세요 (최대 800자)' : '글을 쓰려면 로그인하세요') + '" ' + (app().loggedIn ? '' : 'disabled') + '></textarea>' +
      '<div class="post-foot"><select id="post-ticker" style="height:30px;background:#0B0E13;border:1px solid var(--line);padding:0 7px;font-size:11px">' + opts + '</select>' +
      '<button class="btn btn-sm btn-primary" data-act="post-submit" ' + (app().loggedIn ? '' : 'disabled') + '>등록</button></div>' +
      '</div></div></div>' +
      '<div class="panel"><div class="panel-hd"><div class="panel-title">도시의 목소리</div><div class="panel-meta">' + (app().posts || []).length + '개</div></div>' +
      '<div class="panel-body tight" id="post-list">' + postsHtml() + '</div></div>';
  }

  /* ------------------------------------------------------------ desk */
  function renderDesk() {
    var t = G.totals();
    var achs = D.ACHIEVEMENTS.map(function (a) {
      var on = G.state.achievements.indexOf(a.id) !== -1;
      return '<div class="ach ' + (on ? 'on' : '') + '"><div class="n">' + (on ? '● ' : '○ ') + h(a.name) + '</div><div class="d">' + h(a.desc) + '</div></div>';
    }).join('');
    var parts = [
      { k: '현금', v: t.cash, c: '#CBA55A' },
      { k: '주식', v: t.stocks, c: '#E0574B' },
      { k: '부동산', v: t.properties, c: '#5FB08A' },
      { k: '예금', v: t.deposits, c: '#3F7BE8' },
      { k: '기업', v: t.company, c: '#8FA6C8' }
    ];
    if (t.bets > 0) parts.splice(1, 0, { k: '위탁 중', v: t.bets, c: '#CBA55A' });
    var totalPart = parts.reduce(function (a, p) { return a + p.v; }, 0) || 1;
    var bars = parts.map(function (p) {
      return '<div style="margin-bottom:8px"><div style="display:flex;justify-content:space-between;font-size:10px;margin-bottom:3px">' +
        '<span class="muted">' + p.k + '</span><span>' + C.fmtCompact(p.v) + ' · ' + (p.v / totalPart * 100).toFixed(1) + '%</span></div>' +
        '<div class="progress"><i style="width:' + Math.max(0.6, p.v / totalPart * 100) + '%;background:' + p.c + '"></i></div></div>';
    }).join('');

    var acct = app().loggedIn
      ? '<div class="kv"><span class="k">계정</span><span class="v">' + h(app().email || '') + '</span></div>' +
        '<div class="kv"><span class="k">닉네임</span><span class="v">' + h(app().nickname || '') + '</span></div>' +
        '<div class="kv"><span class="k">저장</span><span class="v up">서버 자동 저장</span></div>' +
        '<button class="btn btn-sm btn-block" style="margin-top:8px" data-act="logout">로그아웃</button>'
      : '<div class="note">게스트 기록은 이 브라우저에만 저장됩니다. 로그인하면 서버에 저장되고 랭킹·게시판에 참여할 수 있습니다.</div>' +
        '<button class="btn btn-sm btn-primary btn-block" style="margin-top:8px" data-act="open-auth">로그인 / 회원가입</button>';

    return '<div class="page-head"><div><div class="page-eyebrow">ACCOUNT / 11</div><h1 class="page-title">내 정보</h1>' +
      '<div class="page-sub">' + h(G.state.player.name) + ' · ' + C.rankTitle(t.net) + ' · Lv.' + G.level() + ' · D+' + G.state.clock.day + '일차</div></div>' +
      '<div class="page-actions"><button class="btn btn-sm" data-act="export">기록 복사</button><button class="btn btn-sm" data-act="reset">초기화</button></div></div>' +
      '<div class="grid grid-2"><div class="panel"><div class="panel-hd"><div class="panel-title">자산 구성</div><div class="panel-meta">순자산 ' + C.fmtWon(t.net) + '</div></div>' +
      '<div class="panel-body">' + bars + '<div class="hr"></div>' +
      '<div class="kv"><span class="k">총자산</span><span class="v">' + C.fmtWon(t.assets) + '</span></div>' +
      '<div class="kv"><span class="k">부채</span><span class="v ' + (t.debt ? 'down' : '') + '">' + C.fmtWon(t.debt) + '</span></div>' +
      '<div class="kv"><span class="k">수익률</span><span class="v ' + C.dirClass(t.pnl) + '">' + C.fmtPct(t.pnlPct) + '</span></div></div></div>' +
      '<div class="panel"><div class="panel-hd"><div class="panel-title">계정</div><div class="panel-meta">' + (app().loggedIn ? 'SYNCED' : 'GUEST') + '</div></div>' +
      '<div class="panel-body">' + acct + '<div class="hr"></div>' +
      '<div class="kv"><span class="k">거래 횟수</span><span class="v">' + G.state.stats.trades + '회</span></div>' +
      '<div class="kv"><span class="k">실현 손익</span><span class="v ' + C.dirClass(G.state.stats.realized) + '">' + (G.state.stats.realized >= 0 ? '+' : '') + C.fmtWon(G.state.stats.realized) + '</span></div>' +
      '<div class="kv"><span class="k">배당 수령</span><span class="v up">' + C.fmtWon(G.state.stats.dividends) + '</span></div>' +
      '<div class="kv"><span class="k">최고 자산</span><span class="v">' + C.fmtWon(G.state.stats.peak) + '</span></div>' +
      '<div class="kv"><span class="k">신용도</span><span class="v">' + G.state.player.credit + ' / 100</span></div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><button class="btn btn-sm" data-act="toggle-sound">사운드 ' + (soundOn ? '켜짐' : '꺼짐') + '</button>' +
      '<button class="btn btn-sm" data-act="open-help">게임 규칙</button></div></div></div></div>' +
      '<div class="panel"><div class="panel-hd"><div class="panel-title">업적</div><div class="panel-meta">' + G.state.achievements.length + ' / ' + D.ACHIEVEMENTS.length + '</div></div>' +
      '<div class="panel-body"><div class="ach-grid">' + achs + '</div></div></div>' +
      '<div class="panel"><div class="panel-hd"><div class="panel-title">게임 정보</div><div class="panel-meta">v' + C.BRAND.version + '</div></div>' +
      '<div class="panel-body"><div class="note">' + C.BRAND.name + ' — ' + C.BRAND.tagline + ' · ' + C.BRAND.studio + '<br>' +
      '게스트 기록은 브라우저에, 로그인 기록은 Supabase 서버에 저장됩니다. 시세·공시·랭킹·게시판은 모든 유저가 공유합니다.<br>' +
      '본 게임의 종목·기업·인물은 모두 가상이며 실제 투자 정보가 아닙니다.</div></div></div>';
  }

  /* ------------------------------------------------------------ side */
  function renderSide() {
    var side = $('side');
    if (!side) return;
    var posts = (app().posts || []).slice(0, 3);
    side.innerHTML = '' +
      '<div class="panel" style="margin:0"><div class="panel-hd"><div class="panel-title">시장 온도</div><div class="panel-meta" id="side-clock">' + curClockText() + '</div></div>' +
      '<div class="panel-body" id="side-temp"></div></div>' +
      '<div class="panel"><div class="panel-hd"><div class="panel-title">오늘의 지면</div><div class="panel-meta">제 ' + (432 + G.state.clock.day) + '호</div></div>' +
      '<div class="panel-body"><div class="note" style="color:var(--brass);font-size:8.5px;letter-spacing:.14em">MERCATI DAILY</div>' +
      '<div style="font-size:12.5px;font-weight:700;margin-top:3px;line-height:1.4">' + (G.state.news[0] ? h(G.state.news[0].title) : '헤드라인 준비 중') + '</div>' +
      '<button class="btn btn-sm btn-block" style="margin-top:8px" data-act="tab" data-tab="daily">지면 보기</button></div></div>' +
      '<div class="panel"><div class="panel-hd"><div class="panel-title">도시의 목소리</div><div class="panel-meta">' + (app().posts || []).length + '개</div></div>' +
      '<div class="panel-body tight">' + (posts.length ? posts.map(function (p) {
        return '<div class="post" style="padding:8px 11px"><div class="post-hd"><span class="post-author">' + h(p.author) + '</span>' + (p.ticker ? '<span class="tag filing">' + h(p.ticker) + '</span>' : '') + '</div>' +
          '<div class="post-body" style="font-size:10.5px">' + h(p.content.length > 90 ? p.content.slice(0, 90) + '…' : p.content) + '</div></div>';
      }).join('') : '<div class="note" style="padding:11px">아직 글이 없습니다.</div>') + '</div>' +
      '<div style="padding:8px 11px 10px;border-top:1px solid var(--line-soft)"><button class="btn btn-ghost btn-sm btn-block" data-act="tab" data-tab="board">전체 보기</button></div></div>' +
      renderAd('side', { variant: 'side' }) +
      '<div class="panel"><div class="panel-hd"><div class="panel-title">오늘의 팁</div><div class="panel-meta">TIP</div></div>' +
      '<div class="panel-body"><div class="note">' + h(D.TIPS[G.state.clock.day % D.TIPS.length]) + '</div></div></div>';
    paintSide();
  }

  function paintSide() {
    var temp = $('side-temp');
    if (!temp) return;
    var up = 0, down = 0;
    D.STOCKS.forEach(function (d) {
      var p = pctOf(G.state.market.stocks[d.id]);
      if (p > 0) up++; else if (p < 0) down++;
    });
    var total = up + down || 1;
    temp.innerHTML = '<div style="display:flex;justify-content:space-between;font-size:10.5px;margin-bottom:6px">' +
      '<span class="up">상승 ' + up + '</span><span class="down">하락 ' + down + '</span><span class="dim">보합 ' + (D.STOCKS.length - up - down) + '</span></div>' +
      '<div class="progress"><i style="width:' + (up / total * 100) + '%;background:var(--up)"></i></div>' +
      '<div class="kv" style="margin-top:7px"><span class="k">MCT200</span><span class="v ' + C.dirClass(indexPct()) + '">' + C.num(G.state.market.index.val) + ' · ' + C.fmtPct(indexPct()) + '</span></div>' +
      '<div class="kv"><span class="k">원·달러</span><span class="v">' + C.num(G.state.market.fx) + '원</span></div>' +
      '<div class="kv"><span class="k">공유 시장</span><span class="v">' + (app().loggedIn ? (app().marketStatus || '연결 중') : '읽기 전용') + '</span></div>';
    var c = $('side-clock');
    if (c) c.textContent = curClockText();
  }

  /* ------------------------------------------------------------ render dispatch */
  function renderTab() {
    var main = $('main');
    main.classList.remove('page-enter');
    void main.offsetWidth;
    main.classList.add('page-enter');
    switch (ui.tab) {
      case 'lobby': main.innerHTML = renderLobby(); drawNetChart(); break;
      case 'market': main.innerHTML = renderMarket(); paintSparks(); drawPriceChart(); bindChart(); bindOrderInput(); break;
      case 'analyst': main.innerHTML = renderAnalyst(); break;
      case 'pb': main.innerHTML = renderPB(); break;
      case 'daily': main.innerHTML = renderDaily(); break;
      case 'bank': main.innerHTML = renderBank(); break;
      case 'estate': main.innerHTML = renderEstate(); break;
      case 'company': main.innerHTML = renderCompany(); break;
      case 'rank': main.innerHTML = renderRank(); break;
      case 'board': main.innerHTML = renderBoard(); break;
      case 'desk': main.innerHTML = renderDesk(); break;
    }
    renderNav();
    renderSide();
    paintChrome();
    window.scrollTo(0, 0);
    syncStick();
  }

  function selectTab(tab) {
    if (ui.tab === tab) { renderTab(); return; }
    ui.tab = tab; ui.hover = null;
    SFX.click();
    renderTab();
  }

  function selectStock(id) {
    ui.stock = id; ui.hover = null; ui.tab = 'market';
    SFX.click(); renderTab();
  }

  function paint() {
    if (!G.state) return;
    paintChrome();
    paintTicker();
    if (ui.tab === 'lobby') paintLobby();
    else if (ui.tab === 'market') paintMarket();
    else if (ui.tab === 'analyst') paintAnalyst();
    paintSide();
  }

  /* ------------------------------------------------------------ actions */
  function bindOrderInput() {
    var input = $('ord-qty');
    if (!input) return;
    input.addEventListener('input', updateOrderCalc);
    updateOrderCalc();
  }

  function handleAction(act, data, el) {
    switch (act) {
      case 'tab': selectTab(data.tab); break;
      case 'pick-stock': selectStock(data.id); break;
      case 'mkt-filter': ui.mktFilter = data.v; SFX.click(); renderTab(); break;
      case 'range': ui.chartRange = data.v; ui.hover = null; SFX.click(); renderTab(); break;
      case 'side': ui.orderSide = data.v; SFX.click(); renderTab(); break;
      case 'qty': {
        var input = $('ord-qty');
        if (!input) return;
        var d = D.stock(ui.stock);
        var maxQ = 0;
        if (ui.orderSide === 'buy') maxQ = Math.floor(G.state.cash / (G.priceOf(d.id) * (1 + T.commission + (d.currency === 'USD' ? T.foreignFee : 0))));
        else maxQ = G.state.holdings[d.id] ? G.state.holdings[d.id].qty : 0;
        input.value = data.v === 'max' ? maxQ : data.v;
        updateOrderCalc();
        break;
      }
      case 'trade': {
        var qty = Math.floor(Number(($('ord-qty') || {}).value || 0));
        var r = data.side === 'buy' ? G.buy(ui.stock, qty) : G.sell(ui.stock, qty);
        if (!r.ok) {
          SFX.error();
          showToast(r.reason + (r.short ? ' · ' + C.fmtWon(r.short) + ' 부족' : ''), 'warn');
        } else {
          data.side === 'buy' ? SFX.buy() : SFX.sell();
          renderTab();
          if (root.App) root.App.requestSave();
        }
        break;
      }
      case 'midnight': confirmModal({ title: '자정 리셋을 실행할까요?', sub: '하루가 넘어가고 AP 24가 회복됩니다. 이자·급여·비서 리포트가 정산됩니다.', confirm: '리셋' },
        function () { G.midnightReset(); SFX.money(); renderTab(); if (root.App) root.App.requestSave(); });
        break;
      case 'open-ap': openApModal(); break;
      case 'open-slots': openSlotsModal(); break;
      case 'open-ad': openAdModal(); break;
      case 'claim-ad': {
        var res = G.adReward();
        closeModal();
        if (res.ok) { SFX.money(); showToast('추가 AP +' + T.adAp + ' 충전', 'money'); }
        else { SFX.error(); showToast(res.reason, 'warn'); }
        paintChrome(); if (root.App) root.App.requestSave();
        break;
      }
      case 'deposit': {
        var prod = data.product;
        var iel = qs('input[data-product="' + prod + '"]');
        var amt = Math.round(Number(iel ? iel.value : 0));
        var dRes = G.deposit(prod, amt);
        if (!dRes.ok) { SFX.error(); showToast(dRes.reason, 'warn'); }
        else { SFX.money(); renderTab(); if (root.App) root.App.requestSave(); }
        break;
      }
      case 'withdraw': {
        var w = G.withdraw(data.id);
        if (!w.ok) { SFX.error(); showToast(w.reason, 'warn'); }
        else { SFX.money(); renderTab(); if (root.App) root.App.requestSave(); }
        break;
      }
      case 'attendance': {
        var a = G.attendance();
        if (!a.ok) { SFX.error(); showToast(a.reason, 'warn'); }
        else { SFX.money(); renderTab(); if (root.App) root.App.requestSave(); }
        break;
      }
      case 'loan': {
        var la = Number(($('loan-amt') || {}).value || 0);
        var lr = G.takeLoan(la);
        if (!lr.ok) { SFX.error(); showToast(lr.reason, 'warn'); }
        else { SFX.money(); renderTab(); if (root.App) root.App.requestSave(); }
        break;
      }
      case 'repay': {
        var rr = G.repayLoan();
        if (!rr.ok) { SFX.error(); showToast(rr.reason, 'warn'); }
        else { SFX.money(); renderTab(); if (root.App) root.App.requestSave(); }
        break;
      }
      case 'study': {
        var sr = G.startStudy(data.id);
        if (!sr.ok) { SFX.error(); showToast(sr.reason, 'warn'); }
        else { SFX.click(); renderTab(); if (root.App) root.App.requestSave(); }
        break;
      }
      case 'buy-prop': {
        var pd = D.property(data.id);
        var st = G.studyOf(pd.id);
        confirmModal({
          title: pd.name + ' 매입',
          sub: pd.region + ' · ' + pd.type + ' · 일 임대료 ' + C.fmtWon(pd.dailyRent),
          detail: '<div class="kv"><span class="k">매입가</span><span class="v">' + C.fmtWon(pd.price) + '</span></div>' +
            '<div class="kv"><span class="k">학습</span><span class="v">' + st.done + ' / ' + pd.studyNeed + '</span></div>' +
            '<div class="kv"><span class="k">소모 AP</span><span class="v">2</span></div>',
          confirm: '매입'
        }, function () {
          var pr = G.buyProperty(data.id);
          if (!pr.ok) { SFX.error(); showToast(pr.reason, 'warn'); return; }
          SFX.money(); renderTab(); if (root.App) root.App.requestSave();
        });
        break;
      }
      case 'sell-prop': {
        var sd = D.property(data.id);
        confirmModal({ title: sd.name + ' 매도', sub: '중개 8%를 떼고 ' + C.fmtWon(sd.price * 0.92) + '이 입금됩니다.', confirm: '매도' },
          function () {
            var sres = G.sellProperty(data.id);
            if (!sres.ok) { SFX.error(); showToast(sres.reason, 'warn'); return; }
            SFX.money(); renderTab(); if (root.App) root.App.requestSave();
          });
        break;
      }
      case 'manage-prop': {
        var mr = G.toggleManage(data.id);
        if (!mr.ok) { SFX.error(); showToast(mr.reason, 'warn'); }
        else { SFX.click(); renderTab(); if (root.App) root.App.requestSave(); }
        break;
      }
      case 'company-start': {
        var c1 = G.companyStart();
        if (!c1.ok) { SFX.error(); showToast(c1.reason, 'warn'); } else { SFX.money(); renderTab(); if (root.App) root.App.requestSave(); }
        break;
      }
      case 'company-advance': {
        var c2 = G.companyAdvance();
        if (!c2.ok) { SFX.error(); showToast(c2.reason, 'warn'); } else { SFX.money(); renderTab(); if (root.App) root.App.requestSave(); }
        break;
      }
      case 'company-upgrade': {
        var c3 = G.companyUpgrade();
        if (!c3.ok) { SFX.error(); showToast(c3.reason, 'warn'); } else { SFX.money(); renderTab(); if (root.App) root.App.requestSave(); }
        break;
      }
      case 'tier-select': {
        var t = D.analyst(data.id);
        if (t && G.level() < t.minLv) { SFX.error(); showToast('Lv.' + t.minLv + '부터 이용할 수 있습니다.', 'warn'); return; }
        ui.tier = data.id;
        if (ui.anStake < t.minStake) ui.anStake = t.minStake;
        SFX.click(); renderTab();
        break;
      }
      case 'new-hint': ui.anHint = G.analystHint(ui.anStock); ui.anHint.stock = ui.anStock; SFX.click(); renderTab(); break;
      case 'an-stake': {
        var inp = $('an-stake');
        if (!inp) return;
        ui.anStake = data.v === 'max' ? Math.floor(G.state.cash) : Number(data.v);
        inp.value = ui.anStake;
        renderTab();
        break;
      }
      case 'an-start': {
        var stake = Math.round(Number(($('an-stake') || {}).value || 0));
        ui.anStake = stake || ui.anStake;
        var ares = G.analystInvest(ui.tier, ui.anStock, stake);
        if (!ares.ok) { SFX.error(); showToast(ares.reason, 'warn'); }
        else { SFX.money(); renderTab(); if (root.App) root.App.requestSave(); }
        break;
      }
      case 'pb-hire': {
        var pr2 = G.pbHire();
        if (!pr2.ok) { SFX.error(); showToast(pr2.reason, 'warn'); }
        else { SFX.money(); renderTab(); if (root.App) root.App.requestSave(); }
        break;
      }
      case 'pb-rule': {
        var trg = ($('pb-trigger') || {}).value;
        var pctv = Number(($('pb-pct') || {}).value || 30);
        var rl = G.pbSetRule(trg, pctv);
        if (!rl.ok) { SFX.error(); showToast(rl.reason, 'warn'); }
        else { SFX.click(); showToast('규칙을 저장했습니다 · ' + D.pbTrigger(trg).label + ' ' + pctv + '%', 'money'); renderTab(); if (root.App) root.App.requestSave(); }
        break;
      }
      case 'pb-toggle': {
        var pt = G.pbToggle();
        if (!pt.ok) { SFX.error(); showToast(pt.reason, 'warn'); }
        else { SFX.click(); showToast(pt.active ? '비서 가동' : '비서 대기', 'info'); renderTab(); if (root.App) root.App.requestSave(); }
        break;
      }
      case 'news-filter': ui.newsFilter = data.v; SFX.click(); renderTab(); break;
      case 'share-download': {
        Daily.download(G).then(function (cv) { openShareModal(cv); }).catch(function () { showToast('이미지를 만들지 못했습니다.', 'warn'); });
        break;
      }
      case 'share-preview': openShareModal(Daily.draw(G)); break;
      case 'share-close': closeModal(); break;
      case 'open-auth': openAuthModal(); break;
      case 'logout': {
        confirmModal({ title: '로그아웃할까요?', sub: '서버에 저장된 기록은 남아 있습니다. 다시 로그인하면 이어서 플레이합니다.', confirm: '로그아웃' },
          function () { if (root.App) root.App.signOut(); });
        break;
      }
      case 'rank-refresh': if (root.App) root.App.refreshRanking(true); showToast('랭킹을 새로 불러옵니다', 'info'); break;
      case 'posts-refresh': if (root.App) root.App.refreshPosts(true); break;
      case 'post-submit': {
        var txt = (($('post-text') || {}).value || '').trim();
        var tk = ($('post-ticker') || {}).value || null;
        if (!txt) { showToast('내용을 입력하세요', 'warn'); return; }
        if (root.App) root.App.submitPost(txt, tk);
        break;
      }
      case 'post-delete': {
        if (!root.App) return;
        root.App.deletePost(data.id);
        break;
      }
      case 'toggle-sound': {
        soundOn = !soundOn;
        try { localStorage.setItem('mercati.sound', soundOn ? '1' : '0'); } catch (e) {}
        paintChrome();
        if (ui.tab === 'desk') renderTab();
        if (soundOn) SFX.click();
        showToast('사운드 ' + (soundOn ? '켜짐' : '꺼짐'), 'info');
        break;
      }
      case 'open-help': openHelpModal(); break;
      case 'export': {
        if (navigator.clipboard) navigator.clipboard.writeText(JSON.stringify(G.state)).then(function () {
          showToast('저장 데이터를 클립보드에 복사했습니다', 'info');
        }, function () { showToast('복사에 실패했습니다', 'warn'); });
        break;
      }
      case 'reset': {
        confirmModal({ title: '게임을 초기화할까요?', sub: '모든 자산과 기록이 사라지고 1,000만 원으로 다시 시작합니다. 되돌릴 수 없습니다.', confirm: '초기화', danger: true },
          function () {
            if (root.App) root.App.resetGame();
          });
        break;
      }
      case 'confirm-yes': {
        var cb = pendingConfirm;
        closeModal();
        if (cb) cb();
        break;
      }
      case 'close-modal': closeModal(); break;
      case 'onboard-next': onboardNext(); break;
      case 'onboard-skip': onboardSkip(); break;
      case 'onboard-trade': {
        var b = G.buy('MNG', 10);
        if (b.ok) { SFX.buy(); ui.onboardStep = 3; renderOnboard(); }
        else { ui.onboardStep = 3; renderOnboard(); }
        if (root.App) root.App.requestSave();
        break;
      }
      case 'onboard-daily': {
        ui.onboardStep = 4;
        ui.tab = 'daily';
        renderTab();
        renderOnboard();
        break;
      }
      case 'onboard-done': {
        G.state.tutorial.done = true;
        G.state.tutorial.step = ui.onboardStep;
        closeOnboard();
        if (root.App) root.App.requestSave();
        showToast('첫 90초 완료 · 오늘 24번 더 움직일 수 있어요', 'achievement');
        break;
      }
    }
  }

  /* ------------------------------------------------------------ modals */
  function openApModal() {
    var ap = G.apTotal();
    var segs = '';
    for (var i = 0; i < T.apBase + G.state.ap.bonus; i++) {
      segs += '<i class="' + (i < ap ? (i >= T.apBase ? 'bonus' : 'on') : '') + '"></i>';
    }
    openModal('<h3>액션포인트</h3><p class="modal-sub">행동 1회에 AP 1(부동산 매입 2)이 소모됩니다. 기본 AP는 자정에 24로 회복되고 추가 AP는 사라지지 않습니다.</p>' +
      '<div style="display:flex;align-items:baseline;gap:7px;margin-top:12px"><span style="font-size:28px;font-weight:800">' + ap + '</span>' +
      '<span class="muted">/ ' + (T.apBase + G.state.ap.bonus) + ' AP</span><span class="chip" style="margin-left:auto">광고 ' + G.state.ap.adsToday + '/' + T.adPerDay + '</span></div>' +
      '<div class="ap-segments">' + segs + '</div>' +
      '<div class="kv" style="margin-top:12px"><span class="k">매매 AP</span><span class="v">Lv.' + T.freeTradeLv + '까지 0</span></div>' +
      '<div class="kv"><span class="k">예측 AP</span><span class="v">0 / 1 / 5 / 20 (티어)</span></div>' +
      '<div style="display:flex;gap:6px;margin-top:14px"><a class="btn btn-primary" style="flex:1" data-act="open-ad" href="#">광고 보고 +' + T.adAp + '</a>' +
      '<button class="btn" style="flex:1" data-act="midnight">자정 리셋</button></div>' +
      '<div class="note" style="margin-top:8px">광고 자리는 애드센스 슬롯입니다. 배포 시 실제 광고가 들어갑니다.</div>');
  }

  function openSlotsModal() {
    openModal('<h3>액션 슬롯</h3><p class="modal-sub">총 ' + T.slots + '칸. 비서 고용 시 1칸을 쓰고, 남은 칸에 예측·임대 관리가 들어갑니다.</p>' +
      '<div class="slot-row" style="margin-top:12px">' + slotsHtml() + '</div>' +
      '<div class="modal-actions"><button class="btn btn-primary" data-act="close-modal">확인</button></div>');
  }

  function openAdModal() {
    if (G.state.ap.adsToday >= T.adPerDay) {
      SFX.error();
      showToast('오늘 광고 충전을 모두 사용했습니다. 자정에 다시 채워집니다.', 'warn');
      return;
    }
    var left = T.adSeconds;
    openModal('<h3>광고 보고 AP 충전</h3><p class="modal-sub">' + T.adSeconds + '초 광고 시청 후 추가 AP +' + T.adAp + '. 하루 ' + T.adPerDay + '회까지.</p>' +
      '<div class="ad-visual"><b>VFORGE · 광고 영역</b><span>배포 시 이 자리에 애드센스 배너가 들어갑니다</span><span style="color:var(--dim)">광고 시뮬레이션</span></div>' +
      '<div class="progress"><i id="ad-bar" style="width:0%"></i></div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:5px" class="note"><span id="ad-cnt">' + left + '초</span><span>오늘 ' + G.state.ap.adsToday + ' / ' + T.adPerDay + '회</span></div>' +
      '<div class="modal-actions"><button class="btn" data-act="close-modal">닫기</button>' +
      '<button class="btn btn-primary" id="ad-claim" data-act="claim-ad" disabled>AP 받기</button></div>',
      { onOpen: function () {
        var iv = setInterval(function () {
          left -= 1;
          var bar = $('ad-bar'), cnt = $('ad-cnt'), btn = $('ad-claim');
          if (bar) bar.style.width = ((T.adSeconds - left) / T.adSeconds * 100) + '%';
          if (cnt) cnt.textContent = Math.max(0, left) + '초';
          if (left <= 0) {
            clearInterval(iv);
            if (cnt) cnt.textContent = '시청 완료';
            if (btn) btn.disabled = false;
          }
        }, 1000);
        var obs = new MutationObserver(function () {
          if (!document.getElementById('ad-claim')) { clearInterval(iv); obs.disconnect(); }
        });
        obs.observe($('modal-root'), { childList: true });
      } });
  }

  function openShareModal(cv) {
    var url = cv.toDataURL('image/png');
    root.__mercatiShareData = url;
    openModal('<h3>공유 카드</h3><p class="modal-sub">1080×1350 PNG · 메르카티 데일리 제 ' + (432 + G.state.clock.day) + '호</p>' +
      '<div class="share-preview" style="margin-top:10px"><img id="share-img" src="' + url + '" alt="MERCATI DAILY 공유 카드"></div>' +
      '<div class="modal-actions"><button class="btn" data-act="share-close">닫기</button>' +
      '<button class="btn btn-primary" data-act="share-download">다시 저장</button></div>', { cls: 'wide' });
  }

  function openAuthModal() {
    var A = app();
    if (A.loggedIn) {
      openModal('<h3>계정</h3><p class="modal-sub">' + h(A.nickname || '') + ' · ' + h(A.email || '') + '</p>' +
        '<div class="hr"></div><div class="kv"><span class="k">저장</span><span class="v up">서버 자동 저장 중</span></div>' +
        '<div class="kv"><span class="k">랭킹</span><span class="v">실제 유저와 함께 집계</span></div>' +
        '<div class="modal-actions"><button class="btn" data-act="close-modal">닫기</button>' +
        '<button class="btn btn-buy" data-act="logout">로그아웃</button></div>');
      return;
    }
    openModal('<h3>MERCATI 계정</h3><p class="modal-sub">로그인하면 기록이 서버에 저장되고 랭킹·게시판에 참여합니다. 게스트로도 계속 플레이할 수 있습니다.</p>' +
      '<div class="auth-tabs" style="margin-top:12px"><button data-act="auth-tab" data-v="login" class="' + (ui.authTab === 'login' ? 'on' : '') + '">로그인</button>' +
      '<button data-act="auth-tab" data-v="signup" class="' + (ui.authTab === 'signup' ? 'on' : '') + '">회원가입</button></div>' +
      '<form id="auth-form" autocomplete="on">' +
      '<div class="field"><label class="hint">이메일</label><input id="auth-email" type="email" required placeholder="you@example.com" autocomplete="email"></div>' +
      (ui.authTab === 'signup' ? '<div class="field"><label class="hint">닉네임 (2~16자)</label><input id="auth-nick" maxlength="16" required placeholder="도시에서 보일 이름" autocomplete="nickname"></div>' : '') +
      '<div class="field"><label class="hint">비밀번호 (6자 이상)</label><input id="auth-pw" type="password" required minlength="6" placeholder="••••••" autocomplete="' + (ui.authTab === 'signup' ? 'new-password' : 'current-password') + '"></div>' +
      '<div class="auth-msg" id="auth-msg"></div>' +
      '<button class="btn btn-primary btn-block" type="submit" id="auth-submit" style="margin-top:8px">' + (ui.authTab === 'signup' ? '가입하고 시작하기' : '로그인') + '</button>' +
      '</form>' +
      '<div class="auth-foot"><div class="note">게스트 기록은 이 브라우저에만 남습니다. 가입하면 지금 플레이 중인 기록을 그대로 이어받습니다.</div>' +
      '<button class="btn btn-sm btn-ghost" data-act="close-modal">게스트로 계속</button></div>');
  }

  function openHelpModal() {
    openModal('<h3>MERCATI 규칙</h3><p class="modal-sub">1,000만 원으로 시작합니다. 1게임시간 = 실제 ' + (T.tickMs / 1000) + '초, 하루 24시간.</p>' +
      '<div class="hr"></div>' +
      '<div class="kv"><span class="k">AP</span><span class="v">자정 24 회복 · 광고 +' + T.adAp + ' (하루 ' + T.adPerDay + '회)</span></div>' +
      '<div class="kv"><span class="k">매매 AP</span><span class="v">Lv.' + T.freeTradeLv + '까지 0, 이후 1</span></div>' +
      '<div class="kv"><span class="k">액션 슬롯</span><span class="v">' + T.slots + '칸 (비서 1칸 · 예측 3시간 · 임대 지속)</span></div>' +
      '<div class="kv"><span class="k">수수료</span><span class="v">0.15% + 매도세 0.18%</span></div>' +
      '<div class="kv"><span class="k">애널리스트</span><span class="v">4티어 AP 0/1/5/20 · 수수료 1/2/6/10%</span></div>' +
      '<div class="kv"><span class="k">AI 비서</span><span class="v">규칙 1개 자동매매 · 급여 ' + C.fmtWon(T.pbSalary) + '/일</span></div>' +
      '<div class="kv"><span class="k">부동산</span><span class="v">학습 ' + T.studyHours + '시간 × 필요 횟수 후 매입</span></div>' +
      '<div class="kv"><span class="k">상장폐지</span><span class="v">급락 ' + T.delistCrash + '회 누적 시 소각</span></div>' +
      '<div class="kv"><span class="k">대출</span><span class="v">' + T.loanTermDays + '게임일 만기 · 연체 시 자동 상환</span></div>' +
      '<div class="note" style="margin-top:10px">본 게임의 종목·기업·인물은 모두 가상이며 실제 투자 정보가 아닙니다. 광고 표기(AD)가 붙은 영역은 유료 광고입니다.</div>' +
      '<div class="modal-actions"><a class="btn" href="' + h(C.ADS.contact) + '" target="_blank" rel="noopener">광고 문의</a>' +
      '<button class="btn btn-primary" data-act="close-modal">알겠습니다</button></div>');
  }

  /* ------------------------------------------------------------ onboarding */
  var onboardTimer = null;
  function maybeOnboard() {
    if (G.state.tutorial && G.state.tutorial.done) return;
    ui.onboardStep = 0;
    renderOnboard();
  }
  function renderOnboard() {
    var r = $('onboard-root');
    if (!r) return;
    var step = ui.onboardStep;
    var steps = [
      { title: '자본의 도시에 오셨습니다', body: '계좌에 <b>1,000만 원</b>이 입금되었습니다. 오늘 하루 <b>24번</b> 행동할 수 있고, <b>슬롯 3칸</b>에 예측·임대·비서를 배치합니다.', btn: '다음' },
      { title: '위의 큰 숫자가 전부입니다', body: 'AP는 행동 횟수, SLOT은 동시 진행 칸수입니다. 지금은 <b>AP 24</b>가 보일 것입니다. 매매는 Lv.' + T.freeTradeLv + '까지 AP가 들지 않습니다.', btn: '다음' },
      { title: '첫 매수 — 달빛게임즈 10주', body: '리서치 봇이 공시 1건을 해석했습니다. <b>달빛게임즈 10주</b>를 지금 사보세요. 약 ' + C.fmtWon(7890 * 10) + '입니다. (AP 0)', btn: '10주 매수하기', act: 'onboard-trade' },
      { title: '3게임시간 뒤 결과를 확인하세요', body: '가격은 1게임시간(' + (T.tickMs / 1000) + '초)마다 갱신됩니다. 그 사이 <b>메르카티 데일리</b>에서 오늘의 유망주와 조심주를 볼 수 있습니다.', btn: '데일리 열기', act: 'onboard-daily' },
      { title: '이제 도시는 당신 것입니다', body: '오늘 <b>24번 더</b> 움직일 수 있습니다. AI 비서를 고용하면 규칙 하나로 자동매매가 시작됩니다.', btn: '시작하기', act: 'onboard-done' }
    ];
    var s = steps[Math.min(step, steps.length - 1)];
    r.innerHTML = '<div class="onboard-layer"><div class="onboard-card">' +
      '<div class="onboard-step">STEP ' + (Math.min(step, steps.length - 1) + 1) + ' / ' + steps.length + '</div>' +
      '<div class="onboard-title">' + s.title + '</div>' +
      '<div class="onboard-body">' + s.body + '</div>' +
      '<div class="onboard-dots">' + steps.map(function (_, i) { return '<i class="' + (i <= step ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
      '<div class="onboard-actions"><button class="btn btn-primary" data-act="' + (s.act || 'onboard-next') + '">' + s.btn + '</button>' +
      '<button class="onboard-skip" data-act="onboard-skip">건너뛰기</button></div></div></div>';
    var apCell = $('hud-ap-cell');
    if (apCell) {
      apCell.classList.toggle('pulse', step === 1);
    }
    if (onboardTimer) clearTimeout(onboardTimer);
    if (step === 1) {
      onboardTimer = setTimeout(function () { var c = $('hud-ap-cell'); if (c) c.classList.remove('pulse'); }, 4600);
    }
  }
  function onboardNext() {
    ui.onboardStep = Math.min(ui.onboardStep + 1, 4);
    if (ui.onboardStep === 4) {
      // 마지막 단계: 데일리로 이동
      ui.tab = 'daily';
      renderTab();
      renderOnboard();
      return;
    }
    if (ui.onboardStep === 3) { ui.tab = 'market'; renderTab(); }
    renderOnboard();
  }
  function onboardSkip() {
    G.state.tutorial.done = true;
    closeOnboard();
    if (root.App) root.App.requestSave();
    showToast('튜토리얼을 건너뛰었습니다 · 도움말은 상단 ? 버튼', 'info');
  }
  function closeOnboard() {
    var r = $('onboard-root');
    if (r) r.innerHTML = '';
    var c = $('hud-ap-cell');
    if (c) c.classList.remove('pulse');
    if (onboardTimer) { clearTimeout(onboardTimer); onboardTimer = null; }
  }

  /* ------------------------------------------------------------ stick */
  function syncStick() {
    var tb = qs('.topbar'), hud = qs('.hud');
    if (tb) document.documentElement.style.setProperty('--topbar-h', tb.offsetHeight + 'px');
    if (hud) document.documentElement.style.setProperty('--hud-h', hud.offsetHeight + 'px');
  }

  /* ------------------------------------------------------------ bind */
  function bind() {
    document.addEventListener('click', function (e) {
      var el = e.target.closest('[data-act]');
      if (!el) return;
      var act = el.getAttribute('data-act');
      if (el.tagName === 'A' && act !== 'open-ad') return;
      if (act === 'open-ad' && el.tagName === 'A') { e.preventDefault(); openAdModal(); return; }
      if (act === 'auth-tab') {
        e.preventDefault();
        ui.authTab = el.getAttribute('data-v');
        openAuthModal();
        return;
      }
      if (act === 'open-ad' && el.closest('.modal')) { e.preventDefault(); closeModal(); setTimeout(openAdModal, 60); return; }
      handleAction(act, el.dataset, el);
    });

    document.addEventListener('submit', function (e) {
      var f = e.target;
      if (!f || f.id !== 'auth-form') return;
      e.preventDefault();
      var email = (($('auth-email') || {}).value || '').trim();
      var pw = (($('auth-pw') || {}).value || '');
      var nick = (($('auth-nick') || {}).value || '').trim();
      var msg = $('auth-msg');
      var btn = $('auth-submit');
      if (ui.authTab === 'signup' && (nick.length < 2 || nick.length > 16)) {
        if (msg) msg.textContent = '닉네임은 2~16자로 입력해 주세요.';
        return;
      }
      if (msg) { msg.textContent = '처리 중…'; msg.className = 'auth-msg'; }
      if (btn) btn.disabled = true;
      var done = function (res) {
        if (btn) btn.disabled = false;
        if (!res.ok) {
          if (msg) { msg.textContent = res.message || '실패했습니다.'; msg.className = 'auth-msg'; }
          SFX.error();
          return;
        }
        if (msg) { msg.textContent = '완료'; msg.className = 'auth-msg auth-ok'; }
        closeModal();
      };
      if (root.App) {
        if (ui.authTab === 'signup') root.App.signUp(email, pw, nick, done);
        else root.App.signIn(email, pw, done);
      }
    });

    document.addEventListener('change', function (e) {
      var el = e.target;
      if (!el.getAttribute) return;
      if (el.getAttribute('data-input') === 'an-stock') { ui.anStock = el.value; ui.anHint = null; renderTab(); }
    });

    document.addEventListener('input', function (e) {
      var el = e.target;
      if (!el.getAttribute) return;
      if (el.id === 'ord-qty') updateOrderCalc();
      if (el.id === 'an-stake') ui.anStake = Number(el.value) || 0;
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeModal(); }
      var tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
      if (ui.tab !== 'market') return;
      var k = e.key.toLowerCase();
      if (k === 'b' || k === 's') {
        ui.orderSide = k === 'b' ? 'buy' : 'sell';
        renderTab();
        var q = $('ord-qty');
        if (q) q.focus();
      }
    });

    window.addEventListener('resize', function () {
      syncStick();
      if (ui.tab === 'lobby') drawNetChart();
      if (ui.tab === 'market') { paintSparks(); drawPriceChart(); }
    });
  }

  /* ------------------------------------------------------------ boot */
  function init() {
    bind();
    var adTop = $('ad-top');
    if (adTop) adTop.innerHTML = renderAd('top');
    G.on('tick', function () { paint(); });
    G.on('news', function (n) {
      if (n.tag === '속보') SFX.news();
      if (ui.tab === 'daily') { /* 지면은 다음 렌더에 반영 */ }
      if (ui.tab === 'lobby' || ui.tab === 'board') renderSide();
    });
    G.on('trade', function () { if (ui.tab === 'lobby' || ui.tab === 'daily') renderTab(); if (root.App) root.App.requestSave(); });
    G.on('toast', function (t) { showToast(t.text, t.kind); });
    G.on('day', function (day) {
      showToast('D+' + day + ' 시작 · AP 24 회복', 'info');
      if (['bank', 'desk', 'daily', 'pb'].indexOf(ui.tab) !== -1) renderTab();
    });
    G.on('analyst', function () { if (ui.tab === 'analyst') renderTab(); });
    G.on('delist', function () { if (ui.tab === 'market' || ui.tab === 'lobby') renderTab(); });
    G.on('study', function () { if (ui.tab === 'estate') renderTab(); });
    renderTab();
    paintTicker();
    paintChrome();
    syncStick();
    setTimeout(syncStick, 150);
    if (root.App) root.App.onReady();
  }

  root.UI = {
    init: init, renderTab: renderTab, selectTab: selectTab, paint: paint, ui: ui,
    showToast: showToast, openAuthModal: openAuthModal, closeModal: closeModal,
    setPosts: function () { if (ui.tab === 'board') renderTab(); else renderSide(); renderNav(); },
    refreshCurrent: function () { renderTab(); },
    maybeOnboard: maybeOnboard,
    dialog: function (html) { openModal(html); },
    openModal: openModal
  };
})(window);
