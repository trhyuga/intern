/* 後半の画面。地図の断片、こわれた装置、本音の分かれ道、ため息の塔 */
import { A, isHost, doGive, doSay, doNext, redo } from './main.js';
import { el, txt, img } from './ui.js';
import { btn, face, nm, itemUrl, shardUrl, stage, bar, party, menuBtn, helper, talkBox, confirmBox } from './journey.js';
import { byId } from './data/topics.js';
import { ITEMS } from './data/items.js';
import { work, moveOf } from './score.js';
import { sight, UNIT, kitLeft } from './steps.js';
import { TALES, GOALS, VOTES, TOOLS, LANDMARKS, PARTS, TRAITS, FORKS, MOVES, KIND } from './data/quest.js';
import { foundSum } from './rules.js';
import * as art from './art.js';
import * as snd from './sound.js';
import { lookPage, mirrorPage, pairsPage, rankPage, treasureBox } from './ending.js';

const NAME = { vote: '第一印象', fork: '本音の分かれ道', tower: '番人との戦い', unite: '最後の、ひと押し', feat: 'ここまでの旅', look: 'たき火のまわりで', mirror: '冒険のふり返り', pairs: '冒険のふり返り', rank: '結果発表' };
const place = (s) => (s.t === 'tale' ? TALES[s.id].title : s.t === 'clue' ? (s.kind === 'map' ? '地図の断片' : 'こわれた装置') : s.again ? '旅の終わりに' : NAME[s.t]);
export const stepKey = () => { const s = A.R.step, m = s.t === 'mirror' ? A.R.seats[s.who] : null; return (s.out ? 'o' : '') + (s.tries || '') + (m ? `${m.feel}${m.grow}` : '') + (s.used ? 'u' + s.used.length : '') + (pick.n === A.R.n ? 'p' + (pick.v && pick.v.at ? pick.v.at : '') : ''); };
export function stepStage() { const R = A.R, s = R.step; return el('div', { className: 'bar' }, el('div', { className: 'where' }, txt('b', s ? place(s) : '星空のたき火'), s && R.n >= 0 ? el('div', { className: 'long', style: { '--v': (R.n - R.total + 1) / R.plan.length } }, el('i')) : null), el('span', { className: 'found' }, img(shardUrl('h')), 'わかりあい ', txt('b', String(foundSum(R)))), menuBtn()); }
export const keeper = (k, cls = '') => img(art.file('c_' + k), 'keeper k' + k + ' ' + cls, '塔の番人'), prop = (f, cls = '') => img(art.file(f), 'prop ' + cls);
export const page = (scene, things, kids, mood = () => '', cls = '') => [stage(scene, [bar(), ...[things].flat().filter(Boolean), party(mood)], cls), el('main', { className: 'sheet' }, kids)];
/* 進めるのは、いまの読み手。部屋主にも、ひかえめなボタンを出す */
export function onward(label) { const R = A.R; return R.main === A.me || (isHost() && R.seats[R.main].bot) ? btn(label, doNext, 'main') : el('div', { className: 'on' }, txt('p', `${nm(R.main)}さんが、次へ進みます`, 'waitline'), isHost() ? btn('代わりに進める', doNext, 'quiet small') : null); }
export const waiting = () => { const R = A.R, w = R.seats.map((_, i) => i).filter((i) => !R.done[i] && i !== A.me); return txt('p', w.length ? w.map(nm).join('さん、') + 'さんを待っています' : 'まもなく進みます', 'waitline'); };
const item = (k) => ITEMS[k].n, itemsOf = (s) => [...new Set(s.log.map((l) => byId[l.id].o[l.o].item).reverse())];
/* その人が前半で本当に選んだ答え。なければ出さない */
function quote(i) { const s = A.R.seats[i], own = s.log.filter((l) => l.main), a = own.length ? own : s.log; if (!a.length) return null; const l = a[A.R.n % a.length], t = byId[l.id]; return el('p', { className: 'quote' }, img(itemUrl(t.o[l.o].item), 'pic'), el('span', {}, txt('small', `${nm(i)}さんは、「${t.q}」に`), txt('b', `「${t.o[l.o].t.replace(/^「|」$/g, '')}」`), txt('small', 'と答えた人です'))); }
/* みんなの持ち物を並べて、先の心配をする */
function gear() { const all = A.R.seats.map((s) => itemsOf(s)[0]).filter(Boolean), some = [...new Set(all)].slice(0, 3); return some.length ? [el('div', { className: 'gather' }, all.map((k) => img(itemUrl(k)))), txt('p', `${some.map(item).join('に、')}……。これで、本当にたどり着けるのか？`, 'lead mid')] : null; }

/* 2つ続けて選ぶ時の、1つめ */
let pick = { n: null, v: 0 };
export function stepPage() {
  const s = A.R.step; if (pick.n !== A.R.n) pick = { n: null, v: 0 };
  return { tale, vote, clue, fork, tower, unite, feat, look: lookPage, mirror: mirrorPage, pairs: pairsPage, rank: rankPage }[s.t](s);
}
/* 遊ぶ前に必ず伝える、1つだけのルール */
export const rule = () => el('section', { className: 'hush' }, txt('small', 'たった1つのルール'), txt('b', '自分が何を選ぶかは、話しちゃダメ！'), txt('b', '「これを選んで」と、人に頼むのもナシ！'), txt('p', '答えが出たら、たくさん話そう。謎の手がかりだけは、声に出して伝え合ってOK。'));
export const goals = () => el('section', { className: 'goals' }, txt('h3', 'この旅の、3つの目的'), el('ol', {}, GOALS.map(([a, b]) => el('li', {}, el('div', {}, txt('b', a), txt('small', b))))));
const mission = () => el('section', { className: 'goals fight' }, txt('h3', 'チームのミッション'), txt('p', '番人の「どうせムリ」ゲージを0にして、もう一度、仕事に向き合ってもらおう！', 'big'), txt('p', 'ここまでの旅で知ったことが、3つの力になる。', 'note'), el('ol', {}, [['仲間を知る力', '仲間の動きを当てると「連携」。これまで予想を当てた人ほど強い'], ['自分を知る力', '自分らしい動きほど強い。いつもの自分を思い出そう'], ['道具の力', '番人に響く種類の道具ほど強い。1つの道具は、1回だけ']].map(([a, b]) => el('li', {}, el('div', {}, txt('b', a), txt('small', b))))));
function tale(s) {
  const R = A.R, t = TALES[s.id];
  return page(t.scene, [t.prop && prop(t.prop, t.prop[0]), t.face !== undefined && keeper(t.face)], [txt('h2', t.title), el('div', { className: 'tale' }, t.lines.map((l, i) => el('p', { style: { '--i': i }, className: l[0] === '「' ? 'say' : '' }, l))),
    s.id === 'start' ? [rule(), goals()] : null, s.id === 'meet' ? gear() : null, s.id === 'tower' ? mission() : null, s.id === 'work' ? treasureBox() : null, el('p', { className: 'reader' }, face(R.main), R.main === A.me ? 'あなたが読み手です。声に出して、読んでみてください' : `${nm(R.main)}さんの声で、聞いてみましょう`), onward(t.go)], s.id === 'work' ? () => 'happy' : undefined, s.id === 'work' ? 'work' : 'high');
}

/* ───────── 声で伝え合う謎 ───────── */
const SPOT = ['上の左', '上のまん中', '上の右', 'まん中の左', 'どまん中', 'まん中の右', '下の左', '下のまん中', '下の右'];
function clue(s) {
  const R = A.R, map = s.kind === 'map', out = s.out, mineToo = R.seats.map((_, i) => i).filter((i) => i === A.me || s.open.includes(i)), all = s.tries > 0 || out, see = sight(s, A.me), me = s.votes[A.me], votes = s.votes.filter((v) => v !== null), split = R.seats.every((x, i) => R.done[i] || !x.up) && new Set(votes).size > 1;
  const cells = s.cells.map((c, k) => { const off = s.off.includes(k), who = s.votes.map((v, i) => (v === k ? i : -1)).filter((i) => i >= 0), right = out && k === s.ans;
    const label = map ? [txt('small', SPOT[k]), txt('b', see.has(k) ? LANDMARKS[c] : '？')] : [txt('b', '部品' + PARTS[k]), ...TRAITS.map((t, f) => (see.has(f) ? txt('small', t.v[c[f]]) : null))];
    return el(out || off ? 'div' : 'button', { ...(out || off ? {} : { type: 'button', onclick: () => { snd.unlock(); snd.play('tap'); doGive({ at: k, tries: s.tries }); } }), className: 'cell' + (off ? ' off' : '') + (me === k ? ' on' : '') + (right ? ' right' : '') + (map && !see.has(k) ? ' fog' : '') }, label, el('span', { className: 'faces' }, out ? null : who.map((i) => face(i)))); });
  const board = el('div', { className: 'board ' + s.kind }, cells), stagebits = map ? prop('i_map', 'i') : prop(out ? 'x_machine1' : 'x_machine0', 'x' + (out ? ' lit' : ''));
  const log = s.used.map((d) => el('p', { className: 'act' }, face(d.by), img(itemUrl(d.item), 'pic'), el('span', {}, txt('b', nm(d.by) + 'さん'), `は、${TOOLS[d.item].t}。`, txt('b', d.fx === 'see' ? '見えなかった所が、全員に見えた！' : `ちがう所が、${d.n}つ消えた！`, 'fx'))));
  if (out) return page(map ? 'bridge' : 'ruins', stagebits, [el('div', { className: 'mood hit' }, txt('b', map ? '道が見えた！' : '装置が動きだした！'), txt('small', map ? `道は「${LANDMARKS[s.cells[s.ans]]}」へ続いていた` : `直すのは、部品${PARTS[s.ans]}だった`)), log, board, onward('先へ進む')], () => 'happy');
  const mytools = s.left > 0 ? itemsOf(R.seats[A.me]).filter((k) => !s.used.some((d) => d.by === A.me && d.item === k)).slice(0, 4) : [];
  return page(map ? 'bridge' : 'ruins', stagebits, [txt('h2', map ? '宝への道は、どこを通る？' : 'どの部品を、直せばいい？'), txt('p', R.seats.every((x, i) => i === A.me || s.open.includes(i)) ? '手がかりを全部つなぎ合わせて、答えを1つにしぼろう。' : 'あなたの手がかりは、あなたにしか見えない。声に出して、伝え合おう。', 'lead'),
    s.tries ? el('div', { className: 'hint' }, txt('b', 'そこではなかった。でも、手がかりが増えた！'), txt('small', s.tries === 1 ? (map ? '霧が晴れて、地図がぜんぶ見えるようになった' : '部品のようすが、ぜんぶ見えるようになった') : 'ちがう所が、さらに消えた')) : null,
    el('div', { className: 'clues' }, mineToo.map((i) => el('p', { className: 'clue' }, txt('small', i === A.me ? 'あなただけの手がかり' : R.seats[i].bot ? `${nm(i)}さんの手がかり` : `いまいない、${nm(i)}さんの手がかり`), txt('b', s.clues[i])))), log, board,
    mytools.length ? el('div', { className: 'tools' }, txt('b', '困ったら、拾った道具の出番！'), txt('small', 'チームで1回だけ。何が起きるかは、使ってみてのお楽しみ'), el('div', {}, mytools.map((k) => el('button', { type: 'button', onclick: () => confirmBox(`${item(k)}を、使ってみますか？`, '使ってみる', () => { snd.unlock(); doSay({ tool: k }); }) }, img(itemUrl(k)), txt('span', item(k)))))) : null,
    txt('p', split ? 'まだ分かれています。もう一度、手がかりを集めてみよう' : me === null && !all && !s.lit ? (map ? '？ の場所は、だれかの画面に見えています' : '見えていない特徴は、だれかの画面にあります') : '全員が同じ所を選ぶと、先へ進めます', 'note'), helper()]);
}

/* ───────── 選ぶ ───────── */
const choice = (k, kids, fn) => el('button', { type: 'button', className: 'opt', style: { '--i': k }, onclick: () => { snd.unlock(); snd.play('tap'); fn(k); } }, kids);
const ask = (i, a, b) => el('p', { className: 'ask' + (i === A.me ? ' self' : '') }, face(i), el('span', {}, txt('b', a), b));
const first = (v) => { pick = { n: A.R.n, v }; window.dispatchEvent(new Event('again')); };
const back = () => btn('前の答えを選び直す', () => { pick = { n: null, v: 0 }; window.dispatchEvent(new Event('again')); }, 'quiet');
const myPick = (rows, cls = '') => [el('div', { className: 'mine' + cls }, rows.map(([a, b]) => el('p', {}, txt('small', a), b))), waiting(), btn('選び直す', () => { pick = { n: null, v: 0 }; redo(); }, 'quiet'), helper()];
function fork(s) {
  const R = A.R, f = FORKS[s.q], to = s.to[A.me], head = el('div', { className: 'q fork' }, txt('small', '分かれ道'), txt('h2', f.q));
  if (s.out) {
    const count = f.o.map((_, k) => s.out.self.filter((v) => v === k).length), top = count.indexOf(Math.max(...count)), met = s.to.map((t, i) => ({ t, g: s.out.guess[i] })).filter((x) => x.g !== null && s.out.self[x.t] !== null), miss = met.find((x) => s.out.self[x.t] !== x.g), hit = met.find((x) => s.out.self[x.t] === x.g);
    return page('fork', [], [el('div', { className: 'mood each' }, txt('b', new Set(s.out.self.filter((v) => v !== null)).size === 1 ? '道が、ぴたりと重なった！' : 'それぞれの道が、景色を変えた！'), txt('small', f.o[top].out)), txt('p', f.q, 'smallq'),
      el('div', { className: 'opts res' }, f.o.map((o, k) => el('div', { className: 'opt', style: { '--i': k } }, el('span', { className: 't' }, o.t), el('span', { className: 'who' }, el('span', { className: 'faces' }, s.out.self.map((v, i) => (v === k ? el('span', { className: 'f' }, face(i), nm(i)) : null))))))),
      talkBox('話してみよう', [miss ? [face(miss.t), `${nm(miss.t)}さんは「${f.o[miss.g].t}」と予想されていました`, 'どうして、そう思われたんでしょう？ 言い分をどうぞ！'] : [face(hit ? hit.t : R.main), hit ? `${nm(hit.t)}さんは、読まれていました` : `${nm(R.main)}さんへ`, '選んだ理由を、ひとことどうぞ'] ]), onward('この道を進む')]);
  }
  if (A.my) return page('fork', [], [head, ...myPick([[`${nm(to)}さんの予想`, f.o[A.my.v.guess].t], ['自分なら', f.o[A.my.v.self].t]])]);
  const two = pick.n === R.n; return page('fork', [], [head, two ? ask(A.me, '自分なら', '、どれ？') : ask(to, nm(to) + 'さん', 'なら、どれを選びそう？'), el('div', { className: 'opts ' + (two ? 'self' : 'guess') }, f.o.map((o, k) => choice(k, el('span', { className: 't' }, o.t), (v) => (two ? doGive({ guess: pick.v, self: v }) : first(v))))), two ? back() : null, helper()]);
}
/* 番人のゲージ。was から hp へ減らして見せる */
const gauge = (hp, was = hp) => { const F = A.R.fight; return el('div', { className: 'gauge' + (hp < was ? ' hit' : ''), role: 'img', 'aria-label': `どうせムリ ゲージ、のこり${hp}、はじめは${F.max}`, style: { '--a': was / F.max, '--b': hp / F.max } }, el('p', {}, txt('b', '「どうせムリ」'), txt('span', `${hp} / ${F.max}`)), el('div', {}, el('i'))); };
const kind = (ax) => (ax ? KIND[ax] : 'ふしぎ');
const chip = (pic, text, v, good) => el('em', { className: good ? 'good' : '' }, pic, el('span', {}, text), txt('strong', String(v)));
function tower(s) {
  const R = A.R, F = R.fight, m = MOVES[s.m], to = s.to[A.me], act = F.acts[A.me], cheer = to === s.aim, floor = F.hp <= UNIT * F.crew, say = el('div', { className: 'bubble' }, txt('b', m.say), txt('small', m.look));
  if (s.out) { const o = s.out, n = o.link.filter(Boolean).length, any = o.self.some((v) => v !== null);
    return page('hall', keeper(Math.max(1, m.face), 'shake'), [gauge(F.hp, o.was), el('div', { className: 'mood ' + (n ? 'hit' : 'new') }, txt('b', o.broke ? '番人のほうが、先に折れた！' : !any ? '番人が、ひとりで考えこんでいる' : n && n === o.self.length ? '全員の連携が決まった！' : n ? `連携が、${n}つ決まった！` : 'みんなの動きが、届いた！'), txt('small', o.broke ? 'あきらめない姿に、心が動いた' : any ? `「どうせムリ」が、${o.was - F.hp}減った` : '')),
      el('ul', { className: 'moves fight' }, R.seats.map((_, i) => { const v = o.self[i], h = o.hits[i], j = s.to.indexOf(i); if (v === null) return null; return el('li', { style: { '--i': i } }, face(i), el('div', {}, txt('small', m.o[v].t), txt('b', m.o[v].out), chip(null, h.fit >= 13 ? '自分らしい動き！' : h.fit <= 8 ? 'いつもとちがう動き' : '自分の動き', h.own, h.fit >= 13), h.item ? chip(img(itemUrl(h.item)), `${item(h.item)}（${kind(h.ax)}）${h.pow >= 15 ? 'が響いた！' : ''}`, h.tool, h.pow >= 15) : null, h.read ? chip(face(s.to[i]), `${nm(s.to[i])}さんの動きを読んだ！`, h.read, true) : null, h.led ? chip(face(j), `${nm(j)}さんが読んでいた！${i === s.aim ? ' 立ち直って2倍' : ''}`, h.led, true) : null), txt('strong', String(o.dmg[i]))); })),
      n || !any ? null : txt('p', '仲間の動きを当てると、もっと減らせる。次は、仲間らしい動きを思い浮かべてみよう。', 'note'), el('div', { className: 'bubble plain' }, txt('small', '塔の番人'), txt('b', m.react)), onward(floor ? 'あと、少し！' : 'もう一度、いどむ')], () => 'happy', 'high'); }
  const top = keeper(m.face), bar1 = gauge(F.hp);
  if (A.my) return page('hall', top, [bar1, say, ...myPick([[`${nm(to)}さんの動き`, m.o[A.my.v.guess].t], ['自分の動き', m.o[A.my.v.self].t], ...(A.my.v.item ? [['使う道具', item(A.my.v.item)]] : [])])], undefined, 'high');
  const v = pick.n === R.n ? pick.v : { at: 0 }, kit = kitLeft(F, A.me), moves = (cls, fn) => el('div', { className: 'opts ' + cls }, m.o.map((o, k) => choice(k, el('span', { className: 't' }, o.t), fn)));
  if (!v.at) return page('hall', top, [bar1, say, ask(to, nm(to) + 'さん', cheer ? 'は、ため息で弱気に。どう動きそう？ 当てれば連携2倍！' : 'は、どう動きそう？'), quote(to), moves('guess', (k) => first({ at: 1, guess: k })), txt('p', act.of ? `あなたの連携の力 ${act.link}（これまでの予想 ${act.of}問中${act.hit}問）` : `あなたの連携の力 ${act.link}`, 'note'), helper()], undefined, 'high');
  if (v.at === 1) return page('hall', top, [bar1, s.aim === A.me ? el('p', { className: 'sigh' }, face(A.me), el('span', {}, 'ため息をあびて、あなたは弱気に。', txt('b', `${nm(s.to.indexOf(s.aim))}さん`), 'が動きを当ててくれれば、立ち直れる！')) : null, ask(A.me, '自分なら', '、どう動く？'), txt('p', '自分らしい動きほど、番人に強く届く。', 'note'), moves('self', (k) => (kit.length ? first({ at: 2, guess: v.guess, self: k }) : doGive({ guess: v.guess, self: k }))), back(), helper()], undefined, 'high');
  return page('hall', top, [bar1, el('div', { className: 'q' }, txt('small', 'どの道具を使う？'), txt('h2', ['いまの番人に響くのは、', ...[...m.weak].map((w) => `「${KIND[w]}」`)].join(''))), el('div', { className: 'tools kit' }, el('div', {}, kit.map((k) => el('button', { type: 'button', onclick: () => { snd.unlock(); snd.play('tap'); doGive({ guess: v.guess, self: v.self, item: k.item }); } }, img(itemUrl(k.item)), txt('span', item(k.item)), txt('small', kind(k.ax)))))), txt('p', '種類は、その道具を拾った時の、あなたの答えで決まっている。', 'note'), back(), helper()], undefined, 'high');
}

/* ───────── 人を指さす ───────── */
const tally = (a, n) => Array.from({ length: n }, (_, i) => a.filter((x) => x === i).length);
function vote(s) {
  const R = A.R, n = R.seats.length, cur = pick.n === R.n ? pick.v : [], scene = s.again ? 'end' : 'title';
  if (s.out) {
    const one = (q, k) => { const now = s.out.who.map((w) => (w ? w[k] : null)), c = tally(now, n), top = Math.max(...c), w = c.indexOf(top), total = now.filter((x) => x !== null).length, was = s.again ? tally(R.votes[k].a, n) : null, tie = c.filter((x) => x === top).length > 1, rows = c.map((v, i) => i).filter((i) => c[i] || (was && was[i])).sort((x, y) => c[y] - c[x] || x - y);
      const jump = was ? c.map((v, i) => ({ i, d: v - was[i] })).sort((x, y) => Math.abs(y.d) - Math.abs(x.d))[0] : null, head = !total ? '今回は、だれも指ささなかった' : was ? (jump.d > 0 ? `${nm(jump.i)}さん、票がのびた！` : jump.d < 0 ? `${nm(jump.i)}さん、疑いが晴れた！` : '第一印象のまま、ゆるがず！') : top === total && total > 1 ? `満場一致で、${nm(w)}さん！` : tie ? 'みごとに、票が割れた！' : `いちばん人気は、${nm(w)}さん！`;
      return { w, head, total, moved: !!jump && jump.d !== 0, box: el('section', { className: 'votes' }, txt('h3', VOTES[q]), was ? txt('b', head, 'jump') : null, el('ul', {}, rows.map((i, r) => el('li', { className: c[i] === top && top ? 'top' : '', style: { '--i': r } }, face(i, '', c[i] === top), el('div', {}, txt('b', nm(i)), el('span', { className: 'faces' }, now.map((x, j) => (x === i ? el('span', { className: 'f' }, face(j)) : null)))), el('strong', {}, was ? [txt('small', `はじめ${was[i]}票`, 'was'), '→ ' + c[i]] : String(c[i]), txt('small', '票')))))) }; };
    const all = s.qs.map(one), a = all[0]; return page(scene, [], [el('div', { className: 'mood new' }, txt('b', s.again ? (all.some((x) => x.moved) ? '旅をしたら、印象が変わった！' : '第一印象、大正解だった！') : a.head)), all.map((x) => x.box), a.total && !s.again ? talkBox('', [[face(a.w), `指さされた、${nm(a.w)}さんへ`, '言い分があれば、ひとことどうぞ！']]) : s.again ? talkBox('話してみよう', [[face(R.main), 'みんなへ', 'はじめの印象から、いちばん変わったのは、だれ？']]) : null, onward(s.again ? 'いよいよ、結果発表' : R.n === -1 ? '旅に出る' : 'もう1問だけ')], () => 'happy');
  }
  if (A.my) return page(scene, [], [txt('h2', 'せーの、の前に……'), ...myPick(s.qs.map((q, k) => [VOTES[q], nm(A.my.v.who[k]) + 'さん']), ' tall2')]);
  const k = cur.length; return page(scene, [], [s.again ? el('div', { className: 'hint' }, txt('b', 'さて、もう一度。旅のはじめと、同じ質問です'), txt('small', '一緒に旅をした、いまなら？')) : null, el('div', { className: 'q' }, txt('small', s.again ? `${k + 1} / ${s.qs.length}` : 'まだ、何も知らないからこそ'), txt('h2', VOTES[s.qs[k]])), txt('p', s.again ? 'いまの印象で、1人を指さそう。自分でもOK。' : 'なんとなくで、1人を指さそう。自分でもOK。', 'lead'),
    el('div', { className: 'people' }, R.seats.map((_, i) => el('button', { type: 'button', style: { '--i': i }, onclick: () => { snd.unlock(); snd.play('tap'); const a = [...cur, i]; if (a.length === s.qs.length) doGive({ who: a }); else first(a); } }, face(i), txt('b', nm(i)), i === A.me ? txt('small', '自分') : null))), k ? back() : null, helper()]);
}

/* ───────── 最後のひと押しと、ふり返り ───────── */
function unite(s) {
  const R = A.R, F = R.fight; if (s.out) return page('hall', [el('div', { className: 'light' }), keeper(4)], [gauge(0, UNIT * F.crew), el('div', { className: 'tale slow' }, ['カチリ。', '……。', 'コチ、コチ、コチ……。', '「……動いた」', '遠くで、町の鐘が鳴りはじめた。', '「あれ。直るの、待ってる人がいたんだ」', '名前を聞くと、番人は照れくさそうに笑った。', '「ハジメ。……俺も、一緒に行っていい？」'].map((l, i) => el('p', { style: { '--i': i }, className: l[0] === '「' ? 'say' : '' }, l))), onward('ハジメと、宝の部屋へ')], () => 'happy', 'high');
  return page('hall', keeper(3), [gauge(F.hp), el('div', { className: 'bubble' }, txt('b', '「……やっても、また止まるかもよ？」'), txt('small', '番人が、おそるおそる工具を受けとった。')), txt('p', 'ゲージは、あと少し。全員の声で、番人の背中を押そう！', 'lead'),
    A.my ? [el('div', { className: 'gather' }, 'mynth'.split('').map((k) => img(shardUrl(k)))), waiting()] : btn('もう一回、やってみよう！', () => { snd.play('confirm'); doGive({}); }, 'main'), helper()], undefined, 'high');
}
/* 宝箱の前でのふり返り。記録に残っていることだけを言う */
function feat() {
  const R = A.R, w = work(R), say = (x) => (x.best === 'read' ? `仲間の動きを${x.reads}回読んで、連携を決めた` : x.best === 'tool' && x.tools ? `番人に響く道具を、${x.tools}回見つけた` : x.best === 'led' ? `動きを${x.leds}回読んでもらい、連携が決まった` : x.best === 'own' && x.fits > 1 ? `自分らしい動きを、${x.fits}回つらぬいた` : moveOf(x) ? `「${moveOf(x).t.replace(/[「」]/g, '')}」が、番人に届いた` : '最後のひと押しで、番人の背中を押した'), tool = (i) => R.deeds.find((d) => d.by === i), fly = el('div', { className: 'burst' }, Array.from({ length: 15 }, (_, i) => { const e = img(shardUrl('mynth'[i % 5])); e.style.setProperty('--i', i); return e; }));
  return page('vault', [prop('x_chest1', 'x lit'), fly], [txt('h2', '思い出したのは、仲間の活躍'), el('ul', { className: 'fixes' }, R.seats.map((_, i) => { const x = w.find((y) => y.i === i), d = tool(i); return el('li', { style: { '--i': i } }, face(i, '', true), el('div', {}, txt('small', nm(i) + 'さん'), txt('b', x ? say(x) : '一緒に、旅をした'), d ? txt('small', `謎では、${item(d.item)}が役に立った`) : null), img(d ? itemUrl(d.item) : shardUrl('t'), 'pic')); })), el('p', { className: 'joined' }, 'そして、みんなで番人の心を動かした。'),
    el('div', { className: 'bubble plain' }, txt('small', 'ハジメ'), txt('b', '「一人でやるもんだと、思ってたんだよね」'), txt('b', '「仕事がこんなに面白いって、忘れてたわ」')), onward('たき火を囲む')], () => 'happy', 'high');
}
