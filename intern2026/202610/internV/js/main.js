// ============================================================
//  起動と全体の流れ：描画の準備、画質の自動調整、画面の移り変わり、毎フレームの処理
//  タップ → （初回）オープニング → タイトル → 序章 or 野営地 → 出撃 → 結果 → 野営地 …
// ============================================================
import { THREE, G, on, emit, rand, TOUCH, IOS } from './core.js?v=33';
import { S, save, CHAPTERS } from './progress.js?v=33';
import * as Audio from './audio.js?v=33';
import { initWake, acquireWake } from './wake.js?v=33';
import { initFullscreen, needsHomeScreen } from './fullscreen.js?v=33';
import { shouldGate, showInstall } from './install.js?v=33';
import { initInput, consume, resetInput, requestGyro, I } from './input.js?v=33';
import * as FX from './fx.js?v=33';
import { tex } from './textures.js?v=33';
import { pineGeo } from './shapes.js?v=33';
import { createSky } from './sky.js?v=33';
import { playCinema, updateCinema, skipCinema, stopCinema, seekCinema } from './cinema.js?v=33';
import { startRun, updateGame, quitToCamp, finishRun, loadChapter, debugWarpBoss, resumeRun, hasCheckpoint, suspendRun, abandonCheckpoint, startHunt, startDrill } from './game.js?v=33';
import * as UI from './ui.js?v=33';

const $ = s => document.querySelector(s);
G.isTouch = TOUCH;
if (G.debug) { window.__G = G; window.__save = save; import('./progress.js?v=33').then(m => { window.__P = m; }); }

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
  // 太陽の影は「高い」のときだけ（スマホでは重いため）。次に章を作るときから効く
  G.shadows = q === 'high';
  renderer.shadowMap.enabled = G.shadows; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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
  const title = G.mode === 'title' || G.mode === 'boot';
  // 昼下がりの空（タイトルは夕暮れの金色）
  const sky = createSky(title ? { top: 0x26324e, horizon: 0xf0a868, bottom: 0x4a4030, sun: 0xffc080, sunDir: [-0.8, 0.1, -0.5], clouds: 0.7, cloudColor: 0xe0a888 }
    : { top: 0x2c3c5e, horizon: 0xe3a878, bottom: 0x4a4436, sun: 0xffc890, sunDir: [-0.6, 0.2, -0.6], clouds: 0.65, cloudColor: 0xd8b8a0 });
  g.add(sky.mesh);
  G.scene.background = new THREE.Color(title ? 0xd0a080 : 0xc0a690); G.scene.fog = new THREE.Fog(title ? 0xd0a080 : 0xc0a690, 25, 140);
  renderer.toneMappingExposure = 1.05;
  g.add(new THREE.HemisphereLight(0xbcc6da, 0x4a4032, 1.0));
  const sunL = new THREE.DirectionalLight(title ? 0xffb878 : 0xffc890, 2.6); sunL.position.set(-30, title ? 10 : 16, -20); g.add(sunL);
  const gg = new THREE.PlaneGeometry(240, 240); gg.rotateX(-Math.PI / 2);
  g.add(new THREE.Mesh(gg, new THREE.MeshLambertMaterial({ map: tex('grassBright', 50, 50) })));
  // 焚き火（昼なので小さめ）
  const logM = new THREE.MeshLambertMaterial({ map: tex('bark') });
  for (let k = 0; k < 5; k++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.1, 6), logM); l.rotation.set(Math.PI / 2 - 0.5, k / 5 * Math.PI * 2, 0); l.position.set(Math.cos(k / 5 * 6.28) * 0.25, 0.25, Math.sin(k / 5 * 6.28) * 0.25); g.add(l); }
  const stoneM = new THREE.MeshLambertMaterial({ color: 0xa8a49a, flatShading: true });
  for (let k = 0; k < 10; k++) { const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), stoneM); st.position.set(Math.cos(k / 10 * 6.28) * 0.75, 0.08, Math.sin(k / 10 * 6.28) * 0.75); g.add(st); }
  const flames = [];
  for (let k = 0; k < 3; k++) { const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('flame'), color: 0xffa050, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); f.position.set((k - 1) * 0.15, 0.55, 0); f.scale.set(0.5, 0.9, 1); g.add(f); flames.push(f); }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('glow'), color: 0xff9a40, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.25 })); glow.scale.set(3, 3, 1); glow.position.y = 0.6; g.add(glow);
  const fire = new THREE.PointLight(0xff9a50, 6, 10, 1.6); fire.position.set(0, 1.0, 0); g.add(fire);
  // 騎士団の天幕（縞の布と、てっぺんの旗）
  const poleM = new THREE.MeshLambertMaterial({ map: tex('planks') });
  [[-4.5, -3, 0.6, 'stripeRB'], [4.4, -3.2, -0.5, 'stripeBY'], [0.4, -6.2, 0.1, 'stripeRB'], [-8.5, -7, 0.3, 'stripeBY'], [8.5, -8, 0.2, 'stripeRB']].forEach(([x, z, r, t], k) => {
    const tent = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 1.8, 12, 1, true), new THREE.MeshLambertMaterial({ map: tex(t, 3, 1), side: THREE.DoubleSide })); body.position.y = 0.9; tent.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.0, 1.6, 12), new THREE.MeshLambertMaterial({ map: tex(t, 3, 1) })); roof.position.y = 2.6; tent.add(roof);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 5), poleM); pole.position.y = 3.9; tent.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.4), new THREE.MeshLambertMaterial({ color: k % 2 ? 0x244a9a : 0xa81e2a, side: THREE.DoubleSide })); flag.position.set(0.36, 4.3, 0); tent.add(flag);
    tent.userData.flag = flag;
    tent.position.set(x, 0, z); tent.rotation.y = r; g.add(tent);
  });
  // 紋章の旗竿
  [[2.6, 1.8, 'bannerBlue'], [-2.6, 2.2, 'bannerRed']].forEach(([x, z, b]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 4.2, 6), poleM); pole.position.set(x, 2.1, z); g.add(pole);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.06), poleM); bar.position.set(x, 4.0, z); g.add(bar);
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.75), new THREE.MeshLambertMaterial({ map: tex(b), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })); ban.position.set(x, 2.6, z); g.add(ban);
  });
  // 武器掛け（主人公の魔導銃）
  const rack = new THREE.Group(); const wood = new THREE.MeshLambertMaterial({ map: tex('planks') });
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 0.08), wood); p1.position.set(-0.4, 0.7, 0); rack.add(p1);
  const p2 = p1.clone(); p2.position.x = 0.4; rack.add(p2);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.06), wood); bar.position.y = 1.1; rack.add(bar);
  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 1.0), new THREE.MeshLambertMaterial({ map: tex('brass') })); gun.position.set(0, 1.2, 0.05); gun.rotation.z = 1.4; rack.add(gun);
  const rune = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.7), new THREE.MeshBasicMaterial({ color: 0x7fd8ff })); rune.position.set(0, 1.26, 0.08); rune.rotation.z = 1.4; rack.add(rune);
  rack.position.set(1.6, 0, -1.6); rack.rotation.y = -0.4; g.add(rack);
  // 遠くの城（丘の上）
  const stone = new THREE.MeshLambertMaterial({ map: tex('limestone', 2, 3) }), roofB = new THREE.MeshLambertMaterial({ color: 0x3a5aa0, flatShading: true });
  const castle = new THREE.Group();
  const keep = new THREE.Mesh(new THREE.BoxGeometry(14, 16, 12), stone); keep.position.y = 8; castle.add(keep);
  [[-9, -6], [9, -6], [-9, 6], [9, 6], [0, 0]].forEach(([x, z], i) => {
    const h = i === 4 ? 30 : 22;
    const tw = new THREE.Mesh(new THREE.CylinderGeometry(i === 4 ? 3.2 : 2.6, i === 4 ? 3.4 : 2.8, h, 12), stone); tw.position.set(x, h / 2, z); castle.add(tw);
    const cn = new THREE.Mesh(new THREE.ConeGeometry(i === 4 ? 4.2 : 3.5, 8, 12), roofB); cn.position.set(x, h + 4, z); castle.add(cn);
  });
  const hill = new THREE.Mesh(new THREE.SphereGeometry(40, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ map: tex('grassBright', 10, 10) })); hill.scale.set(1.4, 0.3, 1); castle.add(hill);
  castle.position.set(-10, 0, -95); castle.scale.setScalar(1.2); g.add(castle);
  // 木々（明るい緑）
  const tg = pineGeo(1.7, 5.5);
  const trees = new THREE.InstancedMesh(tg, new THREE.MeshLambertMaterial({ color: 0x4a7a3c, vertexColors: true }), 90);
  const m4 = new THREE.Matrix4(); for (let k = 0; k < 90; k++) { const a = rand(0, 6.28), d = rand(12, 45); if (Math.abs(Math.sin(a) * d + 60) < 30 && Math.cos(a) * d < 0) continue; m4.makeScale(1, rand(0.8, 1.8), 1); m4.setPosition(Math.cos(a) * d, 0, Math.sin(a) * d); trees.setMatrixAt(k, m4); }
  g.add(trees);
  G.scene.add(g);
  campSet = { g, flames, fire, glow, sky, t: 0, title };
  FX.setAmbient('motes');
}
function destroyCamp() {
  if (!campSet) return;
  G.scene.remove(campSet.g); campSet.g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  campSet.sky.dispose();
  campSet = null;
}
function updateCamp(dt) {
  if (!campSet) return;
  const c = campSet; c.t += dt;
  c.flames.forEach((f, k) => { const s = 1 + Math.sin(c.t * 12 + k * 2) * 0.12 + Math.sin(c.t * 7 + k) * 0.08; f.scale.set(0.6 * s, 1.1 * s, 1); });
  c.fire.intensity = 6 + Math.sin(c.t * 11) * 1.5 + Math.sin(c.t * 17);
  c.sky.update(G.camera, c.t);
  if (Math.random() < dt * 25) FX.spawn(rand(-0.2, 0.2), 0.6, rand(-0.2, 0.2), rand(-0.3, 0.3), rand(1.2, 2.4), rand(-0.3, 0.3), Math.random() < 0.7 ? 0xff8a30 : 0xffd080, rand(0.05, 0.1), rand(1.2, 2.2));
  const cam = G.camera;
  if (G.mode === 'title') {
    // 少し引いて高い位置から、焚き火と天幕が画面の右側（メニューの反対側）に入るように、ゆっくり回る
    const a = 2.5 + Math.sin(c.t * 0.05) * 0.38, R = 10; cam.position.set(Math.cos(a) * R, 3.1, Math.sin(a) * R);
    const fx = -Math.cos(a), fz = -Math.sin(a), rx = -fz, rz = fx; // 前と右（水平）
    cam.lookAt(-rx * 3.6, 1.4, -rz * 3.6);
  }
  else { const a = Math.sin(c.t * 0.08) * 0.12; cam.position.set(-3.2 + a, 2.0, 5.2); cam.lookAt(-0.9 + a, 0.9, 0); }
  if (cam.fov !== 55) { cam.fov = 55; cam.updateProjectionMatrix(); }
}

// ---------- 画面の移り変わり ----------
function hideAll() { ['title', 'camp', 'hud', 'pause', 'result', 'settings', 'boon'].forEach(id => UI.show(id, false)); }

// iPhone の Safari で横向きのとき、一度だけ「ホーム画面に追加すると全画面」の案内を出す（遊んでいる最中は出さない）
function homeGuide() {
  if (!(G.mode === 'title' || G.mode === 'camp') || !needsHomeScreen() || S.settings.homeGuideSeen || window.innerWidth <= window.innerHeight) return;
  UI.show('homeguide'); S.settings.homeGuideSeen = true; save();
}
function toTitle() {
  stopCinema(); hideAll();
  G.mode = 'title';
  if (campSet && !campSet.title) destroyCamp();
  buildCamp(); UI.show('title');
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
  stopCinema(); hideAll(); quitToCamp();
  G.mode = 'camp';
  if (campSet && campSet.title) destroyCamp();
  buildCamp(); UI.openCamp();
  setTimeout(homeGuide, 600);
  Audio.play('camp', 0);
  if (document.pointerLockElement) { G.lockExit = performance.now(); document.exitPointerLock(); }
}
function goRun(ch) {
  if (hasCheckpoint()) abandonCheckpoint();
  hideAll(); destroyCamp();
  startRun(ch);
}

on('toCamp', toCamp);
on('tutorialDone', () => {
  hideAll(); UI.showHUD(false);
  $('#resultpanel').innerHTML = `<h2>序章 完了</h2><div class="res-note">操作はひととおり覚えた。<br>野営地で装備を整え、「第一章 落ちた城下町」へ出撃しよう。<br>倒れても、経験と魂晶の半分は持ち帰れる。何度でも挑め。</div><button class="tbtn primary" data-r="camp">野営地へ</button>`;
  G.mode = 'result'; UI.show('result');
  $('#resultpanel [data-r=camp]').onclick = () => { Audio.sfx('ok'); UI.show('result', false); toCamp(); };
});
on('ending', (kind, summary) => {
  hideAll(); quitToCamp();
  playCinema(kind === 'true' ? 'true' : 'ending', () => { buildCamp(); G.mode = 'camp'; UI.runResult(summary); Audio.play('camp', 0); });
});
on('ui', (name, arg) => {
  if (name === 'go') goRun(arg);
  // 冒険者ギルド：狩場と訓練場（本筋の中断した記録は、そのまま残す）
  if (name === 'hunt') { hideAll(); destroyCamp(); startHunt(arg); }
  if (name === 'drill') { hideAll(); destroyCamp(); startDrill(arg); }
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
  if (a === 'suspend') {
    UI.show('pause', false); G.mode = 'play';
    if (G.run && G.run.mode !== 'main') { finishRun('retreat'); return; } // 狩場・訓練場は記録を残さず切り上げる
    suspendRun(); toTitle();
  }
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
  G.mode = 'pause'; resetInput(); UI.show('pause'); UI.pauseBoons();
  { const rb = document.querySelector('#pause [data-ui=retreat]'); if (rb) rb.textContent = G.run && G.run.mode !== 'main' ? '野営地へ戻る（魂晶は全部持ち帰る）' : '野営地へ撤退（魂晶は半分）'; }
  const cp = S.checkpoint;
  $('#pausenote').textContent = G.run && G.run.mode === 'hunt' ? '狩場は途中の記録を残しません。「中断」か「撤退」で、魂晶を全部持ち帰って切り上げます' : G.run && G.run.mode === 'drill' ? '訓練をやめて野営地へ戻ります（記録は残りません）' : G.run && G.run.chapter === 0 ? '序章は記録されません' : cp ? '「中断」すると、最後に片付けた部屋から再開できます（いまの部屋の戦いはやり直し）' : '';
  if (document.pointerLockElement) { G.lockExit = performance.now(); document.exitPointerLock(); }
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
// service worker（更新はすぐ反映、電波が切れても起動できる）
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { }); });
}

async function boot() {
  // スマホ・タブレットのブラウザで開いたときは、ゲームを始めず「ホーム画面に追加」の案内だけを出す
  if (shouldGate()) { G.mode = 'gate'; showInstall(); return; }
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
  const rawDt = Math.min(0.25, Math.max(0, (now - last) / 1000));
  let dt = Math.min(0.05, rawDt); last = now;
  // 遊んでいる最中以外（結果・一時停止・野営地・演出など）は、マウスの固定を外してポインタを出す
  if (G.mode !== 'play' && document.pointerLockElement) { try { G.lockExit = performance.now(); document.exitPointerLock(); } catch (e) { } }
  if (contextLost || G.mode === 'error' || G.mode === 'gate') return;
  G.realTime += dt;
  errT += dt; if (errT > 3) { errT = 0; errCount = 0; }
  try {
    adaptQuality(dt);
    if (G.mode === 'play' && consume('pause')) pause();
    if (G.mode === 'play') {
      const pl = G.player;
      if (pl && pl.hitStop > 0) { pl.hitStop -= dt; dt *= 0.15; }
      if (G.slowT > 0) { G.slowT -= rawDt; dt *= G.slowK; }
      G.time += dt;
      updateGame(dt);
      FX.updateFX(dt);
      // 手元の灯りを場所の雰囲気に合わせる
      if (G.level) { vmHemi.color.setHex(G.level.theme.hemi[0]).lerp(WHITE, 0.5); }
    } else if (G.mode === 'cinema') { updateCinema(rawDt); FX.updateFX(dt); } // 演出は本当の経過時間で進め、音楽とずれないように
    else if (G.mode === 'title' || G.mode === 'camp') { updateCamp(dt); FX.updateFX(dt); }
    else if (G.mode === 'result' && campSet) { updateCamp(dt); FX.updateFX(dt); }
  } catch (e) { onFrameError(e); }
  try { render(); } catch (e) { onFrameError(e); }
}

function render() {
  renderer.clear();
  renderer.render(G.scene, G.camera);
  if (G.mode === 'play' || G.mode === 'pause' || G.mode === 'pick') {
    renderer.clearDepth();
    renderer.render(G.vmScene, G.vmCamera);
  }
}

boot();
