/*
 * ai.js —— 小砚的聊天页：说一句（打字或者直接发语音）、发截图、贴一串，都能记账；也能问账、改账
 * DeepSeek 的钥匙、聊天、记住的事只存在这部手机（yanji-ai-v1），不进备份。
 */
(function () {
  'use strict';
  var A = window.App, C = window.Core, S = window.Store, I = window.Icons, P = window.AiCore, V = window.Voice, $ = A.$, esc = A.esc;
  var KEY = 'yanji-ai-v1', BASE = 'https://api.deepseek.com', MODELS = ['deepseek-flash', 'deepseek-chat'], MANY = 10;
  var busy = false, setup = false, waiting = null, shots = [];

  function cfg() { var c = null; try { c = JSON.parse(localStorage.getItem(KEY)); } catch (e) { c = null; } c = c || {}; if (!Array.isArray(c.msgs)) c.msgs = []; if (!Array.isArray(c.facts)) c.facts = []; if (c.tone && !c.persona) c.persona = c.tone; delete c.tone; return c; }
  function name() { return cfg().name || '小砚'; }
  function says() { return cfg().says || null; }
  /** 人设：{ name, text, callName, says }。跟着导入的文件来，或者自己在设置里写；只存这部手机 */
  function setPersona(p) {
    var c = cfg(), q = {}; if (p.name) c.name = String(p.name).trim().slice(0, 6); if (p.text) c.persona = String(p.text).trim().slice(0, 2000); if (p.callName) c.callName = String(p.callName).trim().slice(0, 12);
    if (p.says && typeof p.says === 'object') { Object.keys(p.says).forEach(function (k) { q[k] = [].concat(p.says[k]).map(String).slice(0, 12); }); c.says = q; }
    put(c);
  }
  var TIDY = /梳理|整理|理一理|理一下|归归类|放错|记错|记重|错账|查错/;   // 说到这些，一上来就把所有账归好堆给它看
  function put(c) { if (c.msgs.length > 80) c.msgs = c.msgs.slice(-80); localStorage.setItem(KEY, JSON.stringify(c)); }
  function hasKey() { return !!cfg().key; }

  // ---------- 联网 ----------
  function post(c, key, model, body, ms) {
    var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, ms), b = Object.assign({ model: model, stream: false }, body);
    if (/^deepseek-(flash|v\d)/.test(model)) b.thinking = { type: 'disabled' };   // 记账用不着先想很久
    return fetch((c.base || BASE).replace(/\/+$/, '') + '/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify(b), signal: ctl.signal })
      .then(function (r) { return r.ok ? r.json() : r.text().then(function () { throw { status: r.status }; }); }, function (e) { throw { net: true, slow: e && e.name === 'AbortError' }; })
      .then(function (j) { clearTimeout(t); return j; }, function (e) { clearTimeout(t); throw e && e.status || e && e.net ? e : { net: true, slow: e && e.name === 'AbortError' }; });
  }
  /** 一个型号不认就换下一个，哪个通了记下来 */
  function call(key, body, ms, pic) {
    var c = cfg(), l = c.model ? [c.model] : pic ? MODELS.slice(0, 1) : c.okModel ? [c.okModel].concat(MODELS.filter(function (m) { return m !== c.okModel; })) : MODELS.slice(), i = 0;
    return (function next() {
      var m = l[i++];
      return post(c, key, m, body, ms).then(function (j) { if (!pic && !c.model && c.okModel !== m) { var d = cfg(); d.okModel = m; put(d); } return j; },
        function (e) { if (i < l.length && (e.status === 400 || e.status === 404 || e.status === 422)) return next(); throw e; });
    })();
  }
  function told(msgs) {
    return msgs.slice(-8).map(function (m) {
      if (m.role === 'user') return '主人：' + (m.pics ? '（发了截图）' : '') + (m.voice ? '（语音）' : '') + str(m.text, 400);
      var did = (m.acts || []).filter(function (a) { return !a.undone; }).map(function (a) { return a.label; });
      if (m.ids && m.ids.length) did.unshift('记了 ' + m.ids.length + ' 笔');
      return '你：' + [m.main].concat(m.points || [], m.reply, m.ask).filter(Boolean).join('；') + (did.length ? '（已经做了：' + did.join('；') + '）' : '') + (m.pend && !m.pend.done ? '（列给主人看了，还没点同意）' : '');
    }).join('\n');
  }
  function str(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n) + '…' : s; }
  function think(text, past, pics, voice) {
    var c = cfg(), n = new Date(), rounds = 0, h = told(past), words = (h ? '前面说过（只作参考，做过的别再做）：\n' + h + '\n\n' : '') + '这次主人' + (pics.length ? '发来截图' + (text ? '，说：' + text : '，把该记的都记上') : voice ? '说（语音转的字，难免有同音错字：按读音和记账的意思理解；人名先对上账里有的人；金额拿不准就先问一句）：' + text : '说：' + text);
    return (function go(look) {
      var x = P.context(S, { today: A.today(), now: C.pad(n.getHours()) + ':' + C.pad(n.getMinutes()), cur: A.book().id, pic: pics.length, facts: c.facts, callName: c.callName, name: c.name, persona: c.persona, look: look });
      var body = { messages: [{ role: 'system', content: P.prompt(x) }, { role: 'user', content: pics.length ? [{ type: 'text', text: words }].concat(pics.map(function (u) { return { type: 'image_url', image_url: { url: u } }; })) : words }], response_format: { type: 'json_object' }, temperature: 0.2, max_tokens: 8000 };
      return call(c.key, body, pics.length ? 150000 : 90000, pics.length).then(null, function (e) {
        if (!pics.length || e.status !== 400) throw e;
        delete body.response_format; return call(c.key, body, 150000, true);   // 有的型号看图时不认「只回 JSON」这个开关
      }).then(function (j) {
        var k = j && j.choices && j.choices[0], o = P.parse(k && k.message && k.message.content);
        if (!o) throw k && k.finish_reason === 'length' ? { long: true } : { dumb: true };
        var r = P.normalize(o, x);
        return r.look && !r.items.length && rounds++ < 2 ? go(r.look) : r;
      });
    })(TIDY.test(text) ? { tidy: true } : null);
  }
  function errText(e, pic) {
    if (e.long) return '一次太多了，分两三次给我';
    if (e.dumb) return '没听懂，换个说法';
    if (e.net) return e.slow ? '等太久没回音，网不好，再试一次' : navigator.onLine === false ? '手机现在没网。点「＋」照样能记' : '连不上 DeepSeek，过会儿再试';
    if (e.status === 401) return '钥匙不对，或者失效了。点右上角换一把';
    if (e.status === 402) return 'DeepSeek 里没余额了，去官网充一点';
    if (e.status === 429) return '说太快了，歇一分钟';
    if (e.status === 413) return '图太大了，截短一点';
    if (pic && (e.status === 400 || e.status === 404 || e.status === 422)) return '这张图 DeepSeek 看不了（' + e.status + '）。把内容打成字给我也行';
    if (e.status >= 500) return 'DeepSeek 那边太忙，过会儿再试';
    return '没成（' + (e.status || '不知道为什么') + '），再试一次';
  }

  // ---------- 把它整理好的事做掉 ----------
  /** touch：改和删一共动了几笔。多了先列出来问 */
  function touch(items) { return items.reduce(function (a, x) { return a + (x.do === 'edit' ? (x.ids ? x.ids.length : 1) : x.do === 'delete' ? x.ids.length : 0); }, 0); }
  function line(r) { var v = A.view(r); return C.yuan(r.amountFen) + ' ' + v.title + (v.sub ? '（' + v.sub + '）' : ''); }
  function many(l) { return l.length + ' 笔' + S.catOf(l[0])[1] + (l[0].note && l.every(function (r) { return r.note === l[0].note; }) ? '「' + l[0].note + '」' : '') + ' ' + C.yuan(l.reduce(function (a, r) { return a + r.amountFen; }, 0)); }
  function patchText(r, p) {
    var out = [], b = S.book(p.book || r.book);
    if (p.amountFen !== undefined) out.push(C.yuan(r.amountFen) + ' → ' + C.yuan(p.amountFen));
    if (p.book) out.push('挪到「' + b.name + '」');
    if (b.kind === 'loan' && p.cat) { out.push((p.who || r.who || 'TA') + { borrow: ' 借给我', repay: ' 那边我还了', lend: ' 借走', collect: ' 还给我' }[p.cat]); p = Object.assign({}, p, { cat: undefined, dir: undefined, who: undefined }); }
    if (p.sub) out.push('贴上「' + p.sub + '」');
    if (p.cat || p.dir) out.push('改成' + (p.dir && p.dir !== r.dir ? C.KINDS[b.kind].dirs[p.dir] + '·' : '') + S.cat(b, p.dir || r.dir, p.cat || r.cat)[1]);
    if (p.date) out.push('日子改到 ' + A.dayName(p.date));
    if (p.who !== undefined) out.push('名字改成 ' + (p.who || '空'));
    if (p.note !== undefined) out.push('备注改成「' + (p.note || '空') + '」');
    return out.join('，');
  }
  function apply(items, pics) {
    var R = { ids: [], acts: [], dups: [] }, map = {}, had = S.get().records.slice(), adds = [];
    function real(id) { return map[id] || id; }
    items.forEach(function (x) {
      if (x.do === 'book') { var b = S.addBook(x.name, x.kind); map[x.tmp] = b.id; R.acts.push({ t: 'book', id: b.id, label: '建了账本「' + b.name + '」' }); }
      else if (x.do === 'cat') { var bk = S.book(real(x.book)), id = S.addCat(bk, x.dir, x.name, window.Mine.guess(x.name)); map[real(x.book) + x.dir + 'new:' + x.name] = id; R.acts.push({ t: 'cat', book: bk.id, dir: x.dir, id: id, label: '「' + bk.name + '」多了分类「' + x.name + '」' }); }
      else if (x.do === 'sub') { var sk = S.book(real(x.book)); S.addSub(sk, x.dir, x.cat, x.name); R.acts.push({ t: 'sub', book: sk.id, dir: x.dir, cat: x.cat, name: x.name, label: '「' + S.cat(sk, x.dir, x.cat)[1] + '」多了小标签「' + x.name + '」' }); }
      else if (x.do === 'add') {
        var a = Object.assign({}, x, { book: real(x.book), via: pics ? 'shot' : 'ai' }); delete a.do;
        a.cat = map[a.book + a.dir + a.cat] || a.cat;
        // 同一天、同金额已经记过：截图最容易这样，先不记，问一句
        if (C.sameOf(had, a) && (pics || items.length > 3)) { R.dups.push(a); return; }
        adds.push(a);
      } else if (x.do === 'edit') {
        var l = (x.ids || [x.id]).map(S.find).filter(function (r) { return r && !r.deleted; }); if (!l.length) return;
        var p = Object.assign({}, x.patch); if (p.book) p.book = real(p.book); if (p.cat) p.cat = map[(p.book || l[0].book) + (p.dir || l[0].dir) + p.cat] || p.cat;
        var lb = (l.length > 1 ? many(l) : line(l[0])) + '：' + patchText(l[0], p); R.acts.push({ t: 'edit', olds: l.map(function (r) { return [r.id, S.update(r.id, p)]; }), label: lb });
      } else if (x.do === 'delete') {
        var ds = x.ids.filter(function (d) { var q = S.find(d); return q && !q.deleted; }); if (!ds.length) return;
        var nm = ds.length === 1 ? line(S.find(ds[0])) : ds.length + ' 笔'; S.remove(ds); R.acts.push({ t: 'del', ids: ds, label: '删了 ' + nm });
      } else if (x.do === 'remember' || x.do === 'forget') {
        var c = cfg(); if (x.do === 'forget') c.facts = c.facts.filter(function (f) { return f !== x.text; }); else if (c.facts.indexOf(x.text) < 0) c.facts = c.facts.concat(x.text).slice(-30);
        put(c); R.acts.push({ t: x.do, text: x.text, label: (x.do === 'forget' ? '忘掉了：' : '记住了：') + x.text });
      }
    });
    if (adds.length) R.ids = S.addMany(adds).map(function (r) { return r.id; });
    return R;
  }
  function undo(a) {
    if (a.t === 'edit') (a.olds || [[a.id, a.old]]).forEach(function (o) { S.update(o[0], unpack(o[1])); }); else if (a.t === 'sub') S.delSub(S.book(a.book), a.dir, a.cat, a.name); else if (a.t === 'del') S.restore(a.ids); else if (a.t === 'cat') S.hideCat(S.book(a.book), a.dir, a.id, true);
    else if (a.t === 'book') S.updateBook(a.id, { deleted: true });
    else { var c = cfg(); c.facts = a.t === 'remember' ? c.facts.filter(function (f) { return f !== a.text; }) : c.facts.concat(a.text); put(c); }
    a.undone = true;
  }
  // 改之前没有备注的，要能改回「没有」：JSON 里存不下 undefined，用空字代替（store 里空字等于去掉）
  function unpack(o) { var r = {}; Object.keys(o).forEach(function (k) { r[k] = o[k] === undefined || o[k] === null ? '' : o[k]; }); return r; }
  function packOld(a) { if (a.olds) a.olds = a.olds.map(function (o) { return [o[0], unpack(o[1])]; }); return a; }

  // ---------- 发 ----------
  function send(text, again, voice) {
    var ta = $('aiT'); text = String(text === undefined ? ta && ta.value || '' : text).trim();
    if (busy || (!text && !shots.length)) return;
    var pics = shots, c = cfg(), past = c.msgs.filter(function (m) { return !m.err; });
    if (again) { voice = (past[past.length - 1] || {}).voice; past.pop(); } else { c.msgs.push({ role: 'user', text: text, voice: voice || undefined, pics: pics.reduce(function (a, s) { return a + s.urls.length; }, 0) ? pics.length : 0 }); put(c); }
    shots = []; if (ta) { ta.value = ''; ta.style.height = ''; } tray(); turn();
    var urls = []; pics.forEach(function (s) { urls = urls.concat(s.urls); });
    busy = true; body();
    think(text, past, urls, voice).then(function (r) {
      busy = false;
      var n = touch(r.items), big = n > MANY || r.plan && n > 0, d = big ? { ids: [], acts: [], dups: [] } : apply(r.items, urls.length);
      var m = { role: 'ai', main: r.main, points: r.points, reply: r.reply, ask: r.ask, next: r.next, skipped: r.skipped, ids: d.ids, acts: d.acts.map(packOld), dups: d.dups };
      if (big) m.pend = { items: split(r.items), off: {} };
      if (!m.main && (m.ids.length || m.acts.length)) m.main = '好了';
      if (!m.main && !m.points.length && !m.reply && !m.ask && !m.pend && !m.dups.length && !m.skipped.length) m.main = '没听懂，再说一遍';
      var k = cfg(); k.msgs.push(m); put(k);
      if (m.ids.length && navigator.vibrate) navigator.vibrate(20);
      body(); A.refresh();
    }).then(null, function (e) {
      busy = false;
      if (e instanceof Error) { S.logError({ ts: Date.now(), ver: A.VERSION, msg: '小砚：' + e.message, where: String(e.stack || '').slice(0, 300) }); e = { full: /quota/i.test(e.name + e.message) }; }
      var k = cfg(); k.msgs.push({ role: 'ai', err: true, main: e.full ? '手机存满了，没记上。先去「我的」存一份备份' : errText(e, urls.length), retry: urls.length ? '' : text }); put(k); body();
    });
  }
  /** 列给主人勾：删几笔的拆成一笔一条 */
  function split(items) { return items.reduce(function (a, x) { return a.concat(x.do === 'delete' ? x.ids.map(function (i) { return { do: 'delete', ids: [i] }; }) : [x]); }, []); }
  function join(items) { var del = { do: 'delete', ids: [] }, l = items.filter(function (x) { if (x.do === 'delete') del.ids = del.ids.concat(x.ids); return x.do !== 'delete'; }); return del.ids.length ? l.concat(del) : l; }
  function picks(m, i) {
    var P = m.pend; if (!P.items) return ''; var on = 0, h = P.items.map(function (x, k) {
      var ok = !(P.off || {})[k], ids = x.ids || (x.id ? [x.id] : []), l = ids.map(S.find).filter(Boolean), r = l[0], v = r && A.view(r), p = x.patch; if (ok) on++;
      if (x.do === 'edit' && !r || x.do === 'delete' && !r) return '';
      var head = r ? v.head + (v.note ? '<span class="nt">' + esc(v.note) + '</span>' : '') : '<b>' + esc(x.do === 'add' ? '记 ' + C.yuan(x.amountFen) + ' ' + (x.note || '') : x.do === 'book' ? '新建账本「' + x.name + '」' : x.do === 'cat' ? '新分类「' + x.name + '」' : x.do === 'sub' ? '小标签「' + x.name + '」' : x.text || '') + '</b>';
      var news = p && (/^new:/.test(p.book || '') || /^new:/.test(p.cat || '')), rest = p && patchText(r, { amountFen: p.amountFen, date: p.date, note: p.note, who: p.book ? undefined : p.who });
      var to = x.do === 'delete' ? '<b class="up">删掉</b>' : !p ? '' : news ? esc('挪到新建的「' + (p.book || p.cat).replace('new:', '') + '」') : (p.book || p.cat || p.sub ? window.Tidy.to({ id: r.id, patch: p }) : '') + (rest ? '<span>' + esc(rest) + '</span>' : '');
      return '<button class="pk" data-act="aiPk" data-arg="' + i + '|' + k + '" aria-pressed="' + ok + '"><i class="bx">' + I.svg('check', 15, 3) + '</i><span class="pk-m"><span class="r-h">' + head + '</span>' + (r ? '<small>' + (l.length > 1 ? l.length + ' 笔 · ' + esc(S.book(r.book).name) : esc(A.dayName(r.date) + ' · ' + S.book(r.book).name)) + '</small>' : '') + (to ? '<span class="td-t">' + I.svg('right', 15, 2.6) + to + '</span>' : '') + '</span>' + (r ? '<b class="pk-a">' + C.fmt(l.reduce(function (a, q) { return a + q.amountFen; }, 0)) + '</b>' : '') + '</button>';
    }).join('');
    return h + '<div class="two"><button class="btn" data-act="aiNo" data-arg="' + i + '">先别动</button><button class="btn ink" data-act="aiGo" data-arg="' + i + '"' + (on ? '' : ' disabled') + '>' + (on ? '照这 ' + on + ' 条做' : '一条都没勾') + '</button></div>';
  }
  A.on('aiPk', function (a) { var p = a.split('|'), t = $('aiB').scrollTop; edit(+p[0], function (m) { var o = m.pend.off = m.pend.off || {}; if (o[p[1]]) delete o[p[1]]; else o[p[1]] = 1; }); $('aiB').scrollTop = t; });
  function edit(i, fn) { var c = cfg(), m = c.msgs[i]; if (!m) return; var r = fn(m, c); var d = cfg(); d.msgs[i] = m; put(d); body(); A.refresh(); return r; }
  A.on('aiGo', function (i) { edit(+i, function (m) { if (!m.pend || m.pend.done) return; var off = m.pend.off || {}, d = apply(join(m.pend.items.filter(function (x, k) { return !off[k]; })), false); m.ids = (m.ids || []).concat(d.ids); m.acts = (m.acts || []).concat(d.acts.map(packOld)); m.pend.done = 'yes'; m.pend.items = null; }); });
  A.on('aiNo', function (i) { edit(+i, function (m) { m.pend.done = 'no'; m.pend.items = null; }); });
  A.on('aiDup', function (i) { edit(+i, function (m) { m.ids = (m.ids || []).concat(S.addMany(m.dups).map(function (r) { return r.id; })); m.dups = []; }); });
  A.on('aiDupX', function (i) { edit(+i, function (m) { m.dups = []; }); });
  A.on('aiUn', function (a) { var p = a.split('|'); edit(+p[0], function (m) { undo(m.acts[+p[1]]); }); A.toast('撤销了'); });
  A.on('aiUnAll', function (i) { edit(+i, function (m) { m.acts.slice().reverse().forEach(function (a) { if (!a.undone) undo(a); }); }); A.toast('都撤销了'); });
  A.on('aiDel', function (id) { S.remove(id); body(); A.refresh(); });
  A.on('aiBack', function (id) { S.restore(id); body(); A.refresh(); });
  A.on('aiAll', function (i) { var m = cfg().msgs[+i], on = m.ids.some(function (id) { var r = S.find(id); return r && !r.deleted; }); if (on) S.remove(m.ids); else S.restore(m.ids); body(); A.refresh(); });
  A.on('aiFold', function (i) { edit(+i, function (m) { m.open = !m.open; }); });

  // ---------- 聊天页 ----------
  function close() { setup = false; waiting = null; V.rest(); A.closeFull('ai', close); }
  function open(o) {
    if (!$('ai')) { A.closeSheet(); A.skin('', A.full('ai', name(), close)); draw(); }
    if (o && (o.ask || o.files || o.text)) {
      if (!hasKey() || setup) { waiting = o; A.toast('先连上，连上了接着弄'); return; }
      begin(o);
    }
  }
  function begin(o) { if (o.ask) send(o.ask); else if (o.files && o.files.length) addShots(o.files).then(function () { if (shots.length) send(o.text || ''); }); else if (o.text && $('aiT')) { $('aiT').value = o.text; $('aiT').focus(); } }
  function draw() {
    var e = $('ai'); if (!e) return; var ready = hasKey() && !setup;
    e.innerHTML = '<div class="ai-h"><button class="ib" data-act="aiX" aria-label="返回">' + I.svg('left', 24) + '</button>' + I.face(36, 'side') + '<b>' + esc(name()) + '</b><button class="ib" data-act="aiSet" aria-label="' + esc(name()) + '的设置">' + I.svg('gear', 22) + '</button></div><div class="ai-b" id="aiB"></div>' +
      (ready ? '<div class="ai-f"><div class="ws" id="aiW">' + ['帮我梳理一下账单', '这个月花了多少', '点评一下这个月', '比上个月怎么样', '谁还欠我钱'].map(function (t) { return '<button class="chip" data-act="aiSay" data-arg="' + t + '">' + t + '</button>'; }).join('') + '</div><div class="tray" id="aiR"></div>' +
        '<div class="ai-i" id="aiI"><button class="ib pic" data-act="aiPic" aria-label="发截图">' + I.svg('image', 24) + '</button><textarea id="aiT" rows="1" maxlength="6000" enterkeyhint="send" placeholder="打字，或者按住话筒说" aria-label="说一句"></textarea><div class="vo" id="aiV" hidden><button class="ib" data-act="aiVx" aria-label="不发了">' + I.svg('x', 22, 2.4) + '</button><div class="vo-w" aria-hidden="true">' + Array(27).join('<i></i>') + '</div><small role="status"></small></div><button class="snd" id="aiG"></button></div><input type="file" id="aiP" accept="image/*" multiple hidden></div>' : '');
    body(); tray();
    if (!ready) return;
    $('aiP').onchange = function () { var f = [].slice.call(this.files || []); this.value = ''; addShots(f); };
    turn(); V.mark(); V.bind($('aiG'), mic, { draw: talk, wave: wave }, function (t, sec) { send(t, false, sec); });
    $('aiG').addEventListener('click', function () { if (!mic() && !V.busy()) send(); });
    var ta = $('aiT'); ta.oninput = function () { turn(); ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 130) + 'px'; };
    ta.onkeydown = function (k) { if (k.key === 'Enter' && !k.shiftKey && !k.isComposing) { k.preventDefault(); send(); } };
  }
  A.on('aiX', close);
  A.on('aiSay', function (t) { send(t); });
  // 右边那颗圆按钮：没打字时是话筒，打了字就是发送
  var phase = '';
  function mic() { var t = $('aiT'); return !!phase || !shots.length && !(t && t.value.trim()); }
  function turn() {
    var g = $('aiG'); if (!g) return; var k = phase ? phase === 'hear' ? 'wait' : 'rec' : mic() ? 'mic' : 'send'; if (g.dataset.k === k) return; g.dataset.k = k;
    g.innerHTML = k === 'rec' ? I.svg('send', 21) : k === 'wait' ? '<i></i>' : I.svg(k, k === 'mic' ? 24 : 21); g.setAttribute('aria-label', k === 'mic' ? '按住说话' : k === 'rec' ? '说完了，发送' : k === 'wait' ? '在认字' : '发送');
  }
  function talk(s) {
    var was = phase; phase = s === 'up' ? 'on' : s; var v = $('aiV'), t = $('aiT'); if (!v) return; if (phase && !was && document.activeElement === t) t.blur();
    $('aiI').classList.toggle('rec', !!phase); v.hidden = !phase; v.className = 'vo ' + s; turn();
    if (phase && !was) { wave([], 0); }
    v.querySelector('small').textContent = { open: '在开话筒…', on: V.hold() ? '松开就发，上滑不发' : '说完点右边', up: '松开就不发了', hear: '在认字…' }[s] || '';
  }
  function wave(l, s) { var v = $('aiV'); if (!v) return; var b = v.querySelectorAll('.vo-w i'); for (var i = 0; i < b.length; i++) { var x = l[l.length - b.length + i]; b[i].style.height = Math.round(4 + (x || 0) * 19) + 'px'; } if (phase === 'on' && s >= 50) v.querySelector('small').textContent = '还能说 ' + Math.max(0, Math.ceil(60 - s)) + ' 秒'; }
  A.on('aiVx', function () { V.cancel(); });
  A.on('aiPic', function () { if (!busy) $('aiP').click(); });
  A.on('aiRe', function (i) { var c = cfg(), m = c.msgs[+i]; if (!m || busy) return; c.msgs.splice(+i, 1); put(c); send(m.retry, true); });

  // 截图：在手机上缩好再发；长截图切成几段，不然字会糊成一团。图不存
  function addShots(files) {
    var q = Promise.resolve();
    files.filter(function (f) { return /^image\//.test(f.type) || !f.type; }).slice(0, 6 - shots.length).forEach(function (f) { q = q.then(function () { return slice(f); }).then(function (s) { shots.push(s); tray(); }, function () { A.toast('有张图打不开'); }); });
    return q;
  }
  function slice(file) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(file), im = new Image(); im.onerror = function () { URL.revokeObjectURL(u); no(); };
      im.onload = function () {
        var W = im.naturalWidth, H = im.naturalHeight, k = Math.min(1, 1080 / W), h = Math.round(1700 / k), lap = Math.round(140 / k), out = [], y = 0;
        do { var t = Math.min(h, H - y), cv = document.createElement('canvas'), g; cv.width = Math.max(1, Math.round(W * k)); cv.height = Math.max(1, Math.round(t * k)); g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, y, W, t, 0, 0, cv.width, cv.height); out.push(cv.toDataURL('image/jpeg', 0.86)); if (y + t >= H) break; y += h - lap; } while (out.length < 16);
        URL.revokeObjectURL(u); ok({ urls: out, cut: y + h < H });
      };
      im.src = u;
    });
  }
  function tray() {
    var t = $('aiR'); if (!t) return; t.hidden = !shots.length; turn();
    t.innerHTML = shots.map(function (s, i) { return '<span class="sh"><img src="' + s.urls[0] + '" alt="截图 ' + (i + 1) + '"><button data-act="aiShX" data-arg="' + i + '" aria-label="去掉这张">' + I.svg('x', 14, 2.6) + '</button></span>'; }).join('') + (shots.length ? '<small>' + (shots.some(function (s) { return s.cut; }) ? '太长了，只看前面一截' : '直接发，或者补一句话') + '</small>' : '');
  }
  A.on('aiShX', function (i) { shots.splice(+i, 1); tray(); });

  /** 金额画重点；（括号里没有数字的）是动作和心里话，写浅一点 */
  function hot(t) { return esc(t).replace(/（[^（）\d¥]{1,60}）/g, '<i class="do">$&</i>').replace(/[-+]?¥\s?[\d,]+(?:\.\d+)?/g, '<em>$&</em>'); }
  function card(id, i) {
    var r = S.find(id); if (!r) return '';
    var v = A.view(r), b = S.book(r.book);
    return '<div class="rc' + (r.deleted ? ' gone' : '') + '">' + A.bub(v.icon, 24) + '<button class="r-m" data-act="edit" data-arg="' + id + '"' + (r.deleted ? ' disabled' : '') + '><span class="r-h">' + v.head + (v.note ? '<span class="nt">' + esc(v.note) + '</span>' : '') + '</span><small>' + esc([A.dayName(r.date), b && b.name].filter(Boolean).join(' · ')) + '</small></button><span class="r-a ' + v.cls + '">' + v.sign + C.fmt(r.amountFen) + '</span>' +
      '<button class="ib s" data-act="' + (r.deleted ? 'aiBack' : 'aiDel') + '" data-arg="' + id + '" aria-label="' + (r.deleted ? '找回来' : '删掉') + '">' + I.svg(r.deleted ? 'undo' : 'x', 17, 2.2) + '</button></div>';
  }
  function cards(m, i) {
    var l = m.ids || []; if (!l.length) return ''; if (l.length <= 6) return '<div class="rcs">' + l.map(card).join('') + '</div>';
    var rs = l.map(S.find).filter(Boolean), s = C.summary(rs.filter(function (r) { return !r.deleted; }));
    return '<div class="rcs"><div class="rc-h"><b>' + l.length + ' 笔</b><small>' + (s.n ? (s.outFen + s.putFen ? '出去 ' + C.yuan(s.outFen + s.putFen) : '') + (s.inFen + s.shareFen ? ' 进来 ' + C.yuan(s.inFen + s.shareFen) : '') : '都撤销了') + '</small><button class="btn s" data-act="aiAll" data-arg="' + i + '">' + (s.n ? '全撤销' : '全找回来') + '</button></div>' + (m.open ? l : l.slice(0, 3)).map(card).join('') + '<button class="more" data-act="aiFold" data-arg="' + i + '">' + (m.open ? '收起' : '看全部 ' + l.length + ' 笔') + I.svg('down', 16) + '</button></div>';
  }
  function bubble(m, i, last) {
    if (m.role === 'user') return '<div class="ms me"><div class="bb">' + (m.pics ? '<span class="pc">' + I.svg('image', 17) + m.pics + ' 张截图</span>' : '') + (m.voice ? '<span class="pc vc">' + I.svg('mic', 16) + m.voice + '″</span>' : '') + esc(m.text) + '</div></div>';
    var h = m.main ? '<div class="bb ' + (m.err ? 'er' : 'mn') + '">' + hot(m.main) + (m.err && m.retry && last ? '<button class="btn s" data-act="aiRe" data-arg="' + i + '">再试一次</button>' : '') + '</div>' : '';
    h += cards(m, i);
    var ac = (m.acts || []).map(function (a, k) { return '<div class="ac' + (a.undone ? ' gone' : '') + '">' + I.svg('check', 16, 2.4) + '<span>' + esc(a.label) + '</span>' + (a.undone ? '<small>撤销了</small>' : '<button class="btn s" data-act="aiUn" data-arg="' + i + '|' + k + '">撤销</button>') + '</div>'; }), left = (m.acts || []).filter(function (a) { return !a.undone; }).length;
    h += ac.length > 4 ? '<div class="ac hd"><span><b>' + (left ? '改好了 ' + left + ' 条' : '都撤销了') + '</b></span>' + (left ? '<button class="btn s" data-act="aiUnAll" data-arg="' + i + '">全撤销</button>' : '') + '</div>' + (m.open ? ac : ac.slice(0, 3)).join('') + '<button class="more" data-act="aiFold" data-arg="' + i + '">' + (m.open ? '收起' : '看全部 ' + ac.length + ' 条') + I.svg('down', 16) + '</button>' : ac.join('');
    if ((m.points || []).length) h += '<ol class="bb pt">' + m.points.map(function (p) { var q = /^([^：:]{1,16})[：:]\s*(.{1,16})$/.exec(p); return q && /\d/.test(q[2]) ? '<li class="kv"><span>' + esc(q[1]) + '</span><b>' + esc(q[2]) + '</b></li>' : '<li><span>' + hot(p) + '</span></li>'; }).join('') + '</ol>';
    if (m.reply) h += '<div class="bb">' + hot(m.reply) + '</div>';
    if ((m.skipped || []).length) h += '<div class="bb wn"><b>没记的</b>' + m.skipped.slice(0, 8).map(esc).join('<br>') + (m.skipped.length > 8 ? '<br>还有 ' + (m.skipped.length - 8) + ' 条' : '') + '</div>';
    if ((m.dups || []).length) h += '<div class="bb wn"><b>这 ' + m.dups.length + ' 笔好像记过了</b>' + m.dups.slice(0, 6).map(function (x) { return esc(A.dayName(x.date) + ' ' + line(x)); }).join('<br>') + '<div class="two"><button class="btn" data-act="aiDupX" data-arg="' + i + '">不用记</button><button class="btn ink" data-act="aiDup" data-arg="' + i + '">还是记上</button></div></div>';
    if (m.pend && m.pend.done !== 'yes') h += '<div class="bb pl"><b>' + (m.pend.done === 'no' ? '没动' : '要动 ' + touch(m.pend.items || []) + ' 笔，不想动的点掉勾') + '</b>' + (m.pend.done ? '' : picks(m, i)) + '</div>';
    if (m.ask) h += '<div class="bb">' + hot(m.ask) + '</div>';
    if (last && !busy && (m.next || []).length) h += '<div class="nx">' + m.next.map(function (t) { return '<button class="chip" data-act="aiSay" data-arg="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + '</div>';
    return '<div class="ms">' + I.face(34, m.err ? 'sleep' : 'side') + '<div class="mc">' + h + '</div></div>';
  }
  function body() {
    var b = $('aiB'); if (!b) return;
    if (!hasKey() || setup) { b.innerHTML = keyHtml(); bindKey(); return; }
    var c = cfg();
    b.innerHTML = (c.msgs.length ? '' : '<div class="hi"><span class="hi-p"><i class="tape"></i><img src="img/yan-full.webp" alt="" draggable="false"></span><b>说吧，要记什么</b><ul><li>' + I.svg('mic', 17) + '午饭 32，打车 18</li><li>' + I.svg('mic', 17) + '小王结婚随了 600</li><li>' + I.svg('image', 17) + '付款截图，直接发我</li></ul></div>') +
      c.msgs.map(function (m, i) { return bubble(m, i, i === c.msgs.length - 1); }).join('') + (busy ? '<div class="ms">' + I.face(34, 'busy') + '<div class="mc"><div class="bb ty"><i></i><i></i><i></i></div></div></div>' : '');
    b.scrollTop = b.scrollHeight;
    var l = b.querySelectorAll('.ms'), e = l[l.length - 1];   // 答案比屏幕长：停在结论那里
    if (e && !e.classList.contains('me')) { var up = b.getBoundingClientRect().top - e.getBoundingClientRect().top + 10; if (up > 0) b.scrollTop -= up; }
  }

  // ---------- 钥匙和设置 ----------
  function keyHtml() {
    return '<div class="card key">' + I.face(84, 'side') + '<h2>先给我一把 DeepSeek 的钥匙</h2><ol><li>浏览器打开 <b>platform.deepseek.com</b>，登录</li><li>「充值」里有余额就行，用多少扣多少</li><li>「API keys」里创建一个，复制 <b>sk-</b> 开头那串</li></ol><label class="fd">钥匙<input id="aiK" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sk-…"></label><button class="btn ink wide" id="aiKy">连上</button>' + (setup ? '<button class="btn wide ghost" data-act="aiKx">不换了</button>' : '') +
      '<p class="hint">钥匙只存在这部手机里，备份里也没有。你打的字、发的截图和账，会发给 DeepSeek，它看了才能记、才能算。语音先在手机里变成字，声音不发出去。</p></div>';
  }
  A.on('aiKx', function () { setup = false; draw(); });
  function bindKey() {
    var b = $('aiKy'); b.onclick = function () {
      var k = $('aiK').value.replace(/\s+/g, ''); if (!/^sk-[\w-]{10,}$/.test(k)) { A.toast('是 sk- 开头的一长串'); return; }
      b.disabled = true; b.textContent = '在连…';
      call(k, { messages: [{ role: 'user', content: '回一个字：好' }], max_tokens: 5 }, 30000).then(function () { var c = cfg(); c.key = k; put(c); setup = false; draw(); A.refresh(); A.toast('连上了'); if (waiting) { var w = waiting; waiting = null; begin(w); } },
        function (e) { b.disabled = false; b.textContent = '连上'; A.toast(errText(e), { ms: 5000 }); });
    };
  }
  A.on('aiSet', function () {
    var c = cfg(); if (!c.key) { open(); return; }
    A.sheet('<h3>' + esc(name()) + '</h3><div class="duo-f"><label class="fd">它叫什么<input id="asM0" maxlength="6" autocomplete="off" placeholder="小砚" value="' + esc(c.name) + '"></label><label class="fd">怎么称呼你<input id="asN" maxlength="12" autocomplete="off" placeholder="不填就说「你」" value="' + esc(c.callName) + '"></label></div><label class="fd">它的人设<textarea id="asT" rows="5" maxlength="2000" placeholder="是谁、什么脾气、怎么说话。空着就是嘴硬心软的小砚">' + esc(c.persona) + '</textarea></label>' +
      '<div class="fd">它记住的事' + (c.facts.length ? '<div class="fx">' + c.facts.map(function (f, i) { return '<span>' + esc(f) + '<button class="ib s" data-act="asF" data-arg="' + i + '" aria-label="忘掉">' + I.svg('x', 16) + '</button></span>'; }).join('') + '</div>' : '<p class="hint">对它说“记住，猫粮算宠物”，以后就照办</p>') + '</div>' +
      '<button class="btn ink wide" id="asY">保存</button><details><summary>更多</summary><label class="fd">型号（空着就自动挑）<input id="asM" autocomplete="off" value="' + esc(c.model) + '"></label><label class="fd">接口地址（空着就是官方的）<input id="asB" autocomplete="off" placeholder="' + BASE + '" value="' + esc(c.base) + '"></label><div class="two"><button class="btn" data-act="asC">清空聊天</button><button class="btn" data-act="asK">换钥匙</button></div>' + (V.has() ? '<button class="btn wide" data-act="asV">删掉语音包，腾出 ' + V.MB + ' MB</button>' : '') + '<button class="btn wide ghost down" data-act="asX">删掉钥匙</button></details>', { tall: 1 });
    $('asY').onclick = function () {
      var b = $('asB').value.trim(); if (b && !/^https:\/\/[^\s]+$/.test(b)) { A.toast('接口地址要 https:// 开头'); return; }
      var d = cfg(); d.callName = $('asN').value.trim(); d.name = $('asM0').value.trim(); d.persona = $('asT').value.trim(); if (!d.persona) delete d.says; d.model = $('asM').value.trim(); d.base = b; if (!d.model) delete d.okModel; put(d); A.closeSheet(); if ($('ai')) draw(); A.refresh(); A.toast('存好了');
    };
  });
  A.on('asF', function (i) { var c = cfg(); c.facts.splice(+i, 1); put(c); A.run('aiSet'); });
  A.on('asC', function () { A.ask('清空聊天？', '账不会动，只清掉说过的话。', '清空', function () { var c = cfg(); c.msgs = []; put(c); body(); A.toast('清空了'); }); });
  A.on('asV', function () { A.ask('删掉语音包？', '腾出 ' + V.MB + ' MB。下次想用语音，要重新下一次。', '删掉', function () { V.drop().then(function () { A.toast('删掉了'); }); }); });
  A.on('asK', function () { A.closeSheet(); setup = true; if ($('ai')) draw(); else open(); });
  A.on('asX', function () { A.ask('删掉钥匙？', '删了就不能说话记账了，要用再填。', '删掉', function () { var c = cfg(); delete c.key; put(c); if ($('ai')) draw(); A.refresh(); }, true); });

  // ---------- 从别的地方「分享」进来：截图完点分享，选砚记 ----------
  function shared() {
    if (!/[?&]share=1/.test(location.search)) return;
    history.replaceState(null, '', location.pathname); if (!window.caches) return;
    caches.open('yanji-share').then(function (k) {
      return k.keys().then(function (ks) {
        return Promise.all(ks.map(function (r) { return k.match(r).then(function (x) { return /text$/.test(r.url) ? x.text().then(function (t) { return { text: t }; }) : x.blob().then(function (b) { return { file: b }; }); }); })).then(function (l) { return Promise.all(ks.map(function (r) { return k.delete(r); })).then(function () { return l; }); });
      });
    }).then(function (l) {
      var f = l.filter(function (x) { return x.file; }).map(function (x) { return x.file; }), t = l.filter(function (x) { return x.text; }).map(function (x) { return x.text; }).join('\n').trim();
      if (f.length || t) open({ files: f, text: t });
    }).catch(function () { A.toast('没接到分享来的东西，再试一次'); });
  }
  window.AI = { name: name, says: says, setPersona: setPersona, open: open, hasKey: hasKey, shared: shared };
})();
