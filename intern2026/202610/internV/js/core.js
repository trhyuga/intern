// ============================================================
//  共通の土台：three の読み込み、ゲーム全体で共有する状態、小さな道具
// ============================================================
import * as THREE from '../lib/three.module.js';
export { THREE };

export const G = {
  renderer: null,
  scene: null,       // 世界
  camera: null,
  vmScene: null,     // 手元（武器）の描画用
  vmCamera: null,
  time: 0,           // ゲーム内の経過時間（時間の遅延の影響を受ける）
  realTime: 0,
  timeScale: 1,
  mode: 'boot',      // boot / opening / title / camp / play / pause / result / ending
  level: null,
  player: null,
  enemies: [],
  allies: [],   // 仲間（allies.js）
  run: null,         // 出撃中の情報
  debug: /[?&]debug=1/.test(location.search),
};

export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(rand(a, b + 1));
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

// 簡単なイベントの受け渡し
const handlers = {};
export const on = (name, fn) => { (handlers[name] = handlers[name] || []).push(fn); };
export const emit = (name, ...a) => { (handlers[name] || []).forEach(fn => fn(...a)); };

// 乱数の種を決めて使える乱数（ステージを作るとき用）
export function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

export const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const TOUCH = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

// 使い回しのベクトル
export const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3();
