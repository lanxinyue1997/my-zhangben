/*
 * entry.js —— 中间的「＋」：记一笔、改一笔
 */
(function () {
  'use strict';
  var A = window.App, C = window.Core, S = window.Store, I = window.Icons, $ = A.$, esc = A.esc;
  var E = null, lastCat = {};

  /** o.edit：改这一笔；o.book：记到哪本 */
  function open(o) {
    o = o || {}; var r = o.edit;
    if ($('entry')) close();
    A.closeSheet();
    if (r) E = { edit: r.id, book: r.book, dir: C.isCap(r) ? 'cap' : r.dir, cat: r.cat, expr: (r.amountFen / 100).toFixed(2).replace(/\.?0+$/, ''), date: r.date, note: r.note || '', who: r.who || '' };
    else E = { edit: null, book: (o.book || A.book().id), dir: null, cat: null, expr: '', date: o.date || A.today(), note: '', who: '' };
    if (!r) setBook(E.book);
    A.full('entry', r ? '改一笔' : '记一笔', close);
    draw();
  }
  function close() { A.closeFull('entry', close); E = null; }
  function B() { return S.book(E.book) || A.book(); }
  function K() { return C.KINDS[B().kind]; }
  function setBook(id) {
    E.book = id; var k = B().kind;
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
    var l = cats(), me = '<i class="flow-me">我</i>', ta = '<i class="flow-ta">TA</i>'; A.skin(k, $('entry'));
    $('entry').innerHTML =
      '<div class="en-h"><button class="ib" data-act="enX" aria-label="关闭">' + I.svg('x', 22) + '</button><div class="en-t" role="tablist">' +
        (tabs.length ? tabs.map(function (t) { return '<button role="tab" data-act="enDir" data-arg="' + t[0] + '" aria-selected="' + (t[0] === E.dir) + '">' + t[1] + '</button>'; }).join('') : '<b>' + (E.edit ? '改一笔' : '借还') + '</b>') + '</div>' +
        (E.edit ? '<button class="ib" data-act="enDel" aria-label="删掉这一笔">' + I.svg('trash', 21) + '</button>' : '<button class="en-ai" data-act="enAi">' + I.svg('spark', 16) + 'AI 记</button>') + '</div>' +
      '<div class="en-c' + (l.length <= 4 && (k === 'loan' || E.dir === 'cap') ? ' big' : '') + '" id="enC">' + l.map(function (c) {
        return '<button class="ct" data-act="enCat" data-arg="' + esc(c[0]) + '" aria-pressed="' + (c[0] === E.cat) + '">' + A.bub(c[2], 28) + '<span>' + esc(c[1]) + '</span>' + (c[3] ? '<small class="flow">' + (k === 'loan' ? (c[3] === 'in' ? ta : me) + '<u>¥</u>' + I.svg('right', 15, 2.6) + (c[3] === 'in' ? me : ta) : c[3] === 'in' ? '钱进来' : '钱出去') + '</small>' : '') + '</button>';
      }).join('') + (k === 'loan' || E.dir === 'cap' ? '' : '<button class="ct add" data-act="enAdd"><span class="bub">' + I.svg('plus', 24) + '</span><span>添加</span></button>') + '</div>' +
      '<div class="en-p">' +
        '<div class="en-a"><button class="chip" data-act="enBook"' + (E.edit ? ' disabled' : '') + '>' + I.color(K().icon, 18) + esc(b.name) + '</button><button class="chip" data-act="enDate">' + I.svg('cal', 17) + '<span id="enD"></span></button><span class="en-n" id="enN"></span></div>' +
        (K().who ? '<div class="en-w"><input id="enW" maxlength="16" autocomplete="off" placeholder="' + K().whoAsk + '" aria-label="' + K().who + '" value="' + esc(E.who) + '"><div class="ws" id="enWs"></div></div>' : '') +
        '<input id="enO" maxlength="60" autocomplete="off" placeholder="备注（可不填）" aria-label="备注" value="' + esc(E.note) + '">' +
        '<div class="keys">' + ['1', '2', '3', 'del', '4', '5', '6', '+', '7', '8', '9', '-', 'again', '0', '.', 'ok'].map(function (x) {
          var t = x === 'del' ? I.svg('del', 25) : x === 'ok' ? (E.edit ? '改好了' : '完成') : x === 'again' ? (E.edit ? '取消' : '再记') : x === '-' ? '−' : x;
          return '<button data-act="enKey" data-arg="' + x + '"' + (x === 'del' ? ' aria-label="删一位"' : x === 'ok' ? ' class="ok"' : x === 'again' ? ' class="tx"' : '') + '>' + t + '</button>';
        }).join('') + '</div></div>';
    $('enO').oninput = function () { E.note = this.value; };
    if ($('enW')) $('enW').oninput = function () { E.who = this.value; marks(); };
    pad(); whos();
    var on = $('enC').querySelector('[aria-pressed="true"]'); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function pad() {
    var op = /[+\-]/.test(E.expr), v = C.evalAmount(E.expr), d = dirOf();
    $('enN').className = 'en-n ' + (d === 'in' ? 'up' : B().kind === 'invest' ? 'down' : '') + (E.expr.length > 9 ? ' sm' : '');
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
    box.innerHTML = l.map(function (x) { return '<button class="wp" data-act="enWho" data-arg="' + esc(x[0]) + '">' + (B().kind === 'invest' ? '<span class="who p">' + esc(x[0]) + '</span>' : A.who(x[0])) + (x[1] ? '<small>' + x[1] + '</small>' : '') + '</button>'; }).join(''); marks();
  }
  function marks() { $('enWs').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.arg === E.who.trim()); }); }

  A.on('enX', close);
  A.on('enAi', function () { close(); window.AI.open(); });
  A.on('enDir', function (d) {
    if (d === 'loan') { setBook(S.bookOfKind('loan').id); draw(); return; }
    var same = E.dir !== d && S.sharedDirs(B().kind); E.dir = d; if (!same) defCat(); draw();
  });
  A.on('enCat', function (c) { E.cat = c; $('enC').querySelectorAll('.ct').forEach(function (x) { if (x.dataset.arg) x.setAttribute('aria-pressed', x.dataset.arg === c); }); pad(); if (B().kind === 'loan') whos(); });
  A.on('enWho', function (w) { E.who = E.who.trim() === w ? '' : w; $('enW').value = E.who; marks(); });
  A.on('enKey', function (k) {
    if (k === 'ok') return save(false);
    if (k === 'again') return E.edit ? close() : save(true);
    E.expr = C.pressKey(E.expr, k); pad();
  });
  A.on('enBook', function () { A.sheet('<h3>记到哪本</h3>' + A.bookRows('enBk', E.book)); });
  A.on('enBk', function (id) { A.closeSheet(); setBook(id); E.who = ''; draw(); });
  A.on('enAdd', function () { window.Mine.catSheet(B(), E.dir, function (id) { E.cat = id; draw(); }); });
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
    var x = { book: E.book, dir: dirOf(), cat: E.cat, amountFen: fen, date: E.date, note: note, who: who };
    if (E.edit) {
      var id = E.edit, old = S.update(id, x); close(); A.research();
      A.toast('改好了', { undo: function () { S.update(id, old); A.research(); } });
      return;
    }
    var r = S.add(x), t = A.view(r); lastCat[E.book + E.dir] = E.cat;
    if (navigator.vibrate) navigator.vibrate(20);
    if (again) { E.expr = ''; E.note = ''; draw(); } else {
      close();
      // 记到别的账本、别的月份去了：翻过去，让人看见刚记的这笔
      if (A.state.page === 'list' && x.book !== A.book().id) { A.setBook(x.book); A.refresh(); }
    }
    A.toast('记上了：' + t.title + ' ' + t.sign + C.yuan(fen) + (x.book !== 'b_daily' ? ' · ' + b.name : '') + (x.date === A.today() ? '' : ' · ' + A.dayName(x.date)), { undo: function () { S.remove(r.id); } });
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
