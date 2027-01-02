/* 後半の進行のルール。R.plan に場面を並べ、R.step を1つずつ進める。画面も通信も知らない */
import { FORKS, MOVES, LANDMARKS, TRAITS, VOTES, TOOLS } from './data/quest.js';
import { byId } from './data/topics.js';
import { CARDS } from './data/cards.js';
import { WEIGHT, axisOf } from './types.js';
import { HIGH } from './data/portrait.js';
export const shuffle = (a, rnd) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const range = (n) => Array.from({ length: n }, (_, i) => i), int = (v, n) => Number.isInteger(v) && v >= 0 && v < n;

/* 出発の前。だれも相手を知らないうちに、第一印象で指をさす */
export function makeIntro(R, rnd) { const q = shuffle(range(VOTES.length), rnd).slice(0, 2); return [{ t: 'tale', id: 'start' }, ...q.map((k) => ({ t: 'vote', qs: [k] }))]; }
export function makePlan(R, rnd) {
  const short = R.mode === 'short', forks = shuffle(range(FORKS.length), rnd), zero = shuffle([0, 1], rnd), P = [{ t: 'tale', id: 'meet' }, { t: 'clue', kind: 'map' }, { t: 'fork', q: forks[0] }];
  if (!short) P.push({ t: 'clue', kind: 'machine' }, { t: 'fork', q: forks[1] });
  P.push({ t: 'tale', id: 'tower' }, { t: 'tower', m: short ? zero[0] : 0 }, { t: 'tale', id: 'past' }, { t: 'unite' }, { t: 'tale', id: 'chest' }, { t: 'feat' }, { t: 'look' }, ...[...new Set(R.order)].map((who) => ({ t: 'mirror', who })), ...(short ? [] : [{ t: 'pairs' }]), { t: 'vote', qs: R.votes.map((v) => v.q), again: true }, ...['work', 'eye', 'gap', 'prize', 'team'].map((k) => ({ t: 'rank', k })), { t: 'tale', id: 'work' });
  return P;
}
const ownItems = (s) => [...new Set(s.log.map((l) => byId[l.id].o[l.o].item))];
/* 4人以上では、仲間1人につき3項目ずつ。見る人ごとに分担して、6項目が全部うまるようにする */
const HALF = [[0, 2, 4], [1, 3, 5]], ALL6 = [0, 1, 2, 3, 4, 5];
/* 相手の割り当て。全員が1回ずつ選び、1回ずつ選ばれる */
const turnTo = (n, k) => range(n).map((i) => (i + 1 + (k % (n - 1))) % n);
export function enter(R, rnd) {
  const n = R.seats.length; if (R.n === R.total) R.plan = makePlan(R, rnd); let p = R.n < 0 ? R.intro[R.n + R.intro.length] : R.plan[R.n - R.total];
  while (p && p.t === 'mirror' && !R.seats[p.who].up && R.seats.some((s) => s.up)) { R.n++; p = R.plan[R.n - R.total]; }
  R.rev = null; R.topic = ''; R.cards = []; R.done = R.seats.map(() => false); R.step = null; if (!p) { R.phase = 'end'; R.main = -1; return; }
  const k = R.n < 0 ? 0 : R.n - R.total, here = range(n).filter((i) => R.seats[i].up), step = { ...p, out: null }; R.phase = 'step'; R.main = p.t === 'mirror' ? p.who : R.n < 0 && R.seats[R.order[0]].up ? R.order[0] : here.length ? here[k % here.length] : R.host;
  if (p.t === 'clue') Object.assign(step, makeClue(p.kind, n, rnd), { votes: R.seats.map(() => null), tries: 0, off: [], left: 1, used: [], open: range(n).filter((i) => R.seats[i].bot) });
  if (p.t === 'fork' || p.t === 'tower') step.to = turnTo(n, R.plan.slice(0, k).filter((x) => x.t === 'fork' || x.t === 'tower').length);
  if (p.t === 'tower') { R.fight ||= newFight(R, here.length || 1); step.round = ++R.fight.round; step.aim = here.length ? here[R.fight.round % here.length] : 0; }
  if (p.t === 'look') { step.ask = R.seats.map((_, i) => here.filter((j) => j !== i)); step.part = step.ask.map((a, i) => a.map((j) => (here.length < 4 ? ALL6 : HALF[here.filter((x) => x !== j).indexOf(i) % 2]))); step.gift = R.seats.map((_, i) => (n === 2 ? [1 - i, 1 - i] : R.mode === 'short' ? [(i + 1) % n] : [(i + 1) % n, (i + n - 1) % n])); step.deck = R.seats.map(() => shuffle(CARDS.map((c) => c.id), rnd).slice(0, 12)); }
  if (p.t === 'mirror') step.say = R.seats.map(() => null);
  R.step = step;
}
/* ───────── 番人との戦い ─────────
   1人の1回ぶんは、3つの合計。どれも、ここまでの旅で決まる。
   自分理解 6〜16：前半で答えてきた自分に合う動きほど強い（4つの動きの中で、いちばん合う=16、いちばん遠い=6）
   道具     3/7/15：拾った時の答えで種類が決まる。番人に響く種類=15、響かない=7、正反対=3。1つの道具は1回だけ
   仲間理解 10/16/20：動きを当てると連携。戦う前までの予想の正解率が高い人ほど強い。読んだ人と読まれた人に半分ずつ。ため息をあびた人を当てると2倍
   ゲージは 80（通常120）×人数。残りが UNIT×人数になるか、番人の場面が尽きたら、最後のひと押しへ */
export const UNIT = 10;
const sharpOf = (R, i) => { const a = R.seats.flatMap((s) => s.asked.filter((x) => x.by === i)), q = a.length ? a.filter((x) => x.hit).length / a.length : 0; return { link: q >= .5 ? 20 : q >= .25 ? 16 : 10, hit: a.filter((x) => x.hit).length, of: a.length }; };
const leanOf = (s) => { const v = [0, 0, 0, 0]; for (const x of [...s.log.map((l) => byId[l.id].o[l.o].ax), ...s.ev.map((e) => e.x)]) if (x) { const [k, d] = axisOf(x); v[k] += d; } return v; };
const kitOf = (s) => { const m = new Map(); for (const l of [...s.log].reverse()) { const o = byId[l.id].o[l.o]; if (!m.has(o.item) || (!m.get(o.item) && o.ax)) m.set(o.item, o.ax || ''); } return [...m].map(([item, ax]) => ({ item, ax })); };
function newFight(R, crew) { const max = UNIT * crew * (R.mode === 'short' ? 8 : 12); return { crew, max, hp: max, round: 0, acts: R.seats.map((s, i) => ({ own: 0, tool: 0, read: 0, led: 0, last: 0, reads: 0, leds: 0, cheers: 0, fits: 0, tools: 0, moves: [], lean: leanOf(s), kit: kitOf(s), used: [], ...sharpOf(R, i) })) }; }
/* まだ使っていない道具。拾ったのが新しい順に8つまで */
export const kitLeft = (F, i) => F.acts[i].kit.filter((k) => !F.acts[i].used.includes(k.item)).slice(0, 8);
export function fitOf(lean, o, k) { const v = o.map((x) => { const [a, d] = axisOf(x.x); return lean[a] * d; }), lo = Math.min(...v), hi = Math.max(...v); return hi === lo ? (hi > 0 ? 16 : 11) : Math.round(6 + 10 * (v[k] - lo) / (hi - lo)); }
export function toolPower(ax, weak) { if (ax && weak.includes(ax)) return 15; if (!ax) return 7; const [a, d] = axisOf(ax); return [...weak].some((w) => axisOf(w)[0] === a && axisOf(w)[1] === -d) ? 3 : 7; }
function strike(R, s, b) {
  const F = R.fight, m = MOVES[s.m], was = F.hp, on = b.filter(Boolean).length, each = (x) => Math.round(x * Math.max(1, F.crew / on)), link = b.map((v, i) => !!v && !!b[s.to[i]] && b[s.to[i]].self === v.guess);      // 人が抜けた分は、残った人の力が増える
  const hits = b.map((v, i) => { if (!v) return null; const A = F.acts[i], k = v.item ? A.kit.find((x) => x.item === v.item) : null, fit = fitOf(A.lean, m.o, v.self), pow = k ? toolPower(k.ax, m.weak) : 0, h = { fit, pow, own: each(fit), tool: each(pow), read: 0, led: 0, item: v.item || null, ax: k ? k.ax : '' }; A.own += h.own; A.tool += h.tool; A.moves.push([s.m, v.self]); if (fit >= 13) A.fits++; if (pow >= 15) A.tools++; if (k) A.used.push(k.item); return h; });
  link.forEach((ok, i) => { if (!ok) return; const j = s.to[i], x = F.acts[i].link / 2 * (j === s.aim ? 2 : 1); hits[i].read += x; hits[j].led += x; F.acts[i].read += x; F.acts[i].reads++; F.acts[j].led += x; F.acts[j].leds++; if (j === s.aim) F.acts[i].cheers++; });
  const dmg = hits.map((h) => (h ? h.own + h.tool + h.read + h.led : 0)), sum = dmg.reduce((a, x) => a + x, 0), floor = UNIT * F.crew; let next = s.m + 1; if (R.mode === 'short') next = Math.max(2, next); F.hp = Math.max(floor, was - sum);
  const broke = F.hp > floor && next >= MOVES.length; if (broke) F.hp = floor; else if (F.hp > floor) R.plan.splice(R.n - R.total + 1, 0, { t: 'tower', m: next });
  return { was, dmg, link, hits, broke };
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
      TRAITS.forEach((t, f) => t.v.forEach((name, v) => { const w = f === 2 ? (v ? '音がしない部品' : `「${name}」と音がする部品`) : f === 3 ? (v ? 'さわると、ひんやりする部品' : 'さわると、あたたかい部品') : f === 1 ? `「${name}」の印がある部品` : `${name}の部品`; pool.push([f, `${w}は、正しく動いている`, (x) => cells[x][f] !== v], [f, `こわれているのは、${w}`, (x) => cells[x][f] === v]); }));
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

/* 手がかりは、本人だけが見る。見本の仲間と、いなくなった人の分だけ、みんなに見せる（open）。変わった時に true */
export function openClues(R, away = () => false) { const s = R.step; if (!s || s.t !== 'clue') return false; const a = range(R.seats.length).filter((i) => R.seats[i].bot || away(i)), same = JSON.stringify(a) === JSON.stringify(s.open); s.open = a; return !same; }
/* i さんの画面に見えている、場所（地図）や特徴（部品） */
export function sight(s, i) { return new Set(s.tries > 0 || s.out || s.lit ? range(9) : s.see.flatMap((a, j) => (j === i || s.open.includes(j) ? a : []))); }
/* i さんに配る部屋の様子。ほかの人の手がかりと、見えていない所と、正解を抜く */
export function viewOf(R, i) {
  const s = R.step; if (R.phase !== 'step' || !s || s.t !== 'clue') return R; const see = sight(s, i), step = { ...s }; delete step.bits; step.clues = s.clues.map((c, j) => (!s.out && (j === i || s.open.includes(j)) ? c : null));
  if (!s.out) { delete step.ans; step.cells = s.cells.map((c, k) => (s.kind === 'map' ? (see.has(k) ? c : null) : c.map((v, f) => (see.has(f) ? v : null)))); } return { ...R, step };
}
/* 引きついだ人は、ほかの人の手がかりを知らない。同じ種類の謎を、作り直す */
export function remakeClue(R, rnd = Math.random) { const s = R.step; if (R.phase !== 'step' || !s || s.t !== 'clue' || s.out) return false; Object.assign(s, makeClue(s.kind, R.seats.length, rnd), { votes: R.seats.map(() => null), tries: 0, off: [], lit: false, left: 1, used: [], open: [] }); R.done = R.seats.map(() => false); return true; }

/* ───────── 答えを受けとる ───────── */
export const SECRET = ['fork', 'tower', 'look', 'unite', 'vote'];
export function give(R, S, i, v) {
  const s = R.step; if (R.phase !== 'step' || !R.seats[i] || s.out || v === null || typeof v !== 'object') return false;
  if (s.t === 'clue' && v.tool !== undefined) return useTool(R, i, v.tool);
  if (s.t === 'clue') { if (!int(v.at, 9) || s.off.includes(v.at) || v.tries !== s.tries) return false; s.votes[i] = v.at; R.done[i] = true; return true; }
  if (s.t === 'mirror') { if (i !== s.who) { if (!int(v.say, 3) || s.say[i] !== null) return false; s.say[i] = v.say; return true; } const me = R.seats[i]; if (int(v.feel, 3) && me.feel === null) { me.feel = v.feel; return true; } if (['m', 'y', 'n', 't', 'h'].includes(v.grow) && me.feel !== null) { me.grow = v.grow; return true; } return false; }
  let keep = null;
  if (s.t === 'fork' || s.t === 'tower') { if (!int(v.self, 4) || !int(v.guess, 4)) return false; keep = { self: v.self, guess: v.guess }; if (s.t === 'tower') { const a = kitLeft(R.fight, i); if (a.length ? !a.some((k) => k.item === v.item) : !!v.item) return false; keep.item = v.item || null; } }
  else if (s.t === 'unite') keep = {};
  else if (s.t === 'vote') { if (!Array.isArray(v.who) || v.who.length !== s.qs.length || !v.who.every((x) => int(x, R.seats.length))) return false; keep = { who: [...v.who] }; }
  else if (s.t === 'look') {
    const fit = (a, n) => Array.isArray(a) && a.length === n && a.every((x) => Number.isInteger(x) && x >= 1 && x <= 5); if (!fit(v.self, 6) || !Array.isArray(v.peer) || v.peer.length !== s.ask[i].length || !v.peer.every((a, k) => fit(a, s.part[i][k].length))) return false;
    if (!Array.isArray(v.gift) || v.gift.length !== s.gift[i].length || new Set(v.gift).size !== v.gift.length || !v.gift.every((c) => s.deck[i].includes(c))) return false; keep = { peer: v.peer.map((a, k) => ALL6.map((t) => a[s.part[i][k].indexOf(t)] ?? null)), self: [...v.self], gift: [...v.gift] };
  }
  if (!keep) return false; S.box[i] = keep; R.done[i] = true; return true;
}
/* そろったら結果を出す。force は、部屋主が「待たずに進む」を押した時 */
export function resolve(R, S, away = () => false, force = false) {
  const s = R.step; if (R.phase !== 'step' || s.out) return false; const all = R.seats.every((_, i) => R.done[i] || away(i)) && R.done.some(Boolean);
  if (s.t === 'clue') {
    if (force) { s.out = { skip: true }; return true; } if (!all) return false; const v = new Set(s.votes.filter((x, i) => x !== null && !away(i))); if (v.size !== 1) return false;
    if (v.has(s.ans)) { s.out = {}; return true; } s.tries++; s.left = 1; const wrong = [...v][0], rest = range(9).filter((x) => x !== s.ans && x !== wrong && !s.off.includes(x)); s.off = [...s.off, wrong, ...(s.tries > 1 ? rest.slice(0, Math.ceil(rest.length / 2)) : [])]; s.votes = R.seats.map(() => null); R.done = R.seats.map(() => false); return true;
  }
  if (!SECRET.includes(s.t) || (!all && !force)) return false; const b = R.seats.map((_, i) => (R.done[i] ? S.box[i] || null : null)); S.box = [];
  if (s.t === 'fork' || s.t === 'tower') {
    const o = (s.t === 'fork' ? FORKS[s.q] : MOVES[s.m]).o;
    b.forEach((v, i) => { if (!v) return; const to = s.to[i]; R.seats[i].ev.push({ x: o[v.self].x, w: 1.5 }); R.seats[to].peer.push({ by: i, x: o[v.guess].x, w: WEIGHT.fork }); if (b[to]) R.seats[to].asked.push({ by: i, hit: b[to].self === v.guess }); });
    s.out = { self: b.map((v) => (v ? v.self : null)), guess: b.map((v) => (v ? v.guess : null)), ...(s.t === 'tower' ? strike(R, s, b) : {}) };
  } else if (s.t === 'look') {
    b.forEach((v, i) => { if (!v) return; R.seats[i].rate = v.self; s.ask[i].forEach((to, k) => R.seats[to].rates.push({ by: i, v: v.peer[k] })); s.gift[i].forEach((to, k) => R.seats[to].cards.push({ c: v.gift[k], by: i })); }); s.out = {}; s.deck = null;
  } else if (s.t === 'vote') {
    s.out = { who: b.map((v) => (v ? v.who : null)) }; if (s.again) s.out.who.forEach((w, i) => w && w.forEach((x, k) => { R.votes[k].b[i] = x; })); else R.votes.push({ q: s.qs[0], a: s.out.who.map((w) => (w ? w[0] : null)), b: R.seats.map(() => null) });
  } else if (s.t === 'unite') {
    const F = R.fight, on = b.filter(Boolean).length; b.forEach((v, i) => { if (v) F.acts[i].last = Math.ceil(UNIT * F.crew / on); }); F.hp = 0; s.out = {};
  } else s.out = {};
  return true;
}
/* 謎の途中で道具を使う。チームで1回。まちがえると、もう1回使える。ちがう候補だけを消すので、どの道具でも必ず解ける */
function useTool(R, i, item) {
  const s = R.step; if (s.left < 1 || !ownItems(R.seats[i]).includes(item)) return false; const open = s.lit || s.tries > 0, fx = TOOLS[item].fx === 'see' && !open ? 'see' : 'cut', rest = range(9).filter((x) => x !== s.ans && !s.off.includes(x)); if (fx === 'cut' && !rest.length) return false;
  s.left--; let n = 0; if (fx === 'see') s.lit = true; else { const gone = rest.sort((a, b) => (a * 7 + R.n * 5) % 9 - (b * 7 + R.n * 5) % 9).slice(0, 2); n = gone.length; s.off = [...s.off, ...gone]; s.votes.forEach((v, j) => { if (gone.includes(v)) { s.votes[j] = null; R.done[j] = false; } }); }
  const d = { by: i, item, fx, n, kind: s.kind }; s.used.push(d); R.deeds.push(d); return true;
}
/* 次の場面へ進めてよいか */
export const canNext = (R, i) => { const s = R.step; if (!s || (i !== R.main && i !== R.host)) return false; return ['tale', 'pairs', 'rank', 'feat'].includes(s.t) ? true : s.t === 'mirror' ? R.seats[s.who].grow !== null || i === R.host : !!s.out; };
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
  if (R.done[i]) return null; if (s.t === 'vote') return { who: s.qs.map(() => r(R.seats.length)) };
  if (s.t === 'fork') return { self: like(FORKS[s.q].o, who && who[i]), guess: like(FORKS[s.q].o, who && who[s.to[i]]) }; if (s.t === 'tower') return { item: shuffle(kitLeft(R.fight, i), rnd).slice(0, 3).sort((x, y) => toolPower(y.ax, MOVES[s.m].weak) - toolPower(x.ax, MOVES[s.m].weak))[0]?.item || null, self: like(MOVES[s.m].o, who && who[i]), guess: like(MOVES[s.m].o, who && who[s.to[i]]) }; if (s.t === 'unite') return {};
  if (s.t === 'look') return { self: rateOf(who?.[i], rnd), peer: s.ask[i].map((to, k) => { const v = rateOf(who?.[to], rnd); return s.part[i][k].map((t) => v[t]); }), gift: s.deck[i].slice(0, s.gift[i].length) }; return null;
}
