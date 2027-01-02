/* 音。すべてその場で合成する（オルゴール風） */
import { store } from './ui.js';
let ac = null, out = null, timer = 0, at = 0, step = 0, off = store.get('mute') === true;
export const muted = () => off;
export function toggle() { off = !off; store.set('mute', off); if (off) stop(); else unlock(); return off; }
export function unlock() {
  if (off) return; try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (!out) { out = ac.createGain(); out.gain.value = .5; out.connect(ac.destination); } if (ac.state !== 'running') ac.resume(); if (!timer) { at = ac.currentTime + .1; timer = setInterval(pump, 250); } } catch (e) { /* 音が出せなくても遊べる */ }
}
export function stop() { clearInterval(timer); timer = 0; if (ac) ac.suspend(); }
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
function bell(n, t, v, len = 1.6) { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0004, t + len); g.connect(out); for (const [m, a] of [[1, 1], [2.01, .28], [4.1, .08]]) { const o = ac.createOscillator(), k = ac.createGain(); o.frequency.value = hz(n) * m; k.gain.value = a; o.connect(k).connect(g); o.start(t); o.stop(t + len); } }
/* 静かな8小節のくり返し。会話のじゃまをしない大きさ */
const CH = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62], [60, 64, 67], [52, 55, 59], [53, 57, 60], [55, 60, 62]], ME = [76, 0, 79, 0, 76, 74, 72, 0, 72, 0, 69, 0, 67, 0, 69, 72, 74, 0, 76, 0, 74, 72, 74, 0, 72, 0, 74, 0, 71, 0, 67, 0];
function pump() { if (!ac || ac.state !== 'running') { if (ac) at = ac.currentTime + .1; return; } if (at < ac.currentTime) at = ac.currentTime + .05; while (at < ac.currentTime + .7) { const c = CH[Math.floor(step / 4) % 8]; bell(c[[0, 1, 2, 1][step % 4]], at, .035, 1.8); const m = ME[step % 32]; if (m && step % 64 < 32) bell(m, at, .05, 2); step++; at += .46; } }
const SE = { tap: [[84, 0]], pick: [[72, 0], [79, .08]], show: [[67, 0], [72, .1], [76, .2], [84, .32]], new: [[72, 0], [78, .09], [81, .18], [86, .27], [90, .38]], get: [[76, 0], [83, .1], [88, .2]], chap: [[60, 0], [67, .18], [72, .36], [76, .54]] };
export function play(k) { if (off || !ac || ac.state !== 'running') return; for (const [n, d] of SE[k] || []) bell(n, ac.currentTime + d, k === 'tap' ? .07 : .12, 1.2); }
document.addEventListener('visibilitychange', () => { if (!ac || off) return; document.hidden ? ac.suspend() : ac.resume(); });
