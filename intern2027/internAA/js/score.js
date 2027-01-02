/* 点数と順位。画面も通信も知らない。
   seat.rate = 自分の採点 / seat.rates = [{ by, v }] 仲間からの採点 / seat.asked = [{ by, hit }] 本人についての予想クイズ */
const NEAR = [1, .7, .3, 0, 0], avg = (a) => (a.length ? a.reduce((p, v) => p + v, 0) / a.length : null);
export const closeness = (a, b) => avg(a.map((v, k) => NEAR[Math.abs(v - b[k])]));
export const peerAvg = (s) => (s.rates.length ? [0, 1, 2, 3, 4, 5].map((k) => avg(s.rates.map((r) => r.v[k]))) : null);
/* 採点まで終えた人（rate のある人）だけに点を出す。途中で抜けた人が、1問の正解だけで1位にならないように。
   クイズの正解率50点と、採点の近さ50点。片方しか材料がない時は、ある方だけで100点にする */
function blend(asked, near) { const q = asked.length ? asked.filter((a) => a.hit).length / asked.length : null, parts = [q, avg(near)].filter((v) => v !== null); return parts.length ? { v: Math.round(avg(parts) * 100), hit: asked.filter((a) => a.hit).length, of: asked.length, near: near.length ? Math.round(avg(near) * 100) : null } : null; }
const nearOf = (s, f = () => true) => (s.rate ? s.rates.filter((r) => f(r.by)).map((r) => closeness(r.v, s.rate)) : []);
/* i が j を、どれだけ分かっていたか */
export const between2 = (seats, i, j) => (!seats[i].rate || !seats[j].rate ? null : blend(seats[j].asked.filter((a) => a.by === i), nearOf(seats[j], (b) => b === i)));
/* 見る目：i が、仲間をどれだけ分かっていたか */
export const eye = (seats, i) => (!seats[i].rate ? null : blend(seats.flatMap((s) => s.asked.filter((a) => a.by === i)), seats.flatMap((s) => nearOf(s, (b) => b === i))));
/* わかってもらえた度：仲間が i を、どれだけ分かっていたか */
export const known = (seats, i) => (!seats[i].rate ? null : blend(seats[i].asked, nearOf(seats[i])));
/* ズレ度：自分の採点と、仲間の平均の差。平均で1段ずれるごとに40、上限100。top は、いちばんズレた項目（d>0 は、仲間のほうが高い） */
export function gap(s) { const p = peerAvg(s); if (!p || !s.rate) return null; const d = p.map((v, k) => v - s.rate[k]), k = d.reduce((m, v, i) => (Math.abs(v) > Math.abs(d[m]) + 1e-9 ? i : m), 0); return { v: Math.min(100, Math.round(avg(d.map(Math.abs)) * 40)), top: { k, d: d[k], me: s.rate[k], peer: p[k] } }; }
/* 高い順。同じ点は、同じ順位。材料のない人は入れない */
export function ranking(seats, kind) { const a = seats.map((s, i) => ({ i, r: kind === 'eye' ? eye(seats, i) : kind === 'known' ? known(seats, i) : gap(s) })).filter((x) => x.r).sort((x, y) => y.r.v - x.r.v || x.i - y.i); return a.map((x) => ({ ...x, at: a.findIndex((y) => y.r.v === x.r.v) + 1 })); }
export function team(seats) {
  const all = seats.map((_, i) => eye(seats, i)).filter(Boolean), pairs = []; for (let i = 0; i < seats.length; i++) for (let j = i + 1; j < seats.length; j++) { const a = between2(seats, i, j), b = between2(seats, j, i); if (a && b) pairs.push({ i, j, v: Math.round((a.v + b.v) / 2) }); }
  return { v: all.length ? Math.round(avg(all.map((x) => x.v))) : null, best: pairs.sort((a, b) => b.v - a.v)[0] || null };
}
