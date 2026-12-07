// ============================================================
//  共通の土台：ゲーム全体で共有する状態と、小さな道具
// ============================================================
export const VER = 57;
export const G = {
  mode: 'boot',          // boot / opening / title / map / talk / battle / result
  debug: typeof location !== 'undefined' && /[?&]debug=1/.test(location.search),
  q: new URLSearchParams(typeof location !== 'undefined' ? location.search : ''),
};

export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(rand(a, b + 1));
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 「質問 — 答え」の形の文は、質問で1行、答えで1行に改行して表示する（英語は「 — 」、日本語は「？―」「。―」のところで区切る）
export const qa = h => String(h).replace(/\s+[—―]\s+/g, '<br>').replace(/([。？！?!])[―—]/g, '$1<br>');

// 簡単なイベントの受け渡し
const handlers = {};
export const on = (name, fn) => { (handlers[name] = handlers[name] || []).push(fn); };
export const emit = (name, ...a) => { (handlers[name] || []).forEach(fn => fn(...a)); };

// 種を決めて使える乱数（絵や曲を毎回同じにするため）
export function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
export const hash = str => { let h = 2166136261; for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

const NAV = typeof navigator !== 'undefined' ? navigator : { userAgent: '', platform: '', maxTouchPoints: 0 };
export const IOS = /iP(hone|ad|od)/.test(NAV.userAgent) || (NAV.platform === 'MacIntel' && NAV.maxTouchPoints > 1);
export const TOUCH = typeof window !== 'undefined' && ('ontouchstart' in window || NAV.maxTouchPoints > 0);
export const vibrate = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { } };
