/* 画面。R（部屋の様子）から、そのつど作り直す */
import { A, isHost, openRoom, joinRoom, leave, lastRoom, setMe, startGame, setMode, addSample, dropSample, doLook, doPick, doAnswer, redo, doNext, dontWait, again, keepAwake } from './main.js';
import { $, el, txt, img, toast, store } from './ui.js';
import { CHAPTERS, KAKERA, byId } from './data/topics.js';
import { avatarUrl, faceUrl, itemUrl as itemSvg, shardUrl as shardSvg, ITEMS } from './avatar.js';
import * as art from './art.js';
import { sceneUrl as sceneSvg } from './scene.js';
import { PACE, TURNS, MAX, foundSum } from './rules.js';
import { cleanCode } from './net.js';
import * as snd from './sound.js';
import { stepPage, stepKey, stepStage } from './quest.js';
import { endPage } from './ending.js';
import { qrcode } from '../lib/qrcode.mjs';

export const ROLE = { student: '学生など', staff: '社員', hr: '人事' };
export const btn = (t, fn, cls = '') => el('button', { type: 'button', className: 'btn ' + cls, onclick: (e) => { snd.unlock(); snd.play('tap'); fn(e.currentTarget); } }, t);
export const face = (i, cls = '', glad = false) => { const s = A.R.seats[i]; return img(art.ready ? art.faceArt(s.look, A.R.phase === 'lobby' ? 2 : art.grown(A.R), glad) : faceUrl(s.look, s.log), 'face ' + cls); };
const PLAIN = { cover: 'title', bridge: 0, fork: 2, ruins: 1, tower: 3, hall: 3, vault: 'end' };
export const itemUrl = (id) => art.itemArt(id) || itemSvg(id), shardUrl = (k) => art.shardArt(k) || shardSvg(k), sceneUrl = (k) => art.sceneArt(String(k)) || sceneSvg(PLAIN[k] ?? (String(k)[1] === '_' ? 'end' : k));
export const nm = (i) => A.R.seats[i].name;
let sus = -1;      // 答え合わせで、予想だけを見せている番
let sel = { n: -1, guess: null }, last = '', chap = -1, tick = 0, since = 0, typed = null;

let place = '';
export function show() {
  const R = A.R; if (R) art.need(R.seats.map((s) => s.look), R.phase !== 'lobby'); if (R && R.phase === 'reveal' && sus !== R.n && last.startsWith('answer' + R.n)) { const n = sus = R.n; setTimeout(() => { if (sus === n) { sus = -1; show(); } }, 2800); } else if (R && R.phase !== 'reveal') sus = -1;
  const key = A.busy ? 'busy' : !R ? 'title' : R.phase + R.n + (R.phase === 'step' ? stepKey() : '') + (R.phase === 'reveal' && sus === R.n ? 'z' : '') + (R.phase === 'answer' && A.my ? 'w' : '') + (R.phase === 'answer' && sel.n === R.n && sel.guess !== null ? 'g' : ''), fresh = key !== last, was = last, top = $('#app .sheet') ? $('#app .sheet').scrollTop : 0;
  if (fresh) { const p = last.replace(/[wgz]+$/, ''); last = key; if (key.replace(/[wgz]+$/, '') !== p) since = Date.now(); }
  if (R && R.phase !== 'answer') sel = { n: R.n, guess: null }; else if (R && sel.n !== R.n) sel = { n: R.n, guess: null };
  document.body.classList.toggle('fresh', fresh); document.body.dataset.p = R && !A.busy ? R.phase : 'title'; document.body.dataset.s = R && !A.busy && R.step ? R.step.t : '';
  const page = A.busy ? busy() : !R ? title() : { lobby, pick, answer, reveal, step: stepPage, end: endPage }[R.phase]();
  $('#app').replaceChildren(...page); const spot = R && !A.busy && R.step && R.step.t === 'mirror' ? R.code + R.n : ''; if ((!fresh || (spot && spot === place)) && $('#app .sheet')) $('#app .sheet').scrollTop = top; place = spot;      // 人物像は長いので、だれかが反応しても読んでいる所を動かさない
  sounds(R, fresh, was);
  if (R && ['pick', 'answer', 'reveal'].includes(R.phase)) { if (R.ch !== chap && R.phase === 'pick') chapter(R.ch); chap = R.ch; } else { chap = -1; $('#chap').hidden = true; }
  clearInterval(tick); tick = R && !A.busy && ['answer', 'pick', 'reveal', 'step'].includes(R.phase) ? setInterval(pace, 1000) : 0; if (tick) pace();
}

/* 場面に合う曲と、出来事の音。入った直後や読み込み直しでは、過ぎた出来事の音を鳴らさない */
function sounds(R, fresh, was) {
  if (!R || A.busy) return snd.scene(A.busy || R ? 'title' : 'title', false); const s = R.step, p = R.phase, id = R.code + R.gen + '.' + R.n + '.';
  const tune = p === 'lobby' ? 'title' : p !== 'step' && p !== 'end' ? 'journey' : p === 'end' || ['look', 'mirror', 'pairs'].includes(s.t) ? 'campfire' : R.n < 0 || s.t === 'rank' || s.t === 'vote' ? 'title' : ['tower', 'fix', 'best', 'unite'].includes(s.t) || ['tower', 'past'].includes(s.id) ? 'keeper' : s.t === 'feat' || ['chest', 'work'].includes(s.id) ? 'treasure' : 'adventure';
  snd.scene(tune, p === 'reveal' || p === 'end' || (p === 'step' && (['clue', 'mirror', 'pairs', 'tale', 'rank', 'feat'].includes(s.t) || !!s.out))); if (!fresh || !was || was === 'busy' || was === 'title') return;
  if (p === 'reveal' && sus === R.n) snd.play('page', id + 'z'); else if (p === 'reveal') { snd.play(R.rev.mood === 'new' ? 'discovery' : 'common', id); snd.play('shard', id, 1.3); } else if (p === 'pick') snd.play('page', id); else if (p === 'answer' && !A.my && sel.guess === null) snd.play('page', id + 'a');
  else if (p === 'step') { const k = s.t === 'tale' ? { start: 'transition', meet: 'transition', tower: 'transition', past: 'shard', chest: 'chest', work: 'treasure_sparkle' }[s.id] : s.t === 'feat' ? 'treasure_sparkle' : s.t === 'clue' ? (s.out ? 'puzzle' : '') : s.out ? (s.t === 'unite' ? '' : s.t === 'best' ? 'keeper_surprise' : ['fork', 'vote'].includes(s.t) ? 'common' : 'cooperate') : s.t === 'rank' ? 'discovery' : s.t === 'mirror' ? (R.seats[s.who].grow !== null ? 'growth' : R.seats[s.who].feel === null ? 'page' : '') : 'page'; if (k) snd.play(k, id + (s.out ? 'o' : '')); if (s.t === 'unite' && s.out) snd.clock(id + 'clock'); if (s.t === 'rank') snd.play('treasure_sparkle', id, s.k === 'team' ? .8 : R.seats.length * .7 + .3); if (s.t === 'clue' && s.used.length && !s.out) snd.play('discovery', id + 'u' + s.used.length); }
}

/* ───────── 絵の部分 ───────── */
export function stage(k, kids, cls = '') { return el('header', { className: 'stage ' + cls, style: { backgroundImage: `url("${sceneUrl(k)}")${k === 'cover' ? ', var(--blur)' : ''}` } }, kids); }
/* 旅人1人。手描きの絵では、装備は着せずに、新しいものから2つを足元に置く */
export function body(look, log, step, mood = '') {
  if (!art.ready) return img(avatarUrl(look, log, mood));
  const own = [...new Set(log.map((l) => byId[l.id].o[l.o].item).reverse())].slice(0, 2);
  return el('div', { className: 'body' }, el('div', { className: 'cut' }, img(art.bodyArt(look, step)), mood === 'happy' && step > 0 ? img(art.smileArt(look), 'smile') : null), own.map((id, k) => img(itemUrl(id), 'gear g' + k)));
}
export function party(mood = () => '') {
  const R = A.R, n = R.seats.length; return el('div', { className: 'party n' + n }, R.seats.map((s, i) => el('figure', { className: (i === R.main ? 'main ' : '') + (i === A.me ? 'mine ' : '') + (s.up ? '' : 'away'), style: { '--i': i } }, body(s.look, s.log, art.grown(R), mood(i)), (R.phase === 'answer' || (R.phase === 'step' && !R.step.out)) && R.done[i] ? txt('b', '✓', 'ok') : null, txt('figcaption', s.name, Array.from(s.name).length > 6 ? 'wide' : ''))));
}
export function bar() {
  const R = A.R, c = CHAPTERS[R.ch]; if (R.phase === 'step' || R.phase === 'end') return stepStage(); return el('div', { className: 'bar' }, el('div', { className: 'where' }, txt('b', c.name), el('span', { className: 'dots', 'aria-label': `${R.total}回のうち${R.n + 1}回目` }, Array.from({ length: R.total }, (_, i) => el('i', { className: i < R.n ? 'past' : i === R.n ? 'now' : '' })))),
    el('span', { className: 'found' }, img(shardUrl('h')), 'わかりあい ', txt('b', String(foundSum(R)))), menuBtn());
}
export const menuBtn = () => el('button', { type: 'button', className: 'menu', 'aria-label': 'メニュー', onclick: menu }, '≡');
function chapter(c) {
  const e = $('#chap'); e.hidden = false; e.replaceChildren(el('div', { className: 'page', style: { backgroundImage: `url("${sceneUrl(c)}")` } }, el('div', { className: 'plate' }, txt('small', ['一', '二', '三', '四'][c] + 'つめの道'), txt('h2', CHAPTERS[c].name), txt('p', CHAPTERS[c].sub))));
  const shut = () => { if (!e.hidden) e.classList.add('out'); setTimeout(() => { e.hidden = true; e.classList.remove('out'); }, 320); }; e.onclick = shut; const at = ++chapter.n; setTimeout(() => { if (at === chapter.n) shut(); }, 1500);
}
chapter.n = 0;
export const talkBox = (title, list, note = '') => el('section', { className: 'talk' }, txt('h3', title), el('ol', {}, list.filter(Boolean).map(([pic, small, big]) => el('li', {}, pic, el('div', {}, small ? txt('small', small) : null, txt('b', big))))), note ? txt('p', note, 'note') : null);

/* ───────── はじめ ───────── */
const busy = () => [stage('cover', [], 'tall'), el('main', { className: 'sheet mid' }, el('div', { className: 'spin' }), txt('p', A.busy + '…'), btn('やめる', leave, 'quiet'))];
function title() {
  const who = typed || { name: A.name, role: A.role }; typed = who; const room = lastRoom();
  const name = el('input', { id: 'name', value: who.name, placeholder: 'ニックネーム（8文字まで）', autocomplete: 'off', oninput: (e) => { who.name = e.target.value; } }), code = el('input', { id: 'code', value: A.asked, placeholder: 'ABCDE', autocomplete: 'off', autocapitalize: 'characters', maxLength: 8, 'aria-label': '部屋コード' });
  const go = (fn) => { setMe(name.value, who.role); keepAwake(); fn(); }, join = () => { const c = cleanCode(code.value); if (c.length !== 5) return toast('部屋コードは、英字5文字です'); go(() => joinRoom(c)); };
  return [stage('cover', [el('div', { className: 'logo' }, txt('small', 'ひとりひとり、違う道を歩いてきた。'), el('h1', {}, txt('span', '人生は'), txt('span', '冒険だ！'))), art.ready ? null : el('div', { className: 'party n3 hero' }, [0, 1, 4].map((s, k) => el('figure', {}, img(avatarUrl(s, DEMO[s], k === 2 ? 'happy' : '')))))], 'tall'),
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
    el('ul', { className: 'seats' }, R.seats.map((s, i) => el('li', { className: s.up ? '' : 'away' }, face(i), txt('b', s.name), txt('small', ROLE[s.role] + (s.bot ? '・見本' : '')), i === R.host ? txt('em', '部屋主') : null)), n < MAX ? txt('li', `あと${MAX - n}人まで入れます`, 'empty') : null),
    el('section', { className: 'looks' }, txt('h3', 'どの旅人で行く？'), el('div', {}, [0, 1, 2, 3, 4, 5].map((k) => { const o = R.seats.findIndex((s) => s.look === k), mine = o === A.me, free = o < 0 || R.seats[o].bot; return el('button', { type: 'button', className: mine ? 'on' : free ? '' : 'taken', disabled: !free && !mine, 'aria-pressed': String(mine), 'aria-label': `旅人${k + 1}${free || mine ? '' : '（' + nm(o) + 'さんが選んでいます）'}`, onclick: () => { snd.unlock(); snd.play('tap'); doLook(k); } }, img(art.ready ? art.faceArt(k, 2) : faceUrl(k, [])), o >= 0 ? txt('small', mine ? 'あなた' : '使用中') : null); }))),
    isHost() ? [el('div', { className: 'seg big', role: 'group', 'aria-label': '長さ' }, [['short', 'ショート', '約20分'], ['normal', '通常', '30〜60分']].map(([k, t, s]) => el('button', { type: 'button', className: R.mode === k ? 'on' : '', 'aria-pressed': String(R.mode === k), onclick: () => setMode(k) }, t, txt('small', s)))),
      n < 2 ? btn('見本の仲間を3人入れる', () => addSample(3), 'trio') : null, btn(n < 2 ? 'もう1人を待っています' : `${n}人で旅に出る`, () => (n < 2 ? toast('2人から遊べます') : startGame()), 'main' + (n < 2 ? ' off' : '')), txt('p', `主役の番は、1人${turns}回です。`, 'note'),
      el('div', { className: 'sample' }, txt('span', '一人で試すとき'), n < MAX ? [n < 2 || R.seats.some((s) => s.bot) ? null : btn('見本の仲間を3人入れる', () => addSample(3), 'small'), btn('1人足す', () => addSample(1), 'small quiet')] : null, R.seats.some((s) => s.bot) ? btn('減らす', dropSample, 'small quiet') : null)]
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
/* 見出し。予想がどう当たったかで変える。予想した人が少ない時は、大げさに言わない */
function headline(R, v, m) {
  const hits = v.by.map((g, i) => (g === v.a ? i : -1)).filter((i) => i >= 0), n = v.by.filter((g) => g !== null).length, k = hits.length, early = R.n < R.seats.length; if (!n) return ['ひとつ、道が進んだ', hits];
  if (n === 1) return [k ? 'お見通しだった！' : early ? '第一印象、ハズレ！' : 'まんまと、だまされた！', hits]; if (!k) return [early ? '第一印象、全員ハズレ！' : 'だれも、読めなかった！', hits];
  return [k === n ? (early ? `${m}さん、分かりやすすぎる！` : 'もう何年も、一緒にいる？') : k === 1 ? `${nm(hits[0])}さんだけが、見ぬいていた！` : `${k}人が、見ぬいていた！`, hits];
}
/* 答え合わせの前半。先に、みんなの予想だけを見せて、ためる */
function suspense(R, t, v) {
  const mine = R.main === A.me; return frame([txt('p', t.q, 'smallq'), txt('h2', mine ? 'あなたは、こう見られていた' : v.by.filter((g) => g !== null).length === 1 ? 'さて、予想は……' : 'みんなの予想は、こう！', 'mid'),
    el('div', { className: 'opts res' }, t.o.map((o, k) => option(o, k, { className: v.count[k] ? 'guessed' : 'dim' }, v.count[k] ? el('span', { className: 'who' }, el('span', { className: 'faces' }, v.by.map((g, i) => (g === k ? el('span', { className: 'f' }, face(i), nm(i)) : null)))) : null))),
    el('p', { className: 'drum' }, `${nm(R.main)}さんの答えは……`), btn('答えを見る', () => { sus = -1; show(); }, 'main')]);
}
function reveal() {
  const R = A.R, t = byId[R.topic], v = R.rev, a = t.o[v.a], m = nm(R.main); if (sus === R.n) return suspense(R, t, v);
  const [h, hits] = headline(R, v, m), others = R.seats.map((_, i) => i).filter((i) => i !== R.main && v.self[i] !== null), got = A.me >= 0 && v.self[A.me] !== null ? t.o[v.self[A.me]] : null, quiz = R.seats.flatMap((x) => x.asked.filter((q) => q.by === A.me)), n = v.by.filter((g) => g !== null).length;
  const sub = v.mood === 'all' && n ? '「自分なら」まで、全員同じ答え！' : v.mood === 'each' ? '「自分なら」は、見事にバラバラ！' : v.same.length === 1 && n > 1 ? `${nm(v.same[0])}さんとは、答えまで同じ` : '';
  /* 質問は1つだけ。いちばん話が広がりそうなもの */
  const talk = n > 1 && hits.length === 1 && R.n % 2 ? [face(hits[0], '', true), `見ぬいた、${nm(hits[0])}さんへ`, `どうして、${m}さんの答えが分かったんですか？`] : v.same.length && n > 1 && R.n % 3 === 2 ? [face(v.same[0], '', true), `${m}さんと、${nm(v.same[0])}さんへ`, 'この2人、意外と似ている？ ほかの共通点を、1つさがしてみて！'] : [face(R.main), hits.length || !n ? `${m}さんへ` : `${m}さん、これは読めませんでした`, a.ask];
  return frame([el('div', { className: 'mood ' + (hits.length ? 'hit' : 'new') }, txt('b', h), sub ? txt('small', sub) : null), txt('p', t.q, 'smallq'), el('div', { className: 'truth' }, img(itemUrl(a.item)), el('div', {}, txt('small', `${m}さんの答え`), txt('b', a.t))),
    talkBox('話してみよう', [talk]), 
    el('div', { className: 'opts res' }, t.o.map((o, k) => option(o, k, { className: k === v.a ? 'hit' : '' },
      k !== v.a && !v.count[k] && !others.some((i) => v.self[i] === k) ? null : el('span', { className: 'who' }, v.count[k] ? txt('small', '予想 ' + v.by.map((g, i) => (g === k ? nm(i) : '')).filter(Boolean).join('、')) : null, el('span', { className: 'faces' }, others.filter((i) => v.self[i] === k).map((i) => el('span', { className: 'f' }, face(i), nm(i)))))))),
    txt('p', '顔は、みんなの「自分なら」', 'note'), quiz.length ? txt('p', `あなたの予想は、ここまで ${quiz.length}問中${quiz.filter((q) => q.hit).length}問 的中`, 'note') : null,
    got ? el('div', { className: 'got' }, img(itemUrl(got.item)), img(shardUrl(got.k)), el('p', {}, txt('b', ITEMS[got.item].n), `と「${KAKERA[got.k].name}」かけらを手に入れた`)) : null,
    A.me === R.main || isHost() ? btn(R.n + 1 >= R.total ? '道の先へ進む' : '話せたら、次の人へ', doNext, 'main') : txt('p', `話せたら、${m}さんが次へ進みます`, 'waitline'), el('p', { id: 'pace', className: 'note' })], (i) => (i === R.main || hits.includes(i) ? 'happy' : ''));
}
/* 部屋主にだけ、止まった時の助けを出す */
export function helper() { const R = A.R, old = Date.now() - since > 45000; return isHost() ? el('div', { id: 'help', hidden: !old }, btn(R.phase === 'step' ? '待たずに進む' : R.phase === 'answer' && R.done[R.main] ? '待たずに公開する' : 'この番をとばす', dontWait, 'quiet small')) : null; }
function pace() { const R = A.R, h = $('#help'), p = $('#pace'), sec = (Date.now() - since) / 1000; if (h && sec > 45) h.hidden = false; if (p && R && R.phase === 'reveal') p.textContent = sec > PACE[R.mode](R.seats.length) ? 'いい話の途中なら、そのまま続けて大丈夫です' : ''; }

/* ───────── 小窓 ───────── */
export function panel(...k) { const p = $('#panel'); p.hidden = false; p.replaceChildren(el('div', { className: 'box', role: 'dialog', 'aria-modal': 'true' }, ...k)); p.onclick = (e) => { if (e.target === p) shut(); }; }
export const shut = () => { $('#panel').hidden = true; };
export function confirmBox(t, yes, fn) { panel(txt('p', t, 'lead'), btn(yes, () => { shut(); fn(); }, 'main'), btn('やめておく', shut, 'quiet')); }
function sliders() {
  const v = snd.setting(), on = (k, a, b) => btn(v[k] ? a : b, () => { snd.change(k, !v[k]); snd.unlock(); menu(); }, 'small'), bar1 = (k, t) => el('label', { className: 'vol' }, t, el('input', { type: 'range', min: 0, max: 100, step: 2, value: v[k], oninput: (e) => snd.change(k, +e.target.value), onchange: () => snd.play('confirm') }));
  return v.off ? [on('off', '音を出す', '')] : [on('music', 'この端末の音楽を止める', 'この端末の音楽を流す'), txt('p', '同じ場所で遊ぶ時は、1台だけ音楽を流すのがおすすめです。', 'note'), v.music ? bar1('bgm', '音楽') : null, bar1('se', '効果音'), on('off', '', 'すべての音を消す')];
}
export function menu() { panel(txt('h2', 'メニュー'), el('p', { className: 'lead' }, '部屋コード ', txt('b', A.R.code)), ...sliders(), btn('部屋を出る', () => confirmBox('部屋を出ますか？ 同じコードで戻れます。', '出る', leave)), btn('とじる', shut, 'quiet')); }

window.addEventListener('again', show);
art.load(() => { document.body.classList.remove('art'); show(); });
