// ============================================================
//  絵（テクスチャ）をその場で描いて作る。画像ファイルは使わない
// ============================================================
import { THREE, seeded } from './core.js?v=2';

const cache = {};

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }

function toTex(c, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 4;
  return t;
}

function noise(ctx, w, h, amt, r) {
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  ctx.putImageData(img, 0, 0);
}

function shade(hex, k) {
  const c = new THREE.Color(hex); c.multiplyScalar(k);
  return '#' + c.getHexString();
}

// 石積みの壁
function bricks(base, mortar, seed = 1, rows = 8, cols = 4) {
  const S = 256, [c, x] = canvas(S, S), r = seeded(seed);
  x.fillStyle = mortar; x.fillRect(0, 0, S, S);
  const bh = S / rows;
  for (let j = 0; j < rows; j++) {
    const off = (j % 2) * (S / cols / 2);
    for (let i = -1; i <= cols; i++) {
      const bw = S / cols, px = i * bw + off, py = j * bh;
      x.fillStyle = shade(base, 0.75 + r() * 0.45);
      x.fillRect(px + 2, py + 2, bw - 4, bh - 4);
      // 欠けと陰影
      x.fillStyle = 'rgba(255,255,255,0.06)'; x.fillRect(px + 2, py + 2, bw - 4, 3);
      x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(px + 2, py + bh - 6, bw - 4, 4);
      if (r() < 0.25) { x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.arc(px + r() * bw, py + r() * bh, 2 + r() * 5, 0, 7); x.fill(); }
    }
  }
  noise(x, S, S, 26, r);
  return c;
}

// 石畳の床
function cobble(base, seed = 2) {
  const S = 256, [c, x] = canvas(S, S), r = seeded(seed);
  x.fillStyle = shade(base, 0.45); x.fillRect(0, 0, S, S);
  for (let k = 0; k < 90; k++) {
    const px = r() * S, py = r() * S, rr = 12 + r() * 16;
    for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) {
      x.fillStyle = shade(base, 0.7 + r() * 0.5);
      x.beginPath(); x.ellipse(px + ox, py + oy, rr, rr * (0.7 + r() * 0.3), r() * 3, 0, 7); x.fill();
    }
  }
  noise(x, S, S, 30, r);
  return c;
}

// 土と草
function ground(base, seed = 3, grass = true) {
  const S = 256, [c, x] = canvas(S, S), r = seeded(seed);
  x.fillStyle = base; x.fillRect(0, 0, S, S);
  for (let k = 0; k < 1400; k++) {
    x.fillStyle = grass ? `rgba(${40 + r() * 40},${60 + r() * 50},${20 + r() * 30},0.6)` : `rgba(${60 + r() * 40},${50 + r() * 30},${40 + r() * 20},0.5)`;
    const px = r() * S, py = r() * S;
    x.fillRect(px, py, 1 + r() * 2, 2 + r() * 5);
  }
  noise(x, S, S, 30, r);
  return c;
}

// 木の板
function planks(base, seed = 4) {
  const S = 256, [c, x] = canvas(S, S), r = seeded(seed);
  const n = 6, w = S / n;
  for (let i = 0; i < n; i++) {
    x.fillStyle = shade(base, 0.7 + r() * 0.5); x.fillRect(i * w, 0, w, S);
    for (let k = 0; k < 30; k++) { x.strokeStyle = 'rgba(0,0,0,0.15)'; x.beginPath(); const px = i * w + r() * w; x.moveTo(px, 0); x.lineTo(px + (r() - 0.5) * 6, S); x.stroke(); }
    x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(i * w, 0, 2, S);
    const cut = r() * S; x.fillRect(i * w, cut, w, 2);
  }
  noise(x, S, S, 20, r);
  return c;
}

// 樹皮
function bark(seed = 5) {
  const S = 128, [c, x] = canvas(S, S), r = seeded(seed);
  x.fillStyle = '#2a2018'; x.fillRect(0, 0, S, S);
  for (let k = 0; k < 60; k++) { x.strokeStyle = `rgba(${70 + r() * 40},${55 + r() * 30},${40 + r() * 20},0.7)`; x.lineWidth = 1 + r() * 3; x.beginPath(); const px = r() * S; x.moveTo(px, 0); x.bezierCurveTo(px + 6, S / 3, px - 6, S * 2 / 3, px + (r() - 0.5) * 8, S); x.stroke(); }
  noise(x, S, S, 20, r);
  return c;
}

// 金属
function metal(base, seed = 6) {
  const S = 128, [c, x] = canvas(S, S), r = seeded(seed);
  const g = x.createLinearGradient(0, 0, S, S); g.addColorStop(0, shade(base, 1.2)); g.addColorStop(1, shade(base, 0.7));
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  for (let k = 0; k < 200; k++) { x.fillStyle = `rgba(255,255,255,${r() * 0.05})`; x.fillRect(r() * S, r() * S, r() * 30, 1); }
  noise(x, S, S, 14, r);
  return c;
}

// 光の玉（加算合成の粒子用）
function glow() {
  const S = 64, [c, x] = canvas(S, S);
  const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  return c;
}

function smoke() {
  const S = 64, [c, x] = canvas(S, S), r = seeded(9);
  for (let k = 0; k < 14; k++) {
    const px = S / 2 + (r() - 0.5) * 20, py = S / 2 + (r() - 0.5) * 20, rr = 10 + r() * 14;
    const g = x.createRadialGradient(px, py, 0, px, py, rr);
    g.addColorStop(0, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, S, S);
  }
  return c;
}

// 魔法陣
function rune() {
  const S = 256, [c, x] = canvas(S, S), r = seeded(11);
  x.translate(S / 2, S / 2);
  x.strokeStyle = 'rgba(255,255,255,0.95)'; x.shadowColor = '#fff'; x.shadowBlur = 8;
  for (const [rad, w] of [[120, 3], [104, 2], [70, 2], [40, 1.5]]) { x.lineWidth = w; x.beginPath(); x.arc(0, 0, rad, 0, 7); x.stroke(); }
  x.lineWidth = 2; x.beginPath();
  for (let i = 0; i <= 6; i++) { const a = i * Math.PI * 2 / 6 * 2 - Math.PI / 2; const px = Math.cos(a) * 104, py = Math.sin(a) * 104; i ? x.lineTo(px, py) : x.moveTo(px, py); }
  x.stroke();
  x.font = '14px serif'; x.fillStyle = '#fff';
  const glyphs = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
  for (let i = 0; i < 24; i++) { x.save(); x.rotate(i / 24 * Math.PI * 2); x.fillText(glyphs[i % glyphs.length], -5, -108); x.restore(); }
  return c;
}

// 炎（縦長の光）
function flame() {
  const W = 32, H = 64, [c, x] = canvas(W, H);
  const g = x.createRadialGradient(W / 2, H * 0.7, 0, W / 2, H * 0.6, H * 0.5);
  g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(0.3, 'rgba(255,200,90,0.9)'); g.addColorStop(0.7, 'rgba(255,90,20,0.4)'); g.addColorStop(1, 'rgba(255,40,0,0)');
  x.fillStyle = g; x.beginPath(); x.moveTo(W / 2, 0); x.quadraticCurveTo(W, H * 0.7, W / 2, H); x.quadraticCurveTo(0, H * 0.7, W / 2, 0); x.fill();
  return c;
}

const MAKERS = {
  brick: () => bricks('#6f6a62', '#2b2824', 1),
  brickDark: () => bricks('#4b4655', '#17151c', 21),
  brickRed: () => bricks('#5c3a34', '#1d1110', 31, 10, 5),
  brickBone: () => bricks('#8a8270', '#2d2a22', 41, 6, 3),
  cobble: () => cobble('#77705f', 2),
  cobbleDark: () => cobble('#4a4656', 22),
  cobbleRed: () => cobble('#5a3a35', 32),
  grass: () => ground('#2c3a1e', 3, true),
  dirt: () => ground('#3d3025', 13, false),
  planks: () => planks('#6b4a2c', 4),
  bark: () => bark(5),
  metal: () => metal('#8a8f99', 6),
  brass: () => metal('#b08a3a', 7),
  glow: () => glow(),
  smoke: () => smoke(),
  rune: () => rune(),
  flame: () => flame(),
};

export function tex(name, rx = 1, ry = rx) {
  const key = name + ':' + rx + ':' + ry;
  if (cache[key]) return cache[key];
  if (!cache[name]) cache[name] = toTex(MAKERS[name](), !['glow', 'smoke', 'rune', 'flame'].includes(name));
  if (rx === 1 && ry === 1) return cache[name];
  const t = cache[name].clone(); t.repeat.set(rx, ry); t.needsUpdate = true;
  cache[key] = t; return t;
}
