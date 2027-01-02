/* node test/quest.test.mjs　後半を、2〜6人・2つの長さで最後まで進める */
import assert from 'node:assert/strict';
import * as G from '../js/rules.js';
import { makeClue, lookAsk } from '../js/steps.js';
import { selfStyle, peerStyle, unsure, treasures } from '../js/types.js';
import { FORKS, MOVES, POWERS, ACTS, TALES } from '../js/data/quest.js';
import { TYPES, AXES } from '../js/data/types.js';
import { CARDS } from '../js/data/cards.js';
import { TOPICS, byId } from '../js/data/topics.js';
import { axisOf } from '../js/types.js';
const rng = (s) => () => ((s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0) >>> 0) / 2 ** 32;
for (const o of [...FORKS, ...MOVES].flatMap((q) => q.o)) assert.ok(o.t && axisOf(o.x) && o.out, o.t); for (const p of POWERS.flat()) assert.ok(axisOf(p.x));
for (const t of TOPICS) for (const o of t.o) { assert.ok(ACTS[o.item], o.item); assert.ok(!o.ax || axisOf(o.ax)); }
assert.equal(new Set(TYPES.map((t) => t.name)).size, 16); assert.equal(new Set(TYPES.map((t) => t.item)).size, 16); assert.equal(new Set(CARDS.map((c) => c.id)).size, 30);
/* 謎は必ず1つに決まり、だれの手がかりも必要 */
let hard = 0; for (const kind of ['map', 'machine']) for (let n = 2; n <= 6; n++) for (let k = 0; k < 400; k++) { const c = makeClue(kind, n, rng(k * 31 + n)), and = (skip) => c.bits.reduce((b, x, i) => (i === skip ? b : b & x), 511); assert.equal(and(-1), 1 << c.ans); for (let i = 0; i < n; i++) assert.notEqual(and(i), 1 << c.ans); assert.equal(c.clues.length, n); assert.equal(new Set(c.see.flat()).size, kind === 'map' ? 9 : 4); hard++; }
for (let n = 2; n <= 6; n++) { const a = lookAsk(n); for (const l of a) assert.equal(l.length, n === 2 ? 4 : 8); a.forEach((l, i) => l.forEach((q) => assert.notEqual(q.to, i))); for (let t = 0; t < n; t++) for (let x = 0; x < 4; x++) assert.equal(new Set(a.flatMap((l, i) => l.filter((q) => q.to === t && q.ax === x).map(() => i))).size, n === 2 ? 1 : 2); }
/* 性格を決めた参加者が、そのとおりに選んだ時、同じスタイルに戻るか */
let games = 0, selfHit = 0, peerHit = 0, all = 0; const asked = [0, 0], names = {};
for (const noise of [0, .2]) for (const mode of ['short', 'normal']) for (let n = 2; n <= 6; n++) for (let seed = 1; seed <= 120; seed++) {
  const r = rng(seed * 131 + n * 7), R = G.newRoom('ABCDE'), S = G.newSecret(); R.mode = mode; for (let i = 0; i < n; i++) R.seats.push(G.newSeat('p' + i, 'P' + i, 'student', false, G.freeLook(R))); assert.equal(new Set(R.seats.map((s) => s.look)).size, n); G.start(R, r);
  const real = R.seats.map(() => [0, 1, 2, 3].map(() => (r() < .5 ? 1 : -1))), like = (o, p) => { const a = o.map((x, k) => [k, axisOf(x.ax)]).filter(([, x]) => x && p[x[0]] === x[1]).map(([k]) => k); return a.length && r() > noise ? a[Math.floor(r() * a.length)] : Math.floor(r() * 4); };
  let guard = 0; const seen = R.seats.map(() => 0); while (R.phase !== 'end') {
    assert.ok(++guard < 900, R.phase);
    if (R.phase === 'pick') G.pick(R, R.main, Math.floor(r() * 3)); else if (R.phase === 'answer') { const o = byId[R.topic].o; for (let i = 0; i < n; i++) G.answer(R, S, i, like(o, real[i]), like(o, real[R.main])); G.reveal(R, S); } else if (R.phase === 'reveal') G.advance(R, S, r);
    else {
      const s = R.step; assert.ok(R.seats[R.main]); if (s.t === 'tale') assert.ok(TALES[s.id]); if (s.t === 'fork' || s.t === 'tower') { assert.equal(new Set(s.to).size, n); s.to.forEach((t, i) => assert.notEqual(t, i)); if (s.t === 'tower' && !s.out) s.to.forEach((t) => seen[t]++); } if (s.t === 'look' && !s.out && !noise) { asked[0] += R.seats.reduce((p, x) => p + unsure(x).length, 0); asked[1] += n; }
      if (G.canNext(R, R.main) && (s.t === 'tale' || s.t === 'pairs' || s.out || s.t === 'mirror' && R.seats[s.who].grow)) { G.advance(R, S, r); continue; }
      if (s.t === 'clue') { if (s.tries < seed % 4) { const w = [0, 1, 2, 3, 4, 5, 6, 7, 8].find((x) => x !== s.ans && !s.off.includes(x)); if (w === undefined) break; for (let i = 0; i < n; i++) assert.ok(G.give(R, S, i, { at: w, tries: s.tries })); assert.ok(G.resolve(R, S)); assert.ok(!s.out && !s.off.includes(s.ans)); } for (let i = 0; i < n; i++) { G.give(R, S, i, { at: s.ans, tries: s.tries }); if (i < n - 1) assert.ok(!G.resolve(R, S)); } assert.ok(G.resolve(R, S)); continue; }
      for (let i = 0; i < n; i++) { const v = G.botMove(R, i, r, real); if (v) assert.ok(G.give(R, S, i, v), s.t); } assert.ok(!/"guess"/.test(JSON.stringify(R)) || s.out || s.t === 'mirror'); G.resolve(R, S); if (s.t === 'look') { assert.ok(s.out); G.advance(R, S, r); }
    }
  }
  assert.ok(seen.every((x) => x >= 2), '見せ場'); for (const [i, s] of R.seats.entries()) { assert.equal(s.cards.length, n === 2 || mode === 'normal' ? 2 : 1); const a = selfStyle(s), b = peerStyle(s); assert.ok(a.type && b.type); const want = (x) => x.sign.every((v, k) => v === real[i][k]); all++; if (want(a)) selfHit++; if (want(b)) peerHit++; names[a.type.name] = (names[a.type.name] || 0) + 1; } assert.equal(treasures(R.seats).length, n); games++;
}
/* 本物1人と見本3人。見本は、決めた性格どおりのスタイルになる */
for (let seed = 1; seed <= 200; seed++) {
  const r = rng(seed), R = G.newRoom('ABCDE'), S = G.newSecret(); R.seats.push(G.newSeat('me', 'わたし', 'hr')); for (const x of G.SAMPLES.slice(0, 3)) R.seats.push(G.newSeat('bot' + x.n, x.n, x.role, true, G.freeLook(R))); assert.deepEqual(R.seats.slice(1).map((s) => s.role).sort(), ['staff', 'staff', 'student']); const minds = G.sampleMinds(R); assert.equal(minds[0], null); G.start(R, r); assert.equal(R.main, 0);
  for (let g = 0; R.phase !== 'end'; g++) { assert.ok(g < 900, R.phase); if (R.phase === 'pick') G.pick(R, R.main, 0); else if (R.phase === 'answer') { const ax = byId[R.topic].o.map((o) => o.ax); minds.forEach((p, i) => G.answer(R, S, i, G.likely(ax, p, r), G.likely(ax, minds[R.main], r))); G.reveal(R, S); } else if (R.phase === 'reveal' || R.step.out || ['tale', 'pairs'].includes(R.step.t) || R.step.t === 'mirror' && R.seats[R.step.who].grow) G.advance(R, S, r);
    else { if (R.step.t === 'clue') assert.ok(G.give(R, S, 0, { at: R.step.ans, tries: R.step.tries })); for (const i of R.seats.keys()) { const v = G.botMove(R, i, r, minds); if (v) assert.ok(G.give(R, S, i, v), R.step.t); } G.resolve(R, S); } }
  R.seats.forEach((s, i) => { const a = selfStyle(s); assert.ok(a.type && peerStyle(s).type); if (i) assert.deepEqual(a.sign, minds[i], s.name); });
}
console.log('本物1人と見本3人 OK 200 回');
const share = (v) => (v / all * 100).toFixed(0) + '%'; assert.ok(selfHit / all > .85 && peerHit / all > .85); assert.equal(Object.keys(names).length, 16);
console.log('後半 OK', games, '回 / 謎', hard, '個 / 決めた性格に戻った割合 自分', share(selfHit), '仲間', share(peerHit), '/ 本人に聞き直した軸 平均', (asked[0] / asked[1]).toFixed(1));
const bal = {}; for (const t of TOPICS) for (const o of t.o) if (o.ax) bal[o.ax] = (bal[o.ax] || 0) + 1; console.log('お題の軸の数', JSON.stringify(bal));
