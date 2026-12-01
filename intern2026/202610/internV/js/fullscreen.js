// ============================================================
//  全画面と横向き
//  ・Android・iPad・PC：画面に触れたとき（ブラウザは操作がないと全画面にできない）、全画面にして横向きに固定する
//  ・iPhone の Safari：ウェブページから全画面にはできない（Fullscreen API は動画だけ）。
//    タブや URL の欄を消すには「ホーム画面に追加」してアプリとして開くしかないので、その手順を案内する
//  ・ホーム画面から開いたとき（standalone / fullscreen）は、何もしなくても全画面
// ============================================================
import { S } from './progress.js?v=30';
import { IOS } from './core.js?v=30';

export const isStandalone = () => !!(navigator.standalone || (window.matchMedia && (matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches)));
export const canFullscreen = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
export const isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const landscape = () => window.innerWidth > window.innerHeight;
// iPhone の Safari（全画面にできないので、ホーム画面への追加を案内する）
export const needsHomeScreen = () => IOS && !isStandalone() && !canFullscreen();

export async function enterFullscreen() {
  if (isStandalone() || isFullscreen() || !canFullscreen() || !S.settings.fullscreen) return;
  const el = document.documentElement;
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
  } catch (e) { return; }
  // 全画面のときだけ、横向きに固定できる（Android の Chrome など）
  try { if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } catch (e) { }
}

export function initFullscreen(onGuide) {
  // 横向きのときに画面に触れたら全画面へ
  const tryFs = () => { if (landscape() || !('ontouchstart' in window)) enterFullscreen(); };
  document.addEventListener('touchend', tryFs, { capture: true, passive: true });
  document.addEventListener('click', tryFs, { capture: true });
  // iPhone の Safari：横向きにしたら（一度だけ）案内を出す
  const check = () => { if (needsHomeScreen() && landscape() && !S.settings.homeGuideSeen) onGuide && onGuide(); };
  window.addEventListener('resize', check);
  window.addEventListener('orientationchange', () => setTimeout(check, 300));
  setTimeout(check, 500);
}
