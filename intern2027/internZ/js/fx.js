/* しぶき・星・紙吹雪・波紋などの粒。あらかじめ用意した数だけを使い回す */
import * as T from '../lib/three.module.js';
const KINDS = { drop: [90, () => new T.SphereGeometry(0.13, 8, 6), 15, 1], star: [60, () => new T.OctahedronGeometry(0.17, 0), 11, 0], bubble: [70, () => new T.SphereGeometry(0.15, 10, 8), -1.2, 1], paper: [90, () => new T.PlaneGeometry(0.28, 0.18), 3.2, 0] };
export class Fx {
  constructor(scene) {
    this.sets = {}; this.o = new T.Object3D(); this.c = new T.Color();
    for (const [k, [n, geo, grav, lit]] of Object.entries(KINDS)) {
      const mat = k === 'bubble' ? new T.MeshBasicMaterial({ transparent: true, opacity: 0.62, depthWrite: false }) : lit ? new T.MeshStandardMaterial({ roughness: 0.15 }) : new T.MeshBasicMaterial({ side: T.DoubleSide }), m = new T.InstancedMesh(geo(), mat, n);
      m.frustumCulled = false; m.count = 0; scene.add(m); this.sets[k] = { m, n, grav, list: [] }; m.setColorAt(0, this.c.set('#fff'));
    }
    const rg = new T.RingGeometry(0.82, 1, 40); this.rings = Array.from({ length: 14 }, () => { const m = new T.Mesh(rg, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide })); m.visible = false; scene.add(m); return { m, t: 0, life: 0 }; });
  }
  burst(kind, n, x, y, z, o = {}) {
    const s = this.sets[kind], col = o.colors || [o.color || '#ffffff'];
    for (let i = 0; i < n && s.list.length < s.n; i++) { const a = Math.random() * 6.283, v = (o.sp ?? 3) * (0.35 + Math.random() * 0.8); s.list.push({ x: x + (o.spread || 0) * (Math.random() - 0.5), y, z: z + (o.spreadZ ?? o.spread ?? 0) * (Math.random() - 0.5), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (o.up ?? 5) * (0.55 + Math.random() * 0.6), t: 0, life: (o.life ?? 0.7) * (0.7 + Math.random() * 0.6), size: (o.size ?? 1) * (0.6 + Math.random() * 0.7), c: new T.Color(col[i % col.length]), r: Math.random() * 6 }); }
  }
  ring(x, y, z, color, size = 1.8, life = 0.35, face = false) { const r = this.rings.find((q) => q.t >= q.life) || this.rings[0]; r.t = 0; r.life = life; r.size = size; r.m.position.set(x, y, z); r.m.rotation.x = face ? -0.9 : -Math.PI / 2; r.m.material.color.set(color); }
  clear() { for (const s of Object.values(this.sets)) { s.list.length = 0; s.m.count = 0; } for (const r of this.rings) { r.t = r.life = 0; r.m.visible = false; } }
  update(dt) {
    for (const s of Object.values(this.sets)) {
      s.list = s.list.filter((p) => (p.t += dt) < p.life);
      s.list.forEach((p, i) => { p.vy -= s.grav * dt; if (s.grav < 4) { const k = Math.exp(-1.6 * dt); p.vx *= k; p.vz *= k; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const o = this.o, k = p.t / p.life; o.position.set(p.x, p.y, p.z); o.rotation.set(p.r + p.t * 7, p.r * 2 + p.t * 5, 0); o.scale.setScalar(p.size * (k > 0.7 ? (1 - k) / 0.3 : 1)); o.updateMatrix(); s.m.setMatrixAt(i, o.matrix); s.m.setColorAt(i, p.c); });
      s.m.count = s.list.length; if (s.m.count) { s.m.instanceMatrix.needsUpdate = true; s.m.instanceColor.needsUpdate = true; }
    }
    for (const r of this.rings) { if (r.t >= r.life) { r.m.visible = false; continue; } r.t += dt; const k = Math.min(1, r.t / r.life); r.m.visible = true; r.m.scale.setScalar(0.25 + (r.size - 0.25) * (1 - (1 - k) ** 2)); r.m.material.opacity = 1 - k; }
  }
}
