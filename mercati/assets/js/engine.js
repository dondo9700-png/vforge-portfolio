/* ============================================================
   MERCATI — engine.js
   시세 · 공시 · AP/슬롯 · 거래 · 은행 · 부동산 · 기업
   애널리스트 4티어 · AI 비서 · 상장폐지 · 연체
   DOM을 건드리지 않고 이벤트로 UI에 알립니다.
   ============================================================ */
(function (root) {
  'use strict';
  var C = root.CFG, T = C.T, D = root.DATA;

  var listeners = {};
  var state = null;

  function on(evt, fn) { (listeners[evt] = listeners[evt] || []).push(fn); }
  function emit(evt, payload) {
    var arr = listeners[evt] || [];
    for (var i = 0; i < arr.length; i++) {
      try { arr[i](payload); } catch (e) { /* UI 오류가 시뮬레이션을 멈추지 않게 */ }
    }
  }

  function now() { return state.clock.tick; }

  function unitPrice(id) {
    var st = state.market.stocks[id];
    return st ? st.price : 0;
  }

  function priceOf(id) {
    var def = D.stock(id);
    if (!def) return 0;
    if (def.currency === 'USD') return unitPrice(id) * state.market.fx;
    return unitPrice(id);
  }

  function holding(id) { return state.holdings[id] || null; }

  function holdingValue() {
    var v = 0;
    for (var id in state.holdings) {
      if (!state.holdings.hasOwnProperty(id)) continue;
      v += state.holdings[id].qty * priceOf(id);
    }
    return v;
  }

  function depositValue() {
    var v = 0;
    state.deposits.forEach(function (d) { v += d.principal + d.interest; });
    return v;
  }

  function propertyValue() {
    var v = 0;
    state.properties.forEach(function (p) {
      var def = D.property(p.id);
      if (def) v += def.price;
    });
    return v;
  }

  function companyValue() {
    if (state.company.stage <= 0) return 0;
    var def = D.COMPANIES[state.company.stage];
    return def.cost * (1 + 0.25 * state.company.level);
  }

  function betValue() {
    var v = 0;
    state.slots.forEach(function (s) { if (s.type === 'analyst') v += s.stake; });
    return v;
  }

  function loanDue() {
    if (!state.loan) return 0;
    return state.loan.principal + state.loan.interest;
  }

  function totals() {
    var stockVal = holdingValue();
    var assets = state.cash + stockVal + depositValue() + propertyValue() + companyValue() + betValue();
    var debt = loanDue();
    var net = assets - debt;
    return {
      cash: state.cash,
      stocks: stockVal,
      deposits: depositValue(),
      properties: propertyValue(),
      bets: betValue(),
      company: companyValue(),
      assets: assets,
      debt: debt,
      net: net,
      pnl: net - T.startCash,
      pnlPct: (net - T.startCash) / T.startCash
    };
  }

  function level() { return C.levelOf(totals().net); }

  function apTotal() { return state.ap.base + state.ap.bonus; }

  function apCostTrade() { return level() < T.freeTradeLv ? 0 : 1; }

  function spendAp(n) {
    if (n === undefined || n === null) n = 1;
    if (n <= 0) return true;   // AP 0 행동(비서·Lv.5 이하 매매·리서치 봇)은 소모 없음
    if (apTotal() < n) return false;
    var fromBase = Math.min(state.ap.base, n);
    state.ap.base -= fromBase;
    state.ap.bonus -= (n - fromBase);
    return true;
  }

  function pushToast(text, kind) { emit('toast', { text: text, kind: kind || 'info' }); }

  function log(entry) {
    entry.tick = now();
    entry.day = state.clock.day;
    entry.hour = state.clock.hour;
    state.ledger.unshift(entry);
    if (state.ledger.length > 140) state.ledger.length = 140;
  }

  function unlock(id) {
    if (state.achievements.indexOf(id) !== -1) return false;
    state.achievements.push(id);
    var ach = null;
    D.ACHIEVEMENTS.forEach(function (a) { if (a.id === id) ach = a; });
    if (ach) pushToast('업적 · ' + ach.name, 'achievement');
    return true;
  }

  function sharesOutstanding(def) {
    var st = state.market.stocks[def.id];
    return (st && st.shares) || Math.round(def.cap / def.price);
  }

  function membershipRatio(id) {
    var def = D.stock(id), h = state.holdings[id];
    if (!def || !h) return 0;
    return h.qty / sharesOutstanding(def);
  }

  function checkAchievements() {
    var t = totals();
    if (state.stats.trades > 0) unlock('first_trade');
    if (state.stats.realized > 0) unlock('first_profit');
    if (t.net >= 20000000) unlock('double');
    if (state.stats.dividends > 0) unlock('first_dividend');
    if (state.stats.analystWins >= 3) unlock('analyst3');
    if (state.company.stage >= 1) unlock('first_company');
    if (state.company.stage >= 3) unlock('listed');
    if (state.properties.length > 0) unlock('first_property');
    if (state.stats.studies >= 5) unlock('study_master');
    if (state.pb.hired) unlock('pb_hire');
    if (state.stats.delisted > 0) unlock('delist_witness');
    for (var id in state.holdings) {
      if (!state.holdings.hasOwnProperty(id)) continue;
      var r = membershipRatio(id);
      if (r >= T.officerAt) unlock('officer');
      if (r >= T.majorityAt) unlock('majority');
    }
  }

  /* ---------------------------------------------------------------- 시세 */
  function applyNewsShock(stockId, mag) {
    var def = D.stock(stockId), st = state.market.stocks[stockId];
    if (!def || !st) return;
    var lo = st.prevClose * (1 - T.dailyLimit), hi = st.prevClose * (1 + T.dailyLimit);
    var next = C.clamp(st.price * (1 + mag), lo, hi);
    st.price = def.currency === 'USD' ? Math.round(next * 100) / 100 : Math.max(C.tickSize(next), C.roundTo(next, C.tickSize(next)));
    st.high = Math.max(st.high, st.price);
    st.low = Math.min(st.low, st.price);
    st.momentum += mag * 38;
  }

  function crashLevel(id) {
    var n = state.market.crash[id] || 0;
    if (n >= T.crashWarn[2]) return 3;
    if (n >= T.crashWarn[1]) return 2;
    if (n >= T.crashWarn[0]) return 1;
    return 0;
  }

  function crashLabel(id) {
    var lv = crashLevel(id);
    return lv === 3 ? '위험' : lv === 2 ? '경고' : lv === 1 ? '주의' : '안정';
  }

  function delistStock(id) {
    var def = D.stock(id), st = state.market.stocks[id];
    if (!def || !st) return;
    var hd = state.holdings[id];
    var lostQty = hd ? hd.qty : 0;
    var lostValue = hd ? Math.round(hd.qty * priceOf(id)) : 0;
    delete state.holdings[id];
    st.price = def.ipo; st.prevClose = def.ipo; st.open = def.ipo;
    st.high = def.ipo; st.low = def.ipo; st.momentum = 0; st.volume = 0;
    st.hist = [def.ipo]; st.spark = [def.ipo];
    state.market.crash[id] = 0;
    state.stats.delisted += 1;

    var item = {
      id: C.uid('news'), day: state.clock.day, hour: state.clock.hour, tick: now(),
      tag: '속보', tone: 'bad', truth: '진실', shared: false,
      title: def.name + ', 상장폐지… 보유 주식 소각',
      body: def.name + '이(가) 급락 누적 ' + T.delistCrash + '회로 상장폐지됐다. 보유 주식은 자동 소각되며 종목은 초기가로 재상장된다.',
      stockId: id, sector: def.sector, mag: -0.3
    };
    state.news.unshift(item);
    if (state.news.length > 60) state.news.length = 60;
    log({ type: 'delist', stockId: id, amount: -lostValue, note: def.name + ' 상장폐지 · ' + C.num(lostQty) + '주 소각' });
    pushToast('상장폐지 · ' + def.name + ' 보유 ' + C.num(lostQty) + '주가 소각되었습니다', 'warn');
    unlock('delist_witness');
    emit('news', item);
    emit('delist', { id: id, qty: lostQty, value: lostValue });
  }

  function simulatePrices() {
    var weightSum = 0, valSum = 0;
    var toDelist = [];

    D.STOCKS.forEach(function (def) {
      var st = state.market.stocks[def.id];
      var sector = (state.market.sectorMom && state.market.sectorMom[def.sector]) || 0;
      var revert = (st.prevClose - st.price) / st.prevClose * 0.025;
      var ret = st.momentum * 0.0062 + C.randn() * def.vol * 0.0055 + sector * 0.0011 + revert;
      ret = C.clamp(ret, -T.maxPriceMove, T.maxPriceMove);
      var lo = st.prevClose * (1 - T.dailyLimit), hi = st.prevClose * (1 + T.dailyLimit);
      var before = st.price;
      var next = C.clamp(st.price * (1 + ret), lo, hi);
      st.price = def.currency === 'USD' ? Math.round(next * 100) / 100 : Math.max(C.tickSize(next), C.roundTo(next, C.tickSize(next)));
      st.high = Math.max(st.high, st.price);
      st.low = Math.min(st.low, st.price);
      st.momentum = st.momentum * 0.66 + C.randn() * def.vol * 0.5;

      var baseVol = def.cap / def.price * 0.0045;
      st.volume += Math.max(1, Math.round(baseVol * (0.25 + Math.random() * 1.5)));

      st.hist.push(st.price);
      if (st.hist.length > T.historyCap) st.hist.shift();
      st.spark = st.hist.slice(-30);

      // 급락 누적 → 상장폐지
      var chg = before ? st.price / before - 1 : 0;
      if (chg <= T.crashTick) {
        state.market.crash[def.id] = (state.market.crash[def.id] || 0) + 1;
        if (state.market.crash[def.id] >= T.delistCrash) toDelist.push(def.id);
        else if (state.market.crash[def.id] === T.crashWarn[0] || state.market.crash[def.id] === T.crashWarn[1] || state.market.crash[def.id] === T.crashWarn[2]) {
          pushToast('투자주의보 · ' + def.name + ' ' + crashLabel(def.id) + ' (' + state.market.crash[def.id] + '/' + T.delistCrash + ')', 'warn');
        }
      } else if (chg > 0) {
        state.market.crash[def.id] = Math.max(0, (state.market.crash[def.id] || 0) - 1);
      }

      if (def.currency === 'KRW') {
        var w = def.cap / def.price;
        weightSum += w;
        valSum += w * (st.price / def.price);
      }
    });

    toDelist.forEach(delistStock);

    var sm = state.market.sectorMom || (state.market.sectorMom = {});
    for (var k in sm) if (sm.hasOwnProperty(k)) sm[k] = sm[k] * 0.86 + C.randn() * 0.22;

    var fx = state.market.fx * (1 + C.randn() * 0.0011);
    state.market.fx = Math.round(C.clamp(fx, 1250, 1450) * 10) / 10;

    var idx = state.market.index;
    idx.val = weightSum ? Math.round(valSum / weightSum * 1000 * 100) / 100 : idx.val;
    idx.hist.push(idx.val);
    if (idx.hist.length > T.historyCap) idx.hist.shift();
  }

  /* ---------------------------------------------------------------- 공시 */
  function weightedStock() {
    var maxCap = D.STOCKS.reduce(function (a, s) {
      return Math.max(a, s.cap * (s.currency === 'USD' ? state.market.fx : 1));
    }, 1);
    var total = 0;
    var weights = D.STOCKS.map(function (s) {
      var capKrw = s.cap * (s.currency === 'USD' ? state.market.fx : 1);
      var w = 1 / Math.pow(Math.max(1, capKrw) / maxCap, 0.45);
      total += w;
      return { s: s, w: w };
    });
    var r = Math.random() * total;
    for (var i = 0; i < weights.length; i++) {
      r -= weights[i].w;
      if (r <= 0) return weights[i].s;
    }
    return D.STOCKS[0];
  }

  function generateNews(forced, silent) {
    var tpl = forced;
    if (!tpl) {
      var pool = D.NEWS.filter(function (n) { return n.rare ? Math.random() < 0.18 : true; });
      var roll = Math.random();
      var kind = roll < 0.60 ? 'stock' : (roll < 0.90 ? 'sector' : 'market');
      var cands = pool.filter(function (n) { return n.target === kind; });
      if (!cands.length) cands = pool;
      tpl = C.pick(cands);
    }

    var def = null, sector = null, title = tpl.title, body = tpl.body, mag = tpl.mag;
    // 허위공시: 10% 확률로 반대 방향으로 움직인다 (표시는 허위로)
    var hoax = tpl.tag === '공시' && Math.random() < 0.10;

    if (tpl.target === 'stock') {
      def = tpl.stockId ? D.stock(tpl.stockId) : weightedStock();
      sector = def.sector;
      title = title.replace('{name}', def.name).replace('{ticker}', def.ticker);
      body = body.replace('{name}', def.name).replace('{ticker}', def.ticker);
      applyNewsShock(def.id, hoax ? -mag * 0.7 : mag);
      if (tpl.dividend && !hoax) {
        var dps = tpl.title.indexOf('150') !== -1 ? 150 : 320;
        if (def.currency === 'USD') dps = Math.max(0.05, Math.round(dps / state.market.fx * 100) / 100);
        payDividend(def.id, dps, title);
      }
    } else if (tpl.target === 'sector') {
      var sec = tpl.sectorId || C.pick(D.SECTORS).id;
      sector = sec;
      var sname = D.sectorName(sec);
      title = title.replace('{sector}', sname);
      body = body.replace('{sector}', sname);
      state.market.sectorMom[sec] = (state.market.sectorMom[sec] || 0) + (hoax ? -mag : mag) * 55;
      D.STOCKS.forEach(function (s) {
        if (s.sector !== sec) return;
        applyNewsShock(s.id, (hoax ? -mag : mag) * (0.35 + Math.random() * 0.85));
      });
    } else {
      title = title.replace('{sector}', C.pick(D.SECTORS).name);
      D.STOCKS.forEach(function (s) { applyNewsShock(s.id, (hoax ? -mag : mag) * (0.3 + Math.random() * 0.7)); });
      state.market.index.prev = state.market.index.val;
    }

    var item = {
      id: C.uid('news'),
      day: state.clock.day,
      hour: state.clock.hour,
      tick: now(),
      tag: tpl.tag,
      tone: hoax ? 'bad' : (tpl.tone || (mag >= 0 ? 'good' : 'bad')),
      truth: hoax ? '허위' : '진실',
      title: title,
      body: body,
      stockId: def ? def.id : null,
      sector: sector,
      mag: mag,
      shared: false
    };
    state.news.unshift(item);
    if (state.news.length > 60) state.news.length = 60;
    emit('news', item);
    if (!silent && (item.tag === '속보' || Math.abs(mag) >= 0.09)) {
      pushToast('속보 · ' + title, 'news');
    }
    return item;
  }

  function payDividend(stockId, dps, titleText) {
    var h = holding(stockId);
    if (!h || h.qty <= 0) return;
    var def = D.stock(stockId);
    var ratio = h.qty / sharesOutstanding(def);
    var dpsKrw = def.currency === 'USD' ? dps * state.market.fx : dps;
    var mult = ratio >= T.officerAt ? 2 : 1;
    var gross = h.qty * dpsKrw * mult;
    state.cash += gross;
    state.stats.dividends += gross;
    log({ type: 'dividend', stockId: stockId, amount: gross, note: (mult > 1 ? '임원 배당 2배 · ' : '') + titleText });
    pushToast('배당금 입금 · ' + C.fmtWon(gross), 'money');
  }

  /* ---------------------------------------------------------------- 하루 */
  function daySummary() {
    var t = totals();
    var start = state.dayStart && state.dayStart.day === state.clock.day ? state.dayStart.value : t.net;
    return {
      day: state.clock.day,
      start: start,
      net: t.net,
      delta: t.net - start,
      pct: start ? (t.net - start) / start : 0,
      trades: state.stats.trades
    };
  }

  function rollDay() {
    // 비서 일일 리포트 마감
    if (state.pb.hired) {
      var rep = state.pb.report || { day: state.clock.day, trades: 0, pnl: 0, notes: [] };
      rep.day = state.clock.day;
      state.pb.history.unshift(rep);
      if (state.pb.history.length > 6) state.pb.history.length = 6;
      if (rep.trades > 0) pushToast('비서 리포트 · ' + rep.trades + '건 · ' + (rep.pnl >= 0 ? '+' : '') + C.fmtWon(rep.pnl), 'money');
      state.pb.report = { day: state.clock.day + 1, trades: 0, pnl: 0, notes: [] };
    }

    state.clock.day += 1;
    state.clock.hour = 0;
    state.ap.base = T.apBase;
    state.ap.adsToday = 0;

    state.cash += T.salaryPerDay;
    log({ type: 'salary', amount: T.salaryPerDay, note: '일당' });
    if (state.pb.hired) {
      state.cash -= T.pbSalary;
      log({ type: 'pb_salary', amount: -T.pbSalary, note: '비서 급여' });
    }

    // 대출 이자
    if (state.loan && state.loan.interest > 0) {
      if (state.cash >= state.loan.interest) {
        state.cash -= state.loan.interest;
        log({ type: 'loan_interest', amount: -state.loan.interest, note: '대출 이자' });
        state.loan.interest = 0;
      } else {
        state.loan.principal += state.loan.interest;
        state.loan.interest = 0;
        state.player.credit = Math.max(0, state.player.credit - 3);
        pushToast('대출 이자 연체 · 원금에 가산, 신용도 -3', 'warn');
      }
    }

    state.deposits.forEach(function (d) {
      if (!d.daily || !d.days) return;
      if (now() - d.openedTick >= d.days * T.hoursPerDay) return;
      if (state.cash >= d.daily) {
        state.cash -= d.daily;
        d.principal += d.daily;
        d.payments = (d.payments || 1) + 1;
        log({ type: 'deposit_auto', amount: -d.daily, note: '적금 자동 납입' });
      } else {
        log({ type: 'deposit_auto_fail', amount: 0, note: '적금 자동 납입 실패 · 현금 부족' });
        pushToast('적금 자동 납입을 못했습니다 · 현금 부족', 'warn');
      }
    });

    D.STOCKS.forEach(function (def) {
      var st = state.market.stocks[def.id];
      st.prevClose = st.price;
      st.open = st.price;
      st.high = st.price;
      st.low = st.price;
      st.volume = 0;
    });
    state.market.index.prev = state.market.index.val;

    state.npc.forEach(function (a) {
      a.assets = Math.round(a.assets * (1 + (Math.random() - 0.42) * a.drift));
    });

    state.dayStart = { day: state.clock.day, value: totals().net };
    state.history.push({ tick: now(), day: state.clock.day, value: Math.round(totals().net) });
    if (state.history.length > T.historyCap) state.history.shift();

    emit('day', state.clock.day);
  }

  /* ---------------------------------------------------------------- 대출 연체 */
  function autoLiquidate() {
    var due = loanDue();
    var paid = 0;
    var notes = [];
    if (state.cash > 0) {
      var take = Math.min(state.cash, due);
      state.cash -= take; due -= take; paid += take;
      notes.push('현금 ' + C.fmtCompact(take));
    }
    if (due > 0) {
      var ids = Object.keys(state.holdings);
      for (var i = 0; i < ids.length && due > 0; i++) {
        var id = ids[i], hd = state.holdings[id];
        var qty = hd.qty;
        var gross = qty * priceOf(id) * 0.97;
        var take2 = Math.min(gross, due);
        var qtySold = Math.min(qty, Math.ceil(qty * (take2 / (gross || 1))));
        var net = qtySold * priceOf(id) * 0.97;
        state.cash += Math.min(net, due);
        state.holdings[id].qty -= qtySold;
        due -= Math.min(net, take2);
        paid += Math.min(net, take2);
        if (state.holdings[id].qty <= 0) delete state.holdings[id];
        notes.push(D.stock(id).name + ' ' + qtySold + '주');
      }
    }
    if (due > 0 && state.properties.length) {
      state.properties.sort(function (a, b) { return D.property(a.id).price - D.property(b.id).price; });
      while (due > 0 && state.properties.length) {
        var p = state.properties.shift();
        var pay = D.property(p.id).price * 0.92;
        state.cash += Math.min(pay, due);
        paid += Math.min(pay, due);
        due -= Math.min(pay, due);
        notes.push(D.property(p.id).name + ' 강제 매각');
      }
    }
    state.cash -= Math.min(state.cash, Math.max(0, due));
    if (due > 0) {
      state.player.credit = Math.max(0, state.player.credit - 25);
      state.flags.badCredit = true;
      pushToast('대출 미상환 · 신용 불량(신용도 -25)', 'warn');
    }
    state.loan = null;
    log({ type: 'loan_default', amount: -paid, note: '대출 연체 자동 정리 · ' + notes.join(', ') });
    pushToast('대출 연체 · 자동 정리되었습니다 (' + notes.slice(0, 2).join(', ') + ')', 'warn');
    return notes;
  }

  function checkLoan() {
    if (!state.loan) return;
    var dueTick = state.loan.dueTick || 0;
    var graceTick = dueTick + T.hoursPerDay * T.loanGraceDays;
    if (now() >= graceTick) { autoLiquidate(); return; }
    if (now() >= dueTick && !state.loan.warned) {
      state.loan.warned = true;
      log({ type: 'loan_warn', amount: 0, note: '대출 만기 · 1게임일 뒤 자동 상환 예고' });
      pushToast('연체 예고 · 1게임일 안에 갚지 않으면 자산이 자동 매각됩니다', 'warn');
      emit('loanwarn', state.loan);
    }
  }

  /* ---------------------------------------------------------------- 틱 */
  function tick() {
    if (!state) return;
    state.clock.tick += 1;
    state.clock.hour += 1;

    simulatePrices();
    completeStudies();

    state.deposits.forEach(function (d) { d.interest += d.principal * (d.rate / T.hoursPerDay); });
    if (state.loan) state.loan.interest += state.loan.principal * (T.loanRate / T.hoursPerDay);

    state.properties.forEach(function (p) {
      var def = D.property(p.id);
      if (!def) return;
      var managed = state.slots.some(function (s) { return s.type === 'rent' && s.propertyId === p.id; });
      state.cash += def.dailyRent / T.hoursPerDay * (managed ? 1.3 : 1);
    });

    if (state.company.stage > 0) {
      var cd = D.COMPANIES[state.company.stage];
      state.cash += cd.daily * (1 + 0.22 * state.company.level) / T.hoursPerDay;
    }

    // 애널리스트 판정
    var keep = [];
    state.slots.forEach(function (s) {
      if (s.type !== 'analyst') { keep.push(s); return; }
      s.ticks -= 1;
      if (s.ticks > 0) { keep.push(s); return; }
      resolveAnalyst(s);
    });
    state.slots = keep;

    // 공시
    if (!state.nextNewsTick) state.nextNewsTick = now() + 2 + Math.floor(Math.random() * 3);
    var newItems = [];
    if (now() >= state.nextNewsTick) {
      var it = generateNews();
      if (it) newItems.push(it);
      state.nextNewsTick = now() + T.newsEveryMin + Math.floor(Math.random() * (T.newsEveryMax - T.newsEveryMin + 1));
    }

    // AI 비서
    pbTick(newItems);

    var t = totals();
    state.history.push({ tick: now(), day: state.clock.day, value: Math.round(t.net) });
    if (state.history.length > T.historyCap) state.history.shift();
    state.stats.peak = Math.max(state.stats.peak, t.net);

    checkLoan();
    checkAchievements();

    if (state.clock.hour >= T.hoursPerDay) rollDay();

    emit('tick', state);
  }

  /* ---------------------------------------------------------------- 거래 */
  function feeRate(def) { return T.commission + (def.currency === 'USD' ? T.foreignFee : 0); }

  function executeBuy(stockId, qty, opts) {
    opts = opts || {};
    var def = D.stock(stockId);
    if (!def) return { ok: false, reason: '없는 종목입니다.' };
    qty = Math.floor(qty);
    if (!qty || qty <= 0) return { ok: false, reason: '수량을 입력하세요.' };
    var cost = opts.free ? 0 : apCostTrade();
    if (apTotal() < cost) return { ok: false, reason: 'AP 부족', needAp: true };
    var unit = unitPrice(stockId);
    var krw = priceOf(stockId);
    var gross = krw * qty;
    var fee = Math.round(gross * feeRate(def));
    var total = gross + fee;
    if (total > state.cash) return { ok: false, reason: '현금 부족', short: Math.ceil(total - state.cash) };

    state.cash -= total;
    var h = state.holdings[stockId] || (state.holdings[stockId] = { qty: 0, cost: 0 });
    h.qty += qty; h.cost += total;
    spendAp(cost);
    state.stats.trades += 1;
    log({ type: 'buy', stockId: stockId, qty: qty, price: unit, amount: -total, note: (opts.by || '') + def.name + ' ' + C.num(qty) + '주 매수' });
    if (!opts.by) pushToast('체결 · ' + def.name + ' ' + C.num(qty) + '주 @ ' + unitLabel(def, unit), 'trade');
    checkAchievements();
    emit('trade', { side: 'buy', stockId: stockId, by: opts.by || null });
    return { ok: true, total: total, fee: fee, qty: qty };
  }

  function executeSell(stockId, qty, opts) {
    opts = opts || {};
    var def = D.stock(stockId);
    var h = state.holdings[stockId];
    if (!def || !h || h.qty <= 0) return { ok: false, reason: '보유 주식이 없습니다.' };
    qty = Math.floor(qty);
    if (!qty || qty <= 0) return { ok: false, reason: '수량을 입력하세요.' };
    if (qty > h.qty) return { ok: false, reason: '보유 수량을 초과했습니다.' };
    var cost = opts.free ? 0 : apCostTrade();
    if (apTotal() < cost) return { ok: false, reason: 'AP 부족', needAp: true };

    var unit = unitPrice(stockId);
    var gross = priceOf(stockId) * qty;
    var costRate = T.commission + (def.currency === 'USD' ? T.foreignFee : T.sellTax);
    var net = Math.round(gross * (1 - costRate));
    var costOut = h.cost * (qty / h.qty);
    var profit = net - costOut;
    state.cash += net;
    h.qty -= qty; h.cost -= costOut;
    if (h.qty <= 0) delete state.holdings[stockId];
    spendAp(cost);
    state.stats.trades += 1;
    state.stats.realized += profit;
    state.stats.bestTrade = Math.max(state.stats.bestTrade, profit);
    log({ type: 'sell', stockId: stockId, qty: qty, price: unit, amount: net,
      note: (opts.by || '') + def.name + ' ' + C.num(qty) + '주 매도 · ' + (profit >= 0 ? '+' : '') + C.fmtWon(profit) });
    if (!opts.by) pushToast('체결 · 매도 ' + C.num(qty) + '주 · 실현 ' + (profit >= 0 ? '+' : '') + C.fmtCompact(profit), profit >= 0 ? 'trade' : 'warn');
    checkAchievements();
    emit('trade', { side: 'sell', stockId: stockId, by: opts.by || null });
    return { ok: true, net: net, profit: profit, qty: qty };
  }

  function buy(stockId, qty) { return executeBuy(stockId, qty, {}); }
  function sell(stockId, qty) { return executeSell(stockId, qty, {}); }

  function unitLabel(def, p) {
    if (def.currency === 'USD') return '$' + p.toFixed(2);
    return C.fmtWon(p);
  }

  /* ---------------------------------------------------------------- 은행 */
  function deposit(productId, amount) {
    var p = D.deposit(productId);
    amount = Math.round(amount);
    if (!p) return { ok: false, reason: '상품을 찾을 수 없습니다.' };
    if (!amount || amount < p.min) return { ok: false, reason: '최소 ' + C.fmtWon(p.min) + '부터 가입할 수 있습니다.' };
    if (amount > state.cash) return { ok: false, reason: '현금이 부족합니다.' };
    state.cash -= amount;
    state.deposits.push({
      id: C.uid('dep'), productId: productId, principal: amount, interest: 0,
      rate: p.rate, days: p.days, openedTick: now(), daily: p.daily ? amount : 0, payments: 1
    });
    log({ type: 'deposit', amount: -amount, note: p.name + ' 가입' });
    pushToast(p.name + ' 가입 · ' + C.fmtWon(amount), 'money');
    unlock('first_deposit');
    return { ok: true };
  }

  function withdraw(depositId) {
    var idx = -1;
    state.deposits.forEach(function (d, i) { if (d.id === depositId) idx = i; });
    if (idx < 0) return { ok: false, reason: '예금을 찾을 수 없습니다.' };
    var d = state.deposits[idx];
    var p = D.deposit(d.productId);
    var early = d.days > 0 && (now() - d.openedTick) < d.days * T.hoursPerDay;
    var interest = early ? d.interest * 0.3 : d.interest;
    var payout = Math.round(d.principal + interest);
    state.cash += payout;
    state.deposits.splice(idx, 1);
    log({ type: 'withdraw', amount: payout, note: p.name + (early ? ' 중도해지' : ' 만기 출금') });
    pushToast('출금 · ' + C.fmtWon(payout) + (early ? ' (중도해지 이자 30%)' : ''), 'money');
    return { ok: true, payout: payout };
  }

  function loanLimit() { return Math.round(state.player.credit * 400000); }

  function takeLoan(amount) {
    amount = Math.round(amount);
    if (state.loan) return { ok: false, reason: '이미 대출이 있습니다. 먼저 상환하세요.' };
    if (!amount || amount < 100000) return { ok: false, reason: '최소 10만 원부터 가능합니다.' };
    if (amount > loanLimit()) return { ok: false, reason: '신용 한도를 초과했습니다.' };
    state.loan = {
      principal: amount, interest: 0, takenTick: now(), warned: false,
      dueTick: now() + T.hoursPerDay * T.loanTermDays
    };
    state.cash += amount;
    log({ type: 'loan', amount: amount, note: '은행 대출 · ' + T.loanTermDays + '게임일 만기' });
    pushToast('대출 실행 · ' + C.fmtWon(amount) + ' · ' + T.loanTermDays + '게임일 뒤 만기', 'warn');
    return { ok: true };
  }

  function repayLoan(amount) {
    if (!state.loan) return { ok: false, reason: '대출이 없습니다.' };
    var due = loanDue();
    amount = Math.min(Math.round(amount || due), due, Math.floor(state.cash));
    if (amount <= 0) return { ok: false, reason: '현금이 부족합니다.' };
    state.cash -= amount;
    var toInterest = Math.min(state.loan.interest, amount);
    state.loan.interest -= toInterest;
    state.loan.principal -= (amount - toInterest);
    if (state.loan.principal <= 0 && state.loan.interest <= 0) state.loan = null;
    state.player.credit = Math.min(100, state.player.credit + 1);
    log({ type: 'repay', amount: -amount, note: '대출 상환' });
    pushToast('대출 상환 · ' + C.fmtWon(amount), 'money');
    return { ok: true, paid: amount };
  }

  function attendance() {
    if (state.flags.attendedDay === state.clock.day) return { ok: false, reason: '오늘 출석은 이미 했습니다.' };
    state.flags.attendedDay = state.clock.day;
    state.player.credit = Math.min(100, state.player.credit + 2);
    state.ap.bonus += 1;
    pushToast('출석 체크 · 신용도 +2, 추가 AP +1', 'money');
    return { ok: true };
  }

  /* ---------------------------------------------------------------- 부동산 */
  function studyOf(id) {
    if (!state.study[id]) state.study[id] = { done: 0, startedTick: null };
    return state.study[id];
  }

  function startStudy(id) {
    var def = D.property(id);
    if (!def) return { ok: false, reason: '매물을 찾을 수 없습니다.' };
    var s = studyOf(id);
    if (s.done >= def.studyNeed) return { ok: false, reason: '이미 학습을 마쳤습니다.' };
    if (s.startedTick !== null) return { ok: false, reason: '학습이 진행 중입니다.' };
    if (apTotal() < T.studyAp) return { ok: false, reason: 'AP 부족', needAp: true };
    spendAp(T.studyAp);
    s.startedTick = now();
    log({ type: 'study', amount: 0, note: def.name + ' 학습 시작 (' + s.done + '/' + def.studyNeed + ')' });
    pushToast('학습 시작 · ' + T.studyHours + '게임시간 뒤 완료 (' + s.done + '/' + def.studyNeed + ')', 'info');
    return { ok: true };
  }

  function completeStudies() {
    for (var id in state.study) {
      if (!state.study.hasOwnProperty(id)) continue;
      var s = state.study[id];
      if (s.startedTick === null || s.startedTick === undefined) continue;
      if (now() - s.startedTick < T.studyHours) continue;
      s.startedTick = null;
      s.done = (s.done || 0) + 1;
      state.stats.studies += 1;
      var def = D.property(id);
      log({ type: 'study_done', amount: 0, note: def.name + ' 학습 완료 (' + s.done + '/' + def.studyNeed + ')' });
      pushToast('학습 완료 · ' + def.name + ' (' + s.done + '/' + def.studyNeed + ')', 'money');
      checkAchievements();
      emit('study', { id: id, done: s.done });
    }
  }

  function canBuyProperty(id) {
    var def = D.property(id);
    if (!def) return false;
    return studyOf(id).done >= def.studyNeed;
  }

  function buyProperty(id) {
    var def = D.property(id);
    if (!def) return { ok: false, reason: '매물을 찾을 수 없습니다.' };
    if (state.properties.some(function (p) { return p.id === id; })) return { ok: false, reason: '이미 보유한 매물입니다.' };
    if (!canBuyProperty(id)) return { ok: false, reason: '학습이 부족합니다 (' + studyOf(id).done + '/' + def.studyNeed + ')' };
    if (apTotal() < 2) return { ok: false, reason: 'AP 부족 (매입 2 필요)', needAp: true };
    if (state.cash < def.price) return { ok: false, reason: '현금 부족', short: def.price - state.cash };
    state.cash -= def.price;
    state.properties.push({ id: id, boughtTick: now() });
    spendAp(2);
    log({ type: 'property', amount: -def.price, note: def.name + ' 매입' });
    pushToast('매입 완료 · ' + def.name + ' · 일 +' + C.fmtWon(def.dailyRent), 'money');
    unlock('first_property');
    return { ok: true };
  }

  function sellProperty(id) {
    var def = D.property(id);
    var idx = -1;
    state.properties.forEach(function (p, i) { if (p.id === id) idx = i; });
    if (!def || idx < 0) return { ok: false, reason: '보유하지 않은 매물입니다.' };
    var payout = Math.round(def.price * 0.92);
    state.cash += payout;
    state.properties.splice(idx, 1);
    state.slots = state.slots.filter(function (s) { return !(s.type === 'rent' && s.propertyId === id); });
    log({ type: 'property_sell', amount: payout, note: def.name + ' 매도 (중개 8%)' });
    pushToast('매도 완료 · ' + C.fmtWon(payout), 'money');
    return { ok: true, payout: payout };
  }

  function slotCap() { return T.slots - (state.pb.hired ? 1 : 0); }
  function slotUsed() {
    var n = state.slots.length;
    if (state.pb.hired) n += 1;
    return n;
  }

  function toggleManage(id) {
    if (!state.properties.some(function (p) { return p.id === id; })) return { ok: false, reason: '보유하지 않은 매물입니다.' };
    var idx = -1;
    state.slots.forEach(function (s, i) { if (s.type === 'rent' && s.propertyId === id) idx = i; });
    if (idx >= 0) { state.slots.splice(idx, 1); return { ok: true, managing: false }; }
    if (state.slots.length >= slotCap()) return { ok: false, reason: '액션 슬롯이 가득 찼습니다. (비서 1칸 사용 중)' };
    state.slots.push({ type: 'rent', id: C.uid('slot'), propertyId: id });
    return { ok: true, managing: true };
  }

  /* ---------------------------------------------------------------- 기업 */
  function companyStart() {
    if (state.company.stage > 0) return { ok: false, reason: '이미 사업체가 있습니다.' };
    var def = D.COMPANIES[1];
    if (state.cash < def.cost) return { ok: false, reason: '자본금 부족', short: def.cost - state.cash };
    if (apTotal() < 1) return { ok: false, reason: 'AP 부족', needAp: true };
    state.cash -= def.cost;
    state.company.stage = 1; state.company.level = 0;
    spendAp(1);
    log({ type: 'company', amount: -def.cost, note: '개인사업 등록' });
    pushToast('개인사업 등록 완료 · 일 +' + C.fmtWon(def.daily), 'money');
    checkAchievements();
    return { ok: true };
  }

  function companyAdvance() {
    var next = state.company.stage + 1;
    if (next > 3) return { ok: false, reason: '이미 상장사입니다.' };
    var def = D.COMPANIES[next];
    if (state.player.credit < def.credit) return { ok: false, reason: '신용도 ' + def.credit + ' 필요' };
    if (next === 3 && totals().assets < 150000000) return { ok: false, reason: '총자산 1억 5천만 원 필요' };
    if (state.cash < def.cost) return { ok: false, reason: '자금 부족', short: def.cost - state.cash };
    if (apTotal() < 1) return { ok: false, reason: 'AP 부족', needAp: true };
    state.cash -= def.cost;
    state.company.stage = next; state.company.level = 0;
    spendAp(1);
    log({ type: 'company', amount: -def.cost, note: def.name + ' 전환' });
    pushToast(def.name + ' 전환 완료 · 일 +' + C.fmtWon(def.daily), 'money');
    checkAchievements();
    return { ok: true };
  }

  function companyUpgrade() {
    var stage = state.company.stage;
    if (stage <= 0) return { ok: false, reason: '먼저 사업을 시작하세요.' };
    var def = D.COMPANIES[stage];
    if (state.company.level >= def.level) return { ok: false, reason: '이 단계의 최대 레벨입니다.' };
    var cost = Math.round(def.cost * 0.4 * Math.pow(1.9, state.company.level));
    if (state.cash < cost) return { ok: false, reason: '자금 부족', short: cost - state.cash };
    state.cash -= cost;
    state.company.level += 1;
    log({ type: 'company', amount: -cost, note: '직원 채용 · Lv.' + state.company.level });
    pushToast('레벨 업 · Lv.' + state.company.level + ' · 매출 +22%', 'money');
    return { ok: true };
  }

  /* ---------------------------------------------------------------- 애널리스트 */
  function tierOutcome(tier) {
    var r = Math.random();
    var v;
    if (r < 0.10) v = tier.range[0] * (0.6 + Math.random() * 0.4);
    else if (r > 0.96) v = tier.range[1] * (0.6 + Math.random() * 0.4);
    else {
      v = tier.mean + C.randn() * Math.abs(tier.range[1] - tier.mean) / 2.4;
      v = C.clamp(v, tier.range[0], tier.range[1]);
    }
    if (Math.random() < tier.crit) v = v < 0 ? v * 0.5 : v * tier.critMult;
    return v;
  }

  function analystInvest(tierId, stockId, stake) {
    var tier = D.analyst(tierId);
    var def = D.stock(stockId);
    if (!tier) return { ok: false, reason: '애널리스트를 선택하세요.' };
    if (!def) return { ok: false, reason: '종목을 선택하세요.' };
    if (level() < tier.minLv) return { ok: false, reason: 'Lv.' + tier.minLv + '부터 이용할 수 있습니다.' };
    if (state.slots.length >= slotCap()) return { ok: false, reason: '액션 슬롯이 가득 찼습니다.' };
    if (apTotal() < tier.ap) return { ok: false, reason: 'AP 부족 (AP ' + tier.ap + ' 필요)', needAp: true };
    stake = Math.round(stake);
    if (!stake || stake < tier.minStake) return { ok: false, reason: '최소 ' + C.fmtWon(tier.minStake) + '부터 맡길 수 있습니다.' };
    if (stake > state.cash) return { ok: false, reason: '현금이 부족합니다.' };
    state.cash -= stake;
    spendAp(tier.ap);
    state.slots.push({
      type: 'analyst', id: C.uid('slot'), tier: tier.id, stockId: stockId,
      stake: stake, entry: unitPrice(stockId), ticks: T.analystTicks
    });
    state.stats.analystPlays += 1;
    log({ type: 'analyst_open', amount: -stake, stockId: stockId,
      note: tier.name + ' · ' + def.name + ' ' + C.fmtCompact(stake) + ' 위탁' });
    pushToast(tier.name + '에게 위탁 · ' + T.analystTicks + '게임시간 뒤 판정', 'info');
    return { ok: true };
  }

  function resolveAnalyst(s) {
    var tier = D.analyst(s.tier);
    var def = D.stock(s.stockId);
    var outcome = tierOutcome(tier);
    var gross = s.stake * (1 + outcome);
    var payout = Math.max(0, Math.round(gross * (1 - tier.fee)));
    var profit = payout - s.stake;
    state.cash += payout;
    if (profit > 0) {
      state.stats.analystWins += 1;
      if (tier.id === 'midas' && outcome >= 1) unlock('midas_win');
    }
    log({ type: 'analyst', amount: profit, stockId: s.stockId,
      note: tier.name + ' · ' + (def ? def.name : '') + ' ' + C.fmtPct(outcome, 1) + ' · ' + (profit >= 0 ? '+' : '') + C.fmtWon(profit) });
    pushToast(tier.name + ' 판정 · ' + C.fmtPct(outcome, 1) + ' · ' + (profit >= 0 ? '+' : '') + C.fmtWon(profit), profit >= 0 ? 'money' : 'warn');
    emit('analyst', { tier: tier.id, outcome: outcome, profit: profit });
  }

  function analystHint(stockId) {
    var st = state.market.stocks[stockId];
    var def = D.stock(stockId);
    if (!st || !def) return { text: '데이터 없음', dir: 0 };
    var score = st.momentum * 0.7 + ((state.market.sectorMom[def.sector] || 0) * 1.2) + C.randn() * 6;
    var dir = score > 0 ? 1 : -1;
    var strong = Math.abs(score) > 8;
    var up = [
      '수급이 바닥을 다지는 중입니다. 매수 대기 물량이 보입니다.',
      '최근 조정 대비 낙폭이 과했습니다. 반등 여지가 있습니다.'
    ];
    var down = [
      '차익 실현 물량이 남아 있습니다. 단기 조정 가능성이 있습니다.',
      '업종 모멘텀이 식는 국면입니다. 추격 매수는 위험합니다.'
    ];
    var arr = dir > 0 ? up : down;
    return { text: arr[strong ? 0 : 1], dir: dir, strong: strong };
  }

  /* ---------------------------------------------------------------- AI 비서 */
  function pbHire() {
    if (state.pb.hired) return { ok: false, reason: '이미 비서가 있습니다.' };
    var name = C.pick(D.PB_NAMES);
    var stats = {
      grit: 6 + Math.floor(Math.random() * 9),
      resilience: 6 + Math.floor(Math.random() * 9),
      decision: 6 + Math.floor(Math.random() * 9),
      agility: 6 + Math.floor(Math.random() * 9),
      luck: 6 + Math.floor(Math.random() * 9)
    };
    state.pb.hired = true;
    state.pb.name = name;
    state.pb.stats = stats;
    state.pb.rule = { trigger: 'good', pct: 30, active: true };
    state.pb.report = { day: state.clock.day, trades: 0, pnl: 0, notes: [] };
    log({ type: 'pb_hire', amount: 0, note: 'AI 비서 ' + name + ' 고용' });
    pushToast('AI 비서 ' + name + ' 고용 완료 · 슬롯 1칸을 사용합니다', 'money');
    unlock('pb_hire');
    return { ok: true, name: name };
  }

  function pbSetRule(trigger, pct) {
    if (!state.pb.hired) return { ok: false, reason: '먼저 비서를 고용하세요.' };
    var tr = D.pbTrigger(trigger);
    if (!tr) return { ok: false, reason: '규칙을 선택하세요.' };
    pct = C.clamp(Math.round(pct || 30), 10, 80);
    state.pb.rule.trigger = trigger;
    state.pb.rule.pct = pct;
    log({ type: 'pb_rule', amount: 0, note: '비서 규칙 변경 · ' + tr.label + ' ' + pct + '%' });
    return { ok: true };
  }

  function pbToggle() {
    if (!state.pb.hired) return { ok: false, reason: '먼저 비서를 고용하세요.' };
    state.pb.rule.active = !state.pb.rule.active;
    return { ok: true, active: state.pb.rule.active };
  }

  function pbSuccessRate() {
    var s = state.pb.stats;
    return Math.min(0.9, 0.42 + (s.luck + s.decision) * 0.012 + state.pb.lv * 0.01);
  }

  function pbNote(text) {
    var rep = state.pb.report || (state.pb.report = { day: state.clock.day, trades: 0, pnl: 0, notes: [] });
    rep.notes.unshift(text);
    if (rep.notes.length > 8) rep.notes.length = 8;
  }

  function pbBuy(stockId, amountPct) {
    var budget = Math.floor(state.cash * amountPct / 100);
    if (budget < 20000) return null;
    var def = D.stock(stockId);
    var unit = priceOf(stockId);
    if (!def || !unit) return null;
    var qty = Math.floor(budget / (unit * 1.01));
    if (qty <= 0) return null;
    var r = executeBuy(stockId, qty, { by: '[비서] ', free: true });
    return r.ok ? { side: 'buy', stockId: stockId, qty: qty, note: def.name + ' ' + C.num(qty) + '주 매수' } : null;
  }

  function pbSell(stockId, amountPct) {
    var h = state.holdings[stockId];
    if (!h || h.qty <= 0) return null;
    var qty = Math.max(1, Math.floor(h.qty * amountPct / 100));
    var def = D.stock(stockId);
    var r = executeSell(stockId, qty, { by: '[비서] ', free: true });
    if (!r.ok) return null;
    return { side: 'sell', stockId: stockId, qty: qty, profit: r.profit, note: def.name + ' ' + C.num(qty) + '주 매도' };
  }

  function pbTick(newItems) {
    if (!state.pb.hired || !state.pb.rule.active) return;
    if (!state.pb.report) state.pb.report = { day: state.clock.day, trades: 0, pnl: 0, notes: [] };
    var rule = state.pb.rule;
    var tr = D.pbTrigger(rule.trigger);
    if (!tr) return;

    var acted = false;
    var target = null;

    if (rule.trigger === 'good' || rule.trigger === 'bad') {
      var pool = (newItems || []).filter(function (n) {
        return n.stockId && n.tone === (rule.trigger === 'good' ? 'good' : 'bad');
      });
      if (!pool.length) return;
      target = C.pick(pool).stockId;
      if (Math.random() > pbSuccessRate()) {
        pbNote('관망 · ' + D.stock(target).name + ' 신호를 지나쳤습니다');
        return;
      }
      if (tr.side === 'buy') {
        var b = pbBuy(target, rule.pct);
        if (b) { acted = true; pbNote(b.note); }
      } else {
        var s1 = pbSell(target, rule.pct);
        if (s1) { acted = true; pbNote(s1.note + ' (' + (s1.profit >= 0 ? '+' : '') + C.fmtCompact(s1.profit) + ')'); state.pb.report.pnl += s1.profit; }
        else pbNote('보유 없음 · ' + D.stock(target).name);
      }
    } else if (rule.trigger === 'dip') {
      var ids = Object.keys(state.holdings);
      var dips = ids.filter(function (id) {
        var hh = state.holdings[id];
        var avg = hh.cost / hh.qty;
        return priceOf(id) < avg * 0.92;
      });
      if (!dips.length) return;
      target = C.pick(dips);
      if (Math.random() > pbSuccessRate()) { pbNote('관망 · ' + D.stock(target).name + ' 추가 매수 보류'); return; }
      var b2 = pbBuy(target, rule.pct);
      if (b2) { acted = true; pbNote(b2.note + ' (물타기)'); }
    } else if (rule.trigger === 'daily') {
      if (state.clock.hour !== 0) return;
      if (state.flags.pbDailyDay === state.clock.day) return;
      state.flags.pbDailyDay = state.clock.day;
      if (Math.random() > pbSuccessRate()) { pbNote('관망 · 오늘은 분할 매수를 건너뜁니다'); return; }
      var pool2 = D.STOCKS.filter(function (d) { return d.currency === 'KRW'; });
      target = C.pick(pool2).id;
      var b3 = pbBuy(target, rule.pct);
      if (b3) { acted = true; pbNote(b3.note + ' (분할 매수)'); }
    }

    if (acted) {
      state.pb.trades += 1;
      state.pb.exp += 10;
      state.pb.report.trades += 1;
      if (state.pb.exp >= 50 * state.pb.lv) { state.pb.lv += 1; state.pb.exp = 0; pushToast('비서 레벨 업 · Lv.' + state.pb.lv, 'achievement'); }
      emit('pb', state.pb);
    }
  }

  /* ---------------------------------------------------------------- AP */
  function adReward() {
    if (state.ap.adsToday >= T.adPerDay) return { ok: false, reason: '오늘 광고 충전 횟수를 모두 사용했습니다.' };
    state.ap.adsToday += 1;
    state.ap.bonus += T.adAp;
    log({ type: 'ap', amount: T.adAp, note: '광고 시청 · 추가 AP +' + T.adAp });
    pushToast('추가 AP +' + T.adAp + ' 충전 (' + state.ap.adsToday + '/' + T.adPerDay + ')', 'money');
    return { ok: true };
  }

  function midnightReset() { rollDay(); emit('tick', state); emit('state'); }

  function warmNews(n) {
    var pool = D.NEWS.filter(function (x) { return !x.rare; });
    for (var i = 0; i < n; i++) generateNews(C.pick(pool), true);
  }

  function forceNews(opts) {
    opts = opts || {};
    var tpl = {
      tag: opts.tag || '속보', target: 'stock', tone: opts.tone || 'good',
      mag: opts.mag === undefined ? 0.08 : opts.mag,
      stockId: opts.stockId || 'HBE',
      title: opts.title || '{name}, 대규모 수주 계약 체결',
      body: opts.body || '{name}이(가) 대규모 공급 계약을 체결했다고 공시했다.',
      dividend: !!opts.dividend
    };
    return generateNews(tpl);
  }

  /* ---------------------------------------------------------------- 랭킹 */
  function ranking(extra) {
    var list = state.npc.map(function (a) { return { name: a.name, assets: a.assets, me: false, real: false }; });
    var myName = String(state.player.name || '').toLowerCase();
    (extra || []).forEach(function (u) {
      // 내 서버 행은 아래에서 실시간 순자산으로 한 번만 넣는다
      if (myName && String(u.nickname || '').toLowerCase() === myName) return;
      list.push({ name: u.nickname, assets: u.net_worth, me: false, real: true });
    });
    list.push({ name: state.player.name, assets: totals().net, me: true, real: true });
    list.sort(function (a, b) { return b.assets - a.assets; });
    var rank = 1;
    list.forEach(function (r, i) { r.rank = i + 1; if (r.me) rank = i + 1; });
    return { list: list, rank: rank, total: list.length };
  }

  /* ---------------------------------------------------------------- 공유 시장 */
  function marketSnapshot() {
    var stocks = {};
    D.STOCKS.forEach(function (def) {
      var st = state.market.stocks[def.id];
      stocks[def.id] = { p: st.price, c: st.prevClose, m: Math.round(st.momentum * 10) / 10 };
    });
    return {
      game_day: state.clock.day,
      game_hour: state.clock.hour,
      stocks: stocks,
      news: state.news.slice(0, 12),
      fx: Math.round(state.market.fx * 10) / 10,
      index_value: Math.round(state.market.index.val * 100) / 100
    };
  }

  function adoptMarket(row, force) {
    if (!row) return { seeded: false, news: 0 };
    var seeded = false;
    var fresh = !!force || Date.now() - (state.saved || 0) > 120000;
    if (row.stocks && fresh && row.game_day === state.clock.day) {
      D.STOCKS.forEach(function (def) {
        var remote = row.stocks[def.id];
        if (!remote || !remote.p) return;
        var st = state.market.stocks[def.id];
        var prev = st.price;
        st.price = remote.p;
        st.prevClose = remote.c || st.prevClose;
        if (prev) st.momentum = (st.momentum || 0) + C.clamp(remote.p / prev - 1, -0.2, 0.2) * 20;
        seeded = true;
      });
    }
    var added = 0;
    if (Array.isArray(row.news)) {
      var seen = {};
      state.news.forEach(function (n) { seen[n.id] = true; });
      row.news.forEach(function (n) {
        if (!n || !n.id || seen[n.id]) return;
        n.shared = true;
        state.news.unshift(n);
        added += 1;
      });
      state.news.sort(function (a, b) { return (b.tick || 0) - (a.tick || 0); });
      if (state.news.length > 60) state.news.length = 60;
    }
    state.flags.sharedAt = Date.now();
    if (added) emit('sharednews', added);
    return { seeded: seeded, news: added };
  }

  var Game = {
    init: function (st) {
      state = st;
      if (!state.market.sectorMom) state.market.sectorMom = {};
      if (!state.market.crash) state.market.crash = {};
      if (!state.nextNewsTick) state.nextNewsTick = state.clock.tick + 2 + Math.floor(Math.random() * 3);
    },
    get state() { return state; },
    on: on, emit: emit,
    unitPrice: unitPrice, priceOf: priceOf, unitLabel: unitLabel,
    holding: holding, sharesOutstanding: sharesOutstanding, membershipRatio: membershipRatio,
    totals: totals, level: level, apTotal: apTotal, apCostTrade: apCostTrade, spendAp: spendAp,
    tick: tick, buy: buy, sell: sell,
    deposit: deposit, withdraw: withdraw, loanLimit: loanLimit, takeLoan: takeLoan, repayLoan: repayLoan,
    attendance: attendance,
    studyOf: studyOf, startStudy: startStudy, canBuyProperty: canBuyProperty,
    buyProperty: buyProperty, sellProperty: sellProperty, toggleManage: toggleManage,
    slotCap: slotCap, slotUsed: slotUsed,
    companyStart: companyStart, companyAdvance: companyAdvance, companyUpgrade: companyUpgrade,
    analystInvest: analystInvest, analystHint: analystHint, tierOutcome: tierOutcome,
    pbHire: pbHire, pbSetRule: pbSetRule, pbToggle: pbToggle, pbSuccessRate: pbSuccessRate,
    adReward: adReward, midnightReset: midnightReset, warmNews: warmNews,
    forceNews: forceNews, ranking: ranking,
    checkAchievements: checkAchievements,
    crashLevel: crashLevel, crashLabel: crashLabel, delistStock: delistStock,
    daySummary: daySummary, marketSnapshot: marketSnapshot, adoptMarket: adoptMarket,
    autoLiquidate: autoLiquidate
  };

  root.Game = Game;
})(window);
