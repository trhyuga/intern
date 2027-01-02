/* 後半の画面。地図の断片、こわれた装置、本音の分かれ道、ため息の塔 */
import { A, isHost, doGive, doSay, doNext, redo } from './main.js';
import { el, txt, img } from './ui.js';
import { btn, face, nm, itemUrl, shardUrl, stage, bar, party, menuBtn, helper, talkBox, confirmBox } from './journey.js';
import { byId } from './data/topics.js';
import { ITEMS } from './avatar.js';
import { feats } from './score.js';
import { TALES, VOTES, TOOLS, FAULTS, LANDMARKS, PARTS, TRAITS, FORKS, MOVES, POWERS } from './data/quest.js';
import { foundSum } from './rules.js';
import * as art from './art.js';
import * as snd from './sound.js';
import { lookPage, mirrorPage, pairsPage, rankPage, treasureBox } from './ending.js';

const NAME = { vote: '第一印象', fork: '本音の分かれ道', tower: '止まった時計', fix: 'まさかの修理', best: 'まさかの修理', unite: '最後の、ねじ', feat: 'ここまでの旅', look: 'たき火のまわりで', mirror: '冒険のふり返り', pairs: '冒険のふり返り', rank: '結果発表' };
const place = (s) => (s.t === 'tale' ? TALES[s.id].title : s.t === 'clue' ? (s.kind === 'map' ? '地図の断片' : 'こわれた装置') : s.again ? '旅の終わりに' : NAME[s.t]);
export const stepKey = () => { const s = A.R.step, m = s.t === 'mirror' ? A.R.seats[s.who] : null; return (s.out ? 'o' : '') + (s.tries || '') + (m ? `${m.feel}${m.grow}` : '') + (s.used ? 'u' + s.used.length : '') + (pick.n === A.R.n ? 'p' : ''); };
export function stepStage() { const R = A.R, s = R.step; return el('div', { className: 'bar' }, el('div', { className: 'where' }, txt('b', s ? place(s) : '星空のたき火'), s && R.n >= 0 ? el('div', { className: 'long', style: { '--v': (R.n - R.total + 1) / R.plan.length } }, el('i')) : null), el('span', { className: 'found' }, img(shardUrl('h')), 'わかりあい ', txt('b', String(foundSum(R)))), menuBtn()); }
export const keeper = (k, cls = '') => (art.ready ? img(art.file('c_' + k), 'keeper k' + k + ' ' + cls, '塔の番人') : null), prop = (f, cls = '') => (art.ready ? img(f.startsWith('i_') ? itemUrl(f.slice(2)) : art.file(f), 'prop ' + cls) : null);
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
  return { tale, vote, clue, fork, tower, fix, best, unite, feat, look: lookPage, mirror: mirrorPage, pairs: pairsPage, rank: rankPage }[s.t](s);
}
function tale(s) {
  const R = A.R, t = TALES[s.id];
  return page(t.scene, [t.prop && prop(t.prop, t.prop[0]), t.face !== undefined && keeper(t.face)], [txt('h2', t.title), el('div', { className: 'tale' }, t.lines.map((l, i) => el('p', { style: { '--i': i }, className: l[0] === '「' ? 'say' : '' }, l))),
    s.id === 'meet' ? gear() : null, s.id === 'work' ? treasureBox() : null, el('p', { className: 'reader' }, face(R.main), R.main === A.me ? 'あなたが読み手です。声に出して、読んでみてください' : `${nm(R.main)}さんの声で、聞いてみましょう`), onward(t.go)], s.id === 'work' ? () => 'happy' : undefined, s.id === 'work' ? 'work' : 'high');
}

/* ───────── 声で伝え合う謎 ───────── */
const SPOT = ['上の左', '上のまん中', '上の右', 'まん中の左', 'どまん中', 'まん中の右', '下の左', '下のまん中', '下の右'];
function clue(s) {
  const R = A.R, map = s.kind === 'map', out = s.out, mineToo = R.seats.map((_, i) => i).filter((i) => i === A.me || !R.seats[i].up || R.seats[i].bot), all = s.tries > 0 || out, see = new Set(all || s.lit ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : mineToo.flatMap((i) => s.see[i])), me = s.votes[A.me], votes = s.votes.filter((v) => v !== null), split = R.seats.every((x, i) => R.done[i] || !x.up) && new Set(votes).size > 1;
  const cells = s.cells.map((c, k) => { const off = s.off.includes(k), who = s.votes.map((v, i) => (v === k ? i : -1)).filter((i) => i >= 0), right = out && k === s.ans;
    const label = map ? [txt('small', SPOT[k]), txt('b', see.has(k) ? LANDMARKS[c] : '？')] : [txt('b', '部品' + PARTS[k]), ...TRAITS.map((t, f) => (see.has(f) ? txt('small', t.v[c[f]]) : null))];
    return el(out || off ? 'div' : 'button', { ...(out || off ? {} : { type: 'button', onclick: () => { snd.unlock(); snd.play('tap'); doGive({ at: k, tries: s.tries }); } }), className: 'cell' + (off ? ' off' : '') + (me === k ? ' on' : '') + (right ? ' right' : '') + (map && !see.has(k) ? ' fog' : '') }, label, el('span', { className: 'faces' }, out ? null : who.map((i) => face(i)))); });
  const board = el('div', { className: 'board ' + s.kind }, cells), stagebits = map ? prop('i_map', 'i') : prop(out ? 'x_machine1' : 'x_machine0', 'x' + (out ? ' lit' : ''));
  const log = s.used.map((d) => el('p', { className: 'act' }, face(d.by), img(itemUrl(d.item), 'pic'), el('span', {}, txt('b', nm(d.by) + 'さん'), `は、${TOOLS[d.item].t}。`, txt('b', d.fx === 'see' ? '見えなかった所が、全員に見えた！' : `ちがう所が、${d.n}つ消えた！`, 'fx'))));
  if (out) return page(map ? 'bridge' : 'ruins', stagebits, [el('div', { className: 'mood hit' }, txt('b', map ? '道が見えた！' : '装置が動きだした！'), txt('small', map ? `道は「${LANDMARKS[s.cells[s.ans]]}」へ続いていた` : `直すのは、部品${PARTS[s.ans]}だった`)), log, board,
    out.skip ? null : el('div', { className: 'clues small' }, txt('h3', 'これを、つなぎ合わせた'), R.seats.map((_, i) => el('p', {}, face(i), s.clues[i]))), onward('先へ進む')], () => 'happy');
  const mytools = s.left > 0 ? itemsOf(R.seats[A.me]).filter((k) => !s.used.some((d) => d.by === A.me && d.item === k)).slice(0, 4) : [];
  return page(map ? 'bridge' : 'ruins', stagebits, [txt('h2', map ? '宝への道は、どこを通る？' : 'どの部品を、直せばいい？'), txt('p', '手がかりは、一人ずつちがう。画面は見せずに、声で集めよう。', 'lead'),
    s.tries ? el('div', { className: 'hint' }, txt('b', 'そこではなかった。でも、手がかりが増えた！'), txt('small', s.tries === 1 ? (map ? '霧が晴れて、地図がぜんぶ見えるようになった' : '部品のようすが、ぜんぶ見えるようになった') : 'ちがう所が、さらに消えた')) : null,
    el('div', { className: 'clues' }, mineToo.map((i) => el('p', { className: 'clue' }, txt('small', i === A.me ? 'あなただけの手がかり' : `${nm(i)}さんの手がかり`), txt('b', s.clues[i])))), log, board,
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
function tower(s) {
  const R = A.R, m = MOVES[s.m], P = POWERS[s.set], to = s.to[A.me], say = el('div', { className: 'bubble' }, txt('b', m.say), txt('small', m.look));
  if (s.out) { const same = new Set(s.out.self.filter((v) => v !== null)).size === 1;
    return page('hall', keeper(Math.max(1, m.face), 'shake'), [el('div', { className: 'mood new' }, txt('b', same ? 'まさかの、全員おなじ作戦！' : '時計が、少しずつ動きだした！')), el('ul', { className: 'moves' }, R.seats.map((_, i) => { const v = s.out.self[i], j = s.to.indexOf(i), p = s.out.guess[j]; if (v === null) return null; return el('li', { style: { '--i': i } }, face(i), el('div', {}, txt('small', m.o[v].t), txt('b', m.o[v].out), p !== null && p !== undefined ? el('em', {}, img(itemUrl(P[p].item)), el('span', {}, `${nm(j)}さんが借りた力「${P[p].t}」`)) : null)); })), el('div', { className: 'bubble plain' }, txt('small', '塔の番人'), txt('b', m.react)), onward('次へ')], () => 'happy', 'high'); }
  if (A.my) return page('hall', keeper(m.face), [say, ...myPick([['自分の動き', m.o[A.my.v.self].t], [`${nm(to)}さんに借りる力`, P[A.my.v.guess].t]])], undefined, 'high');
  const two = pick.n === R.n; return page('hall', keeper(m.face), [two ? null : say, two ? [ask(to, nm(to) + 'さん', 'に、どんな力を借りたい？'), quote(to)] : ask(A.me, '自分なら', '、どう動く？'), el('div', { className: 'opts ' + (two ? 'self' : 'guess') }, (two ? P : m.o).map((o, k) => choice(k, [o.item ? img(itemUrl(o.item), 'pic') : null, el('span', { className: 't' }, o.t)], (v) => (two ? doGive({ self: pick.v, guess: v }) : first(v))))), two ? back() : null, helper()], undefined, 'high');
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

/* ───────── まさかの修理 ───────── */
function fix(s) {
  const R = A.R, fault = FAULTS[s.fault[A.me]];
  if (s.out) { const f = R.fix[R.main] || R.fix.find(Boolean), two = R.seats.length === 2; return page('hall', keeper(2, 'shake'), [el('div', { className: 'mood new' }, txt('b', 'え、それで直したの！？')), txt('p', '1人ずつ、「どうやって直したのか」を、堂々と説明しよう。言い張った者勝ち！', 'lead mid'),
    el('ul', { className: 'fixes' }, R.fix.map((x, i) => (x ? el('li', { style: { '--i': i } }, face(i), img(itemUrl(x.item), 'pic'), el('div', {}, txt('small', nm(i) + 'さん'), txt('b', `${FAULTS[x.fault]}を、${item(x.item)}で直した！`), el('details', {}, txt('summary', '言いわけの例を見る'), txt('p', `「${TOOLS[x.item].fix}」`)))) : null))),
    f ? el('div', { className: 'bubble plain' }, txt('small', '塔の番人'), txt('b', `「ちょっと待って。その${item(f.item)}、何なんすか」`)) : null, onward(two ? '時計を、見てみる' : '全員の説明を、聞き終えた')], () => 'happy', 'high'); }
  if (A.my) return page('hall', keeper(2), [txt('h2', '修理の準備、よし！'), ...myPick([[`${fault}を直す道具`, item(A.my.v.item)]])], undefined, 'high');
  return page('hall', keeper(2), [el('div', { className: 'q' }, txt('small', 'あなたの担当'), txt('h2', fault)), txt('p', 'どの道具で直す？ 直し方は、あとでみんなに説明してもらいます。', 'lead'), el('div', { className: 'opts self' }, s.bag[A.me].map((k, j) => choice(j, [img(itemUrl(k), 'pic'), el('span', { className: 't' }, item(k))], () => doGive({ item: k })))), helper()], undefined, 'high');
}
const combo = (list) => { const a = [...new Set(list.map((i) => item(A.R.fix[i].item)))]; return list.length > 2 ? 'みんなの、合わせ技！' : a.length ? ['決め手は、', ...a.map((t, k) => txt('span', t + (k < a.length - 1 ? 'と' : '！'), 'nb'))] : '時計が、直っていく！'; };
function best(s) {
  const R = A.R, row = (i) => [img(itemUrl(R.fix[i].item), 'pic'), el('span', { className: 't' }, txt('small', `${nm(i)}さん　${FAULTS[R.fix[i].fault]}を、`), txt('b', `${item(R.fix[i].item)}で直した`))], who = R.fix.map((x, i) => (x ? i : -1)).filter((i) => i >= 0);
  if (s.out) return page('hall', keeper(2, 'shake'), [el('div', { className: 'mood hit' }, el('b', {}, combo(R.best)), txt('small', '止まっていた時計が、あと少しで動く')), el('div', { className: 'heroes' }, R.best.slice(0, 6).map((i) => el('div', {}, img(itemUrl(R.fix[i].item)), txt('b', nm(i) + 'さん')))), el('div', { className: 'opts res' }, who.map((i, k) => el('div', { className: 'opt' + (R.best.includes(i) ? ' hit' : ''), style: { '--i': k } }, row(i), el('span', { className: 'who' }, el('span', { className: 'faces' }, s.out.who.map((v, j) => (v === i ? el('span', { className: 'f' }, face(j), nm(j)) : null))))))), el('div', { className: 'bubble plain' }, txt('small', '塔の番人'), txt('b', '「……いや、直っちゃったけどさ」')), onward('残りは、あと1か所')], () => 'happy', 'high');
  if (A.my) return page('hall', keeper(2), [txt('h2', '投票、おわり！'), ...myPick([['いちばん好きな直し方', `${nm(A.my.v.who)}さんの、${item(R.fix[A.my.v.who].item)}`]])], undefined, 'high');
  return page('hall', keeper(2), [txt('h2', 'いちばん好きな直し方は？'), txt('p', '選ばれた道具が、時計を動かす決め手になる。自分には入れられません。', 'lead'), el('div', { className: 'opts self' }, who.filter((i) => i !== A.me).map((i, k) => el('button', { type: 'button', className: 'opt', style: { '--i': k }, onclick: () => { snd.unlock(); snd.play('tap'); doGive({ who: i }); } }, row(i)))), helper()], undefined, 'high');
}
function unite(s) {
  const R = A.R; if (s.out) return page('hall', [el('div', { className: 'light' }), keeper(4)], [el('div', { className: 'tale slow' }, ['カチリ。', '……。', 'コチ、コチ、コチ……。', '「……動いた」', '遠くで、町の鐘が鳴りはじめた。', '「あれ。直るの、待ってる人がいたんだ」', '名前を聞くと、番人は照れくさそうに笑った。', '「ハジメ。……俺も、一緒に行っていい？」'].map((l, i) => el('p', { style: { '--i': i }, className: l[0] === '「' ? 'say' : '' }, l))), onward('ハジメと、宝の部屋へ')], () => 'happy', 'high');
  return page('hall', keeper(3), [el('div', { className: 'bubble' }, txt('b', '「……もう一回、やってみない？」'), txt('small', '番人が、おそるおそる工具を受けとった。')), R.best.length ? txt('p', `${R.best.slice(0, 2).map((i) => nm(i) + 'さんの' + item(R.fix[i].item)).join('と、')}のおかげで、ここまで来た。最後のねじは、番人の手で。`, 'lead') : null,
    A.my ? [el('div', { className: 'gather' }, 'mynth'.split('').map((k) => img(shardUrl(k)))), waiting()] : btn('もう一回、やってみよう！', () => { snd.play('confirm'); doGive({}); }, 'main'), helper()], undefined, 'high');
}
/* 宝箱の前でのふり返り。記録に残っていることだけを言う */
function feat() {
  const R = A.R, say = (f) => (f.k === 'best' ? `${FAULTS[f.fault]}を、${item(f.item)}で直して、決め手になった` : f.k === 'fix' ? `${FAULTS[f.fault]}を、${item(f.item)}で直した` : f.k === 'tool' ? `${f.kind === 'map' ? '地図の謎' : 'こわれた装置'}で、${item(f.item)}が役に立った` : '一緒に、旅をした'), fly = el('div', { className: 'burst' }, Array.from({ length: 15 }, (_, i) => { const e = img(shardUrl('mynth'[i % 5])); e.style.setProperty('--i', i); return e; }));
  return page('vault', [prop('x_chest1', 'x lit'), fly], [txt('h2', 'みんなの道具が、光りだした'), el('ul', { className: 'fixes' }, feats(R).map((f, i) => el('li', { style: { '--i': i } }, face(i, '', true), img(f.item ? itemUrl(f.item) : shardUrl('t'), 'pic'), el('div', {}, txt('small', nm(i) + 'さん'), txt('b', say(f)))))), el('p', { className: 'joined' }, 'そして、みんなで時計を動かした。'),
    el('div', { className: 'bubble plain' }, txt('small', 'ハジメ'), txt('b', '「あの時計を直すの、俺の仕事だったんだけどさ」'), txt('b', '「仕事がこんなに面白いって、忘れてたわ」')), onward('たき火を囲む')], () => 'happy', 'high');
}
