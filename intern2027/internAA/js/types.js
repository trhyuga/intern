/* 2つの見立てと、人生の樹。画面も通信も知らない。
   材料は { x: 軸の文字, w: 重み } のならび。仲間の材料には by（だれから）が付く。採点は rate（自分）と rates（仲間）に1〜5で入る */
import { byId } from './data/topics.js';
import { AXES, TYPES } from './data/types.js';
import { TREASURES } from './data/quest.js';
import { TRAITS6, HIGH, EVEN } from './data/portrait.js';
import { gap, peerAvg } from './score.js';
export const WEIGHT = { first: 1, journey: 1.5, fork: 2, power: 2.5, look: 3 };
const SIDE = {}; AXES.forEach((a, i) => { SIDE[a.l.x] = [i, 1]; SIDE[a.r.x] = [i, -1]; });
export const axisOf = (x) => SIDE[x];
export const pole = (i, v) => (v >= 0 ? AXES[i].l : AXES[i].r);
const mean = (a) => { const w = a.reduce((p, e) => p + e.w, 0); return w ? a.reduce((p, e) => p + e.v * e.w, 0) / w : 0; };
const finish = (score, sign) => ({ score, sign, type: TYPES[sign.reduce((p, s) => p * 2 + (s > 0 ? 0 : 1), 0)] });

/* 採点（1〜5が6つ）のうち、軸と同じ4つを -1〜1 に直す */
const fromRate = (v, w, by) => (v ? HIGH.map((h, i) => (v[i] === null ? null : { i, v: (v[i] - 3) / 2 * h, w, by })).filter(Boolean) : []);
const mine = (s) => [...s.log.map((l) => byId[l.id].o[l.o].ax).filter(Boolean).map((x) => ({ x, w: 1 })), ...s.ev].map((e) => ({ i: SIDE[e.x][0], v: SIDE[e.x][1], w: e.w })).concat(fromRate(s.rate, WEIGHT.look));
export function selfStyle(s) { const e = mine(s), score = AXES.map((_, i) => mean(e.filter((x) => x.i === i))); return finish(score, score.map((v) => (v ? Math.sign(v) : 1))); }
const seen = (s) => [...s.peer.map((e) => ({ by: e.by, i: SIDE[e.x][0], v: SIDE[e.x][1], w: e.w })), ...s.rates.flatMap((r) => fromRate(r.v, WEIGHT.look, r.by))];
/* 1人の大量の答えに引っぱられないよう、まず人ごとにならし、いちばん新しい材料の重みで合わせる */
export function peerStyle(s) {
  const own = selfStyle(s), all = seen(s), score = AXES.map((_, i) => { const a = all.filter((e) => e.i === i); return mean([...new Set(a.map((e) => e.by))].map((by) => { const m = a.filter((e) => e.by === by); return { v: mean(m), w: Math.max(...m.map((e) => e.w)) }; })); });
  return finish(score, score.map((v, i) => (v ? Math.sign(v) : own.sign[i])));
}
/* 印象の変化。同じ軸に、最初と最後の材料がそろう時だけ */
export function shift(s) {
  const all = seen(s); for (let i = 0; i < 4; i++) { const at = (w) => mean(all.filter((e) => e.w === w && e.i === i).map((e) => ({ v: e.v, w: 1 }))), a = at(WEIGHT.first), b = at(WEIGHT.look); if (a && b && Math.sign(a) !== Math.sign(b)) return { from: pole(i, a), to: pole(i, b) }; } return null;
}
/* 言い切る人物像。タイプ・点の高い所と低い所・食い違い・本人の答えを組み合わせる */
export function portrait(s) {
  const a = selfStyle(s), b = peerStyle(s), g = gap(s), pa = peerAvg(s), me = s.rate, salt = [...s.name].reduce((p, c) => p + c.codePointAt(0), s.look);
  const blend = TRAITS6.map((_, k) => { const a = [me && me[k], pa && pa[k]].filter((v) => v !== null && v !== undefined); return a.length ? a.reduce((p, v) => p + v, 0) / a.length : 3; }), fits = (k) => k > 3 || Math.sign(blend[k] - 3) * HIGH[k] === a.sign[k];      // タイプの文章と逆のことは言わない
  const order = TRAITS6.map((_, k) => k).filter(fits).sort((x, y) => blend[y] - blend[x]), hi = order[0], lo = order[order.length - 1], lines = [...a.type.aru];
  if (hi !== undefined && blend[hi] >= 3.5) lines.push(TRAITS6[hi].high[salt % 2]); if (lo !== undefined && lo !== hi && blend[lo] <= 2.5) lines.push(TRAITS6[lo].low[salt % 2]);
  const own = s.log.filter((l) => l.main).map((l) => ({ t: byId[l.id], o: byId[l.id].o[l.o] })), ok = own.filter(({ o }) => o.ax && SIDE[o.ax][1] === a.sign[SIDE[o.ax][0]]), proof = ok[ok.length - 1] || own[own.length - 1];
  return { a, b, one: a.type.one, lines, how: a.type.how, but: !g ? null : Math.abs(g.top.d) >= 1 ? TRAITS6[g.top.k][g.top.d > 0 ? 'up' : 'down'] : g.v < 25 ? EVEN : null, eyes: b.type !== a.type ? b.type.one : null, proof: proof ? { q: proof.t.q, t: proof.o.t, real: proof.t.real } : null };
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
