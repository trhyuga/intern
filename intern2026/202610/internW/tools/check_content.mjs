// 問題データの機械チェック：node tools/check_content.mjs
// ・正解が選択肢の中にあるか／選択肢の重複／つまずきタグに解説があるか／英文の終わりの記号
// ・並べ替えの語が1語ずつか／ID の重複／会話台本のつながり
import { TERMS } from '../js/data/index.js?v=29';
import { EXPL } from '../js/data/explain.js?v=29';
import { SCRIPTS } from '../js/data/scripts.js?v=29';
import { missing, BANK } from '../js/data/wordq.js?v=29';
import { QB } from '../js/review.js?v=29';
import { LESSONS } from '../js/data/lessons.js?v=29';
let bad = 0, n = 0; const ids = new Set();
const err = (q, m) => { bad++; console.log('✗', q.id || q.q || q.s || q.line || JSON.stringify(q).slice(0, 60), '→', m); };
const tagOk = t => !t || EXPL[t];
for (const T of TERMS) for (const U of T.units) {
  for (const k in U.q) U.q[k].forEach((q, i) => {
    n++; const id = q.id || `${U.id}.${k}.${i}`;
    if (q.id) { if (ids.has(q.id)) err(q, 'ID 重複'); ids.add(q.id); }
    if (!tagOk(q.g)) err(q, 'タグに解説がない: ' + q.g);
    const xs = q.x && typeof q.x === 'object' ? Object.values(q.x) : (q.x ? [q.x] : []);
    xs.forEach(t => { if (!tagOk(t)) err(q, '誤答タグに解説がない: ' + t); });
    if (q.o) { if (q.a < 0 || q.a >= q.o.length) err(q, '正解の番号が範囲外'); if (new Set(q.o).size !== q.o.length) err(q, '選択肢が重複'); }
    if (q.t === 'choice' && !q.mode && !/_{2,}/.test(q.q)) err(q, '空らん ___ がない');
    if (q.t === 'order') { if (q.w.some(w => / /.test(w))) err(q, '並べ替えの語に空白'); if (q.w.length < 3) err(q, '語が少なすぎる'); }
    if (q.t === 'tf') { if (!/[.?!]$/.test(q.s)) err(q, '文末の記号がない'); if (q.a === false && !q.fix) err(q, '正しい文 fix がない'); }
    if (q.t === 'fixit') { if (q.bad < 0 || q.bad >= q.w.length) err(q, 'bad が範囲外'); else if (q.fix === q.w[q.bad]) err(q, '直しても同じ語'); }
    if (q.t === 'fill' && !/_{2,}/.test(q.q)) err(q, '空らんがない');
    if (q.t === 'match' && q.pairs.length !== 4) err(q, 'ペアが4つでない');
  });
  for (const nd of U.nodes) {
    if (nd.type === 'battle' && !nd.fresh && !LESSONS[nd.pool[0]]) { bad++; console.log('✗ レッスンがない', nd.id, nd.pool[0]); }
    if (nd.script && !SCRIPTS[nd.script]) { bad++; console.log('✗ 台本がない', nd.id, nd.script); }
    if (nd.pool) for (const p of [].concat(nd.pool)) { const [u, k] = p.split('.'); const UU = T.units.find(x => x.id === u) || TERMS.flatMap(t => t.units).find(x => x.id === u); if (!UU || (k !== '*' && !UU.q[k])) { bad++; console.log('✗ 出題範囲がない', nd.id, p); } }
    if (nd.weak) nd.weak.forEach(t => { if (!EXPL[t]) { bad++; console.log('✗ 弱点タグに解説がない', nd.id, t); } });
  }
}
// 単語帳の全語が、どこかの問題に出るか
{ const used = new Set(Object.values(QB).filter(q => q.word && q.word.en).map(q => q.word.en.toLowerCase())); const lost = Object.keys(BANK).filter(w => !used.has(w)); if (lost.length) { bad++; console.log('✗ どの問題にも出ない単語:', lost.length, '語 例:', lost.slice(0, 15).join(', ')); } else console.log('単語帳の全', Object.keys(BANK).length, '語が問題に出る'); }
if (missing.length) { bad++; console.log('✗ 単語帳にない語:', missing.join(', ')); }
console.log(`${n} 問をチェック、問題 ${bad} 件`);
process.exit(bad ? 1 : 0);
