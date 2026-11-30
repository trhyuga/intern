// ============================================================
//  出撃の流れ：章の組み立て → 部屋に入ると門が閉じて敵の波 → 倒すと道が開く → ボス → 次の章
//  ・周回（クリア回数）で、敵の種類・強さ・精鋭が増える
//  ・倒れると、持ち帰った魂晶の半分が残る。経験値はすべて残る
//  ・序章はチュートリアル（遊びながら操作を覚える）
// ============================================================
import { THREE, G, rand, pick, on, emit, clamp } from './core.js?v=3';
import { Level, CELL } from './level.js?v=3';
import { Player } from './player.js?v=3';
import { Enemy, TYPES, updateShots, clearShots, removeEnemy } from './enemies.js?v=3';
import * as FX from './fx.js?v=3';
import { play, setIntensity, sfx } from './audio.js?v=3';
import { S, save, addXP, tier, CHAPTERS } from './progress.js?v=3';
import { CHAPTER_INTRO, BOSS_LINE, BOSS_DEFEAT, TUTORIAL } from './story.js?v=3';
import { I, resetInput } from './input.js?v=3';
import { tex } from './textures.js?v=3';
import * as UI from './ui.js?v=3';

// 章ごとの敵の顔ぶれ（周回の段階で増える）
const POOLS = {
  1: [['goblin', 'wolf'], ['imp'], ['skeleton'], ['gargoyle']],
  2: [['skeleton', 'goblin', 'imp'], ['priest'], ['gargoyle'], ['knight']],
  3: [['wolf', 'goblin', 'imp'], ['gargoyle'], ['ogre'], ['priest']],
  4: [['knight', 'skeleton', 'imp', 'gargoyle'], ['ogre'], ['priest'], ['wolf']],
  5: [['knight', 'gargoyle', 'priest', 'imp'], ['ogre'], ['wolf', 'skeleton'], []],
};
const ELITES = ['shield', 'split', 'phantom', 'swift'];

const drops = [];

// ---------- 出撃 ----------
export function startRun(chapterId) {
  S.runs++; save();
  G.run = { chapter: chapterId, startChapter: chapterId, crystals: 0, xp: 0, kills: 0, time: 0, levelUps: 0, frags: [], bossKills: [] };
  loadChapter(chapterId, true);
}

// cp：途中の記録から再開するときの記録
export function loadChapter(id, fresh, cp) {
  teardown();
  const ch = CHAPTERS[id];
  const run = G.run; run.chapter = id; run.room = null; run.waveQ = []; run.cleared = false; run.pending = 0;
  const t = tier();
  const firstRun = S.clears === 0;
  const opts = cp && cp.opts ? { ...cp.opts } : id === 0 ? { layout: 'tutorial' } : {
    rooms: firstRun ? 3 : 4 + (t >= 2 ? 1 : 0),
    shrine: S.clears >= 1 && !S.fragments.includes(id - 1),
    abyssGate: id === 5 && S.fragments.length >= 7,
    seed: (Math.random() * 1e9) | 0,
  };
  const L = G.level = new Level(ch, opts);
  L.build(G.scene);
  // 最初の部屋以外の、出口側の門は閉めておく（部屋を片付けるまで先へ進めない）
  L.rooms.forEach(rm => { if (rm.type !== 'start' && rm.exit) L.setGate(rm.exit, false); });
  if (opts.abyssGate) { const ab = L.rooms.find(r => r.type === 'abyss'); if (ab && ab.entry) L.setGate(ab.entry, false); }
  // 記録から再開：片付けた部屋の門を開けておく
  let startAt = L.start;
  if (cp) {
    (cp.cleared || []).forEach(i => {
      const rm = L.rooms[i]; if (!rm) return;
      rm.state = 'clear';
      if (rm.exit) L.setGate(rm.exit, true); if (rm.entry) L.setGate(rm.entry, true);
      if (rm.gem) { rm.gem.visible = false; rm.halo.visible = false; }
    });
    const boss = L.rooms.find(r => r.type === 'boss'), ab = L.rooms.find(r => r.type === 'abyss');
    if (boss && ab && boss.state === 'clear' && ab.entry) L.setGate(ab.entry, true);
    const last = L.rooms[cp.last];
    if (last && cp.last > 0) { const c = L.roomCenter(last); startAt = { x: c.x, z: c.z, yaw: L.start.yaw }; }
  }
  // 敵の顔ぶれ
  run.pool = ['goblin'];
  if (id > 0) { run.pool = []; POOLS[id].slice(0, 1 + t).forEach(a => run.pool.push(...a)); if (firstRun) run.pool = POOLS[id][0].slice(0, 2 + (id >= 3 ? 1 : 0)); }
  const prev = G.player;
  G.player = new Player(startAt);
  if (prev && !fresh) { G.player.hp = Math.max(prev.hp, G.player.maxHp * 0.5); G.player.revived = prev.revived; }
  if (cp) { G.player.hp = Math.max(1, Math.min(G.player.maxHp, cp.hp)); G.player.revived = !!cp.revived; }
  if (prev) prev.dispose();
  FX.setAmbient({ village: 'embers', city: 'embers', crypt: 'dust', forest: 'fireflies', fortress: 'embers', abyss: 'void' }[ch.theme]);
  G.mode = 'play'; G.enemyTime = 1; G.enemyTimeT = 0;
  resetInput();
  play(ch.song, 0);
  UI.showHUD(true);
  UI.banner(ch.name, cp ? '― 記録から再開 ―' : ch.sub, cp ? ['最後に片付けた場所から、続きを始めます。'] : (CHAPTER_INTRO[id] || []));
  UI.refreshHUD();
  if (id === 0) startTutorial();
  else UI.objective(null);
  run.opts = opts;
  checkpoint(cp ? cp.last : 0);
}

// ---------- 出撃の途中の記録（セーブポイント） ----------
// 章の始まりと、部屋を片付けるたびに書く。序章は記録しない
function checkpoint(lastRoom) {
  const run = G.run, L = G.level, pl = G.player;
  if (!run || !L || run.chapter === 0) { save(); return; }
  S.checkpoint = {
    chapter: run.chapter, opts: run.opts, last: lastRoom,
    cleared: L.rooms.map((r, i) => r.state === 'clear' ? i : -1).filter(i => i >= 0),
    hp: pl ? Math.ceil(pl.hp) : 100, revived: pl ? pl.revived : false,
    run: { startChapter: run.startChapter, crystals: run.crystals, xp: run.xp, kills: run.kills, time: run.time, levelUps: run.levelUps, frags: run.frags, bossKills: run.bossKills },
    date: Date.now(), suspended: false,
  };
  save();
}
export function hasCheckpoint() { return !!(S.checkpoint && CHAPTERS[S.checkpoint.chapter]); }
// 記録から出撃を再開する
export function resumeRun() {
  const cp = S.checkpoint; if (!cp) return false;
  G.run = { chapter: cp.chapter, ...cp.run };
  cp.suspended = false;
  loadChapter(cp.chapter, true, cp);
  UI.toast('記録から再開しました', 2.5);
  return true;
}
// 一時停止から「中断する」：いまの記録を残して終わる（次に開いたときに再開できる）
export function suspendRun() {
  if (S.checkpoint) { S.checkpoint.suspended = true; save(); }
  quitToCamp();
}
// 記録を捨てて野営地へ（撤退と同じく、持っていた魂晶の半分を持ち帰る）
export function abandonCheckpoint() {
  const cp = S.checkpoint; if (!cp) return;
  S.crystals += Math.round((cp.run.crystals || 0) * 0.5);
  S.checkpoint = null; save();
}

function teardown() {
  G.enemies.forEach(removeEnemy); G.enemies = [];
  clearShots(); FX.clearFX();
  drops.forEach(d => G.scene.remove(d.m)); drops.length = 0;
  targets.forEach(t => G.scene.remove(t.mesh)); targets.length = 0;
  if (G.level) { G.level.dispose(G.scene); G.level = null; }
  tut = null;
}

export function quitToCamp() {
  teardown();
  if (G.player) { G.player.dispose(); G.player = null; }
  G.run = null;
  UI.showHUD(false);
}

// ---------- 毎フレーム ----------
export function updateGame(dt) {
  const run = G.run, L = G.level, pl = G.player;
  if (!run || !L || !pl) return;
  run.time += dt;
  // 時の砂時計
  if (G.enemyTimeT > 0) { G.enemyTimeT -= dt; G.enemyTime = 0.35; if (G.enemyTimeT <= 0) { G.enemyTime = 1; emit('timeslow', false); } }
  pl.update(dt);
  L.updateFlow(pl.pos.x, pl.pos.z);
  L.update(dt, G.time, pl.pos.x, pl.pos.z);
  for (let k = G.enemies.length - 1; k >= 0; k--) { const e = G.enemies[k]; if (!e.update(dt)) { removeEnemy(e); G.enemies.splice(k, 1); } }
  // 敵どうしが重ならない
  const E = G.enemies;
  for (let a = 0; a < E.length; a++) for (let b = a + 1; b < E.length; b++) {
    const A = E[a], B = E[b]; if (!A.alive || !B.alive || A.isTarget || B.isTarget) continue;
    const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz), m = A.rad + B.rad;
    if (d < m && d > 0.001) { const p = (m - d) / 2, nx = dx / d, nz = dz / d; const wa = A.isBoss ? 0.1 : 1, wb = B.isBoss ? 0.1 : 1; A.x -= nx * p * wa; A.z -= nz * p * wa; B.x += nx * p * wb; B.z += nz * p * wb; }
  }
  updateShots(dt);
  updateDrops(dt);
  updateTargets(dt);
  rooms(dt);
  if (tut) tutorialStep(dt);
  UI.tickHUD(dt);
}

// ---------- 部屋 ----------
function rooms(dt) {
  const run = G.run, L = G.level, pl = G.player;
  const rm = L.roomAt(pl.pos.x, pl.pos.z);
  // 部屋に入った（縁から少し内側まで来たら）
  if (rm && rm.state === 'idle' && rm.type !== 'train' && insideBy(rm, pl.pos, 1.5)) {
    if (rm.type === 'combat') activate(rm);
    else if (rm.type === 'boss') activateBoss(rm);
    else if (rm.type === 'abyss') activateBoss(rm, 'ashgod');
    else if (rm.type === 'shrine') {
      const c = L.roomCenter(rm);
      if (Math.hypot(pl.pos.x - c.x, pl.pos.z - c.z) < 3.2) activateShrine(rm);
      else UI.objective('祠の光に触れると、試練が始まる');
    }
  }
  // 次の波
  if (run.room && run.room.state === 'active') {
    const alive = G.enemies.filter(e => e.alive).length;
    run.waveT -= dt;
    if (run.waveQ.length && (alive <= run.room.nextAt || run.waveT <= 0)) spawnWave(run.room);
    if (!run.waveQ.length && alive === 0 && !run.pending) clearRoom(run.room);
  }
  // 次へ進む道しるべ
  if (tut && TUTORIAL[tut.i] && TUTORIAL[tut.i].id !== 'fight') UI.compass(null);
  else if (!run.room || run.room.state !== 'active') {
    const next = L.rooms.find(r => r.state === 'idle' && r.type !== 'shrine' && r.type !== 'abyss' && r.type !== 'train' && r.type !== 'wait') || (L.rooms.find(r => r.type === 'abyss' && r.state === 'idle' && r.entry && r.entry.open));
    if (next) { const c = L.roomCenter(next); UI.compass(Math.atan2(c.x - pl.pos.x, c.z - pl.pos.z)); }
    else UI.compass(null);
  } else UI.compass(null);
}
const insideBy = (rm, p, m) => p.x > rm.x0 * CELL + m && p.x < (rm.x1 + 1) * CELL - m && p.z > rm.y0 * CELL + m && p.z < (rm.y1 + 1) * CELL - m;

function difficulty() {
  const ch = G.run.chapter, t = tier();
  return { hpMul: 1 + (ch - 1) * 0.2 + t * 0.18, dmgMul: 1 + (ch - 1) * 0.12 + t * 0.12, eliteChance: t >= 1 ? 0.06 + t * 0.06 + ch * 0.01 : 0 };
}

function activate(rm) {
  const run = G.run, L = G.level;
  rm.state = 'active'; run.room = rm;
  if (rm.entry) L.setGate(rm.entry, false);
  sfx('gate');
  const ch = run.chapter, t = tier(), first = S.clears === 0;
  const nWaves = first ? 2 : 2 + (ch >= 3 ? 1 : 0) + (t >= 2 ? 1 : 0);
  run.waveQ = [];
  for (let w = 0; w < nWaves; w++) {
    const n = 3 + Math.floor(ch * 0.6) + t + w + (first ? -1 : 0);
    const wave = [];
    for (let k = 0; k < n; k++) wave.push(pick(run.pool));
    // 重い敵は少なめに
    const heavy = wave.filter(x => x === 'ogre').length; if (heavy > 1) for (let k = 0, h = 0; k < wave.length; k++) if (wave[k] === 'ogre' && ++h > 1) wave[k] = run.pool[0];
    run.waveQ.push(wave);
  }
  rm.nextAt = 1;
  setIntensity(1);
  spawnWave(rm);
}

function spawnWave(rm) {
  const run = G.run, L = G.level, pl = G.player;
  const wave = run.waveQ.shift(); if (!wave) return;
  run.waveT = 22; run.pending = (run.pending || 0) + 1;
  const pts = L.spawnPoints(rm, pl.pos.x, pl.pos.z, wave.length, 9);
  const D = difficulty();
  wave.forEach((type, i) => setTimeout(() => {
    if (G.run !== run || G.level !== L) return;
    const elite = Math.random() < D.eliteChance ? pick(ELITES) : null;
    const e = new Enemy(type, pts[i].x, pts[i].z, { hpMul: D.hpMul, dmgMul: D.dmgMul, elite });
    G.enemies.push(e);
    sfx(i % 3 === 0 ? 'growl' : 'estep', e.pan(), 0.6);
    if (i === wave.length - 1) run.pending--;
  }, 200 + i * 260));
  if (run.waveQ.length === 0) UI.toast('最後の波');
}

function clearRoom(rm) {
  const run = G.run, L = G.level;
  rm.state = 'clear'; run.room = null;
  if (rm.exit) L.setGate(rm.exit, true);
  if (rm.entry) L.setGate(rm.entry, true);
  sfx('gate'); sfx('ok');
  setIntensity(0);
  if (rm.type === 'shrine') {
    const fi = run.chapter - 1;
    if (!S.fragments.includes(fi)) { S.fragments.push(fi); run.frags.push(fi); }
    if (rm.gem) { rm.gem.visible = false; rm.halo.visible = false; }
    sfx('levelup'); UI.fragment(S.fragments.length);
    run.shrineElite = false;
  } else UI.toast('門が開いた');
  // ごほうびの回復
  const c = L.roomCenter(rm);
  dropOrb(c.x, c.z, 'hp', 25);
  checkpoint(L.rooms.indexOf(rm));
}

// ---------- 祠（聖印の欠片） ----------
function activateShrine(rm) {
  const run = G.run, L = G.level;
  rm.state = 'active'; run.room = rm;
  UI.objective(null);
  sfx('skill_time'); UI.toast('聖印の試練：精鋭の魔物を退けよ');
  const t = tier(), D = difficulty();
  run.waveQ = [];
  for (let w = 0; w < 2; w++) { const wave = []; for (let k = 0; k < 3 + w; k++) wave.push(pick(run.pool)); run.waveQ.push(wave); }
  rm.nextAt = 0; rm.shrine = true; run.waveT = 30;
  setIntensity(2);
  // 試練は全部精鋭
  const wave = run.waveQ.shift();
  const pl = G.player, pts = L.spawnPoints(rm, pl.pos.x, pl.pos.z, wave.length, 3);
  wave.forEach((type, i) => { const e = new Enemy(type, pts[i].x, pts[i].z, { hpMul: D.hpMul, dmgMul: D.dmgMul, elite: pick(ELITES) }); G.enemies.push(e); });
  // 2つ目の波も精鋭にする
  run.shrineElite = true;
}

// ---------- ボス ----------
function activateBoss(rm, forceType) {
  const run = G.run, L = G.level, pl = G.player;
  rm.state = 'active'; run.room = rm; run.waveQ = []; rm.nextAt = 0;
  if (rm.entry) L.setGate(rm.entry, false);
  const type = forceType || CHAPTERS[run.chapter].boss;
  const c = L.roomCenter(rm);
  // プレイヤーの反対側に出す
  const dx = c.x - pl.pos.x, dz = c.z - pl.pos.z, d = Math.hypot(dx, dz) || 1;
  const bx = c.x + dx / d * 6, bz = c.z + dz / d * 6;
  const t = tier();
  const boss = new Enemy(type, bx, bz, { hpMul: 1 + t * 0.25, dmgMul: 1 + t * 0.12 });
  G.enemies.push(boss); run.boss = boss;
  play(type === 'king' || type === 'ashgod' ? 'final' : 'boss', 2);
  sfx('boom_low'); G.shake = 0.6;
  const line = BOSS_LINE[type];
  UI.bossIntro(line[0], line[1]);
  UI.bossBar(boss);
}

on('bossPhase', e => { UI.toast(e.T.name + 'の様子が変わった！'); });

// ---------- 倒したとき ----------
on('kill', (e, o) => {
  const run = G.run; if (!run) return;
  if (e.isTarget) return;
  run.kills++; S.kills++;
  const t = tier();
  const cr = Math.round(e.T.cr * (1 + t * 0.25) * (e.elite ? 2.5 : 1));
  const xp = Math.round(e.T.xp * (1 + t * 0.2) * (e.elite ? 2 : 1));
  run.crystals += cr; run.xp += xp;
  dropOrb(e.x, e.z, 'cr', cr);
  if (Math.random() < (e.elite ? 0.6 : 0.12)) dropOrb(e.x + rand(-0.5, 0.5), e.z + rand(-0.5, 0.5), 'hp', 15);
  const ups = addXP(xp);
  if (ups) {
    run.levelUps += ups;
    const pl = G.player; const old = pl.maxHp; pl.maxHp += 4 * ups; pl.heal(pl.maxHp - old + pl.maxHp * 0.25);
    sfx('levelup'); UI.levelUp(S.level);
  }
  if (G.player) {
    const pl = G.player;
    if (pl && S.tree.a4) pl.skillCDs.forEach((c, i) => pl.skillCDs[i] = Math.max(0, c - 0.5));
  }
  UI.refreshHUD();
  if (e.isBoss) bossDown(e);
});

on('spawnMinion', (type, x, z, opt) => {
  const L = G.level; if (!L || !G.run) return;
  const p = { x, z }; L.collide(p, 0.6);
  if (L.blocked(p.x, p.z)) return;
  const D = difficulty();
  const e = new Enemy(type, p.x, p.z, { hpMul: D.hpMul * (opt.hpMul || 1), dmgMul: D.dmgMul, scale: opt.scale, elite: G.run.shrineElite && G.run.room && G.run.room.shrine ? pick(ELITES) : null });
  G.enemies.push(e);
});

function bossDown(e) {
  const run = G.run, L = G.level;
  run.boss = null; UI.bossBar(null);
  run.bossKills.push(e.type);
  UI.bossIntro(e.T.name, BOSS_DEFEAT[e.type], true);
  setIntensity(0);
  // 残りの手下は消える
  G.enemies.forEach(o => { if (o.alive && o !== e) { o.die({}); } });
  run.waveQ = [];
  setTimeout(() => {
    if (G.run !== run) return;
    const rm = run.room; if (rm) { rm.state = 'clear'; run.room = null; if (rm.entry) L.setGate(rm.entry, true); }
    if (e.type === 'ashgod') return finishRun('true');
    if (run.chapter === 5) {
      const ab = L.rooms.find(r => r.type === 'abyss');
      if (ab) { L.setGate(ab.entry, true); checkpoint(L.rooms.indexOf(rm)); sfx('gate'); UI.toast('深淵の門が開いた。七つの聖印が輝いている'); play('ch5', 0); return; }
      return finishRun('clear');
    }
    chapterClear();
  }, 3800);
}

function chapterClear() {
  const run = G.run;
  S.reached = Math.max(S.reached, run.chapter + 1); S.bestChapter = Math.max(S.bestChapter, run.chapter);
  // 次の章の始まりを記録（結果の画面で閉じても、次の章から再開できる）
  const pl = G.player;
  S.checkpoint = { chapter: run.chapter + 1, opts: null, last: 0, cleared: [], hp: Math.max(pl.hp, pl.maxHp * 0.5), revived: pl.revived,
    run: { startChapter: run.startChapter, crystals: run.crystals, xp: run.xp, kills: run.kills, time: run.time, levelUps: run.levelUps, frags: run.frags, bossKills: run.bossKills }, date: Date.now(), suspended: false };
  save();
  G.mode = 'result';
  UI.chapterResult(run, () => loadChapter(run.chapter + 1, false));
}

// 出撃の終わり（kind：'clear' / 'true' / 'dead' / 'retreat'）
export function finishRun(kind) {
  const run = G.run; if (!run) return;
  S.checkpoint = null;
  const keep = kind === 'dead' || kind === 'retreat' ? 0.5 : 1;
  const gained = Math.round(run.crystals * keep);
  S.crystals += gained;
  if (kind === 'dead') S.deaths++;
  const newFrags = [];
  if (kind === 'clear' || kind === 'true') {
    S.clears++;
    if (S.clears >= 2 && !S.fragments.includes(5)) { S.fragments.push(5); newFrags.push(5); }
  }
  if (S.level >= 15 && !S.fragments.includes(6)) { S.fragments.push(6); newFrags.push(6); }
  if (kind === 'true') S.trueClear = true;
  save();
  const summary = { kind, run, gained, newFrags };
  G.mode = 'result';
  UI.showHUD(false);
  if (kind === 'clear' || kind === 'true') {
    setTimeout(() => emit('ending', kind === 'true' ? 'true' : 'normal', summary), 400);
  } else {
    play('gameover', 0);
    UI.runResult(summary);
  }
}

on('dead', () => {
  if (!G.run) return;
  S.checkpoint = null; save(); // 倒れたあとに読み込み直して、やり直せないように
  G.player.locked = true;
  sfx('boom_low');
  UI.deathFx();
  setTimeout(() => finishRun('dead'), 1800);
});

// ---------- 落とし物（魂晶・回復） ----------
const orbGeo = new THREE.OctahedronGeometry(0.18, 0);
function dropOrb(x, z, kind, val) {
  const m = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: kind === 'hp' ? 0x60ff90 : 0x80c8ff }));
  m.position.set(x, 1, z); G.scene.add(m);
  drops.push({ m, x, z, y: 1, vy: 4, kind, val, t: 0, vx: rand(-2, 2), vz: rand(-2, 2) });
}
function updateDrops(dt) {
  const pl = G.player;
  for (let k = drops.length - 1; k >= 0; k--) {
    const d = drops[k]; d.t += dt;
    d.vy -= 12 * dt; d.y += d.vy * dt; if (d.y < 0.5) { d.y = 0.5; d.vy = Math.abs(d.vy) * 0.3; }
    d.vx *= 0.95; d.vz *= 0.95; d.x += d.vx * dt; d.z += d.vz * dt;
    const dx = pl.pos.x - d.x, dz = pl.pos.z - d.z, dist = Math.hypot(dx, dz);
    // 魂晶は少しすると吸い寄せられる。回復は近くに来たら
    const mag = d.kind === 'cr' ? (d.t > 0.6 ? 18 : 0) : (dist < 4 ? 10 : 0);
    if (mag && dist > 0.1) { d.x += dx / dist * Math.min(dist, mag * dt * (1 + d.t)); d.z += dz / dist * Math.min(dist, mag * dt * (1 + d.t)); }
    d.m.position.set(d.x, d.y + Math.sin(d.t * 4) * 0.1, d.z); d.m.rotation.y += dt * 3;
    if (Math.random() < 0.3) FX.spawn(d.x, d.y, d.z, 0, 0.5, 0, d.kind === 'hp' ? 0x60ff90 : 0x80c8ff, 0.3, 0.4);
    if (dist < 1.0 && (d.kind !== 'hp' || pl.hp < pl.maxHp) || d.t > 25) {
      if (dist < 1.0) {
        if (d.kind === 'hp') { pl.heal(d.val); sfx('heal', 0, 0.5); }
        else { sfx('pickup', 0, 0.5); UI.crystalPulse(); }
      }
      G.scene.remove(d.m); d.m.material.dispose(); drops.splice(k, 1);
    }
  }
}

// ---------- 的（チュートリアル用） ----------
const targets = [];
class Target {
  constructor(x, y, z, kind) {
    this.isTarget = true; this.kind = kind; this.x = x; this.z = z; this.y = 0; this.alive = true; this.state = 'idle'; this.t = 1; this.canSee = true; this.rad = 0.5; this.isBoss = false;
    this.T = { eye: kind === 'head' ? 0xffe060 : 0xff6040, body: { y: y, r: kind === 'dummy' ? 0.6 : 0.5 }, head: { y: y + (kind === 'head' ? 0.9 : 99), r: 0.3 }, name: '的' };
    const g = new THREE.Group();
    if (kind === 'dummy') {
      const straw = new THREE.MeshLambertMaterial({ color: 0xc8a860 });
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 1.2, 8), straw); b.position.y = 1.0; g.add(b);
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), straw); h.position.y = 1.85; g.add(h);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 6), new THREE.MeshLambertMaterial({ color: 0x5a4028 })); post.position.y = 0.4; g.add(post);
      this.T.body.y = 1.2;
    } else {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.07, 6, 24), new THREE.MeshBasicMaterial({ color: this.T.eye })); ring.position.y = y; g.add(ring);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ map: tex('rune'), color: this.T.eye, transparent: true, side: THREE.DoubleSide })); disc.position.y = y; g.add(disc);
      if (kind === 'head') { const s = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffff90 })); s.position.y = y + 0.9; g.add(s); }
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, y, 6), new THREE.MeshLambertMaterial({ color: 0x5a4028 })); post.position.y = y / 2; g.add(post);
    }
    g.position.set(x, 0, z); this.mesh = g; G.scene.add(g);
    const pl = G.player; g.rotation.y = Math.atan2(pl.pos.x - x, pl.pos.z - z);
    FX.ring(x, z, 0.8, this.T.eye, 0.6, 20);
  }
  update() { return this.alive; }
  sphere(which) { const s = which === 'head' ? this.T.head : this.T.body; return { x: this.x, y: s.y, z: this.z, r: s.r }; }
  damage(d, o) {
    if (!this.alive) return false;
    if (this.kind === 'dummy' && !o.melee) { FX.impact(this.x, 1.2, this.z, 0xc8a860, 4); return false; }
    if (this.kind === 'head' && !(o.crit || (G.player && G.player.arsenal.ads > 0.5))) { UI.toast(o.crit ? '' : '構えて（覗いて）撃とう'); return false; }
    this.alive = false; this.hitBy = o;
    FX.deathBurst(this.x, this.T.body.y, this.z, this.T.eye, 1); sfx('kill', 0, 0.8);
    G.scene.remove(this.mesh);
    emit('targetDown', this);
    return true;
  }
  die() { }
}
function updateTargets(dt) {
  for (let k = targets.length - 1; k >= 0; k--) { const t = targets[k]; if (!t.alive) { targets.splice(k, 1); const i = G.enemies.indexOf(t); if (i >= 0) G.enemies.splice(i, 1); continue; } if (t.kind !== 'dummy') t.mesh.children[0].rotation.z += dt; }
}
function addTarget(x, y, z, kind) { const t = new Target(x, y, z, kind); targets.push(t); G.enemies.push(t); return t; }

// ---------- チュートリアル ----------
let tut = null;
function startTutorial() {
  tut = { i: -1, yaw0: G.player.yaw, turned: 0, down: 0 };
  next();
}
function next() {
  tut.i++;
  const step = TUTORIAL[tut.i];
  if (!step) return;
  UI.objective(G.isTouch ? step.text : step.pc, true);
  sfx('ok');
  const L = G.level, rm1 = L.rooms[1], c1 = L.roomCenter(rm1);
  tut.down = 0;
  UI.tutorialHighlight(step.id);
  switch (step.id) {
    case 'move': {
      tut.beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 12, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x80d0ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      tut.beacon.position.set(c1.x - 6, 6, c1.z); G.scene.add(tut.beacon); break;
    }
    case 'shoot': [[-1, 1.6, -7], [0, 2.4, -9], [1, 1.4, -8]].forEach(([a, y, b]) => addTarget(c1.x + 8, y, c1.z + a * 5, 'ring')); break;
    case 'aim': addTarget(c1.x + 10, 1.8, c1.z + 4, 'head'); break;
    case 'reload': { const g = G.player.arsenal.gun; g.ammo = Math.min(g.ammo, 3); emit('weapon'); break; }
    case 'sword': addTarget(c1.x + 1, 0, c1.z - 3, 'dummy'); break;
    case 'fight': {
      L.setGate(rm1.exit, true); sfx('gate');
      const rm2 = L.rooms[2]; rm2.type = 'combat';
      G.run.pool = ['goblin'];
      break;
    }
  }
}
on('targetDown', t => {
  if (!tut) return;
  const id = TUTORIAL[tut.i].id;
  if (id === 'shoot' && ++tut.down >= 3) next();
  else if (id === 'aim' || id === 'sword') next();
});
function tutorialStep(dt) {
  const pl = G.player, step = TUTORIAL[tut.i]; if (!step) return;
  const L = G.level;
  switch (step.id) {
    case 'look': tut.turned += Math.abs(pl.yaw - tut.yaw0); tut.yaw0 = pl.yaw; if (tut.turned > 2.2) next(); break;
    case 'move': if (tut.beacon) { tut.beacon.rotation.y += dt; if (Math.hypot(pl.pos.x - tut.beacon.position.x, pl.pos.z - tut.beacon.position.z) < 2.5) { G.scene.remove(tut.beacon); tut.beacon = null; next(); } } break;
    case 'reload': { const g = pl.arsenal.gun; if (pl.arsenal.reloading <= 0 && g.ammo >= g.st.mag) next(); break; }
    case 'dash': if (pl.dashAge < 0.3) next(); break;
    case 'skill': if (pl.skillCDs.some(c => c > 0)) next(); break;
    case 'fight': {
      const rm2 = L.rooms[2];
      if (rm2.state === 'clear' && !tut.done) {
        tut.done = true; UI.objective(null); UI.tutorialHighlight(null);
        S.tutorialDone = true; S.crystals += 60; save();
        UI.toast('序章をこえた！ 魂晶 +60');
        setTimeout(() => { if (G.run && G.run.chapter === 0) finishTutorial(); }, 2500);
      }
      break;
    }
  }
}
function finishTutorial() {
  const run = G.run;
  S.crystals += Math.round(run.crystals); run.crystals = 0; save();
  emit('tutorialDone');
}

// 野営地からの試し撃ち用：ボスの部屋へ直行（デバッグ）
export function debugWarpBoss() {
  const L = G.level; if (!L) return;
  const b = L.rooms.find(r => r.type === 'boss'); if (!b) return;
  L.rooms.forEach(r => { if (r.type === 'combat') { r.state = 'clear'; if (r.exit) L.setGate(r.exit, true); if (r.entry) L.setGate(r.entry, true); } });
  const c = L.roomCenter(b); G.player.pos.x = c.x - 8; G.player.pos.z = c.z;
}
