// ============================================================
//  人体データの読み込みと合成（MakeHuman の CC0 素材を tools/bake_human.py で焼き込んだもの）
//  blend(targets) … 変形ターゲットの重みから、1人分の頂点と関節の位置を計算する
// ============================================================
export const H = { ready: false };
const TY = { i2: Int16Array, i4: Int32Array, u1: Uint8Array, u2: Uint16Array };
export async function loadHuman(base = new URL('../../assets/', import.meta.url)) {
  if (H.ready) return H; if (H.p) return H.p;
  return H.p = (async () => {
    const ok = r => { if (!r.ok) throw new Error('人体データを読めません: ' + r.status); return r; };
    const [head, buf] = await Promise.all([fetch(new URL('human.json', base)).then(ok).then(r => r.json()), fetch(new URL('human.bin', base)).then(ok).then(r => r.arrayBuffer())]);
    Object.assign(H, head, { buf, A: {} });
    for (const n in head.arrays) { const [o, l, t] = head.arrays[n]; H.A[n] = new TY[t](buf, o, l); }
    H.total = H.A.pos.length / 3; H.base = Float32Array.from(H.A.pos, v => v / H.scale);
    H.ready = true; return H;
  })();
}
export function addTarget(out, name, w) {
  const t = H.targets[name]; if (!t) throw new Error('変形ターゲットがありません: ' + name); if (!w) return;
  const [m, sparse, n, a, b] = t, k = m * w;
  if (!sparse) { const d = new Int16Array(H.buf, a, n * 3); for (let i = 0; i < d.length; i++) out[i] += d[i] * k; }
  else { const ix = new Uint16Array(H.buf, a, n), d = new Int16Array(H.buf, b, n * 3); for (let i = 0; i < n; i++) { const o = ix[i] * 3; out[o] += d[i * 3] * k; out[o + 1] += d[i * 3 + 1] * k; out[o + 2] += d[i * 3 + 2] * k; } }
}
// 体格：sex 'male'|'female' / age 0=若い 1=老年 / muscle・weight・height は -1〜1
export function macros({ sex = 'male', age = 0, muscle = 0, weight = 0, height = 0, ideal = .4 }) {
  const T = {}, add = (n, w) => { if (w) T[n] = (T[n] || 0) + w; }, s = sex;
  add(`asian-${s}-young`, 1 - age); add(`asian-${s}-old`, age); add(`${s}-old-averagem-averagew`, age);
  const A = `${s}-young-averagem-averagew`, y = 1 - age; let a = 1;
  const mix = (n, k) => { k = Math.abs(k); add(n, k * y); a -= k; };
  if (muscle > 0) mix(`${s}-young-maxm-averagew`, muscle); if (muscle < 0) mix(`${s}-young-minm-averagew`, muscle);
  if (weight > 0) mix(`${s}-young-averagem-maxw`, weight); if (weight < 0) mix(`${s}-young-averagem-minw`, weight);
  add(A, a * y); if (height > 0) add(`${s}-maxheight`, height); if (height < 0) add(`${s}-minheight`, -height); add(`${s}-ideal`, ideal * y); return T;
}
export function blend(body, face = {}) {
  const P = H.base.slice(), T = macros(body); for (const n in T) addTarget(P, n, T[n]); for (const n in face) addTarget(P, n, face[n]);
  // デシメートル → メートル、足もとを0に
  let lo = 1e9; const [a, b] = H.foot; for (let i = a; i < b; i++) lo = Math.min(lo, P[i * 3 + 1]);
  for (let i = 0; i < P.length; i += 3) { P[i] *= .1; P[i + 1] = (P[i + 1] - lo) * .1; P[i + 2] *= .1; } return P;
}
