/* node test/rules.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stamped } from '../tools/stamp.mjs';
import * as G from '../js/rules.js';
import { TOPICS, byId, KAKERA } from '../js/data/topics.js';
const rng = (s) => () => ((s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0) >>> 0) / 2 ** 32;
assert.equal(new Set(TOPICS.map((t) => t.id)).size, TOPICS.length);
for (const t of TOPICS) { assert.equal(t.o.length, 4, t.id); assert.equal(new Set(t.o.map((o) => o.item)).size, 4, '絵の重複 ' + t.id); for (const o of t.o) assert.ok(o.t && o.item && KAKERA[o.k] && o.ask && o.ax.length <= 1, t.id + o.t); }
/* 出発前の、読み上げ1回と投票2回 */
function intro(R, S, r) { const n = R.seats.length; assert.equal(R.n, -3); assert.ok(R.step.t === 'tale' && G.advance(R, S, r)); for (const k of [0, 1]) { assert.equal(R.step.t, 'vote'); assert.ok(!G.give(R, S, 0, { who: [n] }) && !G.give(R, S, 0, { who: [] })); for (let i = 0; i < n; i++) { assert.ok(!G.resolve(R, S)); G.give(R, S, i, { who: [(i + k) % n] }); assert.ok(!/"who":\[/.test(JSON.stringify(R))); } assert.ok(G.resolve(R, S)); assert.equal(R.votes[k].a.length, n); G.advance(R, S, r); } assert.equal(R.n, 0); assert.equal(R.phase, 'pick'); assert.notEqual(R.votes[0].q, R.votes[1].q); }
let games = 0;
for (const mode of ['short', 'normal']) for (let n = 2; n <= 6; n++) for (let seed = 1; seed <= 300; seed++) {
  const r = rng(seed * 97 + n), R = G.newRoom('ABCDE'), S = G.newSecret(); R.mode = mode;
  for (let i = 0; i < n; i++) R.seats.push(G.newSeat('p' + i, 'P' + i, i === n - 1 ? 'hr' : 'student'));
  assert.ok(G.start(R, r)); assert.equal(R.main, n - 1, '人事から始まる'); intro(R, S, r); let guard = 0; const mains = Array(n).fill(0);
  while (R.phase !== 'step') {
    assert.ok(++guard < 200); const c = R.cards.map((id) => byId[id]);
    assert.equal(new Set(R.cards).size, 3); assert.ok(c.some((t) => !t.real), 'もしもがある'); assert.ok(c.some((t) => t.real && t.ch === R.ch), '実話がある'); assert.ok(c.some((t) => t.cat === '笑える'), '笑えるお題がある'); assert.ok(c.every((t) => !t.real || t.ch === R.ch));
    assert.ok(!G.pick(R, (R.main + 1) % n, 0)); mains[R.main]++;
    // いつも「もしも」だけを選ぶ人がいても困らない
    G.pick(R, R.main, seed % 3 ? Math.floor(r() * 3) : c.findIndex((t) => !t.real));
    for (let i = 0; i < n; i++) { G.answer(R, S, i, 0, 1); G.answer(R, S, i, Math.floor(r() * 4), Math.floor(r() * 4)); }
    assert.ok(!/"guess"/.test(JSON.stringify(R))); assert.ok(G.allDone(R)); G.reveal(R, S);
    assert.equal(R.rev.count.reduce((a, b) => a + b), n - 1); assert.equal(S.self.length, 0); G.advance(R, S, r);
  }
  assert.deepEqual(mains, Array(n).fill(G.TURNS[mode][n])); for (const s of R.seats) { assert.equal(s.log.length, R.total); const own = s.log.filter((l) => l.main).map((l) => l.id); assert.equal(new Set(own).size, own.length, '同じ人に同じお題'); }
  games++;
}
console.log('ルール OK', games, '回を最後まで / お題', TOPICS.length, '問、もしも', TOPICS.filter((t) => !t.real).length);
assert.equal(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), stamped(), 'node tools/stamp.mjs を実行して、版の番号を書き直してください');
