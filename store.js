/*
 * store.js —— 存数据、读数据。全在这部手机的浏览器里（localStorage），不上传。
 * 记录是一条条流水，删除只打标记，这样能撤销，备份合并时也不会打架。
 */
(function (root) {
  'use strict';
  var C = root.Core || require('./core.js');
  var KEY = 'yanji-v1', data = null;
  var mem = {};   // 没有 localStorage 时（测试里）先放内存
  var LS = root.localStorage || { getItem: function (k) { return k in mem ? mem[k] : null; }, setItem: function (k, v) { mem[k] = String(v); } };

  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function defaults() {
    return {
      app: 'yanji', version: 1, device: uid('d_'),
      books: C.FIRST_BOOKS.map(function (b, i) { return { id: b.id, name: b.name, kind: b.kind, ts: 0, order: i }; }),
      cats: [],        // 自己加的分类 { id, scope, dir, name, icon, hidden }
      hidden: {},      // 藏起来的自带分类 { 'daily|out|pet': 1 }
      subs: {},        // 改过的小标签 { 'daily|out|food': ['早餐', …] }；没改过的用自带的
      seen: {},        // 查一查里点过「不用」的 { 记录编号: 1 }
      records: [], settings: {}, lastBackupTs: null, errors: []
    };
  }
  function load() {
    var raw = LS.getItem(KEY), d = null;
    try { d = JSON.parse(raw); } catch (e) { LS.setItem(KEY + '-broken', raw); }   // 读不出来也别丢，先另存一份
    data = check(d) ? d : defaults();
    upgrade(data);
    return data;
  }
  function check(d) { return !!(d && d.app === 'yanji' && d.version === 1 && Array.isArray(d.records) && Array.isArray(d.books)); }
  function upgrade(d) {
    if (!Array.isArray(d.cats)) d.cats = [];
    if (!d.hidden) d.hidden = {};
    if (!d.subs) d.subs = {};
    if (!d.seen) d.seen = {};
    if (!d.settings) d.settings = {};
    if (!Array.isArray(d.errors)) d.errors = [];
    if (!d.device) d.device = uid('d_');
    if (!d.books.some(function (b) { return !b.deleted; })) d.books = d.books.concat(defaults().books.filter(function (b) { return !d.books.some(function (x) { return x.id === b.id; }); }));
    if (!d.books.some(function (b) { return !b.deleted; })) d.books[0].deleted = false;
  }
  var rev = 0;   // 存一次加一：查账结果不用每次重算
  function save() { rev++; LS.setItem(KEY, JSON.stringify(data)); }   // 存不下会抛错，由页面提示

  // ---------- 记录 ----------
  function find(id) { return data.records.find(function (r) { return r.id === id; }) || null; }
  function addMany(list) {
    var now = Date.now();
    var out = list.map(function (x, i) {
      var r = { id: uid('r_'), ts: now + i, book: x.book, dir: x.dir, cat: x.cat, amountFen: x.amountFen, date: x.date };
      if (x.sub) r.sub = x.sub;
      if (x.note) r.note = x.note;
      if (x.who) r.who = x.who;
      if (x.via) r.via = x.via;
      data.records.push(r);
      return r;
    });
    commit(function () { data.records.splice(-out.length, out.length); });
    return out;
  }
  function add(x) { return addMany([x])[0]; }
  /** 存；手机存满了就退回去，再把错抛给页面 */
  function commit(undo) { try { save(); } catch (e) { if (undo) undo(); throw e; } }
  function update(id, patch) {
    var r = find(id); if (!r) return null;
    var old = {};
    Object.keys(patch).forEach(function (k) { old[k] = r[k]; if (patch[k] === undefined || patch[k] === '') delete r[k]; else r[k] = patch[k]; });
    r.changedTs = Date.now();
    save();
    return old;    // 改之前的样子，撤销时原样 update 回去
  }
  function remove(ids) {
    var n = 0, now = Date.now();
    [].concat(ids).forEach(function (id) { var r = find(id); if (r && !r.deleted) { r.deleted = true; r.deletedTs = now; n++; } });
    if (n) save();
    return n;
  }
  function restore(ids) {
    var n = 0;
    [].concat(ids).forEach(function (id) { var r = find(id); if (r && r.deleted) { delete r.deleted; delete r.deletedTs; r.changedTs = Date.now(); n++; } });
    if (n) save();
    return n;
  }

  // ---------- 账本 ----------
  function books() { return data.books.filter(function (b) { return !b.deleted; }).sort(function (a, b) { return (a.order || 0) - (b.order || 0); }); }
  function book(id) { return data.books.find(function (b) { return b.id === id; }) || null; }
  function bookOfKind(kind) { return books().filter(function (b) { return b.kind === kind; })[0] || null; }
  function addBook(name, kind, cover) {
    var b = { id: uid('b_'), name: String(name).trim().slice(0, 10), kind: C.KINDS[kind] ? kind : 'plain', ts: Date.now(), order: data.books.reduce(function (a, x) { return Math.max(a, x.order || 0); }, 0) + 1 };
    if (cover) b.cover = cover;
    data.books.push(b); save();
    return b;
  }
  function updateBook(id, patch) { var b = book(id); if (!b) return; Object.assign(b, patch); b.changedTs = Date.now(); save(); }

  // ---------- 分类 ----------
  // 同一种账本共用一套分类；空白账本一本一套
  function scopeOf(b) { return b.kind === 'plain' ? b.id : b.kind; }
  /** 一本账、一个方向的分类 [编号, 名字, 图标]。all：连藏起来的也要（显示老账用） */
  function catsOf(b, dir, all) {
    if (b.kind === 'loan') return C.CATS.loan.filter(function (c) { return !dir || c[3] === dir; });
    if (dir === 'cap') return C.CATS['biz|cap'];
    var sc = scopeOf(b), base = C.CATS[b.kind + '|' + dir] || [];
    var mine = data.cats.filter(function (c) { return c.scope === sc && (c.dir === dir || sharedDirs(b.kind)) && (all || !c.hidden); }).map(function (c) { return [c.id, c.name, c.icon]; });
    base = base.filter(function (c) { return all || !data.hidden[sc + '|' + dir + '|' + c[0]]; });
    var last = base.length > 1 && base[base.length - 1][0] === 'other' ? base.slice(-1) : [];
    return base.slice(0, base.length - last.length).concat(mine, last);
  }
  function sharedDirs(kind) { return kind === 'gift' || kind === 'invest'; }   // 收和送、赚和亏用同一套分类
  function cat(b, dir, id) {
    var l = catsOf(b, dir, true), hit = l.find(function (c) { return c[0] === id; });
    if (!hit && b.kind === 'biz') hit = C.CATS['biz|cap'].find(function (c) { return c[0] === id; });
    return hit || ['other', '其他', 'dots'];
  }
  function catOf(r) { return cat(book(r.book) || { kind: 'daily', id: '' }, r.dir, r.cat); }
  function addCat(b, dir, name, icon) {
    name = String(name).trim().slice(0, 6);
    var same = catsOf(b, dir, true).find(function (c) { return c[1] === name; });
    if (same) { hideCat(b, dir, same[0], false); return same[0]; }
    var c = { id: uid('c_'), scope: scopeOf(b), dir: dir, name: name, icon: icon || 'tag' };
    data.cats.push(c); save();
    return c.id;
  }
  function hideCat(b, dir, id, on) {
    var c = data.cats.find(function (x) { return x.id === id; });
    if (c) { if (on) c.hidden = true; else delete c.hidden; }
    else { var k = scopeOf(b) + '|' + dir + '|' + id; if (on) data.hidden[k] = 1; else delete data.hidden[k]; }
    save();
  }
  function isHidden(b, dir, id) {
    var c = data.cats.find(function (x) { return x.id === id; });
    return c ? !!c.hidden : !!data.hidden[scopeOf(b) + '|' + dir + '|' + id];
  }

  // ---------- 小标签 ----------
  function subOk(b) { return !!b && (b.kind === 'daily' || b.kind === 'plain' || b.kind === 'biz'); }   // 礼金、借还、投资看的是人和产品，不用再分
  function subKey(b, dir, id) { return scopeOf(b) + '|' + dir + '|' + id; }
  /** 一个分类的小标签，用得多的排前面 */
  function subsOf(b, dir, id, raw) {
    if (!subOk(b)) return [];
    var k = subKey(b, dir, id), l = (data.subs[k] || C.SUBS[k] || []).slice(), n = {}; if (raw) return l;
    data.records.forEach(function (r) { if (r.sub && !r.deleted && r.cat === id && r.dir === dir) { var q = book(r.book); if (q && scopeOf(q) === scopeOf(b)) n[r.sub] = (n[r.sub] || 0) + 1; } });
    return l.map(function (x, i) { return [x, i]; }).sort(function (x, y) { return (n[y[0]] || 0) - (n[x[0]] || 0) || x[1] - y[1]; }).map(function (x) { return x[0]; });
  }
  function setSubs(b, dir, id, l) { var o = data.subs; data.subs = Object.assign({}, o); data.subs[subKey(b, dir, id)] = l; commit(function () { data.subs = o; }); }
  function addSub(b, dir, id, name) { name = String(name).trim().slice(0, 6); if (!name || !subOk(b)) return ''; var l = subsOf(b, dir, id, true); if (l.indexOf(name) < 0) setSubs(b, dir, id, l.concat(name)); return name; }
  function delSub(b, dir, id, name) { setSubs(b, dir, id, subsOf(b, dir, id, true).filter(function (x) { return x !== name; })); }
  function see(ids, off) { [].concat(ids).forEach(function (i) { if (off) delete data.seen[i]; else data.seen[i] = 1; }); save(); }

  // ---------- 备份 ----------
  function exportText() { return JSON.stringify(data); }
  function markBackup() { data.lastBackupTs = Date.now(); save(); }
  function goodRecord(r) {
    return !!(r && typeof r.id === 'string' && typeof r.book === 'string' && (r.dir === 'in' || r.dir === 'out') && typeof r.cat === 'string' &&
      Number.isSafeInteger(r.amountFen) && r.amountFen > 0 && C.isDate(r.date));
  }
  // 封面只认两种：自带封面的名字，或者一张小照片。别的一律不要（导入的文件不一定可信）
  function okCover(c) { return typeof c === 'string' && (/^[a-z]{1,12}$/.test(c) || /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]{100,120000}$/.test(c)); }
  /** 看一眼要导入的文件：几笔、哪天到哪天、每本多少。有问题就说清楚，不动现在的账 */
  function parseBackup(text) {
    var d; try { d = JSON.parse(String(text).replace(/^\ufeff/, '')); } catch (e) { return { error: '这个文件打不开，不是砚记的备份' }; }
    if (!check(d)) return { error: d && d.settings && d.settings.products ? '这是随摊记的备份，不能导进砚记' : '这个文件不是砚记的备份' };
    var bad = d.records.filter(function (r) { return !goodRecord(r); }).length, ok = d.records.filter(goodRecord), lv = ok.filter(function (r) { return !r.deleted; });
    var byBook = {}, ds = lv.map(function (r) { return r.date; }).sort();
    lv.forEach(function (r) { byBook[r.book] = (byBook[r.book] || 0) + 1; });
    d.records = ok;
    d.books = d.books.filter(function (b) { return b && typeof b.id === 'string' && b.name && C.KINDS[b.kind]; });
    d.books.forEach(function (b) { if (b.cover !== undefined && !okCover(b.cover)) delete b.cover; });
    d.cats = (d.cats || []).filter(function (c) { return c && typeof c.id === 'string' && c.name && c.scope; });
    var per = d.persona && typeof d.persona === 'object' ? d.persona : null; delete d.persona;   // 小砚的人设跟着文件来，不和账存在一起
    return {
      persona: per, data: d, count: lv.length, bad: bad, first: ds[0] || null, last: ds[ds.length - 1] || null,
      dup: lv.filter(function (r) { return find(r.id); }).length,
      books: d.books.filter(function (b) { return byBook[b.id]; }).map(function (b) { return { name: b.name, n: byBook[b.id] }; })
    };
  }
  function stamp(r) { return Math.max(r.ts || 0, r.changedTs || 0, r.deletedTs || 0); }
  /** 合并：按编号对齐，两边都有的，谁后改的听谁的 */
  function mergeList(mine, theirs) {
    var at = {}, out = mine.slice(), added = 0, updated = 0;
    out.forEach(function (r, i) { at[r.id] = i; });
    theirs.forEach(function (r) {
      if (at[r.id] === undefined) { at[r.id] = out.length; out.push(r); added++; }
      else if (stamp(r) > stamp(out[at[r.id]])) { out[at[r.id]] = r; updated++; }
    });
    return { list: out, added: added, updated: updated };
  }
  function importBackup(d, mode) {
    var old = data;
    if (mode === 'replace') {
      data = Object.assign(defaults(), d, { device: old.device });
      upgrade(data);
      commit(function () { data = old; });
      return { added: d.records.length, updated: 0 };
    }
    var m = mergeList(data.records, d.records), next = Object.assign({}, data, {
      records: m.list, books: mergeList(data.books, d.books).list, cats: mergeList(data.cats, d.cats).list, hidden: Object.assign({}, d.hidden, data.hidden), subs: Object.assign({}, d.subs, data.subs), seen: Object.assign({}, d.seen, data.seen)
    });
    // 文件里的账记在一本这边删掉了的账本里：把那本找回来，不然看不见
    next.books.forEach(function (b) { if (b.deleted && d.records.some(function (r) { return r.book === b.id && !r.deleted; })) delete b.deleted; });
    data = next;
    commit(function () { data = old; });
    return m;
  }
  function logError(e) { try { data.errors = data.errors.slice(-19).concat([e]); save(); } catch (x) { /* 记错误不能再出错 */ } }
  function setting(k, v) { if (v === undefined) return data.settings[k]; data.settings[k] = v; save(); }

  var Store = {
    KEY: KEY, load: load, save: save, get: function () { return data; }, uid: uid, find: find, add: add, addMany: addMany, update: update, remove: remove, restore: restore,
    books: books, book: book, bookOfKind: bookOfKind, addBook: addBook, updateBook: updateBook, scopeOf: scopeOf, sharedDirs: sharedDirs,
    catsOf: catsOf, cat: cat, catOf: catOf, addCat: addCat, hideCat: hideCat, isHidden: isHidden,
    rev: function () { return rev; }, subOk: subOk, subsOf: subsOf, addSub: addSub, delSub: delSub, see: see,
    exportText: exportText, markBackup: markBackup, parseBackup: parseBackup, importBackup: importBackup, logError: logError, setting: setting
  };
  root.Store = Store;
  if (typeof module !== 'undefined' && module.exports) module.exports = Store;
})(typeof window !== 'undefined' ? window : globalThis);
