// ============================================================
//  問題の登録と出題の組み立て、覚え具合（間隔反復）
//  ・問題は学期データ（data/g1t1.js など）から集めて ID を付ける
//  ・覚え具合：正解で箱が1つ上がり、次に出す時期が延びる。間違えると箱0に戻る
//    時計（S.clock）はステージを1つ終えるたびに進む
//  ・ステージの出題には、前のユニット・学期の問題（復習）を一定の割合で混ぜる。苦手なものを優先
// ============================================================
import { S } from './save.js?v=44';
import { shuffle } from './core.js?v=44';
import { TERMS } from './data/index.js?v=44';

export const QB = {};       // id → 問題
export const POOL = {};     // 'g1u1.p1' → [id]
export const UNIT = {};     // 'g1u1' → ユニット
export const NODE = {};     // node id → { node, unit, term }
export const ORDER = [];    // ステージの順番（学期をまたいで）
const unitIndex = {};       // unit id → 通し番号（復習の範囲を決める）

let ui = 0;
TERMS.forEach((T, ti) => {
  T.index = ti;
  T.units.forEach(U => {
    UNIT[U.id] = U; U.term = T; unitIndex[U.id] = ui++;
    for (const k in (U.q || {})) {
      const key = U.id + '.' + k;
      POOL[key] = U.q[k].map((q, i) => { const id = q.id || `${key}.${i}`; q.id = id; q.unit = U.id; q.pool = key; QB[id] = q; return id; });
    }
    U.nodes.forEach(n => { NODE[n.id] = { node: n, unit: U, term: T }; ORDER.push(n.id); });
  });
});
export const unitOrder = id => unitIndex[id] ?? 0;
export const poolIds = keys => [].concat(...[].concat(keys).map(k => k.endsWith('.*') ? Object.keys(POOL).filter(p => p.startsWith(k.slice(0, -1))).flatMap(p => POOL[p]) : (POOL[k] || [])));

const BOX_GAP = [1, 2, 4, 7, 12, 20];
export function record(q, ok) {
  const m = S.mastery[q.id] || (S.mastery[q.id] = { b: 0, due: 0, ok: 0, ng: 0 });
  const wasWeak = m.ng > 0 && m.b <= 1;
  if (ok) { m.ok++; m.b = Math.min(5, m.b + 1); } else { m.ng++; m.b = 0; }
  m.due = S.clock + BOX_GAP[m.b];
  if (q.g) { const t = S.tags[q.g] || (S.tags[q.g] = { ok: 0, ng: 0 }); ok ? t.ok++ : t.ng++; }
  // 図鑑：単語の問題に正解したら載せる
  if (ok && q.word) S.words[q.word.en] = q.word.ja;
  if (ok && q.t === 'match') q.pairs.forEach(p => { S.words[p[0]] = p[1]; });
  return { overcame: ok && wasWeak };
}
// 苦手度（0〜1）
export function weakness(id) { const m = S.mastery[id]; if (!m) return 0.5; return Math.max(0, Math.min(1, (m.ng + 1) / (m.ok + m.ng + 2) + (S.clock >= m.due ? 0.3 : 0) - m.b * 0.08)); }
export const tagWeak = tag => { const t = S.tags[tag]; if (!t) return 0; return t.ng / Math.max(1, t.ok + t.ng); };
// 苦手なタグ（多い順）
export function weakTags(n = 3, ids = null) {
  const cnt = {};
  (ids || Object.keys(S.mastery)).forEach(id => { const q = QB[id], m = S.mastery[id]; if (!q || !m || !q.g) return; if (m.b <= 1 && m.ng > 0) cnt[q.g] = (cnt[q.g] || 0) + m.ng; });
  return Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, n).map(e => e[0]);
}
// ステージの範囲で、期限が来ている（さびついた）問題の数
export function dueCount(keys) { return poolIds(keys).filter(id => { const m = S.mastery[id]; return m && S.clock >= m.due && m.b < 3; }).length; }

// 出題を組み立てる：pool から n 問、そのうち review 割合を前の範囲の復習に
export function buildSet(keys, n, { review = 0, before = null, weakFirst = true, fresh = false } = {}) {
  const cur = spellTier();
  const main = poolIds(keys).filter(id => { const q = QB[id]; return q.t !== 'spell' || q.spellTier == null || q.spellTier <= cur; });
  const nRev = Math.round(n * review);
  // 復習：before（ユニットの通し番号）より前で、一度出会った問題
  let rev = [];
  if (nRev > 0 && before != null) {
    rev = Object.keys(S.mastery).filter(id => QB[id] && unitOrder(QB[id].unit) < before && !main.includes(id));
    rev = rev.map(id => ({ id, w: weakness(id) + Math.random() * 0.35 })).sort((a, b) => b.w - a.w).slice(0, nRev).map(x => x.id);
  }
  const need = n - rev.length;
  // fresh：まだ一度も出会っていない語を優先し、同じ語は1回の中で1問だけにする（単語の修行で、全語をひとめぐりするため）
  let pick = shuffle(main).map(id => ({ id, w: (fresh && !S.mastery[id] ? 10 : 0) + (weakFirst ? weakness(id) : 0) + Math.random() * 0.6 })).sort((a, b) => b.w - a.w).map(x => x.id);
  if (fresh) { const seenW = new Set(); pick = pick.filter(id => { const k = QB[id].word ? QB[id].word.en : id; if (seenW.has(k)) return false; seenW.add(k); return true; }); }
  while (pick.length < need && main.length) pick = pick.concat(shuffle(main));
  const set = shuffle(pick.slice(0, need).concat(rev)).map(id => QB[id]);
  // 同じ問題が続かないように
  for (let i = 1; i < set.length; i++) if (set[i].id === set[i - 1].id) { const j = (i + 2) % set.length; [set[i], set[j]] = [set[j], set[i]]; }
  return set;
}

// ---------- ユニット制覇 ----------
// 問題ごとの「定着」：最近の答えが連続で正解（箱 b ≥ 2）
const solid = id => { const m = S.mastery[id]; return !!m && m.b >= 2; };
// ---------- つづりの段階（js/data/spell_core.js）----------
// 段階0＝最初の120語。その段階のつづり問題がすべて「定着」（連続正解）すると、次の段階（20語）が解禁される
let _tiers = null;
export function spellTiers() {
  if (_tiers) return _tiers;
  _tiers = {};
  for (const id in QB) { const q = QB[id]; if (q.t === 'spell' && q.spellTier != null) (_tiers[q.spellTier] = _tiers[q.spellTier] || []).push(id); }
  return _tiers;
}
export function spellTier() {
  const T = spellTiers(), max = Math.max(0, ...Object.keys(T).map(Number));
  let cur = 0; while (cur < max && (T[cur] || []).every(solid)) cur++;
  return cur;
}
export const spellOpen = q => q.t !== 'spell' || q.spellTier == null || q.spellTier <= spellTier();
export function spellProgress() {
  const T = spellTiers(), cur = spellTier(), ids = [].concat(...Object.keys(T).map(Number).filter(t => t <= cur).map(t => T[t]));
  return { tier: cur, total: ids.length, solid: ids.filter(solid).length, ids, all: Object.values(T).reduce((a, b) => a + b.length, 0) };
}
const VOCAB_TAGS = new Set(['word', 'spell', 'listen', 'read']);
export const CONQ = { words: 0.7, tags: 0.8 };
export function unitMastery(U) {
  const words = new Map(), tags = new Map();
  for (const k in (U.q || {})) for (const id of POOL[U.id + '.' + k] || []) {
    const q = QB[id];
    if (q.word && q.t !== 'match') { const key = q.word.en; const w = words.get(key) || { en: q.word.en, ja: q.word.ja, ok: false, n: 0 }; w.n++; w.ok = w.ok || solid(id); words.set(key, w); }
    if (q.g && !VOCAB_TAGS.has(q.g) && !q.word) { const t = tags.get(q.g) || { tag: q.g, ok: 0, n: 0 }; t.n++; if (solid(id)) t.ok++; tags.set(q.g, t); }
  }
  const W = [...words.values()], Tg = [...tags.values()].map(t => ({ ...t, done: t.ok / t.n >= 0.6 }));
  const wp = W.length ? W.filter(w => w.ok).length / W.length : 1;
  const gp = Tg.length ? Tg.filter(t => t.done).length / Tg.length : 1;
  return { words: W, tags: Tg, wp, gp, done: !U.stage && W.length + Tg.length > 0 && wp >= CONQ.words && gp >= CONQ.tags };
}
