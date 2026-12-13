/* サイコス — サウンド（効果音とBGM）。音声ファイルは使わず、ブラウザの Web Audio で合成する */
(function (g) {
  const S = g.SAI = g.SAI || {};
  const KEY = 'saikosu.snd';
  const st = { sfx: true, bgm: true };
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v) { st.sfx = v.sfx !== false; st.bgm = v.bgm !== false; } } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };

  let quiet = false, ctx = null, master = null, sfxG = null, bgmG = null, disabled = false, want = null, timer = null, song = null, nextT = 0, step = 0;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function init() {
    if (ctx || disabled) return !!ctx;
    const AC = g.AudioContext || g.webkitAudioContext; if (!AC) { disabled = true; return false; }
    try {
      ctx = new AC(); ctx.onstatechange = () => { if (ctx.state === 'running' && song && timer) nextT = Math.max(nextT, ctx.currentTime + 0.05); }; master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
      sfxG = ctx.createGain(); sfxG.gain.value = 0.55; sfxG.connect(master);
      bgmG = ctx.createGain(); bgmG.gain.value = 0.2; bgmG.connect(master);
    } catch (e) { disabled = true; ctx = null; return false; }
    return true;
  }
  // 音が出る状態へ戻す。iOSでは suspended 以外に interrupted（通話・バックグラウンド復帰後）にもなる
  function wake() {
    if (!ctx || ctx.state === 'running') return;
    try { const r = ctx.resume(); if (r && r.catch) r.catch(() => {}); } catch (e) {}
  }
  function silent() { try { const b = ctx.createBuffer(1, 1, 22050), n = ctx.createBufferSource(); n.buffer = b; n.connect(ctx.destination); n.start(0); } catch (e) {} }
  function unlock() {
    if (!init()) return;
    if (ctx.state !== 'running') { silent(); wake(); }
    applyBgm();
  }

  /* ---- 音の部品 ---- */
  function tone(out, f, dur, type, vol, t, to) {
    const o = ctx.createOscillator(), a = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(vol, t + 0.008); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(a); a.connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  let nbuf = null;
  function noise(out, dur, vol, t, ftype, ff, to) {
    if (!nbuf) { nbuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ctx.createBufferSource(); s.buffer = nbuf; const f = ctx.createBiquadFilter(), a = ctx.createGain();
    f.type = ftype; f.frequency.setValueAtTime(ff, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(a); a.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  const kick = (out, t, v = 0.9) => { tone(out, 150, 0.22, 'sine', v, t, 42); noise(out, 0.03, v * 0.25, t, 'lowpass', 900); };
  const snare = (out, t, v = 0.4) => { noise(out, 0.16, v, t, 'highpass', 1500); tone(out, 190, 0.1, 'triangle', v * 0.6, t, 110); };
  const hat = (out, t, v = 0.12) => noise(out, 0.04, v, t, 'highpass', 7000);

  /* ---- 効果音 ---- */
  const SFX = {
    click: (t) => tone(sfxG, 760, 0.05, 'triangle', 0.18, t),
    roll: (t) => { for (let i = 0; i < 9; i++) noise(sfxG, 0.035, 0.35, t + i * 0.055 + Math.random() * 0.02, 'bandpass', 1800 + Math.random() * 2200); },
    land: (t) => { tone(sfxG, 200, 0.16, 'sine', 0.6, t, 70); noise(sfxG, 0.05, 0.25, t, 'lowpass', 1200); },
    step: (t) => tone(sfxG, 560, 0.07, 'sine', 0.3, t, 640),
    coin: (t) => { tone(sfxG, 1175, 0.07, 'square', 0.14, t); tone(sfxG, 1568, 0.18, 'square', 0.14, t + 0.07); },
    lose: (t) => { tone(sfxG, 520, 0.12, 'square', 0.14, t); tone(sfxG, 330, 0.2, 'square', 0.14, t + 0.1); },
    card: (t) => { noise(sfxG, 0.14, 0.3, t, 'bandpass', 2500, 900); tone(sfxG, 660, 0.14, 'triangle', 0.22, t + 0.08); tone(sfxG, 990, 0.2, 'triangle', 0.2, t + 0.15); },
    fire: (t) => { tone(sfxG, 740, 0.12, 'triangle', 0.28, t); tone(sfxG, 1110, 0.2, 'triangle', 0.22, t + 0.06); },
    lap: (t) => [523, 659, 784, 1047].forEach((f, i) => tone(sfxG, f, 0.18, 'triangle', 0.25, t + i * 0.09)),
    battle: (t) => { tone(sfxG, 110, 0.7, 'sawtooth', 0.28, t, 330); noise(sfxG, 0.5, 0.25, t, 'bandpass', 400, 3000); tone(sfxG, 70, 0.4, 'sine', 0.7, t + 0.45, 40); },
    hit: (t) => { noise(sfxG, 0.2, 0.7, t, 'lowpass', 1800, 200); tone(sfxG, 160, 0.22, 'sine', 0.8, t, 45); tone(sfxG, 880, 0.06, 'square', 0.15, t); },
    block: (t) => { tone(sfxG, 300, 0.18, 'square', 0.2, t); tone(sfxG, 450, 0.12, 'square', 0.15, t + 0.02); noise(sfxG, 0.08, 0.2, t, 'highpass', 3000); },
    win: (t) => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(sfxG, f, i > 3 ? 0.32 : 0.16, 'triangle', 0.3, t + i * 0.13)),
    fanfare: (t) => {
      const n = (f, d, o, v = 0.24) => { tone(sfxG, f, d, 'sawtooth', v * 0.55, t + o); tone(sfxG, f * 2, d, 'square', v * 0.22, t + o); tone(sfxG, f / 2, d, 'triangle', v * 0.5, t + o); };
      [[392, 0.11, 0], [392, 0.11, 0.14], [392, 0.11, 0.28], [523, 0.5, 0.42], [659, 0.11, 1.05], [659, 0.11, 1.19], [659, 0.11, 1.33], [784, 1.0, 1.47]].forEach((x) => n(x[0], x[1], x[2]));
      [523, 659, 784].forEach((f) => tone(sfxG, f, 1.3, 'triangle', 0.16, t + 1.47));
      kick(sfxG, t, 0.9); kick(sfxG, t + 0.42, 0.8); kick(sfxG, t + 1.47, 1.0); noise(sfxG, 1.4, 0.32, t + 1.47, 'highpass', 5000);
      [1047, 1319, 1568, 2093, 1568, 2093].forEach((f, i) => tone(sfxG, f, 0.2, 'triangle', 0.16, t + 2.55 + i * 0.09));
    },
    bad: (t) => [392, 330, 262].forEach((f, i) => tone(sfxG, f, 0.3, 'sawtooth', 0.14, t + i * 0.16)),
    bid: (t) => { tone(sfxG, 880, 0.08, 'square', 0.12, t); tone(sfxG, 1175, 0.12, 'square', 0.12, t + 0.08); },
    turn: (t) => { tone(sfxG, 660, 0.1, 'sine', 0.25, t); tone(sfxG, 880, 0.22, 'sine', 0.25, t + 0.1); }
  };
  function sfx(name) {
    if (quiet || !st.sfx || disabled || !SFX[name]) return;
    if (!ctx) return;
    if (ctx.state !== 'running') { wake(); return; }   // 止まっていたら起こす（この1音は鳴らない）。次の操作から鳴る
    try { SFX[name](ctx.currentTime + 0.01); } catch (e) {}
  }

  /* ---- BGM（16ステップのシーケンサー。迫力のある短いループを合成） ---- */
  // コード進行の根音（MIDI）。Am – F – C – G
  const ROOTS = [57, 53, 48, 55], TRI = [[0, 3, 7], [0, 4, 7], [0, 4, 7], [0, 4, 7]];
  const SONGS = {
    title: {
      bpm: 78, steps: 64,
      play(s, t, d) {
        const bar = (s >> 4) & 3, k = s & 15, r = ROOTS[bar], tri = TRI[bar];
        if (k === 0) {
          [0, 7, 12].forEach((o) => tone(bgmG, hz(r - 12 + o), d * 16, 'sawtooth', 0.07, t));
          tri.forEach((o) => tone(bgmG, hz(r + 12 + o), d * 16, 'triangle', 0.06, t));
          kick(bgmG, t, 1.0);
        }
        if (k === 8) kick(bgmG, t, 0.7);
        if (k === 4 || k === 12) tone(bgmG, hz(r - 24), d * 3, 'sine', 0.35, t);
        if (k % 2 === 0) tone(bgmG, hz(r + 24 + tri[(k / 2) % 3]), d * 1.6, 'triangle', 0.085, t);
        if (k === 12 && bar === 3) { snare(bgmG, t, 0.3); }
        if (k === 14) hat(bgmG, t, 0.08);
      }
    },
    game: {
      bpm: 132, steps: 64,
      play(s, t, d) {
        const bar = (s >> 4) & 3, k = s & 15, r = ROOTS[bar], tri = TRI[bar];
        if (k % 4 === 0) kick(bgmG, t, 0.95);
        if (k === 4 || k === 12) snare(bgmG, t, 0.38);
        if (k % 2 === 0) hat(bgmG, t, k % 4 === 2 ? 0.16 : 0.09);
        if (k % 2 === 0 || k === 7 || k === 15) tone(bgmG, hz(r - 12), d * 1.7, 'sawtooth', 0.12, t);
        if (k === 0 || k === 6 || k === 10) [0, 7].forEach((o) => tone(bgmG, hz(r + o), d * 2.6, 'square', 0.04, t));
        const lead = [0, 2, 1, 2, 0, 1, 2, 1][((k >> 1) + (bar === 3 ? 3 : 0)) & 7];
        if (k % 2 === 0) tone(bgmG, hz(r + 24 + tri[lead % 3] + (k === 14 ? 12 : 0)), d * 1.8, 'triangle', 0.1, t);
        if (k === 0 && bar === 0) tone(bgmG, hz(r + 12), d * 8, 'sawtooth', 0.05, t);
      }
    }
  };
  function pump() {
    if (!song || !ctx) return;
    const d = 60 / song.bpm / 4;
    while (nextT < ctx.currentTime + 0.25) {
      try { song.play(step % song.steps, nextT, d); } catch (e) {}
      nextT += d; step++;
    }
  }
  function stopBgm() { if (timer) { clearInterval(timer); timer = null; } song = null; }
  function applyBgm() {
    if (disabled || !ctx) return;
    if (!st.bgm || !want || !SONGS[want]) { stopBgm(); return; }
    if (song === SONGS[want] && timer) return;
    stopBgm(); song = SONGS[want]; step = 0; nextT = ctx.currentTime + 0.1;
    timer = setInterval(pump, 60); pump();
  }
  function bgm(name) { want = name; applyBgm(); }

  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) { try { ctx.suspend(); } catch (e) {} } else wake(); });
  // 画面に触れるたびに、止まっていれば起こす（iOSは touchend / click でないと解除されないことがある）
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach((ev) => document.addEventListener(ev, () => { if (ctx && ctx.state !== 'running') { silent(); wake(); } }, { passive: true, capture: true }));
  g.addEventListener('pageshow', () => wake());

  S.snd = {
    st, unlock, sfx, bgm, ready: () => !!ctx && ctx.state === 'running',
    disable() { disabled = true; stopBgm(); },
    quiet(v) { quiet = !!v; },
    set(k, v) { st[k] = !!v; save(); if (k === 'bgm') applyBgm(); },
    toggle(k) { S.snd.set(k, !st[k]); return st[k]; }
  };
})(window);
