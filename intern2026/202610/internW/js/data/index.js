// 学期の一覧（順番どおり）。学期を足すときはここに加える
import { T as g1t1 } from './g1t1.js?v=66';
import { T as g1t2 } from './g1t2.js?v=66';
import { T as g1t3 } from './g1t3.js?v=66';
import { T as g2t1 } from './g2t1.js?v=66';
import { T as g2t2 } from './g2t2.js?v=66';
import { T as g2t3 } from './g2t3.js?v=66';
import { T as g3t1 } from './g3t1.js?v=66';
import { T as g3t2 } from './g3t2.js?v=66';
import { T as g3t3 } from './g3t3.js?v=66';
export const TERMS = [g1t1, g1t2, g1t3, g2t1, g2t2, g2t3, g3t1, g3t2, g3t3];

// 追加問題を各ユニットの問題の後ろに足す（番号は後ろへ伸びるので、既存の問題の記録は変わらない）
import { MORE } from './more/index.js?v=66';
TERMS.forEach(T => T.units.forEach(U => { const m = MORE[U.id]; if (!m) return; U.q = U.q || {}; for (const k in m) U.q[k] = (U.q[k] || []).concat(m[k]); }));

// 単語帳の全語を、どこかのユニットで履修できるように足す（単語の修行ステージ）
import { addAllVocab } from './vocab_all.js?v=66';
export const VOCAB_REPORT = addAllVocab(TERMS);

// 入試頻出の熟語 150 を、各ユニットの「熟語の修行」ステージとして足す
import { addIdioms } from './idiom_q.js?v=66';
export const IDIOM_REPORT = addIdioms(TERMS);
