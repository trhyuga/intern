/* 画面の進行と部屋の管理。
   部屋を作った人の端末（親）が部屋の様子 R と試合の状態を持ち、全員に配る。1人で遊ぶときは通信なしの親として動く。 */
import * as K from './games/kit.js';
import { GAMES, byId, teamsFor, playlist, gains } from './games/index.js';
import { Stage } from './stage.js';
import { CHARS, portraits } from './chars.js';
import { HostNet, GuestNet, cleanCode } from './net.js';
import { play, unlock, isMuted, toggleMute, music, sleep } from './sound.js';
import qrcode from '../lib/qrcode.mjs';

const $ = (s) => document.querySelector(s);
/* 文字は必ず textContent で入れる（相手の名前に何が書かれていても安全） */
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === 'style' || k === 'data') Object.assign(k === 'style' ? e.style : e.dataset, v); else if (k in e) e[k] = v; else e.setAttribute(k, v); }
  e.append(...kids.filter((x) => x !== null && x !== undefined && x !== false)); return e;
}
const store = { get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 無視 */ } } };
const cleanName = (s) => Array.from(String(s || '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f]/g, '').trim()).slice(0, 8).join('');
const token = (() => { let t; try { t = sessionStorage.getItem('ykm-token'); } catch (e) { /* 無視 */ } if (!t) { t = Array.from(crypto.getRandomValues(new Uint32Array(3)), (n) => n.toString(36)).join(''); try { sessionStorage.setItem('ykm-token', t); } catch (e) { /* 無視 */ } } return t; })();
const num = (v) => (Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0);

let mode = '';                 // '' | 'solo' | 'host' | 'guest'
let R = null, mine = -1;       // 部屋の様子、自分の席
let gm = GAMES[0], S = gm.create();   // 今のミニゲームと、親：試合の状態そのもの
const demo = { s: gm.create(), m: [{}, {}, {}, {}], end: 0, acc: 0 };   // タイトルや待合室の後ろで遊ぶCPU
let local = 0;                 // この端末で測った、始まってからの秒数
let seats = [], net = null, mems = [{}, {}, {}, {}];
let hold = 0, acc = 0, sinceSnap = 0, endWait = 0, readyLeft = 0;
let faces = [];
const view = new Stage($('#view'));
faces = portraits();

/* ───────── 操作 ───────── */
const ctl = { x: 0, z: 0, taps: 0, c: 0, v: 0 }, keys = new Set();
{
  const pad = $('#pad'), st = $('#stick'), knob = st.firstElementChild, btn = $('#dash'); let id = null, ox = 0, oy = 0;
  const put = (x, y) => { let dx = x - ox, dy = y - oy; const d = Math.hypot(dx, dy), m = 50; if (d > m) { dx *= m / d; dy *= m / d; } knob.style.transform = `translate(${dx}px,${dy}px)`; const k = d < 7 ? 0 : 1; ctl.x = dx / m * k; ctl.z = dy / m * k; };
  pad.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; try { pad.setPointerCapture(id); } catch (x) { /* 無視 */ } ox = e.clientX; oy = e.clientY; st.style.left = ox + 'px'; st.style.top = oy + 'px'; if (R && R.phase === 'play' && gm.info.stick) st.classList.add('on'); put(ox, oy); });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId === id) put(e.clientX, e.clientY); });
  const up = (e) => { if (e && e.pointerId !== id) return; id = null; st.classList.remove('on'); ctl.x = ctl.z = 0; };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, up);
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); tap(); btn.classList.add('down'); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(n, () => btn.classList.remove('down'));
  const ARROW = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
  addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT' || !R || R.phase !== 'play') return; if (ARROW[e.code]) { keys.add(ARROW[e.code]); e.preventDefault(); } if (e.code === 'Space' && !e.repeat) { tap(); e.preventDefault(); } });
  addEventListener('keyup', (e) => keys.delete(ARROW[e.code])); addEventListener('blur', () => { keys.clear(); id = null; up(); });
}
/* ボタンを押した。「ぴったり10秒」は押した瞬間の秒数を1回だけ覚える */
function tap() { if (!R || R.phase !== 'play') return; ctl.taps++; if (local > 0.3 && !ctl.v) ctl.v = local + Math.max(0, performance.now() - prev) / 1000; if (!gm.info.stick) play('tap'); }
let usedTaps = 0;
function readInput() {
  let x = ctl.x, z = ctl.z;
  if (keys.size) { x = keys.has('r') - keys.has('l'); z = keys.has('d') - keys.has('u'); const d = Math.hypot(x, z) || 1; x /= d; z /= d; }
  const n = ctl.taps - usedTaps; usedTaps = ctl.taps; if (!gm.info.stick) x = z = 0; return { x, z, dash: n > 0, n, c: ctl.c, v: gm.info.id === 'stop' ? ctl.v : 0 };
}

/* ───────── 親（試合を進める側） ───────── */
const emptySeat = (i) => ({ i, ch: i, coins: 0, cpu: true, name: '', token: '', link: null, up: true, ready: true, taps: 0, inp: { x: 0, z: 0, c: 0, v: 0 }, d: null, want: 0, ack: 0, last: 0, gone: 0 });
function startHost(m, name) {
  mode = m; seats = [0, 1, 2, 3].map(emptySeat); Object.assign(seats[0], { cpu: false, name, token });
  mine = 0; R = { phase: 'lobby', level: 1, len: 5, code: '', res: null, signal: true, game: 'sumo', no: 0, total: 0 }; publish();
}
/* 全員に今の部屋の様子を配り、自分の画面も作り直す */
function publish() {
  R.seats = seats.map((s) => ({ cpu: s.cpu, ch: s.ch, name: s.cpu ? CHARS[s.ch].name : s.name, up: s.up, ready: s.ready, coins: s.coins }));
  for (const s of seats) if (s.link) s.link.send({ k: 'room', you: s.i, r: R });
  show();
}
function onLink(l) {
  const to = setTimeout(() => l.close(), 10000);   // あいさつが無い相手は切る
  l.onMsg = (d) => {
    let s = seats.find((x) => x.link === l);
    if (!s) {
      if (d.k !== 'hello' || typeof d.token !== 'string') return;
      clearTimeout(to);
      s = seats.find((x) => !x.cpu && x.i && x.token === d.token.slice(0, 40)) || seats.find((x) => x.cpu);
      if (!s) { l.send({ k: 'full' }); setTimeout(() => l.close(), 1000); return; }
      if (s.link) { s.link.onClose = null; s.link.close(); }
      Object.assign(s, { cpu: false, name: cleanName(d.name) || 'ゲスト', token: d.token.slice(0, 40), link: l, up: true, d: null, want: 0, last: performance.now(), ready: false, gone: 0 });
      publish(); return;
    }
    if (d.k === 'i') {                              // 操作
      if (!Number.isFinite(d.n) || !Number.isFinite(d.d)) return;
      if (s.seq && d.n < s.seq && s.seq - d.n < 600) return;     // 追い越された古い操作は捨てる
      s.seq = d.n; s.last = performance.now(); s.inp = { x: num(d.x), z: num(d.z), c: Number.isInteger(d.c) ? d.c : 0, v: Number.isFinite(d.v) ? Math.max(0, Math.min(20, d.v)) : 0 };
      const len = Math.hypot(s.inp.x, s.inp.z); if (len > 1) { s.inp.x /= len; s.inp.z /= len; }
      if (s.d === null) s.d = d.d; if (d.d > s.d) { s.want = 8; s.taps += Math.min(15, d.d - s.d); s.d = d.d; }
      s.ack = Math.abs(d.n - s.ack) > 12 ? d.n : s.ack + (d.n - s.ack) * 0.1;
    } else if (d.k === 'ready' && R.phase === 'ready' && !s.ready) { s.ready = true; publish(); checkReady(); }
    else if (d.k === 'char') changeChar(s, d.c);
    else if (d.k === 'bye') { leave(s); }
  };
  l.onClose = () => { clearTimeout(to); const s = seats.find((x) => x.link === l); if (s) { s.link = null; s.up = false; s.gone = performance.now(); publish(); checkReady(); } };
}
function leave(s) { const l = s.link; Object.assign(s, emptySeat(s.i), { ch: s.ch, coins: s.coins }); if (l) { l.onClose = null; l.close(); } publish(); checkReady(); }
/* キャラを選ぶ。ほかの人が使っていれば断り、CPUが使っていれば入れかえる */
function changeChar(s, c) {
  if (R.phase !== 'lobby' || !CHARS[c]) return; const o = seats.find((x) => x.ch === c); if (o === s || (o && !o.cpu)) return;
  if (o) o.ch = s.ch; s.ch = c; publish();
}
/* 連戦を始める／次のゲームへ */
function startSeries(list) { R.list = list; R.total = list.length; R.no = 0; R.solos = []; seats.forEach((s) => { s.coins = 0; }); nextGame(); }
function nextGame() {
  if (R.no >= R.total) return setPhase('final');
  const g2 = byId(R.list[R.no++]), o = teamsFor(g2, R.solos); if (o.solo !== undefined) R.solos.push(o.solo);
  gm = g2; R.game = gm.info.id; S = gm.create(o); R.team = S.ex.team || null; setPhase('ready');
}
function watchSeats(now) {
  for (const s of seats) {
    if (s.cpu || !s.i) continue;
    if (s.link && s.link.silent > 8000) { s.link.close(); continue; }
    if (!s.up && R.phase === 'lobby' && now - s.gone > 25000) leave(s);
  }
}
function setPhase(p) {
  R.phase = p;
  if (p === 'ready') { seats.forEach((s) => { s.ready = s.cpu; }); readyLeft = 40; }
  if (p === 'play') { mems = [{}, {}, {}, {}]; hold = 3; endWait = 0; acc = 0; newRound(); seats.forEach((s) => { s.want = 0; s.taps = 0; s.inp = { x: 0, z: 0, c: 0, v: 0 }; }); R.res = null; R.round = (R.round || 0) + 1; }
  if (p === 'result') { R.res = gm.ranks(S); R.gain = gains(gm, R.res); R.note = seats.map((s, i) => (gm.note ? gm.note(S, i) : '')); R.gain.forEach((v, i) => { seats[i].coins += v; }); }
  publish();
}
function newRound() { ctl.c = 0; ctl.v = 0; usedTaps = ctl.taps; local = 0; }
function checkReady() { if (R && R.phase === 'ready' && seats.every((s) => s.ready || !s.up)) setPhase('play'); }
function hostTick(dt, now) {
  watchSeats(now);
  if (R.phase === 'ready') { readyLeft -= dt; if (readyLeft <= 0) setPhase('play'); return; }
  if (R.phase !== 'play') return;
  if (hold > 0) { hold = Math.max(0, hold - dt); usedTaps = ctl.taps; }
  else {
    acc += dt;
    while (acc >= K.DT && !S.over) {
      acc -= K.DT;
      const own = readInput();
      const inputs = seats.map((s) => {
        if (s.i === mine) return own;
        s.ack++;
        if (s.cpu || !s.up || now - s.last > 1500) return gm.ai(S, s.i, R.level, mems[s.i]);   // 連絡が途切れた人はCPUが代わる
        const p = S.p[s.i], dash = s.want > 0, n = s.taps; s.taps = 0; if (dash) s.want = p.cd <= 0 && p.stun <= 0 && p.y <= 0 ? 0 : s.want - 1;
        return { ...s.inp, dash, n };
      });
      gm.step(S, inputs);
    }
    if (S.over) { acc = 0; endWait += dt; if (endWait > 2.2) return setPhase('result'); }
  }
  sinceSnap += dt;
  if (sinceSnap > 1 / 32) { sinceSnap = 0; snapNo++; const s = K.pack(S); for (const q of seats) if (q.link) q.link.sendFast({ k: 's', n: snapNo, a: Math.round(q.ack), h: Math.round(hold * 100) / 100, r: R.round, s }); }
}
let snapNo = 0;

/* ───────── 参加者 ───────── */
const g = { buf: [], off: null, tick: 0, hist: [], me: null, ex: 0, ez: 0, n: 0, acc: 0, d: 0, hold: 0, lost: false, code: '', name: '', round: 0, silent: 0 };
async function joinRoom(code, name) {
  mode = 'guest'; Object.assign(g, { code, name, buf: [], off: null, lost: false }); net = new GuestNet(); const my = net;
  msgCard('部屋をさがしています…', '部屋コード ' + code, 'やめる', quit);
  try {
    const l = await my.connect(code, 45000, (why) => msgCard('部屋をさがしています…', why === 'peer-unavailable' ? '部屋がまだ見つかりません。コードが合っているか、部屋を作った人がゲーム画面を開いているか確かめてください。' : 'つなぎ直しています。', 'やめる', quit));
    if (net !== my) return; attach(l);
  } catch (e) { if (net !== my) return; stopAll(); msgCard('つながりませんでした', why(e.message), 'もどる', title); }
}
const WHY = { 'peer-unavailable': '部屋が見つかりません。コードを確かめてください。', blocked: 'この回線の組み合わせでは、端末同士を直接つなげないようです。2人とも同じ Wi-Fi につなぐと、うまくいくことがあります。', load: '通信の部品を読み込めませんでした。電波を確かめてください。', timeout: '時間内につながりませんでした。電波を確かめてください。', network: '取り次ぎのサーバーにつながりません。電波を確かめてください。' };
const why = (m) => WHY[m] || '通信できませんでした（' + m + '）。少し待ってからもう一度ためしてください。';
function attach(l) {
  Object.assign(g, { buf: [], off: null, n: 0, lost: false }); l.onMsg = fromHost; l.onClose = lostHost;
  l.send({ k: 'hello', name: g.name, token });
}
function fromHost(d) {
  if (d.k === 'room' && d.r && Array.isArray(d.r.seats)) {
    const was = R && R.phase, old = R && R.no + R.game; R = d.r; mine = d.you; gm = byId(R.game); if (old !== R.no + R.game) { g.buf = []; g.blank = gm.create({ team: R.team, solo: R.team ? R.team.indexOf(0) : 0 }); }
    if (R.round !== g.round || was !== 'play') { if (R.round !== g.round) { g.buf = []; g.me = null; g.hist = []; g.hold = 3; newRound(); } g.round = R.round; }
    show();
  } else if (d.k === 's' && Array.isArray(d.s)) {
    if (d.n <= g.n || (R && d.r !== R.round)) return; g.n = d.n;
    const now = performance.now() / 1000, st = K.unpack(d.s); g.hold = d.h;
    g.buf.push({ at: now, s: st }); if (g.buf.length > 40) g.buf.shift();
    const off = st.time - now; g.off = g.off === null || Math.abs(off - g.off) > 0.3 ? off : g.off + (off - g.off) * 0.08;
    correct(st.p[mine], d.a);
  } else if (d.k === 'full') { stopAll(); msgCard('満員です', 'この部屋には、もう4人います。', 'もどる', title); }
  else if (d.k === 'end') { stopAll(); msgCard('部屋が閉じられました', '部屋を作った人が終了しました。', 'もどる', title); }
}
/* 親から届いた自分の位置を起点に、まだ届いていない操作をやり直して今の位置を出す */
function correct(p, ack) {
  if (!p) return; const old = g.me; g.hist = g.hist.filter((h) => h.n > ack);
  const q = { ...p }; for (const h of g.hist) gm.move(q, h, K.DT);
  if (old && !q.out) { g.ex += old.x - q.x; g.ez += old.z - q.z; const e = Math.hypot(g.ex, g.ez); if (e > 2.5) g.ex = g.ez = 0; } else g.ex = g.ez = 0;
  g.me = q;
}
async function lostHost() {
  if (mode !== 'guest' || g.lost) return; g.lost = true; const my = net;
  try { const l = await my.connect(g.code, 60000); if (net === my) attach(l); }
  catch (e) { if (net !== my) return; stopAll(); msgCard('通信が切れました', '部屋を作った人とつながらなくなりました。\n' + why(e.message), 'もどる', title); }
}
function guestTick(dt) {
  const l = net && net.link; if (!l || l.dead || !R) return;
  if (l.silent > 8000) { l.close(); return; }
  if (R.phase !== 'play') return;
  g.acc += dt;
  while (g.acc >= K.DT) {
    g.acc -= K.DT; const inp = readInput(); g.tick++;
    if (g.hold > 0) { inp.x = inp.z = inp.n = 0; inp.dash = false; }
    g.d += inp.n;
    const h = { n: g.tick, ...inp };
    if (g.hold <= 0 && g.me && !g.me.out) { gm.move(g.me, h, K.DT); g.hist.push(h); if (g.hist.length > 90) g.hist.shift(); }
    if (g.tick % 2 === 0 || inp.dash) l.sendFast({ k: 'i', n: g.tick, x: Math.round(inp.x * 100) / 100, z: Math.round(inp.z * 100) / 100, d: g.d, c: inp.c, v: inp.v });
  }
  const k = Math.exp(-10 * dt); g.ex *= k; g.ez *= k;
}
/* 参加者の画面に出す状態：ほかの人は少し前の様子をなめらかに、自分は先読みした位置で */
function guestState() {
  const b = g.buf; if (!b.length) return g.blank || (g.blank = gm.create({}));
  const live = performance.now() / 1000 + g.off, t = live - 0.09; let s = b[b.length - 1].s;
  for (let i = b.length - 1; i > 0; i--) if (b[i - 1].s.time <= t) { const a = b[i - 1].s, c = b[i].s; s = c.time > a.time ? K.blend(a, c, Math.min(1, Math.max(0, (t - a.time) / (c.time - a.time)))) : c; break; }
  if (t < b[0].s.time) s = b[0].s;
  if (g.me && !g.me.out && s.p[mine] && !s.p[mine].out) { const p = s.p.slice(); p[mine] = { ...g.me, x: g.me.x + g.ex, z: g.me.z + g.ez, hits: s.p[mine].hits, stun: g.me.stun }; s = { ...s, p }; }
  /* 回る棒など時刻だけで決まる物は、今の操作が親に届くころの時刻で描く（通信の遅れで損をしない） */
  const end = b[b.length - 1].s; return { ...s, now: g.hold > 0 || end.over ? end.time : Math.max(0, Math.min(end.time + 0.5, live + Math.min(0.3, net && net.link ? net.link.rtt / 1000 : 0))) };
}

/* ───────── 画面 ───────── */
const screen = $('#screen');
const btn = (text, fn, cls = '') => el('button', { type: 'button', className: 'btn ' + cls, textContent: text, onclick: () => { play('tap'); fn(); } });
function put(...k) { screen.replaceChildren(...k); screen.scrollTop = 0; }
function msgCard(h, p, b, fn) { put(el('section', { className: 'card' }, el('h2', { textContent: h }), el('p', { textContent: p, style: { whiteSpace: 'pre-line' } }), btn(b, fn))); }
const noren = () => el('div', { className: 'noren', role: 'heading', 'aria-level': '1', 'aria-label': 'ゆけむりパーティ' }, ...'ゆけむり'.split('').map((c) => el('b', { textContent: c })), el('span', { textContent: 'パーティ' }));

function nameField() { return el('input', { id: 'name', maxLength: 8, autocomplete: 'off', value: store.get('ykm-name'), placeholder: '8文字まで' }); }
function takeName(inp) { const n = cleanName(inp.value); store.set('ykm-name', n); return n || 'ゲスト'; }
function title() {
  stopAll(); const q = new URLSearchParams(location.search), code = cleanCode(q.get('room')), name = nameField();
  const label = el('label', {}, 'ニックネーム（ほかの人にも見えます。本名は書かないでね）', name);
  if (code.length === 5) {
    put(noren(), el('section', { className: 'card' }, el('h2', { textContent: '部屋 ' + code + ' に入る' }), label,
      btn('入る', () => joinRoom(code, takeName(name)), 'main'), btn('入らずにタイトルへ', () => { forgetRoom(); title(); })));
    return;
  }
  put(noren(), el('section', { className: 'card' }, label,
    btn('部屋を作ってみんなで遊ぶ', () => openRoom(takeName(name)), 'main'),
    el('div', { className: 'two' }, btn('部屋に入る', () => enterCode(takeName(name)), 'navy'), btn('ひとりで遊ぶ', () => startHost('solo', takeName(name)))),
    el('p', { className: 'small', textContent: '試作版。足りない人数はCPUが入ります。' })));
}
function forgetRoom() { const u = new URL(location.href); u.searchParams.delete('room'); history.replaceState(null, '', u); }
function enterCode(name) {
  const c = el('input', { className: 'code', maxLength: 8, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false }), er = el('p', { className: 'err', role: 'alert' });
  const go = () => { const v = cleanCode(c.value); if (v.length !== 5) { er.textContent = '部屋コードはアルファベット5文字です。'; return; } joinRoom(v, name); };
  c.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) go(); };
  put(el('section', { className: 'card' }, el('h2', { textContent: '部屋に入る' }), el('label', {}, '部屋コード（アルファベット5文字）', c), er, btn('入る', go, 'main'), btn('もどる', title)));
  c.focus();
}
async function openRoom(name) {
  msgCard('部屋を作っています…', '少し待ってね。', 'やめる', title); const my = net = new HostNet(); mode = 'opening';
  try {
    const code = await my.open(onLink, (ok) => { if (net === my && R && mode === 'host' && R.signal !== ok) { R.signal = ok; if (R.phase === 'lobby') publish(); } });
    if (net !== my) return my.stop();
    startHost('host', name); R.code = code; publish();
  } catch (e) { if (net !== my) return; stopAll(); msgCard('部屋を作れませんでした', why(e.message), 'もどる', title); }
}
function inviteUrl() { const u = new URL(location.href); u.searchParams.set('room', R.code); u.hash = ''; return u.href; }
async function share(b) {
  const url = inviteUrl();
  try { if (navigator.share) { await navigator.share({ title: 'ゆけむりパーティ', text: '部屋コード ' + R.code, url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); b.textContent = 'コピーしました'; } catch (e) { b.textContent = 'コードを伝えてね'; }
  setTimeout(() => { b.textContent = '招待を送る'; }, 1800);
}
function qr() {
  const q = qrcode(0, 'M'); q.addData(inviteUrl()); q.make(); const n = q.getModuleCount(), m = 4, c = el('canvas', { width: (n + m * 2) * 6, height: (n + m * 2) * 6, role: 'img', 'aria-label': '招待用のQRコード' }), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000'; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (q.isDark(a, b)) x.fillRect((b + m) * 6, (a + m) * 6, 6, 6); return c;
}
function seatRow(i, right, left) {
  const s = R.seats[i]; return el('li', { style: { borderLeftColor: CHARS[s.ch].color } }, left, el('img', { src: faces[s.ch], alt: '' }), el('span', { textContent: s.name + (i === mine ? '（あなた）' : '') }), el('em', { textContent: right }));
}
function seg(label, items, now, set) { return el('div', { className: 'seg', role: 'group', 'aria-label': label }, el('span', { textContent: label }), ...items.map(([t, v]) => el('button', { type: 'button', textContent: t, 'aria-pressed': String(now === v), onclick: () => { play('tap'); set(v); publish(); } }))); }
let page = '';                 // 待合室で開いている小さな画面（'char' | 'pick'）
function charPage() {
  put(el('section', { className: 'card' }, el('h2', { textContent: 'キャラを選ぶ' }), el('div', { className: 'cast' }, ...CHARS.map((c, i) => {
    const o = R.seats.findIndex((s) => s.ch === i), taken = o >= 0 && o !== mine && !R.seats[o].cpu;
    return el('button', { type: 'button', disabled: taken, 'aria-pressed': String(o === mine), style: { borderColor: c.color }, onclick: () => { play('tap'); if (isHost()) changeChar(seats[0], i); else if (net.link) net.link.send({ k: 'char', c: i }); } }, el('img', { src: faces[i], alt: '' }), el('span', { textContent: taken ? R.seats[o].name : c.name }));
  })), btn('決まり', () => { page = ''; show(); }, 'main')));
}
function pickPage() { put(el('section', { className: 'card' }, el('h2', { textContent: '遊ぶミニゲーム' }), el('div', { className: 'games' }, ...GAMES.map((x) => btn(x.info.name, () => { page = ''; startSeries([x.info.id]); }))), btn('もどる', () => { page = ''; show(); }))); }
const LEVELS = ['よわい', 'ふつう', 'つよい'];
const isHost = () => mode === 'host' || mode === 'solo';
/* 組み分けの説明 */
function teamLine() {
  if (!R.team) return null; const names = (k) => R.seats.filter((_, i) => R.team[i] === k).map((s, i, a) => s.name).join('・'), t = R.team[mine];
  return el('p', { className: 'team t' + t, textContent: gm.info.team === '1v3' ? (t === 0 ? 'あなたが横綱！' : `横綱は ${names(0)}。3人で力を合わせよう`) : `あなたは${t ? '青組（奥を守る）' : '赤組（手前を守る）'}。味方は ${R.seats.find((_, i) => i !== mine && R.team[i] === t).name}` });
}
/* 部屋の様子 R に合わせて画面を作る */
function show() {
  const p = R.phase, playing = p === 'play'; $('#hud').hidden = !playing; $('#dash').hidden = !playing || !gm.info.btn; $('#dash').textContent = gm.info.btn || ''; $('#dash').classList.toggle('long', (gm.info.btn || '').length > 3); $('#choices').hidden = true; $('#quit').hidden = false;
  if (playing) { if (screen.childElementCount) { view.reset(); put(); view.setCast(R.seats.map((s) => s.ch)); } if (document.activeElement) document.activeElement.blur(); chips(); return; }
  $('#stick').classList.remove('on');
  if (p !== 'lobby') page = '';
  view.setCast(R.seats.map((s) => s.ch));
  if (p === 'lobby' && page === 'char') charPage();
  else if (p === 'lobby' && page === 'pick') pickPage();
  else if (p === 'lobby') {
    const online = mode !== 'solo';
    put(el('section', { className: 'card' },
      mode === 'host' ? el('div', { className: 'room' }, qr(), el('div', {}, el('span', { className: 'small', textContent: '部屋コード' }), el('strong', { textContent: R.code }), (() => { const b = btn('招待を送る', () => share(b), 'navy'); return b; })())) : el('h2', { textContent: online ? '部屋 ' + g.code : 'ひとりで遊ぶ' }),
      mode === 'host' && !R.signal ? el('p', { className: 'err', textContent: '新しい人が入れない状態です。つなぎ直しています…' }) : null,
      el('ul', { className: 'seats' }, ...R.seats.map((s, i) => seatRow(i, s.cpu ? 'CPU' : !s.up ? '通信切れ' : i === 0 && online ? '部屋主' : '参加中'))),
      isHost() ? seg('CPU', LEVELS.map((t, i) => [t, i]), R.level, (v) => { R.level = v; }) : null,
      isHost() ? seg('連戦', [3, 5, 10].map((n) => [n + '本', n]), R.len, (v) => { R.len = v; }) : null,
      el('div', { className: 'two' }, btn('キャラを選ぶ', () => { page = 'char'; show(); }), isHost() ? btn('1本だけ選ぶ', () => { page = 'pick'; show(); }) : null),
      isHost() ? btn('連戦を始める', () => startSeries(playlist(R.len)), 'main') : el('p', { textContent: '部屋を作った人が始めるのを待っています。' })));
  } else if (p === 'ready') {
    view.setGame(gm.info.id, gm.info.arena); const me = R.seats[mine].ready, wait = R.seats.filter((s) => !s.ready && s.up).length;
    put(el('section', { className: 'card' }, R.total > 1 ? el('p', { className: 'small', textContent: `${R.no}本目／全${R.total}本` }) : null, el('h2', { textContent: gm.info.name }), el('p', { textContent: gm.info.rule }), teamLine(), el('ul', {}, ...gm.info.tips.map((t) => el('li', { textContent: t }))),
      me ? el('p', { textContent: `あと${wait}人の準備を待っています。` }) : btn('準備OK', () => { if (isHost()) { seats[0].ready = true; publish(); checkReady(); } else net.link && net.link.send({ k: 'ready' }); }, 'main'),
      mode === 'solo' ? null : el('p', { className: 'small', textContent: '40秒たつと自動で始まります。' })));
  } else if (p === 'result' && R.res) {
    const order = [0, 1, 2, 3].sort((a, b) => R.res[a] - R.res[b]), win = order.filter((i) => R.res[i] === 1), last = R.no >= R.total;
    const head = win.length === 4 ? '引き分け！' : win.includes(mine) ? 'あなたの勝ち！' : win.map((i) => R.seats[i].name).join('・') + ' の勝ち！';
    put(el('section', { className: 'card' }, el('p', { className: 'small', textContent: gm.info.name + (R.total > 1 ? `（${R.no}／${R.total}）` : '') }), el('h2', { textContent: head }),
      el('ul', { className: 'seats' }, ...order.map((i) => seatRow(i, [R.note[i], R.total > 1 && `コイン ＋${R.gain[i]}（計${R.seats[i].coins}）`].filter(Boolean).join('\n'), el('b', { className: 'rank', textContent: R.res[i] + '位' })))),
      ...(!isHost() ? [el('p', { textContent: '部屋を作った人が次へ進めるのを待っています。' })] : R.total > 1 ? [btn(last ? '最終結果へ' : 'つぎのゲームへ', nextGame, 'main')] : [btn('もう一回', () => startSeries([R.game]), 'main'), btn('待合室へ', () => setPhase('lobby'))])));
    if (lastWin !== R.round) { lastWin = R.round; play('win'); }
  } else if (p === 'final') {
    const rank = K.rankBy(R.seats.map((s) => s.coins)), order = [0, 1, 2, 3].sort((a, b) => rank[a] - rank[b]), win = order.filter((i) => rank[i] === 1);
    put(el('section', { className: 'card' }, el('p', { className: 'small', textContent: `全${R.total}本の合計` }), el('div', { className: 'champ' }, ...win.map((i) => el('img', { src: faces[R.seats[i].ch], alt: '' }))),
      el('h2', { textContent: win.length > 1 ? '同点優勝！ ' + win.map((i) => R.seats[i].name).join('・') : (win[0] === mine ? 'あなたが優勝！' : R.seats[win[0]].name + ' が優勝！') }),
      el('ul', { className: 'seats' }, ...order.map((i) => seatRow(i, R.seats[i].coins + '枚', el('b', { className: 'rank', textContent: rank[i] + '位' })))),
      isHost() ? btn('待合室へ', () => setPhase('lobby'), 'main') : el('p', { textContent: '部屋を作った人が待合室へ戻すのを待っています。' })));
    if (lastWin !== 'f' + R.round) { lastWin = 'f' + R.round; play('win'); }
  }
}
let lastWin = -1;
function chips() { $('#chips').replaceChildren(...R.seats.map((s, i) => el('div', { className: i === mine ? 'mine' : '', style: { borderColor: R.team ? TEAM[R.team[i]] : CHARS[s.ch].color } }, el('img', { src: faces[s.ch], alt: '' }), el('b', {})))); tags.forEach((t, i) => { t.textContent = i === mine ? 'あなた' : R.seats[i].name; t.className = i === mine ? 'me' : ''; t.style.background = R.team ? TEAM[R.team[i]] : CHARS[R.seats[i].ch].dark; }); }
const TEAM = ['#cf3f2e', '#2c5291'];
const tags = [0, 1, 2, 3].map(() => { const t = el('span'); $('#tags').append(t); return t; });
function stopAll() {
  const n = net, m = mode; net = null; mode = ''; R = null; mine = -1; hold = 0; page = ''; gm = GAMES[0];
  if (m === 'host') seats.forEach((s) => s.link && s.link.send({ k: 'end' })); if (m === 'guest' && n && n.link) n.link.send({ k: 'bye' });
  if (n) setTimeout(() => n.stop(), 250);
  seats = []; mems = [{}, {}, {}, {}]; $('#hud').hidden = $('#choices').hidden = $('#dash').hidden = $('#quit').hidden = $('#veil').hidden = true; $('#big').textContent = ''; $('#net').textContent = ''; $('#stick').classList.remove('on'); view.reset();
}
function quit() { title(); }
let askQuit = 0;
$('#quit').onclick = () => { const b = $('#quit'); if (!R || askQuit) { clearTimeout(askQuit); askQuit = 0; b.textContent = 'やめる'; quit(); return; } b.textContent = 'もう一度押すとやめます'; askQuit = setTimeout(() => { askQuit = 0; b.textContent = 'やめる'; }, 2500); };
const muteLabel = () => { $('#mute').textContent = isMuted() ? '音 オフ' : '音 オン'; }; muteLabel(); $('#mute').onclick = () => { toggleMute(); muteLabel(); play('tap'); };

/* ───────── 毎フレーム ───────── */
let prev = performance.now(), lastCount = 0, netAt = 0, wasLook = 0, optKey = '';
function setText(e, t) { if (e.textContent !== t) e.textContent = t; }
/* 数を選ぶゲームの選択肢 */
function choices(st, h) {
  const o = h <= 0 && gm.options && !st.over ? gm.options(st, mine) : null, box = $('#choices'), key = o ? `${R.round}/${o.q}` : ''; box.hidden = !o; if (!o) { optKey = ''; return; }
  if (key !== optKey) { optKey = key; box.replaceChildren(...o.op.map((n, k) => el('button', { type: 'button', textContent: n, onclick: () => { if (Math.floor(ctl.c / 10) === o.q && ctl.c % 10) return; ctl.c = o.q * 10 + k + 1; play('tap'); } }))); }
  const chosen = ctl.c && Math.floor(ctl.c / 10) === o.q ? ctl.c % 10 : o.a; [...box.children].forEach((b, k) => { b.classList.toggle('on', chosen === k + 1); b.disabled = !!chosen; });
}
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.max(0, (now - prev) / 1000), dt = Math.min(0.1, real); prev = now; let st, h = 0;
  const clock = performance.now();
  if (isHost() && R) { hostTick(dt, clock); st = S; h = hold; }
  else if (mode === 'guest' && R) { guestTick(dt); st = guestState(); h = g.hold; }
  const back = !R || R.phase === 'lobby' || R.phase === 'final';
  if (back) {                                      // 後ろでCPU同士が遊ぶ
    const d = GAMES[0]; demo.acc = Math.min(demo.acc + dt, 0.1); while (demo.acc >= K.DT) { demo.acc -= K.DT; d.step(demo.s, [0, 1, 2, 3].map((i) => d.ai(demo.s, i, 1, demo.m[i]))); }
    if (demo.s.over && (demo.end += dt) > 3) { demo.s = d.create(); demo.end = 0; view.reset(); } st = demo.s;
  }
  const info = back ? GAMES[0].info : gm.info, cur = back ? GAMES[0] : gm; view.setGame(info.id, info.arena);
  const playing = !!R && R.phase === 'play'; music(playing ? 'game' : 'lobby');
  if (playing && h <= 0 && !st.over) local += real;
  const c = { mine: playing ? mine : -1, team: !back && R.team, local, quiet: info.quiet, radius: cur.radiusAt ? cur.radiusAt(st.time) : 0, ranks: playing && st.over ? gm.ranks(st) : null };
  view.render(st, c, dt, (n, i) => { if (!playing || ((n === 'dash' || n === 'coin') && i !== mine)) return; play(n === 'dash' && gm.info.btn === 'ジャンプ' ? 'jump' : n); });
  if (playing && c.boom) play('boom'); if (playing && c.goal) play('win'); if (playing && c.look === 1 && wasLook !== 1) play('quack'); wasLook = c.look || 0;
  tags.forEach((t, i) => { const p = playing ? view.spot(i) : { on: false }; t.style.visibility = p.on ? 'visible' : 'hidden'; if (p.on) t.style.transform = `translate(${Math.max(34, Math.min(innerWidth - 34, p.x))}px,${p.y}px) translate(-50%,-100%)`; });
  let big = '';
  if (playing) {
    const n = Math.ceil(h); if (n > 0) big = String(n); else if (st.over) big = 'そこまで！'; else if (gm.center) big = gm.center(st, local, mine); else if (st.time < 0.8) big = 'はじめ！';
    if (n !== lastCount) { if (n > 0) play('count'); else if (lastCount > 0) play('go'); lastCount = n; }
    const ck = gm.clock && gm.clock(st.time); const cl = $('#clock'); setText(cl, ck || (gm.hideClock ? '' : `のこり ${Math.max(0, Math.ceil(gm.limit - st.time))}`)); cl.hidden = !cl.textContent;
    [...$('#chips').children].forEach((e, i) => { const p = st.p[i]; e.classList.toggle('out', !!p.out); setText(e.lastChild, gm.info.id === 'stop' || gm.info.id === 'daruma' ? (p.f ? '済' : '') : gm.note ? gm.note(st, i) : ''); });
    const me = st.p[mine]; $('#dash').classList.toggle('wait', !me || me.cd > 0 || !!me.out || (gm.info.id === 'stop' && !!me.f)); choices(st, h);
  } else lastCount = 0;
  const bigE = $('#big'); setText(bigE, big); bigE.style.fontSize = big.length > 4 ? 'clamp(32px,11vw,72px)' : '';
  const l = mode === 'guest' && net ? net.link : null, quiet = mode === 'guest' && R && (g.lost || !l || l.silent > 2000);
  $('#veil').hidden = !(quiet || (mode === 'guest' && R && R.paused));
  if (!$('#veil').hidden) setText($('#veil p'), g.lost ? '通信が切れました。\nつなぎ直しています…' : '部屋を作った人の画面を待っています…');
  if (clock - netAt > 500) {
    netAt = clock; let t = '';
    if (l && R) t = `通信 ${l.route || '確認中'} ${Math.round(l.rtt)}ms`;
    else if (mode === 'host' && R) { const ls = seats.filter((s) => s.link).map((s) => s.link); if (ls.length) t = '通信 ' + ls.map((x) => `${(x.route || '？')[0]}${Math.round(x.rtt)}`).join(' ') + 'ms'; }
    setText($('#net'), t);
  }
}
/* 親が別のアプリに切り替えたら一時停止し、戻ったら3つ数えて再開する */
let wake = null;
async function keepAwake() { try { if (navigator.wakeLock && document.visibilityState === 'visible') wake = await navigator.wakeLock.request('screen'); } catch (e) { /* 使えない端末では何もしない */ } }
document.addEventListener('visibilitychange', () => {
  const hid = document.visibilityState === 'hidden'; sleep(hid); if (!hid) { keepAwake(); unlock(); }
  if (!isHost() || !R) return;
  R.paused = hid; if (!hid) { prev = performance.now(); if (R.phase === 'play' && !S.over) hold = 3; if (mode === 'host') net.revive(); }
  publish();
});
addEventListener('pagehide', () => { if (mode === 'guest' && net && net.link) net.link.sendFast({ k: 'ping', t: 0 }); });
addEventListener('resize', () => view.resize());
addEventListener('pointerdown', () => { unlock(); if (!wake || wake.released) keepAwake(); }, true); addEventListener('pointerup', unlock, true);
for (const n of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(n, (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); }, { passive: false });
window.started = true; title(); requestAnimationFrame(frame);
