/* 宝物、いまの見立て、2つの冒険スタイル、人生の樹、たき火、冒険者の記録 */
import { A, isHost, doGive, doSay, doNext, again, leave } from './main.js';
import { el, txt, img, toast } from './ui.js';
import { btn, face, nm, itemUrl, shardUrl, sceneUrl, body, panel, shut, confirmBox, helper, talkBox, bar } from './journey.js';
import { page, onward, waiting } from './quest.js';
import { byId, CHAPTERS, KAKERA } from './data/topics.js';
import { AXES, BRANCH } from './data/types.js';
import { CARDS } from './data/cards.js';
import { selfStyle, peerStyle, unsure, shift, tree, treasures, pole } from './types.js';
import * as art from './art.js';
import * as snd from './sound.js';
const card = (id) => CARDS.find((c) => c.id === id), crest = (t, cls = '') => el('span', { className: 'crest ' + cls }, img(itemUrl(t.item)));
const redraw = () => window.dispatchEvent(new Event('again'));

export function treasureBox() { const R = A.R, all = treasures(R.seats), me = all[A.me], staff = R.seats[A.me].role !== 'student'; return el('section', { className: 'mytreasure' }, art.ready ? img(art.file('w_' + me.k), 'scene') : null, el('div', {}, txt('small', staff ? 'あなたが、いま歩いている冒険の宝物' : 'あなたの、これから始まる冒険の宝物'), txt('b', me.t)), el('ul', {}, all.map((t, i) => (i === A.me ? null : el('li', {}, face(i), el('span', {}, txt('small', nm(i) + 'さんの宝物'), t.t)))))); }

/* ───────── いまの見立てと、言葉カード ───────── */
let q = { n: -1 };
export function lookPage(s) {
  const R = A.R, me = A.me, need = unsure(R.seats[me]), ask = s.ask[me], gifts = s.gift[me], total = need.length + ask.length + gifts.length; if (q.n !== R.n) q = { n: R.n, self: [], peer: [], gift: [] };
  if (A.my || R.done[me]) return page('end', [], [txt('h2', 'ありがとう'), txt('p', '仲間へのまなざしと、言葉の贈り物を受けとりました。', 'lead'), el('div', { className: 'gather' }, 'mynth'.split('').map((k) => img(shardUrl(k)))), waiting(), helper()]);
  const at = q.self.length + q.peer.length + q.gift.length, step = (kind, v) => { snd.unlock(); snd.play(kind === 'gift' ? 'gift' : 'tap'); q[kind].push(v); if (at + 1 === total) doGive({ self: q.self, peer: q.peer, gift: q.gift }); else redraw(); };
  const head = el('div', { className: 'count' }, el('i', { style: { width: at / total * 100 + '%' } }), txt('small', `${at + 1} / ${total}`)), undo = at ? btn('ひとつ戻る', () => { (q.gift.length ? q.gift : q.peer.length ? q.peer : q.self).pop(); redraw(); }, 'quiet') : null, big = (t, fn, k, cls = '') => el('button', { type: 'button', className: 'opt ' + cls, style: { '--i': k }, onclick: fn }, el('span', { className: 't' }, t));
  if (q.self.length < need.length) { const a = AXES[need[q.self.length]]; return page('end', [], [head, el('p', { className: 'ask self' }, face(me), el('span', {}, txt('b', '自分は'), '、どちらに近い？')), el('div', { className: 'opts two' }, big(a.l.s, () => step('self', 1), 0), big(a.r.s, () => step('self', -1), 1)), undo, helper()]); }
  if (q.peer.length < ask.length) { const { to, ax } = ask[q.peer.length], a = AXES[ax]; return page('end', [], [head, el('p', { className: 'ask' }, face(to), el('span', {}, '旅をしてきた、いまの', txt('b', nm(to) + 'さん'), 'は、どちらに見える？')), el('div', { className: 'opts two' }, big(a.l.t, () => step('peer', 1), 0), big(a.r.t, () => step('peer', -1), 1), big('どちらも、同じくらい', () => step('peer', 0), 2, 'mid')), undo, helper()]); }
  const g = q.gift.length, to = gifts[g], deck = s.deck[me].slice(g * 6, g * 6 + 6); return page('end', [], [head, el('p', { className: 'ask' }, face(to), el('span', {}, txt('b', nm(to) + 'さん'), 'へ、言葉を1枚贈ろう')), el('div', { className: 'deck' }, deck.map((c, k) => el('button', { type: 'button', className: 'word', style: { '--i': k }, onclick: () => step('gift', c) }, img(itemUrl(card(c).item)), txt('b', card(c).name), txt('small', card(c).t)))), undo, helper()]);
}

/* ───────── 2つの冒険スタイル ───────── */
const side = (st, i) => (st.both[i] ? { n: AXES[i].l.n + 'と' + AXES[i].r.n, t: AXES[i].both } : pole(i, st.sign[i]));
function styleCard(title, st, cls) { return el('div', { className: 'style ' + cls }, txt('small', title), crest(st.type), txt('b', st.type.name), el('ul', {}, AXES.map((a, i) => el('li', { className: st.both[i] ? 'both' : st.sign[i] > 0 ? 'l' : 'r' }, txt('span', a.l.n), el('i'), txt('span', a.r.n))))); }
export function mirrorPage(s) {
  const R = A.R, w = s.who, me = R.seats[w], mine = w === A.me, a = selfStyle(me), b = peerStyle(me), name = nm(w), mv = shift(me), same = [0, 1, 2, 3].filter((i) => a.sign[i] === b.sign[i]), diff = [0, 1, 2, 3].filter((i) => a.sign[i] !== b.sign[i]), others = R.seats.map((_, i) => i).filter((i) => i !== w && R.seats[i].up), asker = others[R.n % Math.max(1, others.length)];
  const line = (i, st) => `${side(st, i).n}：${side(st, i).t}`, sec = (t, list, cls = '') => (list.length ? el('div', { className: 'see ' + cls }, txt('h3', t), el('ul', {}, list.map((x) => txt('li', x)))) : null);
  const treeBox = () => el('div', { className: 'treebox' }, txt('h3', mine ? 'あなたの、人生の樹' : `${name}さんの、人生の樹`), txt('p', '花は、語った経験から見つけた力。つぼみは、「もしも」から見つけた力。', 'note'), treeCanvas(w));
  return page('end', [], [el('h2', { className: 'whohead' }, face(w), mine ? 'あなたの冒険スタイル' : `${name}さんの冒険スタイル`), el('div', { className: 'styles' }, styleCard('自分から見た', a, 'me'), styleCard('仲間から見た', b, 'peer')),
    el('dl', { className: 'about' }, [['自分らしさ', a.type.self], ['仲間の役に立てる場面', a.type.use], ['力を発揮しやすい環境', a.type.env], ['してもらうと、うれしいこと', a.type.joy]].map(([k, v]) => [txt('dt', k), txt('dd', v)])),
    sec('お互いに感じていること', same.map((i) => line(i, a))), sec('仲間が見つけてくれたこと', diff.map((i) => line(i, b)), 'found2'), sec('これから知ってもらいたいこと', diff.map((i) => line(i, a)), 'next2'),
    mv ? el('p', { className: 'shift' }, `旅のはじめは「${mv.from.n}」、いまは「${mv.to.n}」。仲間から見た印象が、旅の中で変わりました。`) : null,
    me.cards.length ? el('div', { className: 'gifts' }, txt('h3', '仲間からの贈り物'), el('div', { className: 'deck' }, me.cards.map((g, k) => el('div', { className: 'word', style: { '--i': k } }, img(itemUrl(card(g.c).item)), txt('b', card(g.c).name), txt('small', card(g.c).t), txt('em', nm(g.by) + 'さんより'))))) : null,
    me.grow === null ? treeBox() : null,
    me.feel === null ? (mine ? el('div', { className: 'feel' }, txt('b', '結果を見て、どうでしたか？'), el('div', {}, btn('しっくりきた', () => doSay({ feel: 0 })), btn('意外だった', () => doSay({ feel: 1 })))) : txt('p', `${name}さんが、結果を見ています`, 'waitline'))
      : [talkBox(me.feel ? '「意外だった」' : '「しっくりきた」', [[face(w, '', true), `${name}さんへ`, me.feel ? 'どこが、いちばん意外でしたか？' : 'どこが、いちばん自分らしいですか？'], others.length ? [face(asker), `${nm(asker)}さんへ`, `${name}さんがそう見えたのは、どの場面？`] : null], '話せる分だけで大丈夫。'),
        me.grow === null ? (mine ? el('div', { className: 'feel' }, txt('b', 'これから、いちばん育てたい力は？'), el('div', { className: 'grow' }, 'mynth'.split('').map((k) => el('button', { type: 'button', onclick: () => { snd.unlock(); doSay({ grow: k }); } }, img(shardUrl(k)), txt('b', BRANCH[k]))))) : txt('p', `話せたら、${name}さんが「育てたい力」を選びます`, 'waitline'))
          : [el('p', { className: 'act bloom' }, img(art.ready ? art.file(`f_${me.grow}1`) : shardUrl(me.grow), 'pic'), el('span', {}, `${name}さんの樹に、「`, txt('b', BRANCH[me.grow]), '」の新しい花が咲いた！')), treeBox(), onward('次へ')]], me.grow === null && isHost() ? helper() : null], (i) => (i === w && me.feel !== null ? 'happy' : ''));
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
    talkBox('', [!short && [img(shardUrl('t'), 'face'), '似ているところ', t.same], !short && [img(shardUrl('h'), 'face'), 'ちがうから、助け合えるところ', t.diff], t.ask && [face(j), `${nm(j)}さんの「${t.ask.from}」へ。次に聞いてみたいこと`, t.ask.q], [face(A.me), 'この旅で', `${nm(j)}さんについて、新しく知ったことは？`]], '話せる分だけで大丈夫。'), onward('たき火のそばへ')]);
}

/* ───────── たき火 ───────── */
export function endPage() {
  const R = A.R, all = treasures(R.seats);
  return page('end', [], [el('div', { className: 'motto' }, txt('b', 'つなげたいのは、気持ちです。')), txt('p', `意外な一面 ${R.found.new}回、共通点 ${R.found.same}回。話すたびに、道が少しずつつながりました。`, 'lead'),
    btn('冒険者の記録をつくる', record, 'main'), txt('p', '1枚の画像にして、自分の端末に残せます。', 'note'),
    el('ul', { className: 'all' }, R.seats.map((s, i) => { const a = selfStyle(s), b = peerStyle(s); return el('li', {}, face(i, '', true), el('div', {}, txt('b', s.name + 'さん'), el('span', {}, txt('small', '自分から'), a.type.name), el('span', {}, txt('small', '仲間から'), b.type.name), el('span', {}, txt('small', '宝物'), all[i].t))); })),
    txt('p', 'あなたの冒険は、まだまだ続く。', 'waitline'), isHost() ? btn('同じメンバーで、もう一度', again) : null, btn('旅を終える', () => confirmBox('旅を終えますか？ ここまでの答えは消えます。', '終える', leave), 'quiet')], () => 'happy', 'high');
}

/* ───────── 絵をかく（画面と、記録の画像で同じものを使う） ───────── */
const FONT = '"Hiragino Maru Gothic ProN","Hiragino Maru Gothic Pro","Zen Maru Gothic","BIZ UDPGothic","Yu Gothic UI","Yu Gothic",Meiryo,"Noto Sans CJK JP",sans-serif';
const pics = new Map(); const pic = (src) => { if (!pics.has(src)) { const i = new Image(); i.src = src; pics.set(src, i.decode().then(() => i).catch(() => null)); } return pics.get(src); };
function words(x, t, px, py, max, lh, lines = 2, align = 'center') { const out = []; let cur = ''; for (const c of Array.from(t)) { if (x.measureText(cur + c).width > max && cur && !'、。」！？ー'.includes(c)) { out.push(cur); cur = c; } else cur += c; } if (cur) out.push(cur); if (out.length > lines) { out.length = lines; out[lines - 1] = out[lines - 1].slice(0, -1) + '…'; } x.textAlign = align; out.forEach((l, i) => x.fillText(l, px, py + i * lh)); return out.length; }
/* 人生の樹。樹の形と大きさは、みんな同じ。花＝語った経験から見つけた力、つぼみ＝「もしも」から見つけた力。花の位置は、樹の絵の中の割合 */
const SPOTS = { m: [.155, .492, 0], y: [.154, .248, 0], n: [.5, .15, 0], t: [.84, .245, 0], h: [.825, .518, 0] };
async function drawTree(x, X, Y, W, seat, grow = null) {
  const t = tree(seat), u = W / 400, H = 500, P = (a, b) => [X + a * u, Y + b * u], own = art.ready, [trunk, blooms] = await Promise.all([own ? pic(art.file('x_tree')) : null, Promise.all('mynth'.split('').map((k) => (t.state[k] ? pic(own ? art.file(`f_${k}${t.state[k] - 1}`) : shardUrl(k)) : null)))]);
  const paint = (p) => {
    x.save(); x.lineJoin = 'round'; x.textAlign = 'center';
    if (trunk) x.drawImage(trunk, ...P(0, 0), 400 * u, H * u); else { x.strokeStyle = '#a5793f'; x.lineCap = 'round'; for (const k in SPOTS) { x.lineWidth = 9 * u; x.beginPath(); x.moveTo(...P(200, 440)); x.quadraticCurveTo(...P(200, 260), ...P(SPOTS[k][0] * 400, SPOTS[k][1] * H)); x.stroke(); } }
    'mynth'.split('').forEach((k, i) => {
      const im = blooms[i], [a, b] = P(SPOTS[k][0] * 400, SPOTS[k][1] * H), mine = k === t.grow, v = mine ? p : 1; if (!im) return; const size = (t.state[k] === 2 ? 68 : 50) * u * (mine ? 1.12 : 1) * (.7 + .3 * v), q = size / Math.max(im.width, im.height); x.globalAlpha = v; if (mine) { x.shadowColor = '#ffd964'; x.shadowBlur = 22 * u; } x.drawImage(im, a - im.width * q / 2, b - im.height * q, im.width * q, im.height * q); x.shadowBlur = 0; x.globalAlpha = 1; });
    'mynth'.split('').forEach((k) => { const [a, b] = P(Math.min(352, Math.max(48, SPOTS[k][0] * 400)), SPOTS[k][1] * H + 17); x.font = `700 ${14 * u}px ${FONT}`; x.lineWidth = 5 * u; x.strokeStyle = '#fffaf0'; x.fillStyle = k === t.grow ? '#c9563c' : '#4b3a30'; x.strokeText(BRANCH[k], a, b); x.fillText(BRANCH[k], a, b); });
    [50, 150, 250, 350].forEach((a, i) => { const r = t.roots[i]; x.fillStyle = r ? '#c9563c' : '#a8977c'; x.font = `700 ${11.5 * u}px ${FONT}`; x.fillText(['小学生', '中高生', '選びはじめ', 'いま'][i], ...P(a, H + 16)); x.fillStyle = r ? '#4b3a30' : '#a8977c'; x.font = `500 ${11.5 * u}px ${FONT}`; words(x, r ? r.a.t : 'これから、また話そう', ...P(a, H + 33), 94 * u, 15 * u, 3); }); x.restore();
  };
  if (grow && t.grow && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const t0 = performance.now(), run = (now) => { const v = Math.min(1, Math.max(0, (now - t0) / 800)); x.clearRect(X, Y, W, (H + 80) * u); paint(1 - (1 - v) ** 3); if (v < 1 && grow.isConnected) requestAnimationFrame(run); else if (v < 1) paint(1); }; run(t0); } else paint(1);
  return Y + (H + 70) * u;
}
const bloomed = new Set();
function treeCanvas(i) { const s = A.R.seats[i], key = A.R.code + A.R.gen + A.R.n, c = el('canvas', { width: 800, height: 1140, role: 'img', 'aria-label': `人生の樹。花は${'mynth'.split('').filter((k) => tree(s).state[k] === 2).map((k) => BRANCH[k]).join('、') || 'まだなし'}` }), now = s.grow && !bloomed.has(key); if (now) bloomed.add(key); drawTree(c.getContext('2d'), 0, 0, 800, s, now ? c : null); return c; }

async function record() {
  panel(el('div', { className: 'spin' }), txt('p', '記録をつくっています…', 'lead'));
  try {
    const R = A.R, s = R.seats[A.me], a = selfStyle(s), b = peerStyle(s), gold = treasures(R.seats)[A.me], own = s.log.filter((l) => l.main).slice(0, 5), W = 1080, H = 2940 + own.length * 74 + (s.cards.length ? 230 : 0), c = el('canvas', { width: W, height: H }), x = c.getContext('2d'), ink = '#4b3a30', font = (w, z) => { x.font = `${w} ${z}px ${FONT}`; };
    const box = (X, Y, w, h, f, line = '#dcc9a6') => { x.beginPath(); x.roundRect ? x.roundRect(X, Y, w, h, 34) : x.rect(X, Y, w, h); x.fillStyle = f; x.fill(); x.lineWidth = 4; x.strokeStyle = line; x.stroke(); }, head = (t, Y) => { font(700, 32); x.fillStyle = '#c9563c'; x.textAlign = 'center'; x.fillText(t, W / 2, Y); };
    x.fillStyle = '#fbf3e0'; x.fillRect(0, 0, W, H); const bg = await pic(sceneUrl('title')); if (bg) { x.drawImage(bg, 0, bg.height * .25, bg.width, bg.height * .62, 0, 0, W, 670); const g = x.createLinearGradient(0, 430, 0, 672); g.addColorStop(0, '#fbf3e000'); g.addColorStop(1, '#fbf3e0'); x.fillStyle = g; x.fillRect(0, 430, W, 244); }
    x.textAlign = 'center'; font(800, 68); x.lineWidth = 16; x.lineJoin = 'round'; x.strokeStyle = '#fffaf0'; x.strokeText('人生は冒険だ！', W / 2, 104); x.fillStyle = '#c9563c'; x.fillText('人生は冒険だ！', W / 2, 104);
    const who = await pic(art.ready ? art.bodyArt(s.look, 4) : document.querySelector('.party figure:nth-child(' + (A.me + 1) + ') img').src), sm = art.ready && await pic(art.smileArt(s.look)); if (who) { const h = 500, w = who.width * h / who.height; x.drawImage(who, W / 2 - w / 2, 136, w, h); if (sm) x.drawImage(sm, W / 2 - w / 2, 136, w, h); }
    const items = [...new Set(s.log.map((l) => byId[l.id].o[l.o].item).reverse())].slice(0, 6); for (const [i, k] of items.entries()) { const im = await pic(itemUrl(k)); if (im) x.drawImage(im, i % 2 ? 690 + Math.floor(i / 2) * 110 : 285 - Math.floor(i / 2) * 110, 520, 100, 100); }
    font(800, 54); x.lineWidth = 12; x.strokeStyle = '#fbf3e0'; x.strokeText(s.name + 'の冒険', W / 2, 708); x.fillStyle = ink; x.fillText(s.name + 'の冒険', W / 2, 708);
    for (const [k, st, X, f] of [['自分から見た冒険スタイル', a, 50, '#fff3d6'], ['仲間から見た冒険スタイル', b, 552, '#e2ebf5']]) { box(X, 744, 478, 232, f); font(700, 27); x.fillStyle = '#7d6756'; x.fillText(k, X + 239, 790); const im = await pic(itemUrl(st.type.item)); x.beginPath(); x.arc(X + 78, 882, 54, 0, 7); x.fillStyle = '#fffaf0'; x.fill(); x.lineWidth = 7; x.strokeStyle = '#e3ae3c'; x.stroke(); if (im) x.drawImage(im, X + 36, 840, 84, 84); x.fillStyle = ink; font(800, Array.from(st.type.name).length > 7 ? 32 : 40); words(x, st.type.name, X + 302, 880, 330, 42); font(500, 24); x.fillStyle = '#7d6756'; x.fillText(st.sign.map((v, i) => (st.both[i] ? AXES[i].l.n + AXES[i].r.n : pole(i, v).n)).join('・'), X + 302, 940); }
    font(500, 30); x.fillStyle = ink; words(x, a.type.self, W / 2, 1030, 960, 42); let y = 1130; head('歩んできた道', y); y += 30;
    for (const l of own) { const t = byId[l.id], o = t.o[l.o], im = await pic(itemUrl(o.item)); if (im) x.drawImage(im, 70, y, 60, 60); font(500, 23); x.fillStyle = '#7d6756'; x.textAlign = 'left'; x.fillText((t.real ? CHAPTERS[l.ch].name : 'もしも') + '｜' + t.q, 150, y + 24, 870); font(700, 30); x.fillStyle = ink; x.fillText(o.t, 150, y + 58, 870); y += 74; }
    y += 60; head('人生の樹', y); y = await drawTree(x, 150, y + 34, 780, s); if (s.grow) { font(700, 30); x.fillStyle = ink; x.textAlign = 'center'; x.fillText('これから育てたい力は「' + BRANCH[s.grow] + '」', W / 2, y + 14); } y += 82;
    if (s.cards.length) { head('仲間からの贈り物', y + 10); const w = 460; for (const [i, g] of s.cards.entries()) { const k = card(g.c), X = W / 2 - (s.cards.length * (w + 20) - 20) / 2 + i * (w + 20); box(X, y + 34, w, 142, '#fffaf0', '#e3ae3c'); const im = await pic(itemUrl(k.item)); if (im) x.drawImage(im, X + 16, y + 62, 84, 84); x.fillStyle = ink; font(700, 29); x.textAlign = 'left'; x.fillText(k.name, X + 114, y + 82, w - 130); font(500, 23); words(x, k.t, X + 114, y + 118, w - 130, 30, 2, 'left'); } y += 210; }
    box(60, y, 960, 150, '#fbe3bd', '#e3ae3c'); font(700, 27); x.fillStyle = '#c9563c'; x.textAlign = 'center'; x.fillText('わたしの、仕事の宝物', W / 2, y + 50); font(800, 36); x.fillStyle = ink; x.fillText(gold.t, W / 2, y + 108, 900); font(700, 32); x.fillStyle = '#7d6756'; x.fillText('あなたの冒険は、まだまだ続く。', W / 2, y + 212);
    const end = Math.min(H, y + 262), cut = el('canvas', { width: W, height: end }); cut.getContext('2d').drawImage(c, 0, 0); const blob = await new Promise((ok) => cut.toBlob(ok, 'image/jpeg', .92)), url = URL.createObjectURL(blob), file = new File([blob], 'jinsei-bouken.jpg', { type: 'image/jpeg' }), canShare = navigator.canShare && navigator.canShare({ files: [file] });
    panel(txt('h2', '冒険者の記録'), el('div', { className: 'shotbox' }, img(url, 'shot', '冒険者の記録')), el('a', { href: url, download: 'jinsei-bouken.jpg', className: 'btn main' }, '画像を保存する'), canShare ? btn('共有メニューから保存する', () => navigator.share({ files: [file] }).catch(() => {})) : null, txt('p', '保存できない時は、画像を長押ししてください。', 'note'), btn('とじる', shut, 'quiet'));
  } catch (e) { shut(); toast('画像を作れませんでした。もう一度お試しください'); console.error(e); }
}
