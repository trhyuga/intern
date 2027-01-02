/* 画面。R（部屋の様子）から、そのつど作り直す */
import { A, isHost, openRoom, joinRoom, leave, lastRoom, setMe, startGame, setMode, addSample, dropSample, doPick, doAnswer, redo, doNext, dontWait, again, keepAwake } from './main.js';
import { $, el, txt, img, toast, store } from './ui.js';
import { CHAPTERS, KAKERA, byId } from './data/topics.js';
import { avatarUrl, faceUrl, itemUrl as itemSvg, shardUrl as shardSvg, ITEMS } from './avatar.js';
import * as art from './art.js';
import { sceneUrl as sceneSvg } from './scene.js';
import { PACE, TURNS, MAX, foundSum } from './rules.js';
import { cleanCode } from './net.js';
import * as snd from './sound.js';
import { qrcode } from '../lib/qrcode.mjs';

const ROLE = { student: '学生など', staff: '社員', hr: '人事' };
const btn = (t, fn, cls = '') => el('button', { type: 'button', className: 'btn ' + cls, onclick: (e) => { snd.unlock(); snd.play('tap'); fn(e.currentTarget); } }, t);
const face = (i, cls = '') => img(art.ready ? art.faceArt(i, art.grown(A.R)) : faceUrl(i, A.R.seats[i].log), 'face ' + cls);
const itemUrl = (id) => art.itemArt(id) || itemSvg(id), shardUrl = (k) => art.shardArt(k) || shardSvg(k), sceneUrl = (k) => art.sceneArt(k) || sceneSvg(k);
if (art.wanted) art.load().then((ok) => { if (ok) { document.body.classList.add('art'); show(); } });
const nm = (i) => A.R.seats[i].name;
let sel = { n: -1, guess: null }, last = '', chap = -1, tick = 0, since = 0, typed = null;

export function show() {
  const R = A.R, key = A.busy ? 'busy' : !R ? 'title' : R.phase + R.n + (R.phase === 'answer' && A.my ? 'w' : '') + (R.phase === 'answer' && sel.n === R.n && sel.guess !== null ? 'g' : ''), fresh = key !== last, top = $('#app .sheet') ? $('#app .sheet').scrollTop : 0;
  if (fresh) { const p = last.replace(/[wg]+$/, ''); last = key; if (key.replace(/[wg]+$/, '') !== p) since = Date.now(); }
  if (R && R.phase !== 'answer') sel = { n: R.n, guess: null }; else if (R && sel.n !== R.n) sel = { n: R.n, guess: null };
  document.body.classList.toggle('fresh', fresh); document.body.dataset.p = R && !A.busy ? R.phase : 'title';
  const page = A.busy ? busy() : !R ? title() : { lobby, pick, answer, reveal, end }[R.phase]();
  $('#app').replaceChildren(...page); if (!fresh && $('#app .sheet')) $('#app .sheet').scrollTop = top;
  if (fresh && R && !A.busy) { if (R.phase === 'reveal') snd.play(R.rev.mood === 'new' ? 'new' : 'show'); if (R.phase === 'answer' && !A.my && sel.guess === null) snd.play('pick'); }
  if (R && ['pick', 'answer', 'reveal'].includes(R.phase)) { if (R.ch !== chap && R.phase === 'pick') chapter(R.ch); chap = R.ch; } else { chap = -1; $('#chap').hidden = true; }
  clearInterval(tick); tick = R && !A.busy && ['answer', 'pick', 'reveal'].includes(R.phase) ? setInterval(pace, 1000) : 0; if (tick) pace();
}

/* ───────── 絵の部分 ───────── */
function stage(k, kids, cls = '') { return el('header', { className: 'stage ' + cls, style: { backgroundImage: `url("${sceneUrl(k)}")` } }, kids); }
/* 旅人1人。手描きの絵では、装備は着せずに、新しいものから2つを足元に置く */
function body(seat, log, step, mood = '') {
  if (!art.ready) return img(avatarUrl(seat, log, mood));
  const own = [...new Set(log.map((l) => byId[l.id].o[l.o].item).reverse())].slice(0, 2);
  return el('div', { className: 'body' }, el('div', { className: 'cut' }, img(art.bodyArt(seat, step)), mood === 'happy' ? img(art.smileArt(seat), 'smile') : null), own.map((id, k) => img(itemUrl(id), 'gear g' + k)));
}
function party(mood = () => '') {
  const R = A.R, n = R.seats.length; return el('div', { className: 'party n' + n }, R.seats.map((s, i) => el('figure', { className: (i === R.main ? 'main ' : '') + (s.up ? '' : 'away'), style: { '--i': i } }, body(i, s.log, art.grown(R), mood(i)), R.phase === 'answer' && R.done[i] ? txt('b', '✓', 'ok') : null, el('figcaption', {}, s.name, i === A.me ? txt('small', 'あなた') : null))));
}
function bar() {
  const R = A.R, c = CHAPTERS[R.ch]; return el('div', { className: 'bar' }, el('div', { className: 'where' }, txt('b', c.name), el('span', { className: 'dots', 'aria-label': `${R.total}回のうち${R.n + 1}回目` }, Array.from({ length: R.total }, (_, i) => el('i', { className: i < R.n ? 'past' : i === R.n ? 'now' : '' })))),
    el('span', { className: 'found' }, img(shardUrl('h')), 'わかりあい ', txt('b', String(foundSum(R)))), el('button', { type: 'button', className: 'menu', 'aria-label': 'メニュー', onclick: menu }, '≡'));
}
function chapter(c) {
  const e = $('#chap'); e.hidden = false; e.replaceChildren(el('div', { className: 'page', style: { backgroundImage: `url("${sceneUrl(c)}")` } }, el('div', { className: 'plate' }, txt('small', ['一', '二', '三', '四'][c] + 'つめの道'), txt('h2', CHAPTERS[c].name), txt('p', CHAPTERS[c].sub)))); snd.play('chap');
  const shut = () => { if (!e.hidden) e.classList.add('out'); setTimeout(() => { e.hidden = true; e.classList.remove('out'); }, 420); }; e.onclick = shut; const at = ++chapter.n; setTimeout(() => { if (at === chapter.n) shut(); }, 2600);
}
chapter.n = 0;

/* ───────── はじめ ───────── */
const busy = () => [stage('title', [], 'tall'), el('main', { className: 'sheet mid' }, el('div', { className: 'spin' }), txt('p', A.busy + '…'), btn('やめる', leave, 'quiet'))];
function title() {
  const who = typed || { name: A.name, role: A.role }; typed = who; const room = lastRoom();
  const name = el('input', { id: 'name', value: who.name, placeholder: 'ニックネーム（8文字まで）', autocomplete: 'off', oninput: (e) => { who.name = e.target.value; } }), code = el('input', { id: 'code', value: A.asked, placeholder: 'ABCDE', autocomplete: 'off', autocapitalize: 'characters', maxLength: 8, 'aria-label': '部屋コード' });
  const go = (fn) => { setMe(name.value, who.role); keepAwake(); fn(); }, join = () => { const c = cleanCode(code.value); if (c.length !== 5) return toast('部屋コードは、英字5文字です'); go(() => joinRoom(c)); };
  return [stage('title', [el('div', { className: 'logo' }, txt('small', 'ひとりひとり、違う道を歩いてきた。'), el('h1', {}, txt('span', '人生は'), txt('span', '冒険だ！'))), el('div', { className: 'party n3 hero' }, [0, 1, 4].map((s, k) => el('figure', {}, body(s, DEMO[s], k * 2, k === 2 ? 'happy' : ''))))], 'tall'),
    el('main', { className: 'sheet' },
      room ? el('div', { className: 'back' }, txt('span', `さっきの部屋 ${room.code}`), btn('もどる', () => go(() => joinRoom(room.code, room.gen, room.token)), 'small')) : null,
      el('label', { className: 'field' }, txt('span', 'お名前'), name),
      el('div', { className: 'seg', role: 'group', 'aria-label': '参加する立場' }, Object.entries(ROLE).map(([k, t]) => el('button', { type: 'button', className: who.role === k ? 'on' : '', 'aria-pressed': String(who.role === k), onclick: () => { who.role = k; who.name = name.value; A.asked = code.value; show(); } }, t))),
      A.asked ? null : btn('部屋をつくる', () => go(openRoom), 'main'),
      el('div', { className: 'join' }, code, btn('この部屋に入る', join, A.asked ? 'main' : '')), A.asked ? btn('自分で部屋をつくる', () => { A.asked = ''; go(openRoom); }, 'quiet') : null,
      txt('p', '2〜6人で遊びます。同じ場所でも、通話をつなぎながらでも。', 'note'))];
}
const DEMO = { 0: [{ id: 'shop', o: 3 }, { id: 'collect', o: 1 }, { id: 'choose', o: 0 }, { id: 'event', o: 0 }], 1: [{ id: 'event', o: 2 }, { id: 'absorb', o: 0 }, { id: 'absorb', o: 1 }, { id: 'gap', o: 1 }], 4: [{ id: 'now', o: 0 }, { id: 'free', o: 2 }, { id: 'free', o: 0 }, { id: 'learn', o: 0 }] };

function inviteUrl() { const u = new URL(location.href); u.searchParams.set('room', A.R.code); u.hash = ''; return u.href; }
let qrFor = '', qrEl = null;
function qr() {
  const url = inviteUrl(); if (qrFor === url) return qrEl; qrFor = url; const q = qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(), m = 3; const c = qrEl = el('canvas', { width: (n + m * 2) * 6, height: (n + m * 2) * 6, role: 'img', 'aria-label': '招待用のQRコード' }), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#3b2d24'; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (q.isDark(a, b)) x.fillRect((b + m) * 6, (a + m) * 6, 6, 6); return c;
}
async function share(b) { const url = inviteUrl(); try { if (navigator.share) { await navigator.share({ title: '人生は冒険だ！', text: '部屋コード ' + A.R.code, url }); return; } } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(url); toast('招待リンクをコピーしました'); } catch (e) { toast('部屋コードを伝えてください'); } }
function lobby() {
  const R = A.R, n = R.seats.length, turns = TURNS[R.mode][Math.max(2, n)];
  return [stage('title', [party()], 'mid'), el('main', { className: 'sheet' },
    el('div', { className: 'invite' }, qr(), el('div', {}, txt('small', '部屋コード'), txt('strong', R.code), btn('招待を送る', share, 'small'))),
    el('ul', { className: 'seats' }, R.seats.map((s, i) => el('li', { className: s.up ? '' : 'away' }, face(i), txt('b', s.name), txt('small', s.bot ? '見本' : ROLE[s.role]), i === R.host ? txt('em', '部屋主') : null)), n < MAX ? txt('li', `あと${MAX - n}人まで入れます`, 'empty') : null),
    isHost() ? [el('div', { className: 'seg big', role: 'group', 'aria-label': '長さ' }, [['short', 'ショート', '約20分'], ['normal', '通常', '30〜60分']].map(([k, t, s]) => el('button', { type: 'button', className: R.mode === k ? 'on' : '', 'aria-pressed': String(R.mode === k), onclick: () => setMode(k) }, t, txt('small', s)))),
      btn(n < 2 ? 'もう1人を待っています' : `${n}人で旅に出る`, () => (n < 2 ? toast('2人から遊べます') : startGame()), 'main' + (n < 2 ? ' off' : '')), txt('p', `主役の番は、1人${turns}回です。`, 'note'),
      el('div', { className: 'sample' }, txt('span', '一人で試すとき'), btn('見本の相手を入れる', addSample, 'small quiet'), R.seats.some((s) => s.bot) ? btn('減らす', dropSample, 'small quiet') : null)]
      : el('p', { className: 'waitline' }, `${nm(R.host)}さんが出発の合図をするまで、お待ちください。`, el('br'), txt('small', R.mode === 'short' ? 'ショート（約20分）' : '通常（30〜60分）')),
    btn('部屋を出る', () => confirmBox('部屋を出ますか？', '出る', leave), 'quiet'))];
}

/* ───────── 旅 ───────── */
const frame = (kids, mood) => [stage(A.R.ch, [bar(), party(mood)]), el('main', { className: 'sheet' }, kids)];
function pick() {
  const R = A.R, mine = R.main === A.me;
  return frame([txt('h2', mine ? 'あなたの番です' : `${nm(R.main)}さんの番です`), txt('p', mine ? '話してみたいお題を、1つ選んでください。' : 'いま、話すお題を選んでいます。', 'lead'),
    el('div', { className: 'cards' + (mine ? '' : ' peek') }, R.cards.map((id, c) => { const t = byId[id]; return el(mine ? 'button' : 'div', { ...(mine ? { type: 'button', onclick: () => { snd.unlock(); doPick(c); } } : {}), className: 'card ' + (t.real ? 'real' : 'if'), style: { '--i': c } }, txt('small', t.real ? '思い出' : 'もしも'), txt('b', t.q)); })), helper()]);
}
function option(o, k, attrs, ...more) { return el(attrs.onclick ? 'button' : 'div', { ...(attrs.onclick ? { type: 'button' } : {}), ...attrs, className: 'opt ' + (attrs.className || ''), style: { '--i': k } }, img(itemUrl(o.item), 'pic'), el('span', { className: 't' }, o.t), ...more); }
function answer() {
  const R = A.R, t = byId[R.topic], mine = R.main === A.me, head = el('div', { className: 'q' + (t.real ? '' : ' if') }, txt('small', t.real ? '思い出' : 'もしも'), txt('h2', t.q));
  if (A.my) {
    const wait = R.seats.map((_, i) => i).filter((i) => !R.done[i] && i !== A.me);
    return frame([head, el('div', { className: 'mine' }, mine ? null : el('p', {}, txt('small', `${nm(R.main)}さんの予想`), img(itemUrl(t.o[A.my.guess].item), 'pic'), t.o[A.my.guess].t), el('p', {}, txt('small', mine ? 'あなたの答え' : '自分なら'), img(itemUrl(t.o[A.my.self].item), 'pic'), t.o[A.my.self].t)),
      txt('p', wait.length ? wait.map(nm).join('さん、') + 'さんを待っています' : 'まもなく公開します', 'waitline'), btn('選び直す', () => { sel = { n: R.n, guess: null }; redo(); }, 'quiet'), helper()]);
  }
  const step = mine ? 'self' : sel.guess === null ? 'guess' : 'self';
  return frame([head, el('p', { className: 'ask ' + step }, step === 'guess' ? [face(R.main), el('span', {}, txt('b', nm(R.main)), 'さんなら、どれを選びそう？')] : [face(A.me), el('span', {}, mine ? 'あなたの答えは？' : [txt('b', '自分なら'), '、どれ？'])]),
    el('div', { className: 'opts ' + step }, t.o.map((o, k) => option(o, k, { onclick: () => { snd.unlock(); snd.play('tap'); if (step === 'guess') { sel = { n: R.n, guess: k }; show(); } else doAnswer(k, mine ? null : sel.guess); } }))),
    step === 'self' && !mine ? btn('予想を選び直す', () => { sel.guess = null; show(); }, 'quiet') : null, helper()]);
}
const MOOD = { all: ['不思議なほど気が合う！', '全員が同じ答えでした'], each: ['個性豊かな仲間たち！', '答えは、みんなちがいました'], hit: ['通じ合ったね！', '予想が、ぴったり届きました'], new: ['新しい一面を発見！', '予想とはちがう答えでした'], walk: ['ひとつ、道が進んだ', ''] };
function reveal() {
  const R = A.R, t = byId[R.topic], v = R.rev, a = t.o[v.a], m = nm(R.main), [h, s0] = MOOD[v.mood], right = v.count[v.a], s = v.mood === 'new' && right ? `${right}人は予想どおり、${v.miss}人には意外でした` : s0, others = R.seats.map((_, i) => i).filter((i) => i !== R.main && v.self[i] !== null), diff = others.filter((i) => v.self[i] !== v.a), got = A.me >= 0 && v.self[A.me] !== null ? t.o[v.self[A.me]] : null;
  const talk = [el('li', {}, face(R.main), el('div', {}, txt('small', `${m}さんへ`), txt('b', a.ask)))];
  if (v.same.length && v.mood !== 'all') talk.push(el('li', {}, face(v.same[0]), el('div', {}, txt('small', '共通点を発見！'), el('b', {}, v.same.map(nm).join('さん、') + 'さんも同じ答え。似ているところは？'))));
  if (v.miss) talk.push(el('li', {}, img(shardUrl('h'), 'face'), el('div', {}, txt('small', 'ちがうと思った人へ'), txt('b', `${m}さんに、どんな印象がありましたか？`))));
  else if (diff.length) talk.push(el('li', {}, face(diff[R.n % diff.length]), el('div', {}, txt('small', `${nm(diff[R.n % diff.length])}さんへ`), txt('b', t.o[v.self[diff[R.n % diff.length]]].ask))));
  return frame([el('div', { className: 'mood ' + v.mood }, txt('b', h), s ? txt('small', s) : null), txt('p', t.q, 'smallq'),
    el('div', { className: 'opts res' }, t.o.map((o, k) => option(o, k, { className: k === v.a ? 'hit' : '' },
      el('span', { className: 'who' }, k === v.a ? el('em', {}, `${m}さんの答え`) : null, v.count[k] ? txt('small', `予想 ${v.count[k]}人`) : null, el('span', { className: 'faces' }, others.filter((i) => v.self[i] === k).map((i) => el('span', { className: 'f' }, face(i), nm(i)))))))),
    txt('p', '顔は、みんなの「自分なら」', 'note'),
    el('section', { className: 'talk' }, txt('h3', '話してみよう'), el('ol', {}, talk), txt('p', '話せる分だけで大丈夫。', 'note')),
    got ? el('div', { className: 'got' }, img(itemUrl(got.item)), img(shardUrl(got.k)), el('p', {}, txt('b', ITEMS[got.item].n), `と「${KAKERA[got.k].name}」かけらを手に入れた`)) : null,
    A.me === R.main || isHost() ? btn(R.n + 1 >= R.total ? 'ここまでの旅をふり返る' : '話せたら、次の人へ', doNext, 'main') : txt('p', `話せたら、${m}さんが次へ進みます`, 'waitline'), el('p', { id: 'pace', className: 'note' })], (i) => (i === R.main || v.same.includes(i) ? 'happy' : ''));
}
/* 部屋主にだけ、止まった時の助けを出す */
function helper() { const R = A.R, old = Date.now() - since > 45000; return isHost() ? el('div', { id: 'help', hidden: !old }, btn(R.phase === 'answer' && R.done[R.main] ? '待たずに公開する' : 'この番をとばす', dontWait, 'quiet small')) : null; }
function pace() { const R = A.R, h = $('#help'), p = $('#pace'), sec = (Date.now() - since) / 1000; if (h && sec > 45) h.hidden = false; if (p && R && R.phase === 'reveal') p.textContent = sec > PACE[R.mode](R.seats.length) ? 'いい話の途中なら、そのまま続けて大丈夫です' : ''; }

/* ───────── ここまでのふり返り（試作版の終わり） ───────── */
function end() {
  const R = A.R, n = R.seats.length, pairs = []; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { const A1 = R.seats[a].log, hit = A1.filter((l) => R.seats[b].log.some((x) => x.id === l.id && x.o === l.o)); pairs.push({ a, b, hit }); }
  pairs.sort((x, y) => y.hit.length - x.hit.length); const best = pairs[0], me = R.seats[A.me], asks = R.seats.map((s, i) => ({ s, i, l: s.log.filter((l) => me && !me.log.some((x) => x.id === l.id && x.o === l.o)) })).filter((x) => x.i !== A.me && x.l.length);
  return [stage('end', [el('div', { className: 'bar' }, el('div', { className: 'where' }, txt('b', 'みんなの足あと')), el('span', { className: 'found' }, img(shardUrl('h')), 'わかりあい ', txt('b', String(foundSum(R)))), el('button', { type: 'button', className: 'menu', 'aria-label': 'メニュー', onclick: menu }, '≡')), party(() => 'happy')]),
    el('main', { className: 'sheet' }, txt('h2', '道が、ここで交わった'), txt('p', `意外な一面 ${R.found.new}回、共通点 ${R.found.same}回。`, 'lead'),
      best && best.hit.length ? el('section', { className: 'pair' }, el('div', {}, face(best.a), face(best.b)), el('p', {}, txt('b', `${nm(best.a)}さんと${nm(best.b)}さん`), `は、同じ答えが${best.hit.length}回ありました。`)) : null,
      asks.length ? el('section', { className: 'talk' }, txt('h3', 'もう少し、聞いてみたいこと'), el('ol', {}, asks.map(({ s, i, l }) => { const x = l[(A.me + i) % l.length], o = byId[x.id].o[x.o]; return el('li', {}, face(i), el('div', {}, txt('small', `${s.name}さんの答え「${o.t}」`), txt('b', o.ask))); }))) : null,
      R.seats.map((s, i) => { const own = s.log.filter((l) => l.main); return el('section', { className: 'path' }, el('h3', {}, face(i), s.name), el('ul', {}, own.map((l) => { const t = byId[l.id], o = t.o[l.o]; return el('li', {}, img(itemUrl(o.item), 'pic'), el('div', {}, txt('small', (t.real ? '' : 'もしも｜') + t.q), txt('b', o.t))); }))); }),
      isHost() ? btn('同じメンバーで、もう一度', again, 'main') : txt('p', '部屋主がもう一度はじめられます', 'waitline'), btn('旅を終える', () => confirmBox('旅を終えますか？ ここまでの答えは消えます。', '終える', leave), 'quiet'), txt('p', 'ここまでが試作版です。この先に、協力の冒険とふり返りが続きます。', 'note'))];
}

/* ───────── 小窓 ───────── */
function panel(...k) { const p = $('#panel'); p.hidden = false; p.replaceChildren(el('div', { className: 'box', role: 'dialog', 'aria-modal': 'true' }, ...k)); p.onclick = (e) => { if (e.target === p) shut(); }; }
const shut = () => { $('#panel').hidden = true; };
function confirmBox(t, yes, fn) { panel(txt('p', t, 'lead'), btn(yes, () => { shut(); fn(); }, 'main'), btn('やめておく', shut, 'quiet')); }
function menu() { panel(txt('h2', 'メニュー'), el('p', { className: 'lead' }, '部屋コード ', txt('b', A.R.code)), btn(snd.muted() ? '音を出す' : '音を消す', () => { snd.toggle(); menu(); }), btn('部屋を出る', () => confirmBox('部屋を出ますか？ 同じコードで戻れます。', '出る', leave)), btn('とじる', shut, 'quiet')); }
