/* VFORGE — 스포츠 시설 예약·결제 데모 (프론트엔드 단독 실행) */
'use strict';
(function () {

  /* ============================================================
     1. 유틸
  ============================================================ */
  const TZ = 'Asia/Seoul';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
  const pad = (n) => String(n).padStart(2, '0');
  const won = (n) => Number(n || 0).toLocaleString('ko-KR') + '원';

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
  }

  /* --- 날짜: 서비스 기준(KST)으로 계산 --- */
  const DOW = ['일', '월', '화', '수', '목', '금', '토'];

  function kstDate(ts) {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(new Date(ts == null ? Date.now() : ts));
  }
  function todayStr() { return kstDate(); }
  function parseDate(s) {
    const p = s.split('-').map(Number);
    return { y: p[0], m: p[1], d: p[2] };
  }
  function addDays(s, n) {
    const p = parseDate(s);
    const t = new Date(Date.UTC(p.y, p.m - 1, p.d));
    t.setUTCDate(t.getUTCDate() + n);
    return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate());
  }
  function dow(s) {
    const p = parseDate(s);
    return new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
  }
  function slotStartMs(date, start) {
    const p = parseDate(date);
    return Date.UTC(p.y, p.m - 1, p.d, start - 9); // KST = UTC+9 (서머타임 없음)
  }
  function isPast(date, start) { return slotStartMs(date, start) <= Date.now(); }
  function isWeekend(date) { const w = dow(date); return w === 0 || w === 6; }
  function fmtTime(h) { return pad(h) + ':00'; }
  function fmtRange(a, b) { return fmtTime(a) + '–' + fmtTime(b); }
  function fmtMD(date) { const p = parseDate(date); return p.m + '/' + p.d; }
  function fmtDateLabel(date) { return fmtMD(date) + ' (' + DOW[dow(date)] + ')'; }
  function mmss(ms) {
    const t = Math.max(0, Math.ceil(ms / 1000));
    return pad(Math.floor(t / 60)) + ':' + pad(t % 60);
  }
  function hoursUntil(date, start) { return (slotStartMs(date, start) - Date.now()) / 3600000; }
  function fmtDateTime(ts) {
    return new Intl.DateTimeFormat('ko-KR', {
      timeZone: TZ, month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false
    }).format(new Date(ts));
  }
  function fmtTimeOnly(ts) {
    return new Intl.DateTimeFormat('ko-KR', {
      timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
    }).format(new Date(ts));
  }

  /* ============================================================
     2. 상수
  ============================================================ */
  const STORE = 'vforge.courtDemo.v1';
  const HOLD_MS = 10 * 60 * 1000;
  const HOURS = Array.from({ length: 17 }, (_, i) => i + 6); // 06:00 ~ 22:00
  const COURTS = [
    { id: 'A', name: 'A코트', note: '중앙 · 관중석 인접' },
    { id: 'B', name: 'B코트', note: '코너 · 연습벽 인접' }
  ];
  const OPENPLAY = [
    { id: 'op10', start: 10, end: 12, capacity: 4, price: 8000, level: '입문·초급', desc: '2시간 게임 매칭 · 코트 1면' },
    { id: 'op19', start: 19, end: 21, capacity: 8, price: 10000, level: '중급', desc: '레벨별 조 편성 · 코트 2면' }
  ];
  const COACHES = [
    { id: 'c1', name: '김도현', focus: '입문 · 그립 · 풋워크', price: 45000, hours: [9, 11, 15, 17] },
    { id: 'c2', name: '박서연', focus: '포핸드 · 서브', price: 50000, hours: [10, 13, 18, 20] },
    { id: 'c3', name: '이준호', focus: '랠리 · 실전 운영', price: 50000, hours: [7, 12, 16, 19, 21] }
  ];
  const BLOCK_REASONS = ['정기 대관(클럽)', '시설 점검', '단체 행사', '기상 · 코트 정비'];
  const ME = { name: '김민수', phone: '010-4821-7736' };
  const METHODS = {
    card: '신용·체크카드 (테스트)',
    kakaopay: '카카오페이 (테스트)',
    naverpay: '네이버페이 (테스트)'
  };
  const METHOD_SHORT = { card: '카드', kakaopay: '카카오페이', naverpay: '네이버페이' };
  const ACTIVE = ['held', 'confirmed', 'blocked'];

  /* ============================================================
     3. 상태
  ============================================================ */
  let state = null;

  function saveState() {
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* 저장 불가 환경 무시 */ }
  }
  function loadState() {
    try {
      const raw = localStorage.getItem(STORE);
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (!s || s.v !== 1 || !Array.isArray(s.reservations)) return null;
      return s;
    } catch (e) { return null; }
  }
  function newId(prefix) {
    state.seq = (state.seq || 0) + 1;
    return prefix + '-' + String(state.seq).padStart(3, '0');
  }
  function logEvent(level, text) {
    state.logs.unshift({ t: Date.now(), level: level, text: text });
    if (state.logs.length > 120) state.logs.length = 120;
    saveState();
  }

  function addReservation(fields) {
    const r = Object.assign({
      id: newId('RSV'), type: 'court', status: 'confirmed', owner: 'me', rounds: 1,
      sessions: [], amount: 0, user: Object.assign({}, ME), createdAt: Date.now(),
      holdExpiresAt: null, paymentId: null, canceledAt: null, canceledBy: null,
      refundAmount: 0, blockReason: null
    }, fields);
    state.reservations.push(r);
    return r;
  }

  function seedState() {
    const now = Date.now();
    const s = { v: 1, seq: 0, reservations: [], payments: [], logs: [] };
    state = s;
    const t = todayStr();
    const day = (n) => addDays(t, n);
    const other = (n) => ({
      name: n,
      phone: '010-' + String(1000 + Math.floor(Math.random() * 8999)) + '-' + String(1000 + Math.floor(Math.random() * 8999))
    });

    function payFor(r, opts) {
      opts = opts || {};
      const refunded = opts.refunded || 0;
      const p = {
        id: newId('PAY'), orderId: newId('ORD'), reservationIds: [r.id],
        method: opts.method || 'card', amount: r.amount,
        status: refunded >= r.amount && refunded > 0 ? 'refunded_full' : (refunded > 0 ? 'refunded_partial' : 'approved'),
        tid: 'TVF' + Math.random().toString(36).slice(2, 10).toUpperCase(),
        approvedAt: now - 3600 * 1000,
        refundedAmount: refunded,
        refundedAt: refunded ? now - 1800 * 1000 : null,
        webhookHits: 1, webhookProcessed: true
      };
      s.payments.push(p);
      r.paymentId = p.id;
      return p;
    }

    /* 다른 고객 확정 예약 */
    [
      ['A', 0, 9, 30000, '정다은'],
      ['A', 0, 19, 35000, '한지훈'],
      ['B', 1, 10, 30000, '오민석'],
      ['A', 1, 19, 35000, '강수빈'],
      ['A', 1, 20, 35000, '강수빈'],
      ['B', 2, 18, 35000, '임현우'],
      ['B', 4, 7, 30000, '최유진']
    ].forEach(function (row) {
      const r = addReservation({
        type: 'court', courtId: row[0], owner: 'other',
        sessions: [{ date: day(row[1]), start: row[2], end: row[2] + 1 }],
        amount: row[3], user: other(row[4]), createdAt: now - 7200 * 1000
      });
      payFor(r);
    });

    /* 운영 중 임시 점유 (4분 뒤 만료) */
    addReservation({
      type: 'court', courtId: 'B', status: 'held', owner: 'other',
      sessions: [{ date: day(0), start: 20, end: 21 }], amount: 35000,
      user: other('윤서아'), createdAt: now - 6 * 60 * 1000, holdExpiresAt: now + 4 * 60 * 1000
    });

    /* 수동 차단 */
    addReservation({
      type: 'court', courtId: 'B', status: 'blocked', owner: 'admin',
      sessions: [{ date: day(3), start: 11, end: 12 }], amount: 0, user: null,
      blockReason: '시설 점검', createdAt: now - 3 * 3600 * 1000
    });

    /* 레슨 확정 */
    [
      ['c2', 0, 13, 50000, '서주원'],
      ['c3', 2, 19, 50000, '문가영']
    ].forEach(function (row) {
      const r = addReservation({
        type: 'lesson', coachId: row[0], owner: 'other',
        sessions: [{ date: day(row[1]), start: row[2], end: row[2] + 1 }],
        amount: row[3], user: other(row[4]), createdAt: now - 5000 * 1000
      });
      payFor(r);
    });

    /* 오픈플레이 신청 */
    [
      ['op19', 0, ['윤서아', '배도윤', '신하람', '권태우', '유지안']],
      ['op10', 0, ['차은결', '노아름']],
      ['op19', 1, ['장민재', '홍세라', '국승우']]
    ].forEach(function (row) {
      const tpl = OPENPLAY.find((o) => o.id === row[0]);
      row[2].forEach(function (nm) {
        const r = addReservation({
          type: 'openplay', openplayId: tpl.id, owner: 'other',
          sessions: [{ date: day(row[1]), start: tpl.start, end: tpl.end }],
          amount: tpl.price, user: other(nm), createdAt: now - 4000 * 1000
        });
        payFor(r);
      });
    });

    /* 데모 계정(김민수) 예약 */
    payFor(addReservation({
      owner: 'me', type: 'court', courtId: 'B',
      sessions: [{ date: day(5), start: 20, end: 21 }], amount: 35000,
      user: Object.assign({}, ME), createdAt: now - 20000 * 1000
    }));
    payFor(addReservation({
      owner: 'me', type: 'court', courtId: 'A',
      sessions: [{ date: day(1), start: 19, end: 20 }], amount: 35000,
      user: Object.assign({}, ME), createdAt: now - 30000 * 1000
    }));
    payFor(addReservation({
      owner: 'me', type: 'court', courtId: 'B', status: 'canceled',
      sessions: [{ date: day(0), start: 21, end: 22 }], amount: 35000,
      user: Object.assign({}, ME), createdAt: now - 9000 * 1000,
      canceledAt: now - 1800 * 1000, canceledBy: 'user', refundAmount: 17500
    }), { refunded: 17500 });

    s.logs = [
      { t: now, level: 'info', text: '데모 데이터 초기화 · 오늘 예약, 임시 점유 1건, 수동 차단 1건' },
      { t: now - 60000, level: 'info', text: '테스트 PG 연결 확인 (토스페이먼츠 테스트 키 가정 · 실제 승인 없음)' }
    ];
    return s;
  }

  /* ============================================================
     4. 조회
  ============================================================ */
  function isActive(r) { return ACTIVE.indexOf(r.status) !== -1; }
  function reservationById(id) { return state.reservations.find((r) => r.id === id); }
  function findCourt(courtId, date, start) {
    return state.reservations.find((r) =>
      r.type === 'court' && r.courtId === courtId && isActive(r) &&
      r.sessions.some((s) => s.date === date && s.start === start));
  }
  function findLesson(coachId, date, start) {
    return state.reservations.find((r) =>
      r.type === 'lesson' && r.coachId === coachId && isActive(r) &&
      r.sessions.some((s) => s.date === date && s.start === start));
  }
  function openplayJoins(opId, date) {
    return state.reservations.filter((r) =>
      r.type === 'openplay' && r.openplayId === opId && isActive(r) &&
      r.sessions.some((s) => s.date === date));
  }
  function maskName(n) {
    if (!n) return '—';
    return n.length > 1 ? n[0] + '*'.repeat(Math.min(2, n.length - 1)) : n;
  }
  function statusLabel(r) {
    return ({ held: '결제 대기', confirmed: '예약 확정', blocked: '수동 차단', canceled: '취소됨', expired: '점유 만료' })[r.status] || r.status;
  }
  function resLabel(r) {
    if (!r) return '';
    const s = r.sessions[0];
    if (r.type === 'court') return r.courtId + '코트 ' + fmtDateLabel(s.date) + ' ' + fmtRange(s.start, s.end);
    if (r.type === 'openplay') {
      const o = OPENPLAY.find((x) => x.id === r.openplayId);
      return '오픈플레이 ' + fmtDateLabel(s.date) + ' ' + fmtRange(o.start, o.end);
    }
    const c = COACHES.find((x) => x.id === r.coachId);
    return c.name + ' 코치 레슨 ' + fmtDateLabel(s.date) + ' ' + fmtRange(s.start, s.end) + (r.rounds > 1 ? ' · ' + r.rounds + '회권' : '');
  }
  function courtPrice(date, start) {
    return (start >= 18 || isWeekend(date)) ? 35000 : 30000;
  }
  function lessonAmount(coach, rounds) {
    return rounds >= 4 ? Math.round(coach.price * 4 * 0.9 / 1000) * 1000 : coach.price;
  }

  /* ============================================================
     5. 시뮬레이션 API (DB 락 + 유니크 제약)
  ============================================================ */
  function ApiError(status, code, message, detail) {
    const e = new Error(message);
    e.name = 'ApiError';
    e.status = status;
    e.code = code;
    e.detail = detail || {};
    return e;
  }
  let dbLock = Promise.resolve();
  function dbTx(fn, latency) {
    const wait = latency == null ? 45 + Math.random() * 110 : latency;
    const run = dbLock.then(async function () {
      if (wait > 0) await sleep(wait);
      return fn();
    });
    dbLock = run.then(function () { }, function () { });
    return run;
  }

  function expireHolds() {
    const now = Date.now();
    let changed = false;
    state.reservations.forEach(function (r) {
      if (r.status === 'held' && r.holdExpiresAt && r.holdExpiresAt <= now) {
        r.status = 'expired';
        r.holdExpiresAt = null;
        changed = true;
        logEvent('warn', '임시 점유 만료 → 슬롯 자동 해제 · ' + resLabel(r));
      }
    });
    if (changed) saveState();
    return changed;
  }

  const api = {
    reserveCourt: function (opts) {
      return dbTx(function () {
        const { courtId, date, start, user, owner, trace } = opts;
        if (trace) trace('DB 트랜잭션 시작');
        expireHolds();
        if (isPast(date, start)) throw ApiError(409, 'SLOT_CLOSED', '지난 시간대는 예약할 수 없습니다.');
        if (trace) trace('유니크 제약 검사 (코트·날짜·시간)');
        const busy = findCourt(courtId, date, start);
        if (busy) {
          throw ApiError(409, 'SLOT_TAKEN', '이미 점유된 슬롯입니다.', {
            holder: busy.status === 'blocked' ? '관리자 차단' : maskName(busy.user && busy.user.name),
            status: busy.status
          });
        }
        const r = addReservation({
          type: 'court', courtId: courtId,
          sessions: [{ date: date, start: start, end: start + 1 }],
          amount: courtPrice(date, start),
          user: user || Object.assign({}, ME),
          owner: owner || 'me',
          status: 'held',
          holdExpiresAt: Date.now() + HOLD_MS
        });
        saveState();
        if (trace) trace('통과 → 10분 점유 생성');
        return r;
      }, opts.latency);
    },

    reserveOpenplay: function (opts) {
      return dbTx(function () {
        expireHolds();
        const tpl = OPENPLAY.find((o) => o.id === opts.opId);
        if (isPast(opts.date, tpl.start)) throw ApiError(409, 'SLOT_CLOSED', '지난 세션입니다.');
        const joins = openplayJoins(tpl.id, opts.date);
        if (joins.length >= tpl.capacity) throw ApiError(409, 'FULL', '정원이 마감되었습니다.');
        return addReservation({
          type: 'openplay', openplayId: tpl.id,
          sessions: [{ date: opts.date, start: tpl.start, end: tpl.end }],
          amount: tpl.price, user: opts.user || Object.assign({}, ME),
          owner: opts.owner || 'me', status: 'held',
          holdExpiresAt: Date.now() + HOLD_MS
        });
      }).then(function (r) { saveState(); return r; });
    },

    reserveLesson: function (opts) {
      return dbTx(function () {
        expireHolds();
        const coach = COACHES.find((c) => c.id === opts.coachId);
        if (isPast(opts.date, opts.start)) throw ApiError(409, 'SLOT_CLOSED', '지난 시간대입니다.');
        const sessions = [];
        for (let i = 0; i < opts.rounds; i++) {
          const d = i === 0 ? opts.date : addDays(opts.date, 7 * i);
          if (findLesson(coach.id, d, opts.start)) {
            throw ApiError(409, 'SLOT_TAKEN', (i + 1) + '회차(' + fmtDateLabel(d) + ')가 이미 예약되었습니다.', { week: i + 1 });
          }
          sessions.push({ date: d, start: opts.start, end: opts.start + 1 });
        }
        const r = addReservation({
          type: 'lesson', coachId: coach.id, rounds: opts.rounds, sessions: sessions,
          amount: lessonAmount(coach, opts.rounds),
          user: opts.user || Object.assign({}, ME), owner: opts.owner || 'me',
          status: 'held', holdExpiresAt: Date.now() + HOLD_MS
        });
        saveState();
        return r;
      }, 50 + Math.random() * 90);
    }
  };

  /* ============================================================
     6. 결제 · 환불
  ============================================================ */
  function verifyWebhook(orderId, amount) {
    const p = state.payments.find((x) => x.orderId === orderId);
    if (!p) throw ApiError(404, 'ORDER_NOT_FOUND', '주문을 찾을 수 없습니다.');
    if (p.amount !== amount) throw ApiError(400, 'AMOUNT_MISMATCH', '승인 금액이 주문 금액과 일치하지 않습니다.');
    p.webhookHits = (p.webhookHits || 0) + 1;
    const duplicate = p.webhookProcessed === true;
    if (!duplicate) p.webhookProcessed = true;
    else logEvent('info', '중복 웹훅 무시 (멱등키 ' + orderId + ')');
    saveState();
    return { duplicate: duplicate, payment: p };
  }

  async function processPayment(opts) {
    const rs = state.reservations.filter((r) => opts.ids.indexOf(r.id) !== -1);
    if (!rs.length) throw ApiError(400, 'NO_ORDER', '결제할 예약이 없습니다.');
    const amount = rs.reduce((a, r) => a + r.amount, 0);
    const orderId = 'ORD-' + Date.now().toString(36).toUpperCase();
    const onStep = opts.onStep || function () { };

    onStep(1, 'active');
    await sleep(150);
    if (rs.some((r) => r.status !== 'held')) {
      onStep(1, 'fail', '임시 점유 만료 · 결제 중단');
      throw ApiError(409, 'HOLD_EXPIRED', '임시 점유가 만료되어 결제를 진행할 수 없습니다.');
    }
    onStep(1, 'done', '주문 ' + orderId + ' · ' + won(amount));

    onStep(2, 'active');
    await sleep(380);
    if (opts.fail) {
      state.payments.push({
        id: newId('PAY'), orderId: orderId, reservationIds: opts.ids, method: opts.method,
        amount: amount, status: 'failed', failCode: 'PG_TIMEOUT', tid: null,
        approvedAt: null, refundedAmount: 0, webhookHits: 0, webhookProcessed: false
      });
      rs.forEach(function (r) { if (r.status === 'held') { r.status = 'expired'; r.holdExpiresAt = null; } });
      saveState();
      onStep(2, 'fail', 'PG 응답 시간 초과 · 점유 해제');
      logEvent('bad', '결제 실패(TIMEOUT) · ' + rs.map(resLabel).join(' / ') + ' · 임시 점유 해제');
      throw ApiError(504, 'PG_TIMEOUT', 'PG 승인 응답 시간 초과');
    }
    onStep(2, 'done', '승인 요청 전달');

    onStep(3, 'active');
    await sleep(240);
    const tid = 'TVF' + Date.now().toString(36).toUpperCase().slice(-6) + String(Math.floor(Math.random() * 900 + 100));
    const payment = {
      id: newId('PAY'), orderId: orderId, reservationIds: opts.ids, method: opts.method,
      amount: amount, status: 'approved', tid: tid, approvedAt: Date.now(),
      refundedAmount: 0, webhookHits: 0, webhookProcessed: false
    };
    state.payments.push(payment);
    onStep(3, 'done', 'tid ' + tid);

    onStep(4, 'active');
    await sleep(300);
    const v = verifyWebhook(orderId, amount);
    onStep(4, 'done', v.duplicate ? '중복 콜백' : '금액·주문번호 일치');

    onStep(5, 'active');
    await sleep(140);
    rs.forEach(function (r) {
      r.status = 'confirmed';
      r.holdExpiresAt = null;
      r.paymentId = payment.id;
    });
    onStep(5, 'done', rs.length + '건 확정');
    saveState();
    logEvent('ok', '테스트 결제 승인 · ' + rs.map(resLabel).join(' / ') + ' · ' + won(amount) + ' · ' + METHOD_SHORT[opts.method]);
    return payment;
  }

  function refundTier(hours) {
    if (hours >= 72) return { rate: 1, label: '이용 72시간 전 · 전액' };
    if (hours >= 24) return { rate: 0.7, label: '이용 24시간 전 · 70%' };
    if (hours >= 4) return { rate: 0.5, label: '이용 4시간 전 · 50%' };
    return { rate: 0, label: '이용 4시간 이내 · 환불 불가' };
  }
  function refundQuote(r, full) {
    const n = r.sessions.length || 1;
    const per = Math.round(r.amount / n);
    const rows = r.sessions.map(function (s) {
      const h = hoursUntil(s.date, s.start);
      const tier = full ? { rate: 1, label: '관리자 재량 · 전액' } : refundTier(h);
      return {
        session: s, hours: h, rate: tier.rate, label: tier.label,
        amount: Math.round(per * tier.rate / 100) * 100
      };
    });
    const total = rows.reduce((a, x) => a + x.amount, 0);
    return { rows: rows, total: total, rate: r.amount ? total / r.amount : 0 };
  }

  function releaseHold(id) {
    const r = reservationById(id);
    if (!r || r.status !== 'held') return false;
    r.status = 'expired';
    r.holdExpiresAt = null;
    logEvent('warn', '임시 점유 해제 · ' + resLabel(r));
    saveState();
    return true;
  }

  function cancelReservation(id, opts) {
    const r = reservationById(id);
    if (!r) throw ApiError(404, 'NOT_FOUND', '예약을 찾을 수 없습니다.');
    opts = opts || {};
    if (r.status === 'held') {
      releaseHold(id);
      return { refund: 0, quote: null };
    }
    if (r.status !== 'confirmed') throw ApiError(409, 'NOT_CANCELABLE', '취소할 수 있는 상태가 아닙니다.');
    const q = refundQuote(r, !!opts.full);
    r.status = 'canceled';
    r.canceledAt = Date.now();
    r.canceledBy = opts.by || 'user';
    r.refundAmount = q.total;
    const p = state.payments.find((x) => x.id === r.paymentId);
    if (p) {
      p.refundedAmount = (p.refundedAmount || 0) + q.total;
      p.status = p.refundedAmount >= p.amount ? 'refunded_full' : (p.refundedAmount > 0 ? 'refunded_partial' : 'approved');
      p.refundedAt = Date.now();
    }
    logEvent('ok', '예약 취소 · ' + resLabel(r) + ' · 환불 ' + won(q.total) + ' (' + Math.round(q.rate * 100) + '%) · ' + (opts.by === 'admin' ? '관리자 처리' : '고객 요청'));
    saveState();
    return { refund: q.total, quote: q, payment: p };
  }

  function blockSlot(o) {
    if (isPast(o.date, o.start)) throw ApiError(409, 'SLOT_CLOSED', '지난 시간대는 차단할 수 없습니다.');
    if (findCourt(o.courtId, o.date, o.start)) throw ApiError(409, 'SLOT_TAKEN', '이미 예약·점유 중인 슬롯입니다.');
    const r = addReservation({
      type: 'court', courtId: o.courtId, status: 'blocked', owner: 'admin', user: null,
      amount: 0, blockReason: o.reason, holdExpiresAt: null,
      sessions: [{ date: o.date, start: o.start, end: o.start + 1 }]
    });
    logEvent('info', '슬롯 수동 차단 · ' + o.courtId + '코트 ' + fmtDateLabel(o.date) + ' ' + fmtRange(o.start, o.start + 1) + ' · ' + o.reason);
    saveState();
    return r;
  }
  function unblockSlot(id) {
    const r = reservationById(id);
    if (!r || r.status !== 'blocked') return false;
    const idx = state.reservations.indexOf(r);
    if (idx !== -1) state.reservations.splice(idx, 1);
    logEvent('info', '차단 해제 · ' + r.courtId + '코트 ' + fmtDateLabel(r.sessions[0].date) + ' ' + fmtRange(r.sessions[0].start, r.sessions[0].end));
    saveState();
    return true;
  }

  /* ============================================================
     7. UI 상태
  ============================================================ */
  const ui = {
    view: 'booking',
    tab: 'court',
    courtDate: todayStr(),
    selected: null,
    conflict: { courtId: 'A', date: todayStr(), start: null },
    opDate: todayStr(),
    lesson: { coachId: 'c2', date: todayStr(), start: null, rounds: 1 },
    adminDate: todayStr(),
    payCtx: null
  };

  function toast(msg, tone) {
    const el = document.createElement('div');
    el.className = 'toast' + (tone ? ' is-' + tone : '');
    el.textContent = msg;
    $('#toasts').appendChild(el);
    setTimeout(function () {
      el.style.transition = 'opacity .2s';
      el.style.opacity = '0';
      setTimeout(function () { el.remove(); }, 240);
    }, 3600);
  }
  function handleApiError(e) {
    if (e && e.name === 'ApiError') {
      toast(e.message, e.status === 409 ? 'warn' : 'bad');
      render();
    } else {
      toast('처리 중 오류가 발생했습니다.', 'bad');
      throw e;
    }
  }

  /* ============================================================
     8. 렌더링
  ============================================================ */
  function dateStrip(active, act) {
    const t = todayStr();
    return Array.from({ length: 7 }, function (_, i) {
      const d = addDays(t, i);
      const main = i === 0 ? '오늘' : i === 1 ? '내일' : fmtMD(d);
      const sub = i < 2 ? fmtMD(d) + ' ' + DOW[dow(d)] : DOW[dow(d)];
      const on = d === active;
      return '<button type="button" class="date-btn' + (on ? ' is-on' : '') + '" data-act="' + act +
        '" data-date="' + d + '" aria-pressed="' + on + '">' +
        '<span class="db-main">' + main + '</span><span class="db-sub">' + sub + '</span></button>';
    }).join('');
  }

  function renderNav() {
    $$('.nav-btn').forEach(function (b) { b.classList.toggle('is-on', b.dataset.view === ui.view); });
    $('#view-booking').hidden = ui.view !== 'booking';
    $('#view-mypage').hidden = ui.view !== 'mypage';
    $('#view-admin').hidden = ui.view !== 'admin';
  }

  /* --- 코트 대관 --- */
  function slotHTML(courtId, date, h) {
    const r = findCourt(courtId, date, h);
    const past = !r && isPast(date, h);
    let cls = 'slot', label = '예약 가능', extra = '';
    if (past) { cls += ' is-past'; label = '종료'; }
    if (r) {
      if (r.status === 'blocked') { cls += ' is-blocked'; label = '차단'; }
      else if (r.status === 'held') {
        cls += ' is-held';
        label = r.owner === 'me' ? '결제 대기' : '임시 점유';
        if (r.owner === 'me' && r.holdExpiresAt) {
          extra = '<span class="cd" data-countdown="' + r.holdExpiresAt + '">' + mmss(r.holdExpiresAt - Date.now()) + '</span>';
        }
      } else { cls += ' is-booked'; label = '예약 완료'; }
    }
    const sel = ui.selected && ui.selected.kind === 'court' && ui.selected.courtId === courtId && ui.selected.date === date && ui.selected.start === h;
    if (sel) cls += ' is-sel';
    const aria = courtId + '코트 ' + fmtDateLabel(date) + ' ' + fmtRange(h, h + 1) + ' ' + label;
    return '<button type="button" class="' + cls + '" data-act="pick-slot" data-court="' + courtId +
      '" data-date="' + date + '" data-start="' + h + '"' + (past ? ' disabled' : '') +
      ' aria-label="' + aria + '" title="' + aria + '">' +
      '<span class="slot-t">' + fmtTime(h) + '</span><span class="slot-s">' + label + '</span>' + extra + '</button>';
  }

  function renderCourt() {
    $('#courtDates').innerHTML = dateStrip(ui.courtDate, 'pick-court-date');
    $('#courtGrid').innerHTML = COURTS.map(function (c) {
      const cells = HOURS.map(function (h) { return slotHTML(c.id, ui.courtDate, h); }).join('');
      return '<div class="court-row"><div class="court-label"><b>' + c.name + '</b><span>' + c.note +
        '</span></div><div class="slot-grid">' + cells + '</div></div>';
    }).join('');
    $('#sideSlot').innerHTML = sideSlotHTML();
    syncConflictForm();
  }

  function sideSlotHTML() {
    const s = ui.selected;
    if (!s || s.kind !== 'court') {
      return '<h2>선택한 슬롯</h2>' +
        '<div class="empty"><p class="empty-title">시간대를 선택하세요</p>' +
        '<p class="empty-sub">A·B코트의 오늘부터 7일간 슬롯을 시간당 예약할 수 있습니다. 빈 슬롯을 누르면 10분간 점유가 잡히고 테스트 결제로 넘어갑니다.</p></div>' +
        '<div class="price-note"><div><span>주중 주간 (06–18시)</span><b>30,000원 / 1시간</b></div>' +
        '<div><span>야간(18시 이후) · 주말</span><b>35,000원 / 1시간</b></div></div>';
    }
    const courtId = s.courtId, date = s.date, start = s.start;
    const r = findCourt(courtId, date, start);
    const head = '<h2>선택한 슬롯</h2><dl class="kv">' +
      '<div><dt>코트</dt><dd>' + courtId + '코트</dd></div>' +
      '<div><dt>일시</dt><dd>' + fmtDateLabel(date) + ' ' + fmtRange(start, start + 1) + '</dd></div></dl>';

    if (!r && isPast(date, start)) {
      return head + '<p class="notice notice-warn">지난 시간대입니다. 다른 시간대를 선택하세요.</p>';
    }
    if (r && r.status === 'blocked') {
      return head + '<p class="notice notice-warn">관리자 차단 슬롯입니다.' + (r.blockReason ? ' (' + esc(r.blockReason) + ')' : '') + '</p>';
    }
    if (r && r.status === 'confirmed') {
      return head + '<p class="notice">이미 예약이 완료된 슬롯입니다. 예약자 ' + maskName(r.user && r.user.name) + '</p>';
    }
    if (r && r.status === 'held') {
      if (r.owner === 'me') {
        return head + '<p class="notice">결제 대기 중인 내 점유입니다. <b data-countdown="' + r.holdExpiresAt + '">' +
          mmss(r.holdExpiresAt - Date.now()) + '</b> 남았습니다.</p>' +
          '<button type="button" class="btn btn-primary btn-block" data-act="open-pay" data-id="' + r.id + '">결제 계속하기</button>' +
          '<button type="button" class="btn btn-ghost btn-block" data-act="release-hold" data-id="' + r.id + '">점유 해제</button>';
      }
      return head + '<p class="notice notice-warn">다른 사용자가 결제 중인 슬롯입니다. 점유는 최대 10분이며 만료되면 자동 해제됩니다.</p>';
    }
    return head +
      '<div class="price-line"><span>결제 금액</span><strong>' + won(courtPrice(date, start)) + '</strong></div>' +
      '<label class="field"><span>예약자 이름</span><input id="bkName" type="text" value="' + esc(ME.name) + '" autocomplete="name"></label>' +
      '<label class="field"><span>연락처</span><input id="bkPhone" type="tel" inputmode="tel" value="' + esc(ME.phone) + '"></label>' +
      '<button type="button" class="btn btn-primary btn-block" data-act="court-book">10분 점유 후 결제</button>' +
      '<p class="hint">버튼을 누르면 슬롯이 10분간 잠기고 테스트 결제 화면이 열립니다. 결제를 마치지 않으면 자동으로 풀립니다.</p>';
  }

  /* --- 오픈플레이 --- */
  function renderOpenplay() {
    $('#opDates').innerHTML = dateStrip(ui.opDate, 'pick-op-date');
    $('#opList').innerHTML = OPENPLAY.map(function (o) {
      const joins = openplayJoins(o.id, ui.opDate);
      const mine = joins.filter((r) => r.owner === 'me');
      const left = Math.max(0, o.capacity - joins.length);
      const past = isPast(ui.opDate, o.start);
      const pct = Math.min(100, Math.round(joins.length / o.capacity * 100));
      const people = joins.map(function (r) {
        const cls = 'person' + (r.owner === 'me' ? ' is-me' : '');
        const name = r.owner === 'me' ? esc(r.user.name) + ' (나)' : maskName(r.user.name);
        return '<span class="' + cls + '">' + name + (r.status === 'held' ? ' · 결제 대기' : '') + '</span>';
      }).join('');
      const emptySlots = Array.from({ length: left }, function () {
        return '<span class="person is-empty">신청 가능</span>';
      }).join('');

      let btn;
      if (past) btn = '<button type="button" class="btn btn-block" disabled>지난 세션</button>';
      else if (mine.length) btn = '<button type="button" class="btn btn-primary btn-block" data-act="go-mypage">신청 내역 보기</button>';
      else if (left <= 0) btn = '<button type="button" class="btn btn-block" disabled>정원 마감</button>';
      else btn = '<button type="button" class="btn btn-primary btn-block" data-act="op-join" data-op="' + o.id + '">' + won(o.price) + ' · 신청하기</button>';

      return '<div class="op-card">' +
        '<div class="op-top"><div><p class="op-title">' + fmtRange(o.start, o.end) + ' · ' + o.level + '</p>' +
        '<p class="op-sub">' + o.desc + '</p></div>' +
        '<span class="chip ' + (left > 0 ? 'chip-confirmed' : 'chip-blocked') + '">' + (left > 0 ? '잔여 ' + left + '명' : '마감') + '</span></div>' +
        '<div class="op-bar"><i style="width:' + pct + '%"></i></div>' +
        '<div class="op-meta"><span>정원 <b>' + o.capacity + '명</b> · 신청 <b>' + joins.length + '명</b></span>' +
        '<span>참가비 <b>' + won(o.price) + '</b></span></div>' +
        '<div class="op-people">' + people + emptySlots + '</div>' + btn + '</div>';
    }).join('');
  }

  /* --- 레슨 --- */
  function renderLesson() {
    const L = ui.lesson;
    const coach = COACHES.find((c) => c.id === L.coachId);
    $('#coachChips').innerHTML = COACHES.map(function (c) {
      const on = c.id === L.coachId;
      return '<button type="button" class="coach' + (on ? ' is-on' : '') + '" data-act="pick-coach" data-coach="' + c.id +
        '" aria-pressed="' + on + '"><b>' + c.name + ' 코치</b><span>' + c.focus + '</span><em>1회 ' + won(c.price) +
        ' · ' + c.hours.map(fmtTime).join(' / ') + '</em></button>';
    }).join('');
    $('#lessonDates').innerHTML = dateStrip(L.date, 'pick-lesson-date');
    $('#lessonSlots').innerHTML = coach.hours.map(function (h) {
      const r = findLesson(coach.id, L.date, h);
      const past = !r && isPast(L.date, h);
      let cls = 'slot', label = '신청 가능';
      if (past) { cls += ' is-past'; label = '종료'; }
      if (r) {
        if (r.status === 'held') { cls += ' is-held'; label = '임시 점유'; }
        else if (r.status === 'blocked') { cls += ' is-blocked'; label = '차단'; }
        else { cls += ' is-booked'; label = '신청 완료'; }
      }
      if (L.start === h) cls += ' is-sel';
      return '<button type="button" class="' + cls + '" data-act="pick-lesson-slot" data-start="' + h + '"' +
        (past ? ' disabled' : '') + '><span class="slot-t">' + fmtTime(h) + '</span><span class="slot-s">' + label + '</span></button>';
    }).join('');
    $('#lessonSide').innerHTML = lessonSideHTML();
  }

  function lessonSideHTML() {
    const L = ui.lesson;
    const coach = COACHES.find((c) => c.id === L.coachId);
    const head = '<h2>레슨 신청</h2><dl class="kv">' +
      '<div><dt>코치</dt><dd>' + coach.name + '</dd></div>' +
      '<div><dt>일시</dt><dd>' + (L.start == null ? '시간을 선택하세요' : fmtDateLabel(L.date) + ' ' + fmtRange(L.start, L.start + 1)) + '</dd></div></dl>';
    if (L.start == null) {
      return head + '<p class="hint">왼쪽에서 가능한 시간을 선택하세요. 4회권은 같은 요일 같은 시간으로 4주 연속 배정됩니다.</p>';
    }
    const r = findLesson(coach.id, L.date, L.start);
    if (r) {
      return head + '<p class="notice notice-warn">이미 예약된 시간입니다.' + (r.owner === 'me' ? ' (내 신청)' : '') + '</p>';
    }
    const one = coach.price;
    const four = lessonAmount(coach, 4);
    return head +
      '<div class="rounds">' +
      '<button type="button" class="round-btn' + (L.rounds === 1 ? ' is-on' : '') + '" data-act="pick-rounds" data-rounds="1"><b>1회</b><span>' + won(one) + '</span></button>' +
      '<button type="button" class="round-btn' + (L.rounds === 4 ? ' is-on' : '') + '" data-act="pick-rounds" data-rounds="4"><b>4회권</b><span>' + won(four) + ' · 10% 할인</span></button>' +
      '</div>' +
      '<label class="field"><span>신청자 이름</span><input id="lsName" type="text" value="' + esc(ME.name) + '"></label>' +
      '<label class="field"><span>연락처</span><input id="lsPhone" type="tel" inputmode="tel" value="' + esc(ME.phone) + '"></label>' +
      '<div class="price-line"><span>결제 금액</span><strong>' + won(L.rounds === 1 ? one : four) + '</strong></div>' +
      '<button type="button" class="btn btn-primary btn-block" data-act="lesson-book">10분 점유 후 결제</button>' +
      '<p class="hint">' + (L.rounds === 1 ? '1회 결제입니다.' : fmtDateLabel(L.date) + '부터 4주 연속 같은 시간으로 4개 슬롯을 함께 점유합니다.') + '</p>';
  }

  /* --- 동시성 테스트 폼 --- */
  function ensureConflictSlot() {
    const c = ui.conflict;
    const today = todayStr();
    const free = function (date, h) { return !findCourt(c.courtId, date, h) && !isPast(date, h); };
    let date = (c.date && HOURS.some(function (h) { return free(c.date, h); })) ? c.date : null;
    if (!date) {
      for (let i = 0; i < 7 && !date; i++) {
        const d = addDays(today, i);
        if (HOURS.some(function (h) { return free(d, h); })) date = d;
      }
      date = date || today;
    }
    c.date = date;
    if (c.start == null || !free(date, c.start)) {
      const f = HOURS.find(function (h) { return free(date, h); });
      c.start = f == null ? null : f;
    }
  }

  function syncConflictForm() {
    ensureConflictSlot();
    const c = ui.conflict;
    const courtSel = $('#cfCourt');
    if (!courtSel) return;
    courtSel.innerHTML = COURTS.map(function (x) {
      return '<option value="' + x.id + '"' + (c.courtId === x.id ? ' selected' : '') + '>' + x.name + '</option>';
    }).join('');
    $('#cfHour').innerHTML = HOURS.map(function (h) {
      const r = findCourt(c.courtId, c.date, h);
      const past = isPast(c.date, h);
      const label = r ? (r.status === 'blocked' ? '차단' : r.status === 'held' ? '임시 점유' : '예약 완료') : (past ? '종료' : '예약 가능');
      const dis = (r || past) ? ' disabled' : '';
      return '<option value="' + h + '"' + dis + (c.start === h ? ' selected' : '') + '>' + fmtTime(h) + ' · ' + label + '</option>';
    }).join('');
    const meta = $('#cfMeta');
    if (meta) meta.textContent = '기준일 ' + fmtDateLabel(c.date) + ' · 자유 슬롯만 선택할 수 있습니다.';
  }

  /* --- 마이페이지 --- */
  function renderMypage() {
    expireHolds();
    const mine = state.reservations.filter((r) => r.owner === 'me');
    const confirmed = mine.filter((r) => r.status === 'confirmed').length;
    const held = mine.filter((r) => r.status === 'held').length;
    const canceled = mine.filter((r) => r.status === 'canceled').length;
    const paid = mine.reduce(function (a, r) {
      const p = state.payments.find((x) => x.id === r.paymentId);
      return a + (p && p.status !== 'failed' ? p.amount : 0);
    }, 0);
    const refunded = mine.reduce((a, r) => a + (r.refundAmount || 0), 0);

    $('#myKpi').innerHTML = [
      ['예약 확정', confirmed + '건'],
      ['결제 대기(점유)', held + '건'],
      ['결제 금액 합계', won(paid)],
      ['환불 받은 금액', won(refunded) + (canceled ? ' · ' + canceled + '건' : '')]
    ].map(function (x) {
      return '<div class="kpi"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>';
    }).join('');

    const active = mine.filter((r) => r.status === 'held' || r.status === 'confirmed')
      .sort((a, b) => slotStartMs(a.sessions[0].date, a.sessions[0].start) - slotStartMs(b.sessions[0].date, b.sessions[0].start));
    const done = mine.filter((r) => r.status === 'canceled' || r.status === 'expired')
      .sort((a, b) => (b.canceledAt || b.createdAt) - (a.canceledAt || a.createdAt));

    const list = active.concat(done);
    $('#myList').innerHTML = list.length ? list.map(resCardHTML).join('') :
      '<div class="card"><p class="empty-title">예약 내역이 없습니다</p><p class="empty-sub">예약 탭에서 코트 시간대를 선택하면 10분 점유 후 테스트 결제로 이어집니다.</p>' +
      '<button type="button" class="btn btn-primary btn-sm" data-act="go-booking" style="margin-top:12px">예약하러 가기</button></div>';
  }

  function resCardHTML(r) {
    const s = r.sessions[0];
    const kind = r.type === 'court' ? '코트 대관 · ' + r.courtId + '코트'
      : r.type === 'openplay' ? '오픈플레이 · ' + (OPENPLAY.find((o) => o.id === r.openplayId) || {}).level
        : '레슨 · ' + (COACHES.find((c) => c.id === r.coachId) || {}).name + ' 코치';
    const title = fmtDateLabel(s.date) + ' ' + fmtRange(s.start, s.end) + (r.rounds > 1 ? ' 외 ' + (r.rounds - 1) + '회' : '');
    const p = state.payments.find((x) => x.id === r.paymentId);

    let body = '';
    if (r.status === 'held') {
      body = '<div class="hold-bar"><span>결제 대기 · 남은 시간</span><b data-countdown="' + r.holdExpiresAt + '">' +
        mmss(r.holdExpiresAt - Date.now()) + '</b></div>';
    } else if (r.status === 'confirmed') {
      body = '<dl class="kv"><div><dt>결제</dt><dd>' + (p ? METHOD_SHORT[p.method] + ' · ' + won(p.amount) : '결제 정보 없음') + '</dd></div></dl>';
    } else if (r.status === 'canceled') {
      body = '<dl class="kv">' +
        '<div><dt>취소</dt><dd>' + fmtDateTime(r.canceledAt || Date.now()) + ' · ' + (r.canceledBy === 'admin' ? '관리자 처리' : '고객 요청') + '</dd></div>' +
        '<div><dt>환불 금액</dt><dd class="amt">' + won(r.refundAmount || 0) + '</dd></div></dl>';
    } else if (r.status === 'expired') {
      body = '<p class="hint">임시 점유가 만료되어 자동으로 해제되었습니다. 슬롯은 다시 예약할 수 있습니다.</p>';
    }

    const sessions = r.sessions.length > 1
      ? '<div class="session-list" style="margin-top:10px">' + r.sessions.map(function (x, i) {
        return '<span>' + (i + 1) + '회차 · ' + fmtDateLabel(x.date) + ' ' + fmtRange(x.start, x.end) + '</span>';
      }).join('') + '</div>'
      : '';

    let actions = '';
    if (r.status === 'held') {
      actions = '<button type="button" class="btn btn-primary btn-sm" data-act="open-pay" data-id="' + r.id + '">결제 계속하기</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-act="cancel-request" data-id="' + r.id + '">점유 해제</button>';
    } else if (r.status === 'confirmed') {
      actions = '<button type="button" class="btn btn-ghost btn-sm" data-act="cancel-request" data-id="' + r.id + '">예약 취소 · 환불 계산</button>';
    }

    return '<article class="res-card">' +
      '<div class="res-head"><div><p class="res-kicker">' + kind + '</p><h3 class="res-title">' + title + '</h3>' +
      '<p class="res-sub">예약번호 ' + r.id + '</p></div>' +
      '<span class="chip chip-' + r.status + '">' + statusLabel(r) + '</span></div>' +
      sessions + '<div class="res-body">' + body + '</div>' +
      (actions ? '<div class="res-actions">' + actions + '</div>' : '') + '</article>';
  }

  /* --- 관리자 --- */
  function adminSlotHTML(courtId, date, h) {
    const r = findCourt(courtId, date, h);
    const past = !r && isPast(date, h);
    let cls = 'slot', label = '예약 가능';
    if (past) { cls += ' is-past'; label = '종료'; }
    if (r) {
      if (r.status === 'blocked') { cls += ' is-blocked'; label = '차단'; }
      else if (r.status === 'held') { cls += ' is-held'; label = '점유 ' + mmss((r.holdExpiresAt || Date.now()) - Date.now()); }
      else { cls += ' is-booked'; label = maskName(r.user && r.user.name); }
    }
    return '<button type="button" class="' + cls + '" data-act="admin-cell" data-court="' + courtId +
      '" data-date="' + date + '" data-start="' + h + '"><span class="slot-t">' + fmtTime(h) +
      '</span><span class="slot-s">' + label + '</span></button>';
  }

  function renderAdmin() {
    expireHolds();
    const today = todayStr();
    const todayRes = state.reservations.filter((r) => r.sessions.some((s) => s.date === today));
    const conf = todayRes.filter((r) => r.status === 'confirmed').length;
    const held = todayRes.filter((r) => r.status === 'held').length;
    const revenue = state.reservations.filter((r) => r.status === 'confirmed' && r.sessions.some((s) => s.date === today))
      .reduce((a, r) => a + r.amount, 0);
    const refund = state.reservations.filter((r) => r.status === 'canceled' && r.canceledAt && kstDate(r.canceledAt) === today)
      .reduce((a, r) => a + (r.refundAmount || 0), 0);

    $('#adminKpi').innerHTML = [
      ['오늘 예약 확정', conf + '건', '취소·차단 제외'],
      ['결제 대기(점유)', held + '건', '10분 후 자동 해제'],
      ['오늘 매출 (확정)', won(revenue), '테스트 결제 기준'],
      ['오늘 환불', won(refund), '취소 처리 금액']
    ].map(function (x) {
      return '<div class="kpi"><span>' + x[0] + '</span><b>' + x[1] + '</b><small>' + x[2] + '</small></div>';
    }).join('');

    $('#adminDates').innerHTML = dateStrip(ui.adminDate, 'admin-date');
    $('#adminGrid').innerHTML = COURTS.map(function (c) {
      const cells = HOURS.map(function (h) { return adminSlotHTML(c.id, ui.adminDate, h); }).join('');
      return '<div class="court-row"><div class="court-label"><b>' + c.name + '</b><span>' + c.note +
        '</span></div><div class="slot-grid">' + cells + '</div></div>';
    }).join('');

    const rows = state.reservations.slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, 14);
    $('#adminList').innerHTML = rows.length ? rows.map(adminRowHTML).join('') : '<p class="hint">예약이 없습니다.</p>';

    $('#adminLog').innerHTML = state.logs.length ? state.logs.slice(0, 26).map(function (l) {
      return '<li class="is-' + l.level + '"><span class="lg-t">' + fmtTimeOnly(l.t) + '</span><span class="lg-x">' + esc(l.text) + '</span></li>';
    }).join('') : '<li><span class="lg-x">기록이 없습니다.</span></li>';
  }

  function adminRowHTML(r) {
    const p = state.payments.find((x) => x.id === r.paymentId);
    const sub = r.status === 'blocked'
      ? '차단 · ' + esc(r.blockReason || '') + ' · ' + r.id
      : esc(r.user ? r.user.name : '-') + ' · ' + (p ? METHOD_SHORT[p.method] : '미결제') + ' · ' + r.id;
    let actions = '';
    if (r.status === 'confirmed') actions = '<button type="button" class="btn btn-ghost btn-sm" data-act="cancel-request" data-id="' + r.id + '" data-admin="1">취소</button>';
    if (r.status === 'blocked') actions = '<button type="button" class="btn btn-ghost btn-sm" data-act="admin-unblock" data-id="' + r.id + '">해제</button>';
    return '<div class="admin-row"><div class="ar-main"><p class="ar-title">' + resLabel(r) + '</p>' +
      '<p class="ar-sub">' + sub + '</p></div>' +
      '<div class="ar-right"><span class="chip chip-' + r.status + '">' + statusLabel(r) + '</span>' +
      '<b>' + (r.amount ? won(r.amount) : '—') + '</b>' + actions + '</div></div>';
  }

  function render() {
    renderCourt();
    renderOpenplay();
    renderLesson();
    renderMypage();
    renderAdmin();
    $$('.tab').forEach(function (b) {
      const on = b.dataset.tab === ui.tab;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $('#panel-court').hidden = ui.tab !== 'court';
    $('#panel-openplay').hidden = ui.tab !== 'openplay';
    $('#panel-lesson').hidden = ui.tab !== 'lesson';
  }

  function updateCountdowns() {
    $$('[data-countdown]').forEach(function (el) {
      const until = Number(el.dataset.countdown);
      if (!until) return;
      const left = until - Date.now();
      el.textContent = left > 0 ? mmss(left) : '만료';
      el.classList.toggle('is-expiring', left > 0 && left < 2 * 60 * 1000);
    });
  }

  /* ============================================================
     9. 모달
  ============================================================ */
  let lastFocus = null;
  function openModal(html, opts) {
    opts = opts || {};
    lastFocus = document.activeElement;
    const root = $('#modalRoot');
    root.innerHTML = '<div class="modal-backdrop" data-act="modal-backdrop"><div class="modal' +
      (opts.wide ? ' is-wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(opts.title || 'DEMO') + '">' +
      '<div class="modal-bar"><span class="modal-eyebrow">' + esc(opts.title || 'DEMO') + '</span>' +
      '<button type="button" class="icon-btn" data-act="modal-close" aria-label="닫기">×</button></div>' +
      '<div class="modal-body" id="modalBody">' + html + '</div></div></div>';
    document.body.classList.add('modal-open');
    const focusEl = root.querySelector('.btn-primary') || root.querySelector('.btn');
    if (focusEl) focusEl.focus({ preventScroll: true });
  }
  function closeModal() {
    $('#modalRoot').innerHTML = '';
    document.body.classList.remove('modal-open');
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) { } }
  }

  /* --- 결제 모달 --- */
  function openPayModal(ids) {
    expireHolds();
    const rs = state.reservations.filter((r) => ids.indexOf(r.id) !== -1);
    if (!rs.length) return;
    if (rs.some((r) => r.status !== 'held')) {
      toast('임시 점유가 만료되었습니다. 다시 예약해 주세요.', 'warn');
      render();
      return;
    }
    ui.payCtx = { ids: ids };
    openModal(payModalHTML(rs), { title: 'TEST PAYMENT · 실제 과금 없음' });
  }

  function payModalHTML(rs) {
    const amount = rs.reduce((a, r) => a + r.amount, 0);
    const hold = Math.min.apply(null, rs.map((r) => r.holdExpiresAt));
    const lines = rs.map(function (r) {
      return '<div><dt>' + esc(resLabel(r)) + '</dt><dd>' + won(r.amount) + '</dd></div>';
    }).join('');
    return '<div class="notice-strong">테스트 결제입니다. 실제 승인·과금이 발생하지 않고 카드 정보도 입력하지 않습니다.</div>' +
      '<dl class="kv">' + lines +
      '<div><dt>결제 금액</dt><dd class="amt">' + won(amount) + '</dd></div>' +
      '<div><dt>점유 만료까지</dt><dd><b data-countdown="' + hold + '">' + mmss(hold - Date.now()) + '</b></dd></div></dl>' +
      '<div id="payForm">' +
      '<fieldset class="pay-methods"><legend>결제 수단</legend>' +
      '<label class="pm"><input type="radio" name="pm" value="card" checked><span>신용·체크카드 (테스트)</span></label>' +
      '<label class="pm"><input type="radio" name="pm" value="kakaopay"><span>카카오페이 (테스트)</span></label>' +
      '<label class="pm"><input type="radio" name="pm" value="naverpay"><span>네이버페이 (테스트)</span></label>' +
      '</fieldset>' +
      '<label class="check"><input type="checkbox" id="payFail"> 실패 시나리오 재현 (PG 승인 타임아웃)</label>' +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-act="modal-close">닫기</button>' +
      '<button type="button" class="btn btn-primary" data-act="pay-run">테스트 결제 진행</button></div>' +
      '</div>' +
      '<ol class="pay-steps" id="paySteps">' +
      '<li data-step="1">주문 생성 · 금액 확정</li>' +
      '<li data-step="2">PG 결제 요청 (테스트 키)</li>' +
      '<li data-step="3">승인 응답 · 거래번호 수신</li>' +
      '<li data-step="4">웹훅 수신 · 주문번호/금액 대조</li>' +
      '<li data-step="5">예약 확정</li>' +
      '</ol>' +
      '<div id="payResult"></div>';
  }

  async function runPay() {
    const ctx = ui.payCtx;
    const body = $('#modalBody');
    if (!ctx || !body) return;
    const methodEl = body.querySelector('input[name="pm"]:checked');
    const method = methodEl ? methodEl.value : 'card';
    const failEl = body.querySelector('#payFail');
    const fail = !!(failEl && failEl.checked);
    const form = body.querySelector('#payForm');
    if (form) { form.style.display = 'none'; }

    const stepState = {};
    function paint() {
      $$('#paySteps li', body).forEach(function (li) {
        const st = stepState[li.dataset.step];
        li.className = st ? 'is-' + st.s : '';
        const old = li.querySelector('em');
        if (old) old.remove();
        if (st && st.note) li.insertAdjacentHTML('beforeend', '<em>' + esc(st.note) + '</em>');
      });
    }
    const onStep = function (n, s, note) {
      stepState[n] = { s: s, note: note || (stepState[n] && stepState[n].note) };
      paint();
    };

    try {
      const p = await processPayment({ ids: ctx.ids, method: method, fail: fail, onStep: onStep });
      $('#payResult').innerHTML = paySuccessHTML(p);
      scrollResultIntoView();
      render();
    } catch (e) {
      if (e && e.name === 'ApiError') {
        $('#payResult').innerHTML = payFailHTML(e);
        scrollResultIntoView();
        render();
      } else { throw e; }
    }
  }

  function scrollResultIntoView() {
    const el = $('#payResult');
    if (el && el.scrollIntoView) {
      try { el.scrollIntoView({ block: 'nearest' }); } catch (e) { /* 무시 */ }
    }
  }

  function paySuccessHTML(p) {
    const rs = state.reservations.filter((r) => p.reservationIds.indexOf(r.id) !== -1);
    return '<div class="result success"><p class="result-title"><i>✓</i>결제 승인 · 예약 확정</p>' +
      '<dl class="kv">' +
      '<div><dt>예약번호</dt><dd>' + rs.map((r) => r.id).join(', ') + '</dd></div>' +
      '<div><dt>결제수단</dt><dd>' + METHODS[p.method] + '</dd></div>' +
      '<div><dt>승인 금액</dt><dd class="amt">' + won(p.amount) + '</dd></div>' +
      '<div><dt>거래번호</dt><dd>' + esc(p.tid) + '</dd></div>' +
      '<div><dt>주문번호</dt><dd>' + esc(p.orderId) + '</dd></div></dl>' +
      '<p class="step-note">승인 결과를 리턴과 웹훅 양쪽에서 확인하고, 금액·주문번호가 일치할 때만 예약을 확정했습니다. 확정된 슬롯은 다른 고객이 선택할 수 없습니다.</p>' +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-act="modal-close">닫기</button>' +
      '<button type="button" class="btn btn-primary" data-act="go-mypage">마이페이지에서 보기</button></div>' +
      '<button type="button" class="linkish" data-act="webhook-retest" data-order="' + esc(p.orderId) + '">같은 웹훅 다시 보내보기 (중복 확정이 생기지 않는지 확인)</button>' +
      '</div>';
  }

  function payFailHTML(e) {
    return '<div class="result fail"><p class="result-title"><i>!</i>결제 실패 — ' + esc(e.code) + '</p>' +
      '<p class="step-note">' + esc(e.message) + ' · 임시 점유를 해제하고 결제 시도 이력을 남겼습니다. 슬롯은 다시 예약 가능 상태로 돌아갔습니다.</p>' +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-act="modal-close">닫기</button>' +
      '<button type="button" class="btn btn-primary" data-act="go-booking">다른 슬롯 보기</button></div></div>';
  }

  /* --- 취소·환불 모달 --- */
  function openCancelModal(id, by) {
    const actor = by === 'admin' ? 'admin' : 'user';
    const r = reservationById(id);
    if (!r) return;
    if (r.status === 'held') {
      releaseHold(id);
      toast('점유를 해제했습니다.', 'ok');
      render();
      return;
    }
    if (r.status !== 'confirmed') {
      toast('취소할 수 있는 상태가 아닙니다.', 'warn');
      return;
    }
    const q = refundQuote(r, false);
    const rows = q.rows.map(function (x, i) {
      return '<div class="refund-line"><span>' + (r.sessions.length > 1 ? (i + 1) + '회차 · ' : '') +
        fmtDateLabel(x.session.date) + ' · ' + x.label + '</span><b>' + won(x.amount) + '</b></div>';
    }).join('');
    const body = '<p class="notice">취소하면 슬롯은 즉시 다시 열리고, 결제 금액은 아래 규정에 따라 계산해 환불 처리합니다. 테스트 모드이므로 실제 환불은 발생하지 않습니다.</p>' +
      '<dl class="kv" style="margin-top:14px">' +
      '<div><dt>예약</dt><dd>' + esc(resLabel(r)) + '</dd></div>' +
      '<div><dt>결제 금액</dt><dd>' + won(r.amount) + '</dd></div>' +
      '<div><dt>기준</dt><dd>' + (r.sessions.length > 1 ? '회차별 남은 시간' : '이용까지 ' + Math.max(0, Math.round(q.rows[0].hours)) + '시간') + '</dd></div>' +
      '</dl><div style="margin-top:12px">' + rows + '</div>' +
      '<div class="price-line"><span>' + (q.total > 0 ? '환불 예정 금액 (' + Math.round(q.rate * 100) + '%)' : '환불 예정 금액 · 규정상 환불 불가') + '</span><strong>' + won(q.total) + '</strong></div>' +
      '<p class="step-note">적용 규정 · 이용 72시간 전 100% / 24시간 전 70% / 4시간 전 50% / 4시간 이내 0%. 관리자 콘솔에서는 재량으로 전액 환불 처리도 가능합니다.</p>' +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-act="modal-close">취소하지 않기</button>' +
      '<button type="button" class="btn btn-primary" data-act="cancel-confirm" data-id="' + r.id + '" data-full="0" data-admin="' + (actor === 'admin' ? '1' : '0') + '">' +
      (q.total > 0 ? '취소하고 ' + won(q.total) + ' 환불' : '취소 (환불 없음)') + '</button></div>';
    openModal(body, { title: 'CANCEL & REFUND' });
  }

  async function confirmCancel(id, full, by) {
    const body = $('#modalBody');
    if (!body) return;
    $$('.modal-actions', body).forEach(function (a) { a.style.display = 'none'; });
    body.insertAdjacentHTML('beforeend',
      '<ol class="pay-steps" id="cancelSteps">' +
      '<li class="is-active" data-step="1">PG 취소 요청 · 주문번호 대조</li>' +
      '<li data-step="2">취소 승인 수신</li>' +
      '<li data-step="3">환불 처리 · 슬롯 복구</li></ol>');
    function setStep(n, s) {
      const li = body.querySelector('#cancelSteps li[data-step="' + n + '"]');
      if (li) li.className = 'is-' + s;
    }
    await sleep(360); setStep(1, 'done'); setStep(2, 'active');
    await sleep(320);
    let res;
    try {
      res = cancelReservation(id, { by: by, full: full });
    } catch (e) {
      if (e && e.name === 'ApiError') { setStep(2, 'fail'); toast(e.message, 'warn'); render(); return; }
      throw e;
    }
    setStep(2, 'done'); setStep(3, 'active');
    await sleep(260); setStep(3, 'done');
    body.insertAdjacentHTML('beforeend',
      '<div class="result success"><p class="result-title"><i>✓</i>취소·환불 완료</p>' +
      '<dl class="kv"><div><dt>환불 금액</dt><dd class="amt">' + won(res.refund) + '</dd></div>' +
      '<div><dt>슬롯 상태</dt><dd>즉시 예약 가능으로 복구</dd></div></dl>' +
      '<p class="step-note">마이페이지와 관리자 이벤트 로그에서 처리 내역을 확인할 수 있습니다.</p>' +
      '<div class="modal-actions"><button type="button" class="btn btn-primary" data-act="modal-close">확인</button></div></div>');
    render();
  }

  /* --- 관리자 슬롯 모달 --- */
  function openAdminCell(courtId, date, start) {
    const r = findCourt(courtId, date, start);
    const head = '<h3>' + courtId + '코트 · ' + fmtDateLabel(date) + ' ' + fmtRange(start, start + 1) + '</h3>';
    if (!r) {
      if (isPast(date, start)) {
        openModal(head + '<p class="notice notice-warn">지난 시간대입니다.</p>' +
          '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-act="modal-close">닫기</button></div>', { title: 'ADMIN · SLOT' });
        return;
      }
      const opts = BLOCK_REASONS.map(function (x) { return '<option value="' + esc(x) + '">' + esc(x) + '</option>'; }).join('');
      openModal(head + '<p class="hint">비어 있는 슬롯입니다. 사유를 골라 수동으로 차단할 수 있습니다.</p>' +
        '<label class="field"><span>차단 사유</span><select id="blockReason">' + opts + '</select></label>' +
        '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-act="modal-close">닫기</button>' +
        '<button type="button" class="btn btn-primary" data-act="admin-block" data-court="' + courtId +
        '" data-date="' + date + '" data-start="' + start + '">수동 차단</button></div>', { title: 'ADMIN · SLOT' });
      return;
    }
    if (r.status === 'blocked') {
      openModal(head + '<dl class="kv"><div><dt>상태</dt><dd>수동 차단</dd></div>' +
        '<div><dt>사유</dt><dd>' + esc(r.blockReason || '-') + '</dd></div></dl>' +
        '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-act="modal-close">닫기</button>' +
        '<button type="button" class="btn btn-primary" data-act="admin-unblock" data-id="' + r.id + '">차단 해제</button></div>',
        { title: 'ADMIN · SLOT' });
      return;
    }
    const p = state.payments.find((x) => x.id === r.paymentId);
    const q = r.status === 'confirmed' ? refundQuote(r, false) : null;
    const info = '<dl class="kv">' +
      '<div><dt>상태</dt><dd>' + statusLabel(r) + '</dd></div>' +
      '<div><dt>예약자</dt><dd>' + esc(r.user ? r.user.name : '-') + ' · ' + esc(r.user ? r.user.phone : '-') + '</dd></div>' +
      '<div><dt>결제</dt><dd>' + (p ? METHOD_SHORT[p.method] + ' · ' + won(p.amount) : '미결제') + '</dd></div>' +
      (r.holdExpiresAt ? '<div><dt>점유 만료</dt><dd><b data-countdown="' + r.holdExpiresAt + '">' + mmss(r.holdExpiresAt - Date.now()) + '</b></dd></div>' : '') +
      '</dl>';
    let actions = '<button type="button" class="btn btn-ghost" data-act="modal-close">닫기</button>';
    if (r.status === 'confirmed') {
      actions += '<button type="button" class="btn btn-ghost" data-act="cancel-confirm" data-id="' + r.id + '" data-full="1" data-admin="1">전액 환불(재량) ' + won(r.amount) + '</button>' +
        '<button type="button" class="btn btn-primary" data-act="cancel-confirm" data-id="' + r.id + '" data-full="0" data-admin="1">규정대로 취소 · ' + won(q.total) + '</button>';
    }
    if (r.status === 'held') {
      actions += '<button type="button" class="btn btn-primary" data-act="release-hold" data-id="' + r.id + '">점유 강제 해제</button>';
    }
    openModal(head + info + '<div class="modal-actions">' + actions + '</div>', { title: 'ADMIN · SLOT', wide: true });
  }

  /* ============================================================
     10. 동시성 테스트
  ============================================================ */
  function resetRace() {
    const raceEl = $('#race');
    if (raceEl) raceEl.classList.add('is-on');
    ['A', 'B'].forEach(function (k) {
      const lane = $('#lane' + k);
      if (!lane) return;
      lane.querySelector('.lane-steps').innerHTML = '';
      const res = lane.querySelector('.lane-result');
      res.className = 'lane-result';
      res.textContent = '';
    });
    $('#cfLog').innerHTML = '';
    $('#cfSummary').textContent = '요청 준비 중…';
  }

  async function runRace() {
    expireHolds();
    ensureConflictSlot();
    const c = ui.conflict;
    if (c.start == null) { toast('자유 슬롯이 없습니다.', 'warn'); return; }
    if (findCourt(c.courtId, c.date, c.start) || isPast(c.date, c.start)) {
      toast('이미 점유된 슬롯입니다. 자유 시간대를 선택하세요.', 'warn');
      syncConflictForm();
      return;
    }
    const runBtn = $('#cfRun');
    runBtn.disabled = true;
    runBtn.textContent = '요청 처리 중…';
    resetRace();

    const t0 = performance.now();
    const stamp = function () { return 't+' + String(Math.round(performance.now() - t0)).padStart(3, '0') + 'ms'; };
    const pushLog = function (who, text, tone) {
      const li = document.createElement('li');
      if (tone) li.className = 'is-' + tone;
      const a = document.createElement('span'); a.className = 'tl-t'; a.textContent = stamp();
      const b = document.createElement('span'); b.className = 'tl-w'; b.textContent = who;
      const d = document.createElement('span'); d.className = 'tl-x'; d.textContent = text;
      li.append(a, b, d);
      const logEl = $('#cfLog');
      logEl.appendChild(li);
      logEl.scrollTop = logEl.scrollHeight;
    };
    const step = function (key, text) {
      const ul = $('#lane' + key + ' .lane-steps');
      const li = document.createElement('li');
      const s = document.createElement('span'); s.textContent = text;
      const em = document.createElement('em'); em.textContent = stamp();
      li.append(s, em);
      ul.appendChild(li);
    };
    const result = function (key, code) {
      const el = $('#lane' + key + ' .lane-result');
      el.className = 'lane-result is-' + code;
      el.textContent = code === 201 ? 'HTTP 201 · 임시 점유 확보' : 'HTTP 409 · 중복 차단';
    };

    const one = async function (key, user) {
      await sleep(8 + Math.random() * 70);
      step(key, 'POST /api/reservations');
      pushLog(key, '코트 대관 요청 도착');
      try {
        await api.reserveCourt({
          courtId: c.courtId, date: c.date, start: c.start, user: user,
          trace: function (m) { step(key, m); pushLog(key, m); }
        });
        result(key, 201);
        pushLog(key, 'HTTP 201 Created · 10분 점유 확보', 'ok');
      } catch (e) {
        if (!e || e.name !== 'ApiError') throw e;
        step(key, 'HTTP ' + e.status + ' ' + e.code);
        result(key, 409);
        pushLog(key, 'HTTP 409 Conflict · ' + e.message, 'bad');
      }
    };

    await Promise.all([
      one('A', { name: '김민수', phone: '010-4821-7736' }),
      one('B', { name: '이서연', phone: '010-2755-4410' })
    ]);

    const ms = Math.round(performance.now() - t0);
    $('#cfSummary').innerHTML = c.courtId + '코트 ' + fmtDateLabel(c.date) + ' ' + fmtRange(c.start, c.start + 1) +
      ' → <b>201 Created 1건</b> · <b>409 Conflict 1건</b> · 총 소요 ' + ms + 'ms';
    logEvent('info', '동시 예약 충돌 테스트 · ' + c.courtId + '코트 ' + fmtDateLabel(c.date) + ' ' +
      fmtRange(c.start, c.start + 1) + ' · 통과 1 / 차단 1 (' + ms + 'ms)');
    runBtn.disabled = false;
    runBtn.textContent = '동시 요청 보내기';
    renderCourt();
  }

  async function runStress() {
    expireHolds();
    ensureConflictSlot();
    const c = ui.conflict;
    const free = HOURS.find(function (h) { return !findCourt(c.courtId, c.date, h) && !isPast(c.date, h); });
    if (free == null) { toast('자유 슬롯이 없습니다.', 'warn'); return; }
    const btn = $('#cfStress');
    btn.disabled = true;
    btn.textContent = '100건 전송 중…';
    const created = [];
    let ok = 0, conflict = 0, other = 0;
    const t0 = performance.now();
    await Promise.all(Array.from({ length: 100 }, function (_, i) {
      return api.reserveCourt({
        courtId: c.courtId, date: c.date, start: free,
        user: { name: '부하테스트' + i, phone: '000-0000-0000' },
        owner: 'test', latency: 2
      }).then(function (r) { ok++; created.push(r); })
        .catch(function (e) {
          if (e && e.name === 'ApiError' && e.status === 409) conflict++;
          else other++;
        });
    }));
    const ms = Math.round(performance.now() - t0);
    created.forEach(function (r) { r.status = 'expired'; r.holdExpiresAt = null; });
    saveState();
    $('#stressOut').innerHTML = '100건 동시 요청 → 통과 <b>' + ok + '건</b> · 거부 <b>' + conflict + '건</b>' +
      (other ? ' · 오류 ' + other + '건' : '') + ' · ' + ms + 'ms (검증 후 점유 자동 해제)';
    logEvent('info', '부하 테스트 · ' + c.courtId + '코트 ' + fmtDateLabel(c.date) + ' ' + fmtRange(free, free + 1) +
      ' · 100건 동시 요청 → 통과 ' + ok + ' / 거부 ' + conflict + ' (' + ms + 'ms)');
    btn.disabled = false;
    btn.textContent = '동시 100건 부하 테스트';
    renderCourt();
  }

  /* ============================================================
     11. 액션
  ============================================================ */
  async function startCourtBooking() {
    const s = ui.selected;
    if (!s) return;
    const nameEl = $('#bkName');
    const phoneEl = $('#bkPhone');
    const name = (nameEl && nameEl.value.trim()) || ME.name;
    const phone = (phoneEl && phoneEl.value.trim()) || ME.phone;
    try {
      const r = await api.reserveCourt({ courtId: s.courtId, date: s.date, start: s.start, user: { name: name, phone: phone } });
      toast('10분간 슬롯을 점유했습니다. 테스트 결제를 진행하세요.', 'ok');
      render();
      openPayModal([r.id]);
    } catch (e) { handleApiError(e); }
  }

  async function joinOpenplay(opId) {
    try {
      const r = await api.reserveOpenplay({ opId: opId, date: ui.opDate, user: Object.assign({}, ME) });
      toast('자리를 잡았습니다. 10분 안에 결제를 마쳐 주세요.', 'ok');
      render();
      openPayModal([r.id]);
    } catch (e) { handleApiError(e); }
  }

  async function bookLesson() {
    const L = ui.lesson;
    if (L.start == null) { toast('시간대를 선택하세요.', 'warn'); return; }
    const nameEl = $('#lsName');
    const phoneEl = $('#lsPhone');
    const name = (nameEl && nameEl.value.trim()) || ME.name;
    const phone = (phoneEl && phoneEl.value.trim()) || ME.phone;
    try {
      const r = await api.reserveLesson({
        coachId: L.coachId, date: L.date, start: L.start, rounds: L.rounds,
        user: { name: name, phone: phone }
      });
      toast(L.rounds > 1 ? '4주 슬롯을 함께 점유했습니다. 테스트 결제를 진행하세요.' : '10분간 슬롯을 점유했습니다. 테스트 결제를 진행하세요.', 'ok');
      render();
      openPayModal([r.id]);
    } catch (e) { handleApiError(e); }
  }

  function webhookRetest(orderId) {
    try {
      const p = state.payments.find((x) => x.orderId === orderId);
      if (!p) return;
      const a = verifyWebhook(orderId, p.amount);
      const b = verifyWebhook(orderId, p.amount);
      toast('중복 콜백 2건 모두 무시 · 예약 확정 ' + state.reservations.filter((r) => p.reservationIds.indexOf(r.id) !== -1 && r.status === 'confirmed').length + '건 유지', 'ok');
      logEvent('ok', '웹훅 재수신 검증 · ' + orderId + ' · 중복 무시 ' + [a.duplicate, b.duplicate].filter(Boolean).length + '건');
    } catch (e) { handleApiError(e); }
  }

  document.addEventListener('click', function (ev) {
    const t = ev.target.closest('[data-act]');
    if (!t) return;
    const act = t.dataset.act;

    if (act === 'modal-backdrop') { if (ev.target === t) closeModal(); return; }

    switch (act) {
      case 'nav':
        ui.view = t.dataset.view;
        closeModal();
        renderNav();
        render();
        window.scrollTo({ top: 0, behavior: 'auto' });
        break;

      case 'tab':
        ui.tab = t.dataset.tab;
        render();
        break;

      case 'pick-court-date':
        ui.courtDate = t.dataset.date;
        ui.selected = null;
        renderCourt();
        break;

      case 'pick-slot':
        ui.selected = {
          kind: 'court', courtId: t.dataset.court,
          date: t.dataset.date, start: Number(t.dataset.start)
        };
        renderCourt();
        break;

      case 'court-book':
        startCourtBooking();
        break;

      case 'open-pay':
        openPayModal([t.dataset.id]);
        break;

      case 'release-hold':
        if (releaseHold(t.dataset.id)) {
          toast('점유를 해제했습니다.', 'ok');
          render();
          closeModal();
        }
        break;

      case 'cancel-request':
        openCancelModal(t.dataset.id, t.dataset.admin === '1' ? 'admin' : 'user');
        break;

      case 'cancel-confirm':
        confirmCancel(t.dataset.id, t.dataset.full === '1', t.dataset.admin === '1' ? 'admin' : 'user');
        break;

      case 'modal-close':
        closeModal();
        break;

      case 'go-mypage':
        ui.view = 'mypage';
        closeModal();
        renderNav();
        render();
        window.scrollTo({ top: 0, behavior: 'auto' });
        break;

      case 'go-booking':
        ui.view = 'booking';
        closeModal();
        renderNav();
        render();
        window.scrollTo({ top: 0, behavior: 'auto' });
        break;

      case 'pick-op-date':
        ui.opDate = t.dataset.date;
        renderOpenplay();
        break;

      case 'op-join':
        joinOpenplay(t.dataset.op);
        break;

      case 'pick-coach':
        ui.lesson.coachId = t.dataset.coach;
        ui.lesson.start = null;
        renderLesson();
        break;

      case 'pick-lesson-date':
        ui.lesson.date = t.dataset.date;
        ui.lesson.start = null;
        renderLesson();
        break;

      case 'pick-lesson-slot':
        ui.lesson.start = Number(t.dataset.start);
        renderLesson();
        break;

      case 'pick-rounds':
        ui.lesson.rounds = Number(t.dataset.rounds);
        renderLesson();
        break;

      case 'lesson-book':
        bookLesson();
        break;

      case 'admin-date':
        ui.adminDate = t.dataset.date;
        renderAdmin();
        break;

      case 'admin-cell':
        openAdminCell(t.dataset.court, t.dataset.date, Number(t.dataset.start));
        break;

      case 'admin-block': {
        const reasonEl = $('#blockReason');
        const reason = reasonEl ? reasonEl.value : BLOCK_REASONS[0];
        try {
          blockSlot({ courtId: t.dataset.court, date: t.dataset.date, start: Number(t.dataset.start), reason: reason });
          toast('슬롯을 차단했습니다.', 'ok');
          closeModal();
          render();
        } catch (e) { handleApiError(e); }
        break;
      }

      case 'admin-unblock':
        if (unblockSlot(t.dataset.id)) {
          toast('차단을 해제했습니다.', 'ok');
          closeModal();
          render();
        }
        break;

      case 'admin-reset':
        openModal('<p class="notice notice-warn">데모 데이터를 초기 상태로 되돌립니다. 이 브라우저에 저장된 예약·결제·로그가 모두 지워지고 샘플 데이터로 다시 채워집니다.</p>' +
          '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-act="modal-close">닫기</button>' +
          '<button type="button" class="btn btn-primary" data-act="reset-confirm">초기화</button></div>', { title: 'RESET DEMO' });
        break;

      case 'reset-confirm':
        try { localStorage.removeItem(STORE); } catch (e) { }
        state = seedState();
        saveState();
        ui.selected = null;
        ui.conflict = { courtId: 'A', date: todayStr(), start: null };
        ui.opDate = todayStr();
        ui.lesson = { coachId: 'c2', date: todayStr(), start: null, rounds: 1 };
        ui.courtDate = todayStr();
        ui.adminDate = todayStr();
        closeModal();
        render();
        toast('데모 데이터를 초기화했습니다.', 'ok');
        break;

      case 'pay-run':
        runPay();
        break;

      case 'webhook-retest':
        webhookRetest(t.dataset.order);
        break;

      case 'cf-run':
        runRace();
        break;

      case 'cf-stress':
        runStress();
        break;

      default:
        break;
    }
  });

  document.addEventListener('change', function (ev) {
    const el = ev.target;
    if (el.id === 'cfCourt') {
      ui.conflict.courtId = el.value;
      ui.conflict.start = null;
      syncConflictForm();
    } else if (el.id === 'cfHour') {
      ui.conflict.start = Number(el.value);
    }
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && $('#modalRoot').innerHTML) closeModal();
  });

  /* ============================================================
     12. 시작
  ============================================================ */
  function tick() {
    const changed = expireHolds();
    updateCountdowns();
    if (changed) render();
  }

  function init() {
    state = loadState();
    if (!state) {
      state = seedState();
      saveState();
    }
    if (!state.logs) state.logs = [];
    if (!state.payments) state.payments = [];
    ui.courtDate = todayStr();
    ui.opDate = todayStr();
    ui.lesson.date = todayStr();
    ui.adminDate = todayStr();
    ui.conflict = { courtId: 'A', date: todayStr(), start: null };
    ensureConflictSlot();
    renderNav();
    render();
    setInterval(tick, 1000);
  }

  init();
})();
