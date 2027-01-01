/* すごろく「湯めぐり手形」のルール（計算だけ。画面も通信も知らない）。
   親の端末が run() を1歩ずつ進め、B をそのまま全員に配る。B は JSON にできる物だけで作る。

   町を回り、5つの名湯でコインを払って手形にはんこを押す。人が入った湯は値上がりする。
   町にときどき現れる仲間に声をかけ、なつけば2匹まで連れて歩ける。同じマスに止まった相手とはバトルして仲間を奪いあう。
   点 ＝ はんこ1つ20点 ＋ 5つ全部で15点 ＋ 仲間1匹15点 ＋ 持っているコイン ＋ ボーナス（宝船など。＋最後の表彰）

   実力：出目を見たあと、切り札で1つだけずらせる（ショートは1回、ほかは2回）／道具とバトルの読み合い／ミニゲーム
   差がつきすぎないためのしくみ：点の差が大きいほどバトルで力のおまけ／折り返しで、差が開いた最下位に差し入れ、1位は賞金首／
   最後の周は最下位の人が逆転ルールを選ぶ（どれも最大＋20点）／最後のミニゲームに宝船の点
   理不尽にしないためのしくみ：仲間を奪われるのは1周に1回まで／2匹目の仲間の力は＋1だけ／押したはんこは奪われない */
import { MAPS, mapOf } from './maps.js';
export { MAPS, mapOf };
export const BATHS = [
  { name: 'あか湯', c: '#d8443a', d: '肩こりに効く、赤い鉄の湯' }, { name: 'あお湯', c: '#3b76cf', d: 'つるつるになる、青い湯' },
  { name: 'みどり湯', c: '#3f9a5a', d: 'よもぎ香る、みどりの湯' }, { name: 'しろ湯', c: '#e9dfc8', d: 'まっ白な、にごり湯' }, { name: 'きん湯', c: '#e7b020', d: '町でいちばん豪華な湯' },
];
/* who: 相手を選ぶ道具 */
export const ITEMS = {
  geta: { n: '下駄ダッシュ', d: 'サイコロを2つ振る' }, pick: { n: 'ねらいの目', d: '出る目を自分で決める' }, half: { n: '割引券', d: '次に入る湯が半額になる' },
  soap: { n: '石けんワナ', d: '今いるマスに置く。踏んだ人はすべって止まり、5枚くれる' }, mist: { n: '湯けむり玉', d: '選んだ人の次の出目を3以下にする', who: 1 },
  hook: { n: '引きぬき状', d: '選んだ人の仲間を1匹もらう。いなければ5枚もらう', who: 1 }, gong: { n: '果たし状', d: '進んだあと、選んだ人とバトルする', who: 1 }, swap: { n: 'のれん返し', d: '進む前に、選んだ人と場所を入れかえる', who: 1 },
};
/* 仲間。町に1匹ずつしかいない。star: めずらしさ（なつきにくさ） pow: バトルで足される力 */
export const PALS = {
  duck: { n: 'アヒル隊長', star: 1, pow: 1, d: 'サイコロの目に＋1' }, cat: { n: 'まねきねこ', star: 1, pow: 1, d: '自分の番のはじめに3枚くれる' },
  frog: { n: '用心棒ガエル', star: 3, pow: 4, d: 'バトルに めっぽう強い' }, tanu: { n: 'いたずらだぬき', star: 2, pow: 2, d: '自分の番のはじめに、いちばんの金持ちから2枚くすねる' },
  ghost: { n: 'ゆげおばけ', star: 2, pow: 2, d: '湯けむり玉・引きぬき状・のれん返しを はね返す' }, crane: { n: '恩返しのツル', star: 2, pow: 2, d: '名湯の入湯料を4枚まけてくれる' },
  capy: { n: 'カピバラ親分', star: 2, pow: 2, d: 'ミニゲームのあとに3枚くれる' }, daru: { n: 'だるま先生', star: 3, pow: 3, d: 'すべる床と石けんで すべらない' },
};
/* 仲間1匹の点 / めずらしさごとの、なつく率（％） / おもてなしに払う枚数と、上がる率 / 逃げられた人が、次にもらうおまけ */
export const PAL_PT = 15, TAME = [0, 65, 50, 35], TREAT = { cost: 6, up: 25 }, LOVE = 20;
/* バトルの技。0は2に、2は1に、1は0に勝つ */
export const MOVES = [{ n: '桶アタック', s: '湯けむりに強い' }, { n: '手ぬぐい返し', s: '桶に強い' }, { n: '湯けむり隠れ', s: '手ぬぐいに強い' }], MOVE_POW = 3;
export const beats = (a, b) => (a - b + 3) % 3 === 1;
/* 最後の周の逆転ルール */
export const FINALS = [{ k: 'gold', n: '金のはんこ', d: '最後の周に最初に押した はんこが40点になる' }, { k: 'raid', n: '下剋上バトル', d: '自分より上の人にバトルで勝つと＋20点（1回だけ）' }, { k: 'festa', n: '仲間まつり', d: '仲間1匹が25点になる' }];
export const TICK = { ask: 12, roll: 25, fight: 9 }, QUICK = { ask: 10, roll: 18, fight: 8 }, TUNE = 6, LOOT = 6;
const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pick = (a) => a[Math.floor(Math.random() * a.length)];
export const score = (B, i) => { const n = B.stamps[i].reduce((a, b) => a + b, 0); return n * 20 + (n === 5 ? 15 : 0) + B.pals[i].length * (B.rule === 'festa' ? PAL_PT + 10 : PAL_PT) + B.coins[i] + B.bonus[i]; };
export const places = (B) => { const s = [0, 1, 2, 3].map((i) => score(B, i)); return s.map((v) => 1 + s.filter((w) => w > v).length); };
export const power = (B, i) => Math.max(0, ...B.pals[i].map((k) => PALS[k].pow)) + (B.pals[i].length > 1 ? 1 : 0);
/* 点で負けている人がもらう、バトルのおまけ。15点差で＋1、30点差で＋2 */
export const aid = (B, i, o) => Math.max(0, Math.min(2, Math.floor((score(B, o) - score(B, i)) / 15)));
/* この周に仲間を奪われた人からは、もう奪えない */
/* いま声をかけたら、なつく率。逃げられた数と、最下位の人にはおまけ */
export const tame = (B, i, k, treat = false) => Math.min(95, TAME[PALS[k].star] + (B.love ? B.love[i] : 0) + (places(B)[i] === 4 ? 10 : 0) + (treat ? TREAT.up : 0));
export const safe = (B, i) => B.safe[i] === B.turn;
/* n歩進んだ先。fork: 途中に分かれ道がある */
export function ahead(B, i, n) { const N = mapOf(B).nodes; let at = B.pos[i], fork = false; while (n-- > 0) { if (N[at].next.length > 1) fork = true; at = N[at].next[0]; } return { at, fork, k: N[at].k }; }
const mix = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((v) => v[1]);

/* ショートモード：4周だけ。サイコロに＋3、コインと道具を多めに持って始まり、待ち時間も短い。見せ場（仲間・バトル・中間報告・逆転・宝船）は全部入る */
export const SHORT = { turns: 4, plus: 3, coins: 16, speed: 1.25, king: 6, gift: 5, boat: [24, 12] }, LONG = { king: 10, gift: 8, boat: [30, 15] };
export function create(turns, map = 0, short = false) {
  const ten = short ? SHORT.coins : 10;
  return {
    short, map, adj: [0, 0, 0, 0].map(() => (short ? 1 : 2)), tn: null, safe: [0, 0, 0, 0], once: [0, 0, 0, 0], hist: [[], [], [], []], cue: null,
    turn: 0, turns, step: 'intro', pos: [0, 0, 0, 0], coins: [ten, ten, ten, ten], stamps: [0, 0, 0, 0].map(() => [0, 0, 0, 0, 0]), items: [0, 0, 0, 0].map(() => mix(['geta', 'pick', 'soap', 'half', 'gong']).slice(0, short ? 2 : 1)), pals: [[], [], [], []], love: [0, 0, 0, 0], meet: null, wild: {}, bonus: [0, 0, 0, 0], king: -1, rule: '', rep: null, fight: null, boat: null, call: [-1, -1, -1, -1],
    price: [10, 10, 10, 10, 10], traps: {}, slow: [0, 0, 0, 0], half: [0, 0, 0, 0], plus: [0, 0, 0, 0], dice: [0, 0, 0, 0], use: ['', '', '', ''], done: [0, 0, 0, 0], left: 0, cur: -1, ask: null, msg: null, n: 0, twice: 0,
    st: [0, 1, 2, 3].map(() => ({ win: 0, step: 0, red: 0, trap: 0, fall: 0, hit: 0, bath: 0, duel: 0, steal: 0 })), prev: [1, 2, 3, 4].map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((a) => a[1]),      // 1周目の順番はくじ引き
  };
}
/* 時間切れになった人のかわりの、無難な答え（CPUの考え方は brain.js） */
export function autoAnswer(B, i, q) {
  if (q.type === 'bath') return q.cost <= 24 || B.turn > B.turns - 2 ? 0 : 1;
  if (q.type === 'duel') return q.who.at(-1) < 0 ? q.who.length - 1 : pick(q.who.map((_, k) => k));
  if (q.type === 'loot') return q.best; if (q.type === 'pal') return q.op.length - 1; if (q.type === 'final') return rint(0, 2);
  return 0;
}

/* 進行。yield で { t:待つ秒 } か { roll:秒 } か { ask:秒 } か { fight:秒 } か { game:true } を返し、親がそれに従って次へ進める。
   act.roll[i] に選んだ内容、act.ans に答えの番号、act.pk[i] にバトルの技を入れてもらう */
export function* run(B, act, names, resumed = false) {
  const tick = B.short ? QUICK : TICK, V = B.short ? SHORT : LONG, MAP = mapOf(B), NODES = MAP.nodes, cue = (i, k) => { B.cue = { id: ++B.n, i, k }; };
  const sfx = (n, i = -1) => { B.se = { id: ++B.n, n, i }; };      // 音だけの合図
  const say = (text, who = -1, tone = '') => { B.msg = { id: ++B.n, text, who, tone }; };
  const coin = (i, v) => { const was = B.coins[i]; B.coins[i] = Math.max(0, was + v); B.pop = { id: ++B.n, i, v: B.coins[i] - was }; return B.coins[i] - was; };
  const ask = function* (i, q) { act.ans = null; B.ask = { id: ++B.n, i, ...q }; yield { ask: tick.ask }; const a = act.ans ?? autoAnswer(B, i, B.ask); B.ask = null; return Math.max(0, Math.min(q.op.length - 1, a)); };
  if (!resumed) { B.step = 'intro'; say(`「${MAP.n}」へようこそ！ 5つの名湯で はんこを集めよう`, -1, 'good'); yield { t: 2.8 }; if (B.map) { say(MAP.d, -1, 'odd'); yield { t: 2.4 }; } }

  const bath = function* (i, k) {
    if (B.stamps[i][k]) return;
    const b = BATHS[k], cost = Math.max(1, Math.ceil(B.price[k] * (B.half[i] ? 0.5 : 1) * (B.turn === B.turns ? 0.5 : 1)) - (B.pals[i].includes('crane') ? 4 : 0)), gold = B.rule === 'gold' && !B.once[i];
    if (B.coins[i] < cost) { say(`${b.name}：${cost}枚。コインが足りない…`, i, 'bad'); yield { t: 1.3 }; return; }
    const a = yield* ask(i, { type: 'bath', k, cost, text: `${b.name}に入る？ はんこ1つで${gold ? 40 : 20}点`, op: [`入る（${cost}枚）`, 'やめておく'] });
    if (a !== 0) { say('また今度', i); yield { t: 0.7 }; return; }
    coin(i, -cost); B.half[i] = 0; B.stamps[i][k] = 1; if (gold) { B.bonus[i] += 20; B.once[i] = 1; } B.price[k] += 3; B.st[i].bath++; B.bath = { id: ++B.n, i, k };
    say(`${b.name}のはんこを押した！`, i, 'stamp'); cue(i, 'stamp'); yield { t: 2.3 };
    if (B.stamps[i].every(Boolean)) { say('五湯めぐり達成！ ボーナス15点', i, 'good'); yield { t: 2.2 }; }
  };
  const EVENTS = [
    function* () { sfx('steam'); say('足湯サービス！ みんなに5枚', -1, 'good'); for (let j = 0; j < 4; j++) { coin(j, 5); yield { t: 0.28 }; } yield { t: 0.9 }; },
    function* (i) { const o = pick([0, 1, 2, 3].filter((j) => j !== i)); say(`${names(o)}と 場所が入れかわった！`, i, 'odd'); yield { t: 1.1 }; [B.pos[i], B.pos[o]] = [B.pos[o], B.pos[i]]; B.warp = ++B.n; yield { t: 1.5 }; },
    function* (i) { let n = B.pos[i], g = 0; do { n = NODES[n].next[0]; g++; } while (NODES[n].k[0] !== 'b' && g < 30); say(`アヒルに乗って ${BATHS[+NODES[n].k[1]].name}へ！`, i, 'good'); yield { t: 1.1 }; B.pos[i] = n; B.warp = ++B.n; yield { t: 1.4 }; yield* bath(i, +NODES[n].k[1]); },
    function* (i) { const top = [0, 1, 2, 3].sort((a, b) => B.coins[b] - B.coins[a])[0]; if (top === i) { say('番台さんに おすそわけ。5枚はらう', i, 'bad'); coin(i, -5); } else { say(`長者の${names(top)}から 6枚もらった！`, i, 'good'); const v = -coin(top, -6); yield { t: 0.5 }; coin(i, v); } yield { t: 1.8 }; },
    function* (i) { B.twice = 1; say('次のミニゲームは コイン2倍！', i, 'good'); yield { t: 2 }; },
    function* (i) { say('いい湯だな…コイン8枚を見つけた', i, 'good'); coin(i, 8); yield { t: 1.7 }; },
    function* (i) { const free = BATHS.map((_, k) => k).sort((a, b) => B.price[b] - B.price[a])[0]; B.price[free] = 6; say(`${BATHS[free].name}が 大安売り！ 6枚に`, i, 'good'); yield { t: 2 }; },
    function* (i) { const k = Object.values(B.wild)[0] || pick(free()); if (!k) { say('お祭りだ！ みんなに4枚', -1, 'good'); for (let j = 0; j < 4; j++) coin(j, 4); yield { t: 1.8 }; return; } let n = B.pos[i], g = rint(3, 6); while (g-- > 0 || 'sb'.includes(NODES[n].k[0]) || (n in B.wild && B.wild[n] !== k)) n = NODES[n].next[0]; for (const q of Object.keys(B.wild)) if (B.wild[q] === k) delete B.wild[q]; B.wild[n] = k; sfx('lottery', i); say(`光る足あとを発見！ この先に ${PALS[k].n}がいる…！`, i, 'good'); yield { t: 2.2 }; },
    function* (i) { const r = places(B), low = [0, 1, 2, 3].filter((j) => r[j] === Math.max(...r)); say(`番台さんの差し入れ！ いま最下位の${low.map(names).join('・')}に10枚`, low[0], 'good'); for (const j of low) { coin(j, 10); yield { t: 0.4 }; } yield { t: 1.4 }; },
  ];
  const free = () => Object.keys(PALS).filter((k) => !B.pals.some((a) => a.includes(k)) && !Object.values(B.wild).includes(k));
  const ok = (n) => !'sb'.includes(NODES[n].k[0]) && !(n in B.wild) && !B.pos.includes(n);
  /* 現れる場所。near: 半分くらいは、まだ仲間のいない人の少し先に現れる */
  const spot = (near) => { const lone = [0, 1, 2, 3].filter((i) => !B.pals[i].length); if (near && lone.length && Math.random() < 0.6) { let n = B.pos[pick(lone)], g = rint(2, B.short ? 8 : 6); while (g-- > 0) n = NODES[n].next[0]; if (ok(n)) return n; } return pick(NODES.map((_, n) => n).filter(ok)); };
  /* B.meet は、みんなの画面に出す演出の合図。try: ドキドキ / got: 仲間になった / gone: 逃げられた */
  const show = (st, i, k, more = {}) => { B.meet = { id: ++B.n, st, i, k, ...more }; };
  /* 町にいる仲間に出会った。声をかけて、なつけば仲間になる。逃げられると別の場所へ行くが、次はなつきやすい */
  const meet = function* (i, n) {
    const k = B.wild[n], P = PALS[k], rich = B.coins[i] >= TREAT.cost, p = [tame(B, i, k), tame(B, i, k, true)], op = ['声をかける', 'おもてなし', '見送る'], sub = [`なつく率 ${p[0]}%`, `${TREAT.cost}枚で ${p[1]}%`, 'また今度']; if (!rich) { op.splice(1, 1); sub.splice(1, 1); }
    const a = yield* ask(i, { type: 'meet', pal: k, rich, text: `${P.n}に 出会った！`, op, sub2: sub }); if (a === op.length - 1) { say('そっと 見送った', i); yield { t: 0.7 }; return; }
    const treat = rich && a === 1; if (treat) coin(i, -TREAT.cost); show('try', i, k); say(`${P.n}に ${treat ? 'おもてなし！' : '声をかけた！'} 気持ちは とどくか…？`, i, 'odd'); yield { t: 2.6 };
    if (Math.random() * 100 < p[treat ? 1 : 0]) { delete B.wild[n]; if (!(yield* join(i, k))) B.wild[n] = k; return; }
    (B.love ||= [0, 0, 0, 0])[i] += LOVE; delete B.wild[n]; B.wild[spot()] = k; show('gone', i, k); say(`${P.n}は 逃げてしまった… 次は なつきやすいぞ（＋${LOVE}%）`, i, 'bad'); yield { t: 2.2 };
  };
  /* 仲間を連れていく。いっぱいなら、だれかと交代する */
  const join = function* (i, k) {
    const won = function* () { if (B.love) B.love[i] = 0; cue(i, 'take'); show('got', i, k); say(`${PALS[k].n}が仲間になった！ ${PALS[k].d}`, i, 'good'); yield { t: 3.8 }; return true; }; if (B.pals[i].length < 2) { B.pals[i].push(k); return yield* won(); }
    const own = B.pals[i], a = yield* ask(i, { type: 'pal', pal: k, text: `${PALS[k].n}が なついた！ だれと交代する？（${PALS[k].d}）`, op: [...own.map((q) => PALS[q].n), '交代しない'], pals: own.slice() });
    if (a > 1) { say('また会おうね', i); yield { t: 0.6 }; return false; } own[a] = k; return yield* won();
  };
  /* 仲間がoからiへ移る。いっぱいなら、いちばん力の弱い仲間と取りかえる */
  const take = (i, o, k) => { B.pals[o].splice(B.pals[o].indexOf(k), 1); let back = ''; if (B.pals[i].length > 1) { const w = B.pals[i].slice().sort((a, b) => PALS[a].pow - PALS[b].pow)[0]; B.pals[i].splice(B.pals[i].indexOf(w), 1); B.pals[o].push(w); back = w; } B.pals[i].push(k); B.safe[o] = B.turn; B.st[i].steal++; cue(...(Math.random() < 0.5 ? [i, 'take'] : [o, 'robbed'])); B.stole = { id: ++B.n, i, o, k }; return back; };
  /* バトル：2人が同時に技を選び、サイコロ＋仲間の力＋技の相性＋順位のおまけ で競う */
  const battle = function* (i, o) {
    act.pk = [null, null, null, null]; const w = [i, o]; B.fight = { id: ++B.n, w, st: 'pick', ok: [0, 0], pw: w.map((q) => power(B, q)), aid: [aid(B, i, o), aid(B, o, i)], safe: w.map((q) => safe(B, q)) }; say(`${names(i)} 対 ${names(o)}！ 技を選べ！`, i, 'odd'); cue(Math.random() < 0.6 ? i : o, 'fight'); yield { fight: tick.fight };
    const F = B.fight, h = w.map((q) => act.pk[q] ?? rint(0, 2)); let d, s; do { d = [rint(1, 6), rint(1, 6)]; s = [0, 1].map((q) => d[q] + F.pw[q] + F.aid[q] + (beats(h[q], h[1 - q]) ? MOVE_POW : 0)); } while (s[0] === s[1]);
    w.forEach((q, k) => { const r = beats(h[k], h[1 - k]) ? 1 : h[0] === h[1] ? 0 : -1; B.hist[q].push([h[k], r]); if (B.hist[q].length > 14) B.hist[q].shift(); });      // 技の癖を読むための、みんなが見た記録
    Object.assign(F, { id: ++B.n, st: 'show', h, d, s, win: s[0] > s[1] ? 0 : 1 }); say(h[0] === h[1] ? '技は あいこ！ サイコロで決着だ' : `${MOVES[h[beats(h[0], h[1]) ? 0 : 1]].n}が きまった！`, -1, 'odd'); yield { t: 4.2 };
    const a = w[F.win], b = w[1 - F.win]; B.st[a].duel++; const king = b === B.king, raid = B.rule === 'raid' && !B.once[a] && score(B, b) > score(B, a), had = safe(B, b) ? [] : B.pals[b].slice(), pay = Math.min(LOOT, B.coins[b]), op = had.map((k) => `${PALS[k].n}`); op.push(`コイン${pay}枚`);
    let c = op.length - 1; if (op.length > 1) { B.fight.st = 'loot'; c = yield* ask(a, { type: 'loot', text: '勝った！ 何をもらう？', op, pals: had, best: had.length ? had.map((k, n) => [PALS[k].pow, n]).sort((x, y) => y[0] - x[0])[0][1] : 0 }); } B.fight = null;
    if (c < had.length) { const back = take(a, b, had[c]); say(`${names(a)}が ${PALS[had[c]].n}を奪った！${back ? `（${PALS[back].n}と交換）` : ''}`, a, 'good'); yield { t: 2.1 }; } else { const v = -coin(b, -pay); cue(...(Math.random() < 0.5 ? [a, 'win'] : [b, 'lose'])); yield { t: 0.4 }; coin(a, v); say(v ? `${names(a)}の勝ち！ ${v}枚もらった` : `${names(a)}の勝ち！ でも相手のさいふは からっぽ`, a, 'good'); yield { t: 1.7 }; }
    if (raid) { B.once[a] = 1; B.bonus[a] += 20; B.gain = { id: ++B.n, i: a, v: 20 }; say(`下剋上 成功！ ${names(a)}に ＋20点！`, a, 'stamp'); yield { t: 2.3 }; }
    if (king) { coin(a, V.king); say(`賞金首を たおした！ 賞金${V.king}枚`, a, 'good'); yield { t: 1.7 }; crown(); }
  };
  const crown = () => { const r = places(B), t = [0, 1, 2, 3].filter((i) => r[i] === 1); B.king = t.length === 1 && B.turn > B.turns / 2 ? t[0] : -1; };
  /* 1マスずつ進む。通ったマスの名湯・仲間・ワナなどが効く */
  const go = function* (i) {
    while (B.left > 0) {
      const nx = NODES[B.pos[i]].next; let c = 0;
      if (nx.length > 1) c = yield* ask(i, { type: 'fork', text: 'わかれ道。どちらへ？', op: [`本通り（湯${MAP.baths}つ）`, MAP.cutName], sub2: ['ゆっくり回る', MAP.cutSub] });
      B.pos[i] = nx[c]; B.left--; B.st[i].step++; yield { t: B.short ? 0.25 : 0.32 };
      const k = NODES[B.pos[i]].k, tr = B.traps[B.pos[i]];
      if (B.wild[B.pos[i]]) yield* meet(i, B.pos[i]);
      if (k === 's') { sfx('lap', i); say('1周おめでとう！ 8枚もらった', i, 'good'); coin(i, 8); yield { t: 1 }; }
      if (k[0] === 'b') yield* bath(i, +k[1]);
      if (tr !== undefined && tr !== i && !B.pals[i].includes('daru')) { delete B.traps[B.pos[i]]; B.left = 0; B.st[i].trap++; B.slip = { id: ++B.n, i }; sfx('slide', i); say(`石けんで すってんころり！ ${names(tr)}に5枚`, i, 'bad'); const v = -coin(i, -5); yield { t: 1.1 }; coin(tr, v); yield { t: 0.9 }; }
    }
  };
  const land = function* (i, again) {
    const k = NODES[B.pos[i]].k, big = B.turn > B.turns - 2 ? 2 : 1;
    if (k === 'c') { say(`湯だまりで ${3 * big}枚ひろった`, i, 'good'); coin(i, 3 * big); yield { t: 1.1 }; }
    else if (k === 'x' && B.pals[i].includes('daru')) { say('だるま先生のおかげで すべらなかった！', i, 'good'); yield { t: 1.2 }; }
    else if (k === 'x') { B.st[i].red++; sfx('slide', i); say(`つるっと すべって ${3 * big}枚おとした`, i, 'bad'); coin(i, -3 * big); if (Math.random() < 0.4) cue(i, 'slip'); yield { t: 1.2 }; }
    else if (k === 'i') { if (B.items[i].length >= 3) { say('持ち物がいっぱい。かわりに3枚もらった', i); coin(i, 3); } else { const r = places(B)[i], t = pick(r === 1 ? ['geta', 'pick', 'half', 'soap'] : r < 4 ? Object.keys(ITEMS) : ['hook', 'gong', 'swap', 'hook', 'mist', 'pick']); B.items[i].push(t); sfx('shop', i); say(`売店で「${ITEMS[t].n}」をもらった`, i, 'good'); } yield { t: 1.6 }; }
    else if (k === 'y' && !again) { sfx('slide', i); say('つるっ！ 氷で 2マス先へ', i, 'odd'); B.st[i].red++; yield { t: 1 }; B.left = 2; yield* go(i); yield* land(i, true); return; }
    else if (k === 'z') { say('ドカーン！ 噴火で みんな飛ばされた！', i, 'bad'); B.boom = { id: ++B.n }; yield { t: 1.2 }; const to = mix(NODES.map((_, n) => n).filter((n) => NODES[n].k !== 'z')); for (let j = 0; j < 4; j++) B.pos[j] = to[j]; B.warp = ++B.n; yield { t: 1.8 }; }
    else if (k === 'w') {
      sfx('lottery', i); let got = false; say('くじ引き ガラガラ…', i, 'odd'); yield { t: 1.3 }; const u = Math.random(), left = free();
      if (u < 0.2) { say('大当たり！ 12枚', i, 'good'); coin(i, 12); } else if (u < 0.45 && B.items[i].length < 3) { const t = pick(Object.keys(ITEMS)); B.items[i].push(t); sfx('item', i); say(`当たり！ 「${ITEMS[t].n}」をもらった`, i, 'good'); } else if (u < 0.53 && left.length && B.pals[i].length < 2) { say('と、特賞だー！！', i, 'stamp'); yield { t: 1.3 }; yield* join(i, pick(left)); got = true; } else if (u < 0.9) { say('小当たり！ 5枚', i, 'good'); coin(i, 5); } else { say('はずれ… ちり紙のかわりに1枚', i, 'bad'); coin(i, 1); }
      if (!got) yield { t: 1.6 };
    }
    else if (k === '?') { say('できごと マス！', i, 'odd'); yield { t: 0.9 }; yield* pick(EVENTS)(i); }
    const all = [0, 1, 2, 3].filter((j) => j !== i), here = all.filter((j) => B.pos[j] === B.pos[i]), to = B.call[i]; B.call[i] = -1;
    if (to >= 0) { say(`${names(to)}に 果たし状！`, i, 'odd'); yield { t: 1.1 }; yield* battle(i, to); }
    else if (k === 'v' || (here.length && k !== 's')) { const o = k === 'v' ? all : [...here, -1], c = yield* ask(i, { type: 'duel', text: k === 'v' ? 'バトルのマス！ だれに挑む？' : 'ばったり会った！ バトルする？', op: o.map((j) => (j < 0 ? 'やめておく' : names(j))), who: o }); if (o[c] >= 0) yield* battle(i, o[c]); }
  };

  while (B.turn < B.turns) {
    B.turn++; const half = Math.floor(B.turns / 2) + 1; B.cur = -1;
    if (B.turn === half || B.turn === B.turns) {          // 折り返しの中間報告と、最後の周の前の発表
      B.step = 'report'; crown(); const last = B.turn === B.turns, r = places(B), low = [0, 1, 2, 3].filter((i) => r[i] === Math.max(...r)), top = [0, 1, 2, 3].filter((i) => r[i] === 1); B.rep = { id: ++B.n, last, sc: [0, 1, 2, 3].map((i) => score(B, i)), r };
      say(last ? `いよいよ最後の周！ いまの1位は ${top.map(names).join('・')}` : `中間報告！ いまの1位は ${top.map(names).join('・')}`, top[0], 'odd'); yield { t: 5 };
      const far = Math.max(...B.rep.sc) - Math.min(...B.rep.sc); if (far >= 20 && !last) { const hook = far >= 35; for (const i of low) { if (hook && B.items[i].length < 3) B.items[i].push('hook'); coin(i, V.gift); } say(`追い上げの差し入れ！ ${low.map(names).join('・')}に ${V.gift}枚${hook ? 'と「引きぬき状」' : ''}`, low[0], 'good'); yield { t: 2.6 }; }
      if (B.king >= 0 && !last) { say(`${names(B.king)}は 今から賞金首！ バトルで倒すと賞金${V.king}枚`, B.king, 'bad'); yield { t: 2.8 }; }
      if (last) { const w = pick(low), c = yield* ask(w, { type: 'final', text: '最下位の特権！ 最後の周の 逆転ルールを選んで', op: FINALS.map((f) => f.n), sub: FINALS.map((f) => f.d) }); B.rule = FINALS[c].k; say(`逆転ルール「${FINALS[c].n}」！ ${FINALS[c].d}`, w, 'stamp'); yield { t: 3.4 }; say(`最後のミニゲームには 宝船！ 1位は${V.boat[0]}点、2位は${V.boat[1]}点`, -1, 'good'); yield { t: 3.4 }; }
      B.rep = null; if (last) cue(pick([0, 1, 2, 3]), 'last'); else if (B.king >= 0) cue(B.king, 'king');
    }
    crown(); { const come = mix(free()).slice(0, Math.max(0, MAP.wild - Object.keys(B.wild).length)); if (come.length) { for (const k of come) B.wild[spot(true)] = k; B.step = 'news'; sfx('steam'); say(`仲間の気配…！ 町に ${come.map((k) => `${PALS[k].n}（${'★'.repeat(PALS[k].star)}）`).join('と')}が現れた！`, -1, 'good'); yield { t: 3.3 }; } }
    B.step = 'roll'; B.done = [0, 0, 0, 0]; B.dice = [0, 0, 0, 0]; B.use = ['', '', '', '']; B.cur = -1; act.roll = [null, null, null, null]; if (B.short) B.plus = B.plus.map((v) => v + SHORT.plus);
    say(B.turn === B.turns ? '最後の1周！ 名湯がぜんぶ半額。宝船も待ってるぞ' : B.turn === B.turns - 1 ? 'のこり2周！ 湯だまりと すべる床が2倍' : `${B.turn}周目。サイコロを振ろう`, -1, B.turn > B.turns - 2 ? 'good' : '');
    yield { roll: tick.roll };
    // 全員の選択を、同時に反映する
    const slow = [0, 0, 0, 0], hooks = []; B.call = [-1, -1, -1, -1]; const two = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) {
      const a = act.roll[i] || {}, at = a.item ? B.items[i].indexOf(a.item) : -1; let v = rint(1, 6);
      if (at >= 0) {
        B.items[i].splice(at, 1); B.use[i] = a.item;
        if (a.item === 'geta') { two[i] = rint(1, 6); v += two[i]; }
        else if (a.item === 'pick') v = Math.max(1, Math.min(6, Math.round(+a.val) || 1));
        else if (a.item === 'soap') B.traps[B.pos[i]] = i;
        else if (a.item === 'half') B.half[i] = 1;
        else { const t = [0, 1, 2, 3].includes(a.to) && a.to !== i ? a.to : (i + 1) % 4; if (a.item === 'mist') { if (!B.pals[t].includes('ghost')) slow[t] = 1; } else if (a.item === 'gong') B.call[i] = t; else hooks.push([a.item, i, t]); }
      } B.dice[i] = v;
    }
    for (let i = 0; i < 4; i++) { if (slow[i]) B.dice[i] = Math.min(3, B.dice[i]); if (B.pals[i].includes('duck')) B.plus[i]++; B.dice[i] += B.plus[i]; }
    if (B.use.includes('mist')) sfx('steam'); B.fog = slow; B.step = 'show'; B.shown = ++B.n; yield { t: 2 };
    for (let i = 0; i < 4; i++) if (B.use[i] === 'mist') { const t = act.roll[i].to; if (B.pals[t] && B.pals[t].includes('ghost')) { say(`ゆげおばけが ${names(t)}を湯けむり玉から守った！`, t, 'good'); yield { t: 1.5 }; } }
    for (const [what, i, t] of hooks) {
      if (B.pals[t].includes('ghost')) { say(`${names(i)}の「${ITEMS[what].n}」を ゆげおばけが はね返した！`, t, 'good'); yield { t: 1.7 }; }
      else if (what === 'swap') { say(`のれん返し！ ${names(i)}と${names(t)}が入れかわる`, i, 'odd'); yield { t: 1 }; [B.pos[i], B.pos[t]] = [B.pos[t], B.pos[i]]; B.warp = ++B.n; yield { t: 1.5 }; }
      else if (B.pals[t].length && !safe(B, t)) { const k = B.pals[t].slice().sort((a, b) => PALS[b].pow - PALS[a].pow)[0], back = take(i, t, k); say(`${names(i)}が ${names(t)}の${PALS[k].n}を引きぬいた！${back ? `（${PALS[back].n}と交換）` : ''}`, i, 'odd'); yield { t: 2.1 }; }
      else { const v = -coin(t, -5); coin(i, v); say(`奪える仲間がいない！ かわりに ${v}枚もらった`, i, 'good'); yield { t: 1.4 }; }
    }
    /* 切り札：出目を見てから、1つだけずらせる。みんな同時に決める */
    if (B.adj.some(Boolean)) {
      act.tn = [1, 1, 1, 1]; B.step = 'tune'; B.tn = { id: ++B.n, ok: B.adj.map((v) => (v ? 0 : 1)) }; say('出目を見て 作戦タイム！', -1, 'odd'); yield { tune: TUNE }; B.tn = null;
      const who = [0, 1, 2, 3].filter((i) => B.adj[i] && act.tn[i] !== 1); for (const i of who) { const d = B.dice[i]; B.dice[i] = Math.max(1, d + act.tn[i] - 1); B.adj[i]--; }
      if (who.length) { B.step = 'hold'; B.tuned = { id: ++B.n, v: act.tn.map((v, i) => (who.includes(i) ? v - 1 : 0)) }; say(`切り札！ ${who.map((i) => `${names(i)}は${B.dice[i]}`).join('、')}に変えた`, -1, 'good'); yield { t: 1.7 }; }
    }
    const order = [0, 1, 2, 3].sort((a, b) => B.prev[a] - B.prev[b] || a - b); B.step = 'move';
    for (const i of order) {
      B.cur = i; B.left = B.dice[i]; say(`${names(i)}の番。${B.left}つ進む`, i); yield { t: 0.9 };
      if (B.pals[i].includes('cat')) { coin(i, 3); say('まねきねこが 3枚まねいた', i, 'good'); yield { t: 0.9 }; }
      if (B.pals[i].includes('tanu')) { const o = [0, 1, 2, 3].filter((j) => j !== i).sort((a, b) => B.coins[b] - B.coins[a])[0], v = -coin(o, -2); if (v) { yield { t: 0.3 }; coin(i, v); say(`いたずらだぬきが ${names(o)}から ${v}枚くすねた`, i, 'odd'); yield { t: 1.1 }; } }
      yield* go(i);
      yield* land(i); yield { t: 0.25 };
    }
    B.cur = -1; B.step = 'game'; B.plus = [0, 0, 0, 0]; say(B.turn === B.turns ? '最後のミニゲーム！ 勝てば宝船だ！' : 'ミニゲームの時間だ！', -1, 'odd'); yield { t: B.turn === B.turns ? 2.4 : 1.3 };
    yield { game: true };                                    // 親がミニゲームを行い、reward() を呼んでから続ける
  }
  B.step = 'end';
}
/* ミニゲームの結果を反映する。1位は次のサイコロに＋2、2位は＋1 */
export function reward(B, ranks, gain, stats) {
  const r = places(B), draw = ranks.every((q) => q === 1), g = gain.map((v, i) => v * (B.twice ? 2 : 1) + (B.pals[i].includes('capy') ? 3 : 0));
  B.boat = B.turn === B.turns && !draw ? ranks.map((q) => (B.short ? SHORT : LONG).boat[q - 1] || 0) : null; if (B.boat) B.boat.forEach((v, i) => { B.bonus[i] += v; });      // 宝船
  B.twice = 0; B.prev = ranks.slice(); g.forEach((v, i) => { B.coins[i] += v; if (ranks[i] === 1 && ranks.some((r) => r > 1)) B.st[i].win++; B.plus[i] = (ranks[i] === 1 ? 2 : ranks[i] === 2 ? 1 : 0) + (r[i] === 4 ? 1 : 0); });
  if (stats) stats.forEach((q, i) => { B.st[i].fall += q.fall; B.st[i].hit += q.hit; }); return g;
}
/* 最後の表彰。3つ選んで10点ずつ */
export function awards(B) {
  const A = [['win', 'ミニゲーム王', 'いちばん多く勝った'], ['step', '健脚賞', 'いちばん多く歩いた'], ['fall', 'ずぶぬれ賞', 'いちばん多くお湯に落ちた'], ['hit', '体を張ったで賞', 'いちばん多くぶつけられた'], ['red', 'つるつる賞', 'いちばん多くすべった'], ['duel', 'バトル王', 'いちばん多くバトルに勝った'], ['steal', '引きぬき名人', 'いちばん多く仲間を奪った']];
  const list = A.map(([k, n, d]) => { const m = Math.max(...B.st.map((s) => s[k])); return { n, d, m, who: [0, 1, 2, 3].filter((i) => B.st[i][k] === m) }; }).filter((a) => a.m > 0 && a.who.length <= 2);
  const first = list.filter((a) => a.n === 'ミニゲーム王'), rest = list.filter((a) => a.n !== 'ミニゲーム王').map((a) => [Math.random(), a]).sort((a, b) => a[0] - b[0]).map((a) => a[1]); return [...rest.slice(0, 3 - first.length), ...first].map(({ n, d, who }) => ({ n, d, who }));
}
