/* たくさんの小さな形を、頂点の色つきで1つにまとめる（描く回数を減らして携帯でも軽くする） */
import * as T from '../lib/three.module.js';
const cache = new Map(), once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
export const G = {
  box: (w, h, d) => once(`b${w},${h},${d}`, () => new T.BoxGeometry(w, h, d)),
  ball: (q = 16) => once(`s${q}`, () => new T.SphereGeometry(1, q, Math.round(q * 0.7))),
  cyl: (a, b, h, q = 16, open = false) => once(`c${a},${b},${h},${q},${open}`, () => new T.CylinderGeometry(a, b, h, q, 1, open)),
  cone: (r, h, q = 12) => once(`n${r},${h},${q}`, () => new T.ConeGeometry(r, h, q)),
  ring: (r, t, q = 32, a = 6.2832) => once(`t${r},${t},${q},${a}`, () => new T.TorusGeometry(r, t, 8, q, a)),
  rock: (d = 0) => once(`d${d}`, () => new T.DodecahedronGeometry(1, d)),
  disc: (r, q = 32) => once(`i${r},${q}`, () => new T.CircleGeometry(r, q)),
  prism: (w, h, d) => once(`p${w},${h},${d}`, () => { const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g; }),
};
const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(), C = new T.Color();
export class Bake {
  constructor() { this.pos = []; this.nor = []; this.col = []; }
  /* o: { x,y,z, rx,ry,rz, s または sx,sy,sz, grad: 下側の色 } */
  add(geo, color, o = {}) {
    const g = geo.index ? (geo.userData.flat ||= geo.toNonIndexed()) : geo, p = g.attributes.position, n = g.attributes.normal, s = o.s ?? 1;
    M.compose(P.set(o.x || 0, o.y || 0, o.z || 0), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0)), S.set(o.sx ?? s, o.sy ?? s, o.sz ?? s)); if (o.m) M.premultiply(o.m);
    const nm = new T.Matrix3().getNormalMatrix(M), v = new T.Vector3(); C.set(color); const { r, g: gg, b } = C;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); this.pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); this.nor.push(v.x, v.y, v.z); this.col.push(r, gg, b); }
    return this;
  }
  mesh(mat, shadow = true) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
    const m = new T.Mesh(g, mat || new T.MeshLambertMaterial({ vertexColors: true })); m.castShadow = shadow; m.receiveShadow = true; return m;
  }
}
export const vmat = (rough = 0.6, o = {}) => new T.MeshStandardMaterial({ vertexColors: true, roughness: rough, ...o });
