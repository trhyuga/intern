// ============================================================
//  俳優：人体・表情・感染・動きをまとめる窓口。ゲーム側の約束（place / setDecay / anim / mouth / lid / look …）は以前と同じ
// ============================================================
import * as T from '../../lib/three.module.js';
import { H, blend } from './asset.js';
import { Rig, V, jointsOf } from './rig.js';
import { buildBody, MORPHS, rng } from './body.js';
import { buildHair, strandTex } from './hair.js';
import { buildClothes } from './cloth.js';
import { uniforms, skinMat, eyeMat, hairMat, hairDepth, clothMat, plainMat, lashMat } from './skin.js';
import { getVisualInfection, sat } from './infection.js';
import { Motion } from './motion.js';
import { expression } from './face.js';
import { CAST } from './identity.js';
const cache = {};
// 1人ぶんの形。同じ設定なら使い回す（感染の値は個体ごと）
export function build(type, c = CAST[type], key = type) {
  if (cache[key]) return cache[key]; const P = blend(c.body, c.face); let top = 0; for (const v of H.A.f_body) top = Math.max(top, P[v * 3 + 1]); const k = c.h / top; for (let i = 0; i < P.length; i++) P[i] *= k;
  const J = jointsOf(P), cl = buildClothes(P, c, J), b = buildBody(P, c, J, cl.covered), hair = buildHair(b.frame, c, J); return cache[key] = { P, J, ...b, hair, cloth: cl.parts, k };
}
export function forget(key) { const g = cache[key]; if (!g) return; for (const x of [g.head, g.skin, g.lash, g.teeth, g.brow, g.hair, ...g.cloth.map(q => q.g)]) x.dispose(); delete cache[key]; }
export function applyInfection(U, d, v = getVisualInfection(d)) { U.uDecay.value = d; U.uPal.value = v.pallor; U.uCirc.value = v.circles; U.uMot.value = v.mottling; U.uVein.value = v.veins; U.uDry.value = v.drySkin; U.uCrumb.value = v.crumble; U.uHaze.value = v.eyeHaze; U.uMess.value = v.hairMess; }
const eyeG = new T.SphereGeometry(1, 40, 30); { const p = eyeG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, y); if (z > 0 && r < .52) p.setZ(i, z + .085 * Math.pow(1 - (r / .52) ** 2, 1.2)); } eyeG.computeVertexNormals(); }
const blobG = new T.PlaneGeometry(.95, .75), blobM = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }); })();
export class Actor {
  constructor(type, o = {}) {
    const c = this.c = o.c || CAST[type]; this.type = type; const G = this.G = { ...build(type, c, o.key || type), k: 1 }; const U = this.U = uniforms(c); U.uMouth.value.copy(G.mouth); G.eyes.forEach((e, i) => U.uIr.value.setComponent(i, .0060 * Math.pow(e.r / .0140, .35) / e.r * (c.irisK || 1))); { const b = { w: 1, y: 0, base: .5, ...c.brow }; U.uBrow.value.set(.0128, G.eyes[0].c.y + .0178 + b.y, b.w, b.base); }
    const root = this.root = new T.Group(), sc = this.sc = new T.Group(); root.add(sc); const rig = this.rig = new Rig(G.J); sc.add(rig.root); rig.root.updateMatrixWorld(true); this.M = {}; this.parts = {};
    const sk = (g, m, n) => { const e = new T.SkinnedMesh(g, m); e.bind(rig.skeleton, new T.Matrix4()); e.frustumCulled = false; e.castShadow = !o.hi; e.receiveShadow = true; this.M[n] = m; this.parts[n] = e; sc.add(e); return e; };
    const head = sk(G.head, skinMat(U, 'head'), 'head'); sk(G.skin, skinMat(U, 'skin'), 'skin'); G.cloth.forEach((q, i) => sk(q.g, clothMat(U, q.w), q.name));
    const teeth = sk(G.teeth, plainMat(U), 'teeth'); const lm = lashMat(U); const lash = sk(G.lash, lm, 'lash'); const brow = sk(G.brow, new T.MeshStandardMaterial({ color: new T.Color(c.hc).multiplyScalar(1.5).lerp(new T.Color(c.skin), .035), roughness: .85, side: T.DoubleSide, vertexColors: true }), 'brow'); for (const e of [teeth, lash, brow]) e.castShadow = false;
    // 髪と目は頭の骨に固定
    const hb = rig.b.head, HJ = G.J.head; const rigid = (g, m, n) => { const e = new T.Mesh(g, m); e.position.copy(HJ).negate(); e.frustumCulled = false; e.castShadow = !o.hi; e.receiveShadow = true; this.M[n] = m; this.parts[n] = e; hb.add(e); return e; };
    rigid(G.hair, hairMat(U, strandTex()), 'hair').customDepthMaterial = hairDepth(U, strandTex()); this.eyes = G.eyes.map((e, i) => { const m = rigid(eyeG, eyeMat(U, i), 'eye' + i); m.position.copy(e.c).sub(HJ); m.scale.setScalar(e.r); m.castShadow = false; return m; });
    this.H = new T.Group(); this.H.position.copy(G.frame.C).sub(HJ); this.H.position.y -= .035; hb.add(this.H);
    this.face = [head, lash, brow]; this.teeth = teeth; this.inf = new Float32Array(MORPHS.length);
    this.blob = new T.Mesh(blobG, blobM); this.blob.rotation.x = -Math.PI / 2; this.blob.position.y = .012; root.add(this.blob);
    const r = rng(c.seed + 5); this.asym = r(); this.side = r() > .5 ? 1 : -1; this.t = Math.random() * 10; this.anim = o.anim || 'idle'; this.speed = 1; this.mouth = 0; this.lid = 1; this.look = [0, 0]; this.headR = [0, 0, 0]; this.jit = 0; this.expr = null; this.exprW = {}; this.blink = 1 + r() * 3; this.over = {};
    this.motion = new Motion(this, rig, c); this.motion.touchPoints(G.P, H); this.setDecay(o.decay || 0); if (o.blood) U.uBlood.value = o.blood; this.update(.001);
  }
  // 感染：見た目の連続値を1か所で計算し、材質・表情・動きへ配る
  setDecay(d) { this.decay = d; const v = this.v = { ...getVisualInfection(d), ...this.over }, U = this.U; applyInfection(U, d, v); if (!this.dirtFixed) U.uDirt.value = .05 + v.scuff * .60;
    // 血：脚本が入れた値はそのまま残し、感染から決まる分だけを入れかえる（0→1→0 と戻せば元に戻る）
    if (!this.bloodFixed) { if (U.uBlood.value !== this._ab) this._sb = U.uBlood.value; this._ab = U.uBlood.value = Math.max(this._sb || 0, sat(d * 2 - 1.2) * .85); } }
  get pos() { return this.root.position; }
  place(x, z, yaw = 0, y = 0) { this.root.position.set(x, y, z); this.root.rotation.y = yaw; this.motion.reset(); return this; }
  faceTo(x, z) { this.root.rotation.y = Math.atan2(x - this.pos.x, z - this.pos.z); return this; }
  headWorld(v = V()) { return this.H.getWorldPosition(v); }
  dispose() { this.root.removeFromParent(); this.rig.skeleton.dispose(); for (const k in this.M) this.M[k].dispose(); }
  update(dt) {
    this.t += dt * this.speed; this.U.uTime.value = this.t; this.motion.update(dt * this.speed, dt); expression(this, dt);
    for (const f of this.face) for (let i = 0; i < this.inf.length; i++) f.morphTargetInfluences[i] = this.inf[i]; this.teeth.morphTargetInfluences[0] = this.inf[0]; this.U.uOpen.value = this.inf[0] + this.inf[17] * .4 + this.inf[16] * .4;
    this.blob.visible = !this.blobOff && this.motion.upright;
  }
}
// 一人称で見える自分の手（手首が原点、指先が +Y、手のひらが +Z）
export class ViewHand {
  constructor(side, U, type = 'me') {
    const G = build(type), J = G.J, rig = this.rig = new Rig(J), g = G.skin.clone(), src = G.skin.index.array, p = G.skin.attributes.position, k = side == 'L' ? 1 : -1, el = J['lowerarm01.' + side], wr = J['wrist.' + side], ax = wr.clone().sub(el), L = ax.length(); ax.normalize(); const keep = i => p.getX(i) * k > .1 && (p.getX(i) - el.x) * ax.x + (p.getY(i) - el.y) * ax.y + (p.getZ(i) - el.z) * ax.z > -.01; const ix = []; for (let i = 0; i < src.length; i += 3) if (keep(src[i]) && keep(src[i + 1]) && keep(src[i + 2])) ix.push(src[i], src[i + 1], src[i + 2]); g.setIndex(ix);
    { U.uWr.value.set(Math.abs(wr.x), wr.y, wr.z); U.uWx.value.set(ax.x * k, ax.y, ax.z); } const m = new T.SkinnedMesh(g, skinMat(U, 'skin')), h = new T.Group(); h.add(rig.root); rig.root.updateMatrixWorld(true); m.bind(rig.skeleton, new T.Matrix4()); m.frustumCulled = false; h.add(m);
    const y = J['finger3-1.' + side].clone().sub(wr).normalize(), z = rig['palm' + side].clone(), x = V().crossVectors(y, z).normalize(); z.crossVectors(x, y); const R = new T.Matrix4().makeBasis(x, y, z).invert(); h.quaternion.setFromRotationMatrix(R); h.position.copy(wr).applyMatrix4(R).negate(); this.root = new T.Group(); this.root.add(h); this.f = rig.fingers[side]; let top = 0; const q = V(); for (const i of new Set(ix)) { q.fromBufferAttribute(p, i).applyMatrix4(R).add(h.position); if (Math.abs(q.x) < .012 && Math.abs(q.y - .052) < .012) top = Math.max(top, q.z); } this.palmZ = top; this.curl(.22);
  }
  curl(c, t = 0) { for (const f of this.f) f.b.quaternion.setFromAxisAngle(f.ax, f.i == 1 ? .1 + c * .35 : c * (.7 + .08 * f.i) * (f.j == 3 ? .7 : 1) + Math.sin(t * .9 + f.i) * .02); }
}
