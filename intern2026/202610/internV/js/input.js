// ============================================================
//  入力：横持ちのスマホを中心に、PC のキーとマウスにも対応
//  ・左側に触れると、その場所が移動スティックの中心になる
//  ・右側をなぞると視点が回る。射撃ボタンを押したままなぞっても視点が回る
//  ・ジャイロ（端末の傾き）で狙いを微調整できる（設定で ON）
// ============================================================
import { G } from './core.js?v=33';
import { S } from './progress.js?v=33';

export const I = {
  mx: 0, my: 0,            // 移動（-1〜1）
  lookX: 0, lookY: 0,      // このフレームの視点の回転（ラジアン）
  fire: false, ads: false,
  pressed: new Set(),      // 一度だけの操作（reload / jump / sword / skill1 / skill2 / swap / pause）
  gyroOn: false,
};
const touches = new Map(); // id → { kind, x0, y0, x, y, act }
let stickEl = null, knobEl = null, hudEl = null;
let lastGyroT = 0;

export function consume(name) { if (I.pressed.has(name)) { I.pressed.delete(name); return true; } return false; }
export function resetInput() { I.mx = I.my = I.lookX = I.lookY = 0; I.fire = false; I.ads = false; I.pressed.clear(); touches.clear(); keys.clear(); if (stickEl) stickEl.classList.remove('on'); document.querySelectorAll('.btn.on').forEach(b => b.classList.remove('on')); }

const TOUCH_LOOK = 0.0052; // 1ピクセルあたりの回転

function lookScale() { return (G.player && G.player.zoom ? 1 / G.player.zoom : 1) * S.settings.lookSens; }

export function initInput(hud) {
  hudEl = hud;
  stickEl = hud.querySelector('.stick'); knobEl = hud.querySelector('.stick .knob');
  const opt = { passive: false };
  hud.addEventListener('touchstart', onStart, opt);
  hud.addEventListener('touchmove', onMove, opt);
  hud.addEventListener('touchend', onEnd, opt);
  hud.addEventListener('touchcancel', onEnd, opt);

  // PC：マウス
  const cv = G.renderer.domElement;
  // マウスを固定している間は、クリックはすべて固定した先（描画の画面）に届き、HUD には来ない。
  // そのため window で受けて、固定中なら場所に関係なく撃つ・覗く
  window.addEventListener('mousedown', e => {
    if (G.mode !== 'play') return;
    if (document.pointerLockElement === cv) {
      if (e.button === 0) I.fire = true;
      if (e.button === 2) I.ads = !I.ads;
      return;
    }
    if (!hud.contains(e.target) || e.target.closest('[data-act]')) return; // ボタンはクリックで処理
    if (cv.requestPointerLock) { try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch (er) { } }
  });
  window.addEventListener('contextmenu', e => { if (G.mode === 'play') e.preventDefault(); });
  window.addEventListener('mouseup', e => { if (e.button === 0) I.fire = false; });
  hud.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('mousemove', e => {
    if (document.pointerLockElement !== cv || G.mode !== 'play') return;
    I.lookX -= e.movementX * 0.0022 * lookScale(); I.lookY -= e.movementY * 0.0022 * lookScale();
  });
  hud.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', e => { if (e.pointerType === 'touch' || e.sourceCapabilities?.firesTouchEvents) return; press(b.dataset.act, true); press(b.dataset.act, false); }));
  window.addEventListener('keydown', e => { if (e.repeat) return; keys.add(e.code); keyAct(e.code, true); });
  window.addEventListener('keyup', e => { keys.delete(e.code); keyAct(e.code, false); });
  window.addEventListener('blur', () => resetInput());
  // マウスの固定が外れたら（Esc はブラウザがここで使ってしまう）、一時停止にする
  // ゲーム側が外した直後の通知（次の画面へ移ったあとに届くことがある）は、一時停止と見なさない
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && G.mode === 'play' && performance.now() - (G.lockExit || 0) > 1000) I.pressed.add('pause'); });

  window.addEventListener('devicemotion', onMotion);
}

const keys = new Set();
function keyAct(code, down) {
  if (G.mode !== 'play') { if (down && code === 'Escape') I.pressed.add('pause'); return; }
  const map = { KeyR: 'reload', Space: 'jump', KeyF: 'sword', KeyV: 'sword', KeyQ: 'skill1', KeyE: 'skill2', KeyC: 'ult', KeyZ: 'ult', Digit1: 'swap', Digit2: 'swap', Tab: 'swap', Escape: 'pause', KeyP: 'pause' };
  if (down && map[code]) I.pressed.add(map[code]);
  if (code === 'KeyX' && down) I.ads = !I.ads;
}
let keyMove = false; // 前のフレームにキーで歩いていたか（離したら止めるため）
export function pollKeys() {
  let x = 0, y = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (x || y) { const l = Math.hypot(x, y); I.mx = x / l; I.my = y / l; keyMove = true; return true; }
  // 移動キーをすべて離したら止まる（タッチのスティックの値は消さない）
  if (keyMove) { I.mx = 0; I.my = 0; keyMove = false; }
  return false;
}

function press(act, down) {
  if (act === 'fire') { I.fire = down; return; }
  if (act === 'ads') { if (down) I.ads = !I.ads; return; }
  if (down) I.pressed.add(act);
}

function onStart(e) {
  if (G.mode !== 'play') return;
  e.preventDefault();
  const W = window.innerWidth;
  for (const t of e.changedTouches) {
    const el = document.elementFromPoint(t.clientX, t.clientY);
    const btn = el && el.closest('[data-act]');
    if (btn) {
      const act = btn.dataset.act;
      touches.set(t.identifier, { kind: 'btn', act, x: t.clientX, y: t.clientY, el: btn });
      btn.classList.add('on');
      press(act, true);
      if (S.settings.vibrate && navigator.vibrate && act !== 'fire') try { navigator.vibrate(8); } catch (er) { }
      continue;
    }
    if (t.clientX < W * 0.42) {
      // すでにスティックがあれば視点として扱う
      if ([...touches.values()].some(v => v.kind === 'stick')) { touches.set(t.identifier, { kind: 'look', x: t.clientX, y: t.clientY }); continue; }
      touches.set(t.identifier, { kind: 'stick', x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY });
      stickEl.style.left = t.clientX + 'px'; stickEl.style.top = t.clientY + 'px';
      stickEl.classList.add('on'); knobEl.style.transform = 'translate(-50%,-50%)';
    } else {
      touches.set(t.identifier, { kind: 'look', x: t.clientX, y: t.clientY });
    }
  }
}

function onMove(e) {
  if (G.mode !== 'play') return;
  e.preventDefault();
  for (const t of e.changedTouches) {
    const s = touches.get(t.identifier); if (!s) continue;
    if (s.kind === 'stick') {
      const R = 52; let dx = t.clientX - s.x0, dy = t.clientY - s.y0; const d = Math.hypot(dx, dy);
      // 指が遠くへ行ったら中心がついてくる
      if (d > R * 1.6) { s.x0 += dx / d * (d - R * 1.6); s.y0 += dy / d * (d - R * 1.6); stickEl.style.left = s.x0 + 'px'; stickEl.style.top = s.y0 + 'px'; dx = t.clientX - s.x0; dy = t.clientY - s.y0; }
      const k = Math.min(1, Math.hypot(dx, dy) / R), a = Math.atan2(dy, dx);
      I.mx = Math.cos(a) * k; I.my = -Math.sin(a) * k;
      knobEl.style.transform = `translate(calc(-50% + ${Math.cos(a) * k * R}px), calc(-50% + ${Math.sin(a) * k * R}px))`;
    } else if (s.kind === 'look' || (s.kind === 'btn' && (s.act === 'fire'))) {
      const dx = t.clientX - s.x, dy = t.clientY - s.y;
      // 小さな動きは細かく、大きな動きは速く（加速）
      const acc = 1 + Math.min(1.2, Math.hypot(dx, dy) / 40) * 0.6;
      I.lookX -= dx * TOUCH_LOOK * acc * lookScale();
      I.lookY -= dy * TOUCH_LOOK * acc * lookScale();
    }
    s.x = t.clientX; s.y = t.clientY;
  }
}

function onEnd(e) {
  for (const t of e.changedTouches) {
    const s = touches.get(t.identifier); if (!s) continue;
    if (s.kind === 'stick') { I.mx = 0; I.my = 0; stickEl.classList.remove('on'); }
    if (s.kind === 'btn') { s.el.classList.remove('on'); if (s.act === 'fire') I.fire = false; }
    touches.delete(t.identifier);
  }
}

// ---------- ジャイロ ----------
// iOS では、画面に触れた時に許可を求める必要がある
export async function requestGyro() {
  try {
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      const r = await DeviceMotionEvent.requestPermission();
      return r === 'granted';
    }
    return typeof DeviceMotionEvent !== 'undefined';
  } catch (e) { return false; }
}

function onMotion(e) {
  if (!S.settings.gyro || G.mode !== 'play' || !e.rotationRate) return;
  const now = performance.now(); const dt = lastGyroT ? Math.min(0.05, (now - lastGyroT) / 1000) : 0; lastGyroT = now;
  if (!dt) return;
  const rr = e.rotationRate; // 度/秒
  const ang = (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 90;
  // 横持ちでは、端末の x 軸（短い辺）が画面の縦方向になる
  let yaw, pitch;
  if (ang === 90) { yaw = rr.beta || 0; pitch = -(rr.gamma || 0); }
  else if (ang === -90 || ang === 270) { yaw = -(rr.beta || 0); pitch = rr.gamma || 0; }
  else { yaw = rr.gamma || 0; pitch = rr.beta || 0; }
  const k = (Math.PI / 180) * dt * S.settings.gyroSens * (S.settings.gyroInvert ? -1 : 1) * (G.player && G.player.zoom ? 1 / Math.sqrt(G.player.zoom) : 1);
  // 手の小さな震えは無視する
  if (Math.abs(yaw) > 1.2) I.lookX += yaw * k;
  if (Math.abs(pitch) > 1.2) I.lookY += pitch * k;
  I.gyroOn = true;
}
