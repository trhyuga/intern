/* すごろくの町。道の形・マス・近道・しかけを決める（計算だけ。見た目は boardview.js）
   マス s:入口 c:コイン x:すべる ?:できごと i:売店 v:バトル b0〜b4:名湯 y:氷 z:噴火 w:くじ引き */
const R = (s) => s.split(' ');
/* 通る点をなめらかにつなぎ、同じ間隔で n 個のマスを置く */
function ring(pts, n) {
  const P = [], m = pts.length, c = (a, b, c2, d, t) => 0.5 * (2 * b + (c2 - a) * t + (2 * a - 5 * b + 4 * c2 - d) * t * t + (3 * b - a - 3 * c2 + d) * t * t * t);
  for (let i = 0; i < m; i++) for (let k = 0; k < 40; k++) { const q = [-1, 0, 1, 2].map((o) => pts[(i + o + m) % m]); P.push([0, 1].map((a) => c(q[0][a], q[1][a], q[2][a], q[3][a], k / 40))); }
  const L = [0]; for (let i = 1; i <= P.length; i++) L.push(L[i - 1] + Math.hypot(P[i % P.length][0] - P[i - 1][0], P[i % P.length][1] - P[i - 1][1]));
  return Array.from({ length: n }, (_, i) => { const d = L[P.length] * i / n; let k = 0; while (L[k + 1] < d) k++; const u = (d - L[k]) / (L[k + 1] - L[k]), a = P[k], b = P[(k + 1) % P.length]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; });
}
function build(o) {
  const kinds = R(o.ring), at = ring(o.pts, kinds.length), nodes = kinds.map((k, i) => ({ k, x: at[i][0], z: at[i][1], next: [(i + 1) % kinds.length] })), a = nodes[o.from], b = nodes[o.to], cut = R(o.cut), n0 = nodes.length, bend = o.bend || [0, 0];
  cut.forEach((k, i) => { const u = (i + 1) / (cut.length + 1), h = Math.sin(u * Math.PI); nodes.push({ k, cut: 1, x: a.x + (b.x - a.x) * u + bend[0] * h, z: a.z + (b.z - a.z) * u + bend[1] * h, next: [i < cut.length - 1 ? n0 + i + 1 : o.to] }); }); a.next.push(n0);
  let baths = 0; for (let i = (o.from + 1) % n0; i !== o.to; i = (i + 1) % n0) if (kinds[i][0] === 'b') baths++;
  return { ...o, nodes, n0, baths, home: [0, 1, 2, 3, 4].map((k) => { const n = nodes.find((q) => q.k === 'b' + k), side = Math.abs(n.x) > 3.4; return side ? [n.x + Math.sign(n.x) * 2.95, n.z - 0.2] : [n.x, n.z - 3]; }) };
}
export const MAPS = [
  build({ id: 'town', n: '湯の町', d: 'はじめての人におすすめの、のどかな温泉街', cutName: 'じごく谷', cutSub: '近道。すべる床あり', wild: 3,
    ring: 's c ? b0 c i x c b1 v c ? b2 x c i b3 c ? x v b4 c i', cut: 'x ? x', from: 5, to: 14,
    pts: [[0, 8.6], [-2.9, 8.6], [-5.1, 7.7], [-5.9, 5.6], [-5.9, 2], [-5.9, -2], [-5.9, -5.6], [-5.1, -7.7], [-2.9, -8.6], [0, -8.6], [2.9, -8.6], [5.1, -7.7], [5.9, -5.6], [5.9, -2], [5.9, 2], [5.9, 5.6], [5.1, 7.7], [2.9, 8.6]] }),
  build({ id: 'snow', n: '雪見の山', d: '氷のマスに止まると、つるっと2マス先まですべる', cutName: '氷の橋', cutSub: '近道。氷だらけ', wild: 3,
    ring: 's c y b0 ? c i y c b1 v y c b2 ? i c b3 y x c b4 v c', cut: 'y y', from: 6, to: 17,
    pts: [[0, 8.8], [-4.4, 8.4], [-6.4, 5.4], [-3.9, 1.4], [-6.2, -3], [-5, -7.8], [0, -9], [5, -7.8], [6.2, -3], [3.9, 1.4], [6.4, 5.4], [4.4, 8.4]] }),
  build({ id: 'fire', n: '火山の島', d: '噴火のマスで、全員がどこかへ飛ばされる', cutName: '火口ごえ', cutSub: '近道。噴火に注意', wild: 3,
    ring: 's c v b0 c ? i c b1 x z c b2 c v ? b3 i c x c b4 ? c', cut: 'z x c z', from: 6, to: 17, bend: [0, 1.2],
    pts: [[0, 8.8], [-4, 7.9], [-6.4, 4.6], [-6.7, 0], [-6, -4.8], [-3.6, -8.2], [0, -9], [3.6, -8.2], [6, -4.8], [6.7, 0], [6.4, 4.6], [4, 7.9]] }),
  build({ id: 'fest', n: '夜の縁日', d: 'くじ引きとバトルがいっぱい。仲間も多い', cutName: '屋台通り', cutSub: '近道。くじとバトル', wild: 4,
    ring: 's c w ? b0 c v i c b1 w c b2 v c w b3 c i ? c b4 v c', cut: 'w v ? w', from: 2, to: 13, bend: [0.5, 0],
    pts: [[0, 8.8], [-4.2, 7.8], [-6.5, 4], [-5.1, 0], [-6.4, -4.4], [-4.2, -8.2], [0, -8.4], [4.2, -8.2], [6.4, -4.4], [5.1, 0], [6.5, 4], [4.2, 7.8]] }),
];
export const mapOf = (B) => MAPS[B.map] || MAPS[0];
