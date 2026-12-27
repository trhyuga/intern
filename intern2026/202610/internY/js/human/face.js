// ============================================================
//  表情。口・まぶた・視線・眉を別々の値で持ち、合成してモーフの強さにする
// ============================================================
import { MI, MORPHS } from './body.js';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const both = (n, w) => ({ [n.replace('*', 'left')]: w, [n.replace('*', 'right')]: w });
export const EXPR = {
  neutral: {},
  smile: { 'mouth-corner-puller': .55, ...both('eye-*-slit', .22), ...both('eyebrows-*-up', .12) },
  surprise: { 'mouth-open': .42, ...both('eye-*-opened-up', .9), ...both('eyebrows-*-up', .95) },
  worry: { ...both('eyebrows-*-inner-up', .9), 'mouth-depression': .35, 'mouth-part-later': .15, ...both('eye-*-opened-up', .15) },
  fear: { 'mouth-open': .30, 'mouth-retraction': .55, ...both('eye-*-opened-up', 1), ...both('eyebrows-*-inner-up', 1), ...both('eyebrows-*-up', .35) },
  strain: { ...both('eyebrows-*-down', .8), ...both('eye-*-slit', .55), 'mouth-retraction': .45, 'mouth-part-later': .55, 'nose-left-elevation': .3, 'nose-right-elevation': .3 },
  pain: { ...both('eyebrows-*-down', .9), ...both('eyebrows-*-inner-up', .5), ...both('eye-*-slit', .95), 'mouth-open': .22, 'mouth-retraction': .7, 'mouth-upward-retraction': .4 },
  sad: { ...both('eyebrows-*-inner-up', .8), ...both('eye-*-slit', .35), 'mouth-depression': .6 },
  snarl: { ...both('eyebrows-*-down', .85), 'mouth-open': .45, 'mouth-upward-retraction': .9, 'nose-left-elevation': .9, 'nose-right-elevation': .8, ...both('eye-*-opened-up', .3) }
};
const AUTO = { run: 'strain', panic: 'fear', back: 'fear', convulse: 'pain', hug: 'worry', wave: 'smile', turn: 'pain', fall: 'fear' };
export function expression(a, dt) {
  const v = a.v, W = {}, add = (n, w) => { W[n] = (W[n] || 0) + w; }, t = a.t, s = Math.sin, sd = a.side, L = sd > 0 ? 'left' : 'right', R = sd > 0 ? 'right' : 'left', z = a.decay;
  const e = EXPR[a.expr || AUTO[a.anim] || 'neutral'], ek = a.expr ? 1 : 1 - v.jawSlack * .8; for (const n in e) add(n, e[n] * ek); for (const n in a.exprW) add(n, a.exprW[n]);
  // 口
  const talk = a.anim == 'talk' && a.talking !== false ? (s(t * 11) * .5 + .5) * (.5 + .5 * s(t * 3.7 + 1)) * .26 : 0; let m = a.mouth + talk; add('mouth-open', m * 1.05 + v.jawSlack * (.17 + .05 * s(t * .9)) * (m > .3 ? 0 : 1)); if (m > .35) { add('mouth-upward-retraction', (m - .35) * .9 * (.4 + z)); add('mouth-retraction', (m - .35) * .7); }
  add('mouth-part-later', talk * .8);
  // 感染：眉間の緊張 → 左右差 → 脱力
  add('eyebrows-left-down', v.tension * .50); add('eyebrows-right-down', v.tension * .45); add('mouth-depression', v.tension * .18 + v.asymmetry * .12); add(`eyebrows-${L}-down`, v.asymmetry * .28); add(`eyebrows-${R}-inner-up`, v.asymmetry * .28); add(`eye-${L}-slit`, v.asymmetry * .22 + v.circles * .12); add(`eye-${R}-slit`, v.circles * .12); add(`nose-${L}-elevation`, v.asymmetry * .22);
  // まぶた：lid 0=閉じる 1=ふつう 1より上=見開く
  a.blink -= dt; if (a.blink < -.13) a.blink = (1.4 + Math.random() * 4) * (v.blinkRate < 1 ? 1 + (1 - v.blinkRate) * 4 : 1); const bk = a.blink < 0 && a.lid > .1 ? Math.sin(clamp(-a.blink / .13) * Math.PI) : 0; const ld = a.lid;
  for (const [n, q] of [['left', 0], ['right', 1]]) { const own = n == L ? 1 : 0; add(`eye-${n}-closure`, clamp(1 - ld) + (ld > .9 ? 0 : 0) + (1 - clamp(1 - ld)) * Math.max(bk * (own ? 1 - v.asymmetry * .4 : 1), v.eyeRoll * (own ? .20 : .10) * (ld > 1.1 ? .2 : 1))); if (ld > 1) add(`eye-${n}-opened-up`, (ld - 1) * 1.5); }
  const k = Math.min(1, dt * 13) || 1, first = !a._ex; a._ex = 1; for (let i = 0; i < MORPHS.length; i++) { const n = MORPHS[i]; let g = clamp(W[n] || 0, 0, n == 'mouth-open' ? 1.15 : 1.05); const c = n.includes('closure'); a.inf[i] = first || c ? g : a.inf[i] + (g - a.inf[i]) * k; }
  // 開いた目と閉じた目を打ち消し合わせる
  for (const n of ['left', 'right']) { const c = a.inf[MI[`eye-${n}-closure`]]; a.inf[MI[`eye-${n}-slit`]] *= 1 - c; a.inf[MI[`eye-${n}-opened-up`]] *= 1 - c; }
  // 視線：正常は細かく動く。感染が進むと追わなくなり、左右がずれて上へ向く
  a._sac = (a._sac ?? 0) - dt; if (a._sac < 0) { a._sac = .5 + Math.random() * 2.2; a._sx = (Math.random() - .5) * .10; a._sy = (Math.random() - .5) * .05; }
  a.eyes.forEach((m, i) => { const own = (i == 0) == (sd > 0) ? 1 : 0; const f = 1 - v.eyeRoll * .8, x = -(a.look[1]) * f + a._sy * f - v.eyeRoll * (.19 + own * .06) + v.tremor * s(t * 23 + i) * .012, y = a.look[0] * f + a._sx * f + v.asymmetry * (own ? .10 : -.05) * (i ? -1 : 1); m.rotation.x += (x - m.rotation.x) * k; m.rotation.y += (y - m.rotation.y) * k; });
}
