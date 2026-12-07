// ============================================================
//  音（Web Audio でその場で合成。音のファイルは使わない）
//  ・曲：調・テンポ・和音進行を持ち、旋律は乱数の種から毎回同じものを作る
//    スタイル pop（学校・町）/ calm（会話）/ battle / boss / anthem（題字・決戦）/ ending
//  ・効果音：正解・ミス・攻撃・レベルアップなど
//  ・iPhone で他のアプリから戻った時に音が止まる問題への手当ては internV の audio.js と同じ考え方
// ============================================================
import { IOS, seeded } from './core.js?v=63';
import { S } from './save.js?v=63';

const midi = n => 440 * Math.pow(2, (n - 69) / 12);
let ctx = null, master = null, bgmG = null, seG = null, rev = null, noiseBuf = null, duck = null;
let song = null, songName = null, timer = null, step = 0, nextT = 0;
let wasAway = false;
const alog = m => { try { window.__dlog && window.__dlog('[音] ' + m); } catch (e) { } };

document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) { wasAway = true; try { if (ctx.state === 'running') ctx.suspend(); } catch (e) { } }
  else { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => { }); } catch (e) { } }
});
window.addEventListener('pagehide', () => { wasAway = true; });
window.addEventListener('pageshow', e => { if (e.persisted) wasAway = true; });


// iPhone の消音スイッチ（マナーモード）に Web Audio が止められないよう、無音の <audio> をループ再生して「メディア再生」扱いにする
// （unmute-ios-audio と同じ方法。最初のタップで開始する）
let keeper = null;
function keepMedia() {
  try {
    // v58〜v62 ではこのループを外していたが、BGM が消えることが増えた（実機の報告）。ループは戻す。
    // ただし、読み上げの最中に再生を始めると、読み上げが詰まることがある（実機の記録）。読み上げ中は始めない
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { }
    let talking = false; try { talking = speechSynthesis.speaking || speechSynthesis.pending; } catch (e) { }
    if (talking && !(keeper && !keeper.paused)) { alog('無音ループ：読み上げ中なので開始を見送り'); return; }
    if (!keeper) {
      keeper = document.createElement('audio');
      keeper.src = 'data:audio/wav;base64,UklGRsQPAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YaAPAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';
      keeper.loop = true; keeper.setAttribute('playsinline', ''); keeper.setAttribute('x-webkit-airplay', 'deny'); keeper.volume = 0.01;
      keeper.preload = 'auto';
    }
    if (keeper.paused) { const p = keeper.play(); alog('無音ループ 開始'); if (p && p.catch) p.catch(e => alog('無音ループ 失敗 ' + (e && e.message))); }
  } catch (e) { }
}

function rebuild() {
  const n = songName; stopTimer();
  try { ctx.close(); } catch (e) { }
  ctx = null; song = null; songName = null;
  init(); if (n) play(n);
}

export function init(gesture) {
  if (gesture) keepMedia();
  if (ctx) {
    if (gesture && (wasAway || ctx.state === 'interrupted' || ctx.state === 'closed')) {
      alog('作り直し（' + (wasAway ? '離れていた' : ctx.state) + '）');
      wasAway = false;
      if (IOS || ctx.state !== 'running') { rebuild(); return; }
    }
    if (ctx.state !== 'running' && ctx.state !== 'closed') { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => { }); } catch (e) { } }
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { }
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 4; comp.connect(ctx.destination);
  master = ctx.createGain(); master.gain.value = 0.9; master.connect(comp);
  duck = ctx.createGain(); duck.gain.value = 1; duck.connect(master);
  bgmG = ctx.createGain(); bgmG.gain.value = 0.34 * S.settings.bgm; bgmG.connect(duck);
  seG = ctx.createGain(); seG.gain.value = 0.85 * S.settings.se; seG.connect(master);
  rev = ctx.createConvolver();
  const len = ctx.sampleRate * 2.2, b = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8); }
  rev.buffer = b; const wet = ctx.createGain(); wet.gain.value = 0.3; rev.connect(wet); wet.connect(master);
  const bw = ctx.createGain(); bw.gain.value = 0.5; bgmG.connect(bw); bw.connect(rev);
  const sw = ctx.createGain(); sw.gain.value = 0.15; seG.connect(sw); sw.connect(rev);
  const nl = ctx.sampleRate; noiseBuf = ctx.createBuffer(1, nl, ctx.sampleRate);
  const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nl; i++) nd[i] = Math.random() * 2 - 1;
  ctx.onstatechange = () => { if (!ctx) return; alog('ctx → ' + ctx.state); if (ctx.state === 'interrupted') wasAway = true; };
}
// 診断用：音まわりの状態と、切り分けのための操作
export function audioDiag() { let t = '(なし)'; try { if (navigator.audioSession) t = navigator.audioSession.type; } catch (e) { } return { ctx: ctx ? ctx.state : '(なし)', keeper: keeper ? (keeper.paused ? '停止' : '再生中') : '(なし)', session: t, song: songName || '(なし)' }; }
export function diagKeeper(on) { try { if (!keeper) return; if (on) keeper.play().catch(() => { }); else keeper.pause(); } catch (e) { } }
export async function diagCtx(mode) { try { if (!ctx) return 'なし'; if (mode === 'suspend') await ctx.suspend(); else if (mode === 'resume') await ctx.resume(); else if (mode === 'close') { stopTimer(); await ctx.close(); ctx = null; song = null; songName = null; return 'closed'; } return ctx.state; } catch (e) { return 'ERR ' + e.message; } }
export function diagSession(type) { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (e) { } }
export function applyVolume() {
  if (!ctx) return;
  bgmG.gain.setTargetAtTime(0.34 * S.settings.bgm, ctx.currentTime, 0.1);
  seG.gain.setTargetAtTime(0.85 * S.settings.se, ctx.currentTime, 0.1);
}
// 英語の読み上げ中は曲を小さくする
let duckLevel = 0.16;
// オープニングなど、曲と読み上げを重ねたい場面では、曲をあまり下げない
export function setDuckLevel(v) { duckLevel = v; }
// 読み上げ中は BGM を下げて、声を優先する（iPhone でも同じ。声が聞こえなくなるより、BGM が小さいほうがよい）
const duckGain = v => v;
// 声を確実に出したい場面（オープニングのタイトルコール）で、音の出力を一時停止／再開する
export function hush() { try { if (ctx && ctx.state === 'running') ctx.suspend(); } catch (e) { } }
export function unhush() { try { if (ctx && ctx.state !== 'closed') { const p = ctx.resume(); if (p && p.catch) p.catch(() => { }); } } catch (e) { } }
export function duckBgm(on) {
  if (ctx && duck) duck.gain.setTargetAtTime(on ? duckGain(duckLevel) : 1, ctx.currentTime, 0.08);
}

// ---------- 楽器 ----------
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + a + d); }
function osc(type, f, t, end, dest, det = 0) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(dest); o.start(t); o.stop(end); return o; }
function panTo(node, d, pan) { if (pan && ctx.createStereoPanner) { const s = ctx.createStereoPanner(); s.pan.value = pan; node.connect(s); s.connect(d); } else node.connect(d); }
function noiseSrc(t, dur) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(t, Math.random() * 0.5); s.stop(t + dur); return s; }

function pad(d, t, notes, dur, v = 0.04, bright = 1400) {
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(bright * 0.5, t); f.frequency.linearRampToValueAtTime(bright, t + dur * 0.5);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.6, dur * 0.3)); g.gain.setValueAtTime(v, t + dur * 0.85); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.4);
  f.connect(g); g.connect(d);
  notes.forEach(n => [-6, 6].forEach(det => osc('sawtooth', midi(n), t, t + dur + 0.5, f, det)));
}
function pluck(d, t, n, v = 0.05, pan = 0, type = 'square', dec = 0.25) {
  const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(4000, t); f.frequency.exponentialRampToValueAtTime(600, t + dec);
  env(g, t, 0.004, v, dec); f.connect(g); panTo(g, d, pan); osc(type, midi(n), t, t + dec + 0.1, f);
}
function marimba(d, t, n, v = 0.07, pan = 0) {
  const g = ctx.createGain(); env(g, t, 0.003, v, 0.5); panTo(g, d, pan);
  osc('sine', midi(n), t, t + 0.6, g); const g2 = ctx.createGain(); g2.gain.value = 0.25; g2.connect(g); osc('sine', midi(n) * 4, t, t + 0.15, g2);
}
function bell(d, t, n, v = 0.035, pan = 0) {
  const g = ctx.createGain(); env(g, t, 0.002, v, 1.6); panTo(g, d, pan);
  [[1, 1], [2.76, 0.35], [5.4, 0.15]].forEach(([k, a]) => { const og = ctx.createGain(); og.gain.value = a; og.connect(g); osc('sine', midi(n) * k, t, t + 1.7, og); });
}
function lead(d, t, n, dur, v = 0.045, type = 'square', vib = 4) {
  const g = ctx.createGain(), f = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), lg = ctx.createGain();
  f.type = 'lowpass'; f.frequency.value = 3200; lfo.frequency.value = 5.5; lg.gain.value = vib; lfo.connect(lg);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.02); g.gain.setValueAtTime(v * 0.8, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.12);
  const o = osc(type, midi(n), t, t + dur + 0.15, f); lg.connect(o.frequency);
  lfo.start(t + 0.08); lfo.stop(t + dur + 0.15); f.connect(g); g.connect(d);
}
function brass(d, t, n, dur, v = 0.045, pan = 0) {
  const g = ctx.createGain(), f = ctx.createBiquadFilter();
  f.type = 'lowpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(2600, t + 0.06); f.frequency.linearRampToValueAtTime(1300, t + Math.min(0.4, dur));
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.04); g.gain.setValueAtTime(v * 0.8, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.15);
  osc('sawtooth', midi(n), t, t + dur + 0.2, f); osc('sawtooth', midi(n), t, t + dur + 0.2, f, 7);
  f.connect(g); panTo(g, d, pan);
}
function strings(d, t, n, dur, v = 0.03, pan = 0) {
  const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2400;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.12); g.gain.setValueAtTime(v * 0.85, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.3);
  [-8, 0, 8].forEach(det => osc('sawtooth', midi(n), t, t + dur + 0.35, f, det)); f.connect(g); panTo(g, d, pan);
}
function choir(d, t, notes, dur, v = 0.03) {
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.7, dur * 0.35)); g.gain.setValueAtTime(v, t + dur * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.5);
  g.connect(d);
  [[700, 6, 1], [1150, 7, 0.6], [2600, 9, 0.2]].forEach(([fq, q, a]) => {
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fq; f.Q.value = q; const fg = ctx.createGain(); fg.gain.value = a; f.connect(fg); fg.connect(g);
    notes.forEach(n => [-9, 9].forEach(det => osc('sawtooth', midi(n), t, t + dur + 0.6, f, det)));
  });
}
function bass(d, t, n, dur, v = 0.11, type = 'triangle') {
  const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600;
  env(g, t, 0.008, v, dur); f.connect(g); g.connect(d);
  osc(type, midi(n), t, t + dur + 0.1, f); osc('sawtooth', midi(n), t, t + dur + 0.1, f, 5);
}
function kick(d, t, v = 0.35) {
  const g = ctx.createGain(); env(g, t, 0.002, v, 0.28); g.connect(d);
  const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.18); o.connect(g); o.start(t); o.stop(t + 0.32);
}
function snare(d, t, v = 0.11) {
  const nz = noiseSrc(t, 0.2), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = 2000; f.Q.value = 0.7; env(g, t, 0.002, v, 0.13); nz.connect(f); f.connect(g); g.connect(d);
  const g2 = ctx.createGain(); env(g2, t, 0.002, v * 0.6, 0.08); g2.connect(d); osc('triangle', 190, t, t + 0.1, g2);
}
function hat(d, t, v = 0.025, open = false) {
  const nz = noiseSrc(t, open ? 0.25 : 0.06), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'highpass'; f.frequency.value = 7500; env(g, t, 0.001, v, open ? 0.2 : 0.035); nz.connect(f); f.connect(g); g.connect(d);
}
function clap(d, t, v = 0.08) { [0, 0.012, 0.024].forEach(o => { const nz = noiseSrc(t + o, 0.1), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = 1300; env(g, t + o, 0.001, v, 0.08); nz.connect(f); f.connect(g); g.connect(d); }); }
function timpani(d, t, n, v = 0.22) {
  const g = ctx.createGain(); env(g, t, 0.004, v, 0.9); g.connect(d);
  const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(midi(n) * 1.5, t); o.frequency.exponentialRampToValueAtTime(midi(n), t + 0.08); o.connect(g); o.start(t); o.stop(t + 1.0);
}

// ---------- 曲 ----------
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], HARM = [0, 2, 3, 5, 7, 8, 11], MIXO = [0, 2, 4, 5, 7, 9, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10];
export const SONGS = {
  title:   { bpm: 92,  root: 55, scale: MAJOR, prog: [0, 4, 5, 3, 0, 4, 3, 4], style: 'anthem', seed: 7 },
  opening: { bpm: 88,  root: 50, scale: MINOR, prog: [0, 5, 2, 6, 0, 5, 3, 4, 5, 3, 0, 4, 5, 3, 4, 4], style: 'anthem', seed: 3 },
  town:    { bpm: 116, root: 60, scale: MAJOR, prog: [0, 5, 3, 4, 0, 5, 1, 4], style: 'pop', seed: 21 },
  talk:    { bpm: 100, root: 62, scale: MAJOR, prog: [0, 3, 4, 0, 5, 3, 1, 4], style: 'calm', seed: 34 },
  battle:  { bpm: 148, root: 57, scale: DORIAN, prog: [0, 0, 6, 6, 5, 5, 6, 4], style: 'battle', seed: 55 },
  boss:    { bpm: 156, root: 52, scale: HARM,  prog: [0, 5, 3, 4, 0, 5, 6, 4], style: 'boss', seed: 77 },
  bigboss: { bpm: 164, root: 50, scale: HARM,  prog: [0, 0, 5, 5, 3, 3, 4, 4], style: 'boss', seed: 91 },
  gate:    { bpm: 124, root: 53, scale: MINOR, prog: [0, 5, 6, 4, 0, 5, 6, 4], style: 'battle', seed: 63 },
  prep:    { bpm: 126, root: 58, scale: MIXO,  prog: [0, 6, 3, 0, 0, 6, 3, 4], style: 'pop', seed: 41 },
  ending:  { bpm: 76,  root: 55, scale: MAJOR, prog: [0, 4, 5, 3, 0, 4, 3, 4, 5, 3, 0, 4, 1, 4, 0, 0], style: 'ending', seed: 99 },
  // 学期ごとの曲（地図・戦闘・ボス・大ボス）
  map_g1t2:   { bpm: 110, root: 57, scale: MINOR, prog: [0, 5, 3, 6, 0, 5, 2, 4], style: 'pop', seed: 201 },
  map_g1t3:   { bpm: 96,  root: 62, scale: MAJOR, prog: [0, 5, 1, 4, 0, 3, 1, 4], style: 'calm', seed: 202 },
  map_g2t1:   { bpm: 112, root: 52, scale: DORIAN, prog: [0, 3, 6, 4, 0, 3, 5, 4], style: 'pop', seed: 203 },
  map_g2t2:   { bpm: 104, root: 50, scale: HARM, prog: [0, 5, 3, 4, 0, 5, 6, 4], style: 'calm', seed: 204 },
  battle_g1t2: { bpm: 152, root: 55, scale: MINOR, prog: [0, 0, 5, 5, 3, 3, 6, 6], style: 'battle', seed: 211 },
  battle_g1t3: { bpm: 150, root: 59, scale: DORIAN, prog: [0, 6, 5, 6, 0, 6, 5, 4], style: 'battle', seed: 212 },
  battle_g2t1: { bpm: 156, root: 53, scale: DORIAN, prog: [0, 0, 3, 3, 6, 6, 4, 4], style: 'battle', seed: 213 },
  battle_g2t2: { bpm: 158, root: 51, scale: HARM, prog: [0, 5, 6, 4, 0, 5, 3, 4], style: 'battle', seed: 214 },
  boss_g1t2: { bpm: 158, root: 53, scale: HARM, prog: [0, 5, 3, 4, 0, 6, 5, 4], style: 'boss', seed: 221 },
  boss_g1t3: { bpm: 160, root: 55, scale: MINOR, prog: [0, 3, 5, 6, 0, 3, 4, 4], style: 'boss', seed: 222 },
  boss_g2t1: { bpm: 162, root: 51, scale: HARM, prog: [0, 0, 5, 5, 6, 6, 4, 4], style: 'boss', seed: 223 },
  boss_g2t2: { bpm: 164, root: 49, scale: HARM, prog: [0, 5, 3, 6, 0, 5, 4, 4], style: 'boss', seed: 224 },
  bigboss_g1t2: { bpm: 166, root: 48, scale: HARM, prog: [0, 0, 5, 5, 3, 3, 4, 4], style: 'boss', seed: 231 },
  bigboss_g1t3: { bpm: 170, root: 46, scale: HARM, prog: [0, 5, 3, 4, 0, 5, 6, 4], style: 'boss', seed: 232 },
  bigboss_g2t1: { bpm: 168, root: 47, scale: HARM, prog: [0, 6, 5, 4, 0, 6, 3, 4], style: 'boss', seed: 233 },
  bigboss_g2t2: { bpm: 172, root: 45, scale: HARM, prog: [0, 0, 5, 6, 3, 3, 4, 4], style: 'boss', seed: 234 },
  map_g2t3:   { bpm: 94,  root: 55, scale: MINOR, prog: [0, 3, 5, 6, 0, 3, 4, 0], style: 'calm', seed: 205 },
  battle_g2t3: { bpm: 160, root: 52, scale: MINOR, prog: [0, 5, 6, 4, 0, 3, 6, 4], style: 'battle', seed: 215 },
  boss_g2t3: { bpm: 166, root: 50, scale: HARM, prog: [0, 6, 5, 4, 0, 6, 3, 4], style: 'boss', seed: 225 },
  bigboss_g2t3: { bpm: 174, root: 44, scale: HARM, prog: [0, 5, 3, 6, 0, 5, 4, 4], style: 'boss', seed: 235 },
  map_g3t1:   { bpm: 100, root: 53, scale: DORIAN, prog: [0, 5, 3, 6, 0, 5, 1, 4], style: 'calm', seed: 206 },
  battle_g3t1: { bpm: 162, root: 54, scale: DORIAN, prog: [0, 0, 6, 6, 5, 5, 4, 4], style: 'battle', seed: 216 },
  boss_g3t1: { bpm: 168, root: 49, scale: HARM, prog: [0, 5, 6, 4, 0, 5, 3, 4], style: 'boss', seed: 226 },
  bigboss_g3t1: { bpm: 176, root: 43, scale: HARM, prog: [0, 6, 5, 4, 0, 3, 5, 4], style: 'boss', seed: 236 },
  map_g3t2:   { bpm: 98,  root: 50, scale: MINOR, prog: [0, 5, 3, 6, 0, 3, 4, 0], style: 'calm', seed: 207 },
  battle_g3t2: { bpm: 164, root: 50, scale: HARM, prog: [0, 5, 6, 4, 0, 3, 6, 4], style: 'battle', seed: 217 },
  boss_g3t2: { bpm: 170, root: 48, scale: HARM, prog: [0, 6, 5, 4, 0, 6, 3, 4], style: 'boss', seed: 227 },
  bigboss_g3t2: { bpm: 178, root: 42, scale: HARM, prog: [0, 5, 3, 6, 0, 5, 4, 4], style: 'boss', seed: 237 },
  map_g3t3:   { bpm: 92,  root: 57, scale: MAJOR, prog: [0, 5, 3, 4, 0, 5, 1, 4], style: 'calm', seed: 208 },
  battle_g3t3: { bpm: 166, root: 48, scale: HARM, prog: [0, 5, 6, 4, 0, 3, 5, 4], style: 'battle', seed: 218 },
  boss_g3t3: { bpm: 172, root: 46, scale: HARM, prog: [0, 6, 5, 4, 0, 6, 3, 4], style: 'boss', seed: 228 },
  bigboss_g3t3: { bpm: 180, root: 40, scale: HARM, prog: [0, 5, 3, 6, 0, 5, 4, 4], style: 'boss', seed: 238 },
  hawaii:  { bpm: 104, root: 60, scale: MAJOR, prog: [0, 3, 4, 0, 0, 3, 4, 0], style: 'calm', seed: 120 },
  uk:      { bpm: 120, root: 58, scale: MAJOR, prog: [0, 3, 0, 4, 5, 1, 4, 0], style: 'pop', seed: 130 },
  winter:  { bpm: 90,  root: 63, scale: MAJOR, prog: [0, 5, 3, 4, 0, 5, 1, 4], style: 'calm', seed: 140 },
};
// 旋律を作る（8分音符×8 で1小節。数＝和音の根音からの音階の段、null＝のばす、'r'＝休み）
const RHY = [
  [1, 0, 1, 1, 1, 0, 1, 0], [1, 1, 1, 0, 1, 0, 0, 0], [1, 0, 0, 1, 1, 0, 1, 1], [1, 0, 1, 0, 1, 1, 1, 0], [1, 0, 0, 0, 1, 0, 1, 0], [0, 0, 1, 1, 1, 0, 1, 0],
];
function compose(def) {
  const r = seeded(def.seed);
  const motifs = [0, 1, 2].map(() => {
    const rh = RHY[Math.floor(r() * RHY.length)];
    let p = Math.floor(r() * 3) * 2; const notes = [];
    for (let i = 0; i < 8; i++) { if (!rh[i]) { notes.push(null); continue; } p += [-2, -1, -1, 0, 1, 1, 2, 2, 3][Math.floor(r() * 9)]; p = Math.max(-1, Math.min(7, p)); notes.push(p); }
    return notes;
  });
  const form = [0, 1, 0, 2];
  const mel = def.prog.map((c, b) => {
    const m = motifs[form[b % 4]].slice();
    if (b % 8 === 7) { for (let i = 4; i < 8; i++) m[i] = null; m[4] = 0; }
    // 和音の音に寄せる
    return m.map(v => v === null ? null : (r() < 0.6 ? Math.round(v / 2) * 2 : v));
  });
  return { ...def, mel, beat: 60 / def.bpm };
}
function deg(s, d, oct = 0) { const n = s.scale.length; const o = Math.floor(d / n); const i = ((d % n) + n) % n; return s.root + s.scale[i] + 12 * (o + oct); }
function chord(s, d, oct = 0) { return [deg(s, d, oct), deg(s, d + 2, oct), deg(s, d + 4, oct)]; }

function tick(t) {
  const s = song; if (!s) return;
  const st = step % 16, bar = Math.floor(step / 16) % s.prog.length;
  const c = s.prog[bar], six = s.beat / 4, d = bgmG;
  const m = s.mel[bar];
  if (s.style === 'pal') { tickPal(t, s, st, bar, c, six, d, (i, oct) => { const m2 = s.mel[bar]; const v = m2[i]; if (v === null || v === undefined) return; let L = 1; while (i + L < 8 && m2[i + L] === null) L++; return { n: deg(s, c + v, oct), dur: Math.min(L, 3) * s.beat / 2 * 0.95 }; }); return; }
  const melNote = (i, oct) => { const v = m[i]; if (v === null || v === undefined) return; let L = 1; while (i + L < 8 && m[i + L] === null) L++; return { n: deg(s, c + v, oct), dur: Math.min(L, 3) * s.beat / 2 * 0.95 }; };
  switch (s.style) {
    case 'pop': {
      if (st % 4 === 0) kick(d, t, 0.26);
      if (st === 4 || st === 12) { snare(d, t, 0.08); clap(d, t, 0.04); }
      if (st % 2 === 0) hat(d, t, 0.018);
      if (st % 2 === 0) bass(d, t, deg(s, c, -2) + (st % 8 === 6 ? 12 : 0), six * 1.6, 0.09);
      if (st === 2 || st === 6 || st === 10 || st === 14) chord(s, c, 0).forEach((n, k) => pluck(d, t, n, 0.018, (k - 1) * 0.3, 'square', 0.12));
      if (st % 2 === 0) { const mm = melNote(st / 2, 1); if (mm) lead(d, t, mm.n, mm.dur, 0.035, 'square', 3); }
      if (st === 0 && bar % 2 === 0) bell(d, t, deg(s, c + 4, 2), 0.015, 0.4);
      break;
    }
    case 'calm': {
      if (st === 0) pad(d, t, chord(s, c, 0), s.beat * 4, 0.018, 1000);
      if (st === 0 || st === 8) bass(d, t, deg(s, c, -2), s.beat * 1.8, 0.07, 'sine');
      if (st % 2 === 0) { const arp = [0, 2, 4, 7, 4, 2, 0, 2][st / 2]; marimba(d, t, deg(s, c + arp, 0), 0.04, ((st / 2) % 2 ? 0.3 : -0.3)); }
      if (st % 4 === 0) { const mm = melNote(st / 2, 1); if (mm) lead(d, t, mm.n, mm.dur * 1.2, 0.022, 'triangle', 5); }
      if (st % 4 === 2) hat(d, t, 0.01);
      break;
    }
    case 'battle': {
      if (st % 4 === 0) kick(d, t, 0.32);
      if (st === 4 || st === 12) snare(d, t, 0.12);
      hat(d, t, st % 2 ? 0.012 : 0.022);
      bass(d, t, deg(s, c, -2) + (st % 2 ? 12 : 0), six * 0.9, 0.1, 'sawtooth');
      if (st === 0 || st === 6 || st === 12) chord(s, c, 0).forEach((n, k) => brass(d, t, n, six * 1.5, 0.018, (k - 1) * 0.35));
      if (st % 2 === 0) { const mm = melNote(st / 2, 1); if (mm) lead(d, t, mm.n, mm.dur, 0.034, 'sawtooth', 5); }
      break;
    }
    case 'boss': {
      if (st % 4 === 0 || st === 14) kick(d, t, 0.36);
      if (st === 4 || st === 12) snare(d, t, 0.13);
      hat(d, t, st % 2 ? 0.01 : 0.02);
      bass(d, t, deg(s, c, -2) + (st % 4 === 2 ? 12 : 0), six * 0.9, 0.12, 'sawtooth');
      if (st === 0) { choir(d, t, chord(s, c, 0), s.beat * 4, 0.02); timpani(d, t, deg(s, c, -1)); }
      if (st === 8) timpani(d, t, deg(s, c, -1), 0.15);
      if (st % 2 === 0) { const mm = melNote(st / 2, 1); if (mm) brass(d, t, mm.n, mm.dur, 0.035); }
      break;
    }
    case 'anthem': {
      if (st === 0) { pad(d, t, chord(s, c, 0), s.beat * 4, 0.022, 1500); choir(d, t, chord(s, c, 1), s.beat * 4, 0.012); timpani(d, t, deg(s, c, -1), 0.16); }
      if (st === 0 || st === 8) bass(d, t, deg(s, c, -2), s.beat * 1.9, 0.09);
      if (st % 4 === 2) strings(d, t, deg(s, c + 4, 0), six * 2, 0.014, 0.3);
      if (st === 12) snare(d, t, 0.05);
      if (st % 2 === 0) { const mm = melNote(st / 2, 1); if (mm) brass(d, t, mm.n, mm.dur * 1.1, 0.032); }
      if (st % 8 === 4) bell(d, t, deg(s, c + 2, 2), 0.012, -0.3);
      break;
    }
    case 'ending': {
      if (st === 0) { pad(d, t, chord(s, c, 0), s.beat * 4, 0.02, 1100); strings(d, t, deg(s, c, -1), s.beat * 4, 0.012); }
      if (st === 0 || st === 8) bass(d, t, deg(s, c, -2), s.beat * 1.9, 0.07, 'sine');
      if (st % 2 === 0) marimba(d, t, deg(s, c + [0, 2, 4, 7][(st / 2) % 4], 0), 0.025);
      if (st % 4 === 0) { const mm = melNote(st / 2, 1); if (mm) lead(d, t, mm.n, mm.dur * 1.4, 0.025, 'triangle', 5); }
      break;
    }
  }
}

// ============================================================
//  学期ごとの曲（全9学期 × 6場面：地図・会話・準備・戦闘・ボス・大ボス）
//  学期ごとに「楽器のえらび方（パレット）」「調」「テンポ」を変え、場面ごとに「ドラムの強さ・アルペジオの細かさ・伴奏の厚み」を変える
//  英語の聞き取りをじゃましないよう、旋律は中音域、読み上げ中は自動で曲を下げる
// ============================================================
const kck = (d, t, v) => kick(d, t, v);
const PALS = {
  spring:     { lead: (d, t, n, dur, v) => lead(d, t, n, dur, v * 1.0, 'square', 3), arp: (d, t, n, v, pan) => marimba(d, t, n, v * 1.2, pan), pad: (d, t, ch, dur, v) => pad(d, t, ch, dur, v, 1400), bass: (d, t, n, dur, v) => bass(d, t, n, dur, v, 'triangle'), snareCl: true },
  autumn:     { lead: (d, t, n, dur, v) => lead(d, t, n, dur * 1.1, v * 0.9, 'triangle', 5), arp: (d, t, n, v, pan) => pluck(d, t, n, v, pan, 'triangle', 0.35), pad: (d, t, ch, dur, v) => ch.forEach(n => strings(d, t, n, dur, v * 0.7)), bass: (d, t, n, dur, v) => bass(d, t, n, dur, v, 'sine'), snareCl: false },
  winter:     { lead: (d, t, n, dur, v) => { bell(d, t, n + 12, v * 0.9, 0.2); lead(d, t, n, dur, v * 0.45, 'triangle', 4); }, arp: (d, t, n, v, pan) => pluck(d, t, n, v * 1.2, pan, 'triangle', 0.5), pad: (d, t, ch, dur, v) => ch.forEach(n => strings(d, t, n, dur, v * 0.6)), bass: (d, t, n, dur, v) => bass(d, t, n, dur, v * 0.8, 'sine'), snareCl: false },
  electro:    { lead: (d, t, n, dur, v) => lead(d, t, n, dur, v, 'sawtooth', 5), arp: (d, t, n, v, pan) => pluck(d, t, n, v * 0.8, pan, 'square', 0.08), pad: (d, t, ch, dur, v) => pad(d, t, ch, dur, v, 1900), bass: (d, t, n, dur, v) => bass(d, t, n, dur, v, 'sawtooth'), snareCl: true },
  tension:    { lead: (d, t, n, dur, v) => strings(d, t, n, dur, v * 1.1), arp: (d, t, n, v, pan) => pluck(d, t, n, v, pan, 'sawtooth', 0.07), pad: (d, t, ch, dur, v) => choir(d, t, ch, dur, v * 0.9), bass: (d, t, n, dur, v) => bass(d, t, n, dur, v, 'sawtooth'), snareCl: false, timp: true },
  melancholy: { lead: (d, t, n, dur, v) => { pluck(d, t, n, v * 1.5, 0, 'triangle', 0.6); strings(d, t, n, dur, v * 0.5); }, arp: (d, t, n, v, pan) => bell(d, t, n + 12, v * 0.7, pan), pad: (d, t, ch, dur, v) => ch.forEach(n => strings(d, t, n, dur, v * 0.6)), bass: (d, t, n, dur, v) => bass(d, t, n, dur, v * 0.9, 'sine'), snareCl: false },
  rock:       { lead: (d, t, n, dur, v) => lead(d, t, n, dur, v * 1.15, 'sawtooth', 4), arp: (d, t, n, v, pan) => { pluck(d, t, n, v * 1.1, pan, 'sawtooth', 0.1); pluck(d, t, n + 7, v * 0.8, pan, 'sawtooth', 0.1); }, pad: (d, t, ch, dur, v) => pad(d, t, ch, dur, v * 0.8, 1600), bass: (d, t, n, dur, v) => bass(d, t, n, dur, v * 1.1, 'sawtooth'), snareCl: false, heavy: true },
  orch:       { lead: (d, t, n, dur, v) => brass(d, t, n, dur, v), arp: (d, t, n, v, pan) => { pluck(d, t, n, v, pan, 'triangle', 0.3); }, pad: (d, t, ch, dur, v) => { ch.forEach(n => strings(d, t, n, dur, v * 0.6)); choir(d, t, ch, dur, v * 0.5); }, bass: (d, t, n, dur, v) => bass(d, t, n, dur, v, 'triangle'), snareCl: false, timp: true },
  epic:       { lead: (d, t, n, dur, v) => { brass(d, t, n, dur, v * 0.85); choir(d, t, [n], dur, v * 0.4); }, arp: (d, t, n, v, pan) => { bell(d, t, n + 12, v * 0.8, pan); }, pad: (d, t, ch, dur, v) => { ch.forEach(n => strings(d, t, n, dur, v * 0.55)); choir(d, t, ch.map(n => n + 12), dur, v * 0.6); }, bass: (d, t, n, dur, v) => bass(d, t, n, dur, v, 'triangle'), snareCl: false, timp: true },
};
const ROLE = { // drum: 0なし 1やわらかい 2ふつう 3重い 4最重、arp：16分の間隔、lead：旋律の音量
  map:   { drum: 1, arpEvery: 2, lead: 1.0, bpm: 1.0 },
  talk:  { drum: 0, arpEvery: 4, lead: 0.55, bpm: 0.92 },
  prep:  { drum: 2, arpEvery: 2, lead: 0.9, bpm: 1.12 },
  battle:{ drum: 3, arpEvery: 1, lead: 1.0, bpm: 1.32 },
  boss:  { drum: 4, arpEvery: 1, lead: 1.1, bpm: 1.42 },
  big:   { drum: 5, arpEvery: 1, lead: 1.15, bpm: 1.5 },
};
function tickPal(t, s, st, bar, c, six, d, melNote) {
  const P = PALS[s.pal], R = ROLE[s.role], dr = R.drum;
  const dv = 0.2 + dr * 0.06;
  // ドラム
  if (dr >= 1 && st % 8 === 0) kick(d, t, 0.16 + dr * 0.03);
  if (dr >= 2 && st % 4 === 0 && st % 8 !== 0) kick(d, t, 0.2 + dr * 0.03);
  if (dr >= 3 && (st === 4 || st === 12)) { snare(d, t, 0.06 + dr * 0.012); if (P.snareCl) clap(d, t, 0.03); }
  if (dr >= 1 && (dr === 1 ? st % 4 === 2 : st % 2 === 0 || dr >= 3)) hat(d, t, 0.008 + dr * 0.004, st % 8 === 6 && dr >= 3);
  if (dr >= 4 && (st === 14 || st === 15)) snare(d, t, 0.05);
  if (dr >= 4 && P.heavy && (st === 10)) kick(d, t, 0.3);
  if (dr >= 3 && P.timp && st === 0) timpani(d, t, deg(s, c, -1), 0.14 + dr * 0.02);
  if (dr >= 5 && st === 8) timpani(d, t, deg(s, c, -1), 0.14);
  // 低音
  if (R.arpEvery >= 2 && dr <= 2) { if (st === 0 || st === 8) P.bass(d, t, deg(s, c, -2), s.beat * 1.8, 0.075); }
  else { if (st % 2 === 0) P.bass(d, t, deg(s, c, -2) + (st % 8 === 6 || (dr >= 4 && st % 4 === 2) ? 12 : 0), six * 1.8, 0.075 + dr * 0.01); }
  // 和音
  if (st === 0) P.pad(d, t, chord(s, c, 0), s.beat * 4, 0.014 + dr * 0.002);
  // アルペジオ（和音の音を順に）
  if (st % R.arpEvery === 0) { const k = [0, 2, 4, 7, 4, 2, 0, 2][(st / R.arpEvery) % 8]; P.arp(d, t, deg(s, c + k, 0), 0.034, ((st / R.arpEvery) % 2 ? 0.3 : -0.3)); }
  // 旋律
  if (R.arpEvery >= 4 ? st % 4 === 0 : st % 2 === 0) { const mm = melNote(st / 2, 1); if (mm) P.lead(d, t, mm.n, mm.dur, 0.034 * R.lead); }
  if (s.role === 'map' && st === 0 && bar % 2 === 0) bell(d, t, deg(s, c + 4, 2), 0.012, 0.4);
}
// 学期ごとの曲を作る
const TERM_MUSIC = {
  g1t1: { pal: 'spring', root: 60, scale: MAJOR, bpm: 108 }, g1t2: { pal: 'autumn', root: 57, scale: DORIAN, bpm: 100 }, g1t3: { pal: 'winter', root: 62, scale: MAJOR, bpm: 90 },
  g2t1: { pal: 'electro', root: 52, scale: DORIAN, bpm: 112 }, g2t2: { pal: 'tension', root: 50, scale: HARM, bpm: 104 }, g2t3: { pal: 'melancholy', root: 55, scale: MINOR, bpm: 84 },
  g3t1: { pal: 'rock', root: 52, scale: MINOR, bpm: 118 }, g3t2: { pal: 'orch', root: 50, scale: HARM, bpm: 106 }, g3t3: { pal: 'epic', root: 57, scale: MAJOR, bpm: 96 },
};
const ROLE_PROG = { map: [0, 5, 3, 4, 0, 5, 1, 4], talk: [0, 3, 4, 0, 5, 3, 1, 4], prep: [0, 6, 3, 0, 0, 6, 3, 4], battle: [0, 0, 6, 6, 5, 5, 6, 4], boss: [0, 5, 6, 4, 0, 5, 3, 4], big: [0, 5, 3, 6, 0, 5, 4, 4] };
Object.entries(TERM_MUSIC).forEach(([term, tm], ti) => Object.keys(ROLE).forEach((role, ri) => {
  const minorish = tm.scale === MINOR || tm.scale === HARM;
  const rootShift = role === 'big' ? -4 : role === 'boss' ? -2 : 0;
  SONGS[`${term}_${role}`] = { bpm: Math.round(tm.bpm * ROLE[role].bpm), root: tm.root + rootShift, scale: (role === 'boss' || role === 'big') && !minorish ? HARM : tm.scale, prog: ROLE_PROG[role], style: 'pal', pal: tm.pal, role, seed: 300 + ti * 10 + ri };
}));
// いまの学期の曲に読みかえる（talk → その学期の会話曲、など）
let TERMSONGS = null;
export function setTermSongs(songs) { TERMSONGS = songs || null; }
const ALIASES = { talk: 'talk', town: 'map', prep: 'prep', battle: 'battle', gate: 'gate', boss: 'boss', bigboss: 'bigboss' };
export function resolveSong(name) { if (TERMSONGS && ALIASES[name]) return TERMSONGS[ALIASES[name]] || name; return name; }
function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
// 戦闘・ボス・壁・準備クエストの曲かどうか（設定「戦闘中のBGMを消す」の対象）
const isBattleSong = n => /(^|_)(battle|boss|bigboss|big|gate|prep)(_|$)/.test(String(n));
export function play(name0) {
  const name = resolveSong(name0);
  if (!ctx) return;
  // 設定で戦闘中の BGM を消しているときは、戦闘の曲に切りかわる所で止める（読み上げを聞き取りやすくする）。戦闘が終わって別の曲になれば、また鳴る
  if (S.settings.battleBgmOff && isBattleSong(name)) { if (songName !== '__off') { stopTimer(); try { bgmG.gain.cancelScheduledValues(ctx.currentTime); bgmG.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12); } catch (e) { } song = null; songName = '__off'; } return; }
  if (songName === name) return;
  songName = name; song = compose(SONGS[name] || SONGS.town); step = 0; nextT = ctx.currentTime + 0.12;
  // 曲の変わり目：前の音をすばやく絞る
  bgmG.gain.cancelScheduledValues(ctx.currentTime); bgmG.gain.setValueAtTime(0.0001, ctx.currentTime); bgmG.gain.linearRampToValueAtTime(0.34 * S.settings.bgm, ctx.currentTime + 0.4);
  stopTimer();
  timer = setInterval(() => {
    if (!ctx || !song) return;
    const six = song.beat / 4;
    if (nextT < ctx.currentTime - 0.2) nextT = ctx.currentTime + 0.05; // 遅れたら飛ばす
    while (nextT < ctx.currentTime + 0.35) { try { tick(nextT); } catch (e) { if (window.__THZ_DEBUG) console.error('tick', songName, e.message); } nextT += six; step++; }
  }, 30);
}
export function stop() { songName = null; song = null; stopTimer(); }
export const playing = () => songName;
export const songNames = () => Object.keys(SONGS);

// ---------- 効果音 ----------
const SE = {
  tap() { const t = ctx.currentTime; pluck(seG, t, 84, 0.05, 0, 'triangle', 0.06); },
  select() { const t = ctx.currentTime; pluck(seG, t, 79, 0.05, 0, 'square', 0.05); pluck(seG, t + 0.04, 86, 0.04, 0, 'square', 0.06); },
  // 正解：明るく上がる2音＋きらめき
  ok() { const t = ctx.currentTime; pluck(seG, t, 84, 0.13, 0, 'square', 0.12); pluck(seG, t + 0.08, 91, 0.14, 0, 'square', 0.28); [96, 100, 103].forEach((n, i) => bell(seG, t + 0.12 + i * 0.04, n, 0.07, (i - 1) * 0.4)); },
  // 不正解：低いブザーと鈍い衝撃
  ng() { const t = ctx.currentTime; const g = ctx.createGain(); env(g, t, 0.005, 0.2, 0.42); g.connect(seG); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.connect(g); osc('sawtooth', 110, t, t + 0.45, f); osc('sawtooth', 116.5, t, t + 0.45, f); kick(seG, t, 0.35); },
  // 撃破：爆発（ノイズ）＋上昇音
  kill() { const t = ctx.currentTime; const nz = noiseSrc(t, 1.2), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(3000, t); f.frequency.exponentialRampToValueAtTime(120, t + 1.1); env(g, t, 0.005, 0.45, 1.1); nz.connect(f); f.connect(g); g.connect(seG); kick(seG, t, 0.6); kick(seG, t + 0.09, 0.4); const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(220, t + 0.15); o.frequency.exponentialRampToValueAtTime(1760, t + 0.7); env(og, t + 0.15, 0.02, 0.06, 0.6); o.connect(og); og.connect(seG); o.start(t + 0.15); o.stop(t + 0.8); },
  hit() { const t = ctx.currentTime; kick(seG, t, 0.4); const nz = noiseSrc(t, 0.15), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'highpass'; f.frequency.value = 1500; env(g, t, 0.001, 0.12, 0.1); nz.connect(f); f.connect(g); g.connect(seG); },
  crit() { SE.hit(); const t = ctx.currentTime; [88, 95, 100].forEach((n, i) => pluck(seG, t + i * 0.04, n, 0.05, 0, 'square', 0.12)); },
  hurt() { const t = ctx.currentTime; const g = ctx.createGain(); env(g, t, 0.003, 0.18, 0.25); g.connect(seG); const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.25); o.connect(g); o.start(t); o.stop(t + 0.3); },
  dodge() { const t = ctx.currentTime; const nz = noiseSrc(t, 0.25), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(800, t); f.frequency.exponentialRampToValueAtTime(5000, t + 0.2); env(g, t, 0.01, 0.12, 0.2); nz.connect(f); f.connect(g); g.connect(seG); },
  charge() { const t = ctx.currentTime; const g = ctx.createGain(); env(g, t, 0.3, 0.06, 0.4); g.connect(seG); const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(440, t + 0.6); o.connect(g); o.start(t); o.stop(t + 0.75); },
  level() { const t = ctx.currentTime; [72, 76, 79, 84, 88, 91, 96].forEach((n, i) => pluck(seG, t + i * 0.07, n, 0.06, 0, 'square', 0.25)); bell(seG, t + 0.5, 96, 0.06); },
  coin() { const t = ctx.currentTime; pluck(seG, t, 88, 0.05, 0, 'square', 0.06); pluck(seG, t + 0.07, 95, 0.05, 0, 'square', 0.2); },
  gate() { const t = ctx.currentTime; timpani(seG, t, 38, 0.35); [62, 66, 69, 74].forEach((n, i) => brass(seG, t + 0.1 + i * 0.12, n, 0.5, 0.05)); },
  win() { const t = ctx.currentTime; [[72, 0], [72, 0.12], [72, 0.24], [76, 0.36], [79, 0.6], [84, 0.84]].forEach(([n, o]) => brass(seG, t + o, n, o > 0.7 ? 0.9 : 0.12, 0.06)); [60, 64, 67].forEach(n => strings(seG, t + 0.84, n, 1.0, 0.03)); },
  lose() { const t = ctx.currentTime; [67, 63, 60, 55].forEach((n, i) => strings(seG, t + i * 0.25, n, 0.5, 0.04)); },
  roar() { const t = ctx.currentTime; const nz = noiseSrc(t, 1), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(1200, t + 0.4); f.frequency.linearRampToValueAtTime(200, t + 1); env(g, t, 0.1, 0.25, 0.9); nz.connect(f); f.connect(g); g.connect(seG); timpani(seG, t, 33, 0.3); },
  blip() { const t = ctx.currentTime; pluck(seG, t, 90 + Math.floor(Math.random() * 4), 0.012, 0, 'square', 0.03); },
  combo(n = 1) { const t = ctx.currentTime; pluck(seG, t, 79 + Math.min(n, 12) * 2, 0.05, 0, 'square', 0.1); },
  heal() { const t = ctx.currentTime; [72, 79, 84, 91].forEach((n, i) => bell(seG, t + i * 0.08, n, 0.04)); },
  page() { const t = ctx.currentTime; const nz = noiseSrc(t, 0.12), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = 3000; env(g, t, 0.01, 0.05, 0.1); nz.connect(f); f.connect(g); g.connect(seG); },
};
export function sfx(name, ...a) { if (!ctx || !SE[name]) return; try { SE[name](...a); } catch (e) { } }
