// 追加問題（各ユニットの p1/p2/p3 などの後ろに足す）。m01〜m10 は ユニットごとに分けた追加分
import m01 from './m01.js?v=22';
import m02 from './m02.js?v=22';
import m03 from './m03.js?v=22';
import m04 from './m04.js?v=22';
import m05 from './m05.js?v=22';
import m06 from './m06.js?v=22';
import m07 from './m07.js?v=22';
import m08 from './m08.js?v=22';
import m09 from './m09.js?v=22';
import m10 from './m10.js?v=22';
export const MORE = {};
[m01, m02, m03, m04, m05, m06, m07, m08, m09, m10].forEach(o => { for (const u in o) { MORE[u] = MORE[u] || {}; for (const k in o[u]) MORE[u][k] = (MORE[u][k] || []).concat(o[u][k]); } });
