// ============================================================
//  五時間目 — 入口。タイトル・設定・保存・周回の進行
// ============================================================
import { Game, makeRenderer, STOP, A, sfx, stopAmbient, ambient, heartbeat, monitor, songs, stopSong, REDUCED, PI, skyMat } from './engine.js';
import { PART1, setupGround } from './story1.js';
import { PART2 } from './story2.js';
import { loadPeople } from './people.js';
import { tally } from './zones.js';
import * as X from './story3.js';

const LOOPS = [...PART1, ...PART2];
// 周を重ねるほど、場面が増えて長くなる（何周目の、何番目に差しこむか）
for (const [n, i, f] of [[2, 3, X.quietHall], [3, 1, X.farHuman], [4, 1, X.broadcast], [4, 2, g => X.seats(g, 4)], [5, 2, X.home], [6, 1, X.calls], [6, 2, X.eraser], [7, 2, X.curtains], [8, 2, X.names], [9, 1, X.streetTruth], [9, 3, X.wayHome], [10, 3, X.old10], [10, 5, X.gym10], [10, 6, X.infirm10], [10, 8, X.mirror10]]) LOOPS[n - 1].splice(i, 0, f);
const KEY = 'internY.v1', $ = q => document.querySelector(q);
let S = { loop: 1, scene: 0, cleared: 0, vol: .9, gentle: false, bri: 1, motion: false, grain: false, bgm: 1, amb: 1, se: 1 }; try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { } S.loop = Math.min(10, Math.max(1, S.loop | 0)); S.scene = Math.max(0, S.scene | 0); if (S.scene >= LOOPS[S.loop - 1].length) S.scene = 0; S.max = Math.min(10, Math.max(S.max | 0, S.cleared ? 10 : S.loop));
// セーブデータ：0=自動のひかえ（読みこみや周えらびの直前） / 1〜5=手で残したもの
const KS = 'internY.slots', NS = 5; let slots = []; try { slots = JSON.parse(localStorage.getItem(KS) || '[]') || []; } catch (e) { } if (!Array.isArray(slots)) slots = [];
const putSlot = (i, v) => { slots[i] = v; try { localStorage.setItem(KS, JSON.stringify(slots)); return true; } catch (e) { return false; } }, snap = () => ({ loop: S.loop, scene: S.scene, max: S.max, cleared: S.cleared, at: Date.now() });
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
// 3D が使えない時も、タイトルと設定は動くように、描画（g）は後から入れる。始められるのは boot.state が ready の時だけ
const boot = window.__boot; let g = null, lock = null, titleOn = false; window.__S = S; const playing = () => !!g && g.running;
const apply = () => { A.setVol(S.vol); A.setGentle(S.gentle); A.levels(S.bgm, S.amb, S.se); for (const k of ['bgm', 'amb', 'se']) $('#' + k).value = S[k]; REDUCED.on = S.gentle; REDUCED.motion = S.motion; REDUCED.grain = S.grain ? 0 : 1; if (g) { g.u.bri.value = S.bri; g.dust.o.visible = !S.grain; g.u.grain.value = (.010 + g.dread * .02) * REDUCED.grain; } $('#bri').value = S.bri; $('#motion').checked = S.motion; $('#grain').checked = S.grain; $('#vol').value = S.vol; $('#gentle').checked = S.gentle; }; apply();
async function wake() { try { if (navigator.wakeLock && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => lock = null); } } catch (e) { } }

function clean() { g.abort(); heartbeat(0); monitor(false); stopSong(.5); g.running = false; g.speed = 1; g.paused = false; titleOn = true; document.body.classList.remove('play'); for (const q of ['#sub', '#hint', '#clock', '#phone', '#credits', '#skip']) $(q).classList.remove('on'); }
async function title() {
  clean(); $('#title').classList.remove('off'); Object.assign(g.u.lid, { value: 0 }); for (const k of ['red', 'white', 'blur', 'ab', 'dead']) g.u[k].value = 0;
  const n = S.cleared && S.loop == 1 ? 11 : S.loop; const c = $('#title .count'); c.innerHTML = ''; if (S.loop > 1 || S.cleared) c.append(tally(S.cleared && S.loop == 1 ? 10 : S.loop - 1, 300, 110).image); const label = S.loop == 1 && S.scene == 0 ? 'はじめる' : 'つづきから'; if (boot.state == 'ready') $('#start').textContent = label;
  try { await g.zone_('ground', { mood: n > 10 ? 'gold' : ['day', 'day', 'day', 'haze', 'haze', 'dim', 'dim', 'dusk', 'dusk', 'night'][n - 1], cut: 1, plume: n > 1 && n < 11 ? .8 : 0, dread: 0, amb: n > 3 && n < 11 ? 'roof' : 'yard' }); const w = g.white(0, -47.3, { y: 11.9 }); w.root.rotation.y = 0; if (n > 4 && n < 11) { const c = setupGround(g); for (const k in c) { c[k].anim = 'slump'; c[k].setDecay(.5); c[k].faceTo(-6, 30); } } else if (n <= 2 || n > 10) { const c = setupGround(g); } if (boot.state == 'loading') { g.tick(0); if (g.shaderErr) boot.note('一部の絵が、正しく出ないかもしれません'); boot.ready(label); } if (A.ctx) songs.title(n); g.bg(g.open(2.5)); g.bg(g.shot(-7, 1.7, 30, 0, 5, -40, { to: [7, 2.1, 27], look: [0, 6, -40], dur: 90, fov: 48, ease: 'lin' })); } catch (e) { if (e !== STOP) { console.error(e); if (boot.state == 'loading') broke(g.lost ? 'lost' : 'init', e); } }
}
async function endCard(n) { // 周回の終わり：黒板に線が一本ふえる
  A.pre('bgm_aftermath');   heartbeat(0); monitor(false); stopSong(1); stopAmbient(); g.hush(); g.u.black.value = 1; g.clearZone(); for (const k of ['red', 'white', 'blur', 'ab', 'dead', 'lid']) g.u[k].value = 0; await g.wait(1); const e = $('#credits'); e.innerHTML = ''; const c = tally(n - 1, 420, 150).image; e.append(c); e.className = 'on'; sfx.chime({ det: n * .006, slow: 1 + n * .06, v: .1, to: n % 2 ? 4 : 9, cut: 5000 - n * 350 }); await g.wait(2.6); e.innerHTML = ''; e.append(tally(n, 420, 150).image); sfx.glassTap(); g.shake = .1; if (n > 2 && n < 10) songs.after(.75); await g.wait(n > 2 && n < 10 ? 5.5 : 3.2); stopSong(1.6); e.classList.remove('on'); await g.wait(1.6); e.className = '';
}
async function play(force) {
  if (!titleOn || !g || (force !== true && boot.state != 'ready')) return; titleOn = false; A.init(); apply(); wake(); g.abort(); const tk = g.token; document.activeElement && document.activeElement.blur(); $('#title').classList.add('off'); stopSong(1); sfx.toll(.25); document.body.classList.add('play'); g.running = true;
  try {
    await g.to('black', 1, 1.2); g.unshot();
    for (; ;) {
      const L = LOOPS[S.loop - 1]; g.loop = S.loop; for (; S.scene < L.length; S.scene++) { save(); g.noAmb = 0; g._f = null; g.scene = S.scene; if (S.scene) g.setHands({ dot: true }); /* 途中の場面から始めても、刺し跡は残す */ for (const k of ['red', 'blur', 'ab', 'dead', 'lid']) g.u[k].value = 0; await L[S.scene](g); g.hush(); g.hint(''); heartbeat(0); }
      const n = S.loop; if (n == 10) { S.cleared = 1; S.loop = 1; S.scene = 0; save(); await g.wait(.5); break; } S.loop = n + 1; S.scene = 0; S.max = Math.max(S.max, S.loop); save(); await endCard(n);
    }
    title();
  } catch (e) { if (e !== STOP) { console.error(e); if (tk === g.token) title(); } }
}
$('#start').onclick = () => play(); const cfg = $('#cfg'); const openCfg = () => { $('#toast').classList.remove('on'); cfg.hidden = false; $('#ingame').style.display = playing() ? '' : 'none'; if (playing()) { g.paused = true; A.suspend(); } }; const closeCfg = () => { cfg.hidden = true; if (g) g.paused = false; if (!g || !g.lost) A.resume(); save(); };
$('#cfgBtn').onclick = openCfg; $('#menuBtn').onclick = openCfg; $('#cfgClose').onclick = closeCfg; $('#toTitle').onclick = () => { closeCfg(); title(); }; $('#vol').oninput = e => { S.vol = +e.target.value; apply(); }; $('#gentle').onchange = e => { S.gentle = e.target.checked; apply(); }; for (const k of ['bgm', 'amb', 'se']) $('#' + k).oninput = e => { S[k] = +e.target.value; apply(); }; $('#bri').oninput = e => { S.bri = +e.target.value; apply(); }; $('#motion').onchange = e => { S.motion = e.target.checked; apply(); }; $('#grain').onchange = e => { S.grain = e.target.checked; apply(); };
let sure = 0; $('#reset').onclick = e => { if (!sure) { sure = 1; e.target.textContent = 'もう一度押すと、消えます'; setTimeout(() => { sure = 0; e.target.textContent = '進みぐあいを消して1周目から'; }, 4000); return; } sure = 0; S.loop = 1; S.scene = 0; S.cleared = 0; S.max = 1; save(); e.target.textContent = '消しました'; closeCfg(); if (boot.state == 'ready') title(); };
// ---------- セーブデータと、周えらび ----------
let toastT; const toast = (t, s = 2.4) => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), s * 1000); };
const sav = $('#sav'), when = t => { const d = new Date(t), q = x => String(x).padStart(2, '0'); return `${d.getMonth() + 1}/${d.getDate()} ${q(d.getHours())}:${q(d.getMinutes())}`; };
const el = (tag, txt, cls) => { const e = document.createElement(tag); if (txt) e.textContent = txt; if (cls) e.className = cls; return e; };
const twice = (b, label, fn) => { let on = 0; b.onclick = () => { if (on) { fn(); return; } on = 1; const h = b.innerHTML; b.textContent = label; b.classList.add('sure'); setTimeout(() => { if (b.isConnected) { on = 0; b.innerHTML = h; b.classList.remove('sure'); } }, 3500); }; };
function jump(v) { // いまの続きを「自動のひかえ」に残してから、別の所へ移る
  if (boot.state != 'ready') { toast(boot.state == 'loading' ? 'まだ準備中です。少し待ってください' : 'いまは始められません。タイトルの案内を見てください', 3.2); return; }
  const now = snap(); if (S.loop > 1 || S.scene) putSlot(0, now); S.loop = v.loop; S.scene = v.scene; S.cleared = S.cleared || v.cleared ? 1 : 0; S.max = Math.max(S.max, v.max || v.loop); if (S.scene >= LOOPS[S.loop - 1].length) S.scene = 0; save(); sav.hidden = true; cfg.hidden = true; clean(); A.resume(); play();
}
function panel(mode) {
  const L = sav.querySelector('.list'); L.innerHTML = ''; sav.querySelector('h2').textContent = { save: 'セーブする', load: 'セーブデータ', loops: '周をえらぶ' }[mode]; sav.querySelector('.lead').textContent = { save: 'いまの場面の始めから、再開できます。', load: 'えらぶと、そこから始まります。いまの続きは「自動」に残ります。', loops: 'たどり着いた周の、始めから遊べます。いまの続きはセーブデータの「自動」に残ります。' }[mode];
  if (mode == 'loops') { const d = el('div', '', 'loops'); for (let n = 1; n <= 10; n++) { const b = el('button', n <= S.max ? `${n}周目` : '―'); b.disabled = n > S.max; b.onclick = () => jump({ loop: n, scene: 0 }); d.append(b); } L.append(d); }
  else for (let i = mode == 'save' ? 1 : 0; i <= NS; i++) {
    const v = slots[i]; if (!i && !v) continue; const r = el('div', '', 'slot'), b = el('button'), del = el('button', 'けす', 'del'); b.append(document.createTextNode((i ? `${i}　` : '自動　') + (v ? `${v.loop}周目　場面 ${v.scene + 1}` : '（空き）'))); if (v) b.append(el('small', when(v.at) + (v.cleared ? '　クリア済み' : '')));
    const put = () => { toast(putSlot(i, snap()) ? 'セーブしました' : 'セーブできませんでした（端末の保存が使えません）'); panel(mode); };
    if (mode == 'save') { if (v) twice(b, 'もう一度押すと、上書きします', put); else b.onclick = put; } else { b.disabled = !v; b.onclick = () => jump(v); }
    r.append(b); if (v) { twice(del, '消す？', () => { putSlot(i, null); panel(mode); }); r.append(del); } L.append(r);
  }
  $('#toast').classList.remove('on'); sav.hidden = false;
}
$('#loadBtn').onclick = $('#loadBtn2').onclick = () => panel('load'); $('#loopBtn').onclick = $('#loopBtn2').onclick = () => panel('loops'); $('#saveBtn').onclick = () => panel('save'); $('#savClose').onclick = () => { sav.hidden = true; };

// ---------- 音：別のアプリから戻った時 ----------
A.onsound = ok => { if (ok) $('#toast').classList.remove('on'); else if (playing()) toast('画面にふれると、音がもどります', 6); };
const back = () => { if (document.hidden) { A.suspend(); return; } if (g && !g.paused && !g.lost) { A.resume(); if (g.running) wake(); } }; document.addEventListener('visibilitychange', back); addEventListener('pageshow', back); addEventListener('focus', back);
// 指でふれた時は「はなした瞬間」が操作とみなされるので、そこでも起こす
for (const k of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(k, () => { if (A.ctx) A.heal(true); }, { capture: true, passive: true });
addEventListener('pointerdown', () => { A.init(); apply(); if (titleOn && boot.state == 'ready' && !g._ts) { g._ts = 1; songs.title(S.loop); } }, { capture: true }); addEventListener('contextmenu', e => e.preventDefault());

// ---------- 2回タップでの拡大を防ぐ ----------
// 進むボタンは押した直後に反応しなくなるので、2回目のタップが後ろの画面に当たり、ページごと拡大されることがあった
{ const vv = window.visualViewport, root = document.documentElement, zoomed = () => !!vv && vv.scale > 1.02; let lt = 0, lx = 0, ly = 0;
  addEventListener('touchend', e => {
    if (!e.cancelable || zoomed() || e.touches.length) return; const c = e.changedTouches[0], q = e.timeStamp, again = q - lt < 400 && Math.hypot(c.clientX - lx, c.clientY - ly) < 60; lt = q; lx = c.clientX; ly = c.clientY;
    const el = e.target.closest ? e.target : root; if (!el.closest('#title,#cfg,#sav,#recover,#menuBtn,#skip') || again && !el.closest('input,button,summary,label')) e.preventDefault();
  }, { capture: true, passive: false });
  for (const k of ['gesturestart', 'dblclick']) addEventListener(k, e => { if (!zoomed()) e.preventDefault(); }, { passive: false });
  if (vv) { const f = () => root.classList.toggle('zoomed', zoomed()); vv.addEventListener('resize', f); f(); }
}

// ---------- 起動 ----------
const nap = s => new Promise(r => setTimeout(r, s * 1000)), RL = 'internY.reload';
// 始められない・続けられない時：遊びを止めて、タイトルに原因と、ためすことを出す
function broke(kind, e) { if (g) { clean(); g.lost = true; } titleOn = false; stopAmbient(); A.suspend(); cfg.hidden = true; sav.hidden = true; $('#recover').hidden = true; $('#title').classList.remove('off'); boot.fail(kind, e); }
// 描画が返ってこない時だけ、開きなおす。3分に2回まで（くり返し続けないように）
function fatal(kind, e) {
  let t = null; try { t = JSON.parse(sessionStorage.getItem(RL) || '[]').filter(x => Date.now() - x < 180000); if (t.length < 2) sessionStorage.setItem(RL, JSON.stringify([...t, Date.now()])); } catch (x) { t = null; }
  if (kind == 'lost' && t && t.length < 2) { save(); try { sessionStorage.setItem(RL + '.msg', '1'); } catch (x) { } location.reload(); } else broke(kind, e);
}
let busy = false;
async function start() {
  if (busy) return; busy = true;
  try {
    boot.loading('3D 描画の確認'); let c = boot.check(); for (const s of [.4, 1.2]) { if (c.ok || c.kind != 'gl') break; await nap(s); c = boot.check(); } if (!c.ok) { broke(c.kind, c.msg); return; }
    boot.loading('人物のデータ'); try { await loadPeople(); } catch (e) { console.error(e); boot.onretry = null; broke('net', e); return; }
    boot.loading('3D の準備'); await nap(0); let r; try { r = makeRenderer($('#cv')); } catch (e) { broke('gl', e); return; }
    boot.onretry = null; /* ここから先のつまずきは、ページごと開きなおす */ g = new Game($('#cv'), r); window.__g = g; g.onfatal = fatal;
    g.onlost = () => { A.suspend(); if (boot.state == 'ready') $('#recover').hidden = false; };
    g.onback = () => { $('#recover').hidden = true; if (!g.paused && !document.hidden) A.resume(); if (g.running) toast('画面を復旧しました'); };
    apply(); boot.loading('舞台'); title(); let m = null; try { m = sessionStorage.getItem(RL + '.msg'); sessionStorage.removeItem(RL + '.msg'); } catch (e) { } if (m) toast('画面を復旧しました。続きは、場面の始めからになります', 5);
  } catch (e) { console.error(e); broke(e && e.gl ? 'gl' : 'init', e); } finally { busy = false; }
}
boot.ui = true; for (const q of ['#loadBtn', '#loopBtn', '#cfgBtn']) $(q).disabled = false; boot.onretry = start; window.__play = () => play(true); if (boot.state != 'failed') start();
