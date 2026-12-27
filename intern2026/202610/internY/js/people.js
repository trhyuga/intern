// ============================================================
//  登場人物の窓口。人体そのものは js/human/ にある（asset=素体 / body・hair・cloth=形 / skin=質感 / rig・motion=動き / face=表情 / infection=感染）
// ============================================================
import * as T from '../lib/three.module.js';
import { loadHuman } from './human/asset.js';
import { loadTextures } from './human/skin.js';
export { Actor, ViewHand, applyInfection } from './human/actor.js';
export { CAST } from './human/identity.js';
export const loadPeople = () => Promise.all([loadHuman(), loadTextures()]);
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// 部品を1つの形にまとめる（背景づくりで使う）
export function merge(list) {
  let n = 0, m = 0; for (const g of list) { n += g.attributes.position.count; m += g.index ? g.index.count : g.attributes.position.count; }
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), S = new Float32Array(n), R = new Float32Array(n * 3), I = new Uint32Array(m); let o = 0, q = 0;
  for (const g of list) {
    const c = g.attributes.position.count; P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3);
    const cc = g.userData.col || [1, 1, 1], s = g.userData.skin ?? 0;
    if (g.attributes.color) C.set(g.attributes.color.array, o * 3); else for (let i = 0; i < c; i++) C.set(cc, (o + i) * 3);
    for (let i = 0; i < c; i++) { S[o + i] = s; R[(o + i) * 3 + 1] = 1; }
    const ix = g.index ? g.index.array : null; const l = ix ? ix.length : c; for (let i = 0; i < l; i++) I[q + i] = (ix ? ix[i] : i) + o; o += c; q += l;
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('aSkin', new T.BufferAttribute(S, 1)); g.setAttribute('aReg', new T.BufferAttribute(R, 3)); g.setIndex(new T.BufferAttribute(I, 1)); return g;
}
