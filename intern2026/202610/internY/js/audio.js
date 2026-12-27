// ============================================================
//  音。すべて Web Audio で合成（音声ファイルなし）
//  環境音・足音・虫・うめき声・悲鳴・心音・衝撃音・チャイムと、曲（オープニング／エンディング／後日談）
// ============================================================
let C = null, master, comp, sfxB, ambB, musB, rev, revG, dly, noiseBuf, brownBuf;
let vol = .9, gentle = false; const R = Math.random;
const lis = { x: 0, z: 0, yaw: 0 };
export const A = {
  get ctx() { return C; }, get ready() { return !!C && C.state == 'running'; },
  init() {
    if (C) { if (C.state != 'running') C.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; C = new AC();
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { }
    master = C.createGain(); master.gain.value = vol; comp = C.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 7; comp.attack.value = .002; comp.release.value = .18; master.connect(comp); comp.connect(C.destination);
    sfxB = C.createGain(); ambB = C.createGain(); musB = C.createGain(); ambB.gain.value = .8; musB.gain.value = .75; for (const b of [sfxB, ambB, musB]) b.connect(master);
    noiseBuf = C.createBuffer(1, C.sampleRate * 3, C.sampleRate); brownBuf = C.createBuffer(1, C.sampleRate * 3, C.sampleRate); let l = 0; const a = noiseBuf.getChannelData(0), b = brownBuf.getChannelData(0); for (let i = 0; i < a.length; i++) { a[i] = R() * 2 - 1; l = (l + .02 * a[i]) / 1.02; b[i] = l * 3.4; }
    rev = C.createConvolver(); revG = C.createGain(); revG.gain.value = .3; A.space(2.2, 2.6); revG.connect(rev); rev.connect(master); sfxB.connect(revG); const mr = C.createGain(); mr.gain.value = .9; musB.connect(mr); mr.connect(revG); C.resume();
  },
  space(len = 2, dec = 3, wet) { if (!C) return; const n = Math.floor(C.sampleRate * len), b = C.createBuffer(2, n, C.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (R() * 2 - 1) * Math.pow(1 - i / n, dec); } rev.buffer = b; if (wet != null) revG.gain.setTargetAtTime(wet, C.currentTime, .2); },
  setVol(v) { vol = v; if (C) master.gain.setTargetAtTime(v, C.currentTime, .05); }, setGentle(v) { gentle = v; },
  suspend() { C && C.suspend(); }, resume() { C && C.resume(); },
  listener(x, z, yaw) { lis.x = x; lis.z = z; lis.yaw = yaw; },
  duck(v, t = .3) { if (C) { ambB.gain.setTargetAtTime(.8 * v, C.currentTime, t); } }, duckMus(v, t = .5) { if (C) musB.gain.setTargetAtTime(.75 * v, C.currentTime, t); },
};
const now = () => C.currentTime;
// 位置つきの出口。p={x,z} か {pan,dist}。後ろの音はこもらせる
function out(p, bus) {
  const g = C.createGain(); if (!p) { g.connect(bus || sfxB); return g; } let pan = p.pan || 0, dist = p.dist || 1, front = 1; if (p.x != null) { const dx = p.x - lis.x, dz = p.z - lis.z; dist = Math.hypot(dx, dz); const a = Math.atan2(-dx, -dz) - lis.yaw; pan = -Math.sin(a) * Math.min(1, dist / 1.2); front = Math.cos(a); }
  const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = (front < 0 ? 3200 : 15000) / (1 + dist * .06); const P = C.createStereoPanner ? C.createStereoPanner() : null; const v = C.createGain(); v.gain.value = 1 / (1 + dist * .16); g.connect(f); if (P) { P.pan.value = Math.max(-1, Math.min(1, pan)); f.connect(P); P.connect(v); } else f.connect(v); v.connect(bus || sfxB); return g;
}
const env = (g, t, a, v, d, s = 0) => { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(Math.max(.0001, s || .0001), t + a + d); };
function osc(type, f, t, dur, dst, v = 1, a = .005) { const o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); env(g, t, a, v, dur); o.connect(g); g.connect(dst); o.start(t); o.stop(t + a + dur + .05); return o; }
function noise(t, dur, dst, { type = 'bandpass', f = 1000, q = 1, v = 1, a = .003, f2, brown } = {}) { const s = C.createBufferSource(); s.buffer = brown ? brownBuf : noiseBuf; s.loop = true; const b = C.createBiquadFilter(), g = C.createGain(); b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + a + dur); b.Q.value = q; env(g, t, a, v, dur); s.connect(b); b.connect(g); g.connect(dst); s.start(t, R() * 2); s.stop(t + a + dur + .05); return b; }
const crush = (() => { const k = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; k[i] = Math.tanh(x * 5); } return k; })();
// 声帯＋口の形で声をつくる
function voice(t, dur, dst, { f0 = 90, f1 = 70, form = [600, 1000, 2500], v = 1, a = .1, rough = .4, breath = .3, vib = 5, vibD = 4, form2, dist = 0 } = {}) {
  const m = C.createGain(); env(m, t, a, v, Math.max(.05, dur - a)); let end = m; if (dist) { const w = C.createWaveShaper(); w.curve = crush; const pg = C.createGain(); pg.gain.value = dist; m.connect(pg); pg.connect(w); end = C.createGain(); end.gain.value = .5; w.connect(end); } end.connect(dst);
  const src = C.createGain(); const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime((f0 + f1) / 2 * (1 + (R() - .5) * .3), t + dur * .5); o.frequency.linearRampToValueAtTime(f1, t + dur); const o2 = C.createOscillator(); o2.type = 'square'; o2.frequency.setValueAtTime(f0 * .502, t); o2.frequency.linearRampToValueAtTime(f1 * .497, t + dur); const og = C.createGain(); og.gain.value = rough * .7; const l = C.createOscillator(), lg = C.createGain(); l.frequency.value = vib; lg.gain.value = vibD; l.connect(lg); lg.connect(o.frequency);
  // ざらつき（低い周期で音量をゆらす）
  const am = C.createGain(); am.gain.value = 1 - rough * .5; const al = C.createOscillator(), ag = C.createGain(); al.type = 'sawtooth'; al.frequency.setValueAtTime(23 + R() * 12, t); al.frequency.linearRampToValueAtTime(15 + R() * 20, t + dur); ag.gain.value = rough * .5; al.connect(ag); ag.connect(am.gain); o.connect(am); o2.connect(og); og.connect(am); am.connect(src);
  const n = C.createBufferSource(); n.buffer = noiseBuf; n.loop = true; const ng = C.createGain(); ng.gain.value = breath; n.connect(ng); ng.connect(src);
  form.forEach((f, i) => { const b = C.createBiquadFilter(); b.type = 'bandpass'; b.frequency.setValueAtTime(f, t); if (form2) b.frequency.linearRampToValueAtTime(form2[i], t + dur); b.Q.value = 6 + i * 2; const g = C.createGain(); g.gain.value = [1.6, 1.1, .5][i]; src.connect(b); b.connect(g); g.connect(m); });
  for (const x of [o, o2, l, al]) { x.start(t); x.stop(t + dur + .1); } n.start(t, R() * 2); n.stop(t + dur + .1);
}
const S = {
  step(p, kind = 'road', run) { const t = now(), o = out(p), v = run ? .34 : .22; if (kind == 'dirt') { noise(t, .09, o, { f: 900 + R() * 500, q: .7, v: v }); noise(t + .03, .07, o, { f: 2600, q: .6, v: v * .5 }); osc('sine', 80, t, .07, o, v * .8); } else if (kind == 'hall') { osc('sine', 130 + R() * 20, t, .07, o, v * 1.1); noise(t, .035, o, { f: 1900 + R() * 600, q: 1.5, v: v * .8 }); if (R() < .1) S.squeak(p); } else { osc('sine', 95, t, .06, o, v); noise(t, .06, o, { f: 1300 + R() * 400, q: .8, v: v * .8 }); } },
  squeak(p) { const t = now(), o = out(p), q = osc('sine', 1500 + R() * 500, t, .09, o, .025); q.frequency.linearRampToValueAtTime(2300, t + .08); },
  drag(p) { const t = now(); noise(t, .5, out(p), { f: 700, f2: 400, q: 1.2, v: .22, a: .12 }); },
  turn() { noise(now(), .22, out(), { f: 500, f2: 1400, q: .7, v: .05, a: .06 }); },
  cloth() { noise(now(), .2, out(), { f: 2200, q: .5, v: .05, a: .05 }); },
  whistle(p) { const t = now(), o = out(p); for (const [s, d] of [[0, .16], [.24, .6]]) { const q = osc('triangle', 2900, t + s, d, o, .16, .02); const l = C.createOscillator(), g = C.createGain(); l.frequency.value = 38; g.gain.value = 210; l.connect(g); g.connect(q.frequency); l.start(t + s); l.stop(t + s + d + .1); } },
  ball(p) { const t = now(), o = out(p), q = osc('sine', 190, t, .14, o, .5); q.frequency.exponentialRampToValueAtTime(75, t + .12); noise(t, .04, o, { f: 1100, v: .3 }); },
  chime(o = {}) { // 学校のチャイム
    const { det = 0, slow = 1, v = .16, pan, from = 0, to = 16, cut = 9000 } = o, t = now() + .05, seq = [76, 72, 74, 67, null, 67, 74, 76, 72, null, 76, 74, 72, 67, null, 67, 74, 76, 72]; let k = 0; const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.connect(out(pan)); seq.slice(from, to + 3).forEach((m) => { if (m == null) { k += 1; return; } const fr = 440 * Math.pow(2, (m - 69) / 12) * (1 + det * (R() - .5)), at = t + k * .62 * slow; for (const [h, a, d] of [[1, 1, 2.2], [2.0, .4, 1.4], [3.01, .22, .9], [4.2, .1, .5]]) { const q = osc('sine', fr * h, at, d * slow, f, v * a, .008); if (det) q.frequency.linearRampToValueAtTime(fr * h * (1 - det * .6), at + d * slow); } k++; }); return k * .62 * slow; },
  meteor(dur = 3.4) { const t = now(), o = out(); const b = noise(t, .6, o, { type: 'bandpass', f: 220, q: .6, v: .0001, a: .01 }); const s = C.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = C.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(3000, t); f.frequency.exponentialRampToValueAtTime(260, t + dur); const g = C.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.75, t + dur * .94); g.gain.linearRampToValueAtTime(.0001, t + dur + .1); s.connect(f); f.connect(g); g.connect(o); s.start(t); s.stop(t + dur + .2); const q = osc('sawtooth', 1300, t, dur, o, .07, dur * .9); q.frequency.exponentialRampToValueAtTime(90, t + dur); },
  boom(v = 1) { const t = now(), o = out(); o.gain.value = gentle ? v * .5 : v; const q = osc('sine', 95, t, 2.6, o, 1.1, .004); q.frequency.exponentialRampToValueAtTime(24, t + 1.4); noise(t, 2.8, o, { type: 'lowpass', f: 1500, f2: 60, v: 1.1, brown: 1 }); noise(t, .5, o, { type: 'highpass', f: 900, v: .4 }); for (let i = 0; i < 16; i++) noise(t + .4 + R() * 2.4, .1, o, { f: 500 + R() * 2500, q: 2, v: .12 * R() }); },
  glass(p) { const t = now(), o = out(p); noise(t, .12, o, { type: 'highpass', f: 2600, v: .55 }); for (let i = 0; i < 22; i++) osc('sine', 2200 + R() * 5600, t + R() * .55, .1 + R() * .3, o, .05); },
  door(p, slam) { const t = now(), o = out(p); if (slam) { osc('sine', 78, t, .35, o, 1); noise(t, .25, o, { type: 'lowpass', f: 1600, v: .8 }); noise(t + .05, .5, o, { f: 300, q: 4, v: .25 }); } else { noise(t, .7, o, { f: 420, f2: 720, q: 2.2, v: .24, a: .15 }); osc('sine', 110, t + .72, .1, o, .4); } },
  bang(p, v = .9) { const t = now(), o = out(p); osc('sine', 88 + R() * 20, t, .22, o, v); noise(t, .12, o, { type: 'lowpass', f: 900, v: v * .8 }); noise(t, .35, o, { f: 260, q: 7, v: v * .4 }); },
  creak(p) { const t = now(), o = out(p); let k = 0; for (let i = 0; i < 26; i++) { k += .02 + R() * .05; noise(t + k, .018, o, { f: 500 + i * 26 + R() * 200, q: 14, v: .5 }); } },
  buzz(dur = 2, p, v = .12) { const t = now(), o = out(p); for (let i = 0; i < 5; i++) { const q = C.createOscillator(), g = C.createGain(); q.type = 'sawtooth'; q.frequency.value = 170 + R() * 90; for (let k = 0; k < dur * 8; k++) q.frequency.linearRampToValueAtTime(150 + R() * 140, t + k / 8 + .1); env(g, t, dur * .3, v * .3, dur * .7); const f = C.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 500; q.connect(f); f.connect(g); g.connect(o); q.start(t); q.stop(t + dur + .1); } },
  sting() { const t = now(), o = out({ pan: .5, dist: .3 }); S.buzz(.35, { pan: .5, dist: .3 }, .35); osc('sine', 2600, t + .34, .05, o, .16); noise(t + .34, .05, o, { f: 4200, q: 4, v: .3 }); },
  ring(v = .05, d = 3.4) { const o = out(); osc('sine', 4100, now(), d, o, v, .3); osc('sine', 4133, now(), d, o, v * .6, .3); },
  groan(p, v = .55) { const f = 62 + R() * 46; voice(now(), 1.1 + R() * 1.5, out(p), { f0: f * 1.15, f1: f * .8, form: [420 + R() * 160, 860 + R() * 260, 2200], form2: [330 + R() * 260, 700 + R() * 400, 2000], v, rough: .85, breath: .35, a: .25 }); },
  growl(p, v = .8) { voice(now(), .8, out(p), { f0: 74, f1: 130, form: [560, 1200, 2600], v, rough: 1, breath: .7, a: .05, dist: 1.4 }); },
  gasp(p, v = .4) { noise(now(), .3, out(p), { f: 1300, f2: 2600, q: 1.6, v, a: .16 }); },
  breath(p, v = .25, n = 1) { const t = now(), o = out(p); for (let i = 0; i < n; i++) { noise(t + i * 1.5, .5, o, { f: 700, f2: 1300, q: 1.4, v: v * .7, a: .3 }); noise(t + .75 + i * 1.5, .5, o, { f: 1000, f2: 460, q: 1.2, v, a: .12 }); } },
  scream(p, v = .5, fem = true) { const f = fem ? 620 + R() * 220 : 330 + R() * 110; voice(now(), .9 + R() * .7, out(p), { f0: f, f1: f * .72, form: [950, 1700, 3300], v: v * (gentle ? .6 : 1), rough: .35, breath: .4, a: .04, vib: 9, vibD: 26, dist: .8 }); },
  crowd(p, v = .4) { for (let i = 0; i < 5; i++) setTimeout(() => C && S.scream({ x: (p ? p.x : lis.x) + (R() - .5) * 20, z: (p ? p.z : lis.z) + (R() - .5) * 20 }, v * (.5 + R() * .5), R() < .55), R() * 1600); },
  whisper(p, v = .2) { const t = now(), o = out(p); let k = 0; for (let i = 0; i < 9; i++) { noise(t + k, .06 + R() * .09, o, { f: 1500 + R() * 3600, q: 2, v: v * (.5 + R() * .5), a: .02 }); k += .07 + R() * .12; } },
  hum(p, v = .12) { const t = now(), o = out(p); [76, 72, 74, 67].forEach((m, i) => voice(t + i * .75, .8, o, { f0: 220 * Math.pow(2, (m - 69) / 12) * 2, f1: 220 * Math.pow(2, (m - 69) / 12) * 2, form: [320, 900, 2400], v, rough: .02, breath: .06, vib: 5, vibD: 4, a: .15 })); },
  bite(p) { const t = now(), o = out(p); for (let i = 0; i < 7; i++) noise(t + i * .055 + R() * .03, .05, o, { f: 500 + R() * 900, q: 1.4, v: .7 }); noise(t + .1, .4, o, { type: 'lowpass', f: 700, v: .6, a: .05 }); for (let i = 0; i < 5; i++) noise(t + .15 + R() * .4, .02, o, { f: 2600 + R() * 1800, q: 6, v: .6 }); },
  wet(p, v = .35) { const t = now(), o = out(p); for (let i = 0; i < 6; i++) noise(t + R() * .5, .05 + R() * .06, o, { f: 380 + R() * 700, q: 3, v }); },
  crumble(p, v = .5, dur = 1.4) { const t = now(), o = out(p); for (let i = 0; i < 46 * dur; i++) noise(t + Math.pow(R(), .8) * dur, .012 + R() * .03, o, { f: 900 + R() * 4600, q: 3, v: v * (.3 + R() * .7) }); noise(t, dur, o, { f: 3200, q: .5, v: v * .16, a: .2 }); },
  bones(p) { const t = now(), o = out(p); for (let i = 0; i < 8; i++) noise(t + i * .09 + R() * .05, .02, o, { f: 1500 + R() * 1600, q: 5, v: .9 }); },
  heart(v = .6) { const t = now(), o = out(); for (const [d, k] of [[0, 1], [.19, .7]]) { const q = osc('sine', 72, t + d, .16, o, v * k); q.frequency.exponentialRampToValueAtTime(38, t + d + .14); } },
  beep(v = .045) { osc('sine', 1046, now(), .11, out(), v); },
  phone(p) { const t = now(), o = out(p); for (let i = 0; i < 2; i++) { const q = osc('square', 152, t + i * .42, .28, o, .1, .02); const f = noise(t + i * .42, .28, o, { f: 320, q: 3, v: .15, a: .02 }); } },
  glassTap(p) { osc('sine', 1900, now(), .06, out(p), .2); osc('sine', 3100, now(), .04, out(p), .1); },
  drip(p) { const t = now(), q = osc('sine', 900, t, .07, out(p || { pan: R() * 2 - 1, dist: 3 }), .16); q.frequency.exponentialRampToValueAtTime(1900, t + .06); },
  siren(p, dur = 7, v = .13) { const t = now(), o = out(p || { pan: -.4, dist: 7 }), q = C.createOscillator(), g = C.createGain(); q.type = 'triangle'; for (let i = 0; i < dur; i += 2.4) { q.frequency.setValueAtTime(610, t + i); q.frequency.linearRampToValueAtTime(930, t + i + 1.2); q.frequency.linearRampToValueAtTime(610, t + i + 2.4); } env(g, t, 1, v * 3, dur); q.connect(g); g.connect(o); q.start(t); q.stop(t + dur + 1.2); },
  speaker() { const t = now(), o = out({ pan: .3, dist: 5 }); [523, 659, 784, 1046].forEach((f, i) => osc('triangle', f, t + i * .3, .6, o, .12)); for (let i = 0; i < 26; i++) voice(t + 1.7 + i * .17, .15, o, { f0: 210 + R() * 40, f1: 190 + R() * 30, form: [400 + R() * 500, 1000 + R() * 1300, 2600], v: .3, rough: .1, breath: .2, a: .02 }); },
  heli(dur = 10, v = .3) { const t = now(), o = out({ pan: .2, dist: 1 }); for (let i = 0; i < dur * 11; i++) { const k = i / (dur * 11); noise(t + i / 11, .06, o, { type: 'lowpass', f: 300, v: v * Math.min(1, k * 2.2), brown: 1 }); } },
  // 衝撃音。kind で毛色を変える
  hit(kind = 'a', v = 1) {
    const t = now(), o = out(); o.gain.value = v * (gentle ? .38 : 1); const q = osc('sine', 130, t, 1.1, o, 1); q.frequency.exponentialRampToValueAtTime(30, t + .5); noise(t, .22, o, { type: 'highpass', f: 1200, v: .5 });
    if (kind == 'a') { for (const f of [311, 329, 466, 494, 698, 740, 1108, 1174]) { const s = osc('sawtooth', f, t, 1.1, o, .1, .004); s.frequency.linearRampToValueAtTime(f * (1.02 + R() * .05), t + .9); } }
    if (kind == 'b') { for (let i = 0; i < 9; i++) { const f = 1500 + i * 137; const s = osc('sawtooth', f * .4, t, .8, o, .06, .02); s.frequency.exponentialRampToValueAtTime(f, t + .12); } S.growl(null, .9); }
    if (kind == 'c') { voice(t, 1, o, { f0: 240, f1: 760, form: [900, 1600, 3000], v: .9, rough: .9, breath: .8, a: .02, dist: 2 }); osc('sawtooth', 61, t, 1.2, o, .3); }
    if (kind == 'low') { osc('sawtooth', 41, t, 2.4, o, .4, .01); osc('sine', 55, t, 2.6, o, .6); }
  },
  riser(dur = 2.5, v = .2) { const t = now(), o = out(); for (const f of [220, 233, 311, 330]) { const g = C.createGain(), q = C.createOscillator(); q.type = 'sawtooth'; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(f * 2.1, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v * .4, t + dur); g.gain.linearRampToValueAtTime(.0001, t + dur + .03); q.connect(g); g.connect(o); q.start(t); q.stop(t + dur + .1); } },
  bad(v = .16) { const t = now(), o = out(); for (const f of [98, 103.8, 146.8, 155.6]) osc('sawtooth', f, t, 3.2, o, v * .3, 1.0); },
  toll(v = .3) { const t = now(), o = out(); for (const [h, a, d] of [[1, 1, 5], [2.02, .5, 3.4], [2.76, .3, 2.2], [5.4, .1, 1]]) osc('sine', 98 * h, t, d, o, v * a, .01); },
};
// どの音も、準備前・停止中なら黙って何もしない
export const sfx = new Proxy(S, { get: (o, k) => (...a) => { if (!C || C.state == 'closed') return; try { return o[k](...a); } catch (e) { console.warn('sfx', k, e.message); } } });

// ---------- 環境音 ----------
let amb = {}, ambTimer = null, ambName = null, heartT = null;
function loop(buf, type, f, q, v, lfo) { const s = C.createBufferSource(); s.buffer = buf; s.loop = true; const b = C.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = C.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(v, now(), 1); s.connect(b); b.connect(g); g.connect(ambB); s.start(0, R() * 2); const nodes = [s]; if (lfo) { const l = C.createOscillator(), lg = C.createGain(); l.frequency.value = lfo; lg.gain.value = v * .5; l.connect(lg); lg.connect(g.gain); l.start(); nodes.push(l); } return { g, stop() { g.gain.setTargetAtTime(0, now(), .5); setTimeout(() => nodes.forEach(n => { try { n.stop(); } catch (e) { } }), 2500); } }; }
function drone(fs, v) { const g = C.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(v, now(), 2.5); g.connect(ambB); const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; f.connect(g); const N = []; for (const q of fs) { const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.value = q; const l = C.createOscillator(), lg = C.createGain(); l.frequency.value = .05 + R() * .12; lg.gain.value = q * .012; l.connect(lg); lg.connect(o.frequency); o.connect(f); o.start(); l.start(); N.push(o, l); } return { g, stop() { g.gain.setTargetAtTime(0, now(), .8); setTimeout(() => N.forEach(n => { try { n.stop(); } catch (e) { } }), 4000); } }; }
export function ambient(name, dread = 0) {
  if (!C) return; stopAmbient(); ambName = name; const L = []; const every = (a, b, fn) => { let on = true; const go = () => { if (!on) return; ambTimer = setTimeout(() => { if (on && C.state == 'running' && !document.hidden) fn(); go(); }, (a + R() * (b - a)) * 1000); }; go(); L.push({ stop() { on = false; } }); };
  const bird = () => { const o = out({ pan: R() * 2 - 1, dist: 5 }, ambB), t = now(), f = 2600 + R() * 1600; for (let i = 0; i < 3 + R() * 4; i++) { const q = osc('sine', f, t + i * .13, .07, o, .1, .01); q.frequency.linearRampToValueAtTime(f * (1.2 + R() * .3), t + i * .13 + .06); } };
  const crow = () => { const o = out({ pan: R() * 2 - 1, dist: 8 }, ambB); for (let i = 0; i < 3; i++) voice(now() + i * .5, .34, o, { f0: 420, f1: 330, form: [900, 1500, 2600], v: .35, rough: .8, breath: .5, a: .03 }); };
  if (name == 'yard') { L.push(loop(brownBuf, 'lowpass', 500, .5, .16, .11)); every(.8, 3, bird); }
  if (name == 'yardbad' || name == 'town') { L.push(loop(brownBuf, 'lowpass', 420, .5, .22, .09), loop(noiseBuf, 'bandpass', 700, .5, .016, .13)); every(6, 14, crow); every(9, 20, () => sfx.siren({ pan: R() * 2 - 1, dist: 12 }, 6, .1)); if (dread > .2) every(7, 15, () => sfx.scream({ x: lis.x + (R() - .5) * 90, z: lis.z + 40 * (R() < .5 ? -1 : 1) }, .3, R() < .5)); }
  if (name == 'hall') { L.push(loop(brownBuf, 'lowpass', 170, .7, .22, .07), loop(noiseBuf, 'bandpass', 118, 22, .1)); every(7, 16, () => sfx.creak({ pan: R() * 2 - 1, dist: 8 })); if (dread > .3) every(9, 19, () => sfx.groan({ x: lis.x + (R() - .5) * 26, z: lis.z + (R() - .5) * 40 }, .3)); }
  if (name == 'tunnel') { L.push(loop(brownBuf, 'lowpass', 130, 1, .36, .08), loop(noiseBuf, 'bandpass', 240, 9, .035, .06)); every(1.2, 4, () => sfx.drip()); }
  if (name == 'river') { L.push(loop(noiseBuf, 'bandpass', 480, .5, .05, .2), loop(brownBuf, 'lowpass', 400, .5, .2, .1)); every(6, 14, crow); }
  if (name == 'roof') { L.push(loop(brownBuf, 'lowpass', 650, .7, .38, .13), loop(noiseBuf, 'bandpass', 900, 1.4, .02, .21)); }
  if (name == 'ward') { L.push(loop(brownBuf, 'lowpass', 300, .5, .07, .08)); every(2.5, 6, bird); }
  if (dread > 0) L.push(drone(dread > .6 ? [41, 43.6, 61.7, 65.4] : dread > .3 ? [49, 51.9, 73.4] : [55, 82.4], .012 + dread * .05));
  amb.list = L;
}
export function stopAmbient() { if (amb.list) amb.list.forEach(l => l.stop()); amb.list = null; }
let hb = null; export function heartbeat(bpm, v = .5) { clearInterval(hb); hb = null; if (bpm) { sfx.heart(v); hb = setInterval(() => { if (!document.hidden) sfx.heart(v); }, 60000 / bpm); } }
let mon = null; export function monitor(on, v = .03, ms = 1110) { clearInterval(mon); mon = null; if (on) mon = setInterval(() => { if (!document.hidden) sfx.beep(v); }, ms); }

// ---------- 曲 ----------
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
function piano(t, m, len, v, dst) { const f = hz(m), g = C.createGain(); g.connect(dst); const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(9000, f * 9), t); lp.frequency.exponentialRampToValueAtTime(f * 2.2, t + 1.6); lp.connect(g); for (const [h, a, d] of [[1, 1, 1], [2, .42, .7], [3, .2, .5], [4.01, .11, .35], [5.02, .05, .25]]) osc('sine', f * h * (1 + (h - 1) * .0004), t, (len + 1.4) * d, lp, v * a * .3, .004); noise(t, .02, g, { f: 1800, q: 1, v: v * .05 }); }
function strings(t, m, len, v, dst) { const f = hz(m), g = C.createGain(), lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(3600, f * 5); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v * .085, t + Math.min(1.1, len * .4)); g.gain.setValueAtTime(v * .085, t + len * .8); g.gain.linearRampToValueAtTime(.0001, t + len + .8); lp.connect(g); g.connect(dst); for (const d of [-.006, 0, .005]) { const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * (1 + d); const l = C.createOscillator(), lg = C.createGain(); l.frequency.value = 5 + R(); lg.gain.value = f * .004; l.connect(lg); lg.connect(o.frequency); o.connect(lp); o.start(t); l.start(t); o.stop(t + len + 1); l.stop(t + len + 1); } }
function box(t, m, len, v, dst) { osc('sine', hz(m), t, 1.8, dst, v * .16, .003); osc('sine', hz(m) * 3.0, t, .5, dst, v * .05, .002); osc('sine', hz(m) * 5.4, t, .15, dst, v * .02, .001); }
let song = null;
function play(list, bpm, { loopAt, det = 0 } = {}) { stopSong(.6); if (!C) return; const bus = C.createGain(); bus.gain.value = 1; bus.connect(musB); const me = song = { bus, on: true }; let start = now() + .15, i = 0; const spb = 60 / bpm; list = [...list].sort((a, b) => a[1] - b[1]); const pump = () => { if (!me.on) return; if (C.state == 'running') while (i < list.length && start + list[i][1] * spb < now() + 1.2) { const [ins, b, m, l, v] = list[i++]; const t = Math.max(now() + .01, start + b * spb); const mm = m + (det ? (R() - .5) * det : 0); ins(t, mm, l * spb, v, bus); if (i >= list.length && loopAt) { start += loopAt * spb; i = 0; } } me.tm = setTimeout(pump, 260); }; pump(); return me; }
export function stopSong(t = 1.5) { if (!song || !C) return; const s = song; song = null; s.on = false; clearTimeout(s.tm); s.bus.gain.setTargetAtTime(0, now(), t / 3); setTimeout(() => s.bus.disconnect(), t * 1000 + 4000); }
// 主題は、チャイムの4音（ミドレソ）からできている
const MOT = [[0, 76, 1.5], [1.5, 72, .5], [2, 74, 1], [3, 67, 1]], MOT2 = [[0, 67, 1.5], [1.5, 74, .5], [2, 76, 1], [3, 72, 1]];
export const songs = {
  opening() { const L = [], ch = [[48, 55, 64], [45, 52, 60], [41, 53, 57], [43, 50, 59]]; for (let b = 0; b < 8; b++) { const c = ch[b % 4], o = b * 4; for (let k = 0; k < 8; k++) L.push([piano, o + k * .5, c[[0, 1, 2, 1, 2, 1, 2, 1][k]] + (k == 4 ? 12 : 0), .6, .32]); (b % 2 ? MOT2 : MOT).forEach(([t, m, l]) => L.push([b > 3 ? piano : box, o + t, m + (b % 4 == 2 ? -3 + (m == 76 ? 0 : 0) : 0), l, .75])); if (b > 1) c.forEach(m => L.push([strings, o, m + 12, 4, .5])); } return play(L, 92, { loopAt: 32 }); },
  title(n = 1) { const L = []; MOT.concat(MOT2.map(([t, m, l]) => [t + 6, m, l])).forEach(([t, m, l]) => L.push([box, t, m - (n > 4 ? 12 : 0), l, .8])); L.push([strings, 0, 36, 12, .9], [strings, 0, n > 2 ? 42 : 43, 12, .5], [strings, 6, 48, 6, .4]); return play(L, 46, { loopAt: 14, det: Math.min(.7, (n - 1) * .08) }); },
  dread() { const L = []; for (let i = 0; i < 4; i++) { L.push([strings, i * 6, 33, 7, 1.1], [strings, i * 6 + 1, 34, 6, .8], [strings, i * 6 + 3, 57 + i, 4, .35], [strings, i * 6 + 3.4, 58 + i, 4, .35]); } return play(L, 50, { loopAt: 24 }); },
  truth() { const L = [], ch = [[45, 52, 57, 60], [41, 48, 57, 60], [48, 52, 55, 64], [43, 50, 55, 59]]; for (let b = 0; b < 8; b++) { const c = ch[b % 4], o = b * 4; c.forEach((m, i) => L.push([strings, o, m, 4.4, .7], [piano, o + i * .5, m + 12, 1, .3])); if (b > 1) (b % 2 ? MOT2 : MOT).forEach(([t, m, l]) => L.push([piano, o + t, m, l, .5])); } return play(L, 58, { loopAt: 32 }); },
  // エンディング（約2分）
  ending() {
    const L = [], P = (o, c, arp, str) => { if (arp) [0, 1, 2, 3, 2, 1, 2, 3].forEach((k, i) => L.push([piano, o + i * .5, c[k], 1, .3 + arp * .12])); if (str) c.forEach(m => L.push([strings, o, m, 4.3, str])); if (str > .8) L.push([strings, o, c[0] - 12, 4.3, str]); };
    const V1 = [[45, 52, 57, 60], [41, 48, 53, 60], [48, 55, 60, 64], [43, 50, 55, 62]], V2 = [[41, 48, 57, 60], [43, 50, 59, 62], [40, 52, 55, 64], [45, 52, 60, 64]], V3 = [[41, 53, 57, 60], [43, 55, 59, 62], [48, 55, 64, 67], [48, 55, 60, 64]]; let o = 0;
    MOT.forEach(([t, m, l]) => L.push([piano, o + t * 1.2, m, l * 1.4, .6])); o += 6;
    const mel = (o, b) => { const q = [[[0, 76, 2], [2, 72, 1], [3, 74, 1]], [[0, 72, 3], [3, 71, 1]], [[0, 67, 2], [2, 74, 1], [3, 76, 1]], [[0, 74, 4]], [[0, 76, 1], [1, 77, 1], [2, 79, 2]], [[0, 77, 1], [1, 76, 1], [2, 74, 2]], [[0, 76, 2], [2, 79, 1], [3, 83, 1]], [[0, 84, 3], [3, 79, 1]]][b % 8]; return q.map(([t, m, l]) => [o + t, m, l]); };
    for (let b = 0; b < 8; b++, o += 4) { P(o, (b < 4 ? V1 : V2)[b % 4], 1, b > 3 ? .5 : 0); mel(o, b).forEach(([t, m, l]) => L.push([piano, t, m, l, .62])); }
    for (let b = 0; b < 8; b++, o += 4) { P(o, (b < 4 ? V1 : V2)[b % 4], 2, .95); mel(o, b).forEach(([t, m, l]) => { L.push([piano, t, m, l, .75], [strings, t, m, l, 1.2]); }); }
    for (let b = 0; b < 8; b++, o += 4) { P(o, (b < 4 ? V2 : V3)[b % 4], 2, 1.25); mel(o, b + 4).forEach(([t, m, l]) => { L.push([piano, t, m, l, .8], [piano, t, m + 12, l, .35], [strings, t, m, l, 1.5], [strings, t, m - 12, l, .8]); }); }
    for (let b = 0; b < 4; b++, o += 4) { P(o, V3[b], 0, .45); [[0, 67, 2], [2, 74, 2]].forEach(([t, m, l]) => b < 3 && L.push([box, o + t, m + (b == 1 ? 5 : 0), l, .8])); } MOT2.forEach(([t, m, l]) => L.push([piano, o + t * 1.6, m, l * 2, .5])); L.push([strings, o, 48, 9, .5], [strings, o, 55, 9, .5], [strings, o, 64, 9, .4]); return play(L, 66);
  },
  epilogue() { const L = []; for (let b = 0; b < 4; b++) { const o = b * 8; (b % 2 ? MOT2 : MOT).forEach(([t, m, l]) => L.push([box, o + t * 1.5, m, l, .55])); const c = [[48, 60, 67], [45, 57, 64], [41, 57, 65], [43, 55, 62]][b]; c.forEach(m => L.push([strings, o, m, 8, .3])); } return play(L, 54, { loopAt: 32 }); },
};
