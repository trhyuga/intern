/* 後半の進行のルール。R.plan に場面を並べ、R.step を1つずつ進める。画面も通信も知らない */
import { FORKS, MOVES, POWERS, LANDMARKS, TRAITS } from './data/quest.js';
import { CARDS } from './data/cards.js';
import { WEIGHT, axisOf } from './types.js';
import { HIGH } from './data/portrait.js';
export const shuffle = (a, rnd) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const range = (n) => Array.from({ length: n }, (_, i) => i), int = (v, n) => Number.isInteger(v) && v >= 0 && v < n;

export function makePlan(R, rnd) {
  const short = R.mode === 'short', forks = shuffle(range(FORKS.length), rnd), moves = shuffle(range(MOVES.length), rnd).slice(0, short ? 2 : 4), P = [{ t: 'tale', id: 'meet' }, { t: 'clue', kind: 'map' }, { t: 'fork', q: forks[0] }];
  if (!short) P.push({ t: 'clue', kind: 'machine' }, { t: 'fork', q: forks[1] });
  P.push({ t: 'tale', id: 'tower' }, ...moves.map((m, r) => ({ t: 'tower', m, set: r % 2 })), { t: 'unite' }, ...['glow', 'name', 'chest', 'shards', 'work'].map((id) => ({ t: 'tale', id })), { t: 'look' }, ...[...new Set(R.order)].map((who) => ({ t: 'mirror', who })), { t: 'pairs' }, ...['eye', 'known', 'gap', 'team'].map((k) => ({ t: 'rank', k })));
  return P;
}
/* 相手の割り当て。全員が1回ずつ選び、1回ずつ選ばれる */
const turnTo = (n, k) => range(n).map((i) => (i + 1 + (k % (n - 1))) % n);
export function enter(R, rnd) {
  const n = R.seats.length; if (R.n === R.total) R.plan = makePlan(R, rnd); let p = R.plan[R.n - R.total];
  while (p && p.t === 'mirror' && !R.seats[p.who].up && R.seats.some((s) => s.up)) { R.n++; p = R.plan[R.n - R.total]; }
  R.rev = null; R.topic = ''; R.cards = []; R.done = R.seats.map(() => false); R.step = null; if (!p) { R.phase = 'end'; R.main = -1; return; }
  const k = R.n - R.total, here = range(n).filter((i) => R.seats[i].up), step = { ...p, out: null }; R.phase = 'step'; R.main = p.t === 'mirror' ? p.who : here.length ? here[k % here.length] : R.host;
  if (p.t === 'clue') Object.assign(step, makeClue(p.kind, n, rnd), { votes: R.seats.map(() => null), tries: 0, off: [] });
  if (p.t === 'fork' || p.t === 'tower') step.to = turnTo(n, R.plan.slice(0, k).filter((x) => x.t === 'fork' || x.t === 'tower').length);
  if (p.t === 'look') { step.ask = R.seats.map((_, i) => here.filter((j) => j !== i)); step.gift = R.seats.map((_, i) => (n === 2 ? [1 - i, 1 - i] : R.mode === 'short' ? [(i + 1) % n] : [(i + 1) % n, (i + n - 1) % n])); step.deck = R.seats.map(() => shuffle(CARDS.map((c) => c.id), rnd).slice(0, 12)); }
  if (p.t === 'mirror') step.say = R.seats.map(() => null);
  R.step = step;
}
/* ───────── 手がかりの謎 ─────────
   9つの候補から1つにしぼる。どの手がかりも、欠けると答えが決まらない */
export function makeClue(kind, n, rnd) {
  for (let round = 0; round < 400; round++) {
    const ans = Math.floor(rnd() * 9); let cells, pool, see;
    if (kind === 'map') {
      cells = shuffle(range(9), rnd); const near = (a, b) => Math.abs(a % 3 - b % 3) + Math.abs(Math.floor(a / 3) - Math.floor(b / 3)) === 1; pool = [];      // cells[場所] = 目印
      for (let c = 0; c < 9; c++) { const L = `「${LANDMARKS[cells[c]]}」`; pool.push([c, `${L}と、同じ横の列にある`, (x) => x !== c && Math.floor(x / 3) === Math.floor(c / 3)], [c, `${L}と同じ横の列には、ない`, (x) => Math.floor(x / 3) !== Math.floor(c / 3)], [c, `${L}と、同じたての列にある`, (x) => x !== c && x % 3 === c % 3], [c, `${L}と同じたての列には、ない`, (x) => x % 3 !== c % 3], [c, `${L}の、すぐとなりにある`, (x) => near(x, c)], [c, `${L}の、すぐとなりではない`, (x) => !near(x, c)], [c, `${L}の場所ではない`, (x) => x !== c]); }
      const own = shuffle(range(9), rnd); see = range(n).map((i) => own.filter((_, k) => k % n === i).sort());
    } else {
      const a = shuffle(range(9), rnd); cells = a.map((v) => [v % 3, Math.floor(v / 3), rnd() < .5 ? 0 : 1, rnd() < .5 ? 0 : 1]); pool = [];
      TRAITS.forEach((t, f) => t.v.forEach((name, v) => { const w = f === 2 ? (v ? '音がしない部品' : `「${name}」と音がする部品`) : f === 3 ? `さわると${name}部品` : f === 1 ? `「${name}」の印がある部品` : `${name}の部品`; pool.push([f, `${w}は、正しく動いている`, (x) => cells[x][f] !== v], [f, `こわれているのは、${w}`, (x) => cells[x][f] === v]); }));
      for (let c = 0; c < 9; c++) pool.push([-1, `部品${'アイウエオカキクケ'[c]}は、正しく動いている`, (x) => x !== c]);
      see = range(n).map((i) => range(4).filter((f) => (n < 4 ? f % n === i : f === i % 4)));
    }
    const ok = shuffle(pool, rnd).map(([ref, text, f]) => ({ ref, text, bits: range(9).reduce((b, x) => b | (f(x) ? 1 << x : 0), 0) })).filter((c) => c.bits >> ans & 1);
    const goal = 1 << ans, alone = (set) => set.every((_, i) => set.reduce((b, c, j) => (j === i ? b : b & c.bits), 511) !== goal); let set = [], all = 511;
    for (const c of ok) { if (set.length === n) break; const next = all & c.bits; if (next === all) continue; if (set.length === n - 1 ? next !== goal : next === goal) continue; if (n > 3 && set.length < n - 2 && next.toString(2).replace(/0/g, '').length < n - set.length) continue; const t = [...set, c]; if (!alone(t) && next === goal) continue; set = t; all = next; }
    if (set.length !== n || all !== goal || !alone(set)) continue;
    /* 自分に見えている物の手がかりは、なるべく別の人へ渡す */
    let best = null, low = 99; for (let k = 0; k < 24; k++) { const o = shuffle(set, rnd), bad = o.filter((c, i) => see[i].includes(c.ref)).length; if (bad < low) { low = bad; best = o; } }
    return { cells, see, ans, clues: best.map((c) => c.text), bits: best.map((c) => c.bits) };
  }
  throw new Error('謎を作れない');
}

/* ───────── 答えを受けとる ───────── */
export const SECRET = ['fork', 'tower', 'look', 'unite'];
export function give(R, S, i, v) {
  const s = R.step; if (R.phase !== 'step' || !R.seats[i] || s.out || v === null || typeof v !== 'object') return false;
  if (s.t === 'clue') { if (!int(v.at, 9) || s.off.includes(v.at) || v.tries !== s.tries) return false; s.votes[i] = v.at; R.done[i] = true; return true; }
  if (s.t === 'mirror') { if (i !== s.who) { if (!int(v.say, 3) || s.say[i] !== null) return false; s.say[i] = v.say; return true; } const me = R.seats[i]; if (int(v.feel, 3) && me.feel === null) { me.feel = v.feel; return true; } if (['m', 'y', 'n', 't', 'h'].includes(v.grow) && me.feel !== null) { me.grow = v.grow; return true; } return false; }
  let keep = null;
  if (s.t === 'fork' || s.t === 'tower') { if (!int(v.self, 4) || !int(v.guess, 4)) return false; keep = { self: v.self, guess: v.guess }; }
  else if (s.t === 'unite') keep = {};
  else if (s.t === 'look') {
    const six = (a) => Array.isArray(a) && a.length === 6 && a.every((x) => Number.isInteger(x) && x >= 1 && x <= 5); if (!six(v.self) || !Array.isArray(v.peer) || v.peer.length !== s.ask[i].length || !v.peer.every(six)) return false;
    if (!Array.isArray(v.gift) || v.gift.length !== s.gift[i].length || new Set(v.gift).size !== v.gift.length || !v.gift.every((c) => s.deck[i].includes(c))) return false; keep = { peer: v.peer.map((a) => [...a]), self: [...v.self], gift: [...v.gift] };
  }
  if (!keep) return false; S.box[i] = keep; R.done[i] = true; return true;
}
/* そろったら結果を出す。force は、部屋主が「待たずに進む」を押した時 */
export function resolve(R, S, away = () => false, force = false) {
  const s = R.step; if (R.phase !== 'step' || s.out) return false; const all = R.seats.every((_, i) => R.done[i] || away(i)) && R.done.some(Boolean);
  if (s.t === 'clue') {
    if (force) { s.out = { skip: true }; return true; } if (!all) return false; const v = new Set(s.votes.filter((x, i) => x !== null && !away(i))); if (v.size !== 1) return false;
    if (v.has(s.ans)) { s.out = {}; return true; } s.tries++; const wrong = [...v][0], rest = range(9).filter((x) => x !== s.ans && x !== wrong && !s.off.includes(x)); s.off = [...s.off, wrong, ...(s.tries > 1 ? rest.slice(0, Math.ceil(rest.length / 2)) : [])]; s.votes = R.seats.map(() => null); R.done = R.seats.map(() => false); return true;
  }
  if (!SECRET.includes(s.t) || (!all && !force)) return false; const b = R.seats.map((_, i) => (R.done[i] ? S.box[i] || null : null)); S.box = [];
  if (s.t === 'fork' || s.t === 'tower') {
    const o = s.t === 'fork' ? FORKS[s.q].o : MOVES[s.m].o, g = s.t === 'fork' ? o : POWERS[s.set];
    b.forEach((v, i) => { if (!v) return; R.seats[i].ev.push({ x: o[v.self].x, w: 1.5 }); R.seats[s.to[i]].peer.push({ by: i, x: g[v.guess].x, w: s.t === 'fork' ? WEIGHT.fork : WEIGHT.power }); if (s.t === 'fork' && b[s.to[i]]) R.seats[s.to[i]].asked.push({ by: i, hit: b[s.to[i]].self === v.guess }); }); s.out = { self: b.map((v) => (v ? v.self : null)), guess: b.map((v) => (v ? v.guess : null)) };
  } else if (s.t === 'look') {
    b.forEach((v, i) => { if (!v) return; R.seats[i].rate = v.self; s.ask[i].forEach((to, k) => R.seats[to].rates.push({ by: i, v: v.peer[k] })); s.gift[i].forEach((to, k) => R.seats[to].cards.push({ c: v.gift[k], by: i })); }); s.out = {}; s.deck = null;
  } else s.out = {};
  return true;
}
/* 次の場面へ進めてよいか */
export const canNext = (R, i) => { const s = R.step; if (!s || (i !== R.main && i !== R.host)) return false; return ['tale', 'pairs', 'rank'].includes(s.t) ? true : s.t === 'mirror' ? R.seats[s.who].grow !== null || i === R.host : !!s.out; };
/* 一人で試すための、見本の仲間。p は4つの軸の性格（1=左、-1=右）と、負けずぎらい・マイペース（1=高い、-1=低い） */
export const SAMPLES = [{ n: '見本のミナ', role: 'staff', p: [1, -1, -1, 1, -1, -1] }, { n: '見本のソラ', role: 'student', p: [-1, -1, 1, -1, -1, 1] }, { n: '見本のレン', role: 'staff', p: [-1, 1, 1, 1, 1, 1] }, { n: '見本のハル', role: 'student', p: [1, 1, -1, -1, 1, -1] }, { n: '見本のアオ', role: 'hr', p: [1, 1, 1, 1, 1, -1] }];
/* 見本のそれぞれの性格。本物の参加者は null（見本には分からない） */
export const sampleMinds = (R) => R.seats.map((s) => (s.bot && SAMPLES.find((x) => x.n === s.name)?.p) || null);
/* 性格 p に合う選択肢。合うものが無いか、性格が分からない時は、どれか */
export function likely(axes, p, rnd) { const a = p ? axes.map((x, k) => [k, axisOf(x)]).filter(([, x]) => x && p[x[0]] === x[1]).map(([k]) => k) : []; return a.length ? a[Math.floor(rnd() * a.length)] : Math.floor(rnd() * axes.length); }
/* 性格 p の人を、1〜5で採点する */
export const rateOf = (p, rnd) => Array.from({ length: 6 }, (_, k) => { const v = p && p[k] && p[k] * (HIGH[k] || 1), r = Math.floor(rnd() * (v ? 2 : 5)); return v > 0 ? 4 + r : 1 + r; });
/* 見本の仲間の動き。who は席ごとの性格 */
export function botMove(R, i, rnd, who = null) {
  const s = R.step, r = (n) => Math.floor(rnd() * n); if (!s || s.out) return null; const like = (o, p) => likely(o.map((x) => x.x), p, rnd);
  if (s.t === 'mirror') return i !== s.who ? (s.say[i] === null && R.seats[s.who].feel !== null ? { say: r(3) } : null) : R.seats[i].feel === null ? { feel: r(3) } : R.seats[i].grow === null ? { grow: 'mynth'[r(5)] } : null;
  if (s.t === 'clue') { const v = s.votes.find((x, j) => x !== null && !R.seats[j].bot); const at = v ?? (R.seats.every((x) => x.bot) ? s.ans : null); return at === null || at === undefined || s.votes[i] === at ? null : { at, tries: s.tries }; }
  if (R.done[i]) return null; if (s.t === 'fork') return { self: like(FORKS[s.q].o, who && who[i]), guess: like(FORKS[s.q].o, who && who[s.to[i]]) }; if (s.t === 'tower') return { self: like(MOVES[s.m].o, who && who[i]), guess: like(POWERS[s.set], who && who[s.to[i]]) }; if (s.t === 'unite') return {};
  if (s.t === 'look') return { self: rateOf(who?.[i], rnd), peer: s.ask[i].map((to) => rateOf(who?.[to], rnd)), gift: s.deck[i].slice(0, s.gift[i].length) }; return null;
}
