// 問題を短く書くための道具（学期データで使う）
// C：選択  R：返事  O：並べ替え  TF：正誤  L：聞き取り  FX：誤りさがし  F：入力  RD：読解
export const C = (q, o, a, ja, g, x, extra = {}) => ({ t: 'choice', q, o, a, ja, g, x, ...extra });
export const R = (who, line, o, a, g, x, lineJa, extra = {}) => ({ t: 'reply', who, line, o, a, g, x, lineJa, ...extra });
export const O = (w, ja, g, end = '.', extra = {}) => ({ t: 'order', w, ja, g, end, ...extra });
export const TF = (s, a, fix, ja, g, x, extra = {}) => ({ t: 'tf', s, a, fix, ja, g, x: x || g, ...extra });
export const L = (say, o, a, g = 'listen', extra = {}) => ({ t: 'listen', say, o, a, g, ...extra });
export const FX = (w, bad, fix, ja, x, end = '.', extra = {}) => ({ t: 'fixit', w, bad, fix, ja, g: x, x, end, ...extra });
export const F = (q, a, ja, g, extra = {}) => ({ t: 'fill', q, a: [].concat(a), ja, g, ...extra });
export const RD = (text, q, o, a, g = 'read', extra = {}) => ({ t: 'read', text, sub: { q, o, a }, g, ...extra });
