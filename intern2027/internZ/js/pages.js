/* 画面ごとの中身：オープニング、タイトル、待合室、説明、結果、すごろくの札、表彰式 */
import { GAMES, playlist } from './games/index.js';
import { ITEMS, MAPS, mapOf, PALS, MOVES, MOVE_POW, FINALS, PAL_PT, beats as wins, score as scoreOf, ahead, power, LOOT, SHORT, LONG, BATHS } from './board.js';
import { rankBy } from './games/kit.js';
import { COLORS } from './games/more.js';
import { CHARS } from './chars.js';
import { PERSONA, LEVELS } from './persona.js';
import { TEAM } from './stage.js';
import { cleanCode } from './net.js';
import { play, duck, isOff, toggle } from './sound.js';
import { $, el, txt, store, last, cleanName, setText, kick, rec, STICKERS, bestLines } from './ui.js';
import { A, isHost, startHost, publish, setReady, pickChar, startSeries, startBoard, advance, toLobby, roll, reply, EMOS, sendEmo, talk, taunt, joinRoom, openRoom, stopAll, resumeRoom, pickCpu, cpuLevel, shuffleCpu, levelOf, askBack, nextHost, refit, log } from './main.js';
import qrcode from '../lib/qrcode.mjs';
export { COLORS };
const screen = $('#screen');
const btn = (text, fn, cls = '') => el('button', { type: 'button', className: 'btn ' + cls, textContent: text, onclick: () => { play(/main/.test(cls) ? 'ok' : 'tap'); fn(); } });
const card = (...k) => el('section', { className: 'card' }, ...k);
function put(...k) { screen.replaceChildren(...k.filter(Boolean)); screen.scrollTop = 0; refit(); }
export function msgCard(h, p, b, fn) { put(card(txt('h2', h), el('p', { textContent: p, style: { whiteSpace: 'pre-line' } }), btn(b, fn))); corner(); }
const WHY = { 'peer-unavailable': '部屋が見つかりません。コードを確かめてください。', blocked: 'この回線の組み合わせでは、端末同士をつなげないようです。同じ Wi-Fi につなぐと、うまくいくことがあります。', load: '通信の部品を読み込めませんでした。電波を確かめてください。', timeout: '時間内につながりませんでした。電波を確かめてください。', network: '取り次ぎのサーバーにつながりません。電波を確かめてください。' };
export const why = (m) => WHY[m] || '通信できませんでした（' + m + '）。少し待ってからもう一度ためしてください。';
function corner() { $('#emo').hidden = !A.R || A.R.phase === 'play' || A.R.phase === 'ready'; if ($('#emo').hidden) $('#emos').hidden = true; $('#corner').classList.toggle('hud', !$('#hud').hidden); }

/* ───────── オープニングとタイトル ───────── */
const LINES = [[0.4, 2.9, '山のふもとの\nちいさな銭湯。'], [3.1, 5.8, '日が暮れると、湯の精たちが\nこっそり あつまってきます。'], [5.95, 7.5, 'さあ、今夜は なにして遊ぶ？']]; let line = '';
export function boot() {
  side();
  const q = new URLSearchParams(location.search), code = cleanCode(q.get('room')); const rec = last.get(); if (rec && last.here && (code.length !== 5 || code === rec.code)) return rec.solo ? title() : resumeRoom(rec); if (code.length === 5 || q.has('skip')) return title();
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
  const rec = last.get();
  if (code.length === 5) put(logo(), card(txt('h2', '部屋 ' + code + ' に入る'), label, rec && !rec.solo && rec.code === code ? btn('さっきの席にもどる', () => resumeRoom(rec), 'navy') : null, btn('入る', () => joinRoom(code, takeName(name)), 'main'), btn('入らずにタイトルへ', () => { const u = new URL(location.href); u.searchParams.delete('room'); history.replaceState(null, '', u); title(); })));
  else put(logo(drop === true), card(label, rec ? btn(rec.solo ? 'ひとり用の続きから' : `さっきの部屋（${rec.code}）にもどる`, () => resumeRoom(rec), 'navy') : null, btn('部屋を作ってみんなで遊ぶ', () => openRoom(takeName(name)), 'main'),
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
  panel(txt('h2', 'あそびかた'), txt('h3', '湯めぐりすごろく'), li(['みんな同時にサイコロを振って、順番に進む', '5つの名湯で入湯料を払い、手形に はんこを集める', 'はんこ1つ20点、5つそろうと＋15点。仲間1匹15点、コイン1枚1点', '人が入った湯は値上がりする。早い者勝ち', '出目を見たあと、切り札で1つだけずらせる（サクッとは1回、じっくりは2回）', '1周ごとにミニゲーム。コインと、次のサイコロのおまけがもらえる']), txt('h3', '仲間とバトル'), li(['町にときどき現れる仲間に声をかけよう。★が多いほど なつきにくい。逃げられても、次は なつきやすくなる','仲間は2匹まで連れて歩ける。それぞれ得意なことがちがう', '同じマスに止まると、バトルを挑める。勝てば相手の仲間を奪える', 'バトルは3すくみ。桶アタック→湯けむり隠れ→手ぬぐい返し→桶アタックの順に強い', '点で負けているほど、バトルで力のおまけがつく。仲間を奪われるのは1周に1回まで', '折り返しで中間報告。1位は賞金首になり、みんなにねらわれる', '最後の周は、最下位の人が逆転ルールを選ぶ。最後のミニゲームには宝船の点がかかる']), btn('仲間の図鑑', palBook, 'slim'), txt('h3', '4つの町'), li(MAPS.map((m) => `${m.n}：${m.d}`)), txt('h3', 'CPU'), li(['強さは4段階。性格はキャラごとにちがう（「キャラを選ぶ」で見られる）', 'バトルでは得意技をよく出す。強いほど癖をかくし、達人はあなたの癖も読む']), txt('h3', 'ミニゲーム'), li(['全部で16種類。足りない人数はCPUが入る', '画面をなぞると移動、左下のボタンでアクション（メニューで右下にも変えられる）', 'パソコンでは矢印キーとスペースキー']), txt('h3', 'みんなで遊ぶとき'), li(['部屋を作った人が、コードかQRコードを見せる', '途中で抜けても、CPUが代わりに動かす', '部屋主が抜けても、ほかの人が自動で引きつぐ']), btn('とじる', shut, 'main'));
}
const stars = (k) => el('span', { className: 'stars', textContent: '★'.repeat(PALS[k].star) + '☆'.repeat(3 - PALS[k].star), 'aria-label': `めずらしさ${PALS[k].star}` });
/* 仲間の大きな演出の札。try: 気持ちがとどくかドキドキ / got: 仲間になった / gone: 逃げられた / steal: うばった */
export function palCard(st, i, k, from) {
  const R = A.R, p = PALS[k], mine = i === A.mine, n = R.seats[i].name, pic = el('div', { className: 'pic' }, pal(k));
  if (st === 'try') return el('div', { className: 'palfx try' }, pic, el('div', { className: 'hearts', 'aria-hidden': 'true' }, txt('i', '♥'), txt('i', '♥'), txt('i', '♥')), txt('p', '気持ちは とどくか…？'));
  if (st === 'gone') return el('div', { className: 'palfx gone' }, pic, txt('p', '逃げちゃった…'), txt('small', mine ? '次は なつきやすくなる！' : `${n}、おしい！`));
  const got = st === 'got', bits = got ? Array.from({ length: 22 }, (_, q) => el('s', { style: { '--x': `${Math.round(Math.cos(q * 2.4) * (28 + q % 5 * 7))}vmin`, '--y': `${Math.round(Math.sin(q * 2.4) * (26 + q % 4 * 8))}vmin`, '--c': ['#ffd23e', '#ff7f96', '#59c9c2', '#ffffff'][q % 4], '--d': `${q % 6 * 0.04}s` } })) : [];
  return el('div', { className: `palfx ${st} s${p.star}` }, el('div', { className: 'rays', 'aria-hidden': 'true' }), ...bits, got ? stars(k) : null, pic, txt('strong', got ? (mine ? 'やった！' : `${n}の`) : from === A.mine ? 'うばわれた…' : mine ? 'うばった！' : `${n}が うばった！`), txt('b', got ? `${p.n}が 仲間になった！` : p.n), got ? el('div', { className: 'plus' }, txt('em', `＋${PAL_PT}点`), txt('span', p.d)) : null);
}
function palBook() { panel(txt('h2', '仲間の図鑑'), el('div', { className: 'pals' }, ...Object.entries(PALS).map(([k, p]) => el('div', {}, pal(k), el('div', {}, txt('b', p.n), stars(k), txt('span', p.d), txt('small', `バトル力 ${p.pow}`))))), btn('とじる', shut, 'main')); }
function book() {
  const n = STICKERS.filter((s) => rec.got[s[0]]).length, b = bestLines();
  panel(txt('h2', `湯の記録帳（はんこ ${n}／${STICKERS.length}）`), el('div', { className: 'stickers' }, ...STICKERS.map(([k, a, d, m]) => el('div', { className: rec.got[k] ? 'on' : '' }, txt('i', rec.got[k] ? m : '？'), txt('b', a), el('br'), d))), el('div', { className: 'facts' }, 'ミニゲーム', txt('b', rec.play + '回'), 'そのうち勝ち', txt('b', rec.win + '回'), '総合優勝', txt('b', rec.champ + '回'), ...b.flatMap(([k, v]) => [k, txt('b', v)])), txt('p', 'この記録は、この端末の中だけに残ります。', 'small'), btn('とじる', shut, 'main'));
}
/* 元の部屋主が参加者として戻っている時だけ出す */
const backBtn = () => (A.mode === 'guest' && A.R && A.R.owner === A.mine && A.R.host !== A.mine ? btn(A.R.back ? 'つぎの区切りで 部屋主にもどります' : '部屋主にもどる', () => { shut(); askBack(); }, 'navy') : null);
const sideSeg = () => el('div', { className: 'lv' }, el('p', { className: 'small' }, 'ボタン（ドン！・ジャンプなど）の場所'), el('div', { className: 'seg', role: 'group', 'aria-label': 'ボタンの場所' }, ...[['左下', 'left'], ['右下', 'right']].map(([t, v]) => el('button', { type: 'button', textContent: t, 'aria-pressed': String(righty() === (v === 'right')), onclick: () => { play('tap'); side(v); menu(); } }))));
/* アクションのボタンを、この端末だけ右下にする（はじめは左下） */
const righty = () => store.get('ykm-side') === 'right';
export function side(v) { if (v) store.set('ykm-side', v); document.body.classList.toggle('righty', righty()); }
function menu() {
  A.menu = true; const t = (k, n) => btn(`${n}：${isOff(k) ? 'オフ' : 'オン'}`, () => { toggle(k); menu(); }), q = A.R || A.mode ? btn('やめてタイトルへ', () => { if (q.dataset.ok) { shut(); last.clear(); title(); } else { q.dataset.ok = 1; q.textContent = 'もう一度押すとやめます'; } }) : null;
  panel(txt('h2', A.mode === 'solo' && A.R ? 'ひとやすみ' : 'メニュー'), el('div', { className: 'three' }, t('bgm', '音楽'), t('fx', '効果音'), t('talk', 'セリフ')), A.code ? txt('p', `部屋コード ${A.code}`) : null, el('div', { className: 'two' }, btn('あそびかた', help), btn('記録帳', book)), sideSeg(), backBtn(), q, A.mode === 'host' ? txt('p', 'あなたが抜けても、ほかの人が部屋を引きつぎます。', 'small') : null, btn('とじる', shut, 'main'));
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
const pal = (k) => el('img', { src: A.pals[k], alt: PALS[k].n });
const face = (i) => el('img', { src: A.faces[A.R.seats[i].ch], alt: '' });
function seatRow(i, small, right, leftEl) { const s = A.R.seats[i]; return el('li', { className: i === A.mine ? 'mine' : '', style: { '--c': CHARS[s.ch].color } }, leftEl, face(i), el('div', {}, txt('span', s.name), small ? txt('small', small) : null), right ? (right instanceof Node ? right : txt('em', right)) : null); }
function seg(label, items, now, set, cls = '') { return el('div', { className: 'seg ' + cls, role: 'group', 'aria-label': label }, ...items.map(([t, v]) => el('button', { type: 'button', textContent: t, 'aria-pressed': String(now === v), onclick: () => { play('tap'); set(v); publish(); } }))); }
function charPage() {
  const R = A.R; put(card(txt('h2', 'キャラを選ぶ'), el('div', { className: 'cast' }, ...CHARS.map((c, i) => { const o = R.seats.findIndex((s) => s.ch === i), taken = o >= 0 && o !== A.mine && !R.seats[o].cpu; return el('button', { type: 'button', disabled: taken, 'aria-pressed': String(o === A.mine), style: { borderColor: c.color }, onclick: () => { play('tap'); pickChar(i); } }, el('img', { src: A.faces[i], alt: '' }), txt('span', taken ? R.seats[o].name : c.name)); })), ...((c) => [txt('p', CHARS[c].d, 'small'), el('p', { className: 'small' }, `CPUのときは「${PERSONA[c].type}」。${PERSONA[c].d}。よく出す技は${PERSONA[c].fav < 0 ? '決まっていない' : '「' + MOVES[PERSONA[c].fav].n + '」'}。`)])(R.seats[A.mine].ch), btn('決まり', () => { A.page = ''; show(); }, 'main')));
}
/* CPUの相手を選ぶ。cpuAt: いま選んでいる席 */
let cpuAt = -1;
function openCpu(i) { cpuAt = i; A.page = 'cpu'; show(); }
function cpuPage() {
  const R = A.R, list = [0, 1, 2, 3].filter((i) => R.seats[i].cpu); if (!list.length) { A.page = ''; return lobby(); } if (!list.includes(cpuAt)) cpuAt = list[0]; const s = R.seats[cpuAt], q = PERSONA[s.ch];
  put(card(txt('h2', 'CPUの相手を選ぶ'),
    el('div', { className: 'foes', role: 'group', 'aria-label': 'どのCPUを変えるか' }, ...list.map((i) => el('button', { type: 'button', 'aria-pressed': String(i === cpuAt), style: { borderColor: CHARS[R.seats[i].ch].color }, onclick: () => { play('tap'); openCpu(i); } }, face(i), el('div', {}, txt('b', R.seats[i].name), txt('small', LEVELS[levelOf(i)][0]))))),
    el('div', { className: 'cast' }, ...CHARS.map((c, i) => { const o = R.seats.findIndex((x) => x.ch === i), man = o >= 0 && !R.seats[o].cpu; return el('button', { type: 'button', disabled: man, 'aria-pressed': String(o === cpuAt), style: { borderColor: c.color }, onclick: () => { play('tap'); pickCpu(cpuAt, i); } }, el('img', { src: A.faces[i], alt: '' }), txt('span', man ? R.seats[o].name : c.name), txt('small', PERSONA[i].type.replace('型', ''))); })),
    el('p', { className: 'small' }, `「${q.type}」${q.d}。よく出す技は${q.fav < 0 ? '決まっていない' : '「' + MOVES[q.fav].n + '」'}。`),
    el('div', { className: 'lv' }, el('p', { className: 'small' }, `${s.name}の強さ`), seg('このCPUの強さ', LEVELS.map((t, i) => [t[0], i]), levelOf(cpuAt), (v) => cpuLevel(cpuAt, v))),
    el('div', { className: 'two' }, btn('おまかせで選ぶ', () => shuffleCpu(), 'slim'), btn('決まり', () => { A.page = ''; show(); }, 'main'))));
}
function pickPage() { put(card(txt('h2', '1本だけ遊ぶ'), el('div', { className: 'games' }, ...GAMES.map((x) => el('button', { type: 'button', className: 'btn', onclick: () => { play('tap'); A.page = ''; startSeries([x.info.id], 'one'); } }, x.info.name, x.info.team ? txt('small', x.info.team === '2v2' ? '2対2' : '1対3') : null))), btn('もどる', () => { A.page = 'set'; show(); }))); }
const ROAD = { s: '#1d3a6b', c: '#d99b25', x: '#5b484b', '?': '#c25f8a', i: '#418454', v: '#c65337', y: '#4e9daf', z: '#5b484b', w: '#9465b7', b: '#d8443a' }, LAND = { town: '#a9cf86', snow: '#e4eff6', fire: '#d9a883', fest: '#4a5c86' };
/* 町の道の略図 */
function plan(m) { const c = el('canvas', { width: 150, height: 176, 'aria-hidden': 'true' }), g = c.getContext('2d'), X = (n) => 75 + n.x * 9, Y = (n) => 88 + n.z * 8.4; g.fillStyle = LAND[m.id]; g.fillRect(0, 0, 150, 176); g.strokeStyle = '#fff6e2'; g.lineWidth = 7; g.lineCap = 'round'; for (const n of m.nodes) for (const q of n.next) { g.beginPath(); g.moveTo(X(n), Y(n)); g.lineTo(X(m.nodes[q]), Y(m.nodes[q])); g.stroke(); } for (const n of m.nodes) { g.fillStyle = ROAD[n.k[0]]; g.beginPath(); g.arc(X(n), Y(n), n.k[0] === 'b' ? 8 : 5.5, 0, 7); g.fill(); } return c; }
function mapPage() { const R = A.R, set = (v) => { play('tap'); R.map = v; A.page = 'set'; publish(); }; put(card(txt('h2', '町を選ぶ'), el('div', { className: 'maps' }, ...MAPS.map((m, i) => el('button', { type: 'button', 'aria-pressed': String(R.map === i), onclick: () => set(i) }, plan(m), txt('b', m.n), txt('small', m.d)))), btn('おまかせ（始めるまで ひみつ）', () => set(-1), R.map < 0 ? 'navy' : ''), btn('もどる', () => { A.page = 'set'; show(); }, 'slim'))); }
const mapName = (R) => (R.map < 0 ? 'おまかせ' : MAPS[R.map].n);
/* くわしい設定。初めての人が迷わないよう、待合室とは分けておく */
function setPage() {
  const R = A.R, board = R.kind === 'board', back = () => { A.page = ''; show(); };
  put(card(txt('h2', 'くわしい設定'),
    board ? el('div', { className: 'lv' }, el('p', { className: 'small' }, R.short ? 'サクッと：4周で約10〜15分。大きく進む特急サイコロ' : `じっくり：${R.laps}周`), seg('長さ', [['サクッと', 0], ...[4, 6, 10].map((n) => [n + '周', n])], R.short ? 0 : R.laps, (v) => { R.short = !v; if (v) R.laps = v; })) : el('div', { className: 'lv' }, txt('p', 'ミニゲームの本数', 'small'), seg('本数', [3, 5, 10].map((n) => [n + '本', n]), R.len, (v) => { R.len = v; })),
    el('div', { className: 'lv' }, el('p', { className: 'small' }, `CPU全員の強さ：${LEVELS[R.level][1]}（ひとりずつは「CPUの相手」で）`), seg('CPUの強さ', LEVELS.map((t, i) => [t[0], i]), [0, 1, 2, 3].some((i) => R.seats[i].cpu && levelOf(i) !== R.level) ? -1 : R.level, (v) => { R.level = v; for (const i of [0, 1, 2, 3]) cpuLevel(i, null); })),
    board ? btn(`町：${mapName(R)}　▸`, () => { A.page = 'map'; show(); }, 'slim') : null, btn('ミニゲームを1本だけ遊ぶ　▸', () => { A.page = 'pick'; show(); }, 'slim'), btn('決まり', back, 'main')));
}
function lobby() {
  const R = A.R, board = R.kind === 'board', h = isHost();
  put(card(A.mode === 'host' ? el('div', { className: 'room' }, qr(), el('div', {}, txt('span', '部屋コード', 'small'), txt('strong', A.code), (() => { const b = btn('招待を送る', () => share(b), 'navy'); return b; })())) : txt('h2', A.mode === 'solo' ? 'ひとりで遊ぶ' : '部屋 ' + A.code), A.mode === 'host' && !R.signal ? txt('p', '新しい人が入れない状態です。つなぎ直しています…', 'err') : null,
    el('ul', { className: 'seats grid' }, ...R.seats.map((s, i) => seatRow(i, i === A.mine ? 'あなた' : s.cpu ? 'CPU・' + LEVELS[levelOf(i)][0] : !s.up ? '通信切れ' : i === R.host ? '部屋主' : i === nextHost(R) ? '次の部屋主' : '参加中', h && s.cpu ? el('button', { type: 'button', className: 'swap', textContent: '▸', 'aria-label': s.name + 'を変える', onclick: () => { play('tap'); openCpu(i); } }) : null))),
    h ? el('div', { className: 'modes', role: 'group', 'aria-label': '遊びかた' }, ...[['short', 'サクッと すごろく', '4周・約10〜15分', 'おすすめ'], ['long', 'じっくり すごろく', `${R.laps}周・たっぷり`, ''], ['series', 'ミニゲーム連戦', `${R.len}本つづけて`, '']].map(([k, t, d, tag]) => el('button', { type: 'button', className: k, 'aria-pressed': String((board ? (R.short ? 'short' : 'long') : 'series') === k), onclick: () => { play('tap'); R.kind = k === 'series' ? k : 'board'; if (k !== 'series') R.short = k === 'short'; publish(); } }, txt('b', t), txt('small', d), tag ? txt('em', tag) : null))) : txt('p', board ? `湯めぐりすごろく（${mapName(R)}・${R.short ? 'サクッと4周・約10〜15分' : R.laps + '周'}）` : `ミニゲーム連戦（${R.len}本）`),
    h && board ? txt('p', '町：' + mapName(R), 'small now') : null, el('div', { className: h && R.seats.some((s) => s.cpu) ? 'three' : 'two' }, btn('キャラを選ぶ', () => { A.page = 'char'; show(); }, 'slim'), h && R.seats.some((s) => s.cpu) ? btn('CPUの相手', () => openCpu(cpuAt), 'slim') : null, h ? btn('くわしい設定', () => { A.page = 'set'; show(); }, 'slim') : null), h ? btn('はじめる', () => (board ? startBoard() : startSeries(playlist(R.len))), 'main') : txt('p', '部屋主が始めるのを待っています。'), backBtn(), A.mode !== 'solo' && nextHost(R) !== undefined ? txt('p', `部屋主の通信が切れたら、${R.seats[nextHost(R)].name}さんが 引きつぎます`, 'small') : null));
}

/* ───────── ミニゲームの前と後 ───────── */
function teamLine() {
  const R = A.R; if (!R.team) return null; const t = R.team[A.mine], n = (k) => R.seats.filter((_, i) => R.team[i] === k).map((s) => s.name).join('・'), mate = R.seats.find((_, i) => i !== A.mine && R.team[i] === t), id = A.gm.info.id;
  return el('p', { className: 'team t' + t, textContent: A.gm.info.team === '1v3' ? (t === 0 ? (id === 'boss' ? 'あなたが横綱！ 1人で3人に勝とう' : 'あなたが番長！ 3人に水を当てよう') : `相手は ${n(0)}。3人で力を合わせよう`) : `あなたは${t ? '青組（奥）' : '赤組（手前）'}。味方は ${mate.name}` });
}
/* 最後のミニゲームの前に、自分が表彰の前の時点でトップに立てる条件を出す */
function chance() {
  const R = A.R, B = A.B; if (R.run !== 'board' || !B || B.turn !== B.turns) return null; const m = A.mine, s = [0, 1, 2, 3].map((i) => scoreOf(B, i)), top = Math.max(...s.filter((_, i) => i !== m)), V = B.short ? SHORT.boat : LONG.boat, k = B.twice ? 2 : 1, get = (i, r) => V[r - 1] + 0 || 0, all = (i, r) => s[i] + get(i, r) + [10, 6, 3, 1][r - 1] * k + (B.pals[i].includes('capy') ? 3 : 0);
  const foe = [0, 1, 2, 3].filter((i) => i !== m), sure = foe.every((i) => all(m, 1) > all(i, 2)), lead = foe.find((i) => s[i] === top), may = foe.every((i) => all(m, 1) > all(i, i === lead ? 3 : 2)) || foe.every((i) => all(m, 1) > all(i, i === lead ? 4 : 3));
  const d = s[m] - top, t = d > 0 ? `いまトップ！ 2位と${d}点差。守りきれ！` : d === 0 ? '同点トップ！ この勝負で決まる！' : sure ? `1位と${-d}点差。勝てば トップに立てる！` : may ? `1位と${-d}点差。勝って、${R.seats[lead].name}が下の順位なら逆転！` : -d <= V[0] + 30 ? `1位と${-d}点差。勝って、表彰のボーナス（1つ10点）にかけよう` : ((up) => `${rankBy(s)[up]}位と${s[up] - s[m]}点差。勝って 順位を上げよう！`)(foe.filter((i) => s[i] > s[m]).sort((a, b) => s[a] - s[b])[0]);
  return el('p', { className: 'chance', textContent: t });
}
const waiting = () => A.R.seats.filter((s) => !s.ready && s.up).length;
function ready() {
  const R = A.R, i = A.gm.info; put(card(R.total > 1 ? txt('span', R.run === 'board' ? `${R.no}周目のミニゲーム` : `${R.no}本目／全${R.total}本`, 'tag') : null, txt('h2', i.name), txt('p', i.rule), teamLine(), chance(), el('ul', {}, ...i.tips.map((t) => txt('li', t))), R.seats[A.mine].ready ? txt('p', `あと${waiting()}人の準備を待っています。`) : btn('準備OK', setReady, 'main'), A.mode === 'solo' ? null : el('p', { className: 'small', id: 'wait' })));
}
function result() {
  const R = A.R, order = [0, 1, 2, 3].sort((a, b) => R.res[a] - R.res[b]), win = order.filter((i) => R.res[i] === 1), one = R.run === 'one', last = R.no >= R.total, head = win.length === 4 ? '引き分け！' : win.includes(A.mine) ? (win.length > 1 ? 'あなたたちの勝ち！' : 'あなたの勝ち！') : win.map((i) => R.seats[i].name).join('・') + ' の勝ち！';
  put(card(txt('span', A.gm.info.name, 'tag'), txt('h2', head), el('ul', { className: 'seats' }, ...order.map((i) => seatRow(i, [R.note[i], R.run === 'board' && !last && R.res.some((r) => r > 1) && R.res[i] < 3 ? `つぎのサイコロ＋${3 - R.res[i]}` : ''].filter(Boolean).join('　'), one ? null : el('em', {}, R.boat && R.run === 'board' && R.boat[i] ? txt('span', `宝船＋${R.boat[i]}点`, 'gain') : txt('span', `＋${R.gain[i]}枚`, 'gain'), txt('small', `計${R.seats[i].coins}枚`)), txt('b', R.res[i] + '位', 'rank')))),
    ...(!isHost() ? [txt('p', '部屋主が次へ進めるのを待っています。')] : one ? [el('div', { className: 'two' }, btn('もう一回', () => startSeries([R.game], 'one'), 'main'), btn('待合室へ', toLobby))] : [btn(R.run === 'board' ? (last ? '表彰式へ' : 'すごろくへ') : last ? '表彰式へ' : 'つぎのゲームへ', advance, 'main')]), A.mode === 'solo' || one ? null : el('p', { className: 'small', id: 'wait' }))); log();
}
export function waitLine(left) { const w = $('#wait'); if (w && isHost()) setText(w, `あと${Math.max(1, Math.ceil(left))}秒で、自動で進みます。`); else if (w) setText(w, 'しばらくすると、自動で進みます。'); }

/* ───────── 上の帯 ───────── */
function hud() {
  const R = A.R, on = R.phase === 'play' || R.phase === 'board', h = $('#hud'); h.hidden = !on; if (!on) return; $('#bar').hidden = R.phase === 'board';
  const chip = (i) => { const s = R.seats[i]; return el('div', { className: 'chip' + (i === A.mine ? ' mine' : ''), style: { '--c': R.team && R.phase === 'play' ? TEAM[R.team[i]] : CHARS[s.ch].color + '66' } }, el('em', {}), face(i), el('b', {}), R.phase === 'board' ? el('div', { className: 'dots' }, ...['#d8443a', '#3b76cf', '#3f9a5a', '#e9dfc8', '#e7b020'].map((c) => el('i', { style: { '--c': c } }))) : null, R.phase === 'board' ? el('div', { className: 'mini' }) : null, R.phase === 'board' ? el('small', { className: 'yen' }) : null); }; $('#chips').classList.toggle('bd', R.phase === 'board'); $('#chips').replaceChildren(chip(0), chip(1), el('div', { id: 'clock' }), chip(2), chip(3));
}
const chipsOf = () => [...document.querySelectorAll('.chip')];
export function chipValues(st) { chipsOf().forEach((e, i) => { const p = st.p[i], id = A.gm.info.id, v = id === 'stop' || id === 'daruma' ? (p.f ? '済' : '') : A.gm.note ? A.gm.note(st, i) : ''; e.classList.toggle('out', !!p.out); if (setText(e.children[2], v) && v) kick(e.children[2], 'up'); setText(e.firstChild, A.R.seats[i].up ? '' : '代'); }); }

/* ───────── すごろくの札 ───────── */
const pick = (t, img, sub, fn, cls) => el('button', { type: 'button', className: 'btn pick ' + cls, onclick: () => { play('tap'); fn(); } }, img, txt('span', t), sub ? txt('small', sub) : null);
/* バトル：技を選ぶ札と、上に重ねる対戦の図 */
function fightCard(F, m) {
  const R = A.R, k = F.w.indexOf(m), my = F.st === 'pick' && k >= 0 && !F.ok[k], M = A.B.msg; const left = F.w.filter((_, q) => !F.ok[q]).map((i) => R.seats[i].name).join('と');
  const c = card(el('div', { className: 'say' }, face(my ? m : F.w[0]), txt('p', my ? '技を選ぼう！ 相手の技を読め！' : F.st === 'pick' ? `${left}が 技を選んでいます…` : M ? M.text : '')), my ? el('div', { className: 'three' }, ...MOVES.map((v, i) => pick(v.n, null, v.s, () => { reply(F.id, i); for (const b of document.querySelectorAll('#screen .btn')) b.disabled = true; }, ['navy', 'main', 'navy'][i]))) : null, F.st === 'pick' ? el('div', { className: 'timer' }, el('i', {})) : null); c.classList.add('still'); put(c);
}
/* 勝った理由をひとことで */
function reason(F) { const w = F.win, l = 1 - w, adv = wins(F.h[w], F.h[l]), gap = F.s[w] - F.s[l], pw = F.pw[w] + F.aid[w] - F.pw[l] - F.aid[l]; return adv && gap <= MOVE_POW ? '技の読みが決め手！' : F.d[w] - F.d[l] >= gap ? 'サイコロの勢いで押しきった！' : pw >= gap ? (F.aid[w] - F.aid[l] >= gap ? '追い上げの力で逆転！' : '仲間の力で押しきった！') : 'サイコロと力の合わせ技！'; }
export function fight(F, box, fresh) {
  const B = A.B, R = A.R, show = F.st === 'show', side = (q) => { const i = F.w[q], win = show && F.win === q, adv = show && wins(F.h[q], F.h[1 - q]), sum = txt('b', show && !fresh ? F.s[q] : '？'); const d = el('div', { className: 'side' + (win && !fresh ? ' win' : '') }, el('div', { className: 'who' }, face(i), ...B.pals[i].map(pal)), txt('span', R.seats[i].name), !show && taunt(B, i) ? txt('q', taunt(B, i)) : null, show ? txt('i', MOVES[F.h[q]].n) : txt('i', F.ok[q] ? '決まった！' : '考え中…'), sum, el('div', { className: 'pow' }, ...[['サイコロ', show ? F.d[q] : '？'], ['仲間', F.pw[q]], F.aid[q] ? ['追い上げ', F.aid[q]] : null, adv ? ['技', MOVE_POW] : null].filter(Boolean).map(([n, v], j) => el('em', { className: n === '技' ? 'adv' : '', style: { animationDelay: show ? 0.25 * j + 0.5 + 's' : '0s' } }, n, txt('b', (j ? '＋' : '') + v))))); if (fresh) { const t0 = performance.now(), t = setInterval(() => { if (performance.now() - t0 > 1450) { clearInterval(t); sum.textContent = F.s[q]; d.classList.toggle('win', win); } else sum.textContent = 1 + Math.floor(Math.random() * 12); }, 80); } return d; };
  const foot = txt('p', show ? (fresh ? '勝負！' : reason(F)) : `勝てば ${F.safe[0] && F.safe[1] ? '' : '仲間か '}コイン${LOOT}枚${F.safe.some(Boolean) ? '（' + F.w.filter((_, q) => F.safe[q]).map((i) => R.seats[i].name).join('・') + 'の仲間は この周はもう奪えない）' : ''}`, 'foot'); if (show && fresh) setTimeout(() => { foot.textContent = reason(F); foot.classList.add('on'); box.querySelectorAll('.side').forEach((e, q) => e.classList.add(q === F.win ? 'joy' : 'sad')); }, 1550);
  box.replaceChildren(el('div', { className: 'vs' + (show ? '' : ' open') + (F.w.includes(A.mine) ? '' : ' side-on') }, side(0), txt('strong', '対'), side(1), foot));
}
/* 中間報告と、最後の周の前の発表 */
let repId = 0;
function gapLine(B) { const m = A.mine, s = B.rep.sc, o = Math.max(...s.filter((_, i) => i !== m)), d = s[m] - o; return d > 0 ? `あなたがトップ！ 2位と${d}点差。ねらわれるぞ` : d === 0 ? 'あなたは 同点でトップ！' : `あなたは 1位まで ${-d}点。${-d <= 20 ? 'はんこ1つで追いつく！' : -d <= 60 ? 'はんこ・仲間・バトルで まだ届く！' : 'まずは 1つ上の順位をねらおう！'}`; }
const ruleIcon = (k) => el('img', { src: k === 'festa' ? A.pals.cat : A.icons(k === 'gold' ? 'b4' : 'v'), alt: '' });
/* 逆転ルールごとの、自分へのヒント */
function tip(B, k, m) { if (k === 'gold') { const N = mapOf(B).nodes; let n = B.pos[m], d = 0; do { n = N[n].next[0]; d++; } while (d < 30 && !(N[n].k[0] === 'b' && !B.stamps[m][+N[n].k[1]])); return d < 30 ? `まだの名湯（${BATHS[+N[n].k[1]].name}）まで あと${d}マス` : 'はんこは もう全部ある'; } if (k === 'raid') { const up = [0, 1, 2, 3].filter((i) => scoreOf(B, i) > scoreOf(B, m)).length; return `自分より上は ${up}人。だれに勝ってもいい`; } const n = B.pals[m].length; return `いま仲間${n}匹 → ${n ? `すぐに＋${n * 10}点` : 'まず1匹 なついてもらおう'}`; }
function report(B) {
  const R = A.R, o = [0, 1, 2, 3].sort((a, b) => B.rep.r[a] - B.rep.r[b]), low = B.ask ? B.ask.i : -1, c = card(txt('span', B.rep.last ? '最後の周の前に' : '折り返し', 'tag'), el('p', { className: 'rep', textContent: low >= 0 ? `${R.seats[low].name}が 最後の周のルールを選んでいる！` : B.msg.text }), low >= 0 ? el('ul', { className: 'rules' }, ...FINALS.map((f) => el('li', { className: f.k }, ruleIcon(f.k), txt('b', f.n), txt('small', f.d)))) : el('ul', { className: 'seats slim' + (repId !== B.rep.id ? ' fresh' : '') }, ...o.map((i, n) => seatRow(i, `はんこ${B.stamps[i].reduce((a, b) => a + b, 0)}　仲間${B.pals[i].length}　コイン${B.coins[i]}`, el('em', {}, txt('span', scoreOf(B, i) + '点', 'gain'), i === o[0] ? null : txt('small', `1位まで ${B.rep.sc[o[0]] - B.rep.sc[i]}点`)), txt('b', B.rep.r[i] + '位', 'rank')))), low >= 0 ? null : el('p', { className: 'chance', textContent: gapLine(B) })); c.classList.add('still'); [...c.querySelectorAll('.seats.fresh li')].forEach((e, n) => { e.style.animationDelay = (3 - n) * 0.35 + 0.5 + 's'; }); [...c.querySelectorAll('.seats li')].forEach((e, n) => e.style.setProperty('--w', Math.max(3, 100 * scoreOf(B, o[n]) / Math.max(1, ...o.map((i) => scoreOf(B, i)))) + '%')); repId = B.rep.id; put(c);
}
const KIND = (k) => (k[0] === 'b' ? BATHS[+k[1]].name : { s: '入口（8枚）', c: '湯だまり', x: 'すべる床', '?': 'できごと', i: '売店', v: 'バトル', y: '氷', z: '噴火', w: 'くじ引き' }[k]);
const sel = { item: '', val: 0, to: -1, turn: 0 }; let bKey = '';
export function board() {
  const R = A.R, B = A.B; if (!R || R.phase !== 'board' || !B) return; const m = A.mine; if (sel.turn !== B.turn) Object.assign(sel, { item: '', val: 0, to: -1, turn: B.turn });
  const sc = [0, 1, 2, 3].map((i) => scoreOf(B, i)), rk = rankBy(sc); chipsOf().forEach((e, i) => { if (!e.children[3]) return; e.classList.toggle('turn', B.cur === i); setText(e.firstChild, rk[i] + '位'); if (setText(e.children[2], String(sc[i]))) kick(e.children[2], 'up'); setText(e.children[5], B.coins[i] + '枚'); [...e.children[3].children].forEach((d, k) => d.classList.toggle('on', !!B.stamps[i][k])); e.classList.toggle('king', B.king === i); const q = e.children[4], pk = B.pals[i].join(); if (q.dataset.k !== pk) { q.dataset.k = pk; q.replaceChildren(...B.pals[i].map(pal)); } }); const cl = $('#clock'); if (cl) { cl.className = ''; const t = `${Math.max(1, B.turn)}/${B.turns}`; if (cl.dataset.t !== t) { cl.dataset.t = t; cl.replaceChildren(t, txt('small', '周目')); } }
  const key = [R.round, B.step, B.turn, B.ask && B.ask.id, B.step === 'roll' && B.done.join(''), B.msg && B.msg.id, sel.item, sel.val, sel.to, A.wide, B.cur, B.rep && B.rep.id, B.fight && B.fight.id + B.fight.st + B.fight.ok, B.tn && B.tn.id + '' + B.tn.ok].join('|'); if (key === bKey && $('#screen .say')) return; bKey = key;
  if (B.fight && B.fight.st !== 'loot') return fightCard(B.fight, m);
  if (B.rep && !(B.ask && B.ask.i === m)) return report(B);
  if (B.tn) {
    const can2 = !B.tn.ok[m], c = card(el('div', { className: 'say' }, face(m), txt('p', can2 ? `あなたは ${B.dice[m]}。切り札で ずらす？` : B.adj[m] ? 'みんなの作戦を待っています…' : '切り札は もう使った。みんなの作戦を待とう')), can2 ? el('div', { className: 'three tune' }, ...[-1, 0, 1].map((d, i) => { const n = Math.max(1, B.dice[m] + d), q = ahead(B, m, n), bt = pick(d ? `${n}にする` : `${n}のまま`, el('img', { src: A.icons(q.k), alt: '' }), (q.fork ? '本通りなら ' : '') + KIND(q.k), () => { reply(B.tn.id, i); for (const b of document.querySelectorAll('#screen .btn')) b.disabled = true; }, d ? 'navy' : 'main'); if (d < 0 && B.dice[m] < 2) bt.disabled = true; return bt; })) : null, can2 ? txt('p', `切り札は あと${B.adj[m]}回。とまるマスを選ぼう`, 'small') : null, el('div', { className: 'timer' }, el('i', {}))); c.classList.add('still'); put(c); return;
  }
  const me = B.ask && B.ask.i === m, can = B.step === 'roll' && !B.done[m], M = B.msg || { text: '', who: -1, tone: '' }, say = (t, w, tone) => el('div', { className: 'say ' + tone }, w >= 0 ? face(w) : null, txt('p', t)), k = [], timer = () => el('div', { className: 'timer' }, el('i', {}));
  if (B.ask) k.push(say(me ? B.ask.text : `${R.seats[B.ask.i].name}が 考えています…`, B.ask.i, '')); else k.push(say(M.text, M.who, M.tone));
  if (B.ask && B.ask.type === 'meet') { const u = B.ask.pal; k.length = 0; k.push(el('div', { className: 'meet s' + PALS[u].star }, pal(u), el('div', {}, stars(u), txt('b', me ? `${PALS[u].n}に 出会った！` : `${R.seats[B.ask.i].name}が ${PALS[u].n}に出会った！`), txt('small', `${PALS[u].d}／仲間にすると ＋${PAL_PT}点`)))); }
  const q = B.ask; if (me && q.type === 'final') k.push(el('p', { className: 'chance', textContent: gapLine(B) }), el('div', { className: 'finals' }, ...FINALS.map((f, i) => el('button', { type: 'button', className: 'btn ' + f.k, onclick: () => { play('tap'); reply(B.ask.id, i); for (const b of document.querySelectorAll('#screen .btn')) b.disabled = true; } }, el('em', {}, ruleIcon(f.k), f.k === 'festa' ? txt('small', '最大') : null, txt('i', '＋20点')), txt('b', f.n), txt('span', f.d), txt('small', '▸ ' + tip(B, f.k, m))))), timer()); else if (me) { const list = q.sub, pic = (i) => q.pals && q.pals[i] ? pal(q.pals[i]) : q.type === 'duel' && q.who[i] >= 0 ? face(q.who[i]) : null; k.push(el('div', { className: list ? 'list' : q.op.length === 2 ? 'two' : q.op.length === 4 ? 'two' : 'three' }, ...q.op.map((t, i) => pick(t, pic(i), list ? q.sub[i] : q.sub2 ? q.sub2[i] : q.pals && q.pals[i] ? PALS[q.pals[i]].d : q.type === 'duel' && q.who[i] >= 0 ? `力 ${power(B, q.who[i])}` : '', () => { reply(B.ask.id, i); for (const b of document.querySelectorAll('#screen .btn')) b.disabled = true; }, i === 0 && (B.ask.type === 'bath' || B.ask.type === 'meet') || q.type === 'loot' ? 'main' : 'navy'))), timer()); }
  else if (can) {
    const it = B.items[m], ok = !sel.item || ((sel.item !== 'pick' || sel.val) && (!ITEMS[sel.item].who || sel.to >= 0));
    if (it.length) k.push(el('div', { className: 'items' }, ...it.map((t, i) => el('button', { type: 'button', textContent: ITEMS[t].n, 'aria-pressed': String(sel.item === t && sel.at === i), onclick: () => { play('tap'); const same = sel.item === t && sel.at === i; Object.assign(sel, { item: same ? '' : t, at: i, val: 0, to: -1 }); board(); } }))), txt('p', sel.item ? ITEMS[sel.item].d : '道具は、振る前に1つ使えます。', 'small'));
    if (sel.item === 'pick') k.push(el('div', { className: 'nums' }, ...[1, 2, 3, 4, 5, 6].map((n) => el('button', { type: 'button', textContent: n, 'aria-pressed': String(sel.val === n), onclick: () => { play('tap'); sel.val = n; board(); } })))); if (sel.item && ITEMS[sel.item].who) k.push(el('div', { className: 'items' }, ...[0, 1, 2, 3].filter((i) => i !== m).map((i) => el('button', { type: 'button', textContent: R.seats[i].name, 'aria-pressed': String(sel.to === i), onclick: () => { play('tap'); sel.to = i; board(); } }))));
    const b = btn(`サイコロを振る${B.plus[m] ? `（＋${B.plus[m]}）` : ''}`, () => roll({ item: sel.item, val: sel.val, to: sel.to }), 'main'); b.disabled = !ok; k.push(b, timer());
  } else if (B.step === 'roll') k.push(txt('p', `あと${B.done.filter((d) => !d).length}人を待っています。`), timer());
  if (!me && !can) k.push(el('div', { className: 'two' }, btn(A.wide ? '近くで見る' : '町を見わたす', () => { A.wide = !A.wide; board(); }, 'slim'), btn('仲間とマス', legend, 'slim')));
  const c = card(...k); c.classList.add('still'); put(c);
}
function legend() { const M = mapOf(A.B), n = (k) => M.nodes.filter((x) => x.k === k).length; panel(txt('h2', 'いまの仲間'), el('div', { className: 'pals' }, ...[0, 1, 2, 3].flatMap((i) => A.B.pals[i].map((k) => el('div', {}, pal(k), el('div', {}, txt('b', `${PALS[k].n}（${A.R.seats[i].name}）`), txt('span', PALS[k].d), txt('small', `バトル力 ${PALS[k].pow}`)))))), txt('h2', 'マスの説明'), el('div', { className: 'marks' }, ...[['b0', '名湯（5色）', '通るだけで入れる。はんこ1つ20点'], ['c', '湯だまり', 'コイン3枚（最後の2周は2倍）'], ['x', 'すべる床', 'コインを3枚おとす'], ['?', 'できごと', 'なにかが起こる'], ['i', '売店', '道具をもらえる（3つまで）'], ['v', 'バトル', 'だれかに挑む'], ['y', '氷', '2マス先まですべる'], ['z', '噴火', '全員がどこかへ飛ばされる'], ['w', 'くじ引き', 'コイン・道具・仲間が当たる'], ['s', '入口', '1周すると8枚もらえる']].filter(([k]) => n(k)).map(([k, a, d]) => el('div', {}, el('img', { src: A.icons(k), alt: '' }), txt('b', a), txt('small', d)))), el('ul', {}, ...['光る輪の上の仲間：通ると声をかけられる。なつけば仲間になる（2匹まで）', `分かれ道：${M.cutName}は近道。でも名湯は通らない`, '切り札：出目を見てから、1つだけずらせる', '仲間を奪われるのは、1周に1回まで'].map((t) => txt('li', t))), btn('とじる', shut, 'main')); }

/* ───────── 表彰式 ───────── */
let finId = '', finAt = 0, finKey = '';
function beats(f) { const out = [[0, 'intro', 0]]; let t = 2.2; f.aw.forEach((_, i) => { out.push([t, 'aw' + i, 0]); t += 3.6; }); for (const n of [1, 2, 3]) { out.push([t, 'r' + n, n]); t += 2.3; } out.push([t, 'drum', 3]); t += 2.1; out.push([t, 'top', 4]); out.push([t + 4.2, 'end', 4]); return out; }
export function finalTick() {
  const R = A.R, f = R.fin; if (!f) return; if (finId !== f.id) { finId = f.id; finAt = performance.now(); finKey = ''; } const t = (performance.now() - finAt) / 1000, b = beats(f).filter((x) => x[0] <= t).at(-1); A.fin = { order: f.order, rank: f.rank, shown: b[2], drum: b[1] === 'drum' }; const key = b[1] + R.seats.map((s) => s.name).join() + isHost(); if (key === finKey && screen.childElementCount) return; const fresh = !finKey.startsWith(b[1]), jump = b[1] === 'end' && !finKey.startsWith('top'); finKey = key;
  const skip = b[1] === 'end' ? null : btn('けっかへ', () => { finAt = -1e9; }, 'slim'), who = f.order[4 - b[2]], k = [], s = b[1]; if (fresh && s === 'top') setTimeout(() => talk(f.order[0], 'win', f.score[0], 800), 1300); if (fresh && /^(aw|r)\d/.test(s)) duck(0.6); if (fresh) play(s === 'drum' ? 'drum' : s === 'top' ? 'victory' : s === 'end' ? (jump ? 'victory' : '') : 'reveal');
  if (s === 'intro') k.push(txt('h2', '表彰式'), txt('p', 'みんな、おつかれさまでした！'));
  else if (s.startsWith('aw')) { const a = f.aw[+s[2]]; k.push(txt('span', f.board ? '特別賞（＋10点）' : '特別賞', 'tag'), el('div', { className: 'award' }, ...a.who.map(face), el('div', {}, txt('h2', a.n), txt('p', a.d))), txt('p', a.who.map((i) => R.seats[i].name).join('・'))); }
  else if (s[0] === 'r') k.push(txt('h2', `第${f.rank[who]}位`), txt('p', `${R.seats[who].name}　${f.score[who]}${f.board ? '点' : '枚'}`)); else if (s === 'drum') k.push(txt('h2', 'そして、栄えある優勝は……'));
  else { const win = f.order.filter((i) => f.rank[i] === 1); k.push(txt('h2', (win.length > 1 ? '同点優勝！ ' : '優勝！ ') + win.map((i) => R.seats[i].name).join('・'))); if (s === 'end') { const G = (id) => GAMES.find((g) => g.info.id === id).info.name; k.push(el('ul', { className: 'seats' }, ...f.order.map((i) => seatRow(i, f.board ? `はんこ${f.stamps[i]}　コイン${f.coins[i]}枚${''}${f.pals[i].length ? `　仲間${f.pals[i].length}` : ''}${f.bonus[i] ? `　宝船など＋${f.bonus[i]}` : ''}${f.score[i] > f.base[i] ? `　賞＋${f.score[i] - f.base[i]}` : ''}` : '', f.score[i] + (f.board ? '点' : '枚'), txt('b', f.rank[i] + '位', 'rank')))), el('div', { className: 'roll' }, el('ol', { style: { '--n': R.log.length } }, txt('li', '── きょうのミニゲーム ──'), ...R.log.map((l) => el('li', {}, txt('span', G(l.g)), txt('b', l.w.length ? l.w.map((i) => R.seats[i].name).join('・') : '引き分け'))), txt('li', '　'), txt('li', 'また あしたも、いい湯で あそぼう。'))), isHost() ? btn('待合室へ', toLobby, 'main') : txt('p', '部屋主が待合室へもどすのを待っています。')); log(); } else k.push(txt('p', `${f.score[win[0]]}${f.board ? '点' : '枚'}`)); }
  const c = card(...k, skip); c.classList.toggle('still', !fresh); put(c);
}

/* 部屋の様子 R に合わせて画面を作る */
export function show() {
  const R = A.R; if (!R) return; const p = R.phase, play1 = p === 'play', i = A.gm.info, d = $('#dash'); A.op = null; $('#white').style.opacity = 0; $('#caption').textContent = ''; hud(); const label = i.btnSolo && R.team && R.team[A.mine] === 0 ? i.btnSolo : i.btn || '';
  d.hidden = !play1 || !i.btn; d.firstElementChild.textContent = label; d.classList.toggle('long', label.length > 3); d.classList.toggle('wide', !i.stick); $('#choices').hidden = true; if (!play1) $('#stick').className = ''; if (p !== 'lobby') A.page = ''; if (p !== 'board') { $('#over').hidden = true; bKey = ''; }
  if (play1) { if (screen.childElementCount) { put(); A.view.reset(); if (i.stick && !store.get('ykm-stick')) { const s = $('#stick'); s.style.left = innerWidth * (righty() ? 0.26 : 0.74) + 'px'; s.style.top = innerHeight - 84 + 'px'; s.className = 'on hint'; store.set('ykm-stick', '1'); setTimeout(() => s.classList.contains('hint') && (s.className = ''), 4200); } } if (document.activeElement) document.activeElement.blur(); }
  else if (p === 'lobby') (A.page === 'char' ? charPage : A.page === 'cpu' && isHost() ? cpuPage : A.page === 'pick' ? pickPage : A.page === 'map' ? mapPage : A.page === 'set' ? setPage : lobby)(); else if (p === 'ready') ready(); else if (p === 'result' && R.res) result(); else if (p === 'board') { bKey = ''; board(); } else if (p === 'final') finalTick();
  corner();
}
