// ============================================================
//  演出：オープニングと結末を、ゲームと同じ 3D の中でカメラを動かして見せる
//  ・王都の町並み・城・空の裂け目・魔王の影・灰・朝日を、その場で組み立てる
//  ・字幕は場面に合わせて出し、BGM も合わせて流す
// ============================================================
import { THREE, G, rand, lerp, clamp, seeded } from './core.js?v=31';
import { tex } from './textures.js?v=31';
import { createSky } from './sky.js?v=31';
import * as FX from './fx.js?v=31';
import { play, sfx, setIntensity, stop as stopMusic } from './audio.js?v=31';
import { showcaseModel } from './enemies.js?v=31';
import { OPENING, ENDING, TRUE_ENDING, CREDITS } from './story.js?v=31';

let C = null; // 再生中の演出

const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

// 王都の模型
function buildCity(group, ruined) {
  const r = seeded(7);
  const N = 520;
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
  const houses = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ map: tex('timber', 1, 1), color: ruined ? 0xc8c0b4 : 0xffffff }), N);
  const roofG = new THREE.ConeGeometry(0.78, 1, 4); roofG.rotateY(Math.PI / 4); roofG.translate(0, 0.5, 0);
  const roofs = new THREE.InstancedMesh(roofG, new THREE.MeshLambertMaterial({ map: tex('tiles', 2, 2), color: ruined ? 0x8a7a70 : 0xffffff, flatShading: true }), N);
  const winG = new THREE.PlaneGeometry(0.5, 0.6);
  const wins = new THREE.InstancedMesh(winG, new THREE.MeshLambertMaterial({ map: tex('window') }), N * 2);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const ROOF = [0xffffff, 0xe8c8b8, 0xc89a80, 0x9aa8c0, 0xb86a58, 0x8a8a98].map(c => new THREE.Color(c)), WALL = [0xffffff, 0xf0e0c8, 0xd8d0c0, 0xe8d0b0].map(c => new THREE.Color(c));
  let n = 0, w = 0;
  const homes = [];
  for (let k = 0; k < N * 3 && n < N; k++) {
    const a = r() * Math.PI * 2, d = 18 + Math.pow(r(), 0.8) * 110;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    // 大通り（城へ向かう道）は空ける
    if (Math.abs(x) < 4 && z > 0) continue;
    const wd = 3 + r() * 3, h = 3 + r() * 6 * (1 - d / 160), dp = 3 + r() * 3;
    q.setFromAxisAngle(Y, Math.round(r() * 4) * Math.PI / 2 + (r() - 0.5) * 0.2);
    const hh = ruined && r() < 0.5 ? h * 0.4 : h;
    m4.compose(p.set(x, 0, z), q, s.set(wd, hh, dp)); houses.setMatrixAt(n, m4); houses.setColorAt(n, WALL[Math.floor(r() * WALL.length)]); roofs.setColorAt(n, ROOF[Math.floor(r() * ROOF.length)]);
    if (!(ruined && hh < h)) { m4.compose(p.set(x, hh, z), q, s.set(wd * 1.15, 1.5 + r() * 2, dp * 1.15)); roofs.setMatrixAt(n, m4); }
    else { m4.compose(p.set(0, -50, 0), q, s.set(0.01, 0.01, 0.01)); roofs.setMatrixAt(n, m4); }
    if (!ruined && w < N * 2 && r() < 0.8) { const fr = new THREE.Vector3(0, 0, dp / 2 + 0.02).applyQuaternion(q); m4.compose(p.set(x + fr.x, 1 + r() * (hh - 1.5), z + fr.z), q, s.set(1, 1, 1)); wins.setMatrixAt(w++, m4); }
    homes.push([x, hh, z]);
    n++;
  }
  houses.count = n; roofs.count = n; wins.count = w;
  group.add(houses, roofs, wins);
  // 城
  const st = new THREE.MeshLambertMaterial({ map: tex('limestone', 2, 3), color: ruined ? 0xd0c8bc : 0xffffff });
  const keep = new THREE.Mesh(new THREE.BoxGeometry(22, 26, 22), st); keep.position.set(0, 13, -40); group.add(keep);
  const roofM = new THREE.MeshLambertMaterial({ color: ruined ? 0x4a5a80 : 0x3a5aa0, flatShading: true });
  [[-14, -28], [14, -28], [-14, -52], [14, -52], [0, -40]].forEach(([x, z], i) => {
    const h = i === 4 ? 46 : 34;
    const tw = new THREE.Mesh(new THREE.CylinderGeometry(i === 4 ? 5 : 4, i === 4 ? 5.5 : 4.5, h, 12), st); tw.position.set(x, h / 2, z); group.add(tw);
    if (!(ruined && i % 2)) { const cn = new THREE.Mesh(new THREE.ConeGeometry(i === 4 ? 6.5 : 5.5, 12, 12), roofM); cn.position.set(x, h + 6, z); group.add(cn); }
  });
  // 地面
  // 地面：霧の向こうまで届く広さ（端が見えないように）。遠くが格子模様にならないよう土の色にして、城へ向かう大通りだけ石畳にする
  const gg = new THREE.PlaneGeometry(3000, 3000); gg.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(gg, new THREE.MeshLambertMaterial({ map: tex('dirtLight', 300, 300), color: ruined ? 0xffffff : 0xe8dcc8 })); group.add(ground);
  if (!ruined) {
    const rg = new THREE.PlaneGeometry(8, 220); rg.rotateX(-Math.PI / 2);
    const road = new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ map: tex('cobbleLight', 2, 55) })); road.position.set(0, 0.03, 90); group.add(road);
  }
  return { homes, wins };
}

function setupScene(kind) {
  const scene = G.scene;
  const g = new THREE.Group();
  const hemi = new THREE.HemisphereLight(0xc4ccdc, 0x4a4032, 1.0); g.add(hemi);
  const sun = new THREE.DirectionalLight(0xffc890, 2.6); sun.position.set(-60, 30, -100); g.add(sun);
  const ruined = kind !== 'opening';
  const city = buildCity(g, ruined);
  scene.add(g);
  scene.fog = new THREE.Fog(0xc8a890, 80, 560);
  scene.background = new THREE.Color(0xc8a890);
  G.renderer.toneMappingExposure = 1.05;
  const sky = createSky({ top: 0x2c3c5e, horizon: 0xe3a878, sun: 0xffc890, sunDir: [-0.5, 0.18, -0.8], clouds: 0.65, cloudColor: 0xd8b8a0 });
  g.add(sky.mesh);
  // 空の裂け目（深淵の門）
  const rift = new THREE.Group();
  const rg = new THREE.Mesh(new THREE.TorusGeometry(26, 2.5, 8, 64), new THREE.MeshBasicMaterial({ color: 0xc040ff, transparent: true, opacity: 0.0, fog: false }));
  const rc = new THREE.Mesh(new THREE.CircleGeometry(25, 48), new THREE.MeshBasicMaterial({ color: 0x0a0010, transparent: true, opacity: 0, fog: false }));
  const rgl = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('glow'), color: 0xc040ff, blending: THREE.AdditiveBlending, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  rgl.scale.set(140, 140, 1);
  rift.add(rgl, rc, rg); rift.position.set(0, 110, -160); g.add(rift);
  // 太陽
  const sunS = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('glow'), color: 0xffc080, blending: THREE.AdditiveBlending, transparent: true, fog: false, depthWrite: false }));
  sunS.scale.set(90, 90, 1); sunS.position.set(-120, 40, -220); sunS.visible = false; g.add(sunS);
  // 火事の灯り
  const fires = [];
  for (let k = 0; k < 4; k++) { const L = new THREE.PointLight(0xff6020, 0, 60, 1.4); g.add(L); fires.push(L); }
  return { g, hemi, sun, rift, rg, rc, rgl, sunS, fires, city, sky };
}

// ---------- 再生 ----------
export function playCinema(kind, done) {
  stopCinema();
  G.mode = 'cinema';
  const set = setupScene(kind);
  const cap = document.querySelector('#cinema .cap'), credits = document.querySelector('#cinema .credits');
  document.getElementById('cinema').classList.add('show');
  cap.textContent = ''; cap.classList.remove('on', 'title'); credits.innerHTML = ''; credits.classList.remove('on');
  const lines = kind === 'opening' ? OPENING : kind === 'true' ? TRUE_ENDING : ENDING;
  const dur = kind === 'opening' ? 53.5 : kind === 'true' ? 62 : 52;
  C = { kind, set, t: 0, dur, lines, li: -1, cap, credits, done, extra: [], warm: 3 };
  if (kind === 'opening') buildOpeningActors(C);
  else buildEndingActors(C);
  G.camera.fov = 55; G.camera.updateProjectionMatrix();
  // 途中で初めて映るもの（魔王の影・銃・太陽など）の描き方を、先にまとめて用意しておく（映った瞬間に止まらないように）
  const hidden = []; set.g.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } });
  try { G.renderer.compile(G.scene, G.camera); } catch (e) { }
  hidden.forEach(o => o.visible = false);
}

function buildOpeningActors(C) {
  const g = C.set.g;
  // 行進する魔物の影
  const marchers = [];
  ['goblin', 'knight', 'goblin', 'skeleton', 'knight', 'ogre', 'goblin', 'knight'].forEach((type, i) => {
    const m = showcaseModel(type); m.root.position.set((i % 2 ? 1.8 : -1.8) + rand(-0.5, 0.5), 0, 40 + i * 4); m.root.rotation.y = Math.PI; g.add(m.root); marchers.push(m);
  });
  C.marchers = marchers;
  // 空に浮かぶ魔王の影
  const king = showcaseModel('king'); king.root.scale.setScalar(15); king.root.position.set(0, 40, -150); g.add(king.root); king.root.visible = false; C.king = king;
  // 主人公の銃（大写し）
  const gun = new THREE.Group();
  const brass = new THREE.MeshLambertMaterial({ map: tex('brass'), color: 0xd0a050 }), dark = new THREE.MeshLambertMaterial({ map: tex('metal'), color: 0x3a3a44 }), wood = new THREE.MeshLambertMaterial({ map: tex('planks'), color: 0x8a6040 });
  const add = (geo, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; gun.add(o); return o; };
  add(new THREE.BoxGeometry(0.08, 0.1, 0.6), wood, 0, 0, 0.1);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 10), dark, 0, 0.02, -0.4, Math.PI / 2);
  for (let k = 0; k < 4; k++) add(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 12), brass, 0, 0.02, -0.15 - k * 0.12, Math.PI / 2);
  const rune = add(new THREE.BoxGeometry(0.03, 0.03, 0.5), new THREE.MeshBasicMaterial({ color: 0x7fd8ff }), 0, 0.07, -0.2);
  gun.position.set(0, 0.25, 0); gun.visible = false; g.add(gun); C.gun = gun; C.gunRune = rune;
}

function buildEndingActors(C) {
  const g = C.set.g;
  // 丘
  const hill = new THREE.Mesh(new THREE.SphereGeometry(40, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ map: tex('grassBright', 8, 8) }));
  hill.scale.set(1, 0.25, 1); hill.position.set(0, -2, 150); g.add(hill);
  // 突き立てられた魔導銃
  const gun = new THREE.Group();
  const dark = new THREE.MeshLambertMaterial({ map: tex('metal'), color: 0x3a3a44 }), brass = new THREE.MeshLambertMaterial({ map: tex('brass') });
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.4, 0.12), dark); b.position.y = 0.7; gun.add(b);
  const gd = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.1), brass); gd.position.y = 1.15; gun.add(gd);
  gun.position.set(0, 7.6, 150); gun.rotation.z = 0.12; g.add(gun); C.gun = gun;
  if (C.kind === 'true') {
    // 白い花
    const fg = new THREE.SphereGeometry(0.12, 6, 4);
    const flowers = new THREE.InstancedMesh(fg, new THREE.MeshBasicMaterial({ color: 0xffffff }), 1400);
    const m4 = new THREE.Matrix4(); let n = 0;
    for (let k = 0; k < 1400; k++) { const a = rand(0, 6.28), d = Math.sqrt(Math.random()) * 38; const x = Math.cos(a) * d, z = 150 + Math.sin(a) * d; const y = -2 + 10 * Math.sqrt(Math.max(0, 1 - (d / 40) ** 2)) + 0.1; m4.makeTranslation(x, y, z); flowers.setMatrixAt(n++, m4); }
    flowers.count = 0; g.add(flowers); C.flowers = flowers; C.flowerMax = n;
  }
}

export function stopCinema() {
  if (!C) return;
  G.scene.remove(C.set.g);
  C.set.g.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); if (o.material && !o.material.userData.shared) o.material.dispose(); });
  document.getElementById('cinema').classList.remove('show');
  FX.clearFX();
  C = null;
}

export function seekCinema(t) { if (C) C.t = t; }
export function skipCinema() { if (!C) return; const d = C.done; stopCinema(); d && d(); }

const col = new THREE.Color(), col2 = new THREE.Color();
const col3 = new THREE.Color(), col4 = new THREE.Color();
// a→b：地平（霧も同じ色）、ta→tb：天頂
function skyLerp(a, b, k, ta = 0x3f86d8, tb = ta) {
  k = clamp(k, 0, 1);
  col.set(a); col2.set(b); col.lerp(col2, k); G.scene.background.copy(col); G.scene.fog.color.copy(col);
  col3.set(ta); col4.set(tb); col3.lerp(col4, k);
  if (C && C.set.sky) { C.set.sky.u.horizon.value.copy(col); C.set.sky.u.top.value.copy(col3); }
}

export function updateCinema(dt) {
  if (!C) return;
  // 始めの数コマは、組み立ての重さで時間が飛びやすいので、時計と音楽を止めて待つ
  if (C.warm > 0) {
    C.warm--; dt = 0;
    if (C.warm === 0) play(C.kind === 'opening' ? 'opening' : C.kind === 'true' ? 'trueend' : 'ending', 0, true);
  }
  C.t += dt; const t = C.t, S = C.set, cam = G.camera;
  // 字幕
  let li = -1; C.lines.forEach((l, i) => { if (t >= l.t) li = i; });
  if (li !== C.li) {
    C.li = li; C.cap.classList.remove('on');
    if (li >= 0) setTimeout(() => {
      if (!C) return;
      const L = C.lines[li];
      // 無音のタメ：字幕を消して音楽を止める
      if (L.blank) { stopMusic(); C.cap.textContent = ''; return; }
      // 最後は銃声と重い低音のあと、題字を大きく出す
      C.cap.classList.toggle('title', !!L.title);
      if (L.title) { C.cap.innerHTML = '暁のルーンブレイド<small>RUNEBLADE CHRONICLE</small>'; sfx('bigshot', 0, 1.3); play('opfinale', 0, true); }
      else C.cap.textContent = L.text;
      C.cap.classList.add('on');
    }, 350);
  }
  S.sky.update(cam, t);
  if (C.kind === 'opening') opening(t, dt, S, cam);
  else ending(t, dt, S, cam);
  if (t >= C.dur) { const d = C.done; stopCinema(); d && d(); }
}

function look(cam, x, y, z, tx, ty, tz) { cam.position.set(x, y, z); cam.lookAt(tx, ty, tz); }

function opening(t, dt, S, cam) {
  const fires = S.fires;
  if (t < 7) {
    // 晴れた昼の王都を上空から
    const k = ease(t / 7);
    skyLerp(0xe3a878, 0xeab47e, k, 0x2c3c5e, 0x34486e); S.hemi.intensity = 1.0; S.sun.intensity = 2.6;
    look(cam, lerp(-90, -40, k), lerp(70, 50, k), lerp(120, 90, k), 0, 15, -40);
    if (!C.bell) { C.bell = 1; sfx('heartbeat', 0, 0.3); }
  } else if (t < 12) {
    // 空が裂ける
    const k = (t - 7) / 5;
    skyLerp(0xeab47e, 0x9a5a78, k, 0x34486e, 0x2a1448);
    S.sky.u.clouds.value = 0.65 + k * 0.2; S.sky.u.cloudColor.value.set(0xd8b8a0).lerp(col2.set(0x6a4a70), k);
    S.hemi.intensity = lerp(1.0, 0.75, k); S.sun.intensity = lerp(2.6, 0.8, k);
    S.rg.material.opacity = k; S.rgl.material.opacity = k * 0.8; S.rc.material.opacity = k;
    S.rift.scale.setScalar(0.2 + ease(k) * 0.8); S.rg.rotation.z += dt * 0.5;
    look(cam, -20 + Math.sin(t * 13) * k * 0.3, 30, 90, 0, 80, -160);
    if (!C.crack) { C.crack = 1; sfx('boom_low'); sfx('thunder', 0, 0.8); G.shake = 1; }
    if (Math.random() < dt * 3) { const x = rand(-40, 40); FX.lightning(x, 110, -160, x + rand(-40, 40), 0, rand(-80, 20), 0xd080ff); }
  } else if (t < 20) {
    // 燃える大通り、行進する魔物
    const k = (t - 12) / 8;
    skyLerp(0xe8a070, 0xd88858, k, 0x5a3a60, 0x4a3058); S.hemi.intensity = 0.95; S.hemi.color.set(0xffc0a0); S.sun.intensity = 1.2;
    S.rift.visible = true; S.rg.rotation.z += dt * 0.5;
    if (!C.fireOn) { C.fireOn = 1; FX.setAmbient('embers'); fires.forEach((L, i) => { L.position.set((i % 2 ? 10 : -10), 4, 60 - i * 18); L.intensity = 80; }); sfx('growl', -0.4, 1); }
    fires.forEach((L, i) => L.intensity = 60 + Math.sin(t * 9 + i) * 20);
    look(cam, 1.5 + Math.sin(t * 0.7) * 0.6, 1.4, lerp(80, 64, ease(k)), 0, 2.2, 30);
    C.marchers.forEach((m, i) => { m.root.position.z -= dt * 2.4; const ph = t * 8 + i; if (m.legL) { m.legL.rotation.x = Math.sin(ph) * 0.6; m.legR.rotation.x = -Math.sin(ph) * 0.6; } if (m.armL) m.armL.rotation.x = -Math.sin(ph) * 0.5; });
    if (Math.random() < dt * 30) { const x = rand(-25, 25), z = rand(0, 90); FX.spawn(x, rand(0, 3), z, rand(-1, 1), rand(2, 5), rand(-1, 1), Math.random() < 0.5 ? 0xff6020 : 0xffaa40, rand(0.8, 2), rand(0.6, 1.4), { grow: 1 }); }
    if (t > 16) { C.king.root.visible = true; C.king.root.position.y = lerp(10, 40, ease(clamp((t - 16) / 4, 0, 1))); }
  } else if (t < 28) {
    // 灰の降る廃墟
    const k = (t - 20) / 8;
    // 煙の残る明け方
    if (!C.ashOn) { C.ashOn = 1; C.marchers.forEach(m => m.root.visible = false); FX.setAmbient(null); fires.forEach(L => L.intensity = 0); S.sky.u.cloudColor.value.set(0xe8d8d0); S.sky.u.clouds.value = 0.7; }
    skyLerp(0xd8b8a0, 0xf0caa8, k, 0x5a6a90, 0x6a88c0); S.hemi.color.set(0xf8e8d8); S.hemi.intensity = 1.0; S.sun.intensity = 1.4;
    C.king.root.position.set(0, 62, -170); C.king.root.rotation.y = Math.sin(t * 0.2) * 0.1;
    if (C.king.wingL) { const f = Math.sin(t * 1.5) * 0.3; C.king.wingL.rotation.y = f; C.king.wingR.rotation.y = -f; }
    look(cam, lerp(40, 10, ease(k)), lerp(10, 6, k), lerp(40, 70, ease(k)), 0, lerp(20, 30, k), -100);
    for (let i = 0; i < 2; i++) FX.spawn(cam.position.x + rand(-20, 20), cam.position.y + rand(5, 12), cam.position.z + rand(-30, 5), rand(-0.3, 0.3), rand(-1.0, -0.5), rand(-0.3, 0.3), 0xe8e0d8, rand(0.08, 0.14), 6, { a: 0.7 });
  } else if (t < 34) {
    // 立ち上がる（一人称で、地面から目線が上がる）
    const k = (t - 28) / 6;
    if (!C.rise) { C.rise = 1; sfx('heartbeat', 0, 0.8); S.sky.set({ sunDir: [0, 0.12, -1], sun: 0xffc890 }); }
    skyLerp(0xf0caa8, 0xffdcb0, k, 0x6a88c0, 0x7aa0d8); S.hemi.intensity = 1.1; S.sun.intensity = 2.0;
    const up = ease(clamp((k - 0.2) / 0.6, 0, 1));
    cam.position.set(0, lerp(0.3, 1.6, up), 70); cam.rotation.order = 'YXZ'; cam.rotation.set(lerp(-1.2, 0.05, up), 0, lerp(0.4, 0, up));
    if (k > 0.5 && !C.hb2) { C.hb2 = 1; sfx('heartbeat', 0, 1); }
    for (let i = 0; i < 2; i++) FX.spawn(rand(-10, 10), rand(3, 10), rand(55, 72), rand(-0.3, 0.3), rand(-0.6, -0.2), 0, 0xffe8c0, rand(0.06, 0.1), 6, { a: 0.8 });
  } else if (t < 42) {
    // 魔導銃の大写し
    const k = (t - 34) / 8;
    C.gun.visible = true;
    C.gun.position.set(0, 1.4, 68);
    C.gun.rotation.set(0.1, t * 0.35, 0.05);
    look(cam, Math.sin(t * 0.35) * 0.4 + 0.9, 1.6, 68.6 + 0.3, 0, 1.4, 68);
    const glow = clamp(k * 2, 0, 1); C.gunRune.material.color.setRGB(0.5 * glow, 0.85 * glow, glow);
    if (k > 0.3 && !C.ignite) { C.ignite = 1; sfx('reloaded'); sfx('skill_shield'); }
    if (k > 0.3 && Math.random() < dt * 40) FX.spawn(rand(-0.3, 0.3), 1.4 + rand(-0.1, 0.2), 68 + rand(-0.5, 0.3), 0, rand(0.2, 0.6), 0, 0x7fd8ff, 0.05, 0.8);
  } else {
    // 城と魔王の影へ向き直る
    const k = ease(clamp((t - 42) / 8, 0, 1));
    C.gun.visible = false;
    if (!C.last) { C.last = 1; sfx('boom_low'); }
    skyLerp(0xffdcb0, 0xf8d8a8, k, 0x7aa0d8, 0x4a74c0);
    look(cam, 0, lerp(1.6, 3, k), lerp(70, 64, k), 0, lerp(8, 40, k), -100);
    if (C.king.P) { }
  }
}

function ending(t, dt, S, cam) {
  const tru = C.kind === 'true';
  S.rift.visible = false;
  S.fires.forEach(L => L.intensity = 0);
  const k = clamp(t / C.dur, 0, 1);
  if (tru) {
    // 灰色 → 朝焼け → 青空
    if (t < 14) skyLerp(0xf0c8a0, 0xffc890, t / 14, 0x5a6a90, 0x6a90d0);
    else skyLerp(0xffc890, 0xdcecfa, (t - 14) / 20, 0x6a90d0, 0x3f86d8);
    S.hemi.color.set(0xfff0e0); S.hemi.intensity = lerp(0.5, 1.4, clamp(t / 20, 0, 1)); S.sun.intensity = lerp(0.2, 1.8, clamp(t / 20, 0, 1));
    S.sky.set({ sunDir: [-0.5, lerp(-0.02, 0.4, ease(clamp(t / 30, 0, 1))), -0.8], sun: 0xffe0b0 });
    if (!C.amb) { C.amb = 1; FX.setAmbient('light'); }
    if (C.flowers && t > 18) C.flowers.count = Math.min(C.flowerMax, Math.floor((t - 18) * 110));
  } else {
    // かすんだ晴れ空（遠くにまだ黒い影）
    skyLerp(0xd8b494, 0xe8c4a0, k, 0x3a4c72, 0x46628e);
    S.hemi.color.set(0xd8d4dc); S.hemi.intensity = 1.0; S.sun.intensity = 2.2;
    if (!C.amb) { C.amb = 1; FX.setAmbient('motes'); S.sky.u.clouds.value = 0.75; }
    
  }
  // 丘の上から王都を見渡し、ゆっくり回る
  const a = lerp(0.6, -0.5, ease(k));
  if (t < C.dur * 0.75) look(cam, Math.sin(a) * 30, 18 - k * 6, 150 + Math.cos(a) * 30, 0, 12, 0);
  else { const k2 = ease((t - C.dur * 0.75) / (C.dur * 0.25)); look(cam, lerp(Math.sin(a) * 30, 3, k2), lerp(18 - k * 6, 9, k2), lerp(150 + Math.cos(a) * 30, 155, k2), 0, lerp(12, 8.2, k2), lerp(0, 150, k2)); }
  // スタッフロール
  const lastLine = C.lines[C.lines.length - 1].t;
  if (t > lastLine + 6 && !C.credOn) {
    C.credOn = 1; C.cap.classList.remove('on');
    // 字幕が消えきってから、クレジットを流す（重ならないように）
    const cc = C; setTimeout(() => { if (C !== cc) return; cc.credits.innerHTML = CREDITS.map(l => `<div>${l || '&nbsp;'}</div>`).join(''); cc.credits.classList.add('on'); }, 1300);
  }
}
