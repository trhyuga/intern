/* node test/quest.test.mjs　後半を、2〜6人・2つの長さで最後まで進める */
import assert from 'node:assert/strict';
import * as G from '../js/rules.js';
import { makeClue, UNIT, fitOf, toolPower } from '../js/steps.js';
import { selfStyle, peerStyle, treasures } from '../js/types.js';
import { prizes, work } from '../js/score.js';
import { FORKS, MOVES, TOOLS, TALES, VOTES } from '../js/data/quest.js';
import { TYPES, AXES } from '../js/data/types.js';
import { CARDS } from '../js/data/cards.js';
import { TOPICS, byId } from '../js/data/topics.js';
import { portrait } from '../js/types.js';
import { axisOf } from '../js/types.js';
const rng = (s) => () => ((s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0) >>> 0) / 2 ** 32;
for (const o of [...FORKS, ...MOVES].flatMap((q) => q.o)) assert.ok(o.t && axisOf(o.x) && o.out, o.t);
for (const t of TOPICS) for (const o of t.o) { assert.ok(TOOLS[o.item], o.item); assert.ok(!o.ax || axisOf(o.ax)); }
assert.equal(new Set(TYPES.map((t) => t.name)).size, 16); assert.equal(new Set(TYPES.map((t) => t.item)).size, 16); assert.equal(new Set(CARDS.map((c) => c.id)).size, 30);
/* 謎は必ず1つに決まり、だれの手がかりも必要 */
let hard = 0; for (const kind of ['map', 'machine']) for (let n = 2; n <= 6; n++) for (let k = 0; k < 400; k++) { const c = makeClue(kind, n, rng(k * 31 + n)), and = (skip) => c.bits.reduce((b, x, i) => (i === skip ? b : b & x), 511); assert.equal(and(-1), 1 << c.ans); for (let i = 0; i < n; i++) assert.notEqual(and(i), 1 << c.ans); assert.equal(c.clues.length, n); assert.equal(new Set(c.see.flat()).size, kind === 'map' ? 9 : 4); hard++; }
/* 性格を決めた参加者が、そのとおりに選んだ時、同じスタイルに戻るか */
/* 賞は全員に1つ。活躍は、記録にあるものだけ */
const won = {};
const rounds = {}; function check(R) { const n = R.seats.length, p = prizes(R, (k) => k); assert.equal(p.length, n); p.forEach((x) => { assert.ok(x && x.title && x.why && !/undefined|null/.test(JSON.stringify(x.why)), '賞がない'); won[x.title] = (won[x.title] || 0) + 1; if (x.title === 'まさかの双子賞') assert.ok(p.filter((y) => y.title === x.title).length === 2); });
  const F = R.fight, w = work(R), key = R.mode + F.round; rounds[key] = (rounds[key] || 0) + 1; assert.equal(F.hp, 0, 'ゲージが残った'); assert.ok(F.round <= 5, 'ラウンドが多い'); assert.equal(R.plan.filter((x) => x.t === 'tower').length, F.round); const sum = w.reduce((a, x) => a + x.v, 0); assert.ok(!w.length || Math.abs(sum - 100) <= 3, '貢献度の合計 ' + sum); w.forEach((x, k) => { assert.ok(x.pt > 0 && x.best && (!k || w[k - 1].pt >= x.pt)); }); assert.equal(F.acts.reduce((a, x) => a + x.read, 0), F.acts.reduce((a, x) => a + x.led, 0)); }
/* 配る内容に、ほかの人の手がかりと正解が入っていない */
function views(R) { const s = R.step; R.seats.forEach((_, i) => { const v = G.viewOf(R, i).step; assert.ok(v.ans === undefined && v.bits === undefined); v.clues.forEach((c, j) => assert.equal(c, j === i || s.open.includes(j) ? s.clues[j] : null)); if (!s.tries && !s.lit) { const see = G.sight(s, i); if (s.kind === 'map') v.cells.forEach((c, k) => assert.equal(c === null, !see.has(k))); } }); }
/* 3つの力が、本当に効くか。自分らしい動き・響く道具・仲間を当てる人のほうが、必ず多く減らす */
{ const o = MOVES.map((m) => m.o); for (const q of o) for (const real of [[1, 1, 1, 1], [-1, 1, -1, 1], [1, -1, -1, -1]]) { const f = [0, 1, 2, 3].map((k) => fitOf(real, q, k)); f.forEach((v, k) => { const [a, d] = axisOf(q[k].x), same = q.every((x) => real[axisOf(x.x)[0]] === -axisOf(x.x)[1]); assert.equal(v, real[a] === d ? 16 : same ? 11 : 6); }); } for (const m of MOVES) { assert.equal(m.weak.length, 2); assert.equal(toolPower(m.weak[0], m.weak), 15); assert.equal(toolPower('', m.weak), 7); } }
function power(good, mode, n) { let pt = 0, turns = 0, sum = 0; for (let seed = 1; seed <= 60; seed++) { const r = rng(seed * 17), R = G.newRoom('ABCDE'), S = G.newSecret(); R.mode = mode; for (let i = 0; i < n; i++) R.seats.push(G.newSeat('p' + i, 'P' + i, 'student', false, i)); G.start(R, r); const real = R.seats.map(() => [0, 1, 2, 3].map(() => (r() < .5 ? 1 : -1)));
  for (let g = 0; !(R.step && R.step.t === 'tale' && R.step.id === 'past'); g++) { assert.ok(g < 900); if (R.phase === 'pick') G.pick(R, R.main, 0); else if (R.phase === 'answer') { const ax = byId[R.topic].o.map((x) => x.ax), a = real.map((p) => G.likely(ax, p, r)); for (let i = 0; i < n; i++) G.answer(R, S, i, a[i], good(i) ? a[R.main] : (a[R.main] + 1) % 4); G.reveal(R, S); } else if (R.phase === 'reveal' || R.step.t === 'tale' || R.step.out) G.advance(R, S, r);
    else { const s = R.step; if (s.t === 'tower') { const F = R.fight, q = MOVES[s.m], self = R.seats.map((_, i) => { const f = [0, 1, 2, 3].map((k) => fitOf(F.acts[i].lean, q.o, k)); return f.indexOf(good(i) ? Math.max(...f) : Math.min(...f)); }); R.seats.forEach((_, i) => { const k = F.acts[i].kit.filter((x) => !F.acts[i].used.includes(x.item)).slice(0, 8).sort((x, y) => (toolPower(y.ax, q.weak) - toolPower(x.ax, q.weak)) * (good(i) ? 1 : -1))[0]; assert.ok(G.give(R, S, i, { self: self[i], guess: good(i) ? self[s.to[i]] : (self[s.to[i]] + 1) % 4, item: k ? k.item : null })); if (k) assert.ok(!G.give(R, S, i, { self: 0, guess: 0, item: 'なし' })); }); } else for (let i = 0; i < n; i++) G.give(R, S, i, s.t === 'clue' ? { at: s.ans, tries: s.tries } : G.botMove(R, i, r, real)); G.resolve(R, S); } }
  turns += R.fight.round; for (const [i, a] of R.fight.acts.entries()) { const x = a.own + a.tool + a.read + a.led; if (good(i)) pt += x; sum += x; } } return { turns: turns / 60, share: pt / sum }; }
for (const mode of ['short', 'normal']) { const a = power(() => true, mode, 4), b = power(() => false, mode, 4), c = power((i) => i < 2, mode, 4); console.log('番人戦', mode, '全員よく理解', a.turns.toFixed(1), '回 / 全員ずれ', b.turns.toFixed(1), '回 / 半分ずつの時、よく理解した2人の貢献', (c.share * 100).toFixed(0) + '%'); assert.ok(a.turns < b.turns - 1 && c.share > .6); }
let games = 0, selfHit = 0, peerHit = 0, all = 0; const names = {};
for (const noise of [0, .2]) for (const mode of ['short', 'normal']) for (let n = 2; n <= 6; n++) for (let seed = 1; seed <= 120; seed++) {
  const r = rng(seed * 131 + n * 7), R = G.newRoom('ABCDE'), S = G.newSecret(); R.mode = mode; for (let i = 0; i < n; i++) R.seats.push(G.newSeat('p' + i, 'P' + i, 'student', false, G.freeLook(R))); assert.equal(new Set(R.seats.map((s) => s.look)).size, n); G.start(R, r);
  const real = R.seats.map(() => [0, 1, 2, 3].map(() => (r() < .5 ? 1 : -1))), like = (o, p) => { const a = o.map((x, k) => [k, axisOf(x.ax)]).filter(([, x]) => x && p[x[0]] === x[1]).map(([k]) => k); return a.length && r() > noise ? a[Math.floor(r() * a.length)] : Math.floor(r() * 4); };
  let guard = 0; const seen = R.seats.map(() => 0); while (R.phase !== 'end') {
    assert.ok(++guard < 900, R.phase);
    if (R.phase === 'pick') G.pick(R, R.main, Math.floor(r() * 3)); else if (R.phase === 'answer') { const o = byId[R.topic].o; for (let i = 0; i < n; i++) G.answer(R, S, i, like(o, real[i]), like(o, real[R.main])); G.reveal(R, S); } else if (R.phase === 'reveal') G.advance(R, S, r);
    else {
      const s = R.step; assert.ok(R.seats[R.main]); if (s.t === 'tale') assert.ok(TALES[s.id]); if (s.t === 'fork' || s.t === 'tower') { assert.equal(new Set(s.to).size, n); s.to.forEach((t, i) => assert.notEqual(t, i)); if (s.t === 'tower' && !s.out) { s.to.forEach((t) => seen[t]++); assert.ok(R.fight.hp > UNIT * R.fight.crew); } }
      if (s.t === 'clue' && !s.out) views(R);
      if (G.canNext(R, R.main) && (['tale', 'pairs', 'rank', 'feat'].includes(s.t) || s.out || s.t === 'mirror' && R.seats[s.who].grow)) { G.advance(R, S, r); continue; }
      if (s.t === 'clue' && seed % 5) { const own = R.seats.map((x) => byId[x.log[0].id].o[x.log[0].o].item), i = seed % n; assert.ok(!G.give(R, S, i, { tool: 'なし' })); if (s.left) { const was = s.off.length, lit = s.lit; assert.ok(G.give(R, S, i, { tool: own[i] })); assert.ok(!s.off.includes(s.ans), '正解は消えない'); assert.ok(s.off.length > was || (s.lit && !lit), '道具が必ず効く'); assert.ok(!G.give(R, S, i, { tool: own[i] }), 'チームで1回'); } }
      if (s.t === 'clue') { if (s.tries < seed % 4) { const w = [0, 1, 2, 3, 4, 5, 6, 7, 8].find((x) => x !== s.ans && !s.off.includes(x)); if (w !== undefined) { for (let i = 0; i < n; i++) assert.ok(G.give(R, S, i, { at: w, tries: s.tries })); assert.ok(G.resolve(R, S)); assert.ok(!s.out && !s.off.includes(s.ans)); } } for (let i = 0; i < n; i++) { G.give(R, S, i, { at: s.ans, tries: s.tries }); if (i < n - 1) assert.ok(!G.resolve(R, S)); } assert.ok(G.resolve(R, S)); continue; }
      for (let i = 0; i < n; i++) { const v = G.botMove(R, i, r, real); if (v) assert.ok(G.give(R, S, i, v), s.t); } assert.ok(!/"guess"/.test(JSON.stringify(R)) || s.out || s.t === 'mirror'); G.resolve(R, S); if (s.t === 'look') { assert.ok(s.out); G.advance(R, S, r); }
    }
  }
  assert.ok(seen.every((x) => x >= 2), '見せ場'); for (const [i, s] of R.seats.entries()) { assert.equal(s.rates.length, n - 1); assert.ok(s.rate && s.asked.length >= n - 1 + (mode === 'short' ? 0 : 1)); assert.equal(s.cards.length, n === 2 || mode === 'normal' ? 2 : 1); const a = selfStyle(s), b = peerStyle(s); assert.ok(a.type && b.type); const want = (x) => x.sign.every((v, k) => v === real[i][k]); all++; if (want(a)) selfHit++; if (want(b)) peerHit++; names[a.type.name] = (names[a.type.name] || 0) + 1; } assert.equal(treasures(R.seats).length, n); for (let j = 0; j < n; j++) for (let k = 0; k < 6; k++) assert.ok(R.seats[j].rates.some((x) => x.v[k] !== null), '6項目がうまる'); check(R); games++;
}
/* 本物1人と見本3人。見本は、ほぼ決めた性格どおりのスタイルになる（合う答えがないお題では、別の答えを選ぶため、まれにずれる） */
let tried = 0, off = 0;
for (let seed = 1; seed <= 200; seed++) {
  const r = rng(seed), R = G.newRoom('ABCDE'), S = G.newSecret(); R.seats.push(G.newSeat('me', 'わたし', 'hr')); for (const x of G.SAMPLES.slice(0, 3)) R.seats.push(G.newSeat('bot' + x.n, x.n, x.role, true, G.freeLook(R))); assert.deepEqual(R.seats.slice(1).map((s) => s.role).sort(), ['staff', 'staff', 'student']); const minds = G.sampleMinds(R); assert.equal(minds[0], null); G.start(R, r); assert.equal(R.main, 0);
  for (let g = 0; R.phase !== 'end'; g++) { assert.ok(g < 900, R.phase); if (R.phase === 'pick') G.pick(R, R.main, 0); else if (R.phase === 'answer') { const ax = byId[R.topic].o.map((o) => o.ax); minds.forEach((p, i) => G.answer(R, S, i, G.likely(ax, p, r), G.likely(ax, minds[R.main], r))); G.reveal(R, S); } else if (R.phase === 'reveal' || R.step.out || ['tale', 'pairs', 'rank', 'feat'].includes(R.step.t) || R.step.t === 'mirror' && R.seats[R.step.who].grow) G.advance(R, S, r);
    else { if (R.step.t === 'clue') assert.ok(G.give(R, S, 0, { at: R.step.ans, tries: R.step.tries })); for (const i of R.seats.keys()) { const v = G.botMove(R, i, r, minds); if (v) assert.ok(G.give(R, S, i, v), R.step.t); } G.resolve(R, S); } }
  R.seats.forEach((s, i) => { const a = selfStyle(s); assert.ok(a.type && peerStyle(s).type); if (i) { tried += 4; a.sign.forEach((v, k) => { if (v !== minds[i][k]) off++; }); } });
}
/* 途中で何人か抜けても、残りの人で最後まで進む。待たずに進む（force）も混ぜる */
let left = 0; for (const mode of ['short', 'normal']) for (let n = 2; n <= 6; n++) for (let seed = 1; seed <= 200; seed++) {
  const r = rng(seed * 77 + n), R = G.newRoom('ABCDE'), S = G.newSecret(); R.mode = mode; for (let i = 0; i < n; i++) R.seats.push(G.newSeat('p' + i, 'P' + i, 'student', false, i)); G.start(R, r); const away = (i) => !R.seats[i].up, end = R.total + 14; let out = 0;
  for (let g = 0; R.phase !== 'end'; g++) {
    assert.ok(g < 1500, '止まった ' + R.phase + JSON.stringify(R.step && R.step.t)); if (out < n - 1 && r() < .03) { const i = Math.floor(r() * n); if (R.seats[i].up) { R.seats[i].up = false; out++; } }
    if (R.phase === 'step' && R.step.t === 'clue' && !R.step.out) { G.openClues(R, away); views(R); if (r() < .1) { const i = R.seats.findIndex((x) => x.up), H = JSON.parse(JSON.stringify(G.viewOf(R, i))); assert.ok(G.remakeClue(H, r)); Object.assign(R, H); G.openClues(R, away); views(R); } }
    const here = R.seats.map((_, i) => i).filter((i) => !away(i)), force = r() < .05;
    if (R.phase === 'pick') { if (away(R.main) || force) G.skip(R, S, r); else G.pick(R, R.main, Math.floor(r() * 3)); } else if (R.phase === 'answer') { if (away(R.main)) { G.skip(R, S, r); continue; } for (const i of here) G.answer(R, S, i, Math.floor(r() * 4), Math.floor(r() * 4)); assert.ok(G.allDone(R, away)); G.reveal(R, S); } else if (R.phase === 'reveal') G.advance(R, S, r);
    else { const s = R.step; if (['tale', 'pairs', 'rank', 'feat'].includes(s.t) || s.out || s.t === 'mirror' && (away(s.who) || R.seats[s.who].grow)) { G.advance(R, S, r); continue; } for (const i of here) { const v = s.t === 'clue' ? { at: s.ans, tries: s.tries } : G.botMove(R, i, r); if (v) assert.ok(G.give(R, S, i, v), s.t); if (force) break; } G.resolve(R, S, away, force); }
  } check(R); R.seats.forEach((s) => { assert.ok(portrait(s).lines.length); }); left += out;
}
console.log('途中で抜けても最後まで OK（のべ', left, '人が抜けた）');
console.log('本物1人と見本3人 OK 200 回 / 性格からのずれ', off, '/', tried); assert.ok(off / tried < .02);
const share = (v) => (v / all * 100).toFixed(0) + '%'; assert.ok(selfHit / all > .85 && peerHit / all > .85); assert.equal(Object.keys(names).length, 16);
console.log('番人戦の回数', JSON.stringify(rounds)); console.log('賞', JSON.stringify(won)); console.log('後半 OK', games, '回 / 謎', hard, '個 / 決めた性格に戻った割合 自分', share(selfHit), '仲間', share(peerHit));
const bal = {}; for (const t of TOPICS) for (const o of t.o) if (o.ax) bal[o.ax] = (bal[o.ax] || 0) + 1; console.log('お題の軸の数', JSON.stringify(bal));
