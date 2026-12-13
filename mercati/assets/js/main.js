/* ============================================================
   MERCATI — main.js
   부팅 · 계정(Supabase) · 자동 저장 · 공유 시장 동기화 · 시계
   ============================================================ */
(function (root) {
  'use strict';
  var C = root.CFG, T = C.T, Store = root.Store, Game = root.Game, UI = root.UI, Net = root.Net;

  var clientId = 'c_' + Math.random().toString(36).slice(2, 10);
  var booted = false;

  var App = {
    loggedIn: false,
    nickname: '',
    email: '',
    userId: '',
    ranking: [],
    posts: [],
    marketStatus: '읽기 전용',
    saveState: '',
    saveTimer: null,
    marketTimer: null,
    dirty: false,

    /* ---------------------------------------------------------- boot */
    boot: function () {
      Net.init();
      var session = Net.session;
      if (session && session.access_token) {
        this.loggedIn = true;
        this.userId = session.user ? session.user.id : '';
        this.email = session.user ? session.user.email : '';
        this.nickname = session.nickname || '';
        Store.setMode(this.userId || 'user');
      } else {
        Store.setMode('guest');
      }
      var state = Store.load();
      // 로그인 계정에 저장본이 아직 없으면 게스트로 플레이하던 기록을 이어받는다
      if (this.loggedIn && !Store.hasSave()) {
        var g = Store.guestState();
        if (g && g.clock && g.clock.tick > 0) { state = Store.adopt(g); Store.save(state); }
      }
      Game.init(state);
      if (!state.news.length) { Game.warmNews(3); Store.save(state); }
      UI.init();
    },

    onReady: function () {
      if (booted) return;
      booted = true;
      var self = this;
      // 공유 시장 스냅샷 1회 수신 (신규 계정은 시세를 도시 기준으로 맞춤)
      Net.market().then(function (res) {
        if (!res.ok || !res.row) { self.marketStatus = '연결 안 됨'; return; }
        var force = Game.state.clock.tick === 0 && Game.state.news.length <= 3;
        var out = Game.adoptMarket(res.row, force);
        self.marketStatus = '동기화됨';
        if (out.news > 0) { UI.renderTab(); }
      });
      this.refreshRanking();
      this.refreshPosts();
      UI.maybeOnboard();

      // 로컬 저장 (게스트 포함)
      setInterval(function () {
        try { Store.save(Game.state); } catch (e) {}
      }, 5000);
      // 서버 저장
      this.saveTimer = setInterval(function () { self.syncSave(); }, T.saveMs);
      // 공유 시장
      this.marketTimer = setInterval(function () { self.syncMarket(); }, T.marketPollMs);

      var loop = setInterval(function () {
        try { Game.tick(); } catch (e) { if (window.console) console.error('[tick]', e); }
      }, T.tickMs);

      document.addEventListener('visibilitychange', function () {
        if (document.hidden) { Store.save(Game.state); self.syncSave(true); }
      });
      window.addEventListener('beforeunload', function () { Store.save(Game.state); });

      document.addEventListener('pointerdown', function once() {
        try {
          var AC = window.AudioContext || window.webkitAudioContext;
          if (AC) { var a = new AC(); if (a.state === 'suspended') a.resume(); a.close && a.close(); }
        } catch (e) {}
        document.removeEventListener('pointerdown', once);
      }, { once: true });

      root.__mercati = {
        Game: Game, Store: Store, UI: UI, Net: Net, App: App, loop: loop,
        get state() { return Game.state; }
      };
      if (this.loggedIn) {
        // 서버 세이브 로드/이어하기
        this.resumeFromServer();
      }
    },

    requestSave: function () {
      this.dirty = true;
      Store.save(Game.state);
      if (this.loggedIn) this.syncSave();
    },

    syncSave: function (force) {
      if (!this.loggedIn) return;
      var self = this;
      if (!force && !this.dirty) return;
      if (this.saving) return;
      this.saving = true;
      var t = Game.totals();
      this.saveState = '저장 중…';
      Net.saveGame(Game.state, t.net, t.cash, this.nickname).then(function (res) {
        self.saving = false;
        if (res.ok) {
          self.dirty = false;
          var d = new Date();
          self.saveState = '저장 ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
        } else {
          self.saveState = '저장 실패';
          if (res.status === 401) { self.signOut(true); }
        }
      });
    },

    resumeFromServer: function () {
      var self = this;
      Net.loadSave().then(function (res) {
        if (!res.ok) {
          if (res.message && res.message.indexOf('로그인') !== -1) self.signOut(true);
          return;
        }
        if (!res.row) {
          // 서버에 세이브가 없으면 지금 상태를 올린다
          self.nickname = self.nickname || Game.state.player.name;
          self.syncSave(true);
          return;
        }
        self.nickname = res.row.nickname || self.nickname;
        if (res.row.state && res.row.state.v === 2) {
          var st = Store.adopt(res.row.state);
          st.player.name = self.nickname || st.player.name;
          Game.init(st);
          Store.save(st);
          UI.renderTab();
          UI.showToast(self.nickname + '님의 기록을 불러왔습니다 · D+' + st.clock.day, 'money');
        }
        self.saveState = '연결됨';
      });
    },

    refreshRanking: function (loud) {
      var self = this;
      Net.ranking(60).then(function (res) {
        if (!res.ok) return;
        self.ranking = res.rows || [];
        root.__mercatiRanking = self.ranking;
        if (loud) UI.showToast('랭킹 ' + self.ranking.length + '명 불러옴', 'info');
        UI.refreshCurrent();
      });
    },

    refreshPosts: function (loud) {
      var self = this;
      Net.posts(40).then(function (res) {
        if (!res.ok) return;
        self.posts = res.rows || [];
        if (loud) UI.showToast('게시글 ' + self.posts.length + '개', 'info');
        UI.setPosts();
      });
    },

    submitPost: function (content, ticker) {
      var self = this;
      Net.addPost(this.nickname || Game.state.player.name, content, ticker).then(function (res) {
        if (!res.ok) { UI.showToast(res.message || '글을 남기지 못했습니다.', 'warn'); return; }
        Game.state.stats.posts = (Game.state.stats.posts || 0) + 1;
        if (Game.state.achievements.indexOf('board_post') === -1) {
          Game.state.achievements.push('board_post');
          UI.showToast('업적 · 광장 데뷔', 'achievement');
        }
        UI.showToast('광장에 글을 남겼습니다', 'money');
        self.refreshPosts();
      });
    },

    deletePost: function (id) {
      var self = this;
      Net.deletePost(id).then(function (res) {
        if (res.ok) { UI.showToast('삭제했습니다', 'info'); self.refreshPosts(); }
        else UI.showToast('삭제하지 못했습니다', 'warn');
      });
    },

    /* ---------------------------------------------------------- auth */
    signUp: function (email, pw, nick, done) {
      var self = this;
      if (!email || !pw) { done({ ok: false, message: '이메일과 비밀번호를 입력해 주세요.' }); return; }
      if (!nick || nick.length < 2) { done({ ok: false, message: '닉네임은 2자 이상이어야 합니다.' }); return; }
      Net.checkNickname(nick).then(function (chk) {
        if (chk.taken) { done({ ok: false, message: '이미 사용 중인 닉네임입니다. 다른 이름을 써 주세요.' }); return; }
        Net.signUp(email, pw, nick).then(function (res) {
          if (!res.ok) {
            // 이미 가입된 이메일이면 로그인으로 이어서 처리
            if (res.message && res.message.indexOf('이미 가입된') !== -1) {
              Net.signIn(email, pw).then(function (login) {
                if (!login.ok) { done({ ok: false, message: '이미 가입된 이메일입니다. 비밀번호를 확인해 주세요.' }); return; }
                self.afterLogin(nick, done);
              });
              return;
            }
            done({ ok: false, message: res.message });
            return;
          }
          self.afterLogin(nick, done);
        });
      });
    },

    signIn: function (email, pw, done) {
      var self = this;
      Net.signIn(email, pw).then(function (res) {
        if (!res.ok) { done({ ok: false, message: res.message }); return; }
        var meta = Net.user && Net.user.user_metadata && Net.user.user_metadata.nickname;
        self.afterLogin(meta || '', done);
      });
    },

    afterLogin: function (nick, done) {
      var self = this;
      this.loggedIn = true;
      this.userId = Net.user ? Net.user.id : '';
      this.email = Net.user ? Net.user.email : '';
      this.nickname = nick || Net.nickname || '';
      Net.setNickname(this.nickname);
      Store.setMode(this.userId || 'user');
      // 서버에 이미 세이브가 있으면 그 기록이 우선한다 (덮어쓰기 방지)
      Net.loadSave().then(function (res) {
        if (res.ok && res.row && res.row.state && res.row.state.v === 2) {
          self.nickname = res.row.nickname || self.nickname;
          var st = Store.adopt(res.row.state);
          st.player.name = self.nickname || st.player.name;
          Game.init(st);
          Store.save(st);
          self.saveState = '연결됨';
          UI.refreshCurrent();
          UI.paint();
          UI.showToast(self.nickname + '님의 기록을 이어받았습니다 · D+' + st.clock.day, 'money');
          self.refreshRanking();
          self.refreshPosts();
          done({ ok: true });
          return;
        }
        // 서버에 기록이 없으면 지금 플레이 중인 기록을 올린다
        var cur = Game.state;
        cur.player.name = self.nickname || cur.player.name;
        Store.adopt(cur);
        Store.save(cur);
        var t = Game.totals();
        Net.saveGame(cur, t.net, t.cash, self.nickname).then(function (save) {
          if (!save.ok) {
            done({ ok: false, message: (save.message || '저장 실패') + ' — 닉네임을 바꿔 다시 시도해 주세요.' });
            return;
          }
          self.saveState = '연결됨';
          UI.showToast(self.nickname + '님 환영합니다 · 서버 저장 시작', 'money');
          self.refreshRanking();
          self.refreshPosts();
          UI.refreshCurrent();
          done({ ok: true });
        });
      });
    },

    signOut: function (silent) {
      Net.signOut();
      this.loggedIn = false;
      this.userId = '';
      this.nickname = '';
      this.email = '';
      this.ranking = [];
      this.posts = [];
      Store.setMode('guest');
      var st = Store.load();
      Game.init(st);
      UI.refreshCurrent();
      UI.closeModal();
      if (!silent) UI.showToast('로그아웃했습니다 · 게스트 모드로 전환', 'info');
    },

    resetGame: function () {
      var st = Store.reset();
      Game.init(st);
      UI.refreshCurrent();
      UI.closeModal();
      UI.showToast('새 계좌로 시작합니다', 'info');
      if (this.loggedIn) { this.dirty = true; this.syncSave(true); }
    },

    /* ---------------------------------------------------------- shared market */
    syncMarket: function () {
      var self = this;
      Net.market().then(function (res) {
        if (!res.ok || !res.row) { self.marketStatus = '연결 안 됨'; return; }
        var row = res.row;
        var leaderStale = !row.leader_at || (Date.now() - Date.parse(row.leader_at) > 20000);
        var iAmLeader = row.leader_id === clientId;
        if (!iAmLeader) {
          var out = Game.adoptMarket(row);
          if (out.news > 0) { UI.renderSide(); }
          self.marketStatus = leaderStale ? '인계 대기' : '동기화됨';
        } else {
          self.marketStatus = '발행 중';
        }
        if (self.loggedIn && (iAmLeader || leaderStale)) {
          var snap = Game.marketSnapshot();
          snap.leader_id = clientId;
          snap.leader_at = new Date().toISOString();
          Net.publishMarket(snap).then(function (pub) {
            if (pub.ok) self.marketStatus = '발행 중';
          });
        }
      });
    }
  };

  function stateRef() { return Game.state; }

  /* ------------------------------------------------------------ boot overlay */
  var lines = [
    ['도시 시세 피드 연결', 'OK'],
    ['계정 세션 확인', 'OK'],
    ['메르카티 데일리 조판', 'OK'],
    ['광장 게시판 동기화', 'OK'],
    ['도시 입장', 'READY']
  ];
  function runBoot(done) {
    var log = document.getElementById('boot-log');
    var bar = document.getElementById('boot-bar');
    var i = 0;
    function next() {
      if (i >= lines.length) {
        setTimeout(function () {
          var b = document.getElementById('boot');
          if (b) { b.classList.add('done'); setTimeout(function () { b.style.display = 'none'; }, 420); }
          done();
        }, 200);
        return;
      }
      var el = document.createElement('div');
      el.setAttribute('data-line', '> ' + lines[i][0] + ' …');
      el.textContent = '> ' + lines[i][0] + ' …';
      log.appendChild(el);
      if (bar) bar.style.width = ((i + 1) / lines.length * 100) + '%';
      i += 1;
      setTimeout(function () {
        el.innerHTML = el.getAttribute('data-line') + ' <span class="ok">' + lines[i - 1][1] + '</span>';
        next();
      }, 130);
    }
    next();
  }

  root.App = App;
  runBoot(function () { App.boot(); });
})(window);
