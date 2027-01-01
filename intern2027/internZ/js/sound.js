/* 音。sound/ の曲と効果音を鳴らす。まだ読めていない音と、音源のない音は、その場で合成する
   途切れないための決まり
   ・別のアプリや着信で止まったら、戻った時に起こす。起きなければ、次に画面へふれた時に出口ごと作り直し、曲は続きから鳴らす
   ・曲は4秒先まで予約しておく（画面の処理が重くても切れない）。次の曲が読めるまでは、今の曲を鳴らし続ける
   ・読み込みに失敗したら、間をあけてくり返す */
const off = { fx: false, bgm: false, talk: false }, TEST = ['localhost', '127.0.0.1'].includes(location.hostname);
try { for (const k in off) off[k] = localStorage.getItem('ykm-off-' + k) === '1'; } catch (e) { /* 保存できない設定でも動かす */ }
/* k: 'fx'（効果音）か 'bgm'（音楽）か 'talk'（CPUのセリフ。文字だけ） */
export const isOff = (k) => off[k];
export function toggle(k) { off[k] = !off[k]; try { localStorage.setItem('ykm-off-' + k, off[k] ? '1' : '0'); } catch (e) { /* 無視 */ } tick(); return off[k]; }

/* ───────── 音の出口 ───────── */
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform || '') && navigator.maxTouchPoints > 1);
let ac = null, out = null, se = null, bus = null, low = null, meter = null, away = false, stuck = false, built = 0, seenT = -1, seenAt = 0, told = false, onMute = null; const voices = new Set();
export const whenMute = (f) => { onMute = f; };
function build() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 対応していない端末 */ }
  try { ac = new AC({ latencyHint: 0.05 }); } catch (e) { try { ac = new AC(); } catch (x) { ac = null; return; } }
  built++; const me = ac, end = ac.createDynamicsCompressor(); end.threshold.value = -7; end.ratio.value = 12; end.attack.value = 0.003; end.release.value = 0.2; end.connect(ac.destination);
  const g = (v, to) => { const n = ac.createGain(); n.gain.value = v; n.connect(to); return n; }; out = g(0.42, end); se = g(0.68, end); low = g(1, end); bus = g(0.55, low);
  if (TEST) { meter = ac.createAnalyser(); meter.fftSize = 2048; end.connect(meter); }
  ac.onstatechange = () => { if (me === ac && me.state !== 'running' && !document.hidden) away = true; };
}
const nudge = () => { try { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* 次の機会に */ } };
/* 出口を作り直す。曲は止まった所から */
function rebuild() {
  const old = ac, c = cur; if (c) { place[c.id] = at(c); again = c.id; } cur = null; voices.clear(); old.onstatechange = null; try { const p = old.close(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* もう閉じている */ }
  ac = null; build();
}
/* 画面にふれるたびに呼ぶ。最初の1回で音の出口を作り、止まっていれば起こす */
export function unlock() {
  if (document.hidden) return; if (!ac) build(); else if (stuck || ac.state === 'closed' || (away && IOS)) rebuild(); if (!ac) return;
  if (away || stuck || ac.state !== 'running') { seenT = -1; nudge(); } away = stuck = told = false; tick();
}
/* 画面が隠れた（on）／戻った */
export function sleep(on) {
  if (!ac) return; if (on) { away = true; try { const p = ac.suspend(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* 無視 */ } return; }
  seenT = -1; if (ac.state !== 'running') nudge(); tick();
}
/* 本当に時計が進んでいるかを見張る。「動作中」と言いながら止まっている端末があるため */
function watch() {
  const now = performance.now(); if (document.hidden) { seenT = -1; return false; } if (seenT < 0) { seenT = ac.currentTime; seenAt = now; return ac.state === 'running'; }
  if (ac.state === 'running' && ac.currentTime > seenT + 0.01) { seenT = ac.currentTime; seenAt = now; stuck = told = false; return true; }
  if (now - seenAt > 1500) { seenAt = now; stuck = true; if (ac.state === 'running') { try { ac.suspend().then(nudge, nudge); } catch (e) { nudge(); } } else nudge(); if (!told && onMute && !(off.fx && off.bgm)) { told = true; onMute(); } }
  return ac.state === 'running';
}

/* ───────── 音源の読み込み ───────── */
const SEC = { opening: 14, lobby: 33.55, town_spring: 39.55, town_snow: 39.55, town_volcano: 39.55, town_festival: 39.55, midgame: 25.55, final_lap: 31.21, battle: 24.53, minigame: 29.54, minigame_final: 27.55, award_ceremony: 31.55, ending: 24 }, ONCE = { opening: 12.4, ending: 24 };
const have = {}, busy = {}, used = []; const wait = (ms) => new Promise((f) => { const q = setTimeout(go, ms); function go() { clearTimeout(q); removeEventListener('online', go); f(); } addEventListener('online', go); });
const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
const decode = (a) => new Promise((ok, ng) => { const c = OAC ? new OAC(1, 1, 48000) : ac; const p = c.decodeAudioData(a, ok, ng); if (p && p.catch) p.catch(ng); });
function load(id) {
  if (have[id] || busy[id]) return busy[id] || Promise.resolve(); const song = id in SEC, url = new URL(`../sound/${song ? 'bgm' : 'se'}/${id}.${song ? 'mp3' : 'wav'}`, import.meta.url);
  return busy[id] = (async () => {
    for (let n = 0; n < 7; n++) {
      if (n) await wait(Math.min(20000, 700 * 2 ** n)); const stop = window.AbortController ? new AbortController() : null, q = stop && setTimeout(() => stop.abort(), 25000);
      try { const r = await fetch(url, stop ? { signal: stop.signal } : {}); if (!r.ok) throw Error(String(r.status)); have[id] = await decode(await r.arrayBuffer()); if (song) keep(id); tick(); break; } catch (e) { /* もう一度 */ } finally { clearTimeout(q); }
    }
  })().finally(() => { delete busy[id]; });
}
/* 曲は展開すると大きいので、最近の4曲だけ持つ */
function keep(id) { const k = used.indexOf(id); if (k >= 0) used.splice(k, 1); used.push(id); for (let n = 0; used.length > 4 && n < used.length;) { const q = used[n]; if (q === want || (cur && cur.id === q) || next.includes(q)) { n++; continue; } used.splice(n, 1); delete have[q]; } }

/* ───────── 効果音 ───────── */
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
/* 鳴らす名前 → [音源, 音量, 続けて鳴らす時の最短の間（ミリ秒）, 頭を飛ばす秒数] */
const SE = {
  tap: ['ui_tap', 0.5, 80], ok: ['ui_confirm', 0.6], roll: ['dice_roll', 1.1], stop: ['dice_stop', 1.2], step: ['step', 0.5, 130], coin: ['coin', 0.7, 90], stamp: ['stamp', 1.1], item: ['item_get', 0.7], shop: ['shop_buy', 0.9], pal: ['friend_get', 0.75], taken: ['friend_lost', 1],
  lottery: ['lottery', 1.3], steam: ['steam', 0.8], splash: ['splash', 1.1, 120], volcano: ['volcano', 1.1], slide: ['ice_slide', 0.8], count: ['countdown_tick', 0.7], go: ['go', 0.95], over: ['time_up', 0.85], jump: ['jump', 0.6, 120], land: ['land', 0.45, 120], hit: ['hit', 0.8, 70], paint: ['paint', 0.35, 230], pass: ['pass', 0.95],
  warp: ['warp', 0.7, 500, 0.08], lose: ['coin_loss', 0.85, 150], fall: ['fall', 0.8, 150], boom: ['hot_water_bag_burst', 1.1, 120], quack: ['duck_quack', 0.9, 300], drum: ['drumroll', 0.9], reveal: ['award_reveal', 0.9], fire: ['fireworks', 0.75, 200], emo: ['stamp_press', 0.55, 120],
  dash: ['dash_whoosh', 0.55, 120], charge: ['body_charge', 0.95, 90, 0.23], squirt: ['water_gun', 0.6, 150], don: ['taiko_don', 1, 200], beat: ['taiko_don', 0.65, 200, 0.015], good: ['judgement_perfect', 0.65, 100], miss: ['judgement_miss', 0.5, 100],
  fight: ['battle_start', 1.1], fightwin: ['battle_win', 0.9], fightlose: ['battle_lose', 0.85], lap: ['checkpoint', 1.1], rule: ['reverse_rule', 0.95], win: ['minigame_win', 0.95], lost: ['minigame_lose', 0.8], victory: ['victory', 1],
};
const last = {}, log = [];
/* v: 音量の倍率（ほかの人の音は小さく） len: ここで切る（秒） */
export function play(n, v = 1, len = 0) {
  if (off.fx || !ac || ac.state !== 'running' || document.hidden) return; const now = performance.now(), d = SE[n];
  if (now - (last[n] ?? -1e9) < (d && d[2] || 50)) return; last[n] = now; if (TEST) { log.push(n); if (log.length > 400) log.shift(); }
  try {
    const b = d && have[d[0]]; if (d && d[0] && !b) load(d[0]); if (!b) { if (FX[n]) FX[n](); return; }
    if (voices.size >= 10) { const o = voices.values().next().value; voices.delete(o); o.stop(); }
    const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime; s.buffer = b; g.gain.value = d[1] * v; s.connect(g).connect(se); voices.add(s); s.onended = () => { voices.delete(s); g.disconnect(); }; s.start(t, d[3] || 0);
    if (len) { g.gain.setValueAtTime(d[1] * v, t + len - 0.08); g.gain.linearRampToValueAtTime(0, t + len); s.stop(t + len + 0.02); }
  } catch (e) { console.warn(e); }
}
/* 大事な音のあいだ、曲を小さくする */
export function duck(sec = 0.85) { if (!ac) return; const t = ac.currentTime, g = low.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0.42, t, 0.03); g.setTargetAtTime(1, t + sec, 0.12); }

/* ───────── 曲 ───────── */
let want = '', next = [], cur = null, again = ''; const place = {}, MIX = /^(town|mid|final_lap|lobby)/;   // MIX: 別の曲から戻った時に、続きから鳴らす曲
const at = (c) => { const p = c.off + Math.max(0, ac.currentTime - c.t0); return c.once ? p : p % SEC[c.id]; };
function part(c, when, from) { const s = ac.createBufferSource(); s.buffer = have[c.id]; s.connect(c.g); c.src.push(s); s.onended = () => { const k = c.src.indexOf(s); if (k >= 0) c.src.splice(k, 1); }; s.start(when, from); }
function start(id) {
  const t = ac.currentTime + 0.03, S = SEC[id], once = id in ONCE, from = again === id || MIX.test(id) ? place[id] || 0 : 0, g = ac.createGain(); if (again === id) again = ''; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + (from ? 0.4 : 0.12)); g.connect(bus);
  const c = cur = { id, g, t0: t, off: from, once, src: [], end: t + S - from }; if (once && from >= S) return; part(c, t, from);
}
/* くり返しは、正確に「曲の長さ」ごとに次を重ねて予約する。MP3の前後の空白が入っても、すき間ができない */
function pump(c) { if (c.once || !have[c.id]) return; const t = ac.currentTime, S = SEC[c.id]; while (c.end < t + 4) { if (c.end < t) { const miss = (t + 0.03 - c.end) % S; part(c, t + 0.03, miss); c.end = t + 0.03 + S - miss; } else { part(c, c.end, 0); c.end += S; } } }
function fade(c, sec) { if (MIX.test(c.id)) place[c.id] = at(c); const t = ac.currentTime, g = c.g.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + sec); for (const s of c.src) { try { s.stop(t + sec + 0.05); } catch (e) { /* 始まる前 */ } } setTimeout(() => c.g.disconnect(), sec * 1000 + 400); }
/* 鳴らしたい曲と、このあと使いそうな曲。毎コマ呼んでよい */
export function music(n, soon = []) { const key = soon.join(); if (n === want && key === next.join()) return; if (n !== want && !MIX.test(n)) delete place[n]; want = n; next = soon; for (const q of [n, ...soon]) if (q) { if (have[q]) keep(q); else load(q); } tick(); }
function tick() {
  if (!ac || !watch()) return; const id = off.bgm ? '' : want;
  if (cur && cur.id !== id && !(cur.id === 'opening' && id === 'lobby' && at(cur) < ONCE.opening) && (!id || have[id])) { fade(cur, 0.45); cur = null; }
  if (!cur && id) { if (have[id]) start(id); else load(id); } if (cur) pump(cur);
}
setInterval(tick, 200);
/* 最初の曲を先に、効果音は3つずつ読む */
export async function warm(first) { await load(first); const l = Object.values(SE).map((d) => d[0]).filter(Boolean); await Promise.all([0, 1, 2].map(async () => { while (l.length) await load(l.shift()); })); }
if (TEST) window.__snd = () => { let r = 0; if (meter && ac.state === 'running') { const a = new Float32Array(2048); meter.getFloatTimeDomainData(a); r = Math.sqrt(a.reduce((p, x) => p + x * x, 0) / 2048); } return { state: ac && ac.state, want, cur: cur && cur.id, at: cur && at(cur), rms: r, built, stuck, away, have: Object.keys(have), log: log.slice(), src: cur && cur.src.length, ac }; };
