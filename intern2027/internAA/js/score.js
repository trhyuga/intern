/* 点数と順位。画面も通信も知らない。
   seat.rate = 自分の採点 / seat.rates = [{ by, v }] 仲間からの採点 / seat.asked = [{ by, hit }] 本人についての予想クイズ */
import { byId } from './data/topics.js';
const NEAR = [1, .7, .3, 0, 0], avg = (a) => (a.length ? a.reduce((p, v) => p + v, 0) / a.length : null);
/* 分担して採点するので、仲間の採点には空き（null）がある。空きは数えない */
export const closeness = (a, b) => avg(a.map((v, k) => (v === null ? null : NEAR[Math.abs(v - b[k])])).filter((v) => v !== null));
export const peerAvg = (s) => (s.rates.length ? [0, 1, 2, 3, 4, 5].map((k) => avg(s.rates.map((r) => r.v[k]).filter((v) => v !== null))) : null);
/* 採点まで終えた人（rate のある人）だけに点を出す。途中で抜けた人が、1問の正解だけで1位にならないように。
   クイズの正解率50点と、採点の近さ50点。片方しか材料がない時は、ある方だけで100点にする */
function blend(asked, near) { const q = asked.length ? asked.filter((a) => a.hit).length / asked.length : null, parts = [q, avg(near)].filter((v) => v !== null); return parts.length ? { v: Math.round(avg(parts) * 100), hit: asked.filter((a) => a.hit).length, of: asked.length, near: near.length ? Math.round(avg(near) * 100) : null } : null; }
const nearOf = (s, f = () => true) => (s.rate ? s.rates.filter((r) => f(r.by)).map((r) => closeness(r.v, s.rate)).filter((v) => v !== null) : []);
/* i が j を、どれだけ分かっていたか */
export const between2 = (seats, i, j) => (!seats[i].rate || !seats[j].rate ? null : blend(seats[j].asked.filter((a) => a.by === i), nearOf(seats[j], (b) => b === i)));
/* 見る目：i が、仲間をどれだけ分かっていたか */
export const eye = (seats, i) => (!seats[i].rate ? null : blend(seats.flatMap((s) => s.asked.filter((a) => a.by === i)), seats.flatMap((s) => nearOf(s, (b) => b === i))));
/* わかってもらえた度：仲間が i を、どれだけ分かっていたか */
export const known = (seats, i) => (!seats[i].rate ? null : blend(seats[i].asked, nearOf(seats[i])));
/* ズレ度：自分の採点と、仲間の平均の差。平均で1段ずれるごとに40、上限100。top は、いちばんズレた項目（d>0 は、仲間のほうが高い） */
export function gap(s) { const p = peerAvg(s); if (!p || !s.rate) return null; const d = p.map((v, k) => (v === null ? null : v - s.rate[k])), has = d.map((v, i) => i).filter((i) => d[i] !== null); if (!has.length) return null; const k = has.reduce((m, i) => (Math.abs(d[i]) > Math.abs(d[m]) + 1e-9 ? i : m), has[0]); return { v: Math.min(100, Math.round(avg(has.map((i) => Math.abs(d[i]))) * 40)), top: { k, d: d[k], me: s.rate[k], peer: p[k] } }; }
/* 高い順。同じ点は、同じ順位。材料のない人は入れない */
export function ranking(seats, kind) { const a = seats.map((s, i) => ({ i, r: kind === 'eye' ? eye(seats, i) : kind === 'known' ? known(seats, i) : gap(s) })).filter((x) => x.r).sort((x, y) => y.r.v - x.r.v || x.i - y.i); return a.map((x) => ({ ...x, at: a.findIndex((y) => y.r.v === x.r.v) + 1 })); }
export function team(seats) {
  const all = seats.map((_, i) => eye(seats, i)).filter(Boolean), pairs = []; for (let i = 0; i < seats.length; i++) for (let j = i + 1; j < seats.length; j++) { const a = between2(seats, i, j), b = between2(seats, j, i); if (a && b) pairs.push({ i, j, v: Math.round((a.v + b.v) / 2) }); }
  return { v: all.length ? Math.round(avg(all.map((x) => x.v))) : null, best: pairs.sort((a, b) => b.v - a.v)[0] || null };
}
/* 賞。1人に1つ。「いちばん」と言うのは、記録でほんとうにいちばんの時だけ。name 道具の名前 / faults 故障の名前 */
export function prizes(R, name, faults) {
  const S = R.seats, n = S.length, all = S.map((_, i) => i), got = all.map(() => null), log = (i) => S[i].log, give = (title, list) => { for (const [i, why] of list) if (!got[i]) got[i] = { title, why }; };
  const most = (f, min) => { const v = all.map(f), top = Math.max(...v.filter((x) => x !== null)); return top >= min ? all.filter((i) => v[i] === top) : []; }, only = (a) => (a.length < n ? a : []), sum = (a, f) => a.reduce((p, x) => p + f(x), 0);
  const fixed = (i) => R.fix[i] && `${faults[R.fix[i].fault]}を、${name(R.fix[i].item)}で直した`, asked = (i) => S[i].asked, hits = (i) => asked(i).filter((a) => a.hit).length, mine = (i) => S.flatMap((s) => s.asked.filter((a) => a.by === i));
  give('決め手の道具賞', only(R.best).filter((i) => R.fix[i]).map((i) => [i, `${name(R.fix[i].item)}の直し方が、いちばん人気だった`]));
  /* 第一印象と、旅の後で、票がいちばん動いた人 */
  const swing = all.map((i) => R.votes.map((v) => { const at = (a) => a.filter((x, j) => x === i && v.a[j] !== null && v.b[j] !== null).length; return { q: v.q, a: at(v.a), b: at(v.b), d: at(v.b) - at(v.a), full: v.b.some((x) => x !== null) }; }).filter((x) => x.full).sort((x, y) => Math.abs(y.d) - Math.abs(x.d))[0]), turned = n > 2 ? only(most((i) => (swing[i] ? Math.abs(swing[i].d) : null), 2)) : [];
  give('印象ひっくり返り賞', turned.slice(0, 2).map((i) => [i, { q: swing[i].q, a: swing[i].a, b: swing[i].b }]));
  const miss = (i) => (asked(i).length > 1 ? 1 - hits(i) / asked(i).length : null); give('読めない人賞', only(most(miss, .6)).slice(0, 2).map((i) => [i, `予想${asked(i).length}回のうち、${asked(i).length - hits(i)}回、裏切った`]));
  const aim = (i) => (mine(i).length ? mine(i).filter((a) => a.hit).length / mine(i).length : null); give('名探偵賞', only(most(aim, .3)).slice(0, 2).map((i) => [i, `予想クイズ${mine(i).length}問中、${mine(i).filter((a) => a.hit).length}問を当てた`]));
  const pair = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) pair.push({ i, j, v: sum(log(i), (l) => (log(j).some((m) => m.id === l.id && m.o === l.o) ? 1 : 0)) }); pair.sort((a, b) => b.v - a.v); const twin = pair.find((p) => !got[p.i] && !got[p.j]); if (n > 2 && twin && twin.v > 1 && twin.v === pair[0].v) for (const [a, b] of [[twin.i, twin.j], [twin.j, twin.i]]) got[a] = { title: 'まさかの双子賞', why: `${S[b].name}さんと、${twin.v}回も同じ答えだった` };
  const open = (i) => (asked(i).length > 1 ? hits(i) / asked(i).length : null); give('顔に出てる賞', only(most(open, .5)).slice(0, 2).map((i) => [i, `予想${asked(i).length}回のうち、${hits(i)}回、当てられた`]));
  const alone = (i) => sum(log(i), (l) => (S.some((s, j) => j !== i && s.log.some((m) => m.id === l.id && m.o === l.o)) ? 0 : 1)); if (n > 2) give('わが道賞', only(most(alone, 2)).slice(0, 1).map((i) => [i, `だれともかぶらない答えが、${alone(i)}回`]));
  const used = (i) => R.deeds.find((d) => d.by === i); give('持っててよかった賞', all.filter(used).map((i) => [i, `謎の途中で、${name(used(i).item)}が役に立った`]));
  give('まさかの修理賞', all.filter((i) => R.fix[i]).map((i) => [i, fixed(i)])); give('道具もち賞', all.map((i) => [i, `旅で、道具を${new Set(log(i).map((l) => byId[l.id].o[l.o].item)).size}個ひろった`])); return got;
}
/* ここまでの旅で、その人が実際にしたこと。1人1つ。道具・故障・力の名前は画面で付ける */
export function feats(R) { return R.seats.map((_, i) => { const d = R.deeds.find((x) => x.by === i), f = R.fix[i]; return f && R.best.includes(i) ? { k: 'best', ...f } : d ? { k: 'tool', ...d } : f ? { k: 'fix', ...f } : { k: 'walk' }; }); }
