/* 音。曲は6つ、効果音は15種（audio/）。どの端末でも、同じ進行に合わせて自分で鳴らす。
   読めない時や、鳴らせない端末では、だまって遊べる。話している間は、曲を小さくする */
import { store } from './ui.js';
const LONG = { title: 43.5, journey: 58.5, adventure: 48.5, keeper: 43.5, treasure: 27, campfire: 58.5 }, ONCE = ['treasure'];
const SE = ['tap', 'confirm', 'page', 'ready', 'transition', 'discovery', 'common', 'shard', 'growth', 'gift', 'puzzle', 'cooperate', 'keeper_surprise', 'chest', 'treasure_sparkle'];
const set = { off: false, music: true, bgm: 16, se: 40, ...(store.get('sound') || {}) };
let ac = null, all, music, fx, now = null, want = '', talk = false, turn = 0; const files = new Map(), heard = new Set();
export const setting = () => ({ ...set });
export function change(k, v) { set[k] = v; store.set('sound', set); levels(); if (!set.off && set.music) begin(); else hush(); }
function levels() { if (!ac) return; const t = ac.currentTime; all.gain.setTargetAtTime(set.off ? 0 : .85, t, .05); music.gain.setTargetAtTime(set.music ? set.bgm / 100 * (talk ? .42 : 1) : 0, t, .25); fx.gain.setTargetAtTime(set.se / 100 * (talk ? .7 : 1), t, .05); }
function file(f) { if (!files.has(f)) files.set(f, fetch(new URL(`../audio/${f}.mp3`, import.meta.url)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).catch(() => { files.delete(f); return null; })); return files.get(f); }
/* 画面にさわった時に呼ぶ。自動では鳴らせない端末が多いため */
export function unlock() {
  if (set.off) return; try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); [all, music, fx] = [0, 0, 0].map(() => ac.createGain()); music.connect(all); fx.connect(all); all.connect(ac.destination); levels(); for (const k of SE) file('se/' + k); } if (ac.state !== 'running') ac.resume().then(begin).catch(() => {}); else begin(); } catch (e) { /* 音が出せなくても遊べる */ }
}
function hush(sec = 1.1) { turn++; if (!now) return; const { src, g } = now, t = ac.currentTime; now = null; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + sec); try { src.stop(t + sec + .05); } catch (e) { /* もう止まっている */ } }
async function begin() {
  if (!ac || ac.state !== 'running' || set.off || !set.music || !want || (now && now.name === want)) return; const name = want, my = ++turn, b = await file('bgm/' + name); if (!b || my !== turn || want !== name || set.off || !set.music) return;
  hush(); turn = my; const src = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime; src.buffer = b; src.loop = !ONCE.includes(name);
  const over = b.duration - LONG[name]; if (over > .012) { src.loopStart = .025; src.loopEnd = .025 + LONG[name]; }      // MP3の前後に付く、ごく短い無音をとばす
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 1.1); src.connect(g).connect(music); src.start(); now = { name, src, g };
}
/* 場面が変わった時だけ曲を変える。同じ曲なら、そのまま続ける */
export function scene(name, talking) { if (talk !== talking) { talk = talking; levels(); } if (want === name) return; want = name; if (!name) hush(); else begin(); }
/* id を付けると、同じ出来事では1度しか鳴らさない */
export async function play(k, id = '', wait = 0) { if (set.off || !ac || ac.state !== 'running') return; if (id) { const key = id + k; if (heard.has(key)) return; heard.add(key); } const b = await file('se/' + k); if (!b || set.off) return; const s = ac.createBufferSource(); s.buffer = b; s.connect(fx); s.start(ac.currentTime + wait); }
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else if (!set.off) ac.resume().then(begin).catch(() => {}); });
