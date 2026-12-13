/* ============================================================
   MERCATI — net.js
   Supabase 멀티유저 (REST + Auth). 외부 라이브러리 없이 fetch만 사용.
   · 게스트: 읽기만 (시세 스냅샷·랭킹·게시판)
   · 로그인: 세이브 upsert, 공유 시장 발행, 글쓰기
   ============================================================ */
(function (root) {
  'use strict';

  var URL_BASE = 'https://frkvzmdutqqapobgrpcd.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZya3Z6bWR1dHFxYXBvYmdycGNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxNjI4NDgsImV4cCI6MjExMjczODg0OH0.6AOdfwRlcHvodlDFK8SuLKuyYRXOZHB5X4clrPT1k-Q';
  var AUTH_KEY = 'mercati.auth.v1';

  var session = null;
  var status = { online: false, lastPublish: 0, lastPoll: 0, leader: false };
  var log = [];   // 최근 요청 기록 (검증·디버그용, 민감정보 없음)

  function now() { return Date.now(); }

  function saveSession(s) {
    session = s;
    try {
      if (s) localStorage.setItem(AUTH_KEY, JSON.stringify(s));
      else localStorage.removeItem(AUTH_KEY);
    } catch (e) { /* noop */ }
  }

  function restore() {
    try {
      var raw = localStorage.getItem(AUTH_KEY);
      session = raw ? JSON.parse(raw) : null;
    } catch (e) { session = null; }
    return session;
  }

  function headers(extra) {
    var h = { apikey: ANON, 'Content-Type': 'application/json' };
    if (session && session.access_token) h.Authorization = 'Bearer ' + session.access_token;
    else h.Authorization = 'Bearer ' + ANON;
    if (extra) for (var k in extra) if (extra.hasOwnProperty(k)) h[k] = extra[k];
    return h;
  }

  function request(method, path, opts) {
    opts = opts || {};
    var url = URL_BASE + path;
    var init = { method: method, headers: headers(opts.headers) };
    if (opts.body !== undefined) init.body = JSON.stringify(opts.body);
    return fetch(url, init).then(function (res) {
      return res.text().then(function (text) {
        var data = null;
        if (text) { try { data = JSON.parse(text); } catch (e) { data = text; } }
        log.push({ m: method, p: path.split('?')[0], s: res.status, ok: res.ok, n: Array.isArray(data) ? data.length : (data ? 1 : 0) });
        if (log.length > 30) log.shift();
        if (!res.ok) {
          return { ok: false, status: res.status, error: data, data: data };
        }
        return { ok: true, status: res.status, data: data };
      });
    }).catch(function (err) {
      return { ok: false, status: 0, error: { message: (err && err.message) || '네트워크 오류' } };
    });
  }

  function authErrorText(res) {
    var e = res && res.error;
    var msg = (e && (e.msg || e.message || e.error_description || e.error)) || '';
    if (typeof msg === 'string') {
      if (msg.indexOf('already registered') !== -1) return '이미 가입된 이메일입니다. 로그인해 주세요.';
      if (msg.indexOf('Invalid login credentials') !== -1) return '이메일 또는 비밀번호가 맞지 않습니다.';
      if (msg.indexOf('Password should be') !== -1) return '비밀번호는 6자 이상이어야 합니다.';
      if (msg.indexOf('Unable to validate email') !== -1) return '이메일 형식을 확인해 주세요.';
      if (msg.indexOf('email rate limit') !== -1) return '잠시 후 다시 시도해 주세요 (가입 요청 제한).';
      return msg;
    }
    if (e && e.code === '23505') return '이미 사용 중인 닉네임입니다.';
    return '요청을 처리하지 못했습니다.';
  }

  function withSession(payload) {
    var s = {
      access_token: payload.access_token,
      refresh_token: payload.refresh_token,
      expires_at: now() + ((payload.expires_in || 3600) * 1000) - 60000,
      user: payload.user || (session && session.user) || null,
      nickname: (session && session.nickname) || null
    };
    saveSession(s);
    return s;
  }

  function ensureSession() {
    if (!session) return Promise.resolve(null);
    if (session.expires_at && now() < session.expires_at) return Promise.resolve(session);
    if (!session.refresh_token) return Promise.resolve(null);
    return request('POST', '/auth/v1/token?grant_type=refresh_token', {
      body: { refresh_token: session.refresh_token }
    }).then(function (res) {
      if (!res.ok) { saveSession(null); return null; }
      return withSession(res.data);
    });
  }

  var Net = {
    status: status,
    log: log,
    get session() { return session; },
    get user() { return session ? session.user : null; },
    get nickname() { return session ? session.nickname : null; },
    get loggedIn() { return !!(session && session.access_token); },

    init: function () { restore(); return session; },

    signUp: function (email, password, nickname) {
      return request('POST', '/auth/v1/signup', { body: { email: email, password: password, data: { nickname: nickname } } })
        .then(function (res) {
          if (!res.ok) return { ok: false, message: authErrorText(res) };
          if (!res.data || !res.data.access_token) return { ok: false, message: '이메일 인증이 필요합니다. 관리자에게 문의해 주세요.' };
          withSession(res.data);
          if (session) session.nickname = nickname;
          saveSession(session);
          return { ok: true };
        });
    },

    signIn: function (email, password) {
      return request('POST', '/auth/v1/token?grant_type=password', { body: { email: email, password: password } })
        .then(function (res) {
          if (!res.ok) return { ok: false, message: authErrorText(res) };
          withSession(res.data);
          return { ok: true };
        });
    },

    signOut: function () { saveSession(null); },

    setNickname: function (nick) { if (session) { session.nickname = nick; saveSession(session); } },

    checkNickname: function (nick) {
      var q = '/rest/v1/ranking?select=nickname&nickname=ilike.' + encodeURIComponent(nick) + '&limit=1';
      return request('GET', q).then(function (res) {
        if (!res.ok) return { ok: false, taken: false };
        return { ok: true, taken: !!(res.data && res.data.length) };
      });
    },

    loadSave: function () {
      if (!session) return Promise.resolve({ ok: false, message: '로그인 필요' });
      return ensureSession().then(function (s) {
        if (!s) return { ok: false, message: '세션이 만료되었습니다. 다시 로그인해 주세요.' };
        return request('GET', '/rest/v1/game_saves?select=nickname,net_worth,cash,state,updated_at&user_id=eq.' + s.user.id)
          .then(function (res) {
            if (!res.ok) return { ok: false, message: authErrorText(res) };
            var row = res.data && res.data[0];
            if (row && row.nickname && !session.nickname) { session.nickname = row.nickname; saveSession(session); }
            return { ok: true, row: row || null };
          });
      });
    },

    saveGame: function (state, netWorth, cash, nickname) {
      if (!session) return Promise.resolve({ ok: false, message: '게스트 모드' });
      return ensureSession().then(function (s) {
        if (!s) return { ok: false, message: '세션 만료' };
        var body = {
          user_id: s.user.id,
          nickname: nickname || session.nickname || state.player.name || '플레이어',
          net_worth: Math.max(0, Math.round(netWorth)),
          cash: Math.max(0, Math.round(cash)),
          state: state
        };
        return request('POST', '/rest/v1/game_saves?on_conflict=user_id', {
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: body
        }).then(function (res) {
          if (!res.ok) return { ok: false, message: authErrorText(res), status: res.status };
          status.online = true;
          return { ok: true };
        });
      });
    },

    ranking: function (limit) {
      return request('GET', '/rest/v1/ranking?select=nickname,net_worth,updated_at&order=net_worth.desc&limit=' + (limit || 50))
        .then(function (res) {
          if (!res.ok) return { ok: false, rows: [] };
          return { ok: true, rows: res.data || [] };
        });
    },

    posts: function (limit) {
      return request('GET', '/rest/v1/community_posts?select=id,author,ticker,content,created_at,user_id&order=created_at.desc&limit=' + (limit || 30))
        .then(function (res) {
          if (!res.ok) return { ok: false, rows: [] };
          return { ok: true, rows: res.data || [] };
        });
    },

    addPost: function (author, content, ticker) {
      if (!session) return Promise.resolve({ ok: false, message: '로그인 후 글을 쓸 수 있습니다.' });
      return ensureSession().then(function (s) {
        if (!s) return { ok: false, message: '세션이 만료되었습니다. 다시 로그인해 주세요.' };
        return request('POST', '/rest/v1/community_posts', {
          headers: { Prefer: 'return=representation' },
          body: { author: author || session.nickname || '익명', content: content, ticker: ticker || null }
        }).then(function (res) {
          if (!res.ok) return { ok: false, message: authErrorText(res) };
          return { ok: true, row: res.data && res.data[0] };
        });
      });
    },

    deletePost: function (id) {
      if (!session) return Promise.resolve({ ok: false });
      return request('DELETE', '/rest/v1/community_posts?id=eq.' + id).then(function (res) {
        return { ok: res.ok };
      });
    },

    market: function () {
      return request('GET', '/rest/v1/market_state?select=game_day,game_hour,stocks,news,fx,index_value,leader_id,leader_at,updated_at&id=eq.1')
        .then(function (res) {
          if (!res.ok) return { ok: false, row: null };
          return { ok: true, row: (res.data && res.data[0]) || null };
        });
    },

    publishMarket: function (payload) {
      if (!session) return Promise.resolve({ ok: false, message: '게스트는 발행할 수 없습니다.' });
      return ensureSession().then(function (s) {
        if (!s) return { ok: false };
        return request('PATCH', '/rest/v1/market_state?id=eq.1', {
          headers: { Prefer: 'return=minimal' },
          body: payload
        }).then(function (res) {
          if (res.ok) status.lastPublish = now();
          return { ok: res.ok };
        });
      });
    }
  };

  root.Net = Net;
})(window);
