/*
 * pages.js —— 「明细」和「统计」两页，还有换账本、选月份、按人看、搜索
 */
(function () {
  'use strict';
  var A = window.App, C = window.Core, S = window.Store, I = window.Icons, st = A.state, esc = A.esc, $ = A.$, money = A.money;
  var more = {};   // 哪些卡片点开了「看全部」
  var V = { trend: 'out', rank: 'out', top: 'out', sel: null };

  // ---------- 红底以外的那块墨色顶栏：账本、时间段、大数字 ----------
  function bar(extra) {
    var b = A.book();
    return '<div class="bar"><button class="pill" data-act="books" aria-label="换账本，现在是' + esc(b.name) + '">' + I.color(C.KINDS[b.kind].icon, 20) + '<b>' + esc(b.name) + '</b>' + I.svg('down', 16, 2.4) + '</button><span class="sp"></span>' + (extra || '') +
      '<button class="ib" data-act="search" aria-label="搜索">' + I.svg('search', 22) + '</button></div>';
  }
  function segs() {
    var g = st.range, m = A.today().slice(0, 7), cur = g.t === 'all' ? 'all' : g.t === 'year' ? (g.y === m.slice(0, 4) ? 'year' : '') : g.ym === m ? 'now' : g.ym === C.shiftMonth(m, -1) ? 'last' : '';
    return A.seg('range', cur, [['now', '本月'], ['last', '上月'], ['year', '全年'], ['all', '全部']]);
  }
  A.on('range', function (k) {
    var m = A.today().slice(0, 7); V.sel = null;
    st.range = k === 'all' ? { t: 'all' } : k === 'year' ? { t: 'year', y: m.slice(0, 4) } : { t: 'month', ym: k === 'last' ? C.shiftMonth(m, -1) : m };
    A.refresh();
  });
  function label(word) { return '<button class="h-lbl" data-act="months">' + C.rangeName(st.range, A.today()) + word + I.svg('down', 15, 2.4) + '</button>'; }
  function cell(name, html) { return '<div><small>' + name + '</small><b>' + html + '</b></div>'; }

  /** 每种账本顶上放什么：[大数字的名字, 大数字, 下面几个小数] */
  function hero(b, sum, list) {
    var k = b.kind;
    if (k === 'gift') return ['送出', money(sum.outFen), [cell('收到', money(sum.inFen)), cell('收送相差', money(sum.net, true)), cell('来往', C.people(list).length + '<u>人</u>')]];
    if (k === 'invest') return ['收益', money(sum.net, true), [cell('赚了', money(sum.inFen)), cell('亏了', money(sum.outFen)), cell('记了', sum.n + '<u>笔</u>')]];
    if (k === 'biz') return [sum.net < 0 ? '亏了' : '赚了', money(Math.abs(sum.net)), [cell('收入', money(sum.inFen)), cell('成本', money(sum.outFen)), cell('记了', sum.n + '<u>笔</u>')]];
    var days = C.rangeDays(st.range, A.today(), firstDate());
    return ['支出', money(sum.outFen), [cell('收入', money(sum.inFen)), cell('结余', money(sum.net)), cell('日均支出', money(days ? Math.round(sum.outFen / days) : 0))]];
  }
  function firstDate() { return C.summary(A.records({ t: 'all' })).first; }

  function quip(b, sum) {
    var g = st.range, now = A.today(), isNow = g.t === 'month' && g.ym === now.slice(0, 7), all = S.get().records;
    var prev = g.t === 'month' ? C.summary(C.pick(all, b.id, { t: 'month', ym: C.shiftMonth(g.ym, -1) })).outFen : 0;
    return C.quip({
      total: all.filter(function (r) { return !r.deleted; }).length, hour: new Date().getHours(), isNow: isNow, cats: sum.cats.out, inFen: sum.inFen, outFen: sum.outFen, prevOut: prev,
      todayN: C.pick(all, b.id, g).filter(function (r) { return r.date === now; }).length, seed: Number(now.slice(8)) + new Date().getHours() + (V.poke || 0)
    });
  }
  A.on('poke', function () { V.poke = (V.poke || 0) + 1; A.refresh(); });

  // =====================================================
  //  明细
  // =====================================================
  A.pages.list = function (el) {
    var b = A.book(), k = b.kind, list = A.records().sort(C.byDateDesc), sum = C.summary(list), head, body = '';
    if (k === 'loan') {
      var all = A.records({ t: 'all' }).sort(C.byDateDesc), L = C.loans(all);
      head = '<div class="hero"><div class="h-l"><div class="h-lbl">别人还欠我</div><div class="h-num">' + money(L.owedFen) + '</div></div>' + catBtn('side') + '</div>' +
        '<div class="h-stats two">' + cell('我还欠别人', money(L.oweFen)) + cell('没清的', (L.owed.length + L.owe.length) + '<u>人</u>') + '</div>';
      body = loanCards(L) + days(all);
      list = all;
    } else {
      var h = hero(b, sum, list);
      head = segs() + '<div class="hero"><div class="h-l">' + label(h[0]) + '<div class="h-num">' + h[1] + '</div></div>' + catBtn(st.range.t === 'month' && sum.net > 0 && sum.outFen ? 'happy' : 'side') + '</div>' +
        (k === 'daily' || k === 'plain' ? '<button class="say" data-act="poke">' + esc(quip(b, sum)) + '</button>' : '') + '<div class="h-stats">' + h[2].join('') + '</div>';
      if (k === 'gift' && list.length) body += peopleCard(list);
      if (k === 'invest' && list.length) body += productCard(list);
      if (k === 'biz' && (sum.putFen || sum.shareFen)) body += capCard(sum);
      body += days(list, sum);
    }
    if (!list.length) body = empty(b);
    el.innerHTML = '<header class="head">' + bar() + head + '</header><div class="body">' + backupCard() + body + '</div>';
  };
  function catBtn(mood) { return '<button class="h-cat" data-act="ai" aria-label="找小砚">' + I.cat(74, mood) + '</button>'; }
  function empty(b) {
    var has = C.pick(S.get().records, b.id, { t: 'all' }).length, k = b.kind;
    var eg = { daily: '“午饭 32，打车 18”', gift: '“小王结婚随了 600”', invest: '“基金赚了 120”', loan: '“阿玲借了我 500”', biz: '“货款 3000，运费 260”', plain: '“买设备 800”' }[k];
    return '<div class="card empty">' + I.cat(96, 'sleep') + '<b>' + (has ? '这一段没有账' : '这本还是空的') + '</b><p>' + (has ? '换个时间看看' : '点「＋」记一笔，或者对我说' + eg) + '</p>' +
      (has ? '' : '<button class="btn ink" data-act="ai">' + I.svg('spark', 18) + '说一句就记上</button>') + '</div>';
  }
  /** 按天列；太多了（看全年、全部时）就先按月列，点一下进那个月 */
  function days(list, sum) {
    if (!list.length) return '';
    if (st.range.t !== 'month' && list.length > 120 && sum) {
      var ms = {}; list.forEach(function (r) { var m = r.date.slice(0, 7); ms[m] = (ms[m] || 0) + 1; });
      return '<div class="card"><h2>每个月</h2>' + Object.keys(ms).sort().reverse().map(function (m) {
        var d = sum.months[m] || { in: 0, out: 0 };
        return '<button class="row mon" data-act="month" data-arg="' + m + '"><span class="r-m"><b>' + m.slice(0, 4) + ' 年 ' + Number(m.slice(5)) + ' 月</b><small>' + ms[m] + ' 笔</small></span><span class="r-2">' +
          (d.out ? '<span>-' + C.fmt(d.out) + '</span>' : '') + (d.in ? '<span class="up">+' + C.fmt(d.in) + '</span>' : '') + '</span>' + I.svg('right', 18) + '</button>';
      }).join('') + '</div>';
    }
    var out = '', cur = null, D = A.book().kind === 'loan' ? null : C.summary(list).days;
    list.forEach(function (r) {
      if (r.date !== cur) {
        if (cur) out += '</div>';
        cur = r.date; var d = D && D[cur] || { in: 0, out: 0 }, N = C.KINDS[A.book().kind].dirs;
        out += '<div class="card day"><div class="d-h"><span>' + A.dayName(cur) + '</span><span>' + (d.in ? '<em>' + N.in + ' ' + C.fmt(d.in) + '</em>' : '') + (d.out ? '<em>' + N.out + ' ' + C.fmt(d.out) + '</em>' : '') + '</span></div>';
      }
      out += A.row(r);
    });
    return out + '</div>';
  }
  A.on('month', function (m) { st.range = { t: 'month', ym: m }; V.sel = null; A.closeSheet(); A.refresh(); window.scrollTo(0, 0); });

  function fold(key, rows, n, unit) {
    if (rows.length <= n) return rows.join('');
    return (more[key] ? rows : rows.slice(0, n)).join('') + '<button class="more" data-act="more" data-arg="' + key + '">' + (more[key] ? '收起' : '看全部 ' + rows.length + ' ' + unit) + I.svg('down', 16) + '</button>';
  }
  A.on('more', function (k) { more[k] = !more[k]; A.refresh(); });

  function face(name) { return '<span class="bub face">' + esc(String(name).trim().slice(-1)) + '</span>'; }
  function who(name, sub, html) { return '<button class="row" data-act="who" data-arg="' + esc(name) + '">' + face(name) + '<span class="r-m"><b>' + esc(name) + '</b><small>' + sub + '</small></span>' + html + '</button>'; }
  function peopleCard(list) {
    return '<div class="card"><h2>和谁来往<small>点名字看每一次</small></h2>' + fold('ppl', C.people(list).map(function (p) {
      return who(p.who, '送出 ' + C.fmt(p.out) + ' · 收到 ' + C.fmt(p.in), '<span class="r-2"><span class="tag">' + (p.net === 0 ? '两清' : p.net > 0 ? 'TA 多送 ' + C.fmt(p.net) : '我多送 ' + C.fmt(p.net)) + '</span></span>');
    }), 5, '人') + '</div>';
  }
  function productCard(list) {
    var b = A.book(), P = C.products(list, function (id) { return S.cat(b, 'in', id)[1]; }), mx = Math.max.apply(null, P.map(function (p) { return Math.abs(p.fen); }).concat(1));
    return '<div class="card"><h2>哪个赚得多</h2>' + fold('prod', P.map(function (p) {
      return '<div class="row rk">' + A.bub(S.cat(b, 'in', p.cat)[2]) + '<span class="r-m"><span class="rk-t"><b>' + esc(p.name) + '</b><b class="' + (p.fen < 0 ? 'down' : 'up') + '">' + money(p.fen, true) + '</b></span>' +
        '<span class="track"><i class="' + (p.fen < 0 ? 'g' : 'r') + '" style="width:' + Math.max(2, Math.abs(p.fen) / mx * 100) + '%"></i></span></span></div>';
    }), 6, '个') + '</div>';
  }
  function capCard(sum) {
    var left = sum.putFen - sum.shareFen, p = sum.putFen ? Math.min(1, sum.shareFen / sum.putFen) : 1;
    return '<div class="card cap"><h2>我投的钱</h2><div class="g2"><div><small>投进去</small><b>' + money(sum.putFen) + '</b></div><div><small>分到手</small><b class="up">' + money(sum.shareFen) + '</b></div></div>' +
      '<span class="track big"><i class="a" style="width:' + p * 100 + '%"></i></span><p class="hint">' + (left > 0 ? '还差 ' + C.yuan(left) + ' 拿回本' : sum.putFen ? '本钱拿回来了，多拿 ' + C.yuan(-left) : '') + '</p></div>';
  }
  function loanCards(L) {
    function card(t, l, cls) { return l.length ? '<div class="card"><h2>' + t + '</h2>' + l.map(function (p) { return who(p.who, '来往 ' + p.n + ' 次', '<span class="r-a ' + cls + '">' + money(Math.abs(p.fen)) + '</span>'); }).join('') + '</div>' : ''; }
    return card('欠我的', L.owed, 'up') + card('我欠的', L.owe, 'down') + (L.clear.length ? '<div class="card slim">' + I.svg('check', 18) + '已经两清：' + L.clear.map(function (p) { return esc(p.who); }).join('、') + '</div>' : '');
  }
  A.on('who', function (name) {
    var l = A.records({ t: 'all' }).filter(function (r) { return String(r.who || '').trim() === name || (!r.who && name === '没写名字'); }).sort(C.byDateDesc), s = C.summary(l);
    A.sheet('<h3>' + esc(name) + '</h3><p class="s-p">' + (A.book().kind === 'gift' ? '我送出 ' + C.yuan(s.outFen) + '，收到 ' + C.yuan(s.inFen) : '来往 ' + l.length + ' 次') + '</p><div class="s-list">' + l.map(function (r) { return A.row(r, { meta: function (x) { return A.dayName(x.date); } }); }).join('') + '</div>', { tall: 1 });
  });

  /** 好久没存备份：提醒一句 */
  function backupCard() {
    var d = S.get(), n = d.records.length, last = d.lastBackupTs, day = 864e5;
    if (n < 20 || (last && Date.now() - last < 30 * day) || (A.ui.bkLater && Date.now() - A.ui.bkLater < 7 * day)) return '';
    return '<div class="card slim bk">' + I.cat(40) + '<span><b>' + (last ? '一个月没存备份了' : '还没存过备份') + '</b><small>账只在这部手机里</small></span><button class="btn s" data-act="bkLater">先不</button><button class="btn ink s" data-act="backup">存一份</button></div>';
  }
  A.on('bkLater', function () { A.ui.bkLater = Date.now(); A.saveUi(); A.refresh(); });

  // =====================================================
  //  统计
  // =====================================================
  A.pages.stat = function (el) {
    var b = A.book(), k = b.kind, N = C.KINDS[k].dirs, g = st.range;
    if (k === 'loan') {
      el.innerHTML = '<header class="head">' + bar() + '<h1 class="h-t">统计</h1></header><div class="body"><div class="card empty">' + I.cat(96, 'side') + '<b>借还不用统计</b><p>谁欠谁、欠多少，「明细」里按人算好了</p><button class="btn ink" data-act="page" data-arg="list">去看看</button></div></div>';
      return;
    }
    var list = A.records(), sum = C.summary(list), n = C.rangeDays(g, A.today(), firstDate()), avg = function (f) { return money(n ? Math.round(f / n) : 0); };
    var H = '<header class="head">' + bar() + segs() + '<button class="h-lbl mid" data-act="months">' + C.rangeName(g, A.today()) + I.svg('down', 15, 2.4) + '</button></header><div class="body">';
    var order = k === 'invest' || k === 'biz' ? ['in', 'out'] : ['out', 'in'], cls = function (f) { return f < 0 ? 'down' : 'up'; };
    H += '<div class="card over"><div class="g3"><div><small>' + N[order[0]] + '</small><b>' + money(sum[order[0] + 'Fen']) + '</b></div><div><small>' + N[order[1]] + '</small><b>' + money(sum[order[1] + 'Fen']) + '</b></div><div><small>' + C.KINDS[k].net + '</small><b class="' + cls(sum.net) + '">' + money(sum.net) + '</b></div>' +
      (k === 'daily' || k === 'plain' ? '<div><small>日均支出</small><b>' + avg(sum.outFen) + '</b></div><div><small>日均收入</small><b>' + avg(sum.inFen) + '</b></div><div><small>日均结余</small><b class="' + cls(sum.net) + '">' + avg(sum.net) + '</b></div>' : '') + '</div></div>';
    if (!list.length) { el.innerHTML = H + empty(b) + '</div>'; return; }
    H += trendCard(sum, g, N, k, order) + rankCard(sum, N, b, order) + topCard(list, N, order);
    el.innerHTML = H + '</div>';
  };
  function dirs(cur, N, order, net) { return order.map(function (d) { return [d, N[d]]; }).concat(net ? [['net', net]] : []); }
  function pickDir(key, sum, order) { var d = V[key]; if (d !== 'net' && !sum[d + 'Fen'] && sum[order[0] + 'Fen'] + sum[order[1] + 'Fen'] > 0) d = sum[order[0] + 'Fen'] ? order[0] : order[1]; return d; }

  function trendCard(sum, g, N, k, order) {
    var cur = pickDir('trend', sum, order), T = C.trend(sum, g, A.today());
    return '<div class="card"><div class="c-h"><h2>' + (g.t === 'month' ? '每天' : g.t === 'year' ? '每月' : '走势') + '</h2>' + A.seg('trend', cur, dirs(cur, N, order, { invest: '净赚', gift: '相差' }[k] || C.KINDS[k].net), 'sm') + '</div>' + chart(T, cur, g) + '</div>';
  }
  /** 柱状图：点一根，上面说清是哪天、多少 */
  function chart(T, key, g) {
    var W = 330, H = 168, L = 34, B = 22, TOP = 12, vals = T.map(function (x) { return x[key]; }), mx = Math.max.apply(null, vals.concat(0)), mn = Math.min.apply(null, vals.concat(0));
    if (!mx && !mn) return '<p class="hint mid">这一段没有' + (key === 'net' ? '账' : '这类账') + '</p>';
    var step = nice((mx - mn) / 3), hi = Math.ceil(mx / step) * step, lo = Math.floor(mn / step) * step, y = function (v) { return TOP + (hi - v) / (hi - lo) * (H - B - TOP); };
    var sel = T.findIndex(function (x) { return x.k === V.sel; });
    if (sel < 0 || !vals[sel]) sel = vals.indexOf(mx >= -mn ? mx : mn);
    var slot = (W - L) / T.length, w = Math.min(22, Math.max(3, slot * 0.66)), s = '', every = Math.ceil(T.length / 6);
    for (var v = lo; v <= hi + 1; v += step) s += '<line x1="' + L + '" x2="' + W + '" y1="' + y(v) + '" y2="' + y(v) + '" class="' + (v === 0 ? 'ax' : 'gl') + '"/><text x="' + (L - 6) + '" y="' + (y(v) + 3.5) + '" text-anchor="end">' + short(v) + '</text>';
    T.forEach(function (x, i) {
      var cx = L + slot * (i + 0.5), val = vals[i], y0 = y(0), y1 = y(val), h = Math.abs(y1 - y0), r = Math.min(4, w / 2, h);
      var cls = (key === 'net' ? (val < 0 ? 'g' : 'r') : key === 'in' ? 'r' : 'k') + (i === sel ? ' on' : '');
      if (val) s += '<path class="' + cls + '" d="' + (val > 0 ? 'M' + (cx - w / 2) + ' ' + y0 + 'v' + -(h - r) + 'q0 ' + -r + ' ' + r + ' ' + -r + 'h' + (w - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + r + 'v' + (h - r) + 'z'
        : 'M' + (cx - w / 2) + ' ' + y0 + 'v' + (h - r) + 'q0 ' + r + ' ' + r + ' ' + r + 'h' + (w - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + -r + 'v' + -(h - r) + 'z') + '"/>';
      if (i % every === 0 && (T.length - i > every * 0.6 || i === T.length - 1)) s += '<text x="' + cx + '" y="' + (H - 6) + '" text-anchor="middle">' + x.label + '</text>';
      s += '<rect x="' + (L + slot * i) + '" y="0" width="' + slot + '" height="' + (H - B) + '" fill="transparent" data-act="bar" data-arg="' + x.k + '"/>';
    });
    var t = T[sel], name = g.t === 'month' ? A.dayName(t.k) : t.k.length === 4 ? t.k + ' 年' : t.k.slice(0, 4) + ' 年 ' + Number(t.k.slice(5)) + ' 月';
    return '<div class="ch-t"><span>' + name + '</span><b class="' + (key === 'net' ? (t.net < 0 ? 'down' : 'up') : '') + '">' + money(t[key]) + '</b>' + (t.k.length === 7 ? '<button data-act="month" data-arg="' + t.k + '">看这个月' + I.svg('right', 14) + '</button>' : '') + '</div>' +
      '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="柱状图，最多的是' + name + '">' + s + '</svg>';
  }
  function nice(x) { x = Math.max(x, 100); var p = Math.pow(10, Math.floor(Math.log(x) / Math.LN10)), m = x / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }
  function short(fen) { var y = fen / 100, a = Math.abs(y); return a >= 10000 ? Math.round(y / 1000) / 10 + '万' : String(Math.round(y * 10) / 10); }
  A.on('trend', function (d) { V.trend = d; V.sel = null; A.refresh(); });
  A.on('bar', function (k) { V.sel = k; A.refresh(); });

  // 墨分五色：占得越多，墨越浓；第六名往后合成「其他」
  var INK = ['#1f2b3a', '#43586e', '#70869b', '#9db0c0', '#c4d0d9', '#e6e1d6'];
  function rankCard(sum, N, b, order) {
    var d = pickDir('rank', sum, order), total = sum[d + 'Fen'], R = C.rank(sum.cats[d], total), arcs = R.slice(0, 5).map(function (x) { return x.share; }), rest = 1 - arcs.reduce(function (a, x) { return a + x; }, 0);
    if (R.length > 5 && rest > 0) arcs.push(rest);
    var at = 0, r = 52, P = 2 * Math.PI * r, donut = '<svg class="donut" viewBox="0 0 140 140" role="img" aria-label="分类占比">' + arcs.map(function (s, i) {
      var len = Math.max(1, s * P - (arcs.length > 1 ? 2.4 : 0)), o = '<circle cx="70" cy="70" r="' + r + '" fill="none" stroke="' + INK[i] + '" stroke-width="22" stroke-dasharray="' + len + ' ' + (P - len) + '" stroke-dashoffset="' + -at * P + '" transform="rotate(-90 70 70)"/>'; at += s; return o;
    }).join('') + '</svg>';
    var rows = R.map(function (x, i) {
      var c = S.cat(b, d, x.id);
      return '<button class="row rk" data-act="cat" data-arg="' + d + '|' + esc(x.id) + '">' + A.bub(c[2]) + '<span class="r-m"><span class="rk-t"><span><b>' + esc(c[1]) + '</b><small>' + x.n + ' 笔 · ' + pct(x.share) + '</small></span><b>' + money(x.fen) + '</b></span>' +
        '<span class="track"><i style="width:' + Math.max(1.5, x.fen / R[0].fen * 100) + '%;background:' + INK[Math.min(i, 4)] + '"></i></span></span></button>';
    });
    return '<div class="card"><div class="c-h"><h2>' + (d === 'out' && (b.kind === 'daily' || b.kind === 'plain') ? '钱花在哪' : '分类排行') + '</h2>' + A.seg('rank', d, dirs(d, N, order), 'sm') + '</div>' +
      (R.length ? (R.length > 1 ? '<div class="dn">' + donut + '<ul>' + R.slice(0, 5).map(function (x, i) { return '<li><i style="background:' + INK[i] + '"></i>' + esc(S.cat(b, d, x.id)[1]) + '<b>' + pct(x.share) + '</b></li>'; }).join('') + (arcs.length > 5 ? '<li><i style="background:' + INK[5] + '"></i>其他几样<b>' + pct(rest) + '</b></li>' : '') + '</ul></div>' : '') + fold('rank', rows, 5, '类') : '<p class="hint mid">这一段没有</p>') + '</div>';
  }
  function pct(x) { return (x * 100 < 1 && x > 0 ? '不到 1' : Math.round(x * 100)) + '%'; }
  A.on('rank', function (d) { V.rank = d; A.refresh(); });
  A.on('cat', function (a) {
    var p = a.split('|'), l = A.records().filter(function (r) { return r.dir === p[0] && r.cat === p[1]; }).sort(C.byDateDesc), c = S.cat(A.book(), p[0], p[1]);
    A.sheet('<h3>' + esc(c[1]) + '</h3><p class="s-p">' + C.rangeName(st.range, A.today()) + '，' + l.length + ' 笔，一共 ' + C.yuan(l.reduce(function (s, r) { return s + r.amountFen; }, 0)) + '</p><div class="s-list">' + l.slice(0, 300).map(function (r) { return A.row(r, { meta: function (x) { return A.dayName(x.date); } }); }).join('') + '</div>', { tall: 1 });
  });
  function topCard(list, N, order) {
    var sum = C.summary(list), d = pickDir('top', sum, order), l = list.filter(function (r) { return r.dir === d && !C.isCap(r); }).sort(function (a, b) { return b.amountFen - a.amountFen; }).slice(0, 20);
    return '<div class="card"><div class="c-h"><h2>最大的几笔</h2>' + A.seg('top', d, dirs(d, N, order), 'sm') + '</div>' + (l.length ? fold('top', l.map(function (r) { return A.row(r, { meta: function (x) { return A.dayName(x.date); } }); }), 3, '笔') : '<p class="hint mid">这一段没有</p>') + '</div>';
  }
  A.on('top', function (d) { V.top = d; A.refresh(); });

  // =====================================================
  //  选月份 / 换账本 / 搜索
  // =====================================================
  A.on('months', function () { drawMonths(st.range.t === 'month' ? st.range.ym.slice(0, 4) : st.range.t === 'year' ? st.range.y : A.today().slice(0, 4)); });
  function drawMonths(y) {
    var g = st.range, now = A.today(), M = C.summary(A.records({ t: 'year', y: y })).months, k = A.book().kind, h = '';
    for (var i = 1; i <= 12; i++) {
      var ym = y + '-' + C.pad(i), d = M[ym];
      h += '<button class="mo" data-act="month" data-arg="' + ym + '"' + (ym > now.slice(0, 7) && !d ? ' disabled' : '') + ' aria-pressed="' + (g.t === 'month' && g.ym === ym) + '"><b>' + i + ' 月</b><small>' + (d ? short(k === 'invest' || k === 'biz' ? d.in - d.out : d.out || d.in) : '–') + '</small></button>';
    }
    A.sheet('<div class="yr"><button class="ib" data-act="yr" data-arg="' + (y - 1) + '" aria-label="前一年">' + I.svg('left', 22) + '</button><b>' + y + ' 年</b><button class="ib" data-act="yr" data-arg="' + (+y + 1) + '"' + (y >= now.slice(0, 4) ? ' disabled' : '') + ' aria-label="后一年">' + I.svg('right', 22) + '</button></div><div class="mos">' + h + '</div><button class="btn wide" data-act="year" data-arg="' + y + '">看 ' + y + ' 整年</button>');
  }
  A.on('yr', drawMonths);
  A.on('year', function (y) { st.range = { t: 'year', y: y }; V.sel = null; A.closeSheet(); A.refresh(); window.scrollTo(0, 0); });

  A.on('books', function () { A.sheet('<h3>换账本<small>每本各算各的</small></h3>' + bookRows('book', A.book().id) + '<button class="btn wide" data-act="newBook">' + I.svg('plus', 18) + '新建账本</button>'); });
  function bookRows(act, cur) {
    var R = S.get().records;
    return '<div class="s-list">' + S.books().map(function (b) {
      var n = R.filter(function (r) { return !r.deleted && r.book === b.id; }).length;
      return '<button class="row" data-act="' + act + '" data-arg="' + esc(b.id) + '"' + (b.id === cur ? ' aria-current="true"' : '') + '>' + A.bub(C.KINDS[b.kind].icon) + '<span class="r-m"><b>' + esc(b.name) + '</b><small>' + (n ? n + ' 笔' : C.KINDS[b.kind].tip) + '</small></span>' + (b.id === cur ? '<span class="ck">' + I.svg('check', 20, 2.6) + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  }
  A.on('book', function (id) { A.setBook(id); more = {}; V.sel = null; A.closeSheet(); A.refresh(); window.scrollTo(0, 0); });

  function closeSearch() { A.closeFull('search', closeSearch); }
  A.on('searchX', closeSearch);
  A.on('search', function () {
    var e = A.full('search', '搜索', closeSearch);
    e.innerHTML = '<div class="se-h"><button class="ib" data-act="searchX" aria-label="返回">' + I.svg('left', 24) + '</button><input id="q" type="search" placeholder="搜备注、分类、名字、金额" autocomplete="off" enterkeyhint="search" aria-label="搜索"></div><div class="se-b" id="qb"></div>';
    var q = $('q'); q.oninput = function () { find(q.value); }; find(''); q.focus();
  });
  function find(q) {
    var l = C.search(S.get().records.filter(function (r) { var b = S.book(r.book); return !r.deleted && b && !b.deleted; }), q, function (r) { return S.catOf(r)[1]; }).sort(C.byDateDesc), s = C.summary(l);
    $('qb').innerHTML = !q.trim() ? '<div class="empty">' + I.cat(90, 'busy') + '<p>所有账本一起找</p></div>' : !l.length ? '<div class="empty">' + I.cat(90) + '<p>没有这个</p></div>' :
      '<p class="hint">找到 ' + l.length + ' 笔，支出 ' + C.yuan(s.outFen) + '，收入 ' + C.yuan(s.inFen) + '</p><div class="card">' + l.slice(0, 200).map(function (r) { return A.row(r, { meta: function (x) { return A.dayName(x.date) + ' · ' + S.book(x.book).name; } }); }).join('') + '</div>';
  }
  A.bookRows = bookRows; A.research = function () { if ($('q')) find($('q').value); };
})();
