/* 効果音。音声ファイルは使わず、その場で合成する */
let ac = null, out = null, muted = false;
try { muted = localStorage.getItem('ykm-mute') === '1'; } catch (e) { /* 保存できない設定でも動かす */ }
export const isMuted = () => muted;
export function toggleMute() { muted = !muted; try { localStorage.setItem('ykm-mute', muted ? '1' : '0'); } catch (e) { /* 無視 */ } return muted; }
export function unlock() {
  try {
    if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination); }
    if (ac.state !== 'running') ac.resume().catch(() => {});
  } catch (e) { ac = null; }
}
function tone(f0, f1, len, type, vol, at = 0) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02);
}
function noise(len, freq, vol, at = 0) {
  const n = Math.floor(ac.sampleRate * len), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.7; g.gain.value = vol; s.connect(f).connect(g).connect(out); s.start(ac.currentTime + at);
}
const FX = {
  coin: () => { tone(1050, 1050, 0.06, 'square', 0.1); tone(1570, 1570, 0.16, 'square', 0.1, 0.06); }, jump: () => tone(330, 760, 0.16, 'triangle', 0.35), boom: () => { noise(0.7, 260, 1.6); tone(150, 35, 0.6, 'sawtooth', 0.5); }, quack: () => { tone(520, 330, 0.13, 'sawtooth', 0.22); tone(560, 350, 0.14, 'sawtooth', 0.22, 0.15); },
  tap: () => tone(700, 950, 0.07, 'triangle', 0.3), dash: () => noise(0.16, 1500, 0.5),
  hit: () => { tone(230, 70, 0.17, 'triangle', 0.9); noise(0.08, 900, 0.7); tone(900, 1500, 0.09, 'sine', 0.2, 0.02); },   // かこーん
  fall: () => tone(900, 190, 0.5, 'sine', 0.3), splash: () => { noise(0.5, 800, 1); noise(0.3, 2400, 0.4, 0.05); },
  count: () => tone(620, 600, 0.13, 'square', 0.14), go: () => { tone(940, 930, 0.35, 'square', 0.16); },
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, i === 5 ? 0.5 : 0.16, 'triangle', 0.45, i * 0.12)),
};
export function play(n) { if (muted || !ac || ac.state !== 'running') return; try { FX[n] && FX[n](); } catch (e) { console.warn(e); } }

/* BGM。16分音符ごとの並びをくり返す（数字は半音、'.'は休み）。ヨナ抜き音階で銭湯らしく */
const SONGS = {
  lobby: { bpm: 92, mel: '12 . . 16 19 . 16 . 14 . 12 . 9 . . . 7 . 9 . 12 . 14 . 16 . . . 14 . . . 12 . . 16 19 . 21 . 19 . 16 . 14 . . . 16 . 14 . 12 . 9 . 12 . . . . . . .', bass: '0 . . . 7 . . . 9 . . . 4 . . . 5 . . . 0 . . . 7 . . . 7 . . . 0 . . . 7 . . . 9 . . . 4 . . . 5 . . . 7 . . . 0 . . . 0 . . .', hat: 4, wave: 'triangle' },
  game: { bpm: 138, mel: '12 . 12 14 16 . 19 . 21 . 19 16 14 . . . 16 . 16 19 21 . 24 . 21 19 16 . 14 . . . 12 . 12 14 16 . 19 . 24 . 21 19 21 . . . 19 . 16 14 16 . 12 . 14 16 14 9 12 . . .', bass: '0 . 0 . 7 . 0 . 9 . 9 . 4 . 9 . 5 . 5 . 0 . 5 . 7 . 7 . 2 . 7 . 0 . 0 . 7 . 0 . 9 . 9 . 4 . 9 . 5 . 5 . 7 . 7 . 0 . 7 . 0 . . .', hat: 2, wave: 'square' },
};
for (const s of Object.values(SONGS)) { s.mel = s.mel.split(' '); s.bass = s.bass.split(' '); }
let song = null, songName = '', stepNo = 0, nextAt = 0;
export function music(n) { if (n === songName) return; songName = n; song = SONGS[n] || null; stepNo = 0; nextAt = 0; }
setInterval(() => {
  if (!song || muted || !ac || ac.state !== 'running') { nextAt = 0; return; }
  const now = ac.currentTime, len = 60 / song.bpm / 4; if (nextAt < now) nextAt = now + 0.05;
  while (nextAt < now + 0.3) {
    const i = stepNo % song.mel.length, at = nextAt - now, hz = (n) => 220 * 2 ** ((n + 3) / 12);
    if (song.mel[i] !== '.') tone(hz(+song.mel[i]), hz(+song.mel[i]), len * 2.2, song.wave, song.wave === 'square' ? 0.045 : 0.13, at);
    if (song.bass[i] !== '.') tone(hz(+song.bass[i] - 12), hz(+song.bass[i] - 12), len * 1.8, 'triangle', 0.17, at);
    if (i % song.hat === 0) noise(0.03, 6500, i % 8 === 4 ? 0.13 : 0.05, at);
    stepNo++; nextAt += len;
  }
}, 100);
export function sleep(on) { if (ac) (on ? ac.suspend() : ac.resume()).catch(() => {}); }
