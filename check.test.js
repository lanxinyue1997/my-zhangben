const test = require('node:test'), A = require('node:assert/strict');
const C = require('./core.js'), S = require('./store.js'), K = require('./check.js'), AI = require('./ai-core.js');
const T = '2027-01-01', D = (dir, cat, yuan, note, x) => Object.assign({ book: 'b_daily', dir, cat, amountFen: Math.round(yuan * 100), date: '2026-12-20', note }, x);
function fresh(l) { S.load(); S.importBackup(S.parseBackup(JSON.stringify({ app: 'yanji', version: 1, books: [], records: [] })).data, 'replace'); return S.addMany(l); }
const one = (r, more = []) => { const l = fresh(more.concat([r])); const f = K.scan(S).filter(x => x.id === l[l.length - 1].id); return f[0] ? [f[0].rule, f[0].patch && S.book(f[0].patch.book || 'b_daily').kind, f[0].patch && f[0].patch.cat, f[0].patch && f[0].patch.who || ''] : null; };

test('像借款的：认得方向和人', () => {
  A.deepEqual(one(D('out', 'hongbao', 600, '借老妈')), ['loan', 'loan', 'lend', '老妈']); A.deepEqual(one(D('in', 'transfer', 600, '阿玲还我')), ['loan', 'loan', 'collect', '阿玲']);
  A.deepEqual(one(D('in', 'transfer', 600, '借小王的')), ['loan', 'loan', 'borrow', '小王']); A.deepEqual(one(D('out', 'transfer', 600, '还小王钱')), ['loan', 'loan', 'repay', '小王']); A.deepEqual(one(D('out', 'other', 600, '借出去应急')).slice(0, 3), ['loan', 'loan', 'lend']);
});
test('不像的别乱报：还花呗、信用卡、还是、共享单车', () => {
  for (const n of ['花呗', '还花呗', '还信用卡', '还美团月付', '还是那家面', '还有一杯', '借书证', '充电宝没还']) A.equal(one(D('out', 'other', 50, n)), null, n);
  A.equal(one(D('out', 'other', 3000, '房贷'))[0], 'cat');
  for (const [c, n] of [['food', '早餐'], ['bus', '机票'], ['trip', '机票'], ['shop', '衣服'], ['food', '生日蛋糕'], ['shop', '老妈耳机'], ['hongbao', '老爸话费'], ['service', '电费'], ['med', '钙片']]) A.equal(one(D('out', c, 50, n)), null, n);
  A.equal(one(D('out', 'hongbao', 20000, '')), null); A.equal(one(D('out', 'hongbao', 100, '老爸')), null);
});
test('礼金、投资、生意、分类', () => {
  A.deepEqual(one(D('out', 'social', 800, '小李结婚')), ['gift', 'gift', 'wedding', '小李']); A.deepEqual(one(D('out', 'hongbao', 200, '生日', { sub: '老爸' })), ['gift', 'gift', 'birthday', '老爸']); A.deepEqual(one(D('in', 'other', 120, '基金')), ['invest', 'invest', 'fund', '']);
  A.equal(one(D('out', 'other', 1000, '基金')), null, '买基金不是亏钱'); A.deepEqual(one(D('out', 'shop', 3000, '货款')), ['biz', 'biz', 'goods', '']); A.deepEqual(one(D('out', 'shop', 38, '猫粮')).slice(0, 3), ['cat', 'daily', 'pet']); A.deepEqual(one(D('out', 'transfer', 5000, '家里')), ['ask', 'loan', 'lend', '家里']);
});
test('照平时的习惯：同样的备注都在别处，就这笔不一样', () => {
  const four = [1, 2, 3, 4].map(i => D('out', 'service', 100 + i, '采耳')); A.deepEqual(one(D('out', 'daily', 90, '采耳'), four), ['cat', 'daily', 'service', '']); A.equal(one(D('out', 'daily', 90, '采耳'), four.slice(0, 1)), null);
  const five = [1, 2, 3, 4, 5].map(i => D('out', 'shop', 100 + i, '猫粮')); A.equal(one(D('out', 'shop', 90, '猫粮'), five), null, '一直这么记，就不唠叨'); A.equal(one(D('out', 'hongbao', 90, '借老妈'), five.map(x => ({ ...x, cat: 'hongbao', note: '借老妈' })))[0], 'loan', '借款还是要提');
});
test('记重了：同一天一模一样、50 块以上才提；点过不用的不再提', () => {
  const l = fresh([D('out', 'shop', 99, '杯子'), D('out', 'shop', 99, '杯子'), D('out', 'bus', 3, ''), D('out', 'bus', 3, ''), D('out', 'mahjong', 100, ''), D('out', 'mahjong', 100, '')]), f = K.scan(S); A.equal(f.length, 1); A.equal(f[0].id, l[1].id); A.equal(f[0].twin, l[0].id); S.see(l[1].id); A.equal(K.scan(S).length, 0);
});
test('照建议改完，再查就没有了；退得回去', () => {
  fresh([D('out', 'hongbao', 600, '借老妈', { sub: '家人' })]); const f = K.scan(S)[0], old = S.update(f.id, f.patch), r = S.find(f.id); A.deepEqual([r.book, r.cat, r.who, r.note, r.sub], ['b_loan', 'lend', '老妈', undefined, undefined]); A.equal(K.scan(S).length, 0); A.equal(C.loans(C.pick(S.get().records, 'b_loan', { t: 'all' })).owedFen, 60000);
  S.update(f.id, old); A.deepEqual([S.find(f.id).book, S.find(f.id).sub, S.find(f.id).note, 'who' in S.find(f.id)], ['b_daily', '家人', '借老妈', false]);
});
test('小标签：加、删、用得多的靠前；礼金借还没有', () => {
  fresh([D('out', 'food', 10, '', { sub: '夜宵' }), D('out', 'food', 10, '', { sub: '夜宵' }), D('out', 'food', 10, '', { sub: '外卖' })]); const b = S.book('b_daily'); A.deepEqual(S.subsOf(b, 'out', 'food').slice(0, 3), ['夜宵', '外卖', '早餐']);
  S.addSub(b, 'out', 'food', '下午茶点心啊'); S.addSub(b, 'out', 'food', '外卖'); S.delSub(b, 'out', 'food', '早餐'); const l = S.subsOf(b, 'out', 'food', true); A.ok(l.includes('下午茶点心啊') && !l.includes('早餐') && l.filter(x => x === '外卖').length === 1); A.deepEqual(S.subsOf(S.book('b_gift'), 'out', 'wedding'), []);
  const p = S.parseBackup(S.exportText()).data; fresh([]); S.importBackup(p, 'merge'); A.ok(S.subsOf(b, 'out', 'food', true).includes('下午茶点心啊'));
});
test('人设跟着文件来，但不进账本数据、不进备份', () => {
  const p = S.parseBackup(JSON.stringify({ app: 'yanji', version: 1, books: [], records: [], persona: { name: '阿墨', text: '毒舌' } })); A.equal(p.persona.name, '阿墨'); S.importBackup(p.data, 'replace'); A.ok(!/毒舌/.test(S.exportText()));
});

const ctx = (o) => AI.context(S, Object.assign({ today: T }, o)), run = (items, c, x) => AI.normalize(Object.assign({ items }, x), c);
test('小砚梳理：查出来的、归好堆的都给它看，一千笔也不长', () => {
  const l = []; for (let i = 0; i < 1500; i++) l.push(D('out', ['food', 'bus', 'shop'][i % 3], 10 + i % 50, i % 40 ? '' : '备注' + i % 7, { date: C.addDays('2026-12-30', -(i % 400)) })); l.push(D('out', 'hongbao', 600, '借老妈'), D('out', 'shop', 1200, ''));
  fresh(l); const c = ctx({ look: { tidy: true } }), p = AI.prompt(c); A.ok(/#\d+ 2026-12-20 日常 支出 发红包 600 备注:借老妈 → 像是借款还款，该是「借还」的「别人借了我的钱」，谁:老妈/.test(p)); A.ok(/日常 支出 餐饮 没备注 \d+ 笔/.test(p)); A.ok(p.includes('没备注、数目又大的支出')); A.ok(p.length < 30000, String(p.length)); A.ok(!AI.prompt(ctx()).includes('这次是梳理账单'));
});
test('小砚挪账：按编号一批、按条件一批，挪去借还要有人', () => {
  const l = fresh([D('out', 'shop', 38, '钙片'), D('out', 'shop', 40, '钙片'), D('out', 'shop', 50, '杯子'), D('out', 'transfer', 5000, '家里'), D('out', 'hongbao', 600, '借老妈'), D('out', 'food', 20, '', { sub: '外卖' })]), c = ctx(), no = i => c.refs.indexOf(l[i].id) + 1;
  A.deepEqual(run([{ do: 'edit', where: { book: '日常', cat: '购物', note: '钙片' }, cat: '医疗保健', sub: '保健品' }], c).items, [{ do: 'edit', ids: [l[0].id, l[1].id], patch: { cat: 'med', sub: '保健品' } }]);
  A.deepEqual(run([{ do: 'edit', no: [no(0), '#' + no(1)], sub: '网购' }], c).items, [{ do: 'edit', ids: [l[0].id, l[1].id], patch: { sub: '网购' } }]);
  let o = run([{ do: 'edit', no: no(3), book: '借还', cat: '别人借了我的钱' }], c); A.equal(o.items.length, 0); A.match(o.skipped[0], /先说是谁/); o = run([{ do: 'edit', no: no(3), book: '借还', cat: '别人借了我的钱', who: '家里' }], c, { plan: true }); A.deepEqual(o.items[0].patch, { book: 'b_loan', cat: 'lend', who: '家里' }); A.equal(o.plan, true);
  A.equal(run([{ do: 'edit', no: no(4), book: '借还', cat: '别人借了我的钱' }], c).items[0].patch.who, '老妈', '备注里写着人，认出来');
  A.equal(run([{ do: 'edit', where: { book: '日常' }, cat: '餐饮' }], c).items.length, 0, '不能一下动整本'); A.match(run([{ do: 'edit', where: { note: '钙片' }, amount: 5 }], c).skipped[0], /一笔一笔/); A.match(run([{ do: 'edit', no: no(0), book: '不存在的' }], c).skipped[0], /没有「不存在的」/);
  A.deepEqual(run([{ do: 'edit', no: no(5), cat: '购物' }], c).items[0].patch, { cat: 'shop', sub: '' }, '换了分类，旧的小标签拿掉');
});
test('小砚记账带小标签：认得的才收，备注正好是标签就不重复写', () => {
  fresh([]); const c = ctx(), o = run([{ do: 'add', book: '日常', dir: 'out', cat: '餐饮', sub: '外卖', amount: 32, note: '便利店' }, { do: 'add', book: '日常', dir: 'out', cat: '交通', amount: 18, note: '打车' }, { do: 'add', book: '日常', dir: 'out', cat: '交通', sub: '乱写的', amount: 18 }, { do: 'sub', book: '日常', dir: 'out', cat: '餐饮', name: '下午茶' }, { do: 'add', book: '日常', dir: 'out', cat: '餐饮', sub: '下午茶', amount: 20 }, { do: 'sub', book: '日常', dir: 'out', cat: '餐饮', name: '外卖' }], c);
  A.deepEqual(o.items.filter(x => x.do === 'add').map(x => [x.sub, x.note]), [['外卖', '便利店'], ['打车', ''], ['', ''], ['下午茶', '']]); A.match(o.skipped[0], /已经有/); A.ok(AI.prompt(c).includes('餐饮（早餐/午餐/晚餐/外卖/聚餐/夜宵）'));
});
test('人设：换了名字和脾气，账上的规矩不变', () => {
  const p = AI.prompt(ctx({ name: '阿墨', persona: '话少，爱吃醋' })); A.ok(p.startsWith('你是「阿墨」') && p.includes('话少，爱吃醋') && p.includes('照实说你是 AI') && p.includes('一分都不能错') && !p.includes('嘴硬心软')); A.ok(AI.prompt(ctx()).startsWith('你是「小砚」'));
});
