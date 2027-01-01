/* ゲームごとの道具の見た目。VIEWS[id](stage) → { group, update(st, dt, c, now), lift?(i) } */
import * as T from '../lib/three.module.js';
import { canvasTex } from './stage.js';
import { sweep } from './games/sumo.js';
import { coins, tiles, paint, hockey, daruma } from './games/field.js';
import { count } from './games/quick.js';

const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.6, ...o });
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); return m; };
const shade = (m) => { m.castShadow = true; return m; };
/* 番号ごとに物を出し入れする */
function pool(group, make) {
  const live = new Map();
  return (list, key, place) => {
    const seen = new Set(); for (const it of list) { const k = key(it); seen.add(k); let m = live.get(k); if (!m) { m = make(it); live.set(k, m); group.add(m); } place(m, it); }
    for (const [k, m] of live) if (!seen.has(k)) { group.remove(m); live.delete(k); }
  };
}
const strip = (w, d, color, z, y = 0.02) => { const m = mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }), 0, y, z); m.rotation.x = -Math.PI / 2; return m; };

export const VIEWS = {
  sweep() {
    const group = new T.Group(), bar = new T.Group(); group.add(bar);
    group.add(shade(mesh(new T.CylinderGeometry(0.5, 0.6, 1.5, 24), std('#cf3f2e'), 0, 0.75, 0)), shade(mesh(new T.SphereGeometry(0.42, 20, 14), std('#ffd23e'), 0, 1.6, 0)));
    const stick = shade(mesh(new T.CylinderGeometry(0.12, 0.12, 10.4, 12), std('#e8c88d'), 0, 0.42, 0)); stick.rotation.x = Math.PI / 2; bar.add(stick);
    for (const s of [-1, 1]) { bar.add(shade(mesh(new T.BoxGeometry(0.42, 0.2, 2.6), std('#2c5291'), 0, 0.38, s * 3.7)), shade(mesh(new T.BoxGeometry(0.36, 0.28, 2.5), std('#fff3d0', { roughness: 1 }), 0, 0.15, s * 3.7))); }
    return { group, update(st, dt, c, now) { bar.rotation.y = sweep.angle(now); } };
  },
  coins() {
    const group = new T.Group(), disc = new T.CylinderGeometry(0.36, 0.36, 0.1, 24), big = new T.CylinderGeometry(0.58, 0.58, 0.14, 28), hole = new T.BoxGeometry(0.2, 0.12, 0.2), spot = new T.CircleGeometry(1, 28), rock = new T.DodecahedronGeometry(0.62, 0);
    const silver = std('#cfd6dc', { metalness: 0.5, roughness: 0.3 }), gold = std('#ffc62e', { metalness: 0.4, roughness: 0.3 }), dark = std('#7a5a22'), stone = std('#5b3a34', { emissive: '#d2351c', emissiveIntensity: 0.75 });
    const put = pool(group, ([, k]) => {
      const g = new T.Group(), b = new T.Group(); g.add(b); g.userData.b = b;
      if (k === 2) b.add(shade(mesh(rock, stone))); else { const d = shade(mesh(k ? big : disc, k ? gold : silver)); d.rotation.x = Math.PI / 2; b.add(d); if (!k) { const h = mesh(hole, dark); h.rotation.x = Math.PI / 2; b.add(h); } }
      const s = mesh(spot, new T.MeshBasicMaterial({ color: k === 2 ? '#e0291b' : '#4a3018', transparent: true, opacity: 0.4, depthWrite: false }), 0, 0.02, 0); s.rotation.x = -Math.PI / 2; g.add(s); g.userData.s = s; return g;
    });
    return { group, update(st, dt, c, now) { put(st.ex.it || [], (i) => i[0], (m, [, k, x, z, t]) => {
      const u = Math.max(0, t - now), left = t + coins.LIFE - now; m.position.set(x, 0, z); m.userData.b.position.y = (k ? 0.7 : 0.5) + u * 7; m.userData.b.rotation.y += dt * (k === 2 ? 5 : 3);
      m.userData.s.scale.setScalar(k === 2 ? 1.15 * (1.1 - u / 1.3 * 0.5) : (k ? 0.6 : 0.4) * (1 - u / 1.3 * 0.5)); m.visible = left > 1 || Math.sin(now * 22) > -0.2;
    }); } };
  },
  tiles(stage) {
    const group = new T.Group(), geo = new T.BoxGeometry(tiles.C * 0.95, 0.3, tiles.C * 0.95), mats = ['#e5b878', '#d9a25f'].map((c) => std(c)), hot = std('#ee7a55');
    const all = Array.from({ length: tiles.W * tiles.H }, (_, k) => { const { x, z } = tiles.mid(k), base = mats[(k % tiles.W + Math.floor(k / tiles.W)) % 2], m = shade(mesh(geo, base, x, -0.15, z)); m.receiveShadow = true; m.userData = { x, z, base }; group.add(m); return m; });
    return { group, update(st, dt, c, now) { (st.ex.t || []).forEach((t0, k) => {
      const m = all[k]; if (!m) return; const u = t0 ? now - t0 : -1, falling = u > tiles.HOLD, gone = tiles.gone(t0, now);
      m.material = u >= 0 && !falling ? hot : m.userData.base; m.position.x = m.userData.x + (u > 0.3 && !falling ? Math.sin(now * 60 + k) * 0.05 : 0);
      if (gone) { m.position.y = -0.15 - 12 * (u - tiles.HOLD) ** 2; m.visible = m.position.y > -3; } else { m.position.y += (-0.15 - m.position.y) * Math.min(1, dt * 9); m.visible = true; }
    }); } };
  },
  paint(stage) {
    const S = 24, cv = document.createElement('canvas'); cv.width = paint.W * S; cv.height = paint.H * S; const g = cv.getContext('2d'), tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    const group = new T.Group(), m = mesh(new T.PlaneGeometry(paint.W * paint.C, paint.H * paint.C), std('#fff', { map: tex, transparent: true, roughness: 0.35 }), 0, 0.015, 0); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; group.add(m); let was = '', cols = '';
    return { group, update(st) {
      const s = st.ex.g || ''; if (s === was && cols === stage.cols.join()) return; was = s; cols = stage.cols.join(); g.clearRect(0, 0, cv.width, cv.height);
      for (let k = 0; k < s.length; k++) { if (s[k] === '-') continue; const x = (k % paint.W + 0.5) * S, y = (Math.floor(k / paint.W) + 0.5) * S; g.fillStyle = stage.cols[+s[k]]; g.beginPath(); g.arc(x, y, S * 0.68, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,.5)'; for (let k = 0; k < s.length; k++) { if (s[k] === '-') continue; const x = (k % paint.W + 0.3 + (k * 7 % 5) * 0.08) * S, y = (Math.floor(k / paint.W) + 0.3) * S; g.beginPath(); g.arc(x, y, 2.5 + k % 3, 0, 7); g.fill(); }
      tex.needsUpdate = true;
    } };
  },
  bomb(stage) {
    const group = new T.Group(), b = new T.Group(), mat = std('#e8b04a', { metalness: 0.45, roughness: 0.35, emissive: '#ff2a00', emissiveIntensity: 0 }); group.add(b);
    const body = shade(mesh(new T.SphereGeometry(0.62, 24, 16), mat)); body.scale.set(1.15, 0.62, 0.85); b.add(body); for (const x of [-0.4, -0.2, 0, 0.2, 0.4]) { const r = mesh(new T.TorusGeometry(0.5 * Math.sqrt(1 - (x / 0.72) ** 2), 0.045, 8, 24), mat, x, 0, 0); r.rotation.y = Math.PI / 2; r.scale.y = 0.78; b.add(r); } b.add(shade(mesh(new T.CylinderGeometry(0.13, 0.16, 0.22, 14), std('#cf3f2e'), 0, 0.45, 0)));
    let pop = 0, last = null;
    return { group, update(st, dt, c, now) {
      stage.holder = st.ex.h; const h = st.p[st.ex.h], k = [5, 11, 24][st.ex.hot || 0], q = Math.sin(now * k) * 0.5 + 0.5; b.visible = !!h; if (h) { b.position.set(h.x, h.y + 2.15, h.z); last = h; b.scale.setScalar(1 + q * 0.13 * (1 + (st.ex.hot || 0))); mat.emissiveIntensity = q * (st.ex.hot || 0) * 0.5; }
      if ((st.ex.pop || 0) > pop && last) { stage.burst(stage.drops, 26, last.x, 1.6, last.z, 6, 7); stage.shake = 0.4; c.boom = true; } pop = st.ex.pop || 0;
    } };
  },
  hockey(stage) {
    const group = new T.Group(), [w, d] = hockey.D, puck = new T.Group(); group.add(puck);
    const soap = shade(mesh(new T.CylinderGeometry(hockey.B, hockey.B * 0.94, 0.34, 28), std('#ff9fc0', { roughness: 0.25 }), 0, 0.2, 0)); puck.add(soap, mesh(new T.TorusGeometry(0.36, 0.04, 8, 24).rotateX(Math.PI / 2), std('#fff'), 0, 0.37, 0));
    const ice = mesh(new T.PlaneGeometry(w * 2, d * 2), std('#d6f2f4', { roughness: 0.15 }), 0, 0.012, 0); ice.rotation.x = -Math.PI / 2; ice.receiveShadow = true; group.add(ice, strip(w * 2, 0.1, '#8fb9c9', 0));
    for (const s of [-1, 1]) {
      const c = s > 0 ? '#cf3f2e' : '#2c5291', wall = std('#f6efe0'); group.add(strip(hockey.GOAL * 2, 1, c, s * (d - 0.5)));
      for (const x of [-1, 1]) { const len = w + 0.15 - hockey.GOAL; group.add(shade(mesh(new T.BoxGeometry(len, 0.5, 0.25), wall, x * (hockey.GOAL + len / 2), 0.25, s * (d + 0.13))), shade(mesh(new T.CylinderGeometry(0.17, 0.17, 1.1, 14), std(c), x * hockey.GOAL, 0.55, s * (d + 0.13)))); }
      group.add(shade(mesh(new T.BoxGeometry(0.25, 0.5, d * 2 + 0.5), wall, s * (w + 0.13), 0.25, 0)));
    }
    let sc = 0; return { group, update(st, dt, c) { const [x, z] = st.ex.b || [0, 0], n = (st.ex.sc || [0, 0]).reduce((a, b) => a + b, 0); if (n > sc) { stage.burst(stage.stars, 16, puck.position.x, 0.8, puck.position.z, 5, 6); c.goal = true; } sc = n; puck.position.set(x, 0, z); soap.rotation.y += dt * 2; } };
  },
  daruma(stage) {
    const group = new T.Group(), duck = stage.duck(); duck.scale.setScalar(2.5); duck.position.set(0, 0.5, -7.2); duck.traverse((o) => { o.castShadow = true; }); group.add(duck, strip(10.2, 0.28, '#cf3f2e', daruma.GOAL), strip(10.2, 0.12, '#fff', daruma.GOAL + 0.3));
    const sign = mesh(new T.ConeGeometry(0.3, 0.7, 4), new T.MeshBasicMaterial({ color: '#cf3f2e' }), 0, 4.6, -7.2); sign.rotation.x = Math.PI; group.add(sign); let a = Math.PI;
    return { group, update(st, dt, c, now) { const k = st.ex.sc ? daruma.look(st.ex.sc, now) : 0, to = k === 2 ? 0 : k === 1 ? Math.PI * 0.55 : Math.PI; a += (to - a) * Math.min(1, dt * 16); duck.rotation.y = a; duck.position.y = 0.5 + (k === 1 ? Math.abs(Math.sin(now * 20)) * 0.15 : 0); sign.visible = k === 2; c.look = k; } };
  },
  mash() {
    const group = new T.Group(), h = [0, 0, 0, 0], geo = new T.CylinderGeometry(0.62, 0.8, 1, 20), mat = std('#8fe3e6', { transparent: true, opacity: 0.8, roughness: 0.15 });
    const col = [0, 1, 2, 3].map((i) => { const m = mesh(geo, mat, -3.6 + i * 2.4, 0, 0); group.add(m); return m; });
    return { group, lift: (i) => h[i], update(st, dt) { st.p.forEach((p, i) => { h[i] += (p.pts * 0.062 - h[i]) * Math.min(1, dt * 10); col[i].scale.y = Math.max(0.01, h[i]); col[i].position.y = h[i] / 2; col[i].visible = h[i] > 0.02; }); } };
  },
  count(stage) {
    const group = new T.Group(), bench = shade(mesh(new T.BoxGeometry(10.3, 0.5, 2), std('#d9a25f'), 0, -0.25, 5.3)); bench.receiveShadow = true; group.add(bench);
    const put = pool(group, ([, y]) => { const d = stage.duck(y[0] ? '#ffd23e' : '#ffffff'); d.scale.setScalar(1.15); return d; });
    return { group, update(st, dt, c, now) { if (!st.ex.qs) return; const { q, u } = count.at(now); put(st.ex.qs[q].d.map((d, i) => [q * 100 + i, d]), (x) => x[0], (m, [, [, z, dir, t, v]]) => { const x = dir * (-7.4 + (u - t) * v); m.position.set(x, -0.45 + Math.sin(now * 6 + z * 3) * 0.06, z); m.rotation.y = dir * Math.PI / 2; m.visible = u > t && Math.abs(x) < 7.5; }); } };
  },
};
