// セリフの英文を一文ずつに分けたとき、日本語訳の文の数と合うかを調べる（合わない行は、一文ずつの訳が出せない）
import { SCRIPTS } from '../js/data/scripts.js?v=24';
import { splitEn, splitJa, pairs } from '../js/split.js?v=24';
let total = 0, multi = 0, bad = [];
const walk = (arr, id) => arr.forEach(st => {
  if (Array.isArray(st)) { const [, , en, ja] = st; if (!en) return; total++; const E = splitEn(en), J = splitJa(ja); if (E.length > 1) { multi++; if (E.length !== J.length && pairs(en, ja).length === 1) bad.push(`${id}: EN${E.length}/JA${J.length} ${en.slice(0, 50)}`); } }
  else if (st && st.q) { /* 問題つき */ [st.ok, st.ng].forEach(a => a && walk(a, id)); }
});
for (const k in SCRIPTS) { const v = SCRIPTS[k]; if (Array.isArray(v)) walk(v, k); else { walk(v.pre || [], k + '.pre'); walk(v.post || [], k + '.post'); } }
console.log(`英文のある行 ${total}、2文以上 ${multi}、訳の文数が合わない ${bad.length}`); bad.forEach(b => console.log(b)); process.exit(0);
