// 画面を消さない（Screen Wake Lock API）。internV の wake.js と同じ考え方
import { S } from './save.js?v=31';
let lock = null, pending = false;
export async function acquireWake() {
  if (!S.settings.wake || !('wakeLock' in navigator) || lock || pending || document.visibilityState !== 'visible') return;
  pending = true;
  try { const l = await navigator.wakeLock.request('screen'); lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); } catch (e) { lock = null; }
  pending = false;
}
export function initWake() {
  ['pointerdown', 'touchend'].forEach(ev => document.addEventListener(ev, () => acquireWake(), { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') acquireWake(); });
}
