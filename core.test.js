const test = require('node:test'), A = require('node:assert/strict');
const C = require('./core.js'), S = require('./store.js');
const r = (date, dir, cat, yuan, x = {}) => ({ id: 'x' + Math.random(), ts: 1, book: 'b_daily', date, dir, cat, amountFen: Math.round(yuan * 100), ...x });

test('键盘：加减、小数、位数', () => {
  const t = s => [...s].reduce((e, k) => C.pressKey(e, k === '<' ? 'del' : k), '');
  A.equal(t('12+5.5-3'), '12+5.5-3'); A.equal(C.evalAmount('12+5.5-3'), 1450);
  A.equal(t('0.129'), '0.12'); A.equal(t('.5'), '0.5'); A.equal(t('007'), '7'); A.equal(t('123456789'), '12345678');
  A.equal(t('5+-3'), '5-3'); A.equal(t('5+<'), '5'); A.equal(t('+'), ''); A.ok(Number.isNaN(C.evalAmount(''))); A.equal(C.evalAmount('12+'), 1200);
  A.equal(C.evalAmount('0.1+0.2'), 30);
});
test('金额：读和写', () => {
  A.equal(C.toFen('1,234.5'), 123450); A.equal(C.toFen('¥32'), 3200); A.ok(Number.isNaN(C.toFen('三十'))); A.ok(Number.isNaN(C.toFen('')));
  A.equal(C.yuan(-123405), '-¥1,234.05'); A.equal(C.yuan(500), '¥5');
});
test('看哪一段：本月、全年、全部，和日均的天数', () => {
  A.ok(C.inRange('2026-12-31', { t: 'month', ym: '2026-12' })); A.ok(!C.inRange('2027-01-01', { t: 'month', ym: '2026-12' }));
  A.ok(C.inRange('2026-03-01', { t: 'year', y: '2026' })); A.ok(C.inRange('1999-01-01', { t: 'all' }));
  A.equal(C.rangeDays({ t: 'month', ym: '2026-12' }, '2027-01-01'), 31); A.equal(C.rangeDays({ t: 'month', ym: '2027-01' }, '2027-01-05'), 5);
  A.equal(C.rangeDays({ t: 'year', y: '2026' }, '2027-01-05', '2026-07-01'), 184); A.equal(C.rangeDays({ t: 'all' }, '2027-01-05', '2026-12-31'), 6);
  A.equal(C.shiftMonth('2027-01', -1), '2026-12'); A.equal(C.monthDays('2028-02'), 29); A.ok(!C.isDate('2026-02-30'));
});
test('汇总：收支、分类、本金单独算', () => {
  const s = C.summary([r('2026-12-01', 'out', 'food', 30), r('2026-12-01', 'out', 'food', 12.5), r('2026-12-02', 'in', 'salary', 100), r('2026-12-03', 'out', 'put', 5000), r('2026-12-04', 'in', 'share', 800)]);
  A.equal(s.outFen, 4250); A.equal(s.inFen, 10000); A.equal(s.net, 5750); A.equal(s.putFen, 500000); A.equal(s.shareFen, 80000);
  A.deepEqual(C.rank(s.cats.out, s.outFen)[0], { id: 'food', fen: 4250, n: 2, share: 1 });
  A.equal(s.first, '2026-12-01'); A.equal(s.n, 5);
});
test('礼金按人算来往；投资按产品算盈亏', () => {
  const g = C.people([r('2025-05-01', 'in', 'wedding', 800, { who: '小王' }), r('2026-05-01', 'out', 'baby', 600, { who: '小王' }), r('2026-10-01', 'out', 'wedding', 1000, { who: '阿玲' })]);
  A.deepEqual(g.map(p => [p.who, p.net]), [['阿玲', -100000], ['小王', 20000]]);
  const p = C.products([r('2026-01-01', 'in', 'fund', 300, { who: '沪深300' }), r('2026-02-01', 'out', 'fund', 120, { who: '沪深300' }), r('2026-02-01', 'out', 'stock', 50)], id => ({ stock: '股票' })[id]);
  A.deepEqual(p.map(x => [x.name, x.fen]), [['沪深300', 18000], ['股票', -5000]]);
});
test('借还：谁欠谁、两清', () => {
  const l = C.loans([r('2026-01-01', 'out', 'lend', 500, { who: '甲' }), r('2026-02-01', 'in', 'collect', 200, { who: '甲' }), r('2026-01-01', 'in', 'borrow', 1000, { who: '乙' }), r('2026-01-01', 'in', 'borrow', 50, { who: '丙' }), r('2026-01-02', 'out', 'repay', 50, { who: '丙' })]);
  A.equal(l.owedFen, 30000); A.equal(l.oweFen, 100000); A.deepEqual(l.clear.map(x => x.who), ['丙']);
});
test('走势：按天、按月、按年，没账的补 0', () => {
  const list = [r('2026-12-02', 'out', 'food', 5), r('2025-11-02', 'in', 'salary', 9)], s = C.summary(list);
  const m = C.trend(C.summary(list.slice(0, 1)), { t: 'month', ym: '2026-12' }, '2027-01-01'); A.equal(m.length, 31); A.equal(m[1].out, 500); A.equal(m[0].net, 0);
  A.equal(C.trend(s, { t: 'year', y: '2026' }, '2027-01-01').length, 12);
  const a = C.trend(s, { t: 'all' }, '2027-01-01'); A.equal(a.length, 15); A.equal(a[0].k, '2025-11');
  A.equal(C.trend(C.summary([r('2020-01-01', 'in', 'salary', 1)]), { t: 'all' }, '2027-01-01').length, 8);
  A.equal(C.trend(C.summary([r('2027-01-01', 'in', 'salary', 1)]), { t: 'all' }, '2027-01-01').length, 6);
});
test('CSV：逗号、引号、公式都安全', () => {
  const t = C.csv([['日期', '备注', '金额'], ['2026-12-01', '买了"大",小', '-5.50'], ['', '=1+1', '3']]);
  A.ok(t.startsWith('\ufeff')); A.ok(t.includes('"买了""大"",小",-5.50')); A.ok(t.includes("'=1+1"));
});
test('猫说的话：总有一句，空账本也有', () => {
  A.ok(C.quip({ total: 0, cats: {} })); A.ok(C.quip({ total: 5, cats: {}, hour: 14, outFen: 100, inFen: 0, todayN: 1 }));
  A.match(C.quip({ total: 5, cats: {}, hour: 21, isNow: true, todayN: 0, outFen: 0, inFen: 0 }), /没记/);
});
test('存取：记、改、删、撤销', () => {
  S.load(); A.equal(S.books().length, 5);
  const a = S.add({ book: 'b_daily', dir: 'out', cat: 'food', amountFen: 3200, date: '2027-01-01', note: '午饭' });
  const old = S.update(a.id, { amountFen: 3500, note: '' }); A.equal(S.find(a.id).amountFen, 3500); A.ok(!('note' in S.find(a.id)));
  S.update(a.id, old); A.equal(S.find(a.id).note, '午饭'); A.equal(S.find(a.id).amountFen, 3200);
  A.equal(S.remove(a.id), 1); A.equal(C.pick(S.get().records, 'b_daily', { t: 'all' }).length, 0); A.equal(S.restore([a.id]), 1);
  A.equal(JSON.parse(S.exportText()).records.length, 1);
});
test('账本和分类：新建、共用、藏起来老账还认得', () => {
  S.load();
  const b = S.addBook('副业', 'plain'), id = S.addCat(b, 'out', '设备', 'wrench');
  A.deepEqual(S.catsOf(b, 'out').map(c => c[1]), ['支出', '设备']); A.ok(!S.catsOf(S.book('b_daily'), 'out').some(c => c[1] === '设备'));
  const d = S.book('b_daily'); S.hideCat(d, 'out', 'pet', true); A.ok(!S.catsOf(d, 'out').some(c => c[0] === 'pet')); A.equal(S.cat(d, 'out', 'pet')[1], '宠物');
  A.equal(S.addCat(d, 'out', '宠物'), 'pet'); A.ok(S.catsOf(d, 'out').some(c => c[0] === 'pet'));
  const g = S.book('b_gift'), q = S.addCat(g, 'out', '开业', 'store'); A.ok(S.catsOf(g, 'in').some(c => c[0] === q));
  A.equal(S.catsOf(d, 'out').slice(-1)[0][0], 'other'); A.equal(S.cat(S.book('b_biz'), 'out', 'put')[1], '我投的钱'); A.ok(id);
});
test('备份：合并不重复、后改的算数、坏数据不收、换掉能还原', () => {
  S.load();
  const a = S.add({ book: 'b_daily', dir: 'out', cat: 'food', amountFen: 100, date: '2027-01-01' });
  const file = JSON.parse(S.exportText());
  file.records[file.records.length - 1].amountFen = 900; file.records[file.records.length - 1].changedTs = Date.now() + 9;
  file.records.push({ id: 'h1', ts: 5, book: 'b_old', dir: 'in', cat: 'salary', amountFen: 5, date: '2025-01-01' }, { id: 'bad', book: 'b_daily', dir: 'out', cat: 'food', amountFen: 1.5, date: '2025-01-01' }, { id: 'bad2', book: 'b_daily', dir: 'out', cat: 'food', amountFen: 5, date: '2025-02-31' });
  file.books.push({ id: 'b_old', name: '旧账', kind: 'daily' });
  const p = S.parseBackup(JSON.stringify(file)); A.equal(p.bad, 2); A.equal(p.first, '2025-01-01');
  const m = S.importBackup(p.data, 'merge'); A.equal(m.added, 1); A.equal(m.updated, 1); A.equal(S.find(a.id).amountFen, 900); A.ok(S.book('b_old'));
  A.equal(S.importBackup(S.parseBackup(JSON.stringify(file)).data, 'merge').added, 0);
  A.ok(S.parseBackup('{}').error); A.ok(S.parseBackup('xx').error); A.match(S.parseBackup('{"version":1,"settings":{"products":[]},"records":[]}').error, /随摊记/);
  const t = S.exportText(); S.addBook('临时', 'plain'); S.importBackup(S.parseBackup(t).data, 'replace'); A.ok(!S.books().some(b => b.name === '临时'));
});
test('同一笔认得出来', () => {
  const l = [r('2026-12-01', 'out', 'food', 30)];
  A.ok(C.sameOf(l, { book: 'b_daily', date: '2026-12-01', dir: 'out', amountFen: 3000 })); A.ok(!C.sameOf(l, { book: 'b_gift', date: '2026-12-01', dir: 'out', amountFen: 3000 }));
});

test('一段日子：挑哪几天、叫什么、几天、画几根柱', () => {
  const T = '2027-01-10', g = { t: 'span', from: '2026-12-28', to: '2027-01-03' };
  A.deepEqual(['2026-12-27', '2026-12-28', '2027-01-03', '2027-01-04'].map(d => C.inRange(d, g)), [false, true, true, false]);
  A.equal(C.rangeDays(g, T), 7); A.equal(C.rangeDays({ t: 'span', from: '2027-01-08', to: '2027-01-20' }, T), 3); A.equal(C.rangeName(g, T), '2026.12.28 – 2027.1.3'); A.equal(C.rangeName({ t: 'span', from: '2027-01-02', to: '2027-01-05' }, T), '1.2 – 1.5');
  const S = C.summary([{ dir: 'out', cat: 'food', amountFen: 500, date: '2026-12-31' }]); const t = C.trend(S, g, T); A.equal(t.length, 7); A.equal(t[3].out, 500); A.equal(t[4].label, '1.1');
});
test('农历：对着真日历核过的几天', () => {
  A.deepEqual(['2027-01-01', '2027-01-02', '2027-01-07', '2027-01-08', '2027-01-15', '2027-02-05', '2027-02-06', '2026-02-17', '2026-09-25', '2025-07-25', '2014-01-01'].map(C.lunarName), ['元旦', '廿五', '三十', '腊月', '腊八', '除夕', '春节', '春节', '中秋', '闰六月', '元旦']); A.equal(C.lunarName('2014-03-03'), '');
});
test('借还：还了多少从上次两清以后算起', () => {
  const r = (cat, y, d) => ({ cat, amountFen: y * 100, date: d, who: '甲', dir: cat === 'lend' || cat === 'repay' ? 'out' : 'in' });
  let p = C.loans([r('collect', 200, '2026-02-01'), r('lend', 500, '2026-01-01')]).owed[0]; A.deepEqual([p.fen, p.base, p.back], [30000, 50000, 20000]);
  p = C.loans([r('lend', 100, '2026-01-01'), r('collect', 100, '2026-01-05'), r('lend', 300, '2026-02-01')]).owed[0]; A.deepEqual([p.fen, p.base, p.back], [30000, 30000, 0]);
  p = C.loans([r('lend', 100, '2026-01-01'), r('borrow', 400, '2026-01-05'), r('repay', 50, '2026-02-01')]).owe[0]; A.deepEqual([p.fen, p.base, p.back], [-25000, 30000, 5000]);
});

test('小黑猫说麻将：输赢相抵再说', () => {
  const say = (i, o) => C.quip({ total: 9, cats: { mahjong: { fen: o, n: 1 } }, catsIn: { mahjong: { fen: i, n: 1 } }, hour: 14, outFen: o, inFen: i, todayN: 1 });
  A.doesNotMatch(say(700000, 600000), /手气不怎么样/); A.doesNotMatch(say(0, 600000), /净赢/);
});
test('小标签：按花得多的排，没贴的放最后；说话库能换成人设的', () => {
  const l = [{ amountFen: 100, sub: '外卖' }, { amountFen: 900 }, { amountFen: 300, sub: '聚餐' }, { amountFen: 50, sub: '外卖' }];
  A.deepEqual(C.bySub(l).map(x => [x.sub, x.fen, x.n]), [['聚餐', 300, 1], ['外卖', 150, 2], ['', 900, 1]]);
  const all = []; for (const k in C.CATS) C.CATS[k].forEach(c => all.push(k + '|' + c[0])); Object.keys(C.SUBS).forEach(k => { A.ok(all.includes(k), k); A.ok(C.SUBS[k].every(x => x.length <= 6) && new Set(C.SUBS[k]).size === C.SUBS[k].length, k); });
  const o = { total: 5, hour: 15, cats: { food: { n: 31, fen: 1 } }, isNow: true, todayN: 1, seed: 0 }; A.match(C.quip(o), /吃了 31 顿/); A.equal(C.quip({ ...o, says: { eat: '（看你）{n} 顿' } }), '（看你）31 顿');
});
