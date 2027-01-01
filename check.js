/*
 * check.js —— 查一查：哪几笔像是记错了地方。全在手机里算，没网、没连小砚也能用（不碰页面，能单独测试）
 * 只提建议，动不动由人点。一笔最多提一条。
 */
(function (root) {
  'use strict';
  var C = root.Core || require('./core.js');
  // 还给银行、平台的不算「借还」：那是自己的账单
  var NOT_LOAN = /花呗|借呗|白条|信用卡|月付|房贷|车贷|贷款|分期|还款|银行|利息|借书|借阅|借条|还是|还有|还行|还好|还没|还要|还剩|退还|返还|充电宝|单车/, LOAN = /借|欠|还[我他她它你了钱给\d]|还$|还.{1,4}(钱|的)$/;
  var GIFT = [[/结婚|婚礼|喜酒|喜宴/, 'wedding'], [/满月|周岁|百日宴/, 'baby'], [/乔迁/, 'house'], [/升学宴|谢师宴/, 'school'], [/白事|奠仪|帛金/, 'funeral'], [/压岁|拜年/, 'newyear'], [/礼金|随礼|份子/, 'other']];
  var PAY = ['hongbao', 'transfer', 'social', 'other'];   // 给人钱的那几类：写了「生日」也算人情；数目大的问一句是不是借的
  var INVEST = [[/基金/, 'fund'], [/股票|炒股/, 'stock'], [/理财/, 'wealth'], [/存款利息|活期|定期/, 'deposit'], [/黄金/, 'gold'], [/债券|国债/, 'bond']];
  var BIZ = [[/货款|进货|补货/, 'goods', 'sales'], [/头程|海运|货代|FBA/i, 'ship', ''], [/亚马逊|速卖通|虾皮|shopee|lazada|temu|店铺/i, 'platform', 'sales']];
  // 备注里有这些字，就该在这几类里的一类；第一个是建议挪去的
  var WORDS = [
    [/打车|滴滴|地铁|公交|高铁|动车|火车票/, ['bus', 'trip', 'car']], [/机票/, ['bus', 'trip']], [/酒店|民宿/, ['trip', 'house']], [/外卖|早餐|早饭|午餐|午饭|晚餐|晚饭|夜宵|火锅|烧烤/, ['food', 'snack', 'social', 'veg']],
    [/猫粮|狗粮|猫砂|猫条|猫罐头|宠物/, ['pet']], [/话费|宽带|电费|水费|燃气费|物业费/, ['service', 'house', 'daily']], [/挂号|看病|医院|体检|感冒药|药店|钙片|维生素/, ['med', 'pet', 'kid']],
    [/口红|粉底|面膜|护肤|防晒|衣服|裤子|裙子|买鞋|鞋子/, ['beauty', 'shop', 'kid', 'sport']], [/麻将/, ['mahjong']], [/电影|演唱会|KTV/i, ['fun', 'social']], [/房租|房贷/, ['house']], [/加油|停车费|洗车|过路费/, ['car', 'bus', 'trip']],
    [/买菜|菜市场/, ['veg', 'food']], [/洗发水|沐浴露|纸巾|牙膏|洗衣液/, ['daily', 'shop']]
  ];
  var TITLE = { loan: '像是借款还款', ask: '数目不小，是借的吗', gift: '像是人情往来', invest: '像是投资收益', biz: '像是生意上的', cat: '分类好像放错了', dup: '好像记了两遍' };
  var DROP = /借给|借了|借|还给|还了|还|欠|礼金|随礼|份子钱?|结婚|婚礼|喜酒|喜宴|满月酒?|周岁|百日宴|生日|红包|乔迁|升学宴|谢师宴|白事|奠仪|帛金|压岁钱?|拜年|转账|宝宝|开学|学费|高考费?|看病|周转|应急|急用|房租|钱|款|元|块|的|给|我|[\d.,，。、~\-\s]/g;

  /** 从备注里认人：先找以前出现过的名字，再把「借」「钱」这些字去掉看剩什么。认不准就空着，让人自己写。
      loose：备注里没有「借」「礼金」这类字，也把它当人名（「家里」「老爸」） */
  function whoFrom(note, names, loose) {
    note = String(note || ''); var hit = (names || []).filter(function (n) { return n && note.indexOf(n) >= 0; }).sort(function (a, b) { return b.length - a.length; })[0]; if (hit) return hit;
    var left = note.replace(DROP, ''); return (loose || left !== note.trim()) && left.length && left.length <= 4 && /^[\u4e00-\u9fa5A-Za-z]+$/.test(left) ? left : '';
  }
  function names(S) { var m = {}; S.get().records.forEach(function (r) { var w = String(r.who || '').trim(), b = w && !r.deleted && S.book(r.book); if (b && (b.kind === 'loan' || b.kind === 'gift')) m[w] = (m[w] || 0) + 1; }); return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }); }

  function first(list, t) { for (var i = 0; i < list.length; i++) if (list[i][0].test(t)) return list[i]; return null; }
  /** o.ids：只看这几笔 */
  function scan(S, o) {
    o = o || {}; var d = S.get(), seen = d.seen || {}, only = o.ids && o.ids.reduce(function (m, i) { m[i] = 1; return m; }, {}), ppl = names(S), out = [], habit = {}, same = {};
    var all = d.records.filter(function (r) { var b = !r.deleted && S.book(r.book); return b && !b.deleted; }), K = {}; S.books().forEach(function (b) { K[b.id] = b.kind; });
    var L = S.bookOfKind('loan'), G = S.bookOfKind('gift'), V = S.bookOfKind('invest'), Z = S.bookOfKind('biz');
    all.forEach(function (r) {
      if (r.note) { var k = r.book + '|' + r.dir + '|' + r.note, h = habit[k] || (habit[k] = { n: 0, c: {} }); h.n++; h.c[r.cat] = (h.c[r.cat] || 0) + 1; }
    });
    function add(r, rule, patch, need) { out.push({ id: r.id, rule: rule, patch: patch, need: !!need }); }
    /** 挪去记人的账本：认得出人就带上，备注里只剩这个人名的话就不用再留备注 */
    function toMan(r, rule, b, cat, dir) {
      var t = r.note || '', w = whoFrom(t, ppl, rule === 'ask' && !r.sub), tag = !w && r.sub && ['家人', '朋友', '群里', '请客', '送礼'].indexOf(r.sub) < 0 && PAY.indexOf(r.cat) >= 0 ? r.sub : '', p = { book: b.id, cat: cat, dir: dir || r.dir, sub: '' };
      w = w || tag; if (w) p.who = w;
      if (t && w && t.replace(DROP, '') === (tag ? '' : w)) p.note = ''; else if (r.sub && r.sub !== w) p.note = [r.sub, t].filter(Boolean).join(' ');
      add(r, rule, p, !w);
    }
    all.slice().sort(C.byDateDesc).reverse().forEach(function (r) {
      var k = K[r.book], t = [r.note, r.sub].filter(Boolean).join(' '), m;
      var dk = [r.book, r.date, r.dir, r.cat, r.amountFen, r.who || '', r.note || '', r.sub || ''].join('|'), twin = same[dk]; same[dk] = r.id;
      if (seen[r.id] || only && !only[r.id]) return;
      var at = S.cat(S.book(r.book), r.dir, r.cat), own = !C.CATS[k + '|' + r.dir] || !C.CATS[k + '|' + r.dir].some(function (c) { return c[0] === r.cat; });   // own：自己加的分类，别乱猜
      var hb = r.note && habit[r.book + '|' + r.dir + '|' + r.note], usual = hb && hb.c[r.cat] >= 5;   // 同样的备注在这格记过 5 回：就是习惯这么记，不唠叨
      if (k === 'daily' && t) {
        if (L && LOAN.test(t) && !NOT_LOAN.test(t + at[1])) { var back = /还|欠/.test(t); return toMan(r, 'loan', L, r.dir === 'out' ? (back ? 'repay' : 'lend') : back ? 'collect' : 'borrow'); }
        if (G && !usual && (m = first(GIFT, t) || (PAY.indexOf(r.cat) >= 0 && /生日/.test(t) ? [0, 'birthday'] : null))) return toMan(r, 'gift', G, m[1]);
        if (V && r.dir === 'in' && (m = first(INVEST, t))) return add(r, 'invest', { book: V.id, cat: m[1], dir: 'in', sub: '' });
        if (Z && (m = first(BIZ, t)) && (r.dir === 'out' || m[2])) return add(r, 'biz', { book: Z.id, cat: r.dir === 'out' ? m[1] : m[2], dir: r.dir, sub: '' });
        if (r.dir === 'out' && !own && !usual && ['hongbao', 'transfer', 'social'].indexOf(r.cat) < 0 && (m = first(WORDS, t)) && m[1].indexOf(r.cat) < 0 && !S.isHidden(S.book(r.book), 'out', m[1][0])) return add(r, 'cat', { cat: m[1][0], sub: '' });
      }
      var h = hb;   // 同样的备注，平时都记在别处，就这笔不一样
      if (h && h.n >= 4 && k !== 'loan') { var best = Object.keys(h.c).sort(function (a, b) { return h.c[b] - h.c[a]; })[0]; if (best !== r.cat && h.c[best] / h.n >= 0.75) return add(r, 'cat', { cat: best, sub: '' }); }
      if (twin && r.amountFen >= 5000 && r.cat !== 'mahjong') return out.push({ id: r.id, rule: 'dup', del: true, twin: twin });
      if (k === 'daily' && L && r.dir === 'out' && t && PAY.indexOf(r.cat) >= 0 && r.cat !== 'other' && r.amountFen >= 50000) return toMan(r, 'ask', L, 'lend');
    });
    return out.reverse();
  }
  var Check = { scan: scan, whoFrom: whoFrom, names: names, TITLE: TITLE, ORDER: ['loan', 'ask', 'gift', 'invest', 'biz', 'cat', 'dup'] };
  root.Check = Check;
  if (typeof module !== 'undefined' && module.exports) module.exports = Check;
})(typeof window !== 'undefined' ? window : globalThis);
