/* 後半の画面。地図の断片、こわれた装置、本音の分かれ道、ため息の塔 */
import { A, isHost, doGive, doNext, redo } from './main.js';
import { el, txt, img } from './ui.js';
import { btn, face, nm, itemUrl, shardUrl, stage, bar, party, menuBtn, helper, talkBox } from './journey.js';
import { byId } from './data/topics.js';
import { TALES, ACTS, LANDMARKS, PARTS, TRAITS, FORKS, MOVES, LAST, POWERS } from './data/quest.js';
import { foundSum } from './rules.js';
import * as art from './art.js';
import * as snd from './sound.js';
import { lookPage, mirrorPage, pairsPage, rankPage, treasureBox } from './ending.js';

const NAME = { tale: '', clue: '', fork: '本音の分かれ道', tower: 'ため息の塔', unite: 'ため息の塔', look: 'たき火のまわりで', mirror: '冒険のふり返り', pairs: '冒険のふり返り', rank: '結果発表' };
const place = (s) => (s.t === 'tale' ? TALES[s.id].title : s.t === 'clue' ? (s.kind === 'map' ? '地図の断片' : 'こわれた装置') : NAME[s.t]);
export const stepKey = () => { const s = A.R.step, m = s.t === 'mirror' ? A.R.seats[s.who] : null; return (s.out ? 'o' : '') + (s.tries || '') + (m ? `${m.feel}${m.grow}` : '') + (pick.n === A.R.n ? 'p' : ''); };
export function stepStage() { const R = A.R, s = R.step; return el('div', { className: 'bar' }, el('div', { className: 'where' }, txt('b', s ? place(s) : '星空のたき火'), s ? el('div', { className: 'long', style: { '--v': (R.n - R.total + 1) / R.plan.length } }, el('i')) : null), el('span', { className: 'found' }, img(shardUrl('h')), 'わかりあい ', txt('b', String(foundSum(R)))), menuBtn()); }
const keeper = (k, cls = '') => (art.ready ? img(art.file('c_' + k), 'keeper k' + k + ' ' + cls, '塔の番人') : null), prop = (f, cls = '') => (art.ready ? img(f.startsWith('i_') ? itemUrl(f.slice(2)) : art.file(f), 'prop ' + cls) : null);
export const page = (scene, things, kids, mood = () => '', cls = '') => [stage(scene, [bar(), ...[things].flat().filter(Boolean), party(mood)], cls), el('main', { className: 'sheet' }, kids)];
/* 進めるのは、いまの読み手。部屋主にも、ひかえめなボタンを出す */
export function onward(label) { const R = A.R; return R.main === A.me || (isHost() && R.seats[R.main].bot) ? btn(label, doNext, 'main') : el('div', { className: 'on' }, txt('p', `${nm(R.main)}さんが、次へ進みます`, 'waitline'), isHost() ? btn('代わりに進める', doNext, 'quiet small') : null); }
export const waiting = () => { const R = A.R, w = R.seats.map((_, i) => i).filter((i) => !R.done[i] && i !== A.me); return txt('p', w.length ? w.map(nm).join('さん、') + 'さんを待っています' : 'まもなく進みます', 'waitline'); };
/* 旅人の装備が活きる、見せ場のひとこと */
function act(shift) { const R = A.R, n = R.seats.length, i = (R.n + shift) % n, own = R.seats[i].log.map((l) => byId[l.id].o[l.o].item); if (!own.length) return null; const it = own[(R.n * 3 + i) % own.length]; return el('p', { className: 'act' }, face(i), img(itemUrl(it), 'pic'), el('span', {}, txt('b', nm(i) + 'さん'), `は、${ACTS[it]}！`)); }

/* 2つ続けて選ぶ時の、1つめ */
let pick = { n: -1, v: 0 };
export function stepPage() {
  const s = A.R.step; if (pick.n !== A.R.n) pick = { n: -1, v: 0 };
  return { tale, clue, fork, tower, unite, look: lookPage, mirror: mirrorPage, pairs: pairsPage, rank: rankPage }[s.t](s);
}
function tale(s) {
  const R = A.R, t = TALES[s.id], flying = t.burst ? el('div', { className: 'burst' }, Array.from({ length: 15 }, (_, i) => img(shardUrl('mynth'[i % 5]), '', '')).map((e, i) => { e.style.setProperty('--i', i); return e; })) : null;
  return page(t.scene, [t.prop && prop(t.prop, t.prop[0]), t.face !== undefined && keeper(t.face), flying], [txt('h2', t.title), el('div', { className: 'tale' }, t.lines.map((l, i) => el('p', { style: { '--i': i }, className: l[0] === '「' ? 'say' : '' }, l))),
    s.id === 'work' ? treasureBox() : null, el('p', { className: 'reader' }, face(R.main), R.main === A.me ? 'あなたが読み手です。声に出して、読んでみてください' : `${nm(R.main)}さんの声で、聞いてみましょう`), onward(t.go)], s.id === 'work' || s.id === 'shards' ? () => 'happy' : undefined, s.id === 'work' ? 'work' : 'high');
}

/* ───────── 声で伝え合う謎 ───────── */
const SPOT = ['上の左', '上のまん中', '上の右', 'まん中の左', 'どまん中', 'まん中の右', '下の左', '下のまん中', '下の右'];
function clue(s) {
  const R = A.R, map = s.kind === 'map', out = s.out, mineToo = R.seats.map((_, i) => i).filter((i) => i === A.me || !R.seats[i].up || R.seats[i].bot), all = s.tries > 0 || out, see = new Set(all ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : mineToo.flatMap((i) => s.see[i])), me = s.votes[A.me], votes = s.votes.filter((v) => v !== null), split = R.seats.every((x, i) => R.done[i] || !x.up) && new Set(votes).size > 1;
  const cells = s.cells.map((c, k) => { const off = s.off.includes(k), who = s.votes.map((v, i) => (v === k ? i : -1)).filter((i) => i >= 0), right = out && k === s.ans;
    const label = map ? [txt('small', SPOT[k]), txt('b', see.has(k) ? LANDMARKS[c] : '？')] : [txt('b', '部品' + PARTS[k]), ...TRAITS.map((t, f) => (see.has(f) ? txt('small', t.v[c[f]]) : null))];
    return el(out || off ? 'div' : 'button', { ...(out || off ? {} : { type: 'button', onclick: () => { snd.unlock(); snd.play('tap'); doGive({ at: k, tries: s.tries }); } }), className: 'cell' + (off ? ' off' : '') + (me === k ? ' on' : '') + (right ? ' right' : '') + (map && !see.has(k) ? ' fog' : '') }, label, el('span', { className: 'faces' }, out ? null : who.map((i) => face(i)))); });
  const board = el('div', { className: 'board ' + s.kind }, cells), stagebits = map ? prop('i_map', 'i') : prop(out ? 'x_machine1' : 'x_machine0', 'x' + (out ? ' lit' : ''));
  if (out) return page(map ? 'bridge' : 'ruins', stagebits, [el('div', { className: 'mood hit' }, txt('b', map ? '道が見えた！' : '装置が動きだした！'), txt('small', map ? `道は「${LANDMARKS[s.cells[s.ans]]}」へ続いていた` : `直すのは、部品${PARTS[s.ans]}だった`)), act(0), act(1), board, txt('p', 'どの手がかりが、決め手になりましたか？', 'lead'), onward('先へ進む')], () => 'happy');
  return page(map ? 'bridge' : 'ruins', stagebits, [txt('h2', map ? '宝への道は、どこを通る？' : 'どの部品を、直せばいい？'), txt('p', '手がかりは、一人ずつちがいます。見せずに、声で伝え合おう。', 'lead'),
    s.tries ? el('div', { className: 'hint' }, txt('b', 'そこではなかった。でも、手がかりが増えた！'), txt('small', s.tries === 1 ? (map ? '霧が晴れて、地図がぜんぶ見えるようになった' : '部品のようすが、ぜんぶ見えるようになった') : 'ちがう所が、さらに消えた')) : null,
    el('div', { className: 'clues' }, mineToo.map((i) => el('p', { className: 'clue' }, txt('small', i === A.me ? 'あなただけの手がかり' : `${nm(i)}さんの手がかり`), txt('b', s.clues[i])))), board,
    txt('p', split ? 'まだ分かれています。もう一度、手がかりを集めてみよう' : me === null && !s.tries ? (map ? '？ の場所は、だれかの画面に見えています' : '見えていない特徴は、だれかの画面にあります') : '全員が同じ所を選ぶと、先へ進めます', 'note'), helper()]);
}

/* ───────── 選ぶ ───────── */
const choice = (k, kids, fn) => el('button', { type: 'button', className: 'opt', style: { '--i': k }, onclick: () => { snd.unlock(); snd.play('tap'); fn(k); } }, kids);
const ask = (i, a, b) => el('p', { className: 'ask' + (i === A.me ? ' self' : '') }, face(i), el('span', {}, txt('b', a), b));
const first = (v) => { pick = { n: A.R.n, v }; window.dispatchEvent(new Event('again')); };
const back = () => btn('前の答えを選び直す', () => { pick = { n: -1, v: 0 }; window.dispatchEvent(new Event('again')); }, 'quiet');
const myPick = (rows) => [el('div', { className: 'mine' }, rows.map(([a, b]) => el('p', {}, txt('small', a), b))), waiting(), btn('選び直す', () => { pick = { n: -1, v: 0 }; redo(); }, 'quiet'), helper()];
function fork(s) {
  const R = A.R, f = FORKS[s.q], to = s.to[A.me], head = el('div', { className: 'q fork' }, txt('small', '分かれ道'), txt('h2', f.q));
  if (s.out) {
    const count = f.o.map((_, k) => s.out.self.filter((v) => v === k).length), top = count.indexOf(Math.max(...count)), met = s.to.map((t, i) => ({ t, g: s.out.guess[i] })).filter((x) => x.g !== null && s.out.self[x.t] !== null), miss = met.find((x) => s.out.self[x.t] !== x.g), hit = met.find((x) => s.out.self[x.t] === x.g);
    return page('fork', [], [el('div', { className: 'mood each' }, txt('b', new Set(s.out.self.filter((v) => v !== null)).size === 1 ? '道が、ぴたりと重なった！' : 'それぞれの道が、景色を変えた！'), txt('small', f.o[top].out)), txt('p', f.q, 'smallq'),
      el('div', { className: 'opts res' }, f.o.map((o, k) => el('div', { className: 'opt', style: { '--i': k } }, el('span', { className: 't' }, o.t), el('span', { className: 'who' }, el('span', { className: 'faces' }, s.out.self.map((v, i) => (v === k ? el('span', { className: 'f' }, face(i), nm(i)) : null))))))),
      talkBox('話してみよう', [[face(R.main), `${nm(R.main)}さんへ`, '選んだ理由を、ひとこと聞かせてください'], miss && [face(miss.t), `${nm(miss.t)}さんは「${f.o[miss.g].t}」と予想されていました`, '意外でしたか？ それとも、分かる気がしますか？'], !miss && hit && [face(hit.t), `${nm(hit.t)}さんへの予想は、ぴったりでした`, 'どんなところから、そう思ったのでしょう？']], '話せる分だけで大丈夫。'), onward('この道を進む')]);
  }
  if (A.my) return page('fork', [], [head, ...myPick([[`${nm(to)}さんの予想`, f.o[A.my.v.guess].t], ['自分なら', f.o[A.my.v.self].t]])]);
  const two = pick.n === R.n; return page('fork', [], [head, two ? ask(A.me, '自分なら', '、どれ？') : ask(to, nm(to) + 'さん', 'なら、どれを選びそう？'), el('div', { className: 'opts ' + (two ? 'self' : 'guess') }, f.o.map((o, k) => choice(k, el('span', { className: 't' }, o.t), (v) => (two ? doGive({ guess: pick.v, self: v }) : first(v))))), two ? back() : null, helper()]);
}
const REACT = ['「え……そういうの、アリなんすか」', '「いや、ちょっと……すごくないっすか」', '「……べつに、感心とかしてないんで」', '「その発想は、なかったわ……」'];
function tower(s) {
  const R = A.R, m = MOVES[s.m], P = POWERS[s.set], to = s.to[A.me], first1 = R.plan.find((x) => x.t === 'tower').m === s.m, say = el('div', { className: 'bubble' }, txt('b', m.say), txt('small', m.look));
  if (s.out) { const same = new Set(s.out.self.filter((v) => v !== null)).size === 1;
    return page('hall', keeper(2, 'shake'), [el('div', { className: 'mood new' }, txt('b', same ? '心をひとつに、共同技！' : '力を合わせて、組み合わせ技！')), el('ul', { className: 'moves' }, R.seats.map((_, i) => { const v = s.out.self[i], j = s.to.indexOf(i), p = s.out.guess[j]; if (v === null) return null; return el('li', { style: { '--i': i } }, face(i), el('div', {}, txt('small', m.o[v].t), txt('b', m.o[v].out), p !== null && p !== undefined ? el('em', {}, img(itemUrl(P[p].item)), el('span', {}, `${nm(j)}さんが借りた力「${P[p].t}」`)) : null)); })), act(0), el('div', { className: 'bubble plain' }, txt('small', '塔の番人'), txt('b', REACT[s.m % 4])), talkBox('話してみよう', [[face(R.main), `${nm(R.main)}さんへ`, '借りたいと言われた力、自分ではどう思いますか？']]), onward('次へ')], () => 'happy', 'high'); }
  if (A.my) return page('hall', keeper(first1 ? 0 : 1), [say, ...myPick([['自分の技', m.o[A.my.v.self].t], [`${nm(to)}さんに借りる力`, P[A.my.v.guess].t]])], undefined, 'high');
  const two = pick.n === R.n; return page('hall', keeper(first1 ? 0 : 1), [say, two ? ask(to, nm(to) + 'さん', 'に、どんな力を借りたい？') : ask(A.me, '自分なら', '、どう動く？'), el('div', { className: 'opts ' + (two ? 'self' : 'guess') }, (two ? P : m.o).map((o, k) => choice(k, [o.item ? img(itemUrl(o.item), 'pic') : null, el('span', { className: 't' }, o.t)], (v) => (two ? doGive({ self: pick.v, guess: v }) : first(v))))), two ? back() : txt('p', 'どれも、正解です', 'note'), helper()], undefined, 'high');
}
function unite(s) {
  if (s.out) return page('hall', [el('div', { className: 'light' }), keeper(2)], [el('div', { className: 'mood new' }, txt('b', '全員のかけらが、ひとつの光になった！')), el('div', { className: 'tale' }, ['光が、塔のすみずみまで広がっていく。', '番人は、まぶしそうに目を細めた。', '「……なんだよ。めちゃくちゃ、楽しそうじゃん」'].map((l, i) => el('p', { style: { '--i': i }, className: l[0] === '「' ? 'say' : '' }, l))), onward('番人のそばへ')], () => 'happy', 'high');
  return page('hall', keeper(1), [el('div', { className: 'bubble' }, txt('b', LAST.say), txt('small', LAST.look)), A.my ? [el('div', { className: 'gather' }, 'mynth'.split('').map((k) => img(shardUrl(k)))), waiting()] : [txt('p', '集めてきたかけらが、袋の中で光っている。全員の力を、ここで合わせよう。', 'lead'), btn('かけらを、合わせる', () => { snd.play('confirm'); doGive({}); }, 'main')], helper()], undefined, 'high');
}
