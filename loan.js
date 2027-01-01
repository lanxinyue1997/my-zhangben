/*
 * loan.js —— 借还账本自己的样子：一个人一张欠条。明细、统计、点开某个人
 * 颜色：欠我的 = 橙，我欠的 = 玫红，还掉的 = 绿
 */
(function () {
  'use strict';
  var A = window.App, C = window.Core, S = window.Store, I = window.Icons, esc = A.esc, money = A.money, K = A.kit;
  var V = { who: 'owed', flow: 'out' };
  var WORD = { lend: '借给 TA', collect: 'TA 还我', borrow: '跟 TA 借', repay: '还给 TA' };

  function all(id) { return (id ? C.pick(S.get().records, id, { t: 'all' }) : A.records({ t: 'all' })).sort(C.byDateDesc); }
  function days(p) { return p.since ? Math.max(0, C.daysBetween(p.since, A.today())) : 0; }
  function since(p) { var n = days(p); return n < 1 ? '今天借的' : n < 60 ? n + ' 天了' : n < 730 ? Math.round(n / 30.4) + ' 个月了' : Math.floor(n / 365) + ' 年多了'; }
  function side(p) { return p.fen > 0 ? 'n' : 'o'; }
  function find(name, id) { var L = C.loans(all(id)); return L.owed.concat(L.owe, L.clear).filter(function (p) { return p.who === name; })[0]; }
  function faces(l) { return '<span class="avs">' + l.slice(0, 4).map(function (p) { return A.av(p.who); }).join('') + (l.length > 4 ? '<i class="av more">+' + (l.length - 4) + '</i>' : '') + '</span>'; }
  /** 还了多少的那根槽：绿的是还掉的，剩下的留着底色 */
  function slot(p) { var t = p.base || 1; return '<span class="slot"><i style="width:' + (p.back ? Math.max(4, p.back / t * 100) : 0) + '%"></i></span>'; }

  // ---------- 明细 ----------
  function list(el) {
    var l = all(), L = C.loans(l), H = '<header class="head">' + K.bar() + '</header><div class="body">';
    function tile(c, name, fen, ps) { return '<div class="tl ' + c + (fen >= 10000000 ? ' sm' : '') + '"><small>' + name + '</small><b class="t-' + c + '">' + money(fen) + '</b>' + (ps.length ? faces(ps) : '<span class="t-none">没有</span>') + '</div>'; }
    H += '<div class="card note ln-top"><i class="tape"></i><div class="ov">' + tile('n', '别人欠我', L.owedFen, L.owed) + tile('o', '我欠别人', L.oweFen, L.owe) + '</div></div>' + window.Tidy.card(A.book()) + K.backup();
    if (!l.length) { el.innerHTML = H + K.empty(A.book()) + '</div>'; return; }
    H += L.owed.concat(L.owe).map(ticket).join('');
    if (L.clear.length) H += '<div class="card slim clr"><span class="stamp">两清</span>' + L.clear.map(function (p) { return '<button data-act="who" data-arg="' + esc(p.who) + '">' + A.who(p.who) + '</button>'; }).join('') + '</div>';
    var ym = '', rows = l.map(function (r) {
      var m = r.date.slice(0, 7), h = m === ym ? '' : '<div class="yl"><span>' + (m.slice(0, 4) === A.today().slice(0, 4) ? '' : m.slice(0, 4) + '年') + Number(m.slice(5)) + '月</span></div>'; ym = m;
      return h + A.row(r, { day: 1 });
    });
    el.innerHTML = H + '<div class="card"><div class="c-h"><h2>每一笔</h2><small class="c-n">' + l.length + ' 笔</small></div>' + K.fold('loan', rows, 30, '笔') + '</div></div>';
  }
  /** 一张欠条：左边票根是人，右边是还差多少、还到哪了 */
  function ticket(p) {
    var me = p.fen < 0;
    return '<div class="iou ' + side(p) + '"><button class="iou-b" data-act="who" data-arg="' + esc(p.who) + '"><span class="iou-l">' + A.av(p.who, 'lg') + '<small>' + (me ? '我欠' : '欠我') + '</small></span>' +
      '<span class="iou-r"><span class="iou-t"><b>' + esc(p.who) + '</b><small>' + since(p) + '</small></span><em class="t-' + side(p) + (Math.abs(p.fen) >= 10000000 ? ' sm' : '') + '">' + money(Math.abs(p.fen)) + '</em>' + slot(p) +
      '<small class="iou-s">' + (p.back ? '<span>还了 <b>' + C.fmt(p.back) + '</b></span><span>共 ' + C.fmt(p.base) + '</span>' : '<span>还没还过</span><span>共 ' + C.fmt(p.base) + '</span>') + '</small></span></button>' +
      '<button class="iou-g" data-act="loanBack" data-arg="' + esc(p.who) + '" aria-label="' + (me ? '我还 ' + esc(p.who) + ' 的钱' : esc(p.who) + ' 还我钱') + '">' + (me ? '去还' : '还我') + '</button></div>';
  }
  A.on('loanBack', function (name) { go(name); });
  A.on('loanAll', function (name) { go(name, true); });
  A.on('loanMore', function (name) { var p = find(name); A.closeSheet(); window.Entry.open({ book: A.book().id, cat: p && p.fen < 0 ? 'borrow' : 'lend', who: name }); });
  function go(name, full) { var p = find(name); if (!p) return; A.closeSheet(); window.Entry.open({ book: A.book().id, cat: p.fen < 0 ? 'repay' : 'collect', who: name, fen: full ? Math.abs(p.fen) : 0 }); }

  // ---------- 点开某个人 ----------
  function person(name) {
    var l = all().filter(function (r) { return (String(r.who || '').trim() || '没写名字') === name; }), p = C.loans(l), x = p.owed[0] || p.owe[0], c = x && side(x), at = 0, left = {}, SIGN = { lend: 1, collect: -1, borrow: -1, repay: 1 };
    l.slice().reverse().forEach(function (r) { at += (SIGN[r.cat] || 0) * r.amountFen; left[r.id] = at; });
    A.sheet('<div class="pn">' + A.av(name, 'xl') + '<span><h3>' + esc(name) + '</h3><small>' + l.length + ' 次来往</small></span>' + (x ? '' : '<span class="stamp">两清</span>') + '</div>' +
      (x ? '<div class="tl ' + c + ' pn-t"><small>' + (x.fen > 0 ? '还欠我' : '我还欠') + '</small><b class="t-' + c + '">' + money(Math.abs(x.fen)) + '</b>' + slot(x) + '<span class="pn-s"><span>借 <b>' + C.fmt(x.base) + '</b></span><span>还 <b class="t-i">' + C.fmt(x.back) + '</b></span><span>' + since(x) + '</span></span></div>' +
        '<div class="two pn-g"><button class="btn" data-act="loanBack" data-arg="' + esc(name) + '">还一部分</button><button class="btn ink" data-act="loanAll" data-arg="' + esc(name) + '">全还清</button></div>' : '<div class="two pn-g one"><button class="btn" data-act="loanMore" data-arg="' + esc(name) + '">再借一笔</button></div>') +
      '<div class="s-list">' + l.map(function (r) { var v = left[r.id]; return A.row(r, { solo: 1, meta: function () { return A.dayName(r.date).split(' ')[0] + (v ? ' · ' + (v > 0 ? '欠我 ' : '我欠 ') + C.fmt(v) : ' · 两清'); } }); }).join('') + '</div>', { tall: 1 });
  }

  // ---------- 统计 ----------
  function stat(el) {
    var l = all(), L = C.loans(l), sum = C.summary(l), T = { lend: 0, collect: 0, borrow: 0, repay: 0 }, H = '<header class="head">' + K.bar() + '</header><div class="body">';
    if (!l.length) { el.innerHTML = H + K.empty(A.book()) + '</div>'; return; }
    l.forEach(function (r) { if (r.cat in T) T[r.cat] += r.amountFen; });
    function tile(c, name, tot, back, left, w) {
      if (!tot && !back && !left) return '';
      var p = back + left ? back / (back + left) : 1, q = Math.round(p * 100);
      return '<div class="tl ' + c + ' wide"><div class="tl-n"><small>' + name + '</small><b class="t-' + c + '">' + money(tot) + '</b><span class="tl-d">' + (left ? w[1] + '<b>' + money(left) + '</b>' : '都清了') + '</span></div><div class="big-slot">' + (back ? '<i class="i" style="flex:' + Math.max(q, 4) + '">' + (q > 24 ? w[0] + ' ' + q + '%' : '') + '</i>' : '') + (left ? '<i class="' + c + '" style="flex:' + Math.max(100 - q, 4) + '">' + (q < 76 ? w[1] + ' ' + (100 - q) + '%' : '') + '</i>' : '') + '</div></div>';
    }
    H += '<div class="card ov">' + tile('n', '一共借出去', T.lend, T.collect, L.owedFen, ['收回', '没回来']) + tile('o', '一共借进来', T.borrow, T.repay, L.oweFen, ['还了', '还欠']) + '</div>';
    var w = V.who; if (!L[w].length) w = w === 'owed' ? 'owe' : 'owed';
    if (L[w].length) {
      var P = L[w], tot = w === 'owed' ? L.owedFen : L.oweFen;
      H += '<div class="card"><div class="c-h"><h2>谁还没清</h2>' + A.seg('loanWho', w, [['owed', '欠我的'], ['owe', '我欠的']], 'sm') + '</div>' + (P.length > 1 ? K.donut(P.map(function (p) { return [p.who, Math.abs(p.fen) / tot]; })) : '') + P.map(function (p, i) {
        return '<button class="row rk" data-act="who" data-arg="' + esc(p.who) + '">' + A.av(p.who, 'lg') + '<span class="r-m"><span class="rk-t"><span><b>' + esc(p.who) + '</b><small>' + since(p) + '</small></span><b class="t-' + side(p) + '">' + money(Math.abs(p.fen)) + '</b></span><span class="track"><i style="width:' + Math.max(1.5, Math.abs(p.fen) / Math.abs(P[0].fen) * 100) + '%;background:' + K.pal[Math.min(i, 5)] + '"></i></span></span></button>';
      }).join('') + '</div>';
    }
    var open = L.owed.concat(L.owe).sort(function (a, b) { return days(b) - days(a); }), mx = open.length && days(open[0]);
    if (mx > 0) H += '<div class="card"><div class="c-h"><h2>欠了多久</h2><span class="lgd">' + (L.owed.length ? '<i class="n"></i>欠我' : '') + (L.owe.length ? '<i class="o"></i>我欠' : '') + '</span></div>' + K.fold('loanAge', open.map(function (p) {
      return '<button class="age" data-act="who" data-arg="' + esc(p.who) + '"><span class="age-n">' + esc(p.who) + '</span><span class="age-b"><i class="' + side(p) + '" style="width:' + Math.max(3, days(p) / mx * 100) + '%"></i></span><b>' + days(p) + '<u>天</u></b></button>';
    }), 6, '人') + '</div>';
    var f = V.flow; if (!sum[f + 'Fen']) f = f === 'out' ? 'in' : 'out';
    H += '<div class="card"><div class="c-h"><h2>每月进出</h2>' + A.seg('loanFlow', f, [['out', '拿出去'], ['in', '拿进来']], 'sm') + '</div>' + K.chart(C.trend(sum, { t: 'all' }, A.today()), f, 'loan') + '</div>';
    el.innerHTML = H + '</div>';
  }
  A.on('loanWho', function (x) { V.who = x; A.refresh(); });
  A.on('loanFlow', function (x) { V.flow = x; A.sel(null); A.refresh(); });

  window.Loan = { list: list, stat: stat, person: person, find: find, WORD: WORD };
})();
