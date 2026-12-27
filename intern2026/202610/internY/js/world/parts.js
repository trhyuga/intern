// ============================================================
//  建具と小物の部品。窓・引き戸・洗面器・照明・木・車・家など。寸法はメートル
// ============================================================
import * as T from '../../lib/three.module.js';
import { m4, cyl, rgb, V } from './build.js';
import { glowMat } from './surface.js';
const PI = Math.PI;
export const rnd = seed => { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// 角の丸い断面を積んでつくる殻（陶器など）。ring: [y, 半幅, 半奥行, 角ばり, zずれ]
export function shell(rings, seg = 40) {
  const p = [], ix = [], uv = []; rings.forEach(([y, a, b, n = 2, z = 0], j) => { for (let i = 0; i <= seg; i++) { const t = i / seg * PI * 2, c = Math.cos(t), s = Math.sin(t); p.push(Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * a, y, Math.sign(s) * Math.pow(Math.abs(s), 2 / n) * b + z); uv.push(i / seg, j / rings.length); } });
  const w = seg + 1; for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < seg; i++) { const k = j * w + i; ix.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const N = g.attributes.normal; for (let j = 0; j < rings.length; j++) { const a = j * w, b = a + seg, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); } return g;
}
export function lamp(b, x, y, z, len, ax, o = {}) { // 蛍光灯：器具・反射笠・管。ax=1 で x方向
  const L = b.o.box || 1, w = o.w || .13, two = o.two; b.at(x, y, z, ax ? PI / 2 : 0, q => {
    if (o.wall) { q.box('paint', 0, -.035, -.045, .07, .07, .0 + len + .06, { c: .86 }); }
    else { q.box('paint', 0, -.045, 0, w * (two ? 1.5 : 1), .045, len + .1, { c: .82 }); }
    for (const s of [-1, 1]) q.box('plastic', 0, o.wall ? -.05 : -.105, s * (len / 2 + .03), two ? .15 : .045, o.wall ? .1 : .065, .03, { c: .72 });
  });
  const g = []; const R = .0145; for (const d of two ? [-.045, .045] : [0]) { const c = cyl(R, R, len, 10); c.rotateX(PI / 2); c.translate(d, 0, 0); g.push(c); } const G = g.length == 1 ? g[0] : mergeG(g); if (ax) G.rotateY(PI / 2); const m = new T.Mesh(G, glowMat(o.c || '#eef6ff', o.k || 2.6)); const off = o.wall ? .055 : 0; b.add(m, x + (ax ? 0 : off * (o.dir || 0)), y - (o.wall ? 0 : .085), z + (ax ? off * (o.dir || 1) : 0)); m.updateMatrix(); const P = V().setFromMatrixPosition(m.matrix); b.lamp({ x: P.x, y: P.y - .03, z: P.z, ax: ax ? 1 : 0, az: ax ? 0 : 1, l: len / 2, w: two ? .09 : .05, all: o.wall, k: o.lk || 1 }); return m;
}
export function mergeG(list) { let n = 0, m = 0; for (const g of list) { n += g.attributes.position.count; m += g.index.count; } const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), I = []; let o = 0; for (const g of list) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); U.set(g.attributes.uv.array, o * 2); for (const i of g.index.array) I.push(i + o); o += g.attributes.position.count; } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(I); return g; }

// ---- 水まわり ----
export function basin(b, x, y, z) { // 壁付けの陶器の洗面器。y=縁の高さ、z=壁
  b.at(x, y, z + .235, 0, q => {
    q.geo('ceram', shell([[-.19, .001, .001, 2, -.02], [-.19, .085, .07, 2.4, -.02], [-.165, .15, .12, 2.6, -.02], [-.09, .235, .19, 3.2, -.006], [-.035, .262, .222, 3.8], [-.012, .27, .231, 4.2], [0, .262, .224, 4.2], [.001, .232, .172, 3.4, .026], [-.006, .224, .164, 3.3, .026], [-.04, .212, .152, 3, .026], [-.095, .165, .118, 2.6, .024], [-.118, .07, .055, 2.2, .02], [-.122, .021, .021, 2, .018]].map(r => [r[0], r[1], r[2], r[3], r[4] || 0]).reverse()), null, { occ: 1 });
    q.lathe('steel', [[0, -.004], [.019, -.004], [.022, 0], [.022, .002]].reverse(), 0, -.123, .018); q.lathe('mudg', [[.0, .0], [.012, .0]].reverse(), 0, -.1195, .018, { c: .2 }); q.geo('mudg', new T.TorusGeometry(.012, .004, 6, 14), m4(0, -.03, -.128, 1.5, .7, 1), { c: .2 });
    // 蛇口：根元・立ち上がり・吐水・十字の握り
    q.lathe('steel', [[.0, .062], [.0125, .062], [.0135, .05], [.0145, .012], [.024, .006], [.026, 0]], 0, .0, -.178, { seg: 18 }); q.tube('steel', [[0, .045, -.178], [0, .078, -.150], [0, .084, -.105], [0, .066, -.075], [0, .046, -.072]], .0085, { n: 16 }); q.lathe('steel', [[.0, -.008], [.0108, -.008], [.0112, .01], [.0, .012]], 0, .044, -.072, { seg: 14 });
    q.lathe('steel', [[0, .03], [.011, .03], [.014, .022], [.011, .006], [.007, 0]], 0, .062, -.178, { seg: 14 }); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .5; q.rod('steel', [0, .08, -.178], [Math.cos(a) * .032, .082, -.178 + Math.sin(a) * .032], .0058, { seg: 8 }); q.geo('steel', new T.SphereGeometry(.0078, 8, 6), m4(Math.cos(a) * .033, .082, -.178 + Math.sin(a) * .033)); } q.geo('plastic', new T.SphereGeometry(.006, 8, 6), m4(0, .093, -.178, 1, .5, 1), rgb('#2a62b8'));
    // 排水管（Sトラップ）と止水栓
    q.tube('steel', [[0, -.18, .0], [0, -.26, .0], [0, -.335, -.01], [0, -.36, -.05], [0, -.335, -.09], [0, -.275, -.1], [0, -.25, -.13], [0, -.25, -.232]], .0165, { n: 36, seg: 12, c: .8 }); for (const [yy, zz] of [[-.2, 0], [-.3, 0]]) q.lathe('steel', [[.0, .012], [.024, .012], [.024, -.012], [0, -.012]], 0, yy, zz, { c: .8 }); q.geo('steel', cyl(.034, .034, .008, 18), m4(0, -.25, -.23, 1, 1, 1, PI / 2)); q.tube('steel', [[.09, -.17, -.17], [.09, -.3, -.18], [.09, -.36, -.232]], .006, { n: 12 }); q.lathe('steel', [[0, .014], [.012, .014], [.012, -.014], [0, -.014]], .09, -.3, -.18);
    for (const s of [-1, 1]) { q.box('paint', s * .19, -.19, -.16, .02, .13, .14, { c: .7 }); }
  });
}
export function urinal(b, x, y, z, ry) { b.at(x, y, z, ry, q => { q.geo('ceram', shell([[0, .10, .08, 3, .02], [.03, .155, .14, 3, .02], [.12, .17, .165, 3, .02], [.24, .175, .17, 3, .025], [.30, .172, .165, 3, .025], [.31, .15, .14, 3, .02], [.26, .135, .12, 2.6, .01], [.16, .12, .1, 2.4, 0], [.09, .06, .05, 2, 0], [.085, .001, .001, 2, 0]].map(r => [r[0], r[1], r[2], r[3], r[4] + .15]).reverse()), null, { occ: 1 }); q.box('ceram', 0, .26, .05, .33, .52, .1, { bv: .03 }); q.box('ceram', -.158, .28, .13, .03, .42, .16, { bv: .013 }); q.box('ceram', .158, .28, .13, .03, .42, .16, { bv: .013 }); q.rod('steel', [0, .78, .05], [0, 1.12, .05], .012); q.lathe('steel', [[0, .05], [.024, .05], [.028, .03], [.028, -.03], [.02, -.05], [0, -.05]], 0, 1.1, .06); q.box('steel', 0, 1.09, .09, .02, .02, .05); }); }
export function soap(b, x, y, z, c = .85) { b.lathe('plastic', [[0, .15], [.012, .15], [.012, .125], [.018, .12], [.034, .105], [.036, .09], [.036, .006], [.032, 0], [0, 0]], x, y, z, { seg: 20, c }); b.rod('plastic', [x, y + .15, z], [x, y + .178, z], .005, { c: .9 }); b.box('plastic', x, y + .176, z + .012, .018, .01, .045, { c: .9 }); }
export function drain(b, x, z, r = .06) { b.box('steel', x, .0005, z, r * 2, .003, r * 2, { bv: .001, c: .7 }); for (let i = -2; i <= 2; i++) b.box('mudg', x + i * r * .32, .0036, z, r * .13, .0006, r * 1.5, { bv: 0, c: .12 }); }
export function bucket(b, x, z, c) { b.lathe('plastic', [[.125, .24], [.13, .245], [.133, .24], [.105, .0], [0, 0]], x, 0, z, { c, seg: 22 }); b.lathe('plastic', [[0, .02], [.1, .02], [.123, .235]], x, 0, z, { c, seg: 22 }); b.geo('steel', new T.TorusGeometry(.13, .003, 6, 20, PI), m4(x, .235, z, 1, 1, 1, 1.2, .3, 0)); }
export function mop(b, x, z, tx, tz, h = 1.35) { b.rod('wood', [x, .12, z], [tx, h, tz], .012, { s: [.1, .8], c: .9 }); b.box('plastic', x, .1, z, .2, .035, .05, { c: rgb('#3e6f94') }); for (let i = 0; i < 9; i++) b.rod('cloth', [x - .085 + i * .021, .1, z], [x - .1 + i * .025, .012, z + .05 + (i % 3) * .018], .011, { c: [.62, .6, .55], seg: 6 }); }

// ---- 開口部 ----
// 引き違い窓（x方向に幅w、原点=左下、+zが室内側）。sash=何枚
export function sashWin(q, w, h, n = 2, o = {}) {
  const F = o.f || .045, D = o.d || .09, c = o.c ?? [.62, .64, .64], m = o.m || 'paint', gm = o.glass || 'pane';
  for (const [x, y, ww, hh] of [[w / 2, 0, w, F], [w / 2, h - F, w, F], [F / 2, 0, F, h], [w - F / 2, 0, F, h]]) q.box(m, x, y, 0, ww, hh, D, { c, bv: .004 });
  const iw = (w - F * 2) / n, S = .034; for (let i = 0; i < n; i++) { const z = (i % 2 ? -1 : 1) * D * .22, x0 = F + iw * i - (i ? S / 2 : 0), x1 = F + iw * (i + 1) + (i < n - 1 ? S / 2 : 0), W = x1 - x0; q.box(m, x0 + W / 2, F, z, W, S, .024, { c, bv: .003 }); q.box(m, x0 + W / 2, h - F - S, z, W, S, .024, { c, bv: .003 }); q.box(m, x0 + S / 2, F + S, z, S, h - F * 2 - S * 2, .024, { c, bv: .003 }); q.box(m, x1 - S / 2, F + S, z, S, h - F * 2 - S * 2, .024, { c, bv: .003 }); q.quad(gm, [x0 + S, F + S, z], [x1 - S, F + S, z], [x1 - S, h - F - S, z], [x0 + S, h - F - S, z], { noOcc: 1, t: 9, uv: o.guv && o.guv(i), c: o.gc }); if (o.lock !== 0 && i % 2 == 0 && i < n - 1) q.box('steel', x1 - S / 2, h * .48, z + .02, .022, .05, .018); }
}
