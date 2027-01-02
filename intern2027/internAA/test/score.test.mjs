/* node test/score.test.mjs　点数・順位・人物像の文章 */
import assert from 'node:assert/strict';
import * as G from '../js/rules.js';
import { eye, known, gap, ranking, team, between2 } from '../js/score.js';
import { portrait, selfStyle } from '../js/types.js';
import { TYPES } from '../js/data/types.js';
import { TRAITS6, EYE, KNOWN, GAP, TEAM } from '../js/data/portrait.js';
const seats = (n) => Array.from({ length: n }, (_, i) => G.newSeat('p' + i, '旅人' + i, 'student', false, i)), full = (n, rate, guess, hit) => { const a = seats(n); a.forEach((s, j) => { s.rate = rate(j); a.forEach((_, i) => { if (i !== j) { s.rates.push({ by: i, v: guess(i, j) }); s.asked.push({ by: i, hit: hit(i, j) }); } }); }); return a; };
for (let n = 2; n <= 6; n++) {
  const all = full(n, () => [1, 2, 3, 4, 5, 3], () => [1, 2, 3, 4, 5, 3], () => true); all.forEach((s, i) => { assert.equal(eye(all, i).v, 100); assert.equal(known(all, i).v, 100); assert.equal(gap(s).v, 0); }); assert.equal(team(all).v, 100); assert.ok(ranking(all, 'eye').every((r) => r.at === 1));      // 全員同点は、全員1位
  const none = full(n, () => [1, 1, 1, 5, 5, 5], () => [5, 5, 5, 1, 1, 1], () => false); none.forEach((s, i) => { assert.equal(eye(none, i).v, 0); assert.equal(known(none, i).v, 0); assert.equal(gap(s).v, 100); });
  /* 0番だけが、ぜんぶ分かっている */
  const one = full(n, () => [3, 3, 3, 3, 3, 3], (i) => (i ? [5, 5, 5, 5, 5, 5] : [3, 3, 3, 3, 3, 3]), (i) => !i), r = ranking(one, 'eye'); assert.equal(r[0].i, 0); assert.equal(r[0].r.v, 100); assert.deepEqual([r[0].r.hit, r[0].r.of], [n - 1, n - 1]); assert.equal(r[1].r.v, 15); if (n > 2) { assert.equal(r[1].at, 2); assert.equal(r[n - 1].at, 2); } assert.equal(between2(one, 0, 1).v, 100); assert.equal(between2(one, 1, 0).v, 15);
}
{ const a = full(4, () => [3, 3, 3, 3, 3, 3], () => [4, 3, 3, 3, 3, 3], () => true); a[3].rate = null; a.forEach((s) => { s.rates = s.rates.filter((r) => r.by !== 3); s.asked = s.asked.filter((r) => r.by !== 3); }); a[3].asked = []; a[0].asked.push({ by: 3, hit: true }); assert.equal(eye(a, 3), null); assert.equal(ranking(a, 'eye').length, 3); assert.equal(ranking(a, 'known').length, 3); assert.equal(ranking(a, 'gap').length, 3); assert.equal(gap(a[0]).top.k, 0); assert.ok(gap(a[0]).top.d > 0); assert.ok(team(a).v > 0); assert.ok(portrait(a[3]).lines.length); const e = seats(2); assert.equal(team(e).v, null); assert.equal(ranking(e, 'eye').length, 0); }
/* でたらめに選ぶと、何点くらいか */
let sum = 0; for (let k = 0; k < 4000; k++) { const r5 = () => Array.from({ length: 6 }, () => 1 + Math.floor(Math.random() * 5)), a = full(3, r5, r5, () => Math.random() < .25); sum += eye(a, 0).v; } const luck = sum / 4000; assert.ok(luck > 30 && luck < 45);
for (const f of [EYE, KNOWN, GAP, TEAM]) for (let v = 0; v <= 100; v++) assert.ok(f(v));
/* 人物像は、どんな採点でも空欄・重なり・長すぎがない */
const types = new Set(), texts = new Set(); let show = []; for (let c = 0; c < 5 ** 6; c++) { const v = Array.from({ length: 6 }, (_, k) => 1 + Math.floor(c / 5 ** k) % 5), s = G.newSeat('x', '旅人' + c % 7, 'student', false, c % 6); s.rate = v; const other = v.map((x, k) => 1 + (x + (c * (k + 3)) % 5) % 5); s.rates = [{ by: 1, v: other }]; const p = portrait(s), all = [p.one, ...p.lines, p.how, p.but, p.eyes].filter((x) => x !== null); types.add(selfStyle(s).type.name); assert.ok(p.lines.length >= 3 && all.every((t) => typeof t === 'string' && t.length > 4 && t.length <= 45), JSON.stringify(all.filter((t) => t.length > 45))); assert.equal(new Set(all).size, all.length); texts.add(all.join('')); if (c % 1201 === 7) show.push([v.join(''), other.join(''), ...all].join('\n   ')); }
assert.equal(types.size, 16); assert.equal(new Set(TYPES.flatMap((t) => [t.one, ...t.aru, t.how])).size, 80); assert.equal(TRAITS6.length, 6);
console.log('点数 OK / でたらめなら平均', luck.toFixed(0), '点 / 人物像', texts.size, '通り'); if (process.argv[2]) console.log(show.join('\n'));
