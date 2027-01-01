/* 3Dの舞台。光・カメラ・キャラの身ぶり・粒など、全部の場面に共通の見た目。
   床や壁は sets.js、ゲームごとの道具は views.js。どれも状態を受け取って描くだけで、勝敗には関わらない */
import * as T from '../lib/three.module.js';
import { makeChar, setFace, CHARS } from './chars.js';
import { VIEWS } from './views.js';
import { SETS, Kit } from './sets.js';
import { Fx } from './fx.js';
import { G, Bake, vmat } from './geo.js';
import { make, tex } from './tex.js';
import { R0, SHRINK_AT, SHRINK_END } from './games/sumo.js';

const PI = Math.PI, lerp = (a, b, k) => a + (b - a) * k, flat = (g) => g.rotateX(-PI / 2);
export const TEAM = ['#e0483a', '#3a78e0'];

const CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;      // 揺れを減らす設定の端末
export class Stage {
  constructor(canvas) {
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.r.shadowMap.enabled = true;
    const s = this.s = new T.Scene(); s.background = new T.Color('#dcefe9'); this.cam = new T.PerspectiveCamera(34, 1, 0.5, 120);
    this.hemi = new T.HemisphereLight('#fffaf0', '#c9b9a0', 2); s.add(this.hemi);
    const sun = this.sun = new T.DirectionalLight('#fff3dc', 2.3); sun.position.set(-5, 15, 7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -9.5, right: 9.5, top: 10.5, bottom: -10.5, near: 1, far: 36 }); sun.shadow.normalBias = 0.03; s.add(sun, sun.target);
    /* 水面：手前を濃く、奥を明るく。波は少なめ */
    const wg = flat(new T.PlaneGeometry(60, 44, 1, 8)), a = new T.Color('#319eaa'), b = new T.Color('#82d5cd'), c = new T.Color(), col = []; for (let i = 0; i < wg.attributes.position.count; i++) { c.copy(a).lerp(b, T.MathUtils.clamp((8 - wg.attributes.position.getZ(i)) / 20, 0, 1)); col.push(c.r, c.g, c.b); } wg.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    this.water = new T.Group(); const w = this.sea = new T.Mesh(wg, new T.MeshLambertMaterial({ vertexColors: true })); w.receiveShadow = true; this.waves = tex('waves', [7, 5]); const wv = new T.Mesh(flat(new T.PlaneGeometry(60, 44)), new T.MeshBasicMaterial({ map: this.waves, transparent: true, opacity: 0.5, depthWrite: false })); wv.position.y = 0.01; this.water.add(w, wv); s.add(this.water);
    const puff = make(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,.6)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
    this.steam = Array.from({ length: 8 }, (_, i) => { const p = new T.Sprite(new T.SpriteMaterial({ map: puff, transparent: true, depthWrite: false })); p.userData = { s: i % 2 ? 1 : -1, z: -8 + (i >> 1) * 1.1, o: i * 0.37 }; s.add(p); return p; });
    this.fx = new Fx(s); this.chars = []; this.cast = []; this.an = [];
    const sh = make(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 4, 32, 32, 31); q.addColorStop(0, 'rgba(16,42,56,.55)'); q.addColorStop(0.6, 'rgba(16,42,56,.34)'); q.addColorStop(1, 'rgba(16,42,56,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }), sg = flat(new T.PlaneGeometry(1.9, 1.9));
    this.blobs = Array.from({ length: 8 }, () => { const m = new T.Mesh(sg, new T.MeshBasicMaterial({ map: sh, transparent: true, depthWrite: false })); m.visible = false; s.add(m); return m; });
    const ring = (a, b, c, o = 1) => new T.Mesh(flat(new T.RingGeometry(a, b, 40)), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false }));
    this.rings = [0, 1, 2, 3].map(() => { const g = new T.Group(), one = ring(0.8, 0.96, '#fff'), two = ring(1.02, 1.12, '#fff'); g.add(one, two); g.visible = false; s.add(g); return g; });
    this.me = new T.Group(); this.me.add(ring(0.94, 1.24, '#19354d', 0.9), ring(1, 1.17, '#ffffff')); this.me.children[1].position.y = 0.01; this.me.children[1].renderOrder = 2; this.me.children[0].renderOrder = 1; s.add(this.me);
    this.belt = this.makeBelt(); s.add(this.belt); this.cup = this.makeCup(); s.add(this.cup);
    this.t = 0; this.shake = 0; this.zoom = 0; this.v = new T.Vector3(); this.ins = { t: 0, b: 0 }; this.base = new T.Vector3(); this.look = new T.Vector3(); this.setCast([0, 1, 2, 3]); this.reset(); this.resize(); this.setGame('title');
  }
  makeBelt() { const b = new Bake(); b.add(G.ring(0.66, 0.11, 28), '#fff8e8', { y: 0.4, rx: PI / 2 }); for (const x of [-0.26, 0, 0.26]) b.add(G.box(0.15, 0.3, 0.04), '#fffdf5', { x, y: 0.22, z: 0.74 }); b.add(G.ball(10), '#f5c438', { y: 0.42, z: 0.74, s: 0.13 }); const g = new T.Group(), m = b.mesh(vmat()); this.aura = new T.Mesh(flat(new T.RingGeometry(0.95, 1.12, 40)), new T.MeshBasicMaterial({ color: '#f5c438', transparent: true, opacity: 0.8, depthWrite: false })); this.aura.position.y = 0.03; g.add(m, this.aura); g.visible = false; return g; }
  makeCup() { const b = new Bake(); b.add(G.cyl(0.42, 0.34, 0.5, 18, true), '#ffd23e', { y: 0.25 }).add(G.cyl(0.36, 0.34, 0.06, 18), '#c98f1b', { y: 0.05 }); for (const y of [0.1, 0.4]) b.add(G.ring(0.41, 0.035, 20), '#c98f1b', { y, rx: PI / 2 }); for (const s of [-1, 1]) b.add(G.ring(0.15, 0.04, 14), '#ffd23e', { x: s * 0.52, y: 0.28 }); const m = b.mesh(vmat(0.25, { metalness: 0.35 })); m.visible = false; return m; }
  /* 席ごとのキャラを入れかえる（人数は自由） */
  setCast(ids) {
    if (ids.length === this.cast.length && ids.every((c, i) => c === this.cast[i])) return; this.cast = ids.slice(); this.chars.forEach((g) => this.s.remove(g));
    this.chars = ids.map((c) => { const g = makeChar(c); this.s.add(g); return g; }); this.cols = ids.map((c) => CHARS[c].color); this.blobs.forEach((b) => { b.visible = false; }); this.an = ids.map(() => ({ y: 0, sq: 1, sv: 0, lean: 0, fall: 0, t: Math.random() * 9 }));
  }
  /* 水の色を変える。色の名前か、赤緑青の倍率 */
  tint(c) { if (Array.isArray(c)) this.sea.material.color.setRGB(...c); else this.sea.material.color.set(c); }
  setGame(id) {
    if (this.game === id) return; this.game = id; this.reset(); this.tint('#ffffff');
    for (const o of [this.set, this.prop && this.prop.group]) if (o) { this.s.remove(o); o.traverse((q) => { if (q.isInstancedMesh) q.dispose(); if (q.geometry) q.geometry.dispose(); for (const m of [].concat(q.material || [])) { if (m.map && !m.map.userData.keep) m.map.dispose(); m.dispose(); } }); }
    const k = this.kit = new Kit(this), c = this.spec = SETS[id] ? SETS[id](k) : { pitch: 50, box: [5, -5, 5, 1.5], water: null }; this.set = k.done(); this.s.add(this.set); this.prop = VIEWS[id] ? VIEWS[id](this) : null; if (this.prop) this.s.add(this.prop.group);
    this.water.visible = c.water !== null && c.water !== undefined; if (this.water.visible) this.water.position.y = c.water; this.water.scale.set(c.pool ? c.pool[0] / 30 : 1, 1, c.pool ? c.pool[1] / 22 : 1); if (id === 'board') this.water.scale.set(5, 1, 5); this.waves.repeat.set(...(c.pool ? [2, 2] : [7, 5]));
    this.s.background.set(c.sky || '#dcefe9'); this.hemi.intensity = 2 * (c.dim || 1); this.sun.intensity = 2.3 * (c.dim || 1); this.rings.forEach((r) => { r.visible = false; }); this.me.visible = this.belt.visible = this.cup.visible = false; this.sun.position.set(-5, 15, 7); this.sun.target.position.set(0, 0, 0); this.fit();
  }
  duck(c = '#ffd23e') {
    const b = new Bake(), e = (q, x, y, z, a, h, d) => b.add(G.ball(14), q, { x, y, z, sx: a, sy: h, sz: d }); e(c, 0, 0.25, 0, 0.6, 0.45, 0.75); e(c, 0, 0.85, 0.35, 0.38, 0.38, 0.38); e('#f0782d', 0, 0.8, 0.75, 0.2, 0.07, 0.18); e(c, 0, 0.55, -0.7, 0.2, 0.22, 0.25); for (const s of [-1, 1]) { e(c, s * 0.55, 0.32, -0.1, 0.12, 0.25, 0.42); e('#222', s * 0.2, 0.95, 0.64, 0.05, 0.06, 0.05); }
    const g = new T.Group(); g.add(b.mesh(vmat(0.4))); return g;
  }
  reset() { this.seen = null; this.zoom = 0; this.an.forEach((a) => { a.fall = 0; a.y = 0; a.sq = 1; a.sv = 0; }); this.fx.clear(); this.chars.forEach((g) => { g.visible = true; }); }
  setInsets(t, b, r = 0) { t = Math.round(t); b = Math.round(b); r = Math.round(r); if (Math.abs(t - this.ins.t) < 3 && Math.abs(b - this.ins.b) < 3 && r === this.ins.r) return; this.ins = { t, b, r }; this.fit(); }
  resize() { const w = this.w = innerWidth, h = this.h = innerHeight; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.r.setSize(w, h, false); this.fit(); }
  /* 決めた範囲が、画面の空いている所にぴったり入る位置へカメラを置く */
  fit() {
    const c = this.spec; if (!c || !this.w) return; const { w, h, cam } = this, [X, Z0, Z1, Y] = c.box, p = c.pitch * PI / 180, free = w - (this.ins.r || 0), sw = free * 0.965, sh = Math.max(110, h - this.ins.t - this.ins.b);
    cam.aspect = w / h; cam.zoom = 1; cam.clearViewOffset(); cam.updateProjectionMatrix(); const look = this.look.set(0, 0, (Z0 + Z1) / 2), pts = [[-X, 0, Z1], [X, 0, Z1], [-X, 0, Z0], [X, 0, Z0], [-X, Y, Z0], [X, Y, Z0]]; let lo = 4, hi = 110, q;
    const at = (d) => { cam.position.set(look.x, look.y + Math.sin(p) * d, look.z + Math.cos(p) * d); cam.lookAt(look); cam.updateMatrixWorld(); let a = 1e9, b = -1e9, e = 1e9, f = -1e9; for (const v of pts) { this.v.set(...v).project(cam); const x = (this.v.x + 1) / 2 * w, y = (1 - this.v.y) / 2 * h; a = Math.min(a, x); b = Math.max(b, x); e = Math.min(e, y); f = Math.max(f, y); } return { a, b, e, f }; };
    for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; q = at(m); if (q.b - q.a > sw || q.f - q.e > sh || Z1 + 1 > Math.cos(p) * m + look.z + Math.sin(p) * m) lo = m; else hi = m; } q = at(hi);
    this.off = [(q.a + q.b) / 2 - free / 2, (q.e + q.f) / 2 - (this.ins.t + sh / 2)]; cam.setViewOffset(w, h, ...this.off, w, h); this.base.copy(cam.position); this.dir = this.base.clone().sub(look);
  }
  /* 場面の側でカメラを決めるとき（すごろく・オープニング） */
  aim(px, py, pz, lx, ly, lz) { const c = this.cam; this.base.set(px, py, pz); this.look.set(lx, ly, lz); if (c.view && c.view.enabled) c.clearViewOffset(); c.setViewOffset(this.w, this.h, (this.ins.r || 0) / 2, (this.ins.b - this.ins.t) / 2, this.w, this.h); c.position.copy(this.base); c.lookAt(this.look); this.free = true; }

  /* 1人ぶんの身ぶり。m: { x,y,z,dir, sp:速さ, dash,stun, out:落ちてからの秒, pose:'win'|'lose'|'wave'|'hold'|'pull'|'', size, still } */
  act(i, m, dt) {
    const g = this.chars[i], a = this.an[i]; if (!g) return; const u = g.userData, b = u.body, t = (a.t += dt), size = m.size || 1.18; let y = m.y || 0;
    /* ばね：跳ぶと伸び、着地でつぶれる */
    if (a.y <= 0.02 && y > 0.02) { a.sq = 1.16; a.sv = 1; } else if (a.y > 0.05 && y <= 0.02 && m.out === undefined) { a.sq = 0.76; a.sv = 0; } a.y = y; a.sv += ((1 - a.sq) * 190 - a.sv * 15) * dt; a.sq = Math.max(0.6, Math.min(1.35, a.sq + a.sv * dt));
    const run = m.out !== undefined || y > 0.02 ? 0 : Math.min(1, (m.sp || 0) / 3.6), ph = t * 12.5, hop = Math.abs(Math.sin(ph)) * 0.17 * run; a.run = lerp(a.run || 0, run, Math.min(1, dt * 12));
    let sy = a.sq * (1 + Math.sin(t * 3.1) * 0.018 * (1 - run)), by = hop, rx = a.run * 0.2, rz = Math.sin(ph) * 0.08 * run, ry = 0, eye = 'open', mouth = run * 0.25, hy = 0, hz = 0, spread = 0, arm = Math.sin(ph) * 0.2 * run;
    if (m.dash > 0) { rx = 0.42; sy *= 0.88; mouth = 0.7; hz = -0.28; if (Math.random() < dt * 40) this.fx.burst('bubble', 1, m.x, 0.25, m.z, { sp: 1, up: 1, life: 0.4, size: 0.9 }); }
    if (y > 0.02) { hy = 0.34; mouth = 0.55; rx = -0.06; }
    if (m.stun > 0) { rx = -0.34; rz = Math.sin(t * 38) * 0.14; eye = 'dizzy'; mouth = 0.8; hy = 0.25; spread = 0.12; }
    if (m.pose === 'win') { const k = (t * 1.75) % 1; by = Math.sin(k * PI) * 0.75; sy *= k < 0.1 ? 0.86 : 1 + Math.sin(k * PI) * 0.06; eye = 'happy'; mouth = 0.9; hy = 0.5; spread = 0.1; rz = Math.sin(t * 5.5) * 0.12; }
    else if (m.pose === 'lose') { eye = 'sad'; rx = 0.2; sy *= 0.93; hy = -0.14; mouth = 0; rz = Math.sin(t * 2.2) * 0.05; }
    else if (m.pose === 'wave') { eye = Math.sin(t * 0.9) > 0.3 ? 'happy' : 'open'; mouth = 0.45; by = Math.abs(Math.sin(t * 4.2)) * 0.12; rz = Math.sin(t * 4.2) * 0.07; }
    else if (m.pose === 'hold') { hy = 0.62; spread = -0.18; eye = 'scared'; mouth = 0.5; rz = Math.sin(t * 30) * 0.03; }
    else if (m.pose === 'pull') { rx = -0.38 - (m.pow || 0) * 0.4; hz = 0.42; spread = -0.24; mouth = 0.35 + (m.pow || 0); eye = m.pow > 0.3 ? 'happy' : 'open'; }
    else if (m.pose === 'talk') { mouth = Math.abs(Math.sin(t * 9)) * 0.6; }
    if (m.out !== undefined) { eye = 'scared'; mouth = 1; rx = m.out * 5; rz = Math.sin(t * 20) * 0.3; hy = 0.4; spread = 0.2; }
    g.position.set(m.x, y, m.z); g.rotation.y = m.dir || 0; g.scale.setScalar(size); b.position.y = by; b.rotation.set(rx, ry, rz); const sx = 1 / Math.sqrt(sy); b.scale.set(sx, sy, sx);
    const fl = m.out !== undefined || m.stun > 0 ? Math.sin(t * 32) * 0.2 : 0, wv = m.pose === 'wave' ? 1 : 0;
    u.hands.forEach((h, k) => { const s = k ? 1 : -1, up = wv && k ? 0.55 : 0; h.position.set(s * (0.63 + spread + (up ? 0.05 + Math.sin(t * 11) * 0.1 : 0)), 0.5 + hy + up + fl * s, 0.12 + hz + arm * s); }); u.feet.forEach((f, k) => { const s = k ? 1 : -1; f.position.set(s * 0.25, 0.08 + Math.max(0, Math.sin(ph + (k ? PI : 0))) * 0.16 * run, 0.1 + Math.cos(ph + (k ? PI : 0)) * 0.24 * run); }); setFace(g, eye, mouth, dt);
    const bl = this.blobs[i]; if (bl) { bl.visible = g.visible && m.out === undefined; const k = Math.max(0.35, 1 - y * 0.22) * size / 1.18; bl.position.set(m.x, 0.022 + (m.fy || 0), m.z); bl.scale.setScalar(k); }
  }

  /* st: 試合の状態（st.now は回る棒など、時刻だけで決まる物を描く時刻）, c: { mine, team, local, quiet, ranks }, on: 音を鳴らす呼び出し先 */
  render(st, c, dt, on) {
    this.t += dt; const t = this.t, pr = this.prop; this.free = false; this.on = on;
    if (st) this.play(st, c, dt, on); else { this.focus = null; if (pr) pr.update(null, dt, c, t); }
    if (this.water.visible) this.waves.offset.set(t * 0.01, Math.sin(t * 0.4) * 0.02);
    const Z = this.spec.box[1], X = this.spec.box[0]; this.steam.forEach((p) => { const u = p.userData, k = (t * 0.1 + u.o) % 1; p.visible = this.spec.steam !== 0; p.position.set(u.s * (X + 1.2 + Math.sin(t * 0.5 + u.o * 9) * 0.5), k * 6, Z + u.z + 8); p.scale.setScalar(2.5 + k * 3.5); p.material.opacity = Math.sin(k * PI) * 0.17; });
    this.fx.update(dt); this.shake = Math.max(0, this.shake - dt); const q = CALM ? 0 : this.shake * 0.8;
    if (!this.free && this.wasFree) this.fit(); this.wasFree = this.free;
    if (!this.free) { const f = this.focus, z = this.zoom = lerp(this.zoom, f ? 1 : 0, Math.min(1, dt * 4)); this.cam.position.copy(this.base); if (f && z > 0.01) { this.cam.position.x += f.x * 0.55 * z; this.cam.position.z += (f.z - this.look.z) * 0.4 * z; } const zm = 1 + z * 0.22; if (Math.abs(this.cam.zoom - zm) > 1e-4) { this.cam.zoom = zm; this.cam.updateProjectionMatrix(); } }
    else if (this.cam.zoom !== 1) { this.cam.zoom = 1; this.cam.updateProjectionMatrix(); }
    if (q) { this.cam.position.x += (Math.random() - 0.5) * q; this.cam.position.y += (Math.random() - 0.5) * q; }
    this.r.render(this.s, this.cam);
  }
  play(st, c, dt, on) {
    const mine = c.mine, now = st.now ?? st.time, t = this.t, pr = this.prop, fx = this.fx; if (this.seen && st.time < this.seen.time - 1) this.reset();
    const lid = this.kit.lid; if (lid) { const R = c.radius || R0, w = this.game === 'sumo' && !st.over && st.time > SHRINK_AT - 2.5 && st.time < SHRINK_END; lid.scale.set(R, 1, R); lid.position.y = Math.sin(t * 1.3) * 0.02; this.kit.rim.color.set(w && Math.sin(t * 10) > 0 ? '#ff4a30' : this.game === 'sumo' ? '#f3e3bd' : this.game === 'boss' ? '#f5c438' : '#ffd45d'); }
    if (pr) pr.update(st, dt, c, now); this.belt.visible = false; this.focus = null;
    st.p.forEach((p, i) => {
      const g = this.chars[i], a = this.an[i], old = this.seen && this.seen.p[i], sz = this.game === 'boss' && p.f ? 1.95 : 1.18, mv = pr && pr.move ? pr.move(i, st) : null; if (!g) return; let x = p.x + (mv ? mv.x || 0 : 0), z = p.z + (mv ? mv.z || 0 : 0), y = p.y + (mv ? mv.y || 0 : 0), out;
      if (old) {
        if (p.dashes > old.dashes) { on('dash', i); if (this.game !== 'mash' && this.game !== 'tug') fx.burst('bubble', 4, x, 0.15, z, { sp: 1.6, up: 1.2, life: 0.45 }); }
        if (p.pts > old.pts && !c.quiet) { fx.burst('star', 5, x, 1.3, z, { color: '#ffe14d', sp: 2, up: 4.6 }); on('coin', i, p.pts - old.pts); } else if (p.pts < old.pts && !c.quiet) on('lose', i, p.pts - old.pts);
        if (p.hits > old.hits) { fx.ring(x, y + 0.8, z, '#ffffff', 2.1, 0.22, true); fx.burst('bubble', 9, x, 0.8, z, { sp: 4, up: 2.4, life: 0.5, size: 1.1 }); fx.burst('star', 4, x, 1.2, z, { color: '#ffffff', sp: 3.4, up: 3.5, life: 0.45 }); a.sq = 0.72; this.shake = Math.max(this.shake, i === mine ? 0.2 : 0.09); on('hit', i); }
        if (p.out && !old.out) { a.fall = 0.0001; on('fall', i); }
      } else if (p.out) a.fall = 5;
      if (p.out) {
        const was = a.fall, n = a.fall = was + dt; if (this.game === 'bomb') { y = 3.4 * n * 2.4 - 6 * n * n; out = n; x += (x >= 0 ? 1 : -1) * n * 3; g.visible = n < 1.3; }
        else { y = 2.4 * n - 7.2 * n * n; out = n; const r = Math.hypot(x, z) || 1, k = Math.min(n, 0.62) * 1.7; if (this.game !== 'tiles' && this.game !== 'zabuton') { x += x / r * k; z += z / r * k; } if (was < 0.62 && n >= 0.62) { const wy = this.spec.water ?? 0; fx.burst('drop', 22, x, wy, z, { color: '#e9fffc', sp: 3, up: 7 }); fx.ring(x, wy + 0.04, z, '#ffffff', 1.9, 0.7); fx.ring(x, wy + 0.05, z, '#dffaf8', 3, 1); on('splash', i); } g.visible = n < 0.66; }
      } else { a.fall = 0; g.visible = true; }
      let pose = mv && mv.pose; if (c.ranks && !p.out) { pose = c.ranks[i] === 1 ? 'win' : 'lose'; if (c.ranks[i] === 1) { this.focus ||= { x, z }; if (c.ranks.some((r) => r > 1) && Math.random() < dt * 14) fx.burst('paper', 2, x, 3.4, z, { colors: ['#ffd23e', '#ee6f78', '#57c7d4', '#ffffff', this.cols[i]], spread: 3, sp: 1.2, up: 2, life: 1.6 }); } }
      this.act(i, { x, y, z, dir: pose === 'win' ? 0 : p.dir, sp: st.time > 0 && !st.over ? Math.hypot(p.vx, p.vz) : 0, dash: p.dash, stun: p.stun, out, pose, pow: mv && mv.pow, size: sz }, dt);
      const ring = this.rings[i]; ring.visible = !!c.team && !p.out; if (ring.visible) { ring.position.set(x, 0.035, z); ring.scale.setScalar(sz / 1.18); ring.children.forEach((q) => q.material.color.set(TEAM[c.team[i]])); ring.children[1].visible = !!c.team[i]; }
      if (this.game === 'boss' && p.f && !p.out) { const b = this.belt; b.visible = true; b.position.set(x, y, z); b.rotation.y = g.rotation.y; b.scale.setScalar(sz * 1.02); this.aura.scale.setScalar(1 + Math.sin(t * 5) * 0.06); }
      if (i === mine) { this.me.visible = !p.out && !c.ranks && this.game !== 'mash' && this.game !== 'count'; this.me.position.set(x, 0.045, z); this.me.scale.setScalar((sz > 1.5 ? 1.7 : 1) * (c.team ? 1.08 : 1) * (1 + Math.sin(t * 5) * 0.03)); }
    });
    if (mine < 0) this.me.visible = false; this.seen = { time: st.time, p: st.p.map((p) => ({ hits: p.hits, dashes: p.dashes, out: p.out, pts: p.pts })) };
  }
  /* 頭の上の札を置く画面位置 */
  spot(i, up = 1.95) { const g = this.chars[i]; if (!g) return { on: false }; this.v.copy(g.position); this.v.y += up * g.scale.x / 1.18; this.v.project(this.cam); return { x: (this.v.x + 1) / 2 * this.w, y: (1 - this.v.y) / 2 * this.h, on: g.visible }; }
}
