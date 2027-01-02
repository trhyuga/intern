/* 2つの見立てと、人生の樹。画面も通信も知らない。
   材料は { x: 軸の文字, w: 重み } のならび。仲間の材料には by（だれから）が付く */
import { byId } from './data/topics.js';
import { AXES, TYPES } from './data/types.js';
import { TREASURES } from './data/quest.js';
export const WEIGHT = { first: 1, journey: 1.5, fork: 2, power: 2.5, look: 3 };
const SIDE = {}; AXES.forEach((a, i) => { SIDE[a.l.x] = [i, 1]; SIDE[a.r.x] = [i, -1]; });
export const axisOf = (x) => SIDE[x];
export const pole = (i, v) => (v >= 0 ? AXES[i].l : AXES[i].r);
const NEAR = 0.3;                                            // これより差が小さい軸は「両方を持つ」
const mean = (a) => { const w = a.reduce((p, e) => p + e.w, 0); return w ? a.reduce((p, e) => p + e.v * e.w, 0) / w : 0; };
const finish = (score, sign) => ({ score, sign, both: score.map((v) => Math.abs(v) < NEAR), type: TYPES[sign.reduce((p, s) => p * 2 + (s > 0 ? 0 : 1), 0)] });

const mine = (s) => [...s.log.map((l) => byId[l.id].o[l.o].ax).filter(Boolean).map((x) => ({ x, w: 1 })), ...s.ev].map((e) => ({ i: SIDE[e.x][0], v: SIDE[e.x][1], w: e.w, pick: e.pick }));
/* 本人に、2つの文から選んでもらう軸。材料が少ないか、差が小さいもの */
export const unsure = (s) => { const e = mine(s); return AXES.map((_, i) => i).filter((i) => { const a = e.filter((x) => x.i === i); return a.reduce((p, x) => p + x.w, 0) < 2 || Math.abs(mean(a)) < NEAR; }); };
export function selfStyle(s) {
  const e = mine(s), score = AXES.map((_, i) => mean(e.filter((x) => x.i === i)));
  const sign = score.map((v, i) => { const p = e.find((x) => x.i === i && x.pick); return p ? p.v : v ? Math.sign(v) : 1; }); return finish(score, sign);      // 迷った軸は、本人が選んだほう
}
/* 1人の大量の答えに引っぱられないよう、まず人ごとにならし、いちばん新しい材料の重みで合わせる */
export function peerStyle(s) {
  const own = selfStyle(s), score = AXES.map((_, i) => { const a = s.peer.map((e) => ({ by: e.by, i: SIDE[e.x][0], v: e.v ?? SIDE[e.x][1], w: e.w })).filter((e) => e.i === i); return mean([...new Set(a.map((e) => e.by))].map((by) => { const m = a.filter((e) => e.by === by); return { v: mean(m), w: Math.max(...m.map((e) => e.w)) }; })); });
  return finish(score, score.map((v, i) => (v ? Math.sign(v) : own.sign[i])));
}
/* 印象の変化。同じ軸に、最初と最後の材料がそろう時だけ */
export function shift(s) {
  for (let i = 0; i < 4; i++) { const at = (w) => mean(s.peer.filter((e) => e.w === w && SIDE[e.x][0] === i).map((e) => ({ v: e.v ?? SIDE[e.x][1], w: 1 }))), a = at(WEIGHT.first), b = at(WEIGHT.look); if (a && b && Math.sign(a) !== Math.sign(b)) return { from: pole(i, a), to: pole(i, b) }; } return null;
}
/* 根と花は、本当にあったことから。つぼみは「もしも」から。数や大きさでは比べない */
export function tree(s) {
  const own = s.log.filter((l) => l.main).map((l) => ({ ...l, t: byId[l.id], a: byId[l.id].o[l.o] })), has = (real, k) => own.some((l) => l.t.real === real && l.a.k === k);
  return { roots: [0, 1, 2, 3].map((c) => own.find((l) => l.t.real && l.ch === c) || null), state: Object.fromEntries(['m', 'y', 'n', 't', 'h'].map((k) => [k, s.grow === k || has(true, k) ? 2 : has(false, k) ? 1 : 0])), grow: s.grow };
}
/* 仕事の宝物。いちばん多いかけらから。同じ言葉が重ならないように配る */
export function treasures(seats) {
  const used = new Set(); return seats.map((s) => { const n = {}; for (const l of s.log) { const k = byId[l.id].o[l.o].k; n[k] = (n[k] || 0) + (l.main ? 1.5 : 1); }
    const order = Object.keys(TREASURES).sort((a, b) => (n[b] || 0) - (n[a] || 0)); for (const k of order.slice(0, 3)) for (let v = 0; v < 2; v++) if (!used.has(k + v)) { used.add(k + v); return { k, t: TREASURES[k][v] }; } return { k: order[0], t: TREASURES[order[0]][0] }; });
}
