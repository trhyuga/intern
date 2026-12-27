// ============================================================
//  頭（表情モーフつき）・首と腕・目・歯と舌・まつげ・眉のメッシュ。1人ぶんの頂点 P（asset.blend）から組み立てる
// ============================================================
import * as T from '../../lib/three.module.js';
import { H, addTarget } from './asset.js';
import { V } from './rig.js';
import { hairline, headFrame } from './hair.js';
// 表情として使う変形（順番＝モーフ番号）
export const MORPHS = ['mouth-open', 'eye-left-closure', 'eye-right-closure', 'eye-left-opened-up', 'eye-right-opened-up', 'eye-left-slit', 'eye-right-slit', 'eyebrows-left-down', 'eyebrows-right-down', 'eyebrows-left-up', 'eyebrows-right-up', 'eyebrows-left-inner-up', 'eyebrows-right-inner-up', 'mouth-corner-puller', 'mouth-depression', 'mouth-retraction', 'mouth-upward-retraction', 'mouth-part-later', 'mouth-compression', 'mouth-pursing', 'nose-left-elevation', 'nose-right-elevation'];
export const MI = Object.fromEntries(MORPHS.map((n, i) => [n, i]));
const lerp = (a, b, t) => a + (b - a) * t;
let TP = null;
const isHead = (u, v) => u > .638 && v > .142 ? 0 : u < .16 && v > .54 && v < .64 ? 1 : u > .752 && v <= .142 ? 2 : -1;
const MAP = [(u, v) => [(u - .638) / .362 * .80, (v - .142) / .70], (u, v) => [(u - .005) / .155 * .18 + .815, (v - .54) / .10 * .42 + .02], (u, v) => [(u - .752) + .815, (v - .005) / .14 * .3 + .5]];
const headMinY = () => { let lo = 1e9; const [a, b] = H.foot; for (let i = a; i < b; i++) lo = Math.min(lo, H.base[i * 3 + 1]); return lo + 12.4; };
function topo(fn, tn, keep, uvmap) { // 四角形の面から「頂点番号＋uv」の組をつくる
  const f = H.A['f_' + fn], t = H.A['t_' + fn], uv = H.A.uv, key = new Map(), vi = [], uu = [], ix = [], isl = [];
  for (let q = 0; q < f.length; q += 4) {
    let mu = 0, mv = 0; for (let k = 0; k < 4; k++) { mu += uv[t[q + k] * 2] / 65535 / 4; mv += uv[t[q + k] * 2 + 1] / 65535 / 4; }
    let I = isHead(mu, mv); if (I == 0 && fn == 'body') { let y = 0; for (let k = 0; k < 4; k++) y += H.base[f[q + k] * 3 + 1] / 4; if (y < headMinY()) I = -1; } if (keep && !keep(I)) continue; const id = [];
    for (let k = 0; k < 4; k++) { const K = f[q + k] * 40000 + t[q + k]; let e = key.get(K); if (e == null) { e = vi.length; key.set(K, e); vi.push(f[q + k]); const u = uv[t[q + k] * 2] / 65535, v = uv[t[q + k] * 2 + 1] / 65535; uu.push(...(uvmap && I >= 0 ? MAP[I](u, v) : [u, v])); isl.push(I); } id.push(e); }
    ix.push(id[0], id[1], id[2], id[0], id[2], id[3]);
  }
  return { vi, uv: new Float32Array(uu), ix, isl };
}
// まつげの根もと(0)〜先(1)
function lashRoot(P) { const t = TP.lash, hv = [...new Set(TP.head.vi)], d = t.vi.map(v => { let m = 9; for (const h of hv) { const a = P[v * 3] - P[h * 3], b = P[v * 3 + 1] - P[h * 3 + 1], c = P[v * 3 + 2] - P[h * 3 + 2]; m = Math.min(m, a * a + b * b + c * c); } return Math.sqrt(m); }); const hi = [...d].sort((a, b) => a - b)[Math.floor(d.length * .9)]; return Float32Array.from(d, x => Math.min(1, Math.max(0, (x - .0004) / (hi - .0004)))); }
export function normalsOf(P, faces, out = new Float32Array(P.length)) { // 頂点番号の面リスト（四角形）から法線
  out.fill(0); for (let q = 0; q < faces.length; q += 4) { const a = faces[q] * 3, b = faces[q + 1] * 3, c = faces[q + 2] * 3, d = faces[q + 3] * 3; const x1 = P[c] - P[a], y1 = P[c + 1] - P[a + 1], z1 = P[c + 2] - P[a + 2], x2 = P[d] - P[b], y2 = P[d + 1] - P[b + 1], z2 = P[d + 2] - P[b + 2]; const nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; for (const i of [a, b, c, d]) { out[i] += nx; out[i + 1] += ny; out[i + 2] += nz; } }
  for (let i = 0; i < out.length; i += 3) { const l = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1; out[i] /= l; out[i + 1] /= l; out[i + 2] /= l; } return out;
}
const eyeLine = P => { let y = 0; const f = H.A.f_eyeL; for (const v of f) y += P[v * 3 + 1] / f.length; return y; };
const pick = (A, vi, n = 3) => { const o = new Float32Array(vi.length * n); vi.forEach((v, i) => { for (let k = 0; k < n; k++) o[i * n + k] = A[v * n + k]; }); return o; };
function skinAttr(g, vi) { const n = vi.length, a = new Uint8Array(n * 4), b = new Uint8Array(n * 4); vi.forEach((v, i) => { for (let k = 0; k < 4; k++) { a[i * 4 + k] = H.A.si[v * 4 + k]; b[i * 4 + k] = H.A.sw[v * 4 + k]; } }); g.setAttribute('skinIndex', new T.BufferAttribute(a, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(b, 4, true)); }
export function buildBody(P, c, J, covered) {
  if (!TP) TP = { head: topo('body', '', I => I >= 0, true), skin: topo('body', '', I => I < 0), lash: topo('lash') };
  const N = normalsOf(P, H.A.f_body), fr = headFrame(P, TP.head, eyeLine(P)), out = { frame: fr };
  const base = (t, NN = N) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pick(P, t.vi), 3)); g.setAttribute('normal', new T.BufferAttribute(pick(NN, t.vi), 3)); g.setAttribute('uv', new T.BufferAttribute(t.uv, 2)); skinAttr(g, t.vi); g.setIndex(t.ix); return g; };
  const scalp = (g, on) => { const p = g.attributes.position, a = new Float32Array(p.count); if (on) for (let i = 0; i < p.count; i++) a[i] = TP.head.isl[i] == 0 ? hairline(fr, p.getX(i), p.getY(i), p.getZ(i), c) : 0; g.setAttribute('aScalp', new T.BufferAttribute(a, 1)); };
  const head = out.head = base(TP.head); scalp(head, true);
  const lashN = new Float32Array(P.length); for (let i = 2; i < lashN.length; i += 3) lashN[i] = 1; const lash = out.lash = base(TP.lash, lashN); lash.setAttribute('aL', new T.BufferAttribute(TP.lashT ||= lashRoot(P), 1));
  // 表情：動いた後の法線も計算して、しわの陰影を正しく出す
  const D = new Float32Array(P.length), Q = new Float32Array(P.length), M = new Float32Array(P.length); const s = .1 * fr.size;
  const mp = { h: [], hn: [], l: [], t: [] };
  for (const n of MORPHS) { D.fill(0); addTarget(D, 'x-' + n, s); if (n == 'mouth-open') out.openD = D.slice(); for (let i = 0; i < P.length; i++) Q[i] = P[i] + D[i]; normalsOf(Q, H.A.f_body, M); for (let i = 0; i < P.length; i++) M[i] -= N[i]; mp.h.push(new T.BufferAttribute(pick(D, TP.head.vi), 3)); mp.hn.push(new T.BufferAttribute(pick(M, TP.head.vi), 3)); mp.l.push(new T.BufferAttribute(pick(D, TP.lash.vi), 3)); }
  head.morphAttributes = { position: mp.h, normal: mp.hn }; head.morphTargetsRelative = true; lash.morphAttributes = { position: mp.l }; lash.morphTargetsRelative = true;
  // 首と腕（服に隠れる面は作らない）
  { const t = TP.skin, ix = []; for (let i = 0; i < t.ix.length; i += 3) { const a = t.vi[t.ix[i]], b = t.vi[t.ix[i + 1]], d = t.vi[t.ix[i + 2]]; if (covered && covered(a) && covered(b) && covered(d)) continue; ix.push(t.ix[i], t.ix[i + 1], t.ix[i + 2]); } out.skin = base({ ...t, ix }); scalp(out.skin, false); }
  // 目：中心と大きさは素体の眼球から
  out.eyes = ['eyeL', 'eyeR'].map(n => { const f = new Set(H.A['f_' + n]); const c0 = V(); let lo = V(9, 9, 9), hi = V(-9, -9, -9); for (const v of f) { const p = V(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); lo.min(p); hi.max(p); } c0.copy(lo).add(hi).multiplyScalar(.5); const r = (hi.x - lo.x + hi.y - lo.y) / 4; c0.z = hi.z - r * 1.0; return { c: c0, r }; });
  // 歯と舌（下あごは mouth-open で動く）
  { const vi = [], col = [], ix = [], id = new Map(); const C = { teethU: [.80, .76, .66], teethL: [.76, .72, .62], tongue: [.42, .14, .13] }, nn = {};
    for (const n in C) nn[n] = normalsOf(P, H.A['f_' + n]); const nor = [];
    for (const n in C) { const f = H.A['f_' + n], y = [...new Set(f)].map(v => P[v * 3 + 1]), lo = Math.min(...y), hi = Math.max(...y); for (let q = 0; q < f.length; q += 4) { const e = []; for (let k = 0; k < 4; k++) { const v = f[q + k]; let i = id.get(n + v); if (i == null) { i = vi.length; id.set(n + v, i); vi.push(v); const h = (P[v * 3 + 1] - lo) / (hi - lo); const gum = n == 'teethU' ? T.MathUtils.smoothstep(h, .52, .72) : n == 'teethL' ? 1 - T.MathUtils.smoothstep(h, .28, .5) : 0; const zf = T.MathUtils.clamp((P[v * 3 + 2] - fr.C.z - .045) / .04, .25, 1); col.push(...C[n].map((x, j) => (x * (1 - gum) + [.42, .13, .13][j] * gum) * zf)); nor.push(nn[n][v * 3], nn[n][v * 3 + 1], nn[n][v * 3 + 2]); } e.push(i); } ix.push(e[0], e[1], e[2], e[0], e[2], e[3]); } }
    const g = out.teeth = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pick(P, vi), 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); skinAttr(g, vi); g.setIndex(ix); g.morphAttributes = { position: [new T.BufferAttribute(pick(out.openD, vi), 3)] }; g.morphTargetsRelative = true; }
  // 口の中心（血と唇の基準）
  { let m = -9; const f = H.A.f_teethU; for (const v of f) m = Math.max(m, P[v * 3 + 2]); let y = 0; for (const v of f) y += P[v * 3 + 1] / f.length; out.mouth = V(0, y - .008, m + .012); }
  out.brow = browGeo(P, N, c, out);
  return out;
}
// 眉：細い毛を1本ずつ。眉の変形に合わせて動く
function browGeo(P, N, c, out) {
  const R = rng(c.seed + 77), b = { w: 1, y: 0, tilt: 0, n: 150, len: 1, ...c.brow }, pos = [], nor = [], ix = [], src = [], col = [];
  const hv = [...new Set(TP.head.vi)].filter((v, i) => P[v * 3 + 2] > out.frame.C.z + .02);
  const E = out.eyes; const near = (x, y) => { let k = -1, m = 9; for (const v of hv) { const dx = P[v * 3] - x, dy = P[v * 3 + 1] - y, d = dx * dx + dy * dy - P[v * 3 + 2] * .004; if (d < m) { m = d; k = v; } } return k; };
  const F = []; { const ix = TP.head.ix, vi = TP.head.vi; for (let i = 0; i < ix.length; i += 3) { const t = [vi[ix[i]], vi[ix[i + 1]], vi[ix[i + 2]]]; if (t.every(v => P[v * 3 + 2] > out.frame.C.z + .01 && Math.abs(P[v * 3 + 1] - E[0].c.y - .015) < .03)) F.push(t); } }
  const surf = (x, y) => { let bz = -9, bn = null; for (const [a, b, c] of F) { const ax = P[a * 3], ay = P[a * 3 + 1], bx = P[b * 3] - ax, by = P[b * 3 + 1] - ay, cx = P[c * 3] - ax, cy = P[c * 3 + 1] - ay, d = bx * cy - by * cx; if (Math.abs(d) < 1e-12) continue; const u = ((x - ax) * cy - (y - ay) * cx) / d, w = (bx * (y - ay) - by * (x - ax)) / d; if (u < -.001 || w < -.001 || u + w > 1.001) continue; const z = P[a * 3 + 2] * (1 - u - w) + P[b * 3 + 2] * u + P[c * 3 + 2] * w; if (z > bz) { bz = z; bn = V(); for (const [q, k] of [[a, 1 - u - w], [b, u], [c, w]]) bn.add(V(N[q * 3], N[q * 3 + 1], N[q * 3 + 2]).multiplyScalar(k)); } } return bn ? [bz, bn.normalize()] : null; };
  E.forEach((e, k) => { const sd = k ? -1 : 1; for (let i = 0; i < b.n * 1.9; i++) {
    const u = Math.pow(R(), .92), v = (R() + R() - 1) * 1.15; if (u > .70 && R() < (u - .70) * 1.6) continue; const arch = Math.sin(Math.min(1, u * 1.35) * Math.PI / 2) * .0034 - Math.max(0, u - .60) * .017, th = (.0047 * Math.sin(Math.min(1, u * 5 + .35) * Math.PI / 2) * (1 - u * .66)) * b.w;
    const x = sd * (.0128 + u * .0425 + R() * .001), y = e.c.y + .0178 + b.y + arch + b.tilt * (u - .4) + v * th; const q = surf(x, y); if (!q) continue; const [z, n] = q; const a = lerp(1.05, .36, Math.min(1, u / .22)) - u * .58 + (R() - .5) * .30 - v * .30, L = (.0046 + R() * .0034) * (1 - u * .25) * (u < .14 ? .72 : 1) * b.len; const d = V(sd * Math.cos(a), Math.sin(a), 0); d.addScaledVector(n, -d.dot(n)).normalize().addScaledVector(n, .16);
    const s = V().crossVectors(d, n).normalize(), w = .00010 + R() * .00008; const shade = R(), b0 = pos.length / 3, src0 = near(x, y); for (let j = 0; j <= 2; j++) { const t = j / 2, p = V(x, y, z).addScaledVector(n, .0002 + t * .0005 + t * (1 - t) * .0008).addScaledVector(d, L * t); p.y -= t * t * .0006; for (const g of [-1, 1]) { pos.push(p.x + s.x * w * g * (1 - t * .85), p.y + s.y * w * g * (1 - t * .85), p.z + s.z * w * g * (1 - t * .85)); nor.push(n.x, n.y, n.z); src.push(src0); const cc = .75 + shade * .9; col.push(cc, cc, cc); } } ix.push(b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2, b0 + 2, b0 + 3, b0 + 4, b0 + 3, b0 + 5, b0 + 4);
  } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); skinAttr(g, src); g.setIndex(ix);
  const inv = new Map(); TP.head.vi.forEach((v, i) => { if (!inv.has(v)) inv.set(v, i); }); g.morphAttributes = { position: out.head.morphAttributes.position.map(a => { const o = new Float32Array(src.length * 3); src.forEach((v, i) => { const k = inv.get(v); o[i * 3] = a.getX(k); o[i * 3 + 1] = a.getY(k); o[i * 3 + 2] = a.getZ(k); }); return new T.BufferAttribute(o, 3); }) }; g.morphTargetsRelative = true; return g;
}
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
