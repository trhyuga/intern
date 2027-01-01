/* すごろく「湯めぐり手形」のルール（計算だけ。画面も通信も知らない）。
   親の端末が run() を1歩ずつ進め、B をそのまま全員に配る。B は JSON にできる物だけで作る。

   町を回り、5つの名湯でコインを払って手形にはんこを押す。人が入った湯は値上がりする。
   点 ＝ はんこ1つ20点 ＋ 5つ全部で15点 ＋ 持っているコイン（＋最後の表彰） */
export const BATHS = [
  { name: 'あか湯', c: '#d8443a', d: '肩こりに効く、赤い鉄の湯' }, { name: 'あお湯', c: '#3b76cf', d: 'つるつるになる、青い湯' },
  { name: 'みどり湯', c: '#3f9a5a', d: 'よもぎ香る、みどりの湯' }, { name: 'しろ湯', c: '#e9dfc8', d: 'まっ白な、にごり湯' }, { name: 'きん湯', c: '#e7b020', d: '町でいちばん豪華な湯' },
];
/* マスの種類 s:入口 c:コイン x:すべる ?:できごと i:売店 v:勝負 b0〜b4:名湯 */
const RING = ['s', 'c', '?', 'b0', 'c', 'i', 'x', 'c', 'b1', 'v', 'c', '?', 'b2', 'x', 'c', 'i', 'b3', 'c', '?', 'x', 'v', 'b4', 'c', 'i'];
const CUT = ['x', '?', 'x'];                                 // 近道「じごく谷」
export const FORK = 5, JOIN = 14, CUT0 = RING.length;
export const NODES = (() => {
  // 角の丸い縦長の輪。手前まん中から時計回り
  const hw = 5.9, hz = 8.6, r = 3, out = [], seg = [[2 * hw - 2 * r], [Math.PI * r / 2], [2 * hz - 2 * r], [Math.PI * r / 2]], all = seg.reduce((a, [l]) => a + l, 0) * 2;
  const at = (d) => {
    d = ((d % all) + all) % all; const w = hw - r, h = hz - r;
    if (d < w) return [-d, hz]; d -= w; const q = Math.PI * r / 2;
    if (d < q) { const a = d / r; return [-w - Math.sin(a) * r, h + Math.cos(a) * r]; } d -= q;
    if (d < 2 * h) return [-hw, h - d]; d -= 2 * h;
    if (d < q) { const a = d / r; return [-w - Math.cos(a) * r, -h - Math.sin(a) * r]; } d -= q;
    if (d < 2 * w) return [-w + d, -hz]; d -= 2 * w;
    if (d < q) { const a = d / r; return [w + Math.sin(a) * r, -h - Math.cos(a) * r]; } d -= q;
    if (d < 2 * h) return [hw, -h + d]; d -= 2 * h;
    if (d < q) { const a = d / r; return [w + Math.cos(a) * r, h + Math.sin(a) * r]; } d -= q; return [w - d, hz];
  };
  RING.forEach((k, i) => { const [x, z] = at(all * i / RING.length); out.push({ k, x, z, next: [(i + 1) % RING.length] }); });
  const a = out[FORK], b = out[JOIN]; CUT.forEach((k, i) => { const u = (i + 1) / (CUT.length + 1); out.push({ k, x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, next: [i < CUT.length - 1 ? CUT0 + i + 1 : JOIN] }); });
  out[FORK].next.push(CUT0); return out;
})();
export const ITEMS = {
  geta: { n: '下駄ダッシュ', d: 'サイコロを2つ振る' }, pick: { n: 'ぴったりサイコロ', d: '出る目を自分で決める' }, soap: { n: '石けんワナ', d: '今いるマスに置く。踏んだ人はすべって止まり、5枚くれる' },
  mist: { n: '湯けむり玉', d: '1人の次の出目を3以下にする' }, half: { n: '割引券', d: '次に入る湯が半額になる' },
};
export const TICK = { ask: 12, roll: 25 };
const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pick = (a) => a[Math.floor(Math.random() * a.length)];
export const score = (B, i) => { const n = B.stamps[i].reduce((a, b) => a + b, 0); return n * 20 + (n === 5 ? 15 : 0) + B.coins[i]; };

export function create(turns) {
  return {
    turn: 0, turns, step: 'intro', pos: [0, 0, 0, 0], coins: [10, 10, 10, 10], stamps: [0, 0, 0, 0].map(() => [0, 0, 0, 0, 0]), items: [['geta'], ['pick'], ['soap'], ['half']].map((a, _, all) => [pick(all)[0]]),
    price: [10, 10, 10, 10, 10], traps: {}, slow: [0, 0, 0, 0], half: [0, 0, 0, 0], plus: [0, 0, 0, 0], dice: [0, 0, 0, 0], use: ['', '', '', ''], done: [0, 0, 0, 0], left: 0, cur: -1, ask: null, msg: null, n: 0, twice: 0,
    st: [0, 1, 2, 3].map(() => ({ win: 0, step: 0, red: 0, trap: 0, fall: 0, hit: 0, bath: 0, duel: 0 })), prev: [1, 2, 3, 4].map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((a) => a[1]),      // 1周目の順番はくじ引き
  };
}
/* 次の湯までの歩数（CPUの判断用） */
const nextBath = (B, i, from, cut) => { let n = cut ? CUT0 : NODES[from].next[0], d = 1; while (d < 30) { const k = NODES[n].k; if (k[0] === 'b' && !B.stamps[i][+k[1]]) return { d, b: +k[1] }; n = NODES[n].next[0]; d++; } return { d: 99, b: -1 }; };

/* CPU（と、時間切れの人の代わり）の選び方 */
export function autoRoll(B, i, level = 1) {
  const it = B.items[i]; if (!it.length || Math.random() > [0.25, 0.5, 0.75][level]) return {};
  const t = pick(it), nb = nextBath(B, i, B.pos[i], false), lead = [0, 1, 2, 3].filter((j) => j !== i).sort((a, b) => score(B, b) - score(B, a))[0];
  if (t === 'pick') return nb.d <= 6 ? { item: t, val: nb.d } : {};
  if (t === 'mist') return { item: t, to: lead };
  if (t === 'half') return B.half[i] ? {} : { item: t };
  return { item: t };
}
export function autoAnswer(B, i, q) {
  if (q.type === 'bath') return q.cost <= 24 || B.turn > B.turns - 2 ? 0 : 1;
  if (q.type === 'fork') { const a = nextBath(B, i, FORK, false), b = nextBath(B, i, FORK, true); return B.coins[i] < 6 ? pick([0, 1]) : a.d <= b.d ? 0 : 1; }
  return 0;
}

/* 進行。yield で { t:待つ秒 } か { roll:秒 } か { ask:秒 } か { game:true } を返し、親がそれに従って次へ進める。
   act.roll[i] に選んだ内容、act.ans に答えの番号を入れてもらう */
export function* run(B, act, names, resumed = false) {
  const say = (text, who = -1, tone = '') => { B.msg = { id: ++B.n, text, who, tone }; };
  const coin = (i, v) => { const was = B.coins[i]; B.coins[i] = Math.max(0, was + v); B.pop = { id: ++B.n, i, v: B.coins[i] - was }; return B.coins[i] - was; };
  const ask = function* (i, q) { act.ans = null; B.ask = { id: ++B.n, i, ...q }; yield { ask: TICK.ask }; const a = act.ans ?? autoAnswer(B, i, B.ask); B.ask = null; return Math.max(0, Math.min(q.op.length - 1, a)); };
  if (!resumed) { B.step = 'intro'; say('湯めぐり手形、はじまり！ 5つの名湯で はんこを集めよう', -1, 'good'); yield { t: 3.4 }; }

  const bath = function* (i, k) {
    if (B.stamps[i][k]) return;
    const b = BATHS[k], cost = Math.ceil(B.price[k] * (B.half[i] ? 0.5 : 1) * (B.turn === B.turns ? 0.5 : 1));
    if (B.coins[i] < cost) { say(`${b.name}：${cost}枚。コインが足りない…`, i, 'bad'); yield { t: 1.3 }; return; }
    const a = yield* ask(i, { type: 'bath', k, cost, text: `${b.name}に入る？ はんこ1つで20点`, op: [`入る（${cost}枚）`, 'やめておく'] });
    if (a !== 0) { say('また今度', i); yield { t: 0.7 }; return; }
    coin(i, -cost); B.half[i] = 0; B.stamps[i][k] = 1; B.price[k] += 3; B.st[i].bath++; B.bath = { id: ++B.n, i, k };
    say(`${b.name}のはんこを押した！`, i, 'stamp'); yield { t: 2.3 };
    if (B.stamps[i].every(Boolean)) { say('五湯めぐり達成！ ボーナス15点', i, 'good'); yield { t: 2.2 }; }
  };
  const EVENTS = [
    function* () { say('足湯サービス！ みんなに5枚', -1, 'good'); for (let j = 0; j < 4; j++) { coin(j, 5); yield { t: 0.28 }; } yield { t: 0.9 }; },
    function* (i) { const o = pick([0, 1, 2, 3].filter((j) => j !== i)); say(`${names(o)}と 場所が入れかわった！`, i, 'odd'); yield { t: 1.1 }; [B.pos[i], B.pos[o]] = [B.pos[o], B.pos[i]]; B.warp = ++B.n; yield { t: 1.5 }; },
    function* (i) { let n = B.pos[i], g = 0; do { n = NODES[n].next[0]; g++; } while (NODES[n].k[0] !== 'b' && g < 30); say(`アヒルに乗って ${BATHS[+NODES[n].k[1]].name}へ！`, i, 'good'); yield { t: 1.1 }; B.pos[i] = n; B.warp = ++B.n; yield { t: 1.4 }; yield* bath(i, +NODES[n].k[1]); },
    function* (i) { const top = [0, 1, 2, 3].sort((a, b) => B.coins[b] - B.coins[a])[0]; if (top === i) { say('番台さんに おすそわけ。5枚はらう', i, 'bad'); coin(i, -5); } else { say(`長者の${names(top)}から 6枚もらった！`, i, 'good'); const v = -coin(top, -6); yield { t: 0.5 }; coin(i, v); } yield { t: 1.8 }; },
    function* (i) { B.twice = 1; say('次のミニゲームは コイン2倍！', i, 'good'); yield { t: 2 }; },
    function* (i) { say('いい湯だな…コイン8枚を見つけた', i, 'good'); coin(i, 8); yield { t: 1.7 }; },
    function* (i) { const free = BATHS.map((_, k) => k).sort((a, b) => B.price[b] - B.price[a])[0]; B.price[free] = 6; say(`${BATHS[free].name}が 大安売り！ 6枚に`, i, 'good'); yield { t: 2 }; },
  ];
  const land = function* (i) {
    const k = NODES[B.pos[i]].k, big = B.turn > B.turns - 2 ? 2 : 1;
    if (k === 'c') { say(`湯だまりで ${3 * big}枚ひろった`, i, 'good'); coin(i, 3 * big); yield { t: 1.1 }; }
    else if (k === 'x') { B.st[i].red++; say(`つるっと すべって ${3 * big}枚おとした`, i, 'bad'); coin(i, -3 * big); yield { t: 1.2 }; }
    else if (k === 'i') { if (B.items[i].length >= 3) { say('持ち物がいっぱい。かわりに3枚もらった', i); coin(i, 3); } else { const t = pick(Object.keys(ITEMS)); B.items[i].push(t); say(`売店で「${ITEMS[t].n}」をもらった`, i, 'good'); } yield { t: 1.6 }; }
    else if (k === '?') { say('できごと マス！', i, 'odd'); yield { t: 0.9 }; yield* pick(EVENTS)(i); }
    else if (k === 'v') {
      const o = [0, 1, 2, 3].filter((j) => j !== i), c = yield* ask(i, { type: 'duel', text: 'サイコロ勝負！ だれと？ 負けたら7枚はらう', op: o.map((j) => names(j)), who: o }), e = o[c];
      let a, b; do { a = rint(1, 6); b = rint(1, 6); } while (a === b);
      B.duel = { id: ++B.n, i, o: e, a, b }; say(`${names(i)} 対 ${names(e)}！`, i, 'odd'); yield { t: 2.4 };
      const w = a > b ? i : e, l = w === i ? e : i, v = -coin(l, -7); coin(w, v); B.st[w].duel++; say(`${names(w)}の勝ち！ ${v}枚ゲット`, w, 'good'); yield { t: 1.8 }; B.duel = null;
    }
  };

  while (B.turn < B.turns) {
    B.turn++; B.step = 'roll'; B.done = [0, 0, 0, 0]; B.dice = [0, 0, 0, 0]; B.use = ['', '', '', '']; B.cur = -1; act.roll = [null, null, null, null];
    say(B.turn === B.turns ? '最後の1周！ 名湯がぜんぶ半額' : B.turn === B.turns - 1 ? 'のこり2周！ 湯だまりと すべる床が2倍' : `${B.turn}周目。サイコロを振ろう`, -1, B.turn > B.turns - 2 ? 'good' : '');
    yield { roll: TICK.roll };
    // 全員の選択を、同時に反映する
    const slow = B.slow.slice(); B.slow = [0, 0, 0, 0]; const two = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) {
      const a = act.roll[i] || {}, at = a.item ? B.items[i].indexOf(a.item) : -1; let v = rint(1, 6);
      if (at >= 0) {
        B.items[i].splice(at, 1); B.use[i] = a.item;
        if (a.item === 'geta') { two[i] = rint(1, 6); v += two[i]; }
        else if (a.item === 'pick') v = Math.max(1, Math.min(6, Math.round(+a.val) || 1));
        else if (a.item === 'soap') B.traps[B.pos[i]] = i;
        else if (a.item === 'half') B.half[i] = 1;
        else if (a.item === 'mist') { const t = [0, 1, 2, 3].includes(a.to) && a.to !== i ? a.to : (i + 1) % 4; slow[t] = 1; }
      } B.dice[i] = v;
    }
    for (let i = 0; i < 4; i++) { if (slow[i]) B.dice[i] = Math.min(3, B.dice[i]); B.dice[i] += B.plus[i]; }
    B.fog = slow; B.step = 'show'; B.shown = ++B.n; yield { t: 2 };
    const order = [0, 1, 2, 3].sort((a, b) => B.prev[a] - B.prev[b] || a - b); B.step = 'move';
    for (const i of order) {
      B.cur = i; B.left = B.dice[i]; say(`${names(i)}の番。${B.left}つ進む`, i); yield { t: 0.9 };
      while (B.left > 0) {
        const nx = NODES[B.pos[i]].next; let c = 0;
        if (nx.length > 1) c = yield* ask(i, { type: 'fork', text: 'わかれ道。どちらへ？', op: ['本通り（湯が2つ）', 'じごく谷（近道・すべる）'] });
        B.pos[i] = nx[c]; B.left--; B.st[i].step++; yield { t: 0.34 };
        const k = NODES[B.pos[i]].k, tr = B.traps[B.pos[i]];
        if (k === 's') { say('1周おめでとう！ 8枚もらった', i, 'good'); coin(i, 8); yield { t: 1 }; }
        if (k[0] === 'b') yield* bath(i, +k[1]);
        if (tr !== undefined && tr !== i) { delete B.traps[B.pos[i]]; B.left = 0; B.st[i].trap++; B.slip = { id: ++B.n, i }; say(`石けんで すってんころり！ ${names(tr)}に5枚`, i, 'bad'); const v = -coin(i, -5); yield { t: 1.1 }; coin(tr, v); yield { t: 0.9 }; }
      }
      yield* land(i); yield { t: 0.25 };
    }
    B.cur = -1; B.step = 'game'; B.plus = [0, 0, 0, 0]; say('ミニゲームの時間だ！', -1, 'odd'); yield { t: 1.3 };
    yield { game: true };                                    // 親がミニゲームを行い、reward() を呼んでから続ける
  }
  B.step = 'end';
}
/* ミニゲームの結果を反映する。1位は次のサイコロに＋2、2位は＋1 */
export function reward(B, ranks, gain, stats) {
  const g = gain.map((v) => v * (B.twice ? 2 : 1)); B.twice = 0; B.prev = ranks.slice(); g.forEach((v, i) => { B.coins[i] += v; if (ranks[i] === 1 && ranks.some((r) => r > 1)) B.st[i].win++; B.plus[i] = ranks[i] === 1 ? 2 : ranks[i] === 2 ? 1 : 0; });
  if (stats) stats.forEach((q, i) => { B.st[i].fall += q.fall; B.st[i].hit += q.hit; }); return g;
}
/* 最後の表彰。3つ選んで10点ずつ */
export function awards(B) {
  const A = [['win', 'ミニゲーム王', 'いちばん多く勝った'], ['step', '健脚賞', 'いちばん多く歩いた'], ['fall', 'ずぶぬれ賞', 'いちばん多くお湯に落ちた'], ['hit', '体を張ったで賞', 'いちばん多くぶつけられた'], ['red', 'つるつる賞', 'いちばん多くすべった'], ['duel', '勝負師賞', 'サイコロ勝負に強かった']];
  const list = A.map(([k, n, d]) => { const m = Math.max(...B.st.map((s) => s[k])); return { n, d, m, who: [0, 1, 2, 3].filter((i) => B.st[i][k] === m) }; }).filter((a) => a.m > 0 && a.who.length <= 2);
  const first = list.filter((a) => a.n === 'ミニゲーム王'), rest = list.filter((a) => a.n !== 'ミニゲーム王').map((a) => [Math.random(), a]).sort((a, b) => a[0] - b[0]).map((a) => a[1]); return [...rest.slice(0, 3 - first.length), ...first].map(({ n, d, who }) => ({ n, d, who }));
}
