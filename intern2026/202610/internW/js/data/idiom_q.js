// ============================================================
//  入試頻出の熟語 150 を問題にして、各ユニットに「熟語の修行」ステージとして配る
//  形式：英→日（e2j）、日→英（j2e）、語順（order）、聞き取り（listen）
//  ・まぎらわしい選択肢は、先頭または末尾の語が同じもの・意味が重なるものを避けて選ぶ（種を決めた乱数で毎回同じ）
// ============================================================
import { IDIOM_DATA } from './idiom_data.js?v=43';
import { seeded, hash } from '../core.js?v=43';

const AVOID_PAIRS = [['get to', 'arrive at'], ['look after', 'take care of'], ['look up', 'look into'], ['wake up', 'get up'], ['be used to', 'get used to'], ['be used to', 'used to'], ['get used to', 'used to'], ['be known as', 'be known to'], ['in time', 'on time'], ['be afraid of', 'be worried about'], ['be made of', 'be made from'], ['a few', 'a little'], ['at last', 'in the end'], ['at first', 'for the first time'], ['by the way', 'for example'], ['such as', 'for example'], ['one day', 'in the future'], ['right away', 'as soon as possible'], ['all the time', 'every day'], ['thanks to', 'because of'], ['for a while', 'for a long time']];
const AV = new Set(AVOID_PAIRS.flatMap(([a, b]) => [a + '|' + b, b + '|' + a]));
const toks = s => s.split(' ');
const clash = (a, b) => { if (AV.has(a.en + '|' + b.en)) return true; const A = toks(a.en), B = toks(b.en); return A[0] === B[0] || A[A.length - 1] === B[B.length - 1]; };
// 語順問題にしない熟語（A と B を入れかえても正しい文になるもの）
const NO_ORDER = new Set(['both A and B', 'either A or B', 'not only A but also B', 'such as', 'as well as', 'instead of', 'on the other hand', 'as a result']);
// 意味の型（〜を／〜に…で終わる、動詞、そのほか）。同じ型の誤答を優先して、形だけで消去できないようにする
const kind = ja => { const t = ja.replace(/（.*?）/g, ''); if (/(を|に|で|の|と|へ|から|ために|より|も|は)$/.test(t) || /^〜/.test(t) && /(て|で)$/.test(t)) return 'p'; if (/(する|ある|いる|れる|ない|だ|ぐ|く|る|う|つ|む|ぶ|す|ぬ|た|い)$/.test(t)) return 'v'; return 'a'; };
const mix = (r, arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export const IDIOMS_ALL = IDIOM_DATA.map(([en, ja, gr, ex, exJa]) => ({ en, ja, gr, ex, exJa }));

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

// 教科書（2025年度版）の単語テスト資料で、そのユニットの熟語だと日本語訳と語数から確かめられたもの（その資料が公開されているのは 中1 Unit0〜4、中2 Unit2〜3、中3 Unit0〜3 のみ）。
// 資料は日本語訳と語数だけで英語は載っていないため、訳と語数が合うものに限る。ここにないものは、学年のユニットに均等に配る
export const PINNED = {
  g1u2: ['be good at', 'Here you are'],
  g1u3: ['after school'],
  g1u4: ['a lot of', 'look at', 'every day'],
  g2u2: ['be interested in'],
  g3u3: ['as a result', 'instead of'],
};

// ユニットへ配る：確かめられたものはそのユニットへ。残りは、学年のユニットへほぼ同数ずつ（やさしい順）
export function addIdioms(TERMS) {
  const units = TERMS.map(T => T.units.filter(U => !U.stage && U.q && U.nodes.some(n => n.type === 'prep')));
  const byGrade = { 1: [], 2: [], 3: [] };
  TERMS.forEach((T, i) => units[i].forEach(U => byGrade[T.grade].push(U)));
  const pinnedSet = new Set(Object.values(PINNED).flat());
  const report = {};
  for (const g of [1, 2, 3]) {
    const us = byGrade[g]; if (!us.length) continue;
    const parts = new Map(us.map(U => [U, (PINNED[U.id] || []).map(e => IDIOMS_ALL.find(w => w.en === e)).filter(Boolean)]));
    const rest = IDIOMS_ALL.filter(w => w.gr === g && !pinnedSet.has(w.en));
    // 少ないユニットから順に足して、個数をそろえる（先のユニットほど、やさしい熟語が入る）
    rest.forEach(w => { let best = us[0]; for (const U of us) if (parts.get(U).length < parts.get(best).length) best = U; parts.get(best).push(w); });
    us.forEach(U => {
      const part = parts.get(U); if (!part.length) return;
      U.q.id = idiomQs(part);
      const vi = U.nodes.findIndex(n => n.id === U.id + '-v');
      const bi = vi >= 0 ? vi + 1 : U.nodes.findIndex(n => n.type === 'prep');
      const enemy = (U.nodes.find(n => n.type === 'battle') || {}).enemy;
      U.nodes.splice(bi, 0, { id: U.id + '-i', type: 'battle', title: `熟語の修行（${part.length}個）`, pool: [U.id + '.id'], n: 12, enemy, hp: 52, fresh: true });
      report[U.id] = part.length;
    });
  }
  return report;
}
