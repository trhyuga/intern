// ============================================================
//  絵（テクスチャ）をその場で描いて作る。画像ファイルは使わない
// ============================================================
import { THREE, seeded } from './core.js?v=29';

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
  // 目地（石と石のあいだの暗い部分）
  x.fillStyle = shade(base, 0.3); x.fillRect(0, 0, S, S);
  const rows = 8, rh = S / rows;
  const rr = (X, Y, W, H, R) => { x.beginPath(); x.moveTo(X + R, Y); x.arcTo(X + W, Y, X + W, Y + H, R); x.arcTo(X + W, Y + H, X, Y + H, R); x.arcTo(X, Y + H, X, Y, R); x.arcTo(X, Y, X + W, Y, R); x.closePath(); };
  for (let j = 0; j < rows; j++) {
    // 1段ぶんの石の幅をばらつかせ、ちょうど S になるようにそろえる（つなぎ目が見えない）
    const n = 5 + (j % 3 === 0 ? 1 : 0);
    const w0 = []; let sum = 0; for (let k = 0; k < n; k++) { const w = 0.7 + r() * 0.8; w0.push(w); sum += w; }
    let px = (j % 2) * (S / n / 2) + r() * 6;
    for (let k = 0; k < n; k++) {
      const w = w0[k] / sum * S, py = j * rh + 2.2 + r() * 1.2, h = rh - 4.4 - r() * 1.6, f = 0.72 + r() * 0.5;
      for (const ox of [0, S, -S]) {
        const X = px + ox + 1.5, W = w - 3;
        const g = x.createLinearGradient(X, py, X + W * 0.6, py + h);
        g.addColorStop(0, shade(base, f * 1.18)); g.addColorStop(1, shade(base, f * 0.82));
        x.fillStyle = g; rr(X, py, W, h, 6 + r() * 3); x.fill();
        // 上の縁のつや、下の縁の陰
        x.strokeStyle = 'rgba(255,255,255,0.14)'; x.lineWidth = 1.2; rr(X + 1, py + 1, W - 2, h - 2, 5); x.stroke();
      }
      // ときどき欠けやひび
      if (r() < 0.35) { x.strokeStyle = 'rgba(20,15,10,0.35)'; x.lineWidth = 1; x.beginPath(); const cx0 = px + w * (0.3 + r() * 0.4), cy0 = py + 3; x.moveTo(cx0, cy0); x.lineTo(cx0 + (r() - 0.5) * 12, cy0 + h * 0.5); x.lineTo(cx0 + (r() - 0.5) * 10, cy0 + h - 4); x.stroke(); }
      px += w;
    }
  }
  noise(x, S, S, 26, r);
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


// ---------- 明るい中世の町の模様 ----------
// 木組みの家の壁（白い漆喰に黒い梁）。1枚が1階ぶん（4m×4m）
function timber(seed = 51, plaster = '#efe5cf', beam = '#4a2f1a') {
  const S = 256, [c, x] = canvas(S, S), r = seeded(seed);
  x.fillStyle = plaster; x.fillRect(0, 0, S, S);
  for (let k = 0; k < 900; k++) { x.fillStyle = `rgba(${150 + r() * 60},${130 + r() * 50},${100 + r() * 40},${r() * 0.12})`; x.fillRect(r() * S, r() * S, 2 + r() * 6, 2 + r() * 6); }
  const b = 18;
  x.fillStyle = beam;
  x.fillRect(0, 0, S, b); x.fillRect(0, S - b, S, b); x.fillRect(0, 0, b / 2, S); x.fillRect(S - b / 2, 0, b / 2, S);
  x.fillRect(S / 2 - b / 2, 0, b, S);
  x.fillRect(0, S * 0.52, S, b * 0.8);
  x.lineWidth = b * 0.8; x.strokeStyle = beam;
  const brace = (x0, y0, x1, y1) => { x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); };
  if (r() < 0.5) { brace(b, S * 0.52, S / 2 - b, b); brace(S - b, S * 0.52, S / 2 + b, b); }
  else { brace(b, b, S / 2 - b, S * 0.52); brace(S - b, b, S / 2 + b, S * 0.52); }
  brace(b, S - b, S / 2 - b, S * 0.56); brace(S - b, S - b, S / 2 + b, S * 0.56);
  // 梁の木目
  for (let k = 0; k < 400; k++) { x.fillStyle = `rgba(0,0,0,${r() * 0.15})`; x.fillRect(r() * S, r() * S, r() * 10, 1); }
  noise(x, S, S, 14, r);
  return c;
}
// 赤い瓦
function tiles(seed = 61) {
  const S = 128, [c, x] = canvas(S, S), r = seeded(seed);
  x.fillStyle = '#6a2a18'; x.fillRect(0, 0, S, S);
  const rows = 8, cols = 6, h = S / rows, w = S / cols;
  for (let j = 0; j < rows; j++) for (let i = -1; i <= cols; i++) {
    const px = i * w + (j % 2) * w / 2, py = j * h;
    const g = x.createLinearGradient(0, py, 0, py + h);
    const base = [176 + r() * 40, 70 + r() * 25, 40 + r() * 15];
    g.addColorStop(0, `rgb(${base[0] + 30},${base[1] + 20},${base[2] + 10})`); g.addColorStop(1, `rgb(${base[0] - 50},${base[1] - 30},${base[2] - 15})`);
    x.fillStyle = g; x.beginPath(); x.moveTo(px + 1, py); x.lineTo(px + w - 1, py); x.quadraticCurveTo(px + w - 1, py + h, px + w / 2, py + h + 2); x.quadraticCurveTo(px + 1, py + h, px + 1, py); x.fill();
  }
  noise(x, S, S, 12, r);
  return c;
}
// 大理石の市松模様（聖堂の床）
function marble(seed = 71) {
  const S = 256, [c, x] = canvas(S, S), r = seeded(seed);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    x.fillStyle = (i + j) % 2 ? '#d9d2c2' : '#a49a8a'; x.fillRect(i * S / 2, j * S / 2, S / 2, S / 2);
  }
  x.strokeStyle = 'rgba(80,70,60,0.25)';
  for (let k = 0; k < 40; k++) { x.lineWidth = 0.5 + r(); x.beginPath(); let px = r() * S, py = r() * S; x.moveTo(px, py); for (let t = 0; t < 5; t++) { px += (r() - 0.5) * 40; py += (r() - 0.5) * 40; x.lineTo(px, py); } x.stroke(); }
  x.fillStyle = 'rgba(60,50,40,0.5)'; x.fillRect(0, S / 2 - 1, S, 2); x.fillRect(S / 2 - 1, 0, 2, S); x.fillRect(0, 0, S, 2); x.fillRect(0, 0, 2, S);
  noise(x, S, S, 10, r);
  return c;
}
// 明るい地面（草・土の道）
function groundBright(base, seed, kind) {
  const S = 256, [c, x] = canvas(S, S), r = seeded(seed);
  x.fillStyle = base; x.fillRect(0, 0, S, S);
  for (let k = 0; k < 1600; k++) {
    if (kind === 'grass') x.fillStyle = `rgba(${70 + r() * 50},${95 + r() * 50},${35 + r() * 30},0.65)`;
    else x.fillStyle = `rgba(${140 + r() * 50},${115 + r() * 40},${80 + r() * 30},0.5)`;
    x.fillRect(r() * S, r() * S, 1 + r() * 2, 2 + r() * 5);
  }
  if (kind === 'grass') for (let k = 0; k < 12; k++) { x.fillStyle = ['#ffffff', '#ffe060', '#ff90b0', '#b0a0ff'][Math.floor(r() * 4)]; x.beginPath(); x.arc(r() * S, r() * S, 1.5 + r() * 1.5, 0, 7); x.fill(); }
  noise(x, S, S, 22, r);
  return c;
}
// 紋章の旗（縦長）
function banner(field, charge, seed = 81) {
  const W = 64, H = 160, [c, x] = canvas(W, H);
  x.fillStyle = field; x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, H - 24); x.lineTo(W / 2, H); x.lineTo(0, H - 24); x.closePath(); x.fill();
  x.strokeStyle = '#e8c060'; x.lineWidth = 5; x.stroke();
  x.fillStyle = '#e8c060'; x.fillRect(0, 0, W, 10);
  // 紋（百合・獅子の代わりの簡単な形）
  x.fillStyle = charge; x.beginPath();
  const cx = W / 2, cy = H * 0.45;
  x.moveTo(cx, cy - 26); x.quadraticCurveTo(cx + 12, cy - 6, cx, cy + 8); x.quadraticCurveTo(cx - 12, cy - 6, cx, cy - 26); x.fill();
  x.beginPath(); x.moveTo(cx - 3, cy + 2); x.quadraticCurveTo(cx - 22, cy - 18, cx - 20, cy + 2); x.quadraticCurveTo(cx - 16, cy + 8, cx - 3, cy + 6); x.fill();
  x.beginPath(); x.moveTo(cx + 3, cy + 2); x.quadraticCurveTo(cx + 22, cy - 18, cx + 20, cy + 2); x.quadraticCurveTo(cx + 16, cy + 8, cx + 3, cy + 6); x.fill();
  x.fillRect(cx - 14, cy + 8, 28, 5); x.fillRect(cx - 3, cy + 13, 6, 12);
  return c;
}
// 縞の天幕
function stripes(a, b, seed = 91) {
  const S = 128, [c, x] = canvas(S, S), r = seeded(seed);
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? a : b; x.fillRect(i * S / 8, 0, S / 8, S); }
  noise(x, S, S, 10, r);
  return c;
}
// 窓（昼の窓：格子と鎧戸）
function windowTex() {
  const W = 64, H = 96, [c, x] = canvas(W, H);
  x.fillStyle = '#5a3a20'; x.fillRect(0, 0, W, H);
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#9ec4e0'); g.addColorStop(1, '#3a5a7a');
  x.fillStyle = g; x.fillRect(8, 8, W - 16, H - 16);
  x.fillStyle = '#3a2410'; x.fillRect(W / 2 - 2, 8, 4, H - 16); x.fillRect(8, H / 2 - 2, W - 16, 4);
  x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(12, 12, 8, 20);
  return c;
}
// ステンドグラスの光（縦の帯に色）
function stained() {
  const W = 64, H = 256, [c, x] = canvas(W, H);
  const cols = ['#ff5060', '#5080ff', '#ffd040', '#60e080', '#c070ff'];
  for (let i = 0; i < 5; i++) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, cols[i] + 'cc'); g.addColorStop(1, cols[i] + '00'); x.fillStyle = g; x.fillRect(i * W / 5, 0, W / 5, H); }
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
  timber: () => timber(51, '#d8cdb6', '#3a2616'),
  timber2: () => timber(52, '#cfc2a8', '#43301c'),
  tiles: () => tiles(61),
  marble: () => marble(71),
  limestone: () => bricks('#bdb196', '#6e6450', 72, 6, 3),
  stoneGrey: () => bricks('#9a968e', '#4a4844', 73, 7, 4),
  cobbleLight: () => cobble('#a49a86', 74),
  grassBright: () => groundBright('#5a6e36', 75, 'grass'),
  dirtLight: () => groundBright('#8e7a5e', 76, 'dirt'),
  bannerRed: () => banner('#a81e2a', '#f0c850'),
  bannerBlue: () => banner('#244a9a', '#f0c850'),
  bannerGreen: () => banner('#2a6a3a', '#f0e0a0'),
  stripeRB: () => stripes('#b02a30', '#f2e8d0'),
  stripeBY: () => stripes('#2a4a9a', '#f0d070'),
  window: () => windowTex(),
  stained: () => stained(),
};

export function tex(name, rx = 1, ry = rx) {
  const key = name + ':' + rx + ':' + ry;
  if (cache[key]) return cache[key];
  if (!cache[name]) cache[name] = toTex(MAKERS[name](), !['glow', 'smoke', 'rune', 'flame', 'bannerRed', 'bannerBlue', 'bannerGreen', 'window', 'stained'].includes(name));
  if (rx === 1 && ry === 1) return cache[name];
  const t = cache[name].clone(); t.repeat.set(rx, ry); t.needsUpdate = true;
  cache[key] = t; return t;
}
