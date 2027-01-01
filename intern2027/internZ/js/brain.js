/* すごろくのCPUの考え方。見えている情報だけで決める（サイコロの目や、相手が選んだ技をのぞくことはしない）。
   level 0 よわい … 思いつき / 1 ふつう … 目の前の得だけを見る / 2 つよい … 自分の先の周まで、何度もためして比べる
   3 達人 … ためす回数を増やし、相手への影響と、技の癖も読む。 ps は性格（persona.js） */
import { PALS, ITEMS, MOVE_POW, beats, score, places, power, aid, mapOf, SHORT, LOOT, safe, ahead, PAL_PT, TREAT, tame } from './board.js';
import { PLAIN } from './persona.js';
const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pick = (a) => a[Math.floor(Math.random() * a.length)], others = (i) => [0, 1, 2, 3].filter((j) => j !== i), TRY = [0, 0, 90, 220];

/* 技が互いにでたらめのとき、力の差から勝つ確率を出す（引き分けは振り直し） */
const WIN = {}; export function winRate(gap, edge = null) { const k = gap + '/' + edge; return WIN[k] ??= (() => { let w = 0, n = 0; for (const e of edge === null ? [MOVE_POW, 0, -MOVE_POW] : [edge]) for (let a = 1; a < 7; a++) for (let b = 1; b < 7; b++) { const d = a - b + gap + e; if (d) { n++; if (d > 0) w++; } } return n ? w / n : 0.5; })(); }
const gapOf = (B, i, o) => power(B, i) + aid(B, i, o) - power(B, o) - aid(B, o, i);
/* 仲間1匹の値打ち。点のほか、残りの周に受ける得を足す */
function palWorth(B, k) { const t = Math.max(0, B.turns - B.turn + 1); return (B.rule === 'festa' ? PAL_PT + 10 : PAL_PT) + { duck: 1.6, cat: 3, tanu: 2, frog: 3.2, ghost: 1.3, crane: 2.4, capy: 3, daru: 1.8 }[k] * t; }
/* 相手を1点へこませることの値打ち。上位の相手ほど高い */
const hurt = (B, i, o, ps) => { const r = places(B); return (r[o] === 1 ? 0.75 * ps.hunt : r[o] < r[i] ? 0.5 : 0.25); };
function battleGain(B, i, o, ps) {
  const p = winRate(gapOf(B, i, o)), h = hurt(B, i, o, ps), prize = (a, b) => (B.pals[b].length && !safe(B, b) ? Math.max(...B.pals[b].map((k) => palWorth(B, k))) - (B.pals[a].length > 1 ? Math.min(...B.pals[a].map((k) => palWorth(B, k))) : 0) : Math.min(LOOT, B.coins[b])), king = B.short ? 6 : 10, raid = (a, b) => (B.rule === 'raid' && !B.once[a] && score(B, b) > score(B, a) ? 20 : 0), up = Math.max(0, prize(i, o)) + raid(i, o), dn = Math.max(0, prize(o, i)) + raid(o, i);
  return p * (up * (1 + h) + (o === B.king ? king : 0)) - (1 - p) * (dn * (1 + h * 0.5) * ps.care + (i === B.king ? king : 0));
}

/* 自分1人の動きを、残りの周（最大3周）だけ先までためす。とれた点の増えかたを返す */
function trek(B, i, o = {}) {
  const N = mapOf(B).nodes, st = B.stamps[i].slice(), wild = new Set(Object.keys(B.wild)); let at = o.at ?? B.pos[i], gold = B.rule === 'gold' && !B.once[i], coins = o.coins ?? B.coins[i], left = o.left, half = o.half ?? B.half[i], v = 0, pals = B.pals[i].length, turn = B.turn, forced = o.fork;
  const crane = B.pals[i].includes('crane') ? 4 : 0, daru = B.pals[i].includes('daru'), extra = (B.pals[i].includes('duck') ? 1 : 0) + (B.short ? SHORT.plus : 0), price = B.price.slice(), base = coins, end = Math.min(B.turns, B.turn + 2);
  const bath = (k) => { if (st[k]) return; const c = Math.max(1, Math.ceil(price[k] * (half ? 0.5 : 1) * (turn === B.turns ? 0.5 : 1)) - crane); if (coins < c) return; if (o.skip === k) { o.skip = -1; return; } coins -= c; half = 0; st[k] = 1; v += gold ? 40 : 20; gold = false; if (st.every(Boolean)) v += 15; };
  const walk = (n, slid) => {
    while (n-- > 0) { const nx = N[at].next; let c = 0; if (nx.length > 1) { if (forced !== undefined) { c = forced; forced = undefined; } else c = rint(0, 1); } at = nx[c]; const k = N[at].k; if (k === 's') coins += 8; if (k[0] === 'b') bath(+k[1]); if (wild.has(String(at)) && pals < 2) { pals += 0.5; v += 11; wild.delete(String(at)); } const t = B.traps[at]; if (t !== undefined && t !== i && !daru) { coins = Math.max(0, coins - 5); return; } }
    const k = N[at].k, big = turn > B.turns - 2 ? 2 : 1; if (k === 'c') coins += 3 * big; else if (k === 'x' && !daru) coins = Math.max(0, coins - 3 * big); else if (k === 'i') v += 4; else if (k === '?') v += 2; else if (k === 'w') coins += 5; else if (k === 'z') at = rint(0, N.length - 1); else if (k === 'v') v += o.duel || 0; else if (k === 'y' && !slid) walk(2, true);
  };
  if (left !== undefined) walk(left); for (turn++; turn <= end; turn++) { coins += 5; price.forEach((_, k) => { if (Math.random() < 0.35) price[k] += 3; }); if (wild.size < 1) wild.add(String(rint(1, N.length - 1))); walk(rint(1, 6) + extra); }
  return v + (coins - base);
}
const mean = (n, f) => { let s = 0; for (let k = 0; k < n; k++) s += f(); return s / n; };

/* サイコロを振る前：道具を使うかどうか */
export function roll(B, i, level, ps = PLAIN) {
  const it = [...new Set(B.items[i])]; if (!it.length) return {}; const last = B.turn === B.turns;
  const foes = others(i).sort((a, b) => score(B, b) - score(B, a)), near = (to) => { const N = mapOf(B).nodes; let n = to, d = 0; do { n = N[n].next[0]; d++; } while (d < 30 && !(N[n].k[0] === 'b' && !B.stamps[i][+N[n].k[1]])); return d; };
  if (level < 2 || Math.random() < ps.whim) {
    if (Math.random() > (last ? 0.9 : [0.3, 0.55, 0.7, 0.7][level])) return {}; const t = pick(it), to = level ? foes[0] : pick(foes); if (t === 'pick') return { item: t, val: level ? Math.min(6, near(B.pos[i])) : rint(1, 6) }; if (t === 'half' && B.half[i]) return {};
    if (t === 'hook') { const r = foes.filter((j) => B.pals[j].length && !safe(B, j) && !B.pals[j].includes('ghost')); return r.length ? { item: t, to: r[0] } : {}; } return { item: t, to };
  }
  const n = TRY[level], plus = B.plus[i] + (B.pals[i].includes('duck') ? 1 : 0), duel = Math.max(0, ...foes.map((o) => battleGain(B, i, o, ps))) * 0.9, sim = (f, o) => mean(n, () => trek(B, i, { left: f() + plus, duel, ...o })), d6 = () => rint(1, 6), zero = sim(d6), opt = [], stay = last ? 0 : 2.2, add = (v, a) => opt.push([v, a]), rel = (o) => 1 + hurt(B, i, o, ps);
  for (const t of it) {
    if (t === 'geta') add(sim(() => d6() + d6()) - zero - stay, { item: t });
    else if (t === 'pick') for (let v = 1; v < 7; v++) add(sim(() => v) - zero - stay - 1, { item: t, val: v });
    else if (t === 'half') { if (!B.half[i]) add(sim(d6, { half: 1 }) - zero - stay * 0.6, { item: t }); }
    else if (t === 'soap') { const N = mapOf(B).nodes, me = B.pos[i], back = foes.filter((o) => { let q = B.pos[o]; for (let k = 0; k < 6; k++) { q = N[q].next[0]; if (q === me) return true; } return false; }); add((back.length * 5.5 - stay) * ps.prank, { item: t }); }
    else if (t === 'mist') for (const o of foes) { if (level > 2 && B.pals[o].includes('ghost')) continue; const cost = mean(n / 3, () => trek(B, o, { left: d6() })) - mean(n / 3, () => trek(B, o, { left: rint(1, 3) })); add((cost * hurt(B, i, o, ps) * 1.2 + 1.5 - stay) * ps.prank, { item: t, to: o }); }
    else if (t === 'hook') for (const o of foes) { if (B.pals[o].includes('ghost')) continue; const g = B.pals[o].length && !safe(B, o) ? Math.max(...B.pals[o].map((k) => palWorth(B, k))) - (B.pals[i].length > 1 ? Math.min(...B.pals[i].map((k) => palWorth(B, k))) : 0) : 4; add((g * rel(o) - stay * 2) * (0.5 + ps.prank * 0.5), { item: t, to: o }); }
    else if (t === 'gong') for (const o of foes) add(battleGain(B, i, o, ps) * (0.5 + ps.act * 0.5) - stay, { item: t, to: o });
    else if (t === 'swap') for (const o of foes) { if (B.pals[o].includes('ghost')) continue; const g = sim(d6, { at: B.pos[o] }) - zero, h = level > 2 ? mean(n / 3, () => trek(B, o, { left: d6() })) - mean(n / 3, () => trek(B, o, { left: d6(), at: B.pos[i] })) : 0; add(g + h * hurt(B, i, o, ps) - stay, { item: t, to: o }); }
  }
  opt.sort((a, b) => b[0] - a[0]); return opt.length && opt[0][0] > 0.8 ? opt[0][1] : {};
}

/* 出目を見たあとの切り札。0: 1つへらす / 1: そのまま / 2: 1つふやす */
export function tune(B, i, level, ps = PLAIN) {
  const d = B.dice[i], rest = B.turns - B.turn, duel = Math.max(0, ...others(i).map((o) => battleGain(B, i, o, ps))) * 0.9; if (!level) return Math.random() < 0.15 ? pick([0, 2]) : 1;
  if (level < 2) { const V = { c: 3, x: -3, i: 3, v: 2, '?': 1, w: 3, z: -2, y: 0, s: 8, b: 1 }, v = [-1, 0, 1].map((k) => V[ahead(B, i, Math.max(1, d + k)).k[0]]), m = Math.max(...v); return m - v[1] > (rest ? 3 : 1) ? v.indexOf(m) : 1; }
  const n = TRY[level] * 2, v = [-1, 0, 1].map((k) => mean(n, () => trek(B, i, { left: Math.max(1, d + k), duel }))), m = Math.max(...v); return m - v[1] > 1.5 + Math.min(3, rest) * (B.adj[i] > 1 ? 0.5 : 1.1) ? v.indexOf(m) : 1;
}

/* 進む途中の質問 */
export function answer(B, i, q, level, ps = PLAIN) {
  const n = TRY[level], wild = Math.random() < ps.whim, last = B.turn === B.turns;
  if (q.type === 'bath') { if (level < 2) return last || q.cost <= [18, 24][level] || Math.random() < 0.25 ? 0 : 1; if (last) return 0; const left = B.left; return mean(n, () => trek(B, i, { left, coins: B.coins[i] - q.cost, half: 0 })) + (B.stamps[i].reduce((a, b) => a + b, 0) === 4 ? 35 : 20) - q.cost > mean(n, () => trek(B, i, { left })) ? 0 : 1; }
  if (q.type === 'fork') { if (!level || wild) return rint(0, 1); if (level < 2) return B.stamps[i].filter(Boolean).length > 3 || B.coins[i] < 6 ? rint(0, 1) : 0; const duel = Math.max(0, ...others(i).map((o) => battleGain(B, i, o, ps))); return mean(n * 1.5, () => trek(B, i, { left: B.left, fork: 0, duel })) >= mean(n * 1.5, () => trek(B, i, { left: B.left, fork: 1, duel })) ? 0 : 1; }
  if (q.type === 'duel') {
    if (!level || wild) return Math.random() < 0.5 * ps.act || q.who.at(-1) >= 0 ? rint(0, q.who.filter((o) => o >= 0).length - 1) : q.who.length - 1;
    const v = q.who.map((o, k) => [o < 0 ? (1 - ps.act) * 6 : level < 2 ? gapOf(B, i, o) * 2 + B.pals[o].length * 3 : battleGain(B, i, o, ps), k]).sort((a, b) => b[0] - a[0]); return v[0][1];
  }
  if (q.type === 'loot') { if (!level) return rint(0, q.op.length - 1); const o = B.fight ? B.fight.w[1 - B.fight.win] : -1, low = B.pals[i].length > 1 ? Math.min(...B.pals[i].map((k) => palWorth(B, k))) : 0, coin = Math.min(LOOT, o < 0 ? LOOT : B.coins[o]), v = q.pals.map((k, m) => [(palWorth(B, k) - low) * (0.6 + ps.pal * 0.4), m]); v.push([coin, q.pals.length]); return v.sort((a, b) => b[0] - a[0])[0][1]; }
  if (q.type === 'meet') {      // なつく率と値打ちを比べて、おもてなしするか決める
    const end = q.op.length - 1, low = B.pals[i].length > 1 ? Math.min(...B.pals[i].map((k) => palWorth(B, k))) : 0, w = (palWorth(B, q.pal) - low) * (0.6 + ps.pal * 0.4); if (!level) return rint(0, q.rich ? 1 : 0); if (w <= 0) return end;
    return q.rich && w * (tame(B, i, q.pal, true) - tame(B, i, q.pal)) / 100 > TREAT.cost * (B.coins[i] > 15 ? 0.7 : 1) ? 1 : 0;
  }
  if (q.type === 'pal') { if (!level) return rint(0, 2); const v = B.pals[i].map((k, m) => [palWorth(B, k), m]).sort((a, b) => a[0] - b[0])[0]; return palWorth(B, q.pal) > v[0] ? v[1] : 2; }
  if (q.type === 'final') {
    if (level < 2) return rint(0, 2); const top = others(i).sort((a, b) => score(B, b) - score(B, a)), save = B.rule, val = (j, r) => { B.rule = r; B.turn = B.turns; const s = mean(n / 2, () => trek(B, j, { left: rint(1, 6), coins: B.coins[j] + 6 })); B.rule = save; return s; };
    const gold = val(i, 'gold') - Math.max(...top.map((j) => val(j, 'gold'))) * 0.8, raid = Math.max(...top.map((o) => winRate(gapOf(B, i, o)))) * 20 - 5, festa = (B.pals[i].length - B.pals[top[0]].length) * 10 + 3, v = [gold, raid, festa]; return v.indexOf(Math.max(...v));
  }
  return 0;
}

/* バトルの技。弱いほど得意技にたよる。達人は、相手が見せた技の並びから次を読む */
export function move(B, i, o, level, ps = PLAIN) {
  const habit = [0.7, 0.5, 0.25, 0.08][level]; if (ps.fav >= 0 && Math.random() < habit) return ps.fav; const H = B.hist[o]; if (level < 2 || H.length < 2) return rint(0, 2);
  const w = [1, 1, 1], now = H.at(-1); H.forEach(([h], k) => { w[h] += 0.35 + k / H.length * 0.4; }); for (let k = 0; k < H.length - 1; k++) { if (H[k][1] === now[1]) w[(now[0] + (H[k + 1][0] - H[k][0]) + 3) % 3] += 0.9; if (H[k][0] === now[0]) w[H[k + 1][0]] += 0.7; }      // 勝った後・負けた後の変えかたと、同じ技の次
  const s = w[0] + w[1] + w[2], best = w.indexOf(Math.max(...w)), sure = w[best] / s; if (Math.random() > (level > 2 ? 0.35 + sure : sure)) return rint(0, 2); return [0, 1, 2].find((m) => beats(m, best));
}
