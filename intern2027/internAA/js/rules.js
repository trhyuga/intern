/* 進行のルール。画面も通信も知らない。
   R … 全員に配ってよい部屋の様子   S … 部屋主の端末だけが持つ、公開前の答え */
import { TOPICS, byId } from './data/topics.js';
import { WEIGHT } from './types.js';
import { enter, shuffle, makeIntro } from './steps.js';
export { give, resolve, canNext, botMove, likely, sampleMinds, SAMPLES, openClues, sight, viewOf, remakeClue } from './steps.js';
export const MAX = 6;
export const TURNS = { short: { 2: 3, 3: 2, 4: 2, 5: 1, 6: 1 }, normal: { 2: 5, 3: 4, 4: 4, 5: 3, 6: 3 } };
export const PACE = { short: (n) => (n === 4 ? 50 : 65), normal: () => 80 };      // 1回の番の目安（秒）。過ぎても止めない

export const newRoom = (code) => ({ code, gen: 0, host: 0, mode: 'short', phase: 'lobby', seats: [], n: 0, total: 0, ch: 0, main: -1, cards: [], topic: '', done: [], rev: null, found: { same: 0, new: 0, walk: 0 }, used: [], order: [], plan: [], step: null, ...blankTrip() });
/* 旅の記録。公開ずみのことだけを入れる。intro 出発前の場面 / votes 第一印象と、旅の後の印象 / deeds 謎で使った道具 / fight 番人との戦い（ゲージと、1人ずつの貢献） */
export const blankTrip = () => ({ intro: [], votes: [], deeds: [], fight: null });
/* look 旅人の姿 / log 前半の答え / ev 後半の自分の選択 / peer 仲間の見立て / cards もらった言葉 */
export const newSeat = (id, name, role, bot = false, look = 0) => ({ id, name, role, bot, look, up: true, log: [], ev: [], peer: [], cards: [], rate: null, rates: [], asked: [], feel: null, grow: null });
export const freeLook = (R) => [0, 1, 2, 3, 4, 5].find((k) => !R.seats.some((s) => s.look === k)) ?? 0;
/* 旅人を選ぶ。先に選んだ人がいれば変えない。見本の相手とは入れかわる */
export function setLook(R, i, k) { if (R.phase !== 'lobby' || !R.seats[i] || !Number.isInteger(k) || k < 0 || k > 5) return false; const o = R.seats.find((s) => s.look === k); if (o && !o.bot) return false; if (o) o.look = R.seats[i].look; R.seats[i].look = k; return true; }
export const newSecret = () => ({ self: [], guess: [], box: [] });

/* 人事・社員がいれば、そのうちの1人から始める。学生が先に話す緊張をやわらげるため */
export function start(R, rnd = Math.random) {
  const n = R.seats.length; if (n < 2 || n > MAX) return false;
  const staff = R.seats.map((s, i) => i).filter((i) => R.seats[i].role !== 'student' && !R.seats[i].bot);
  const first = staff.length ? staff[Math.floor(rnd() * staff.length)] : R.host;
  const rest = shuffle(R.seats.map((_, i) => i).filter((i) => i !== first), rnd);
  const ring = [first, ...rest], times = TURNS[R.mode][n];
  R.order = Array.from({ length: n * times }, (_, k) => ring[k % n]); R.total = R.order.length;
  R.used = []; R.found = { same: 0, new: 0, walk: 0 }; for (const s of R.seats) Object.assign(s, { log: [], ev: [], peer: [], cards: [], rate: null, rates: [], asked: [], feel: null, grow: null }); R.plan = []; R.step = null;
  Object.assign(R, blankTrip()); R.intro = makeIntro(R, rnd); R.n = -1 - R.intro.length;      // 出発前の場面は、番号が負
  nextTurn(R, rnd); return true;
}
const chapterOf = (k, total) => Math.min(3, Math.floor(k * 4 / total));

/* 3枚のうち1枚は必ず実話、1枚は必ず「もしも」、1枚は必ず「笑える」。足りなくなったら、ほかの人が使ったお題を戻す */
export function deal(R, rnd) {
  const mine = R.seats[R.main].log.filter((l) => l.main).map((l) => l.id);
  const fresh = (f) => { const a = TOPICS.filter(f), b = a.filter((t) => !R.used.includes(t.id)), c = a.filter((t) => R.used.includes(t.id) && !mine.includes(t.id)); return [...shuffle(b, rnd), ...shuffle(c, rnd)]; };
  const now = (t) => t.real && t.ch === R.ch, fun = (t) => t.cat === '笑える', real = fresh(now), what = fresh((t) => !t.real), set = [real[0], what[0]], left = (a) => a.filter((t) => !set.includes(t));
  if (!set.some(fun)) set.push(left(fresh((t) => fun(t) && (now(t) || !t.real)))[0]); else { const more = left(real); set.push(more.length && !R.used.includes(more[0].id) && rnd() < 0.7 ? more[0] : left(what)[0]); }
  return shuffle(set, rnd).map((t) => t.id);
}
function nextTurn(R, rnd) {
  do R.n++; while (R.n >= 0 && R.n < R.total && !R.seats[R.order[R.n]].up && R.seats.some((s) => s.up));      // いない人の番は飛ばす
  R.rev = null; R.topic = ''; R.done = R.seats.map(() => false);
  if (R.n < 0 || R.n >= R.total) return enter(R, rnd);
  R.main = R.order[R.n]; R.ch = chapterOf(R.n, R.total); R.phase = 'pick'; R.cards = deal(R, rnd);
}
export function pick(R, i, c) {
  if (R.phase !== 'pick' || i !== R.main || !R.cards[c]) return false;
  R.topic = R.cards[c]; R.used.push(R.topic); R.phase = 'answer'; R.done = R.seats.map(() => false); return true;
}
const ok = (v) => Number.isInteger(v) && v >= 0 && v < 4;
/* 公開までは何度でも選び直せる。同じ人の答えは上書きなので、二重に数えない */
export function answer(R, S, i, self, guess) {
  if (R.phase !== 'answer' || !R.seats[i] || !ok(self) || (i !== R.main && !ok(guess))) return false;
  S.self[i] = self; S.guess[i] = i === R.main ? null : guess; R.done[i] = true; return true;
}
/* away(i): もう待たなくてよい人か */
export const allDone = (R, away = () => false) => R.phase === 'answer' && R.done[R.main] && R.seats.every((_, i) => R.done[i] || away(i));
export function reveal(R, S) {
  if (R.phase !== 'answer' || !R.done[R.main]) return false;
  const t = byId[R.topic], self = R.seats.map((_, i) => (R.done[i] ? S.self[i] : null)), a = self[R.main];
  const g = R.seats.map((_, i) => (i !== R.main && R.done[i] ? S.guess[i] : null)).filter((v) => v !== null);
  const count = [0, 1, 2, 3].map((k) => g.filter((v) => v === k).length), same = self.map((v, i) => i).filter((i) => i !== R.main && self[i] === a);
  const ans = self.filter((v) => v !== null), kinds = new Set(ans).size;
  const mood = ans.length > 1 && kinds === 1 ? 'all' : ans.length > 2 && kinds === ans.length ? 'each' : g.length && count[a] === g.length ? 'hit' : g.length ? 'new' : 'walk';
  const by = R.seats.map((_, i) => (i !== R.main && R.done[i] ? S.guess[i] : null)); by.forEach((v, i) => { if (v !== null) R.seats[R.main].asked.push({ by: i, hit: v === a }); });      // だれの予想が当たったか
  R.rev = { a, self, by, count, same, miss: g.length - count[a], mood }; R.phase = 'reveal';
  const early = !R.seats[R.main].log.some((l) => l.main), to = R.seats[R.main]; R.seats.forEach((_, i) => { const x = i !== R.main && R.done[i] && t.o[S.guess[i]].ax; if (x) to.peer.push({ by: i, x, w: early ? WEIGHT.first : WEIGHT.journey }); });
  self.forEach((v, i) => { if (v !== null) R.seats[i].log.push({ id: t.id, o: v, ch: R.ch, main: i === R.main }); });
  R.found.walk++; if (same.length) R.found.same++; if (g.length > count[a]) R.found.new++;
  S.self = []; S.guess = []; return true;
}
export function advance(R, S, rnd = Math.random) { if (R.phase !== 'reveal' && R.phase !== 'step') return false; Object.assign(S, newSecret()); nextTurn(R, rnd); return true; }
/* 主役が戻らない時など、この番を飛ばす */
export function skip(R, S, rnd = Math.random) { if (R.phase !== 'pick' && R.phase !== 'answer') return false; Object.assign(S, newSecret()); nextTurn(R, rnd); return true; }
export const foundSum = (R) => R.found.same + R.found.new + R.found.walk;
