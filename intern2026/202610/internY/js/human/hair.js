// ============================================================
//  髪。頭皮の形を測り、つむじから流れる毛束（細い毛を描いた帯）を1枚ずつ「とかす」ように生やす
//  スタイルは STYLES の数値だけで変えられる
// ============================================================
import * as T from '../../lib/three.module.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hs = (i, j, k) => { const n = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return n - Math.floor(n); }, vn3 = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), a = sm(0, 1, x - i), b = sm(0, 1, y - j), c = sm(0, 1, z - k); const f = q => lerp(lerp(hs(i, j, k + q), hs(i + 1, j, k + q), a), lerp(hs(i, j + 1, k + q), hs(i + 1, j + 1, k + q), a), b); return lerp(f(0), f(1), c) * 2 - 1; };
const NT = 96, NP = 48;
// 頭の中心と、方向ごとの半径
export function headFrame(P, tp, eyeY) {
  let lo = V(9, 9, 9), hi = V(-9, -9, -9); const vs = []; tp.vi.forEach((v, i) => { if (tp.isl[i] == 0) vs.push(v); }); for (const v of vs) { const p = V(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); hi.max(p); lo.min(p); }
  const h = hi.y, C = V(0, h - .098, (lo.z + hi.z) / 2 - .006), R = new Float32Array((NT + 1) * (NP + 1)); let chin = 9;
  for (const v of vs) { const x = P[v * 3], y = P[v * 3 + 1] - C.y, z = P[v * 3 + 2] - C.z, r = Math.hypot(x, y, z), i = Math.round((Math.atan2(x, z) / Math.PI * .5 + .5) * NT) % NT, j = Math.round((Math.asin(y / r) / Math.PI + .5) * NP); if (P[v * 3 + 1] > eyeY - .14 && r > R[j * (NT + 1) + i]) R[j * (NT + 1) + i] = r; }
  for (let it = 0; it < 60; it++) { let miss = 0; const S = R.slice(); for (let j = 0; j <= NP; j++) for (let i = 0; i < NT; i++) { if (S[j * (NT + 1) + i]) continue; let s = 0, n = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const jj = j + b; if (jj < 0 || jj > NP) continue; const q = S[jj * (NT + 1) + (i + a + NT) % NT]; if (q) { s += q; n++; } } if (n) R[j * (NT + 1) + i] = s / n; else miss++; } if (!miss) break; }
  for (let it = 0; it < 2; it++) { const S = R.slice(); for (let j = 1; j < NP; j++) for (let i = 0; i < NT; i++) R[j * (NT + 1) + i] = Math.max(S[j * (NT + 1) + i], (S[j * (NT + 1) + i] * 2 + S[j * (NT + 1) + (i + 1) % NT] + S[j * (NT + 1) + (i + NT - 1) % NT] + S[(j + 1) * (NT + 1) + i] + S[(j - 1) * (NT + 1) + i]) / 6); }
  for (let j = 0; j <= NP; j++) R[j * (NT + 1) + NT] = R[j * (NT + 1)];
  const size = (h - eyeY) / .112; let w = 0; for (const v of vs) if (Math.abs(P[v * 3 + 1] - eyeY + .03) < .02) w = Math.max(w, P[v * 3]); return { C, R, top: h, eyeY, size, w };
}
export function radius(f, x, y, z) { const l = Math.hypot(x, y, z) || 1, u = (Math.atan2(x, z) / Math.PI * .5 + .5) * NT, v = (Math.asin(clamp(y / l, -1, 1)) / Math.PI + .5) * NP; const i = Math.min(NT - 1, Math.floor(u)), j = Math.min(NP - 1, Math.floor(v)), a = u - i, b = v - j, W = NT + 1, R = f.R; return lerp(lerp(R[j * W + i], R[j * W + i + 1], a), lerp(R[(j + 1) * W + i], R[(j + 1) * W + i + 1], a), b); }
// 生え際の高さ（頭の中心から）。角度は正面0°〜後ろ180°
const HL = [[0, .052], [18, .054], [34, .046], [46, .028], [56, .012], [66, -.004], [76, -.020], [84, -.012], [90, .010], [104, .008], [116, -.022], [135, -.066], [180, -.086]];
export function lineAt(f, x, z, st) { const a = Math.abs(Math.atan2(x, z)) * 180 / Math.PI; let i = 0; while (i < HL.length - 2 && a > HL[i + 1][0]) i++; const [p, q] = [HL[i], HL[i + 1]]; return (lerp(p[1], q[1], sm(0, 1, (a - p[0]) / (q[0] - p[0]))) + (st && st.recede ? st.recede * sm(70, 10, a) * (1 + .5 * Math.cos(a / 14)) : 0)) * f.size; }
export const styleOf = c => ({ ...STYLES[c.hair], ...c.hairP }); // 頭皮の色と毛の生え方で、必ず同じ設定を使う
export function hairline(f, x, y, z, c) { const st = styleOf(c); const d = y - f.C.y - lineAt(f, x - f.C.x, z - f.C.z, st); return sm(-.006, .014, d) * (st.scalp ?? 1); }
export const STYLES = {
  //      cut … 毛先の高さ [正面, こめかみ, 耳, 後ろ]（頭の中心から m）  vol … ふくらみ  part … 分け目  sweep … 前髪の流れ
  boy: { n: 1300, clump: .75, len: [.094, .064, .042, .056], cut: [.018, .002, -.014, -.082], vol: .014, lift: .46, w: .0076, wave: .9, sweep: .55, part: -.02, tip: .55, messy: .55 },
  short: { n: 1050, len: [.050, .040, .026, .036], cut: [.036, .006, -.020, -.084], vol: .013, lift: .75, w: .0068, wave: .5, sweep: .35, part: .02, tip: .5, messy: .3 },
  long: { n: 780, len: [.115, .36, .42, .42], cut: [.020, -.215, -.235, -.24], vol: .015, lift: .16, w: .0125, wave: .35, sweep: .40, part: .014, tip: .35, messy: .2, long: 1 },
  bob: { n: 780, len: [.110, .25, .28, .28], cut: [.020, -.165, -.182, -.175], vol: .017, lift: .18, w: .0120, wave: .45, sweep: .45, part: -.012, tip: .35, messy: .25, long: 1 },
  pony: { n: 900, len: [.082, .17, .15, .15], cut: [.022, -.10, -.02, -.10], vol: .008, lift: .06, w: .0135, wave: .2, sweep: .35, part: .01, tip: .35, messy: .15, tie: 1 },
  old: { n: 760, len: [.040, .035, .022, .030], cut: [.060, .012, -.018, -.074], vol: .006, lift: .35, w: .0085, wave: .3, sweep: .2, part: .03, tip: .6, messy: .2, recede: .030, scalp: .42, thin: .5 },
};
export function buildHair(f, c, J, o = {}) {
  const st = styleOf(c), R = rng(c.seed * 31 + 5), pos = [], nor = [], tan = [], uv = [], aH = [], ix = []; const S = f.size, C = f.C, lod = o.lod || 1;
  const neckZ = J.neck01.z, shY = J['upperarm01.L'].y + .035, crown = V(.010, .082, -.045).multiplyScalar(S);
  const reg = (a, A) => { a = Math.abs(a) * 180 / Math.PI; return a < 60 ? lerp(A[0], A[1], sm(22, 60, a)) : a < 95 ? lerp(A[1], A[2], sm(60, 95, a)) : lerp(A[2], A[3], sm(95, 150, a)); };
  const nrm = V(), tie = V(0, .030, -.108).multiplyScalar(S).add(C); tie.z = C.z - radius(f, 0, .030, -.1) - .012;
  const push = (p, off) => { // 頭・首・肩にめりこませない
    const x = p.x - C.x, y = p.y - C.y, z = p.z - C.z, l = Math.hypot(x, y, z), r = radius(f, x, y, z) + off; if (y > -.115 * S && l < r) { p.set(C.x + x / l * r, C.y + y / l * r, C.z + z / l * r); }
    else if (y <= -.115 * S) { const rx = p.x, rz = p.z - neckZ - .006, q = Math.hypot(rx, rz), m = .064 + off * .8; if (q < m) { p.x = rx / q * m; p.z = rz / q * m + neckZ + .006; } }
    const sh = shY + .012 - Math.max(0, Math.abs(p.x) - .10) * .32 + off * .3; if (p.y < sh && Math.abs(p.x) < .2) { const over = sh - p.y; p.y = lerp(p.y, sh, .8); p.z += (p.z > neckZ - .02 ? 1 : -1) * over * .3; return over > .02; } return false; };
  const card = (pts, w, id, depth, tip) => {
    const K = pts.length - 1, b = pos.length / 3, col = Math.floor(id * 4) / 4, fl = R() < .5; let L = 0; const ls = [0]; for (let k = 1; k <= K; k++) { L += pts[k].distanceTo(pts[k - 1]); ls.push(L); }
    let ps = null; for (let k = 0; k <= K; k++) { const t = ls[k] / L, p = pts[k], g = pts[Math.min(K, k + 1)].clone().sub(pts[Math.max(0, k - 1)]).normalize(); nrm.set((p.x - C.x), (p.y - C.y) * (p.y < C.y - .05 ? .15 : 1), p.z - C.z).normalize(); const s = V().crossVectors(g, nrm).normalize(); if (ps && s.dot(ps) < 0) s.negate(); if (ps) s.lerp(ps, .45).normalize(); ps = s; const n = V().crossVectors(s, g).normalize(); if (n.dot(nrm) < 0) n.negate(); const roll = (id * 7 % 1 - .5) * .9; s.multiplyScalar(Math.cos(roll)).addScaledVector(n, Math.sin(roll)).normalize();
      const ww = w * (t < .15 ? lerp(.75, 1, t / .15) : lerp(1, tip, sm(.30, 1, t))); for (let e = 0; e < 3; e++) { const q = e - 1; pos.push(p.x + s.x * ww * q - n.x * ww * .22 * Math.abs(q), p.y + s.y * ww * q - n.y * ww * .22 * Math.abs(q), p.z + s.z * ww * q - n.z * ww * .22 * Math.abs(q)); const nn = nrm.clone().multiplyScalar(.72).addScaledVector(n, .35).addScaledVector(s, q * .42).normalize(); nor.push(nn.x, nn.y, nn.z); tan.push(g.x, g.y, g.z); uv.push(col + .004 + (fl ? 1 - e / 2 : e / 2) * .242, 1 - t); aH.push(t, id, depth * lerp(.55, 1, sm(0, .35, t)), 1); }
      if (k) for (let e = 0; e < 2; e++) { const a = b + (k - 1) * 3 + e; ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } } };
  const N = Math.round(st.n / lod), G = 2.399963;
  for (let i = 0; i < N * 1.75; i++) {
    const k = (i + .5) / (N * 1.75), y0 = 1 - k * 1.86, a = i * G % (Math.PI * 2) - Math.PI, q = Math.sqrt(Math.max(0, 1 - y0 * y0)); const d = V(Math.sin(a) * q, y0, Math.cos(a) * q); d.x += (R() - .5) * .07; d.z += (R() - .5) * .07; d.normalize(); const r = radius(f, d.x, d.y, d.z), rp = d.clone().multiplyScalar(r); const line = lineAt(f, rp.x, rp.z, st); if (rp.y < line + .002 + R() * .005 + (vn3(rp.x * 160, rp.y * 60, c.seed) * .5 + .5) * .004) continue; if (st.thin && d.y > .55 && R() < .82) continue;
    if (rp.z > -.03 && d.y > .45 && Math.abs(rp.x - st.part * S) < .0016 * S * (1 + vn3(rp.z * 90, 0, c.seed)) && R() < .6) continue; // 分け目はまばらに
    const id = R(), layer = R(), ang = Math.atan2(rp.x, rp.z), deg = Math.abs(ang) * 180 / Math.PI; const front = sm(66, 30, deg) * sm(-.02, .03, rp.y) * sm(-.06, .02, rp.z), up = sm(.35, .85, d.y); if (st.sparse && front > .35 && layer > .3 && R() < st.sparse) continue; // 前髪のすき具合
    // とかす向き：つむじから外へ。前髪は前へ、分け目から左右へ
    const n = d.clone(); const dir = rp.clone().sub(crown); dir.y *= .4; dir.normalize(); const side = Math.sign(rp.x - st.part * S) || 1; if (rp.z > -.02) dir.lerp(V(side * (st.long ? .48 : .30) * (1 - front * .55) + st.sweep * front * .55, -.1, 1 - (st.long ? .5 : .1)), .55 * sm(-.03, .03, rp.z)); if (st.tie) { dir.copy(tie).sub(C).sub(rp).normalize(); if (front > .4 && layer > .62) dir.set(side * .5 + st.sweep * .3, -.1, 1); }
    dir.addScaledVector(n, -dir.dot(n)).normalize(); const sd = c.seed * 1.7, cl1 = vn3(d.x * 5 + sd, d.y * 5, d.z * 5), cl2 = vn3(d.x * 9 + sd, d.y * 9 + 5, d.z * 9), cl3 = vn3(d.x * 7 + 9, d.y * 7 + sd, d.z * 7); const wob = (R() - .5) * st.wave * .7 + (cl1 * 1.1 + cl2 * .8) * (st.clump ?? .5); { const s = V().crossVectors(n, dir); dir.addScaledVector(s, wob * .55).addScaledVector(n, st.lift * (.35 + layer * .9 + cl1 * .35) * (1 - .75 * sm(.055, .015, Math.hypot(rp.x - crown.x, rp.z - crown.z)) * up)).normalize(); }
    let len = reg(ang, st.len) * (.74 + R() * .42) * S; if (!st.long) len = lerp(len, st.len[0] * S * (.85 + R() * .3), up * .6); const cut = C.y + (reg(ang, st.cut) + (R() - .5) * (st.jag ?? (st.long ? .075 : .022)) + (cl3 * .020 + cl2 * .012) * (st.long ? .8 : 1) + front * st.sweep * rp.x * -.22) * S; const K = st.long ? 13 : 8, step = len / K; const off = (.0022 + layer * st.vol * (1 - sm(.0, -.08, rp.y) * (st.long ? .2 : .72))) * S; const p = rp.clone().add(C).addScaledVector(n, -.002), pts = [p.clone()], cu = (R() - .5) * st.wave, cp = R() * 6;
    const tied = st.tie && !(front > .4 && layer > .62); const grav = st.long ? .62 : .26 + front * .12;
    for (let s = 0; s < K; s++) { const t = (s + 1) / K; if (tied) { const to = tie.clone().sub(p); if (to.length() < step * 1.2) { pts.push(tie.clone()); break; } dir.lerp(to.normalize(), .5).normalize(); } else { dir.y -= grav * (st.long ? 1 : .6 + t * .8); dir.x += Math.sin(cp + t * 5) * cu * .16; dir.z += Math.cos(cp + t * 4) * cu * .10; if (st.long && deg > 38) { dir.z -= .10 * sm(.0, .5, 1 - t) * (rp.z > 0 ? 1 : 0); if (t > .7) dir.x -= Math.sign(p.x) * .10 * (t - .7) * 3; } if (st.slim && deg > 30) { if (p.y < C.y + .03) dir.x -= Math.sign(p.x) * st.slim * sm(f.w * .85, f.w * 1.15, Math.abs(p.x)); if (p.z > C.z - .035) dir.z -= (st.tuck || 0) * sm(C.y + .07, C.y - .01, p.y); } dir.normalize(); } p.addScaledVector(dir, step); const stop = push(p, off * lerp(.6, 1, t)); if (st.long && !tied && deg > 30 && p.y < C.y + .035 && p.z > C.z) { const mx = (f.w * .93 + layer * .008) * sm(C.y + .045, C.y + .005, p.y), ax = Math.abs(p.x); if (ax < mx) p.x = Math.sign(p.x || side) * lerp(ax, mx, .5); } if (st.slim && p.y < C.y - .115 * S && Math.abs(p.x) < .078 && p.z > neckZ + .012) break; pts.push(p.clone()); if ((p.y < cut && s > 1) || stop) break; }
    if (pts.length < 3) continue; // 3段に分ける：地肌ぎわを埋める幅広の層／形をつくる主な束／輪郭をやわらげる細い毛
    const kind = id > .80 ? 2 : layer < .36 ? 0 : 1; card(pts, st.w * S * [1.22, .74, .27][kind] * (.8 + R() * .4) * (st.long && layer > .4 ? 1 - front * .34 : 1) * Math.sqrt(lod), id, .42 + .58 * layer, [st.tip, st.tip * .52, .14][kind]);
  }
  if (st.tie) for (let i = 0; i < 46 / lod; i++) { const a = R() * 6.28, q = Math.sqrt(R()) * .017, p = tie.clone().add(V(Math.cos(a) * q, Math.sin(a) * q, 0)), dir = V(Math.cos(a) * .35, .28 + Math.sin(a) * .2, -1).normalize(), pts = [p.clone()], L = .20 * S * (.8 + R() * .35); for (let k = 0; k < 11; k++) { dir.y -= .30; dir.z += .05; dir.normalize(); p.addScaledVector(dir, L / 11); push(p, .012 + q); pts.push(p.clone()); } card(pts, .012 * S * Math.sqrt(lod), R(), .5 + .5 * R(), st.tip); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('aT', new T.Float32BufferAttribute(tan, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('aH', new T.Float32BufferAttribute(aH, 4)); g.setIndex(ix); return g;
}
// 毛束の絵：4種類。根もとは密、毛先へ向けて1本ずつ細くほどける
let tex = null;
export function strandTex() {
  if (tex) return tex; const W = 1024, Hh = 1024, c = document.createElement('canvas'); c.width = W; c.height = Hh; const x = c.getContext('2d'), R = rng(99); x.clearRect(0, 0, W, Hh);
  for (let v = 0; v < 4; v++) { const x0 = v * 256, n = [92, 74, 58, 30][v]; x.save(); x.beginPath(); x.rect(x0 + 2, 0, 252, Hh); x.clip(); for (let i = 0; i < n; i++) { const u = .09 + .82 * R(), cl = .5 + (u - .5) * (.55 + .5 * R()) + (R() - .5) * .12, L = Hh * (.60 + .40 * Math.pow(R(), .6)), b = Math.round(70 + 150 * R()), gg = Math.round(255 * R()), w0 = 1.6 + R() * 3.4, am = (R() - .5) * 20, ph = R() * 6; const P = []; for (let k = 0; k <= 24; k++) { const t = k / 24; P.push([x0 + 256 * lerp(u, cl, t * t) + Math.sin(ph + t * 5) * am * t, t * L]); } x.strokeStyle = `rgb(${b},${gg},${b})`; x.lineCap = 'round'; for (let k = 0; k < 24; k++) { x.lineWidth = w0 * (1 - Math.pow(k / 24, 2.2) * .86); x.beginPath(); x.moveTo(...P[k]); x.lineTo(...P[k + 1]); x.stroke(); } } x.restore(); }
  // 透明部分にも髪の色をしみ出させ、縁が白く光らないようにする
  const d = x.getImageData(0, 0, W, Hh), a = d.data, D = new Uint8Array(W * Hh * 4); for (let i = 0; i < W * Hh; i++) { const al = a[i * 4 + 3]; D[i * 4] = al > 8 ? a[i * 4] : 110; D[i * 4 + 1] = al > 8 ? a[i * 4 + 1] : 128; D[i * 4 + 2] = 110; D[i * 4 + 3] = al; }
  const F = new Uint8Array(W * Hh * 4); for (let y = 0; y < Hh; y++) F.set(D.subarray(y * W * 4, (y + 1) * W * 4), (Hh - 1 - y) * W * 4);
  tex = new T.DataTexture(F, W, Hh); tex.generateMipmaps = true; tex.minFilter = T.LinearMipmapLinearFilter; tex.magFilter = T.LinearFilter; tex.anisotropy = 8; tex.needsUpdate = true; return tex;
}
