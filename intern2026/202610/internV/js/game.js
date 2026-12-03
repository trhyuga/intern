// ============================================================
//  出撃の流れ：章の組み立て → 部屋に入ると門が閉じて敵の波 → 倒すと道が開く → ボス → 次の章
//  ・周回（クリア回数）で、敵の種類・強さ・精鋭が増える
//  ・倒れると、持ち帰った魂晶の半分が残る。経験値はすべて残る
//  ・序章はチュートリアル（遊びながら操作を覚える）
// ============================================================
import { THREE, G, rand, pick, on, emit, clamp } from './core.js?v=37';
import { Level, CELL } from './level.js?v=37';
import { Player } from './player.js?v=37';
import { Enemy, TYPES, updateShots, clearShots, removeEnemy, showcaseModel } from './enemies.js?v=37';
import * as FX from './fx.js?v=37';
import { play, setIntensity, sfx } from './audio.js?v=37';
import { S, save, addXP, tier, variety, CHAPTERS, UNLOCKS, aidLv, AID } from './progress.js?v=37';
import { CHAPTER_INTRO, BOSS_LINE, BOSS_DEFEAT, TUTORIAL, bossLine, bossDefeatLine, enemyQuip, chapterIntro } from './story.js?v=37';
import { I, resetInput } from './input.js?v=37';
import { tex } from './textures.js?v=37';
import * as UI from './ui.js?v=37';
import { HUNTS, HUNT_RATE, DRILLS, ALLIES, guild, addPts, meet, met, metList, rankIndex, countKill, bountyName, recordDrill, addBond, bondTier, LINES } from './guild.js?v=37';
import { summon, updateAllies, dismissRoomAllies, clearAllies, callAllies } from './allies.js?v=37';
import { BOONS, bn, rollChoices, vow, vowReward } from './boons.js?v=37';

// 章ごとの敵の顔ぶれ（周回の段階で増える）
// 周回（クリア回数）が増えるほど、後ろの組が加わって、出てくる魔物の種類が増える（最大9組）
const POOLS = {
  1: [['goblin', 'wolf'], ['imp', 'bomber'], ['skeleton'], ['gargoyle'], ['archer'], ['raider'], ['guardian'], ['wraith'], ['knight', 'priest']],
  2: [['skeleton', 'goblin', 'imp'], ['priest', 'bomber'], ['gargoyle'], ['knight'], ['archer'], ['wraith'], ['guardian'], ['raider'], ['ogre', 'wolf']],
  3: [['wolf', 'goblin', 'imp'], ['gargoyle', 'bomber'], ['ogre'], ['priest'], ['raider'], ['archer'], ['wraith'], ['guardian'], ['knight', 'skeleton']],
  4: [['knight', 'skeleton', 'imp', 'gargoyle'], ['ogre', 'bomber'], ['priest'], ['wolf'], ['guardian'], ['wraith'], ['archer'], ['raider'], ['goblin', 'bomber']],
  5: [['knight', 'gargoyle', 'priest', 'imp'], ['ogre', 'bomber'], ['wolf', 'skeleton'], ['archer'], ['guardian', 'archer'], ['wraith'], ['raider'], ['ogre'], ['bomber', 'wolf']],
};
// 精鋭の種類も、周回で増える
const ELITE_ORDER = ['shield', 'swift', 'split', 'phantom', 'volatile', 'rage', 'regen'];
const eliteKinds = () => ELITE_ORDER.slice(0, Math.min(ELITE_ORDER.length, 2 + variety()));
const ELITES = ELITE_ORDER; // 祠の試練など、全種から選ぶとき

const drops = [];

// 魔物の描き方（シェーダー）を、出撃の最初にまとめて用意する。そうしないと、初めて出た魔物の瞬間に画面が止まる。
// 用意した見本は見えない場所に置いたままにして、描き方が捨てられないようにする
let warmed = null;
// 灯りの数で描き方が変わるので、場所を作り終えたあと（灯りがそろったあと）に毎回呼ぶ
function warmEnemies() {
  try {
    if (!warmed) { warmed = new THREE.Group(); warmed.position.y = -300; for (const t of Object.keys(TYPES)) warmed.add(showcaseModel(t).root); }
    G.scene.add(warmed);
    G.renderer.compile(G.scene, G.camera);
  } catch (e) { }
  // 描き方（プログラム）は、材質を捨てない限り残る。見本そのものは、毎フレームの計算を食うので外しておく
  if (warmed && warmed.parent) G.scene.remove(warmed);
  FX.warm(G.renderer, G.camera);
}

// ---------- 出撃 ----------
export function startRun(chapterId) {
  S.runs++; save();
  G.run = { mode: 'main', rune: 0, chapter: chapterId, startChapter: chapterId, crystals: 0, xp: 0, kills: 0, time: 0, levelUps: 0, frags: [], bossKills: [], boons: {}, vows: chapterId > 0 ? { ...(S.vows || {}) } : {} };
  // 継承：前もって預けた祝福を持ち込む（一度きり）
  if (chapterId > 0 && S.heirs && S.heirs.length) {
    S.heirs.forEach(id => { if (BOONS[id]) G.run.boons[id] = (G.run.boons[id] || 0) + 1; });
    G.run.heirNames = S.heirs.map(id => BOONS[id] && BOONS[id].name).filter(Boolean);
    S.heirs = []; save();
  }
  // ギルドの加護：行き詰まったときの助け（祝福を持って出撃・ルーンゲージ満タン）
  const al = aidLv();
  if (chapterId > 0 && al >= 1) {
    const got = [];
    for (let k = 0; k < AID.boons(); k++) { const id = rollChoices(Math.max(1, chapterId), 1)[0]; if (id) { G.run.boons[id] = (G.run.boons[id] || 0) + 1; got.push(BOONS[id].name); } }
    if (al >= 3) G.run.rune = 100;
    G.run.aidNote = `ギルドの加護 ${al} 段：経験値+${al * 15}%・魂晶+${al * 10}%・魔物が弱まる${got.length ? '・祝福「' + got.join('」「') + '」' : ''}${al >= 3 ? '・ボスの頭守りがゆるむ' : ''}`;
  }
  loadChapter(chapterId, true);
  if (G.run.aidNote) setTimeout(() => UI.toast(G.run && G.run.aidNote, 5), 1800);
  if (G.run.heirNames && G.run.heirNames.length) UI.toast(`継承：${G.run.heirNames.join('・')} を持ち込んだ`, 3.5);
}

// cp：途中の記録から再開するときの記録
export function loadChapter(id, fresh, cp) {
  if (!G.run || !CHAPTERS[id]) { emit('toCamp'); return; } // 存在しない章は読み込まず、野営地へ戻る（古い結果画面のボタンなどから呼ばれても固まらないように）
  teardown(); G.slowT = 0;
  const ch = CHAPTERS[id];
  const run = G.run; run.chapter = id; run.room = null; run.waveQ = []; run.cleared = false; run.pending = 0;
  run.rune = run.rune || 0; emit('rune');
  run.boons = run.boons || {}; run.vows = run.vows || {}; run.boonPending = cp ? (run.boonPending > 0 ? run.boonPending : 0) : 0; run.boonT = run.boonPending > 0 ? 3.5 : 0; run.chain = 0; UI.chain(0, 0);
  // 章のボスを倒して次の章へ進んだら、始めに祝福をひとつ選べる
  if (!fresh && !cp && id > 1 && run.mode === 'main') { run.boonPending = 1; run.boonT = 3.5; }
  const t = tier();
  const firstRun = S.clears === 0;
  const opts = cp && cp.opts ? { ...cp.opts } : id === 0 ? { layout: 'tutorial' } : {
    rooms: firstRun ? 3 : 4 + (t >= 2 ? 1 : 0),
    shrine: S.clears >= 1 && !S.fragments.includes(id - 1),
    abyssGate: id === 5 && S.fragments.length >= 7,
    seed: (Math.random() * 1e9) | 0,
  };
  const L = G.level = new Level(ch, opts);
  L.build(G.scene); warmEnemies();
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
  if (id > 0) { run.pool = []; POOLS[id].slice(0, 1 + variety()).forEach(a => run.pool.push(...a)); if (firstRun) run.pool = POOLS[id][0].slice(0, 2 + (id >= 3 ? 1 : 0)); }
  const prev = G.player;
  G.player = new Player(startAt);
  if (prev && !fresh) { G.player.hp = Math.max(prev.hp, G.player.maxHp * 0.5); G.player.revived = prev.revived; }
  if (cp) { G.player.hp = Math.max(1, Math.min(G.player.maxHp, cp.hp)); G.player.revived = !!cp.revived; }
  if (prev) prev.dispose();
  FX.setAmbient(L.theme.ambient);
  G.mode = 'play'; G.enemyTime = 1; G.enemyTimeT = 0;
  resetInput();
  play(ch.song, 0);
  UI.showHUD(true);
  UI.banner(ch.name, cp ? '― 記録から再開 ―' : ch.sub, cp ? ['最後に片付けた場所から、続きを始めます。'] : chapterIntro(id, S.clears));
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
  if (run) run.lastRoomIdx = lastRoom;
  if (!run || !L || run.chapter === 0 || run.mode !== 'main') { save(); return; }
  S.checkpoint = {
    chapter: run.chapter, opts: run.opts, last: lastRoom,
    cleared: L.rooms.map((r, i) => r.state === 'clear' ? i : -1).filter(i => i >= 0),
    hp: pl ? Math.ceil(pl.hp) : 100, revived: pl ? pl.revived : false,
    run: { startChapter: run.startChapter, crystals: run.crystals, xp: run.xp, kills: run.kills, time: run.time, levelUps: run.levelUps, frags: run.frags, bossKills: run.bossKills, boons: run.boons, vows: run.vows, boonPending: run.boonPending > 0 ? run.boonPending : 0 },
    date: Date.now(), suspended: false,
  };
  save();
}
export function hasCheckpoint() { return !!(S.checkpoint && CHAPTERS[S.checkpoint.chapter]); }
// 記録から出撃を再開する
export function resumeRun() {
  const cp = S.checkpoint; if (!cp) return false;
  G.run = { mode: 'main', chapter: cp.chapter, ...cp.run };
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
  clearAllies(); G.noAssist = false; UI.bossBar(null);
}

export function quitToCamp() {
  teardown(); G.slowT = 0;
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
  if (run.chain > 0) { run.chainT -= dt; UI.chainTick(run.chainT / 4.2); if (run.chainT <= 0) { run.chain = 0; UI.chain(0, 0); } }
  L.updateFlow(pl.pos.x, pl.pos.z);
  updateAllies(dt);
  rescueCheck();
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
  boonStep(dt);
  if (tut) tutorialStep(dt);
  if (run.mode === 'drill') drillStep(dt);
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
    // 前の波が湧き出しきってから、次の波（湧き出す途中は「0体」に見えるので、続けて呼ばないように）
    if (run.waveQ.length && (alive <= run.room.nextAt && !run.pending || run.waveT <= 0)) spawnWave(run.room);
    if (!run.waveQ.length && alive === 0 && !run.pending) {
      if (run.endless) { if (!run.arenaRest) { run.arenaRest = true; run.arenaT = 3.4; arenaCleared(); } }
      else clearRoom(run.room);
    }
    if (run.endless && run.arenaRest) { run.arenaT -= dt; if (run.arenaT <= 0 && !(run.boonPending > 0)) arenaWave(); }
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

// ---------- 部屋の編成の型 ----------
const LIGHT = ['goblin', 'wolf', 'imp', 'bomber', 'skeleton', 'raider', 'archer'];
const THEME_TOAST = { swarm: '群れが押し寄せる！', archers: '弓兵が狙っている！ 物陰に隠れろ', rush: '突撃だ！', elite: '精鋭が率いている！' };
function pickTheme(vt, pool) {
  if (vt < 2) return 'mixed';
  const opts = ['mixed', 'mixed'];
  if (pool.some(x => LIGHT.includes(x))) opts.push('swarm');
  if (pool.includes('archer')) opts.push('archers');
  if (vt >= 3 && pool.some(x => ['wolf', 'raider', 'bomber'].includes(x))) opts.push('rush');
  if (vt >= 3) opts.push('elite');
  return pick(opts);
}
function composeWave(theme, n, pool) {
  const wave = [], P = (arr, fb) => arr.length ? pick(arr) : fb;
  if (theme === 'swarm') {
    const t0 = P(pool.filter(x => LIGHT.includes(x)), pool[0]);
    for (let k = 0, m = Math.round(n * 1.5); k < m; k++) wave.push(Math.random() < 0.8 ? t0 : pick(pool));
  } else if (theme === 'archers') {
    const front = pool.filter(x => ['guardian', 'knight', 'ogre', 'goblin', 'skeleton'].includes(x)), m = Math.max(3, Math.round(n * 0.6));
    for (let k = 0; k < m; k++) wave.push('archer');
    for (let k = 0; k < n - m + 1; k++) wave.push(P(front, 'goblin'));
  } else if (theme === 'rush') {
    const f = pool.filter(x => ['wolf', 'raider', 'bomber'].includes(x));
    for (let k = 0, m = Math.round(n * 1.2); k < m; k++) wave.push(P(f, pool[0]));
  } else if (theme === 'elite') {
    for (let k = 0, m = Math.max(3, Math.round(n * 0.55)); k < m; k++) wave.push(pick(pool));
    const kinds = eliteKinds();
    for (let e = 0; e < Math.min(wave.length, variety() >= 5 ? 3 : 2); e++) wave[e] = { type: wave[e], elite: pick(kinds) };
  } else for (let k = 0; k < n; k++) wave.push(pick(pool));
  // 重い敵は少なめに
  const heavy = wave.filter(x => x === 'ogre').length; if (heavy > 1) for (let k = 0, h = 0; k < wave.length; k++) if (wave[k] === 'ogre' && ++h > 1) wave[k] = pool[0];
  return wave;
}

function difficulty() {
  if (G.run.diff) { const t = tier(), w0 = G.run.endless ? Math.max(0, (G.run.wave || 1) - 1) : 0, wv = w0 <= 24 ? w0 : 24 + (w0 - 24) * 0.5; return { hpMul: G.run.diff.hpMul * (1 + t * 0.1) * (1 + wv * 0.08), dmgMul: G.run.diff.dmgMul * (1 + t * 0.06) * (1 + wv * 0.04), eliteChance: Math.min(0.5, 0.04 + t * 0.03 + wv * 0.02) }; }
  const ch = G.run.chapter, t = tier(), am = G.run.mode === 'main' && ch > 0;
  return { hpMul: (1 + (ch - 1) * 0.2 + t * 0.18) * (am ? AID.hp() : 1), dmgMul: (1 + (ch - 1) * 0.12 + t * 0.12) * (vow('fury') ? 1.2 : 1) * (am ? AID.dmg() : 1), speedMul: vow('fury') ? 1.2 : 1, eliteChance: t >= 1 ? 0.06 + t * 0.06 + ch * 0.01 : 0 };
}

function activate(rm) {
  const run = G.run, L = G.level;
  rm.state = 'active'; run.room = rm;
  if (rm.entry) L.setGate(rm.entry, false);
  G.allies.forEach(a => a.recall && a.recall()); // 門の外に取り残されないよう、仲間を呼び寄せる
  sfx('gate');
  const ch = run.chapter, t = tier(), first = S.clears === 0;
  const nWaves = (first ? 2 : 2 + (ch >= 3 ? 1 : 0) + (t >= 2 ? 1 : 0)) - (run.mode === 'main' && ch > 0 && aidLv() >= 4 ? 1 : 0);
  run.waveQ = [];
  // 仲間が、ふらりと加勢に来る（出会った仲間だけ。絆が深いほど来やすい。魔物が多い部屋・ボス戦は特に）
  if (run.mode === 'hunt' && run.endless) { callAllies('wave'); rm.nextAt = 1; setIntensity(2); arenaWave(); return; }
  if (run.mode === 'hunt') {
    const H = run.huntDef, hi = HUNTS.indexOf(H);
    for (let w = 0; w < H.waves; w++) { const wave = []; for (let k = 0; k < 3 + w + hi; k++) wave.push(pick(H.pool)); run.waveQ.push(wave); }
    run.waveQ.push([{ type: H.nushi, nushi: true }]);
    callAllies('wave');
    rm.nextAt = 1; setIntensity(1); spawnWave(rm);
    return;
  }
  // 周回が進むと、部屋ごとに編成の「型」が変わる（群れ・弓兵の一斉射撃・突撃・精鋭が率いる）
  const theme = ch > 0 ? pickTheme(variety(), run.pool) : 'mixed';
  if (theme !== 'mixed') setTimeout(() => { if (G.run === run && run.room === rm) UI.toast(THEME_TOAST[theme], 2.6); }, 600);
  for (let w = 0; w < nWaves; w++) {
    const n = Math.max(2, 3 + Math.floor(ch * 0.6) + t + w + (first ? -1 : 0) - (run.mode === 'main' && ch > 0 ? Math.floor(aidLv() / 2) : 0));
    const wave = composeWave(theme, n, run.pool);
    if (vow('horde')) for (let k = 0, extra = Math.ceil(wave.length * 0.3); k < extra; k++) wave.push(pick(run.pool));
    // 重い敵は少なめに
    const heavy = wave.filter(x => x === 'ogre').length; if (heavy > 1) for (let k = 0, h = 0; k < wave.length; k++) if (wave[k] === 'ogre' && ++h > 1) wave[k] = run.pool[0];
    run.waveQ.push(wave);
  }
  // 魔物の総数が多いときは、絆のある仲間が助けに来やすい
  if (run.chapter > 0) callAllies(run.waveQ.reduce((a, w) => a + w.length, 0) >= 22 ? 'big' : 'wave');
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
    if (typeof type === 'object' && type.nushi) { // 狩場のヌシ：大きく、しぶとい
      const e = new Enemy(type.type, pts[i].x, pts[i].z, { hpMul: D.hpMul * 4, dmgMul: D.dmgMul * 1.2, scale: 1.4 });
      e.nushi = true; e.T = { ...e.T, name: run.huntDef.nushiName, xp: e.T.xp * 4, cr: e.T.cr * 5 };
      G.enemies.push(e); UI.bossBar(e); setIntensity(2);
      UI.toast(`ヌシ「${run.huntDef.nushiName}」が現れた！`, 3); sfx('boom_low'); G.shake = 0.4;
      if (i === wave.length - 1) run.pending--;
      return;
    }
    const forced = typeof type === 'object' ? type.elite : null; if (typeof type === 'object') type = type.type;
    const elite = forced || (Math.random() < D.eliteChance ? pick(eliteKinds()) : null);
    const e = new Enemy(type, pts[i].x, pts[i].z, { hpMul: D.hpMul, dmgMul: D.dmgMul, elite, speedMul: D.speedMul || 1 });
    G.enemies.push(e);
    sfx(i % 3 === 0 ? 'growl' : 'estep', e.pan(), 0.6);
    if (i === wave.length - 1) run.pending--;
  }, 200 + i * 260));
  if (run.waveQ.length === 0 && run.mode !== 'hunt') UI.toast('最後の波');
  else if (run.mode === 'hunt' && run.waveQ.length === 1) UI.toast('最後の群れ。このあとヌシが来る');
}

function clearRoom(rm) {
  const run = G.run, L = G.level;
  rm.state = 'clear'; run.room = null;
  dismissRoomAllies();
  // 危ないところを助けてくれた剣士と、ここで知り合う
  if (run.meetGarde) { run.meetGarde = false; meet('garde'); const A = ALLIES.garde; UI.banner(A.name, A.sub, ['「銃なんざ性に合わねえ。だが、あんたの腕は認めてやるよ」', '冒険者ギルドの仲間になった。']); }
  if (run.mode === 'hunt') { sfx('ok'); setIntensity(0); setTimeout(() => whenPlaying(run, huntClear), 1800); return; }
  if (rm.exit) L.setGate(rm.exit, true);
  if (rm.entry) L.setGate(rm.entry, true);
  sfx('gate'); sfx('ok');
  setIntensity(0);
  if (run.mode === 'main' && run.chapter > 0 && aidLv() >= 1 && G.player && !G.player.dead) { G.player.heal(G.player.maxHp * 0.08 * aidLv()); } // ギルドの加護：部屋を片付けると体力が戻る
  if (rm.type === 'shrine') {
    const fi = run.chapter - 1;
    if (!S.fragments.includes(fi)) { S.fragments.push(fi); run.frags.push(fi); }
    if (rm.gem) { rm.gem.visible = false; rm.halo.visible = false; }
    sfx('levelup'); UI.fragment(S.fragments.length);
    run.shrineElite = false;
  } else UI.toast('門が開いた');
  if (run.mode === 'main' && run.chapter > 0 && (rm.type === 'combat' || rm.type === 'shrine')) { run.boonPending++; run.boonT = 1.3; }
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
  // 頭対策の段階：周回するほど増える。終盤のボス（将軍・魔王・邪神）は一段上
  const headTier = Math.max(0, Math.min(4, t + (type === 'general' || type === 'king' || type === 'ashgod' ? 1 : 0)) - (run.mode === 'main' && aidLv() >= 3 ? 1 : 0));
  const boss = new Enemy(type, bx, bz, { hpMul: (1 + t * 0.25) * (run.mode === 'main' ? AID.hp() : 1), dmgMul: (1 + t * 0.12) * (run.mode === 'main' ? AID.dmg() : 1), headTier });
  G.enemies.push(boss); run.boss = boss;
  callAllies('boss'); // ボス戦では、絆のある仲間が駆けつけてくれる
  play(type === 'king' || type === 'ashgod' ? 'final' : 'boss', 2);
  sfx('boom_low'); G.shake = 0.6;
  const line = bossLine(type, S.clears);
  UI.bossIntro(line[0], line[1]);
  UI.bossBar(boss);
}

on('bossPhase', e => { UI.toast(e.T.name + 'の様子が変わった！'); });

// ---------- 倒したとき ----------
on('kill', (e, o) => {
  const run = G.run; if (!run) return;
  if (e.isTarget) return;
  if (o && o.selfdestruct) return; // 爆弾小鬼の自爆は、倒したことにしない（避けただけで報酬が出ないように）
  if (!e.isBoss && run.mode !== 'drill' && Math.random() < 0.06 && performance.now() - (G.quipT || 0) > 12000) { const q = enemyQuip(e.type, S.clears); if (q) { G.quipT = performance.now(); emit('allySay', e.T.name, '#e06060', '「' + q + '」'); } }
  run.kills++; S.kills++;
  const t = tier(), hr = run.mode === 'hunt' ? HUNT_RATE : { cr: 1, xp: 1 };
  const cr = Math.round(e.T.cr * (1 + t * 0.25) * (e.elite ? 2.5 : 1) * hr.cr * (run.endless ? 1 / (1 + Math.max(0, (run.wave || 1) - 20) * 0.05) : 1) * (1 + bn('gold') * 0.2) * vowReward() * (run.mode === 'main' ? AID.cr() : 1));
  const xp = Math.round(e.T.xp * (1 + t * 0.2) * (e.elite ? 2 : 1) * hr.xp * (1 + bn('xp') * 0.15) * vowReward() * (run.mode === 'main' ? AID.xp() : 1));
  const ulting = !!(G.player && G.player.ulting);
  if (bn('leech') && G.player && !G.player.dead && !ulting) G.player.heal(2 * bn('leech'));
  // 連続撃破（チェイン）：4秒以内に次を倒すと続く。続くほど魂晶に上乗せがつき、節目で体力が少し戻る
  // ルーンゲージ：倒すと貯まる（精鋭・大型ほど多い）。満ちたら必殺「ルーンブレイド」を放てる
  if (G.player && !G.player.dead && !e.isBoss && !ulting && run.mode !== 'drill') {
    const was = run.rune || 0; run.rune = Math.min(100, was + (e.elite ? 14 : e.T.heavy ? 9 : 5)); emit('rune');
    if (was < 100 && run.rune >= 100) { UI.toast(G.isTouch ? 'ルーンゲージが満ちた！ 「ルーン」ボタンで必殺' : 'ルーンゲージが満ちた！ C キーで必殺', 3); sfx('levelup', 0, 0.6); }
  }
  if (G.player && !G.player.dead && run.mode !== 'drill') {
    run.chain = (run.chain || 0) + 1; run.chainT = 4.2; run.chainMax = Math.max(run.chainMax || 0, run.chain);
    const bonus = Math.round(Math.min(6, Math.floor(run.chain / 5)) * hr.cr * (1 + bn('gold') * 0.2) * vowReward());
    if (bonus) { run.crystals += bonus; run.chainBonus = (run.chainBonus || 0) + bonus; }
    const MS = { 5: '連撃', 10: '猛攻', 15: '無双', 20: '覇王', 30: '伝説', 40: '神域' };
    if (MS[run.chain]) { UI.chainMilestone(MS[run.chain]); G.player.heal(G.player.maxHp * 0.06); sfx('levelup', 0, 0.5); }
    UI.chain(run.chain, run.chainT);
    if (e.T.heavy && !e.isBoss) G.player.hitStop = Math.max(G.player.hitStop, 0.09);
  }
  if (e.nushi) UI.bossBar(null);
  // 依頼の掲示板
  countKill(e.type, !!e.elite).forEach(b => { UI.toast(`依頼達成：${bountyName(b)}（◆${b.cr}・GP +${b.pts}）`, 3); gp(b.pts); });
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
    if (pl && S.tree.a4 && !ulting) pl.skillCDs.forEach((c, i) => pl.skillCDs[i] = Math.max(0, c - 0.5));
  }
  UI.refreshHUD();
  if (e.isBoss) bossDown(e);
});

on('spawnMinion', (type, x, z, opt) => {
  const L = G.level; if (!L || !G.run) return;
  const p = { x, z }; L.collide(p, 0.6);
  if (L.blocked(p.x, p.z)) return;
  const D = difficulty();
  const e = new Enemy(type, p.x, p.z, { hpMul: D.hpMul * (opt.hpMul || 1), dmgMul: D.dmgMul, speedMul: D.speedMul || 1, scale: opt.scale, elite: G.run.shrineElite && G.run.room && G.run.room.shrine ? pick(ELITES) : null });
  G.enemies.push(e);
});

function bossDown(e) {
  const run = G.run, L = G.level;
  run.boss = null; UI.bossBar(null);
  G.slowT = 1.8; G.slowK = 0.22; // 決着の瞬間は、時間をゆっくりにして見せる
  run.bossKills.push(e.type);
  gp(12 + 6 * run.chapter);
  // 一緒にボスを倒した仲間とは、絆が一気に深まる
  G.allies.forEach(a => { if (a.alive) { const up = addBond(a.id, 3); if (up) { a.tier = bondTier(a.id); a.roomsLeft++; } a.say(up ? LINES[a.id].up[a.tier] : pick(LINES[a.id].win)); } });
  UI.bossIntro(e.T.name, bossDefeatLine(e.type, S.clears), true);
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
    run: { startChapter: run.startChapter, crystals: run.crystals, xp: run.xp, kills: run.kills, time: run.time, levelUps: run.levelUps, frags: run.frags, bossKills: run.bossKills, boons: run.boons, vows: run.vows, boonPending: run.chapter + 1 > 1 ? 1 : 0 }, date: Date.now(), suspended: false };
  save();
  G.mode = 'result';
  UI.chapterResult(run, () => loadChapter(run.chapter + 1, false));
}

// 出撃の終わり（kind：'clear' / 'true' / 'dead' / 'retreat'）
export function finishRun(kind) {
  const run = G.run; if (!run || (run.over && run.mode !== 'drill')) return;
  if (run.mode === 'hunt') return huntEnd(kind);
  if (run.mode === 'drill') { emit('toCamp'); return; }
  run.over = true;
  S.checkpoint = null;
  let keep = kind === 'dead' || kind === 'retreat' ? 0.5 : 1;
  if (keep < 1 && S.insured) { keep = 1; S.insured = false; run.insuredUsed = true; } // 冒険者保険：魂晶が全部残る
  const gained = Math.round(run.crystals * keep);
  S.crystals += gained;
  if (kind === 'dead') S.deaths++;
  if (run.chapter > 0 && kind === 'dead') S.fails = Math.min(8, (S.fails || 0) + 1);
  const newFrags = [];
  if (kind === 'clear' || kind === 'true') {
    gp(kind === 'true' ? 80 : 40);
    S.clears++; S.fails = 0;
    UNLOCKS.filter(u => u.at === S.clears).forEach(u => guild().news.push(`周回${S.clears}回の祝い：「${u.name}」が使えるようになった。${u.desc}`));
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
  if (!G.run || G.run.over) return;
  if (G.run.mode === 'main') { S.checkpoint = null; save(); } // 倒れたあとに読み込み直して、やり直せないように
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
  update(dt) {
    // 訓練場の的は、しばらくすると消えて別の場所に移る
    if (this.life !== undefined && this.alive) { this.life -= dt; if (this.life <= 0) { this.alive = false; this.expired = true; G.scene.remove(this.mesh); } }
    return this.alive;
  }
  sphere(which) { const s = which === 'head' ? this.T.head : this.T.body; return { x: this.x, y: s.y, z: this.z, r: s.r }; }
  damage(d, o) {
    if (!this.alive) return false;
    if (this.kind === 'dummy' && !o.melee) { FX.impact(this.x, 1.2, this.z, 0xc8a860, 4); return false; }
    if (this.strict && !o.crit) { FX.impact(this.x, this.T.body.y, this.z, 0xffffff, 4); UI.toast('頭（光る玉）を狙え'); return false; }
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
  if (G.run && G.run.mode === 'drill') { drillHit(t); return; }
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

// ============================================================
//  ギルド：狩場・訓練場・仲間
// ============================================================
// GP を足し、ランクが上がったら知らせる
function gp(n) {
  const up = addPts(n);
  if (up) { UI.banner(`ギルドランク ${up.id}`, `RANK UP ― ${up.name}`, [up.perk]); sfx('levelup'); }
}

// 狩場や訓練場の場所を組み立てて入る
function enterField(place, opts, song) {
  teardown();
  const L = G.level = new Level(place, opts);
  L.build(G.scene); warmEnemies();
  L.rooms.forEach(rm => { if (rm.type !== 'start' && rm.exit) L.setGate(rm.exit, false); });
  const prev = G.player;
  G.player = new Player(L.start);
  if (prev) prev.dispose();
  UI.chain(0, 0); G.slowT = 0; emit('rune');
  FX.setAmbient(L.theme.ambient);
  G.mode = 'play'; G.enemyTime = 1; G.enemyTimeT = 0;
  resetInput();
  play(song, 0);
  UI.showHUD(true);
  UI.refreshHUD();
  UI.objective(null);
}

// ---------- 狩場 ----------
export function startHunt(id) {
  const H = HUNTS.find(h => h.id === id); if (!H) return;
  G.run = { mode: 'hunt', rune: 0, endless: !!H.endless, wave: 0, boons: {}, vows: {}, hunt: id, huntDef: H, chapter: 1 + HUNTS.indexOf(H), diff: H.diff, crystals: 0, xp: 0, kills: 0, time: 0, levelUps: 0, frags: [], bossKills: [], waveQ: [], pending: 0 };
  enterField({ theme: H.theme }, { layout: 'hunt', seed: (Math.random() * 1e9) | 0 }, H.song);
  G.run.pool = H.pool;
  UI.banner(H.name, H.sub, [H.desc]);
  const g = guild();
  // 出来事：古の地下墓に取り残された聖女を守る
  if (id === 'crypt' && !met('milia')) {
    G.run.escort = summon('milia', 'run', true);
    setTimeout(() => { if (G.run && G.run.escort) UI.banner('聖女を守り抜け', 'ESCORT THE SAINT', ['「どなたか……そこにいらっしゃるのですか？」', '魔物に追われた聖女が、地下墓に取り残されていた。']); }, 3500);
  }
  // ランク C から：指名した仲間が、狩場のあいだずっと一緒に戦う
  if (g.partner && met(g.partner) && rankIndex() >= 3) summon(g.partner, 'run');
}
// 一時停止中などは待って、遊んでいる最中に処理する（古い出撃への予約は捨てる）
function whenPlaying(run, fn, allowOver, tries = 0) {
  if (G.run !== run || (run.over && !allowOver)) return;
  if (G.mode === 'play') return fn();
  if (tries < 400) setTimeout(() => whenPlaying(run, fn, allowOver, tries + 1), 300);
}
// ---------- 終わらぬ闘技場 ----------
function arenaWave() {
  const run = G.run, H = run.huntDef; if (!run || !run.room) return;
  run.wave = (run.wave || 0) + 1; run.arenaRest = false;
  const w = run.wave, n = Math.min(16, 3 + Math.ceil(w * 1.1));
  const pool = H.pool.slice(0, Math.min(H.pool.length, 4 + Math.floor(w / 2)));
  const wave = []; for (let k = 0; k < n; k++) wave.push(pick(pool));
  const heavy = wave.filter(x => x === 'ogre').length; if (heavy > 2) for (let k = 0, h = 0; k < wave.length; k++) if (wave[k] === 'ogre' && ++h > 2) wave[k] = 'goblin';
  if (w % 5 === 0) wave.push({ type: pick(['ogre', 'knight']), nushi: true });
  run.waveQ = [wave]; run.pending = 0;
  if (w % 5 === 0) callAllies('boss'); else if (n >= 12) callAllies('big');
  UI.objective(`第 ${w} 波`, true); UI.toast(w % 5 === 0 ? `第 ${w} 波　覇者が現れた！` : `第 ${w} 波`, 2.2);
  sfx(w % 5 === 0 ? 'boom_low' : 'gate');
  spawnWave(run.room);
}
function arenaCleared() {
  const run = G.run, pl = G.player;
  UI.toast(`第 ${run.wave} 波　突破`, 2.2); sfx('ok');
  if (pl && !pl.dead) { pl.heal(pl.maxHp * 0.18); const c = G.level.roomCenter(run.room); dropOrb(c.x, c.z, 'hp', 20); }
  if (run.wave % 3 === 0) G.allies.forEach(a => { if (a.alive) addBond(a.id, 1); }); // 闘技場でも、一緒に戦った絆は深まる
  if (run.wave % 3 === 0) { run.boonPending = (run.boonPending > 0 ? run.boonPending : 0) + 1; run.boonT = 0.8; }
}

function huntClear() {
  const run = G.run; if (!run || run.over || (G.player && G.player.dead)) return;
  run.over = true;
  const H = run.huntDef, g = guild();
  const rec = g.hunts[H.id] || (g.hunts[H.id] = { clears: 0, best: 0 });
  const first = rec.clears === 0;
  rec.clears++; if (!rec.best || run.time < rec.best) rec.best = run.time;
  const pts = H.pts * (first ? 2 : 1);
  let metSaint = false;
  if (run.escort) { if (run.escort.alive) { meet('milia'); metSaint = true; } run.escort = null; }
  G.allies.forEach(a => { if (a.alive) addBond(a.id, 2); }); // 狩場を一緒に踏破した仲間との絆
  S.crystals += run.crystals; save();
  gp(pts);
  G.mode = 'result';
  UI.huntResult({ kind: 'clear', run, gained: run.crystals, pts, first, metSaint, H });
}
function huntEnd(kind) {
  const run = G.run; if (!run || run.over) return;
  run.over = true;
  // 倒れたら魂晶は半分。自分で退いたら全部持ち帰れる（狩場は本筋より実入りが少ないぶん）。闘技場は、倒れるまで戦うのが普通なので、全部持ち帰れる
  let hk = kind === 'dead' ? (run.endless ? 0.8 : 0.5) : 1;
  if (hk < 1 && S.insured) { hk = 1; S.insured = false; run.insuredUsed = true; }
  const gained = Math.round(run.crystals * hk);
  S.crystals += gained; if (kind === 'dead') S.deaths++;
  let pts = 0, best = false, prevBest = 0;
  const reached = run.endless ? Math.max(0, (run.wave || 0) - (run.arenaRest ? 0 : 1)) : 0; // 突破した波（いま戦っている波は数えない）
  if (run.endless) {
    const g = guild(), rec = g.hunts[run.hunt] || (g.hunts[run.hunt] = { clears: 0, best: 0 });
    prevBest = rec.wave || 0; rec.clears++;
    if (reached > prevBest) { pts = (reached - prevBest) * 4; rec.wave = reached; best = true; }
  }
  save();
  if (pts) gp(pts);
  UI.objective(null); UI.bossBar(null);
  G.mode = 'result'; UI.showHUD(false);
  play('gameover', 0);
  UI.huntResult({ kind, run, gained, pts, best, prevBest, reached, H: run.huntDef });
}

// ---------- 危ないときに駆けつける ----------
function rescueCheck() {
  const run = G.run, pl = G.player;
  if (run.rescued || run.mode === 'drill' || run.chapter === 0 && run.mode === 'main') return;
  if (!run.room || run.room.state !== 'active' || pl.dead || pl.hp > pl.maxHp * 0.35) return;
  run.rescued = true;
  let id = null;
  if (!met('garde') && (S.runs >= 1 || run.mode === 'hunt')) { id = 'garde'; run.meetGarde = true; }
  else {
    const free = metList().filter(k => !G.allies.some(a => a.id === k && a.alive));
    if (free.length && Math.random() < (rankIndex() >= 5 ? 0.85 : 0.55)) id = pick(free);
  }
  if (!id) return;
  summon(id, 'room', true);
  const A = ALLIES[id];
  const RESCUE = { garde: '「待たせたな！ あとは任せろ」', rine: '「……援護する。動かないで」', milia: '「いま、癒します！」' };
  UI.toast(`${A.name}：${run.meetGarde ? A.hello : RESCUE[id]}`, 3.5);
}

// ---------- 訓練場 ----------
export function startDrill(id) {
  const D = DRILLS.find(d => d.id === id); if (!D) return;
  G.run = { mode: 'drill', drill: id, drillDef: D, chapter: 0, crystals: 0, xp: 0, kills: 0, time: 0, levelUps: 0, frags: [], bossKills: [], waveQ: [], pending: 0, score: 0, ready: 3, left: D.time, objT: 0 };
  enterField({ theme: 'village' }, { layout: 'drill', seed: 4242 }, 'tutorial');
  G.noAssist = true; // 腕を磨く場所なので、照準の補助と自動射撃は切る
  UI.banner('訓練場　' + D.name, D.sub, [D.desc]);
}
function drillStep(dt) {
  const run = G.run, D = run.drillDef, pl = G.player, L = G.level, rm = L.rooms[0];
  if (run.over) return;
  if (run.ready > 0) {
    const before = Math.ceil(run.ready);
    run.ready -= dt;
    if (Math.ceil(run.ready) !== before && run.ready > 0) sfx('ui');
    UI.objective(run.ready > 0 ? `${D.name}　はじめまで ${Math.ceil(run.ready)}` : 'はじめ！', true);
    if (run.ready <= 0) sfx('gate');
    return;
  }
  run.left -= dt;
  run.objT -= dt;
  if (run.objT <= 0) { run.objT = 0.1; UI.objective(`${D.name}　残り ${Math.max(0, run.left).toFixed(1)} 秒　／　${run.score} ${D.unit}`, true); }
  // 的を出す
  const alive = targets.filter(t => t.alive).length;
  const want = D.id === 'head' ? 1 : 2;
  if (alive < want) {
    const x0 = rm.x0 * CELL, x1 = (rm.x1 + 1) * CELL, z0 = rm.y0 * CELL, z1 = (rm.y1 + 1) * CELL;
    let t;
    if (D.id === 'blade') {
      const a = pl.yaw + Math.PI + rand(-1.1, 1.1), r = rand(2.4, 5);
      const x = clamp(pl.pos.x + Math.sin(a) * r, x0 + 1.5, x1 - 1.5), z = clamp(pl.pos.z + Math.cos(a) * r, z0 + 1.5, z1 - 1.5);
      t = addTarget(x, 0, z, 'dummy'); t.life = 4.5;
    } else if (D.id === 'head') {
      t = addTarget(rand(x0 + 22, x1 - 3), rand(1.0, 2.2), rand(z0 + 3, z1 - 3), 'head'); t.strict = true; t.life = 6;
    } else {
      t = addTarget(rand(x0 + 14, x1 - 3), rand(1.0, 3.4), rand(z0 + 2, z1 - 2), 'ring'); t.life = rand(2.8, 4);
    }
  }
  if (run.left <= 0) drillEnd();
}
function drillHit(t) {
  const run = G.run; if (run.over || run.ready > 0) return;
  run.score++;
  sfx('ok', 0, 0.4);
}
function drillEnd() {
  const run = G.run; run.over = true;
  targets.forEach(t => { if (t.alive) { t.alive = false; G.scene.remove(t.mesh); } });
  UI.objective(null);
  sfx('levelup');
  const res = recordDrill(run.drill, run.score);
  if (res.up) UI.banner(`ギルドランク ${res.up.id}`, `RANK UP ― ${res.up.name}`, [res.up.perk]);
  setTimeout(() => whenPlaying(run, () => {
    G.mode = 'result'; UI.showHUD(false);
    UI.drillResult({ ...res, D: run.drillDef }, () => startDrill(run.drill));
  }, true), 900);
}


// ============================================================
//  ルーンの祝福（出撃のあいだだけ効く強化）
// ============================================================
function boonStep(dt) {
  const run = G.run; if (!run || !(run.boonPending > 0) || G.mode !== 'play') return;
  run.boonT -= dt;
  const busy = run.room && run.room.state === 'active' && !run.arenaRest;
  if (run.boonT <= 0 && !busy && !G.player.dead) openBoon();
}
function openBoon() {
  const run = G.run, choices = rollChoices(run.chapter);
  if (!choices.length) { run.boonPending = 0; return; }
  run.boonPending--; run.boonT = 0.8;
  G.mode = 'pick'; resetInput(); sfx('levelup');
  UI.openBoon(choices.map(id => ({ id, ...BOONS[id], have: bn(id) })), id => {
    const pl = G.player;
    run.boons[id] = (run.boons[id] || 0) + 1;
    if (id === 'hp') { pl.maxHp += 20; pl.heal(20); }
    if (id === 'dmg' || id === 'rate' || id === 'crit' || id === 'mag' || id === 'burst') pl.arsenal.refreshStats();
    UI.refreshHUD(); UI.toast(`${BOONS[id].name}　${BOONS[id].desc(run.boons[id])}`, 2.6);
    FX.burst(pl.pos.x, 1.2, pl.pos.z, 0xffe080, 36, 4, 0.3, 0.8); FX.ring(pl.pos.x, pl.pos.z, 1.6, 0xffe080, 0.8, 36);
    G.mode = 'play'; resetInput();
    if (G.run === run && !run.room && run.chapter > 0) checkpoint(run.lastRoomIdx || 0);
  });
}
