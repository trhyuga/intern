// ============================================================
//  武器：魔導銃（5種）と剣
//  ・性能 ＝ 銃の基本 × 強化段階 × 部品 × スキルツリー
//  ・手元の銃は別の場面（vmScene）に描いて、壁にめり込まないようにする
//  ・当たり判定は光線と球（頭・胴）。頭なら会心
// ============================================================
import { THREE, G, rand, clamp, emit } from './core.js?v=36';
import { WEAPONS, PARTS, S, buildOf, partById, weaponLevelMul, has } from './progress.js?v=36';
import { profBonus } from './guild.js?v=36';
import { roundBox } from './shapes.js?v=36';
import { bn } from './boons.js?v=36';
import * as FX from './fx.js?v=36';
import { sfx } from './audio.js?v=36';
import { tex } from './textures.js?v=36';
import { I, consume } from './input.js?v=36';

// ---------- 性能の計算 ----------
export function gunStats(id) {
  const W = WEAPONS[id], b = buildOf(id), lv = S.weapons[id] || 1;
  const sc = partById(b.scope), gr = partById(b.grip), mg = partById(b.mag), br = partById(b.barrel), en = partById(b.engrave);
  const treeRecoil = has('g3') ? 0.8 : 1;
  return {
    id, name: W.name, color: W.color, sfx: W.sfx, auto: W.auto, pellets: W.pellets, range: W.range,
    dmg: W.dmg * weaponLevelMul(lv) * br.dmg * (en.allDmg || 1) * profBonus().gun * (1 + bn('dmg') * 0.10),
    rate: W.rate * br.rate * (1 + bn('rate') * 0.08),
    mag: Math.round(W.mag * mg.magMul * (1 + bn('mag') * 0.2)),
    reload: W.reload * (has('g1') ? 0.75 : 1),
    spread: W.spread * gr.spread * treeRecoil,
    recoil: W.recoil * gr.recoil * treeRecoil,
    zoom: sc.zoom, adsSpeed: sc.adsSpeed,
    crit: 1.8 + (sc.critBonus || 0) + (en.crit || 0) + (has('g2') ? 0.25 : 0) + profBonus().crit + bn('crit') * 0.2,
    elem: mg.elem, lifesteal: en.lifesteal || 0, burst: !!en.burst || bn('burst') > 0,
    pierce: !!W.pierce, chain: !!W.chain, proj: !!W.proj, splash: W.splash || 0,
    scope: b.scope, lv,
  };
}

// ---------- 手元の銃の形 ----------
const M = {
  wood: () => new THREE.MeshLambertMaterial({ map: tex('planks'), color: 0x8a6040 }),
  // 金属は光沢を出す（手もとの銃は大きく映るので、質感が効く）
  metal: () => new THREE.MeshPhongMaterial({ map: tex('metal'), color: 0x9098a8, shininess: 90, specular: 0x9aa4b8 }),
  dark: () => new THREE.MeshPhongMaterial({ map: tex('metal'), color: 0x3a3a44, shininess: 70, specular: 0x5a5a6a }),
  brass: () => new THREE.MeshPhongMaterial({ map: tex('brass'), color: 0xd0a050, shininess: 60, specular: 0xb08a40 }),
  glove: () => new THREE.MeshLambertMaterial({ color: 0x3a2a20 }),
  glow: c => new THREE.MeshBasicMaterial({ color: c }),
};
function bx(g, w, h, d, m, x, y, z) { const o = new THREE.Mesh(roundBox(w, h, d, 0.3, 3), m); o.position.set(x, y, z); g.add(o); return o; }
function cy(g, r1, r2, l, m, x, y, z, seg = 16) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, l, seg), m); o.rotation.x = Math.PI / 2; o.position.set(x, y, z); g.add(o); return o; }

const VM_SCALE = 0.6;
// 銃の前（-z）が銃口
function buildGun(id, st) {
  const g = new THREE.Group(), W = WEAPONS[id];
  const wood = M.wood(), metal = M.metal(), dark = M.dark(), brass = M.brass(), glow = M.glow(W.color);
  let muzzle = -0.6, rune = null;
  switch (id) {
    case 'bow': {
      bx(g, 0.07, 0.08, 0.6, wood, 0, 0, -0.1);
      bx(g, 0.06, 0.12, 0.2, wood, 0, -0.06, 0.25);
      const l1 = bx(g, 0.18, 0.025, 0.03, dark, -0.09, 0.02, -0.4); l1.rotation.y = 0.45;
      const l2 = bx(g, 0.18, 0.025, 0.03, dark, 0.09, 0.02, -0.4); l2.rotation.y = -0.45;
      bx(g, 0.3, 0.003, 0.003, M.glow(0x9ac0e0), 0, 0.03, -0.34);
      bx(g, 0.1, 0.05, 0.36, metal, 0, 0.03, -0.15);
      rune = bx(g, 0.012, 0.012, 0.3, glow, 0, 0.062, -0.2);
      bx(g, 0.1, 0.1, 0.12, brass, 0, 0.0, -0.42);
      muzzle = -0.45; break;
    }
    case 'rifle': {
      // 魔導小銃：暗い機関部、真鍮の輪をはめた銃身、背に光る刻印、下に光る魔石の弾倉
      bx(g, 0.08, 0.1, 0.55, dark, 0, 0, -0.1);
      bx(g, 0.012, 0.012, 0.42, glow, 0, 0.056, -0.08);                       // 背の光る刻印
      cy(g, 0.027, 0.027, 0.42, metal, 0, 0.02, -0.56, 18);                   // 銃身
      cy(g, 0.042, 0.042, 0.22, dark, 0, 0.02, -0.4, 18);                     // 銃身の覆い
      for (let k = 0; k < 3; k++) cy(g, 0.048, 0.048, 0.025, brass, 0, 0.02, -0.3 - k * 0.1, 18);
      cy(g, 0.034, 0.03, 0.05, brass, 0, 0.02, -0.78, 18);                    // 銃口の飾り
      bx(g, 0.012, 0.03, 0.012, metal, 0, 0.06, -0.74);                       // 照星
      bx(g, 0.07, 0.14, 0.28, wood, 0, -0.04, 0.3);
      bx(g, 0.075, 0.15, 0.02, brass, 0, -0.04, 0.45);                        // 床尾の飾り板
      rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), glow); rune.scale.set(0.8, 1.5, 0.8); rune.position.set(0, -0.14, -0.08); rune.rotation.x = -0.25; g.add(rune);
      bx(g, 0.09, 0.03, 0.13, brass, 0, -0.07, -0.08);                         // 魔石をおさえる枠
      muzzle = -0.8; break;
    }
    case 'shotgun': {
      // 散弾杖：二連の太い銃身と、先の広がった真鍮の口、杖の頭に浮かぶ魔石
      bx(g, 0.1, 0.11, 0.3, wood, 0, -0.01, -0.02);
      for (const sx of [-0.04, 0.04]) { cy(g, 0.036, 0.036, 0.5, metal, sx, 0.015, -0.4, 18); cy(g, 0.062, 0.04, 0.1, brass, sx, 0.015, -0.7, 18); }
      for (const z of [-0.3, -0.5]) cy(g, 0.075, 0.075, 0.025, brass, 0, 0.015, z, 18);
      bx(g, 0.1, 0.02, 0.3, dark, 0, 0.052, -0.4);                              // 銃身の上の帯
      bx(g, 0.08, 0.14, 0.25, wood, 0, -0.06, 0.2);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 8, 20), brass); ring.position.set(0, 0.14, -0.22); ring.rotation.x = Math.PI / 2; g.add(ring);
      bx(g, 0.012, 0.07, 0.012, brass, 0, 0.095, -0.22);                        // 魔石の支え
      rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.055), glow); rune.position.set(0, 0.14, -0.22); g.add(rune);
      muzzle = -0.76; break;
    }
    case 'lance': {
      // 雷槍銃：細長い機関部、二本の導体の間に走る雷の芯、銀の槍先、巻いた真鍮のコイル
      bx(g, 0.08, 0.1, 0.5, dark, 0, 0, 0);
      bx(g, 0.026, 0.026, 0.6, metal, -0.05, 0.025, -0.48); bx(g, 0.026, 0.026, 0.6, metal, 0.05, 0.025, -0.48);
      for (let k = 0; k < 5; k++) cy(g, 0.075, 0.075, 0.018, brass, 0, 0.025, -0.22 - k * 0.095, 18);
      rune = bx(g, 0.03, 0.03, 0.62, glow, 0, 0.025, -0.48);                    // 雷の芯
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.2, 14), metal); tip.rotation.x = -Math.PI / 2; tip.position.set(0, 0.025, -0.88); g.add(tip);   // 槍先
      bx(g, 0.07, 0.13, 0.22, wood, 0, -0.05, 0.3);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), glow); ball.position.set(0, 0.14, 0.12); g.add(ball);   // 後ろの雷の玉
      muzzle = -0.95; break;
    }
    case 'cannon': {
      // 聖火砲：幅広の真鍮の砲身、金と黒の帯、広がった砲口、上にのった太陽の魔石
      cy(g, 0.11, 0.13, 0.6, brass, 0, 0.02, -0.25, 24);
      for (const z of [-0.05, -0.25, -0.45]) cy(g, 0.125, 0.125, 0.03, dark, 0, 0.02, z, 24);
      cy(g, 0.16, 0.13, 0.08, brass, 0, 0.02, -0.58, 24);                       // 砲口の広がり
      cy(g, 0.15, 0.15, 0.012, dark, 0, 0.02, -0.62, 24);
      for (const z of [-0.15, -0.35]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.01, 8, 28), glow); r.position.set(0, 0.02, z); g.add(r); }   // 聖なる火の輪
      bx(g, 0.1, 0.16, 0.3, wood, 0, -0.08, 0.15);
      bx(g, 0.04, 0.05, 0.1, brass, 0, 0.14, -0.1);                             // 魔石の台
      rune = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), glow); rune.position.set(0, 0.19, -0.1); g.add(rune);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.006, 8, 24), brass); halo.position.set(0, 0.19, -0.1); halo.rotation.y = Math.PI / 2; g.add(halo);
      muzzle = -0.66; break;
    }
  }
  // 照準器
  if (st.scope === 'scope1') { bx(g, 0.05, 0.04, 0.06, dark, 0, 0.1, -0.1); const r = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 16), M.glow(0x80ffd0)); r.position.set(0, 0.15, -0.1); g.add(r); }
  if (st.scope === 'scope2') { cy(g, 0.035, 0.035, 0.28, dark, 0, 0.12, -0.08); cy(g, 0.045, 0.045, 0.03, brass, 0, 0.12, -0.22); cy(g, 0.045, 0.045, 0.03, brass, 0, 0.12, 0.06); }
  // 手
  bx(g, 0.09, 0.09, 0.12, M.glove(), 0, -0.1, 0.18);
  bx(g, 0.09, 0.08, 0.1, M.glove(), 0, -0.07, -0.3);
  const vs = VM_SCALE * (id === 'cannon' ? 0.8 : 1); // 聖火砲は大きいので、すこし小さく見せる
  g.scale.setScalar(vs);
  g.userData.muzzle = new THREE.Vector3(0, 0.02, muzzle).multiplyScalar(vs);
  g.userData.rune = rune;
  g.userData.sightY = (st.scope === 'scope2' ? 0.12 : st.scope === 'scope1' ? 0.13 : 0.07) * vs;
  return g;
}

function buildSword() {
  const g = new THREE.Group();
  const blade = new THREE.Mesh(roundBox(0.05, 0.9, 0.012, 0.4, 3), new THREE.MeshPhongMaterial({ map: tex('metal'), color: 0xd0d8e8, emissive: 0x203050, shininess: 120, specular: 0xc0d0ff }));
  blade.position.y = 0.55; g.add(blade);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.86, 0.014), new THREE.MeshBasicMaterial({ color: 0xa0d8ff })); edge.position.set(0.02, 0.55, 0); g.add(edge);
  const guard = new THREE.Mesh(roundBox(0.22, 0.04, 0.05, 0.4, 3), M.brass()); guard.position.y = 0.1; g.add(guard);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 6), M.glove()); grip.position.y = 0; g.add(grip);
  g.scale.setScalar(0.75);
  return g;
}

// ---------- 持ち物と射撃 ----------
export class Arsenal {
  constructor(loadout) {
    this.guns = loadout.filter(Boolean).map(id => {
      const st = gunStats(id);
      const model = buildGun(id, st);
      return { id, st, ammo: st.mag, model };
    });
    this.cur = 0; this.cool = 0; this.reloading = 0; this.swapT = 0;
    this.kick = 0; this.kickYaw = 0; this.ads = 0;
    this.group = new THREE.Group(); G.vmScene.add(this.group);
    this.guns.forEach((g, i) => { g.model.visible = i === 0; this.group.add(g.model); });
    this.sword = buildSword(); this.sword.visible = false; G.vmScene.add(this.sword);
    this.swordT = 0; this.swordCD = 0; this.swordHitDone = false;
    // 銃口の光
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('glow'), color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.flash.scale.set(0.35, 0.35, 1); this.flash.visible = false; G.vmScene.add(this.flash);
    this.flashT = 0;
    this.bolts = []; // 聖火砲の弾
    this.semiLatch = false;
  }
  get gun() { return this.guns[this.cur]; }
  // 祝福を選んだあとなど、能力を計算し直す（残弾は、増えたぶんだけ足す）
  refreshStats() {
    this.guns.forEach(g => { const old = g.st.mag; g.st = gunStats(g.id); g.ammo = Math.min(g.st.mag, g.ammo + Math.max(0, g.st.mag - old)); });
    emit('weapon');
  }

  dispose() {
    G.vmScene.remove(this.group, this.sword, this.flash);
    this.bolts.forEach(b => { G.scene.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); });
    // 手元の銃と剣の形と材質を捨てる（章ごとに作り直すので、ためない）
    [this.group, this.sword, this.flash].forEach(o => o.traverse(x => { if (x.geometry && !x.geometry.userData.shared) x.geometry.dispose(); if (x.material && !x.material.userData.shared) x.material.dispose(); }));
  }

  swap() {
    if (this.guns.length < 2 || this.swapT > 0) return;
    this.reloading = 0; this.cur = (this.cur + 1) % this.guns.length; this.swapT = 0.35;
    this.guns.forEach((g, i) => g.model.visible = i === this.cur);
    sfx('reload', 0, 0.5); emit('weapon');
  }

  reload() {
    const g = this.gun; if (this.reloading > 0 || g.ammo >= g.st.mag || this.swordT > 0) return;
    this.reloading = g.st.reload; sfx('reload'); emit('weapon');
  }

  update(dt, pl) {
    const g = this.gun, st = g.st;
    this.cool -= dt; this.swapT = Math.max(0, this.swapT - dt); this.swordCD -= dt;
    if (this.reloading > 0) { this.reloading -= dt; if (this.reloading <= 0) { g.ammo = st.mag; sfx('reloaded'); emit('weapon'); } }
    if (consume('reload')) this.reload();
    if (consume('swap')) this.swap();
    if (consume('sword')) this.swing(pl);

    // 覗き込み
    const adsWant = I.ads && this.reloading <= 0 && this.swordT <= 0 ? 1 : 0;
    this.ads += (adsWant - this.ads) * Math.min(1, dt * 9 * st.adsSpeed);
    pl.zoom = 1 + (st.zoom - 1) * this.ads;

    // 射撃
    let want = I.fire || pl.autoFiring;
    if (!st.auto) { if (!I.fire && !pl.autoFiring) this.semiLatch = false; if (this.semiLatch) want = false; }
    if (want && this.cool <= 0 && this.reloading <= 0 && this.swapT <= 0 && this.swordT <= 0) {
      if (g.ammo <= 0) { this.reload(); if (this.cool <= 0) { sfx('empty'); this.cool = 0.3; } }
      else { this.fire(pl); this.semiLatch = true; }
    }
    this.updateSword(dt, pl);
    this.updateBolts(dt);
    this.animate(dt, pl);
  }

  fire(pl) {
    const g = this.gun, st = g.st;
    g.ammo--; this.cool = 1 / (st.rate * (pl.hasteT > 0 ? 1.25 : 1)); this.shotId = (this.shotId || 0) + 1;
    sfx(st.sfx, 0, 0.8);
    // 反動
    // 銃口が跳ね上がる。連射するほど積み重なって上へ流れるので、じゃじゃ馬な銃（散弾杖・雷槍銃・聖火砲）は、一発ずつ照準を戻す必要がある。
    // 握り・反動の制御・覗き込みで抑えられる
    this.kick = Math.min(2.6, this.kick + st.recoil * 0.45);
    pl.pitchKick += st.recoil * 0.03 * (1 - this.ads * 0.35);
    pl.yawKick += rand(-1, 1) * st.recoil * 0.011;
    if (st.recoil >= 2.4) { G.shake = Math.max(G.shake || 0, Math.min(0.5, st.recoil * 0.09)); if (S.settings.vibrate && navigator.vibrate) try { navigator.vibrate(st.recoil >= 3.6 ? 22 : 12); } catch (e) { } }
    this.flashT = 0.05; this.flash.material.color.setHex(st.color);
    const cam = G.camera;
    const origin = cam.position;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    // 銃口の位置（世界）：画面の右下から
    const mz = new THREE.Vector3(0.18 * (1 - this.ads), -0.16 * (1 - this.ads * 0.6), -0.7).applyQuaternion(cam.quaternion).add(origin);
    FX.flash(mz.x, mz.y, mz.z, st.color, 6, 0.05);
    const adsMul = has('g5') ? 1 + 0.2 * this.ads : 1;
    if (st.proj) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: st.color }));
      m.position.copy(mz); G.scene.add(m);
      this.bolts.push({ m, x: mz.x, y: mz.y, z: mz.z, vx: fwd.x * 42, vy: fwd.y * 42 + 0.5, vz: fwd.z * 42, life: 2.5, st, adsMul });
      return;
    }
    const spreadDeg = st.spread * (1 - this.ads * 0.7) * (pl.moving ? 1.4 : 1) * (pl.onGround ? 1 : 1.8);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    let anyHit = false;
    for (let p = 0; p < st.pellets; p++) {
      const sa = spreadDeg * Math.PI / 180;
      const r1 = Math.sqrt(Math.random()) * Math.tan(sa), a = Math.random() * Math.PI * 2;
      const dir = fwd.clone().addScaledVector(right, Math.cos(a) * r1).addScaledVector(up, Math.sin(a) * r1).normalize();
      const res = this.ray(origin, dir, st.range, st.pierce);
      const endT = res.wall;
      const end = origin.clone().addScaledVector(dir, endT);
      FX.tracer(mz.x, mz.y, mz.z, end.x, end.y, end.z, st.color, st.pierce ? 0.25 : 0.07);
      if (st.pierce) FX.lightning(mz.x, mz.y, mz.z, end.x, end.y, end.z, st.color);
      if (!res.hits.length) { FX.impact(end.x, end.y, end.z, 0xffe0b0, 4); continue; }
      for (const h of res.hits) {
        anyHit = true;
        let dmg = st.dmg * adsMul;
        if (st.pellets > 1) dmg *= clamp(1.25 - h.t / st.range, 0.35, 1);
        this.applyHit(h.e, dmg, h.head, h.point, st, dir);
        if (st.chain) this.chain(h.e, dmg * 0.5, st);
        if (!st.pierce) break;
      }
    }
    if (anyHit) emit('hitmark');
  }

  // 光線と敵の球。pierce なら壁までの全部、そうでなければ一番近い一体
  ray(o, d, range, pierce) {
    let wall = G.level.rayDist(o.x, o.z, d.x, d.z, range) / Math.max(0.05, Math.hypot(d.x, d.z));
    if (d.y < -0.001) wall = Math.min(wall, (o.y - 0.02) / -d.y);
    wall = Math.min(wall, range);
    const hits = [];
    for (const e of G.enemies) {
      if (!e.alive || e.state === 'spawn' && e.t < 0.3) continue;
      let best = null;
      for (const part of ['head', 'body']) {
        const s = e.sphere(part);
        const ox = s.x - o.x, oy = s.y - o.y, oz = s.z - o.z;
        const tca = ox * d.x + oy * d.y + oz * d.z; if (tca < 0) continue;
        const d2 = ox * ox + oy * oy + oz * oz - tca * tca; if (d2 > s.r * s.r) continue;
        const t = tca - Math.sqrt(s.r * s.r - d2);
        if (t > wall) continue;
        if (!best || t < best.t - 0.05 || (part === 'head' && Math.abs(t - best.t) < s.r)) best = { e, t, head: part === 'head' };
      }
      if (best) { best.point = o.clone().addScaledVector(d, best.t); hits.push(best); }
    }
    hits.sort((a, b) => a.t - b.t);
    return { wall: pierce || !hits.length ? wall : hits[0].t, hits: pierce ? hits : hits.slice(0, 1) };
  }

  applyHit(e, dmg, head, point, st, dir) {
    const crit = head;
    const d = dmg * (crit ? st.crit : 1);
    const o = { crit, head: !!head, shot: this.shotId, base: dmg, mult: st.crit, elem: st.elem, fromX: G.player.pos.x, fromZ: G.player.pos.z, kx: dir.x * 1.5, kz: dir.z * 1.5, weapon: st.id };
    const killed = e.damage(d, o);
    // 雷のルーン：1発につき1回、近くの敵へ雷が跳ねる
    if (st.elem === 'shock' && this.lastShock !== this.shotId && !killed) { this.lastShock = this.shotId; this.chain(e, dmg * 0.4, st); }
    // ボスが頭を守っているとき（o.guarded）は、はじかれた音と火花にして、胴を狙うよう気づかせる
    FX.impact(point.x, point.y, point.z, o.guarded ? 0xc8e8ff : crit ? 0xffff60 : e.T.eye, o.guarded ? 14 : crit ? 12 : 7);
    emit('dmgNum', point, o.dealt !== undefined ? o.dealt : d, crit && !o.guarded, e);
    sfx(o.guarded ? 'parry' : crit ? 'crit' : 'hit', 0, 0.7);
    if (killed) this.onKill(e, st);
  }

  onKill(e, st, sword) {
    const pl = G.player;
    if (st && st.lifesteal) pl.heal(st.lifesteal);
    if (bn('haste')) pl.hasteT = bn('haste') * 2;
    if (has('g4') && !sword) { const g = this.gun; g.ammo = Math.min(g.st.mag, g.ammo + 2); emit('weapon'); }
    if (st && st.burst) {
      FX.explosion(e.x, 1, e.z, 0xffd080, 2.5);
      for (const o of G.enemies) if (o !== e && o.alive && Math.hypot(o.x - e.x, o.z - e.z) < 3.5) o.damage(30, { fromX: e.x, fromZ: e.z });
    }
  }

  chain(from, dmg, st) {
    let src = from; const used = new Set([from]);
    for (let k = 0; k < 2; k++) {
      let best = null, bd = 9;
      for (const e of G.enemies) { if (!e.alive || used.has(e)) continue; const d = Math.hypot(e.x - src.x, e.z - src.z); if (d < bd) { bd = d; best = e; } }
      if (!best) break;
      used.add(best);
      const a = src.sphere('body'), b = best.sphere('body');
      FX.lightning(a.x, a.y, a.z, b.x, b.y, b.z, st.color);
      if (best.damage(dmg, { elem: st.elem, stun: 0.3 })) this.onKill(best, st);
      src = best;
    }
  }

  updateBolts(dt) {
    for (let k = this.bolts.length - 1; k >= 0; k--) {
      const b = this.bolts[k]; b.life -= dt;
      b.vy -= 3 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      b.m.position.set(b.x, b.y, b.z);
      FX.spawn(b.x, b.y, b.z, rand(-0.5, 0.5), rand(0, 1), rand(-0.5, 0.5), b.st.color, 0.5, 0.35);
      let hit = b.life <= 0 || b.y <= 0.1 || G.level.blocked(b.x, b.z);
      if (!hit) for (const e of G.enemies) { if (!e.alive) continue; const s = e.sphere('body'); if ((s.x - b.x) ** 2 + (s.y - b.y) ** 2 + (s.z - b.z) ** 2 < (s.r + 0.3) ** 2) { hit = true; break; } }
      if (hit) {
        const R = b.st.splash;
        FX.explosion(b.x, Math.max(0.3, b.y), b.z, b.st.color, R); sfx('explode', 0, 0.9); G.shake = Math.max(G.shake || 0, 0.25);
        let any = false;
        for (const e of G.enemies) {
          if (!e.alive) continue; const s = e.sphere('body'); const d = Math.hypot(s.x - b.x, s.y - b.y, s.z - b.z);
          if (d < R + s.r) { any = true; const dmg = b.st.dmg * b.adsMul * (1 - 0.5 * clamp((d - s.r) / R, 0, 1)); emit('dmgNum', new THREE.Vector3(s.x, s.y + 0.5, s.z), dmg, false, e);
            if (e.damage(dmg, { elem: b.st.elem || 'fire', kx: (s.x - b.x) * 2, kz: (s.z - b.z) * 2 })) this.onKill(e, b.st); }
        }
        if (any) emit('hitmark');
        G.scene.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); this.bolts.splice(k, 1);
      }
    }
  }

  // ---------- 剣 ----------
  swing(pl) {
    if (this.swordCD > 0 || this.swordT > 0) return;
    const fast = has('s4');
    this.swordDur = fast ? 0.3 : 0.4; this.swordT = this.swordDur; this.swordCD = this.swordDur + 0.12; this.swordHitDone = false;
    this.reloadPaused = this.reloading;
    sfx('swing');
  }
  updateSword(dt, pl) {
    if (this.swordT <= 0) { this.sword.visible = false; return; }
    this.swordT -= dt;
    const k = 1 - this.swordT / this.swordDur; // 0→1
    this.sword.visible = true;
    // 右上から左下へ振り下ろす
    const a = -1.2 + k * 2.6;
    this.sword.position.set(0.35 - k * 0.6, -0.15 + Math.sin(k * Math.PI) * 0.12, -0.45);
    this.sword.rotation.set(-0.6, 0.3, a);
    // 振っている最中は弾を弾く
    this.deflecting = has('s2') && k > 0.1 && k < 0.8;
    if (!this.swordHitDone && k > 0.3) {
      this.swordHitDone = true;
      const reach = has('s4') ? 3.6 : 2.9, fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw);
      let dmg = 55 * (has('s1') ? 1.3 : 1) * (1 + (S.level - 1) * 0.03) * profBonus().blade * (1 + bn('sword') * 0.3);
      if (has('s3') && pl.dashAge < 0.6) dmg *= 2;
      let hitAny = false;
      for (const e of G.enemies) {
        if (!e.alive) continue;
        const dx = e.x - pl.pos.x, dz = e.z - pl.pos.z, d = Math.hypot(dx, dz) - e.rad;
        if (d > reach) continue;
        if ((dx * fx + dz * fz) / (Math.hypot(dx, dz) || 1) < 0.35 && d > 0.6) continue;
        if (e.T.fly && e.y > 2.6 && !e.isBoss) continue;
        hitAny = true;
        const s = e.sphere('body');
        const killed = e.damage(dmg, { ignoreShield: true, melee: true, kx: fx * 6, kz: fz * 6, stun: 0.25, fromX: pl.pos.x, fromZ: pl.pos.z });
        FX.burst(s.x, s.y, s.z, 0xa0d8ff, 14, 6, 0.35, 0.3, { drag: 3 });
        emit('dmgNum', new THREE.Vector3(s.x, s.y + 0.4, s.z), dmg, false, e);
        if (killed) { this.onKill(e, this.gun.st, true); if (has('s5')) pl.skillCDs.forEach((c, i) => pl.skillCDs[i] = Math.max(0, c - 2)); }
      }
      if (hitAny) { sfx('slash'); G.shake = Math.max(G.shake || 0, 0.15); emit('hitmark'); pl.hitStop = 0.05; }
    }
  }

  // ---------- 手元の動き ----------
  animate(dt, pl) {
    const g = this.gun, m = g.model, t = G.realTime;
    this.kick += (0 - this.kick) * Math.min(1, dt * 12);
    const bobA = pl.moving && pl.onGround ? 1 : 0;
    const bx = Math.sin(pl.bobPhase) * 0.012 * bobA * (1 - this.ads * 0.8), by = Math.abs(Math.cos(pl.bobPhase)) * 0.01 * bobA * (1 - this.ads * 0.8);
    const breath = Math.sin(t * 1.6) * 0.003;
    const hip = [0.16, -0.19, -0.32], ads = [0, -g.model.userData.sightY, -0.26];
    let px = hip[0] + (ads[0] - hip[0]) * this.ads, py = hip[1] + (ads[1] - hip[1]) * this.ads, pz = hip[2] + (ads[2] - hip[2]) * this.ads;
    // 視点を回したときに少し遅れてついてくる
    this.swayX = (this.swayX || 0) * 0.85 + pl.lookVelX * 0.02; this.swayY = (this.swayY || 0) * 0.85 + pl.lookVelY * 0.02;
    px += bx - clamp(this.swayX, -0.04, 0.04) * (1 - this.ads * 0.7);
    py += by + breath + clamp(this.swayY, -0.03, 0.03) * (1 - this.ads * 0.7);
    pz += this.kick * 0.1;
    // 装填・持ち替え・剣の間は下げる
    let low = 0;
    if (this.reloading > 0) { const k = this.reloading / g.st.reload; low = Math.sin(Math.min(1, (1 - k)) * Math.PI) * 0.18; }
    if (this.swapT > 0) low = Math.max(low, this.swapT / 0.35 * 0.3);
    if (this.swordT > 0) low = Math.max(low, 0.25);
    m.position.set(px + low * 0.3, py - low, pz);
    m.rotation.set(this.kick * 0.3 + low * 1.2 + 0.04 * (1 - this.ads), low * 0.3 + 0.07 * (1 - this.ads), low * 0.4);
    if (m.userData.rune) { const r = m.userData.rune; const k = 0.7 + Math.sin(t * 4) * 0.3; r.material.color.setHex(g.st.color).multiplyScalar(this.reloading > 0 ? 0.3 : k); }
    // 銃口の光
    if (this.flashT > 0) {
      this.flashT -= dt; this.flash.visible = true;
      const mp = m.userData.muzzle.clone().applyEuler(m.rotation).add(m.position);
      this.flash.position.copy(mp); const s = 0.3 + Math.random() * 0.25; this.flash.scale.set(s, s, 1);
    } else this.flash.visible = false;
  }
}
