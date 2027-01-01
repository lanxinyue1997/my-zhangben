const test = require('node:test'), A = require('node:assert/strict');
const C = require('./core.js'), S = require('./store.js'), AI = require('./ai-core.js');
const T = '2027-01-01';
function fresh() {
  S.load(); S.importBackup(S.parseBackup(JSON.stringify({ app: 'yanji', version: 1, books: [], records: [] })).data, 'replace');
  S.addMany([
    { book: 'b_daily', dir: 'out', cat: 'food', amountFen: 3200, date: T, note: '午饭' }, { book: 'b_daily', dir: 'in', cat: 'salary', amountFen: 800000, date: '2026-12-15' },
    { book: 'b_gift', dir: 'out', cat: 'wedding', amountFen: 60000, date: '2026-05-01', who: '小王' }, { book: 'b_loan', dir: 'out', cat: 'lend', amountFen: 50000, date: '2026-12-20', who: '阿玲' }
  ]);
  return AI.context(S, { today: T, facts: ['猫粮记到宠物'] });
}
const run = (items, ctx, x = {}) => AI.normalize({ items, ...x }, ctx || fresh());

test('说明里有账本、分类、每本的数、编号', () => {
  const ctx = fresh(), p = AI.prompt(ctx);
  for (const w of ['跨境电商（生意）', '餐饮', '我借了别人的钱', '本月：支出 32', '上月：支出 0，收入 8000', '阿玲 500', '小王 送出600', '猫粮记到宠物', '#1 2027-01-01 日常 支出 餐饮 32 备注:午饭', '2027-01-01 周五']) A.ok(p.includes(w), w);
  A.ok(!p.includes('这次有截图')); A.ok(AI.prompt(AI.context(S, { today: T, pic: true })).includes('这次有截图')); A.ok(p.length < 9000, String(p.length));
});
test('一句话几笔，各进各的账本', () => {
  const o = run([{ do: 'add', book: '日常', dir: 'out', cat: '交通', amount: 18, note: '打车' }, { do: 'add', book: '礼金本', dir: 'out', cat: '结婚', amount: '600元', who: '小李', date: '2026-10-01' }, { do: 'add', book: '借还', cat: '别人借了我的钱', amount: 500, who: '阿玲' },
    { do: 'add', book: '投资收益', dir: 'out', cat: '基金', amount: 120.5, who: '沪深300' }, { do: 'add', book: '跨境电商', dir: 'in', cat: '我投的钱', amount: 5000 }]).items;
  A.deepEqual(o.map(x => [x.book, x.dir, x.cat, x.amountFen, x.who, x.date]), [['b_daily', 'out', 'bus', 1800, '', T], ['b_gift', 'out', 'wedding', 60000, '小李', '2026-10-01'], ['b_loan', 'out', 'lend', 50000, '阿玲', T], ['b_invest', 'out', 'fund', 12050, '沪深300', T], ['b_biz', 'out', 'put', 500000, '', T]]);
});
test('不对的不收：没金额、日子错、将来的日子、没名字', () => {
  const o = run([{ do: 'add', book: '日常', dir: 'out', cat: '餐饮' }, { do: 'add', book: '日常', dir: 'out', cat: '餐饮', amount: 5, date: '2027-02-30' }, { do: 'add', book: '日常', dir: 'out', cat: '餐饮', amount: 5, date: '2027-01-02' }, { do: 'add', book: '礼金', dir: 'out', cat: '结婚', amount: 600 }, { do: 'add', book: '日常', amount: -5, cat: '餐饮' }, null, { do: '乱来' }]);
  A.equal(o.items.length, 0); A.equal(o.skipped.length, 5);
});
test('没有的分类归到其他，名字留在备注；日常里的人名进备注', () => {
  const o = run([{ do: 'add', book: '日常', dir: 'out', cat: '理发', amount: 50 }, { do: 'add', book: '没有的本', dir: 'out', cat: '餐饮', amount: 50, who: '小张', note: '聚餐' }]).items;
  A.deepEqual([o[0].cat, o[0].note], ['other', '理发']); A.deepEqual([o[1].book, o[1].who, o[1].note], ['b_daily', '', '小张 聚餐']);
});
test('改和删：只认看得见的编号', () => {
  const ctx = fresh(), r = S.find(ctx.refs[0]);
  const o = run([{ do: 'edit', no: 1, amount: 35, note: '午饭' }, { do: 'edit', no: '#1', book: '礼金', cat: '生日' }, { do: 'edit', no: 1, cat: '不存在' }, { do: 'delete', no: [2, 2, 99] }, { do: 'delete', no: 99 }, { do: 'edit', no: 99, amount: 1 }], ctx);
  A.deepEqual(o.items[0], { do: 'edit', id: r.id, patch: { amountFen: 3500 } }); A.deepEqual(o.items[1], { do: 'delete', ids: [ctx.refs[1]] }); A.equal(o.items.length, 2); A.equal(o.skipped.length, 4);
});
test('新建账本和分类，同一句里就能用', () => {
  const o = run([{ do: 'book', name: '装修', type: '空白' }, { do: 'cat', book: '装修', dir: 'out', name: '瓷砖' }, { do: 'add', book: '装修', dir: 'out', cat: '瓷砖', amount: 3000 }, { do: 'book', name: '日常' }, { do: 'cat', book: '日常', dir: 'out', name: '餐饮' }]);
  A.deepEqual(o.items.map(x => x.do), ['book', 'cat', 'add']); A.equal(o.items[2].book, 'new:装修'); A.equal(o.items[2].cat, 'new:瓷砖'); A.equal(o.skipped.length, 2);
});
test('翻老账：按账本、日子、字找', () => {
  const ctx = fresh(), o = AI.normalize({ look: { book: '礼金', from: '2026-01-01', to: 'x', text: '小王' } }, ctx); A.deepEqual(o.look, { book: 'b_gift', from: '2026-01-01', to: '', text: '小王' });
  const c2 = AI.context(S, { today: T, look: o.look }); A.match(c2.lookText, /一共 1 笔/); A.match(AI.prompt(c2), /别再 look/); A.ok(c2.refs.length >= 4);
});
test('回的话：带代码框、带废话也读得出来；太长的截短', () => {
  A.equal(AI.parse('```json\n{"main":"好"}\n```').main, '好'); A.equal(AI.parse('好的 {"main":"行"} 完').main, '行'); A.equal(AI.parse('没有'), null); A.equal(AI.parse('[1]'), null);
  const o = AI.normalize({ main: '字'.repeat(99), points: ['a', '', { x: 1 }], next: ['一', '一', { text: '二' }] }, fresh()); A.equal(o.main.length, 60); A.deepEqual(o.points, ['a']); A.deepEqual(o.next, ['一', '二']);
});
