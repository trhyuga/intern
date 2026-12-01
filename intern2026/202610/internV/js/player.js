// ============================================================
//  主人公：一人称の視点、移動・跳躍・回避、体力、魔道具、照準の補助
// ============================================================
import { THREE, G, clamp, angDiff, emit, rand } from './core.js?v=18';
import { I, consume, pollKeys } from './input.js?v=18';
import { S, SKILLS, has } from './progress.js?v=18';
import { Arsenal } from './weapons.js?v=18';
import * as FX from './fx.js?v=18';
import { sfx } from './audio.js?v=18';
import { bn } from './boons.js?v=18';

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
    this.autoFiring = false; this.hasteT = 0;
    this.arsenal = new Arsenal(opts.loadout || S.loadout);
    this.dead = false;
    this.locked = false; // 演出中などで動けない
  }
  get feet() { return this.pos.y - EYE; }

  dispose() { this.arsenal.dispose(); }

  heal(n) { this.hp = Math.min(this.maxHp, this.hp + n); emit('hp'); }

  hurt(dmg, sx, sz) {
    if (this.dead || this.inv > 0 || G.mode !== 'play' || this.locked) return;
    if (G.debugGod) dmg = 0;
    let d = dmg * (1 - Math.min(0.5, bn('guard') * 0.07));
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

  useSkill(i) {
    const id = this.skills[i]; if (!id || this.skillCDs[i] > 0) return;
    const cdMul = (has('a1') ? 0.85 : 1) * Math.max(0.4, 1 - bn('cd') * 0.12), pow = has('a2') ? 1.4 : 1;
    this.skillCDs[i] = SKILLS[id].cd * cdMul;
    const p = this.pos;
    switch (id) {
      case 'heal': this.heal(this.maxHp * 0.4 * pow); sfx('heal'); FX.burst(p.x, 0.5, p.z, 0x80ffa0, 40, 3, 0.4, 1.0, { up: 2 }); break;
      case 'shield': this.shieldT = 5 * pow; sfx('skill_shield'); FX.ring(p.x, p.z, 1.6, 0x80d0ff, 1.0, 40, 1); break;
      case 'flash': {
        sfx('skill_flash'); emit('flash');
        const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
        for (const e of G.enemies) { if (!e.alive) continue; const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz); if (d < 26 && (dx * fx + dz * fz) / (d || 1) > 0.3 && G.level.los(p.x, p.z, e.x, e.z)) e.stun = Math.max(e.stun, e.isBoss ? 1.2 : 3); }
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
    const back = this.kickApplied * Math.min(1, dt * 5); this.pitch -= back; this.kickApplied -= back;
    const ky = this.yawKick * Math.min(1, dt * 18); this.yaw += ky; this.yawKick -= ky;

    // 移動
    if (!pollKeys() && !this.locked) { /* タッチのスティックの値をそのまま使う */ }
    let mx = this.locked ? 0 : I.mx, my = this.locked ? 0 : I.my;
    const mag = Math.min(1, Math.hypot(mx, my));
    this.moving = mag > 0.1;
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    const speed = (mag > 0.92 ? 7.2 : 6.0) * (1 - this.arsenal.ads * 0.35) * (1 + bn('spd') * 0.06);
    let wx = (fx * my + rx * mx) * speed, wz = (fz * my + rz * mx) * speed;
    this.dashCD -= dt; this.dashAge += dt; this.inv -= dt; if (this.hasteT > 0) this.hasteT -= dt;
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
        this.dashT = 0.2; this.dashCD = 0.75 * (1 - bn('dash') * 0.18); this.inv = 0.35; this.dashAge = 0;
        if (this.onGround) { this.vel.y = 4.6; this.onGround = false; }
        sfx('dash');
      } else if (this.onGround) { this.vel.y = 7.2; this.onGround = false; sfx('jump'); }
    }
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
    if (st.autoFire && bestA <= 0.0) this.autoFiring = true;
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
    const fov = G.baseFov / this.zoom;
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }
}
