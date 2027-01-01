/* 効果音。音声ファイルは使わず、その場で合成する */
let ac = null, out = null; const off = { fx: false, bgm: false, talk: false };
try { for (const k in off) off[k] = localStorage.getItem('ykm-off-' + k) === '1'; } catch (e) { /* 保存できない設定でも動かす */ }
/* k: 'fx'（効果音）か 'bgm'（音楽）か 'talk'（CPUのセリフ。文字だけ） */
export const isOff = (k) => off[k];
export function toggle(k) { off[k] = !off[k]; try { localStorage.setItem('ykm-off-' + k, off[k] ? '1' : '0'); } catch (e) { /* 無視 */ } return off[k]; }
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
  lose: () => { tone(420, 300, 0.12, 'triangle', 0.3); tone(300, 190, 0.2, 'triangle', 0.3, 0.11); }, step: () => tone(520, 700, 0.06, 'triangle', 0.24), warp: () => { tone(300, 1400, 0.5, 'sine', 0.3); tone(1400, 500, 0.4, 'sine', 0.22, 0.5); },
  stamp: () => { tone(160, 60, 0.18, 'triangle', 1); noise(0.06, 500, 0.8); [784, 988, 1175, 1568].forEach((f, i) => tone(f, f, 0.18, 'triangle', 0.32, 0.22 + i * 0.08)); }, fire: () => { noise(0.5, 1200, 0.35); tone(700, 120, 0.3, 'sine', 0.1); },
  drum: () => { for (let i = 0; i < 26; i++) tone(170, 90, 0.07, 'triangle', 0.2 + i * 0.02, i * 0.08); }, reveal: () => { [392, 523, 659].forEach((f) => tone(f, f, 0.4, 'triangle', 0.26)); noise(0.2, 3000, 0.3); }, fan: () => [[523, 0], [523, 0.13], [523, 0.26], [698, 0.39], [880, 0.62], [784, 0.78], [880, 0.92], [1047, 1.08]].forEach(([f, t], i) => { tone(f, f, i > 6 ? 0.9 : 0.2, 'square', 0.13, t); tone(f / 2, f / 2, i > 6 ? 0.9 : 0.2, 'triangle', 0.3, t); }),
  roll: () => { for (let i = 0; i < 7; i++) noise(0.04, 1800 + i * 120, 0.5, i * 0.07); }, beat: () => { tone(210, 120, 0.1, 'triangle', 0.7); noise(0.04, 1500, 0.3); }, good: () => { tone(880, 880, 0.08, 'triangle', 0.35); tone(1320, 1320, 0.14, 'triangle', 0.35, 0.07); }, miss: () => tone(200, 150, 0.14, 'sawtooth', 0.12), emo: () => { tone(800, 1100, 0.07, 'sine', 0.3); tone(1100, 1500, 0.08, 'sine', 0.3, 0.08); }, squirt: () => { noise(0.18, 2600, 0.4); tone(700, 300, 0.15, 'sine', 0.15); }, don: () => { tone(130, 48, 0.4, 'triangle', 1.1); noise(0.05, 400, 0.6); },
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, i === 5 ? 0.5 : 0.16, 'triangle', 0.45, i * 0.12)),
};
export function play(n) { if (off.fx || !ac || ac.state !== 'running') return; try { FX[n] && FX[n](); } catch (e) { console.warn(e); } }

/* BGM。16分音符ごとの並びをくり返す（数字は半音、'.'は休み）。ヨナ抜き音階で銭湯らしく */
const SONGS = {
  lobby: { bpm: 92, mel: '12 . . 16 19 . 16 . 14 . 12 . 9 . . . 7 . 9 . 12 . 14 . 16 . . . 14 . . . 12 . . 16 19 . 21 . 19 . 16 . 14 . . . 16 . 14 . 12 . 9 . 12 . . . . . . .', bass: '0 . . . 7 . . . 9 . . . 4 . . . 5 . . . 0 . . . 7 . . . 7 . . . 0 . . . 7 . . . 9 . . . 4 . . . 5 . . . 7 . . . 0 . . . 0 . . .', hat: 4, wave: 'triangle' },
  opening: { bpm: 100, mel: '. . . . 12 . 16 . 19 . . . 21 . 19 . 16 . . . 14 . 16 . 12 . . . . . . . 9 . 12 . 14 . 16 . 19 . . . 24 . 21 . 19 . 21 . 24 . 26 . 28 . . . 28 . 31 .', bass: '0 . . . 7 . . . 0 . . . 7 . . . 9 . . . 4 . . . 9 . . . 4 . . . 5 . . . 0 . . . 5 . . . 0 . . . 7 . 7 . 7 . 7 . 7 7 7 7 7 7 7 7', hat: 4, wave: 'triangle' },
  board: { bpm: 112, mel: '12 . 14 16 . 16 14 . 12 . 9 . 12 . . . 14 . 16 19 . 19 16 . 14 . . . . . . . 16 . 19 21 . 21 19 . 16 . 14 . 16 . . . 12 . 14 16 . 14 12 9 12 . . . . . . .', bass: '0 . . 7 . . 0 . 9 . . 4 . . 9 . 5 . . 0 . . 5 . 7 . . 2 . . 7 . 0 . . 7 . . 0 . 9 . . 4 . . 9 . 5 . . 7 . . 7 . 0 . . 7 . . 0 .', hat: 2, wave: 'triangle' },
  game2: { bpm: 148, mel: '21 . 19 . 16 19 . 16 14 . 12 . 14 . 16 . 19 . 16 . 14 16 . 14 12 . 9 . 12 . . . 21 . 24 . 21 19 . 16 19 . 21 . 24 . 26 . 28 . 26 24 21 . 24 . 19 . 21 . 24 . . .', bass: '9 . 9 . 4 . 9 . 5 . 5 . 0 . 5 . 0 . 0 . 7 . 0 . 7 . 2 . 7 . 7 . 9 . 9 . 4 . 9 . 5 . 5 . 0 . 5 . 7 . 7 . 2 . 7 . 0 . 7 . 0 . 0 .', hat: 2, wave: 'square' },
  final: { bpm: 104, mel: '12 . . 12 16 . 19 . 24 . . . 21 . 19 . 21 . . 19 16 . 14 . 16 . . . . . . . 14 . . 14 16 . 19 . 21 . . . 24 . 21 . 19 . 16 . 14 . 16 . 12 . . . . . . .', bass: '0 . 7 . 0 . 7 . 9 . 4 . 9 . 4 . 5 . 0 . 5 . 0 . 7 . 2 . 7 . 7 . 7 . 2 . 7 . 2 . 9 . 4 . 9 . 4 . 5 . 0 . 7 . 2 . 0 . 7 . 0 . . .', hat: 4, wave: 'triangle' },
  game: { bpm: 138, mel: '12 . 12 14 16 . 19 . 21 . 19 16 14 . . . 16 . 16 19 21 . 24 . 21 19 16 . 14 . . . 12 . 12 14 16 . 19 . 24 . 21 19 21 . . . 19 . 16 14 16 . 12 . 14 16 14 9 12 . . .', bass: '0 . 0 . 7 . 0 . 9 . 9 . 4 . 9 . 5 . 5 . 0 . 5 . 7 . 7 . 2 . 7 . 0 . 0 . 7 . 0 . 9 . 9 . 4 . 9 . 5 . 5 . 7 . 7 . 0 . 7 . 0 . . .', hat: 2, wave: 'square' },
};
for (const s of Object.values(SONGS)) { s.mel = s.mel.split(' '); s.bass = s.bass.split(' '); }
let song = null, songName = '', stepNo = 0, nextAt = 0;
/* 残り時間が少ないときに速くする */
let rush = 1; export const hurry = (on) => { rush = on ? 1.22 : 1; };
export function music(n) { if (n === songName) return; songName = n; song = SONGS[n] || null; stepNo = 0; nextAt = 0; }
setInterval(() => {
  if (!song || off.bgm || !ac || ac.state !== 'running') { nextAt = 0; return; }
  const now = ac.currentTime, len = 60 / (song.bpm * rush) / 4; if (nextAt < now) nextAt = now + 0.05;
  while (nextAt < now + 0.3) {
    const i = stepNo % song.mel.length, at = nextAt - now, hz = (n) => 220 * 2 ** ((n + 3) / 12);
    if (song.mel[i] !== '.') tone(hz(+song.mel[i]), hz(+song.mel[i]), len * 2.2, song.wave, song.wave === 'square' ? 0.045 : 0.13, at);
    if (song.bass[i] !== '.') tone(hz(+song.bass[i] - 12), hz(+song.bass[i] - 12), len * 1.8, 'triangle', 0.17, at);
    if (i % song.hat === 0) noise(0.03, 6500, i % 8 === 4 ? 0.13 : 0.05, at);
    stepNo++; nextAt += len;
  }
}, 100);
export function sleep(on) { if (ac) (on ? ac.suspend() : ac.resume()).catch(() => {}); }
