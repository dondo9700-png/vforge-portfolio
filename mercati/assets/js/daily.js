/* ============================================================
   MERCATI — daily.js
   MERCATI DAILY 지면 데이터 + SNS 공유용 PNG 카드 (Canvas 직접 그리기)
   ============================================================ */
(function (root) {
  'use strict';
  var C = root.CFG, D = root.DATA;

  function pct(st) { return st && st.prevClose ? st.price / st.prevClose - 1 : 0; }

  function movers(G) {
    var arr = D.STOCKS.map(function (def) {
      var st = G.state.market.stocks[def.id];
      return { def: def, st: st, pct: pct(st), mom: st.momentum || 0 };
    });
    arr.sort(function (a, b) { return (b.pct + b.mom * 0.01) - (a.pct + a.mom * 0.01); });
    return { hot: arr.slice(0, 3), cold: arr.slice(-3).reverse() };
  }

  function forecastProperty(G) {
    var day = G.state.clock.day;
    var pool = D.PROPERTIES;
    var pick = pool[(day * 3 + 1) % pool.length];
    var yieldPct = pick.dailyRent / pick.price * 100;
    var up = (day % 3) !== 0;
    return {
      def: pick,
      up: up,
      line: up ? '토지·임대 수요가 붙으며 이번 주 상승 전망' : '공실 우려로 단기 조정, 학습 후 접근 권장',
      yieldPct: yieldPct
    };
  }

  function build(G) {
    var m = movers(G);
    var s = G.daySummary();
    var t = G.totals();
    var rank = G.ranking(root.__mercatiRanking || []);
    var rep = G.state.pb.report && G.state.pb.report.trades ? G.state.pb.report :
      (G.state.pb.history && G.state.pb.history[0]) || null;
    var headlines = G.state.news.slice(0, 5);
    return {
      issue: 432 + G.state.clock.day,
      day: G.state.clock.day,
      hour: G.state.clock.hour,
      hot: m.hot,
      cold: m.cold,
      forecast: forecastProperty(G),
      headlines: headlines,
      settlement: s,
      totals: t,
      rank: rank,
      pb: rep,
      head: headlines[0] || null,
      level: G.level(),
      name: G.state.player.name
    };
  }

  /* ------------------------------------------------------------ 공유 카드 */
  function wrap(ctx, text, maxWidth) {
    var words = String(text).split(' ');
    var lines = [], line = '';
    words.forEach(function (w) {
      var test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; }
      else line = test;
    });
    if (line) lines.push(line);
    return lines;
  }

  function draw(G) {
    var d = build(G);
    var cv = document.createElement('canvas');
    cv.width = 1080; cv.height = 1350;
    var x = cv.getContext('2d');
    var PAPER = '#F4EFE3', INK = '#14171C', MUTED = '#5C5A52', RED = '#C0392B', BLUE = '#2B5FA8', BRASS = '#8A6E2F';

    x.fillStyle = PAPER; x.fillRect(0, 0, 1080, 1350);
    // 종이 결
    x.globalAlpha = 0.05;
    for (var gy = 0; gy < 1350; gy += 4) {
      x.fillStyle = gy % 8 === 0 ? '#8A7A55' : '#000000';
      x.fillRect(0, gy, 1080, 1);
    }
    x.globalAlpha = 1;

    function txt(s, px, py, font, color, align, spacing) {
      x.font = font;
      x.fillStyle = color || INK;
      x.textAlign = align || 'left';
      if (spacing !== undefined) { try { x.letterSpacing = spacing; } catch (e) {} }
      x.fillText(String(s), px, py);
      if (spacing !== undefined) { try { x.letterSpacing = '0px'; } catch (e) {} }
    }

    // masthead
    x.strokeStyle = INK; x.lineWidth = 3;
    x.beginPath(); x.moveTo(60, 54); x.lineTo(1020, 54); x.stroke();
    txt('MERCATI DAILY', 540, 158, '800 92px Pretendard, sans-serif', INK, 'center', '10px');
    txt('자본의 도시 · 메르카티 데일리', 540, 200, '500 27px Pretendard, sans-serif', MUTED, 'center', '3px');
    x.lineWidth = 1.5; x.beginPath(); x.moveTo(60, 222); x.lineTo(1020, 222); x.stroke();
    x.lineWidth = 1; x.beginPath(); x.moveTo(60, 229); x.lineTo(1020, 229); x.stroke();

    txt('제 ' + d.issue + ' 호', 60, 270, '600 26px Pretendard, sans-serif', INK);
    txt('D+' + d.day + ' · ' + C.fmtClock(d.hour), 540, 270, '500 26px Pretendard, sans-serif', MUTED, 'center');
    txt(d.name, 1020, 270, '600 26px Pretendard, sans-serif', INK, 'right');

    // 순자산
    x.fillStyle = 'rgba(20,23,28,0.035)'; x.fillRect(60, 300, 960, 236);
    txt('오늘의 순자산 · NET WORTH', 88, 348, '600 24px Pretendard, sans-serif', MUTED, 'left', '2px');
    txt(C.fmtCompact(d.totals.net) + ' 원', 88, 452, '800 84px Pretendard, sans-serif', INK);
    var up = d.settlement.delta >= 0;
    txt((up ? '▲ +' : '▼ -') + C.fmtCompact(Math.abs(d.settlement.delta)) + ' (' + C.fmtPct(d.settlement.pct) + ')', 88, 502, '700 34px Pretendard, sans-serif', up ? RED : BLUE);
    txt('Lv.' + d.level + ' · 자산가 순위 ' + d.rank.rank + '위 / ' + d.rank.total + '명 · 오늘 거래 ' + d.settlement.trades + '회', 88, 528, '500 23px Pretendard, sans-serif', MUTED);

    x.strokeStyle = INK; x.lineWidth = 1;
    x.beginPath(); x.moveTo(60, 566); x.lineTo(1020, 566); x.stroke();

    // 유망주 / 조심주
    txt('오늘의 유망주', 60, 606, '800 30px Pretendard, sans-serif', RED, 'left', '1px');
    txt('오늘의 조심주', 560, 606, '800 30px Pretendard, sans-serif', BLUE, 'left', '1px');
    var y0 = 654;
    d.hot.forEach(function (r, i) {
      var yy = y0 + i * 62;
      txt((i + 1) + '. ' + r.def.name, 60, yy, '700 30px Pretendard, sans-serif', INK);
      txt(r.def.ticker, 380, yy, '500 22px Pretendard, sans-serif', MUTED, 'right');
      txt(C.fmtPct(r.pct), 520, yy, '700 30px Pretendard, sans-serif', RED, 'right');
    });
    d.cold.forEach(function (r, i) {
      var yy = y0 + i * 62;
      txt((i + 1) + '. ' + r.def.name, 560, yy, '700 30px Pretendard, sans-serif', INK);
      txt(r.def.ticker, 880, yy, '500 22px Pretendard, sans-serif', MUTED, 'right');
      txt(C.fmtPct(r.pct), 1020, yy, '700 30px Pretendard, sans-serif', BLUE, 'right');
    });

    x.strokeStyle = INK;
    x.beginPath(); x.moveTo(60, 860); x.lineTo(1020, 860); x.stroke();
    x.lineWidth = 3; x.beginPath(); x.moveTo(60, 866); x.lineTo(1020, 866); x.stroke();

    // 헤드라인
    if (d.head) {
      var hx = d.head;
      txt(hx.tag + (hx.truth === '허위' ? ' · 허위공시' : '') , 60, 906, '700 22px Pretendard, sans-serif', BRASS, 'left', '2px');
      x.font = '800 40px Pretendard, sans-serif';
      var lines = wrap(x, hx.title, 940);
      lines.slice(0, 2).forEach(function (ln, i) { txt(ln, 60, 962 + i * 48, '800 40px Pretendard, sans-serif', INK); });
      x.font = '400 24px Pretendard, sans-serif';
      var bl = wrap(x, hx.body, 940);
      bl.slice(0, 2).forEach(function (ln, i) { txt(ln, 60, 1062 + i * 34, '400 24px Pretendard, sans-serif', MUTED); });
    }

    // 부동산 + 비서
    x.fillStyle = 'rgba(20,23,28,0.04)'; x.fillRect(60, 1128, 470, 128);
    txt('부동산 전망', 84, 1164, '700 22px Pretendard, sans-serif', BRASS, 'left', '2px');
    txt(d.forecast.def.name, 84, 1200, '800 30px Pretendard, sans-serif', INK);
    txt((d.forecast.up ? '▲ ' : '▼ ') + d.forecast.line, 84, 1232, '500 21px Pretendard, sans-serif', d.forecast.up ? RED : BLUE);

    x.fillStyle = 'rgba(20,23,28,0.04)'; x.fillRect(550, 1128, 470, 128);
    txt('어제의 비서', 574, 1164, '700 22px Pretendard, sans-serif', BRASS, 'left', '2px');
    if (d.pb) {
      txt((d.pb.trades || 0) + '건 체결 · ' + ((d.pb.pnl || 0) >= 0 ? '+' : '') + C.fmtCompact(d.pb.pnl || 0) + '원', 574, 1204, '800 30px Pretendard, sans-serif', INK);
      txt('자동매매 리포트', 574, 1234, '500 21px Pretendard, sans-serif', MUTED);
    } else {
      txt('비서 대기 중', 574, 1204, '800 30px Pretendard, sans-serif', INK);
      txt('MERCATI에서 고용할 수 있습니다', 574, 1234, '500 21px Pretendard, sans-serif', MUTED);
    }

    // footer
    x.strokeStyle = INK; x.lineWidth = 1; x.beginPath(); x.moveTo(60, 1284); x.lineTo(1020, 1284); x.stroke();
    txt('MERCATI — 자본의 도시', 60, 1320, '700 24px Pretendard, sans-serif', INK);
    txt(C.BRAND.site, 1020, 1320, '500 24px Pretendard, sans-serif', MUTED, 'right');
    return cv;
  }

  function fileName(G) {
    return 'mercati_daily_D' + G.state.clock.day + '.png';
  }

  function download(G) {
    var cv = draw(G);
    var dl = function (url) {
      var a = document.createElement('a');
      a.href = url;
      a.download = fileName(G);
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { document.body.removeChild(a); }, 100);
    };
    if (cv.toBlob) {
      return new Promise(function (resolve) {
        cv.toBlob(function (blob) {
          if (!blob) { dl(cv.toDataURL('image/png')); resolve(cv); return; }
          var url = URL.createObjectURL(blob);
          dl(url);
          setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
          resolve(cv);
        }, 'image/png');
      });
    }
    dl(cv.toDataURL('image/png'));
    return Promise.resolve(cv);
  }

  root.Daily = { build: build, draw: draw, download: download, fileName: fileName };
})(window);
