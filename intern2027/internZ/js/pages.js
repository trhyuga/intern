/* 画面ごとの中身：オープニング、タイトル、待合室、説明、結果、すごろくの札、表彰式 */
import { GAMES, playlist } from './games/index.js';
import { ITEMS, NODES, score as scoreOf } from './board.js';
import { rankBy } from './games/kit.js';
import { COLORS } from './games/more.js';
import { CHARS } from './chars.js';
import { TEAM } from './stage.js';
import { cleanCode } from './net.js';
import { play, isOff, toggle } from './sound.js';
import { $, el, txt, store, session, cleanName, setText, kick, rec, STICKERS, bestLines } from './ui.js';
import { A, isHost, startHost, publish, setReady, pickChar, startSeries, startBoard, advance, toLobby, roll, reply, EMOS, sendEmo, joinRoom, openRoom, stopAll, refit, log } from './main.js';
import qrcode from '../lib/qrcode.mjs';
export { COLORS };
const screen = $('#screen');
const btn = (text, fn, cls = '') => el('button', { type: 'button', className: 'btn ' + cls, textContent: text, onclick: () => { play('tap'); fn(); } });
const card = (...k) => el('section', { className: 'card' }, ...k);
function put(...k) { screen.replaceChildren(...k.filter(Boolean)); screen.scrollTop = 0; refit(); }
export function msgCard(h, p, b, fn) { put(card(txt('h2', h), el('p', { textContent: p, style: { whiteSpace: 'pre-line' } }), btn(b, fn))); corner(); }
const WHY = { 'peer-unavailable': '部屋が見つかりません。コードを確かめてください。', blocked: 'この回線の組み合わせでは、端末同士をつなげないようです。同じ Wi-Fi につなぐと、うまくいくことがあります。', load: '通信の部品を読み込めませんでした。電波を確かめてください。', timeout: '時間内につながりませんでした。電波を確かめてください。', network: '取り次ぎのサーバーにつながりません。電波を確かめてください。' };
export const why = (m) => WHY[m] || '通信できませんでした（' + m + '）。少し待ってからもう一度ためしてください。';
function corner() { $('#emo').hidden = !A.R || A.R.phase === 'play' || A.R.phase === 'ready'; if ($('#emo').hidden) $('#emos').hidden = true; $('#corner').classList.toggle('hud', !$('#hud').hidden); }

/* ───────── オープニングとタイトル ───────── */
const LINES = [[0.4, 2.9, '山のふもとの\nちいさな銭湯。'], [3.1, 5.8, '日が暮れると、湯の精たちが\nこっそり あつまってきます。'], [5.95, 7.5, 'さあ、今夜は なにして遊ぶ？']]; let line = '';
export function boot() {
  const q = new URLSearchParams(location.search), code = cleanCode(q.get('room')); if (code.length === 5 || q.has('skip')) return title();
  A.op = 2.69; A.hold = true; put(el('button', { type: 'button', className: 'tapme', textContent: '画面をタップしてはじめる', onclick: () => { A.hold = false; A.op = 0; play('tap'); put(btn('とばす', endOpening, 'slim skip')); } }));
}
function endOpening() { A.op = Math.max(A.op, 7.9); setText($('#caption'), ''); line = ''; title(true); }
export function opening(dt) {
  if (A.hold) return; A.op += dt; const o = A.op, l = LINES.find((x) => o >= x[0] && o < x[1]), w = $('#white'); w.style.opacity = o > 7.1 && o < 8.6 ? Math.min(1, (o - 7.1) / 0.7) * (o < 7.95 ? 1 : 1 - (o - 7.95) / 0.65) : 0;
  if ((l ? l[2] : '') !== line) { line = l ? l[2] : ''; $('#caption').replaceChildren(...(line ? [txt('span', line)] : [])); } if (o >= 7.9 && !$('#screen .logo')) { endOpening(); }
  if (o > 9.4) { A.op = null; w.style.opacity = 0; }
}
const logo = (drop) => el('div', { className: 'logo' + (drop ? ' drop' : ''), role: 'heading', 'aria-level': '1', 'aria-label': 'ゆけむりパーティ' }, el('div', {}, ...'ゆけむり'.split('').map((c, i) => el('b', { textContent: c, style: { '--i': i } }))), txt('span', 'パーティ'));
function nameField() { return el('input', { id: 'name', maxLength: 8, autocomplete: 'off', value: store.get('ykm-name'), placeholder: '8文字まで' }); }
function takeName(inp) { const n = cleanName(inp.value); store.set('ykm-name', n); return n || 'ゲスト'; }
export function title(drop) {
  stopAll(); const code = cleanCode(new URLSearchParams(location.search).get('room')), name = nameField(), label = el('label', {}, 'ニックネーム（ほかの人にも見えます。本名は書かないでね）', name); if (drop === true) for (let i = 0; i < 4; i++) setTimeout(() => play('don'), i * 130); if (drop === true) setTimeout(() => play('win'), 700);
  const [last, at] = session.get('ykm-room').split(' '), fresh = last && Date.now() - at < 600000;
  if (code.length === 5) put(logo(), card(txt('h2', '部屋 ' + code + ' に入る'), label, btn('入る', () => joinRoom(code, takeName(name)), 'main'), btn('入らずにタイトルへ', () => { const u = new URL(location.href); u.searchParams.delete('room'); history.replaceState(null, '', u); title(); })));
  else put(logo(drop === true), card(label, fresh ? btn(`さっきの部屋（${last}）にもどる`, () => joinRoom(last, takeName(name)), 'navy') : null, btn('部屋を作ってみんなで遊ぶ', () => openRoom(takeName(name)), 'main'),
    el('div', { className: 'two' }, btn('部屋に入る', () => enterCode(takeName(name)), 'navy'), btn('ひとりで遊ぶ', () => startHost('solo', takeName(name)))), el('div', { className: 'three' }, btn('あそびかた', () => help(), 'slim'), btn('記録帳', () => book(), 'slim'), btn('はじめの話', () => { A.op = 0; A.hold = false; put(btn('とばす', endOpening, 'slim skip')); }, 'slim'))));
  corner();
}
function enterCode(name) {
  const c = el('input', { className: 'code', maxLength: 8, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false }), er = el('p', { className: 'err', role: 'alert' }), go = () => { const v = cleanCode(c.value); if (v.length !== 5) { er.textContent = '部屋コードはアルファベット5文字です。'; return; } joinRoom(v, name); }; c.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) go(); };
  put(card(txt('h2', '部屋に入る'), el('label', {}, '部屋コード（アルファベット5文字）', c), er, btn('入る', go, 'main'), btn('もどる', title))); c.focus();
}

/* ───────── 重ねて出す画面 ───────── */
function panel(...k) { const p = $('#panel'); p.hidden = false; p.replaceChildren(card(...k)); }
function shut() { $('#panel').hidden = true; A.menu = false; }
function help() {
  const li = (a) => el('ul', {}, ...a.map((t) => txt('li', t)));
  panel(txt('h2', 'あそびかた'), txt('h3', '湯めぐりすごろく'), li(['みんな同時にサイコロを振って、順番に進む', '5つの名湯で入湯料を払い、手形に はんこを集める', 'はんこ1つ20点、5つそろうと さらに15点。残ったコインも1枚1点', '人が入った湯は値上がりする。早い者勝ち', '1周ごとにミニゲーム。コインと、次のサイコロのおまけがもらえる']), txt('h3', 'ミニゲーム'), li(['全部で16種類。足りない人数はCPUが入る', '画面をなぞると移動、右下のボタンでアクション', 'パソコンでは矢印キーとスペースキー']), txt('h3', 'みんなで遊ぶとき'), li(['部屋を作った人が、コードかQRコードを見せる', '途中で抜けても、CPUが代わりに動かす', '部屋主が抜けても、ほかの人が自動で引きつぐ']), btn('とじる', shut, 'main'));
}
function book() {
  const n = STICKERS.filter((s) => rec.got[s[0]]).length, b = bestLines();
  panel(txt('h2', `湯の記録帳（はんこ ${n}／${STICKERS.length}）`), el('div', { className: 'stickers' }, ...STICKERS.map(([k, a, d, m]) => el('div', { className: rec.got[k] ? 'on' : '' }, txt('i', rec.got[k] ? m : '？'), txt('b', a), el('br'), d))), el('div', { className: 'facts' }, 'ミニゲーム', txt('b', rec.play + '回'), 'そのうち勝ち', txt('b', rec.win + '回'), '総合優勝', txt('b', rec.champ + '回'), ...b.flatMap(([k, v]) => [k, txt('b', v)])), txt('p', 'この記録は、この端末の中だけに残ります。', 'small'), btn('とじる', shut, 'main'));
}
function menu() {
  A.menu = true; const t = (k, n) => btn(`${n}：${isOff(k) ? 'オフ' : 'オン'}`, () => { toggle(k); menu(); }), q = A.R || A.mode ? btn('やめてタイトルへ', () => { if (q.dataset.ok) { shut(); session.set('ykm-room', ''); title(); } else { q.dataset.ok = 1; q.textContent = 'もう一度押すとやめます'; } }) : null;
  panel(txt('h2', A.mode === 'solo' && A.R ? 'ひとやすみ' : 'メニュー'), el('div', { className: 'two' }, t('bgm', '音楽'), t('fx', '効果音')), A.code ? txt('p', `部屋コード ${A.code}`) : null, el('div', { className: 'two' }, btn('あそびかた', help), btn('記録帳', book)), q, A.mode === 'host' ? txt('p', 'あなたが抜けても、ほかの人が部屋を引きつぎます。', 'small') : null, btn('とじる', shut, 'main'));
}
$('#menu').onclick = () => { play('tap'); if ($('#panel').hidden) menu(); else shut(); };
$('#emo').onclick = () => { play('tap'); const e = $('#emos'); e.hidden = !e.hidden; if (!e.childElementCount) e.append(...EMOS.map((t, i) => el('button', { type: 'button', textContent: t, onclick: () => { sendEmo(i); e.hidden = true; } }))); };

/* ───────── 待合室 ───────── */
function inviteUrl() { const u = new URL(location.href); u.searchParams.set('room', A.code); u.searchParams.delete('skip'); u.hash = ''; return u.href; }
async function share(b) {
  const url = inviteUrl(); try { if (navigator.share) { await navigator.share({ title: 'ゆけむりパーティ', text: '部屋コード ' + A.code, url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); b.textContent = 'コピーしました'; } catch (e) { b.textContent = 'コードを伝えてね'; } setTimeout(() => { b.textContent = '招待を送る'; }, 1800);
}
let qrFor = '', qrEl = null;
function qr() {
  if (qrFor === A.code) return qrEl; qrFor = A.code; const q = qrcode(0, 'M'); q.addData(inviteUrl()); q.make(); const n = q.getModuleCount(), m = 4, c = qrEl = el('canvas', { width: (n + m * 2) * 6, height: (n + m * 2) * 6, role: 'img', 'aria-label': '招待用のQRコード' }), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000'; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (q.isDark(a, b)) x.fillRect((b + m) * 6, (a + m) * 6, 6, 6); return c;
}
const face = (i) => el('img', { src: A.faces[A.R.seats[i].ch], alt: '' });
function seatRow(i, small, right, leftEl) { const s = A.R.seats[i]; return el('li', { className: i === A.mine ? 'mine' : '', style: { '--c': CHARS[s.ch].color } }, leftEl, face(i), el('div', {}, txt('span', s.name), small ? txt('small', small) : null), right ? (right instanceof Node ? right : txt('em', right)) : null); }
function seg(label, items, now, set, cls = '') { return el('div', { className: 'seg ' + cls, role: 'group', 'aria-label': label }, ...items.map(([t, v]) => el('button', { type: 'button', textContent: t, 'aria-pressed': String(now === v), onclick: () => { play('tap'); set(v); publish(); } }))); }
function charPage() {
  const R = A.R; put(card(txt('h2', 'キャラを選ぶ'), el('div', { className: 'cast' }, ...CHARS.map((c, i) => { const o = R.seats.findIndex((s) => s.ch === i), taken = o >= 0 && o !== A.mine && !R.seats[o].cpu; return el('button', { type: 'button', disabled: taken, 'aria-pressed': String(o === A.mine), style: { borderColor: c.color }, onclick: () => { play('tap'); pickChar(i); } }, el('img', { src: A.faces[i], alt: '' }), txt('span', taken ? R.seats[o].name : c.name)); })), txt('p', CHARS[R.seats[A.mine].ch].d, 'small'), btn('決まり', () => { A.page = ''; show(); }, 'main')));
}
function pickPage() { put(card(txt('h2', '1本だけ遊ぶ'), el('div', { className: 'games' }, ...GAMES.map((x) => el('button', { type: 'button', className: 'btn', onclick: () => { play('tap'); A.page = ''; startSeries([x.info.id], 'one'); } }, x.info.name, x.info.team ? txt('small', x.info.team === '2v2' ? '2対2' : '1対3') : null))), btn('もどる', () => { A.page = ''; show(); }))); }
const LEVELS = ['CPU よわい', 'ふつう', 'つよい'];
function lobby() {
  const R = A.R, board = R.kind === 'board', h = isHost();
  put(card(A.mode === 'host' ? el('div', { className: 'room' }, qr(), el('div', {}, txt('span', '部屋コード', 'small'), txt('strong', A.code), (() => { const b = btn('招待を送る', () => share(b), 'navy'); return b; })())) : txt('h2', A.mode === 'solo' ? 'ひとりで遊ぶ' : '部屋 ' + A.code), A.mode === 'host' && !R.signal ? txt('p', '新しい人が入れない状態です。つなぎ直しています…', 'err') : null,
    el('ul', { className: 'seats grid' }, ...R.seats.map((s, i) => seatRow(i, i === A.mine ? 'あなた' : s.cpu ? 'CPU' : !s.up ? '通信切れ' : i === R.host ? '部屋主' : '参加中'))),
    h ? seg('遊びかた', [['湯めぐりすごろく', 'board'], ['ミニゲーム連戦', 'series']], R.kind, (v) => { R.kind = v; }, 'big') : txt('p', board ? `湯めぐりすごろく（${R.laps}周）` : `ミニゲーム連戦（${R.len}本）`),
    h ? (board ? seg('周の数', [4, 6, 10].map((n) => [n + '周', n]), R.laps, (v) => { R.laps = v; }) : seg('本数', [3, 5, 10].map((n) => [n + '本', n]), R.len, (v) => { R.len = v; })) : null, h ? seg('CPUの強さ', LEVELS.map((t, i) => [t, i]), R.level, (v) => { R.level = v; }) : null,
    el('div', { className: 'two' }, btn('キャラを選ぶ', () => { A.page = 'char'; show(); }, 'slim'), h ? btn('1本だけ遊ぶ', () => { A.page = 'pick'; show(); }, 'slim') : null), h ? btn('はじめる', () => (board ? startBoard() : startSeries(playlist(R.len))), 'main') : txt('p', '部屋主が始めるのを待っています。')));
}

/* ───────── ミニゲームの前と後 ───────── */
function teamLine() {
  const R = A.R; if (!R.team) return null; const t = R.team[A.mine], n = (k) => R.seats.filter((_, i) => R.team[i] === k).map((s) => s.name).join('・'), mate = R.seats.find((_, i) => i !== A.mine && R.team[i] === t), id = A.gm.info.id;
  return el('p', { className: 'team t' + t, textContent: A.gm.info.team === '1v3' ? (t === 0 ? (id === 'boss' ? 'あなたが横綱！ 1人で3人に勝とう' : 'あなたが番長！ 3人に水を当てよう') : `相手は ${n(0)}。3人で力を合わせよう`) : `あなたは${t ? '青組（奥）' : '赤組（手前）'}。味方は ${mate.name}` });
}
const waiting = () => A.R.seats.filter((s) => !s.ready && s.up).length;
function ready() {
  const R = A.R, i = A.gm.info; put(card(R.total > 1 ? txt('span', R.run === 'board' ? `${R.no}周目のミニゲーム` : `${R.no}本目／全${R.total}本`, 'tag') : null, txt('h2', i.name), txt('p', i.rule), teamLine(), el('ul', {}, ...i.tips.map((t) => txt('li', t))), R.seats[A.mine].ready ? txt('p', `あと${waiting()}人の準備を待っています。`) : btn('準備OK', setReady, 'main'), A.mode === 'solo' ? null : el('p', { className: 'small', id: 'wait' })));
}
function result() {
  const R = A.R, order = [0, 1, 2, 3].sort((a, b) => R.res[a] - R.res[b]), win = order.filter((i) => R.res[i] === 1), one = R.run === 'one', last = R.no >= R.total, head = win.length === 4 ? '引き分け！' : win.includes(A.mine) ? (win.length > 1 ? 'あなたたちの勝ち！' : 'あなたの勝ち！') : win.map((i) => R.seats[i].name).join('・') + ' の勝ち！';
  put(card(txt('span', A.gm.info.name, 'tag'), txt('h2', head), el('ul', { className: 'seats' }, ...order.map((i) => seatRow(i, [R.note[i], R.run === 'board' && !last && R.res.some((r) => r > 1) && R.res[i] < 3 ? `つぎのサイコロ＋${3 - R.res[i]}` : ''].filter(Boolean).join('　'), one ? null : el('em', {}, txt('span', `＋${R.gain[i]}枚`, 'gain'), txt('small', `計${R.seats[i].coins}枚`)), txt('b', R.res[i] + '位', 'rank')))),
    ...(!isHost() ? [txt('p', '部屋主が次へ進めるのを待っています。')] : one ? [el('div', { className: 'two' }, btn('もう一回', () => startSeries([R.game], 'one'), 'main'), btn('待合室へ', toLobby))] : [btn(R.run === 'board' ? (last ? '表彰式へ' : 'すごろくへ') : last ? '表彰式へ' : 'つぎのゲームへ', advance, 'main')]), A.mode === 'solo' || one ? null : el('p', { className: 'small', id: 'wait' }))); log();
}
export function waitLine(left) { const w = $('#wait'); if (w && isHost()) setText(w, `あと${Math.max(1, Math.ceil(left))}秒で、自動で進みます。`); else if (w) setText(w, 'しばらくすると、自動で進みます。'); }

/* ───────── 上の帯 ───────── */
function hud() {
  const R = A.R, on = R.phase === 'play' || R.phase === 'board', h = $('#hud'); h.hidden = !on; if (!on) return; $('#bar').hidden = R.phase === 'board';
  const chip = (i) => { const s = R.seats[i]; return el('div', { className: 'chip' + (i === A.mine ? ' mine' : ''), style: { '--c': R.team && R.phase === 'play' ? TEAM[R.team[i]] : CHARS[s.ch].color + '66' } }, el('em', {}), face(i), el('b', {}), R.phase === 'board' ? el('div', { className: 'dots' }, ...['#d8443a', '#3b76cf', '#3f9a5a', '#e9dfc8', '#e7b020'].map((c) => el('i', { style: { '--c': c } }))) : null); }; $('#chips').replaceChildren(chip(0), chip(1), el('div', { id: 'clock' }), chip(2), chip(3));
}
const chipsOf = () => [...document.querySelectorAll('.chip')];
export function chipValues(st) { chipsOf().forEach((e, i) => { const p = st.p[i], id = A.gm.info.id, v = id === 'stop' || id === 'daruma' ? (p.f ? '済' : '') : A.gm.note ? A.gm.note(st, i) : ''; e.classList.toggle('out', !!p.out); if (setText(e.children[2], v) && v) kick(e.children[2], 'up'); setText(e.firstChild, A.R.seats[i].up ? '' : '代'); }); }

/* ───────── すごろくの札 ───────── */
const sel = { item: '', val: 0, to: -1, turn: 0 }; let bKey = '';
export function board() {
  const R = A.R, B = A.B; if (!R || R.phase !== 'board' || !B) return; const m = A.mine; if (sel.turn !== B.turn) Object.assign(sel, { item: '', val: 0, to: -1, turn: B.turn });
  const sc = [0, 1, 2, 3].map((i) => scoreOf(B, i)), rk = rankBy(sc); chipsOf().forEach((e, i) => { if (!e.children[3]) return; e.classList.toggle('turn', B.cur === i); setText(e.firstChild, rk[i] + '位'); if (setText(e.children[2], B.coins[i] + '枚')) kick(e.children[2], 'up'); [...e.children[3].children].forEach((d, k) => d.classList.toggle('on', !!B.stamps[i][k])); }); const cl = $('#clock'); if (cl) { cl.className = ''; const t = `${Math.max(1, B.turn)}/${B.turns}`; if (cl.dataset.t !== t) { cl.dataset.t = t; cl.replaceChildren(t, txt('small', '周目')); } }
  const key = [R.round, B.step, B.turn, B.ask && B.ask.id, B.step === 'roll' && B.done.join(''), B.msg && B.msg.id, sel.item, sel.val, sel.to, A.wide, B.cur].join('|'); if (key === bKey && $('#screen .say')) return; bKey = key;
  const me = B.ask && B.ask.i === m, can = B.step === 'roll' && !B.done[m], M = B.msg || { text: '', who: -1, tone: '' }, say = (t, w, tone) => el('div', { className: 'say ' + tone }, w >= 0 ? face(w) : null, txt('p', t)), k = [], timer = () => el('div', { className: 'timer' }, el('i', {}));
  if (B.ask) k.push(say(me ? B.ask.text : `${R.seats[B.ask.i].name}が 考えています…`, B.ask.i, '')); else k.push(say(M.text, M.who, M.tone));
  if (me) { k.push(el('div', { className: B.ask.op.length === 3 ? 'three' : 'two' }, ...B.ask.op.map((t, i) => btn(t, () => { reply(B.ask.id, i); for (const b of document.querySelectorAll('#screen .btn')) b.disabled = true; }, i === 0 && B.ask.type === 'bath' ? 'main' : 'navy'))), timer()); }
  else if (can) {
    const it = B.items[m], ok = !sel.item || ((sel.item !== 'pick' || sel.val) && (sel.item !== 'mist' || sel.to >= 0));
    if (it.length) k.push(el('div', { className: 'items' }, ...it.map((t, i) => el('button', { type: 'button', textContent: ITEMS[t].n, 'aria-pressed': String(sel.item === t && sel.at === i), onclick: () => { play('tap'); const same = sel.item === t && sel.at === i; Object.assign(sel, { item: same ? '' : t, at: i, val: 0, to: -1 }); board(); } }))), txt('p', sel.item ? ITEMS[sel.item].d : '道具は、振る前に1つ使えます。', 'small'));
    if (sel.item === 'pick') k.push(el('div', { className: 'nums' }, ...[1, 2, 3, 4, 5, 6].map((n) => el('button', { type: 'button', textContent: n, 'aria-pressed': String(sel.val === n), onclick: () => { play('tap'); sel.val = n; board(); } })))); if (sel.item === 'mist') k.push(el('div', { className: 'items' }, ...[0, 1, 2, 3].filter((i) => i !== m).map((i) => el('button', { type: 'button', textContent: R.seats[i].name, 'aria-pressed': String(sel.to === i), onclick: () => { play('tap'); sel.to = i; board(); } }))));
    const b = btn(`サイコロを振る${B.plus[m] ? `（＋${B.plus[m]}）` : ''}`, () => roll({ item: sel.item, val: sel.val, to: sel.to }), 'main'); b.disabled = !ok; k.push(b, timer());
  } else if (B.step === 'roll') k.push(txt('p', `あと${B.done.filter((d) => !d).length}人を待っています。`), timer());
  if (!me && !can) k.push(el('div', { className: 'two' }, btn(A.wide ? '近くで見る' : '町ぜんたいを見る', () => { A.wide = !A.wide; board(); }, 'slim'), btn('マスの説明', legend, 'slim')));
  const c = card(...k); c.classList.add('still'); put(c);
}
function legend() { const n = (k) => NODES.filter((x) => x.k === k).length; panel(txt('h2', 'マスの説明'), el('ul', {}, ...['名湯（5色）：通るだけで入れる。はんこ1つ20点', '小銭：3枚もらえる（最後の2周は2倍）', '赤い波：すべって3枚おとす', `？：なにかが起こる（${n('?')}か所）`, '売：道具をもらえる（3つまで持てる）', '賽：だれかとサイコロ勝負', '入：1周すると8枚もらえる', '分かれ道：じごく谷は近道。でも名湯は通らない'].map((t) => txt('li', t))), btn('とじる', shut, 'main')); }

/* ───────── 表彰式 ───────── */
let finId = '', finAt = 0, finKey = '';
function beats(f) { const out = [[0, 'intro', 0]]; let t = 2.2; f.aw.forEach((_, i) => { out.push([t, 'aw' + i, 0]); t += 3.6; }); for (const n of [1, 2, 3]) { out.push([t, 'r' + n, n]); t += 2.3; } out.push([t, 'drum', 3]); t += 2.4; out.push([t, 'top', 4]); out.push([t + 4.2, 'end', 4]); return out; }
export function finalTick() {
  const R = A.R, f = R.fin; if (!f) return; if (finId !== f.id) { finId = f.id; finAt = performance.now(); finKey = ''; } const t = (performance.now() - finAt) / 1000, b = beats(f).filter((x) => x[0] <= t).at(-1); A.fin = { order: f.order, rank: f.rank, shown: b[2], drum: b[1] === 'drum' }; const key = b[1] + R.seats.map((s) => s.name).join() + isHost(); if (key === finKey && screen.childElementCount) return; const fresh = !finKey.startsWith(b[1]); finKey = key;
  const skip = b[1] === 'end' ? null : btn('けっかへ', () => { finAt = -1e9; }, 'slim'), who = f.order[4 - b[2]], k = [], s = b[1]; if (fresh) play(s === 'drum' ? 'drum' : s === 'top' ? 'fan' : s === 'end' ? '' : 'reveal');
  if (s === 'intro') k.push(txt('h2', '表彰式'), txt('p', 'みんな、おつかれさまでした！'));
  else if (s.startsWith('aw')) { const a = f.aw[+s[2]]; k.push(txt('span', f.board ? '特別賞（＋10点）' : '特別賞', 'tag'), el('div', { className: 'award' }, ...a.who.map(face), el('div', {}, txt('h2', a.n), txt('p', a.d))), txt('p', a.who.map((i) => R.seats[i].name).join('・'))); }
  else if (s[0] === 'r') k.push(txt('h2', `第${f.rank[who]}位`), txt('p', `${R.seats[who].name}　${f.score[who]}${f.board ? '点' : '枚'}`)); else if (s === 'drum') k.push(txt('h2', 'そして、栄えある優勝は……'));
  else { const win = f.order.filter((i) => f.rank[i] === 1); k.push(txt('h2', (win.length > 1 ? '同点優勝！ ' : '優勝！ ') + win.map((i) => R.seats[i].name).join('・'))); if (s === 'end') { const G = (id) => GAMES.find((g) => g.info.id === id).info.name; k.push(el('ul', { className: 'seats' }, ...f.order.map((i) => seatRow(i, f.board ? `はんこ${f.stamps[i]}　コイン${f.coins[i]}枚${f.score[i] > f.base[i] ? `　賞＋${f.score[i] - f.base[i]}` : ''}` : '', f.score[i] + (f.board ? '点' : '枚'), txt('b', f.rank[i] + '位', 'rank')))), el('div', { className: 'roll' }, el('ol', { style: { '--n': R.log.length } }, txt('li', '── きょうのミニゲーム ──'), ...R.log.map((l) => el('li', {}, txt('span', G(l.g)), txt('b', l.w.length ? l.w.map((i) => R.seats[i].name).join('・') : '引き分け'))), txt('li', '　'), txt('li', 'また あしたも、いい湯で あそぼう。'))), isHost() ? btn('待合室へ', toLobby, 'main') : txt('p', '部屋主が待合室へもどすのを待っています。')); log(); } else k.push(txt('p', `${f.score[win[0]]}${f.board ? '点' : '枚'}`)); }
  const c = card(...k, skip); c.classList.toggle('still', !fresh); put(c);
}

/* 部屋の様子 R に合わせて画面を作る */
export function show() {
  const R = A.R; if (!R) return; const p = R.phase, play1 = p === 'play', i = A.gm.info, d = $('#dash'); A.op = null; $('#white').style.opacity = 0; $('#caption').textContent = ''; hud(); const label = i.btnSolo && R.team && R.team[A.mine] === 0 ? i.btnSolo : i.btn || '';
  d.hidden = !play1 || !i.btn; d.firstElementChild.textContent = label; d.classList.toggle('long', label.length > 3); d.classList.toggle('wide', !i.stick); $('#choices').hidden = true; if (!play1) $('#stick').className = ''; if (p !== 'lobby') A.page = ''; if (p !== 'board') { $('#over').hidden = true; bKey = ''; }
  if (play1) { if (screen.childElementCount) { put(); A.view.reset(); if (i.stick && !store.get('ykm-stick')) { const s = $('#stick'); s.style.left = innerWidth * 0.26 + 'px'; s.style.top = innerHeight - 84 + 'px'; s.className = 'on hint'; store.set('ykm-stick', '1'); setTimeout(() => s.classList.contains('hint') && (s.className = ''), 4200); } } if (document.activeElement) document.activeElement.blur(); }
  else if (p === 'lobby') (A.page === 'char' ? charPage : A.page === 'pick' ? pickPage : lobby)(); else if (p === 'ready') ready(); else if (p === 'result' && R.res) result(); else if (p === 'board') { bKey = ''; board(); } else if (p === 'final') finalTick();
  corner();
}
