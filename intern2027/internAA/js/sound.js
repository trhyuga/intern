/* 音。曲は6つ、効果音は15種（audio/）。どの端末でも、同じ進行に合わせて自分で鳴らす。
   読めない時や、鳴らせない端末では、だまって遊べる。話している間は、曲を小さくする */
import { store } from './ui.js';
const LONG = { title: 43.5, journey: 58.5, adventure: 48.5, keeper: 43.5, treasure: 27, campfire: 58.5 }, ONCE = ['treasure'];
const SE = ['tap', 'confirm', 'page', 'ready', 'transition', 'discovery', 'common', 'shard', 'growth', 'gift', 'puzzle', 'cooperate', 'keeper_surprise', 'chest', 'treasure_sparkle'];
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1), sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const set = { off: false, music: true, bgm: 16, se: 40, ...(store.get('sound') || {}) };
let ac = null, all, music, fx, now = null, want = '', talk = false, turn = 0, away = false, waking = null, left = null; const files = new Map(), heard = new Set();
export const setting = () => ({ ...set });
export function change(k, v) { set[k] = v; store.set('sound', set); levels(); if (!set.off && set.music) begin(); else hush(); }
function levels() { if (!ac) return; const t = ac.currentTime; all.gain.setTargetAtTime(set.off ? 0 : .85, t, .05); music.gain.setTargetAtTime(set.music ? set.bgm / 100 * (talk ? .42 : 1) : 0, t, .25); fx.gain.setTargetAtTime(set.se / 100 * (talk ? .7 : 1), t, .05); }
/* 読みこんだ音は、音の仕組みを作り直しても使えるよう、鳴らす物とは別の所でほどく */
let opener = null; const decode = (b) => new Promise((ok, no) => { opener ||= new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, 1, 44100); opener.decodeAudioData(b, ok, no); });
function file(f) { if (!files.has(f)) files.set(f, fetch(new URL(`../audio/${f}.mp3`, import.meta.url)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => decode(b)).catch(() => { files.delete(f); return null; })); return files.get(f); }
function build() {
  ac = new (window.AudioContext || window.webkitAudioContext)(); [all, music, fx] = [0, 0, 0].map(() => ac.createGain()); music.connect(all); fx.connect(all); all.connect(ac.destination); levels();
  const me = ac; ac.onstatechange = () => { if (me !== ac) return; if (ac.state === 'interrupted') away = true; else if (ac.state === 'running') begin(); };
}
const wake = () => { try { waking = ac.resume(); waking.then(begin, () => {}); } catch (e) { waking = null; } };
/* 画面にさわった時に呼ぶ。自動では鳴らせない端末が多いため。
   iPhone は、ほかのアプリから戻ると音の仕組みが止まったままになり、再開の合図も効かないことがある。離れた後の最初の操作で、作り直す */
export function unlock() {
  if (set.off) return;
  try {
    if (!ac) { build(); for (const k of SE) file('se/' + k); }
    else if (ac.state === 'closed' || ac.state === 'interrupted' || (away && (IOS || ac.state !== 'running'))) { const old = ac; left = spot() || left; turn++; now = null; build(); try { old.close().catch(() => {}); } catch (e) { /* もう閉じている */ } }
    away = false; if (ac.state !== 'running') wake(); else begin();
  } catch (e) { /* 音が出せなくても遊べる */ }
}
/* いまの曲と、どこまで進んだか */
function spot() { if (!now) return null; const at = ac.currentTime - now.t + now.from; return { name: now.name, at: ONCE.includes(now.name) ? at : at % LONG[now.name] }; }
function hush(sec = 1.1) { turn++; if (!now) return; const { src, g } = now, t = ac.currentTime; now = null; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + sec); try { src.stop(t + sec + .05); } catch (e) { /* もう止まっている */ } }
async function begin() {
  if (!ac || ac.state !== 'running' || set.off || !set.music || !want || (now && now.name === want)) return; const name = want, my = ++turn, b = await file('bgm/' + name); if (!b || my !== turn || want !== name || set.off || !set.music) return;
  const from = left && left.name === name ? left.at : 0; left = null; if (from >= b.duration) return; hush(); turn = my; const src = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime; src.buffer = b; src.loop = !ONCE.includes(name);
  const over = b.duration - LONG[name]; if (over > .012) { src.loopStart = .025; src.loopEnd = .025 + LONG[name]; }      // MP3の前後に付く、ごく短い無音をとばす
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 1.1); src.connect(g).connect(music); src.start(0, from); now = { name, src, g, t, from };
}
/* 場面が変わった時だけ曲を変える。同じ曲なら、そのまま続ける */
export function scene(name, talking) { if (talk !== talking) { talk = talking; levels(); } if (want === name) return; want = name; if (!name) hush(); else begin(); }
/* id を付けると、同じ出来事では1度しか鳴らさない */
export async function play(k, id = '', wait = 0) {
  if (set.off || !ac || document.hidden) return; if (id) { const key = id + k; if (heard.has(key)) return; heard.add(key); }
  const t0 = performance.now(), b = await file('se/' + k); if (ac.state !== 'running') await Promise.race([waking, sleep(400)]).catch(() => {});
  if (!b || set.off || document.hidden || ac.state !== 'running' || performance.now() - t0 > 1500) return;      // 遅れた音を、あとからまとめて鳴らさない
  const s = ac.createBufferSource(); s.buffer = b; s.connect(fx); s.start(ac.currentTime + wait);
}
/* 時計が動きだす音。カチリ → 静けさ → コチコチ → 町の鐘。画面の文が出る速さに合わせる */
export function clock(id) {
  if (set.off || !ac || ac.state !== 'running' || document.hidden || heard.has(id)) return; heard.add(id); const t0 = ac.currentTime;
  const tone = (at, hz, sec, vol, type = 'sine') => { const o = ac.createOscillator(), g = ac.createGain(), t = t0 + at; o.type = type; o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + sec); o.connect(g).connect(fx); o.start(t); o.stop(t + sec + .02); };
  tone(.4, 1500, .07, .5, 'triangle'); tone(.46, 900, .1, .5, 'triangle'); for (let k = 0; k < 14; k++) tone(2.6 + k * .5, k % 2 ? 1250 : 1700, .05, .35, 'triangle');
  for (const at of [4.7, 6.7, 8.7]) for (const [m, v, d] of [[1, .34, 3.2], [2.01, .2, 2.4], [2.76, .12, 1.6], [5.4, .05, .7]]) tone(at, 392 * m, d, v);
}
/* ほかのアプリへ移ったら止め、戻ったら続ける */
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) { away = true; try { ac.suspend().catch(() => {}); } catch (e) { /* 止められない時は、そのまま */ } } else if (!set.off) wake(); });
addEventListener('pagehide', () => { away = true; }); addEventListener('pageshow', (e) => { if (e.persisted) { away = true; if (ac && !set.off) wake(); } });
for (const k of ['touchend', 'click']) document.addEventListener(k, () => { if (ac && (away || ac.state !== 'running')) unlock(); }, true);      // ボタン以外にさわっても、音が戻る
