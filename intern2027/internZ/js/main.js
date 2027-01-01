/* 画面の進行と部屋の管理。
   部屋主の端末（親）が部屋の様子 R・すごろくの状態 B・試合の状態 S を持ち、全員に配る。ひとりで遊ぶときは通信なしの親として動く。
   部屋主がいなくなったら、残った人のうち1人が R と B を引きついで新しい親になる（takeOver）。
   画面の部品は ui.js、画面ごとの中身は pages.js */
import * as K from './games/kit.js';
import { GAMES, byId, teamsFor, playlist, shortlist, gains } from './games/index.js';
import * as BD from './board.js';
import * as AI from './brain.js';
import { PERSONA, PLAIN } from './persona.js';
import { Stage, TEAM } from './stage.js';
import { CHARS, portraits } from './chars.js';
import { palPics } from './pals.js';
import { HostNet, GuestNet } from './net.js';
import { play, unlock, music, sleep, duck, warm, whenMute, isOff } from './sound.js';
import { $, el, session, last, mark, once, cleanName, setText, kick, toast, logGame, logFinal } from './ui.js';
import { tex } from './tex.js';
import * as P from './pages.js';

const TEST = new URLSearchParams(location.search).get('peerhost') === 'localhost';
/* 動作テスト用：ひとり遊びの早送り（手元のテストのときだけ有効） */
const FAST = (TEST && +new URLSearchParams(location.search).get('fast')) || 1;
let token = (() => { let t = session.get('ykm-token'); if (!t) { t = Array.from(crypto.getRandomValues(new Uint32Array(3)), (n) => n.toString(36)).join(''); session.set('ykm-token', t); } return t; })();
const num = (v) => (Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0), clone = (o) => JSON.parse(JSON.stringify(o));
/* 画面づくり（pages.js）と共有する物 */
export const A = { mode: '', R: null, B: null, mine: -1, gm: GAMES[0], faces: [], view: null, net: null, page: '', code: '', name: '', op: null, wide: false, bAt: 0, fin: null, menu: false };
let S = A.gm.create(), local = 0, seats = [], mems = [{}, {}, {}, {}], hold = 0, acc = 0, sinceSnap = 0, endWait = 0, left = 0, snapNo = 0;
let gen = null, act = { roll: [], ans: null }, wait = null;
const view = A.view = new Stage($('#view')); A.faces = portraits(); A.pals = palPics(); { const u = {}; A.icons = (k) => (u[k] ||= tex('icon:' + k).image.toDataURL()); }
export const isHost = () => A.mode === 'host' || A.mode === 'solo';

/* ───────── 操作 ───────── */
const ctl = { x: 0, z: 0, taps: 0, c: 0, v: 0, beat: -1 }, keys = new Set(); let usedTaps = 0, usedC = 0;
{
  const pad = $('#pad'), st = $('#stick'), knob = st.firstElementChild, btn = $('#dash'); let id = null, ox = 0, oy = 0;
  const put = (x, y) => { let dx = x - ox, dy = y - oy; const d = Math.hypot(dx, dy), m = 48; if (d > m) { const k = d - m; if (k > 30) { ox += dx / d * (k - 30); oy += dy / d * (k - 30); st.style.left = ox + 'px'; st.style.top = oy + 'px'; } dx *= m / d; dy *= m / d; } knob.style.transform = `translate(${dx}px,${dy}px)`; const k = d < 7 ? 0 : 1; ctl.x = dx / m * k; ctl.z = dy / m * k; };
  pad.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; try { pad.setPointerCapture(id); } catch (x) { /* 無視 */ } ox = e.clientX; oy = e.clientY; st.style.left = ox + 'px'; st.style.top = oy + 'px'; if (playing() && A.gm.info.stick) { st.classList.remove('hint'); st.classList.add('on'); } put(ox, oy); });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId === id) put(e.clientX, e.clientY); });
  const up = (e) => { if (e && e.pointerId !== id) return; id = null; st.classList.remove('on'); ctl.x = ctl.z = 0; };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, up);
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); tap(); btn.classList.add('down'); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(n, () => btn.classList.remove('down'));
  const ARROW = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
  addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT' || !playing()) return; if (ARROW[e.code]) { keys.add(ARROW[e.code]); e.preventDefault(); } if (e.code === 'Space' && !e.repeat) { tap(); e.preventDefault(); } });
  addEventListener('keyup', (e) => keys.delete(ARROW[e.code])); addEventListener('blur', () => { keys.clear(); id = null; up(); });
}
const playing = () => !!A.R && A.R.phase === 'play';
const JUDGE = ['はずれ', 'まあまあ', 'いいね！', 'ぴったり！'];
/* ボタンを押した。時間を競うゲームは、押した瞬間にこの端末で測った時刻を使う（通信の遅れで損をしない） */
function tap() {
  if (!playing()) return; const t = local + Math.max(0, performance.now() - prev) / 1000, id = A.gm.info.id; ctl.taps++;
  if (local > 0.3 && !ctl.v) { ctl.v = t; if (id === 'stop') play('don'); }
  if (id === 'tug' && local > 0) { const n = A.gm.near(t); if (n === ctl.beat) return; ctl.beat = n; const j = A.gm.judge(t); ctl.c += j; pop(A.mine, JUDGE[j], j ? 'say' : 'bad'); play(j > 1 ? 'good' : j ? 'tap' : 'miss'); kick($('#beat'), 'ok'); setTimeout(() => $('#beat').classList.remove('ok'), 130); }
  else if (id === 'mash') play('tap');
}
function readInput() {
  let x = ctl.x, z = ctl.z; if (keys.size) { x = keys.has('r') - keys.has('l'); z = keys.has('d') - keys.has('u'); const d = Math.hypot(x, z) || 1; x /= d; z /= d; }
  const n = ctl.taps - usedTaps; usedTaps = ctl.taps; if (!A.gm.info.stick) x = z = 0; return { x, z, dash: n > 0, n, c: ctl.c, v: A.gm.info.id === 'stop' ? ctl.v : 0 };
}
function newRound() { Object.assign(ctl, { c: 0, v: 0, beat: -1 }); usedTaps = ctl.taps; usedC = 0; local = 0; }

/* ───────── 親（部屋主） ───────── */
const emptySeat = (i) => ({ i, ch: i, coins: 0, cpu: true, lv: null, name: '', token: '', id: '', link: null, up: true, ready: true, taps: 0, inp: { x: 0, z: 0, c: 0, v: 0 }, d: null, cl: null, cs: 0, want: 0, ack: 0, last: 0, gone: 0 });
export function startHost(m, name) {
  A.mode = m; A.name = name; seats = [0, 1, 2, 3].map(emptySeat); Object.assign(seats[0], { cpu: false, name, token, id: mark(token) });
  A.mine = 0; A.B = null; gen = null; A.R = { phase: 'lobby', kind: 'board', level: 1, map: 0, short: true, laps: 6, len: 5, code: A.code, gen: 0, host: 0, owner: 0, res: null, signal: true, game: 'sumo', no: 0, total: 0, round: 0, log: [] }; publish();
}
let keepAt = 0, keepT = 0;
function keep(now) {
  if (!A.R || !A.mode || A.mode === 'opening' || (A.mode === 'guest' && A.mine < 0)) return; clearTimeout(keepT); if (!now && performance.now() - keepAt < 1000) { keepT = setTimeout(() => keep(true), 1000); return; }
  keepAt = performance.now(); last.set({ solo: A.mode === 'solo', code: A.code, token, name: A.name, mine: A.mine, R: { ...A.R, b: A.B } });
}
/* 全員に今の部屋の様子を配り、自分の画面も作り直す */
export function publish() {
  const R = A.R; R.seats = seats.map((s) => ({ cpu: s.cpu, lv: s.lv, ch: s.ch, name: s.cpu ? CHARS[s.ch].name : s.name, up: s.up, ready: s.ready, coins: s.coins, id: s.id })); R.b = A.B;
  for (const s of seats) if (s.link) s.link.send({ k: 'room', you: s.i, r: R }); P.show(); keep();
}
const tell = (d) => { for (const s of seats) if (s.link) s.link.send(d); };
function onLink(l) {
  const to = setTimeout(() => l.close(), 10000);   // あいさつが無い相手は切る
  l.onMsg = (d) => {
    const R = A.R; let s = seats.find((x) => x.link === l);
    if (!s) {
      if (d.k === 'ask') { l.send({ k: 'ask', n: seats.filter((x) => x.link).length }); return; }
      if (d.k !== 'hello' || typeof d.token !== 'string' || !R) return; clearTimeout(to); const t = d.token.slice(0, 40);
      s = seats.find((x) => !x.cpu && x.i !== A.mine && (x.token ? x.token === t : x.id === mark(t))) || seats.find((x) => x.cpu);
      if (!s) { l.send({ k: 'full' }); setTimeout(() => l.close(), 1000); return; }
      if (s.link) { const o = s.link; o.onClose = null; o.onMsg = null; o.send({ k: 'moved' }); setTimeout(() => o.close(), 300); } const back = !s.cpu;
      Object.assign(s, { cpu: false, name: cleanName(d.name) || 'ゲスト', token: t, id: mark(t), link: l, up: true, d: null, cl: null, cs: 0, seq: 0, want: 0, last: performance.now(), ready: back && s.ready && R.phase === 'ready', gone: 0 });
      publish(); return;
    }
    if (d.k === 'i') {                              // 操作
      if (!Number.isFinite(d.n) || !Number.isFinite(d.d) || d.r !== R.round) return; if (s.seq && d.n < s.seq && s.seq - d.n < 600) return;     // 追い越された古い操作は捨てる
      const c = Number.isInteger(d.c) ? d.c : 0; s.seq = d.n; s.last = performance.now(); s.inp = { x: num(d.x), z: num(d.z), c, v: Number.isFinite(d.v) ? Math.max(0, Math.min(20, d.v)) : 0 };
      const len = Math.hypot(s.inp.x, s.inp.z); if (len > 1) { s.inp.x /= len; s.inp.z /= len; }
      if (s.d === null) s.d = d.d; if (d.d > s.d) { s.want = 8; s.taps += Math.min(15, d.d - s.d); s.d = d.d; } if (s.cl === null) s.cl = c; if (c > s.cl) { s.cs += Math.min(9, c - s.cl); s.cl = c; }
      s.ack = Math.abs(d.n - s.ack) > 12 ? d.n : s.ack + (d.n - s.ack) * 0.1;
    } else if (d.k === 'ready' && R.phase === 'ready' && !s.ready) { s.ready = true; publish(); checkReady(); }
    else if (d.k === 'char') changeChar(s, d.c); else if (d.k === 'roll') choose(s.i, d.a); else if (d.k === 'ans') answer(s.i, d.id, d.c); else if (d.k === 'emo') emote(s.i, d.e); else if (d.k === 'back' && s.i === R.owner) { R.back = true; publish(); handOver(); } else if (d.k === 'bye') leave(s);
  };
  l.onClose = () => { clearTimeout(to); const s = seats.find((x) => x.link === l); if (s) { s.link = null; s.up = false; s.gone = performance.now(); publish(); checkReady(); } };
}
function leave(s) { const l = s.link; if (s.i === A.R.owner) A.R.owner = -1; Object.assign(s, emptySeat(s.i), { ch: s.ch, coins: s.coins }); if (l) { l.onClose = null; l.close(); } publish(); checkReady(); }
/* キャラを選ぶ。ほかの人が使っていれば断り、CPUが使っていれば入れかえる */
function changeChar(s, c) { if (A.R.phase !== 'lobby' || !Number.isInteger(c) || !CHARS[c]) return; const o = seats.find((x) => x.ch === c); if (o === s || (o && !o.cpu)) return; if (o) o.ch = s.ch; s.ch = c; publish(); }
export function setReady() { if (isHost()) { seats[A.mine].ready = true; publish(); checkReady(); } else if (A.net.link) A.net.link.send({ k: 'ready' }); }
export function pickChar(c) { if (isHost()) changeChar(seats[A.mine], c); else if (A.net.link) A.net.link.send({ k: 'char', c }); }

/* CPUの相手を選ぶ。i: 席 c: キャラ（ほかのCPUが使っていれば入れかわる） */
export function pickCpu(i, c) { if (isHost() && seats[i].cpu) changeChar(seats[i], c); }
export function cpuLevel(i, v) { if (!isHost() || !seats[i].cpu) return; seats[i].lv = v; publish(); }
export function shuffleCpu() { if (!isHost() || A.R.phase !== 'lobby') return; const free = CHARS.map((_, c) => c).filter((c) => !seats.some((s) => !s.cpu && s.ch === c)); for (const s of seats) if (s.cpu) s.ch = free.splice(Math.floor(Math.random() * free.length), 1)[0]; publish(); }
/* CPUごとの強さ。決めていなければ、みんな共通の強さ */
export const levelOf = (i) => { const s = A.R.seats[i]; return s.cpu && s.lv !== null && s.lv !== undefined ? s.lv : A.R.level; };
/* CPUの性格。抜けた人の代わりをするときは、ふつうの性格で動かす */
const persona = (s) => (s.cpu ? PERSONA[s.ch] : PLAIN);

/* ゲームの流れ */
const names = (i) => A.R.seats[i].name;
function begin(run, list) { Object.assign(A.R, { run, list, key: Math.random().toString(36).slice(2, 9), total: list.length, no: 0, solos: [], log: [], save: null, st: [0, 1, 2, 3].map(() => ({ win: 0, fall: 0, hit: 0 })) }); seats.forEach((s) => { s.coins = 0; }); }
export function startSeries(list, run = 'series') { A.B = null; gen = null; begin(run, list); nextGame(); }
export function startBoard() { begin('board', A.R.short ? shortlist() : lastSolo(playlist(A.R.laps))); A.B = BD.create(A.R.short ? BD.SHORT.turns : A.R.laps, A.R.map < 0 ? Math.floor(Math.random() * BD.MAPS.length) : A.R.map, A.R.short); act = { roll: [], ans: null }; gen = BD.run(A.B, act, names); setPhase('board'); boardNext(); }
/* すごろくの最後は宝船がかかるので、組に分かれないゲームにする */
function lastSolo(l) { const n = l.length - 1, k = l.findLastIndex((id, i) => !byId(id).info.team && i < n); if (byId(l[n]).info.team) [l[n], l[k]] = [l[k], l[n]]; return l; }
function nextGame() {
  const R = A.R; if (R.no >= R.total) return finish();
  const g2 = byId(R.list[R.no++]), o = teamsFor(g2, R.solos); if (o.solo !== undefined) R.solos.push(o.solo); A.gm = g2; R.game = g2.info.id; deal(o); setPhase('ready');
}
function deal(o) { S = A.gm.create(o); A.R.team = S.ex.team || null; A.R.fix = S.fix; }
export function advance() { const R = A.R; if (R.phase !== 'result') return; if (R.run !== 'board') return nextGame(); R.phase = 'board'; if (!gen) gen = BD.run(A.B, act, names, true); publish(); boardNext(); }
/* すべて終わり。表彰の中身を決める */
function finish() {
  const R = A.R, B = A.B, board = R.run === 'board', score = board ? [0, 1, 2, 3].map((i) => BD.score(B, i)) : seats.map((s) => s.coins), aw = BD.awards(board ? B : { st: R.st.map((s) => ({ ...s, step: 0, red: 0, duel: 0 })) }); const base = score.slice(); if (board) aw.forEach((a) => a.who.forEach((i) => { score[i] += 10; }));
  const rank = K.rankBy(score); R.fin = { id: R.key + '-' + R.round, board, aw, base, score, rank, order: [0, 1, 2, 3].sort((a, b) => rank[a] - rank[b]), stamps: board ? B.stamps.map((s) => s.reduce((a, b) => a + b, 0)) : null, pals: board ? B.pals.map((p) => p.slice()) : null, bonus: board ? B.bonus.slice() : null, coins: board ? B.coins.slice() : null }; gen = null; wait = null; setPhase('final');
}
export function toLobby() { A.B = null; gen = null; wait = null; setPhase('lobby'); }
function setPhase(p) {
  const R = A.R; R.phase = p; if (p === 'ready') { seats.forEach((s) => { s.ready = s.cpu; }); left = fast() ? 30 : 45; }
  if (p === 'play') { mems = seats.map((s) => ({ ps: persona(s) })); hold = 3; endWait = acc = 0; newRound(); seats.forEach((s) => { s.want = s.taps = s.cs = 0; s.cl = 0; s.d = null; s.inp = { x: 0, z: 0, c: 0, v: 0 }; }); R.res = null; R.round++; }
  if (p === 'result') {
    left = fast() ? 12 : 20; R.res = A.gm.ranks(S); const g = gains(A.gm, R.res), stats = S.p.map((q) => ({ fall: q.out ? 1 : 0, hit: q.hits })), draw = R.res.every((r) => r === 1); R.note = seats.map((s, i) => (A.gm.note ? A.gm.note(S, i) : '')); R.pts = S.p.map((q) => q.pts); R.solo = S.p.map((q, i) => A.gm.info.team === '1v3' && R.team[i] === 0);
    if (R.run === 'board') { R.gain = BD.reward(A.B, R.res, g, stats); R.boat = A.B.boat; A.B.coins.forEach((v, i) => { seats[i].coins = v; }); } else { R.gain = g; g.forEach((v, i) => { seats[i].coins += v; const q = R.st[i]; q.fall += stats[i].fall; q.hit += stats[i].hit; if (R.res[i] === 1 && !draw) q.win++; }); }
    R.log.push({ g: A.gm.info.id, w: draw ? [] : [0, 1, 2, 3].filter((i) => R.res[i] === 1) });
  }
  publish(); handOver();
}
const fast = () => A.R.run === 'board' && A.B && A.B.short;
function checkReady() { if (isHost() && A.R && A.R.phase === 'ready' && seats.every((s) => s.ready || !s.up)) setPhase('play'); }

/* すごろくの進行。board.js の run() を1歩ずつ進める */
function boardNext() {
  const B = A.B, turn = B.turn, s = JSON.stringify(B), r = gen.next(); if (r.done) return finish(); wait = { ...r.value }; B.lim = wait.roll || wait.tune || wait.ask || wait.fight || 0; act.at = [0, 1, 2, 3].map(() => K.rnd(0.9, 2.4));
  if (wait.game) { wait = null; A.R.no = B.turn - 1; A.R.total = B.turns; return nextGame(); }
  if (B.turn !== turn) { A.R.save = s; publish(); } else sendBoard();                   // 周のはじめの控えを全員に渡しておく（部屋主が代わったときはここから）
}
function sendBoard() { keep(); tell({ k: 'b', b: A.B }); A.bAt = performance.now(); P.board(); }
function choose(i, a) { const B = A.B; if (A.R.phase !== 'board' || !wait || wait.roll === undefined || B.done[i]) return; act.roll[i] = a && typeof a === 'object' ? { item: String(a.item || ''), val: +a.val, to: +a.to } : {}; B.done[i] = 1; B.lim = wait.roll; sendBoard(); }
function answer(i, id, c) { const B = A.B, F = B.fight, N = B.tn; if (A.R.phase === 'board' && N && N.id === id) { if (N.ok[i] || !wait || wait.tune === undefined || ![0, 1, 2].includes(c)) return; act.tn[i] = c; N.ok[i] = 1; B.lim = wait.tune; sendBoard(); return; } if (A.R.phase === 'board' && F && F.st === 'pick' && F.id === id) { const k = F.w.indexOf(i); if (k < 0 || F.ok[k] || !wait || wait.fight === undefined || !(c === 0 || c === 1 || c === 2)) return; act.pk[i] = c; F.ok[k] = 1; B.lim = wait.fight; sendBoard(); return; } if (A.R.phase !== 'board' || !B.ask || B.ask.i !== i || B.ask.id !== id || !Number.isInteger(c)) return; act.ans = c; }
export function roll(a) { if (isHost()) choose(A.mine, a); else if (A.net.link) { A.net.link.send({ k: 'roll', a }); A.B.done[A.mine] = 1; P.board(); } }
export function reply(id, c) { if (isHost()) answer(A.mine, id, c); else if (A.net.link) A.net.link.send({ k: 'ans', id, c }); }
function boardTick(dt) {
  if (!gen || !wait) return; const B = A.B, auto = (s) => s.cpu || !s.up;
  if (wait.t !== undefined) { if ((wait.t -= dt * (B.short ? BD.SHORT.speed : 1)) <= 0) boardNext(); }
  else if (wait.roll !== undefined) { const was = wait.roll; wait.roll -= dt; seats.forEach((s) => { if (!B.done[s.i] && ((auto(s) && (act.at[s.i] -= dt) <= 0) || wait.roll <= 0)) choose(s.i, auto(s) ? AI.roll(B, s.i, levelOf(s.i), persona(s)) : {}); }); if (was && B.done.every(Boolean)) boardNext(); }
  else if (wait.tune !== undefined) { const N = B.tn; wait.tune -= dt; seats.forEach((s) => { if (!N.ok[s.i] && auto(s) && (act.at[s.i] -= dt * 1.6) <= 0) answer(s.i, N.id, AI.tune(B, s.i, levelOf(s.i), persona(s))); }); if (N.ok.every(Boolean) || wait.tune <= 0) boardNext(); }
  else if (wait.fight !== undefined) { const F = B.fight; wait.fight -= dt; F.w.forEach((i, k) => { if (!F.ok[k] && auto(seats[i]) && (act.at[i] -= dt) <= 0) answer(i, F.id, AI.move(B, i, F.w[1 - k], levelOf(i), persona(seats[i]))); }); if (F.ok[0] && F.ok[1] || wait.fight <= 0) boardNext(); }
  else if (wait.ask !== undefined) { wait.ask -= dt; const s = seats[B.ask.i]; if (auto(s) && act.ans === null && (act.at[0] -= dt) <= 0) act.ans = AI.answer(B, s.i, B.ask, levelOf(s.i), persona(s)); if (act.ans !== null || wait.ask <= 0) boardNext(); }
}
/* スタンプ */
/* バトルの図の中に出すひとこと */
export function taunt(B, i) { const q = B.cue, s = A.R.seats[i]; if (!q || q.k !== 'fight' || q.i !== i || !s.cpu || isOff('talk')) return ''; const l = PERSONA[s.ch].say.fight; return l[q.id % l.length]; }
export const EMOS = ['いい湯だな〜', 'ナイス！', 'あちち！', 'まけるか！', 'まって〜', 'ごめんね', 'やった！', 'もう一回！']; const emoAt = [0, 0, 0, 0];
function emote(i, e) { const n = performance.now(); if (!EMOS[e] || n - emoAt[i] < 700) return; emoAt[i] = n; tell({ k: 'emo', i, e }); bubble(i, e); }
export function sendEmo(e) { if (isHost()) emote(A.mine, e); else if (A.net && A.net.link) A.net.link.send({ k: 'emo', e }); }

function hostTick(dt, now) {
  if (A.mode === 'host') lookAround(now);
  const R = A.R; for (const s of seats) { if (s.cpu || s.i === A.mine) continue; if (s.link && s.link.silent > 8000) { s.link.close(); continue; } if (!s.up && R.phase === 'lobby' && now - s.gone > 25000) leave(s); }
  if (R.phase === 'ready' && A.mode === 'host') { left -= dt; if (left <= 0) setPhase('play'); return; }
  if (R.phase === 'result' && A.mode === 'host' && R.run !== 'one') { left -= dt; if (left <= 0) advance(); return; }
  if (R.phase === 'board') return boardTick(dt); if (R.phase !== 'play') return;
  if (hold > 0) { hold = Math.max(0, hold - dt); usedTaps = ctl.taps; }
  else {
    acc += dt;
    while (acc >= K.DT && !S.over) {
      acc -= K.DT; const own = readInput(); if (A.gm.sum) { own.c = ctl.c - usedC; usedC = ctl.c; }
      const inputs = seats.map((s) => {
        if (s.i === A.mine) return own; s.ack++; if (s.cpu || !s.up || now - s.last > 1500) return A.gm.ai(S, s.i, levelOf(s.i), mems[s.i]);   // 連絡が途切れた人はCPUが代わる
        const p = S.p[s.i], dash = s.want > 0, n = s.taps; s.taps = 0; if (dash) s.want = p.cd <= 0 && p.stun <= 0 && p.y <= 0 ? 0 : s.want - 1; const c = A.gm.sum ? Math.min(3, s.cs) : s.inp.c; if (A.gm.sum) s.cs -= c; return { ...s.inp, c, dash, n };
      }); A.gm.step(S, inputs);
    }
    if (S.over) { acc = 0; endWait += dt; if (endWait > 3) return setPhase('result'); }
  }
  sinceSnap += dt; if (sinceSnap > 1 / 32) { sinceSnap = 0; snapNo++; const s = K.pack(S); for (const q of seats) if (q.link) q.link.sendFast({ k: 's', n: snapNo, a: Math.round(q.ack), h: Math.round(hold * 100) / 100, r: R.round, s }); }
}

/* ───────── 参加者 ───────── */
const g = { buf: [], off: null, tick: 0, hist: [], me: null, ex: 0, ez: 0, n: 0, acc: 0, d: 0, hold: 0, lost: false, round: 0 };
export async function joinRoom(code, name) {
  A.mode = 'guest'; A.code = code; A.name = name; A.R = null; Object.assign(g, { buf: [], off: null, lost: false, round: 0 }); const my = A.net = new GuestNet();
  P.msgCard('部屋をさがしています…', '部屋コード ' + code, 'やめる', P.title);
  try {
    const l = await my.connect(code, 45000, (w) => P.msgCard('部屋をさがしています…', w === 'peer-unavailable' ? '部屋がまだ見つかりません。コードが合っているか、部屋を作った人がゲーム画面を開いているか確かめてください。' : 'つなぎ直しています。', 'やめる', P.title));
    if (A.net !== my) return; attach(l);
  } catch (e) { if (A.net !== my) return; stopAll(); P.msgCard('つながりませんでした', P.why(e.message), 'もどる', P.title); }
}
function attach(l) { A.back = false; Object.assign(g, { buf: [], off: null, n: 0, lost: false }); l.onMsg = (d) => { if (A.net && A.net.link === l) fromHost(d); }; l.onClose = () => lostHost(); l.send({ k: 'hello', name: A.name, token });  }
function fromHost(d) {
  const R = A.R;
  if (d.k === 'room') setTimeout(keep); if (d.k === 'moved') { A.net.link.onClose = null; stopAll(); P.msgCard('ほかの画面で開いています', 'この部屋の続きは、あとから開いた画面で遊べます。', 'タイトルへ', P.title); return; }
  if (d.k === 'heir') { if (A.net.link) { A.net.link.onClose = null; A.net.link.close(); } lostHost(d.i === A.mine ? 0.2 : 12, 1, d.i); return; }
  if (d.k === 'room' && d.r && Array.isArray(d.r.seats)) {
    const old = R && R.no + R.game; A.R = d.r; A.mine = d.you; A.gm = byId(d.r.game); A.B = d.r.b; A.bAt = performance.now();
    if (old !== d.r.no + d.r.game || !R || R.phase !== d.r.phase) { if (d.r.phase === 'ready' || !g.blank) { g.buf = []; g.blank = A.gm.create({ team: d.r.team, solo: d.r.team ? d.r.team.indexOf(0) : 0 }); } } if (!g.blank) g.blank = A.gm.create({ team: d.r.team, solo: d.r.team ? d.r.team.indexOf(0) : 0 }); g.blank.fix = d.r.fix || {};
    if (d.r.round !== g.round) { g.buf = []; g.me = null; g.hist = []; g.hold = 3; g.round = d.r.round; newRound(); }
    P.show();
  } else if (d.k === 's' && Array.isArray(d.s)) {
    if (d.n <= g.n || !R || d.r !== R.round) return; g.n = d.n; const now = performance.now() / 1000, st = K.unpack(d.s, R.fix); g.hold = d.h;
    g.buf.push({ at: now, s: st }); if (g.buf.length > 40) g.buf.shift(); const off = st.time - now; g.off = g.off === null || Math.abs(off - g.off) > 0.3 ? off : g.off + (off - g.off) * 0.08; correct(st.p[A.mine], d.a);
  } else if (d.k === 'b' && d.b) { A.B = d.b; if (R) { R.b = d.b; A.bAt = performance.now(); P.board(); } } else if (d.k === 'emo') bubble(d.i, d.e);
  else if (d.k === 'full') { stopAll(); P.msgCard('満員です', 'この部屋には、もう4人います。', 'もどる', P.title); }
  else if (d.k === 'end') { if (A.net.link) { A.net.link.onClose = null; A.net.link.close(); } if (R) { R.seats[R.host].left = !d.keep; } lostHost(d.keep ? 4 : 0.2, d.keep ? 0 : 1); }
}
/* 親から届いた自分の位置を起点に、まだ届いていない操作をやり直して今の位置を出す */
function correct(p, ack) {
  if (!p) return; const old = g.me; g.hist = g.hist.filter((h) => h.n > ack); const q = { ...p }; for (const h of g.hist) A.gm.move(q, h, K.DT);
  if (old && !q.out) { g.ex += old.x - q.x; g.ez += old.z - q.z; const e = Math.hypot(g.ex, g.ez); if (e > 2.5) g.ex = g.ez = 0; } else g.ex = g.ez = 0; g.me = q;
}
/* 部屋主と切れた。元の部屋と、代わりの部屋主の部屋を順にさがす。席の早い人から順に、自分が部屋主になる */
/* after: 引きつぐまでの秒数 up: 何代先からさがすか heir: 名ざしされた次の部屋主 */
const heirsOf = (R) => [0, 1, 2, 3].filter((i) => !R.seats[i].cpu && R.seats[i].up && !R.seats[i].left && i !== R.host);
export const nextHost = (R) => heirsOf(R)[0];
async function lostHost(after = A.R && A.R.phase === 'lobby' ? 30 : 12, up = 0, heir = -1) {
  if (A.mode !== 'guest' || g.lost) return; g.lost = true; const my = A.net, R = A.R; my.link = null;
  if (R) { const k = heir === A.mine ? 0 : heirsOf(R).indexOf(A.mine); setTimeout(() => takeOver(my), (after + Math.max(0, k) * 9) * 1000); }
  try { const l = await my.connect(A.code, 75000, null, R ? R.gen + up : 0, R ? 6000 : 12000); if (A.net === my && g.lost) attach(l); else l.close(); } catch (e) { if (A.net !== my || !g.lost) return; stopAll(); P.msgCard('通信が切れました', '部屋につながらなくなりました。\n' + P.why(e.message), 'もどる', P.title); }
}
async function takeOver(my) {
  const R = A.R; if (A.net !== my || !g.lost || !R) return; const h = new HostNet();
  try { await h.open(onLink, signal(h), { code: A.code, gen: R.gen + 1 }); } catch (e) { h.stop(); setTimeout(() => takeOver(my), e.message === 'unavailable-id' ? 6000 : 3000); return; }     // 電波が無ければ、もどるまで試す。先にほかの人が引きついだら、そちらにつながる
  if (A.net !== my || !g.lost) { h.stop(); return; }
  g.lost = false; A.net = h; A.mode = 'host'; my.stop(); R.gen++; assume(); toast('部屋主を引きつぎました');
}
/* 手元の控えから、部屋主として続きを始める */
function assume() {
  const R = A.R, now = performance.now(); A.back = false; loneAt = now; R.back = false; if (R.owner >= 0 && (R.seats[R.owner].cpu || R.seats[R.owner].left)) R.owner = -1;
  seats = R.seats.map((s, i) => (s.cpu || s.left ? { ...emptySeat(i), ch: s.ch, lv: s.left ? null : s.lv ?? null, coins: s.coins } : { ...emptySeat(i), cpu: false, ch: s.ch, name: s.name, coins: s.coins, id: s.id, up: i === A.mine, ready: s.ready, token: i === A.mine ? token : '', gone: now }));
  Object.assign(R, { host: A.mine, paused: false, signal: true }); act = { roll: [], ans: null }; gen = null; wait = null; left = 20; A.gm = byId(R.game);
  if (R.phase === 'ready' || R.phase === 'play') { deal({ team: R.team, solo: R.team ? R.team.indexOf(0) : 0 }); setPhase('ready'); }
  else if (R.phase === 'board') { if (R.save) A.B = JSON.parse(R.save); gen = BD.run(A.B, act, names, !!R.save); publish(); boardNext(); } else publish();
}
function guestTick(dt) {
  const l = A.net && A.net.link, R = A.R; if (!l || l.dead || !R) return; if (l.silent > 8000) { l.close(); return; } if (R.phase !== 'play') return;
  g.acc = Math.min(0.25, g.acc + dt);
  while (g.acc >= K.DT) {
    g.acc -= K.DT; const inp = readInput(); g.tick++; if (g.hold > 0) { inp.x = inp.z = inp.n = 0; inp.dash = false; } g.d += inp.n; const h = { n: g.tick, ...inp };
    if (g.hold <= 0 && g.me && !g.me.out) { A.gm.move(g.me, h, K.DT); g.hist.push(h); if (g.hist.length > 90) g.hist.shift(); }
    if (g.tick % 2 === 0 || inp.dash) l.sendFast({ k: 'i', r: R.round, n: g.tick, x: Math.round(inp.x * 100) / 100, z: Math.round(inp.z * 100) / 100, d: g.d, c: inp.c, v: inp.v });
  }
  const k = Math.exp(-10 * dt); g.ex *= k; g.ez *= k;
}
/* 参加者の画面に出す状態：ほかの人は少し前の様子をなめらかに、自分は先読みした位置で */
function guestState() {
  const b = g.buf; if (!b.length) return g.blank || (g.blank = A.gm.create({})); const live = performance.now() / 1000 + g.off, t = live - 0.09, end = b[b.length - 1].s; let s = end;
  for (let i = b.length - 1; i > 0; i--) if (b[i - 1].s.time <= t) { const a = b[i - 1].s, c = b[i].s; s = c.time > a.time ? K.blend(a, c, Math.min(1, Math.max(0, (t - a.time) / (c.time - a.time)))) : c; break; } if (t < b[0].s.time) s = b[0].s;
  const m = A.mine; if (g.me && !g.me.out && s.p[m] && !s.p[m].out) { const p = s.p.slice(); p[m] = { ...g.me, x: g.me.x + g.ex, z: g.me.z + g.ez, hits: s.p[m].hits, pts: s.p[m].pts, stun: g.me.stun }; s = { ...s, p }; }
  /* 回る棒など時刻だけで決まる物は、今の操作が親に届くころの時刻で描く（通信の遅れで損をしない） */
  const rtt = A.net && A.net.link ? A.net.link.rtt / 1000 : 0, now = g.hold > 0 || end.over ? end.time : Math.max(0, Math.min(end.time + 0.5, live + Math.min(0.3, rtt))); return { ...s, now, ex: A.gm.lead && !end.over ? A.gm.lead(end.ex, Math.min(0.5, now - end.time)) : s.ex };
}

/* 元の部屋主が「部屋主にもどる」を押した。区切り（待合室か、ミニゲームの結果）で入れ替わる */
export const askBack = () => { if (A.net && A.net.link) { A.net.link.send({ k: 'back' }); toast('つぎの区切りで 部屋主にもどります'); } };
function handOver() {
  const R = A.R; if (!R || !R.back || A.mode !== 'host' || (R.phase !== 'lobby' && R.phase !== 'result')) return; const s = seats[R.owner]; if (!s || !s.link || s.i === A.mine) { R.back = false; return; }
  tell({ k: 'heir', i: s.i }); const old = A.net; seats.forEach((q) => { if (q.link) q.link.onClose = null; }); gen = null; wait = null; A.mode = 'guest'; A.net = new GuestNet(); g.lost = false; setTimeout(() => old.stop(), 600); lostHost(12, 1, s.i);
}
/* だれともつながっていない部屋主は、ほかに部屋ができていないかをときどき確かめる（部屋が2つに割れたままにしない） */
let loneAt = 0, looking = false;
async function lookAround(now) {
  if (looking || A.mode !== 'host' || !A.R || seats.some((s) => s.link) || !seats.some((s) => !s.cpu && s.i !== A.mine)) { if (!looking) loneAt = now; return; } if (now - loneAt < 12000) return;
  looking = true; const old = A.net, R = A.R, p = new GuestNet();
  try {
    let l = await p.probe(A.code, R.gen + 1, 3, 0);
    if (!l && R.gen > 0) { l = await p.probe(A.code, R.gen - 1, 1, 0); if (l) { const n = await new Promise((f) => { l.onMsg = (d) => f(d.k === 'ask' ? d.n : 0); l.send({ k: 'ask' }); setTimeout(() => f(0), 3000); }); if (!n) l = null; } }
    if (l && A.net === old && A.mode === 'host' && !seats.some((s) => s.link)) { old.stop(); becomeGuest(p, l); } else p.stop();
  } catch (e) { p.stop(); } finally { looking = false; loneAt = performance.now(); }
}
function becomeGuest(p, l) { A.net = p; A.mode = 'guest'; gen = null; wait = null; attach(l); }
/* 読み込み直し・スマホがページを捨てた時などに、控えから戻る */
export function resumeRoom(rec) {
  A.name = rec.name; token = rec.token; session.set('ykm-token', token); A.code = rec.code || ''; A.R = rec.R; A.B = rec.R.b || null; A.mine = rec.mine; A.gm = byId(rec.R.game); A.op = null;
  if (rec.solo) { A.mode = 'solo'; assume(); return; }
  A.back = true; A.mode = 'guest'; A.net = new GuestNet(); Object.assign(g, { buf: [], off: null, lost: false, round: 0, blank: null }); const R = A.R, was = R.host === A.mine, others = [0, 1, 2, 3].some((i) => i !== A.mine && !R.seats[i].cpu && R.seats[i].up && !R.seats[i].left);
  P.msgCard('部屋にもどっています…', `部屋コード ${A.code}\n前の続きから再開します。`, 'やめる', () => { last.clear(); P.title(); }); lostHost(was ? (others ? 15 : 1) : 25, 0, A.mine); toast('画面にふれると 音が出ます');
}

/* ───────── 部屋づくり・終了 ───────── */
const signal = (h) => (ok) => { const R = A.R; if (A.net === h && R && A.mode === 'host' && R.signal !== ok) { R.signal = ok; if (R.phase === 'lobby') publish(); } };
export async function openRoom(name) {
  P.msgCard('部屋を作っています…', '少し待ってね。', 'やめる', P.title); const my = A.net = new HostNet(); A.mode = 'opening';
  try { const code = await my.open(onLink, signal(my)); if (A.net !== my) return my.stop(); A.code = code;  startHost('host', name); } catch (e) { if (A.net !== my) { my.stop(); return; } stopAll(); P.msgCard('部屋を作れませんでした', P.why(e.message), 'もどる', P.title); }
}
export function stopAll() {
  const n = A.net, m = A.mode; if (m === 'host') tell({ k: 'end' }); if (m === 'guest' && n && n.link) { n.link.onClose = null; n.link.send({ k: 'bye' }); } if (n) setTimeout(() => n.stop(), 300);
  Object.assign(A, { net: null, mode: '', R: null, B: null, mine: -1, page: '', code: '', fin: null, back: false }); hold = 0; gen = null; wait = null; seats = []; mems = [{}, {}, {}, {}]; for (const q of ['#hud', '#choices', '#dash', '#veil', '#call', '#beat', '#over', '#emo', '#emos']) $(q).hidden = true; $('#big').textContent = $('#net').textContent = ''; $('#stick').className = ''; clearPops();
}
/* 長く席を外していた部屋主が戻った。だれかが引きついでいれば、参加者として入り直す */
async function comeBack() {
  if (A.checking) return; const old = A.net, R = A.R, p = new GuestNet(); A.checking = true;
  try { const l = await p.probe(A.code, R.gen + 1, 3, 15000); if (A.net !== old) { p.stop(); return; } if (l) { old.stop(); becomeGuest(p, l); } else { p.stop(); old.revive(); resume(); } } catch (e) { p.stop(); if (A.net === old && A.mode === 'host') { old.revive(); resume(); } } finally { A.checking = false; }
}
function resume() { A.R.paused = false; prev = performance.now(); if (A.R.phase === 'play' && !S.over) hold = 3; publish(); }

/* ───────── 頭の上の札・飛び出す文字 ───────── */
const tags = [0, 1, 2, 3].map(() => { const t = el('span', { className: 't' }); $('#tags').append(t); return t; }), pops = new Set();
function float(i, node, life, up, dx) { const e = el('span', { className: node.className }, node.firstChild); e._i = i; e._up = up; e._x = dx ?? (Math.random() - 0.5) * 22; $('#tags').append(e); pops.add(e); setTimeout(() => { e.remove(); pops.delete(e); }, life); place(e); }
function place(e) { const p = view.spot(e._i, e._up); e.style.visibility = p.on ? 'visible' : 'hidden'; if (p.on) e.style.transform = `translate(${Math.max(40, Math.min(innerWidth - 60, p.x + e._x))}px,${Math.max(70, p.y)}px) translate(-50%,-100%)`; }
export function pop(i, text, cls = '') { if (pops.size >= 24) return; let dx, lift = 0; if (cls === 'say' && A.B) { const l = [0, 1, 2, 3].filter((j) => A.B.pos[j] === A.B.pos[i]); dx = (l.indexOf(i) - (l.length - 1) / 2) * Math.min(74, (innerWidth - 90) / 3.6); lift = (l.indexOf(i) % 2) * 0.95; } float(i, el('span', { className: 'p ' + cls }, el('i', { textContent: text })), cls === 'say' ? 1300 : 850, cls === 'say' ? 3.1 + lift : 2.1, dx); }
function balloon(i, text, cls, dx) { for (const q of pops) if (q._i === i && q.classList.contains('e')) { q.remove(); pops.delete(q); } float(i, el('span', { className: 'e' + cls }, el('i', { textContent: text })), cls ? 1900 : 2400, 2.9, dx); }
function bubble(i, e) { if (!EMOS[e] || !A.R || !(i >= 0 && i < 4)) return; balloon(i, EMOS[e], ''); play('emo'); }
/* CPUのひとこと。遊びの邪魔をしないよう、ミニゲーム中は出さず、音も鳴らさず、1人ずつ間をあけて出す。文は全員の画面で同じになるよう、合図の番号で選ぶ */
let talkAt = 0; const said = { r: -1, set: new Set(), at: [0, 0, 0, 0], n: 0 }, ODDS = { robbed: 80, take: 60, win: 50, lose: 50, slip: 35, stamp: 60 };
/* 札・上の帯・自分の名札と重ならず出せるか。だめなら左右へ逃がし、それでもだめなら出さない */
function room(i, text) { const p = view.spot(i, 2.9), w = Array.from(text).length * 14 + 26, c = $('#screen .card'), top = ($('#hud').hidden ? 50 : $('#hud').offsetHeight) + 4, me = view.spot(A.mine, 2.05), r = c ? c.getBoundingClientRect() : { top: innerHeight, left: innerWidth }, land = innerWidth > innerHeight; if (!p.on) return null; for (const dx of [0, w * 0.55, -w * 0.55]) { const x = p.x + dx, y = p.y; if (x - w / 2 < 4 || x + w / 2 > (land ? r.left : innerWidth) - 4 || y - 34 < top || (!land && y > r.top - 4)) continue; if (i !== A.mine && me.on && Math.abs(me.x - x) < w / 2 + 34 && y > me.y - 26 && y - 34 < me.y + 40) continue; return dx; } return null; }
export function talk(i, k, n, gap = 5500) { const R = A.R, s = R && R.seats[i], now = performance.now(); if (!s || !s.cpu || isOff('talk') || now < talkAt) return; const l = PERSONA[s.ch].say[k]; if (!l) return;
  if (R.phase === 'board') { const B = A.B; if (B.rep || B.fight || B.tn || (B.ask && B.ask.i === A.mine) || B.step === 'roll' || !$('#over').hidden) return; }      // 考えている人や大事な演出のじゃまをしない
  if (R.phase === 'board' && ((n * 37) % 100 >= (ODDS[k] ?? 100) || said.n >= 16 || now - said.at[i] < 8000)) return;
  const key = R.run + R.no; if (R.no === 0 && said.r !== key) { said.set.clear(); said.n = 0; } said.r = key; let t = l[n % l.length]; if (R.phase !== 'lobby') { if (said.set.has(t)) t = l.find((x) => !said.set.has(x)); if (!t) return; }
  const dx = R.phase === 'board' ? room(i, t) : 0; if (dx === null) return; if (R.phase !== 'lobby') said.set.add(t); said.n++; said.at[i] = now; talkAt = now + gap; balloon(i, t, ' cpu', dx); }
let chatAt = 0;
function chat(p, now) { const R = A.R; if (p === 'lobby' && !A.page && now > chatAt) { if (chatAt) { const n = Math.floor(now / 1000), c = [0, 1, 2, 3].filter((i) => R.seats[i].cpu); if (c.length) talk(c[n % c.length], 'hello', n); } chatAt = now + 9000; } else if (p !== 'lobby') chatAt = now + 2500; if (p === 'board' && A.B.cue && seenB.cue !== A.B.cue.id) { if (A.B.n - A.B.cue.id < 6) { const { i, k, id } = A.B.cue; if (k === 'stamp') setTimeout(() => A.R && A.R.phase === 'board' && !A.B.fight && talk(i, k, id), 2000); else if (k !== 'fight') setTimeout(() => A.R && A.R.phase === 'board' && talk(i, k, id), k === 'win' || k === 'lose' || k === 'take' || k === 'robbed' ? 450 : 100); } seenB.cue = A.B.cue.id; } }
function clearPops() { for (const e of pops) e.remove(); pops.clear(); }

/* ───────── 毎フレーム ───────── */
let prev = performance.now(), lastCount = 0, netAt = 0, insAt = 0, wasLook = 0, optKey = '', callKey = '', banner = null, lastBeat = -1, lastLog = '', scene = '';
const demo = { id: '', s: null, m: [], end: 0, acc: 0 }, seenB = {};
export function flash(t, sec = 1.3) { banner = { t, until: performance.now() + sec * 1000 }; }
/* 数を選ぶゲームの選択肢 */
function choices(st, h) {
  const gm = A.gm, o = h <= 0 && gm.options && !st.over ? gm.options(st, A.mine) : null, box = $('#choices'), key = o ? `${A.R.round}/${o.q}` : ''; box.hidden = !o; if (!o) { optKey = ''; return; }
  if (key !== optKey) { optKey = key; box.replaceChildren(...o.op.map((n, k) => el('button', { type: 'button', textContent: n, onclick: () => { if (Math.floor(ctl.c / 10) === o.q && ctl.c % 10) return; ctl.c = o.q * 10 + k + 1; play('tap'); } }))); }
  const chosen = ctl.c && Math.floor(ctl.c / 10) === o.q ? ctl.c % 10 : o.a; [...box.children].forEach((b, k) => { b.classList.toggle('on', chosen === k + 1); b.disabled = !!chosen; });
}
function call(text, bg, dark) { const e = $('#call'), key = text + bg; e.hidden = !text; if (key === callKey) return; callKey = key; if (!text) return; e.textContent = text; e.style.background = bg; e.classList.toggle('dark', !!dark); kick(e, 'in'); }
/* 3Dを見せる場所（上の帯と下の札のあいだ）をカメラに教える */
function insets(force) {
  const n = performance.now(); if (!force && n - insAt < 200) return; insAt = n; const R = A.R, land = innerWidth > innerHeight && innerHeight < 560, safe = 54, hud = $('#hud'); let t = safe, b = 14, r = 0; if (!hud.hidden) { t = hud.offsetHeight + 6; document.documentElement.style.setProperty('--h', hud.offsetHeight + 'px'); }
  if (playing()) { const small = innerHeight < 700; b = land ? 10 : A.gm.info.id === 'tug' ? 225 : A.gm.info.stick ? (A.gm.info.btn ? (small ? 104 : 132) : 92) : A.gm.info.id === 'count' ? 122 : 128; }
  else { const c = $('#screen .card'), logo = $('#screen .logo'); if (c && land) r = innerWidth - c.getBoundingClientRect().left; if (c && !land) b = Math.min(innerHeight - t - 120, innerHeight - c.getBoundingClientRect().top + 8); if (logo && !land) t = logo.getBoundingClientRect().bottom; if (R && R.phase === 'board' && !land) b = Math.max(b, 190); }
  document.documentElement.style.setProperty('--r', r + 'px'); view.setInsets(t, b, r);
}
export const refit = () => insets(true);
let lastTick = -1, myY = 0, held = -1;
const RAM = ['sumo', 'boss', 'noren', 'zabuton', 'paint'];      // 体当たりでぶつかり合うミニゲーム
/* 音と、得点などの飛び出す文字 */
function onEvent(n, i, v) {
  const R = A.R, p = R && R.phase; if (!p || p === 'ready') return;
  if (p === 'play') { if (n === 'coin' || n === 'lose') { if (A.gm.info.id !== 'tug' && v && A.gm.info.id !== 'stop' && A.gm.info.id !== 'daruma') pop(i, (v > 0 ? '＋' : '−') + Math.abs(v), v > 0 ? '' : 'bad'); if (i === A.mine) play(n); return; } if (n === 'dash') { if (i === A.mine && A.gm.info.stick) play(A.gm.info.btn === 'ジャンプ' && !(A.gm.info.team === '1v3' && R.team && R.team[A.mine] === 0) ? 'jump' : A.gm.info.id === 'shoot' ? 'squirt' : 'dash'); return; } play(n === 'hit' && RAM.includes(A.gm.info.id) ? 'charge' : n, i === A.mine ? 1 : 0.55); return; }
  if ((n === 'hit' || n === 'step') && i === undefined) return; if (n === 'coin' || n === 'lose') pop(i, (v > 0 ? '＋' : '−') + Math.abs(v) + '枚', v > 0 ? '' : 'bad'); play(n === 'boom' ? 'volcano' : n, i === undefined || i === A.mine || n === 'stamp' ? 1 : 0.6); if (n === 'stamp') duck(); if (n === 'boom') duck(1.3);
}
function demoState(dt) {
  const gm = A.gm, id = A.R.no + gm.info.id + A.R.round; if (demo.id !== id || (demo.s.over && demo.end > 2.5)) { Object.assign(demo, { id, s: gm.create({ team: A.R.team, solo: A.R.team ? A.R.team.indexOf(0) : 0 }), m: [{}, {}, {}, {}], end: 0, acc: 0 }); view.reset(); }
  demo.acc = Math.min(0.1, demo.acc + dt); while (demo.acc >= K.DT && !demo.s.over) { demo.acc -= K.DT; gm.step(demo.s, [0, 1, 2, 3].map((i) => gm.ai(demo.s, i, 1, demo.m[i]))); } if (demo.s.over) demo.end += dt; return demo.s;
}
function frame(now) {
  requestAnimationFrame(frame); const R0 = A.R, real = Math.max(0, (now - prev) / 1000), paused = (A.mode === 'solo' && A.menu) || A.checking || (isHost() && R0 && R0.paused), dt = Math.min(0.1, real); prev = now; let st = null, h = 0; const clock = performance.now();
  if (isHost() && R0) { if (!paused) for (let i = 0; i < (A.mode === 'host' && R0.phase === 'play' ? 1 : FAST); i++) hostTick(dt, clock); h = hold; } else if (A.mode === 'guest' && R0) { guestTick(dt); h = g.hold; }
  const R = A.R, p = R ? R.phase : '', gm = A.gm, play1 = p === 'play'; if (play1) st = isHost() ? S : guestState(); else if (p === 'ready') st = demoState(dt);
  const next = !R ? 'title' : play1 || p === 'ready' ? gm.info.id : p; if (next !== scene) { scene = next; clearPops(); } view.setCast(R ? R.seats.map((s) => s.ch) : [0, 1, 2, 3, 4, 5, 6, 7]); view.setGame(next); insets();
  if (play1 && h <= 0 && !st.over && !paused && !R.paused) { local += real; if (!isHost() && st.now && Math.abs(local - st.now) > 0.7) local = st.now; }
  if (A.op !== null) P.opening(real); if (R) chat(p, clock); if (p === 'final') P.finalTick(); if (p === 'board') { boardFx(); const q = $('#screen .timer i'); if (q && A.B.lim) q.style.transform = `scaleX(${Math.max(0, 1 - (clock - A.bAt) / 1000 / A.B.lim)})`; }
  const c = { mine: play1 || p === 'board' ? A.mine : -1, team: R && st && R.team, local: play1 ? local : st ? st.time : 0, quiet: gm.info.quiet || gm.info.id === 'stop', radius: st && gm.radiusAt ? gm.radiusAt(st.time) : 0, ranks: st && st.over ? gm.ranks(st) : null, op: R ? null : A.op ?? 99, seats: R && R.seats, res: R && R.res, B: A.B, wide: A.wide, fin: A.fin };
  view.render(st, c, paused && play1 ? 0 : dt, onEvent);
  if (play1) { if (c.boom) play('boom'); if (c.goal) play('win'); if (c.splash) play('splash'); if (c.look === 1 && wasLook !== 1) play('quack'); wasLook = c.look || 0; }
  for (const e of pops) place(e);
  const left2 = p === 'board' && A.B && A.B.step === 'move' && A.B.left > 0 ? A.B.cur : -1, tagB = p === 'board' && A.B && !A.B.fight && !A.B.rep && $('#over').hidden;
  tags.forEach((t, i) => { const bd = tagB && (i === A.mine || i === left2); if (bd) { const s = view.spot(i, 2.05), me = i === A.mine; t.style.visibility = s.on ? 'visible' : 'hidden'; setText(t, (me ? 'あなた' : '') + (i === left2 ? (me ? '　' : '') + `あと${A.B.left}` : '')); t.classList.toggle('me', false); t.classList.toggle('own', me); t.style.background = CHARS[R.seats[i].ch].dark; t.style.transform = `translate(${Math.max(40, Math.min(innerWidth - 40, s.x))}px,${Math.max(100, s.y)}px) translate(-50%,-100%)`; return; }
    t.classList.remove('own'); const s = play1 && !st.over && R.seats[i] && gm.info.id !== 'count' ? view.spot(i, gm.info.id === 'bomb' && view.holder === i ? 3 : 1.95) : { on: false }, show = s.on && (i === A.mine || (!R.seats[i].cpu && st.time < 4) || st.time < 2.5); t.style.visibility = show ? 'visible' : 'hidden'; if (!show) return; const me = i === A.mine; setText(t, me ? 'あなた' : R.seats[i].name); t.classList.toggle('me', me); t.style.background = R.team ? TEAM[R.team[i]] : CHARS[R.seats[i].ch].dark; t.style.transform = `translate(${Math.max(34, Math.min(innerWidth - 34, s.x))}px,${s.y - (me ? 9 : 0)}px) translate(-50%,-100%)`; });
  let big = ''; if (banner) { if (clock > banner.until) banner = null; else big = banner.t; }
  if (play1) {
    const n = Math.ceil(h), me = st.p[A.mine], time = gm.limit - st.time, hide = gm.hideClock || h > 0; if (n > 0) big = String(n); else if (st.over) big = 'そこまで！'; else if (gm.center) big = gm.center(st, local, A.mine); else if (st.time < 0.8) big = 'はじめ！'; else if (me && me.out && st.time - me.out < 1.6) big = 'アウト！'; else if (gm.info.id === 'sumo' && st.time > 11.2 && st.time < 12.6) big = 'ふたが縮む！';
    if (n !== lastCount) { if (n > 0) play('count'); else if (lastCount > 0) play('go'); lastCount = n; } if (st.over && lastLog !== 'o' + R.key + R.round) { lastLog = 'o' + R.key + R.round; play('over'); }
    const cl = $('#clock'), t = Math.max(0, Math.ceil(time)), ten = !hide && t <= 10 && !st.over, five = ten && t <= 5; if (cl) { const ck = gm.clock && gm.clock(st.time), s = gm.hideClock ? (gm.info.id === 'stop' ? '？' : '♨') : ck ? (ck.includes('延長') ? '延長' : String(t)) : String(Math.min(t, gm.limit)); setText(cl, s); cl.classList.toggle('ten', ten && !five); if (five && t > 0 && t !== lastTick) play('count', 0.75); lastTick = five ? t : -1; if (five && !cl.classList.contains('five')) cl.classList.add('five'); if (!five) cl.classList.remove('five'); } const bar = $('#bar i'); bar.style.transform = `scaleX(${gm.hideClock ? 1 : Math.max(0, Math.min(1, time / gm.limit))})`; bar.className = five ? 'five' : ten ? 'ten' : '';
    if (me && h <= 0 && !st.over) { if (gm.info.id === 'paint' && Math.hypot(me.vx, me.vz) > 1) play('paint'); if (myY > 0.3 && !(me.y > 0.06) && !me.out) play('land'); myY = me.y || 0; if (gm.info.id === 'bomb') { if (held >= 0 && view.holder !== held && st.p[held] && !st.p[held].out) play('pass', view.holder === A.mine || held === A.mine ? 1 : 0.6); held = view.holder; } }
    P.chipValues(st); const d = $('#dash'); d.style.setProperty('--cd', me && gm.info.btn === 'ドン！' ? Math.min(1, me.cd / 1.15) : 0); d.classList.toggle('off', !me || !!me.out || (gm.info.id === 'stop' && !!me.f)); choices(st, h);
    if (c.call && c.call.st && !st.over) { const q = P.COLORS[c.call.r.c]; call(`${q.m} ${q.n}`, q.c, q.c === '#f4efe2' || q.c === '#f0b92c'); } else if (gm.info.id === 'daruma' && h <= 0 && !st.over) call(c.look === 2 ? '✕ とまれ！' : c.look === 1 ? '！ ふりむくぞ' : '↑ すすめ！', c.look === 2 ? '#d0432f' : c.look === 1 ? '#e08a1e' : '#2f8a55'); else call('');
    const bt = $('#beat'); bt.hidden = !(gm.info.id === 'tug' && h <= 0 && !st.over); if (!bt.hidden) { let k = gm.near(local); if (gm.beat(k) < local - 0.02) k++; const s = gm.beat(k) - local; bt.firstElementChild.style.transform = `scale(${1 + Math.max(0, s) * 3.1})`; bt.firstElementChild.style.opacity = Math.max(0.15, 1 - s * 1.1); if (k !== lastBeat) { if (lastBeat >= 0 && k > lastBeat) play('beat'); lastBeat = k; } } else lastBeat = -1;
  } else { lastCount = 0; lastTick = -1; myY = 0; held = -1; call(''); $('#beat').hidden = true; }
  music(...track(R, p));
  const bigE = $('#big'); if (setText(bigE, big)) { bigE.className = (big.length > 4 ? 'long ' : '') + (/^[\d.？]+$/.test(big) && big.includes('.') ? '' : 'hit'); }
  const l = A.mode === 'guest' && A.net ? A.net.link : null, quiet = A.mode === 'guest' && R && (g.lost || !l || l.silent > 2000), veil = $('#veil'); veil.hidden = A.back || !(quiet || A.checking || (A.mode === 'guest' && R && R.paused)); if (!veil.hidden) setText(veil.firstElementChild, g.lost ? '部屋主との通信が切れました。\nつなぎ直しています…\n（もどらなければ、だれかが自動で引きつぎます）' : A.checking ? '部屋の様子を確かめています…' : '部屋主の画面を待っています…');
  if (clock - netAt > 500) { netAt = clock; let t = ''; if (l && R) t = `通信 ${l.route || ''} ${Math.round(l.rtt)}ms`; else if (A.mode === 'host' && R) { const ls = seats.filter((s) => s.link).map((s) => s.link); if (ls.length) t = '通信 ' + ls.map((x) => `${(x.route || '')[0] || ''}${Math.round(x.rtt)}`).join('・') + 'ms'; } setText($('#net'), t); P.waitLine(left); }
}
/* 場面に合う曲と、先に読んでおく曲 */
const TOWNS = ['town_spring', 'town_snow', 'town_volcano', 'town_festival'];
function track(R, p) {
  if (!R) return [A.op !== null ? 'opening' : 'lobby', ['lobby']]; const B = R.run === 'board' && p !== 'lobby' ? A.B : null, town = TOWNS[(B ? B.map : R.map) || 0];
  if (p === 'lobby') return ['lobby', [R.kind === 'board' ? town : 'minigame']]; if (p === 'final') return [A.fin && A.fin.shown === 4 ? 'ending' : A.fin && A.fin.drum ? '' : 'award_ceremony', ['ending']];
  const end = B ? B.turn >= B.turns : R.total > 1 && R.no >= R.total, late = B && B.turn > Math.floor(B.turns / 2), mini = end ? 'minigame_final' : 'minigame', road = !B ? 'lobby' : end ? 'final_lap' : late ? 'midgame' : town;
  const more = end ? ['award_ceremony'] : [];
  if (p === 'ready' || p === 'play') return [mini, [road, ...more]]; if (!B || p === 'result') return [road, [mini, ...more]]; return [B.fight ? 'battle' : road, ['battle', mini, ...more]];
}
/* 仲間の大きな演出。音は、自分のことなら大きく、ほかの人のことなら控えめに */
let palNo = 0;
function palFx(st, i, k, from = -1) {
  const o = $('#over'), me = i === A.mine || from === A.mine, v = me ? 1 : 0.55, no = ++palNo, len = { try: 3200, got: 2950, gone: 1700, steal: 1650 }[st]; o.hidden = false; o.className = ''; o.replaceChildren(P.palCard(st, i, k, from));
  setTimeout(() => { if (no === palNo && o.querySelector('.palfx')) o.hidden = true; }, len);
  if (st === 'try') { duck(2.3); play('drum', 0.75 * v, 2); } else if (st === 'got') { duck(2.4); play('pal', 1.3 * v); setTimeout(() => play('fire', v), 260); setTimeout(() => play('fire', 0.7 * v), 900); if (i === A.mine) { play('win', 0.8); try { navigator.vibrate && navigator.vibrate([70, 50, 180]); } catch (e) { /* 振動の無い端末 */ } } } else if (st === 'gone') play('miss', v);
}
/* すごろくの大きな演出：周の合図、はんこ、サイコロ勝負 */
function boardFx() {
  const B = A.B; if (!B) return; const o = $('#over');
  if (seenB.turn !== B.turn || seenB.b !== A.R.round) { if (B.turn && seenB.turn !== B.turn) { flash(B.turn === B.turns ? '最終周！' : `${B.turn}周目`); play('don'); } seenB.turn = B.turn; seenB.b = A.R.round; }
  if (B.step === 'show' && seenB.shown !== B.shown) { seenB.shown = B.shown; play('roll', 1, 0.75); setTimeout(() => A.B === B || (A.B && A.B.shown === B.shown) ? play('stop') : 0, 700); [0, 1, 2, 3].forEach((i) => setTimeout(() => { if (A.B && A.R && A.R.phase === 'board') pop(i, B.plus[i] ? `${B.dice[i] - B.plus[i]}＋${B.plus[i]}` : B.fog && B.fog[i] ? `${B.dice[i]}（湯けむり）` : String(B.dice[i]), 'say'); }, 700)); }
  if ((B.ask || B.fight) && o.querySelector('.hanko')) o.hidden = true;
  if (B.bath && seenB.bath !== B.bath.id) { if (seenB.bath !== undefined && B.n - B.bath.id < 4) { const q = BD.BATHS[B.bath.k]; o.hidden = false; o.className = ''; o.replaceChildren(el('div', { className: 'hanko', style: { '--c': q.c === '#e9dfc8' ? '#8b7a5c' : q.c } }, el('small', { textContent: names(B.bath.i) }), q.name, el('small', { textContent: '入湯済' }))); setTimeout(() => { if (!A.B || !A.B.fight) o.hidden = true; }, 1950); } seenB.bath = B.bath.id; } else if (!B.bath) seenB.bath = 0;
  const F = B.fight; if (F) { const k = F.id + F.st + F.ok.join(''); if (seenB.fight !== k) { const show = F.st === 'show' && seenB.fid !== F.id, open = !seenB.fight; seenB.fight = k; seenB.fid = F.id; o.hidden = false; o.className = 'top'; if (F.st !== 'loot') P.fight(F, o, show); if (open) { play('fight'); duck(0.6); } if (show) { play('roll', 1, 1.25); setTimeout(() => play('stop'), 1200); setTimeout(() => { if (!A.B) return; duck(1.1); play(F.w.includes(A.mine) ? (F.w[F.win] === A.mine ? 'fightwin' : 'fightlose') : 'fightwin', F.w.includes(A.mine) ? 1 : 0.55); }, 1500); } } } else if (seenB.fight) { seenB.fight = ''; o.hidden = true; o.className = ''; }
  if (B.tuned && seenB.tuned !== B.tuned.id) { if (B.n - B.tuned.id < 3) { play('ok'); B.tuned.v.forEach((v, i) => v && pop(i, v > 0 ? '＋1' : '−1', 'say')); } seenB.tuned = B.tuned.id; } if (B.gain && seenB.gain !== B.gain.id) { if (B.n - B.gain.id < 3) { play('win'); pop(B.gain.i, `＋${B.gain.v}点`); } seenB.gain = B.gain.id; }
  const J = B.meet; if ((B.ask || B.fight) && o.querySelector('.palfx')) o.hidden = true;
  if (J && seenB.meet !== J.id) { if (B.n - J.id < 4) palFx(J.st, J.i, J.k); seenB.meet = J.id; }
  const Q = B.stole; if (Q && seenB.stole !== Q.id) { if (B.n - Q.id < 3) { play(Q.o === A.mine ? 'taken' : 'pal', Q.o === A.mine || Q.i === A.mine ? 1 : 0.6); duck(1); pop(Q.o, 'とられた！', 'bad'); palFx('steal', Q.i, Q.k, Q.o); } seenB.stole = Q.id; }
  if (B.rep && seenB.rep !== B.rep.id) { seenB.rep = B.rep.id; flash(B.rep.last ? '最終決戦！' : '中間報告', 1.5); play('lap'); duck(1.2); }
  if (B.rule && seenB.rule !== B.rule) { if (seenB.turn === B.turn) { play('rule'); duck(1.2); } } seenB.rule = B.rule; const E = B.se; if (E && seenB.se !== E.id) { if (B.n - E.id < 4) play(E.n, E.i < 0 || E.i === A.mine ? 1 : 0.6); seenB.se = E.id; }
}
/* 結果を、この端末の記録帳に1回だけ残す */
export function log() {
  const R = A.R; if (R.phase === 'result' && lastLog !== 'r' + R.key + R.round) { lastLog = 'r' + R.key + R.round; play(R.res[A.mine] === 1 ? 'win' : 'lost'); duck(1); { const c = [0, 1, 2, 3].filter((i) => R.seats[i].cpu && !R.res.every((r) => r === 1)), i = c[R.round % c.length]; if (c.length) setTimeout(() => A.R === R && R.phase === 'result' && talk(i, R.res[i] === 1 ? 'win' : 'lose', R.round, 1500), 700); } if (once(`r${R.key}${R.round}.${A.mine}`)) logGame(R.game, R.res[A.mine], R.res.every((r) => r === 1), R.pts[A.mine], R.solo[A.mine], R.seats.filter((s) => !s.cpu).length); }
  if (R.phase === 'final' && lastLog !== 'f' + R.fin.id) { lastLog = 'f' + R.fin.id; if (once(`f${R.fin.id}.${A.mine}`)) logFinal(R.fin.board, R.fin.rank[A.mine], R.fin.stamps ? R.fin.stamps[A.mine] : 0); }
}

/* ───────── 端末まわり ───────── */
let wake = null, hidAt = 0;
async function keepAwake() { try { if (navigator.wakeLock && document.visibilityState === 'visible') wake = await navigator.wakeLock.request('screen'); } catch (e) { /* 使えない端末では何もしない */ } }
/* 部屋主が別のアプリに切り替えたら一時停止し、戻ったら3つ数えて再開する */
document.addEventListener('visibilitychange', () => {
  const hid = document.visibilityState === 'hidden'; sleep(hid); if (hid) keep(true); else keepAwake(); if (!isHost() || !A.R) return;
  if (hid) { hidAt = Date.now(); A.R.paused = true; publish(); } else if (A.mode === 'host' && Date.now() - hidAt > 9000 && seats.some((s) => !s.cpu && s.i !== A.mine)) comeBack(); else { if (A.mode === 'host') A.net.revive(); resume(); }
});
/* ページを閉じる・読み込み直すとき。席を残したまま引きついでもらう */
addEventListener('pageshow', (e) => { if (e.persisted && A.mode) { location.reload(); return; } sleep(document.hidden); });
addEventListener('online', () => { if (A.mode === 'host') A.net.revive(); }); addEventListener('focus', () => sleep(document.hidden));
addEventListener('pagehide', () => { sleep(true); keep(true); if (A.mode === 'host') for (const s of seats) if (s.link) { s.link.sendFast({ k: 'end', keep: 1 }); s.link.send({ k: 'end', keep: 1 }); } });
addEventListener('resize', () => { view.resize(); insets(true); });
/* iPhoneでは、指をはなした時だけ音を始められる */
addEventListener('pointerdown', () => { if (!wake || wake.released) keepAwake(); }, true); for (const n of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(n, unlock, true);
whenMute(() => toast('画面にふれると 音が戻ります'));
for (const n of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(n, (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); }, { passive: false });
if (TEST) window.__t = () => { const st = playing() ? (isHost() ? S : guestState()) : null; return { mode: A.mode, phase: A.R && A.R.phase, round: A.R && A.R.round, gen: A.R && A.R.gen, hold: isHost() ? hold : g.hold, local, game: A.gm.info.id, time: st && st.time, p: st && st.p.map((p) => [p.x, p.z, p.out, p.pts]), B: A.B && clone(A.B), fin: A.fin, R: A.R, mine: A.mine, calls: view.r.info.render.calls, tri: view.r.info.render.triangles, mem: [view.r.info.memory.geometries, view.r.info.memory.textures, view.r.info.programs.length] }; };
window.started = true; P.boot(); warm(A.op !== null ? 'opening' : 'lobby'); requestAnimationFrame(frame);
