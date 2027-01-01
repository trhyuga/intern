/* 3Dの舞台。銭湯の背景・床・キャラ・しぶきなど、全ゲーム共通の見た目。
   ゲームごとの道具は views.js。どちらも試合の状態を受け取って描くだけで、勝敗には関わらない */
import * as T from '../lib/three.module.js';
import { makeChar, CHARS } from './chars.js';
import { VIEWS } from './views.js';
import { R0, SHRINK_AT, SHRINK_END } from './games/sumo.js';

export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
/* 銭湯の壁のタイル絵 */
function mural(g, w, h) {
  const sky = g.createLinearGradient(0, 0, 0, h * 0.7); sky.addColorStop(0, '#3f9fd0'); sky.addColorStop(1, '#d5edf0');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff'; for (const [x, y, s] of [[170, 90, 1], [800, 70, 1.2], [690, 150, 0.7], [320, 170, 0.6]]) for (const [a, b, r] of [[0, 0, 26], [32, -10, 32], [66, 0, 25]]) { g.beginPath(); g.ellipse(x + a * s, y + b * s, r * s * 1.3, r * s * 0.7, 0, 0, 7); g.fill(); }
  const fuji = (k) => { g.beginPath(); g.moveTo(512 - 360 * k, 60 + 300 * k); g.quadraticCurveTo(512 - 110 * k, 60 + 190 * k, 475, 60); g.lineTo(549, 60); g.quadraticCurveTo(512 + 110 * k, 60 + 190 * k, 512 + 360 * k, 60 + 300 * k); g.closePath(); };
  fuji(1); g.fillStyle = '#2f6ea8'; g.fill();
  g.save(); fuji(1); g.clip(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(380, 40); g.lineTo(650, 40); g.lineTo(625, 185); g.lineTo(590, 145); g.lineTo(560, 195); g.lineTo(520, 150); g.lineTo(480, 200); g.lineTo(445, 145); g.lineTo(405, 185); g.fill(); g.restore();
  g.fillStyle = '#4b9a63'; g.beginPath(); g.moveTo(0, 330); g.quadraticCurveTo(160, 270, 330, 345); g.quadraticCurveTo(640, 300, 1024, 340); g.lineTo(1024, h); g.lineTo(0, h); g.fill();
  g.fillStyle = '#2a86b5'; g.fillRect(0, 365, w, h);
  g.strokeStyle = '#bfe6ec'; g.lineWidth = 5; for (let i = 0; i < 22; i++) { const x = (i * 173) % 1024, y = 385 + (i * 37) % 110; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 24, y - 9, x + 50, y); g.stroke(); }
  for (const x of [70, 930]) { g.fillStyle = '#6b4327'; g.fillRect(x - 9, 210, 18, 190); g.fillStyle = '#1f6b43'; for (const [a, b, r] of [[-38, 240, 46], [36, 215, 52], [0, 180, 44]]) { g.beginPath(); g.ellipse(x + a, b, r * 1.3, r * 0.55, 0, 0, 7); g.fill(); } }
  g.strokeStyle = 'rgba(255,255,255,.34)'; g.lineWidth = 2; for (let x = 0; x <= w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
}
function planks(g, w, h, plain) {
  const n = 9; for (let i = 0; i < n; i++) {
    g.fillStyle = ['#e5b878', '#dca965', '#ebc287', '#e0b06d'][(i * 7) % 4]; g.fillRect(0, i * h / n, w, h / n);
    g.strokeStyle = 'rgba(130,78,28,.22)'; g.lineWidth = 2; for (let k = 0; k < 4; k++) { const y = (i + 0.2 + k * 0.2) * h / n; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 7, w * 0.6, y - 7, w, y + 3); g.stroke(); }
    g.fillStyle = '#8f5c28'; g.fillRect(0, i * h / n - 2, w, 4);
  }
  if (plain) return;
  g.strokeStyle = '#c23b2e'; g.lineWidth = 9; g.beginPath(); g.arc(w / 2, h / 2, w * 0.13, 0, 7); g.stroke();
  // 湯のしるし
  g.lineWidth = 8; g.lineCap = 'round'; for (const x of [-22, 0, 22]) { g.beginPath(); g.moveTo(w / 2 + x, h / 2 - 26); g.bezierCurveTo(w / 2 + x + 13, h / 2 - 12, w / 2 + x - 13, h / 2, w / 2 + x, h / 2 + 14); g.stroke(); }
  g.beginPath(); g.arc(w / 2, h / 2 + 2, 42, 0.5, Math.PI - 0.5); g.stroke();
}

const turned = (t) => { t.center.set(0.5, 0.5); t.rotation = -Math.PI / 2; return t; };

export class Stage {
  constructor(canvas) {
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true;
    const s = this.s = new T.Scene(); s.background = new T.Color('#bfe3e2');
    this.cam = new T.PerspectiveCamera(36, 1, 0.1, 90);
    s.add(new T.HemisphereLight('#fffaf0', '#8ccfcb', 2.1));
    const sun = new T.DirectionalLight('#fff1d6', 2.5); sun.position.set(-5, 15, 7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 34 }); sun.shadow.normalBias = 0.03; s.add(sun);

    const wall = new T.Mesh(new T.PlaneGeometry(51, 8.5), new T.MeshBasicMaterial({ map: canvasTex(1024, 512, mural, [3, 1]) })); wall.position.set(0, 3.9, -10); s.add(wall);
    const ledge = new T.Mesh(new T.BoxGeometry(44, 1.5, 1.2), new T.MeshStandardMaterial({ color: '#8fb7c4', roughness: 0.5 })); ledge.position.set(0, -0.6, -9.4); s.add(ledge);
    this.waterTex = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#4fbdbb'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(225,255,250,.5)'; g.lineWidth = 4; g.lineCap = 'round';
      for (const [x, y, l] of [[20, 40, 60], [140, 26, 70], [80, 110, 74], [180, 140, 50], [24, 190, 56], [130, 214, 80]]) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 14, x + l, y); g.stroke(); }
    }, [9, 9]);
    const water = new T.Mesh(new T.PlaneGeometry(50, 50), new T.MeshStandardMaterial({ map: this.waterTex, roughness: 0.25 })); water.rotation.x = -Math.PI / 2; water.position.y = -0.62; water.receiveShadow = true; s.add(water);

    this.lid = new T.Group(); s.add(this.lid);
    const side = new T.MeshStandardMaterial({ color: '#b97d3c', roughness: 0.8 });
    const disc = new T.Mesh(new T.CylinderGeometry(1, 0.985, 1, 72), [side, new T.MeshStandardMaterial({ map: turned(canvasTex(1024, 1024, planks)), roughness: 0.75 }), side]);
    disc.scale.y = 0.55; disc.position.y = -0.275; disc.receiveShadow = true; this.lid.add(disc);
    this.rim = new T.MeshStandardMaterial({ color: '#c98a3f', roughness: 0.35, metalness: 0.3 });
    this.hoop = new T.Mesh(new T.TorusGeometry(1, 0.014, 8, 80), this.rim); this.hoop.rotation.x = Math.PI / 2; this.hoop.position.y = -0.02; this.lid.add(this.hoop);

    const plank = canvasTex(1024, 1024, (g, w, h) => planks(g, w, h, true));
    this.deck = new T.Mesh(new T.BoxGeometry(10.3, 0.55, 12.6), [side, side, new T.MeshStandardMaterial({ map: plank, roughness: 0.75 }), side, side, side]); this.deck.position.y = -0.275; this.deck.receiveShadow = true; s.add(this.deck);

    this.ducks = [[-6.2, -7.4, 0.6], [6.3, -6.9, -0.7], [5.2, 9.4, 2.6]].map(([x, z, a]) => { const d = this.duck(); d.position.set(x, -0.5, z); d.rotation.y = a; s.add(d); return d; });
    const puff = canvasTex(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
    this.steam = Array.from({ length: 9 }, (_, i) => { const p = new T.Sprite(new T.SpriteMaterial({ map: puff, transparent: true, depthWrite: false })); p.userData = { x: -8 + i * 2, z: -8.6 + (i % 3) * 0.8, o: i * 0.37 }; s.add(p); return p; });

    this.chars = []; this.cast = []; this.setCast([0, 1, 2, 3]);
    const ringG = new T.RingGeometry(0.78, 0.98, 36); this.rings = [0, 1, 2, 3].map(() => { const m = new T.Mesh(ringG, new T.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.visible = false; s.add(m); return m; });
    this.me = new T.Mesh(new T.RingGeometry(0.98, 1.14, 40), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.95, depthWrite: false })); this.me.rotation.x = -Math.PI / 2; s.add(this.me);
    const dropG = new T.SphereGeometry(0.13, 8, 6);
    this.drops = Array.from({ length: 48 }, () => { const m = new T.Mesh(dropG, new T.MeshStandardMaterial({ color: '#e9fffc', roughness: 0.2 })); m.visible = false; m.userData = { life: 0, v: new T.Vector3() }; s.add(m); return m; });
    const starG = new T.OctahedronGeometry(0.16, 0), starM = new T.MeshBasicMaterial({ color: '#fff27a' });
    this.stars = Array.from({ length: 24 }, () => { const m = new T.Mesh(starG, starM); m.visible = false; m.userData = { life: 0, v: new T.Vector3() }; s.add(m); return m; });
    this.t = 0; this.shake = 0; this.v = new T.Vector3(); this.reset(); this.resize(); this.setGame('sumo', 'lid');
  }
  /* 席ごとのキャラを入れかえる */
  setCast(ids) {
    if (ids.every((c, i) => c === this.cast[i])) return; this.cast = ids.slice();
    this.chars.forEach((g) => { this.s.remove(g); g.traverse((o) => { if (o.isMesh) o.material.dispose(); }); });
    this.chars = ids.map((c) => { const g = makeChar(c); this.s.add(g); return g; }); this.cols = ids.map((c) => CHARS[c].color);
  }
  setGame(id, arena) {
    if (this.game === id) return; this.game = id; this.arena = arena; this.reset();
    if (this.prop) { this.s.remove(this.prop.group); this.prop.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { if (m.map) m.map.dispose(); m.dispose(); } }); this.prop = null; }
    this.lid.visible = arena === 'lid'; this.deck.visible = arena === 'deck' || arena === 'rink'; this.deck.scale.z = arena === 'rink' ? 1.03 : 1;
    if (VIEWS[id]) { this.prop = VIEWS[id](this); this.s.add(this.prop.group); }
  }
  duck(c = '#ffd23e') {
    const g = new T.Group(), y = new T.MeshStandardMaterial({ color: c, roughness: 0.35 }), o = new T.MeshStandardMaterial({ color: '#f0782d' }), k = new T.MeshStandardMaterial({ color: '#222' }), geo = new T.SphereGeometry(1, 18, 14);
    const add = (m, x, yy, z, a, b, c) => { const e = new T.Mesh(geo, m); e.position.set(x, yy, z); e.scale.set(a, b, c); g.add(e); };
    add(y, 0, 0.25, 0, 0.6, 0.45, 0.75); add(y, 0, 0.85, 0.35, 0.38, 0.38, 0.38); add(o, 0, 0.8, 0.75, 0.2, 0.07, 0.18); add(y, 0, 0.55, -0.7, 0.2, 0.22, 0.25); add(k, 0.2, 0.95, 0.64, 0.05, 0.06, 0.05); add(k, -0.2, 0.95, 0.64, 0.05, 0.06, 0.05);
    return g;
  }
  reset() { this.seen = null; this.fall = [0, 0, 0, 0]; [...this.drops, ...this.stars].forEach((m) => { m.visible = false; m.userData.life = 0; }); }
  resize() {
    const w = innerWidth, h = innerHeight; this.w = w; this.h = h; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.r.setSize(w, h, false);
    const a = w / h; this.cam.aspect = a;
    // ふたが横幅いっぱいに入る距離まで下がる。下側は操作のために空ける
    const tan = Math.tan(this.cam.fov * Math.PI / 360), dist = Math.max((R0 + 0.3) / (tan * a) + 1.5, 25);
    this.cam.position.set(0, dist * 0.76, dist * 0.65); this.cam.lookAt(0, 0, 0);
    this.cam.setViewOffset(w, h, 0, h * (a < 0.8 ? 0.05 : 0.0), w, h); this.cam.updateProjectionMatrix(); this.base = this.cam.position.clone();
  }
  burst(list, n, x, y, z, sp, up) { for (const m of list) { if (!n) break; if (m.userData.life > 0) continue; n--; const a = Math.random() * 6.3, k = sp * (0.4 + Math.random() * 0.8); m.userData.life = 0.75; m.userData.v.set(Math.cos(a) * k, up * (0.6 + Math.random() * 0.6), Math.sin(a) * k); m.position.set(x, y, z); m.visible = true; } }
  /* st: 試合の状態（st.now は回る棒など、時刻だけで決まる物を描く時刻）, c: { mine, team, local, quiet, ranks }, on: 音を鳴らす呼び出し先 */
  render(st, c, dt, on) {
    const mine = c.mine, now = st.now ?? st.time;
    this.t += dt; const t = this.t;
    if (this.seen && st.time < this.seen.time - 1) this.reset();
    const R = c.radius || R0, warn = R < R0 + 0.1 && this.game === 'sumo' && st.time > SHRINK_AT - 2 && st.time < SHRINK_END && !st.over;
    this.lid.scale.set(R, 1, R); this.lid.position.y = Math.sin(t * 1.3) * 0.03;
    this.rim.color.set(warn && Math.sin(t * 9) > 0 ? '#ff5a3c' : '#c98a3f');
    if (this.prop) this.prop.update(st, dt, c, now);
    st.p.forEach((p, i) => {
      const g = this.chars[i], b = g.userData.body, old = this.seen && this.seen.p[i];
      if (old) {
        if (p.dashes > old.dashes) on('dash', i);
        if (p.pts > old.pts && !c.quiet) { this.burst(this.stars, 4, p.x, 1.2, p.z, 2.4, 4); on('coin', i); }
        if (p.hits > old.hits) { this.burst(this.stars, 6, p.x, 0.9, p.z, 4, 3); this.shake = i === mine ? 0.3 : 0.14; on('hit', i); }
        if (p.out && !old.out) { this.fall[i] = 0.0001; on('fall', i); }
      } else if (p.out) this.fall[i] = 5;
      let y = p.y + (this.prop && this.prop.lift ? this.prop.lift(i) : 0), x = p.x, z = p.z;
      if (p.out) {
        const a = this.fall[i], n = a + dt; y = 2.2 * n - 9 * n * n;
        const r = Math.hypot(x, z) || 1, k = Math.min(n, 0.55) * 2.2; x += x / r * k; z += z / r * k;
        if (a < 0.55 && n >= 0.55) { this.burst(this.drops, 14, x, -0.5, z, 3.2, 6.5); on('splash', i); }
        this.fall[i] = n; g.visible = n < 0.62;
      } else { this.fall[i] = 0; g.visible = true; }
      g.position.set(x, y, z); g.rotation.y = p.dir; const size = this.game === 'boss' && p.f ? 1.95 : 1.18; g.scale.setScalar(size);
      const ring = this.rings[i]; ring.visible = !!c.team && !p.out; if (ring.visible) { ring.position.set(x, 0.05, z); ring.scale.setScalar(size / 1.18); ring.material.color.set(c.team[i] ? '#2c5291' : '#cf3f2e'); }
      const sp = Math.hypot(p.vx, p.vz), hop = p.out || p.y > 0 || st.time <= 0 ? 0 : Math.min(1, sp / 4);
      const ph = Math.abs(Math.sin(t * 11 + i));
      let sy = 1 + Math.sin(t * 3 + i) * 0.02;
      b.position.y = p.dash > 0 ? 0.08 : ph * 0.2 * hop; b.rotation.set(0, 0, Math.sin(t * 11 + i) * 0.08 * hop);
      if (p.dash > 0) { b.rotation.x = 0.5; sy = 0.86; }
      if (p.stun > 0) { b.rotation.x = -0.45; b.rotation.z = Math.sin(t * 40) * 0.13; }
      if (p.out) b.rotation.x = this.fall[i] * 7;
      if (c.ranks && c.ranks[i] === 1 && !p.out) { b.position.y = Math.abs(Math.sin(t * 7)) * 0.7; g.rotation.y = t * 3; }
      b.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
    });
    const m = mine >= 0 ? st.p[mine] : null; this.me.visible = !!m && !m.out;
    if (m) { this.me.position.set(m.x, 0.07, m.z); this.me.scale.setScalar(this.game === 'boss' && m.f ? 1.7 : 1); this.me.material.color.set(m.cd > 0 ? '#ffffff' : '#fff27a'); }
    for (const q of [...this.drops, ...this.stars]) { const u = q.userData; if (u.life <= 0) continue; u.life -= dt; u.v.y -= 15 * dt; q.position.addScaledVector(u.v, dt); q.rotation.x += dt * 9; if (u.life <= 0) q.visible = false; }
    this.waterTex.offset.set(t * 0.012, Math.sin(t * 0.4) * 0.03);
    this.ducks.forEach((d, i) => { d.position.y = -0.55 + Math.sin(t * 1.6 + i * 2) * 0.08; d.rotation.z = Math.sin(t * 1.2 + i) * 0.08; });
    this.steam.forEach((p) => { const u = p.userData, k = (t * 0.11 + u.o) % 1; p.position.set(u.x + Math.sin(t * 0.5 + u.o * 9) * 0.6, k * 8, u.z); p.scale.setScalar(3 + k * 4); p.material.opacity = Math.sin(k * Math.PI) * 0.7; });
    this.shake = Math.max(0, this.shake - dt); const k = this.shake * 0.7;
    this.cam.position.copy(this.base).add(this.v.set((Math.random() - 0.5) * k, (Math.random() - 0.5) * k, 0));
    this.seen = { time: st.time, p: st.p.map((p) => ({ hits: p.hits, dashes: p.dashes, out: p.out, pts: p.pts })) };
    this.r.render(this.s, this.cam);
  }
  /* 頭の上の名札を置く画面位置 */
  spot(i) { const g = this.chars[i]; this.v.copy(g.position); this.v.y += 1.95 * g.scale.x / 1.18 + (this.game === 'bomb' && this.holder === i ? 0.9 : 0); this.v.project(this.cam); return { x: (this.v.x + 1) / 2 * this.w, y: (1 - this.v.y) / 2 * this.h, on: g.visible }; }
}
