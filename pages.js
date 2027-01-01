/*
 * pages.js —— 「明细」和「统计」两页，还有换账本、按人看、搜索
 */
(function () {
  'use strict';
  var A = window.App, C = window.Core, S = window.Store, I = window.Icons, st = A.state, esc = A.esc, $ = A.$, money = A.money;
  var more = {};   // 哪些卡片点开了「看全部」
  var V = { trend: 'out', rank: 'out', top: 'out', sel: null };

  // ---------- 顶栏：账本、时间段 ----------
  function bar() {
    var b = A.book();
    return '<div class="bar"><button class="pill" data-act="books" aria-label="换账本，现在是' + esc(b.name) + '">' + I.color(C.KINDS[b.kind].icon, 20) + '<b>' + esc(b.name) + '</b>' + I.svg('down', 16, 2.4) + '</button><span class="sp"></span>' + (b.kind === 'loan' ? '<button class="ib" data-act="cal" aria-label="看日历">' + I.svg('cal', 23) + '</button>' : '') +
      '<button class="ib" data-act="search" aria-label="搜索">' + I.svg('search', 22) + '</button></div>';
  }
  /** 一小格：名字、数、数的颜色、底色 */
  function cell(name, html, cls, bg) { return '<div class="' + (bg || '') + '"><small>' + name + '</small><b class="' + (cls || '') + '">' + html + '</b></div>'; }

  /** 每种账本顶上放什么：[大数字的名字, 大数字, 下面几个小数] */
  function hero(b, sum, list) {
    var k = b.kind, net = A.tone(k, 'net', sum.net);
    if (k === 'gift') return ['送出', money(sum.outFen), 't-o', [cell('收到', money(sum.inFen), 't-i', 'b-i'), cell('收送相差', money(sum.net, true), net, 'b-n'), cell('来往', C.people(list).length + '<u>人</u>')]];
    if (k === 'invest') return ['收益', money(sum.net, true), net, [cell('赚了', money(sum.inFen), 'up', 'b-o'), cell('亏了', money(sum.outFen), 'down', 'b-i'), cell('记了', sum.n + '<u>笔</u>')]];
    if (k === 'biz') return [sum.net < 0 ? '亏了' : '赚了', money(Math.abs(sum.net)), net, [cell('收入', money(sum.inFen), 't-i', 'b-i'), cell('成本', money(sum.outFen), 't-o', 'b-o'), cell('记了', sum.n + '<u>笔</u>')]];
    var days = C.rangeDays(st.range, A.today(), firstDate());
    return ['支出', money(sum.outFen), 't-o', [cell('收入', money(sum.inFen), 't-i', 'b-i'), cell('结余', money(sum.net), net, 'b-n'), cell('日均支出', money(days ? Math.round(sum.outFen / days) : 0), 't-o', 'b-o')]];
  }
  /** 每天一颗月亮：花得越多越大。点一颗，跳到那一天（看一年时是那个月） */
  function moons(b, sum) {
    var g = st.range; if (g.t === 'all' || (b.kind !== 'daily' && b.kind !== 'plain') || !sum.outFen) return '';
    var T = C.trend(sum, g, A.today()); if (T.length > 31) return ''; var mx = Math.max.apply(null, T.map(function (x) { return x.out; })), W = 330, H = 46, w = W / T.length, R = Math.min(w * 0.72, 11), byDay = T[0].k.length === 10, now = byDay ? A.today() : A.today().slice(0, 7), s = '';
    T.forEach(function (x, i) {
      var cx = w * (i + 0.5), r = x.out ? Math.max(1.8, Math.sqrt(x.out / mx) * R) : 1, lb = T.length < 13 || i === 0 || i === T.length - 1 || T.length - i > 2 && i > 1 && (i + 1) % 5 === 0;
      s += '<g' + (x.out || x.in ? ' data-act="jump" data-arg="' + x.k + '"' : '') + '><rect x="' + w * i + '" y="0" width="' + w + '" height="' + H + '" fill="transparent"/><circle cx="' + cx + '" cy="17" r="' + r + '" class="' + (!x.out ? 'z' : x.out === mx ? 'm' : '') + '"/>' + (x.k === now ? '<circle cx="' + cx + '" cy="17" r="' + (r + 2.5) + '" class="t"/>' : '') +
        (lb ? '<text x="' + cx + '" y="42" text-anchor="middle">' + (byDay ? x.label : Number(x.k.slice(5)) + '月') + '</text>' : '') + '</g>';
    });
    return '<svg class="moons" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + (byDay ? '每天' : '每月') + '花多少，越大的花得越多">' + s + '</svg>';
  }
  A.on('jump', function (k) {
    if (k.length === 7) { A.run('month', k); return; }
    var e = $('d' + k); if (e) { e.scrollIntoView({ block: 'center' }); e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit'); }
  });
  function firstDate() { return C.summary(A.records({ t: 'all' })).first; }

  function quip(b, sum) {
    var g = st.range, now = A.today(), isNow = g.t === 'month' && g.ym === now.slice(0, 7), all = S.get().records;
    var prev = g.t === 'month' ? C.summary(C.pick(all, b.id, { t: 'month', ym: C.shiftMonth(g.ym, -1) })).outFen : 0;
    return C.quip({
      total: all.filter(function (r) { return !r.deleted; }).length, hour: new Date().getHours(), isNow: isNow, says: window.AI.says(), cats: sum.cats.out, catsIn: sum.cats.in, inFen: sum.inFen, outFen: sum.outFen, prevOut: prev,
      todayN: C.pick(all, b.id, g).filter(function (r) { return r.date === now; }).length, seed: Number(now.slice(8)) + new Date().getHours() + (V.poke || 0)
    });
  }
  A.on('poke', function () { V.poke = (V.poke || 0) + 1; A.refresh(); });

  // =====================================================
  //  明细
  // =====================================================
  A.pages.list = function (el) {
    var b = A.book(), k = b.kind, list = A.records().sort(C.byDateDesc), sum = C.summary(list), head = '', note, body = '', T = '<i class="tape"></i>';
    if (k === 'loan') {
      var all = A.records({ t: 'all' }).sort(C.byDateDesc), L = C.loans(all);
      note = '<div class="hero"><div class="h-l"><div class="h-lbl">别人还欠我</div><div class="h-num t-n">' + money(L.owedFen) + '</div></div>' + catBtn('side') + '</div>' +
        '<div class="h-stats two">' + cell('我还欠别人', money(L.oweFen), 't-o', 'b-o') + cell('没清的', (L.owed.length + L.owe.length) + '<u>人</u>') + '</div>' + (L.owedFen + L.oweFen ? '<div class="tug" role="img" aria-label="别人欠我的和我欠别人的，谁长谁多">' + (L.owedFen ? '<i class="wo" style="flex:' + Math.max(L.owedFen, L.oweFen * 0.03) + '"></i>' : '') + (L.oweFen ? '<i style="flex:' + Math.max(L.oweFen, L.owedFen * 0.03) + '"></i>' : '') + '</div>' : '');
      body = loanCards(L) + days(all);
      list = all;
    } else {
      var h = hero(b, sum, list);
      head = A.pager(); note = '<div class="hero"><div class="h-l"><div class="h-lbl">' + h[0] + '</div><div class="h-num ' + h[2] + (h[1].length > 21 ? ' lg' : '') + '">' + h[1] + '</div></div>' + catBtn(st.range.t === 'month' && sum.net > 0 && sum.outFen ? 'happy' : 'side') + '</div>' +
        (k === 'daily' || k === 'plain' ? '<button class="say" data-act="poke">' + esc(quip(b, sum)) + '</button>' : '') + '<div class="h-stats">' + h[3].join('') + '</div>' + moons(b, sum);
      if (k === 'gift' && list.length) body += peopleCard(list);
      if (k === 'invest' && list.length) body += productCard(list);
      if (k === 'biz' && (sum.putFen || sum.shareFen)) body += capCard(sum);
      body += days(list, sum);
    }
    if (!list.length) body = empty(b);
    el.innerHTML = '<header class="head">' + bar() + head + '</header><div class="body"><div class="card note">' + T + note + '</div>' + window.Tidy.card(b) + backupCard() + body + '</div>';
  };
  function catBtn(mood) { return '<button class="h-cat" data-act="ai" aria-label="找' + esc(window.AI.name()) + '">' + I.face(84, mood) + '</button>'; }
  function empty(b) {
    var has = C.pick(S.get().records, b.id, { t: 'all' }).length, k = b.kind;
    var eg = { daily: '“午饭 32，打车 18”', gift: '“小王结婚随了 600”', invest: '“基金赚了 120”', loan: '“阿玲借了我 500”', biz: '“货款 3000，运费 260”', plain: '“买设备 800”' }[k];
    return '<div class="card empty">' + I.face(96, 'sleep') + '<b>' + (has ? '这一段没有账' : '这本还是空的') + '</b><p>' + (has ? '换个时间看看' : '点「＋」记一笔，或者对我说' + eg) + '</p>' +
      (has ? '' : '<button class="btn ink" data-act="ai">' + I.svg('spark', 18) + '说一句就记上</button>') + '</div>';
  }
  /** 按天列；太多了（看全年、全部时）就先按月列，点一下进那个月 */
  function days(list, sum) {
    if (!list.length) return '';
    if (st.range.t !== 'month' && list.length > 120 && sum && Object.keys(sum.months).length > 2) {
      var ms = {}; list.forEach(function (r) { var m = r.date.slice(0, 7); ms[m] = (ms[m] || 0) + 1; });
      var ks = Object.keys(ms).sort().reverse(), mx = Math.max.apply(null, ks.map(function (m) { var d = sum.months[m] || {}; return Math.max(d.in || 0, d.out || 0); }).concat(1)), yr = '';
      return '<div class="card"><h2>每个月<small>点一个月进去看</small></h2>' + ks.map(function (m) {
        var d = sum.months[m] || { in: 0, out: 0 }, y = m.slice(0, 4), h = y === yr ? '' : '<div class="yl"><span>' + y + '</span></div>'; yr = y;
        function bar(f, c, s) { return f ? '<span class="mb"><i class="' + A.fill(A.book().kind, c) + '" style="width:' + Math.max(1.5, f / mx * 100) + '%"></i><em class="' + A.tone(A.book().kind, c) + '">' + s + C.fmt(f) + '</em></span>' : ''; }
        return h + '<button class="row mon" data-act="month" data-arg="' + m + '"><span class="d-n"><b>' + Number(m.slice(5)) + '</b><span>月<small>' + ms[m] + ' 笔</small></span></span><span class="r-m">' + bar(d.out, 'out', '-') + bar(d.in, 'in', '+') + '</span>' + I.svg('right', 18) + '</button>';
      }).join('') + '</div>';
    }
    var out = '', cur = null, D = A.book().kind === 'loan' ? null : C.summary(list).days;
    list.forEach(function (r) {
      if (r.date !== cur) {
        if (cur) out += '</div>';
        cur = r.date; var d = D && D[cur] || { in: 0, out: 0 }, K = A.book().kind, N = C.KINDS[K].dirs;
        out += '<div class="card day" id="d' + cur + '"><div class="d-h">' + A.dayHead(cur) + '<span class="d-s">' + (d.in ? '<em>' + N.in + '<b class="' + A.tone(K, 'in') + '">' + C.fmt(d.in) + '</b></em>' : '') + (d.out ? '<em>' + N.out + '<b class="' + A.tone(K, 'out') + '">' + C.fmt(d.out) + '</b></em>' : '') + '</span></div>';
      }
      out += A.row(r);
    });
    return out + '</div>';
  }

  function fold(key, rows, n, unit) {
    if (rows.length <= n) return rows.join('');
    return (more[key] ? rows : rows.slice(0, n)).join('') + '<button class="more" data-act="more" data-arg="' + key + '">' + (more[key] ? '收起' : '看全部 ' + rows.length + ' ' + unit) + I.svg('down', 16) + '</button>';
  }
  A.on('more', function (k) { more[k] = !more[k]; A.refresh(); });

  /** 礼金：中间一条线，左边我送的、右边 TA 送的，哪边长一眼看见 */
  function peopleCard(list) {
    var P = C.people(list), mx = Math.max.apply(null, P.map(function (p) { return Math.max(p.in, p.out); }).concat(1)), w = function (f) { return f ? Math.max(3, f / mx * 100) : 0; };
    return '<div class="card"><div class="c-h"><h2>和谁来往</h2><span class="lgd"><i class="o"></i>我送的<i class="i"></i>TA 送的</span></div>' + fold('ppl', P.map(function (p) {
      return '<button class="ps" data-act="who" data-arg="' + esc(p.who) + '"><span class="ps-h">' + A.who(p.who) + '<span class="tag ' + (p.net > 0 ? 'cold' : p.net ? 'hot' : 'ok') + '">' + (p.net === 0 ? '两清' : p.net > 0 ? 'TA 多送 ' + C.fmt(p.net) : '我多送 ' + C.fmt(p.net)) + '</span></span>' +
        '<span class="bal"><em>' + (p.out ? C.fmt(p.out) : '') + '</em><span><i class="o" style="width:' + w(p.out) + '%"></i></span><span><i class="i" style="width:' + w(p.in) + '%"></i></span><em>' + (p.in ? C.fmt(p.in) : '') + '</em></span></button>';
    }), 5, '人') + '</div>';
  }
  function productCard(list) {
    var b = A.book(), P = C.products(list, function (id) { return S.cat(b, 'in', id)[1]; }), mx = Math.max.apply(null, P.map(function (p) { return Math.abs(p.fen); }).concat(1));
    return '<div class="card"><div class="c-h"><h2>哪个赚得多</h2><span class="lgd"><i class="i"></i>亏<i class="o"></i>赚</span></div>' + fold('prod', P.map(function (p) {
      return '<div class="row rk">' + A.bub(S.cat(b, 'in', p.cat)[2]) + '<span class="r-m"><span class="rk-t"><b>' + esc(p.name) + '</b><b class="' + (p.fen < 0 ? 'down' : 'up') + '">' + money(p.fen, true) + '</b></span>' +
        '<span class="bal b2"><span><i class="i" style="width:' + (p.fen < 0 ? Math.max(3, -p.fen / mx * 100) : 0) + '%"></i></span><span><i class="o" style="width:' + (p.fen > 0 ? Math.max(3, p.fen / mx * 100) : 0) + '%"></i></span></span></span></div>';
    }), 6, '个') + '</div>';
  }
  function capCard(sum) {
    var left = sum.putFen - sum.shareFen, p = sum.putFen ? Math.min(1, sum.shareFen / sum.putFen) : 1;
    return '<div class="card cap"><div class="c-h"><h2>我投的钱</h2><span class="tag ' + (left > 0 ? 'ok' : 'cold') + '">' + (left > 0 ? '还差 ' + C.yuan(left) + ' 拿回本' : sum.putFen ? '回本了，多拿 ' + C.yuan(-left) : '') + '</span></div>' +
      '<div class="jar"><i style="width:' + Math.max(p * 100, sum.shareFen ? 4 : 0) + '%"></i><b>' + Math.floor(p * 100) + '%</b></div><div class="jar-t"><span>分到手 <b class="t-i">' + money(sum.shareFen) + '</b></span><span>投进去 <b class="t-o">' + money(sum.putFen) + '</b></span></div></div>';
  }
  function loanCards(L) {
    function card(t, l, cls, all) {
      return l.length ? '<div class="card"><div class="c-h"><h2>' + t + '</h2><span class="tag ' + cls + '">' + l.length + ' 人 · ' + C.yuan(all) + '</span></div>' + l.map(function (p) {
        var pc = p.base ? p.back / p.base : 0;
        return '<button class="ow' + (cls === 'hot' ? ' me-o' : '') + '" data-act="who" data-arg="' + esc(p.who) + '"><span class="ps-h">' + A.who(p.who) + '<b>' + money(Math.abs(p.fen)) + '</b></span><span class="slot"><i style="width:' + pc * 100 + '%"></i></span><span class="sl-t"><span>' + (p.back ? '还了 ' + C.fmt(p.back) : '还没还过') + '</span><span>借了 ' + C.fmt(p.base) + '</span></span></button>';
      }).join('') + '</div>' : '';
    }
    return card('欠我的', L.owed, 'ok', L.owedFen) + card('我欠的', L.owe, 'hot', L.oweFen) + (L.clear.length ? '<div class="card slim clr"><span class="tag ok">' + I.svg('check', 15, 2.6) + '两清</span>' + L.clear.map(function (p) { return '<button data-act="who" data-arg="' + esc(p.who) + '">' + A.who(p.who) + '</button>'; }).join('') + '</div>' : '');
  }
  A.on('who', function (name) {
    var l = A.records({ t: 'all' }).filter(function (r) { return String(r.who || '').trim() === name || (!r.who && name === '没写名字'); }).sort(C.byDateDesc), s = C.summary(l);
    var gift = A.book().kind === 'gift';
    A.sheet('<h3>' + A.who(name, 'lg') + '<small>' + l.length + ' 次来往</small></h3><div class="duo"><div><small>' + (gift ? '我送出' : '我给出去') + '</small><b>' + money(s.outFen) + '</b></div><div class="r"><small>' + (gift ? 'TA 送来' : 'TA 给我') + '</small><b>' + money(s.inFen) + '</b></div></div><div class="s-list">' + l.map(function (r) { return A.row(r, { meta: function (x) { return A.dayName(x.date); } }); }).join('') + '</div>', { tall: 1 });
  });

  /** 好久没存备份：提醒一句 */
  function backupCard() {
    var d = S.get(), n = d.records.length, last = d.lastBackupTs, day = 864e5;
    if (n < 20 || (last && Date.now() - last < 30 * day) || (A.ui.bkLater && Date.now() - A.ui.bkLater < 7 * day)) return '';
    return '<div class="card slim bk">' + I.face(40) + '<span><b>' + (last ? '一个月没存备份了' : '还没存过备份') + '</b><small>账只在这部手机里</small></span><button class="btn s" data-act="bkLater">先不</button><button class="btn ink s" data-act="backup">存一份</button></div>';
  }
  A.on('bkLater', function () { A.ui.bkLater = Date.now(); A.saveUi(); A.refresh(); });

  // =====================================================
  //  统计
  // =====================================================
  A.pages.stat = function (el) {
    var b = A.book(), k = b.kind, N = C.KINDS[k].dirs, g = st.range;
    if (k === 'loan') {
      el.innerHTML = '<header class="head">' + bar() + '<h1 class="h-t">统计</h1></header><div class="body"><div class="card empty">' + I.face(96, 'side') + '<b>借还不用统计</b><p>谁欠谁、欠多少，「明细」里按人算好了</p><button class="btn ink" data-act="page" data-arg="list">去看看</button></div></div>';
      return;
    }
    var list = A.records(), sum = C.summary(list), n = C.rangeDays(g, A.today(), firstDate()), avg = function (f) { return money(n ? Math.round(f / n) : 0); };
    var H = '<header class="head">' + bar() + A.pager() + '</header><div class="body">';
    var order = k === 'invest' || k === 'biz' ? ['in', 'out'] : ['out', 'in'], daily = k === 'daily' || k === 'plain';
    function tl(d) { return '<div class="tl ' + A.fill(k, d) + '"><small>' + N[d] + '</small><b class="' + A.tone(k, d) + '">' + money(sum[d + 'Fen']) + '</b>' + (daily ? '<span>每天<b>' + avg(sum[d + 'Fen']) + '</b></span>' : '') + '</div>'; }
    H += '<div class="card ov">' + tl(order[0]) + tl(order[1]) + '<div class="tl n"><div class="tl-n"><small>' + C.KINDS[k].net + '</small><b class="' + A.tone(k, 'net', sum.net) + '">' + money(sum.net) + '</b>' + (daily ? '<span class="tl-d">每天<b>' + avg(sum.net) + '</b></span>' : '') + '</div>' + slot(sum, k) + '</div></div>';
    if (!list.length) { el.innerHTML = H + empty(b) + '</div>'; return; }
    H += trendCard(sum, g, N, k, order) + rankCard(sum, N, b, order) + topCard(list, N, order);
    el.innerHTML = H + '</div>';
  };
  function dirs(cur, N, order, net) { return order.map(function (d) { return [d, N[d]]; }).concat(net ? [['net', net]] : []); }
  function pickDir(key, sum, order) { var d = V[key]; if (d !== 'net' && !sum[d + 'Fen'] && sum[order[0] + 'Fen'] + sum[order[1] + 'Fen'] > 0) d = sum[order[0] + 'Fen'] ? order[0] : order[1]; return d; }

  /** 一根槽看懂收支：整根是进来的钱，玫红是花掉的，橙色是剩下的；花超了，绿色是进来的，玫红是超出去的那截 */
  function slot(sum, k) {
    var i = sum.inFen, o = sum.outFen; if (!i && !o) return '';
    function bar(a, b, ta, tb, ca, cb) { var p = a / (a + b) * 100; return '<div class="big-slot">' + (a ? '<i class="' + ca + '" style="flex:' + Math.max(p, 4) + '">' + (p > 24 ? ta : '') + '</i>' : '') + (b ? '<i class="' + cb + '" style="flex:' + Math.max(100 - p, 4) + '">' + (p < 76 ? tb : '') + '</i>' : '') + '</div>'; }
    var P = function (x) { return Math.round(x * 100) + '%'; };
    if (k === 'invest') return bar(i, o, '赚 ' + P(i / (i + o)), '亏 ' + P(o / (i + o)), 'o', 'i');
    if (k === 'gift') return bar(o, i, '我送的', 'TA 们送的', 'o', 'i');
    var w = k === 'biz' ? ['成本', '赚', '亏'] : ['花掉', '剩下', '超了'];
    if (!i) return bar(o, 0, '这一段只有' + (k === 'biz' ? '成本' : '支出'), '', 'o', '');
    return o <= i ? bar(o, i - o, w[0] + ' ' + P(o / i), w[1] + ' ' + P(1 - o / i), 'o', 'n') : bar(i, o - i, '进来的都' + (k === 'biz' ? '抵了成本' : '花完了'), w[2] + ' ' + C.yuan(o - i), 'i', 'o');
  }

  function trendCard(sum, g, N, k, order) {
    var cur = pickDir('trend', sum, order), T = C.trend(sum, g, A.today());
    return '<div class="card"><div class="c-h"><h2>' + (T[0] && T[0].k.length === 10 ? '每天' : T[0] && T[0].k.length === 7 ? '每月' : '每年') + '</h2>' + A.seg('trend', cur, dirs(cur, N, order, { invest: '净赚', gift: '相差' }[k] || C.KINDS[k].net), 'sm') + '</div>' + chart(T, cur, k) + '</div>';
  }
  /** 柱状图：点一根，上面说清是哪天、多少 */
  function chart(T, key, kind) {
    var W = 330, H = 168, L = 34, B = 22, TOP = 12, vals = T.map(function (x) { return x[key]; }), mx = Math.max.apply(null, vals.concat(0)), mn = Math.min.apply(null, vals.concat(0));
    if (!mx && !mn) return '<p class="hint mid">这一段没有' + (key === 'net' ? '账' : '这类账') + '</p>';
    var step = nice((mx - mn) / 3), hi = Math.ceil(mx / step) * step, lo = Math.floor(mn / step) * step, y = function (v) { return TOP + (hi - v) / (hi - lo) * (H - B - TOP); };
    var sel = T.findIndex(function (x) { return x.k === V.sel; });
    if (sel < 0 || !vals[sel]) sel = vals.indexOf(mx >= -mn ? mx : mn);
    var slot = (W - L) / T.length, w = Math.min(22, Math.max(4, slot * 0.7)), s = '', every = Math.ceil(T.length / 6);
    for (var v = lo; v <= hi + 1; v += step) s += '<line x1="' + L + '" x2="' + W + '" y1="' + y(v) + '" y2="' + y(v) + '" class="' + (v === 0 ? 'ax' : 'gl') + '"/><text x="' + (L - 6) + '" y="' + (y(v) + 3.5) + '" text-anchor="end">' + short(v) + '</text>';
    T.forEach(function (x, i) { s += '<rect class="tr' + (i === sel ? ' on' : '') + '" x="' + (L + slot * (i + 0.5) - w / 2) + '" y="' + TOP + '" width="' + w + '" height="' + (H - B - TOP) + '" rx="' + Math.min(5, w / 2) + '"/>'; });
    T.forEach(function (x, i) {
      var cx = L + slot * (i + 0.5), val = vals[i], y0 = y(0), y1 = y(val), h = Math.abs(y1 - y0), r = Math.min(4, w / 2, h);
      var cls = A.fill(kind, key, val) + (i === sel ? ' on' : '');
      if (val) s += '<path class="' + cls + '" d="' + (val > 0 ? 'M' + (cx - w / 2) + ' ' + y0 + 'v' + -(h - r) + 'q0 ' + -r + ' ' + r + ' ' + -r + 'h' + (w - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + r + 'v' + (h - r) + 'z'
        : 'M' + (cx - w / 2) + ' ' + y0 + 'v' + (h - r) + 'q0 ' + r + ' ' + r + ' ' + r + 'h' + (w - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + -r + 'v' + -(h - r) + 'z') + '"/>';
      if (i % every === 0 && (T.length - i > every * 0.6 || i === T.length - 1)) s += '<text x="' + cx + '" y="' + (H - 6) + '" text-anchor="middle"' + (i === sel ? ' class="on"' : '') + '>' + x.label + '</text>';
      s += '<rect x="' + (L + slot * i) + '" y="0" width="' + slot + '" height="' + (H - B) + '" fill="transparent" class="hit-b" data-act="bar" data-arg="' + x.k + '"/>';
    });
    var t = T[sel], name = t.k.length === 10 ? A.dayName(t.k) : t.k.length === 4 ? t.k + ' 年' : t.k.slice(0, 4) + ' 年 ' + Number(t.k.slice(5)) + ' 月';
    return '<div class="ch-t"><span>' + name + '</span><b class="' + A.tone(kind, key, t[key]) + '">' + money(t[key]) + '</b>' + (t.k.length === 7 ? '<button data-act="month" data-arg="' + t.k + '">看这个月' + I.svg('right', 14) + '</button>' : '') + '</div>' +
      '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="柱状图，最多的是' + name + '">' + s + '</svg>';
  }
  function nice(x) { x = Math.max(x, 100); var p = Math.pow(10, Math.floor(Math.log(x) / Math.LN10)), m = x / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }
  function short(fen) { var y = fen / 100, a = Math.abs(y); return a >= 10000 ? Math.round(y / 1000) / 10 + '万' : String(Math.round(y * 10) / 10); }
  A.on('trend', function (d) { V.trend = d; V.sel = null; A.refresh(); });
  A.on('bar', function (k) { V.sel = k; A.refresh(); });

  // 五个颜色按名次排，色弱也分得开（相邻的都验过）；第六名往后合成「其他」
  var PAL = ['#e5395f', '#3f86e0', '#f28c1e', '#8a5bd6', '#17a07c', '#dcc4c3'];
  function rankCard(sum, N, b, order) {
    var d = pickDir('rank', sum, order), total = sum[d + 'Fen'], R = C.rank(sum.cats[d], total), arcs = R.slice(0, 5).map(function (x) { return x.share; }), rest = 1 - arcs.reduce(function (a, x) { return a + x; }, 0);
    if (R.length > 5 && rest > 0) arcs.push(rest);
    var at = 0, r = 52, P = 2 * Math.PI * r, donut = '<svg class="donut" viewBox="0 0 140 140" role="img" aria-label="分类占比">' + arcs.map(function (s, i) {
      var len = Math.max(1, s * P - (arcs.length > 1 ? 2.4 : 0)), o = '<circle cx="70" cy="70" r="' + r + '" fill="none" stroke="' + PAL[i] + '" stroke-width="22" stroke-dasharray="' + len + ' ' + (P - len) + '" stroke-dashoffset="' + -at * P + '" transform="rotate(-90 70 70)"/>'; at += s; return o;
    }).join('') + (R.length ? '<text x="70" y="68" text-anchor="middle" class="d1">' + esc(S.cat(b, d, R[0].id)[1]) + '</text><text x="70" y="88" text-anchor="middle" class="d2">' + pct(R[0].share) + '</text>' : '') + '</svg>';
    var rows = R.map(function (x, i) {
      var c = S.cat(b, d, x.id);
      return '<button class="row rk" data-act="cat" data-arg="' + d + '|' + esc(x.id) + '">' + A.bub(c[2]) + '<span class="r-m"><span class="rk-t"><span><b>' + esc(c[1]) + '</b><small>' + x.n + ' 笔 · ' + pct(x.share) + '</small></span><b class="' + A.tone(b.kind, d) + '">' + money(x.fen) + '</b></span>' +
        '<span class="track"><i style="width:' + Math.max(1.5, x.fen / R[0].fen * 100) + '%;background:' + PAL[Math.min(i, 5)] + '"></i></span></span></button>';
    });
    return '<div class="card"><div class="c-h"><h2>' + (d === 'out' && (b.kind === 'daily' || b.kind === 'plain') ? '钱花在哪' : '分类排行') + '</h2>' + A.seg('rank', d, dirs(d, N, order), 'sm') + '</div>' +
      (R.length ? (R.length > 1 ? '<div class="dn">' + donut + '<ul>' + R.slice(0, 5).map(function (x, i) { return '<li><i style="background:' + PAL[i] + '"></i>' + esc(S.cat(b, d, x.id)[1]) + '<b>' + pct(x.share) + '</b></li>'; }).join('') + (arcs.length > 5 ? '<li><i style="background:' + PAL[5] + '"></i>其他几样<b>' + pct(rest) + '</b></li>' : '') + '</ul></div>' : '') + fold('rank', rows, 5, '类') : '<p class="hint mid">这一段没有</p>') + '</div>';
  }
  function pct(x) { return (x * 100 < 1 && x > 0 ? '不到 1' : Math.round(x * 100)) + '%'; }
  A.on('rank', function (d) { V.rank = d; A.refresh(); });
  /** 点开一个分类：先看各个小标签花了多少，点一个只看它的 */
  A.on('cat', function (a) {
    var p = a.split('|'), all = A.records().filter(function (r) { return r.dir === p[0] && r.cat === p[1]; }).sort(C.byDateDesc), c = S.cat(A.book(), p[0], p[1]), on = p.length > 2, sub = p[2] || '', B = C.bySub(all), tot = all.reduce(function (s, r) { return s + r.amountFen; }, 0);
    var l = on ? all.filter(function (r) { return (r.sub || '') === sub; }) : all, show = B.length > 1 || B[0] && B[0].sub, top = $('sheet').scrollTop, was = on && !$('mask').hidden;
    A.sheet('<div class="ch-s">' + A.bub(c[2], 32) + '<span><b>' + esc(c[1]) + '</b><small>' + C.rangeName(st.range, A.today()) + ' · ' + all.length + ' 笔</small></span><em class="' + A.tone(A.book().kind, p[0]) + '">' + money(tot) + '</em></div>' +
      (show ? '<div class="subs-b">' + B.map(function (x) { var me = on && x.sub === sub; return '<button data-act="cat" data-arg="' + p[0] + '|' + esc(p[1]) + (me ? '' : '|' + esc(x.sub)) + '" aria-pressed="' + me + '"><span class="sb' + (x.sub ? '' : ' no-s') + '">' + esc(x.sub || '没贴标签') + '</span><span class="track"><i style="width:' + Math.max(2, x.fen / tot * 100) + '%"></i></span><b class="' + A.tone(A.book().kind, p[0]) + '">' + C.fmt(x.fen) + '</b><small>' + pct(x.fen / tot) + '</small></button>'; }).join('') + '</div>' : '') +
      '<div class="s-list">' + l.slice(0, 300).map(function (r) { return A.row(r, { meta: function (x) { return A.dayName(x.date); } }); }).join('') + '</div>', { tall: 1 });
    if (was) $('sheet').scrollTop = top;
  });
  function topCard(list, N, order) {
    var sum = C.summary(list), d = pickDir('top', sum, order), l = list.filter(function (r) { return r.dir === d && !C.isCap(r); }).sort(function (a, b) { return b.amountFen - a.amountFen; }).slice(0, 20);
    return '<div class="card"><div class="c-h"><h2>最大的几笔</h2>' + A.seg('top', d, dirs(d, N, order), 'sm') + '</div>' + (l.length ? fold('top', l.map(function (r, i) { return A.row(r, { no: i + 1, meta: function (x) { return A.dayName(x.date); } }); }), 3, '笔') : '<p class="hint mid">这一段没有</p>') + '</div>';
  }
  A.on('top', function (d) { V.top = d; A.refresh(); });

  // =====================================================
  //  换账本 / 搜索
  // =====================================================
  A.sel = function (k) { V.sel = k; };
  A.on('books', function () { A.sheet('<h3>换账本<small>每本各算各的</small></h3>' + bookRows('book', A.book().id)); });
  function bookRows(act, cur) {
    var R = S.get().records;
    return '<div class="shelf">' + S.books().map(function (b) {
      var n = R.filter(function (r) { return !r.deleted && r.book === b.id; }).length;
      return '<button class="vol" data-kind="' + b.kind + '" data-act="' + act + '" data-arg="' + esc(b.id) + '"' + (b.id === cur ? ' aria-current="true"' : '') + ' aria-label="' + esc(b.name) + '，' + n + ' 笔"><span class="cv-w"><span class="cv">' + window.Covers.html(b.cover, b.kind) + '</span>' + (b.id === cur ? '<span class="ck">' + I.svg('check', 15, 3) + '</span>' : '') + '</span><b>' + esc(b.name) + '</b><small>' + (n ? n + ' 笔' : '还空着') + '</small></button>';
    }).join('') + '<button class="vol new" data-act="newBook"><span class="cv-w"><span class="cv">' + I.svg('plus', 26, 2.2) + '</span></span><b>新建</b><small>挑个封面</small></button></div>';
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
    $('qb').innerHTML = !q.trim() ? '<div class="empty">' + I.face(90, 'busy') + '<p>所有账本一起找</p></div>' : !l.length ? '<div class="empty">' + I.face(90) + '<p>没有这个</p></div>' :
      '<p class="hint">找到 ' + l.length + ' 笔，支出 ' + C.yuan(s.outFen) + '，收入 ' + C.yuan(s.inFen) + '</p><div class="card">' + l.slice(0, 200).map(function (r) { return A.row(r, { meta: function (x) { return A.dayName(x.date) + ' · ' + S.book(x.book).name; } }); }).join('') + '</div>';
  }
  A.bookRows = bookRows; A.research = function () { if ($('q')) find($('q').value); };
})();
