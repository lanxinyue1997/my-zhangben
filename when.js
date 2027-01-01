/*
 * when.js —— 看哪一段时间：左右翻的月份、「按月 / 按年 / 自定义」、整月的日历
 */
(function () {
  'use strict';
  var A = window.App, C = window.Core, S = window.Store, I = window.Icons, st = A.state, $ = A.$, esc = A.esc, money = A.money;
  var P = null, Q = null;   // P：挑时间的弹层；Q：日历页

  function set(g) { st.range = g; A.closeSheet(); A.sel(null); A.refresh(); window.scrollTo(0, 0); }
  /** 往前、往后挪一格。挪不动就回 null（不翻到还没到的日子去） */
  function move(g, n) {
    var t = A.today(), r = null;
    if (g.t === 'month') r = { t: 'month', ym: C.shiftMonth(g.ym, n) };
    else if (g.t === 'year') r = { t: 'year', y: String(+g.y + n) };
    else if (g.t === 'span') { var len = C.daysBetween(g.from, g.to) + 1; r = { t: 'span', from: C.addDays(g.from, n * len), to: C.addDays(g.to, n * len) }; }
    return !r || (r.ym || r.y || r.from) > t.slice(0, r.t === 'month' ? 7 : r.t === 'year' ? 4 : 10) ? null : r;
  }
  function full(g) { return g.t === 'month' ? g.ym.slice(0, 4) + '年' + Number(g.ym.slice(5)) + '月' : g.t === 'year' ? g.y + '年' : g.t === 'all' ? '全部时间' : C.rangeName(g, A.today()); }
  function arrows(g, name, act, label) {
    return '<div class="pg"><button class="pg-a" data-act="' + act + '" data-arg="-1" aria-label="往前"' + (move(g, -1) ? '' : ' disabled') + '>' + I.svg('left', 18, 2.6) + '</button><button class="pg-t" data-act="' + name + '" aria-label="' + label + '">' + full(g) + I.svg('down', 14, 2.6) + '</button><button class="pg-a" data-act="' + act + '" data-arg="1" aria-label="往后"' + (move(g, 1) ? '' : ' disabled') + '>' + I.svg('right', 18, 2.6) + '</button></div>';
  }
  /** 顶栏第二行：‹ 2026年12月 ›　回本月　日历 */
  A.pager = function () {
    var g = st.range, d = A.defRange(A.book()), away = JSON.stringify(g) !== JSON.stringify(d);
    return '<div class="when' + (g.t === 'span' ? ' long' : '') + '">' + arrows(g, 'when', 'shift', '挑时间，现在看的是' + full(g)) + '<span class="sp"></span>' + (away ? '<button class="pg-b" data-act="home">' + (d.t === 'all' ? '看全部' : '回本月') + '</button>' : '') + '<button class="ib" data-act="cal" aria-label="看日历">' + I.svg('cal', 23) + '</button></div>';
  };
  A.on('shift', function (n) { var g = move(st.range, +n); if (g) set(g); });
  A.on('home', function () { set(A.defRange(A.book())); });
  A.on('month', function (m) { if (P && P.cal) { Q.ym = m; Q.day = null; P = null; A.closeSheet(); sync(); return; } set({ t: 'month', ym: m }); });
  A.on('year', function (y) { set({ t: 'year', y: y }); });
  A.on('all', function () { set({ t: 'all' }); });

  // =====================================================
  //  挑时间：按月 / 按年 / 自定义 / 全部
  // =====================================================
  A.on('when', function () {
    var g = st.range, t = A.today();
    P = { tab: g.t === 'year' || g.t === 'all' ? 'year' : g.t === 'span' ? 'span' : 'month', y: (g.ym || g.y || g.to || t).slice(0, 4), from: g.from || '', to: g.to || '', ym: (g.to || g.ym || t).slice(0, 7), side: 'from' }; draw();
  });
  A.on('whenTab', function (k) { P.tab = k; draw(); });
  A.on('yr', function (y) { P.y = String(y); draw(); });
  function level(d) { var k = A.book().kind; return !d ? 0 : k === 'invest' || k === 'biz' ? Math.abs(d.in - d.out) : d.out || d.in; }
  function short(fen) { var y = Math.round(fen / 100), a = Math.abs(y); return a >= 10000 ? Math.round(y / 1000) / 10 + '万' : String(y); }
  function tile(act, arg, name, d, mx, on, off) {
    var k = A.book().kind;
    return '<button class="mo" data-act="' + act + '" data-arg="' + arg + '"' + (off ? ' disabled' : '') + ' aria-pressed="' + on + '" style="--v:' + Math.round(level(d) / mx * 92) + '%"><b>' + name + '</b><small>' + (d ? short(k === 'invest' || k === 'biz' ? d.in - d.out : d.out || d.in) : '–') + '</small></button>';
  }
  function yearNav(y, max) { return '<div class="yr"><button class="pg-a" data-act="yr" data-arg="' + (+y - 1) + '" aria-label="前一年">' + I.svg('left', 18, 2.6) + '</button><b>' + y + '年</b><button class="pg-a" data-act="yr" data-arg="' + (+y + 1) + '"' + (y >= max ? ' disabled' : '') + ' aria-label="后一年">' + I.svg('right', 18, 2.6) + '</button></div>'; }
  function most(l) { return Math.max.apply(null, l.map(level).concat(1)); }
  function draw() {
    var g = st.range, t = A.today(), h = '', cur = P.cal ? { t: 'month', ym: Q.ym } : g;
    if (!P.cal) h += '<div class="w-t" role="tablist">' + [['month', '按月'], ['year', '按年'], ['span', '自定义']].map(function (x) { return '<button role="tab" data-act="whenTab" data-arg="' + x[0] + '" aria-selected="' + (x[0] === P.tab) + '">' + x[1] + '</button>'; }).join('') + '<button role="tab" data-act="all" aria-selected="false">全部</button></div>';
    if (P.tab === 'month') {
      var M = C.summary(A.records({ t: 'year', y: P.y })).months, mx = most(Object.keys(M).map(function (m) { return M[m]; }));
      h += yearNav(P.y, t.slice(0, 4)) + '<div class="mos">'; for (var i = 1; i <= 12; i++) { var ym = P.y + '-' + C.pad(i); h += tile('month', ym, i + '月', M[ym], mx, cur.t === 'month' && cur.ym === ym, ym > t.slice(0, 7) && !M[ym]); } h += '</div>';
    } else if (P.tab === 'year') {
      var all = C.summary(A.records({ t: 'all' })), Y = {}; Object.keys(all.months).forEach(function (m) { var y = m.slice(0, 4), d = Y[y] || (Y[y] = { in: 0, out: 0 }); d.in += all.months[m].in; d.out += all.months[m].out; });
      var lo = Math.min(+(all.first || t).slice(0, 4), +t.slice(0, 4) - 2), ys = []; for (var y = +t.slice(0, 4); y >= lo; y--) ys.push(String(y));
      var my = most(ys.map(function (x) { return Y[x]; }).filter(Boolean)); h += '<div class="mos y">' + ys.map(function (x) { return tile('year', x, x + '年', Y[x], my, g.t === 'year' && g.y === x); }).join('') + '</div>';
    } else {
      var ok = P.from && P.to;
      h += '<div class="se">' + [['from', '从'], ['to', '到']].map(function (x) { return '<button data-act="spSide" data-arg="' + x[0] + '" aria-pressed="' + (P.side === x[0]) + '"><small>' + x[1] + '</small><b>' + (P[x[0]] ? P[x[0]].slice(0, 4) + '.' + Number(P[x[0]].slice(5, 7)) + '.' + Number(P[x[0]].slice(8)) : '选一天') + '</b></button>'; }).join(I.svg('right', 18)) + '</div>' +
        '<div class="ws pick">' + [['7', '近 7 天'], ['30', '近 30 天'], ['90', '近 90 天'], ['365', '近一年']].map(function (x) { return '<button class="chip" data-act="spQ" data-arg="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<div class="yr"><button class="pg-a" data-act="spM" data-arg="-1" aria-label="上个月">' + I.svg('left', 18, 2.6) + '</button><b>' + full({ t: 'month', ym: P.ym }) + '</b><button class="pg-a" data-act="spM" data-arg="1"' + (P.ym >= t.slice(0, 7) ? ' disabled' : '') + ' aria-label="下个月">' + I.svg('right', 18, 2.6) + '</button></div><div class="cal">' + week();
      var lead = first(P.ym); for (var e = 0; e < lead; e++) h += '<span></span>';
      for (var n = 1; n <= C.monthDays(P.ym); n++) { var d = P.ym + '-' + C.pad(n); h += '<button data-act="spD" data-arg="' + d + '"' + (d > t ? ' disabled' : '') + ' class="' + (d === t ? 'now ' : '') + (ok && d > P.from && d < P.to ? 'mid-d' : '') + '" aria-pressed="' + (d === P.from || d === P.to) + '">' + n + '</button>'; }
      h += '</div><button class="btn ink wide" data-act="spGo"' + (ok ? '' : ' disabled') + '>' + (ok ? '看这 ' + (C.daysBetween(P.from, P.to) + 1) + ' 天' : '先选两天') + '</button>';
    }
    var top = $('mask').hidden ? 0 : $('sheet').scrollTop; A.sheet(h); $('sheet').scrollTop = top;
  }
  function week() { return '日一二三四五六'.split('').map(function (w) { return '<small>' + w + '</small>'; }).join(''); }
  function first(ym) { return '日一二三四五六'.indexOf(C.weekday(ym + '-01')); }
  A.on('spSide', function (k) { P.side = k; if (P[k]) P.ym = P[k].slice(0, 7); draw(); });
  A.on('spM', function (n) { P.ym = C.shiftMonth(P.ym, +n); draw(); });
  A.on('spQ', function (n) { P.to = A.today(); P.from = C.addDays(P.to, 1 - n); P.ym = P.to.slice(0, 7); draw(); });
  A.on('spD', function (d) {
    P[P.side] = d;
    if (P.from && P.to && P.from > P.to) { if (P.side === 'from') P.to = ''; else { P.to = P.from; P.from = d; } }   // 点反了就替人换过来
    P.side = P.side === 'from' ? 'to' : 'from'; draw();
  });
  A.on('spGo', function () { set({ t: 'span', from: P.from, to: P.to }); });

  // =====================================================
  //  日历：整月的格子，花得越多颜色越深
  // =====================================================
  function closeCal() { Q = null; A.closeFull('calv', closeCal); }
  A.on('calX', closeCal);
  A.on('cal', function () {
    var g = st.range, t = A.today(), e = A.full('calv', '日历', closeCal), ym = g.t === 'month' && A.book().kind !== 'loan' ? g.ym : g.t === 'span' ? g.to.slice(0, 7) : t.slice(0, 7); Q = { ym: ym, day: null }; A.calendar();
    var x0 = null, y0 = 0; e.addEventListener('touchstart', function (v) { x0 = v.touches[0].clientX; y0 = v.touches[0].clientY; }, { passive: true });
    e.addEventListener('touchend', function (v) { if (x0 === null) return; var dx = v.changedTouches[0].clientX - x0, dy = v.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) A.run('calS', dx > 0 ? -1 : 1); }, { passive: true });
  });
  /** 日历里翻到哪个月，外面也跟到哪个月 */
  function sync() { if (A.book().kind !== 'loan') st.range = { t: 'month', ym: Q.ym }; A.sel(null); A.refresh(); }
  A.on('calS', function (n) { var g = move({ t: 'month', ym: Q.ym }, +n); if (g) { Q.ym = g.ym; Q.day = null; sync(); } });
  A.on('calT', function () { P = { tab: 'month', y: Q.ym.slice(0, 4), cal: true }; draw(); });
  A.on('calNow', function () { Q.ym = A.today().slice(0, 7); Q.day = A.today(); sync(); });
  A.on('calP', function (d) { Q.day = d; A.calendar(); });
  A.on('calAdd', function () { window.Entry.open({ date: Q.day }); });
  A.calendar = function () {
    var e = $('calv'); if (!e || !Q) return;
    var b = A.book(), k = b.kind, N = C.KINDS[k].dirs, t = A.today(), list = C.pick(S.get().records, b.id, { t: 'month', ym: Q.ym }).sort(C.byDateDesc), sum = C.summary(list), n = C.monthDays(Q.ym), ds = Object.keys(sum.days).sort(), keep = e.querySelector('.cv-b') ? e.querySelector('.cv-b').scrollTop : 0;
    if (!Q.day) Q.day = Q.ym === t.slice(0, 7) ? t : ds[ds.length - 1] || Q.ym + '-01';
    A.skin(k, e);
    var outs = ds.map(function (d) { return sum.days[d].out; }).filter(Boolean).sort(function (x, y) { return x - y; }), at = function (q) { return outs[Math.floor((outs.length - 1) * q)] || 0; }, L = [at(0.5), at(0.8), at(0.95)], h = '';
    for (var i = first(Q.ym); i > 0; i--) h += '<span class="cd o">' + cell(C.addDays(Q.ym + '-01', -i)) + '</span>';
    for (var d = 1; d <= n; d++) {
      var date = Q.ym + '-' + C.pad(d), x = sum.days[date], lv = x ? x.in > x.out ? 'in' : 'l' + (x.out > L[2] ? 4 : x.out > L[1] ? 3 : x.out > L[0] ? 2 : 1) : '';
      h += '<button class="cd ' + lv + '" data-act="calP" data-arg="' + date + '" aria-pressed="' + (date === Q.day) + '"' + (date > t && !x ? ' disabled' : '') + ' aria-label="' + A.dayName(date) + (x ? (x.out ? '，' + N.out + C.fmt(x.out) : '') + (x.in ? '，' + N.in + C.fmt(x.in) : '') : '') + '">' + cell(date, x, t) + '</button>';
    }
    for (var z = 1; (first(Q.ym) + n + z - 1) % 7; z++) h += '<span class="cd o">' + cell(C.addDays(Q.ym + '-' + C.pad(n), z)) + '</span>';
    var day = list.filter(function (r) { return r.date === Q.day; }), D = sum.days[Q.day] || { in: 0, out: 0 }, net = { loan: '进出相差', gift: '收送相差' }[k] || C.KINDS[k].net;
    e.innerHTML = '<div class="cv-h"><div class="bar"><button class="ib bk-x" data-act="calX" aria-label="返回">' + I.svg('left', 24) + '</button><b class="cv-n">日历</b><span class="sp"></span><button class="pill" data-act="books" aria-label="换账本，现在是' + esc(b.name) + '">' + I.color(C.KINDS[k].icon, 20) + '<b>' + esc(b.name) + '</b>' + I.svg('down', 16, 2.4) + '</button></div>' +
      '<div class="when">' + arrows({ t: 'month', ym: Q.ym }, 'calT', 'calS', '挑一个月') + '<span class="sp"></span>' + (Q.ym === t.slice(0, 7) && Q.day === t ? '' : '<button class="pg-b" data-act="calNow">回今天</button>') + '</div></div>' +
      '<div class="cv-b"><div class="card cv-c"><div class="cds"><small>' + '日一二三四五六'.split('').join('</small><small>') + '</small>' + h + '</div><div class="g3">' + [['out', N.out], ['in', N.in]].map(function (o) { return '<div><small>' + o[1] + '</small><b class="' + A.tone(k, o[0]) + '">' + money(sum[o[0] + 'Fen']) + '</b></div>'; }).join('') + '<div><small>' + net + '</small><b class="' + A.tone(k, 'net', sum.net) + '">' + money(sum.net) + '</b></div></div></div>' +
      '<div class="card day"><div class="d-h">' + A.dayHead(Q.day) + '<span class="d-s">' + (D.in ? '<em>' + N.in + '<b class="' + A.tone(k, 'in') + '">' + C.fmt(D.in) + '</b></em>' : '') + (D.out ? '<em>' + N.out + '<b class="' + A.tone(k, 'out') + '">' + C.fmt(D.out) + '</b></em>' : '') + '</span></div>' + (day.length ? day.map(function (r) { return A.row(r); }).join('') : '<p class="hint mid cv-0">这天没有账</p>') +
      (Q.day > t ? '' : '<button class="more" data-act="calAdd">' + I.svg('plus', 17, 2.4) + '记到这天</button>') + '</div></div>';
    e.querySelector('.cv-b').scrollTop = keep;
  };
  function cell(date, x, t) {
    return '<b>' + (date === t ? '今' : Number(date.slice(8))) + '</b>' + (x ? (x.in ? '<i class="p">+' + amt(x.in) + '</i>' : '') + (x.out ? '<i>-' + amt(x.out) + '</i>' : '') : '<small>' + C.lunarName(date) + '</small>');
  }
  /** 格子窄：上千就不写零头 */
  function amt(fen) { var y = fen / 100; return y >= 100000 ? Math.round(y / 1000) / 10 + '万' : y >= 1000 ? String(Math.round(y)) : String(Math.round(y * 100) / 100); }
})();
