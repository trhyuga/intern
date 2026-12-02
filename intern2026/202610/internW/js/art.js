// ============================================================
//  絵（すべて Canvas でその場で描く。画像ファイルは使わない）
//  ・人物：2.5頭身のデフォルメ。表情は normal / happy / surprised / sad / angry / smug / think
//    描いた絵は大きさ・表情ごとに別の canvas にしまって使い回す（上限つき）
//  ・ミュート（敵）：ぷるぷる動くので毎フレーム描く
//  ・背景：場面ごとの止まった絵を一度だけ描いてしまい、上に動くもの（花びら・雪・霧）を重ねる
// ============================================================
import { CHARS } from './data/chars.js?v=11';
import { seeded, hash } from './core.js?v=11';

const cache = new Map();
const CACHE_MAX = 120;
function remember(key, c) { cache.set(key, c); if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value); return c; }
export function purgeArt() { cache.clear(); bgCache.clear(); }

const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (k < 0) { r *= 1 + k; g *= 1 + k; b *= 1 + k; } else { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
};
const ell = (c, x, y, rx, ry, rot = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2); };

// ---------- 人物 ----------
// 約4.5頭身。返すのは canvas（幅 = h*0.56、高さ = h）。足もとが下端
// 表情：normal / happy / surprised / sad / angry / smug / think
// 話していない人物用：暗くした絵（透けさせずに目立たなくする）
export function charSpriteDim(id, expr = 'normal', h = 300, blink = false) {
  const key = id + '|' + expr + '|' + Math.round(h) + '|' + (blink ? 1 : 0) + '|dim';
  if (cache.has(key)) return cache.get(key);
  const src = charSprite(id, expr, h, blink);
  const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height;
  const c = cv.getContext('2d'); c.drawImage(src, 0, 0);
  c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(8,10,26,.42)'; c.fillRect(0, 0, cv.width, cv.height);
  return remember(key, cv);
}
export function charSprite(id, expr = 'normal', h = 300, blink = false) {
  const key = id + '|' + expr + '|' + Math.round(h) + '|' + (blink ? 1 : 0);
  if (cache.has(key)) return cache.get(key);
  const L = (CHARS[id] || CHARS.eddy).look;
  const W = Math.round(h * 0.56), H = Math.round(h);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const u = h / 100, cx = W / 2;
  const hy = 15.5 * u, R = 10 * u;
  c.lineJoin = 'round'; c.lineCap = 'round';
  const F = L.g === 'f';
  const coat = L.coat;          // 先生のロングコートなど
  const jacket = L.outfit;      // 上着の色
  // 影
  c.fillStyle = 'rgba(0,0,0,.28)'; ell(c, cx, 98.6 * u, 13 * u, 1.6 * u); c.fill();
  // 後ろ髪
  c.fillStyle = L.hairDark;
  if (L.style === 'long') { c.beginPath(); c.moveTo(cx - R * 1.05, hy - 2 * u); c.quadraticCurveTo(cx - R * 1.4, hy + 20 * u, cx - R * 0.9, hy + 30 * u); c.lineTo(cx + R * 0.9, hy + 30 * u); c.quadraticCurveTo(cx + R * 1.4, hy + 20 * u, cx + R * 1.05, hy - 2 * u); c.fill(); }
  if (L.style === 'ponytail') { c.beginPath(); c.moveTo(cx + 3 * u, hy - 9 * u); c.quadraticCurveTo(cx + 17 * u, hy - 6 * u, cx + 13 * u, hy + 22 * u); c.quadraticCurveTo(cx + 9 * u, hy + 6 * u, cx + 5 * u, hy - 3 * u); c.fill(); }
  if (L.style === 'bob') { c.beginPath(); c.moveTo(cx - R * 1.12, hy); c.quadraticCurveTo(cx - R * 1.2, hy + 11 * u, cx - R * 0.7, hy + 12 * u); c.lineTo(cx + R * 0.7, hy + 12 * u); c.quadraticCurveTo(cx + R * 1.2, hy + 11 * u, cx + R * 1.12, hy); c.fill(); }
  // 脚
  const legTop = F ? 66 * u : 57 * u;
  c.fillStyle = F ? '#22222e' : (L.pants || '#2a2d3c');
  if (!F) { c.beginPath(); c.moveTo(cx - 8.5 * u, 56 * u); c.lineTo(cx - 7.5 * u, 95 * u); c.lineTo(cx - 2.2 * u, 95 * u); c.lineTo(cx - 0.6 * u, 62 * u); c.lineTo(cx + 0.6 * u, 62 * u); c.lineTo(cx + 2.2 * u, 95 * u); c.lineTo(cx + 7.5 * u, 95 * u); c.lineTo(cx + 8.5 * u, 56 * u); c.fill(); }
  else { c.fillRect(cx - 6 * u, legTop, 4.2 * u, 95 * u - legTop); c.fillRect(cx + 1.8 * u, legTop, 4.2 * u, 95 * u - legTop); }
  // 靴
  c.fillStyle = '#121218'; ell(c, cx - 5 * u, 96.2 * u, 4.4 * u, 1.9 * u); c.fill(); ell(c, cx + 5 * u, 96.2 * u, 4.4 * u, 1.9 * u); c.fill();
  // スカート
  if (F && !coat) { c.fillStyle = L.skirt || '#2c2f45'; c.beginPath(); c.moveTo(cx - 9 * u, 52 * u); c.lineTo(cx - 12 * u, 68 * u); c.lineTo(cx + 12 * u, 68 * u); c.lineTo(cx + 9 * u, 52 * u); c.fill(); c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 0.5 * u; for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(cx + i * 2.4 * u, 53 * u); c.lineTo(cx + i * 3.4 * u, 68 * u); c.stroke(); } }
  // ロングコート（後ろ）
  if (coat) { c.fillStyle = shade(coat, -0.2); c.beginPath(); c.moveTo(cx - 11 * u, 32 * u); c.lineTo(cx - 14 * u, 82 * u); c.lineTo(cx + 14 * u, 82 * u); c.lineTo(cx + 11 * u, 32 * u); c.fill(); }
  // 胴
  const g = c.createLinearGradient(cx - 12 * u, 0, cx + 12 * u, 0); g.addColorStop(0, shade(jacket, -0.25)); g.addColorStop(0.45, shade(jacket, 0.08)); g.addColorStop(1, shade(jacket, -0.35));
  c.fillStyle = g;
  c.beginPath(); c.moveTo(cx - 11.5 * u, 30 * u); c.quadraticCurveTo(cx - 13 * u, 31 * u, cx - 12.5 * u, 36 * u); c.lineTo(cx - 10 * u, coat ? 80 * u : 58 * u); c.lineTo(cx + 10 * u, coat ? 80 * u : 58 * u); c.lineTo(cx + 12.5 * u, 36 * u); c.quadraticCurveTo(cx + 13 * u, 31 * u, cx + 11.5 * u, 30 * u); c.closePath(); c.fill();
  // シャツ・ネクタイ・アクセントのライン
  if (L.shirt !== false) {
    c.fillStyle = L.inner || '#e9ecf4'; c.beginPath(); c.moveTo(cx - 4.5 * u, 29 * u); c.lineTo(cx, 42 * u); c.lineTo(cx + 4.5 * u, 29 * u); c.fill();
    c.fillStyle = L.accent; if (F && !coat) { ell(c, cx, 32.5 * u, 3 * u, 1.6 * u); c.fill(); c.beginPath(); c.moveTo(cx - 0.8 * u, 33 * u); c.lineTo(cx - 2.6 * u, 38 * u); c.lineTo(cx, 36 * u); c.lineTo(cx + 2.6 * u, 38 * u); c.lineTo(cx + 0.8 * u, 33 * u); c.fill(); }
    else if (!coat) { c.beginPath(); c.moveTo(cx - 1.2 * u, 31 * u); c.lineTo(cx + 1.2 * u, 31 * u); c.lineTo(cx + 1.8 * u, 41 * u); c.lineTo(cx, 43 * u); c.lineTo(cx - 1.8 * u, 41 * u); c.fill(); }
  }
  // 上着の縁取り（アクセント色）
  c.strokeStyle = L.accent; c.lineWidth = 0.7 * u; c.globalAlpha = 0.9;
  c.beginPath(); c.moveTo(cx - 4.5 * u, 29.5 * u); c.lineTo(cx - 1 * u, 44 * u); c.lineTo(cx - 1 * u, coat ? 80 * u : 58 * u); c.stroke();
  c.beginPath(); c.moveTo(cx + 4.5 * u, 29.5 * u); c.lineTo(cx + 1 * u, 44 * u); c.stroke();
  c.globalAlpha = 1;
  if (coat) { c.fillStyle = L.accent; c.beginPath(); c.moveTo(cx - 6 * u, 28 * u); c.quadraticCurveTo(cx, 33 * u, cx + 6 * u, 28 * u); c.lineTo(cx + 5 * u, 31 * u); c.quadraticCurveTo(cx, 36 * u, cx - 5 * u, 31 * u); c.fill(); c.fillRect(cx + 2 * u, 31 * u, 2.6 * u, 12 * u); }
  if (L.extra === 'maple') mapleLeaf(c, cx - 7 * u, 38 * u, 1.8 * u, '#ff3b30');
  // 腕
  [-1, 1].forEach(s => {
    const ag = c.createLinearGradient(0, 30 * u, 0, 56 * u); ag.addColorStop(0, shade(coat || jacket, 0)); ag.addColorStop(1, shade(coat || jacket, -0.3));
    c.fillStyle = ag; c.beginPath(); c.moveTo(cx + s * 10 * u, 30.5 * u); c.quadraticCurveTo(cx + s * 15 * u, 33 * u, cx + s * 14.5 * u, 54 * u); c.lineTo(cx + s * 11 * u, 54.5 * u); c.quadraticCurveTo(cx + s * 11 * u, 40 * u, cx + s * 9 * u, 36 * u); c.fill();
    c.fillStyle = L.skin; ell(c, cx + s * 12.8 * u, 56 * u, 1.9 * u, 2.4 * u); c.fill();
  });
  // 首
  c.fillStyle = shade(L.skin, -0.12); c.fillRect(cx - 2.3 * u, 23 * u, 4.6 * u, 7 * u);
  if (L.extra === 'headphones') { c.strokeStyle = '#2d2f3e'; c.lineWidth = 1.4 * u; c.beginPath(); c.arc(cx, 28.5 * u, 6 * u, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); c.fillStyle = '#1a1c28'; ell(c, cx - 6 * u, 30 * u, 2.3 * u, 2.7 * u); c.fill(); ell(c, cx + 6 * u, 30 * u, 2.3 * u, 2.7 * u); c.fill(); c.fillStyle = L.accent; ell(c, cx - 6 * u, 30 * u, 1 * u, 1.2 * u); c.fill(); ell(c, cx + 6 * u, 30 * u, 1 * u, 1.2 * u); c.fill(); }
  // 頭（あごの細い輪郭）
  const hg = c.createLinearGradient(cx - R, 0, cx + R, 0); hg.addColorStop(0, shade(L.skin, -0.04)); hg.addColorStop(0.5, shade(L.skin, 0.06)); hg.addColorStop(1, shade(L.skin, -0.12));
  c.fillStyle = hg;
  c.beginPath(); c.moveTo(cx - R, hy - 1 * u);
  c.quadraticCurveTo(cx - R * 0.98, hy + 6.5 * u, cx - 3 * u, hy + 10 * u); c.quadraticCurveTo(cx, hy + 11.3 * u, cx + 3 * u, hy + 10 * u); c.quadraticCurveTo(cx + R * 0.98, hy + 6.5 * u, cx + R, hy - 1 * u);
  c.arc(cx, hy - 1 * u, R, 0, Math.PI, true); c.fill();
  c.fillStyle = L.skin; ell(c, cx - R + 0.2 * u, hy + 1.5 * u, 1.4 * u, 2.4 * u); c.fill(); ell(c, cx + R - 0.2 * u, hy + 1.5 * u, 1.4 * u, 2.4 * u); c.fill();
  face2(c, cx, hy, u, L, expr, blink);
  hair2(c, cx, hy, R, u, L);
  if (L.extra === 'glasses') { c.strokeStyle = '#1e1e28'; c.lineWidth = 0.6 * u; c.strokeRect(cx - 8 * u, hy + 0.2 * u, 6.2 * u, 3.6 * u); c.strokeRect(cx + 1.8 * u, hy + 0.2 * u, 6.2 * u, 3.6 * u); c.beginPath(); c.moveTo(cx - 1.8 * u, hy + 1 * u); c.lineTo(cx + 1.8 * u, hy + 1 * u); c.stroke(); }
  if (L.extra === 'hairpin') { c.fillStyle = L.accent; c.save(); c.translate(cx + 6 * u, hy - 7 * u); c.rotate(-0.6); c.fillRect(-2.6 * u, -0.5 * u, 5.2 * u, 1 * u); c.fillRect(-2.6 * u, 0.9 * u, 5.2 * u, 1 * u); c.restore(); }
  if (L.extra === 'sunglasses') { c.fillStyle = '#15161c'; c.save(); c.translate(cx, hy - 8.5 * u); c.rotate(-0.05); c.fillRect(-7.5 * u, -1.6 * u, 6.4 * u, 3 * u); c.fillRect(1.1 * u, -1.6 * u, 6.4 * u, 3 * u); c.fillRect(-1.2 * u, -1.2 * u, 2.4 * u, 0.8 * u); c.restore(); }
  if (L.extra === 'beard') { c.fillStyle = shade(L.hair, 0.05); c.beginPath(); c.moveTo(cx - 7 * u, hy + 5 * u); c.quadraticCurveTo(cx, hy + 13 * u, cx + 7 * u, hy + 5 * u); c.quadraticCurveTo(cx, hy + 9.5 * u, cx - 7 * u, hy + 5 * u); c.fill(); }
  // 輪郭のふち光（夜の場面でも浮き立つように）
  c.globalCompositeOperation = 'source-atop';
  const rim = c.createLinearGradient(0, 0, W, 0); rim.addColorStop(0, 'rgba(120,200,255,.0)'); rim.addColorStop(0.88, 'rgba(120,200,255,0)'); rim.addColorStop(1, 'rgba(140,210,255,.28)');
  c.fillStyle = rim; c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'source-over';
  return remember(key, cv);
}

function face2(c, cx, y, u, L, expr, blink) {
  const ey = y + 1.8 * u, ex = 4.2 * u;
  // まゆ
  c.strokeStyle = L.hairDark; c.lineWidth = 0.85 * u;
  const b = { normal: [0, 0.06], happy: [-0.3, 0], surprised: [-1.2, 0], sad: [0.2, -0.28], angry: [0.6, 0.38], smug: [-0.2, 0.12], think: [-0.4, -0.12] }[expr] || [0, 0.06];
  [-1, 1].forEach(s => { c.save(); c.translate(cx + s * ex, ey - 3.6 * u + b[0] * u); c.rotate(s * b[1]); c.beginPath(); c.moveTo(-2.2 * u * s, 0.3 * u); c.quadraticCurveTo(0, -0.6 * u, 2.4 * u * s, 0); c.stroke(); c.restore(); });
  // 目（切れ長）
  [-1, 1].forEach(s => {
    const x = cx + s * ex;
    if (blink) { c.strokeStyle = '#1a1416'; c.lineWidth = 0.8 * u; c.beginPath(); c.moveTo(x - 2.3 * u, ey); c.quadraticCurveTo(x, ey + 0.8 * u, x + 2.3 * u, ey); c.stroke(); return; }
    const open = { surprised: 1.22, smug: 0.78, angry: 0.82, happy: 0.8, sad: 0.9 }[expr] || 1;
    const rh = 2.15 * u * open, rw = 2.5 * u;
    c.save(); c.beginPath(); c.moveTo(x - rw, ey + 0.2 * u); c.quadraticCurveTo(x - 0.4 * u * s, ey - rh * 1.3, x + rw, ey - 0.2 * u); c.quadraticCurveTo(x, ey + rh, x - rw, ey + 0.2 * u); c.closePath();
    c.fillStyle = '#f6f6fa'; c.fill(); c.clip();
    const lk = expr === 'think' ? -0.9 * u : 0;
    const ig = c.createLinearGradient(0, ey - rh, 0, ey + rh); ig.addColorStop(0, shade(L.eye, -0.5)); ig.addColorStop(1, shade(L.eye, 0.25));
    c.fillStyle = ig; ell(c, x + lk, ey + 0.1 * u, 1.6 * u, 2.1 * u); c.fill();
    c.fillStyle = '#0c0a0e'; ell(c, x + lk, ey + 0.2 * u, 0.6 * u, 0.9 * u); c.fill();
    c.fillStyle = 'rgba(255,255,255,.9)'; ell(c, x + lk - 0.5 * u, ey - 0.6 * u, 0.45 * u, 0.45 * u); c.fill();
    c.restore();
    c.strokeStyle = '#141016'; c.lineWidth = 0.95 * u; c.beginPath(); c.moveTo(x - rw - 0.3 * u * s, ey + 0.4 * u); c.quadraticCurveTo(x - 0.4 * u * s, ey - rh * 1.35, x + rw + 0.4 * u * s, ey - 0.3 * u); c.stroke();
    if (F_lash(L)) { c.lineWidth = 0.5 * u; c.beginPath(); c.moveTo(x + s * rw, ey - 0.3 * u); c.lineTo(x + s * (rw + 0.9 * u), ey - 0.9 * u); c.stroke(); }
  });
  // 鼻
  c.strokeStyle = shade(L.skin, -0.3); c.lineWidth = 0.45 * u; c.beginPath(); c.moveTo(cx + 0.3 * u, y + 3.5 * u); c.lineTo(cx - 0.4 * u, y + 5.4 * u); c.lineTo(cx + 0.4 * u, y + 5.6 * u); c.stroke();
  // 口
  const my = y + 7.6 * u; c.strokeStyle = '#6a2a30'; c.lineWidth = 0.6 * u; c.beginPath();
  switch (expr) {
    case 'happy': c.moveTo(cx - 2 * u, my - 0.3 * u); c.quadraticCurveTo(cx, my + 1.4 * u, cx + 2 * u, my - 0.3 * u); c.stroke(); break;
    case 'surprised': c.fillStyle = '#5a2228'; ell(c, cx, my + 0.3 * u, 0.9 * u, 1.2 * u); c.fill(); break;
    case 'sad': c.moveTo(cx - 1.5 * u, my + 0.6 * u); c.quadraticCurveTo(cx, my - 0.3 * u, cx + 1.5 * u, my + 0.6 * u); c.stroke(); break;
    case 'angry': c.moveTo(cx - 1.8 * u, my + 0.4 * u); c.lineTo(cx + 1.8 * u, my + 0.1 * u); c.stroke(); break;
    case 'smug': c.moveTo(cx - 1.6 * u, my + 0.2 * u); c.quadraticCurveTo(cx + 0.6 * u, my + 0.8 * u, cx + 2.2 * u, my - 0.7 * u); c.stroke(); break;
    default: c.moveTo(cx - 1.5 * u, my); c.quadraticCurveTo(cx, my + 0.5 * u, cx + 1.5 * u, my - 0.1 * u); c.stroke();
  }
}
const F_lash = L => L.g === 'f';

function hair2(c, cx, y, R, u, L) {
  const g = c.createLinearGradient(0, y - R - 3 * u, 0, y + 4 * u); g.addColorStop(0, shade(L.hair, 0.18)); g.addColorStop(1, shade(L.hair, -0.15));
  c.fillStyle = g;
  c.beginPath(); c.arc(cx, y - 1.5 * u, R + 1.2 * u, Math.PI * 1.0, Math.PI * 2.0); c.closePath(); c.fill();
  const P = (pts) => { c.beginPath(); pts.forEach(([a, b], i) => i ? c.lineTo(cx + a * u, y + b * u) : c.moveTo(cx + a * u, y + b * u)); c.closePath(); c.fill(); };
  switch (L.style) {
    case 'spiky': // 逆立った短髪
      P([[-11.2, 2], [-12.5, -6], [-10, -10], [-12, -15], [-6, -12.5], [-5, -17.5], [-1, -12.8], [2.5, -18.5], [4.5, -12.5], [9.5, -16], [8.8, -10], [13, -8], [11.2, 1], [9, -4], [6.5, -1.5], [5, -6], [2, -2.5], [-1, -6.5], [-3.5, -2], [-6.5, -6], [-9, -2]]); break;
    case 'messy': // 目にかかる前髪
      P([[-11, 4], [-11.8, -8], [-6, -13], [2, -13.5], [9, -11], [11.8, -5], [11, 4], [9, -3], [8.5, 1.5], [6, -2.5], [4, 2.5], [2.5, -3.5], [-0.5, 2], [-2.5, -4], [-5, 1.8], [-7, -4], [-9, 2]]);
      c.strokeStyle = L.hair; c.lineWidth = 1 * u; c.beginPath(); c.moveTo(cx + 1 * u, y - 12.5 * u); c.quadraticCurveTo(cx + 5 * u, y - 18 * u, cx + 8 * u, y - 15.5 * u); c.stroke(); break;
    case 'long': // 長い黒髪、片側に流した前髪
      P([[-10.6, 18], [-11.6, -4], [-8, -11.5], [0, -13], [8, -11.5], [11.6, -4], [10.6, 18], [9, 18], [9.4, -3], [4, -7], [-3, -4], [-7, 0], [-9, 6], [-9.2, 18]]); break;
    case 'ponytail':
      P([[-10.8, 3], [-11.4, -7], [-6, -12.5], [2, -13.2], [8.5, -11], [11.4, -6], [10.8, 3], [9.2, -2], [6, -6], [3, -3.5], [0, -6.8], [-3.5, -3], [-6.5, -6.5], [-9, -1]]);
      c.fillStyle = L.accent; c.fillRect(cx + 4.5 * u, y - 10 * u, 2.4 * u, 1.6 * u); break;
    case 'bob':
      P([[-11.6, 10], [-12, -6], [-6.5, -12.5], [2, -13.4], [9, -11.5], [12, -6], [11.6, 10], [10, 10.5], [9.6, -2], [7.5, -6], [4, -3.5], [1, -7], [-2.5, -3.2], [-6, -7], [-9, -2.5], [-9.8, 10.5]]); break;
    default: // short
      P([[-10.8, 1], [-11.2, -7], [-6, -12.8], [2, -13.2], [9, -11], [11.2, -6], [10.8, 1], [9, -4.5], [5, -7.5], [1, -5], [-3, -8], [-7, -5], [-9.2, -1.5]]);
  }
  c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 0.8 * u; c.beginPath(); c.arc(cx - 1 * u, y - 2 * u, R - 1.5 * u, Math.PI * 1.15, Math.PI * 1.45); c.stroke();
}
function star(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.fill(); }
function mapleLeaf(c, x, y, r, col) {
  c.fillStyle = col; c.beginPath();
  const pts = [[0, -1], [0.25, -0.55], [0.55, -0.7], [0.45, -0.25], [0.95, -0.35], [0.7, 0.05], [0.85, 0.25], [0.3, 0.2], [0.12, 0.55], [0.06, 0.95], [-0.06, 0.95], [-0.12, 0.55], [-0.3, 0.2], [-0.85, 0.25], [-0.7, 0.05], [-0.95, -0.35], [-0.45, -0.25], [-0.55, -0.7], [-0.25, -0.55]];
  pts.forEach(([a, b], i) => i ? c.lineTo(x + a * r, y + b * r) : c.moveTo(x + a * r, y + b * r)); c.closePath(); c.fill();
}
export { star, mapleLeaf };
// 顔の位置（UI の丸い顔写真に使う）：スプライトの高さに対する割合
export const FACE_Y = 0.155;

// ---------- ミュート（敵） ----------
// 黒い実体に、ひび割れのような光と、切れ長に光る目。まわりに文字の破片が漂う
// spec: { shape, c1(体), c2(光), glyph, size, crown, horns }
export function drawMonster(c, spec, x, y, s, t, st = {}) {
  const sd = spec.seed || 0;
  c.save(); c.translate(x, y);
  if (st.hurt > 0) c.translate(Math.sin(t * 90) * 7 * st.hurt, 0);
  c.globalAlpha = st.alpha == null ? 1 : st.alpha;
  const glow = spec.c2;
  // 足もとの影と、立ちのぼる光
  c.fillStyle = 'rgba(0,0,0,.45)'; ell(c, 0, s * 0.55, s * 0.45, s * 0.07); c.fill();
  const ag = c.createRadialGradient(0, 0, s * 0.1, 0, 0, s * 0.95); ag.addColorStop(0, glow + '44'); ag.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = ag; ell(c, 0, 0, s, s * 0.9); c.fill();
  for (let i = 0; i < 14; i++) { const p = (t * 0.35 + i / 14 + sd * 0.1) % 1; const px = Math.sin(i * 7.3 + sd) * s * 0.55, py = s * 0.5 - p * s * 1.3; c.fillStyle = glow; c.globalAlpha = (st.alpha == null ? 1 : st.alpha) * (1 - p) * 0.7; c.fillRect(px, py, s * 0.012, s * 0.04); }
  c.globalAlpha = st.alpha == null ? 1 : st.alpha;
  // 体
  const body = new Path2D();
  const wv = k => Math.sin(t * 2.2 + k + sd) * s * 0.02;
  switch (spec.shape) {
    case 'ghost': { // フードをかぶった影
      body.moveTo(0, -s * 0.6); body.quadraticCurveTo(s * 0.42, -s * 0.55, s * 0.38, -s * 0.05); body.lineTo(s * 0.5 + wv(1), s * 0.5);
      for (let i = 0; i < 6; i++) { const x0 = s * 0.5 - (i + 1) * s * 1 / 6; body.lineTo(x0 + s * 0.08, s * (0.32 + 0.06 * Math.sin(t * 4 + i))); body.lineTo(x0, s * 0.52); }
      body.lineTo(-s * 0.38, -s * 0.05); body.quadraticCurveTo(-s * 0.42, -s * 0.55, 0, -s * 0.6); break;
    }
    case 'cube': { // 浮かぶ黒い石碑
      const f = Math.sin(t * 1.5 + sd) * s * 0.03; body.moveTo(0, -s * 0.62 + f); body.lineTo(s * 0.34, -s * 0.2 + f); body.lineTo(s * 0.28, s * 0.42 + f); body.lineTo(0, s * 0.55 + f); body.lineTo(-s * 0.28, s * 0.42 + f); body.lineTo(-s * 0.34, -s * 0.2 + f); body.closePath(); break;
    }
    case 'bat': { // 翼の影
      const f = Math.sin(t * 7 + sd) * 0.18;
      body.moveTo(0, -s * 0.36); body.lineTo(s * 0.14, -s * 0.18); body.lineTo(s * 0.85, -s * (0.42 + f)); body.lineTo(s * 0.62, -s * 0.05); body.lineTo(s * 0.74, s * 0.08); body.lineTo(s * 0.42, s * 0.12); body.lineTo(s * 0.4, s * 0.3); body.lineTo(s * 0.12, s * 0.2); body.lineTo(0, s * 0.42);
      body.lineTo(-s * 0.12, s * 0.2); body.lineTo(-s * 0.4, s * 0.3); body.lineTo(-s * 0.42, s * 0.12); body.lineTo(-s * 0.74, s * 0.08); body.lineTo(-s * 0.62, -s * 0.05); body.lineTo(-s * 0.85, -s * (0.42 + f)); body.lineTo(-s * 0.14, -s * 0.18); body.closePath(); break;
    }
    case 'knight': { // 黒い鎧の騎士
      body.moveTo(0, -s * 0.66); body.quadraticCurveTo(s * 0.2, -s * 0.66, s * 0.22, -s * 0.42); body.lineTo(s * 0.46, -s * 0.3); body.lineTo(s * 0.4, s * 0.1); body.lineTo(s * 0.3, s * 0.1); body.lineTo(s * 0.28, s * 0.55); body.lineTo(-s * 0.28, s * 0.55); body.lineTo(-s * 0.3, s * 0.1); body.lineTo(-s * 0.4, s * 0.1); body.lineTo(-s * 0.46, -s * 0.3); body.lineTo(-s * 0.22, -s * 0.42); body.quadraticCurveTo(-s * 0.2, -s * 0.66, 0, -s * 0.66); break;
    }
    case 'king': { // マントの巨影
      body.moveTo(0, -s * 0.62); body.quadraticCurveTo(s * 0.24, -s * 0.62, s * 0.26, -s * 0.38); body.lineTo(s * 0.55, -s * 0.22); body.quadraticCurveTo(s * 0.72, s * 0.2, s * 0.6 + wv(2), s * 0.58); body.lineTo(-s * 0.6 + wv(3), s * 0.58); body.quadraticCurveTo(-s * 0.72, s * 0.2, -s * 0.55, -s * 0.22); body.lineTo(-s * 0.26, -s * 0.38); body.quadraticCurveTo(-s * 0.24, -s * 0.62, 0, -s * 0.62); break;
    }
    default: { // 残響：ゆらぐ黒い塊と触手
      const n = 18; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; const r = s * (0.42 + 0.06 * Math.sin(a * 3 + t * 2 + sd) + (Math.sin(a) > 0.6 ? 0.08 * Math.sin(t * 3 + i) : 0)); const px = Math.cos(a) * r, py = Math.sin(a) * r * 1.05; i ? body.lineTo(px, py) : body.moveTo(px, py); }
      body.closePath();
    }
  }
  const bg = c.createLinearGradient(0, -s * 0.6, 0, s * 0.6); bg.addColorStop(0, shade(spec.c1, 0.15)); bg.addColorStop(1, shade(spec.c1, -0.6));
  c.fillStyle = st.flash > 0 ? '#ffffff' : bg; c.fill(body);
  c.save(); c.clip(body);
  // ひび割れの光
  c.strokeStyle = glow; c.lineWidth = s * 0.012; c.shadowColor = glow; c.shadowBlur = s * 0.06; c.globalAlpha *= 0.75 + Math.sin(t * 3 + sd) * 0.2;
  const r = seeded(sd + 3); for (let i = 0; i < 6; i++) { c.beginPath(); let px = (r() - 0.5) * s * 0.6, py = (r() - 0.2) * s * 0.6; c.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (r() - 0.5) * s * 0.22; py += (r() - 0.3) * s * 0.2; c.lineTo(px, py); } c.stroke(); }
  c.restore();
  c.strokeStyle = glow; c.globalAlpha *= 0.6; c.lineWidth = s * 0.008; c.stroke(body); c.globalAlpha = st.alpha == null ? 1 : st.alpha;
  // 目：切れ長に光る
  const blob = !['ghost', 'cube', 'bat', 'knight', 'king'].includes(spec.shape);
  const eyeY = spec.shape === 'bat' ? -s * 0.12 : spec.shape === 'cube' ? -s * 0.15 : blob ? -s * 0.08 : -s * 0.36;
  const eyeW = spec.shape === 'knight' ? s * 0.16 : s * 0.1;
  c.save(); c.shadowColor = st.charge ? '#ff2040' : glow; c.shadowBlur = s * 0.12; c.fillStyle = st.charge ? '#ff5060' : '#fff';
  if (spec.shape === 'knight') { c.fillRect(-eyeW, eyeY - s * 0.012, eyeW * 2, s * 0.03); }
  else [-1, 1].forEach(k => { c.beginPath(); c.moveTo(k * s * 0.03, eyeY); c.quadraticCurveTo(k * s * 0.09, eyeY - s * 0.035, k * (s * 0.03 + eyeW), eyeY - s * 0.02); c.quadraticCurveTo(k * s * 0.09, eyeY + s * 0.02, k * s * 0.03, eyeY); c.fill(); });
  c.restore();
  // 王冠・角
  if (spec.horns) { c.fillStyle = shade(spec.c1, -0.3); [-1, 1].forEach(k => { c.beginPath(); c.moveTo(k * s * 0.12, eyeY - s * 0.12); c.quadraticCurveTo(k * s * 0.38, eyeY - s * 0.28, k * s * 0.32, eyeY - s * 0.52); c.quadraticCurveTo(k * s * 0.26, eyeY - s * 0.28, k * s * 0.04, eyeY - s * 0.16); c.fill(); c.strokeStyle = glow; c.lineWidth = s * 0.006; c.stroke(); }); }
  if (spec.crown) { c.save(); c.shadowColor = glow; c.shadowBlur = s * 0.08; c.strokeStyle = glow; c.lineWidth = s * 0.014; c.beginPath(); const cy0 = eyeY - s * 0.18; c.moveTo(-s * 0.18, cy0); c.lineTo(-s * 0.2, cy0 - s * 0.16); c.lineTo(-s * 0.08, cy0 - s * 0.07); c.lineTo(0, cy0 - s * 0.22); c.lineTo(s * 0.08, cy0 - s * 0.07); c.lineTo(s * 0.2, cy0 - s * 0.16); c.lineTo(s * 0.18, cy0); c.stroke(); c.restore(); }
  // 文字の破片（奪ったことば）が周りを回る
  if (spec.glyph) {
    c.save(); c.font = `700 ${s * 0.1}px "Cinzel", Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = glow; c.shadowBlur = s * 0.05;
    const chars = spec.glyph.split('');
    chars.forEach((ch, i) => { const a = t * 0.6 + i / chars.length * Math.PI * 2; c.globalAlpha = (st.alpha == null ? 1 : st.alpha) * (0.45 + 0.35 * Math.sin(a)); c.fillStyle = glow; c.fillText(ch, Math.cos(a) * s * 0.62, Math.sin(a) * s * 0.2 - s * 0.05); });
    c.restore();
  }
  c.restore();
}

// ---------- 背景 ----------
const bgCache = new Map();
export function drawBg(c, theme, w, h, t) {
  const key = theme + '|' + w + '|' + h;
  let cv = bgCache.get(key);
  if (!cv) {
    cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    paintBg(cv.getContext('2d'), theme, w, h);
    bgCache.set(key, cv); if (bgCache.size > 12) bgCache.delete(bgCache.keys().next().value);
  }
  c.drawImage(cv, 0, 0);
  animBg(c, theme, w, h, t);
}
function sky(c, w, h, top, mid, bot, y1 = 0.6) { const g = c.createLinearGradient(0, 0, 0, h * y1); g.addColorStop(0, top); g.addColorStop(0.6, mid); g.addColorStop(1, bot); c.fillStyle = g; c.fillRect(0, 0, w, h); }
function hills(c, w, h, base, amp, col, seed) {
  const r = seeded(seed); c.fillStyle = col; c.beginPath(); c.moveTo(0, h);
  for (let x = 0; x <= w + 20; x += 20) c.lineTo(x, base + Math.sin(x / w * 5 + r() * 0.4 + seed) * amp + Math.sin(x / w * 13 + seed) * amp * 0.3);
  c.lineTo(w, h); c.closePath(); c.fill();
}
function clouds(c, w, h, n, seed, col = 'rgba(255,255,255,.85)') {
  const r = seeded(seed); c.fillStyle = col;
  for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h * 0.3, s = 20 + r() * 40; for (let k = 0; k < 4; k++) { ell(c, x + k * s * 0.5 - s, y + (k % 2 ? -s * 0.2 : 0), s * 0.6, s * 0.4); c.fill(); } }
}
function paintBg(c, theme, w, h) {
  switch (theme) {
    case 'dawn': {
      sky(c, w, h, '#0b1030', '#3a2a6a', '#ff9a6a', 0.62);
      const sg = c.createRadialGradient(w / 2, h * 0.62, 10, w / 2, h * 0.62, w * 0.9); sg.addColorStop(0, 'rgba(255,220,150,.9)'); sg.addColorStop(0.3, 'rgba(255,150,100,.35)'); sg.addColorStop(1, 'rgba(255,120,80,0)');
      c.fillStyle = sg; c.fillRect(0, 0, w, h);
      const r = seeded(4); c.fillStyle = '#fff'; for (let i = 0; i < 80; i++) { c.globalAlpha = r() * 0.8; c.fillRect(r() * w, r() * h * 0.4, 1.5, 1.5); } c.globalAlpha = 1;
      c.fillStyle = '#1a1838'; c.fillRect(0, h * 0.62, w, h * 0.38);
      hills(c, w, h, h * 0.62, 6, '#24204a', 3); hills(c, w, h, h * 0.7, 10, '#151230', 9);
      break;
    }
    case 'school': case 'classroom': {
      // 教室：壁・窓・黒板
      c.fillStyle = '#5a4a52'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#4a3c40'; c.fillRect(0, h * 0.62, w, h * 0.38);
      for (let x = 0; x < w; x += 40) { c.fillStyle = x / 40 % 2 ? '#3e3236' : '#382d31'; c.fillRect(x, h * 0.66, 40, h); }
      const wx = w * 0.06, wy = h * 0.08, ww = w * 0.88, wh = h * 0.3;
      const g = c.createLinearGradient(0, wy, 0, wy + wh); g.addColorStop(0, '#3a3f86'); g.addColorStop(0.6, '#d9718a'); g.addColorStop(1, '#ffb56e'); c.fillStyle = g; c.fillRect(wx, wy, ww, wh);
      c.save(); c.beginPath(); c.rect(wx, wy, ww, wh); c.clip(); clouds(c, w, h * 1.2, 5, 11); c.fillStyle = '#ffc7dc'; const r = seeded(5); for (let i = 0; i < 30; i++) { ell(c, wx + r() * ww, wy + wh - r() * 30, 10 + r() * 18, 8 + r() * 10); c.fill(); } c.restore();
      c.strokeStyle = '#fff'; c.lineWidth = 6; c.strokeRect(wx, wy, ww, wh); c.lineWidth = 4; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(wx + ww * i / 4, wy); c.lineTo(wx + ww * i / 4, wy + wh); c.stroke(); }
      // 窓から差しこむ夕日
      c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,150,80,.10)'; c.beginPath(); c.moveTo(wx, wy + wh); c.lineTo(wx + ww, wy + wh); c.lineTo(w, h); c.lineTo(0, h); c.fill(); c.restore();
      c.fillStyle = '#1f3a32'; c.fillRect(w * 0.1, h * 0.42, w * 0.8, h * 0.18); c.strokeStyle = '#5a4428'; c.lineWidth = 6; c.strokeRect(w * 0.1, h * 0.42, w * 0.8, h * 0.18);
      c.fillStyle = 'rgba(255,255,255,.55)'; c.font = `bold ${Math.round(w * 0.05)}px system-ui`; c.textAlign = 'center'; c.fillText('Welcome to Horizon JHS!', w / 2, h * 0.5);
      break;
    }
    case 'gate': {
      sky(c, w, h, '#1c2050', '#8a4a7a', '#ffae72', 0.7); clouds(c, w, h, 6, 21, 'rgba(255,190,170,.35)');
      hills(c, w, h, h * 0.62, 8, '#3a3550', 2);
      c.fillStyle = '#4a3f4a'; c.fillRect(0, h * 0.7, w, h * 0.3);
      // 校舎
      c.fillStyle = '#6a6070'; c.fillRect(w * 0.15, h * 0.38, w * 0.7, h * 0.32); c.fillStyle = '#7a6e80'; c.fillRect(w * 0.15, h * 0.38, w * 0.7, h * 0.03);
      c.fillStyle = '#ffcf7a'; for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) c.fillRect(w * 0.19 + k * w * 0.105, h * 0.43 + r * h * 0.085, w * 0.07, h * 0.05);
      c.fillStyle = '#c9b48f'; c.fillRect(w * 0.45, h * 0.3, w * 0.1, h * 0.1); c.fillStyle = '#fff'; ell(c, w * 0.5, h * 0.345, w * 0.032, w * 0.032); c.fill();
      // 桜
      const r = seeded(8); [[0.05, 0.6], [0.95, 0.58], [0.22, 0.66], [0.8, 0.67]].forEach(([fx, fy]) => { c.fillStyle = '#7a5038'; c.fillRect(w * fx - 4, h * fy - 10, 8, h * 0.12); for (let i = 0; i < 14; i++) { c.fillStyle = r() < 0.5 ? '#d88aa8' : '#f0a8c0'; ell(c, w * fx + (r() - 0.5) * 90, h * fy - 30 + (r() - 0.5) * 50, 22, 18); c.fill(); } });
      break;
    }
    case 'nz': {
      sky(c, w, h, '#5fb8ff', '#b4e2ff', '#e8f8ff'); clouds(c, w, h, 6, 31);
      c.fillStyle = '#b9c7d6'; c.beginPath(); c.moveTo(0, h * 0.5); c.lineTo(w * 0.25, h * 0.32); c.lineTo(w * 0.4, h * 0.46); c.lineTo(w * 0.6, h * 0.28); c.lineTo(w, h * 0.5); c.lineTo(w, h); c.lineTo(0, h); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w * 0.6, h * 0.28); c.lineTo(w * 0.55, h * 0.335); c.lineTo(w * 0.65, h * 0.335); c.fill();
      hills(c, w, h, h * 0.55, 18, '#7ccd6b', 4); hills(c, w, h, h * 0.68, 14, '#5ab34f', 7);
      const r = seeded(9); for (let i = 0; i < 18; i++) { const x = r() * w, y = h * 0.66 + r() * h * 0.25; c.fillStyle = '#fff'; ell(c, x, y, 9, 6); c.fill(); c.fillStyle = '#333'; ell(c, x + 8, y - 1, 3, 3); c.fill(); }
      break;
    }
    case 'hawaii': {
      sky(c, w, h, '#2fb6ff', '#8ee0ff', '#fff2c6', 0.55); clouds(c, w, h, 4, 41);
      c.fillStyle = '#ffe08a'; ell(c, w * 0.8, h * 0.14, 30, 30); c.fill();
      const sea = c.createLinearGradient(0, h * 0.5, 0, h * 0.72); sea.addColorStop(0, '#1aa6c8'); sea.addColorStop(1, '#56e0e0'); c.fillStyle = sea; c.fillRect(0, h * 0.5, w, h * 0.22);
      c.fillStyle = '#4c7a5a'; c.beginPath(); c.moveTo(w * 0.05, h * 0.5); c.quadraticCurveTo(w * 0.22, h * 0.34, w * 0.42, h * 0.5); c.fill();
      c.fillStyle = '#f6dca0'; c.fillRect(0, h * 0.72, w, h * 0.28);
      [[0.1, 0.72], [0.9, 0.74]].forEach(([fx, fy]) => { c.strokeStyle = '#8a5a30'; c.lineWidth = 9; c.beginPath(); c.moveTo(w * fx, h * fy + 30); c.quadraticCurveTo(w * fx + 20, h * fy - 80, w * fx + 6, h * fy - 160); c.stroke(); c.fillStyle = '#2f9a4a'; for (let k = 0; k < 6; k++) { c.save(); c.translate(w * fx + 6, h * fy - 160); c.rotate(k * 1.05); ell(c, 40, 0, 44, 10); c.fill(); c.restore(); } });
      break;
    }
    case 'uk': {
      sky(c, w, h, '#8aa7c8', '#c5d3e3', '#e9eef4'); clouds(c, w, h, 7, 51, 'rgba(255,255,255,.7)');
      c.fillStyle = '#8a8f9a'; c.fillRect(w * 0.62, h * 0.12, w * 0.12, h * 0.6); c.fillStyle = '#b8a06a'; c.fillRect(w * 0.6, h * 0.2, w * 0.16, h * 0.08);
      c.fillStyle = '#f8f2e0'; ell(c, w * 0.68, h * 0.24, w * 0.045, w * 0.045); c.fill(); c.fillStyle = '#5a5f6a'; c.beginPath(); c.moveTo(w * 0.6, h * 0.12); c.lineTo(w * 0.68, h * 0.02); c.lineTo(w * 0.76, h * 0.12); c.fill();
      const r = seeded(13); for (let i = 0; i < 7; i++) { const bw = w * (0.12 + r() * 0.08), bx = i * w * 0.15 - 10, bh = h * (0.18 + r() * 0.12); c.fillStyle = ['#a8655a', '#c9b79a', '#8a6a5a', '#b9a58a'][i % 4]; c.fillRect(bx, h * 0.72 - bh, bw, bh); c.fillStyle = '#e8eef8'; for (let k = 0; k < 4; k++) c.fillRect(bx + 6 + (k % 2) * bw * 0.45, h * 0.72 - bh + 10 + Math.floor(k / 2) * 26, bw * 0.3, 16); }
      c.fillStyle = '#6a6f7a'; c.fillRect(0, h * 0.72, w, h * 0.28); c.fillStyle = '#d33'; c.fillRect(w * 0.12, h * 0.62, w * 0.3, h * 0.1); c.fillStyle = '#222'; ell(c, w * 0.17, h * 0.725, 8, 8); c.fill(); ell(c, w * 0.37, h * 0.725, 8, 8); c.fill(); c.fillStyle = '#cfe7ff'; for (let k = 0; k < 4; k++) c.fillRect(w * 0.14 + k * w * 0.07, h * 0.635, w * 0.05, h * 0.025);
      break;
    }
    case 'yose': {
      c.fillStyle = '#3a1d12'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#7a1d1d'; for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#2a4a2a' : (i % 4 ? '#7a1d1d' : '#d8c08a'); c.fillRect(i * w / 8, 0, w / 8, h * 0.16); }
      c.fillStyle = '#c9a26a'; c.fillRect(w * 0.2, h * 0.5, w * 0.6, h * 0.08); c.fillStyle = '#b8323c'; c.fillRect(w * 0.3, h * 0.46, w * 0.4, h * 0.05);
      c.fillStyle = '#e8d9b8'; c.fillRect(0, h * 0.58, w, h * 0.42);
      c.fillStyle = 'rgba(255,230,160,.18)'; c.beginPath(); c.moveTo(w * 0.4, 0); c.lineTo(w * 0.6, 0); c.lineTo(w * 0.85, h * 0.6); c.lineTo(w * 0.15, h * 0.6); c.fill();
      break;
    }
    case 'winter': {
      sky(c, w, h, '#a9c3e6', '#dfe9f6', '#f6f9ff'); clouds(c, w, h, 4, 61, 'rgba(255,255,255,.8)');
      hills(c, w, h, h * 0.58, 12, '#eef4fb', 3); hills(c, w, h, h * 0.68, 10, '#ffffff', 8);
      const r = seeded(15); for (let i = 0; i < 6; i++) { const x = r() * w, y = h * 0.6 + r() * h * 0.08; c.fillStyle = '#4a6a5a'; c.beginPath(); c.moveTo(x, y - 60); c.lineTo(x - 22, y); c.lineTo(x + 22, y); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x, y - 60); c.lineTo(x - 10, y - 32); c.lineTo(x + 10, y - 32); c.fill(); }
      break;
    }
    case 'mute': {
      sky(c, w, h, '#170c2e', '#2d1650', '#4a2a6a', 0.7);
      const r = seeded(17); c.fillStyle = 'rgba(255,255,255,.08)'; c.font = `bold ${Math.round(w * 0.06)}px system-ui`;
      for (let i = 0; i < 26; i++) { c.save(); c.translate(r() * w, r() * h * 0.7); c.rotate((r() - 0.5) * 0.8); c.fillText('abcdefghijklmnopqrstuvwxyz'[Math.floor(r() * 26)], 0, 0); c.restore(); }
      c.fillStyle = '#1b1030'; c.fillRect(0, h * 0.62, w, h * 0.38);
      const fg = c.createLinearGradient(0, h * 0.55, 0, h * 0.7); fg.addColorStop(0, 'rgba(160,120,220,0)'); fg.addColorStop(1, 'rgba(160,120,220,.35)'); c.fillStyle = fg; c.fillRect(0, h * 0.55, w, h * 0.15);
      break;
    }
    case 'boss': {
      sky(c, w, h, '#0a0418', '#2a0a3a', '#6a1a4a', 0.7);
      const g = c.createRadialGradient(w / 2, h * 0.35, 10, w / 2, h * 0.35, w * 0.8); g.addColorStop(0, 'rgba(255,60,120,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = '#12071f'; c.fillRect(0, h * 0.62, w, h * 0.38);
      c.strokeStyle = 'rgba(255,80,160,.25)'; c.lineWidth = 2; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(w / 2, h * 0.62); c.lineTo(i / 11 * w * 2 - w / 2, h); c.stroke(); }
      break;
    }
    case 'hq': { // 地下の作戦室
      c.fillStyle = '#080b16'; c.fillRect(0, 0, w, h);
      const hg = c.createLinearGradient(0, 0, 0, h); hg.addColorStop(0, '#0c1226'); hg.addColorStop(1, '#101a30'); c.fillStyle = hg; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(79,209,255,.14)'; c.lineWidth = 1; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(0, h * 0.62 + i * i * 2.2); c.lineTo(w, h * 0.62 + i * i * 2.2); c.stroke(); } for (let i = -8; i <= 8; i++) { c.beginPath(); c.moveTo(w / 2 + i * 8, h * 0.62); c.lineTo(w / 2 + i * w * 0.18, h); c.stroke(); }
      // 大型モニター
      c.fillStyle = '#0a1426'; c.fillRect(w * 0.08, h * 0.1, w * 0.84, h * 0.3); c.strokeStyle = 'rgba(79,209,255,.5)'; c.lineWidth = 2; c.strokeRect(w * 0.08, h * 0.1, w * 0.84, h * 0.3);
      const r = seeded(19); c.strokeStyle = 'rgba(79,209,255,.7)'; c.beginPath(); c.moveTo(w * 0.1, h * 0.36); for (let i = 1; i <= 24; i++) c.lineTo(w * 0.1 + i * w * 0.8 / 24, h * (0.2 + r() * 0.14)); c.stroke();
      c.fillStyle = 'rgba(79,209,255,.18)'; for (let i = 0; i < 6; i++) c.fillRect(w * (0.1 + i * 0.14), h * 0.13, w * 0.1, h * 0.035);
      c.fillStyle = 'rgba(255,79,139,.55)'; ell(c, w * 0.78, h * 0.25, 7, 7); c.fill();
      break;
    }
    case 'home': { // 夜の民家の居間
      c.fillStyle = '#2a1e22'; c.fillRect(0, 0, w, h);
      const wg = c.createLinearGradient(0, 0, 0, h * 0.66); wg.addColorStop(0, '#3a2a2e'); wg.addColorStop(1, '#4a3438'); c.fillStyle = wg; c.fillRect(0, 0, w, h * 0.66);
      c.fillStyle = '#2e2024'; c.fillRect(0, h * 0.66, w, h * 0.34);
      for (let x = 0; x < w; x += 46) { c.fillStyle = x / 46 % 2 ? '#34252a' : '#2a1d21'; c.fillRect(x, h * 0.68, 46, h); }
      // 窓（夜）
      c.fillStyle = '#0c1330'; c.fillRect(w * 0.1, h * 0.1, w * 0.36, h * 0.3); c.strokeStyle = '#6a5a4a'; c.lineWidth = 5; c.strokeRect(w * 0.1, h * 0.1, w * 0.36, h * 0.3); c.beginPath(); c.moveTo(w * 0.28, h * 0.1); c.lineTo(w * 0.28, h * 0.4); c.stroke();
      c.fillStyle = '#fff'; const r = seeded(33); for (let i = 0; i < 12; i++) c.fillRect(w * 0.1 + r() * w * 0.36, h * 0.1 + r() * h * 0.2, 1.4, 1.4);
      // ランプと光
      c.fillStyle = '#ffc878'; ell(c, w * 0.72, h * 0.3, 16, 20); c.fill(); c.strokeStyle = '#6a5a4a'; c.lineWidth = 3; c.beginPath(); c.moveTo(w * 0.72, 0); c.lineTo(w * 0.72, h * 0.22); c.stroke();
      const lg = c.createRadialGradient(w * 0.72, h * 0.3, 10, w * 0.72, h * 0.3, w * 0.7); lg.addColorStop(0, 'rgba(255,190,110,.35)'); lg.addColorStop(1, 'rgba(255,190,110,0)'); c.fillStyle = lg; c.fillRect(0, 0, w, h);
      // 食卓
      c.fillStyle = '#4a3020'; c.fillRect(w * 0.15, h * 0.58, w * 0.7, 10); c.fillRect(w * 0.2, h * 0.58, 8, h * 0.1); c.fillRect(w * 0.8 - 8, h * 0.58, 8, h * 0.1);
      break;
    }
    case 'sg': { // 夜のシンガポール湾
      sky(c, w, h, '#050818', '#1a1f4a', '#4a2a6a', 0.62);
      const r = seeded(23); c.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { c.globalAlpha = r() * 0.7; c.fillRect(r() * w, r() * h * 0.4, 1.3, 1.3); } c.globalAlpha = 1;
      const wg = c.createLinearGradient(0, h * 0.62, 0, h); wg.addColorStop(0, '#0e1a3a'); wg.addColorStop(1, '#050a1a'); c.fillStyle = wg; c.fillRect(0, h * 0.62, w, h * 0.38);
      // 摩天楼と、3本の塔の上にのった船
      [[0.05, 0.22], [0.14, 0.3], [0.24, 0.18], [0.7, 0.2], [0.8, 0.32], [0.9, 0.24]].forEach(([fx, hh], i) => { c.fillStyle = '#0b1230'; c.fillRect(w * fx, h * (0.62 - hh), w * 0.08, h * hh); c.fillStyle = 'rgba(255,215,130,.7)'; for (let k = 0; k < 14; k++) if (r() < 0.45) c.fillRect(w * fx + 3 + r() * (w * 0.08 - 8), h * (0.62 - hh) + 4 + k * (h * hh / 14), 3, 3); });
      c.fillStyle = '#0b1230'; [0.36, 0.46, 0.56].forEach(fx => c.fillRect(w * fx, h * 0.34, w * 0.05, h * 0.28)); c.beginPath(); c.moveTo(w * 0.32, h * 0.34); c.lineTo(w * 0.68, h * 0.34); c.lineTo(w * 0.72, h * 0.31); c.lineTo(w * 0.28, h * 0.31); c.fill();
      c.fillStyle = 'rgba(255,79,139,.4)'; for (let i = 0; i < 8; i++) c.fillRect(w * (0.3 + i * 0.05), h * 0.62 + 8, w * 0.03, 2 + i % 3);
      break;
    }
    case 'ramen': { // 夜のラーメン通り
      sky(c, w, h, '#0a0612', '#2a1020', '#5a2a30', 0.6);
      c.fillStyle = '#140a0e'; c.fillRect(0, h * 0.58, w, h * 0.42);
      const r = seeded(29);
      for (let i = 0; i < 5; i++) { const x = i * w * 0.22 - 6, hh = h * (0.28 + r() * 0.1); c.fillStyle = ['#1c1218', '#22141a', '#181018'][i % 3]; c.fillRect(x, h * 0.58 - hh, w * 0.22, hh); c.fillStyle = '#ff4f3a'; c.fillRect(x + w * 0.02, h * 0.58 - hh + 10, w * 0.18, 18); c.fillStyle = 'rgba(255,230,160,.9)'; for (let k = 0; k < 3; k++) c.fillRect(x + w * 0.03 + k * w * 0.055, h * 0.58 - hh + 40, w * 0.04, 24);
        c.fillStyle = 'rgba(255,170,80,.85)'; ell(c, x + w * 0.11, h * 0.58 - hh * 0.4, 9, 12); c.fill(); }
      const lg = c.createLinearGradient(0, h * 0.58, 0, h); lg.addColorStop(0, 'rgba(255,150,70,.28)'); lg.addColorStop(1, 'rgba(255,150,70,0)'); c.fillStyle = lg; c.fillRect(0, h * 0.58, w, h * 0.3);
      break;
    }
    case 'map': { // 夜の夕凪市
      sky(c, w, h, '#05060f', '#0d1430', '#24204a', 1);
      const r = seeded(71); c.fillStyle = '#fff'; for (let i = 0; i < 120; i++) { c.globalAlpha = r() * 0.6; c.fillRect(r() * w, r() * h * 0.5, 1.2, 1.2); } c.globalAlpha = 1;
      for (let layerI = 0; layerI < 3; layerI++) {
        const base = h * (0.55 + layerI * 0.12), col = ['#0e1230', '#0a0d24', '#06081a'][layerI];
        let x = -10; while (x < w + 20) { const bw = 20 + r() * 50, bh = 40 + r() * (160 - layerI * 30); c.fillStyle = col; c.fillRect(x, base - bh, bw, h); c.fillStyle = 'rgba(255,210,120,.55)'; for (let k = 0; k < bh / 9; k++) if (r() < 0.25) c.fillRect(x + 3 + r() * (bw - 8), base - bh + 4 + k * 9, 3, 3); x += bw + 2; }
      }
      const hg = c.createLinearGradient(0, h * 0.45, 0, h * 0.62); hg.addColorStop(0, 'rgba(120,80,220,0)'); hg.addColorStop(1, 'rgba(120,80,220,.25)'); c.fillStyle = hg; c.fillRect(0, h * 0.45, w, h * 0.17);
      break;
    }
    default: sky(c, w, h, '#23305a', '#3a4a8a', '#6a7ac0');
  }
}
// 動くもの
function animBg(c, theme, w, h, t) {
  if (theme === 'gate' || theme === 'school') {
    c.fillStyle = '#ffc3d8';
    for (let i = 0; i < 14; i++) { const p = (t * 0.06 + i * 0.137) % 1; const x = ((i * 97) % w) + Math.sin(t + i) * 30, y = p * h; c.save(); c.translate(x, y); c.rotate(t + i); ell(c, 0, 0, 4, 2.5); c.fill(); c.restore(); }
  } else if (theme === 'winter') {
    c.fillStyle = 'rgba(255,255,255,.9)';
    for (let i = 0; i < 40; i++) { const p = (t * 0.05 + i * 0.071) % 1; ell(c, ((i * 53) % w) + Math.sin(t * 0.8 + i) * 14, p * h, 2 + (i % 3), 2 + (i % 3)); c.fill(); }
  } else if (theme === 'ramen') {
    for (let i = 0; i < 6; i++) { const x = ((i * 77) % w), y = h * 0.58 - ((t * 25 + i * 60) % (h * 0.3)); c.fillStyle = `rgba(255,255,255,${0.08 - ((t * 25 + i * 60) % (h * 0.3)) / (h * 0.3) * 0.08})`; ell(c, x + Math.sin(t + i) * 10, y, 14, 9); c.fill(); }
  } else if (theme === 'map') {
    for (let i = 0; i < 5; i++) { const x = ((t * 10 + i * 160) % (w + 320)) - 160, y = h * (0.5 + (i % 3) * 0.08); const g = c.createRadialGradient(x, y, 5, x, y, 170); g.addColorStop(0, 'rgba(150,110,240,.10)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - 170, y - 170, 340, 340); }
  } else if (theme === 'mute' || theme === 'boss') {
    for (let i = 0; i < 6; i++) { const x = ((t * 18 + i * 140) % (w + 300)) - 150, y = h * (0.55 + (i % 3) * 0.06); const g = c.createRadialGradient(x, y, 5, x, y, 140); g.addColorStop(0, theme === 'boss' ? 'rgba(255,80,160,.12)' : 'rgba(180,140,255,.14)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - 140, y - 140, 280, 280); }
  } else if (theme === 'hawaii') {
    c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2; for (let i = 0; i < 5; i++) { const y = h * (0.54 + i * 0.035), off = (t * 20 + i * 50) % 60; c.beginPath(); for (let x = -60 + off; x < w; x += 60) { c.moveTo(x, y); c.quadraticCurveTo(x + 15, y - 4, x + 30, y); } c.stroke(); }
  } else if (theme === 'dawn') {
    // 霧
    for (let i = 0; i < 5; i++) { const x = ((t * 12 + i * 180) % (w + 320)) - 160, y = h * (0.58 + (i % 2) * 0.05); const g = c.createRadialGradient(x, y, 5, x, y, 160); g.addColorStop(0, 'rgba(170,140,230,.18)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - 160, y - 160, 320, 320); }
  }
}
