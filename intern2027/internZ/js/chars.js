/* 8人のキャラクター（銭湯に住む まるい精）。色だけでなく頭の飾りでも見分けられる。
   目と口と手足は別の部品にして、表情と身ぶりをつける */
import * as T from '../lib/three.module.js';
import { G, Bake, vmat } from './geo.js';
export const CHARS = [
  { name: 'ゆずまる', color: '#f2b71f', dark: '#a87200', d: 'のんびり屋。ゆず湯の生まれ' },
  { name: 'ももてぬ', color: '#ee6f78', dark: '#b53a46', d: 'おしゃれ好き。手ぬぐいは毎日かえる' },
  { name: 'おけすけ', color: '#3f86d6', dark: '#1f5499', d: 'しっかり者。おけは宝もの' },
  { name: 'こけたん', color: '#52a852', dark: '#2c7434', d: 'はずかしがり屋。岩風呂のすみが好き' },
  { name: 'ふじのん', color: '#9a6fd0', dark: '#67409b', d: '夢は大きく日本一' },
  { name: 'かっぱん', color: '#27b0a4', dark: '#0f726a', d: '泳ぎの名人。皿はいつもぴかぴか' },
  { name: 'おさるん', color: '#a9714a', dark: '#754728', d: '山の湯の主。雪の日も元気' },
  { name: 'しろたま', color: '#f4efe6', dark: '#6f675c', d: '頭のアヒルと いつもいっしょ' },
];
const W = '#fffaf0', INK = '#2b1d16', B = G.ball(18), b8 = G.ball(10);
const bodyMat = vmat(0.5), faceMat = vmat(0.35);

function topOf(i, k) {
  const y0 = 1.08, add = (g, c, x, y, z, o = {}) => k.add(g, c, { x, y: y + y0, z, ...o }), e = (c, x, y, z, a, b = a, d = a, o = {}) => add(b8, c, x, y, z, { sx: a, sy: b, sz: d, ...o });
  if (i === 0) { add(G.cyl(0.035, 0.05, 0.2, 8), '#6b4a22', 0, 0.1, 0); for (const s of [-1, 1]) e('#3f8f3a', s * 0.24, 0.21, 0, 0.27, 0.05, 0.14, { rz: s * 0.35 }); }
  else if (i === 1) { add(G.box(0.76, 0.14, 0.52), W, 0, 0.05, 0); add(G.box(0.7, 0.12, 0.47), W, 0, 0.17, 0); for (const x of [-0.2, 0.2]) add(G.box(0.08, 0.3, 0.54), '#d6404d', x, 0.1, 0); }
  else if (i === 2) { add(G.cyl(0.36, 0.45, 0.4, 20), '#d9a25f', 0, 0.1, 0); for (const y of [0, 0.22]) add(G.ring(0.42, 0.03, 24), '#8d5a25', 0, y, 0, { rx: Math.PI / 2, s: 1 - y * 0.35 }); }
  else if (i === 3) { for (const [x, y, z, r] of [[0, 0.1, 0, 0.27], [-0.27, 0.01, 0.05, 0.19], [0.27, 0.01, 0.02, 0.2]]) e('#8fd06a', x, y, z, r); e('#fff3b8', 0.06, 0.38, 0.06, 0.09); }
  else if (i === 4) { add(G.cyl(0.14, 0.46, 0.48, 20), '#3b66b0', 0, 0.14, 0); add(G.cyl(0.13, 0.27, 0.22, 20), W, 0, 0.3, 0); }
  else if (i === 5) { for (let q = 0; q < 9; q++) { const a = q / 9 * 6.283; e('#1f6b43', Math.sin(a) * 0.35, -0.03, Math.cos(a) * 0.35, 0.16, 0.06); } e('#dff8fa', 0, 0.04, 0, 0.29, 0.07, 0.29); }
  else if (i === 6) { e(W, 0, 0, 0, 0.38, 0.11, 0.32); add(G.box(0.3, 0.07, 0.24), '#5b9bd0', 0, 0.1, 0); }
  else { e('#ffd23e', 0, 0.1, 0, 0.28, 0.19, 0.33); e('#ffd23e', 0, 0.37, 0.15, 0.18); e('#f0782d', 0, 0.35, 0.33, 0.1, 0.035, 0.08); for (const s of [-1, 1]) e(INK, s * 0.09, 0.42, 0.29, 0.028); }
}
/* 形は種類ごとに1回だけ作り、何人出しても使い回す */
const shapes = [], eyes = {};
function shape(i) {
  if (shapes[i]) return shapes[i]; const c = CHARS[i], k = new Bake();
  k.add(B, c.color, { y: 0.56, sx: 0.64, sy: 0.58, sz: 0.62 }).add(B, i === 7 ? '#ffe3dc' : W, { y: 0.44, z: 0.2, sx: 0.46, sy: 0.4, sz: 0.46 });
  for (const s of [-1, 1]) k.add(b8, '#ff9d8a', { x: s * 0.38, y: 0.6, z: 0.5, sx: 0.09, sy: 0.055, sz: 0.04 });
  if (i === 5) k.add(b8, '#f5c542', { y: 0.63, z: 0.63, sx: 0.17, sy: 0.05, sz: 0.13 });
  if (i === 6) { for (const s of [-1, 1]) k.add(b8, c.color, { x: s * 0.64, y: 0.86, sx: 0.2, sy: 0.2, sz: 0.1 }).add(b8, '#f3c9a5', { x: s * 0.65, y: 0.86, z: 0.06, sx: 0.12, sy: 0.12, sz: 0.07 }); k.add(B, '#f3c9a5', { y: 0.68, z: 0.19, sx: 0.45, sy: 0.3, sz: 0.42 }); }
  topOf(i, k); const geo = (f) => { const q = new Bake(); f(q); return q.mesh(null).geometry; };
  return shapes[i] = { body: k.mesh(null).geometry, hand: geo((q) => q.add(b8, c.color, { sx: 0.15, sy: 0.18, sz: 0.17 })), foot: geo((q) => q.add(b8, c.dark, { y: 0.02, z: 0.05, sx: 0.19, sy: 0.11, sz: 0.25 })) };
}
function face() {
  if (eyes.open) return eyes; const geo = (f) => { const q = new Bake(); f(q); return q.mesh(null).geometry; };
  eyes.open = geo((q) => { for (const s of [-1, 1]) q.add(b8, INK, { x: s * 0.21, sx: 0.085, sy: 0.125, sz: 0.05 }).add(b8, W, { x: s * 0.21 + 0.028, y: 0.05, z: 0.045, s: 0.03 }); });
  eyes.happy = geo((q) => { for (const s of [-1, 1]) q.add(G.ring(0.085, 0.026, 12, Math.PI), INK, { x: s * 0.21, y: -0.03, z: 0.02 }); });
  eyes.dizzy = geo((q) => { for (const s of [-1, 1]) for (const r of [0.75, -0.75]) q.add(G.box(0.2, 0.042, 0.04), INK, { x: s * 0.22, y: r > 0 === s > 0 ? -0.045 : 0.045, z: 0.02, rz: r * 0.8 }); });
  eyes.sad = geo((q) => { for (const s of [-1, 1]) q.add(G.ring(0.08, 0.026, 12, Math.PI), INK, { x: s * 0.21, y: 0.03, z: 0.02, rz: Math.PI }).add(b8, '#8fdcf2', { x: s * 0.25, y: -0.12, z: 0.03, sx: 0.05, sy: 0.08, sz: 0.03 }); });
  eyes.mouth = geo((q) => q.add(b8, '#7a2b2b', { sx: 0.1, sy: 0.1, sz: 0.04 }).add(b8, '#ff8d86', { y: -0.045, z: 0.02, sx: 0.06, sy: 0.04, sz: 0.03 })); return eyes;
}
export function makeChar(i) {
  const g = new T.Group(), body = new T.Group(), s = shape(i), f = face(), m = (geo, mat, x = 0, y = 0, z = 0, sh = true) => { const o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = sh; body.add(o); return o; };
  g.add(body); m(s.body, bodyMat);
  const u = { body, kind: i, hands: [-1, 1].map((k) => m(s.hand, bodyMat, k * 0.63, 0.5, 0.12)), feet: [-1, 1].map((k) => m(s.foot, bodyMat, k * 0.25, 0.08, 0.1)), eyes: {}, mouth: m(f.mouth, faceMat, 0, 0.56, 0.645, false), blink: Math.random() * 3, sq: 0 };
  for (const k of ['open', 'happy', 'dizzy', 'sad']) { u.eyes[k] = m(f[k], faceMat, 0, 0.75, 0.55, false); u.eyes[k].visible = k === 'open'; }
  g.userData = u; return g;
}
/* 表情。name: open | happy | dizzy | sad | scared、mouth: 口の開き 0〜1 */
export function setFace(g, name, mouth, dt) {
  const u = g.userData, k = name === 'scared' ? 'open' : name; for (const e in u.eyes) u.eyes[e].visible = e === k;
  u.blink -= dt; if (u.blink < -0.12) u.blink = 1.8 + Math.random() * 2.6; u.eyes.open.scale.set(name === 'scared' ? 1.3 : 1, name === 'scared' ? 1.35 : u.blink < 0 ? 0.12 : 1, 1);
  const my = mouth > 0.05 ? 0.35 + mouth * 1.2 : 0.28; u.mouth.scale.set(mouth > 0.05 ? 0.7 + mouth * 0.7 : 0.55, my, 1); u.mouth.position.y = u.kind === 5 ? 0.52 : 0.57 - mouth * 0.05;
}
/* 名札用の小さな顔写真を一度だけ作る */
export function portraits() {
  const r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(160, 160, false);
  const cam = new T.PerspectiveCamera(28, 1, 0.1, 20); cam.position.set(0.8, 1.15, 3.55); cam.lookAt(0, 0.74, 0);
  const out = CHARS.map((_, i) => { const s = new T.Scene(); s.add(new T.HemisphereLight('#fff', '#d9b58c', 2.4)); const d = new T.DirectionalLight('#fff', 2); d.position.set(2, 4, 5); s.add(d); const c = makeChar(i); setFace(c, 'open', 0.25, 0); c.userData.eyes.open.scale.y = 1; s.add(c); r.render(s, cam); return r.domElement.toDataURL(); });
  r.dispose(); r.forceContextLoss(); return out;
}
