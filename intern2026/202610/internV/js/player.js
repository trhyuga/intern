// ============================================================
//  主人公：一人称の視点、移動・跳躍・回避、体力、魔道具、照準の補助
// ============================================================
import { THREE, G, clamp, angDiff, emit, rand } from './core.js?v=36';
import { I, consume, pollKeys } from './input.js?v=36';
import { S, SKILLS, has } from './progress.js?v=36';
import { Arsenal } from './weapons.js?v=36';
import * as FX from './fx.js?v=36';
import { sfx } from './audio.js?v=36';
import { bn, vow } from './boons.js?v=36';
import { clearShots } from './enemies.js?v=36';

const EYE = 1.6, GRAV = 20, RAD = 0.42;

export class Player {
  constructor(start, opts = {}) {
    this.pos = new THREE.Vector3(start.x, EYE, start.z);
    this.vel = new THREE.Vector3();
    this.yaw = start.yaw; this.pitch = 0;
    this.pitchKick = 0; this.yawKick = 0; this.kickApplied = 0;
    this.maxHp = 100 + (S.level - 1) * 4 + (has('a3') ? 30 : 0) + bn('hp') * 20;
    this.hp = this.maxHp;
    this.onGround = true; this.moving = false; this.bobPhase = 0; this.stepT = 0;
    this.dashT = 0; this.dashCD = 0; this.dashAge = 9; this.inv = 0;
    this.zoom = 1; this.lookVelX = 0; this.lookVelY = 0;
    this.skills = S.skillLoadout.filter(Boolean);
    this.skillCDs = this.skills.map(() => 0);
    this.shieldT = 0; this.hurtT = 0; this.lastHurt = 9; this.revived = false; this.hitStop = 0;
    this.autoFiring = false; this.hasteT = 0; this.fovKick = 0; this.galeT = 0;
    this.arsenal = new Arsenal(opts.loadout || S.loadout);
    this.dead = false;
    this.locked = false; // 演出中などで動けない
  }
  get feet() { return this.pos.y - EYE; }

  dispose() { this.arsenal.dispose(); clearUltFx(); }

  heal(n) { this.hp = Math.min(this.maxHp, this.hp + n); emit('hp'); }

  hurt(dmg, sx, sz) {
    if (this.dead || this.inv > 0 || G.mode !== 'play' || this.locked) return;
    if (G.debugGod) dmg = 0;
    let d = dmg * (1 - Math.min(0.5, bn('guard') * 0.07)) * (vow('frail') ? 1.4 : 1);
    if (this.shieldT > 0) { d *= 0.3; sfx('shieldhit'); }
    this.hp -= d; this.hurtT = 0.4; this.lastHurt = 0;
    this.inv = 0.25;
    G.shake = Math.max(G.shake || 0, Math.min(0.6, d / 25));
    sfx('hurt', 0, 0.8);
    if (S.settings.vibrate && navigator.vibrate) try { navigator.vibrate(30); } catch (e) { }
    const ang = Math.atan2(sx - this.pos.x, sz - this.pos.z);
    emit('hurt', angDiff(Math.atan2(-Math.sin(this.yaw), -Math.cos(this.yaw)), ang), d);
    emit('hp');
    if (this.hp <= 0) {
      if ((has('a5') || bn('rev')) && !this.revived) {
        this.revived = true; this.hp = this.maxHp * 0.5; this.inv = 2;
        sfx('heal'); FX.burst(this.pos.x, 1, this.pos.z, 0xffe080, 50, 6, 0.6, 1);
        emit('toast', '聖印の加護が、あなたを立ち上がらせた'); emit('hp');
        return;
      }
      this.hp = 0; this.dead = true; emit('dead');
    }
  }

  // 結界のドーム（守りの魔道具や、聖女の結界）。ダメージを減らし、弾を弾く
  castDome(dur, color) { this.shieldT = Math.max(this.shieldT, dur); FX.dome(this, 1.7, color, dur); }

  // 敵の弾を弾けたら true
  deflect(s) {
    const dx = s.x - this.pos.x, dz = s.z - this.pos.z, d = Math.hypot(dx, dz);
    if (this.shieldT > 0 && d < 1.6) { FX.burst(s.x, s.y, s.z, 0x80d0ff, 10, 4, 0.3, 0.3); sfx('shieldhit', 0, 0.6); return true; }
    if (this.arsenal.deflecting && d < 3.2) {
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
      if ((dx * fx + dz * fz) / (d || 1) > 0.2) { FX.burst(s.x, s.y, s.z, 0xffffff, 14, 6, 0.3, 0.3); sfx('parry'); emit('toast', '弾き返した！'); return true; }
    }
    return false;
  }

  // 必殺「ルーンブレイド」：ゲージが満ちたら放てる。前方の敵をまとめて斬り、弾を消し、少しのあいだ無敵
  useUlt() {
    const run = G.run; if (!run || this.dead || this.locked || G.mode !== 'play') return;
    if (run.mode === 'drill' || (run.mode === 'main' && run.chapter === 0)) return; // 序章・訓練場では使えない
    if ((run.rune || 0) < 100) { sfx('ng'); emit('toast', 'ルーンゲージが足りない（敵を倒すと貯まる）'); return; }
    run.rune = 0; emit('rune');
    this.inv = Math.max(this.inv, 1.1);
    const p = this.pos, fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const dmg = 170 + S.level * 8;
    let hit = 0; this.ulting = true; // 必殺の撃破ではゲージ・回復・待ち時間短縮を与えない（連発の防止）
    try {
    for (const e of G.enemies) {
      if (!e.alive || e.isTarget || e.state === 'spawn') continue;
      const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) - e.rad;
      if (d > 24 || (dx * fx + dz * fz) / (Math.hypot(dx, dz) || 1) < 0.72 || !G.level.los(p.x, p.z, e.x, e.z)) continue;
      hit++;
      const s = e.sphere('body'), dd = e.isBoss ? dmg * 1.6 + e.maxHp * 0.03 : dmg;
      FX.impact(s.x, s.y, s.z, 0x80e8ff, 16); emit('dmgNum', new THREE.Vector3(s.x, s.y + 0.4, s.z), dd, true, e);
      if (e.damage(dd, { crit: true, ignoreShield: true, stun: 1.4, kx: fx * 6, kz: fz * 6, fromX: p.x, fromZ: p.z })) this.arsenal.onKill(e, null);
    }
    } finally { this.ulting = false; }
    clearShots();
    this.heal(this.maxHp * 0.1);
    G.shake = 0.9; this.hitStop = 0.12; this.fovKick = 16; emit('cutin', 'ルーンブレイド', 'RUNEBLADE');
    sfx('runeblade'); sfx('boom_low', 0, 0.8); sfx('slash', 0, 1);
    FX.flash(p.x + fx * 3, 1.6, p.z + fz * 3, 0x90e8ff, 30, 0.25);
    spawnUltSlash(this, 0, -0.55); spawnUltSlash(this, 0.14, 0.5); spawnUltSlash(this, 0.28, -0.05, 1.25);
    for (let i = 0; i < 12; i++) FX.burst(p.x + fx * (2 + i * 1.9), 1.2 + Math.sin(i) * 0.4, p.z + fz * (2 + i * 1.9), 0x9ae8ff, 10, 5, 0.3, 0.6);
    emit('toast', hit ? `ルーンブレイド！ ${hit}体を斬り伏せた` : 'ルーンブレイド！');
    this.arsenal.swordCD = 0; this.arsenal.swing(this);
  }

  useSkill(i) {
    const id = this.skills[i]; if (!id || this.skillCDs[i] > 0) return;
    const cdMul = (has('a1') ? 0.85 : 1) * Math.max(0.4, 1 - bn('cd') * 0.12), pow = has('a2') ? 1.4 : 1;
    this.skillCDs[i] = SKILLS[id].cd * cdMul;
    const p = this.pos;
    switch (id) {
      case 'heal': this.heal(this.maxHp * 0.4 * pow); sfx('heal'); FX.burst(p.x, 0.5, p.z, 0x80ffa0, 40, 3, 0.4, 1.0, { up: 2 }); FX.pillar(p.x, p.z, 0x80ffa0, 6, 1.2, 1.4, 0.14); emit('healfx'); break;
      case 'shield': this.shieldT = 5 * pow; sfx('skill_shield'); this.castDome(5 * pow, 0x80d0ff); break;
      case 'flash': {
        sfx('skill_flash'); emit('flash');
        const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
        for (const e of G.enemies) { if (!e.alive) continue; const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz); if (d < 26 && (dx * fx + dz * fz) / (d || 1) > 0.3 && G.level.los(p.x, p.z, e.x, e.z)) e.stun = Math.max(e.stun, e.isBoss ? 1.2 : 3); }
        break;
      }
      case 'gale': {
        this.galeT = 7; this.hasteT = Math.max(this.hasteT, 7);
        const g = this.arsenal.gun; g.ammo = g.st.mag; this.arsenal.reloading = 0; emit('weapon');
        sfx('skill_flash'); FX.ring(p.x, p.z, 2.2, 0xa0ffe0, 0.8, 40, 0.3); FX.burst(p.x, 0.6, p.z, 0xa0ffe0, 36, 5, 0.3, 0.8, { up: 1 });
        break;
      }
      case 'meteor': {
        // 近くの敵の足もとに魔法陣が出て、すこし遅れて星が降る。敵がいなければ、前方に3つ
        const dmg = 140 + S.level * 6, run0 = G.run;
        let spots = G.enemies.filter(e => e.alive && !e.isTarget && e.state !== 'spawn' && Math.hypot(e.x - p.x, e.z - p.z) < 32).sort((a, b) => (b.isBoss ? 1 : 0) - (a.isBoss ? 1 : 0) || Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, 4).map(e => ({ x: e.x, z: e.z }));
        if (!spots.length) { const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw); spots = [8, 13, 18].map((d, k) => ({ x: p.x + fx * d + (k - 1) * 2.5 * fz, z: p.z + fz * d - (k - 1) * 2.5 * fx })); }
        sfx('skill_time', 0, 0.7);
        spots.forEach((s, k) => {
          FX.ring(s.x, s.z, 4.2, 0xff8040, 0.9, 52); FX.ring(s.x, s.z, 2.2, 0xffd080, 0.9, 30);
          setTimeout(() => {
            if (!G.run || G.run !== run0 || G.mode !== 'play') return;
            FX.explosion(s.x, 1, s.z, 0xff9a40, 4.2); FX.flash(s.x, 3, s.z, 0xffb060, 20, 0.2); G.shake = Math.max(G.shake || 0, 0.45); sfx('explode', 0, 0.8);
            for (const e of G.enemies) { if (!e.alive || e.isTarget) continue; if (Math.hypot(e.x - s.x, e.z - s.z) < 4.2 + e.rad) { const q = e.sphere('body'); emit('dmgNum', new THREE.Vector3(q.x, q.y + 0.4, q.z), dmg, false, e); if (e.damage(dmg, { ignoreShield: true, stun: 0.5, fromX: s.x, fromZ: s.z })) this.arsenal.onKill(e, null); } }
          }, 900 + k * 180);
        });
        break;
      }
      case 'spring': {
        if (G.run) { G.run.rune = Math.min(100, (G.run.rune || 0) + 60); emit('rune'); }
        this.heal(this.maxHp * 0.15); sfx('levelup'); FX.pillar(p.x, p.z, 0x80d8ff, 6, 1.2, 1.4, 0.14); FX.ring(p.x, p.z, 2.4, 0x80d8ff, 0.8, 40);
        break;
      }
      case 'freeze': {
        sfx('skill_time', 0, 0.9); FX.ring(p.x, p.z, 6, 0x90d8ff, 0.9, 60); FX.ring(p.x, p.z, 12, 0xc0f0ff, 1.1, 80); emit('flash');
        for (const e of G.enemies) { if (!e.alive || e.isTarget || Math.hypot(e.x - p.x, e.z - p.z) > 16) continue; e.slow = Math.max(e.slow, 6); e.stun = Math.max(e.stun, e.isBoss ? 0.8 : 1.8); const q = e.sphere('body'); FX.burst(q.x, q.y, q.z, 0xc0f0ff, 16, 3, 0.3, 0.8); }
        break;
      }
      case 'time': G.enemyTimeT = 6; sfx('skill_time'); emit('timeslow', true); break;
      case 'thunder': {
        sfx('thunder'); G.shake = 0.5;
        for (const e of G.enemies) {
          if (!e.alive || Math.hypot(e.x - p.x, e.z - p.z) > 17) continue;
          const s = e.sphere('body'); FX.lightning(s.x, 18, s.z, s.x, s.y, s.z, 0xd0c0ff);
          emit('dmgNum', new THREE.Vector3(s.x, s.y + 0.5, s.z), 90, false, e);
          if (e.damage(90, { stun: 0.6, ignoreShield: true })) this.arsenal.onKill(e, null);
        }
        FX.flash(p.x, 6, p.z, 0xc0b0ff, 40, 0.3);
        break;
      }
    }
    emit('skills');
  }

  update(dt) {
    const L = G.level;
    // 視点
    if (!this.locked) {
      this.yaw += I.lookX; this.pitch = clamp(this.pitch + I.lookY, -1.35, 1.35);
      this.lookVelX = I.lookX / Math.max(dt, 0.001) * 0.01; this.lookVelY = I.lookY / Math.max(dt, 0.001) * 0.01;
    }
    I.lookX = 0; I.lookY = 0;

    // 照準の補助（タッチのとき）
    this.autoFiring = false;
    if (!this.locked) this.aimHelp(dt);

    // 反動は加えたぶんだけ、ゆっくり戻す
    const kp = this.pitchKick * Math.min(1, dt * 18); this.pitch = clamp(this.pitch + kp, -1.35, 1.35); this.pitchKick -= kp; this.kickApplied += kp;
    const back = this.kickApplied * Math.min(1, dt * 3.4); this.pitch -= back; this.kickApplied -= back;
    const ky = this.yawKick * Math.min(1, dt * 18); this.yaw += ky; this.yawKick -= ky;

    // 移動
    if (!pollKeys() && !this.locked) { /* タッチのスティックの値をそのまま使う */ }
    let mx = this.locked ? 0 : I.mx, my = this.locked ? 0 : I.my;
    const mag = Math.min(1, Math.hypot(mx, my));
    this.moving = mag > 0.1;
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    const speed = (mag > 0.92 ? 7.2 : 6.0) * (1 - this.arsenal.ads * 0.35) * (1 + bn('spd') * 0.06) * (this.galeT > 0 ? 1.35 : 1);
    let wx = (fx * my + rx * mx) * speed, wz = (fz * my + rz * mx) * speed;
    this.dashCD -= dt; this.dashAge += dt; this.inv -= dt; if (this.hasteT > 0) this.hasteT -= dt; if (this.galeT > 0) this.galeT -= dt;
    if (this.dashT > 0) {
      this.dashT -= dt; wx = this.dashVX; wz = this.dashVZ;
      if (Math.random() < 0.7) FX.spawn(this.pos.x + rand(-0.5, 0.5), this.feet + 0.3, this.pos.z + rand(-0.5, 0.5), 0, 0.5, 0, 0x9ad0ff, 0.3, 0.3);
    }
    const acc = this.onGround ? 14 : 4;
    this.vel.x += (wx - this.vel.x) * Math.min(1, dt * acc);
    this.vel.z += (wz - this.vel.z) * Math.min(1, dt * acc);

    if (consume('jump') && !this.locked) {
      if (this.moving && this.dashCD <= 0) {
        // 回避：進む向きへ素早く跳ぶ（無敵の時間あり）
        const l = Math.hypot(mx, my) || 1;
        this.dashVX = (fx * my + rx * mx) / l * 16; this.dashVZ = (fz * my + rz * mx) / l * 16;
        this.dashT = 0.2; this.fovKick = 8; this.dashCD = Math.max(0.5, 0.75 * (1 - bn('dash') * 0.18)); this.inv = 0.35; this.dashAge = 0;
        if (this.onGround) { this.vel.y = 4.6; this.onGround = false; }
        sfx('dash');
      } else if (this.onGround) { this.vel.y = 7.2; this.onGround = false; sfx('jump'); }
    }
    if (consume('ult')) this.useUlt();
    updateUltFx(dt);
    if (consume('skill1')) this.useSkill(0);
    if (consume('skill2')) this.useSkill(1);

    this.vel.y -= GRAV * dt;
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; this.pos.y += this.vel.y * dt;
    if (this.pos.y <= EYE) { if (!this.onGround && this.vel.y < -6) sfx('step', 0, 0.8); this.pos.y = EYE; this.vel.y = 0; this.onGround = true; }
    L.collide(this.pos, RAD);

    // 足音と揺れ
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (this.onGround && hs > 1) { this.bobPhase += dt * hs * 1.5; this.stepT -= dt * hs / 2.6; if (this.stepT <= 0) { this.stepT = 1; sfx('step', 0, 0.35); } }

    // 時間
    for (let i = 0; i < this.skillCDs.length; i++) this.skillCDs[i] = Math.max(0, this.skillCDs[i] - dt);
    if (this.shieldT > 0) { this.shieldT -= dt; if (Math.random() < dt * 20) { const a = rand(0, 6.28); FX.spawn(this.pos.x + Math.cos(a) * 1.3, this.feet + rand(0.2, 2), this.pos.z + Math.sin(a) * 1.3, 0, 0.3, 0, 0x80d0ff, 0.2, 0.5); } }
    this.lastHurt += dt; this.hurtT = Math.max(0, this.hurtT - dt);
    // ゆっくりした回復（体力の30%まで）
    if (this.lastHurt > 6 && this.hp < this.maxHp * 0.3) { this.hp = Math.min(this.maxHp * 0.3, this.hp + dt * 3); emit('hp'); }

    this.arsenal.update(dt, this);
    this.updateCamera(dt);
  }

  aimHelp(dt) {
    const st = S.settings; if (!G.isTouch && !G.debugAim) return;
    const cam = G.camera;
    let best = null, bestA = 0.14;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    for (const e of G.enemies) {
      if (!e.alive || e.state === 'spawn') continue;
      for (const part of ['head', 'body']) {
        const s = e.sphere(part);
        const dx = s.x - cam.position.x, dy = s.y - cam.position.y, dz = s.z - cam.position.z, d = Math.hypot(dx, dy, dz);
        if (d > 45) continue;
        const cos = (dx * fwd.x + dy * fwd.y + dz * fwd.z) / d;
        const ang = Math.acos(clamp(cos, -1, 1)) - Math.atan(s.r / d);
        if (ang < bestA && e.canSee) { bestA = ang; best = { e, s, d, dx, dy, dz }; }
      }
    }
    if (!best) return;
    // 自動で撃つ
    if (G.noAssist) return; // 訓練場では補助なし（腕だけで狙う）
    if (st.autoFire && bestA <= Math.max(0, this.kickApplied) * 0.8) this.autoFiring = true; // 反動で上へ流れたぶんだけ、ゆとりを持たせる
    // 吸い付く（指を動かしているときや撃っているときに、ほんの少し）
    if (st.aimAssist > 0 && (this.moving || I.fire || this.autoFiring || Math.abs(this.lookVelX) > 0.01)) {
      const ty = Math.atan2(-best.dx, -best.dz);
      const tp = Math.atan2(best.dy, Math.hypot(best.dx, best.dz));
      const k = Math.min(1, dt * 3.2 * st.aimAssist) * (this.arsenal.ads > 0.5 ? 1.4 : 1);
      this.yaw += angDiff(this.yaw, ty) * k * 0.5;
      this.pitch += (tp - this.pitch) * k * 0.35;
    }
  }

  updateCamera(dt) {
    const cam = G.camera;
    const bob = this.onGround && this.moving ? Math.sin(this.bobPhase * 2) * 0.035 * (1 - this.arsenal.ads * 0.8) : 0;
    let sx = 0, sy = 0;
    if (G.shake > 0) { G.shake = Math.max(0, G.shake - dt * 2.2); sx = rand(-1, 1) * G.shake * 0.08; sy = rand(-1, 1) * G.shake * 0.08; }
    cam.position.set(this.pos.x + sx, this.pos.y + bob + sy, this.pos.z);
    cam.rotation.order = 'YXZ';
    cam.rotation.set(this.pitch, this.yaw, (this.dashT > 0 ? Math.sin(this.dashT * 15) * 0.02 : 0) + (this.moving ? Math.sin(this.bobPhase) * 0.004 : 0));
    this.fovKick *= Math.max(0, 1 - dt * 5);
    const fov = G.baseFov / this.zoom + this.fovKick;
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }
}


// ---------- 必殺の斬撃の見た目（三日月形の光が前へ広がる） ----------
const ultFx = [];
let slashGeo = null;
function spawnUltSlash(pl, delay, tilt, big = 1) {
  if (!slashGeo) { slashGeo = new THREE.RingGeometry(0.82, 1, 48, 1, 0.5, 2.1); slashGeo.userData.shared = true; }
  const m = new THREE.Mesh(slashGeo, new THREE.MeshBasicMaterial({ color: 0xa8f0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  const g = new THREE.Group(); g.add(m); m.rotation.z = tilt - 0.35; g.visible = false;
  G.scene.add(g);
  ultFx.push({ g, m, t: -delay, x: pl.pos.x, z: pl.pos.z, yaw: pl.yaw, big });
}
function updateUltFx(dt) {
  for (let k = ultFx.length - 1; k >= 0; k--) {
    const f = ultFx[k]; f.t += dt;
    if (f.t < 0) continue;
    const u = f.t / 0.5;
    if (u >= 1) { G.scene.remove(f.g); f.m.material.dispose(); ultFx.splice(k, 1); continue; }
    f.g.visible = true;
    const e = 1 - (1 - u) * (1 - u);
    const s = (1.5 + e * 9) * f.big, fwd = 1.5 + e * 11;
    f.g.position.set(f.x - Math.sin(f.yaw) * fwd, 1.4, f.z - Math.cos(f.yaw) * fwd);
    f.g.rotation.y = f.yaw + Math.PI;
    f.g.scale.set(s * 1.6, s, 1);
    f.m.material.opacity = (u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85) * 0.95;
  }
}
function clearUltFx() { ultFx.forEach(f => { G.scene.remove(f.g); f.m.material.dispose(); }); ultFx.length = 0; }
