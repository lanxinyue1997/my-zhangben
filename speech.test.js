'use strict';
const test = require('node:test'), assert = require('node:assert'), S = require('./speech.js');
const same = (pairs, f) => pairs.forEach(([a, b]) => assert.strictEqual(f(a), b, a));

test('中文金额变数字', () => same([
  ['午饭三十二打车十八', '午饭32 打车18'], ['四十五块六', '45.6块'], ['一百二', '120'], ['两千五', '2500'], ['一万二', '12000'], ['一千零五十', '1050'], ['三百零五', '305'], ['一万零五百', '10500'], ['两万三千四', '23400'],
  ['十二块八毛五', '12.85块'], ['三点五', '3.5'], ['外卖二十三点八元', '外卖23.8元'], ['一块五', '1.5块'], ['九百九十九块九', '999.9块'], ['一百一十五', '115'], ['工资八千六', '工资8600'], ['两块', '2块'], ['一块钱', '1块钱']
], S.clean));
test('日期、钟点不当成小数', () => same([['十二月六号买菜二十三块五毛', '12月6号买菜23.5块'], ['二零二六年一月', '2026年1月'], ['下午三点五十开会', '下午3点50 开会'], ['早上八点五个包子十块', '早上8点五个包子10块']], S.clean));
test('拿不准的不动', () => same(['等一下星期一再说', '花了三四百', '五六十块', '一百五六', '几十块', '一块吃饭', '第一笔', '十分好吃', '五一去玩', '万一下雨', '千万别忘'].map(x => [x, x]), S.clean));
test('常认错的同音字', () => same([
  ['昨天界给同学九百块', '昨天借给同学900块'], ['大车十八', '打车18'], ['话费冲了一百', '话费充了100'], ['手机话被冲了一百', '手机话费充了100'], ['二白八十三', '283'], ['同学还乐我七百', '同学还了我700'], ['万上剧餐两百', '晚上聚餐200'],
  ['开大车去外地', '开大车去外地'], ['一白一黑', '一白一黑'], ['好快乐', '好快乐']
], S.clean));
test('断句：一笔一笔分开', () => { assert.strictEqual(S.clean('三十二块买水果'), '32块，买水果'); assert.strictEqual(S.clean('奶茶十五块钱地铁四块'), '奶茶15块钱，地铁4块'); assert.strictEqual(S.clean(''), ''); });
test('太长的声音，在安静的地方切', () => {
  const r = 1000, x = new Float32Array(50 * r).fill(0.3); x.fill(0, 17 * r, 17.4 * r); x.fill(0, 33 * r, 33.4 * r);
  const c = S.cuts(x, r, 20); assert.deepStrictEqual([c[0][0], c[c.length - 1][1]], [0, x.length]);
  c.forEach((p, i) => { assert.ok(p[1] - p[0] <= 20 * r); if (i) assert.strictEqual(p[0], c[i - 1][1]); }); assert.ok(c[0][1] >= 17 * r && c[0][1] <= 17.4 * r, c[0][1]);
  assert.deepStrictEqual(S.cuts(new Float32Array(900), r, 20), [[0, 900]]);
});
test('没出声认得出来；采样率能匀', () => { assert.ok(S.loud(new Float32Array(16000), 16000) < 0.001); assert.ok(S.loud(new Float32Array(16000).fill(0.2), 16000) > 0.1); const y = S.resample(new Float32Array(44100).fill(0.5), 44100, 16000); assert.strictEqual(y.length, 16000); assert.ok(Math.abs(y[8000] - 0.5) < 1e-6); });
test('十三香不是 13 香；收摊、查账这些同音字', () => [['买十三香八块钱', '买十三香8块钱'], ['帮我扎扎账', '帮我查查账'], ['今天收他了', '今天收摊了'], ['收他三百', '收他300']].forEach(([a, b]) => assert.strictEqual(S.clean(a), b, a)));
