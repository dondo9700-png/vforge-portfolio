/* ============================================================
   MERCATI — store.js
   상태 스키마 + 저장/불러오기.
   게스트는 이 브라우저(localStorage), 로그인 유저는 Supabase.
   ============================================================ */
(function (root) {
  'use strict';
  var C = root.CFG, D = root.DATA;

  function newStockState(def) {
    return {
      id: def.id,
      price: def.price,
      prevClose: def.price,
      open: def.price,
      high: def.price,
      low: def.price,
      volume: Math.round(def.cap / def.price * 0.004),
      shares: Math.round(def.cap / def.price),
      momentum: 0,
      hist: [def.price],
      spark: [0, 0, 0, 0, 0, 0].map(function () { return def.price * (1 + (Math.random() - 0.5) * 0.01); })
    };
  }

  function freshState() {
    var stocks = {};
    D.STOCKS.forEach(function (s) { stocks[s.id] = newStockState(s); });
    var npc = D.ACCOUNTS.map(function (a, i) {
      return { id: 'npc' + i, name: a.name, assets: a.assets, drift: 0.004 + Math.random() * 0.012 };
    });
    var crash = {};
    D.STOCKS.forEach(function (s) { crash[s.id] = 0; });
    return {
      v: 2,
      created: Date.now(),
      saved: Date.now(),
      clock: { day: 1, hour: 9, tick: 0 },
      player: { name: '이장원', credit: 42 },
      cash: C.T.startCash,
      ap: { base: C.T.apBase, bonus: C.T.apBonusStart, adsToday: 0 },
      slots: [],
      holdings: {},
      market: {
        fx: 1342.5,
        stocks: stocks,
        crash: crash,
        sectorMom: {},
        index: { val: 1000, prev: 1000, hist: [1000] }
      },
      news: [],
      ledger: [],
      deposits: [],
      loan: null,
      properties: [],
      study: {},
      company: { stage: 0, level: 0 },
      pb: {
        hired: false, name: D.PB_NAMES[0], lv: 1, exp: 0, trades: 0, won: 0,
        stats: { grit: 8, resilience: 8, decision: 8, agility: 8, luck: 8 },
        rule: { trigger: 'good', pct: 30, active: false },
        report: null, history: []
      },
      stats: {
        trades: 0, realized: 0, dividends: 0, analystPlays: 0, analystWins: 0,
        bestTrade: 0, peak: C.T.startCash, delisted: 0, studies: 0, posts: 0
      },
      history: [{ tick: 0, day: 1, value: C.T.startCash }],
      dayStart: { day: 1, value: C.T.startCash },
      npc: npc,
      achievements: [],
      tutorial: { done: false, step: 0 },
      flags: {}
    };
  }

  var memory = null;
  var mode = 'guest';
  var keyCache = {};

  function safeParse(text) { try { return JSON.parse(text); } catch (e) { return null; } }

  function keyFor(m) {
    return C.BRAND.saveKey + '.' + (m && m !== 'guest' ? 'u' + m : 'guest');
  }

  function migrate(state) {
    if (!state || state.v !== 2) return null;
    var base = freshState();
    ['cash', 'ap', 'slots', 'holdings', 'market', 'news', 'ledger', 'deposits',
      'properties', 'study', 'company', 'pb', 'stats', 'history', 'npc', 'achievements',
      'tutorial', 'flags', 'dayStart', 'player', 'clock'].forEach(function (k) {
      if (state[k] === undefined || state[k] === null) state[k] = base[k];
    });
    if (!state.market.crash) state.market.crash = base.market.crash;
    if (!state.market.sectorMom) state.market.sectorMom = {};
    D.STOCKS.forEach(function (def) {
      var s = state.market.stocks[def.id];
      if (!s) { state.market.stocks[def.id] = newStockState(def); return; }
      if (!s.hist || !s.hist.length) s.hist = [s.price || def.price];
      if (!s.spark) s.spark = s.hist.slice(-7);
      if (typeof s.momentum !== 'number') s.momentum = 0;
      if (state.market.crash[def.id] === undefined) state.market.crash[def.id] = 0;
    });
    if (!state.pb.stats) state.pb.stats = base.pb.stats;
    if (!state.pb.rule) state.pb.rule = base.pb.rule;
    if (!state.tutorial) state.tutorial = base.tutorial;
    return state;
  }

  var Store = {
    get mode() { return mode; },
    setMode: function (m) {
      mode = m || 'guest';
      memory = null;
      return mode;
    },
    key: function () { return keyFor(mode); },

    load: function () {
      if (memory) return memory;
      var raw = null;
      try { raw = localStorage.getItem(keyFor(mode)); } catch (e) { raw = null; }
      var st = migrate(raw ? safeParse(raw) : null);
      if (!st) st = freshState();
      memory = st;
      return st;
    },

    adopt: function (state) {
      var st = migrate(state);
      if (!st) st = freshState();
      memory = st;
      return st;
    },

    save: function (state) {
      if (!state) return;
      state.saved = Date.now();
      memory = state;
      try { localStorage.setItem(keyFor(mode), JSON.stringify(state)); } catch (e) { /* 용량 초과 무시 */ }
    },

    reset: function () {
      memory = freshState();
      try { localStorage.removeItem(keyFor(mode)); } catch (e) { /* noop */ }
      return memory;
    },

    fresh: freshState,
    newStockState: newStockState,
    hasSave: function () {
      try { return !!localStorage.getItem(keyFor(mode)); } catch (e) { return false; }
    },

    /* 모드와 무관하게 게스트 세이브를 읽는다 (로그인 직후 이어받기용) */
    guestState: function () {
      try {
        var raw = localStorage.getItem(keyFor('guest'));
        return raw ? migrate(safeParse(raw)) : null;
      } catch (e) { return null; }
    }
  };

  root.Store = Store;
})(window);
