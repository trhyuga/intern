// ============================================================
//  五時間目 — 入口。タイトル・設定・保存・周回の進行
// ============================================================
import { Game, STOP, A, sfx, stopAmbient, ambient, heartbeat, monitor, songs, stopSong, REDUCED, PI, skyMat } from './engine.js';
import { PART1, setupGround } from './story1.js';
import { PART2 } from './story2.js';
import { loadPeople } from './people.js';
import { tally } from './zones.js';
import * as X from './story3.js';

const LOOPS = [...PART1, ...PART2];
// 周を重ねるほど、場面が増えて長くなる（何周目の、何番目に差しこむか）
for (const [n, i, f] of [[2, 3, X.quietHall], [3, 1, X.farHuman], [4, 1, X.broadcast], [4, 2, g => X.seats(g, 4)], [5, 2, X.home], [6, 1, X.calls], [6, 2, g => X.seats(g, 6)], [7, 2, X.curtains], [8, 2, X.names], [9, 1, X.streetTruth], [9, 3, X.wayHome], [10, 3, X.old10], [10, 5, X.gym10], [10, 6, X.infirm10], [10, 8, X.mirror10]]) LOOPS[n - 1].splice(i, 0, f);
const KEY = 'internY.v1', $ = q => document.querySelector(q);
let S = { loop: 1, scene: 0, cleared: 0, vol: .9, gentle: false, bri: 1, motion: false, grain: false, bgm: 1, amb: 1, se: 1 }; try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { } S.loop = Math.min(10, Math.max(1, S.loop | 0)); S.scene = Math.max(0, S.scene | 0);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
const wait0 = $('#start').textContent; $('#start').disabled = true; $('#start').textContent = '準備中…'; try { await loadPeople(); } catch (e) { $('#start').textContent = '読みこめませんでした（通信を確かめて、開きなおしてください）'; throw e; } $('#start').disabled = false; $('#start').textContent = wait0;
const g = new Game($('#cv')); window.__g = g; window.__S = S; let lock = null, titleOn = false;
const apply = () => { A.setVol(S.vol); A.setGentle(S.gentle); A.levels(S.bgm, S.amb, S.se); for (const k of ['bgm', 'amb', 'se']) $('#' + k).value = S[k]; REDUCED.on = S.gentle; REDUCED.motion = S.motion; REDUCED.grain = S.grain ? 0 : 1; g.u.bri.value = S.bri; g.dust.o.visible = !S.grain; g.u.grain.value = (.010 + g.dread * .02) * REDUCED.grain; $('#bri').value = S.bri; $('#motion').checked = S.motion; $('#grain').checked = S.grain; $('#vol').value = S.vol; $('#gentle').checked = S.gentle; }; apply();
async function wake() { try { if (navigator.wakeLock && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => lock = null); } } catch (e) { } }

async function title() {
  g.abort(); heartbeat(0); monitor(false); stopSong(.5); g.running = false; g.speed = 1; g.paused = false; titleOn = true; document.body.classList.remove('play'); for (const q of ['#sub', '#hint', '#clock', '#phone', '#credits', '#skip']) $(q).classList.remove('on'); $('#title').classList.remove('off'); Object.assign(g.u.lid, { value: 0 }); for (const k of ['red', 'white', 'blur', 'ab', 'dead']) g.u[k].value = 0;
  const n = S.cleared && S.loop == 1 ? 11 : S.loop; const c = $('#title .count'); c.innerHTML = ''; if (S.loop > 1 || S.cleared) c.append(tally(S.cleared && S.loop == 1 ? 10 : S.loop - 1, 300, 110).image); $('#start').textContent = S.loop == 1 && S.scene == 0 ? 'はじめる' : 'つづきから';
  try { await g.zone_('ground', { mood: n > 10 ? 'gold' : ['day', 'day', 'day', 'haze', 'haze', 'dim', 'dim', 'dusk', 'dusk', 'night'][n - 1], cut: 1, plume: n > 1 && n < 11 ? .8 : 0, dread: 0, amb: n > 3 && n < 11 ? 'roof' : 'yard' }); const w = g.white(0, -47.3, { y: 11.9 }); w.root.rotation.y = 0; if (n > 4 && n < 11) { const c = setupGround(g); for (const k in c) { c[k].anim = 'slump'; c[k].setDecay(.5); c[k].faceTo(-6, 30); } } else if (n <= 2 || n > 10) { const c = setupGround(g); } if (A.ctx) songs.title(n); g.bg(g.open(2.5)); g.bg(g.shot(-7, 1.7, 30, 0, 5, -40, { to: [7, 2.1, 27], look: [0, 6, -40], dur: 90, fov: 48, ease: 'lin' })); } catch (e) { if (e !== STOP) console.error(e); }
}
async function endCard(n) { // 周回の終わり：黒板に線が一本ふえる
  A.pre('bgm_aftermath');   heartbeat(0); monitor(false); stopSong(1); stopAmbient(); g.hush(); g.u.black.value = 1; g.clearZone(); for (const k of ['red', 'white', 'blur', 'ab', 'dead', 'lid']) g.u[k].value = 0; await g.wait(1); const e = $('#credits'); e.innerHTML = ''; const c = tally(n - 1, 420, 150).image; e.append(c); e.className = 'on'; sfx.chime({ det: n * .006, slow: 1 + n * .06, v: .1, to: n % 2 ? 4 : 9, cut: 5000 - n * 350 }); await g.wait(2.6); e.innerHTML = ''; e.append(tally(n, 420, 150).image); sfx.glassTap(); g.shake = .1; if (n > 2 && n < 10) songs.after(.75); await g.wait(n > 2 && n < 10 ? 5.5 : 3.2); stopSong(1.6); e.classList.remove('on'); await g.wait(1.6); e.className = '';
}
async function play() {
  if (!titleOn) return; titleOn = false; A.init(); apply(); wake(); g.abort(); const tk = g.token; document.activeElement && document.activeElement.blur(); $('#title').classList.add('off'); stopSong(1); sfx.toll(.25); document.body.classList.add('play'); g.running = true;
  try {
    await g.to('black', 1, 1.2); g.unshot();
    for (; ;) {
      const L = LOOPS[S.loop - 1]; g.loop = S.loop; for (; S.scene < L.length; S.scene++) { save(); g.noAmb = 0; g._f = null; g.scene = S.scene; for (const k of ['red', 'blur', 'ab', 'dead', 'lid']) g.u[k].value = 0; await L[S.scene](g); g.hush(); g.hint(''); heartbeat(0); }
      const n = S.loop; if (n == 10) { S.cleared = 1; S.loop = 1; S.scene = 0; save(); await g.wait(.5); break; } S.loop = n + 1; S.scene = 0; save(); await endCard(n);
    }
    title();
  } catch (e) { if (e !== STOP) { console.error(e); if (tk === g.token) title(); } }
}
$('#start').onclick = play; const cfg = $('#cfg'); const openCfg = () => { cfg.hidden = false; $('#ingame').style.display = g.running ? '' : 'none'; if (g.running) { g.paused = true; A.suspend(); } }; const closeCfg = () => { cfg.hidden = true; g.paused = false; A.resume(); save(); };
$('#cfgBtn').onclick = openCfg; $('#menuBtn').onclick = openCfg; $('#cfgClose').onclick = closeCfg; $('#toTitle').onclick = () => { closeCfg(); title(); }; $('#vol').oninput = e => { S.vol = +e.target.value; apply(); }; $('#gentle').onchange = e => { S.gentle = e.target.checked; apply(); }; for (const k of ['bgm', 'amb', 'se']) $('#' + k).oninput = e => { S[k] = +e.target.value; apply(); }; $('#bri').oninput = e => { S.bri = +e.target.value; apply(); }; $('#motion').onchange = e => { S.motion = e.target.checked; apply(); }; $('#grain').onchange = e => { S.grain = e.target.checked; apply(); };
let sure = 0; $('#reset').onclick = e => { if (!sure) { sure = 1; e.target.textContent = 'もう一度押すと、消えます'; setTimeout(() => { sure = 0; e.target.textContent = '記録を消して1周目から'; }, 4000); return; } sure = 0; S.loop = 1; S.scene = 0; S.cleared = 0; save(); e.target.textContent = '消しました'; closeCfg(); title(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) A.suspend(); else if (!g.paused) { A.resume(); if (g.running) wake(); } });
addEventListener('pointerdown', () => { A.init(); apply(); if (titleOn && !g._ts) { g._ts = 1; songs.title(S.loop); } }, { capture: true }); addEventListener('contextmenu', e => e.preventDefault()); $('#cv').addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); });
window.__play = play; title();
