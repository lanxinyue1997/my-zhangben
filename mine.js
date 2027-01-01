/*
 * mine.js —— 「我的」：账本、分类、备份和导入导出、小砚的设置
 */
(function () {
  'use strict';
  var A = window.App, C = window.Core, S = window.Store, I = window.Icons, $ = A.$, esc = A.esc;

  A.pages.mine = function (el) {
    var d = S.get(), lv = d.records.filter(function (r) { return !r.deleted; }), ds = {}, last = d.lastBackupTs; lv.forEach(function (r) { ds[r.date] = 1; });
    function it(act, icon, name, sub, arg) { return '<button class="row set" data-act="' + act + '"' + (arg ? ' data-arg="' + arg + '"' : '') + '><span class="si">' + I.svg(icon, 22) + '</span><span class="r-m"><b>' + name + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span>' + I.svg('right', 18) + '</button>'; }
    el.innerHTML = '<header class="head mine">' + '<div class="me">' + I.face(78, 'happy') + '<div><h1>砚记</h1><p>' + (lv.length ? '记了 ' + Object.keys(ds).length + ' 天，' + lv.length + ' 笔' : '还没开始记') + '</p></div></div></header><div class="body">' +
      '<div class="card"><h2>账本<small>点一本改名字、换封面</small></h2>' + A.bookRows('bookSet') + '</div>' +
      '<div class="card">' + it('cats', 'grid', '分类', '添加自己的，用不上的藏起来') + it('tidy', 'search', '查一查', window.Tidy.findings().length ? window.Tidy.findings().length + ' 笔好像放错了地方' : '找出记错地方的账') + it('aiSet', 'fox', esc(window.AI.name()), window.AI.hasKey() ? '已连上 DeepSeek' : '还没连上，连上就能说话记账') + '</div>' +
      '<div class="card"><h2>数据</h2>' + it('backup', 'export', '存一份备份', last ? '上次 ' + A.dayName(C.ymd(new Date(last))) : '还没存过') + it('restore', 'import', '导入', '备份文件、历史账单都从这里进') + it('csv', 'table', '导出表格', 'Excel、WPS 都能打开') + '</div>' +
      '<p class="foot">砚记 ' + A.VERSION + '　账只存在这部手机里</p></div>';
  };

  // ---------- 账本 ----------
  /** 照片当封面：按封面的比例裁中间，缩到很小再存，不然占地方 */
  function shrink(file) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(file), im = new Image(), end = function () { URL.revokeObjectURL(u); }; im.onerror = function () { end(); no(); };
      im.onload = function () { var W = 288, H = 360, k = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k, c = document.createElement('canvas'), g; c.width = W; c.height = H; g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h); end(); var d = c.toDataURL('image/jpeg', 0.8); if (d.length > 110000) d = c.toDataURL('image/jpeg', 0.5); ok(d); };
      im.src = u;
    });
  }
  A.on('newBook', function () { bookSheet(null); });
  A.on('bookSet', function (id) { bookSheet(S.book(id)); });
  function bookSheet(b) {
    var V = window.Covers, kind = b ? b.kind : 'plain', cover = b && V.ok(b.cover) ? b.cover : '', photo = /^data:/.test(cover) ? cover : '';
    function cvs() {
      var now = cover || V.of({ kind: kind });
      $('bkC').innerHTML = (photo ? '<button type="button" data-c="photo" aria-pressed="' + (now === photo) + '" aria-label="我的照片"><span class="cv">' + V.html(photo) + '</span></button>' : '') +
        V.LIST.map(function (c) { return '<button type="button" data-c="' + c + '" aria-pressed="' + (c === now) + '" aria-label="' + V.name(c) + '"><span class="cv">' + V.html(c) + '</span></button>'; }).join('') +
        '<button type="button" class="pick-p" data-c="pick"><span class="cv">' + I.svg('image', 24) + '<span>' + (photo ? '换照片' : '放照片') + '</span></span></button>';
    }
    A.sheet('<h3>' + (b ? '账本设置' : '新建账本') + '</h3>' +
      (b ? '' : '<div class="kinds" id="bkK">' + C.KIND_ORDER.map(function (k) { return '<button class="kd" data-k="' + k + '" aria-pressed="' + (k === kind) + '">' + I.color(C.KINDS[k].icon, 28) + '<b>' + C.KINDS[k].name + '</b><small>' + C.KINDS[k].tip + '</small></button>'; }).join('') + '</div>') +
      '<label class="fd">名字<input id="bkN" maxlength="10" autocomplete="off" placeholder="比如：装修、旅行" value="' + (b ? esc(b.name) : '') + '"></label>' +
      '<div class="fd">封面</div><div class="cvs" id="bkC"></div><input type="file" id="bkP" accept="image/*" hidden>' +
      '<div class="two">' + (b ? '<button class="btn" id="bkD">' + I.svg('trash', 18) + '删掉</button>' : '<button class="btn" data-act="close">取消</button>') + '<button class="btn ink" id="bkY">' + (b ? '保存' : '建好了') + '</button></div>', { tall: 1 });
    cvs();
    $('bkC').onclick = function (e) { var x = e.target.closest('[data-c]'); if (!x) return; if (x.dataset.c === 'pick') { $('bkP').click(); return; } cover = x.dataset.c === 'photo' ? photo : x.dataset.c; cvs(); };
    $('bkP').onchange = function () { var f = this.files && this.files[0]; this.value = ''; if (f) shrink(f).then(function (u) { if (!$('bkC')) return; photo = cover = u; cvs(); }, function () { A.toast('这张图打不开，换一张'); }); };
    if (!b) $('bkK').onclick = function (e) { var x = e.target.closest('[data-k]'); if (!x) return; kind = x.dataset.k; this.querySelectorAll('.kd').forEach(function (y) { y.setAttribute('aria-pressed', y === x); }); cvs(); };
    $('bkY').onclick = function () {
      var n = $('bkN').value.trim(); if (!n) { A.toast('给它起个名字'); $('bkN').focus(); return; }
      if (S.books().some(function (x) { return x.name === n && (!b || x.id !== b.id); })) { A.toast('已经有一本叫这个了'); return; }
      A.guard(function () {
        if (b) { S.updateBook(b.id, cover ? { name: n, cover: cover } : { name: n }); A.closeSheet(); A.refresh(); return; }
        var nb = S.addBook(n, kind, cover); A.closeSheet();
        if (window.Entry.isOpen()) { window.Entry.useBook(nb.id); A.toast('建好了：' + n); return; }
        A.setBook(nb.id); A.go('list'); A.toast('建好了：' + n);
      });
    };
    if (b) $('bkD').onclick = function () {
      if (S.books().length < 2) { A.toast('就剩这一本了，留着吧'); return; }
      var n = C.pick(S.get().records, b.id, { t: 'all' }).length;
      A.ask('删掉「' + b.name + '」？', n ? '里面有 ' + n + ' 笔账，会跟着一起看不见。删完马上能撤销。' : '里面没有账。', '删掉', function () {
        S.updateBook(b.id, { deleted: true }); A.refresh();
        A.toast('删了「' + b.name + '」', { ms: 9000, undo: function () { S.updateBook(b.id, { deleted: false }); } });
      }, true);
    };
  }

  // ---------- 分类 ----------
  A.on('cats', function (a) {
    var p = (a || '').split('|'), b = S.book(p[0]) || A.book(); if (b.kind === 'loan') b = S.books().filter(function (x) { return x.kind !== 'loan'; })[0];
    if (!b) { A.toast('借还的分类是固定的'); return; }
    var N = C.KINDS[b.kind].dirs, one = S.sharedDirs(b.kind), dir = p[1] && !one ? p[1] : one ? Object.keys(N)[0] : p[1] || 'out', bs = S.books().filter(function (x) { return x.kind !== 'loan'; });
    A.sheet('<h3>分类<small>点一下藏起来，再点回来</small></h3><div class="ws pick">' + bs.map(function (x) { return '<button class="chip" data-act="cats" data-arg="' + esc(x.id) + '|' + dir + '" aria-pressed="' + (x.id === b.id) + '">' + esc(x.name) + '</button>'; }).join('') + '</div>' +
      (one ? '' : A.seg('catsD', dir, Object.keys(N).map(function (d) { return [d, N[d]]; }))) +
      '<div class="en-c in">' + S.catsOf(b, dir, true).map(function (c) {
        var h = S.isHidden(b, dir, c[0]); return '<button class="ct' + (h ? ' off' : '') + '" data-act="catHide" data-arg="' + [b.id, dir, c[0]].map(esc).join('|') + '" aria-pressed="' + !h + '">' + A.bub(c[2], 28) + '<span>' + esc(c[1]) + '</span></button>';
      }).join('') + '<button class="ct add" data-act="catNew" data-arg="' + esc(b.id) + '|' + dir + '"><span class="bub">' + I.svg('plus', 24) + '</span><span>添加</span></button></div>', { tall: 1 });
    A.ui.catB = b.id;
  });
  A.on('catsD', function (d) { A.run('cats', A.ui.catB + '|' + d); });
  A.on('catHide', function (a) {
    var p = a.split('|'), b = S.book(p[0]), h = S.isHidden(b, p[1], p[2]);
    if (!h && S.catsOf(b, p[1]).length < 2) { A.toast('至少留一个'); return; }
    var top = $('sheet').scrollTop; S.hideCat(b, p[1], p[2], !h); A.run('cats', p[0] + '|' + p[1]); $('sheet').scrollTop = top;
  });
  A.on('catNew', function (a) { var p = a.split('|'); catSheet(S.book(p[0]), p[1], function () { A.run('cats', a); }); });
  /** 名字里有这些字，图标先替你挑好 */
  var GUESS = [[/咖啡|奶茶|饮/, 'cup'], [/猫|狗|宠/, 'paw'], [/油|车|停/, 'car'], [/药|医|牙/, 'med'], [/书|课|学/, 'study'], [/鞋|衣|妆|护肤/, 'shirt'], [/房|租|物业/, 'house'], [/快递|寄/, 'parcel'], [/话费|流量|会员|软件/, 'phone'], [/水/, 'water'], [/电|气/, 'bolt'], [/花|植/, 'plant'], [/剪|发型|理发/, 'scissors'], [/票|影|演唱/, 'ticket'], [/机|旅|酒店/, 'trip'], [/奖|分红/, 'star'], [/利息|理财|基金/, 'rise'], [/广告|推广/, 'horn'], [/婚/, 'ring'], [/蛋糕|生日/, 'cake'], [/饭|餐|吃|面/, 'meal'], [/菜/, 'veg'], [/红包/, 'hongbao'], [/礼/, 'gift'], [/修|工具|设备/, 'wrench']];
  function catSheet(b, dir, done) {
    var icon = 'tag', own = false;
    A.sheet('<h3>添加分类</h3><label class="fd">名字<input id="ctN" maxlength="6" autocomplete="off" placeholder="最多 6 个字"></label><div class="ics" id="ctI">' + I.POOL.map(function (k) { return '<button data-k="' + k + '" aria-label="' + k + '" aria-pressed="' + (k === icon) + '">' + I.color(k, 28) + '</button>'; }).join('') + '</div><div class="two"><button class="btn" data-act="close">取消</button><button class="btn ink" id="ctY">加上</button></div>', { tall: 1 });
    function mark() { $('ctI').querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.k === icon); }); }
    $('ctI').onclick = function (e) { var x = e.target.closest('[data-k]'); if (x) { icon = x.dataset.k; own = true; mark(); } };
    $('ctN').oninput = function () { if (own) return; var v = this.value, g = GUESS.filter(function (x) { return x[0].test(v); })[0]; icon = g ? g[1] : 'tag'; mark(); };
    $('ctY').onclick = function () { var n = $('ctN').value.trim(); if (!n) { A.toast('写个名字'); $('ctN').focus(); return; } A.guard(function () { var id = S.addCat(b, dir, n, icon); A.closeSheet(); done(id); }); };
    $('ctN').focus();
  }
  /** 一个分类的小标签：加一个、删一个。删标签不动以前的账 */
  function subSheet(b, dir, id, done) {
    var c = S.cat(b, dir, id), last = '';
    function draw() {
      var l = S.subsOf(b, dir, id, true);
      A.sheet('<div class="ch-s">' + A.bub(c[2], 30) + '<span><b>' + esc(c[1]) + '</b><small>小标签</small></span></div><div class="sx">' + (l.length ? l.map(function (x) { return '<span>' + esc(x) + '<button class="ib s" data-x="' + esc(x) + '" aria-label="删掉' + esc(x) + '">' + I.svg('x', 16) + '</button></span>'; }).join('') : '<p class="hint">还没有，加一个</p>') + '</div>' +
        '<div class="ad"><input id="sbN" maxlength="6" autocomplete="off" placeholder="最多 6 个字" aria-label="新的小标签"><button class="btn ink" id="sbY">加上</button></div><button class="btn wide" id="sbD">好了</button>', { onClose: function () { if (!stay) done(last); } });
      var stay = false; $('sheet').querySelector('.sx').onclick = function (e) { var x = e.target.closest('[data-x]'); if (x) A.guard(function () { S.delSub(b, dir, id, x.dataset.x); if (last === x.dataset.x) last = ''; stay = true; draw(); }); };
      $('sbY').onclick = function () { var n = $('sbN').value.trim(); if (!n) { A.toast('写几个字'); $('sbN').focus(); return; } A.guard(function () { last = S.addSub(b, dir, id, n); stay = true; draw(); }); };
      $('sbN').onkeydown = function (e) { if (e.key === 'Enter' && !e.isComposing) $('sbY').click(); };
      $('sbD').onclick = function () { A.closeSheet(); };
    }
    draw();
  }
  function guess(name) { var g = GUESS.filter(function (x) { return x[0].test(name); })[0]; return g ? g[1] : 'tag'; }

  // ---------- 存备份、导出表格 ----------
  function give(name, type, text, ok) {
    var f = null; try { f = new File([text], name, { type: type }); } catch (e) { f = null; }
    if (f && navigator.canShare && navigator.canShare({ files: [f] })) {
      navigator.share({ files: [f] }).then(ok, function (e) { if (!e || e.name !== 'AbortError') down(); });   // 自己点了取消，不算存过
    } else down();
    function down() {
      var u = URL.createObjectURL(new Blob([text], { type: type })), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 4000); ok();
    }
  }
  A.on('backup', function () { give('砚记备份-' + A.today() + '.json', 'application/json', S.exportText(), function () { S.markBackup(); A.refresh(); A.toast('存好了。发到微信「文件传输助手」更保险', { ms: 4000 }); }); });
  A.on('csv', function () {
    var l = S.get().records.filter(function (r) { var b = S.book(r.book); return !r.deleted && b && !b.deleted; }).sort(C.byDateDesc);
    if (!l.length) { A.toast('还没有账'); return; }
    give('砚记-' + A.today() + '.csv', 'text/csv', C.csv([['日期', '账本', '类型', '分类', '小标签', '金额', '谁/产品', '备注']].concat(l.map(function (r) {
      var b = S.book(r.book); return [r.date, b.name, C.isCap(r) ? '本金' : C.KINDS[b.kind].dirs[r.dir], S.catOf(r)[1], r.sub || '', (r.dir === 'out' ? '-' : '') + (r.amountFen / 100).toFixed(2), r.who || '', r.note || ''];
    }))), function () { A.toast('导出了 ' + l.length + ' 笔'); });
  });

  // ---------- 导入 ----------
  A.on('restore', function () { var f = $('fileBackup'); f.value = ''; f.click(); });
  $('fileBackup').onchange = function () {
    var f = this.files && this.files[0]; if (!f) return;
    var rd = new FileReader(); rd.onerror = function () { A.toast('文件读不出来'); }; rd.onload = function () { look(rd.result); }; rd.readAsText(f);
  };
  function look(text) {
    var p = S.parseBackup(text); if (p.error) { A.toast(p.error, { ms: 4500 }); return; }
    if (!p.count && !p.persona) { A.toast('这个文件里没有账'); return; }
    var per = p.persona && String(p.persona.name || '').trim().slice(0, 6);
    if (!p.count) { A.ask('换上「' + per + '」？', '它的名字和说话的样子会换掉，账不动。', '换上', function () { window.AI.setPersona(p.persona); A.refresh(); A.toast(per + '来了'); }); return; }
    var fresh = p.count - p.dup;
    A.sheet('<h3>要导入的账</h3><div class="im"><b>' + p.count + '<u>笔</u></b><p>' + p.first.replace(/-/g, '.') + ' 到 ' + p.last.replace(/-/g, '.') + '</p></div>' +
      '<ul class="im-l">' + p.books.map(function (b) { return '<li>' + esc(b.name) + '<b>' + b.n + ' 笔</b></li>'; }).join('') + (p.dup ? '<li>手机里已经有的<b>' + p.dup + ' 笔，不会重复记</b></li>' : '') + (per ? '<li>小砚的人设<b>' + esc(per) + '</b></li>' : '') + (p.bad ? '<li class="down">看不懂、没收进来的<b>' + p.bad + ' 笔</b></li>' : '') + '</ul>' +
      '<button class="btn ink wide" id="imY">' + (fresh ? '加进来' + (p.dup ? '（新的 ' + fresh + ' 笔）' : '') : '合并一下') + '</button><button class="btn wide ghost" id="imR">不要手机里现在的，全换成这份</button>');
    function done(r, t) { if (per) window.AI.setPersona(p.persona); A.closeSheet(); A.state.range = null; A.setBook(S.book(A.state.book) ? A.state.book : 'b_daily'); if (!r.empty) { A.state.range = { t: 'all' }; } A.go('list'); A.toast(t, { ms: 4000 }); }
    $('imY').onclick = function () { A.guard(function () { var r = S.importBackup(p.data, 'merge'); done(r, r.added || r.updated ? '加进来 ' + r.added + ' 笔' + (r.updated ? '，更新 ' + r.updated + ' 笔' : '') : '都已经有了，没有新的'); }); };
    $('imR').onclick = function () {
      var n = S.get().records.filter(function (r) { return !r.deleted; }).length;
      A.ask('全换成这份？', n ? '手机里现在的 ' + n + ' 笔会没有，不能撤销。拿不准就先存一份备份。' : '手机里现在没有账，可以放心换。', '全换', function () { A.guard(function () { done(S.importBackup(p.data, 'replace'), '换好了'); }); }, true);
    };
  }
  window.Mine = { catSheet: catSheet, subSheet: subSheet, guess: guess, look: look };
})();
