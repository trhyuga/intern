// ============================================================
//  単語の問題を、単語帳（words.js：ユーザー提供の資料を再編成したもの）から作る
//  ・ユニットごとに選んだ単語の一覧 → 意味（英→日）・英語（日→英）・つづり・聞き取り・ペアつなぎ
//  ・まぎらわしい選択肢は、同じ品詞で意味が重ならない語から選ぶ（種を決めた乱数で毎回同じ）
// ============================================================
import { W, IRREG } from './words.js?v=56';
import { seeded, hash } from '../core.js?v=56';
import { AVOID, JA_FIX } from './word_fix.js?v=56';
import { SPELL_IDX, tierOfIdx } from './spell_core.js?v=56';

export const BANK = {};
W.forEach(w => { BANK[w[0].toLowerCase()] = { en: w[0], ja: JA_FIX[w[0].toLowerCase()] || w[1], pos: w[2], cat: w[3], lv: w[4], gr: w[5] }; });
const AV = new Set(AVOID.flatMap(([a, b]) => [a.toLowerCase() + '|' + b.toLowerCase(), b.toLowerCase() + '|' + a.toLowerCase()]));
const avoid = (a, b) => AV.has(a.toLowerCase() + '|' + b.toLowerCase());
// 同じ日本語の意味で別の英単語も答えになりうるか（つづり問題で、頭文字と文字数のヒントを出すかの判定に使う）
const ambiguous = w => AVOID.some(([a, b]) => { const o = a.toLowerCase() === w.en.toLowerCase() ? b : b.toLowerCase() === w.en.toLowerCase() ? a : null; const x = o && BANK[o.toLowerCase()]; return x && overlap(x.ja, w.ja); });
export const missing = [];
const USED = new Set(); // 同じ単語を別のユニットで二重に出さない

const seg = ja => ja.replace(/（.*?）|\(.*?\)/g, '').split(/[・、]/).map(s => s.trim()).filter(Boolean);
const overlap = (a, b) => { const A = seg(a), B = seg(b); return A.some(x => B.some(y => x === y || x.includes(y) || y.includes(x))); };

function distract(w, n, r, field) {
  const pool = W.map(x => BANK[x[0].toLowerCase()]).filter(x => x.en !== w.en && x.pos === w.pos && !overlap(x.ja, w.ja) && x.en.toLowerCase() !== w.en.toLowerCase() && !avoid(w.en, x.en));
  const near = pool.filter(x => x.cat === w.cat);
  const src = near.length >= n + 2 ? near : pool;
  const out = [];
  const used = new Set([w[field]]);
  let guard = 0;
  while (out.length < n && guard++ < 200) { const x = src[Math.floor(r() * src.length)]; if (!x || used.has(x[field]) || out.some(o => overlap(o.ja, x.ja) || avoid(o.en, x.en))) continue; used.add(x[field]); out.push(x); }
  return out;
}
const mix = (r, arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const jaMain = ja => seg(ja)[0] || ja;

// list：英単語の配列。modes：作る形式
export const unusedWords = () => Object.values(BANK).filter(w => !USED.has(w.en));
export function wordQs(list, modes = ['e2j', 'j2e', 'spell', 'listen'], { double = false } = {}) {
  const qs = [];
  const ws = list.map(e => { const w = BANK[e.toLowerCase()]; if (!w) missing.push(e); return w; }).filter(w => w && !USED.has(w.en) && USED.add(w.en));
  // つづり問題は js/data/spell_core.js の一覧にある語だけ（ほかの語は、つづりの代わりに 日→英 を出す）。一覧の語には、必ず1問つづり問題が入る。出すかどうかは、段階（spellTier）で決まる
  const forms = [];
  ws.forEach((w, i) => {
    const core = SPELL_IDX.has(w.en.toLowerCase());   // つづり問題の対象（順番つきの一覧にある語）
    const ms = [modes[i % modes.length]]; if (double) ms.push(modes[(i + 2) % modes.length]);
    const fixed = ms.map(m => (m === 'spell' && !core ? 'j2e' : m));
    if (core && !fixed.includes('spell')) fixed.push('spell');
    [...new Set(fixed)].forEach(m => forms.push([w, m]));
  });
  forms.forEach(([w, m]) => {
    const r = seeded(hash(w.en + m));
    const word = { en: w.en, ja: w.ja, pos: w.pos };
    if (m === 'e2j' || m === 'listen') {
      const d = distract(w, 3, r, 'ja');
      const o = mix(r, [w, ...d]); const a = o.indexOf(w);
      if (m === 'e2j') qs.push({ id: 'w.' + w.en + '.e2j', t: 'choice', mode: 'e2j', q: w.en, o: o.map(x => x.ja), a, g: 'word', st: 'VOC', word });
      else qs.push({ id: 'w.' + w.en + '.lis', t: 'listen', say: w.en, p: '🎧 聞こえた単語の意味は？', o: o.map(x => x.ja), a, g: 'listen', st: 'LIS', word });
    } else if (m === 'j2e' || (m === 'spell' && !/^[A-Za-z]{2,12}$/.test(w.en))) {
      const d = distract(w, 3, r, 'en');
      const o = mix(r, [w, ...d]); const a = o.indexOf(w);
      qs.push({ id: 'w.' + w.en + '.j2e', t: 'choice', mode: 'j2e', q: jaMain(w.ja), o: o.map(x => x.en), a, g: 'word', st: 'VOC', word, ja: w.ja !== jaMain(w.ja) ? w.ja : undefined });
    } else if (m === 'spell') {
      qs.push({ id: 'w.' + w.en + '.sp', t: 'spell', w: w.en, ja: jaMain(w.ja) + (ambiguous(w) ? `（${w.en[0]}で始まる ${w.en.length}文字）` : ''), g: 'spell', st: 'VOC', word, spellTier: tierOfIdx(SPELL_IDX.get(w.en.toLowerCase())) });
    }
  });
  // ペアつなぎ（4語ずつ）
  for (let i = 0; i + 4 <= ws.length; i += 4) {
    const g4 = ws.slice(i, i + 4);
    if (g4.some((x, k) => g4.some((y, j) => j !== k && overlap(x.ja, y.ja)))) continue;
    qs.push({ id: 'w.match.' + g4.map(x => x.en).join('.'), t: 'match', pairs: g4.map(x => [x.en, jaMain(x.ja)]), g: 'word', st: 'VOC' });
  }
  return qs;
}

// 不規則動詞の過去形（提供資料の不規則動詞の一覧から）
const IR = {}, IR_USED = new Set(); IRREG.forEach(r => { IR[r[0]] = { base: r[0], past: r[1], pp: r[2], ja: r[3] }; });
export function irregQs(bases, { pp = false } = {}) {
  const qs = [];
  bases.forEach((b, i) => {
    const v = IR[b]; if (!v) { missing.push('irregular:' + b); return; }
    if (IR_USED.has(b)) return; IR_USED.add(b);
    const past = v.past.split(' / ')[0];
    const wrong = [b.endsWith('e') ? b + 'd' : b + 'ed', b + 'ing', b + 's'];
    if (!pp && v.pp !== past && !wrong.includes(v.pp)) wrong[1] = v.pp;
    const r = seeded(hash(b + 'irr'));
    const opts = mix(r, [past, ...wrong.filter(x => x !== past).slice(0, 3)]);
    if (i % 2 === 0) qs.push({ id: 'irr.' + b, t: 'choice', mode: 'irr', q: b, p: `「${v.ja}」${b} の過去形は？`, o: opts, a: opts.indexOf(past), g: 'past-irr', st: 'GRM', word: { en: `${b} → ${past}`, ja: v.ja } });
    else if (/^[a-z]{3,8}$/.test(past)) qs.push({ id: 'irr.sp.' + b, t: 'spell', w: past, ja: `${b} の過去形（${v.ja.split('・')[0]}）`, p: '✍️ 過去形をつづれ', g: 'past-irr', st: 'GRM', word: { en: `${b} → ${past}`, ja: v.ja } });
  });
  return qs;
}
