// ============================================================
//  ミュート（敵）の絵：11種の姿を、層を重ねて描き分ける（すべて Canvas。画像ファイルは使わない）
//  共通：足もとの影 → 背後のオーラ → 体（グラデーション＋陰影＋縁の光）→ 細部（鎧・翼・歯・時計の針など）→ 光る目 → 周りを回る文字・かけら
//  spec: { shape, c1(体の暗い色), c2(光の色), glyph, size, crown, horns, seed }
//  shape: wraith / knight / wing / monolith / echo / king / clock / tower / mask / serpent / golem（ghost・bat・cube・blob は別名）
// ============================================================
import { seeded } from './core.js?v=53';

const ALIAS = { ghost: 'wraith', bat: 'wing', cube: 'monolith', blob: 'echo' };
const mix = (hex, k) => { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; if (k < 0) { r *= 1 + k; g *= 1 + k; b *= 1 + k; } else { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } return `rgb(${r | 0},${g | 0},${b | 0})`; };
const ell = (c, x, y, rx, ry, rot = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2); };
const path = (c, pts, close = true) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); if (close) c.closePath(); };
// 点列をなめらかな曲線でつなぐ
const smooth = (c, pts, close = true) => {
  const n = pts.length; c.beginPath();
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (close) { const m0 = mid(pts[n - 1], pts[0]); c.moveTo(m0[0], m0[1]); for (let i = 0; i < n; i++) { const m = mid(pts[i], pts[(i + 1) % n]); c.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]); } c.closePath(); }
  else { c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < n - 1; i++) { const m = mid(pts[i], pts[i + 1]); c.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]); } c.lineTo(pts[n - 1][0], pts[n - 1][1]); }
};
function bodyFill(c, P, y0, y1, flashed) {
  const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, mix(P.c1, 0.22)); g.addColorStop(0.5, P.c1); g.addColorStop(1, mix(P.c1, -0.7));
  c.fillStyle = flashed ? '#fff' : g;
}
// 縁の光（体の輪郭に沿って P.c2 の細い線）
function rim(c, P, w) { c.save(); c.strokeStyle = P.c2; c.globalAlpha *= 0.65; c.lineWidth = w; c.shadowColor = P.c2; c.shadowBlur = w * 6; c.stroke(); c.restore(); }
// 光る目（切れ長）
function eye(c, P, x, y, w, h, tilt, t, angry) {
  c.save(); c.translate(x, y); c.rotate(tilt);
  c.shadowColor = angry ? '#ff2d4a' : P.c2; c.shadowBlur = w * 1.2;
  c.fillStyle = angry ? '#ff6a78' : '#ffffff';
  c.beginPath(); c.moveTo(-w, 0); c.quadraticCurveTo(0, -h * 1.5, w, -h * 0.2); c.quadraticCurveTo(0, h * 0.8, -w, 0); c.fill();
  c.shadowBlur = 0; c.fillStyle = angry ? '#2a0008' : mix(P.c1, -0.8); ell(c, Math.sin(t * 0.8) * w * 0.18, -h * 0.1, w * 0.22, h * 0.5); c.fill();
  c.restore();
}
function crackLines(c, P, r, rx, ry, rw, rh, n, t, lw) {
  c.save(); c.strokeStyle = P.c2; c.lineWidth = lw; c.shadowColor = P.c2; c.shadowBlur = lw * 5; c.globalAlpha *= 0.7 + Math.sin(t * 3 + P.seed) * 0.2;
  for (let i = 0; i < n; i++) { c.beginPath(); let x = rx + (r() - 0.5) * rw, y = ry + (r() - 0.3) * rh; c.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * rw * 0.35; y += (r() - 0.25) * rh * 0.25; c.lineTo(x, y); } c.stroke(); }
  c.restore();
}
function orbit(c, P, s, t, st) {
  const glyph = P.glyph; if (!glyph) return;
  c.save(); c.font = `700 ${s * 0.085}px "Cinzel", Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = P.c2; c.shadowBlur = s * 0.05; c.fillStyle = P.c2;
  const chars = glyph.replace(/\s+/g, ' ').split('');
  chars.forEach((ch, i) => { const a = t * 0.5 + i / chars.length * Math.PI * 2; const d = Math.sin(a); c.globalAlpha = (st.alpha == null ? 1 : st.alpha) * (0.25 + 0.5 * (d * 0.5 + 0.5)); c.fillText(ch, Math.cos(a) * s * 0.7, Math.sin(a) * s * 0.18 - s * 0.02); });
  c.restore();
}
function shards(c, P, s, t, n) {
  const r = seeded(P.seed * 7 + 1); c.save(); c.fillStyle = P.c2;
  for (let i = 0; i < n; i++) { const a = t * (0.3 + r() * 0.3) + r() * 6.28, d = s * (0.5 + r() * 0.35), x = Math.cos(a) * d, y = Math.sin(a) * d * 0.55 - s * 0.05, z = s * (0.012 + r() * 0.02); c.globalAlpha *= 1; c.save(); c.translate(x, y); c.rotate(a * 2); c.globalAlpha = 0.35 + r() * 0.4; path(c, [[0, -z * 2], [z, 0], [0, z * 2], [-z, 0]]); c.fill(); c.restore(); }
  c.restore();
}
function wisps(c, P, s, t, st) {
  for (let i = 0; i < 12; i++) { const p = (t * 0.3 + i / 12 + P.seed * 0.07) % 1; const px = Math.sin(i * 7.3 + P.seed) * s * 0.5, py = s * 0.5 - p * s * 1.2; c.fillStyle = P.c2; c.globalAlpha = (st.alpha == null ? 1 : st.alpha) * (1 - p) * 0.6; ell(c, px, py, s * 0.006, s * 0.02); c.fill(); }
  c.globalAlpha = st.alpha == null ? 1 : st.alpha;
}

const SHAPES = {
  // ---------- フードをかぶった亡霊：ぼろぼろの外套、骨の手、フードの奥の目 ----------
  wraith(c, P, s, t, st) {
    const sw = Math.sin(t * 1.6 + P.seed) * s * 0.03;
    // 外套（下に向かって裂けて流れる）
    smooth(c, [[0, -s * 0.62], [s * 0.26, -s * 0.5], [s * 0.34, -s * 0.2], [s * 0.42 + sw, s * 0.2], [s * 0.5 + sw, s * 0.55], [s * 0.34, s * 0.46], [s * 0.26, s * 0.58 + sw], [s * 0.12, s * 0.5], [0, s * 0.62], [-s * 0.12, s * 0.5], [-s * 0.26, s * 0.58 - sw], [-s * 0.34, s * 0.46], [-s * 0.5 - sw, s * 0.55], [-s * 0.42 - sw, s * 0.2], [-s * 0.34, -s * 0.2], [-s * 0.26, -s * 0.5]]);
    bodyFill(c, P, -s * 0.6, s * 0.6, st.flash > 0); c.fill(); rim(c, P, s * 0.008);
    // 外套のひだ
    c.save(); c.clip(); c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = s * 0.012;
    for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(i * s * 0.07, -s * 0.2); c.quadraticCurveTo(i * s * 0.1 + sw, s * 0.2, i * s * 0.14, s * 0.6); c.stroke(); }
    // フードの奥の闇
    const hg = c.createRadialGradient(0, -s * 0.34, s * 0.02, 0, -s * 0.34, s * 0.2); hg.addColorStop(0, '#000'); hg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = hg; ell(c, 0, -s * 0.34, s * 0.2, s * 0.23); c.fill();
    c.restore();
    // 目
    eye(c, P, -s * 0.07, -s * 0.35, s * 0.05, s * 0.02, -0.2, t, st.charge); eye(c, P, s * 0.07, -s * 0.35, s * 0.05, s * 0.02, 0.2, t, st.charge);
    // 骨の手（外套の前に浮かぶ）
    [-1, 1].forEach(k => { const hx = k * s * 0.3, hy = s * 0.12 + Math.sin(t * 2 + k) * s * 0.02; c.save(); c.translate(hx, hy); c.fillStyle = mix(P.c2, 0.4); c.strokeStyle = P.c1; c.lineWidth = s * 0.005; ell(c, 0, 0, s * 0.045, s * 0.035); c.fill(); for (let f = -2; f <= 2; f++) { c.beginPath(); c.moveTo(f * s * 0.014, 0); c.lineTo(f * s * 0.02 + k * s * 0.01, s * 0.07 + Math.abs(f) * -s * 0.006); c.lineWidth = s * 0.011; c.strokeStyle = mix(P.c2, 0.4); c.stroke(); } c.restore(); });
  },
  // ---------- 鎧の騎士：兜・肩当て・マント・大剣・胸の紋章 ----------
  knight(c, P, s, t, st) {
    const br = Math.sin(t * 1.8 + P.seed) * s * 0.008;
    // マント
    c.save(); c.fillStyle = mix(P.c1, -0.35); smooth(c, [[-s * 0.3, -s * 0.28], [-s * 0.52, s * 0.1], [-s * 0.46, s * 0.54], [0, s * 0.5], [s * 0.46, s * 0.54], [s * 0.52, s * 0.1], [s * 0.3, -s * 0.28]]); c.fill(); c.restore();
    // 脚
    [-1, 1].forEach(k => { bodyFill(c, P, s * 0.1, s * 0.55, st.flash > 0); path(c, [[k * s * 0.04, s * 0.1], [k * s * 0.2, s * 0.1], [k * s * 0.22, s * 0.52], [k * s * 0.06, s * 0.52]]); c.fill(); });
    // 胴
    bodyFill(c, P, -s * 0.3, s * 0.15, st.flash > 0); path(c, [[-s * 0.26, -s * 0.28 + br], [s * 0.26, -s * 0.28 + br], [s * 0.2, s * 0.14], [-s * 0.2, s * 0.14]]); c.fill(); rim(c, P, s * 0.007);
    // 胸の紋章
    c.save(); c.shadowColor = P.c2; c.shadowBlur = s * 0.05; c.strokeStyle = P.c2; c.lineWidth = s * 0.012; path(c, [[0, -s * 0.2], [s * 0.07, -s * 0.06], [0, s * 0.06], [-s * 0.07, -s * 0.06]]); c.stroke(); c.restore();
    // 肩当て
    [-1, 1].forEach(k => { bodyFill(c, P, -s * 0.45, -s * 0.2, st.flash > 0); smooth(c, [[k * s * 0.2, -s * 0.34], [k * s * 0.34, -s * 0.46], [k * s * 0.46, -s * 0.3], [k * s * 0.4, -s * 0.18], [k * s * 0.24, -s * 0.22]]); c.fill(); rim(c, P, s * 0.006); });
    // 腕と大剣
    c.save(); c.fillStyle = mix(P.c1, -0.2); path(c, [[s * 0.4, -s * 0.2], [s * 0.5, -s * 0.2], [s * 0.54, s * 0.1], [s * 0.44, s * 0.12]]); c.fill();
    c.translate(s * 0.5, s * 0.1); c.rotate(-0.12 + Math.sin(t * 1.4) * 0.03); const bg = c.createLinearGradient(-s * 0.03, 0, s * 0.03, 0); bg.addColorStop(0, mix(P.c2, -0.2)); bg.addColorStop(0.5, '#fff'); bg.addColorStop(1, mix(P.c2, -0.3)); c.fillStyle = bg; c.shadowColor = P.c2; c.shadowBlur = s * 0.04; path(c, [[-s * 0.028, 0], [s * 0.028, 0], [s * 0.02, -s * 0.62], [0, -s * 0.7], [-s * 0.02, -s * 0.62]]); c.fill(); c.fillStyle = mix(P.c1, 0.1); c.fillRect(-s * 0.09, -s * 0.01, s * 0.18, s * 0.03); c.restore();
    // 兜
    bodyFill(c, P, -s * 0.72, -s * 0.28, st.flash > 0); smooth(c, [[-s * 0.17, -s * 0.28], [-s * 0.19, -s * 0.5], [-s * 0.1, -s * 0.66], [0, -s * 0.7], [s * 0.1, -s * 0.66], [s * 0.19, -s * 0.5], [s * 0.17, -s * 0.28]]); c.fill(); rim(c, P, s * 0.007);
    c.fillStyle = '#05050a'; path(c, [[-s * 0.14, -s * 0.47], [s * 0.14, -s * 0.47], [s * 0.12, -s * 0.4], [-s * 0.12, -s * 0.4]]); c.fill();
    eye(c, P, -s * 0.06, -s * 0.435, s * 0.045, s * 0.012, -0.12, t, st.charge); eye(c, P, s * 0.06, -s * 0.435, s * 0.045, s * 0.012, 0.12, t, st.charge);
    // 兜飾り
    c.fillStyle = P.c2; c.globalAlpha *= 0.85; smooth(c, [[0, -s * 0.7], [s * 0.04, -s * 0.84], [0, -s * 0.78], [-s * 0.04, -s * 0.84]]); c.fill(); c.globalAlpha = st.alpha == null ? 1 : st.alpha;
  },
  // ---------- 翼の魔：骨ばった膜の翼と牙 ----------
  wing(c, P, s, t, st) {
    const f = Math.sin(t * 5 + P.seed) * 0.22;
    [-1, 1].forEach(k => {
      c.save(); c.scale(k, 1);
      // 翼の骨と膜
      const tip = [s * 0.9, -s * (0.34 + f)], a2 = [s * 0.78, s * (0.02 - f * 0.4)], a3 = [s * 0.56, s * 0.2], a4 = [s * 0.3, s * 0.26];
      c.fillStyle = mix(P.c1, -0.15); c.globalAlpha *= 0.96;
      smooth(c, [[s * 0.1, -s * 0.2], tip, a2, [s * 0.66, s * 0.12], a3, [s * 0.44, s * 0.24], a4, [s * 0.14, s * 0.12]], true); c.fill();
      c.strokeStyle = mix(P.c1, 0.35); c.lineWidth = s * 0.012; [tip, a2, a3, a4].forEach(p => { c.beginPath(); c.moveTo(s * 0.12, -s * 0.12); c.lineTo(p[0], p[1]); c.stroke(); });
      c.strokeStyle = P.c2; c.globalAlpha *= 0.6; c.lineWidth = s * 0.006; c.shadowColor = P.c2; c.shadowBlur = s * 0.03; smooth(c, [[s * 0.1, -s * 0.2], tip, a2, [s * 0.66, s * 0.12], a3, [s * 0.44, s * 0.24], a4, [s * 0.14, s * 0.12]], true); c.stroke();
      c.restore();
    });
    // 胴と頭
    bodyFill(c, P, -s * 0.4, s * 0.4, st.flash > 0); smooth(c, [[0, -s * 0.4], [s * 0.15, -s * 0.28], [s * 0.18, s * 0.0], [s * 0.1, s * 0.3], [0, s * 0.42], [-s * 0.1, s * 0.3], [-s * 0.18, s * 0.0], [-s * 0.15, -s * 0.28]]); c.fill(); rim(c, P, s * 0.007);
    [-1, 1].forEach(k => { c.fillStyle = mix(P.c1, 0.1); path(c, [[k * s * 0.07, -s * 0.36], [k * s * 0.2, -s * 0.56], [k * s * 0.1, -s * 0.3]]); c.fill(); });
    eye(c, P, -s * 0.06, -s * 0.24, s * 0.045, s * 0.016, -0.25, t, st.charge); eye(c, P, s * 0.06, -s * 0.24, s * 0.045, s * 0.016, 0.25, t, st.charge);
    // 牙のならぶ口
    c.fillStyle = '#05050a'; smooth(c, [[-s * 0.07, -s * 0.12], [0, -s * 0.09], [s * 0.07, -s * 0.12], [0, -s * 0.02]]); c.fill(); c.fillStyle = '#f4f0e8'; for (let i = -2; i <= 2; i++) path(c, [[i * s * 0.026 - s * 0.01, -s * 0.105], [i * s * 0.026 + s * 0.01, -s * 0.105], [i * s * 0.026, -s * 0.07]]), c.fill();
  },
  // ---------- 石碑：浮かぶオベリスクと光る文字の面 ----------
  monolith(c, P, s, t, st) {
    const fl = Math.sin(t * 1.5 + P.seed) * s * 0.03;
    c.save(); c.translate(0, fl);
    // 側面（暗）と正面
    c.fillStyle = mix(P.c1, -0.55); path(c, [[s * 0.2, -s * 0.5], [s * 0.34, -s * 0.38], [s * 0.3, s * 0.42], [s * 0.2, s * 0.5]]); c.fill();
    bodyFill(c, P, -s * 0.6, s * 0.5, st.flash > 0); path(c, [[-s * 0.2, -s * 0.5], [s * 0.2, -s * 0.5], [s * 0.2, s * 0.5], [-s * 0.2, s * 0.5]]); c.fill();
    c.fillStyle = mix(P.c1, 0.3); path(c, [[-s * 0.2, -s * 0.5], [0, -s * 0.66], [s * 0.2, -s * 0.5], [s * 0.34, -s * 0.38], [s * 0.14, -s * 0.52]]); c.fill(); rim(c, P, s * 0.007);
    // 彫られたルーン
    c.save(); c.strokeStyle = P.c2; c.shadowColor = P.c2; c.shadowBlur = s * 0.04; c.lineWidth = s * 0.012; c.globalAlpha *= 0.5 + Math.sin(t * 2 + P.seed) * 0.25;
    for (let i = 0; i < 4; i++) { const y = -s * 0.3 + i * s * 0.2; c.beginPath(); c.moveTo(-s * 0.1, y); c.lineTo(s * 0.0, y - s * 0.05); c.lineTo(s * 0.1, y); c.lineTo(s * 0.04, y + s * 0.06); c.stroke(); }
    c.restore();
    // 縦に開く一つ目
    c.save(); c.translate(0, -s * 0.16); const o = 0.55 + Math.sin(t * 0.9 + P.seed) * 0.2; c.fillStyle = '#05050a'; ell(c, 0, 0, s * 0.11, s * 0.075 * o); c.fill(); c.shadowColor = st.charge ? '#ff2d4a' : P.c2; c.shadowBlur = s * 0.1; c.fillStyle = st.charge ? '#ff6a78' : '#fff'; ell(c, Math.sin(t) * s * 0.02, 0, s * 0.045, s * 0.065 * o); c.fill(); c.restore();
    c.restore();
    shards(c, P, s, t, 9);
  },
  // ---------- 残響：墨のような塊、多数の目と触手 ----------
  echo(c, P, s, t, st) {
    const r = seeded(P.seed * 3 + 5);
    // 触手
    for (let i = 0; i < 6; i++) { const a = Math.PI * (0.1 + i * 0.16) + Math.sin(t * 1.2 + i) * 0.1; const bx = Math.cos(a) * s * 0.3 * (i < 3 ? -1 : 1), len = s * (0.3 + r() * 0.2); c.strokeStyle = mix(P.c1, -0.2); c.lineCap = 'round'; c.lineWidth = s * 0.05; c.beginPath(); c.moveTo(bx, s * 0.2); c.quadraticCurveTo(bx * 1.5 + Math.sin(t * 2 + i) * s * 0.06, s * 0.4, bx * 1.9 + Math.sin(t * 1.7 + i) * s * 0.08, s * 0.2 + len); c.stroke(); }
    const pts = []; const n = 14; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; const rr = s * (0.4 + 0.05 * Math.sin(a * 3 + t * 1.8 + P.seed) + (Math.sin(a) < -0.6 ? 0.06 * Math.sin(t * 3 + i) : 0)); pts.push([Math.cos(a) * rr, Math.sin(a) * rr * 0.95]); }
    smooth(c, pts); bodyFill(c, P, -s * 0.45, s * 0.45, st.flash > 0); c.fill(); rim(c, P, s * 0.008);
    c.save(); c.clip(); crackLines(c, P, seeded(P.seed + 9), 0, s * 0.06, s * 0.6, s * 0.6, 5, t, s * 0.01); c.restore();
    // 大きな目と、小さな目たち
    eye(c, P, 0, -s * 0.1, s * 0.12, s * 0.04, 0, t, st.charge);
    [[-0.22, -0.02, 0.05], [0.22, 0, 0.05], [-0.12, 0.14, 0.04], [0.14, 0.15, 0.04], [0, 0.22, 0.035]].forEach(([x, y, w], i) => eye(c, P, s * x, s * y, s * w, s * w * 0.35, (i % 2 ? 0.2 : -0.2), t + i, st.charge));
    // 口
    c.fillStyle = '#05050a'; smooth(c, [[-s * 0.16, s * 0.28], [0, s * 0.33 + Math.sin(t * 3) * s * 0.01], [s * 0.16, s * 0.28], [0, s * 0.37]]); c.fill();
  },
  // ---------- 王：マントの巨影、肋骨、頭上の輪、玉座のような後光 ----------
  king(c, P, s, t, st) {
    // 後光の輪
    c.save(); c.strokeStyle = P.c2; c.shadowColor = P.c2; c.shadowBlur = s * 0.08; c.globalAlpha *= 0.55;
    for (let i = 0; i < 3; i++) { c.lineWidth = s * 0.008; c.beginPath(); c.ellipse(0, -s * 0.05, s * (0.62 + i * 0.1), s * (0.62 + i * 0.1) * 0.35, 0, Math.PI * (0.05 + (t * 0.1 + i) % 1 * 0.1), Math.PI * (1.95 - (t * 0.1 + i) % 1 * 0.1)); c.stroke(); }
    c.restore();
    const sw = Math.sin(t * 1.3 + P.seed) * s * 0.025;
    // マント
    smooth(c, [[0, -s * 0.5], [s * 0.3, -s * 0.38], [s * 0.5, s * 0.02], [s * 0.66 + sw, s * 0.55], [s * 0.3, s * 0.5], [0, s * 0.6], [-s * 0.3, s * 0.5], [-s * 0.66 - sw, s * 0.55], [-s * 0.5, s * 0.02], [-s * 0.3, -s * 0.38]]);
    bodyFill(c, P, -s * 0.5, s * 0.6, st.flash > 0); c.fill(); rim(c, P, s * 0.009);
    c.save(); c.clip(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = s * 0.015; for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(i * s * 0.08, -s * 0.2); c.quadraticCurveTo(i * s * 0.13 + sw, s * 0.2, i * s * 0.2, s * 0.62); c.stroke(); }
    crackLines(c, P, seeded(P.seed + 21), 0, s * 0.2, s * 0.8, s * 0.5, 6, t, s * 0.008); c.restore();
    // 肋骨の光
    c.save(); c.strokeStyle = P.c2; c.shadowColor = P.c2; c.shadowBlur = s * 0.03; c.globalAlpha *= 0.55; c.lineWidth = s * 0.008; for (let i = 0; i < 4; i++) { const y = -s * 0.2 + i * s * 0.07; c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(s * 0.16, y - s * 0.02, s * 0.2, y + s * 0.05); c.moveTo(0, y); c.quadraticCurveTo(-s * 0.16, y - s * 0.02, -s * 0.2, y + s * 0.05); c.stroke(); } c.restore();
    // 頭
    bodyFill(c, P, -s * 0.66, -s * 0.28, st.flash > 0); smooth(c, [[-s * 0.16, -s * 0.3], [-s * 0.18, -s * 0.5], [-s * 0.08, -s * 0.62], [s * 0.08, -s * 0.62], [s * 0.18, -s * 0.5], [s * 0.16, -s * 0.3], [0, -s * 0.26]]); c.fill(); rim(c, P, s * 0.007);
    eye(c, P, -s * 0.065, -s * 0.46, s * 0.055, s * 0.018, -0.25, t, st.charge); eye(c, P, s * 0.065, -s * 0.46, s * 0.055, s * 0.018, 0.25, t, st.charge);
    c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = s * 0.008; c.beginPath(); c.moveTo(-s * 0.07, -s * 0.36); c.lineTo(s * 0.07, -s * 0.36); c.stroke();
    // 角と王冠
    if (P.horns) { [-1, 1].forEach(k => { bodyFill(c, P, -s * 0.9, -s * 0.5, st.flash > 0); smooth(c, [[k * s * 0.1, -s * 0.58], [k * s * 0.3, -s * 0.7], [k * s * 0.42, -s * 0.92], [k * s * 0.24, -s * 0.76], [k * s * 0.06, -s * 0.62]]); c.fill(); rim(c, P, s * 0.005); }); }
    if (P.crown) { c.save(); c.strokeStyle = '#ffe8a0'; c.shadowColor = P.c2; c.shadowBlur = s * 0.06; c.lineWidth = s * 0.014; const y0 = -s * 0.64; c.beginPath(); c.moveTo(-s * 0.14, y0); c.lineTo(-s * 0.16, y0 - s * 0.13); c.lineTo(-s * 0.07, y0 - s * 0.06); c.lineTo(0, y0 - s * 0.17); c.lineTo(s * 0.07, y0 - s * 0.06); c.lineTo(s * 0.16, y0 - s * 0.13); c.lineTo(s * 0.14, y0); c.closePath(); c.stroke(); c.restore(); }
  },
  // ---------- 時計：歯車と、止まった針、文字盤の顔 ----------
  clock(c, P, s, t, st) {
    const R = s * 0.42;
    // 歯車（背面・回転）
    [[-0.34, 0.26, 0.2, 1], [0.34, 0.28, 0.17, -1], [0, -0.5, 0.15, 1]].forEach(([gx, gy, gr, dir]) => { c.save(); c.translate(s * gx, s * gy); c.rotate(t * 0.3 * dir); c.fillStyle = mix(P.c1, 0.05); c.strokeStyle = P.c2; c.lineWidth = s * 0.006; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r1 = s * gr * (i % 2 ? 0.82 : 1); c.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); } c.closePath(); c.fill(); c.stroke(); ell(c, 0, 0, s * gr * 0.35, s * gr * 0.35); c.fillStyle = '#05050a'; c.fill(); c.restore(); });
    // 文字盤
    const g = c.createRadialGradient(-R * 0.3, -R * 0.4, R * 0.1, 0, 0, R); g.addColorStop(0, mix(P.c1, 0.35)); g.addColorStop(1, mix(P.c1, -0.6)); c.fillStyle = st.flash > 0 ? '#fff' : g; ell(c, 0, 0, R, R); c.fill();
    c.strokeStyle = P.c2; c.lineWidth = s * 0.016; c.shadowColor = P.c2; c.shadowBlur = s * 0.05; ell(c, 0, 0, R, R); c.stroke(); c.shadowBlur = 0; c.lineWidth = s * 0.006; ell(c, 0, 0, R * 0.9, R * 0.9); c.stroke();
    // 目盛りとローマ数字
    c.fillStyle = P.c2; c.font = `700 ${s * 0.055}px "Cinzel", serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { const a = i / 12 * Math.PI * 2 - Math.PI / 2; c.globalAlpha *= 0.85; c.fillText(n, Math.cos(a) * R * 0.76, Math.sin(a) * R * 0.76); c.globalAlpha = st.alpha == null ? 1 : st.alpha; });
    // 針（止まっている。ときどき痙攣する）
    const tw = Math.sin(t * 9) * (Math.sin(t * 0.7) > 0.96 ? 0.12 : 0.01);
    c.strokeStyle = '#fff'; c.lineCap = 'round'; c.shadowColor = P.c2; c.shadowBlur = s * 0.04; c.lineWidth = s * 0.02; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(-0.9 + tw) * R * 0.5, Math.sin(-0.9 + tw) * R * 0.5); c.stroke(); c.lineWidth = s * 0.012; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(0.5 + tw) * R * 0.72, Math.sin(0.5 + tw) * R * 0.72); c.stroke(); c.shadowBlur = 0;
    // 顔（針の下に目と口の影）
    eye(c, P, -R * 0.3, -R * 0.16, s * 0.06, s * 0.022, -0.2, t, st.charge); eye(c, P, R * 0.3, -R * 0.16, s * 0.06, s * 0.022, 0.2, t, st.charge);
    ell(c, 0, 0, s * 0.02, s * 0.02); c.fillStyle = '#fff'; c.fill();
    if (P.crown) { c.save(); c.strokeStyle = '#ffe8a0'; c.shadowColor = P.c2; c.shadowBlur = s * 0.05; c.lineWidth = s * 0.012; const y0 = -R * 1.0; c.beginPath(); c.moveTo(-s * 0.14, y0); c.lineTo(-s * 0.16, y0 - s * 0.12); c.lineTo(-s * 0.06, y0 - s * 0.05); c.lineTo(0, y0 - s * 0.16); c.lineTo(s * 0.06, y0 - s * 0.05); c.lineTo(s * 0.16, y0 - s * 0.12); c.lineTo(s * 0.14, y0); c.closePath(); c.stroke(); c.restore(); }
  },
  // ---------- 拡声器の塔：積み重なったスピーカーと電線 ----------
  tower(c, P, s, t, st) {
    const lv = [[0.0, 0.46, 0.2], [0.2, 0.36, 0.18], [-0.1, 0.28, 0.16], [0.12, 0.2, 0.15]];
    // 電線
    c.save(); c.strokeStyle = P.c2; c.globalAlpha *= 0.5; c.lineWidth = s * 0.006; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-s * 0.3 + i * s * 0.2, s * 0.48); c.bezierCurveTo(-s * 0.5 + i * s * 0.3, s * 0.2 + Math.sin(t + i) * s * 0.04, s * 0.5 - i * s * 0.2, s * 0.3, s * 0.5 - i * s * 0.3, s * 0.48); c.stroke(); } c.restore();
    // スピーカーの箱を積む
    const boxes = [[-s * 0.3, s * 0.18, s * 0.6, s * 0.3], [-s * 0.24, -s * 0.12, s * 0.48, s * 0.28], [-s * 0.18, -s * 0.38, s * 0.36, s * 0.24], [-s * 0.1, -s * 0.58, s * 0.2, s * 0.18]];
    boxes.forEach(([x, y, w, h], i) => {
      bodyFill(c, P, y, y + h, st.flash > 0); c.beginPath(); c.roundRect(x, y, w, h, s * 0.02); c.fill(); c.strokeStyle = P.c2; c.globalAlpha *= 0.6; c.lineWidth = s * 0.006; c.stroke(); c.globalAlpha = st.alpha == null ? 1 : st.alpha;
      const cones = i === 3 ? 1 : 2; for (let k = 0; k < cones; k++) { const cx = x + w * (cones === 1 ? 0.5 : (0.28 + k * 0.44)), cy = y + h / 2, r = Math.min(h * 0.4, w * 0.2); const pulse = 1 + Math.max(0, Math.sin(t * 6 + i + k)) * 0.12; const g = c.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * pulse); g.addColorStop(0, '#fff'); g.addColorStop(0.3, P.c2); g.addColorStop(1, mix(P.c1, -0.7)); c.fillStyle = g; ell(c, cx, cy, r * pulse, r * pulse); c.fill(); c.strokeStyle = '#05050a'; c.lineWidth = s * 0.006; for (let q = 1; q <= 2; q++) { ell(c, cx, cy, r * pulse * q / 3, r * pulse * q / 3); c.stroke(); } }
    });
    // 音波のリング
    c.save(); c.strokeStyle = P.c2; c.lineWidth = s * 0.006; for (let i = 0; i < 3; i++) { const p = (t * 0.7 + i / 3) % 1; c.globalAlpha = (st.alpha == null ? 1 : st.alpha) * (1 - p) * 0.5; ell(c, 0, -s * 0.2, s * (0.4 + p * 0.5), s * (0.2 + p * 0.3)); c.stroke(); } c.restore();
    c.globalAlpha = st.alpha == null ? 1 : st.alpha;
    eye(c, P, -s * 0.03, -s * 0.5, s * 0.035, s * 0.012, -0.2, t, st.charge);
  },
  // ---------- 仮面：中身のない白い仮面と、浮かぶ衣 ----------
  mask(c, P, s, t, st) {
    const sw = Math.sin(t * 1.5 + P.seed) * s * 0.03;
    // 衣（仮面の下に垂れる）
    smooth(c, [[-s * 0.22, s * 0.0], [-s * 0.4 - sw, s * 0.3], [-s * 0.3, s * 0.58], [-s * 0.1, s * 0.46], [0, s * 0.62], [s * 0.1, s * 0.46], [s * 0.3, s * 0.58], [s * 0.4 + sw, s * 0.3], [s * 0.22, s * 0.0]]);
    bodyFill(c, P, 0, s * 0.6, st.flash > 0); c.fill(); rim(c, P, s * 0.006);
    // 仮面
    const g = c.createLinearGradient(-s * 0.3, -s * 0.5, s * 0.3, s * 0.1); g.addColorStop(0, '#f6f3ee'); g.addColorStop(0.6, mix(P.c2, 0.6)); g.addColorStop(1, mix(P.c1, 0.4));
    smooth(c, [[0, -s * 0.62], [s * 0.24, -s * 0.52], [s * 0.3, -s * 0.2], [s * 0.2, s * 0.06], [0, s * 0.14], [-s * 0.2, s * 0.06], [-s * 0.3, -s * 0.2], [-s * 0.24, -s * 0.52]]);
    c.fillStyle = st.flash > 0 ? '#fff' : g; c.fill(); rim(c, P, s * 0.008);
    // 空洞の目と口
    c.fillStyle = '#05050a'; [-1, 1].forEach(k => { smooth(c, [[k * s * 0.05, -s * 0.34], [k * s * 0.2, -s * 0.38], [k * s * 0.18, -s * 0.22], [k * s * 0.06, -s * 0.24]]); c.fill(); });
    smooth(c, [[-s * 0.08, -s * 0.06], [0, -s * 0.1], [s * 0.08, -s * 0.06], [0, s * 0.04]]); c.fill();
    [-1, 1].forEach(k => { c.save(); c.shadowColor = st.charge ? '#ff2d4a' : P.c2; c.shadowBlur = s * 0.06; c.fillStyle = st.charge ? '#ff6a78' : P.c2; ell(c, k * s * 0.12, -s * 0.3 + Math.sin(t * 0.8) * s * 0.006, s * 0.022, s * 0.022); c.fill(); c.restore(); });
    // 仮面のひび
    c.save(); c.clip(); crackLines(c, P, seeded(P.seed + 31), 0, -s * 0.2, s * 0.3, s * 0.4, 4, t, s * 0.007); c.restore();
    // 周りの小さな仮面
    for (let i = 0; i < 4; i++) { const a = t * 0.5 + i * 1.57; c.save(); c.translate(Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.14 - s * 0.1); c.globalAlpha *= 0.5; c.fillStyle = '#e8e4de'; smooth(c, [[0, -s * 0.06], [s * 0.04, -s * 0.03], [s * 0.03, s * 0.03], [0, s * 0.05], [-s * 0.03, s * 0.03], [-s * 0.04, -s * 0.03]]); c.fill(); c.restore(); }
  },
  // ---------- 蛇：とぐろを巻いた長い胴と、鎌首をもたげた頭（鱗・腹の模様・牙） ----------
  serpent(c, P, s, t, st) {
    const N = 70, seg = [];
    for (let i = 0; i < N; i++) { const u = i / (N - 1); const a = u * Math.PI * 3.4 + t * 0.6; seg.push([Math.sin(a) * s * (0.34 - u * 0.2) + Math.sin(t * 1.2 + u * 4) * s * 0.01, s * (0.52 - u * 0.78) + Math.cos(a * 0.9) * s * 0.035, s * (0.045 + u * 0.05)]); }
    for (let i = 0; i < N; i++) {
      const [x, y, r] = seg[i]; const g = c.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
      g.addColorStop(0, mix(P.c1, 0.4)); g.addColorStop(0.6, P.c1); g.addColorStop(1, mix(P.c1, -0.7));
      c.fillStyle = st.flash > 0 ? '#fff' : g; ell(c, x, y, r, r); c.fill();
      if (i % 3 === 0) { c.strokeStyle = P.c2; c.globalAlpha *= 0.4; c.lineWidth = s * 0.005; c.beginPath(); c.arc(x, y, r * 0.78, 0.4, 2.7); c.stroke(); c.globalAlpha = st.alpha == null ? 1 : st.alpha; }
    }
    const [hx, hy] = seg[N - 1]; const hr = s * 0.1; c.save(); c.translate(hx, hy - s * 0.02);
    // 頭（フード状に広がる）
    bodyFill(c, P, -s * 0.18, s * 0.12, st.flash > 0); smooth(c, [[-s * 0.2, s * 0.02], [-s * 0.14, -s * 0.12], [0, -s * 0.18], [s * 0.14, -s * 0.12], [s * 0.2, s * 0.02], [s * 0.08, s * 0.14], [-s * 0.08, s * 0.14]]); c.fill(); rim(c, P, s * 0.006);
    c.fillStyle = mix(P.c1, 0.1); path(c, [[-s * 0.2, s * 0.02], [-s * 0.34, -s * 0.04], [-s * 0.2, -s * 0.1]]); c.fill(); path(c, [[s * 0.2, s * 0.02], [s * 0.34, -s * 0.04], [s * 0.2, -s * 0.1]]); c.fill();
    eye(c, P, -s * 0.07, -s * 0.04, s * 0.045, s * 0.016, -0.3, t, st.charge); eye(c, P, s * 0.07, -s * 0.04, s * 0.045, s * 0.016, 0.3, t, st.charge);
    c.fillStyle = '#f4f0e8'; [-1, 1].forEach(k => path(c, [[k * s * 0.04, s * 0.08], [k * s * 0.07, s * 0.08], [k * s * 0.055, s * 0.16]]), c.fill());
    c.strokeStyle = P.c2; c.lineWidth = s * 0.007; c.beginPath(); c.moveTo(0, s * 0.12); c.quadraticCurveTo(s * 0.01, s * 0.2, 0, s * 0.23); c.lineTo(-s * 0.025, s * 0.27); c.moveTo(0, s * 0.23); c.lineTo(s * 0.025, s * 0.27); c.stroke();
    c.restore();
  },
  // ---------- 石の巨人：ごつごつした体、大きな拳、胸の核 ----------
  golem(c, P, s, t, st) {
    const br = Math.sin(t * 1.4 + P.seed) * s * 0.01;
    // 脚
    [-1, 1].forEach(k => { bodyFill(c, P, s * 0.1, s * 0.55, st.flash > 0); path(c, [[k * s * 0.05, s * 0.1], [k * s * 0.26, s * 0.1], [k * s * 0.3, s * 0.54], [k * s * 0.08, s * 0.54]]); c.fill(); rim(c, P, s * 0.006); });
    // 胴
    bodyFill(c, P, -s * 0.4, s * 0.2, st.flash > 0); smooth(c, [[-s * 0.34, -s * 0.34 + br], [0, -s * 0.44 + br], [s * 0.34, -s * 0.34 + br], [s * 0.4, s * 0.0], [s * 0.26, s * 0.2], [-s * 0.26, s * 0.2], [-s * 0.4, s * 0.0]]); c.fill(); rim(c, P, s * 0.009);
    // 岩の割れ目
    c.save(); c.clip(); crackLines(c, P, seeded(P.seed + 41), 0, -s * 0.1, s * 0.7, s * 0.5, 7, t, s * 0.009); c.restore();
    // 胸の核
    const cg = c.createRadialGradient(0, -s * 0.1, s * 0.01, 0, -s * 0.1, s * 0.12 * (1 + Math.sin(t * 2) * 0.1)); cg.addColorStop(0, '#fff'); cg.addColorStop(0.4, P.c2); cg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = cg; ell(c, 0, -s * 0.1, s * 0.14, s * 0.14); c.fill();
    // 腕と拳
    [-1, 1].forEach(k => { const sw = Math.sin(t * 1.6 + k) * s * 0.02; bodyFill(c, P, -s * 0.3, s * 0.3, st.flash > 0); smooth(c, [[k * s * 0.34, -s * 0.3], [k * s * 0.52, -s * 0.16], [k * s * 0.56, s * 0.1 + sw], [k * s * 0.44, s * 0.3 + sw], [k * s * 0.3, s * 0.22 + sw], [k * s * 0.36, -s * 0.05]]); c.fill(); rim(c, P, s * 0.006); });
    // 頭
    bodyFill(c, P, -s * 0.62, -s * 0.36, st.flash > 0); path(c, [[-s * 0.14, -s * 0.38 + br], [-s * 0.16, -s * 0.54 + br], [s * 0.0, -s * 0.62 + br], [s * 0.16, -s * 0.54 + br], [s * 0.14, -s * 0.38 + br]]); c.fill(); rim(c, P, s * 0.006);
    eye(c, P, -s * 0.06, -s * 0.5 + br, s * 0.04, s * 0.012, -0.1, t, st.charge); eye(c, P, s * 0.06, -s * 0.5 + br, s * 0.04, s * 0.012, 0.1, t, st.charge);
    if (P.horns) [-1, 1].forEach(k => { c.fillStyle = mix(P.c1, 0.1); path(c, [[k * s * 0.1, -s * 0.56], [k * s * 0.22, -s * 0.74], [k * s * 0.12, -s * 0.5]]); c.fill(); });
  },
};

export function drawMonster(c, spec, x, y, s, t, st = {}) {
  const shape = SHAPES[ALIAS[spec.shape] || spec.shape] ? (ALIAS[spec.shape] || spec.shape) : 'echo';
  const P = { ...spec, seed: spec.seed || 1 };
  c.save(); c.translate(x, y);
  if (st.hurt > 0) c.translate(Math.sin(t * 90) * 7 * st.hurt, 0);
  c.globalAlpha = st.alpha == null ? 1 : st.alpha;
  // 足もとの影とオーラ
  c.fillStyle = 'rgba(0,0,0,.45)'; ell(c, 0, s * 0.58, s * 0.46, s * 0.06); c.fill();
  const ag = c.createRadialGradient(0, 0, s * 0.1, 0, 0, s * 0.95); ag.addColorStop(0, P.c2 + '44'); ag.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = ag; ell(c, 0, 0, s * 1.0, s * 0.9); c.fill();
  wisps(c, P, s, t, st);
  SHAPES[shape](c, P, s, t, st);
  c.globalAlpha = st.alpha == null ? 1 : st.alpha;
  if (shape !== 'monolith') shards(c, P, s, t, 5);
  orbit(c, P, s, t, st);
  c.restore();
}
