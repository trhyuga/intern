/* 宝物、いまの見立て、2つの冒険スタイル、人生の樹、たき火、冒険者の記録 */
import { A, isHost, doGive, doSay, doNext, again, leave } from './main.js';
import { el, txt, img, toast, phrases } from './ui.js';
import { btn, face, nm, itemUrl, shardUrl, sceneUrl, body, panel, shut, confirmBox, helper, talkBox, bar } from './journey.js';
import { page, onward, waiting, keeper } from './quest.js';
import { ITEMS } from './data/items.js';
import { VOTES } from './data/quest.js';
import { byId, CHAPTERS, KAKERA } from './data/topics.js';
import { AXES, BRANCH } from './data/types.js';
import { CARDS } from './data/cards.js';
import { selfStyle, portrait, shift, tree, treasures, pole } from './types.js';
import { eye, known, gap, peerAvg, ranking, team, between2, prizes, work } from './score.js';
import { TRAITS6, EYE, GAP, GAPS, TEAM } from './data/portrait.js';
import * as art from './art.js';
import * as snd from './sound.js';
const card = (id) => CARDS.find((c) => c.id === id), crest = (t, cls = '') => el('span', { className: 'crest ' + cls }, img(itemUrl(t.item)));
const redraw = () => window.dispatchEvent(new Event('again'));

export function treasureBox() { const R = A.R, all = treasures(R.seats), me = all[A.me], staff = R.seats[A.me].role !== 'student'; return el('section', { className: 'mytreasure' }, img(art.file('w_' + me.k), 'scene'), el('div', {}, txt('small', staff ? 'あなたが、いま歩いている冒険の宝物' : 'あなたの、これから始まる冒険の宝物'), txt('b', me.t)), el('ul', {}, all.map((t, i) => (i === A.me ? null : el('li', {}, face(i), el('span', {}, txt('small', nm(i) + 'さんの宝物'), t.t)))))); }

/* ───────── 採点（6項目×5段階）と、言葉カード ───────── */
let q = { n: -1 };
const blank = (n = 6) => Array(n).fill(null);
export function lookPage(s) {
  const R = A.R, me = A.me, ask = s.ask[me], gifts = s.gift[me], total = 1 + ask.length + gifts.length; if (q.n !== R.n) q = { n: R.n, rate: [], cur: blank(), gift: [] };
  if (A.my || R.done[me]) return page('end', [], [txt('h2', '選び終わり！'), txt('p', '答え合わせは、全員がそろってから。', 'lead'), el('div', { className: 'gather' }, 'mynth'.split('').map((k) => img(shardUrl(k)))), waiting(), helper()]);
  const at = q.rate.length + q.gift.length, turn = () => { redraw(); const e = document.querySelector('.sheet'); if (e) e.scrollTop = 0; }, next = () => { if (at + 1 === total) doGive({ self: q.rate[0], peer: q.rate.slice(1), gift: q.gift }); else turn(); };
  const head = el('div', { className: 'count' }, el('i', { style: { width: at / total * 100 + '%' } }), txt('small', `${at + 1} / ${total}`)), undo = at ? btn('ひとつ戻る', () => { if (q.gift.length) q.gift.pop(); else { q.cur = q.rate.pop(); } turn(); }, 'quiet') : null;
  if (q.rate.length < 1 + ask.length) {
    const who = q.rate.length ? ask[q.rate.length - 1] : me, own = who === me, rows = own ? [0, 1, 2, 3, 4, 5] : s.part[me][q.rate.length - 1], left = q.cur.filter((v) => v === null).length;
    return page('end', [], [head, el('p', { className: 'ask' + (own ? ' self' : '') }, face(who), el('span', {}, own ? [txt('b', '自分'), 'は、どのくらい？'] : ['あなたから見た、', txt('b', nm(who) + 'さん'), 'は？'])),
      own ? null : txt('p', 'この旅で見た、そのままの印象で。', 'note'), el('div', { className: 'rates' }, rows.map((x, k) => [TRAITS6[x], k]).map(([t, k]) => el('div', { className: 'rate', role: 'group', 'aria-label': t.name }, txt('b', t.name), el('div', { className: 'dots5' }, [1, 2, 3, 4, 5].map((v) => el('button', { type: 'button', className: 'd' + v + (q.cur[k] === v ? ' on' : ''), 'aria-pressed': String(q.cur[k] === v), 'aria-label': `${t.name} ${v}`, onclick: () => { snd.unlock(); snd.play('tap'); q.cur[k] = v; redraw(); } }, String(v)))), txt('small', t.lo), txt('small', t.hi, 'hi')))),
      btn(left ? `あと${left}つ、えらぶ` : own ? 'これが自分' : 'こう見えた', () => { if (left) return toast('ぜんぶ、えらんでください'); q.rate.push(q.cur); q.cur = blank(q.rate.length <= ask.length ? s.part[me][q.rate.length - 1].length : 6); next(); }, 'main' + (left ? ' off' : '')), undo, helper()]);
  }
  const g = q.gift.length, to = gifts[g], deck = s.deck[me].slice(g * 6, g * 6 + 6); return page('end', [], [head, el('p', { className: 'ask' }, face(to), el('span', {}, txt('b', nm(to) + 'さん'), 'へ、言葉を1枚贈ろう')), el('div', { className: 'deck' }, deck.map((c, k) => el('button', { type: 'button', className: 'word', style: { '--i': k }, onclick: () => { snd.unlock(); snd.play('gift'); q.gift.push(c); next(); } }, img(itemUrl(card(c).item)), txt('b', card(c).name), txt('small', card(c).t)))), undo, helper()]);
}

/* ───────── 人物像 ───────── */
const SAY = ['わかる！', 'そう出たか！', 'ちがう！'], one1 = (v) => (v === null ? '–' : Number.isInteger(v) ? String(v) : v.toFixed(1));
function styleCard(title, st, cls) { return el('div', { className: 'style ' + cls }, txt('small', title), crest(st.type), txt('b', st.type.name)); }
function radar(s) { const c = el('canvas', { width: 800, height: 690, role: 'img', 'aria-label': '自分と、仲間から見た姿。' + TRAITS6.map((t, k) => `${t.name} 自分${s.rate ? s.rate[k] : 'なし'} 仲間${peerAvg(s) ? one1(peerAvg(s)[k]) : 'なし'}`).join('、') }); drawRadar(c.getContext('2d'), 400, 345, 205, s); return c; }
export function mirrorPage(s) {
  const R = A.R, w = s.who, me = R.seats[w], mine = w === A.me, p = portrait(me), g = gap(me), name = nm(w), mv = shift(me), others = R.seats.map((_, i) => i).filter((i) => i !== w && R.seats[i].up), no = others.find((i) => s.say[i] === 2), asker = no ?? others[R.n % Math.max(1, others.length)], my = mine ? me.feel : s.say[A.me], far = g && Math.abs(g.top.d) >= .5;
  const voice = R.seats.map((_, i) => (i === w ? me.feel : s.say[i])), treeBox = () => el('div', { className: 'treebox' }, txt('h3', mine ? 'あなたの、人生の樹' : `${name}さんの、人生の樹`), txt('p', '花は、語った経験から見つけた力。つぼみは、「もしも」から見つけた力。', 'note'), treeCanvas(w));
  return page('end', [], [el('h2', { className: 'whohead' }, face(w), mine ? 'あなたは、こんな人' : `${name}さんは、こんな人`),
    el('div', { className: 'who1' }, crest(p.a.type), el('div', {}, txt('small', p.a.type.name), txt('b', p.one))),
    el('div', { className: 'radar' }, el('p', { className: 'legend' }, txt('span', '自分では', 'me'), txt('span', '仲間から見ると（平均）', 'peer')), radar(me)),
    g ? el('div', { className: 'gapbox' }, el('div', { className: 'num' }, txt('small', 'ズレ度'), txt('b', String(g.v))), el('p', {}, txt('b', GAP(g.v)), far ? txt('small', `いちばんズレたのは「${TRAITS6[g.top.k].name}」　自分 ${g.top.me} → 仲間 ${one1(g.top.peer)}`) : null)) : null,
    el('div', { className: 'aru' }, txt('h3', `${name}さん、あるある`), el('ul', {}, p.lines.map((l) => txt('li', l)))),
    p.but ? el('div', { className: 'note2 but' }, txt('small', '意外と'), txt('b', p.but)) : null,
    p.eyes ? el('div', { className: 'note2 eyes' }, txt('small', `仲間の目には「${p.b.type.name}」`), txt('b', p.eyes)) : null,
    el('div', { className: 'note2 how' }, txt('small', `${name}さんの、取扱説明書`), txt('b', p.how)),
    p.proof ? el('p', { className: 'proof' }, `証拠：${p.proof.real ? '' : 'もしもの話で、'}「${p.proof.q}」に「${p.proof.t}」と答えた人です。`) : null,
    mv ? el('p', { className: 'shift' }, `旅の中で、印象がひっくり返りました。はじめは「${mv.from.t}」人。いまは「${mv.to.t}」人に見えています。`) : null,
    el('div', { className: 'feel say' }, txt('b', mine ? 'この結果、どう？' : `${name}さんの結果、どう思う？`), el('div', {}, SAY.map((t, k) => { const who = voice.map((v, i) => (v === k ? i : -1)).filter((i) => i >= 0); return el('div', {}, my === null && A.me >= 0 ? btn(t, () => doSay(mine ? { feel: k } : { say: k }), my === k ? 'on' : '') : txt('span', t, 'said' + (my === k ? ' on' : '')), el('span', { className: 'faces' }, who.map((i) => face(i)))); }))),
    me.cards.length ? el('div', { className: 'gifts' }, txt('h3', '仲間からの贈り物'), el('div', { className: 'deck' }, me.cards.map((g, k) => el('div', { className: 'word', style: { '--i': k } }, img(itemUrl(card(g.c).item)), txt('b', card(g.c).name), txt('small', card(g.c).t), txt('em', nm(g.by) + 'さんより'))))) : null,
    me.grow === null ? treeBox() : null,
    me.feel === null ? (mine ? null : txt('p', `${name}さんが、結果を見ています`, 'waitline'))
      : [talkBox('話してみよう', [no !== undefined ? [face(no), `「ちがう！」を押した、${nm(no)}さんへ`, `本当の${name}さんは、どんな人ですか？`] : me.feel === 2 ? [face(w, '', true), `${name}さんへ`, 'では、本当の自分を、ひとことで言うと？'] : far && Math.abs(g.top.d) >= 1 ? [img(shardUrl('h'), 'face'), `「${TRAITS6[g.top.k].name}」、自分${g.top.me}・仲間${one1(g.top.peer)}`, '仲間の人へ。どの場面で、そう見えましたか？'] : others.length ? [face(asker), `${nm(asker)}さんへ`, `${name}さんの「あるある」を、ひとつ足すなら？`] : null]),
        me.grow === null ? (mine ? el('div', { className: 'feel' }, txt('b', 'これから、いちばん育てたい力は？'), el('div', { className: 'grow' }, 'mynth'.split('').map((k) => el('button', { type: 'button', onclick: () => { snd.unlock(); doSay({ grow: k }); } }, img(shardUrl(k)), txt('b', BRANCH[k]))))) : txt('p', `話せたら、${name}さんが「育てたい力」を選びます`, 'waitline'))
          : [el('p', { className: 'act bloom' }, img(art.file(`f_${me.grow}1`), 'pic'), el('span', {}, `${name}さんの樹に、「`, txt('b', BRANCH[me.grow]), '」の新しい花が咲いた！')), treeBox(), onward('次へ')]], me.grow === null && isHost() ? helper() : null], (i) => (i === w && me.feel !== null ? 'happy' : ''));
}

/* ───────── 結果発表 ───────── */
const RANK = { eye: ['見る目ランキング', '仲間のことを、どれだけ見ぬいていたか', EYE], gap: ['ズレ度ランキング', '自分が思う自分と、仲間から見た姿の差', GAPS] };
const awards = () => prizes(A.R, (k) => ITEMS[k].n), why = (w) => (typeof w === 'string' ? txt('p', w) : el('p', {}, `「${VOTES[w.q]}」　はじめ${w.a}票 → いま${w.b}票`));
const how = () => panel(txt('h2', '点数の決め方'), el('dl', { className: 'rule' }, [['貢献度（％）', '番人の「どうせムリ」を減らした力の合計を100%として、1人ずつの分け前を出します。3つの力の合計です。'], ['自分を知る力', '前半で答えてきた自分に合う動きほど強く、1回に6〜16。'], ['道具の力', '番人に響く種類なら15、響かなければ7、正反対なら3。種類は、拾った時の答えで決まります。'], ['仲間を知る力', '仲間の動きを当てると連携。戦う前までの予想の正解率が半分以上なら20、4分の1以上なら16、それより下は10。読んだ人と、読まれた人に半分ずつ入ります。'], ['見る目（100点）', '予想クイズの正解率で50点、印象の近さで50点。クイズは「主役ならどれ？」と、分かれ道・番人戦の予想です。'], ['印象の近さ', 'あなたから見た仲間の点が、本人が自分に付けた点に、どれだけ近かったか。ぴったりで満点、1つちがいは7割、2つちがいは3割、3つ以上は0点です。'], ['わかられ度', '同じ計算を、仲間が自分を見た分で出します。'], ['ズレ度', '自分で付けた点と、仲間から見た点の平均との差。平均で1段ずれるごとに40、いちばん大きくて100です。'], ['目安', 'でたらめに答えると、見る目は40点くらいになります。']].map(([a, b]) => [txt('dt', a), txt('dd', b)])), btn('とじる', shut, 'quiet'));
export function rankPage(s) {
  const R = A.R, foot = [btn('点数の決め方', how, 'quiet small'), onward(s.k === 'team' ? '最後の、宝物へ' : '次の発表へ')];
  if (s.k === 'work') return workPage(foot);
  if (s.k === 'prize') return page('end', [], [txt('p', '結果発表', 'kicker'), txt('h2', 'この旅の、表彰式', 'mid'), txt('p', '全員、ひとつずつ。点数では測れない活躍です。', 'note'), el('ul', { className: 'prizes' }, awards().map((x, i) => el('li', { className: i === A.me ? 'mine' : '', style: { '--i': i } }, face(i, '', true), el('div', {}, txt('small', nm(i) + 'さん'), txt('b', x.title), why(x.why))))), foot[1]], () => 'happy');
  if (s.k === 'team') {
    const t = team(R.seats), b = t.best, did = R.seats.map((_, i) => i).filter((i) => R.seats[i].rate); return page('end', [], [txt('p', '最後の発表', 'kicker'), txt('h2', 'このチームの、相互理解度', 'mid'), t.v === null ? txt('p', '材料が足りず、出せませんでした', 'lead') : el('div', { className: 'total' }, txt('b', String(t.v)), txt('small', '点'), txt('p', TEAM(t.v))),
      b && R.seats.length > 2 ? el('div', { className: 'best' }, txt('small', 'いちばん通じ合っている2人'), el('div', {}, face(b.i, '', true), face(b.j, '', true)), txt('b', `${nm(b.i)}さん と ${nm(b.j)}さん`), txt('em', `${b.v}点`)) : null,
      el('div', { className: 'grid' }, txt('h3', 'だれが、だれを、どれだけ分かっていたか'), el('table', {}, el('tr', {}, el('th', {}, '見た人'), did.map((j) => el('th', {}, face(j)))), did.map((i) => el('tr', {}, el('th', {}, face(i), txt('span', nm(i))), did.map((j) => { const v = i === j ? null : between2(R.seats, i, j); return el('td', { style: v ? { '--v': v.v / 100 } : {}, className: v ? 'v' : '' }, v ? String(v.v) : '–'); }))))), foot], () => 'happy');
  }
  const [title, sub, say] = RANK[s.k], list = ranking(R.seats, s.k), n = list.length, two = R.seats.length === 2, my = list.find((x) => x.i === A.me);
  return page('end', [], [txt('p', '結果発表', 'kicker'), txt('h2', title, 'mid'), txt('p', sub, 'note'), n ? el('ol', { className: 'rank' + (two ? ' two2' : '') }, list.map((x, k) => el('li', { className: (x.at === 1 && !(two && list[1] && list[1].at === 1) ? 'top ' : '') + (x.i === A.me ? 'mine' : ''), style: { '--i': n - 1 - k } }, two && s.k === 'gap' ? null : txt('i', `${x.at}位`, 'at'), face(x.i, '', x.at === 1), el('div', {}, txt('b', nm(x.i)), txt('small', say(x.r.v)), x.r.of !== undefined ? [x.r.of ? txt('em', `クイズ ${x.r.of}問中${x.r.hit}問`) : null, x.r.near !== null ? txt('em', `印象の近さ ${x.r.near}%`) : null] : [txt('em', `${TRAITS6[x.r.top.k].name}が、いちばんズレた`), txt('em', `自分 ${x.r.top.me} → 仲間 ${one1(x.r.top.peer)}`)]), el('strong', {}, String(x.r.v), txt('small', s.k === 'gap' ? '' : '点')))) ) : txt('p', '材料が足りず、出せませんでした', 'lead'),
    my ? null : txt('p', 'あなたの分は、材料が足りず出せませんでした', 'note'), foot], (i) => (list[0] && list.some((x) => x.i === i && x.at === 1) ? 'happy' : ''));
}

/* 仕事の結果と、貢献度。だれの動きも必ず効いているので、どう効いたかを言う */
const ROLES = { read: '仲間をよく見て、連携を生んだ', led: '仲間が合わせやすい、合図になった', own: '自分の動きで、まっすぐ届けた', tool: '道具の使いどころで、心を動かした' };
function workPage(foot) {
  const R = A.R, F = R.fight, list = work(R), n = list.length, links = list.reduce((p, x) => p + x.reads, 0), even = n > 1 && list[n - 1].at === 1;
  return page('end', [], [txt('p', '結果発表', 'kicker'), txt('h2', 'この旅でやりとげた、仕事', 'mid'), el('div', { className: 'done' }, txt('b', '番人の心を動かし、時計を動かした'), F ? el('p', {}, el('span', {}, '協力', txt('b', String(F.round + 1)), '回'), el('span', {}, '連携', txt('b', String(links)), '回')) : null), txt('h3', even ? '仕事への貢献度は、全員おなじ！' : '仕事への、貢献度', 'mid'),
    n ? el('ol', { className: 'rank' }, list.map((x, k) => el('li', { className: (x.at === 1 && !even ? 'top ' : '') + (x.i === A.me ? 'mine' : ''), style: { '--i': n - 1 - k } }, even ? null : txt('i', `${x.at}位`, 'at'), face(x.i, '', x.at === 1), el('div', {}, txt('b', nm(x.i)), txt('small', ROLES[x.best]), txt('em', `自分を知る力 ${x.own}`), txt('em', `仲間を知る力 ${x.read + x.led}`), txt('em', `道具の力 ${x.tool}`)), el('strong', {}, String(x.v), txt('small', '%'))))) : txt('p', '材料が足りず、出せませんでした', 'lead'), foot], () => 'happy');
}

/* ───────── 二人組 ───────── */
const partner = (i, n) => (n % 2 && i >= n - 3 ? n - 3 + ((i - (n - 3) + 1) % 3) : i ^ 1);
export function between(a, b) {
  const x = selfStyle(a), y = selfStyle(b), hit = a.log.filter((l) => b.log.some((m) => m.id === l.id && m.o === l.o)), same = [0, 1, 2, 3].filter((i) => x.sign[i] === y.sign[i]), diff = [0, 1, 2, 3].filter((i) => x.sign[i] !== y.sign[i]), last = hit[hit.length - 1];
  const own = b.log.filter((l) => l.main), other = own.filter((l) => !a.log.some((m) => m.id === l.id && m.o === l.o)), ask = (other.length ? other : own)[0], o = ask && byId[ask.id].o[ask.o];
  return { same: last ? `「${byId[last.id].q}」で、同じ「${byId[last.id].o[last.o].t}」を選んだ` : same.length ? `ふたりとも、${pole(same[0], x.sign[same[0]]).t}` : 'ちがうことを、面白がれるふたり', diff: diff.length ? AXES[diff[0]].mix : '似ているふたり。同じ方向へ、いちばん速く進める', ask: o ? { from: o.t, q: o.ask } : null };
}
export function pairsPage() {
  const R = A.R, j = partner(A.me, R.seats.length), t = between(R.seats[A.me], R.seats[j]), short = R.mode === 'short';
  return page('end', [], [txt('h2', 'となりの仲間と、もう少し'), el('div', { className: 'pair' }, el('div', {}, face(A.me), face(j)), el('p', {}, txt('b', `あなたと、${nm(j)}さん`))),
    talkBox('', [!short && [img(shardUrl('t'), 'face'), '似ているところ', t.same], !short && [img(shardUrl('h'), 'face'), 'ちがうから、助け合えるところ', t.diff], t.ask && [face(j), `${nm(j)}さんの「${t.ask.from}」へ。次に聞いてみたいこと`, t.ask.q], [face(A.me), 'この旅で', `${nm(j)}さんについて、新しく知ったことは？`]], '話せる分だけで大丈夫。'), onward('次へ')]);
}

/* ───────── たき火 ───────── */
export function endPage() {
  const R = A.R, all = treasures(R.seats), won = awards(), did = work(R); if (A.me >= 0) pic(art.file(`t${R.seats[A.me].look}_hero`));
  return page('end', keeper(4), [el('div', { className: 'tale last' }, ['出会った時は、知らないことばかりだった。', '意外なところで笑って、意外なところで気が合って、', '一緒に、番人の心と、止まった時計を動かした。', '「さてと。次は、何する？」'].map((l, i) => el('p', { style: { '--i': i }, className: l[0] === '「' ? 'say' : '' }, l))), el('div', { className: 'motto' }, txt('b', 'つなげたいのは、'), txt('b', '気持ちです。')),
    el('div', { className: 'found2' }, [['意外な一面', R.found.new], ['共通点', R.found.same]].map(([t, n]) => el('div', {}, txt('small', t), el('p', {}, txt('b', String(n)), '回')))),
    btn('冒険者の記録をつくる', record, 'main'), txt('p', '1枚の画像にして、自分の端末に残せます。', 'note'),
    el('ul', { className: 'all' }, R.seats.map((s, i) => { const p = portrait(s), e = eye(R.seats, i), g = gap(s); return el('li', {}, el('div', { className: 'top1' }, face(i, '', true), el('div', {}, txt('small', s.name + 'さん'), txt('b', p.a.type.name))), txt('p', p.one),
      el('div', { className: 'nums' }, [['貢献度', did.find((x) => x.i === i), '%'], ['見る目', e, ''], ['ズレ度', g, '']].map(([t, v, u]) => el('div', {}, txt('small', t), txt('b', v ? v.v + u : '–')))), el('div', { className: 'gold' }, txt('small', 'この旅の賞'), txt('b', won[i].title)), el('div', { className: 'gold' }, txt('small', '仕事の宝物'), txt('b', all[i].t))); })),
    txt('p', 'あなたの冒険は、まだまだ続く。', 'waitline'), isHost() ? btn('同じメンバーで、もう一度', again) : null, btn('旅を終える', () => confirmBox('旅を終えますか？ ここまでの答えは消えます。', '終える', leave), 'quiet')], () => 'happy', 'high');
}

/* ───────── 絵をかく（画面と、記録の画像で同じものを使う） ───────── */
const FONT = '"Hiragino Maru Gothic ProN","Hiragino Maru Gothic Pro","Zen Maru Gothic","BIZ UDPGothic","Yu Gothic UI","Yu Gothic",Meiryo,"Noto Sans CJK JP",sans-serif';
const pics = new Map(); const pic = (src) => { if (!pics.has(src)) { const i = new Image(); i.src = src; pics.set(src, i.decode().then(() => i).catch(() => { pics.delete(src); return null; })); } return pics.get(src); };
function words(x, t, px, py, max, lh, lines = 2, align = 'center') { const out = []; let cur = ''; for (const c of phrases(t).flatMap((w) => (x.measureText(w).width > max ? Array.from(w) : [w]))) { if (x.measureText(cur + c).width > max && cur && !'、。」！？ー'.includes(c)) { out.push(cur); cur = c; } else cur += c; } if (cur) out.push(cur); if (out.length > lines) { out.length = lines; out[lines - 1] = out[lines - 1].slice(0, -1) + '…'; } x.textAlign = align; out.forEach((l, i) => x.fillText(l, px, py + i * lh)); return out.length; }
/* 記録のいちばん上。冒険スタイルの名前を大きな題にした、1枚の絵。HAND は、art.py でそろえた「かかげた手」の位置 */
const HAND = [780, 105];
/* 道具の下の端が手に乗るように、ずらす量 */
const HOLD = { flag: [88, 16], hammer: [44, 8], map: [4, 7], guitar: [25, -14], book: [8, -14], goggles: [-19, 19], bag: [1, -15], bird: [-1, 2], medal: [13, -14], camera: [-12, 20], flower: [16, 7], ladle: [47, -14], kite: [-47, -14], gem: [36, -13], brush: [64, 4], lantern: [0, -12] };
async function poster(x, W, s, p) {
  const H = 1460, ox = 76, oy = 212, hx = ox + HAND[0], hy = oy + HAND[1] - 62, font = (w, z) => { x.font = `${w} ${z}px ${FONT}`; }, hero = await pic(art.file(`t${s.look}_hero`)), type = p.a.type;
  const glow = (X, Y, r, a) => { const g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, `rgba(255,246,205,${a})`); g.addColorStop(.35, `rgba(255,226,140,${a * .55})`); g.addColorStop(1, 'rgba(255,220,120,0)'); x.fillStyle = g; x.fillRect(X - r, Y - r, r * 2, r * 2); };
  const star = (X, Y, r) => { x.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, q = k % 2 ? r * .2 : r; x[k ? 'lineTo' : 'moveTo'](X + Math.sin(a) * q, Y - Math.cos(a) * q); } x.closePath(); x.fillStyle = '#fffbe6'; x.fill(); };
  x.save(); x.beginPath(); x.rect(0, 0, W, H); x.clip(); const bg = await pic(sceneUrl('title')); if (bg) { const w = bg.width * W / 1380, h = bg.width * 1380 / 1380; x.drawImage(bg, (bg.width - w) * .45, 0, w, Math.min(bg.height, h), 0, 0, W, 1380); }
  let g = x.createLinearGradient(0, 0, 0, 300); g.addColorStop(0, '#2b3f63cc'); g.addColorStop(1, '#2b3f6300'); x.fillStyle = g; x.fillRect(0, 0, W, 300);
  x.save(); x.translate(hx, hy); for (let k = 0; k < 18; k++) { x.rotate(Math.PI / 9); g = x.createLinearGradient(0, 0, 0, 1000); g.addColorStop(0, '#fff3b8aa'); g.addColorStop(1, '#fff3b800'); x.fillStyle = g; x.beginPath(); x.moveTo(-5, 0); x.lineTo(5, 0); x.lineTo(k % 2 ? 62 : 104, 1000); x.lineTo(k % 2 ? -62 : -104, 1000); x.fill(); } x.restore(); glow(W / 2, 760, 560, .55);
  glow(hx, hy, 230, .95);
  x.save(); x.shadowColor = '#fff4c8'; x.shadowBlur = 34; if (hero) x.drawImage(hero, ox, oy, 930, 1170); else { const who = await pic(art.bodyArt(s.look, 4)); if (who) { const h = 1000, w = who.width * h / who.height; x.drawImage(who, W / 2 - w / 2, 300, w, h); } } x.restore();
  const held = await pic(itemUrl(type.item)); if (held) { x.save(); x.shadowColor = '#fff1b0'; x.shadowBlur = 26; const [dx, dy] = HOLD[type.item] || [0, 0]; x.drawImage(held, hx - 104 + dx, hy - 112 + dy, 208, 208); x.restore(); } for (const [a, b, r] of [[-142, -66, 34], [130, -96, 26], [120, 84, 20], [-104, 88, 18]]) star(hx + a, hy + b, r);
  g = x.createLinearGradient(0, 1010, 0, 1290); g.addColorStop(0, '#fbf3e000'); g.addColorStop(.75, '#fbf3e0f2'); g.addColorStop(1, '#fbf3e0'); x.fillStyle = g; x.fillRect(0, 1010, W, H - 1010);
  /* 旅で手に入れた道具を、左右にかざる */
  const own = [...new Set(s.log.map((l) => byId[l.id].o[l.o].item).reverse())].filter((k) => k !== type.item).slice(0, 6), spot = [[124, 480], [962, 640], [112, 705], [972, 850], [124, 930], [958, 1060]];
  for (const [i, k] of own.entries()) { const im = await pic(itemUrl(k)), [X, Y] = spot[i]; if (!im) continue; glow(X, Y, 150, .9); x.beginPath(); x.arc(X, Y, 86, 0, 7); x.fillStyle = '#fffaf0e6'; x.fill(); x.lineWidth = 9; x.strokeStyle = '#d9a032'; x.stroke(); x.beginPath(); x.arc(X, Y, 75, 0, 7); x.lineWidth = 2.5; x.strokeStyle = '#e9cf8d'; x.stroke(); x.drawImage(im, X - 64, Y - 64, 128, 128); star(X + 62, Y - 62, 22); } x.restore();
  x.textAlign = 'left'; x.lineJoin = 'round'; font(800, 46); x.lineWidth = 12; x.strokeStyle = '#fffaf0'; x.strokeText('人生は冒険だ！', 48, 86); x.fillStyle = '#bb472e'; x.fillText('人生は冒険だ！', 48, 86);
  x.textAlign = 'center'; font(800, 44); const name = s.name + 'さんは、', nw = x.measureText(name).width + 84; x.beginPath(); x.roundRect ? x.roundRect(W / 2 - nw / 2, 1128, nw, 74, 37) : x.rect(W / 2 - nw / 2, 1128, nw, 74); x.fillStyle = '#4b3a30'; x.fill(); x.fillStyle = '#fffaf0'; x.fillText(name, W / 2, 1181);
  font(800, Math.min(146, Math.floor(1000 / Array.from(type.name).length))); x.lineWidth = 26; x.strokeStyle = '#fffaf0'; x.strokeText(type.name, W / 2, 1344, 1010); x.lineWidth = 12; x.strokeStyle = '#e3ae3c'; x.strokeText(type.name, W / 2, 1344, 1010); x.fillStyle = '#b8432b'; x.fillText(type.name, W / 2, 1344, 1010);
  font(800, 42); x.fillStyle = '#4b3a30'; x.fillText(type.one, W / 2, 1428, 1000); return H;
}
/* レーダーチャート。中心(cx, cy)、半径 r。仲間＝青、自分＝赤 */
function drawRadar(x, cx, cy, r, s) {
  const u = r / 205, at = (k, v) => { const a = -Math.PI / 2 + k * Math.PI / 3; return [cx + Math.cos(a) * r * v / 5, cy + Math.sin(a) * r * v / 5]; }, ring = (v) => { x.beginPath(); for (let k = 0; k < 6; k++) x[k ? 'lineTo' : 'moveTo'](...at(k, typeof v === 'number' ? v : v[k])); x.closePath(); }, peer = peerAvg(s);
  x.save(); x.lineJoin = 'round'; for (let v = 5; v; v--) { ring(v); if (v === 5) { x.fillStyle = '#fffdf6'; x.fill(); } x.lineWidth = (v === 5 ? 4 : 2) * u; x.strokeStyle = v === 5 ? '#b99c68' : '#e2d3b0'; x.stroke(); } x.lineWidth = 2 * u; for (let k = 0; k < 6; k++) { x.beginPath(); x.moveTo(cx, cy); x.lineTo(...at(k, 5)); x.stroke(); }
  x.textAlign = 'center'; x.fillStyle = '#665040'; x.font = `700 ${19 * u}px ${FONT}`; for (let v = 1; v <= 5; v++) x.fillText(String(v), cx + 11 * u, at(0, v)[1] + 20 * u);
  for (const [v, line, fill, dash] of [[peer, '#3f6fb0', '#5b8fd055', [14, 9]], [s.rate, '#bb472e', '#e0785a44', []]]) if (v && !v.includes(null)) { ring(v); x.fillStyle = fill; x.fill(); x.setLineDash(dash.map((d) => d * u)); x.lineWidth = 6 * u; x.strokeStyle = line; x.stroke(); x.setLineDash([]); for (let k = 0; k < 6; k++) { x.beginPath(); x.arc(...at(k, v[k]), 9 * u, 0, 7); x.fillStyle = line; x.fill(); } }
  TRAITS6.forEach((t, k) => { const [a, b] = at(k, 5), X = k % 3 ? a + (k < 3 ? 106 : -106) * u : a, Y = k === 0 ? b - 58 * u : k === 3 ? b + 42 * u : b - 4 * u; x.textAlign = 'center'; x.font = `800 ${28 * u}px ${FONT}`; x.fillStyle = '#4b3a30'; x.fillText(t.name, X, Y); x.font = `700 ${26 * u}px ${FONT}`; const me = s.rate ? String(s.rate[k]) : '–', pe = peer ? one1(peer[k]) : '–'; x.fillStyle = '#bb472e'; x.fillText(me, X - 32 * u, Y + 34 * u); x.fillStyle = '#665040'; x.fillText('/', X, Y + 34 * u); x.fillStyle = '#3f6fb0'; x.fillText(pe, X + 34 * u, Y + 34 * u); }); x.restore();
}
/* 人生の樹。樹の形と大きさは、みんな同じ。花＝語った経験から見つけた力、つぼみ＝「もしも」から見つけた力。花の位置は、樹の絵の中の割合 */
const SPOTS = { m: [.155, .492, 0], y: [.154, .248, 0], n: [.5, .15, 0], t: [.84, .245, 0], h: [.825, .518, 0] };
async function drawTree(x, X, Y, W, seat, grow = null) {
  const t = tree(seat), u = W / 400, H = 500, P = (a, b) => [X + a * u, Y + b * u], [trunk, blooms] = await Promise.all([pic(art.file('x_tree')), Promise.all('mynth'.split('').map((k) => (t.state[k] ? pic(art.file(`f_${k}${t.state[k] - 1}`)) : null)))]);
  const paint = (p) => {
    x.save(); x.lineJoin = 'round'; x.textAlign = 'center';
    if (trunk) x.drawImage(trunk, ...P(0, 0), 400 * u, H * u); else { x.strokeStyle = '#a5793f'; x.lineCap = 'round'; for (const k in SPOTS) { x.lineWidth = 9 * u; x.beginPath(); x.moveTo(...P(200, 440)); x.quadraticCurveTo(...P(200, 260), ...P(SPOTS[k][0] * 400, SPOTS[k][1] * H)); x.stroke(); } }
    'mynth'.split('').forEach((k, i) => {
      const im = blooms[i], [a, b] = P(SPOTS[k][0] * 400, SPOTS[k][1] * H), mine = k === t.grow, v = mine ? p : 1; if (!im) return; const size = (t.state[k] === 2 ? 68 : 50) * u * (mine ? 1.12 : 1) * (.7 + .3 * v), q = size / Math.max(im.width, im.height); x.globalAlpha = v; if (mine) { x.shadowColor = '#ffd964'; x.shadowBlur = 22 * u; } x.drawImage(im, a - im.width * q / 2, b - im.height * q, im.width * q, im.height * q); x.shadowBlur = 0; x.globalAlpha = 1; });
    'mynth'.split('').forEach((k) => { const [a, b] = P(Math.min(352, Math.max(48, SPOTS[k][0] * 400)), SPOTS[k][1] * H + 17); x.font = `700 ${14 * u}px ${FONT}`; x.lineWidth = 5 * u; x.strokeStyle = '#fffaf0'; x.fillStyle = k === t.grow ? '#bb472e' : '#4b3a30'; x.strokeText(BRANCH[k], a, b); x.fillText(BRANCH[k], a, b); });
    [50, 150, 250, 350].forEach((a, i) => { const r = t.roots[i]; x.fillStyle = r ? '#bb472e' : '#665040'; x.font = `700 ${13.5 * u}px ${FONT}`; x.fillText(['小学生', '中高生', '選びはじめ', 'いま'][i], ...P(a, H + 16)); x.fillStyle = r ? '#4b3a30' : '#665040'; x.font = `500 ${13 * u}px ${FONT}`; words(x, r ? r.a.t : 'これから、また話そう', ...P(a, H + 33), 92 * u, 17 * u, 3); }); x.restore();
  };
  if (grow && t.grow && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const t0 = performance.now(), run = (now) => { const v = Math.min(1, Math.max(0, (now - t0) / 800)); x.clearRect(X, Y, W, (H + 80) * u); paint(1 - (1 - v) ** 3); if (v < 1 && grow.isConnected) requestAnimationFrame(run); else if (v < 1) paint(1); }; run(t0); } else paint(1);
  return Y + (H + 70) * u;
}
const bloomed = new Set();
function treeCanvas(i) { const s = A.R.seats[i], key = A.R.code + A.R.gen + A.R.n, c = el('canvas', { width: 800, height: 1140, role: 'img', 'aria-label': `人生の樹。花は${'mynth'.split('').filter((k) => tree(s).state[k] === 2).map((k) => BRANCH[k]).join('、') || 'まだなし'}` }), now = s.grow && !bloomed.has(key); if (now) bloomed.add(key); drawTree(c.getContext('2d'), 0, 0, 800, s, now ? c : null); return c; }

async function record() {
  panel(el('div', { className: 'spin' }), txt('p', '記録をつくっています…', 'lead'));
  try {
    const R = A.R, s = R.seats[A.me], p = portrait(s), a = p.a, b = p.b, done = work(R), nums = [['貢献度', done.find((z) => z.i === A.me), 'work'], ['見る目', eye(R.seats, A.me), 'eye'], ['わかられ度', known(R.seats, A.me), 'known'], ['ズレ度', gap(s), 'gap']], gold = treasures(R.seats)[A.me], won = awards(), own = s.log.filter((l) => l.main).slice(0, 5), W = 1080, H = 5400 + own.length * 74 + (s.cards.length ? 230 : 0), c = el('canvas', { width: W, height: H }), x = c.getContext('2d'), ink = '#4b3a30', font = (w, z) => { x.font = `${w} ${z}px ${FONT}`; };
    const box = (X, Y, w, h, f, line = '#dcc9a6') => { x.beginPath(); x.roundRect ? x.roundRect(X, Y, w, h, 34) : x.rect(X, Y, w, h); x.fillStyle = f; x.fill(); x.lineWidth = 4; x.strokeStyle = line; x.stroke(); }, head = (t, Y) => { font(700, 32); x.fillStyle = '#bb472e'; x.textAlign = 'center'; x.fillText(t, W / 2, Y); };
    x.fillStyle = '#fbf3e0'; x.fillRect(0, 0, W, H); let y = await poster(x, W, s, p); y += 20;
    box(50, y, 980, 196, '#e2ebf5', '#9db8d8'); { const im = await pic(itemUrl(b.type.item)); x.beginPath(); x.arc(160, y + 98, 70, 0, 7); x.fillStyle = '#fffaf0'; x.fill(); x.lineWidth = 7; x.strokeStyle = '#e3ae3c'; x.stroke(); if (im) x.drawImage(im, 108, y + 46, 104, 104); x.textAlign = 'left'; font(700, 27); x.fillStyle = '#3f6a96'; x.fillText(b.type === a.type ? '仲間の目にも、おなじ' : '仲間の目には、こう見えている', 262, y + 52); font(800, 44); x.fillStyle = ink; x.fillText(b.type.name, 262, y + 108, 740); font(700, 28); x.fillText(b.type.one, 262, y + 158, 740); } y += 236;
    for (const [i, [t, v, k]] of nums.entries()) { const X = 50 + i * 249, r = (k === 'work' ? done : ranking(R.seats, k)).find((z) => z.i === A.me); box(X, y, 233, 168, '#fffaf0', '#e3ae3c'); x.textAlign = 'center'; font(700, 27); x.fillStyle = '#7d6756'; x.fillText(t, X + 116, y + 42); font(800, 68); x.fillStyle = '#bb472e'; x.fillText(v ? v.v + (k === 'work' ? '%' : '') : '–', X + 116, y + 112); font(700, 25); x.fillStyle = '#7d6756'; if (r && k !== 'known' && R.seats.length > 2) x.fillText(`${R.seats.length}人中 ${r.at}位`, X + 116, y + 149); }
    y += 196; { const w = won[A.me]; box(50, y, 980, 132, '#fff3cf', '#e3ae3c'); x.textAlign = 'center'; font(700, 26); x.fillStyle = '#7d6756'; x.fillText('この旅の賞', W / 2, y + 42); font(800, 46); x.fillStyle = '#bb472e'; x.fillText(w.title, W / 2, y + 99, 900); } y += 200; drawRadar(x, W / 2, y + 340, 262, s); y += 765; font(700, 26); x.textAlign = 'center'; x.fillStyle = '#bb472e'; x.fillText('実線 = 自分では', W / 2 - 190, y); x.fillStyle = '#3f6fb0'; x.fillText('点線 = 仲間から見ると（平均）', W / 2 + 190, y); y += 84;
    head(s.name + 'さん、あるある', y); y += 20; font(700, 30); for (const l of p.lines) { x.fillStyle = '#e3ae3c'; x.beginPath(); x.arc(92, y + 30, 9, 0, 7); x.fill(); x.fillStyle = ink; font(700, 31); x.textAlign = 'left'; x.fillText(l, 122, y + 41, 890); y += 54; } y += 34;
    for (const [t, l] of [p.but && ['意外と', p.but], ['取扱説明書', p.how]].filter(Boolean)) { box(60, y, 960, 140, '#fffaf0'); font(700, 25); x.fillStyle = '#bb472e'; x.textAlign = 'center'; x.fillText(t, W / 2, y + 40); font(700, 28); x.fillStyle = ink; words(x, l, W / 2, y + 79, 890, 38); y += 158; }
    y += 60; head('歩んできた道', y); y += 30;
    for (const l of own) { const t = byId[l.id], o = t.o[l.o], im = await pic(itemUrl(o.item)); if (im) x.drawImage(im, 70, y, 60, 60); font(500, 23); x.fillStyle = '#7d6756'; x.textAlign = 'left'; x.fillText((t.real ? CHAPTERS[l.ch].name : 'もしも') + '｜' + t.q, 150, y + 24, 870); font(700, 30); x.fillStyle = ink; x.fillText(o.t, 150, y + 58, 870); y += 74; }
    y += 60; head('人生の樹', y); y = await drawTree(x, 150, y + 34, 780, s); if (s.grow) { font(700, 30); x.fillStyle = ink; x.textAlign = 'center'; x.fillText('これから育てたい力は「' + BRANCH[s.grow] + '」', W / 2, y + 14); } y += 82;
    if (s.cards.length) { head('仲間からの贈り物', y + 10); const w = 460; for (const [i, g] of s.cards.entries()) { const k = card(g.c), X = W / 2 - (s.cards.length * (w + 20) - 20) / 2 + i * (w + 20); box(X, y + 34, w, 142, '#fffaf0', '#e3ae3c'); const im = await pic(itemUrl(k.item)); if (im) x.drawImage(im, X + 16, y + 62, 84, 84); x.fillStyle = ink; font(700, 29); x.textAlign = 'left'; x.fillText(k.name, X + 114, y + 82, w - 130); font(500, 23); words(x, k.t, X + 114, y + 118, w - 130, 30, 2, 'left'); } y += 210; }
    box(60, y, 960, 150, '#fbe3bd', '#e3ae3c'); font(700, 27); x.fillStyle = '#bb472e'; x.textAlign = 'center'; x.fillText('わたしの、仕事の宝物', W / 2, y + 50); font(800, 36); x.fillStyle = ink; x.fillText(gold.t, W / 2, y + 108, 900); font(700, 32); x.fillStyle = '#7d6756'; x.fillText('あなたの冒険は、まだまだ続く。', W / 2, y + 212);
    const end = Math.min(H, y + 262), cut = el('canvas', { width: W, height: end }); cut.getContext('2d').drawImage(c, 0, 0); const blob = await new Promise((ok) => cut.toBlob(ok, 'image/jpeg', .92)), url = URL.createObjectURL(blob), file = new File([blob], 'jinsei-bouken.jpg', { type: 'image/jpeg' }), canShare = navigator.canShare && navigator.canShare({ files: [file] });
    panel(txt('h2', '冒険者の記録'), el('div', { className: 'shotbox' }, img(url, 'shot', '冒険者の記録')), el('a', { href: url, download: 'jinsei-bouken.jpg', className: 'btn main' }, '画像を保存する'), canShare ? btn('共有メニューから保存する', () => navigator.share({ files: [file] }).catch(() => {})) : null, txt('p', '保存できない時は、画像を長押ししてください。', 'note'), btn('とじる', shut, 'quiet'));
  } catch (e) { shut(); toast('画像を作れませんでした。もう一度お試しください'); console.error(e); }
}
