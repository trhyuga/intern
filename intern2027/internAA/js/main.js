/* 部屋の管理。部屋主の端末が進行を持ち、区切りごとに全員へ配る。
   公開前の答え（S と A.my）は、本人と部屋主の端末のメモリにだけある */
import { HostNet, GuestNet, cleanCode } from './net.js';
import { store, session, newToken, mark, cleanName, toast } from './ui.js';
import * as G from './rules.js';
import { byId } from './data/topics.js';
import { show } from './journey.js';

const AWAY = 20000;      // 切れた人を待つ時間
export const A = { mode: '', R: null, me: -1, my: null, name: '', role: 'student', busy: '', asked: cleanCode(new URLSearchParams(location.search).get('room')) };
let S = G.newSecret(), net = null, token = '', id = '', links = new Map(), gone = new Map(), lastLook = 0, lonely = 0, run = 0;
export const isHost = () => A.mode === 'host';
const isAway = (i) => { const s = A.R.seats[i]; return !s.up && Date.now() - (gone.get(s.id) || 0) > AWAY; };

async function who() { const t = session.get('token') || newToken(); session.set('token', t); token = t; id = await mark(t); }
function remember() { const v = A.R ? { code: A.R.code, gen: A.R.gen, token, t: Date.now() } : null; session.set('room', v); store.set('room', v); }
/* 読み込み直しや、スマホがページを捨てた時に、元の部屋へ戻る */
export function lastRoom() { const v = session.get('room') || store.get('room'); return v && /^[A-Z]{5}$/.test(v.code) && typeof v.token === 'string' && Date.now() - v.t < 3 * 3600e3 ? v : null; }
export function setMe(name, role) { A.name = cleanName(name) || 'たびびと'; A.role = ['student', 'staff', 'hr'].includes(role) ? role : 'student'; store.set('me', { name: A.name, role: A.role }); }

const seenLook = () => Math.floor(Math.random() * 6);

/* ───────── 部屋主 ───────── */
export async function openRoom() {
  await who(); A.busy = '部屋を用意しています'; show(); const my = ++run, n = new HostNet();
  try { await n.open(onLink, null); } catch (e) { n.stop(); if (my === run) { A.busy = ''; show(); toast('部屋を作れませんでした。電波を確かめて、もう一度お試しください'); } return; }
  if (my !== run) return n.stop();
  net = n; A.mode = 'host'; A.busy = ''; A.R = G.newRoom(n.code); A.R.seats.push(G.newSeat(id, A.name, A.role, false, seenLook())); A.me = 0; S = G.newSecret(); publish();
}
export function publish() {
  const R = A.R; G.openClues(R, isAway); for (const [sid, l] of links) { const you = R.seats.findIndex((s) => s.id === sid); if (you >= 0) l.send({ k: 'room', you, r: G.viewOf(R, you) }); }
  sync(); remember(); show();
}
function onLink(l) {
  let sid = ''; const late = setTimeout(() => l.close(), 10000);
  l.onMsg = async (d) => {
    const R = A.R; if (!isHost() || !R) return;
    if (!sid) {
      if (d.k !== 'hello' || typeof d.token !== 'string' || d.token.length > 64) return; clearTimeout(late); const m = await mark(d.token); if (l.dead || !isHost()) return;
      let s = R.seats.find((x) => x.id === m);
      if (!s) {
        if (R.phase !== 'lobby') { l.send({ k: 'no', why: 'この部屋は、もう旅に出ています。次の回で参加してください' }); return setTimeout(() => l.close(), 1500); }
        if (R.seats.length >= G.MAX) { const b = R.seats.findIndex((x) => x.bot); if (b < 0) { l.send({ k: 'no', why: 'この部屋は満員です（6人まで）' }); return setTimeout(() => l.close(), 1500); } R.seats.splice(b, 1); }
        s = G.newSeat(m, cleanName(d.name) || 'たびびと', ['student', 'staff', 'hr'].includes(d.role) ? d.role : 'student', false, G.freeLook(R)); R.seats.push(s);
      }
      sid = m; const old = links.get(m); links.set(m, l); if (old && old !== l) { old.onClose = null; old.send({ k: 'moved' }); setTimeout(() => old.close(), 300); }
      s.up = true; gone.delete(m); return publish();
    }
    if (d.k === 'bye') return left(sid, true); act(R.seats.findIndex((s) => s.id === sid), d);
  };
  l.onClose = () => { clearTimeout(late); if (sid && links.get(sid) === l) left(sid, false); };
}
function left(sid, bye) {
  const l = links.get(sid); links.delete(sid); if (l) { l.onClose = null; l.close(); } const R = A.R, i = R.seats.findIndex((s) => s.id === sid); if (i < 0) return;
  if (bye && R.phase === 'lobby') R.seats.splice(i, 1); else { R.seats[i].up = false; gone.set(sid, bye ? 0 : Date.now()); } settle(); publish();
}
/* だれかの操作。n（何番目の番か）が合わない遅れて届いた操作は捨てる */
function act(i, d) {
  const R = A.R; if (i < 0 || !R || d.n !== R.n) return; let done = false;
  if (d.k === 'pick') done = G.pick(R, i, d.c); else if (d.k === 'ans') done = G.answer(R, S, i, d.self, d.guess);
  else if (d.k === 'look') done = G.setLook(R, i, d.v); else if (d.k === 'give') done = G.give(R, S, i, d.v);
  else if (d.k === 'next' && (R.phase === 'step' ? G.canNext(R, i) : i === R.main || i === R.host)) done = G.advance(R, S);
  if (done) { settle(); publish(); }
}
function settle() {
  const R = A.R; if (R.phase === 'step') { const moved = R.step.t === 'mirror' ? isAway(R.main) : G.resolve(R, S, isAway); if (moved && (R.step.t === 'mirror' || R.step.t === 'look')) G.advance(R, S); return moved; }
  if (G.allDone(R, isAway)) G.reveal(R, S); else if ((R.phase === 'pick' || (R.phase === 'answer' && !R.done[R.main])) && isAway(R.main)) { const n = R.seats[R.main].name; G.skip(R, S); toast(n + 'さんの番は、あとで話しましょう'); }
}
export function startGame() { A.R.seats = A.R.seats.filter((s) => s.up); A.R.host = A.R.seats.findIndex((s) => s.id === id); S = G.newSecret(); if (G.start(A.R)) publish(); else toast('2人から遊べます'); }
export function setMode(m) { A.R.mode = m; publish(); }
/* 見本の仲間を count 人まで足す（名前の重なりと満員は避ける） */
export function addSample(count = 1) { const R = A.R; for (const x of G.SAMPLES) { if (count < 1 || R.seats.length >= G.MAX) break; if (R.seats.some((s) => s.name === x.n)) continue; R.seats.push(G.newSeat('bot' + x.n, x.n, x.role, true, G.freeLook(R))); count--; } publish(); }
export function dropSample() { const i = A.R.seats.findLastIndex((s) => s.bot); if (i >= 0) { A.R.seats.splice(i, 1); publish(); } }
export function dontWait() { const R = A.R; if (R.phase === 'step') { if (!G.resolve(R, S, isAway, true) || R.step.t === 'look') G.advance(R, S); return publish(); } if (!G.reveal(R, S)) G.skip(R, S); publish(); }
export function again() { const R = A.R, n = G.newRoom(R.code); Object.assign(n, { gen: R.gen, mode: R.mode, seats: R.seats.filter((s) => s.up).map((s) => G.newSeat(s.id, s.name, s.role, s.bot, s.look)) }); n.host = n.seats.findIndex((s) => s.id === id); A.R = n; A.my = null; S = G.newSecret(); publish(); }

/* 一人で試すための「見本の仲間」。それぞれの性格に沿って選び、時々ちがう答えも選ぶ */
let botAt = 0;
function bots() {
  const R = A.R, now = Date.now(); if (!R.seats.some((s) => s.bot) || now < botAt) return; botAt = now + 900 + Math.random() * 900; const minds = G.sampleMinds(R), sway = (p) => (Math.random() < .15 ? null : p);
  if (R.phase === 'pick' && R.seats[R.main].bot) return act(R.main, { k: 'pick', n: R.n, c: Math.floor(Math.random() * 3) });
  if (R.phase === 'step') { for (const [i, s] of R.seats.entries()) if (s.bot) { const v = G.botMove(R, i, Math.random, minds); if (v) return act(i, { k: 'give', n: R.n, v }); } if (R.seats[R.main] && R.seats[R.main].bot && R.step.t === 'mirror' && R.seats[R.main].grow) return; }
  if (R.phase === 'answer') { const i = R.seats.findIndex((s, j) => s.bot && !R.done[j]); if (i >= 0) { const axes = byId[R.topic].o.map((o) => o.ax), my = (k) => G.likely(axes, sway(minds[k]), Math.random); act(i, { k: 'ans', n: R.n, self: my(i), guess: my(R.main) }); } }
}

/* ───────── 参加者 ───────── */
export async function joinRoom(code, gen = 0, back = '') {
  if (back) session.set('token', back); await who(); A.busy = '部屋をさがしています'; show(); const my = ++run, n = new GuestNet();
  try { const l = await n.connect(code, 15000, null, gen, 6000); if (my !== run) return n.stop(); net = n; A.mode = 'guest'; A.R = null; attach(l); } catch (e) { n.stop(); if (my !== run) return; A.busy = ''; remember(); show(); toast(e.message === 'peer-unavailable' ? 'その部屋は見つかりませんでした。コードを確かめてください' : 'つながりませんでした。電波を確かめて、もう一度お試しください'); }
}
function attach(l) {
  l.onMsg = (d) => {
    if (!net || net.link !== l) return;
    if (d.k === 'room' && d.r && Array.isArray(d.r.seats)) { A.R = d.r; A.me = d.you; A.busy = ''; sync(); remember(); show(); }
    else if (d.k === 'no') { leave(); toast(d.why); } else if (d.k === 'moved') { leave(); toast('別の画面で続きを開きました'); }
  };
  l.onClose = () => { if (net && net.link === l) lost(); };
  l.send({ k: 'hello', token, name: A.name, role: A.role });
}
/* 部屋主とつながらなくなった。まず元の部屋をさがし、いなければ順番に引きつぐ */
async function lost() {
  const R = A.R; if (!R) { leave(); return toast('部屋が見つからなくなりました'); } const my = ++run; net.stop(); A.busy = 'つなぎ直しています'; show();
  const heirs = R.seats.map((_, i) => i).filter((i) => i !== R.host && R.seats[i].up && !R.seats[i].bot), rank = Math.max(0, heirs.indexOf(A.me));
  const t0 = Date.now(), turnAt = rank * 8000;
  for (let round = 0; my === run; round++) {
    const l = await search(R, my); if (my !== run) return; if (l) return attach(l);
    if (Date.now() - t0 < turnAt) { await new Promise((r) => setTimeout(r, 600)); continue; }
    const h = new HostNet();
    try { await h.open(onLink, null, { code: R.code, gen: R.gen + 1 }); if (my !== run) return h.stop(); return takeOver(h); } catch (e) { h.stop(); if (Date.now() - t0 > 90000) { A.busy = ''; leave(); return toast('つなぎ直せませんでした。同じコードで入り直せます'); } await new Promise((r) => setTimeout(r, 1000)); }
  }
}
/* 元の部屋主と、引きついだ人を、同時にさがす。先に見つかったほうにつなぐ */
function search(R, my) {
  return new Promise((ok) => {
    const all = [0, 1, 2].map(() => new GuestNet()); let left = all.length, found = false;
    all.forEach((n, k) => n.probe(R.code, R.gen + k, 1, 0).catch(() => null).then((l) => { left--; if (l && !found && my === run) { found = true; net = n; for (const x of all) if (x !== n) x.stop(); ok(l); } else { n.stop(); if (!left && !found) ok(null); } }));
  });
}
/* 公開ずみの内容は全員が持っているので、そのまま続けられる。答えの途中だった問いだけやり直す */
function takeOver(h) {
  const R = A.R, t = Date.now(); net = h; links = new Map(); gone = new Map(); S = G.newSecret(); A.mode = 'host'; A.busy = ''; R.gen++; R.host = A.me; R.done = R.seats.map(() => false); G.remakeClue(R);
  for (const s of R.seats) if (!s.bot && s.id !== id) { s.up = false; gone.set(s.id, t); } publish(); toast('部屋主を引きつぎました');
}
/* 自分が部屋主のまま全員と切れた時、別の人が引きついでいないか確かめる */
async function lookAround() {
  const R = A.R, my = run, g = new GuestNet(), l = await g.probe(R.code, R.gen + 1, 2, 0); if (!l) return g.stop(); if (my !== run || !isHost() || links.size) return g.stop();
  net.stop(); links = new Map(); net = g; A.mode = 'guest'; attach(l);
}

/* ───────── 共通 ───────── */
export function doPick(c) { send({ k: 'pick', n: A.R.n, c }); }
export function doAnswer(self, guess) { A.my = { k: 'ans', n: A.R.n, self, guess }; send(A.my); show(); }
export function doGive(v) { A.my = { k: 'give', n: A.R.n, v }; send(A.my); show(); }
export function doSay(v) { send({ k: 'give', n: A.R.n, v }); }
export function doLook(v) { send({ k: 'look', n: A.R.n, v }); }
export function redo() { A.my = null; show(); }
export function doNext() { send({ k: 'next', n: A.R.n }); }
function send(d) { if (isHost()) act(A.me, d); else if (net && net.link) net.link.send(d); }
/* 引きつぎで答えが消えた時は、手元の答えをもう一度送る */
let sent = 0;
const open = () => { const R = A.R, m = A.my; return m && m.n === R.n && (m.k === 'ans' ? R.phase === 'answer' : R.phase === 'step' && !R.step.out && (R.step.t !== 'clue' || m.v.tries === R.step.tries)); };
function sync() { const R = A.R; if (A.my && !open()) A.my = null; if (A.my && !R.done[A.me] && Date.now() - sent > 1500) { sent = Date.now(); const d = A.my; setTimeout(() => { if (A.R && A.my === d && open() && !A.R.done[A.me]) send(d); }, 50); } }
export function leave() {
  run++; if (net) { if (isHost()) { net.stop(); } else { if (net.link) { net.link.onClose = null; net.link.send({ k: 'bye' }); } const n = net; setTimeout(() => n.stop(), 300); } }
  net = null; links = new Map(); gone = new Map(); S = G.newSecret(); Object.assign(A, { mode: '', R: null, me: -1, my: null, busy: '' }); session.set('room', null); store.set('room', null); show();
}
setInterval(() => {
  if (!A.R || A.busy) return; const now = Date.now(); if (isHost()) {
    for (const l of links.values()) if (l.silent > 7000) l.close();
    const R = A.R, before = R.n + R.phase, moved = settle(); if (G.openClues(R, isAway) || moved || before !== R.n + R.phase) publish(); bots();
    if (R.phase === 'lobby') { const k = R.seats.length; R.seats = R.seats.filter((s, i) => i === A.me || s.up || !isAway(i)); if (k !== R.seats.length) { A.me = R.host = R.seats.findIndex((s) => s.id === id); publish(); } }
    if (links.size) lonely = 0; else if (R.seats.some((s) => !s.bot && s.id !== id)) { lonely ||= now; if (now - lonely > 6000 && now - lastLook > 12000) { lastLook = now; lookAround(); } }
  } else if (net && net.link && net.link.silent > 7000) net.link.close();
}, 400);
let wake = null;
export async function keepAwake() { try { if (navigator.wakeLock && !document.hidden) wake = await navigator.wakeLock.request('screen'); } catch (e) { /* できない端末もある */ } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && A.R) keepAwake(); });
const me = store.get('me'); if (me) { A.name = cleanName(me.name); A.role = me.role; } show();
