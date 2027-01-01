/*
 * app.js —— 外壳：底部导航、弹层、提示条、返回键、新版本提示，和各页共用的小工具
 */
(function () {
  'use strict';
  var VERSION = 'v6';
  var C = window.Core, S = window.Store, I = window.Icons, UI_KEY = 'yanji-ui-v1';
  var $ = function (id) { return document.getElementById(id); };
  var ui = {};
  try { ui = JSON.parse(localStorage.getItem(UI_KEY)) || {}; } catch (e) { ui = {}; }
  var state = { page: 'list', book: ui.book || 'b_daily', range: null, today: C.ymd(new Date()) };
  var acts = {}, pages = {}, A = {};

  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function saveUi() { ui.book = state.book; try { localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch (e) { /* 记不住上次看哪本，不要紧 */ } }
  function on(name, fn) { acts[name] = fn; }
  function today() { return C.ymd(new Date()); }

  // ---------- 账本和时间段 ----------
  function book() { var b = S.book(state.book); if (!b || b.deleted) { b = S.books()[0]; state.book = b.id; } return b; }
  function defRange(b) { return C.KINDS[b.kind].range === 'all' ? { t: 'all' } : { t: 'month', ym: today().slice(0, 7) }; }
  function setBook(id) { state.book = id; state.range = defRange(book()); saveUi(); }
  function records(g) { return C.pick(S.get().records, book().id, g || state.range); }

  // ---------- 显示 ----------
  function money(fen, sign) { return (fen < 0 ? '-' : sign && fen > 0 ? '+' : '') + '<i>¥</i>' + C.fmt(fen); }
  /** 钱的颜色：花出去玫红、进来绿、剩下橙；投资按股市的习惯，赚红亏绿。which：in / out / net（net 要给数） */
  function tone(kind, which, v) { return kind === 'invest' ? (which === 'net' ? (v < 0 ? 'down' : 'up') : which === 'in' ? 'up' : 'down') : which === 'net' ? (v < 0 ? 't-o' : 't-n') : which === 'in' ? 't-i' : 't-o'; }
  /** 同样的颜色，给柱子、槽、小方块用：o 玫红 / i 绿 / n 橙 */
  function fill(kind, which, v) { return { up: 'o', down: 'i', 't-o': 'o', 't-i': 'i', 't-n': 'n' }[tone(kind, which, v)]; }
  function bub(icon, size) { return '<span class="bub" style="--t:' + I.tint(icon) + '">' + I.color(icon, size || 26) + '</span>'; }
  /** 一个人：带头像的椭圆标签。头像颜色跟着名字走，同一个人到哪儿都是同一个颜色 */
  function hue(name) { var h = 0; for (var i = 0; i < name.length; i++) h = (h * 37 + name.charCodeAt(i) * 7) % 1009; return h % 6; }
  function who(name, cls) {
    name = String(name || '没写名字').trim();
    return '<span class="who w' + hue(name) + (cls ? ' ' + cls : '') + '"><i>' + esc(name.slice(-1)) + '</i>' + esc(name) + '</span>';
  }
  /** 只要头像那个圆 */
  function av(name, cls) { name = String(name || '没写名字').trim(); return '<i class="av w' + hue(name) + (cls ? ' ' + cls : '') + '">' + esc(name.slice(-1)) + '</i>'; }
  function dayName(date) {
    var t = today(), n = C.daysBetween(date, t), head = (date.slice(0, 4) === t.slice(0, 4) ? '' : date.slice(0, 4) + '年') + Number(date.slice(5, 7)) + '月' + Number(date.slice(8)) + '日';
    return head + (n === 0 ? ' 今天' : n === 1 ? ' 昨天' : ' 周' + C.weekday(date));
  }
  /** 每天的卡片开头：日子做成大数字，年月和周几退到旁边 */
  function dayHead(date) {
    var t = today(), n = C.daysBetween(date, t);
    return '<span class="d-n"><b>' + Number(date.slice(8)) + '</b><span>' + (n === 0 ? '<em>今天</em>' : n === 1 ? '<em>昨天</em>' : '周' + C.weekday(date)) + '<small>' + (date.slice(0, 4) === t.slice(0, 4) ? '' : date.slice(0, 4) + '年') + Number(date.slice(5, 7)) + '月</small></span></span>';
  }
  /** 一笔账显示成什么：标题（title 是纯文字，head 是带标签的）、备注、钱 */
  function view(r, solo) {
    var b = S.book(r.book), k = b ? b.kind : 'daily', c = S.catOf(r), t = c[1], sub = [r.sub, r.note].filter(Boolean).join(' '), head = '<b>' + esc(t) + '</b>' + (r.sub ? '<span class="sb">' + esc(r.sub) + '</span>' : '');
    if (k === 'loan') head = (solo ? '' : who(r.who)) + '<b>' + ({ borrow: '借给我', repay: '我还了', lend: '借走', collect: '还给我' }[r.cat] || esc(t)) + '</b>';
    else if (k === 'gift' && r.who) head = who(r.who) + '<b>' + esc(t) + '</b>';
    else if (k === 'invest' && r.who) head = '<b>' + esc(r.who) + '</b><span class="nt k">' + esc(t) + '</span>';
    if (k === 'loan') t = { borrow: '借了 ' + (r.who || '别人') + ' 的钱', repay: '还了 ' + (r.who || '别人') + ' 的钱', lend: (r.who || '别人') + ' 借了我的钱', collect: (r.who || '别人') + ' 还了我的钱' }[r.cat] || t;
    else if (k === 'gift') { t = r.who || c[1]; sub = (r.who ? c[1] : '') + (r.note ? (r.who ? ' · ' : '') + r.note : ''); }
    else if (k === 'invest' && r.who) { t = r.who; sub = c[1] + (r.note ? ' · ' + r.note : ''); }
    return { icon: c[2], title: t, head: head, note: r.note || '', sub: sub, sign: r.dir === 'in' ? '+' : '-', cls: tone(k, r.dir) };
  }
  function row(r, o) {
    var v = view(r, o && o.solo);
    return '<button class="row" data-act="edit" data-arg="' + esc(r.id) + '">' + (o && o.day ? '<span class="r-d"><b>' + Number(r.date.slice(8)) + '</b><small>周' + C.weekday(r.date) + '</small></span>' : bub(v.icon)) + (o && o.no ? '<span class="no n' + o.no + '">' + o.no + '</span>' : '') + '<span class="r-m"><span class="r-h">' + v.head + (v.note ? '<span class="nt">' + esc(v.note) + '</span>' : '') + '</span>' +
      (o && o.meta ? '<small>' + esc(o.meta(r)) + '</small>' : '') + '</span><span class="r-a ' + v.cls + '">' + v.sign + C.fmt(r.amountFen) + '</span></button>';
  }
  function seg(act, cur, items, cls) {
    return '<div class="seg ' + (cls || '') + '" role="tablist">' + items.map(function (x) {
      return '<button role="tab" data-act="' + act + '" data-arg="' + x[0] + '" aria-selected="' + (x[0] === cur) + '">' + x[1] + '</button>';
    }).join('') + '</div>';
  }

  // ---------- 弹层和返回键：手机按「返回」先关最上面那层 ----------
  var layers = [];
  function layer(close) { layers.push(close); if (!(history.state && history.state.l)) history.pushState({ l: 1 }, ''); }
  function unlayer(close) { var i = layers.lastIndexOf(close); if (i >= 0) layers.splice(i, 1); }
  window.addEventListener('popstate', function () {
    var f = layers.pop(); if (!f) return;
    f(); if (layers.length) history.pushState({ l: 1 }, '');
  });

  var sheetDone = null;
  function sheet(html, o) {
    var m = $('mask'), s = $('sheet'), fresh = m.hidden;
    if (!fresh && sheetDone) { var d = sheetDone; sheetDone = null; d(); }
    s.innerHTML = '<div class="grab"></div>' + html; s.className = 'sheet' + (o && o.tall ? ' tall' : ''); s.scrollTop = 0;
    sheetDone = o && o.onClose || null;
    m.hidden = false; document.body.classList.add('lock'); place();
    if (fresh) { layer(closeSheet); s.focus({ preventScroll: true }); }
  }
  function closeSheet() {
    if ($('mask').hidden) return;
    $('mask').hidden = true; $('sheet').innerHTML = ''; unlayer(closeSheet); unlock();
    var d = sheetDone; sheetDone = null; if (d) d();
  }
  function bare() { return !document.querySelector('.full') && $('mask').hidden; }
  function unlock() { if (bare()) document.body.classList.remove('lock'); place(); }
  /** 提示条：平时在下面；下面有键盘、输入框、弹层时挪到顶上，不挡手 */
  function place() { $('toast').classList.toggle('low', $('mask').hidden && !$('entry') && !$('ai')); }
  /** 整屏的层（记一笔、AI、搜索） */
  function full(id, label, close) {
    var e = document.createElement('div'); e.className = 'full'; e.id = id; e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); e.setAttribute('aria-label', label);
    document.body.insertBefore(e, $('mask')); document.body.classList.add('lock'); hideToast(); layer(close);
    return e;
  }
  function closeFull(id, close) { var e = $(id); if (!e) return; e.remove(); unlayer(close); unlock(); refresh(); }
  function pressed(x) { return ' aria-pressed="' + !!x + '"'; }
  function ask(title, text, yes, fn, danger) {
    sheet('<h3>' + esc(title) + '</h3><p class="s-p">' + esc(text) + '</p><div class="two"><button class="btn" data-act="close">先不要</button><button class="btn ' + (danger ? 'red' : 'ink') + '" id="askYes">' + esc(yes) + '</button></div>');
    $('askYes').onclick = function () { closeSheet(); fn(); };
  }

  var tTimer = 0, tUndo = null, tDo = null;
  function toast(text, o) {
    o = o || {}; var t = $('toast'); tUndo = o.undo || null; tDo = o.act || null;   // act：[按钮上的字, 点了做什么]
    t.innerHTML = '<span>' + esc(text) + '</span>' + (tDo ? '<button class="do" data-act="tDo">' + esc(tDo[0]) + '</button>' : '') + (tUndo ? '<button data-act="undo">撤销</button>' : ''); t.hidden = false;
    place();
    clearTimeout(tTimer); tTimer = setTimeout(hideToast, o.ms || (tUndo ? 6000 : 2600));
  }
  function hideToast() { $('toast').hidden = true; tUndo = tDo = null; }
  on('tDo', function () { var f = tDo; hideToast(); if (f) { guard(f[1]); refresh(); } });
  on('undo', function () { var f = tUndo; hideToast(); if (f) { guard(f); refresh(); } });
  on('close', closeSheet);

  /** 存不下、出错时说人话，不让页面卡住 */
  function guard(fn) {
    try { return fn(); } catch (e) {
      var full = e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message));
      toast(full ? '手机给网页的地方存满了，这次没记上。先去「我的」存一份备份' : '出了点问题，这次没成：' + (e && e.message || ''), { ms: 6000 });
      if (!full) S.logError({ ts: Date.now(), ver: VERSION, msg: String(e && e.message).slice(0, 200), where: String(e && e.stack || '').slice(0, 300) });
      return undefined;
    }
  }
  window.addEventListener('error', function (e) { S.logError({ ts: Date.now(), ver: VERSION, msg: String(e.message).slice(0, 200), where: (e.filename || '').split('/').pop() + ':' + e.lineno }); });

  // ---------- 翻页 ----------
  var TABS = [['list', 'list', '明细'], ['ai', 'spark', 'AI 记'], ['add', 'plus', '记一笔'], ['stat', 'chart', '统计'], ['mine', 'fox', '我的']];
  function tabbar() {
    $('tabbar').innerHTML = TABS.map(function (t) {
      if (t[0] === 'add') return '<button class="t-add" data-act="add" aria-label="记一笔"><span>' + I.svg('plus', 30, 2.4) + '</span></button>';
      return '<button data-act="' + (t[0] === 'ai' ? 'ai' : 'page') + '" data-arg="' + (t[0] === 'ai' ? '' : t[0]) + '"' + (t[0] === state.page ? ' aria-current="page"' : '') + '>' + I.svg(t[1], 24) + t[2] + '</button>';
    }).join('');
  }
  function go(p) {
    var same = p === state.page; state.page = p;
    ['list', 'stat', 'mine'].forEach(function (x) { $('page-' + x).hidden = x !== p; });
    tabbar(); refresh(); if (!same || p) window.scrollTo(0, 0);
  }
  function refresh() {
    var t = today();
    if (state.today !== t) {   // 跨过零点、跨月：还停在「本月」的跟着换
      if (state.range && state.range.t === 'month' && state.range.ym === state.today.slice(0, 7)) state.range = { t: 'month', ym: t.slice(0, 7) };
      state.today = t;
    }
    book(); if (!state.range) state.range = defRange(book());
    skin(state.page === 'mine' ? '' : book().kind);
    pages[state.page]($('page-' + state.page)); if (A.calendar) A.calendar();
  }
  /** 一本一个颜色：换了账本，顶上和手机状态栏跟着变，不会记错本 */
  var SKIN = { gift: '#ffbdb2', invest: '#ffdf9c', loan: '#f9c3de', biz: '#dccffb', plain: '#ffd3ad' };
  function skin(k, e) { (e || document.body).dataset.kind = k; document.querySelector('meta[name=theme-color]').content = SKIN[k] || '#ffc2cf'; }
  on('page', go);
  on('add', function () { window.Entry.open(); });
  on('edit', function (id) { var r = S.find(id); if (r && !r.deleted) window.Entry.open({ edit: r }); });
  on('ai', function (q) { window.AI.open(q ? { ask: q } : null); });

  function run(name, arg) { if (acts[name]) guard(function () { acts[name](arg); }); }
  document.addEventListener('click', function (e) {
    if (e.target === $('mask')) { closeSheet(); return; }
    var b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    var f = acts[b.dataset.act]; if (f) guard(function () { f(b.dataset.arg, b, e); });
  });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && today() !== state.today) refresh(); });

  // ---------- 新版本：后台下好了，底部提示一句，点了才换 ----------
  function update() {
    if (!('serviceWorker' in navigator) || !/^https?:/.test(location.protocol)) return;
    var want = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (want) location.reload(); });
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      if (!reg) return;
      function show() {
        if (!reg.waiting || !navigator.serviceWorker.controller || $('upd')) return;
        var d = document.createElement('div'); d.className = 'upd'; d.id = 'upd';
        d.innerHTML = I.face(38, 'happy') + '<span><b>有新版本了</b><small>账都还在，点一下就换上</small></span><button class="btn ink">刷新</button>';
        d.querySelector('button').onclick = function () { want = true; if (reg.waiting) reg.waiting.postMessage('skip'); else location.reload(); };
        document.body.appendChild(d);
      }
      show();
      reg.addEventListener('updatefound', function () { var w = reg.installing; if (w) w.addEventListener('statechange', function () { if (w.state === 'installed') show(); }); });
      document.addEventListener('visibilitychange', function () { if (!document.hidden) reg.update().catch(function () {}); });
    }, function () { /* 装不上离线功能，照样能用 */ });
  }

  function start() {
    S.load(); state.range = defRange(book());
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    go('list'); update();
    window.AI.shared();   // 从相册、微信「分享」进来的图和字
  }

  window.App = Object.assign(A, {
    VERSION: VERSION, $: $, esc: esc, on: on, run: run, state: state, ui: ui, saveUi: saveUi, pages: pages, today: today, book: book, setBook: setBook, records: records, defRange: defRange,
    money: money, tone: tone, fill: fill, bub: bub, who: who, av: av, dayHead: dayHead, skin: skin, pressed: pressed, dayName: dayName, view: view, row: row, seg: seg, sheet: sheet, closeSheet: closeSheet, full: full, closeFull: closeFull, ask: ask,
    toast: toast, hideToast: hideToast, guard: guard, go: go, refresh: refresh, start: start
  });
})();
