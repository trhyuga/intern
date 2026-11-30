// ============================================================
//  起動と全体の流れ：描画の準備、画質の自動調整、画面の移り変わり、毎フレームの処理
//  タップ → （初回）オープニング → タイトル → 序章 or 野営地 → 出撃 → 結果 → 野営地 …
// ============================================================
import { THREE, G, on, emit, rand, TOUCH, IOS } from './core.js?v=3';
import { S, save, CHAPTERS } from './progress.js?v=3';
import * as Audio from './audio.js?v=3';
import { initWake, acquireWake } from './wake.js?v=3';
import { initFullscreen, needsHomeScreen } from './fullscreen.js?v=3';
import { initInput, consume, resetInput, requestGyro, I } from './input.js?v=3';
import * as FX from './fx.js?v=3';
import { tex } from './textures.js?v=3';
import { playCinema, updateCinema, skipCinema, stopCinema, seekCinema } from './cinema.js?v=3';
import { startRun, updateGame, quitToCamp, finishRun, loadChapter, debugWarpBoss, resumeRun, hasCheckpoint, suspendRun, abandonCheckpoint } from './game.js?v=3';
import * as UI from './ui.js?v=3';

const $ = s => document.querySelector(s);
G.isTouch = TOUCH;
if (G.debug) { window.__G = G; window.__save = save; import('./progress.js?v=3').then(m => { window.__P = m; }); }

// ---------- 描画の準備 ----------
const canvas = document.getElementById('cv');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
} catch (e) {
  $('#loadmsg').textContent = 'この端末では 3D 表示（WebGL）が使えないようです。';
  throw e;
}
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
renderer.autoClear = false;
G.renderer = renderer;
G.scene = new THREE.Scene();
G.scene.background = new THREE.Color(0x0a0608);
G.scene.fog = new THREE.Fog(0x0a0608, 10, 80);
G.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 600);
G.vmScene = new THREE.Scene();
G.vmCamera = new THREE.PerspectiveCamera(52, 1, 0.01, 10);
const vmHemi = new THREE.HemisphereLight(0xffe8d0, 0x302020, 1.4); G.vmScene.add(vmHemi);
const vmDir = new THREE.DirectionalLight(0xffd0a0, 1.2); vmDir.position.set(-1, 2, 1); G.vmScene.add(vmDir);
const vmRim = new THREE.PointLight(0x80c0ff, 0.8, 3); vmRim.position.set(0.5, 0.3, 0.3); G.vmScene.add(vmRim);
FX.initFX(G.scene);

// ---------- 画質（解像度を自動で調整して、なめらかさを保つ） ----------
const DPR = Math.min(window.devicePixelRatio || 1, 3);
let pr = 1, prMin = 0.6, prMax = 2;
function applyQuality() {
  const q = S.settings.quality;
  if (q === 'high') { prMax = Math.min(DPR, 2); prMin = Math.min(DPR, 1.25); pr = prMax; }
  else if (q === 'low') { prMax = Math.min(DPR, 1); prMin = 0.6; pr = Math.min(DPR, 0.85); }
  else { prMax = Math.min(DPR, 2); prMin = 0.65; pr = Math.min(DPR, IOS ? 1.5 : 1.6); }
  resize();
}
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  const a = w / h;
  G.baseFov = a > 1.9 ? 62 : a > 1.5 ? 66 : 72;
  G.camera.aspect = a; if (G.mode === 'play') G.camera.fov = G.baseFov / (G.player ? G.player.zoom : 1); G.camera.updateProjectionMatrix();
  G.vmCamera.aspect = a; G.vmCamera.fov = a > 1.9 ? 48 : 54; G.vmCamera.updateProjectionMatrix();
  FX.resizeFX(h * pr / (2 * Math.tan(THREE.MathUtils.degToRad(G.baseFov) / 2)));
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 300));
on('quality', applyQuality);

let ftAcc = 0, ftN = 0, adjT = 0;
function adaptQuality(dt) {
  if (S.settings.quality !== 'auto' || G.mode !== 'play') return;
  ftAcc += dt; ftN++; adjT += dt;
  if (adjT < 1.2) return;
  const avg = ftAcc / ftN; ftAcc = 0; ftN = 0; adjT = 0;
  let np = pr;
  if (avg > 1 / 50 && pr > prMin) np = Math.max(prMin, pr - 0.1);
  else if (avg < 1 / 58 && pr < prMax) np = Math.min(prMax, pr + 0.05);
  if (Math.abs(np - pr) > 0.01) { pr = np; resize(); }
}

// ---------- 野営地とタイトルの背景（焚き火） ----------
let campSet = null;
function buildCamp() {
  if (campSet) return;
  const g = new THREE.Group();
  G.scene.background = new THREE.Color(0x080a14); G.scene.fog = new THREE.Fog(0x080a14, 8, 60);
  g.add(new THREE.HemisphereLight(0x6a7aa0, 0x1a1008, 0.6));
  const moon = new THREE.DirectionalLight(0x8aa0ff, 0.5); moon.position.set(-20, 30, -10); g.add(moon);
  const gg = new THREE.PlaneGeometry(200, 200); gg.rotateX(-Math.PI / 2);
  g.add(new THREE.Mesh(gg, new THREE.MeshLambertMaterial({ map: tex('grass', 40, 40) })));
  // 焚き火
  const logM = new THREE.MeshLambertMaterial({ map: tex('bark') });
  for (let k = 0; k < 5; k++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.1, 6), logM); l.rotation.set(Math.PI / 2 - 0.5, k / 5 * Math.PI * 2, 0); l.position.set(Math.cos(k / 5 * 6.28) * 0.25, 0.25, Math.sin(k / 5 * 6.28) * 0.25); g.add(l); }
  const stoneM = new THREE.MeshLambertMaterial({ color: 0x5a5650, flatShading: true });
  for (let k = 0; k < 10; k++) { const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), stoneM); s.position.set(Math.cos(k / 10 * 6.28) * 0.75, 0.08, Math.sin(k / 10 * 6.28) * 0.75); g.add(s); }
  const flames = [];
  for (let k = 0; k < 3; k++) { const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('flame'), color: 0xffa050, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); f.position.set((k - 1) * 0.15, 0.55, 0); f.scale.set(0.6, 1.1, 1); g.add(f); flames.push(f); }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('glow'), color: 0xff7a30, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 })); glow.scale.set(5, 5, 1); glow.position.y = 0.6; g.add(glow);
  const fire = new THREE.PointLight(0xff8a40, 30, 22, 1.6); fire.position.set(0, 1.0, 0); g.add(fire);
  // 天幕
  const tentM = new THREE.MeshLambertMaterial({ color: 0x7a6a50, flatShading: true });
  [[-4, -3, 0.6], [4.2, -2.5, -0.5], [0.5, -5.5, 0.1]].forEach(([x, z, r]) => { const t = new THREE.Mesh(new THREE.ConeGeometry(1.8, 2.4, 4), tentM); t.position.set(x, 1.2, z); t.rotation.y = r; g.add(t); });
  // 銃掛け（主人公の魔導銃）
  const rack = new THREE.Group(); const wood = new THREE.MeshLambertMaterial({ map: tex('planks') });
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 0.08), wood); p1.position.set(-0.4, 0.7, 0); rack.add(p1);
  const p2 = p1.clone(); p2.position.x = 0.4; rack.add(p2);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.06), wood); bar.position.y = 1.1; rack.add(bar);
  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 1.0), new THREE.MeshLambertMaterial({ map: tex('brass') })); gun.position.set(0, 1.2, 0.05); gun.rotation.z = 1.4; rack.add(gun);
  const rune = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.7), new THREE.MeshBasicMaterial({ color: 0x7fd8ff })); rune.position.set(0, 1.26, 0.08); rune.rotation.z = 1.4; rack.add(rune);
  rack.position.set(1.6, 0, -1.6); rack.rotation.y = -0.4; g.add(rack);
  // 木々
  const tg = new THREE.ConeGeometry(1.6, 5, 7); tg.translate(0, 2.5, 0);
  const trees = new THREE.InstancedMesh(tg, new THREE.MeshLambertMaterial({ color: 0x1a2e20, flatShading: true }), 90);
  const m4 = new THREE.Matrix4(); for (let k = 0; k < 90; k++) { const a = rand(0, 6.28), d = rand(9, 40); m4.makeScale(1, rand(0.8, 1.8), 1); m4.setPosition(Math.cos(a) * d, 0, Math.sin(a) * d); trees.setMatrixAt(k, m4); }
  g.add(trees);
  // 星
  const n = 600, pos = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) { const a = Math.random() * 6.28, e = 0.1 + Math.random() * 1.4, R = 200; pos[k * 3] = Math.cos(a) * Math.cos(e) * R; pos[k * 3 + 1] = Math.sin(e) * R; pos[k * 3 + 2] = Math.sin(a) * Math.cos(e) * R; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.3, sizeAttenuation: false, fog: false })));
  G.scene.add(g);
  campSet = { g, flames, fire, glow, t: 0 };
  FX.setAmbient(null);
}
function destroyCamp() {
  if (!campSet) return;
  G.scene.remove(campSet.g); campSet.g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  campSet = null;
}
function updateCamp(dt) {
  if (!campSet) return;
  const c = campSet; c.t += dt;
  c.flames.forEach((f, k) => { const s = 1 + Math.sin(c.t * 12 + k * 2) * 0.12 + Math.sin(c.t * 7 + k) * 0.08; f.scale.set(0.6 * s, 1.1 * s, 1); });
  c.fire.intensity = 26 + Math.sin(c.t * 11) * 5 + Math.sin(c.t * 17) * 3;
  if (Math.random() < dt * 25) FX.spawn(rand(-0.2, 0.2), 0.6, rand(-0.2, 0.2), rand(-0.3, 0.3), rand(1.2, 2.4), rand(-0.3, 0.3), Math.random() < 0.7 ? 0xff8a30 : 0xffd080, rand(0.05, 0.1), rand(1.2, 2.2));
  const cam = G.camera;
  if (G.mode === 'title') { const a = c.t * 0.05 + 2.4; cam.position.set(Math.cos(a) * 6.5, 2.0, Math.sin(a) * 6.5); cam.lookAt(0, 1.0, 0); }
  else { const a = Math.sin(c.t * 0.08) * 0.12; cam.position.set(-3.2 + a, 2.0, 5.2); cam.lookAt(-0.9 + a, 0.9, 0); }
  if (cam.fov !== 55) { cam.fov = 55; cam.updateProjectionMatrix(); }
}

// ---------- 画面の移り変わり ----------
function hideAll() { ['title', 'camp', 'hud', 'pause', 'result', 'settings'].forEach(id => UI.show(id, false)); }

// iPhone の Safari で横向きのとき、一度だけ「ホーム画面に追加すると全画面」の案内を出す（遊んでいる最中は出さない）
function homeGuide() {
  if (!(G.mode === 'title' || G.mode === 'camp') || !needsHomeScreen() || S.settings.homeGuideSeen || window.innerWidth <= window.innerHeight) return;
  UI.show('homeguide'); S.settings.homeGuideSeen = true; save();
}
function toTitle() {
  stopCinema(); hideAll(); buildCamp();
  G.mode = 'title'; UI.show('title');
  $('#titlefoot').textContent = S.runs ? `Lv ${S.level} ／ クリア ${S.clears} 回 ／ 聖印 ${S.fragments.length}/7` : 'はじめての方は、まず序章で操作を覚えましょう';
  $('[data-ui=start]').textContent = S.runs ? 'つづきから' : 'はじめる';
  $('#t-resume').style.display = hasCheckpoint() ? '' : 'none';
  $('#t-home').style.display = needsHomeScreen() ? '' : 'none';
  setTimeout(homeGuide, 600);
  $('[data-ui=start]').classList.toggle('primary', !hasCheckpoint());
  Audio.play('title', 0);
}
// 前回、出撃の途中で画面が閉じられていたら、続けるか聞く（internT と同じ考え方）
function askResume() {
  const cp = S.checkpoint;
  $('#resultpanel').innerHTML = `<h2>出撃の途中でした</h2><div class="res-note">前回、出撃の途中で画面が閉じられたようです。<br>${CHAPTERS[cp.chapter].name} の最後の記録から続けますか？</div>
    <button class="tbtn primary" data-r="yes">続きから再開する</button><button class="tbtn" data-r="later">あとで（タイトルへ）</button>`;
  UI.show('result');
  $('#resultpanel [data-r=yes]').onclick = () => { Audio.sfx('ok'); UI.show('result', false); hideAll(); destroyCamp(); resumeRun(); };
  $('#resultpanel [data-r=later]').onclick = () => { Audio.sfx('ui'); UI.show('result', false); S.checkpoint.suspended = true; save(); toTitle(); };
}
function toCamp() {
  stopCinema(); hideAll(); quitToCamp(); buildCamp();
  G.mode = 'camp'; UI.openCamp();
  setTimeout(homeGuide, 600);
  Audio.play('camp', 0);
  if (document.pointerLockElement) document.exitPointerLock();
}
function goRun(ch) {
  if (hasCheckpoint()) abandonCheckpoint();
  hideAll(); destroyCamp();
  startRun(ch);
}

on('toCamp', toCamp);
on('tutorialDone', () => {
  hideAll(); UI.showHUD(false);
  $('#resultpanel').innerHTML = `<h2>序章 完了</h2><div class="res-note">操作はひととおり覚えた。<br>野営地で装備を整え、「第一章 灰の城下町」へ出撃しよう。<br>倒れても、経験と魂晶の半分は持ち帰れる。何度でも挑め。</div><button class="tbtn primary" data-r="camp">野営地へ</button>`;
  G.mode = 'result'; UI.show('result');
  $('#resultpanel [data-r=camp]').onclick = () => { Audio.sfx('ok'); UI.show('result', false); toCamp(); };
});
on('ending', (kind, summary) => {
  hideAll(); quitToCamp();
  playCinema(kind === 'true' ? 'true' : 'ending', () => { buildCamp(); G.mode = 'camp'; UI.runResult(summary); Audio.play('camp', 0); });
});
on('ui', (name, arg) => {
  if (name === 'go') goRun(arg);
  if (name === 'opening') { const back = G.mode === 'title' ? toTitle : toCamp; hideAll(); destroyCamp(); playCinema('opening', back); }
  if (name === 'resume') { hideAll(); destroyCamp(); resumeRun(); }
  if (name === 'abandon') { abandonCheckpoint(); }
  if (name === 'loaded') { applyQuality(); toCamp(); }
  if (name === 'replay') { hideAll(); destroyCamp(); playCinema(arg === 'true' ? 'true' : 'ending', toCamp); }
});

// 画面のボタン
document.addEventListener('click', e => {
  const b = e.target.closest('[data-ui]'); if (!b) return;
  const a = b.dataset.ui; Audio.sfx('ui');
  if (a === 'skip') skipCinema();
  if (a === 'start') {
    if (!S.tutorialDone && !S.runs && !anySlot()) { hideAll(); destroyCamp(); startRun(0); }
    else if (anySlot()) { UI.show('title', false); UI.openLoadModal(() => { applyQuality(); toCamp(); }, () => UI.show('title')); }
    else toCamp();
  }
  if (a === 'resumerun') { hideAll(); destroyCamp(); resumeRun(); }
  if (a === 'suspend') { UI.show('pause', false); G.mode = 'play'; suspendRun(); toTitle(); }
  if (a === 'homeguide') UI.show('homeguide');
  if (a === 'homeclose') { UI.show('homeguide', false); S.settings.homeGuideSeen = true; save(); }
  if (a === 'reload') { try { save(); } catch (er) { } location.reload(); }
  if (a === 'opening') emit('ui', 'opening');
  if (a === 'settings') { UI.openSettingsModal(); }
  if (a === 'resume') resume();
  if (a === 'pset') { UI.show('pause', false); UI.openSettingsModal(() => UI.show('pause')); }
  if (a === 'retreat') { UI.show('pause', false); G.mode = 'play'; finishRun('retreat'); }
});

const anySlot = () => { for (let n = 1; n <= 3; n++) { try { if (localStorage.getItem('ashen_save_v1_slot' + n)) return true; } catch (e) { } } return false; };
function pause() {
  if (G.mode !== 'play') return;
  G.mode = 'pause'; resetInput(); UI.show('pause');
  const cp = S.checkpoint;
  $('#pausenote').textContent = G.run && G.run.chapter === 0 ? '序章は記録されません' : cp ? '「中断」すると、最後に片付けた部屋から再開できます（いまの部屋の戦いはやり直し）' : '';
  if (document.pointerLockElement) document.exitPointerLock();
}
function resume() { UI.show('pause', false); resetInput(); G.mode = 'play'; }
// ほかのアプリへ切り替えたら：一時停止して、記録を書いておく（iOS は裏のページを閉じることがある）
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); save(); trimMemory(); } });
window.addEventListener('pagehide', () => { save(); });

// メモリの後始末：描画の一時的な入れ物を捨てる（必要になれば作り直される）
function trimMemory() { try { renderer.renderLists.dispose(); } catch (e) { } }

// 描画（WebGL）が端末に止められたとき：記録を書いて、再開の案内を出す
canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault(); contextLost = true;
  try { save(); } catch (er) { }
  $('#lost-t').textContent = '描画が止まりました';
  UI.show('lost');
}, false);
canvas.addEventListener('webglcontextrestored', () => { location.reload(); }, false);
let contextLost = false;
// 毎フレームの処理で問題が続いたとき
let errCount = 0, errT = 0;
function onFrameError(e) {
  console.error(e);
  errCount++;
  if (errCount > 20 && !document.getElementById('lost').classList.contains('show')) {
    try { save(); } catch (er) { }
    $('#lost-t').textContent = '問題が起きました';
    $('#lost-m').innerHTML = 'ゲームの処理で問題が起きました。<br>最後の記録から再開できます。';
    UI.show('lost'); G.mode = 'error';
  }
}

// ---------- 起動 ----------
async function boot() {
  initInput(document.getElementById('hud'));
  initWake();
  // iPhone の Safari で横向きにしたら、一度だけ「ホーム画面に追加すると全画面」の案内を出す（遊んでいる最中は出さない）
  initFullscreen(homeGuide);
  Audio.setSilentPlay(S.settings.silentPlay);
  UI.initHUD();
  applyQuality();
  // 最初のタップ
  const tap = document.getElementById('tap');
  const start = async () => {
    tap.removeEventListener('click', start); tap.removeEventListener('touchend', start);
    Audio.init(true);
    if (S.settings.gyro) requestGyro();
    UI.show('tap', false);
    const q = new URLSearchParams(location.search);
    if (G.debug && q.get('ch')) { if (q.get('god')) G.debugGod = true; goRun(+q.get('ch')); if (q.get('boss')) setTimeout(debugWarpBoss, 500); return; }
    if (G.debug && q.get('end')) { destroyCamp(); playCinema(q.get('end') === 'true' ? 'true' : 'ending', toCamp); if (q.get('seek')) seekCinema(+q.get('seek')); return; }
    if (G.debug && q.get('op')) { destroyCamp(); playCinema('opening', toTitle); seekCinema(+q.get('op')); return; }
    if (G.debug && q.get('camp')) { toCamp(); return; }
    if (hasCheckpoint() && !S.checkpoint.suspended && S.seenOpening) { toTitle(); askResume(); return; }
    if (!S.seenOpening) { destroyCamp(); playCinema('opening', () => { S.seenOpening = true; save(); toTitle(); }); }
    else toTitle();
  };
  tap.addEventListener('click', start); tap.addEventListener('touchend', start);
  // iPhone で音が止まったときのため、触れるたびに音を確かめる
  document.addEventListener('touchstart', () => Audio.init(true), { passive: true });
  document.addEventListener('mousedown', () => Audio.init(true));
  // ダブルタップでの拡大を防ぐ
  document.addEventListener('gesturestart', e => e.preventDefault());
  if (G.debug) window.addEventListener('keydown', e => { if (e.code === 'KeyG') { G.debugGod = !G.debugGod; UI.toast('無敵 ' + (G.debugGod ? 'ON' : 'OFF')); } if (e.code === 'KeyB') debugWarpBoss(); if (e.code === 'KeyK') G.enemies.forEach(x => x.alive && x.damage(99999, {})); });
  // 先に絵を作っておく（最初の出撃でのひっかかりを減らす）
  ['brick', 'cobble', 'glow', 'rune', 'flame', 'metal', 'brass', 'planks', 'bark', 'grass'].forEach(n => tex(n));
  buildCamp();
  G.camera.position.set(0, 2, 6); G.camera.lookAt(0, 1, 0);
  requestAnimationFrame(loop);
}

let last = performance.now();
const WHITE = new THREE.Color(0xffffff);
function loop(now) {
  requestAnimationFrame(loop);
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (contextLost || G.mode === 'error') return;
  G.realTime += dt;
  errT += dt; if (errT > 3) { errT = 0; errCount = 0; }
  try {
    adaptQuality(dt);
    if (G.mode === 'play' && consume('pause')) pause();
    if (G.mode === 'play') {
      const pl = G.player;
      if (pl && pl.hitStop > 0) { pl.hitStop -= dt; dt *= 0.15; }
      G.time += dt;
      updateGame(dt);
      FX.updateFX(dt);
      // 手元の灯りを場所の雰囲気に合わせる
      if (G.level) { vmHemi.color.setHex(G.level.theme.hemi[0]).lerp(WHITE, 0.5); }
    } else if (G.mode === 'cinema') { updateCinema(dt); FX.updateFX(dt); }
    else if (G.mode === 'title' || G.mode === 'camp') { updateCamp(dt); FX.updateFX(dt); }
    else if (G.mode === 'result' && campSet) { updateCamp(dt); FX.updateFX(dt); }
  } catch (e) { onFrameError(e); }
  try { render(); } catch (e) { onFrameError(e); }
}

function render() {
  renderer.clear();
  renderer.render(G.scene, G.camera);
  if (G.mode === 'play' || G.mode === 'pause') {
    renderer.clearDepth();
    renderer.render(G.vmScene, G.vmCamera);
  }
}

boot();
