// ============================================================
//  入試頻出の熟語 150 を問題にして、各ユニットに「熟語の修行」ステージとして配る
//  形式：英→日（e2j）、日→英（j2e）、語順（order）、聞き取り（listen）
//  ・まぎらわしい選択肢は、先頭または末尾の語が同じもの・意味が重なるものを避けて選ぶ（種を決めた乱数で毎回同じ）
// ============================================================
import { IDIOM_DATA } from './idiom_data.js?v=59';
import { seeded, hash } from '../core.js?v=59';

const AVOID_PAIRS = [['get to', 'arrive at / in'], ['come from', 'be from'], ['take care of', 'show A around B'], ['be used to', 'used to'], ['get used to', 'used to'], ['be used to', 'get used to'], ['be known as', 'be known to / be known for'], ['be known to / be known for', 'be famous for'], ['be filled with', 'be full of'], ['be filled with', 'be covered with'], ['be made of', 'be made from'], ['a few', 'a little'], ['at last', 'in the end'], ['at first', 'for the first time'], ['in short', 'for example'], ['in conclusion / in short', 'for example'], ['a cup of / a glass of', 'a piece of'], ['would like to', 'want to be'], ['would like', 'would like to'], ['want A to', 'would like to'], ['tell A to', 'ask A to'], ['want A to', 'tell A to'], ['want A to', 'ask A to'], ['have been to', 'have gone to'], ['take a rest (break)', 'take a bath / shower'], ['in the morning / afternoon / evening', 'at night / at noon'], ['turn right / left', 'on the right / left'], ['go to school / go home', 'go shopping / fishing / swimming'], ['begin (start) to', 'try to'], ['try to', 'decide to'], ['enjoy ~ing', 'finish ~ing'], ['finish ~ing', 'stop ~ing'], ['stop ~ing', 'keep ~ing'], ['how many', 'how much'], ['how many', 'How long'], ['how much', 'How long'], ['what time', 'How long'], ['be late for', 'be ready for'], ['die out', 'cut down'], ['cut down', 'throw away'], ['hear from', 'hear of (about)'], ['write to', 'hear from'], ['have to', "don't have to"], ['have to', 'be able to'], ['be going to', 'would like to'], ['stand up / sit down', 'get up'], ['get on / get off', 'get to']];
const AV = new Set(AVOID_PAIRS.flatMap(([a, b]) => [a + '|' + b, b + '|' + a]));
const toks = s => s.split(' ');
const clash = (a, b) => { if (AV.has(a.en + '|' + b.en)) return true; const A = toks(a.en), B = toks(b.en); return A[0] === B[0] || A[A.length - 1] === B[B.length - 1]; };
// 語順問題にしない熟語（A と B を入れかえても正しい文になるもの）
const NO_ORDER = new Set(['both A and B', 'not only A but also B', 'Which ~ better, A or B?', 'thank A for B']);
// 意味の型（〜を／〜に…で終わる、動詞、そのほか）。同じ型の誤答を優先して、形だけで消去できないようにする
const kind = ja => { const t = ja.replace(/（.*?）/g, ''); if (/(を|に|で|の|と|へ|から|ために|より|も|は)$/.test(t) || /^〜/.test(t) && /(て|で)$/.test(t)) return 'p'; if (/(する|ある|いる|れる|ない|だ|ぐ|く|る|う|つ|む|ぶ|す|ぬ|た|い)$/.test(t)) return 'v'; return 'a'; };
const mix = (r, arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export const IDIOMS_ALL = IDIOM_DATA.map(([en, ja, unit, ex, exJa]) => ({ en, ja, unit, gr: +unit[1], ex, exJa }));

function distract(w, r) {
  const pool = IDIOMS_ALL.filter(x => x.en !== w.en && !clash(w, x));
  const same = pool.filter(x => kind(x.ja) === kind(w.ja));
  const base = same.length >= 10 ? same : pool;
  const near = base.filter(x => Math.abs(x.gr - w.gr) <= 1);
  const src = near.length >= 8 ? near : base;
  const out = [];
  let g = 0;
  while (out.length < 3 && g++ < 300) { const x = src[Math.floor(r() * src.length)]; if (!x || out.includes(x) || out.some(o => clash(o, x))) continue; out.push(x); }
  return out;
}

export function idiomQs(list) {
  const qs = [];
  list.forEach(w => {
    const r = seeded(hash(w.en + 'idiom'));
    const word = { en: w.en, ja: w.ja };
    const d = distract(w, r);
    // 英→日
    { const o = mix(r, [w, ...d]); qs.push({ id: 'idm.' + w.en + '.e2j', t: 'choice', mode: 'e2j', q: w.en, o: o.map(x => x.ja), a: o.indexOf(w), g: 'idiom', st: 'VOC', word }); }
    // 日→英
    { const o = mix(r, [w, ...distract(w, r)]); qs.push({ id: 'idm.' + w.en + '.j2e', t: 'choice', mode: 'j2e', q: w.ja, o: o.map(x => x.en), a: o.indexOf(w), g: 'idiom', st: 'VOC', word }); }
    // 聞き取り（例文を聞いて、その中の熟語の意味を選ぶ）
    { const o = mix(r, [w, ...distract(w, r)]); qs.push({ id: 'idm.' + w.en + '.lis', t: 'listen', say: w.ex, p: '🎧 文の中の熟語の意味は？', o: o.map(x => x.ja), a: o.indexOf(w), g: 'idiom', st: 'LIS', word }); }
    // 語順（例文を並べる）
    const body = w.ex.slice(0, -1), end = w.ex.slice(-1), words = body.split(' ');
    if (words.length >= 4 && /[.?!]/.test(end) && !/[.?!]/.test(body) && !NO_ORDER.has(w.en)) qs.push({ id: 'idm.' + w.en + '.ord', t: 'order', w: words, ja: w.exJa, end, g: 'idiom', st: 'EXP', word });
  });
  return qs;
}

// 手元の教科書（中1）で、初出のユニットが確認できたもの。資料にある単元の割り当て（別ゲームの熟語データ）より、こちらを優先する。
// 単元の外（Stage Activity・コラム）で初めて出るものは、その直前のユニットに置いた。ここにないものは、資料の割り当てを仮に置いている（教科書では未確認）
export const PINNED = {
  'be good at': 'g1u2', 'after school': 'g1u3', 'a lot of': 'g1u4', 'how many': 'g1u4', 'a cup of / a glass of': 'g1u4', 'very much': 'g1u4',
  'enjoy ~ing': 'g1u5',
  'help A with B': 'g1u6', "Why don't we": 'g1u6', 'a little': 'g1u6',
  'look for': 'g1u7', 'look forward to': 'g1u7',
  'would like to': 'g1u8', 'would like': 'g1u8', 'try to': 'g1u8', 'for a long time': 'g1u8', 'in need': 'g1u8', "do one's best": 'g1u8', 'cheer up': 'g1u8',
  'take care of': 'g1u9', 'for the first time': 'g1u9', 'go shopping / fishing / swimming': 'g1u9', 'have a good time': 'g1u9',
  'at first': 'g1u10', 'take a rest (break)': 'g1u10', 'on one\'s way to': 'g1u10', 'be full of': 'g1u10', 'pick up': 'g1u10',
  'be interested in': 'g2u2',   // 中2の教科書の単語テスト資料（otayori55.com）で確認
};

// ユニットへ配る
export function addIdioms(TERMS) {
  const all = TERMS.flatMap(T => T.units).filter(U => !U.stage && U.q && U.nodes.some(n => n.type === 'prep'));
  const byId = new Map(all.map(U => [U.id, U]));
  const parts = new Map();
  IDIOMS_ALL.forEach(w => {
    const uid = PINNED[w.en] || w.unit;
    const U = byId.get(uid); if (!U) { console.warn('熟語のユニットがない', w.en, uid); return; }
    if (!parts.has(U)) parts.set(U, []);
    parts.get(U).push(w);
  });
  const report = {};
  parts.forEach((part, U) => {
    U.q.id = idiomQs(part);
    const vi = U.nodes.findIndex(n => n.id === U.id + '-v');
    const bi = vi >= 0 ? vi + 1 : U.nodes.findIndex(n => n.type === 'prep');
    const enemy = (U.nodes.find(n => n.type === 'battle') || {}).enemy;
    U.nodes.splice(bi, 0, { id: U.id + '-i', type: 'battle', title: `熟語の修行（${part.length}個）`, pool: [U.id + '.id'], n: 12, enemy, hp: 52, fresh: true });
    report[U.id] = part.length;
  });
  return report;
}
