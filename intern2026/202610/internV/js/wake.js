// ============================================================
//  画面を消さない（Screen Wake Lock API）。internU の wake.js と同じ考え方
//  ・遊んでいる間、iPhone などが自動でスリープしないようにする
//  ・iOS の Safari は 16.4 から対応（ホーム画面に追加した場合は 18.4 から）。対応していなければ何もしない
//  ・アプリを切り替えるとロックは外れるので、戻ってきた時と画面に触れた時に取り直す
//  ・設定で切り替えられる（S.settings.wake）
// ============================================================
import { S } from './progress.js?v=21';

let lock = null, pending = false;
export const wakeSupported = () => 'wakeLock' in navigator;

export async function acquireWake() {
  if (!S.settings.wake || !wakeSupported() || lock || pending || document.visibilityState !== 'visible') return;
  pending = true;
  try {
    const l = await navigator.wakeLock.request('screen');
    if (!S.settings.wake) { try { await l.release(); } catch (e) { } }
    else { lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); }
  } catch (e) { lock = null; } // 省電力モードなどで断られることがある
  pending = false;
}
export async function releaseWake() { try { if (lock) await lock.release(); } catch (e) { } lock = null; }
export function setWake(on) { S.settings.wake = on; if (on) acquireWake(); else releaseWake(); }
export const wakeActive = () => !!lock;

export function initWake() {
  ['pointerdown', 'touchend', 'click'].forEach(ev => document.addEventListener(ev, () => acquireWake(), { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') acquireWake(); });
  acquireWake();
}
