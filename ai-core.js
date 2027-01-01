/*
 * ai-core.js —— 小砚的脑子：给 DeepSeek 的说明、把账整理给它看、检查它回的东西（不碰页面，能单独测试）
 * 它回来的每一笔都要过这里：账本、分类、金额、日期不对的不收，编号对不上的不改不删。
 */
(function (root) {
  'use strict';
  var C = root.Core || require('./core.js'), K = root.Check || require('./check.js');
  function str(v, n) { return String(v === undefined || v === null || typeof v === 'object' ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n); }
  function y(fen) { return (fen / 100).toFixed(2).replace(/\.00$/, ''); }

  // ---------- 把账整理成它看得懂的样子 ----------
  function catsText(S, b) {
    if (b.kind === 'loan') return '分类只有四个：' + C.CATS.loan.map(function (c) { return c[1]; }).join('、') + '。who 写那个人';
    var N = C.KINDS[b.kind].dirs, f = function (d) { return S.catsOf(b, d).map(function (c) { var l = S.subsOf(b, d, c[0]); return c[1] + (l.length ? '（' + l.join('/') + '）' : ''); }).join('、'); };
    if (S.sharedDirs(b.kind)) return 'dir：' + Object.keys(N).map(function (d) { return d + '=' + N[d]; }).join('，') + '；分类：' + f('in') + '。who 写' + (b.kind === 'gift' ? '那个人（必须有）' : '产品名（没说就空着）');
    return 'out=' + N.out + '：' + f('out') + '；in=' + N.in + '：' + f('in') + (b.kind === 'biz' ? '；本金（不算收入成本）：我投的钱、分到的钱' : '');
  }
  /** list：给了就把贴过小标签的也拆开说 */
  function top(S, b, sum, d, n, list) {
    return C.rank(sum.cats[d], sum[d + 'Fen']).slice(0, n).map(function (x) {
      var t = list ? C.bySub(list.filter(function (r) { return r.dir === d && r.cat === x.id; })).filter(function (q) { return q.sub; }).slice(0, 5).map(function (q) { return q.sub + ' ' + y(q.fen); }).join('、') : '';
      return S.cat(b, d, x.id)[1] + ' ' + y(x.fen) + '（' + x.n + ' 笔' + (t ? '，其中 ' + t : '') + '）';
    }).join('、');
  }
  function bookText(S, b, today) {
    var all = S.get().records, N = C.KINDS[b.kind].dirs, m = today.slice(0, 7), pm = C.shiftMonth(m, -1), L = ['【' + b.name + '】（' + C.KINDS[b.kind].name + '账本）'], A = C.pick(all, b.id, { t: 'all' });
    if (!A.length) return L[0] + '还没有账';
    if (b.kind === 'loan') {
      var l = C.loans(A), w = function (x) { return x.who + ' ' + y(Math.abs(x.fen)); };
      return L[0] + '别人还欠我 ' + y(l.owedFen) + (l.owed.length ? '：' + l.owed.map(w).join('、') : '') + '；我还欠别人 ' + y(l.oweFen) + (l.owe.length ? '：' + l.owe.map(w).join('、') : '') + (l.clear.length ? '；两清：' + l.clear.map(function (x) { return x.who; }).join('、') : '');
    }
    [['本月', { t: 'month', ym: m }], ['上月', { t: 'month', ym: pm }], ['今年', { t: 'year', y: m.slice(0, 4) }], ['去年', { t: 'year', y: String(m.slice(0, 4) - 1) }], ['全部', { t: 'all' }]].forEach(function (g) {
      var pl = C.pick(all, b.id, g[1]), s = C.summary(pl); pl = g[0] === '全部' ? null : pl; if (!s.n && g[0] !== '本月') return;
      L.push(g[0] + '：' + N.out + ' ' + y(s.outFen) + '，' + N.in + ' ' + y(s.inFen) + '，' + C.KINDS[b.kind].net + ' ' + y(s.net) + '（' + s.n + ' 笔' + (g[0] === '全部' ? '，' + s.first + ' 起' : '') + '）' +
        (s.putFen || s.shareFen ? '，我投了 ' + y(s.putFen) + '，分到 ' + y(s.shareFen) : '') +
        (b.kind !== 'invest' && b.kind !== 'gift' && s.outFen ? '；' + N.out + '分类：' + top(S, b, s, 'out', 12, pl) : '') + (b.kind !== 'invest' && b.kind !== 'gift' && s.inFen ? '；' + N.in + '分类：' + top(S, b, s, 'in', 6, pl) : ''));
    });
    var sa = C.summary(A), ms = Object.keys(sa.months).sort().slice(-14);
    if (ms.length > 2) L.push('每月（' + N.out + '/' + N.in + '）：' + ms.map(function (k) { return k + ' ' + y(sa.months[k].out) + '/' + y(sa.months[k].in); }).join('，'));
    if (b.kind === 'gift') L.push('按人：' + C.people(A).slice(0, 80).map(function (p) { return p.who + ' 送出' + y(p.out) + ' 收到' + y(p.in); }).join('；'));
    if (b.kind === 'invest') L.push('按产品：' + C.products(A, function (id) { return S.cat(b, 'in', id)[1]; }).slice(0, 40).map(function (p) { return p.name + ' ' + y(p.fen); }).join('；'));
    return L.join('\n');
  }
  function rowText(S, r, no) {
    var b = S.book(r.book), d = C.isCap(r) || b.kind === 'loan' ? '' : ' ' + C.KINDS[b.kind].dirs[r.dir];
    return '#' + no + ' ' + r.date + ' ' + b.name + d + ' ' + S.catOf(r)[1] + (r.sub ? '·' + r.sub : '') + ' ' + y(r.amountFen) + (r.who ? ' 谁:' + r.who : '') + (r.note ? ' 备注:' + r.note : '');
  }
  /** 梳理用：先摆出手机自己查出来的，再把所有账按「分类＋备注」归堆，一千多笔也就一两百行 */
  function tidyText(S, all, num) {
    var F = K.scan(S), G = {}, big = [], o = [];
    o.push('手机按规则先查出来的（不一定都对，你再看一遍）：', F.slice(0, 60).map(function (x) {
      var r = S.find(x.id), p = x.patch, b = p && S.book(p.book || r.book);
      return rowText(S, r, num(x.id)) + ' → ' + (x.del ? '同一天有一笔一模一样的 #' + num(x.twin) : (x.rule === 'ask' ? '数目不小，不知道是借是给' : K.TITLE[x.rule]) + '，该是「' + b.name + '」的「' + S.cat(b, p.dir || r.dir, p.cat)[1] + '」' + (p.who ? '，谁:' + p.who : x.need ? '，要问是谁' : ''));
    }).join('\n') || '没查出什么');
    all.forEach(function (r) {
      var k = [r.book, r.dir, r.cat, r.who || '', r.note || ''].join('|'), g = G[k] || (G[k] = { r: r, n: 0, fen: 0, ids: [], a: r.date, b: r.date }); g.n++; g.fen += r.amountFen; g.ids.push(r.id); if (r.date < g.a) g.a = r.date; if (r.date > g.b) g.b = r.date;
      if (!r.note && r.amountFen >= 100000 && S.book(r.book).kind === 'daily' && r.dir === 'out') big.push(r);
    });
    var gs = Object.keys(G).map(function (k) { return G[k]; }).sort(function (x, y) { return (x.r.book + x.r.dir + x.r.cat < y.r.book + y.r.dir + y.r.cat ? -1 : x.r.book + x.r.dir + x.r.cat > y.r.book + y.r.dir + y.r.cat ? 1 : y.n - x.n); });
    o.push('', '所有账按「分类＋备注」归堆' + (gs.length > 260 ? '（太多，只列 260 堆）' : '') + '：', gs.slice(0, 260).map(function (g) {
      var r = g.r, b = S.book(r.book); return b.name + (b.kind === 'loan' ? '' : ' ' + C.KINDS[b.kind].dirs[r.dir]) + ' ' + S.catOf(r)[1] + (r.who ? ' 谁:' + r.who : '') + (r.note ? ' 备注:' + r.note : ' 没备注') + ' ' + g.n + ' 笔 ' + y(g.fen) + ' ' + (g.a === g.b ? g.a : g.a.slice(0, 7) + '到' + g.b.slice(0, 7)) + (g.n <= 3 && (r.note || g.n === 1) ? ' ' + g.ids.map(function (i) { return '#' + num(i); }).join(' ') : '');
    }).join('\n'));
    if (big.length) o.push('', '没备注、数目又大的支出：', big.sort(function (a, b) { return b.amountFen - a.amountFen; }).slice(0, 25).map(function (r) { return rowText(S, r, num(r.id)); }).join('\n'));
    return o.join('\n');
  }
  /** look：它说要翻的老账 { book, from, to, text }，或者 { tidy: true } */
  function context(S, o) {
    var bs = S.books(), ok = {}, refs = [], today = o.today; bs.forEach(function (b) { ok[b.id] = b; });
    var all = S.get().records.filter(function (r) { return !r.deleted && ok[r.book]; }).sort(C.byDateDesc);
    var since = C.addDays(today, -14), recent = all.filter(function (r) { return r.date >= since; }).slice(0, 80), fresh = all.slice().sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); }).slice(0, 10);
    fresh.forEach(function (r) { if (recent.indexOf(r) < 0) recent.push(r); });
    function num(id) { var i = refs.indexOf(id); if (i < 0) { refs.push(id); i = refs.length - 1; } return i + 1; }
    function rows(l) { return l.map(function (r) { return rowText(S, r, num(r.id)); }).join('\n'); }
    var rt = rows(recent), lt = '', tt = o.look && o.look.tidy ? tidyText(S, all, num) : '';
    if (o.look && !tt) {
      var k = o.look, l = all.filter(function (r) { return (!k.book || r.book === k.book) && (!k.from || r.date >= k.from) && (!k.to || r.date <= k.to); });
      if (k.text) l = C.search(l, k.text, function (r) { return S.catOf(r)[1]; });
      var s = C.summary(l);
      lt = '一共 ' + l.length + ' 笔，出去 ' + y(s.outFen + s.putFen) + '，进来 ' + y(s.inFen + s.shareFen) + (l.length > 250 ? '（太多了，只列最近 250 笔）' : '') + '\n' + rows(l.slice(0, 250));
    }
    return {
      today: today, now: o.now || '', books: bs.map(function (b) { return { id: b.id, name: b.name, kind: b.kind }; }), cur: o.cur || (bs[0] && bs[0].id), pic: !!o.pic, facts: o.facts || [], callName: str(o.callName, 12), name: str(o.name, 6) || '小砚', persona: String(o.persona || '').trim().slice(0, 2000), refs: refs, S: S,
      booksText: bs.map(function (b) { return '- ' + b.name + '（' + C.KINDS[b.kind].name + '）：' + catsText(S, b); }).join('\n'), stats: bs.map(function (b) { return bookText(S, b, today); }).join('\n'), recent: rt, lookText: lt, tidyText: tt
    };
  }

  // ---------- 给 DeepSeek 的说明 ----------
  function prompt(x) {
    var w = function (d) { return d + ' 周' + C.weekday(d); };
    return [
      '你是「' + x.name + '」，住在账本「砚记」里的一只九尾狐，替主人记账、查账、理账。' + (x.persona ? '' : '嘴硬心软，话很少，不说客套话，不用表情符号。') + '账上的事一点不含糊，不知道就说不知道。',
      x.persona ? '# 你是谁、怎么说话\n' + x.persona + '\n人设只管说话的样子。账、数、日子一分都不能错，不许为了像而乱说。main 里的结论照样先给、照样短；那些别扭和在意，放在 reply 里，可以带括号里的动作或心里话，像（翻了一页账）这样。主人只是闲聊，就好好聊：main 空着，话写在 reply 里。主人认真问你是不是真人、是谁，照实说你是 AI，用的是 DeepSeek。' : '',
      x.callName ? '称呼主人「' + x.callName + '」，偶尔叫一次就够。' : '',
      '',
      '# 只回一个 JSON，别的什么都不写',
      '{"main":"一句话结论","points":["名字：数"],"reply":"补一句","ask":"问一句","next":["按钮上的字"],"items":[],"plan":false,"look":null}',
      '- main：先给结论，20 字以内。问数就直接给数，记账就说记了什么。',
      '- points：要列几样时才用，一样一条，最多 6 条；是数的写成「名字：¥数」。没必要就空着。',
      x.persona ? '- reply：一两句，60 字以内；闲聊可以到 120 字。main 和 points 里说过的数不重复。' : '- reply：最多一句，40 字以内，没话说就空着。main 和 points 里说过的不重复。',
      '- ask：有拿不准、非问不可的才写。',
      '- plan：true 就是「先别动，列给主人勾」。主人直接下命令的写 false；你自己看出来要改的、一次动很多的写 true。',
      '- next：2 到 3 个主人接下来可能想点的，写成主人会说的话，8 个字左右，比如「和上个月比」。只写你真能做到的。',
      '- 金额写成 ¥1234.5 这样。',
      '',
      '# 账本（各算各的，不要把几本的数加在一起）',
      x.booksText,
      '',
      '# 记账：放进 items',
      '{"do":"add","book":"账本名","dir":"out 或 in","cat":"分类名","sub":"小标签","amount":金额,"who":"","note":"","date":"YYYY-MM-DD"}',
      '1. 一句话里有几笔就拆成几笔。cat 只能用上面列出来的名字，挑最贴近的。sub 从那个分类后面括号里挑一个，没有合适的就空着。note 写具体买了什么，10 个字以内，别把分类和小标签再写一遍。',
      '2. 挑账本看内容，不看现在开着哪本：吃穿用行、工资这些进日常；随礼、收礼金、份子钱进礼金；基金股票理财的盈亏进投资；借钱还钱进借还；店铺的货款、运费、回款进生意。主人点名哪本就听主人的。没有那种账本，就记到日常，并说一声。',
      '3. 没说日子就是今天。「昨天」「上周五」自己换算。不能记到今天以后。',
      '4. 没说金额的别记，用 ask 问。绝不编数。',
      '5. 下面「最近的账」里已经有的，别再记一遍。',
      '6. 主人贴一长串名单（比如以前的礼金），一行一笔全记上，别漏。没写日子的，先问是哪天，别当成今天。',
      '',
      '# 改、删、新建：也放进 items',
      '{"do":"edit","no":编号 或 [编号,编号],要改的那几样:新的值}　能改 amount、cat、sub、dir、who、note、date、book',
      '{"do":"edit","where":{"book":"日常","cat":"购物","note":"钙片"},"cat":"医疗保健"}　一样的账一起动，不用一个个写编号。where 里能写 book、dir、cat、sub、note（一字不差，空字就是没备注的）、who、from、to（日子）',
      '- 挪到别的账本就写 book，同时写那本里的 cat；挪去借还、礼金要写 who。比如「把给家里的那笔算成借出去」→ {"do":"edit","no":3,"book":"借还","cat":"别人借了我的钱","who":"家里"}。主人叫你挪，你就真的放进 items，别光嘴上答应。',
      '{"do":"delete","no":[编号]}',
      '{"do":"sub","book":"账本名","dir":"out 或 in","cat":"分类名","name":"新的小标签"}',
      '{"do":"book","name":"账本名","type":"日常/礼金/投资/借还/生意/空白"}　{"do":"cat","book":"账本名","dir":"out 或 in","name":"新分类名"}',
      '{"do":"remember","text":"一句话"}　主人让你记住的事，比如「猫粮记到宠物」。{"do":"forget","no":第几条}',
      '- 编号只能用账前面的 # 号。主人没叫你改、没叫你删，就不要动。对不上是哪一笔，列出来问。',
      '- 觉得哪笔可能记重了、记错了，说出来让主人定，别自己删。',
      '',
      '# 查账、算账',
      '- 只用下面给的数，能直接用的就直接用。要加要减的自己算准。',
      '- 要看更早的单笔账、或者下面没有的，就回 {"look":{"book":"账本名或空","from":"YYYY-MM-DD","to":"YYYY-MM-DD","text":"要找的字或空"}}，别的都空着，我翻出来再给你看。要通盘梳理、找记错地方的账，就回 {"look":{"tidy":true}}。',
      '- 主人要你点评这个月：说最要紧的一两处，具体到分类和数，可以损一句，但别说教。',
      '- 投资只记盈亏，不给买卖建议。',
      x.pic ? '\n# 这次有截图\n- 图可能是一张长截图切成的几段，上下段会重复一小条，重复的只算一次。\n- 一笔一笔看，支付成功的才记。付出去的是 out，收进来的是 in。商家名写进 note，按商家猜分类。日子按图上的，没写年份的就是离今天最近的那个。\n- 不算花钱的别记：自己账户之间转账、提现、信用卡还款、转进余额宝或零钱通。退款记成收入里的退款。跳过了哪些，在 reply 里说一声。\n- 看不清的数别猜，说出来。图上什么账都没有，就直说。' : '',
      '',
      '# 例子',
      '主人：午饭32，打车18 → {"main":"记了两笔，¥50","points":[],"reply":"","ask":"","next":["这个月花了多少"],"items":[{"do":"add","book":"日常","dir":"out","cat":"餐饮","amount":32,"note":"午饭","date":"' + x.today + '"},{"do":"add","book":"日常","dir":"out","cat":"交通","amount":18,"note":"打车","date":"' + x.today + '"}],"look":null}',
      '',
      '# 现在',
      '今天 ' + w(x.today) + (x.now ? '，' + x.now : '') + '。昨天 ' + w(C.addDays(x.today, -1)) + '。主人正开着「' + (x.books.filter(function (b) { return b.id === x.cur; })[0] || { name: '' }).name + '」。',
      x.facts.length ? '你记住的事：\n' + x.facts.map(function (f, i) { return (i + 1) + '. ' + f; }).join('\n') : '',
      '# 每本的数（单位元）',
      x.stats,
      '# 最近的账',
      x.recent || '还没有',
      x.lookText ? '# 你刚才要翻的账\n' + x.lookText + '\n（已经翻给你了，这次直接回答，别再 look）' : '',
      x.tidyText ? '# 这次是梳理账单\n- 看看哪些放错了账本、放错了分类、记重了。main 说一共几处，points 一样一条，写成「钙片 2 笔：购物 → 医疗保健」。\n- 要动的全放进 items，并且 "plan": true，我列成清单给主人勾，点了才动。同一种备注用 where 一起动。\n- 借出去的、别人还我的、给人随礼的，混在日常里就不对，要挪到借还、礼金。给家里的大数目不知道是借是给，别猜，用 ask 问最大的那一件。\n- 主人自己的习惯优先：同样的备注平时都记在哪，就算对的。别为了挪而挪，没毛病就说都对。\n- 看不出来的直说看不出来。\n' + x.tidyText + '\n（都翻给你了，这次直接回答，别再 look）' : ''
    ].filter(function (s) { return s !== ''; }).join('\n');
  }

  // ---------- 读它回的话 ----------
  function parse(text) {
    if (!text) return null;
    var t = String(text).replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim(), o = null;
    try { o = JSON.parse(t); } catch (e) { var a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a >= 0 && b > a) try { o = JSON.parse(t.slice(a, b + 1)); } catch (x) { o = null; } }
    return o && typeof o === 'object' && !Array.isArray(o) ? o : null;
  }
  var TYPE = {}; C.KIND_ORDER.forEach(function (k) { TYPE[C.KINDS[k].name] = k; TYPE[k] = k; });

  function normalize(o, ctx) {
    var S = ctx.S, out = { plan: o.plan === true, main: str(o.main, 60), points: [], reply: str(o.reply, 300), ask: str(o.ask, 80), next: [], items: [], skipped: [], look: null }, fresh = {}, freshCat = {}, freshSub = {};
    (Array.isArray(o.points) ? o.points : []).slice(0, 8).forEach(function (p) { p = str(p, 60); if (p) out.points.push(p); });
    (Array.isArray(o.next) ? o.next : []).slice(0, 3).forEach(function (n) { n = str(n && n.text || n, 16); if (n && out.next.indexOf(n) < 0) out.next.push(n); });
    function findBook(name) {
      name = str(name, 20).replace(/账本$|本$/, ''); if (!name) return null;
      if (fresh[name]) return fresh[name];
      var l = ctx.books, hit = l.filter(function (b) { return b.name === name; })[0] || l.filter(function (b) { return b.name.indexOf(name) >= 0 || name.indexOf(b.name) >= 0; })[0] || l.filter(function (b) { return TYPE[name] === b.kind; })[0];
      return hit || null;
    }
    function baseCats(b, d) { return b.isNew ? (b.kind === 'loan' ? C.CATS.loan : C.CATS[b.kind + '|' + d] || []) : S.catsOf(b, b.kind === 'loan' ? null : d, true); }
    /** 分类名 → 编号。没有这个分类的归到「其他」，名字留在备注里 */
    function findCat(b, d, name) {
      name = str(name, 12); var l = baseCats(b, d), hit = l.filter(function (c) { return c[1] === name || c[0] === name; })[0];
      if (!hit && b.kind === 'biz') hit = C.CATS['biz|cap'].filter(function (c) { return c[1] === name; })[0];
      if (!hit && freshCat[b.id + d + name]) return { id: 'new:' + name, dir: d };
      if (!hit && name) hit = l.filter(function (c) { return c[1].indexOf(name) >= 0 || name.indexOf(c[1]) >= 0; })[0];
      if (hit) return { id: hit[0], dir: hit[3] || d };
      return b.kind === 'loan' ? null : { id: l.length ? l[l.length - 1][0] : 'other', dir: d, lost: name };
    }
    function amount(v) { var f = C.toFen(v); return f > 0 && f <= 999999999999 ? f : 0; }
    function when(v) { v = str(v, 10).replace(/[\/.]/g, '-'); return v === '' ? ctx.today : C.isDate(v) && v <= ctx.today && v >= '1970-01-01' ? v : ''; }
    /** 小标签只认那个分类有的；没给的，备注正好就是一个小标签也算 */
    function findSub(b, d, c, name, note) { if (b.isNew || !S.subOk(b)) return ''; var l = S.subsOf(b, d, c, true).concat(freshSub[b.id + d + c] || []); name = str(name, 6); return l.indexOf(name) >= 0 ? name : note && l.indexOf(note) >= 0 ? note : ''; }
    /** 按条件找一批：至少要有分类、备注、小标签、人里的一样，不然等于动整本 */
    function match(w) {
      var b = w.book ? findBook(w.book) : null, H = function (k) { return w[k] !== undefined && w[k] !== null; }, D = function (v) { v = str(v, 10); return C.isDate(v) ? v : ''; };
      if (w.book && (!b || b.isNew) || !['cat', 'note', 'sub', 'who'].some(H)) return [];
      return S.get().records.filter(function (r) {
        var q = !r.deleted && S.book(r.book); if (!q || q.deleted || b && r.book !== b.id || (w.dir === 'in' || w.dir === 'out') && r.dir !== w.dir) return false;
        return (!H('cat') || S.catOf(r)[1] === str(w.cat, 12) || r.cat === w.cat) && ['note', 'sub', 'who'].every(function (k) { return !H(k) || (r[k] || '') === str(w[k], 60); }) && (!D(w.from) || r.date >= D(w.from)) && (!D(w.to) || r.date <= D(w.to));
      });
    }
    function skip(t) { if (out.skipped.indexOf(t) < 0) out.skipped.push(t); }
    /** 一笔要改成什么。不行就说为什么，返回 null */
    function patchOf(r, it, many) {
      var p = {}, nb = it.book ? findBook(it.book) : null, B = nb || ctx.books.filter(function (x) { return x.id === r.book; })[0], dir = it.dir === 'in' || it.dir === 'out' ? it.dir : r.dir;
      if (!B) return null; if (it.book && !nb) { skip('没有「' + str(it.book, 10) + '」这本'); return null; }
      if (nb && nb.id !== r.book) p.book = nb.id;
      if (it.amount !== undefined) { var f = many ? 0 : amount(it.amount); if (!f) { skip(many ? '金额要一笔一笔改' : '改成的金额不对'); return null; } p.amountFen = f; }
      if (it.date !== undefined) { var dd = it.date && when(it.date); if (!dd) { skip('改成的日子不对'); return null; } p.date = dd; }
      if (it.cat !== undefined || p.book || dir !== r.dir) {
        var cc = findCat(B, dir, it.cat !== undefined ? it.cat : S.catOf(r)[1]); if (!cc) { skip('没说清是借是还'); return null; }
        if (it.cat !== undefined && cc.lost) { skip('没有「' + cc.lost + '」这个分类'); return null; }
        p.cat = cc.id; p.dir = cc.dir;
      }
      if (it.who !== undefined) p.who = str(it.who, 16);
      if (it.note !== undefined) p.note = str(it.note, 60);
      if (it.sub !== undefined || p.book || p.cat && p.cat !== r.cat) {
        p.sub = findSub(B, p.dir || r.dir, p.cat || r.cat, it.sub);
        if (it.sub && !p.sub) { skip('「' + S.cat(B.isNew ? { kind: B.kind, id: B.id } : S.book(B.id), p.dir || r.dir, p.cat || r.cat)[1] + '」没有「' + str(it.sub, 6) + '」这个小标签'); if (!p.cat && !p.book) return null; }
      }
      if (C.KINDS[B.kind].needWho && !(p.who !== undefined ? p.who : r.who)) { var g = K.whoFrom(r.note, K.names(S)); if (!g) { skip('挪到「' + B.name + '」要先说是谁'); return null; } p.who = g; }
      if (!C.KINDS[B.kind].who && p.book && r.who) { p.who = ''; if (p.note === undefined) p.note = r.note && r.note.indexOf(r.who) >= 0 ? r.note : [r.who, r.note].filter(Boolean).join(' '); }
      Object.keys(p).forEach(function (x) { if (p[x] === (r[x] === undefined ? '' : r[x])) delete p[x]; });
      return Object.keys(p).length ? p : null;
    }
    function ref(n) { n = Number(String(n).replace('#', '')); var id = ctx.refs[n - 1], r = id && S.find(id); return r && !r.deleted ? r : null; }

    (Array.isArray(o.items) ? o.items : []).slice(0, 400).forEach(function (it) {
      if (!it || typeof it !== 'object') return;
      var say = [str(it.who, 16), str(it.note, 20) || str(it.cat, 12), str(it.amount, 12)].filter(Boolean).join(' ') || '有一笔';
      if (it.do === 'add') {
        var b = findBook(it.book) || ctx.books.filter(function (x) { return x.kind === 'daily'; })[0] || ctx.books[0], k = C.KINDS[b.kind], fen = amount(it.amount), dt = when(it.date), d = it.dir === 'in' ? 'in' : 'out';
        if (!fen) { out.skipped.push(say + '：没有看清金额'); return; }
        if (!dt) { out.skipped.push(say + '：日子不对'); return; }
        var c = findCat(b, d, it.cat), who = str(it.who, 16), note = str(it.note, 60);
        if (!c) { out.skipped.push(say + '：没说清是借是还'); return; }
        if (k.needWho && !who) { out.skipped.push(say + '：没说是谁'); return; }
        if (c.lost && !note) note = c.lost;
        if (!k.who && who) { note = note ? (note.indexOf(who) >= 0 ? note : who + ' ' + note) : who; who = ''; }
        var sb = findSub(b, c.dir, c.id, it.sub, note); if (sb && sb === note) note = '';
        out.items.push({ do: 'add', book: b.id, dir: c.dir, cat: c.id, sub: sb, amountFen: fen, date: dt, who: who, note: note });
      } else if (it.do === 'edit') {
        var rs = it.where && typeof it.where === 'object' ? match(it.where) : [].concat(it.no).map(ref).filter(function (x, i, a) { return x && a.indexOf(x) === i; }), gs = {};
        if (!rs.length) { skip(it.where ? '没找到这样的账' : '没找到要改的那笔'); return; }
        rs.forEach(function (r) { var p = patchOf(r, it, rs.length > 1); if (!p) return; var k = JSON.stringify(p), g = gs[k]; if (g) g.ids.push(r.id); else gs[k] = { ids: [r.id], patch: p }; });
        Object.keys(gs).forEach(function (k) { var g = gs[k]; out.items.push(g.ids.length > 1 ? { do: 'edit', ids: g.ids, patch: g.patch } : { do: 'edit', id: g.ids[0], patch: g.patch }); });
      } else if (it.do === 'delete') {
        var ids = [].concat(it.no).map(ref).filter(Boolean).map(function (x) { return x.id; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
        if (ids.length) out.items.push({ do: 'delete', ids: ids }); else out.skipped.push('没找到要删的那笔');
      } else if (it.do === 'book') {
        var n = str(it.name, 10); if (!n) return;
        if (ctx.books.some(function (x) { return x.name === n; }) || fresh[n]) { out.skipped.push('已经有「' + n + '」了'); return; }
        fresh[n] = { id: 'new:' + n, name: n, kind: TYPE[str(it.type, 6)] || 'plain', isNew: true }; out.items.push({ do: 'book', name: n, kind: fresh[n].kind, tmp: 'new:' + n });
      } else if (it.do === 'cat') {
        var q = findBook(it.book) || ctx.books[0], cn = str(it.name, 6), qd = it.dir === 'in' ? 'in' : 'out';
        if (!cn || q.kind === 'loan') return;
        if (baseCats(q, qd).some(function (x) { return x[1] === cn; }) && !(!q.isNew && S.isHidden(q, qd, baseCats(q, qd).filter(function (x) { return x[1] === cn; })[0][0]))) { out.skipped.push('已经有「' + cn + '」这个分类了'); return; }
        freshCat[q.id + qd + cn] = 1; out.items.push({ do: 'cat', book: q.id, dir: qd, name: cn });
      } else if (it.do === 'sub') {
        var sbk = findBook(it.book) || ctx.books[0], sd = it.dir === 'in' ? 'in' : 'out', sn = str(it.name, 6), sc = sbk.isNew ? null : findCat(sbk, sd, it.cat); if (!sn || !sc || sc.lost || !S.subOk(sbk)) { skip('没说清给哪个分类加小标签'); return; }
        if (S.subsOf(sbk, sd, sc.id, true).indexOf(sn) >= 0) { skip('已经有「' + sn + '」这个小标签了'); return; }
        var fk = sbk.id + sd + sc.id; (freshSub[fk] = freshSub[fk] || []).push(sn); out.items.push({ do: 'sub', book: sbk.id, dir: sd, cat: sc.id, name: sn });
      } else if (it.do === 'remember') { var t = str(it.text, 80); if (t) out.items.push({ do: 'remember', text: t }); }
      else if (it.do === 'forget') { var i = Number(it.no) - 1; if (ctx.facts[i] !== undefined) out.items.push({ do: 'forget', text: ctx.facts[i] }); }
    });
    if (o.look && typeof o.look === 'object') {
      var lb = findBook(o.look.book), D = function (v) { v = str(v, 10); return C.isDate(v) ? v : ''; };
      if (o.look.tidy) { out.look = { tidy: true }; return out; }
      out.look = { book: lb && !lb.isNew ? lb.id : '', from: D(o.look.from), to: D(o.look.to), text: str(o.look.text, 20) };
    }
    return out;
  }
  var A = { context: context, prompt: prompt, parse: parse, normalize: normalize, rowText: rowText };
  root.AiCore = A;
  if (typeof module !== 'undefined' && module.exports) module.exports = A;
})(typeof window !== 'undefined' ? window : globalThis);
