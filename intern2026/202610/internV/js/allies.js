// ============================================================
//  仲間（戦いの場での動き）
//  ・剣士：近くの敵へ突っ込んで斬る。魔物の目を引きつける（銃は使わない）
//  ・狙撃手：プレイヤーの後ろの離れた場所から、数秒に一度だけ頭を撃ち抜く
//  ・聖女：プレイヤーのそばで祈り、傷を癒す。自分では戦えず、魔物に狙われやすい
//  魔物は、プレイヤーと仲間のうち、近くて目を引く相手を狙う（focus）。仲間は倒れても、その出撃から退くだけ
// ============================================================
import { THREE, G, rand, pick, emit } from './core.js?v=36';
import * as FX from './fx.js?v=36';
import { sfx } from './audio.js?v=36';
import { ALLIES, guild, metList, rankIndex, bondTier, addBond, STAY_ROOMS, LINES } from './guild.js?v=36';
import { S, save } from './progress.js?v=36';
import { roundBox, addRim } from './shapes.js?v=36';
import { allyJokes } from './story.js?v=36';

// ---------- 見た目（箱と円柱で組んだ人の形） ----------
function buildModel(id) {
  const D = ALLIES[id];
  const g = new THREE.Group();
  // 味方は縁を淡い水色に光らせて、魔物と見分けやすくする
  const mat = c => addRim(new THREE.MeshLambertMaterial({ color: c }), 0x9fe8ff, 0.5);
  const skin = mat(0xe8c8a8), cloth = mat(new THREE.Color(D.color).getHex()), dark = mat(0x2a2420), steel = mat(0xb8c0cc);
  const legs = [];
  for (const s of [-1, 1]) { const l = new THREE.Group(); l.position.set(s * 0.13, 0.8, 0); const lm = new THREE.Mesh(roundBox(0.18, 0.8, 0.2), dark); lm.position.y = -0.4; l.add(lm); g.add(l); legs.push(l); }
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.75, 10), cloth); body.position.y = 1.2; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), skin); head.position.y = 1.75; g.add(head);
  const arm = new THREE.Group(); arm.position.set(0.32, 1.45, 0); g.add(arm);
  const armM = new THREE.Mesh(roundBox(0.13, 0.6, 0.13), cloth); armM.position.y = -0.28; arm.add(armM);
  const armL = new THREE.Mesh(roundBox(0.13, 0.6, 0.13), cloth); armL.position.set(-0.32, 1.17, 0); g.add(armL);
  if (id === 'garde') {
    // 赤い外套と大きな剣、短い髪
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x5a3018)); hair.position.y = 1.78; g.add(hair);
    const pauld = new THREE.Mesh(roundBox(0.7, 0.14, 0.34), steel); pauld.position.y = 1.55; g.add(pauld);
    const blade = new THREE.Mesh(roundBox(0.09, 1.3, 0.03), steel); blade.position.set(0, -1.05, 0.05); arm.add(blade);
    const guard = new THREE.Mesh(roundBox(0.34, 0.06, 0.08), mat(0xd0a050)); guard.position.set(0, -0.42, 0.05); arm.add(guard);
  } else if (id === 'rine') {
    // 緑の頭巾と長い銃
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.45, 10), cloth); hood.position.y = 1.9; g.add(hood);
    const rifle = new THREE.Mesh(roundBox(0.07, 0.07, 1.4), dark); rifle.position.set(-0.1, -0.5, 0.45); arm.add(rifle);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.3, 8), steel); scope.rotation.x = Math.PI / 2; scope.position.set(-0.1, -0.42, 0.4); arm.add(scope);
  } else {
    // 白い衣と金の髪、光る杖
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), mat(0xf0d070)); hair.position.set(0, 1.76, -0.04); g.add(hair);
    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.0, 12, 1, true), cloth); robe.position.y = 0.55; g.add(robe);
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.6, 6), mat(0xd0a050)); staff.position.set(0, -0.3, 0.1); arm.add(staff);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xa0ffc0 })); orb.position.set(0, 0.52, 0.1); arm.add(orb);
  }
  if (id === 'milia') { const halo = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 28), new THREE.MeshBasicMaterial({ color: 0xffe9a0 })); halo.position.y = 2.12; halo.rotation.x = Math.PI / 2; g.add(halo); }
  const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 1.0), new THREE.MeshLambertMaterial({ color: new THREE.Color(D.color).multiplyScalar(0.7), side: THREE.DoubleSide })); cape.position.set(0, 1.05, -0.24); g.add(cape);
  // 足もとの光の輪（味方の印）
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.55, 24), new THREE.MeshBasicMaterial({ color: 0x80e0ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; g.add(ring);
  g.traverse(o => { if (o.isMesh) o.castShadow = !!G.shadows; });
  return { root: g, legs, arm };
}

// ---------- 仲間 ----------
export class Ally {
  // stay：'room'（この部屋だけ）／'run'（出撃のあいだずっと）
  constructor(id, x, z, stay) {
    const D = ALLIES[id];
    this.id = id; this.D = D; this.role = D.role; this.stay = stay;
    this.tier = bondTier(id); this.roomsLeft = stay === 'run' ? 99 : STAY_ROOMS[this.tier];   // 絆が深いほど、長く一緒にいる
    this.sayT = rand(8, 16); this.lowT = 0; this.healT = 0; this.barT = 8; this.castT = 0;
    this.maxHp = this.hp = Math.round(D.hp * (1 + (S.level - 1) * 0.04));
    this.pos = { x, y: 1.6, z }; this.feet = 0; this.yaw = 0;
    this.alive = true; this.gone = false; this.t = 0; this.cd = rand(1, 2); this.walk = 0; this.flash = 0; this.leaveT = 0;
    this.M = buildModel(id); G.scene.add(this.M.root);
    this.M.root.position.set(x, 0, z);
    FX.ring(x, z, 1.2, 0x80e0ff, 0.6, 30); FX.burst(x, 1, z, 0xffffff, 20, 5, 0.4, 0.6);
  }
  say(text) { if (text) emit('allySay', this.D.name, this.D.color, text); }
  hurt(d, sx, sz) {
    if (!this.alive || G.mode !== 'play') return;
    if (G.debugGod) d *= 0.2;
    this.hp -= d; this.flash = 0.12;
    if (this.hp <= 0) this.fall();
    emit('allies');
  }
  // プレイヤーのそばへ呼び戻す（遠いときだけ）
  recall() {
    if (!this.alive) return;
    const pl = G.player; if (Math.hypot(pl.pos.x - this.pos.x, pl.pos.z - this.pos.z) < 9) return;
    for (const a of [Math.PI, Math.PI * 0.6, -Math.PI * 0.6, 0]) {
      const tx = pl.pos.x + Math.sin(pl.yaw + a) * 2.5, tz = pl.pos.z + Math.cos(pl.yaw + a) * 2.5;
      if (!G.level.blocked(tx, tz)) { this.pos.x = tx; this.pos.z = tz; FX.ring(tx, tz, 1.0, 0x80e0ff, 0.5, 20); return; }
    }
  }
  heal(n) { if (this.alive) { this.hp = Math.min(this.maxHp, this.hp + n); emit('allies'); } }
  fall() {
    this.alive = false; this.hp = 0;
    emit('toast', `${this.D.name}：${this.D.down}`);
    sfx('hurt', 0, 0.6);
    FX.burst(this.pos.x, 1, this.pos.z, 0xffffff, 24, 4, 0.4, 0.8);
    this.leaveT = 1.0;
  }
  // 去る（部屋を片付けたとき）
  leave() { if (!this.alive) return; this.alive = false; this.leaving = true; this.leaveT = 1.0; FX.ring(this.pos.x, this.pos.z, 1.2, 0x80e0ff, 0.6, 30); }

  update(dt) {
    const M = this.M, pl = G.player, L = G.level;
    if (!this.alive) {
      // 倒れた・去るときは、光になって消える
      this.leaveT -= dt;
      M.root.position.y = this.leaving ? 0 : -0.3 * (1 - this.leaveT);
      M.root.rotation.z = this.leaving ? 0 : Math.min(1.4, (1 - this.leaveT) * 3);
      M.root.scale.setScalar(Math.max(0.01, this.leaveT));
      if (Math.random() < 0.5) FX.spawn(this.pos.x + rand(-0.4, 0.4), rand(0.2, 1.8), this.pos.z + rand(-0.4, 0.4), 0, 2, 0, 0xc0f0ff, 0.3, 0.6);
      if (this.leaveT <= 0) { this.gone = true; G.scene.remove(M.root); }
      return;
    }
    this.t += dt; this.cd -= dt; this.sayT -= dt; this.lowT -= dt; this.barT -= dt; if (this.castT > 0) this.castT -= dt;
    if (this.flash > 0) this.flash -= dt;
    // 戦いの最中のひとこと（絆が深いほど、よく話す）／プレイヤーが危ないとき
    if (this.tier >= 1 && G.enemies.some(e => e.alive && !e.isTarget)) {
      if (this.lowT <= 0 && pl.hp < pl.maxHp * 0.35) { this.lowT = 24; this.say(pick(LINES[this.id].low)); }
      else if (this.sayT <= 0) { this.sayT = rand(26, 44) - this.tier * 4; const L = LINES[this.id].idle[this.tier].concat(allyJokes(this.id, S.clears)); if (L.length) this.say(pick(L)); }
    }
    const dpl = Math.hypot(pl.pos.x - this.pos.x, pl.pos.z - this.pos.z);
    // 離れすぎたら、プレイヤーの後ろへ駆けつける
    if (dpl > 34) { const bx = pl.pos.x + Math.sin(pl.yaw) * 3, bz = pl.pos.z + Math.cos(pl.yaw) * 3; if (!L.blocked(bx, bz)) { this.pos.x = bx; this.pos.z = bz; } }
    let mv = 0;
    if (this.role === 'blade') mv = this.blade(dt, dpl);
    else if (this.role === 'sniper') mv = this.sniper(dt, dpl);
    else mv = this.saint(dt, dpl);
    L.collide(this.pos, 0.4);
    // 見た目
    this.walk += dt * mv * 2.2;
    M.legs[0].rotation.x = Math.sin(this.walk) * 0.6 * Math.min(1, mv); M.legs[1].rotation.x = -Math.sin(this.walk) * 0.6 * Math.min(1, mv);
    M.root.position.set(this.pos.x, 0, this.pos.z);
    M.root.rotation.y = this.yaw;
    M.root.visible = this.flash > 0 ? (Math.floor(this.t * 40) % 2 === 0) : true;
  }
  // 目標へ歩く（見えていればまっすぐ、見えなければ道案内に沿ってプレイヤーの方へ）
  stepTo(tx, tz, speed, dt, stop = 0.5) {
    const L = G.level;
    let gx = tx, gz = tz;
    if (!L.los(this.pos.x, this.pos.z, tx, tz)) { const f = L.flowTarget(this.pos.x, this.pos.z); if (f) { gx = f.x; gz = f.z; } }
    const dx = gx - this.pos.x, dz = gz - this.pos.z, d = Math.hypot(dx, dz);
    if (d < stop) return 0;
    const s = Math.min(d, speed * dt);
    this.pos.x += dx / d * s; this.pos.z += dz / d * s;
    this.yaw = Math.atan2(dx, dz);
    return speed / 4;
  }
  nearestEnemy(max, needSight) {
    let best = null, bd = max;
    for (const e of G.enemies) {
      if (!e.alive || e.isTarget || e.state === 'spawn') continue;
      const d = Math.hypot(e.x - this.pos.x, e.z - this.pos.z);
      if (d < bd && (!needSight || G.level.los(this.pos.x, this.pos.z, e.x, e.z))) { bd = d; best = e; }
    }
    return best;
  }

  // 剣士：近くの敵へ突っ込んで斬る
  blade(dt, dpl) {
    const pl = G.player, e = dpl < 22 ? this.nearestEnemy(18, false) : null;
    if (e) {
      const d = Math.hypot(e.x - this.pos.x, e.z - this.pos.z);
      this.yaw = Math.atan2(e.x - this.pos.x, e.z - this.pos.z);
      const swing = Math.max(0, this.cd) < 0.25;
      this.M.arm.rotation.x = swing ? -2.2 + (0.25 - Math.max(0, this.cd)) * 9 : -0.3;
      if (d > e.rad + 1.3) return this.stepTo(e.x, e.z, 6.2, dt, e.rad + 1.1);
      if (this.cd <= 0) {
        this.cd = 0.85;
        const dmg = (24 + S.level * 2) * (e.isBoss ? 0.6 : 1);
        const killed = e.damage(dmg, { fromX: this.pos.x, fromZ: this.pos.z, kx: Math.sin(this.yaw) * 2, kz: Math.cos(this.yaw) * 2, ally: true });
        const s = e.sphere('body'); emit('dmgNum', new THREE.Vector3(s.x, s.y + 0.3, s.z), dmg, false, e);
        FX.impact(s.x, s.y, s.z, 0xffd0a0, 8); sfx('slash', e.pan(), 0.5);
        if (killed) this.assist();
      }
      return 0;
    }
    this.M.arm.rotation.x = -0.3;
    if (dpl > 4) return this.stepTo(pl.pos.x, pl.pos.z, 6, dt, 3.5);
    this.yaw = pl.yaw + Math.PI;
    return 0;
  }
  // 狙撃手：後ろに控えて、たまに頭を撃ち抜く
  sniper(dt, dpl) {
    const pl = G.player;
    // プレイヤーの後ろ 8m あたりに立つ
    const bx = pl.pos.x + Math.sin(pl.yaw) * 8, bz = pl.pos.z + Math.cos(pl.yaw) * 8;
    let mv = 0;
    const want = G.level.blocked(bx, bz) ? { x: pl.pos.x, z: pl.pos.z } : { x: bx, z: bz };
    const close = this.nearestEnemy(4, false);
    if (close) { // 近寄られたら離れる
      const dx = this.pos.x - close.x, dz = this.pos.z - close.z, d = Math.hypot(dx, dz) || 1;
      mv = this.stepTo(this.pos.x + dx / d * 3, this.pos.z + dz / d * 3, 5, dt, 0.2);
    } else if (Math.hypot(want.x - this.pos.x, want.z - this.pos.z) > 2.5 || dpl > 14) mv = this.stepTo(want.x, want.z, 5.5, dt, 1.5);
    const e = this.nearestEnemy(48, true);
    if (e) {
      this.yaw = Math.atan2(e.x - this.pos.x, e.z - this.pos.z);
      this.M.arm.rotation.x = -1.4;
      if (this.cd <= 0) {
        this.cd = rand(4.2, 6.0);
        const s = e.sphere('head');
        const dmg = (70 + S.level * 5) * (e.isBoss ? 0.5 : 1);
        FX.tracer(this.pos.x, 1.5, this.pos.z, s.x, s.y, s.z, 0xa0ffd0, 0.15);
        sfx('shot_rifle', 0, 0.45);
        const killed = e.damage(dmg, { crit: true, head: true, fromX: this.pos.x, fromZ: this.pos.z, ignoreShield: true, ally: true });
        emit('dmgNum', new THREE.Vector3(s.x, s.y + 0.2, s.z), dmg, true, e);
        FX.impact(s.x, s.y, s.z, 0xffff60, 12);
        if (killed) this.assist();
      }
    } else this.M.arm.rotation.x = -0.4;
    return mv;
  }
  // 聖女：そばで祈り、傷を癒す。絆が深いほど、よく効き、よく唱える。絆が「顔なじみ」以上なら、結界も張ってくれる
  saint(dt, dpl) {
    const pl = G.player, tr = this.tier;
    let mv = 0;
    if (dpl > 3.2) mv = this.stepTo(pl.pos.x, pl.pos.z, 5.8, dt, 2.6);
    else this.yaw = Math.atan2(pl.pos.x - this.pos.x, pl.pos.z - this.pos.z);
    this.M.arm.rotation.x = this.castT > 0 ? -2.3 : -0.9 + Math.sin(this.t * 2) * 0.1;
    // 結界：危ないとき、または魔物に囲まれそうなときに、プレイヤーを守る光のドームを張る
    if (tr >= 1 && this.barT <= 0 && this.castT <= 0) {
      const near = G.enemies.filter(e => e.alive && !e.isTarget && e.state !== 'spawn' && Math.hypot(e.x - pl.pos.x, e.z - pl.pos.z) < 9).length;
      if (pl.shieldT <= 0 && (pl.hp < pl.maxHp * 0.6 || near >= 3)) {
        this.barT = [99, 24, 19, 15][tr]; this.castT = 0.8;
        pl.castDome(4.5 + tr * 0.5, 0xffe9a0);
        FX.pillar(pl.pos.x, pl.pos.z, 0xffe9a0, 7, 1.4, 1.5, 0.16); // カメラが柱の内側に入るので、薄めにする
        FX.flash(this.pos.x, 1.8, this.pos.z, 0xfff0c0, 12, 0.3);
        sfx('skill_shield', 0, 0.8); sfx('heal', 0, 0.4); emit('healfx');
        this.say(pick(['「光よ、この人を守って！」', '「結界を張ります！」', '「大丈夫、私の光の中にいて！」']));
      }
    }
    if (this.cd <= 0) {
      this.cd = 1;
      // いちばん傷ついている味方（プレイヤー・仲間・自分）を癒す
      const cands = [{ o: pl, r: pl.hp / pl.maxHp, p: pl.pos }];
      G.allies.forEach(a => { if (a.alive) cands.push({ o: a, r: a.hp / a.maxHp, p: a.pos }); });
      const c = cands.filter(c => c.r < 0.92 && Math.hypot(c.p.x - this.pos.x, c.p.z - this.pos.z) < 12).sort((a, b) => a.r - b.r)[0];
      if (c) {
        this.cd = [5.5, 5.0, 4.4, 3.8][tr]; this.castT = 0.7;
        const amt = c.o.maxHp * [0.10, 0.12, 0.15, 0.18][tr] + 6;
        const before = c.o.hp; c.o.heal(amt); const real = Math.round(c.o.hp - before);
        // 目立つ癒しの演出：光の柱・広がる輪・のぼる光の粒・光の玉、数字、画面のふち
        const gold = tr >= 2;
        FX.pillar(c.p.x, c.p.z, gold ? 0xfff0b0 : 0x90ffb0, 6.5, 1.3, c.o === pl ? 1.4 : 0.9, c.o === pl ? 0.14 : 0.5);
        FX.ring(c.p.x, c.p.z, 2.2, gold ? 0xffe08a : 0x80ffa0, 0.9, 44);
        FX.burst(c.p.x, 1.2, c.p.z, 0x80ffa0, 30, 3.5, 0.32, 1.0, { up: 2.5 }); FX.burst(c.p.x, 1.6, c.p.z, 0xffffff, 14, 2.5, 0.25, 1.0, { up: 3 });
        FX.flash(this.pos.x, 1.8, this.pos.z, 0xb8ffc8, 10, 0.25);
        sfx('heal', 0, 0.95); sfx('skill_shield', 0, 0.25);
        if (c.o === pl) { emit('healNum', new THREE.Vector3(pl.pos.x, pl.pos.y + 0.2, pl.pos.z), real); emit('healfx'); }
        else emit('healNum', new THREE.Vector3(c.p.x, 2.2, c.p.z), real);
      }
    }
    return mv;
  }
  assist() { const g = guild(); if (g.allies[this.id]) g.allies[this.id].assists++; }
  dispose() { G.scene.remove(this.M.root); this.M.root.traverse(o => { if (o.isMesh) { if (!o.geometry.userData.shared) o.geometry.dispose(); o.material.dispose(); } }); }
}

// ---------- 呼ぶ・片付ける ----------
export function summon(id, stay, quiet) {
  if (G.allies.some(a => a.id === id && a.alive)) return null;
  const pl = G.player, L = G.level;
  // プレイヤーの後ろか横に出す
  let x = pl.pos.x, z = pl.pos.z;
  for (const a of [Math.PI, Math.PI * 0.6, -Math.PI * 0.6, 0]) {
    const tx = pl.pos.x + Math.sin(pl.yaw + a) * 2.5, tz = pl.pos.z + Math.cos(pl.yaw + a) * 2.5;
    if (!L.blocked(tx, tz)) { x = tx; z = tz; break; }
  }
  const al = new Ally(id, x, z, stay);
  G.allies.push(al);
  if (!quiet) emit('toast', `${ALLIES[id].name}：${ALLIES[id].join}`);
  sfx('skill_shield', 0, 0.5);
  emit('allies');
  return al;
}
export function updateAllies(dt) {
  for (let k = G.allies.length - 1; k >= 0; k--) { const a = G.allies[k]; a.update(dt); if (a.gone) { a.dispose(); G.allies.splice(k, 1); emit('allies'); } }
  // 魔物の狙い：近くて目を引く相手（剣士は引きつけ、聖女は狙われやすく、狙撃手は狙われにくい）
  focusT -= dt;
  if (focusT > 0 || !G.allies.length) return;
  focusT = 0.6;
  const pl = G.player;
  const pull = { blade: 1.7, saint: 1.35, sniper: 0.45 };
  for (const e of G.enemies) {
    if (!e.alive || e.isBoss || e.isTarget) continue;
    if (e.focusLock > 0) { e.focusLock -= 0.6; continue; }
    let best = null, bw = 1 / (Math.hypot(pl.pos.x - e.x, pl.pos.z - e.z) + 2);
    for (const a of G.allies) {
      if (!a.alive) continue;
      const w = pull[a.role] / (Math.hypot(a.pos.x - e.x, a.pos.z - e.z) + 2);
      if (w > bw) { bw = w; best = a; }
    }
    e.focus = best; e.focusLock = rand(1.5, 3.5);
  }
}
let focusT = 0;
// 部屋を片付けたとき：一緒に戦った絆が深まり、残る部屋数がなくなったら去る（去るときのひとこと）
export function dismissRoomAllies() {
  G.allies.forEach(a => {
    if (a.stay !== 'room' || !a.alive) return;
    const up = addBond(a.id, 1);
    a.roomsLeft--;
    if (up) { a.tier = bondTier(a.id); a.roomsLeft++; }
    if (a.roomsLeft <= 0) { a.say(pick(LINES[a.id].leave[a.tier])); a.leave(); }
    else if (up) a.say(LINES[a.id].up[a.tier]);
  });
}
// 助けに来る：絆が深いほど、ボス戦や魔物の多い部屋に来やすい。kind＝'boss' / 'big'（魔物の多い部屋）/ 'wave'（ふつう）
export function callAllies(kind) {
  const pl = G.player; if (!pl || pl.dead) return;
  let came = 0;
  for (const id of metList()) {
    if (came >= 2 || G.allies.some(a => a.id === id && a.alive)) continue;
    const tr = bondTier(id), rk = rankIndex() >= 5 ? 1.4 : 1;
    const p = (kind === 'boss' ? [0.12, 0.35, 0.65, 0.9][tr] : kind === 'big' ? [0.05, 0.3, 0.55, 0.8][tr] : [0.10, 0.14, 0.18, 0.22][tr]) * rk;
    if (Math.random() < p) { const al = summon(id, 'room', true); if (al) { came++; if (tr >= 1 || kind === 'boss') al.say(pick(LINES[id][kind === 'boss' ? 'boss' : 'call'])); else emit('toast', `${ALLIES[id].name}が加勢に来た`); } }
  }
}
export function clearAllies() { G.allies.forEach(a => a.dispose()); G.allies = []; G.enemies.forEach(e => e.focus = null); emit('allies'); }
