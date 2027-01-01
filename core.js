/*
 * core.js —— 算钱和账本规矩（不碰页面，能单独测试）
 *
 * 金额一律用「分」存成整数，避免小数算错。
 * 一条记录：{ id, ts, book, dir:'out'|'in', cat, amountFen, date, note?, who?, via? }
 * 每本账各算各的，互相不掺。
 */
(function (root) {
  'use strict';

  // ---------- 六种账本 ----------
  // dirs：两个方向叫什么；who：要不要记「谁 / 哪个产品」；range：打开时先看哪一段；sign：数字要不要带正负
  var KINDS = {
    daily:  { name: '日常', icon: 'wallet', tip: '平时的支出和收入', dirs: { out: '支出', in: '收入' }, net: '结余', range: 'month' },
    gift:   { name: '礼金', icon: 'hongbao', tip: '按人记来往，回礼时一查就有', dirs: { out: '送出', in: '收到' }, net: '收送相差', who: '谁', whoAsk: '跟谁？写名字', needWho: true, range: 'all' },
    invest: { name: '投资', icon: 'rise', tip: '只记赚了多少、亏了多少', dirs: { in: '赚了', out: '亏了' }, net: '累计收益', who: '产品', whoAsk: '哪个产品（可不填）', range: 'all' },
    loan:   { name: '借还', icon: 'iouIn', tip: '按人算清谁欠谁', dirs: { out: '钱出去', in: '钱进来' }, net: '别人还欠我', who: '谁', whoAsk: '跟谁？写名字', needWho: true, range: 'all' },
    biz:    { name: '生意', icon: 'globe', tip: '收入、成本，还有投进去和分到手的钱', dirs: { in: '收入', out: '成本' }, net: '赚了', range: 'all' },
    plain:  { name: '空白', icon: 'notebook', tip: '分类全由你自己定', dirs: { out: '支出', in: '收入' }, net: '结余', range: 'month' }
  };
  var KIND_ORDER = ['daily', 'gift', 'invest', 'loan', 'biz', 'plain'];

  // ---------- 自带的分类：[编号, 名字, 图标] ----------
  var CATS = {
    'daily|out': [
      ['food', '餐饮', 'meal'], ['bus', '交通', 'bus'], ['shop', '购物', 'bag'], ['snack', '水果零食', 'fruit'], ['veg', '买菜', 'veg'],
      ['daily', '生活日用', 'daily'], ['service', '生活服务', 'bolt'], ['beauty', '穿搭美容', 'shirt'], ['game', '游戏', 'fun'], ['fun', '日常娱乐', 'ticket'],
      ['mahjong', '麻将', 'tile'], ['hongbao', '发红包', 'hongbao'], ['social', '人情社交', 'gift'], ['transfer', '转账', 'swap'], ['house', '住房', 'house'],
      ['home', '家居家电', 'tv'], ['med', '医疗保健', 'med'], ['study', '学习教育', 'study'], ['sport', '运动', 'ball'], ['trip', '酒店旅行', 'trip'],
      ['pet', '宠物', 'paw'], ['kid', '养娃', 'kid'], ['car', '爱车', 'car'], ['wine', '烟酒', 'wine'], ['insure', '金融保险', 'shield'],
      ['charity', '公益', 'heart'], ['other', '其他', 'dots']
    ],
    'daily|in': [
      ['salary', '工资', 'wallet'], ['parttime', '兼职', 'bike'], ['bonus', '奖金补贴', 'star'], ['invest', '投资理财', 'rise'], ['social', '人情社交', 'gift'],
      ['reimburse', '报销', 'receipt'], ['refund', '退款', 'back'], ['hongbao', '收红包', 'hongbao'], ['transfer', '收转账', 'swap'], ['second', '卖二手', 'tag'],
      ['mahjong', '麻将', 'tile'], ['biz', '生意', 'store'], ['allowance', '生活费', 'house'], ['lottery', '中奖', 'parcel'], ['claim', '保险理赔', 'shield'],
      ['other', '其他', 'dots']
    ],
    'gift|out': [
      ['wedding', '结婚', 'ring'], ['baby', '满月周岁', 'bottle'], ['birthday', '生日', 'cake'], ['newyear', '过年红包', 'hongbao'], ['festival', '过节', 'lamp'],
      ['house', '乔迁', 'house'], ['school', '升学', 'study'], ['visit', '探望', 'med'], ['funeral', '白事', 'candle'], ['other', '其他', 'gift']
    ],
    'invest|in': [
      ['fund', '基金', 'rise'], ['stock', '股票', 'chartc'], ['wealth', '银行理财', 'bank'], ['deposit', '存款利息', 'coinIn'], ['gold', '黄金', 'gold'],
      ['bond', '债券', 'receipt'], ['other', '其他', 'dots']
    ],
    loan: [
      ['borrow', '我借了别人的钱', 'coinIn', 'in'], ['repay', '我还了别人的钱', 'coinOut', 'out'],
      ['lend', '别人借了我的钱', 'iouOut', 'out'], ['collect', '别人还了我的钱', 'iouIn', 'in']
    ],
    'biz|in': [['sales', '销售回款', 'store'], ['rebate', '退款返现', 'back'], ['other', '其他', 'dots']],
    'biz|out': [
      ['goods', '货款', 'parcel'], ['ship', '物流', 'car'], ['platform', '平台费', 'phone'], ['ads', '推广', 'horn'], ['pack', '包装', 'baggie'],
      ['sample', '样品', 'tag'], ['tool', '软件工具', 'wrench'], ['tax', '税费手续费', 'bank'], ['labor', '人工', 'kid'], ['other', '其他', 'dots']
    ],
    // 本金：投进去、分到手。不算收入也不算成本
    'biz|cap': [['put', '我投的钱', 'coinOut', 'out'], ['share', '分到的钱', 'coinIn', 'in']],
    'plain|out': [['spend', '支出', 'coinOut']],
    'plain|in': [['income', '收入', 'coinIn']]
  };
  // 常用分类下面的小标签：点一下就行，不用打字。自己能加能删（存在 data.subs）
  var SUBS = {
    'daily|out|food': ['早餐', '午餐', '晚餐', '外卖', '聚餐', '夜宵'], 'daily|out|bus': ['打车', '地铁', '公交', '高铁', '机票', '骑车'], 'daily|out|shop': ['网购', '超市', '便利店', '数码', '送人'],
    'daily|out|snack': ['水果', '零食', '饮料'], 'daily|out|veg': ['蔬菜', '肉蛋', '水产', '米面油'], 'daily|out|daily': ['洗护', '清洁', '厨房', '床品'], 'daily|out|service': ['话费', '水电', '宽带', '会员', '快递', '维修', '证件'],
    'daily|out|beauty': ['衣服', '鞋子', '包', '护肤', '彩妆', '美发', '美甲', '美容'], 'daily|out|game': ['充值', '皮肤', '买游戏'], 'daily|out|fun': ['电影', '唱歌', '演出', '景点', '手作', '彩票'],
    'daily|out|mahjong': ['朋友局', '家里局', '台费'], 'daily|in|mahjong': ['朋友局', '家里局'], 'daily|out|hongbao': ['家人', '朋友', '群里'], 'daily|in|hongbao': ['家人', '朋友', '群里'], 'daily|out|social': ['请客', '送礼'], 'daily|out|transfer': ['家人', '朋友'],
    'daily|out|house': ['房租', '房贷', '物业', '中介'], 'daily|out|home': ['家电', '家具', '装饰'], 'daily|out|med': ['看病', '买药', '保健品', '体检', '看牙'], 'daily|out|study': ['课程', '书', '考试', '文具'], 'daily|out|sport': ['健身', '球类', '装备'],
    'daily|out|trip': ['酒店', '门票', '签证'], 'daily|out|pet': ['口粮', '用品', '看病', '洗澡'], 'daily|out|kid': ['吃的', '用的', '学费'], 'daily|out|car': ['加油', '充电', '停车', '过路费', '保养', '洗车'], 'daily|out|wine': ['烟', '酒'], 'daily|out|insure': ['保险', '手续费', '利息'],
    'daily|in|salary': ['基本工资', '加班费', '提成'], 'daily|in|bonus': ['年终奖', '奖金', '补贴'], 'daily|in|second': ['数码', '衣物', '账号'],
    'biz|out|goods': ['首批', '补货'], 'biz|out|ship': ['头程', '尾程', '国内快递'], 'biz|out|platform': ['月租', '佣金', '仓储费']
  };
  /** 一个分类里，各个小标签花了多少；没贴标签的归到空名字 */
  function bySub(list) {
    var m = {}; list.forEach(function (r) { var k = r.sub || '', x = m[k] || (m[k] = { sub: k, fen: 0, n: 0 }); x.fen += r.amountFen; x.n++; });
    return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return !a.sub - !b.sub || b.fen - a.fen; });
  }
  CATS['gift|in'] = CATS['gift|out'];
  CATS['invest|out'] = CATS['invest|in'];
  var CAP = { put: 1, share: 1 };

  // 开张就有的五本（编号固定：换手机、合并备份时对得上）
  var FIRST_BOOKS = [
    { id: 'b_daily', name: '日常', kind: 'daily' }, { id: 'b_gift', name: '礼金', kind: 'gift' }, { id: 'b_invest', name: '投资收益', kind: 'invest' },
    { id: 'b_loan', name: '借还', kind: 'loan' }, { id: 'b_biz', name: '跨境电商', kind: 'biz' }
  ];

  // ---------- 日期 ----------
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function isDate(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s))) return false;
    var p = String(s).split('-').map(Number), d = new Date(p[0], p[1] - 1, p[2]);
    return d.getFullYear() === p[0] && d.getMonth() === p[1] - 1 && d.getDate() === p[2];
  }
  function addDays(date, n) { var p = date.split('-').map(Number); return ymd(new Date(p[0], p[1] - 1, p[2] + n)); }
  function shiftMonth(ym, n) { var p = ym.split('-').map(Number), d = new Date(p[0], p[1] - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
  function monthDays(ym) { var p = ym.split('-').map(Number); return new Date(p[0], p[1], 0).getDate(); }
  function weekday(date) { var p = date.split('-').map(Number); return '日一二三四五六'[new Date(p[0], p[1] - 1, p[2]).getDay()]; }
  function daysBetween(a, b) { var x = a.split('-').map(Number), y = b.split('-').map(Number); return Math.round((Date.UTC(y[0], y[1] - 1, y[2]) - Date.UTC(x[0], x[1] - 1, x[2])) / 864e5); }

  // ---------- 看哪一段 ----------  { t:'month', ym } | { t:'year', y } | { t:'all' }
  function inRange(date, g) {
    if (!g || g.t === 'all') return true;
    if (g.t === 'span') return date >= g.from && date <= g.to;
    return g.t === 'year' ? date.slice(0, 4) === g.y : date.slice(0, 7) === g.ym;
  }
  // 农历：手机自带的换算有几年是错的（2027 年春节会差一天），所以自己带一张 2015–2050 年的表。
  // 每个数：第 5–16 位是正月到腊月的大小月（1 = 30 天），低 4 位是闰几月，第 18 位是闰月的大小
  var LUNAR = '10sg 2e8w 866e 2c00 27j4 1v44 xq8 1vog 1wle 1740 1aqu 195s 13s0 142t 282o xts ybn 204g 2ouj 1zk0 1yg0 7wpy 1t28 ti8 h9h zvk 205c 2ede 2ds0 2kkn 2b34 1tb4 7fdx ts0 102o 6tdv'.split(' ').map(function (x) { return parseInt(x, 36); });
  function lunar(date) {
    var n = daysBetween('2015-02-19', date); if (n < 0) return null;
    for (var i = 0; i < LUNAR.length; i++) for (var v = LUNAR[i], lp = v & 15, m = 1; m <= 12; m++) {
      var len = v >> (m + 4) & 1 ? 30 : 29; if (n < len) return { y: 2015 + i, m: m, d: n + 1, last: n + 1 === len && m === 12 }; n -= len;
      if (m === lp) { len = v >> 18 & 1 ? 30 : 29; if (n < len) return { y: 2015 + i, m: m, d: n + 1, leap: true }; n -= len; }
    }
    return null;
  }
  var FEST = { '1-1': '春节', '1-15': '元宵', '5-5': '端午', '7-7': '七夕', '8-15': '中秋', '9-9': '重阳', '12-8': '腊八' }, SUN = { '01-01': '元旦', '05-01': '劳动节', '10-01': '国庆' };
  /** 日历格子里的小字：过节写节日，初一写月份，别的写日子 */
  function lunarName(date) {
    var l = lunar(date); if (SUN[date.slice(5)]) return SUN[date.slice(5)]; if (!l) return '';
    if (!l.leap && FEST[l.m + '-' + l.d]) return FEST[l.m + '-' + l.d]; if (l.last) return '除夕';
    if (l.d === 1) return (l.leap ? '闰' : '') + '正二三四五六七八九十冬腊'.charAt(l.m - 1) + '月';
    return l.d === 10 ? '初十' : l.d === 20 ? '二十' : l.d === 30 ? '三十' : '初十廿'.charAt(Math.floor(l.d / 10)) + '一二三四五六七八九'.charAt(l.d % 10 - 1);
  }
  function rangeName(g, today) {
    if (g.t === 'all') return '全部';
    if (g.t === 'year') return g.y + ' 年';
    if (g.t === 'span') { var s = function (d, y) { return (y ? d.slice(0, 4) + '.' : '') + Number(d.slice(5, 7)) + '.' + Number(d.slice(8)); }, far = g.from.slice(0, 4) !== g.to.slice(0, 4) || g.to.slice(0, 4) !== today.slice(0, 4); return s(g.from, far) + ' – ' + s(g.to, g.from.slice(0, 4) !== g.to.slice(0, 4)); }
    return (g.ym.slice(0, 4) === today.slice(0, 4) ? '' : g.ym.slice(0, 4) + ' 年 ') + Number(g.ym.slice(5)) + ' 月';
  }
  /** 这一段过了几天（算日均用）：没过完的只算到今天；「全部」从第一笔算起 */
  function rangeDays(g, today, first) {
    if (g.t === 'month') return g.ym === today.slice(0, 7) ? Number(today.slice(8)) : g.ym > today.slice(0, 7) ? 0 : monthDays(g.ym);
    if (g.t === 'span') return g.from > today ? 0 : daysBetween(g.from, g.to > today ? today : g.to) + 1;
    var from = g.t === 'year' ? g.y + '-01-01' : (first || today), to = g.t === 'year' && g.y < today.slice(0, 4) ? g.y + '-12-31' : today;
    if (first && first > from) from = first;
    return from > to ? 0 : daysBetween(from, to) + 1;
  }

  // ---------- 金额 ----------
  function fmt(fen) {
    var n = Math.abs(Math.round(fen || 0)), s = Math.floor(n / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return s + (n % 100 ? '.' + pad(n % 100) : '');
  }
  function yuan(fen) { return (fen < 0 ? '-' : '') + '¥' + fmt(fen); }
  function toFen(v) {
    var s = String(v === undefined || v === null ? '' : v).replace(/[,，\s¥￥元块]/g, '');
    return /^[+-]?\d+(\.\d+)?$/.test(s) ? Math.round(Number(s) * 100) : NaN;
  }
  /** 键盘上的「12+5.5-3」→ 分。不是完整的算式返回 NaN */
  function evalAmount(expr) {
    var s = String(expr || '').replace(/[+\-.]+$/, '');
    if (!/^\d+(\.\d{1,2})?([+\-]\d+(\.\d{1,2})?)*$/.test(s)) return NaN;
    return s.match(/[+\-]?[\d.]+/g).reduce(function (a, x) { return a + Math.round(Number(x) * 100); }, 0);
  }
  /** 键盘按一下：一个数最多 8 位整数、2 位小数 */
  function pressKey(e, k) {
    var cur = e.split(/[+\-]/).pop();
    if (/^\d$/.test(k)) {
      if (/\.\d\d$/.test(cur) || (cur.indexOf('.') < 0 && cur.length >= 8)) return e;
      return (cur === '0' ? e.slice(0, -1) : e) + k;
    }
    if (k === '.') return cur.indexOf('.') >= 0 ? e : e + (cur === '' ? '0.' : '.');
    if (k === '+' || k === '-') return e === '' ? e : e.replace(/[+\-.]$/, '') + k;
    return k === 'del' ? e.slice(0, -1) : e;
  }

  // ---------- 汇总 ----------
  function live(r) { return r && !r.deleted; }
  function isCap(r) { return !!CAP[r.cat]; }
  function pick(records, bookId, g) {
    return records.filter(function (r) { return live(r) && r.book === bookId && inRange(r.date, g); });
  }
  function byDateDesc(a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (b.ts || 0) - (a.ts || 0); }
  /** 一堆记录 → 收、支、净额、按天、按月、按分类、按人。本金（投的、分的）单独算，不混进收支 */
  function summary(list) {
    var S = { n: 0, inFen: 0, outFen: 0, putFen: 0, shareFen: 0, days: {}, months: {}, cats: { in: {}, out: {} }, who: {}, first: null, last: null };
    list.forEach(function (r) {
      S.n++;
      if (!S.first || r.date < S.first) S.first = r.date;
      if (!S.last || r.date > S.last) S.last = r.date;
      if (isCap(r)) { if (r.cat === 'put') S.putFen += r.amountFen; else S.shareFen += r.amountFen; return; }
      var d = S.days[r.date] || (S.days[r.date] = { in: 0, out: 0 }), m = S.months[r.date.slice(0, 7)] || (S.months[r.date.slice(0, 7)] = { in: 0, out: 0 });
      d[r.dir] += r.amountFen; m[r.dir] += r.amountFen;
      if (r.dir === 'in') S.inFen += r.amountFen; else S.outFen += r.amountFen;
      var c = S.cats[r.dir][r.cat] || (S.cats[r.dir][r.cat] = { fen: 0, n: 0 });
      c.fen += r.amountFen; c.n++;
      var w = String(r.who || '').trim();
      if (w) {
        var p = S.who[w] || (S.who[w] = { who: w, in: 0, out: 0, n: 0, last: '' });
        p[r.dir] += r.amountFen; p.n++; if (r.date > p.last) p.last = r.date;
      }
    });
    S.net = S.inFen - S.outFen;
    return S;
  }
  function rank(map, total) {
    return Object.keys(map).map(function (k) { return { id: k, fen: map[k].fen, n: map[k].n, share: total ? map[k].fen / total : 0 }; })
      .sort(function (a, b) { return b.fen - a.fen || b.n - a.n; });
  }
  /** 礼金：每个人来往多少。net > 0 = TA 送得多（我还欠着人情） */
  function people(list) {
    var w = summary(list).who;
    return Object.keys(w).map(function (k) { var p = w[k]; p.net = p.in - p.out; return p; }).sort(function (a, b) { return a.last < b.last ? 1 : a.last > b.last ? -1 : b.n - a.n; });
  }
  /** 投资：每个产品赚了还是亏了。没写产品名的按分类合在一起 */
  function products(list, catName) {
    var m = {};
    list.forEach(function (r) {
      var k = String(r.who || '').trim() || catName(r.cat), p = m[k] || (m[k] = { name: k, cat: r.cat, fen: 0, n: 0 });
      p.fen += r.dir === 'in' ? r.amountFen : -r.amountFen; p.n++;
    });
    return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return b.fen - a.fen; });
  }
  /** 借还：fen > 0 = TA 欠我，< 0 = 我欠 TA，0 = 两清。base / back：上次两清以后一共借了多少、还了多少（base − back = |fen|） */
  function loans(list) {
    var m = {}, SIGN = { lend: 1, collect: -1, borrow: -1, repay: 1 };
    list.slice().sort(function (a, b) { return -byDateDesc(a, b); }).forEach(function (r) {
      var k = String(r.who || '').trim() || '没写名字', p = m[k] || (m[k] = { who: k, fen: 0, n: 0, last: '', since: '', base: 0, back: 0 }), d = (SIGN[r.cat] || 0) * r.amountFen, was = p.fen;
      p.fen += d; p.n++; if (r.date > p.last) p.last = r.date;
      if (!p.fen) { p.base = p.back = 0; p.since = ''; }
      else if (!was || was > 0 !== p.fen > 0) { p.base = Math.abs(p.fen); p.back = 0; p.since = r.date; }   // since：这一轮从哪天欠起
      else if (d > 0 === p.fen > 0) p.base += Math.abs(d); else p.back += Math.abs(d);
    });
    var all = Object.keys(m).map(function (k) { return m[k]; }), big = function (a, b) { return Math.abs(b.fen) - Math.abs(a.fen); };
    var owed = all.filter(function (p) { return p.fen > 0; }).sort(big), owe = all.filter(function (p) { return p.fen < 0; }).sort(big);
    var sum = function (l) { return l.reduce(function (a, p) { return a + Math.abs(p.fen); }, 0); };
    return { owed: owed, owe: owe, clear: all.filter(function (p) { return !p.fen; }), owedFen: sum(owed), oweFen: sum(owe) };
  }
  /** 走势图的柱子：看一个月按天，看一年按月，看全部的话两年以内按月、再久按年 */
  function trend(S, g, today) {
    var out = [], k;
    if (g.t === 'month') {
      for (var i = 1, n = monthDays(g.ym); i <= n; i++) { k = g.ym + '-' + pad(i); out.push({ k: k, label: String(i), d: S.days[k] }); }
    } else if (g.t === 'year') {
      for (var j = 1; j <= 12; j++) { k = g.y + '-' + pad(j); out.push({ k: k, label: j + '月', d: S.months[k] }); }
    } else if (g.t === 'span' && daysBetween(g.from, g.to) < 62) {
      for (k = g.from; k <= g.to; k = addDays(k, 1)) out.push({ k: k, label: k === g.from || k.slice(8) === '01' ? Number(k.slice(5, 7)) + '.' + Number(k.slice(8)) : String(Number(k.slice(8))), d: S.days[k] });
    } else if (S.first) {
      var a = S.first.slice(0, 7), b = (S.last > today ? S.last : today).slice(0, 7), ms = [];
      for (k = a; k <= b && ms.length < 600; k = shiftMonth(k, 1)) ms.push(k);
      if (ms.length < 6) for (k = shiftMonth(a, -1); ms.length < 6; k = shiftMonth(k, -1)) ms.unshift(k);
      if (ms.length <= 24) ms.forEach(function (m) { out.push({ k: m, label: Number(m.slice(5)) === 1 || m === ms[0] ? m.slice(2, 4) + '年' + Number(m.slice(5)) + '月' : Number(m.slice(5)) + '月', d: S.months[m] }); });
      else {
        var ys = {};
        ms.forEach(function (m) { var y = ys[m.slice(0, 4)] || (ys[m.slice(0, 4)] = { in: 0, out: 0 }), d = S.months[m]; if (d) { y.in += d.in; y.out += d.out; } });
        Object.keys(ys).sort().forEach(function (y) { out.push({ k: y, label: y, d: ys[y] }); });
      }
    }
    return out.map(function (x) { var d = x.d || { in: 0, out: 0 }; return { k: x.k, label: x.label, in: d.in, out: d.out, net: d.in - d.out }; });
  }
  /** 找：分类名、备注、人名、金额里有这几个字的 */
  function search(list, q, catName) {
    q = String(q || '').trim().toLowerCase();
    if (!q) return [];
    return list.filter(function (r) {
      return [catName(r), r.sub, r.note, r.who, r.date, (r.amountFen / 100).toFixed(2), fmt(r.amountFen)].join(' ').toLowerCase().indexOf(q) >= 0;
    });
  }
  /** 很可能是同一笔：同一本、同一天、同方向、同金额（两边都写了人名但不一样的不算） */
  function sameOf(records, x) {
    return records.filter(function (r) {
      return live(r) && r.book === x.book && r.date === x.date && r.dir === x.dir && r.amountFen === x.amountFen && !(r.who && x.who && r.who !== x.who);
    })[0] || null;
  }

  // ---------- 导出成表格（Excel、WPS 都能打开） ----------
  function csv(rows) {
    return '\ufeff' + rows.map(function (r) {
      return r.map(function (v) {
        v = String(v === undefined || v === null ? '' : v);
        if (/^[=+\-@\t]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v)) v = "'" + v;   // 别让表格软件把备注当公式算
        return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
      }).join(',');
    }).join('\r\n') + '\r\n';
  }

  // ---------- 小砚嘴里那句话（看账说话，不联网） ----------
  // 小砚在首页说的话。{n} 是数。手机里给它设过人设的，同名的那句换成人设里的（o.says）
  var SAY = {
    empty: '……先记一笔，我看着呢', none: '今天一笔都没记，别装没看见', morning: '早。今天还没花钱，不错', late: '都几点了，还不睡', over: '花得比赚得多。我没说什么',
    more: '已经比上个月花得多了，嗯', less: '比前一个月省。……还行吧', eat: '吃了 {n} 顿，倒是没亏待自己', lose: '麻将净输 {n}，手气不怎么样嘛', win: '麻将净赢 {n}。行吧，算你厉害',
    shop: '买了 {n} 回东西。都用上了吗', busy: '今天记了 {n} 笔，还挺认真', left: '剩了一大半。勉强夸你一句', idle: ['继续，我看着呢', '我在，随时记']
  };
  function quip(o) {
    var out = [], h = o.hour, W = function (id) { return (o.cats[id] || { n: 0, fen: 0 }); };
    function say(k, n) { [].concat(o.says && o.says[k] || SAY[k]).forEach(function (t) { out.push(String(t).replace('{n}', n === undefined ? '' : n)); }); }
    if (!o.total) say('empty'); else {
      if (o.isNow && !o.todayN && h >= 20) say('none');
      if (o.isNow && !o.todayN && h < 11 && h >= 5) say('morning');
      if (o.isNow && h >= 0 && h < 5) say('late');
      if (o.inFen && o.outFen > o.inFen) say('over');
      if (o.prevOut && o.isNow && o.outFen > o.prevOut) say('more');
      if (o.prevOut && !o.isNow && o.outFen < o.prevOut * 0.85) say('less');
      if (W('food').n + W('snack').n >= 30) say('eat', W('food').n + W('snack').n);
      var mj = ((o.catsIn || {}).mahjong || { fen: 0 }).fen - W('mahjong').fen;   // 麻将要输赢相抵再说话，只看输的会冤枉人
      if (mj <= -20000) say('lose', yuan(-mj)); else if (mj >= 20000) say('win', yuan(mj));
      if (W('shop').n >= 8) say('shop', W('shop').n);
      if (o.todayN >= 5) say('busy', o.todayN);
      if (o.inFen && o.outFen && o.outFen < o.inFen * 0.5) say('left');
      if (!out.length || o.says && o.says.idle) say('idle');
    }
    return out[(o.seed || 0) % out.length];
  }

  var Core = {
    KINDS: KINDS, KIND_ORDER: KIND_ORDER, CATS: CATS, FIRST_BOOKS: FIRST_BOOKS,
    pad: pad, ymd: ymd, isDate: isDate, addDays: addDays, shiftMonth: shiftMonth, monthDays: monthDays, weekday: weekday, daysBetween: daysBetween,
    inRange: inRange, lunar: lunar, lunarName: lunarName, rangeName: rangeName, rangeDays: rangeDays, fmt: fmt, yuan: yuan, toFen: toFen, evalAmount: evalAmount, pressKey: pressKey,
    isCap: isCap, pick: pick, byDateDesc: byDateDesc, summary: summary, rank: rank, people: people, products: products, loans: loans, trend: trend,
    SUBS: SUBS, bySub: bySub, search: search, sameOf: sameOf, csv: csv, quip: quip
  };
  root.Core = Core;
  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
})(typeof window !== 'undefined' ? window : globalThis);
