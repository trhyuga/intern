// ============================================================
//  音（Web Audio でその場で合成。音源ファイルは使わない）
//  BGM：曲ごとに調・テンポ・和音進行・旋律を持ち、
//        「探索」「戦闘」「ボス」の3つの層を重ねたり外したりして盛り上げる
//  効果音：銃・剣・魔法・敵・足音。敵の音は左右に振って、どこにいるか耳でわかるように
//  iPhone で他のアプリから戻った時に音が止まる問題は、internU の audio.js と同じやり方で直す
// ============================================================
import { IOS, seeded } from './core.js?v=35';

const midi = n => 440 * Math.pow(2, (n - 69) / 12);
let ctx = null, master = null, bgmG = null, seG = null, rev = null, noiseBuf = null;
let layerG = [], layerTarget = [1, 0, 0];
let song = null, songName = null, timer = null, step = 0, nextT = 0, songStart = 0;
let vol = { bgm: 0.8, se: 0.9 };
try { const v = JSON.parse(localStorage.getItem('ashen_vol') || 'null'); if (v && typeof v.bgm === 'number') vol = v; } catch (e) { }
let wasAway = false;

document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) { wasAway = true; try { if (ctx.state === 'running') ctx.suspend(); } catch (e) { } }
  else { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => { }); } catch (e) { } }
});
window.addEventListener('pagehide', () => { wasAway = true; });
// 「戻る」でページが復元された時（bfcache）も、離れていた扱いにする
window.addEventListener('pageshow', e => { if (e.persisted) wasAway = true; });

// マナーモード（消音スイッチ）中も鳴らすか。Safari の Audio Session API（navigator.audioSession）がある時だけ効く
let silentPlay = false;
export function setSilentPlay(on) {
  silentPlay = !!on;
  try { if (navigator.audioSession) navigator.audioSession.type = silentPlay ? 'playback' : 'auto'; } catch (e) { }
}
export const audioSessionSupported = () => !!navigator.audioSession;

function rebuild() {
  const n = songName;
  stopTimer();
  try { ctx.close(); } catch (e) { }
  ctx = null; song = null; songName = null;
  init();
  if (n) play(n);
}

export function init(gesture) {
  if (ctx) {
    if (gesture && (wasAway || ctx.state === 'interrupted' || ctx.state === 'closed')) {
      wasAway = false;
      if (IOS || ctx.state !== 'running') { rebuild(); return; }
    }
    if (ctx.state !== 'running' && ctx.state !== 'closed') { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => { }); } catch (e) { } }
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  setSilentPlay(silentPlay);
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(ctx.destination);
  master = ctx.createGain(); master.gain.value = 0.85; master.connect(comp);
  bgmG = ctx.createGain(); bgmG.gain.value = 0.36 * vol.bgm; bgmG.connect(master);
  seG = ctx.createGain(); seG.gain.value = 0.6 * vol.se; seG.connect(master);
  rev = ctx.createConvolver();
  const len = ctx.sampleRate * 2.8, b = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  rev.buffer = b; const wet = ctx.createGain(); wet.gain.value = 0.38; rev.connect(wet); wet.connect(master);
  bgmG.connect(rev);
  const sw = ctx.createGain(); sw.gain.value = 0.18; seG.connect(sw); sw.connect(rev);
  layerG = [0, 1, 2].map(i => { const g = ctx.createGain(); g.gain.value = layerTarget[i]; g.connect(bgmG); return g; });
  const nl = ctx.sampleRate; noiseBuf = ctx.createBuffer(1, nl, ctx.sampleRate);
  const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nl; i++) nd[i] = Math.random() * 2 - 1;
  ctx.onstatechange = () => { if (ctx && ctx.state === 'interrupted') wasAway = true; };
}

export function setVolume(bgm, se) {
  vol = { bgm, se };
  try { localStorage.setItem('ashen_vol', JSON.stringify(vol)); } catch (e) { }
  if (!ctx) return;
  bgmG.gain.setTargetAtTime(0.36 * bgm, ctx.currentTime, 0.1);
  seG.gain.setTargetAtTime(0.6 * se, ctx.currentTime, 0.1);
}
export const getVolume = () => ({ ...vol });

// ---------- 楽器 ----------
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + a + d); }
function out(node, d, pan) {
  if (pan && ctx.createStereoPanner) { const s = ctx.createStereoPanner(); s.pan.value = pan; node.connect(s); s.connect(d); }
  else node.connect(d);
}
function osc(type, f, t, end, dest, det = 0) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(dest); o.start(t); o.stop(end); return o; }

function pad(d, t, notes, dur, v = 0.05, bright = 1100) {
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(bright * 0.5, t); f.frequency.linearRampToValueAtTime(bright, t + dur * 0.5); f.frequency.linearRampToValueAtTime(bright * 0.6, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(1.0, dur * 0.3)); g.gain.setValueAtTime(v, t + dur * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.5);
  f.connect(g); g.connect(d);
  notes.forEach(n => [-7, 7].forEach(det => osc('sawtooth', midi(n), t, t + dur + 0.6, f, det)));
}
function strings(d, t, n, dur, v = 0.035, pan = 0, att = 0.03) {
  const g = ctx.createGain(), f = ctx.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = 2600;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + att); g.gain.setValueAtTime(v * 0.85, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.15);
  [-8, 0, 8].forEach(det => osc('sawtooth', midi(n), t, t + dur + 0.2, f, det));
  f.connect(g); out(g, d, pan);
}
function brass(d, t, n, dur, v = 0.05, pan = 0) {
  const g = ctx.createGain(), f = ctx.createBiquadFilter(), g2 = ctx.createGain(); g2.gain.value = 0.35;
  f.type = 'lowpass'; f.Q.value = 1.3; f.frequency.setValueAtTime(400, t); f.frequency.linearRampToValueAtTime(2800, t + 0.07); f.frequency.linearRampToValueAtTime(1400, t + Math.min(0.5, dur));
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.05); g.gain.setValueAtTime(v * 0.8, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.2);
  osc('sawtooth', midi(n), t, t + dur + 0.25, f); const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = midi(n); o2.detune.value = 5; o2.connect(g2); g2.connect(f); o2.start(t); o2.stop(t + dur + 0.25);
  f.connect(g); out(g, d, pan);
}
function choir(d, t, notes, dur, v = 0.035) {
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.8, dur * 0.35)); g.gain.setValueAtTime(v, t + dur * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.6);
  g.connect(d);
  [[700, 6, 1], [1150, 7, 0.65], [2600, 9, 0.22]].forEach(([fq, q, a]) => {
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fq; f.Q.value = q; const fg = ctx.createGain(); fg.gain.value = a; f.connect(fg); fg.connect(g);
    notes.forEach(n => [-9, 9].forEach(det => osc('sawtooth', midi(n), t, t + dur + 0.7, f, det)));
  });
}
function harp(d, t, n, v = 0.05, pan = 0) {
  const g = ctx.createGain(); env(g, t, 0.003, v, 1.5); out(g, d, pan);
  [[1, 'triangle', 1], [2, 'sine', 0.35], [3, 'sine', 0.1]].forEach(([k, ty, a]) => { const og = ctx.createGain(); og.gain.value = a; og.connect(g); osc(ty, midi(n) * k, t, t + 1.6, og); });
}
function harpsi(d, t, n, v = 0.035, pan = 0) {
  const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 300;
  env(g, t, 0.002, v, 0.45); f.connect(g); out(g, d, pan);
  osc('square', midi(n), t, t + 0.5, f); osc('sawtooth', midi(n + 12), t, t + 0.5, f, 3);
}
function bass(d, t, n, dur, v = 0.12) {
  const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
  env(g, t, 0.01, v, dur); f.connect(g); g.connect(d);
  osc('triangle', midi(n), t, t + dur + 0.1, f); osc('sawtooth', midi(n), t, t + dur + 0.1, f, 6);
}
function lead(d, t, n, dur, v = 0.05) {
  const g = ctx.createGain(), f = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), lg = ctx.createGain();
  f.type = 'lowpass'; f.frequency.value = 2400;
  lfo.frequency.value = 5.3; lg.gain.value = 5; lfo.connect(lg);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.06); g.gain.setValueAtTime(v * 0.85, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.25);
  const o = osc('sawtooth', midi(n), t, t + dur + 0.3, f); lg.connect(o.frequency);
  const o2 = osc('triangle', midi(n + 12), t, t + dur + 0.3, f);
  lfo.start(t); lfo.stop(t + dur + 0.3);
  f.connect(g); g.connect(d);
}
function flute(d, t, n, dur, v = 0.04) {
  const g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
  lfo.frequency.value = 5; lg.gain.value = 3; lfo.connect(lg);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.08); g.gain.setValueAtTime(v * 0.9, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.3);
  const o = osc('sine', midi(n), t, t + dur + 0.35, g); lg.connect(o.frequency);
  const nz = noiseSrc(t, dur + 0.3); const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = midi(n) * 2; nf.Q.value = 8; const ng = ctx.createGain(); ng.gain.value = 0.25; nz.connect(nf); nf.connect(ng); ng.connect(g);
  lfo.start(t); lfo.stop(t + dur + 0.35);
  g.connect(d);
}
function noiseSrc(t, dur) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(t, Math.random() * 0.5); s.stop(t + dur); return s; }
function timpani(d, t, n, v = 0.25) {
  const g = ctx.createGain(); env(g, t, 0.004, v, 1.1); g.connect(d);
  const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(midi(n) * 1.5, t); o.frequency.exponentialRampToValueAtTime(midi(n), t + 0.08); o.connect(g); o.start(t); o.stop(t + 1.2);
  const nz = noiseSrc(t, 0.2), f = ctx.createBiquadFilter(), ng = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 900; env(ng, t, 0.002, v * 0.4, 0.12); nz.connect(f); f.connect(ng); ng.connect(d);
}
function taiko(d, t, v = 0.3) {
  const g = ctx.createGain(); env(g, t, 0.003, v, 0.5); g.connect(d);
  const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.3); o.connect(g); o.start(t); o.stop(t + 0.6);
}
function snare(d, t, v = 0.12) {
  const nz = noiseSrc(t, 0.2), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = 2200; f.Q.value = 0.7; env(g, t, 0.002, v, 0.14); nz.connect(f); f.connect(g); g.connect(d);
}
function hat(d, t, v = 0.03) {
  const nz = noiseSrc(t, 0.06), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'highpass'; f.frequency.value = 7000; env(g, t, 0.001, v, 0.04); nz.connect(f); f.connect(g); g.connect(d);
}
function bell(d, t, n, v = 0.04) {
  const g = ctx.createGain(); env(g, t, 0.002, v, 2.4); g.connect(d);
  [[1, 1], [2.76, 0.4], [5.4, 0.18]].forEach(([k, a]) => { const og = ctx.createGain(); og.gain.value = a; og.connect(g); osc('sine', midi(n) * k, t, t + 2.5, og); });
}

// ---------- 曲の定義 ----------
// scale：音階（半音の差）、prog：小節ごとの和音（音階の度数、0始まり）
const MINOR = [0, 2, 3, 5, 7, 8, 10], HARM = [0, 2, 3, 5, 7, 8, 11], DORIAN = [0, 2, 3, 5, 7, 9, 10], MAJOR = [0, 2, 4, 5, 7, 9, 11], PHRYG = [0, 1, 3, 5, 7, 8, 10];
const MIXO = [0, 2, 4, 5, 7, 9, 10];
// 勇敢な冒険の曲：長調・ミクソリディア、終盤はヒロイックな短調（i–♭VI–♭VII）。style 'hero' はファンファーレの旋律と行進の太鼓
const SONGS = {
  title:   { bpm: 84,  root: 50, scale: MAJOR, prog: [0, 4, 5, 3, 0, 4, 3, 4], style: 'hero', seed: 3 },
  camp:    { bpm: 92,  root: 55, scale: MIXO,  prog: [0, 6, 3, 0, 0, 6, 3, 4], style: 'calm', seed: 8 },
  tutorial:{ bpm: 112, root: 52, scale: MAJOR, prog: [0, 3, 4, 0, 5, 3, 4, 4], style: 'hero', seed: 12 },
  ch1:     { bpm: 132, root: 50, scale: MAJOR, prog: [0, 4, 5, 3, 0, 4, 3, 4], style: 'hero', seed: 21 },
  ch2:     { bpm: 120, root: 50, scale: MINOR, prog: [0, 5, 2, 6, 0, 5, 6, 6], style: 'hero', seed: 33 },
  ch3:     { bpm: 126, root: 52, scale: MIXO,  prog: [0, 6, 3, 0, 0, 6, 3, 4], style: 'hero', seed: 44 },
  ch4:     { bpm: 138, root: 47, scale: MINOR, prog: [0, 5, 6, 0, 3, 5, 6, 6], style: 'hero', seed: 55 },
  ch5:     { bpm: 140, root: 45, scale: MINOR, prog: [0, 5, 2, 6, 0, 5, 6, 6], style: 'hero', seed: 66 },
  boss:    { bpm: 150, root: 50, scale: MINOR, prog: [0, 5, 6, 0, 0, 5, 6, 6], style: 'hero', seed: 77 },
  final:   { bpm: 156, root: 45, scale: MINOR, prog: [0, 5, 2, 6, 3, 5, 6, 6], style: 'hero', seed: 88 },
  ending:  { bpm: 76,  root: 55, scale: MAJOR, prog: [0, 4, 5, 3, 0, 4, 3, 4], style: 'epic', seed: 99 },
  trueend: { bpm: 70,  root: 57, scale: MAJOR, prog: [0, 5, 3, 4, 0, 2, 3, 4], style: 'epic', seed: 111 },
  gameover:{ bpm: 64,  root: 48, scale: MINOR, prog: [0, 5, 3, 6],            style: 'calm', seed: 5 },
  // オープニング専用：映像の場面に合わせて小節ごとに書いた曲（96 BPM、1小節 2.5 秒）
  opening: { bpm: 96,  root: 50, scale: MINOR, prog: new Array(40).fill(0),   style: 'opening', seed: 1 },
  // 題字のあとに長く響く和音
  opfinale:{ bpm: 60,  root: 50, scale: MAJOR, prog: new Array(8).fill(0),    style: 'finale', seed: 1 },
};
// ファンファーレの型（1小節8つの8分音符。数＝和音の根音からの音階の段、null＝前の音をのばす）
const FANFARES = [
  [0, null, 2, 4, 7, null, null, 4],     // 駆け上がる（ド・ミ・ソ・ド）
  [4, null, 4, 5, 4, null, 2, null],     // 呼びかけ
  [7, null, 6, 4, 5, null, 4, null],     // 高みから降りる
  [0, 2, 4, null, 4, null, 2, 0],        // 歩み
  [4, null, null, 2, 4, null, 7, null],  // 跳ぶ
];

// 旋律は曲ごとに乱数の種で一度だけ作り、何度鳴らしても同じ旋律になるようにする
function compose(def) {
  const r = seeded(def.seed);
  if (def.style === 'hero') {
    const order = [0, 1, 0, 2, 0, 1, 3, 4].map(k => (k + Math.floor(r() * 2) * (k === 1 ? 3 : 0)) % FANFARES.length);
    const mel = [], len = [];
    for (let b2 = 0; b2 < def.prog.length; b2++) {
      const row = b2 === def.prog.length - 1 ? [0, null, null, null, 4, null, null, null] : FANFARES[order[b2 % order.length]].slice();
      mel.push(row);
      // 音の長さ（次の音まで）
      const L = row.map((v, i) => { if (v === null) return 0; let n = 1; while (i + n < 8 && row[i + n] === null) n++; return n; });
      len.push(L);
    }
    return { ...def, mel, len, beat: 60 / def.bpm };
  }
  const mel = [];
  const bars = def.prog.length;
  // 2小節で1つの動機を作り、繰り返しながら少し変える
  const motif = [];
  for (let i = 0; i < 8; i++) motif.push(r() < 0.7 ? Math.floor(r() * 5) - 1 : null);
  for (let b = 0; b < bars; b++) {
    const row = [];
    for (let i = 0; i < 8; i++) {
      let m = motif[i];
      if (m !== null && b % 2 === 1 && r() < 0.4) m += Math.floor(r() * 3) - 1;
      row.push(m);
    }
    if (b === bars - 1) { row[6] = 0; row[7] = null; }
    mel.push(row);
  }
  return { ...def, mel, beat: 60 / def.bpm };
}

function deg(s, d, oct = 0) { const n = s.scale.length; const o = Math.floor(d / n); const i = ((d % n) + n) % n; return s.root + s.scale[i] + 12 * (o + oct); }
function chord(s, d, oct = 0) { return [deg(s, d, oct), deg(s, d + 2, oct), deg(s, d + 4, oct)]; }

// 16分音符ごとに呼ばれる
function tick(t) {
  const s = song; if (!s) return;
  const st = step % 16, bar = Math.floor(step / 16) % s.prog.length, cyc = Math.floor(step / 16 / s.prog.length);
  const c = s.prog[bar], six = s.beat / 4;
  const L0 = layerG[0], L1 = layerG[1], L2 = layerG[2];
  const on1 = layerTarget[1] > 0.01, on2 = layerTarget[2] > 0.01;
  const style = s.style;
  if (style === 'hero') { tickHero(t, s, st, bar, cyc, c, six, L0, L1, L2, on1, on2); return; }
  if (style === 'opening') { tickOpening(t, s, st, Math.floor(step / 16), L0); return; }
  if (style === 'finale') { if (step === 0) tickFinale(t, L0); return; }
  // 層0：和音・アルペジオ・旋律
  if (st === 0) {
    if (style === 'calm') pad(L0, t, chord(s, c, 0), s.beat * 4, 0.03, 900);
    else pad(L0, t, chord(s, c, -1), s.beat * 4, style === 'dark' ? 0.04 : 0.032, style === 'dark' ? 700 : 1200);
    bass(L0, t, deg(s, c, -2), s.beat * 4 * 0.9, style === 'calm' ? 0.06 : 0.09);
    if (style === 'epic') choir(L0, t, chord(s, c, 0), s.beat * 4, 0.022);
  }
  if (style === 'calm') {
    if (st % 4 === 0) harp(L0, t, chord(s, c, 1)[(st / 4) % 3], 0.04, (st / 8 - 0.5) * 0.5);
  } else if (style === 'epic') {
    if (st % 2 === 0) harp(L0, t, chord(s, c, 1)[[0, 1, 2, 1, 0, 2, 1, 2][st / 2]], 0.026, 0.3);
  } else {
    if (st % 2 === 0) harpsi(L0, t, chord(s, c, 1)[[0, 1, 2, 1, 2, 1, 0, 1][st / 2]] + (st === 14 ? 12 : 0), 0.022, -0.25);
  }
  if (st % 2 === 0 && (cyc % 2 === 1 || style === 'epic' || style === 'calm')) {
    const m = s.mel[bar][st / 2];
    if (m !== null) {
      const n = deg(s, c + m, style === 'dark' ? 1 : 1);
      if (style === 'calm') flute(L0, t, n, s.beat * 0.9, 0.035);
      else if (style === 'epic') strings(L0, t, n, s.beat * 0.95, 0.03, 0, 0.12);
      else if (!on1) flute(L0, t, n, s.beat * 0.8, 0.028);
    }
  }
  if (style === 'dark' && st === 8 && bar % 2 === 0) bell(L0, t, deg(s, c, 1), 0.03);
  // 層1：戦闘（刻む弦、太鼓、金管の旋律）
  if (on1) {
    if (st % 2 === 0) strings(L1, t, deg(s, c, -1) + (st % 4 === 2 ? 7 : 0), six * 1.6, 0.03, 0.3);
    if (st % 4 === 0) taiko(L1, t, st === 0 ? 0.36 : 0.22);
    if (st === 4 || st === 12) snare(L1, t, 0.12);
    if (st % 2 === 1) hat(L1, t, 0.025);
    if (st === 0) bass(L1, t, deg(s, c, -2), s.beat * 0.9, 0.1);
    if (st === 8) bass(L1, t, deg(s, c, -2), s.beat * 0.9, 0.08);
    if (st % 2 === 0) { const m = s.mel[bar][st / 2]; if (m !== null) brass(L1, t, deg(s, c + m, 0), s.beat * 0.45, 0.045, -0.15); }
  }
  // 層2：ボス（合唱、ティンパニ、高い旋律）
  if (on2) {
    if (st === 0) choir(L2, t, chord(s, c, 0), s.beat * 4, 0.03);
    if (st === 0 || st === 6 || st === 10) timpani(L2, t, deg(s, 0, -2), 0.25);
    if (st >= 12) snare(L2, t, 0.05 + (st - 12) * 0.02);
    if (st % 2 === 0) { const m = s.mel[(bar + 1) % s.prog.length][st / 2]; if (m !== null) lead(L2, t, deg(s, c + m, 1), s.beat * 0.4, 0.03); }
  }
}

// ---------- オープニングの曲 ----------
// 音は MIDI の番号（D3=50、D4=62）。null は前の音をのばす
const D_ = 38, A_ = 45;
// 英雄の主題（8分音符×8／小節）：ニ長調 D → Bm → G → A
const HERO = [
  [62, null, 69, null, null, null, 66, 67],
  [69, null, null, 71, 69, null, 66, null],
  [67, null, 71, null, 74, null, null, null],
  [73, null, null, 71, 69, null, null, null],
];
const HERO_CH = [[50, 54, 57], [47, 50, 54], [43, 47, 50], [45, 49, 52]];
// 廃墟の嘆き（笛）：変ロ長調 → ト短調 → ヘ長調
const LAMENT = [[77, null, null, null, 76, null, 74, null], [72, null, null, null, null, null, 69, null], [70, null, null, 72, 74, null, null, null]];
const LAMENT_CH = [[46, 50, 53], [43, 46, 50], [41, 45, 48]];
const lenOf = (row, i) => { let n = 1; while (i + n < 8 && row[i + n] === null) n++; return n; };

function tickOpening(t, s, st, bar, L) {
  const b = s.beat, e8 = st / 2, on8 = st % 2 === 0;
  // ① 夜明けの王都（0〜2小節）：低い持続音、ハープの分散和音、遠くで鳴るホルンの主題
  if (bar <= 2) {
    const ch = [[50, 54, 57], [47, 50, 54], [43, 47, 50]][bar];
    if (st === 0) { pad(L, t, ch, b * 4, 0.022, 900); bass(L, t, ch[0] - 12, b * 4, 0.06); }
    if (on8) harp(L, t, ch[[0, 1, 2, 1, 0, 2, 1, 2][e8]] + 12 + (e8 === 4 ? 12 : 0), 0.02, (e8 % 2 ? 0.3 : -0.3));
    if (bar === 0 && st === 0) bell(L, t, 74, 0.03);
    const row = HERO[bar]; if (on8 && row[e8] !== null) brass(L, t, row[e8] - 12, b * 0.5 * lenOf(row, e8) * 0.95, 0.026, -0.15);
    return;
  }
  // ② 空が裂ける（3〜4小節）：不穏な低音、震える弦、ティンパニの連打が高まる
  if (bar <= 4) {
    const ch = bar === 3 ? [46, 50, 53] : [45, 49, 52, 55];
    if (st === 0) { pad(L, t, ch, b * 4, 0.03, 700); bass(L, t, D_ - 12 + (bar === 4 ? 7 : 8), b * 4, 0.12); }
    if (st % 2 === 0) strings(L, t, ch[st / 2 % ch.length] + 12, b * 0.45, 0.014 + (bar - 3) * 0.008 + st * 0.0006, st % 4 ? 0.25 : -0.25, 0.01);
    if (bar === 4) timpani(L, t, A_ - 12, 0.05 + st * 0.012);
    return;
  }
  // ③ 燃える大通り・魔物の行進（5〜7小節）：ニ短調の行進。低弦の刻み、太鼓、金管の一撃
  if (bar <= 7) {
    const roots = [50, 46, 45], r0 = roots[bar - 5];
    const ch = bar === 5 ? [50, 53, 57] : bar === 6 ? [46, 50, 53] : [45, 49, 52];
    if (st === 0) { pad(L, t, ch, b * 4, 0.024, 1000); brass(L, t, ch[0], b * 0.9, 0.045); brass(L, t, ch[1], b * 0.9, 0.035, 0.2); brass(L, t, ch[2], b * 0.9, 0.03, -0.2); }
    if (on8) strings(L, t, r0 - 12 + (e8 >= 6 ? 7 : 0), b * 0.42, 0.03, 0, 0.01);
    if (st === 0 || st === 6 || st === 8) taiko(L, t, st === 0 ? 0.42 : 0.3);
    if (st === 12) snare(L, t, 0.12);
    if (st === 14 || st === 15) snare(L, t, 0.06);
    if (on8) bass(L, t, r0 - 24, b * 0.45, 0.1);
    // 魔王の影：半音でうごめく低い金管
    if (bar === 6 && (st === 8 || st === 12)) brass(L, t, st === 8 ? 51 : 50, b * 0.9, 0.04, 0);
    return;
  }
  // ④ 煙の残る明け方（8〜10小節）：合唱と、嘆きの笛。太鼓は止む
  if (bar <= 10) {
    const k = bar - 8, ch = LAMENT_CH[k], row = LAMENT[k];
    if (st === 0) { choir(L, t, ch, b * 4, 0.026); bass(L, t, ch[0] - 12, b * 4, 0.07); }
    if (st % 4 === 0) harp(L, t, ch[(st / 4) % 3] + 12, 0.016, 0.2);
    if (on8 && row[e8] !== null) flute(L, t, row[e8] - 12, b * 0.5 * lenOf(row, e8) * 0.95, 0.04);
    return;
  }
  // ⑤ 立ち上がる（11〜13小節）：弦が駆け上がり、小太鼓が高まる
  if (bar <= 13) {
    const k = bar - 11, ch = [[46, 50, 53], [48, 52, 55], [45, 49, 52, 55]][k];
    if (st === 0) { pad(L, t, ch, b * 4, 0.024 + k * 0.006, 1200); bass(L, t, ch[0] - 12, b * 4, 0.1); }
    strings(L, t, ch[st % ch.length] + 12 + (st >= 8 ? 12 : 0) * (k === 2 ? 1 : 0), b * 0.22, 0.016 + k * 0.006 + st * 0.0005, st % 2 ? 0.2 : -0.2, 0.005);
    if (st % 4 === 0) timpani(L, t, ch[0] - 12, 0.12 + k * 0.05);
    if (k === 2) snare(L, t, 0.03 + st * 0.008);
    if (k === 2 && st === 0) { const nz = noiseSrc(t, b * 4), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'highpass'; f.frequency.value = 4000; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + b * 4); nz.connect(f); f.connect(g); g.connect(L); }
    return;
  }
  // ⑥ 英雄の主題（14〜17小節）：金管の主題、合唱、駆ける弦、太鼓とティンパニ。ニ長調で一気に明るく
  if (bar <= 17) {
    const k = bar - 14, ch = HERO_CH[k], row = HERO[k];
    if (st === 0) {
      choir(L, t, ch.map(n => n + 12), b * 4, 0.024); pad(L, t, ch, b * 4, 0.022, 1600);
      if (k === 0) { const nz = noiseSrc(t, 1.8), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'highpass'; f.frequency.value = 4500; env(g, t, 0.004, 0.11, 1.6); nz.connect(f); f.connect(g); g.connect(L); }
    }
    if (on8 && row[e8] !== null) { const d = b * 0.5 * lenOf(row, e8) * 0.95; brass(L, t, row[e8], d, 0.05, -0.1); brass(L, t, row[e8] - 12, d, 0.03, 0.1); }
    if (st % 4 !== 1) strings(L, t, ch[0] + (st % 8 >= 4 ? 7 : 0), s.beat / 4 * 0.9, 0.026, 0.25, 0.008);
    if (on8) bass(L, t, ch[0] - 12 + (e8 % 2 ? 7 : 0), b * 0.45, 0.1);
    if (st === 0 || st === 8) taiko(L, t, st === 0 ? 0.4 : 0.28);
    if (st === 4 || st === 12) snare(L, t, 0.1);
    if (st % 2 === 1) hat(L, t, 0.016);
    if (st === 0 || st === 10) timpani(L, t, ch[0] - 12, 0.2);
    return;
  }
  // ⑦ 頂点（18小節）：ニ長調の和音を長く伸ばし、ティンパニの連打。無音のタメ（字幕の blank）で断ち切る
  if (bar === 18) {
    if (st === 0) { choir(L, t, [62, 66, 69], b * 4, 0.032); pad(L, t, [50, 54, 57, 62], b * 4, 0.03, 1800); brass(L, t, 62, b * 3.8, 0.05); brass(L, t, 57, b * 3.8, 0.04, 0.2); brass(L, t, 54, b * 3.8, 0.035, -0.2); bass(L, t, 38, b * 4, 0.14); taiko(L, t, 0.45); }
    timpani(L, t, 38, 0.06 + st * 0.012);
  }
}
// 題字のあと：長く響くニ長調の和音
function tickFinale(t, L) {
  choir(L, t, [62, 66, 69, 74], 4.5, 0.03);
  pad(L, t, [38, 50, 54, 57, 62], 5, 0.03, 1500);
  brass(L, t, 50, 2.5, 0.04); brass(L, t, 57, 2.5, 0.03, 0.2); brass(L, t, 62, 2.5, 0.03, -0.2);
  timpani(L, t, 38, 0.3); taiko(L, t, 0.4);
  bell(L, t + 0.05, 74, 0.04); bell(L, t + 0.05, 81, 0.025);
}

// 勇敢な冒険の曲
function tickHero(t, s, st, bar, cyc, c, six, L0, L1, L2, on1, on2) {
  const e = st / 2; // 8分音符の位置
  // 層0：明るい弦の和音、低音（1拍目と3拍目に根音と5度）、ハープの分散和音、ホルンのファンファーレ、軽い行進の太鼓
  if (st === 0) pad(L0, t, chord(s, c, -1), s.beat * 4, 0.03, 1700);
  if (st === 0) bass(L0, t, deg(s, c, -2), s.beat * 1.8, 0.1);
  if (st === 8) bass(L0, t, deg(s, c + 4, -2), s.beat * 1.8, 0.08);
  if (st % 2 === 0) harp(L0, t, chord(s, c, 1)[[0, 1, 2, 1, 0, 1, 2, 1][e]] + (e === 3 || e === 7 ? 12 : 0), 0.022, 0.35);
  if (st % 2 === 0) {
    const m = s.mel[bar][e];
    if (m !== null) brass(L0, t, deg(s, c + m, 0), s.beat * 0.5 * s.len[bar][e] * 0.92, on1 ? 0.04 : 0.034, -0.1);
  }
  if (st === 4 || st === 12) snare(L0, t, 0.035);
  if (st === 0 && bar % 4 === 0) timpani(L0, t, deg(s, 0, -2), 0.16);
  // 層1：戦い（駆ける弦の刻み「タタタン」、太鼓、ホルンに3度上の重ね、小節頭のシンバル）
  if (on1) {
    if (st % 4 !== 1) strings(L1, t, deg(s, c, -1) + (st % 8 >= 4 ? 7 : 0), six * 0.9, 0.032, 0.25);
    if (st === 0 || st === 8) taiko(L1, t, st === 0 ? 0.38 : 0.26);
    if (st === 4 || st === 12) snare(L1, t, 0.13);
    if (bar % 4 === 3 && st >= 12) snare(L1, t, 0.06 + (st - 12) * 0.03);
    if (st % 2 === 1) hat(L1, t, 0.02);
    if (st === 0 && bar % 2 === 0) { const nz = noiseSrc(t, 1.2), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'highpass'; f.frequency.value = 5000; env(g, t, 0.003, 0.07, 1.0); nz.connect(f); f.connect(g); g.connect(L1); }
    if (st % 2 === 0) { const m = s.mel[bar][e]; if (m !== null) brass(L1, t, deg(s, c + m + 2, 0), s.beat * 0.5 * s.len[bar][e] * 0.92, 0.026, 0.2); }
  }
  // 層2：決戦（合唱、ティンパニの連打、1オクターブ上の旋律）
  if (on2) {
    if (st === 0) choir(L2, t, chord(s, c, 0), s.beat * 4, 0.03);
    if (st === 0 || st === 6 || st === 10 || st === 14) timpani(L2, t, deg(s, c, -2), 0.24);
    if (st % 2 === 0) { const m = s.mel[bar][e]; if (m !== null) lead(L2, t, deg(s, c + m, 1), s.beat * 0.5 * s.len[bar][e] * 0.9, 0.026); }
  }
}

function stopTimer() { if (timer) clearInterval(timer); timer = null; }

// instant：前の曲からの切り替えのフェードをせず、すぐに鳴らす（演出の頭出し用）
export function play(name, intensity = 0, instant = false) {
  init();
  if (!ctx) { songName = name; return; }
  setIntensity(intensity, true);
  if (songName === name && timer) return;
  songName = name;
  song = compose(SONGS[name]);
  step = 0; nextT = ctx.currentTime + 0.12; songStart = nextT;
  stopTimer();
  // 前の曲の残りは層の音量を一度下げてから戻すことで切り替える
  layerG.forEach((g, i) => { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setValueAtTime(instant ? Math.max(0.0001, layerTarget[i]) : 0.0001, ctx.currentTime); if (!instant) g.gain.linearRampToValueAtTime(layerTarget[i], ctx.currentTime + 0.8); });
  timer = setInterval(() => {
    if (!ctx || !song) return;
    const six = song.beat / 4, now = ctx.currentTime;
    // 大きく遅れたとき（裏に回っていた・長く止まっていた）は、遅れた分を鳴らさずに飛ばす（まとめて鳴らない）
    while (nextT < now - 0.05) { nextT += six; step++; }
    // 0.4 秒先まで予約しておく（描画が一瞬止まっても、音は途切れない）
    while (nextT < now + 0.4) { tick(nextT); nextT += six; step++; }
  }, 30);
}
// 止める：予約済みの音も、短くしぼってすっぱり切る
export function stop() {
  stopTimer(); song = null; songName = null;
  if (ctx) layerG.forEach(g => { const n = ctx.currentTime; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(g.gain.value, n); g.gain.linearRampToValueAtTime(0.0001, n + 0.12); });
}
export const current = () => songName;

// 0：探索、1：戦闘、2：ボス
export function setIntensity(level, now) {
  layerTarget = [1, level >= 1 ? 1 : 0, level >= 2 ? 1 : 0];
  if (!ctx || !layerG.length) return;
  layerG.forEach((g, i) => { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(Math.max(0.0001, layerTarget[i]), ctx.currentTime, now ? 0.05 : 0.6); });
}

// ---------- 効果音 ----------
function se(fn, pan = 0) { if (!ctx || ctx.state !== 'running') return; const g = ctx.createGain(); g.gain.value = 1; out(g, seG, pan); fn(g, ctx.currentTime); }


// 歪ませる曲線（数が大きいほど荒く、太く）
const curves = {};
function driveCurve(k) {
  if (curves[k]) return curves[k];
  const n = 1024, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); }
  return (curves[k] = c);
}
// 重い銃声
function heavyShot(d, t, o) {
  // ① 低音のドン（周波数を一気に落とす）
  const sub = ctx.createOscillator(), sg = ctx.createGain();
  sub.type = 'sine'; sub.frequency.setValueAtTime(o.sub[0], t); sub.frequency.exponentialRampToValueAtTime(o.sub[1], t + o.subDur);
  sg.gain.setValueAtTime(0.0001, t); sg.gain.linearRampToValueAtTime(o.subVol, t + 0.004); sg.gain.exponentialRampToValueAtTime(0.0008, t + o.subDur);
  sub.connect(sg); sg.connect(d); sub.start(t); sub.stop(t + o.subDur + 0.05);
  // ② 歪ませた爆発音（雑音を低域へ絞りながら）
  const nz = noiseSrc(t, o.bodyDur + 0.1), lp = ctx.createBiquadFilter(), ws = ctx.createWaveShaper(), bg = ctx.createGain();
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(o.body, t); lp.frequency.exponentialRampToValueAtTime(140, t + o.bodyDur);
  ws.curve = driveCurve(o.drive);
  bg.gain.setValueAtTime(0.0001, t); bg.gain.linearRampToValueAtTime(o.bodyVol, t + 0.002); bg.gain.exponentialRampToValueAtTime(0.0008, t + o.bodyDur);
  nz.connect(lp); lp.connect(ws); ws.connect(bg); bg.connect(d);
  // ③ 先頭の鋭い破裂音
  const cr = noiseSrc(t, 0.04), hp = ctx.createBiquadFilter(), cg = ctx.createGain();
  hp.type = 'highpass'; hp.frequency.value = 2500; env(cg, t, 0.0005, o.crack, 0.025);
  cr.connect(hp); hp.connect(cg); cg.connect(d);
  // ④ 遠くへ抜ける残響（低い雑音がゆっくり消える）
  const tl = noiseSrc(t, o.tail + 0.2), tf = ctx.createBiquadFilter(), tg = ctx.createGain();
  tf.type = 'lowpass'; tf.frequency.setValueAtTime(900, t); tf.frequency.exponentialRampToValueAtTime(90, t + o.tail);
  tg.gain.setValueAtTime(0.0001, t); tg.gain.linearRampToValueAtTime(0.35, t + 0.03); tg.gain.exponentialRampToValueAtTime(0.0008, t + o.tail);
  tl.connect(tf); tf.connect(tg); tg.connect(d);
}

const SFX = {
  // 銃：種類ごとに音の素を変える
  // 銃声：重い低音のドン＋歪ませた爆発音＋先頭の鋭い破裂音＋残響。銃ごとに重さと色を変える
  shot_bow: (d, t) => heavyShot(d, t, { sub: [140, 45], subDur: 0.28, subVol: 1.1, body: 2600, bodyDur: 0.22, bodyVol: 0.7, crack: 0.5, tail: 0.5, drive: 6 }),
  shot_rifle: (d, t) => heavyShot(d, t, { sub: [160, 50], subDur: 0.2, subVol: 0.9, body: 4200, bodyDur: 0.16, bodyVol: 0.75, crack: 0.7, tail: 0.35, drive: 9 }),
  shot_shotgun: (d, t) => heavyShot(d, t, { sub: [120, 30], subDur: 0.55, subVol: 1.5, body: 3000, bodyDur: 0.45, bodyVol: 1.1, crack: 0.8, tail: 1.0, drive: 14 }),
  shot_lance: (d, t) => { heavyShot(d, t, { sub: [130, 32], subDur: 0.5, subVol: 1.3, body: 5000, bodyDur: 0.3, bodyVol: 0.8, crack: 1.0, tail: 0.8, drive: 12 });
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(2400, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.4); f.type = 'bandpass'; f.frequency.value = 1600; f.Q.value = 1.5; env(g, t, 0.002, 0.35, 0.4); o.connect(f); f.connect(g); g.connect(d); o.start(t); o.stop(t + 0.45); },
  shot_cannon: (d, t) => heavyShot(d, t, { sub: [100, 24], subDur: 0.9, subVol: 1.7, body: 1800, bodyDur: 0.6, bodyVol: 1.2, crack: 0.6, tail: 1.4, drive: 16 }),
  // 題字の前の「ズガーン」：いちばん重く、長く響かせる
  bigshot: (d, t) => { heavyShot(d, t, { sub: [90, 22], subDur: 1.6, subVol: 2.0, body: 3500, bodyDur: 0.9, bodyVol: 1.4, crack: 1.2, tail: 2.6, drive: 20 });
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(48, t + 0.05); o.frequency.exponentialRampToValueAtTime(26, t + 2.5); env(g, t + 0.05, 0.05, 1.0, 2.4); o.connect(g); g.connect(d); o.start(t); o.stop(t + 2.6); },
  explode: (d, t) => { const nz = noiseSrc(t, 1.0), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(2000, t); f.frequency.exponentialRampToValueAtTime(100, t + 0.8); env(g, t, 0.003, 1.0, 0.8); nz.connect(f); f.connect(g); g.connect(d);
    const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.6); env(og, t, 0.002, 0.9, 0.6); o.connect(og); og.connect(d); o.start(t); o.stop(t + 0.7); },
  empty: (d, t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = 1800; env(g, t, 0.001, 0.12, 0.03); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.05); },
  reload: (d, t) => { [0, 0.18, 0.42].forEach((dt, i) => { const nz = noiseSrc(t + dt, 0.08), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = [2500, 1500, 3200][i]; f.Q.value = 3; env(g, t + dt, 0.001, 0.35, 0.06); nz.connect(f); f.connect(g); g.connect(d); }); },
  reloaded: (d, t) => { [0, 0.06].forEach((dt, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = [1320, 1760][i]; env(g, t + dt, 0.002, 0.12, 0.2); o.connect(g); g.connect(d); o.start(t + dt); o.stop(t + dt + 0.25); }); },
  swing: (d, t) => { const nz = noiseSrc(t, 0.3), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(3500, t + 0.12); f.frequency.exponentialRampToValueAtTime(800, t + 0.25); env(g, t, 0.04, 0.5, 0.2); nz.connect(f); f.connect(g); g.connect(d); },
  slash: (d, t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(700, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.12); env(g, t, 0.001, 0.3, 0.12); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.15);
    const nz = noiseSrc(t, 0.15), ng = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2000; env(ng, t, 0.001, 0.4, 0.1); nz.connect(f); f.connect(ng); ng.connect(d); },
  parry: (d, t) => { [1, 2.6, 4.1].forEach((k, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 900 * k; env(g, t, 0.001, 0.25 / (i + 1), 0.6); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.7); }); },
  hit: (d, t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(160, t + 0.05); env(g, t, 0.001, 0.14, 0.05); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.07); },
  crit: (d, t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(1800, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.08); env(g, t, 0.001, 0.22, 0.1); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.12); },
  kill: (d, t) => { [0, 0.05, 0.1].forEach((dt, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = [1047, 1319, 1568][i]; env(g, t + dt, 0.002, 0.1, 0.35); o.connect(g); g.connect(d); o.start(t + dt); o.stop(t + dt + 0.4); });
    const nz = noiseSrc(t, 0.4), f = ctx.createBiquadFilter(), ng = ctx.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(1500, t); f.frequency.exponentialRampToValueAtTime(200, t + 0.35); env(ng, t, 0.002, 0.3, 0.35); nz.connect(f); f.connect(ng); ng.connect(d); },
  hurt: (d, t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(200, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.2); env(g, t, 0.002, 0.35, 0.2); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.25);
    const nz = noiseSrc(t, 0.2), ng = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 800; env(ng, t, 0.002, 0.4, 0.15); nz.connect(f); f.connect(ng); ng.connect(d); },
  shieldhit: (d, t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(600, t); o.frequency.linearRampToValueAtTime(900, t + 0.15); env(g, t, 0.002, 0.2, 0.25); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.3); },
  dash: (d, t) => { const nz = noiseSrc(t, 0.3), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(1800, t + 0.2); env(g, t, 0.02, 0.35, 0.2); nz.connect(f); f.connect(g); g.connect(d); },
  jump: (d, t) => { const nz = noiseSrc(t, 0.15), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 600; env(g, t, 0.005, 0.25, 0.1); nz.connect(f); f.connect(g); g.connect(d); },
  step: (d, t) => { const nz = noiseSrc(t, 0.08), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 350 + Math.random() * 200; env(g, t, 0.003, 0.14, 0.06); nz.connect(f); f.connect(g); g.connect(d); },
  estep: (d, t) => { const nz = noiseSrc(t, 0.08), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 260; env(g, t, 0.003, 0.18, 0.07); nz.connect(f); f.connect(g); g.connect(d); },
  growl: (d, t) => { const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), lg = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(90 + Math.random() * 40, t); o.frequency.linearRampToValueAtTime(60, t + 0.5); lfo.frequency.value = 22; lg.gain.value = 20; lfo.connect(lg); lg.connect(o.frequency); f.type = 'lowpass'; f.frequency.value = 700; env(g, t, 0.05, 0.3, 0.5); o.connect(f); f.connect(g); g.connect(d); o.start(t); lfo.start(t); o.stop(t + 0.6); lfo.stop(t + 0.6); },
  shriek: (d, t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(900, t); o.frequency.linearRampToValueAtTime(1400, t + 0.1); o.frequency.linearRampToValueAtTime(600, t + 0.35); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1200; f.Q.value = 3; env(g, t, 0.02, 0.25, 0.35); o.connect(f); f.connect(g); g.connect(d); o.start(t); o.stop(t + 0.4); },
  cast: (d, t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(300, t); o.frequency.exponentialRampToValueAtTime(1200, t + 0.4); env(g, t, 0.1, 0.15, 0.3); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.5); },
  windup: (d, t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(200, t); o.frequency.exponentialRampToValueAtTime(700, t + 0.45); env(g, t, 0.3, 0.12, 0.2); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.6); },
  slam: (d, t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(25, t + 0.6); env(g, t, 0.002, 1, 0.6); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.7);
    const nz = noiseSrc(t, 0.6), f = ctx.createBiquadFilter(), ng = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 500; env(ng, t, 0.002, 0.6, 0.5); nz.connect(f); f.connect(ng); ng.connect(d); },
  skill_shield: (d, t) => { [0, 4, 7, 12].forEach((s, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = midi(72 + s); env(g, t + i * 0.04, 0.01, 0.1, 0.8); o.connect(g); g.connect(d); o.start(t + i * 0.04); o.stop(t + 1); }); },
  skill_flash: (d, t) => { const nz = noiseSrc(t, 0.6), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'highpass'; f.frequency.setValueAtTime(1000, t); f.frequency.exponentialRampToValueAtTime(8000, t + 0.4); env(g, t, 0.005, 0.5, 0.5); nz.connect(f); f.connect(g); g.connect(d); },
  // 必殺「ルーンブレイド」：高く澄んだ振動音が駆け上がり、斬撃の裂け目と重い低音で締める
  runeblade: (d, t) => {
    [[0, 523], [0.05, 784], [0.1, 1047]].forEach(([dt, f]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t + dt); o.frequency.exponentialRampToValueAtTime(f * 3, t + dt + 0.35); env(g, t + dt, 0.01, 0.12, 0.45); const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 5000; o.connect(fl); fl.connect(g); g.connect(d); o.start(t + dt); o.stop(t + dt + 0.5); });
    const nz = noiseSrc(t, 0.7), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(600, t); f.frequency.exponentialRampToValueAtTime(7000, t + 0.3); env(g, t, 0.004, 0.55, 0.55); nz.connect(f); f.connect(g); g.connect(d);
    const sub = ctx.createOscillator(), sg = ctx.createGain(); sub.type = 'sine'; sub.frequency.setValueAtTime(110, t + 0.08); sub.frequency.exponentialRampToValueAtTime(34, t + 0.9); env(sg, t + 0.08, 0.005, 0.9, 0.9); sub.connect(sg); sg.connect(d); sub.start(t + 0.08); sub.stop(t + 1.1);
  },
  skill_time: (d, t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(1200, t); o.frequency.exponentialRampToValueAtTime(200, t + 1.2); env(g, t, 0.05, 0.25, 1.2); o.connect(g); g.connect(d); o.start(t); o.stop(t + 1.4); },
  thunder: (d, t) => { const nz = noiseSrc(t, 1.4), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(5000, t); f.frequency.exponentialRampToValueAtTime(120, t + 1.2); env(g, t, 0.002, 1, 1.2); nz.connect(f); f.connect(g); g.connect(d); },
  heal: (d, t) => { [0, 4, 7, 11, 14].forEach((s, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = midi(76 + s); env(g, t + i * 0.07, 0.01, 0.08, 0.6); o.connect(g); g.connect(d); o.start(t + i * 0.07); o.stop(t + i * 0.07 + 0.7); }); },
  pickup: (d, t) => { [0, 7].forEach((s, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = midi(84 + s); env(g, t + i * 0.05, 0.002, 0.08, 0.2); o.connect(g); g.connect(d); o.start(t + i * 0.05); o.stop(t + i * 0.05 + 0.25); }); },
  gate: (d, t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(60, t); o.frequency.linearRampToValueAtTime(90, t + 0.8); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400; env(g, t, 0.1, 0.3, 0.8); o.connect(f); f.connect(g); g.connect(d); o.start(t); o.stop(t + 1); },
  levelup: (d, t) => { [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = i % 2 ? 'triangle' : 'square'; o.frequency.value = midi(67 + s); env(g, t + i * 0.06, 0.003, 0.07, 0.5); o.connect(g); g.connect(d); o.start(t + i * 0.06); o.stop(t + i * 0.06 + 0.6); }); },
  ui: (d, t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 880; env(g, t, 0.002, 0.08, 0.08); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.1); },
  ok: (d, t) => { [0, 0.07].forEach((dt, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = [880, 1320][i]; env(g, t + dt, 0.002, 0.1, 0.18); o.connect(g); g.connect(d); o.start(t + dt); o.stop(t + dt + 0.2); }); },
  ng: (d, t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = 180; env(g, t, 0.002, 0.08, 0.15); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.2); },
  boom_low: (d, t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(55, t); o.frequency.exponentialRampToValueAtTime(30, t + 2.5); env(g, t, 0.05, 0.9, 2.5); o.connect(g); g.connect(d); o.start(t); o.stop(t + 2.6); },
  heartbeat: (d, t) => { [0, 0.22].forEach(dt => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(60, t + dt); o.frequency.exponentialRampToValueAtTime(35, t + dt + 0.15); env(g, t + dt, 0.005, 0.5, 0.15); o.connect(g); g.connect(d); o.start(t + dt); o.stop(t + dt + 0.2); }); },
};

export function sfx(name, pan = 0, volume = 1) {
  if (!SFX[name]) return;
  se((g, t) => { g.gain.value = volume; SFX[name](g, t); }, pan);
}
