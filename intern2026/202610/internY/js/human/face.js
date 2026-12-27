// ============================================================
//  表情。口・まぶた・視線・眉を別々の値で持ち、合成してモーフの強さにする
// ============================================================
import { MI, MORPHS } from './body.js';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const both = (n, w) => ({ [n.replace('*', 'left')]: w, [n.replace('*', 'right')]: w });
export const EXPR = {
  neutral: {},
  // 笑顔：口角だけでなく、下まぶた・ほおが一緒に上がる。口は閉じ気味
  smile: { 'mouth-corner-puller': .70, 'mouth-compression': .10, ...both('eye-*-slit', .42), ...both('eyebrows-*-up', .10) },
  // 驚き：眉全体が上がり、口は縦に開く
  surprise: { 'mouth-open': .46, 'mouth-pursing': .18, ...both('eye-*-opened-up', .80), ...both('eyebrows-*-up', .95) },
  worry: { ...both('eyebrows-*-inner-up', .80), ...both('eyebrows-*-down', .20), 'mouth-depression': .28, 'mouth-part-later': .12, 'mouth-compression': .15, ...both('eye-*-opened-up', .18) },
  // 恐怖：眉の内側が寄って上がり、口は横へ引きつる
  fear: { 'mouth-open': .27, 'mouth-retraction': .80, 'mouth-depression': .22, ...both('eye-*-opened-up', 1), ...both('eyebrows-*-inner-up', 1), ...both('eyebrows-*-down', .30), ...both('eyebrows-*-up', .15) },
  strain: { ...both('eyebrows-*-down', .75), ...both('eye-*-slit', .45), 'mouth-retraction': .42, 'mouth-part-later': .40, 'nose-left-elevation': .30, 'nose-right-elevation': .30 },
  // 苦痛：目を強くつぶりかけ、眉間が寄る。口角は上げない
  pain: { ...both('eyebrows-*-down', .95), ...both('eyebrows-*-inner-up', .42), ...both('eye-*-slit', .90), ...both('eye-*-closure', .38), 'mouth-open': .12, 'mouth-retraction': .45, 'mouth-depression': .55, 'nose-left-elevation': .45, 'nose-right-elevation': .45 },
  // 悲しみ：まぶたが落ち、口角が下がる
  sad: { ...both('eyebrows-*-inner-up', .95), ...both('eye-*-slit', .25), ...both('eye-*-closure', .24), 'mouth-depression': .80, 'mouth-compression': .15 },
  snarl: { ...both('eyebrows-*-down', .90), 'mouth-open': .36, 'mouth-upward-retraction': .62, 'nose-left-elevation': .85, 'nose-right-elevation': .65, ...both('eye-*-opened-up', .25) }
};
const GAZE = { sad: .16, worry: .04 }; // 悲しい時は視線が落ちる
const AUTO = { run: 'strain', panic: 'fear', back: 'fear', convulse: 'pain', hug: 'worry', wave: 'smile', turn: 'pain', fall: 'fear' };
export function expression(a, dt) {
  const v = a.v, W = {}, add = (n, w) => { W[n] = (W[n] || 0) + w; }, t = a.t, s = Math.sin, sd = a.side, L = sd > 0 ? 'left' : 'right', R = sd > 0 ? 'right' : 'left', z = a.decay;
  const e = EXPR[a.expr || AUTO[a.anim] || 'neutral'], ek = a.expr ? 1 : 1 - v.jawSlack * .8; for (const n in e) add(n, e[n] * ek * (n == 'mouth-corner-puller' ? a.c.smile ?? 1 : 1)); if (a.expr == 'fear' && a.c.frown) add('mouth-depression', a.c.frown); for (const n in a.exprW) add(n, a.exprW[n]);
  // 口
  const talk = a.anim == 'talk' && a.talking !== false ? (s(t * 11) * .5 + .5) * (.5 + .5 * s(t * 3.7 + 1)) * .26 : 0; let m = a.mouth + talk; add('mouth-open', m * 1.05 + v.jawSlack * (.17 + .05 * s(t * .9)) * (m > .3 ? 0 : 1)); if (m > .35) { add('mouth-upward-retraction', (m - .35) * .9 * (.4 + z)); add('mouth-retraction', (m - .35) * .7); }
  add('mouth-part-later', talk * .8);
  // 感染：眉間の緊張 → 左右差 → 脱力
  add('eyebrows-left-down', v.tension * .50); add('eyebrows-right-down', v.tension * .45); add('mouth-depression', v.tension * .22 + v.asymmetry * .14 + v.fatigue * .16 * ek); for (const q of ['left', 'right']) add(`eye-${q}-closure`, v.fatigue * .13 * (a.lid > 1.05 ? 0 : 1)); add(`eyebrows-${L}-down`, v.asymmetry * .28); add(`eyebrows-${R}-inner-up`, v.asymmetry * .28); add(`eye-${L}-slit`, v.asymmetry * .22 + v.circles * .12); add(`eye-${R}-slit`, v.circles * .12); add(`nose-${L}-elevation`, v.asymmetry * .22);
  // まぶた：lid 0=閉じる 1=ふつう 1より上=見開く
  a.blink -= dt; if (a.blink < -.15) a.blink = (2 + Math.random() * 3) * (v.blinkRate < 1 ? 1 + (1 - v.blinkRate) * 4 : 1); const bk = a.blink < 0 && a.lid > .1 ? Math.sin(clamp(-a.blink / .15) * Math.PI) : 0; const ld = a.lid;
  for (const [n, q] of [['left', 0], ['right', 1]]) { const own = n == L ? 1 : 0; add(`eye-${n}-closure`, clamp(1 - ld) + (ld > .9 ? 0 : 0) + (1 - clamp(1 - ld)) * Math.max(bk * (own ? 1 - v.asymmetry * .4 : 1), v.eyeRoll * (own ? .20 : .10) * (ld > 1.1 ? .2 : 1))); if (ld > 1) add(`eye-${n}-opened-up`, (ld - 1) * 1.5); }
  const k = 1 - Math.exp(-dt * 13) || (a._ex ? 0 : 1), first = !a._ex; a._ex = 1; for (let i = 0; i < MORPHS.length; i++) { const n = MORPHS[i]; let g = clamp(W[n] || 0, 0, n == 'mouth-open' ? 1.15 : 1.05); const c = n.includes('closure'); a.inf[i] = first || c ? g : a.inf[i] + (g - a.inf[i]) * k; }
  // 開いた目と閉じた目を打ち消し合わせる
  for (const n of ['left', 'right']) { const c = a.inf[MI[`eye-${n}-closure`]]; a.inf[MI[`eye-${n}-slit`]] *= 1 - c; a.inf[MI[`eye-${n}-opened-up`]] *= 1 - c; }
  // 視線：正常は細かく動く。感染が進むと追わなくなり、左右がずれて上へ向く
  a._sac = (a._sac ?? 0) - dt; if (a._sac < 0) { a._sac = .5 + Math.random() * 2.2; a._sx = (Math.random() - .5) * .08; a._sy = (Math.random() - .5) * .04; }
  const gaze = GAZE[a.expr] || 0, ke = 1 - Math.exp(-dt * lerp(32, 7, v.lag)) || (first ? 1 : 0); // 正常はすばやく止まり、感染すると遅れて追う
  a.eyes.forEach((m, i) => { const own = (i == 0) == (sd > 0) ? 1 : 0; const f = 1 - v.eyeRoll * .8, x = -(a.look[1]) * f + a._sy * f + gaze * f - v.eyeRoll * (.13 + own * .06) + v.tremor * s(t * 23 + i) * .012, y = a.look[0] * f + a._sx * f + v.asymmetry * (own ? .10 : -.05) * (i ? -1 : 1); m.rotation.x += (x - m.rotation.x) * ke; m.rotation.y += (y - m.rotation.y) * ke; });
}
