// ボスごとの特性（アーキタイプ）と変身（形態）の決め方
//  ・ボスの名前から、特性を2つ（大ボスは3つ）決める。形態が進むたびに特性が増え、姿と色も変わる
//  ・中ボス：3形態（HPが 62% / 30% を切ると変身）　大ボス：4形態（75% / 50% / 25%）
const SHAPES = ['wraith', 'knight', 'wing', 'monolith', 'echo', 'king', 'clock', 'tower', 'mask', 'serpent', 'golem'];
export const ARCH = {
  barrier: { ja: '障壁', tip: '障壁をまとっている。ダメージが障壁に吸われる。壊すと、しばらく無防備になる。', col: '#6fd3ff', atk: ['防壁砲', '障壁衝'] },
  regen:   { ja: '再生', tip: 'コンボが3未満のあいだ、4ターンごとに少し回復する。', col: '#7dffb0', atk: ['再生の波動', '癒えぬ傷'] },
  drain:   { ja: '吸収', tip: '間違えると、大きく回復される。', col: '#b38cff', atk: ['吸命', '奪う声'] },
  burn:    { ja: '焼却', tip: '攻撃を受けると、3ターン燃え続ける。', col: '#ff8a3d', atk: ['焼却炎', '火だるま'] },
  void:    { ja: '虚無', tip: '攻撃を受けると、必殺ゲージが崩れる。', col: '#a98bff', atk: ['虚無の刃', '沈黙波'] },
  swift:   { ja: '連撃', tip: '溜め攻撃が2ターンに1回くる。', col: '#ff5f7a', atk: ['連斬', '乱れ打ち'] },
};
const KEYS = Object.keys(ARCH);
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
function shiftHex(hex, deg) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return hex;
  const n = parseInt(m[1], 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, s = 0;
  if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
  h = (h + deg + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), mm = l - c / 2;
  const [R, G, B] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const to = v => Math.round((v + mm) * 255).toString(16).padStart(2, '0');
  return '#' + to(R) + to(G) + to(B);
}
const SUFFIX = ['', '・変異体', '・終端形態', '・真なる姿'];
const LABEL = ['', 'SECOND FORM', 'FINAL FORM', 'TRUE FORM'];
export function kitFor(seed, enemy, big) {
  const h0 = hash(seed), step = (h0 >> 4) % 2 ? 1 : 5;   // 6種類すべてを巡れるように、6と互いに素な刻み幅だけを使う
  const A = []; let i = h0 % KEYS.length;
  for (let guard = 0; A.length < (big ? 3 : 2) && guard < 50; guard++) { if (!A.includes(KEYS[i])) A.push(KEYS[i]); i = (i + step) % KEYS.length; }
  const nf = big ? 4 : 3;
  const forms = [];
  let prev = enemy && enemy.shape;
  for (let f = 0; f < nf; f++) {
    const arch = A.slice(0, f === 0 ? 1 : Math.min(A.length, f + 1));
    let shape = enemy && enemy.shape;
    if (f > 0) { let k = (h0 + f * 3) % SHAPES.length; if (SHAPES[k] === prev) k = (k + 1) % SHAPES.length; shape = SHAPES[k]; }
    prev = shape;
    forms.push({
      arch, shape, label: LABEL[f], suffix: SUFFIX[f],
      c1: enemy && enemy.c1, c2: f ? shiftHex(enemy && enemy.c2, 38 * f) : enemy && enemy.c2,
      size: ((enemy && enemy.size) || 1) * (1 + 0.07 * f), crown: f >= 2 || (enemy && enemy.crown),
    });
  }
  return { A, forms, thr: big ? [0.75, 0.5, 0.25] : [0.62, 0.3] };
}
