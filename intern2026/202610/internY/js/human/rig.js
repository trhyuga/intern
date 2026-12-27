// ============================================================
//  骨格。どの骨も「素立ちで回転ゼロ」にそろえ、腕と脚は“まっすぐ下ろした姿勢”を基準に動かせるようにする
// ============================================================
import * as T from '../../lib/three.module.js';
import { H } from './asset.js';
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const Y_ = V(0, -1, 0);
// 論理名 → 骨の名前
export const NAME = { hip: 'root', low: 'spine05', mid: 'spine03', chest: 'spine01', neck: 'neck01', neck2: 'neck03', head: 'head' };
for (const s of 'LR') Object.assign(NAME, { ['clav' + s]: 'clavicle.' + s, ['arm' + s]: 'upperarm01.' + s, ['fore' + s]: 'lowerarm01.' + s, ['twist' + s]: 'lowerarm02.' + s, ['hand' + s]: 'wrist.' + s, ['leg' + s]: 'upperleg01.' + s, ['shin' + s]: 'lowerleg01.' + s, ['foot' + s]: 'foot.' + s, ['toe' + s]: 'toe2-1.' + s });
export const LOGIC = Object.keys(NAME);
export function jointsOf(P) { const J = {}, at = i => V(P[(H.nv + i) * 3], P[(H.nv + i) * 3 + 1], P[(H.nv + i) * 3 + 2]); H.bones.forEach((b, i) => J[b] = at(i)); H.ends.forEach((b, i) => J[b + '>'] = at(H.nj + i)); return J; }
export class Rig {
  constructor(J) {
    this.J = J; this.bones = H.bones.map(n => { const b = new T.Bone(); b.name = n; return b; }); this.b = {};
    H.bones.forEach((n, i) => { const p = H.parent[i], b = this.bones[i]; b.position.copy(J[n]); if (p >= 0) { b.position.sub(J[H.bones[p]]); this.bones[p].add(b); } this.b[n] = b; });
    this.root = this.bones[0]; this.root.updateMatrixWorld(true); this.skeleton = new T.Skeleton(this.bones);
    this.L = {}; for (const k in NAME) this.L[k] = this.b[NAME[k]];
    // 基準姿勢への補正
    const D = this.D = {}, dir = (a, b) => J[b].clone().sub(J[a]).normalize(), q = d => new T.Quaternion().setFromUnitVectors(d, Y_);
    for (const k of LOGIC) D[k] = new T.Quaternion();
    this.len = {}; this.fingers = { L: [], R: [] };
    for (const s of 'LR') {
      const n = x => NAME[x + s]; D['arm' + s] = q(dir(n('arm'), n('fore'))); D['fore' + s] = q(dir(n('fore'), n('hand'))); D['twist' + s] = D['fore' + s];
      const mid = J['finger3-1.' + s], hd = mid.clone().sub(J[n('hand')]).normalize(); D['hand' + s] = q(hd);
      D['leg' + s] = q(dir(n('leg'), n('shin'))); D['shin' + s] = q(dir(n('shin'), n('foot')));
      this.len['arm' + s] = J[n('arm')].distanceTo(J[n('fore')]); this.len['fore' + s] = J[n('fore')].distanceTo(J[n('hand')]); this.len['leg' + s] = J[n('leg')].distanceTo(J[n('shin')]); this.len['shin' + s] = J[n('shin')].distanceTo(J[n('foot')]);
      // 手のひらの向き：人差し指と小指の付け根から
      const across = J['finger5-1.' + s].clone().sub(J['finger2-1.' + s]).normalize(), pn = V().crossVectors(hd, across).multiplyScalar(s == 'L' ? -1 : 1).normalize(); this['palm' + s] = pn;
      for (let i = 1; i <= 5; i++) for (let j = 1; j <= 3; j++) { const a = `finger${i}-${j}.${s}`, b = j < 3 ? `finger${i}-${j + 1}.${s}` : a + '>'; const d = dir(a, b); this.fingers[s].push({ b: this.b[a], i, j, ax: V().crossVectors(d, pn).normalize(), sp: pn.clone() }); }
    }
    this.par = {}; for (const k of LOGIC) { const p = this.L[k].parent; this.par[k] = LOGIC.find(q => this.L[q] === p); }
    this.Di = {}; for (const k of LOGIC) this.Di[k] = this.par[k] ? D[this.par[k]].clone().invert() : new T.Quaternion();
    this.foot = J['foot.L'].y; // くるぶしの高さ
  }
  // 論理回転（まっすぐ下ろした姿勢からの回転）を骨へ
  apply(k, q) { this.L[k].quaternion.copy(this.Di[k]).multiply(q).multiply(this.D[k]); }
}
