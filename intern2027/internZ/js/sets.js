/* 舞台のセット。ゲームや場面ごとの、床・壁・置き物・明るさ・カメラの決めごと。
   SETS[id](k) → { pitch:見下ろす角度, box:[左右, 奥, 手前, 高さ] カメラに収める範囲, water:水面の高さ, sky:空の色, dim:明るさ } */
import * as T from '../lib/three.module.js';
import { G, Bake, vmat } from './geo.js';
import { tex } from './tex.js';
import { R0 } from './games/sumo.js';

const PI = Math.PI;
/* セットを組むための道具箱。k.b に足した形は最後に1つの塊になる */
export class Kit {
  constructor(stage) { this.stage = stage; this.g = new T.Group(); this.b = new Bake(); this.lid = null; this.sway = []; }
  add(m) { this.g.add(m); return m; }
  mat(name, rep, o = {}) { return new T.MeshStandardMaterial({ map: name ? tex(name, rep) : null, roughness: 0.65, ...o }); }
  wall(name, z, o = {}) { const w = o.w || 22, h = w / 2, m = new T.Mesh(new T.PlaneGeometry(w * 3, h), new T.MeshBasicMaterial({ map: tex(name, [3, 1]), color: o.tint || '#fff', fog: false })); m.position.set(0, h / 2 + (o.y ?? -1), z); this.add(m); this.b.add(G.box(1, 1, 1), o.base || '#8fb7c4', { y: -0.5, z: z + 0.5, sx: w * 3, sy: 1, sz: 1 }); return m; }
  ground(name, rep, y = -0.56, o = {}) { const m = new T.Mesh(new T.PlaneGeometry(60, 60), this.mat(name, [rep, rep], o)); m.rotation.x = -PI / 2; m.position.y = y; m.receiveShadow = true; return this.add(m); }
  /* 四角い床 */
  rect(name, rep, w, d, side, h = 0.55) { const s = new T.MeshStandardMaterial({ color: side, roughness: 0.8 }), m = new T.Mesh(new T.BoxGeometry(w * 2, h, d * 2), [s, s, this.mat(name, rep), s, s, s]); m.position.y = -h / 2; m.receiveShadow = true; m.castShadow = true; return this.add(m); }
  /* 丸い床。半径1で作り、舞台側で大きさを変える */
  round(name, side, rim) {
    const t = this.lid = new T.Group(), s = new T.MeshStandardMaterial({ color: side, roughness: 0.8 }), m = new T.Mesh(new T.CylinderGeometry(1, 0.95, 0.6, 64), [s, this.mat(name, [1, 1]), s]); m.position.y = -0.3; m.receiveShadow = true; m.rotation.y = PI / 2; t.add(m);
    this.rim = new T.MeshStandardMaterial({ color: rim, roughness: 0.55 }); const b = new Bake(); for (let i = 0; i < 60; i++) { const a = i / 60 * 2 * PI; b.add(G.ball(8), '#ffffff', { x: Math.sin(a) * 0.985, z: Math.cos(a) * 0.985, sx: 0.07, sy: 0.055, sz: 0.032, ry: a + 0.5 }); }
    const r = b.mesh(this.rim); r.castShadow = false; r.position.y = -0.015; t.add(r); t.scale.set(R0, 1, R0); return this.add(t);
  }
  plane(w, d, color, x, z, o = {}) { const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ color, map: o.map || null, transparent: true, opacity: o.a ?? 1, depthWrite: false })); m.rotation.x = -PI / 2; m.position.set(x, o.y ?? 0.015, z); m.renderOrder = -1; return this.add(m); }
  tub(w, d, c = '#c99255', dark = '#8d5a25') { for (const s of [-1, 1]) this.b.add(G.box(1, 1, 1), c, { x: s * (w + 0.35), y: -0.25, sx: 0.7, sy: 0.9, sz: d * 2 + 1.4 }).add(G.box(1, 1, 1), c, { z: s * (d + 0.35), y: -0.25, sx: w * 2 + 1.4, sy: 0.9, sz: 0.7 }).add(G.box(1, 1, 1), dark, { x: s * (w + 0.72), y: -0.3, sx: 0.06, sy: 0.14, sz: d * 2 + 1.5 }).add(G.box(1, 1, 1), dark, { z: s * (d + 0.72), y: -0.3, sx: w * 2 + 1.5, sy: 0.14, sz: 0.06 }); }
  rocks(list) { for (const [x, z, s, c = '#8d9a9e'] of list) this.b.add(G.rock(), c, { x, y: -0.35 + s * 0.2, z, sx: s * 1.2, sy: s * 0.75, sz: s, ry: x * 3 + z }); }
  bucket(x, y, z, s = 1) { this.b.add(G.cyl(0.42, 0.34, 0.5, 18, true), '#dba765', { x, y: y + 0.25 * s, z, s }).add(G.cyl(0.35, 0.35, 0.05, 18), '#b98145', { x, y: y + 0.06 * s, z, s }); for (const q of [0.12, 0.38]) this.b.add(G.ring(0.4, 0.03, 18), '#8d5a25', { x, y: y + q * s, z, rx: PI / 2, s }); }
  lantern(x, y, z, c = '#e0533a', s = 1) { this.b.add(G.ball(12), c, { x, y, z, sx: 0.36 * s, sy: 0.46 * s, sz: 0.36 * s }).add(G.cyl(0.2, 0.2, 0.1, 12), '#3a2a22', { x, y: y + 0.44 * s, z, s }).add(G.cyl(0.2, 0.2, 0.1, 12), '#3a2a22', { x, y: y - 0.44 * s, z, s }); }
  pine(x, z, s = 1, y = -0.3) { const b = this.b; b.add(G.cyl(0.13, 0.2, 1.8, 8), '#6f4a2e', { x, y: y + 0.8 * s, z, s, rz: 0.12 }); for (const [a, h, r] of [[-0.5, 1.3, 0.75], [0.55, 1.75, 0.8], [0, 2.3, 0.65]]) b.add(G.ball(12), '#3f7f58', { x: x + a * s, y: y + h * s, z, sx: r * s, sy: 0.32 * s, sz: r * 0.85 * s }); }
  done() { if (this.b.pos.length) this.add(this.b.mesh(vmat(0.7))); return this.g; }
}
const wide = { pitch: 52 }, box = (w, d, h = 1.6) => [w, -d, d, h];

export const SETS = {
  sumo(k) { k.wall('w_fuji', -10.5); k.round('dohyo', '#8b5033', '#f3e3bd'); k.rocks([[-7.2, -7.4, 1.2], [7.3, -7.8, 1.4], [-7.8, 6.8, 0.9]]); k.bucket(6.7, -0.55, 6.9, 1.3); return { pitch: 62, box: box(5.5, 5.5), water: -0.62 }; },
  boss(k) { k.wall('w_night', -10.5, { base: '#4b4a63' }); k.round('cobble', '#5d5a58', '#f5c438'); for (const x of [-6.4, 6.4]) for (const z of [-6.6, 6.2]) { k.b.add(G.cyl(0.12, 0.16, 2.6, 10), '#4a3430', { x, y: 0.5, z }); k.lantern(x, 2, z); } return { pitch: 62, box: box(5.5, 5.5, 2.4), water: -0.62, sky: '#4c4a78', dim: 0.94 }; },
  sweep(k) { k.wall('w_tile:#dfeaf0:#a9c2cf:#356b8f', -10.5); k.round('hex', '#356b8f', '#ffd45d'); k.bucket(-6.8, -0.5, 6.8, 1.4); k.bucket(6.9, -0.5, -6.9, 1.2); return { pitch: 62, box: box(5.5, 5.5), water: -0.62 }; },
  coins(k) { k.wall('w_tile', -10.6); k.rect('tile:#a9d6d8:#6fa9b3:4', [3, 4], 5.1, 7.2, '#327c8c'); for (const s of [-1, 1]) k.b.add(G.box(1, 1, 1), '#327c8c', { x: s * 5.2, y: 0.06, sx: 0.26, sy: 0.3, sz: 14.8 }).add(G.box(1, 1, 1), '#327c8c', { z: s * 7.3, y: 0.06, sx: 10.66, sy: 0.3, sz: 0.26 }); for (const s of [-1, 1]) k.b.add(G.cyl(0.55, 0.4, 1, 16), '#c9a33f', { x: s * 6.5, y: 0.1, z: -8.1 }); return { ...wide, box: box(5.3, 7.2), water: -0.62 }; },
  tiles(k) { k.wall('w_maple', -11); k.rocks([[-6.4, -8.1, 1.3], [-3.6, -8.8, 1], [3.2, -8.7, 1.2], [6.3, -8, 1.5], [-6.6, 8, 1.1], [6.8, 7.6, 1]]); k.pine(-7.6, -7.2, 1.3); return { ...wide, box: box(5.1, 7.2), water: -0.8, sky: '#fbeccb' }; },
  stop(k) { k.wall('w_shoji', -6, { base: '#674738', w: 18 }); k.ground('tatami', 7, 0); for (const s of [-1, 1]) { k.b.add(G.box(0.5, 9, 0.5), '#674738', { x: s * 6.3, y: 4, z: -5.4 }); k.lantern(s * 5, 4.9, -4.9, '#f0a34a', 1.2); } return { pitch: 20, box: [4.7, -4.6, 2, 6.8], water: null, sky: '#f4e7cb' }; },
  paint(k) { k.wall('w_tile:#f6e9ec:#d9c0c6:#f47f9d', -10.6); k.rect('tile:#f8f7ee:#d3d6cb:4', [3, 4], 5.05, 7.15, '#b9a5ad'); for (const s of [-1, 1]) k.b.add(G.cyl(0.3, 0.42, 1, 14), '#f47f9d', { x: s * 6.2, y: -0.1, z: -7.7 }).add(G.cyl(0.12, 0.12, 0.3, 10), '#fff6e2', { x: s * 6.2, y: 0.5, z: -7.7 }); return { ...wide, box: box(5.2, 7.2), water: -0.62 }; },
  bomb(k) { k.wall('w_brick', -10.2, { base: '#4c3735' }); k.ground('brick', 9); k.rect('planks:#b99a80:#6d4d3f:8', [1, 1.4], 5.05, 7.15, '#4c596f'); for (const s of [-1, 1]) for (let q = 0; q < 5; q++) k.b.add(G.cyl(0.26, 0.26, 1.5, 10), q % 2 ? '#9a6a45' : '#835637', { x: s * (6.3 + (q % 2) * 0.55), y: -0.25 + (q > 2 ? 0.45 : 0), z: -7 + q * 0.2, rx: PI / 2 }); k.b.add(G.cyl(0.18, 0.18, 30, 10), '#a5adb2', { x: 0, y: 3.2, z: -9.4, rz: PI / 2 }); return { ...wide, box: box(5.2, 7.2), water: null, sky: '#5b3a3b', dim: 0.95 }; },
  daruma(k) { k.wall('w_night', -12.5, { base: '#4b4a63' }); k.ground('carpet', 14); k.rect('planks:#dcc49a:#a37c50:8', [1, 1.6], 5.05, 7.6, '#387656'); for (const x of [-2.4, 0, 2.4]) k.plane(0.07, 11.6, '#f9f2dc', x, 0.3, { a: 0.8 }); for (const s of [-1, 1]) for (const z of [-5, 0, 5]) { k.b.add(G.cyl(0.07, 0.1, 1.9, 8), '#5b3d28', { x: s * 5.7, y: 0.4, z }); k.lantern(s * 5.7, 1.5, z, '#f0a34a', 0.8); } return { pitch: 48, box: [5.2, -9.4, 7.2, 2.6], water: null, sky: '#4c4a78', dim: 1 }; },
  mash(k) { k.wall('w_brick', -4.8, { base: '#4c3735', w: 20 }); k.ground('cobble', 9, 0); return { pitch: 15, box: [5.1, -1.5, 1.8, 7], water: null, sky: '#5b3a3b' }; },
  count(k) { k.wall('w_fuji', -9.6); k.ground('tile:#c8e1d6:#8fb9b3:4', 8); k.tub(5.5, 6.1); k.b.add(G.box(1, 1, 1), '#d9a25f', { z: 6.5, y: -0.06, sx: 12, sy: 0.12, sz: 1.9 }); return { pitch: 50, box: [5.6, -6.1, 7, 1.4], water: -0.5, pool: [5.5, 6.1] }; },
  noren(k) { k.wall('w_locker', -11.2, { base: '#7c5737' }); k.rect('planks:#c89a68:#7a5032:9', [1, 1.5], 5.05, 8.2, '#674738').position.z = -1; for (const s of [-1, 1]) for (let z = -8; z < 8; z += 2.6) k.b.add(G.box(0.3, 1.6, 2.3), (z | 0) % 2 ? '#d6b184' : '#caa273', { x: s * 5.5, y: 0.2, z }); return { ...wide, box: box(5.4, 7.4), water: -0.9 }; },
  zabuton(k) { k.wall('w_night', -11, { base: '#4b4a63' }); k.rocks([[-6.6, -7.6, 1.4, '#7c7f90'], [6.7, -7.8, 1.2, '#7c7f90'], [-7, 7.6, 1, '#7c7f90'], [7, 7.4, 1.2, '#7c7f90']]); for (const s of [-1, 1]) { k.b.add(G.cyl(0.1, 0.13, 2.4, 8), '#4a3430', { x: s * 6.3, y: 0.3, z: -5 }); k.lantern(s * 6.3, 1.7, -5); } return { ...wide, box: box(5.2, 7.2), water: -0.55, sky: '#4c4a78', dim: 1.02 }; },
  hockey(k) { k.wall('w_tile:#eef4f6:#c2d3dc:#315dc3', -10.8); k.ground('tile:#9fb9c8:#7d9bb0:4', 9); k.rect('tile:#f6fafa:#dbe7ea:4', [3, 4.2], 5.2, 7.3, '#9fb4bf'); return { ...wide, box: box(5.3, 7.9, 1.8), water: null }; },
  tug(k) { k.wall('w_maple', -10.8); k.ground('grass', 9, -0.02); k.rocks([[-6.2, -7.6, 1.2], [6.5, -7.2, 1], [-6.6, 5, 0.9], [6.6, 2.4, 0.8]]); k.pine(6.6, -6.2, 1.3, 0); k.pine(-6.9, -3.4, 1.1, 0); const s = 1.05; k.b.add(G.box(1, 1, 1), '#8d9a9e', { z: s, y: 0.06, sx: 7.4, sy: 0.24, sz: 0.3 }).add(G.box(1, 1, 1), '#8d9a9e', { z: -s, y: 0.06, sx: 7.4, sy: 0.24, sz: 0.3 }).add(G.box(1, 1, 1), '#8d9a9e', { x: -3.6, y: 0.06, sx: 0.3, sy: 0.24, sz: 2.3 }).add(G.box(1, 1, 1), '#8d9a9e', { x: 3.6, y: 0.06, sx: 0.3, sy: 0.24, sz: 2.3 }); k.plane(7, 1.9, '#43b3b8', 0, 0, { y: 0.03 }); return { pitch: 40, box: [4.4, -6.4, 6.2, 2], water: null, sky: '#fbeccb' }; },
  shoot(k) { k.wall('w_arcade', -11, { base: '#1b2236' }); k.ground('carpet', 14); k.rect('planks:#d9b88a:#9a6c42:8', [1, 1.6], 5.05, 8.2, '#674738').position.z = -1; k.b.add(G.box(1, 1, 1), '#c94334', { z: -6.5, y: 0.35, sx: 10.1, sy: 0.7, sz: 0.5 }).add(G.box(1, 1, 1), '#f9f2dc', { z: -6.5, y: 0.74, sx: 10.3, sy: 0.1, sz: 0.7 }); for (let x = -4; x <= 4; x += 2) k.b.add(G.cone(0.34, 0.4, 3), '#ffcf4a', { x, y: 0.38, z: -6.24, rx: PI }); k.plane(10, 0.12, '#fff6e2', 0, -2.9); return { ...wide, pitch: 50, box: [5.2, -8.4, 7, 1.9], water: null, sky: '#2b3550' }; },
  /* ── 場面 ── */
  board() { return { pitch: 50, box: [12, -14, 12, 2], water: -0.75, sky: '#82d5cd', steam: 0 }; },
  lobby(k) { k.wall('w_locker', -4.5, { base: '#7c5737', w: 16 }); k.ground('planks:#dcb583:#9a6c42:8', 7, 0); k.b.add(G.box(1, 1, 1), '#a87a4c', { z: -3, y: 0.3, sx: 12, sy: 0.16, sz: 1.2 }); for (const x of [-4.6, 4.7]) k.bucket(x, 0.38, -3, 1.1); return { pitch: 14, box: [4.7, -1, 1.5, 3.1], water: null, sky: '#b98d5f' }; },
  result(k) { k.wall('w_fuji', -6, { w: 18, y: -0.3 }); k.ground('tile:#cfe6e6:#93bcc1:4', 8, 0); k.bucket(-4.4, 0, -2.4, 1.3); k.bucket(4.5, 0, -2.6, 1.3); return { pitch: 15, box: [4.7, -1.4, 1.8, 3.3], water: null }; },
  final(k) {
    k.wall('w_fuji', -7.5, { w: 20, y: -0.3 }); k.ground('carpet:#7c2530:#94363f', 12, 0);
    [[-0.9, 1.7, '#f0c244'], [-3.1, 1.15, '#cfd6dc'], [1.3, 0.75, '#c98a5a'], [3.4, 0.3, '#a98d72']].forEach(([x, h, c]) => k.b.add(G.box(1, 1, 1), '#f7ecd2', { x, y: h / 2, sx: 2.1, sy: h, sz: 2 }).add(G.box(1, 1, 1), c, { x, y: h - 0.08, sx: 2.2, sy: 0.16, sz: 2.1 }));
    for (const s of [-1, 1]) { k.b.add(G.box(0.4, 9, 0.4), '#c94334', { x: s * 6.4, y: 4, z: -4 }); k.lantern(s * 5.6, 5.4, -3.6, '#f0a34a', 1.3); } return { pitch: 10, box: [4.6, -1, 2.6, 5], water: null, sky: '#dcefe9' };
  },
  /* 銭湯の表。オープニングとタイトルで使う */
  title(k) {
    const b = k.b, wood = '#8a5a3c', dark = '#4a3430', plas = '#f6e8cb', roof = '#3b4a63', x1 = G.box(1, 1, 1), bx = (c, x, y, z, sx, sy, sz, o) => b.add(x1, c, { x, y, z, sx, sy, sz, ...o });
    const sky = new T.Mesh(new T.PlaneGeometry(90, 45), new T.MeshBasicMaterial({ map: tex('w_night') })); sky.position.set(0, 13, -24); k.add(sky);
    k.ground('cobble:#8d8a9c:#5c5b70', 10, 0); for (let i = 0; i < 9; i++) bx('#d9cfb8', Math.sin(i * 2.3) * 0.25, 0.04, 0.4 + i * 1.5, 2.6 + (i % 3) * 0.2, 0.1, 1.15);
    bx(plas, 0, 2.3, -5, 13, 4.6, 6); for (const x of [-6.4, -4.2, -2.4, 2.4, 4.2, 6.4]) bx(wood, x, 2.3, -1.96, 0.3, 4.6, 0.14); bx(wood, 0, 0.35, -1.95, 13, 0.7, 0.12); bx(wood, 0, 3.7, -1.95, 13, 0.25, 0.14);
    for (const s of [-1, 1]) { bx('#ffd98c', s * 5.3, 2.2, -1.96, 1.8, 1.8, 0.1); for (let q = -2; q < 3; q++) bx(dark, s * 5.3 + q * 0.36, 2.2, -1.89, 0.08, 1.8, 0.06); bx('#ffd98c', s * 3.3, 2.2, -1.96, 1.3, 1.8, 0.1); for (let q = -1; q < 2; q++) bx(dark, s * 3.3 + q * 0.36, 2.2, -1.89, 0.08, 1.8, 0.06); }
    bx('#2a1c1a', 0, 1.7, -1.95, 4.4, 3.4, 0.1);
    /* 大屋根・玄関の屋根（瓦は細い棒を並べる） */
    b.add(G.prism(16, 3, 8.4), roof, { y: 4.5, z: -5 }); for (const s of [-1, 1]) for (let q = 0; q < 20; q++) b.add(G.cyl(0.11, 0.11, 8.6, 6), q % 2 ? '#4a5b78' : '#44546f', { x: s * (0.3 + q * 0.4), y: 7.5 - (0.3 + q * 0.4) * 3 / 8 + 0.04, z: -5, rx: PI / 2 }); bx('#2c3850', 0, 7.6, -5, 0.6, 0.4, 8.8);
    b.add(G.prism(7.4, 1.7, 3), '#33415a', { y: 3.95, z: -0.9 }); b.add(G.prism(5.6, 1.15, 0.1), plas, { y: 4, z: 0.62 }); for (const s of [-1, 1]) for (let q = 0; q < 10; q++) b.add(G.cyl(0.1, 0.1, 3.2, 6), q % 2 ? '#4a5b78' : '#44546f', { x: s * (0.2 + q * 0.38), y: 5.65 - (0.2 + q * 0.38) * 1.7 / 3.7 + 0.04, z: -0.9, rx: PI / 2 }); bx('#f0c244', 0, 5.85, 0.66, 0.9, 0.3, 0.2); for (const s of [-1, 1]) bx(wood, s * 2.75, 2, 0.4, 0.32, 4, 0.32); bx(wood, 0, 3.75, 0.4, 6, 0.32, 0.36);
    /* 煙突 */
    b.add(G.cyl(0.62, 0.85, 9.5, 20), '#c9a58d', { x: 4.6, y: 9, z: -8 }).add(G.cyl(0.7, 0.7, 0.35, 20), '#8a5148', { x: 4.6, y: 13.6, z: -8 });
    const sign = new T.Mesh(new T.PlaneGeometry(1, 1.9), new T.MeshBasicMaterial({ map: tex('cloth:#c94334:ゆ') })); sign.position.set(4.6, 11.4, -7.2); k.add(sign);
    for (const s of [-1, 1]) { k.lantern(s * 3.5, 3.1, 0.7, '#f08a3c', 1.25); k.lantern(s * 5.3, 3.3, -1.4, '#f08a3c'); k.pine(s * 8, 0, 1.5, 0); k.bucket(s * 3.7, 0, 0.3, 1.1); for (let q = 0; q < 7; q++) b.add(G.cyl(0.12, 0.12, 1.9, 8), q % 2 ? '#8fa05c' : '#7f9150', { x: s * (7.1 + q * 0.27), y: 0.9, z: -1.7 }); }
    k.b.add(G.ball(12), '#6f8a52', { x: -5.2, y: 0.3, z: 0.1, sx: 0.9, sy: 0.55, sz: 0.5 }).add(G.ball(12), '#6f8a52', { x: 5.4, y: 0.3, z: 0.1, sx: 0.9, sy: 0.55, sz: 0.5 });
    return { pitch: 8, box: [4.9, -1, 2.6, 6.6], water: null, sky: '#2a2f58', dim: 1.0 };
  },
};
