// ============================================================
//  演出：粒子（火花・魔力・灰・爆発）、弾道の光、閃光
//  粒子はすべて1つの Points にまとめて、1回の描画で済ませる（スマホで軽く）
// ============================================================
import { THREE, G, rand } from './core.js?v=37';
import { tex } from './textures.js?v=37';

const MAX = 1800;
let points, geo, pos, col, size, alpha, P = [], head = 0;
let lines, lpos, lcol, L = [], lhead = 0;
const LMAX = 80;
let flashLight, flashT = 0;
let ambient = null; // 舞う灰・蛍

let sceneRef = null;
export function initFX(scene) {
  sceneRef = scene;
  geo = new THREE.BufferGeometry();
  pos = new Float32Array(MAX * 3); col = new Float32Array(MAX * 3); size = new Float32Array(MAX); alpha = new Float32Array(MAX);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('pcolor', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: tex('glow') }, scale: { value: 400 } },
    vertexShader: `attribute float size; attribute float alpha; attribute vec3 pcolor; varying vec3 vC; varying float vA; uniform float scale;
      void main(){ vC=pcolor; vA=alpha; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=size*scale/max(0.1,-mv.z); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform sampler2D map; varying vec3 vC; varying float vA;
      void main(){ vec4 t=texture2D(map,gl_PointCoord); gl_FragColor=vec4(vC*t.rgb, t.a*vA); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  points = new THREE.Points(geo, mat); points.frustumCulled = false; points.renderOrder = 5;
  for (let k = 0; k < MAX; k++) { P.push({ life: 0 }); alpha[k] = 0; }
  scene.add(points);

  // 弾道の光（線）
  const lg = new THREE.BufferGeometry();
  lpos = new Float32Array(LMAX * 6); lcol = new Float32Array(LMAX * 6);
  lg.setAttribute('position', new THREE.BufferAttribute(lpos, 3).setUsage(THREE.DynamicDrawUsage));
  lg.setAttribute('color', new THREE.BufferAttribute(lcol, 3).setUsage(THREE.DynamicDrawUsage));
  lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  lines.frustumCulled = false;
  for (let k = 0; k < LMAX; k++) L.push({ life: 0 });
  scene.add(lines);

  flashLight = new THREE.PointLight(0xffaa66, 0, 18, 1.5); scene.add(flashLight);
}

export function resizeFX(h) { if (points) points.material.uniforms.scale.value = h * 0.9; }

const C = new THREE.Color();
// 粒子を1つ出す
export function spawn(x, y, z, vx, vy, vz, color, sz, life, opt = {}) {
  const k = head; head = (head + 1) % MAX;
  const p = P[k];
  C.set(color);
  p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.r = C.r; p.g = C.g; p.b = C.b;
  p.size = sz; p.life = life; p.max = life; p.grav = opt.grav ?? 0; p.drag = opt.drag ?? 0; p.grow = opt.grow ?? 0; p.a = opt.a ?? 1;
}

export function burst(x, y, z, color, n = 16, speed = 6, sz = 0.35, life = 0.5, opt = {}) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, e = (Math.random() - 0.3) * Math.PI, s = speed * (0.3 + Math.random() * 0.7);
    spawn(x, y, z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s + (opt.up || 0), Math.sin(a) * Math.cos(e) * s, color, sz * (0.6 + Math.random() * 0.8), life * (0.6 + Math.random() * 0.6), opt);
  }
}

// 弾道の光
export function tracer(ax, ay, az, bx, by, bz, color, life = 0.08) {
  const k = lhead; lhead = (lhead + 1) % LMAX;
  const l = L[k]; C.set(color);
  l.life = life; l.max = life; l.r = C.r; l.g = C.g; l.b = C.b;
  lpos.set([ax, ay, az, bx, by, bz], k * 6);
}

// 当たった場所の火花
export function impact(x, y, z, color, n = 8) { burst(x, y, z, color, n, 5, 0.22, 0.25, { grav: -6, drag: 2 }); }

// 魔物が倒れたときの瘴気
export function deathBurst(x, y, z, color, big = 1) {
  burst(x, y, z, color, 26 * big, 5 * big, 0.6, 0.8, { grav: 1.5, drag: 1.5 });
  burst(x, y, z, 0x222222, 10 * big, 2, 1.4 * big, 1.2, { grav: 1, drag: 1, a: 0.5, grow: 1 });
  burst(x, y + 0.5, z, 0xffffff, 6, 8, 0.25, 0.3, { drag: 3 });
}

export function explosion(x, y, z, color = 0xffaa55, R = 4) {
  burst(x, y, z, color, 60, R * 2.4, 0.9, 0.6, { drag: 3, grav: 2 });
  burst(x, y, z, 0xffffee, 14, R * 1.2, 1.6, 0.25, { drag: 4 });
  burst(x, y, z, 0x553322, 16, R * 0.8, 2.2, 1.4, { drag: 2, grav: 1.2, a: 0.35, grow: 2 });
  flash(x, y + 1, z, color, 30, 0.25);
}

export function flash(x, y, z, color, intensity = 12, dur = 0.06) {
  flashLight.position.set(x, y, z); flashLight.color.set(color); flashLight.intensity = intensity; flashT = dur; flashLight.userData.max = dur; flashLight.userData.I = intensity;
}

// 魔法陣の輪（敵の大技の予告など）
export function ring(x, z, R, color, life = 0.6, n = 40, y = 0.2) {
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; spawn(x + Math.cos(a) * R, y, z + Math.sin(a) * R, 0, 0.6, 0, color, 0.5, life * (0.8 + Math.random() * 0.4)); }
}

// 雷（ジグザグの線）
export function lightning(ax, ay, az, bx, by, bz, color = 0xc8b0ff) {
  let px = ax, py = ay, pz = az; const n = 7;
  for (let i = 1; i <= n; i++) {
    const t = i / n, j = i === n ? 0 : 0.9;
    const nx = ax + (bx - ax) * t + rand(-j, j), ny = ay + (by - ay) * t + rand(-j, j), nz = az + (bz - az) * t + rand(-j, j);
    tracer(px, py, pz, nx, ny, nz, color, 0.18);
    px = nx; py = ny; pz = nz;
  }
  burst(bx, by, bz, color, 12, 6, 0.4, 0.3, { drag: 3 });
}

// 周りを漂う灰・蛍（プレイヤーの周りにだけ出す）
export function setAmbient(kind) { ambient = kind; }

let ambT = 0;
export function updateFX(dt) {
  updateM3(dt);
  const cam = G.camera;
  if (ambient && cam) {
    ambT -= dt;
    while (ambT < 0) {
      ambT += ambient === 'fireflies' ? 0.08 : ambient === 'leaves' ? 0.07 : ambient === 'pollen' || ambient === 'motes' ? 0.05 : 0.04;
      const x = cam.position.x + rand(-18, 18), z = cam.position.z + rand(-18, 18);
      if (ambient === 'embers') spawn(x, rand(0, 4), z, rand(-0.3, 0.3), rand(0.6, 1.6), rand(-0.3, 0.3), Math.random() < 0.7 ? 0xff7a30 : 0xffc070, rand(0.06, 0.14), rand(2, 4));
      else if (ambient === 'fireflies') spawn(x, rand(0.5, 3), z, rand(-0.4, 0.4), rand(-0.1, 0.3), rand(-0.4, 0.4), 0xb8ff80, rand(0.1, 0.18), rand(2, 4));
      else if (ambient === 'dust') spawn(x, rand(0, 4), z, rand(-0.1, 0.1), rand(-0.05, 0.1), rand(-0.1, 0.1), 0x8899cc, rand(0.05, 0.1), rand(3, 5), { a: 0.6 });
      else if (ambient === 'void') spawn(x, rand(0, 6), z, rand(-0.2, 0.2), rand(0.3, 0.9), rand(-0.2, 0.2), Math.random() < 0.5 ? 0xa060ff : 0xff60c0, rand(0.08, 0.16), rand(2, 4));
      else if (ambient === 'pollen') spawn(x, rand(0.3, 5), z, rand(-0.3, 0.3), rand(-0.05, 0.2), rand(-0.3, 0.3), Math.random() < 0.6 ? 0xfff6c0 : 0xffffff, rand(0.05, 0.1), rand(3, 5), { a: 0.8 });
      else if (ambient === 'motes') spawn(x, rand(0.3, 5), z, rand(-0.08, 0.08), rand(-0.05, 0.08), rand(-0.08, 0.08), 0xffe0a0, rand(0.05, 0.1), rand(3, 5), { a: 0.7 });
      else if (ambient === 'leaves') spawn(x, rand(3, 9), z, rand(-0.6, 0.6), rand(-0.9, -0.4), rand(-0.6, 0.6), Math.random() < 0.5 ? 0x8ac040 : 0xe0b040, rand(0.1, 0.16), rand(4, 7), { a: 0.9 });
      else if (ambient === 'light') spawn(x, rand(0, 6), z, rand(-0.2, 0.2), rand(0.4, 1.0), rand(-0.2, 0.2), Math.random() < 0.5 ? 0xffe0a0 : 0xffffff, rand(0.08, 0.2), rand(2, 4));
    }
  }
  for (let k = 0; k < MAX; k++) {
    const p = P[k];
    if (p.life <= 0) { if (alpha[k] !== 0) alpha[k] = 0; continue; }
    p.life -= dt;
    if (p.drag) { const d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vy *= d; p.vz *= d; }
    p.vy += p.grav * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.y < 0.02) { p.y = 0.02; p.vy *= -0.3; }
    const t = Math.max(0, p.life / p.max);
    pos[k * 3] = p.x; pos[k * 3 + 1] = p.y; pos[k * 3 + 2] = p.z;
    col[k * 3] = p.r; col[k * 3 + 1] = p.g; col[k * 3 + 2] = p.b;
    size[k] = p.size * (1 + p.grow * (1 - t));
    alpha[k] = p.a * Math.min(1, t * 2.5);
  }
  geo.attributes.position.needsUpdate = true; geo.attributes.pcolor.needsUpdate = true; geo.attributes.size.needsUpdate = true; geo.attributes.alpha.needsUpdate = true;

  for (let k = 0; k < LMAX; k++) {
    const l = L[k];
    if (l.life <= 0) { if (lcol[k * 6] !== 0 || lcol[k * 6 + 1] !== 0) lcol.fill(0, k * 6, k * 6 + 6); continue; }
    l.life -= dt;
    const t = Math.max(0, l.life / l.max);
    lcol[k * 6] = l.r * t; lcol[k * 6 + 1] = l.g * t; lcol[k * 6 + 2] = l.b * t;
    lcol[k * 6 + 3] = l.r * t * 0.3; lcol[k * 6 + 4] = l.g * t * 0.3; lcol[k * 6 + 5] = l.b * t * 0.3;
  }
  lines.geometry.attributes.position.needsUpdate = true; lines.geometry.attributes.color.needsUpdate = true;

  if (flashT > 0) { flashT -= dt; flashLight.intensity = Math.max(0, flashT / flashLight.userData.max) * flashLight.userData.I; }
  else flashLight.intensity = 0;
}

// ---------- 光の柱・結界のドーム（存在感のある演出。聖女の癒しと結界、魔道具に使う） ----------
const M3 = [];
export function pillar(x, z, color, h = 7, life = 1.3, R = 0.9, op = 0.6) {
  if (!sceneRef) return;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 1.3, h, 22, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.position.set(x, h / 2, z); m.scale.y = 0.1; sceneRef.add(m);
  M3.push({ kind: 'pillar', m, t: 0, life, h, op });
  // 足もとの魔法陣と、のぼる光の粒
  ring(x, z, R * 1.4, color, life * 0.7, 36); ring(x, z, R * 2.4, color, life * 0.8, 44);
  for (let k = 0; k < 24; k++) { const a = Math.random() * 6.28, r = Math.random() * R; spawn(x + Math.cos(a) * r, 0.2, z + Math.sin(a) * r, 0, 2.2 + Math.random() * 3, 0, color, 0.22, 1.0 + Math.random() * 0.8); }
  flash(x, 1.4, z, color, 6, 0.25);
}
export function dome(follow, R, color, life) {
  if (!sceneRef) return;
  const g = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(R, 28, 18), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(R * 1.005, 2), new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  g.add(shell, mesh); sceneRef.add(g);
  M3.push({ kind: 'dome', g, shell, mesh, follow, t: 0, life, R });
  ring(follow.pos.x, follow.pos.z, R, color, 0.7, 40);
}
function updateM3(dt) {
  for (let k = M3.length - 1; k >= 0; k--) {
    const e = M3[k]; e.t += dt; const u = e.t / e.life;
    if (u >= 1) { disposeM3(e); M3.splice(k, 1); continue; }
    if (e.kind === 'pillar') {
      e.m.scale.y = Math.min(1, 0.1 + e.t * 5); e.m.rotation.y += dt * 2.4;
      e.m.material.opacity = e.op * Math.pow(1 - u, 1.3) * Math.min(1, e.t / 0.08);
    } else {
      const f = e.follow; if (!f || !f.pos) { e.t = e.life; continue; }
      e.g.position.set(f.pos.x, Math.max(0.2, f.pos.y - 0.7), f.pos.z);
      const a = Math.min(1, e.t / 0.2) * (u > 0.8 ? (1 - u) / 0.2 : 1), pulse = 0.85 + Math.sin(e.t * 9) * 0.15;
      e.shell.material.opacity = 0.2 * a * pulse; e.mesh.material.opacity = 0.55 * a * pulse; e.g.rotation.y += dt * 0.8;
    }
  }
}
function disposeM3(e) {
  const o = e.m || e.g; sceneRef && sceneRef.remove(o);
  o.traverse && o.traverse(c => { if (c.geometry) c.geometry.dispose(); if (c.material) c.material.dispose(); });
  if (e.m) { e.m.geometry.dispose(); e.m.material.dispose(); }
}

// 初めて使う瞬間に画面が止まらないよう、光の柱とドームの描き方を先に用意する（見本は見えない場所に残す）
let warmG = null;
export function warm(renderer, camera) {
  if (!sceneRef) return;
  try {
    if (!warmG) {
      warmG = new THREE.Group(); warmG.position.y = -300;
      const add = { color: 0xffffff, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false };
      warmG.add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1.3, 2, 8, 1, true), new THREE.MeshBasicMaterial({ ...add, side: THREE.DoubleSide })));
      warmG.add(new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ ...add, side: THREE.DoubleSide })));
      warmG.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ ...add, wireframe: true })));
    }
    sceneRef.add(warmG); renderer.compile(sceneRef, camera); sceneRef.remove(warmG);
  } catch (e) { if (warmG && warmG.parent) sceneRef.remove(warmG); }
}

export function clearFX() {
  while (M3.length) disposeM3(M3.pop());
  for (let k = 0; k < MAX; k++) { P[k].life = 0; alpha[k] = 0; }
  for (let k = 0; k < LMAX; k++) L[k].life = 0;
  lcol.fill(0); ambient = null;
}
