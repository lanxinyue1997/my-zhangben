/*
 * tidy.js —— 「查一查」：把像是记错地方的账一条条摆出来，点一下就挪过去；首页的提醒、刚记完的提醒也在这
 */
(function () {
  'use strict';
  var A = window.App, C = window.Core, S = window.Store, I = window.Icons, K = window.Check, $ = A.$, esc = A.esc, memo = { rev: -1, l: [] };

  function all() { if (memo.rev !== S.rev()) memo = { rev: S.rev(), l: K.scan(S) }; return memo.l; }
  function find(id) { return all().filter(function (x) { return x.id === id; })[0] || null; }
  /** 挪过去会变成什么样，写成一行 */
  function toHtml(x) {
    var r = S.find(x.id), p = x.patch, b = S.book(p.book || r.book), c = S.cat(b, p.dir || r.dir, p.cat || r.cat);
    return (p.book ? '<span class="bk-t" data-kind="' + b.kind + '">' + esc(b.name) + '</span>' : '') + A.bub(c[2], 20) + '<b>' + esc(b.kind === 'loan' ? { borrow: '借给我', repay: '我还了', lend: '借走', collect: '还给我' }[p.cat || r.cat] : c[1]) + '</b>' + (p.sub ? '<span class="sb">' + esc(p.sub) + '</span>' : '') + (p.who ? A.who(p.who) : x.need ? '<span class="who q"><i>？</i>是谁</span>' : '');
  }
  function yes(x) { return x.del ? '删掉这笔' : x.rule === 'ask' ? '算借的' : x.patch.book ? '挪过去' : '改过去'; }
  function no(x) { return x.del ? '都留着' : x.rule === 'ask' ? '就是给的' : '不用'; }

  /** 照建议做掉几条，返回怎么退回去 */
  function fix(l) {
    var olds = [], dels = [];
    l.forEach(function (x) { if (x.del) dels.push(x.id); else olds.push([x.id, S.update(x.id, x.patch)]); }); if (dels.length) S.remove(dels);
    return function () { olds.forEach(function (o) { S.update(o[0], o[1]); }); if (dels.length) S.restore(dels); draw(); A.research(); };
  }
  function done(l, text) { var back = fix(l); draw(); A.refresh(); A.toast(text, { undo: back }); }
  /** 不知道是谁的，先问名字 */
  function askWho(x, then) {
    var b = S.book(x.patch.book), ns = K.names(S).slice(0, 12), h = function (w) { A.closeSheet(); if (w) then(Object.assign({}, x, { need: false, patch: Object.assign({}, x.patch, { who: w }) })); };
    A.sheet('<h3>' + esc(C.KINDS[b.kind].whoAsk) + '</h3><div class="ws wrap" id="tdW">' + ns.map(function (n) { return '<button class="wp" data-w="' + esc(n) + '">' + A.who(n) + '</button>'; }).join('') + '</div><label class="fd">或者写一个<input id="tdN" maxlength="16" autocomplete="off"></label><button class="btn ink wide" id="tdY">挪过去</button>');
    $('tdW').onclick = function (e) { var t = e.target.closest('[data-w]'); if (t) A.guard(function () { h(t.dataset.w); }); };
    $('tdY').onclick = function () { var w = $('tdN').value.trim(); if (!w) { A.toast('写个名字'); $('tdN').focus(); return; } A.guard(function () { h(w); }); };
  }
  function one(x) { if (x.need) askWho(x, one); else done([x], x.del ? '删了一笔' : x.patch.book ? '挪到「' + S.book(x.patch.book).name + '」了' : '改好了'); }

  // ---------- 页面 ----------
  function close() { A.closeFull('tidy', close); }
  A.on('tidyX', close);
  A.on('tidy', function () { A.closeSheet(); if (!$('tidy')) { var e = A.full('tidy', '查一查', close); A.skin('', e); } draw(); });
  A.on('tdYes', function (id) { var x = find(id); if (x) one(x); });
  A.on('tdNo', function (id) { S.see(id); draw(); A.refresh(); A.toast('好，这笔不再提', { undo: function () { S.see(id, true); draw(); } }); });
  A.on('tdAll', function () { var l = all().filter(sure); if (l.length) done(l, '改好了 ' + l.length + ' 笔'); });
  A.on('tdEdit', function (id) { var r = S.find(id); if (r) window.Entry.open({ edit: r }); });
  A.on('tdAi', function () { close(); window.AI.open({ ask: '帮我梳理一下账单' }); });
  function sure(x) { return !x.need && !x.del && x.rule !== 'ask'; }   // 「全照做」只做有把握的；删、问人、是不是借的，都要一条条点
  function draw() {
    var e = $('tidy'); if (!e) return; var l = all(), n = l.filter(sure).length, top = e.querySelector('.td-b') ? e.querySelector('.td-b').scrollTop : 0;
    e.innerHTML = '<header class="head td-h"><div class="bar"><button class="ib" data-act="tidyX" aria-label="返回">' + I.svg('left', 24) + '</button><b>查一查</b></div><div class="hero"><div class="h-l"><div class="h-lbl">' + (l.length ? '好像放错了地方' : '翻了一遍') + '</div><div class="h-num">' + (l.length ? l.length + '<u>笔</u>' : '都对') + '</div></div>' + I.face(74, l.length ? 'side' : 'happy') + '</div></header><div class="td-b">' +
      K.ORDER.map(function (k) {
        var g = l.filter(function (x) { return x.rule === k; }); if (!g.length) return '';
        return '<div class="card"><div class="c-h"><h2>' + K.TITLE[k] + '</h2><span class="tag">' + g.length + ' 笔</span></div>' + g.slice(0, 60).map(function (x) {
          var r = S.find(x.id), v = A.view(r);
          return '<div class="td-i"><button class="row" data-act="tdEdit" data-arg="' + esc(x.id) + '">' + A.bub(v.icon) + '<span class="r-m"><span class="r-h">' + v.head + (v.note ? '<span class="nt">' + esc(v.note) + '</span>' : '') + '</span><small>' + esc(A.dayName(r.date) + ' · ' + S.book(r.book).name) + '</small></span><span class="r-a ' + v.cls + '">' + v.sign + C.fmt(r.amountFen) + '</span></button>' +
            '<div class="td-t">' + (x.del ? '<span>同一天有一笔一模一样的</span>' : I.svg('right', 16, 2.6) + toHtml(x)) + '</div><div class="td-a"><button class="btn s" data-act="tdNo" data-arg="' + esc(x.id) + '">' + no(x) + '</button><button class="btn s ink" data-act="tdYes" data-arg="' + esc(x.id) + '">' + yes(x) + '</button></div></div>';
        }).join('') + '</div>';
      }).join('') + (l.length ? '' : '<div class="card empty">' + I.face(96, 'sleep') + '<b>没有放错的</b><p>以后记错了地方，我会在首页说一声</p></div>') +
      '<button class="card slim td-ai" data-act="tdAi">' + I.face(40) + '<span><b>让' + esc(window.AI.name()) + '再翻一遍</b><small>看得更细，能照你说的挪</small></span>' + I.svg('right', 18) + '</button></div>' + (n > 1 ? '<div class="td-f"><button class="btn ink wide" data-act="tdAll">' + n + ' 笔有把握的，全照做</button></div>' : '');
    e.querySelector('.td-b').scrollTop = top;
  }

  // ---------- 提醒 ----------
  /** 首页：这本里有放错的才出现 */
  function card(b) {
    var l = all().filter(function (x) { return S.find(x.id).book === b.id; }); if (!l.length) return '';
    var g = K.ORDER.map(function (k) { var n = l.filter(function (x) { return x.rule === k; }).length; return n ? { loan: '像借款', ask: '要问你', gift: '像人情', invest: '像投资', biz: '像生意', cat: '分类不对', dup: '像记重' }[k] + ' ' + n : ''; }).filter(Boolean);
    return '<button class="card slim td-c" data-act="tidy">' + I.face(44) + '<span><b>' + l.length + ' 笔好像放错了地方</b><span class="tgs">' + g.map(function (t) { return '<span class="tag cold">' + t + '</span>'; }).join('') + '</span></span><span class="go">看看' + I.svg('right', 16, 2.4) + '</span></button>';
  }
  /** 刚记完的那一笔有没有放错：有就给提示条一句话和一个按钮 */
  function justNow(id) {
    var x = find(id); if (!x) return null; var b = x.patch && x.patch.book && S.book(x.patch.book), r = S.find(id);
    return { say: x.del ? '今天已经有一笔一样的了' : x.rule === 'ask' ? '这是借出去的吗' : b ? '这笔该进「' + b.name + '」吧' : '这笔像是「' + S.cat(S.book(r.book), r.dir, x.patch.cat)[1] + '」', act: x.del ? null : [x.rule === 'ask' ? '算借的' : '挪过去', function () { one(x); }] };
  }
  window.Tidy = { card: card, one: justNow, draw: draw, findings: all, to: toHtml };
})();
