/*
 * entry.js —— 中间的「＋」：记一笔、改一笔
 */
(function () {
  'use strict';
  var A = window.App, C = window.Core, S = window.Store, I = window.Icons, $ = A.$, esc = A.esc;
  var E = null, lastCat = {};

  /** o.edit：改这一笔；o.book：记到哪本；o.cat / o.who / o.fen：先替你选好（借还里点「还我」用）；o.patch：先替你改好几样（查一查挪账用），点「改好了」才算 */
  function open(o) {
    o = o || {}; var r = o.edit;
    if ($('entry')) close();
    A.closeSheet();
    if (r) E = { edit: r.id, book: r.book, dir: C.isCap(r) ? 'cap' : r.dir, cat: r.cat, expr: plain(r.amountFen), date: r.date, note: r.note || '', who: r.who || '', sub: r.sub || '' };
    else E = { edit: null, book: (o.book || A.book().id), dir: null, cat: null, expr: '', date: o.date || A.today(), note: '', who: '', sub: '' };
    if (!r) { setBook(E.book); if (o.cat) E.cat = o.cat; if (o.who) E.who = o.who; if (o.fen) E.expr = plain(o.fen); } else if (o.patch) Object.keys(o.patch).forEach(function (k) { if (k in E) E[k] = o.patch[k]; });
    A.full('entry', r ? '改一笔' : '记一笔', close);
    draw();
  }
  function plain(fen) { return (fen / 100).toFixed(2).replace(/\.?0+$/, ''); }
  function close() { A.closeFull('entry', close); E = null; }
  function B() { return S.book(E.book) || A.book(); }
  function K() { return C.KINDS[B().kind]; }
  /** 改一笔时换账本：方向尽量不变，那本里有同名的分类就用同名的；要写人的，先从备注里认一认 */
  function moveBook(id) {
    var d = dirOf(), name = curCat()[1]; E.book = id; E.sub = ''; var k = B().kind; E.dir = d;
    if (k === 'loan') E.cat = d === 'out' ? 'lend' : 'borrow'; else { var hit = cats().filter(function (c) { return c[1] === name; })[0]; if (hit) E.cat = hit[0]; else defCat(); }
    if (K().needWho && !E.who) E.who = window.Check.whoFrom(E.note, window.Check.names(S), true);
  }
  function setBook(id) {
    E.sub = ''; E.book = id; var k = B().kind;
    E.dir = k === 'invest' || k === 'biz' ? 'in' : 'out'; defCat();
  }
  function cats() { return B().kind === 'loan' ? S.catsOf(B()) : S.catsOf(B(), E.dir); }
  function defCat() { var l = cats(), k = E.book + E.dir; E.cat = lastCat[k] && l.some(function (c) { return c[0] === lastCat[k]; }) ? lastCat[k] : (l[0] || [''])[0]; }
  function curCat() { return S.cat(B(), E.dir === 'cap' ? 'out' : E.dir, E.cat); }
  function dirOf() {
    var c = (B().kind === 'loan' ? C.CATS.loan : E.dir === 'cap' ? C.CATS['biz|cap'] : []).filter(function (x) { return x[0] === E.cat; })[0];
    return c ? c[3] : E.dir;
  }

  function draw() {
    var b = B(), k = b.kind, N = K().dirs, tabs = k === 'loan' ? [] : k === 'invest' ? [['in', N.in], ['out', N.out]] : k === 'biz' ? [['in', N.in], ['out', N.out], ['cap', '本金']] : [['out', N.out], ['in', N.in]];
    if (k === 'daily' && !E.edit && S.bookOfKind('loan')) tabs.push(['loan', '借还']);
    if (k === 'loan' && !E.edit && home()) tabs = [['out', '支出'], ['in', '收入'], ['loan', '借还']];   // 从借还也能直接点回支出、收入
    var l = cats(); A.skin(k, $('entry'));
    $('entry').innerHTML =
      '<div class="en-h"><button class="ib" data-act="enX" aria-label="关闭">' + I.svg('x', 22) + '</button><div class="en-t" role="tablist">' +
        (tabs.length ? tabs.map(function (t) { return '<button role="tab" data-act="enDir" data-arg="' + t[0] + '" aria-selected="' + (t[0] === (k === 'loan' ? 'loan' : E.dir)) + '">' + t[1] + '</button>'; }).join('') : '<b>' + (E.edit ? '改一笔' : '借还') + '</b>') + '</div>' +
        (E.edit ? '<button class="ib" data-act="enDel" aria-label="删掉这一笔">' + I.svg('trash', 21) + '</button>' : '<button class="en-ai" data-act="enAi">' + I.svg('spark', 16) + 'AI 记</button>') + '</div>' +
      (k === 'loan' ? loanTop() : '<div class="en-c' + (l.length <= 4 && E.dir === 'cap' ? ' big' : '') + '" id="enC">' + l.map(function (c) {
        return '<button class="ct" data-act="enCat" data-arg="' + esc(c[0]) + '" aria-pressed="' + (c[0] === E.cat) + '">' + A.bub(c[2], 28) + '<span>' + esc(c[1]) + '</span>' + (c[3] ? '<small>' + (c[3] === 'in' ? '钱进来' : '钱出去') + '</small>' : '') + '</button>';
      }).join('') + (E.dir === 'cap' ? '' : '<button class="ct add" data-act="enAdd"><span class="bub">' + I.svg('plus', 24) + '</span><span>添加</span></button>') + '</div>') +
      '<div class="en-p">' +
        '<div class="ws subs" id="enS" role="group" aria-label="小标签"></div>' +
        '<div class="en-a"><button class="chip" data-act="enBook" aria-label="记在哪本，现在是' + esc(b.name) + '">' + I.color(K().icon, 18) + esc(b.name) + I.svg('down', 14, 2.4) + '</button><button class="chip" data-act="enDate">' + I.svg('cal', 17) + '<span id="enD"></span></button><span class="en-n" id="enN"></span></div>' +
        (K().who ? '<div class="en-w' + (k === 'loan' ? ' ln' : '') + '"><input id="enW" maxlength="16" autocomplete="off" placeholder="' + K().whoAsk + '" aria-label="' + K().who + '" value="' + esc(E.who) + '">' + (k === 'loan' ? '<button class="sbt" id="enF" data-act="enFull" hidden></button>' : '<div class="ws" id="enWs"></div>') + '</div>' : '') +
        '<input id="enO" maxlength="60" autocomplete="off" placeholder="备注（可不填）" aria-label="备注" value="' + esc(E.note) + '">' +
        '<div class="keys">' + ['1', '2', '3', 'del', '4', '5', '6', '+', '7', '8', '9', '-', 'again', '0', '.', 'ok'].map(function (x) {
          var t = x === 'del' ? I.svg('del', 25) : x === 'ok' ? (E.edit ? '改好了' : '完成') : x === 'again' ? (E.edit ? '取消' : '再记') : x === '-' ? '−' : x;
          return '<button data-act="enKey" data-arg="' + x + '"' + (x === 'del' ? ' aria-label="删一位"' : x === 'ok' ? ' class="ok"' : x === 'again' ? ' class="tx"' : '') + '>' + t + '</button>';
        }).join('') + '</div></div>';
    $('enO').oninput = function () { E.note = this.value; };
    if ($('enW')) $('enW').oninput = function () { E.who = this.value; marks(); };
    pad(); whos(); subs();
    var on = $('enC').querySelector('[aria-pressed="true"]'); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function home() { var b = E.from && S.book(E.from); return b && !b.deleted && b.kind === 'daily' ? b : S.bookOfKind('daily'); }
  /** 借还的上半屏：左边「我借出去的」、右边「我借来的」，下面挑人 */
  function loanTop() {
    function g(c, name, ids) {
      return '<div class="lg-b ' + c + '"><b>' + name + '</b><div>' + ids.map(function (id) { var t = C.CATS.loan.filter(function (x) { return x[0] === id; })[0]; return '<button class="ct" data-act="enCat" data-arg="' + id + '" aria-label="' + t[1] + '" aria-pressed="' + (E.cat === id) + '">' + A.bub(t[2], 28) + '<span>' + window.Loan.WORD[id] + '</span></button>'; }).join('') + '</div></div>';
    }
    return '<div class="en-c ln" id="enC"><div class="lgs">' + g('n', '借出去的', ['lend', 'collect']) + g('o', '借进来的', ['borrow', 'repay']) + '</div><div class="ppl" id="enWs"></div></div>';
  }
  function pad() {
    var op = /[+\-]/.test(E.expr), v = C.evalAmount(E.expr), d = dirOf();
    $('enN').className = 'en-n ' + A.tone(B().kind, d) + (E.expr.length > 9 ? ' sm' : '');
    $('enN').innerHTML = (op && !isNaN(v) ? '<small>= ' + C.yuan(v) + '</small>' : '') + '<b><i>¥</i>' + (E.expr || '0').replace(/-/g, '−') + '</b>';
    $('enD').textContent = E.date === A.today() ? '今天' : A.dayName(E.date).replace(/ 周.$/, '').replace(/^.* /, '');
  }
  /** 名字不用每次打：还钱时先列我欠着的人，收钱时先列欠我的人，别的时候列最近记过的 */
  function whos() {
    var box = $('enWs'); if (!box) return;
    var all = C.pick(S.get().records, E.book, { t: 'all' }).sort(C.byDateDesc), L = C.loans(all), l = [];
    if (E.cat === 'repay') l = L.owe.map(function (p) { return [p.who, '欠 ' + C.yuan(-p.fen)]; });
    else if (E.cat === 'collect') l = L.owed.map(function (p) { return [p.who, '欠 ' + C.yuan(p.fen)]; });
    else { var seen = {}; all.forEach(function (r) { var w = String(r.who || '').trim(); if (w && !seen[w] && l.length < 10) { seen[w] = 1; l.push([w, '']); } }); }
    box.hidden = !l.length;
    if (B().kind === 'loan') box.innerHTML = l.map(function (x) { return '<button class="pp" data-act="enWho" data-arg="' + esc(x[0]) + '">' + A.av(x[0], 'lg') + '<span>' + esc(x[0]) + '</span>' + (x[1] ? '<small>' + x[1] + '</small>' : '') + '</button>'; }).join('');
    else box.innerHTML = l.map(function (x) { return '<button class="wp" data-act="enWho" data-arg="' + esc(x[0]) + '">' + (B().kind === 'invest' ? '<span class="who p">' + esc(x[0]) + '</span>' : A.who(x[0])) + (x[1] ? '<small>' + x[1] + '</small>' : '') + '</button>'; }).join('');
    marks();
  }
  /** 小标签：点一下贴上，再点一下拿掉。最后那个「＋」能加能删 */
  function subs() {
    var box = $('enS'), b = B(); if (!box) return; box.hidden = !S.subOk(b) || E.dir === 'cap'; if (box.hidden) return;
    var l = S.subsOf(b, E.dir, E.cat); if (E.sub && l.indexOf(E.sub) < 0) l.unshift(E.sub);
    box.innerHTML = l.map(function (x) { return '<button class="sbt" data-act="enSub" data-arg="' + esc(x) + '" aria-pressed="' + (x === E.sub) + '">' + esc(x) + '</button>'; }).join('') + '<button class="sbt add" data-act="enSubs" aria-label="改小标签">' + I.svg('plus', 16, 2.4) + (l.length ? '' : '小标签') + '</button>';
    var on = box.querySelector('[aria-pressed="true"]'); box.scrollLeft = on ? Math.max(0, on.offsetLeft - 60) : 0;
  }
  A.on('enSub', function (x) { E.sub = E.sub === x ? '' : x; $('enS').querySelectorAll('[data-act="enSub"]').forEach(function (e) { e.setAttribute('aria-pressed', e.dataset.arg === E.sub); }); });
  A.on('enSubs', function () { window.Mine.subSheet(B(), E.dir, E.cat, function (n) { if (n) E.sub = n; if (E.sub && S.subsOf(B(), E.dir, E.cat, true).indexOf(E.sub) < 0) E.sub = ''; subs(); }); });
  function marks() { $('enWs').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.arg === E.who.trim()); }); full(); }
  /** 还钱的时候，给一个「还清 ¥700」，点一下就把数填好 */
  function full() {
    var f = $('enF'); if (!f) return; var p = E.edit ? null : window.Loan.find(E.who.trim(), E.book), d = p ? E.cat === 'collect' ? p.fen : E.cat === 'repay' ? -p.fen : 0 : 0;
    f.hidden = d <= 0; f.dataset.arg = d; f.textContent = '还清 ' + C.yuan(d);
  }
  A.on('enFull', function (x) { E.expr = plain(Number(x)); pad(); });

  A.on('enX', close);
  A.on('enAi', function () { close(); window.AI.open(); });
  A.on('enDir', function (d) {
    if (d === 'loan') { if (B().kind === 'loan') return; E.from = E.book; setBook(S.bookOfKind('loan').id); draw(); return; }
    if (B().kind === 'loan') { setBook(home().id); E.dir = d; defCat(); draw(); return; }
    var same = E.dir !== d && S.sharedDirs(B().kind); E.dir = d; if (!same) { defCat(); E.sub = ''; } draw();
  });
  A.on('enCat', function (c) { if (E.cat !== c) E.sub = ''; E.cat = c; subs(); $('enC').querySelectorAll('.ct').forEach(function (x) { if (x.dataset.arg) x.setAttribute('aria-pressed', x.dataset.arg === c); }); pad(); if (B().kind === 'loan') whos(); });
  A.on('enWho', function (w) { E.who = E.who.trim() === w ? '' : w; $('enW').value = E.who; marks(); });
  A.on('enKey', function (k) {
    if (k === 'ok') return save(false);
    if (k === 'again') return E.edit ? close() : save(true);
    E.expr = C.pressKey(E.expr, k); pad();
  });
  A.on('enBook', function () { A.sheet('<h3>' + (E.edit ? '挪到哪本' : '记到哪本') + '</h3>' + A.bookRows('enBk', E.book)); });
  A.on('enBk', function (id) { A.closeSheet(); if (id === E.book) return; if (E.edit) moveBook(id); else { setBook(id); E.who = ''; } draw(); });
  A.on('enAdd', function () { window.Mine.catSheet(B(), E.dir, function (id) { E.cat = id; E.sub = ''; draw(); }); });
  A.on('enDel', function () {
    var id = E.edit, r = S.find(id); close(); S.remove(id); A.refresh(); A.research();
    A.toast('删了：' + A.view(r).title + ' ' + C.yuan(r.amountFen), { undo: function () { S.restore(id); A.research(); } });
  });

  function save(again) {
    var fen = C.evalAmount(E.expr), b = B();
    if (isNaN(fen) || fen <= 0) { A.toast(E.expr ? '算出来要大于 0' : '先按个数'); return; }
    if (fen > 999999999999) { A.toast('这个数太大了，看看是不是多按了几位'); return; }
    var who = E.who.trim(), note = E.note.trim();
    if (K().needWho && !who) { A.toast(K().whoAsk); $('enW').focus(); return; }
    var x = { book: E.book, dir: dirOf(), cat: E.cat, amountFen: fen, date: E.date, note: note, who: K().who ? who : '', sub: S.subOk(b) && E.dir !== 'cap' ? E.sub : '' };
    if (E.edit) {
      var id = E.edit, to = S.find(id).book !== E.book, old = S.update(id, x); close(); A.research();
      A.toast(to ? '挪到「' + b.name + '」了' : '改好了', { undo: function () { S.update(id, old); A.research(); } });
      return;
    }
    var r = S.add(x), t = A.view(r); lastCat[E.book + E.dir] = E.cat; 
    if (navigator.vibrate) navigator.vibrate(20);
    if (again) { E.expr = ''; E.note = ''; E.sub = ''; draw(); } else {
      close();
      // 记到别的账本、别的月份去了：翻过去，让人看见刚记的这笔
      if (A.state.page === 'list' && x.book !== A.book().id) { A.setBook(x.book); A.refresh(); }
    }
    var odd = !again && window.Tidy.one(r.id);   // 刚记的这笔像是放错了地方：当场说一声
    A.toast('记上了：' + t.title + ' ' + t.sign + C.yuan(fen) + (odd ? '。' + odd.say : (x.book !== 'b_daily' ? ' · ' + b.name : '') + (x.date === A.today() ? '' : ' · ' + A.dayName(x.date))), { ms: odd ? 9000 : 0, act: odd ? odd.act : null, undo: function () { S.remove(r.id); } });
  }

  // ---------- 选日子 ----------
  A.on('enDate', function () { cal(E.date.slice(0, 7)); });
  A.on('calM', function (ym) { cal(ym); });
  A.on('calD', function (d) { A.closeSheet(); E.date = d; pad(); });
  function cal(ym) {
    var t = A.today(), p = ym.split('-').map(Number), lead = new Date(p[0], p[1] - 1, 1).getDay(), h = '';
    for (var i = 0; i < lead; i++) h += '<span></span>';
    for (var d = 1; d <= C.monthDays(ym); d++) { var k = ym + '-' + C.pad(d); h += '<button data-act="calD" data-arg="' + k + '"' + (k > t ? ' disabled' : '') + ' aria-pressed="' + (k === E.date) + '"' + (k === t ? ' class="now"' : '') + '>' + d + '</button>'; }
    A.sheet('<div class="yr"><button class="ib" data-act="calM" data-arg="' + C.shiftMonth(ym, -12) + '" aria-label="前一年">«</button><button class="ib" data-act="calM" data-arg="' + C.shiftMonth(ym, -1) + '" aria-label="上个月">' + I.svg('left', 22) + '</button><b>' + p[0] + ' 年 ' + p[1] + ' 月</b><button class="ib" data-act="calM" data-arg="' + C.shiftMonth(ym, 1) + '"' + (ym >= t.slice(0, 7) ? ' disabled' : '') + ' aria-label="下个月">' + I.svg('right', 22) + '</button><button class="ib" data-act="calM" data-arg="' + C.shiftMonth(ym, 12) + '"' + (C.shiftMonth(ym, 12) > t.slice(0, 7) ? ' disabled' : '') + ' aria-label="后一年">»</button></div>' +
      '<div class="cal"><small>日</small><small>一</small><small>二</small><small>三</small><small>四</small><small>五</small><small>六</small>' + h + '</div><div class="two"><button class="btn" data-act="calD" data-arg="' + C.addDays(t, -1) + '">昨天</button><button class="btn ink" data-act="calD" data-arg="' + t + '">今天</button></div>');
  }
  window.Entry = { open: open, close: close, isOpen: function () { return !!E; }, useBook: function (id) { if (E && !E.edit) { setBook(id); E.who = ''; draw(); } } };
})();
