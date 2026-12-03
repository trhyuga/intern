// ============================================================
//  成長とセーブ：レベル・経験値・スキルツリー・武器と部品・魔道具・聖印・設定
// ============================================================
const KEY = 'ashen_save_v1';

// ---------- 武器（魔導銃） ----------
// dmg：1発の威力 rate：1秒あたりの発射数 mag：装弾数 reload：秒 spread：ばらつき（度）
// pellets：一度に出る弾 auto：押しっぱなしで連射 proj：弾が飛ぶ（爆発など） pierce：貫通
export const WEAPONS = {
  bow:     { name: '魔導連弩',   sub: 'ARC REPEATER', dmg: 30, rate: 3.2, mag: 12, reload: 1.5, spread: 0.6, pellets: 1, auto: true, range: 70, recoil: 1.3, color: 0x7fd8ff, sfx: 'shot_bow', cost: 0,
             desc: '扱いやすい連射式の弩。狙いが素直で、頭を狙えば大きな傷を与える。' },
  rifle:   { name: '魔導小銃',   sub: 'RUNE RIFLE',   dmg: 15, rate: 9,   mag: 30, reload: 1.8, spread: 1.6, pellets: 1, auto: true, range: 60, recoil: 0.7, color: 0xffd27f, sfx: 'shot_rifle', cost: 120,
             desc: '刻印弾を素早く撃ち出す。群れを押し返すのが得意。反動を抑えるには握りを。' },
  shotgun: { name: '散弾杖',     sub: 'SCATTER STAFF', dmg: 11, rate: 1.4, mag: 6,  reload: 2.2, spread: 7,   pellets: 9, auto: true, range: 22, recoil: 3.2, color: 0xff9a5a, sfx: 'shot_shotgun', cost: 180,
             desc: '近くの敵をまとめて吹き飛ばす。距離が離れると威力が落ちる。' },
  lance:   { name: '雷槍銃',     sub: 'THUNDER LANCE', dmg: 70, rate: 1.0, mag: 5,  reload: 2.4, spread: 0.2, pellets: 1, auto: false, range: 90, recoil: 3.8, color: 0xb48cff, sfx: 'shot_lance', cost: 260, pierce: true, chain: true,
             desc: '雷の槍で一直線に貫く。当たった敵から近くの敵へ雷が跳ねる。' },
  cannon:  { name: '聖火砲',     sub: 'HOLY CANNON',   dmg: 85, rate: 0.9, mag: 4,  reload: 2.6, spread: 0.5, pellets: 1, auto: false, range: 60, recoil: 4.5, color: 0xffe7a0, sfx: 'shot_cannon', cost: 340, proj: true, splash: 4.2,
             desc: '聖なる火の弾を撃ち、着弾した場所のまわりをまとめて焼き払う。' },
};
export const WEAPON_ORDER = ['bow', 'rifle', 'shotgun', 'lance', 'cannon'];
// 強化（Lv1→5）。1段ごとに威力が上がる
export const weaponLevelCost = lv => [0, 60, 140, 260, 420, 650, 900][lv] || 0;
// 武器の強化の上限：周回で伸びる（クリア3回で Lv6、6回で Lv7）
export const weaponMaxLv = () => 5 + (S.clears >= 3 ? 1 : 0) + (S.clears >= 6 ? 1 : 0);
export const weaponLevelMul = lv => 1 + (lv - 1) * 0.16;

// ---------- 部品 ----------
// 照準器・握り・弾倉ルーン・銃身・刻印。どの銃にも付け替えられる（持っていれば）
export const PARTS = {
  scope: [
    { id: 'scope0', name: 'なし', desc: '覗き込みは1.2倍。', zoom: 1.2, adsSpeed: 1.2, cost: 0 },
    { id: 'scope1', name: '水晶の照門', desc: '覗き込み1.6倍。素早く構えられる。', zoom: 1.6, adsSpeed: 1.4, cost: 80 },
    { id: 'scope2', name: '鷹目の遠眼鏡', desc: '覗き込み2.8倍。遠くの頭を撃ち抜く。構えは遅い。', zoom: 2.8, adsSpeed: 0.8, critBonus: 0.25, cost: 200 },
    { id: 'scope3', name: '魔眼の照門', desc: '覗き込み2.2倍で素早く構えられ、頭への一撃がさらに重い（+0.45）。', zoom: 2.2, adsSpeed: 1.6, critBonus: 0.45, cost: 260, unlock: 2 },
  ],
  grip: [
    { id: 'grip0', name: '革巻き', desc: '標準。', recoil: 1, spread: 1, cost: 0 },
    { id: 'grip1', name: '鋼の握り', desc: '反動を35%抑える。', recoil: 0.65, spread: 0.85, cost: 90 },
    { id: 'grip2', name: '竜骨の銃床', desc: '反動とばらつきを大きく抑える。', recoil: 0.45, spread: 0.6, cost: 220 },
    { id: 'grip3', name: '魔獣の腱', desc: '反動を大きく抑え、ばらつきもほとんど出ない。', recoil: 0.32, spread: 0.5, cost: 320, unlock: 3 },
  ],
  mag: [
    { id: 'mag0', name: '素のルーン', desc: '標準。', magMul: 1, elem: null, cost: 0 },
    { id: 'mag1', name: '大容量の弾倉', desc: '装弾数+50%。', magMul: 1.5, elem: null, cost: 100 },
    { id: 'mag2', name: '炎のルーン', desc: '当てた敵を燃やす（少しずつ傷が増える）。', magMul: 1, elem: 'fire', cost: 160 },
    { id: 'mag3', name: '氷のルーン', desc: '当てた敵の動きを鈍らせる。', magMul: 1, elem: 'ice', cost: 160 },
    { id: 'mag4', name: '雷のルーン', desc: '当てた敵から、近くの敵へ雷が跳ねる（1発につき1回）。', magMul: 1, elem: 'shock', cost: 300, unlock: 2 },
    { id: 'mag5', name: '毒のルーン', desc: '当てた敵を毒で蝕む（長く、強く傷が増える）。装弾数+20%。', magMul: 1.2, elem: 'poison', cost: 340, unlock: 4 },
  ],
  barrel: [
    { id: 'barrel0', name: '標準銃身', desc: '標準。', dmg: 1, rate: 1, cost: 0 },
    { id: 'barrel1', name: '長銃身', desc: '威力+18%、連射は少し遅い。', dmg: 1.18, rate: 0.92, cost: 110 },
    { id: 'barrel2', name: '双子の銃身', desc: '連射+25%、威力は少し下がる。', dmg: 0.9, rate: 1.25, cost: 150 },
    { id: 'barrel3', name: '長銃身・改', desc: '威力+35%、連射はさらに遅くなる。', dmg: 1.35, rate: 0.85, cost: 360, unlock: 3 },
    { id: 'barrel4', name: '連撃の銃身', desc: '連射+50%、威力は下がる。', dmg: 0.8, rate: 1.5, cost: 380, unlock: 5 },
  ],
  engrave: [
    { id: 'eng0', name: 'なし', desc: '刻印なし。', cost: 0 },
    { id: 'eng1', name: '吸命の刻印', desc: '倒した敵の命を少し吸う（HP+4）。', lifesteal: 4, cost: 180 },
    { id: 'eng2', name: '会心の刻印', desc: '頭への一撃がさらに重くなる（+40%）。', crit: 0.4, cost: 200 },
    { id: 'eng3', name: '連鎖の刻印', desc: '倒した敵が小さく爆ぜ、周りを巻き込む。', burst: true, cost: 260 },
    { id: 'eng4', name: '追撃の刻印', desc: '頭への一撃がさらに重くなり（+60%）、倒すと少し癒える。', crit: 0.6, lifesteal: 2, cost: 420, unlock: 4 },
    { id: 'eng5', name: '英雄の刻印', desc: 'すべての威力+15%、倒した敵が爆ぜる。', allDmg: 1.15, burst: true, cost: 600, unlock: 6 },
  ],
};
export const PART_SLOTS = [['scope', '照準器'], ['grip', '握り'], ['mag', '弾倉ルーン'], ['barrel', '銃身'], ['engrave', '刻印']];

// ---------- 魔道具（スキル） ----------
export const SKILLS = {
  heal:    { name: '癒しの聖水', icon: '✚', cd: 22, desc: 'HPを40%回復する。', cost: 0 },
  shield:  { name: '守りの結界', icon: '◈', cd: 18, desc: '5秒間、受ける傷を大きく減らし、敵の弾を弾く。', cost: 0 },
  flash:   { name: '閃光の護符', icon: '✺', cd: 16, desc: '目の前の敵を3秒間ひるませる。', cost: 120 },
  time:    { name: '時の砂時計', icon: '⧗', cd: 30, desc: '6秒間、周りの時の流れを遅くする。', cost: 220 },
  thunder: { name: '雷霆の杖',   icon: 'ϟ', cd: 24, desc: '周りの敵すべてに雷を落とす。', cost: 260 },
  // 周回で解放される魔道具
  gale:    { name: '疾風の護符', icon: '≋', cd: 26, desc: '7秒間、動きが速くなり、連射も速くなる。弾倉もすぐ満タンになる。', cost: 160, unlock: 1 },
  meteor:  { name: '流星の杖',   icon: '☄', cd: 32, desc: '近くの敵の足もとに、すこし遅れて星が降る（広い範囲に大きな傷）。', cost: 300, unlock: 2 },
  spring:  { name: 'ルーンの泉', icon: '❖', cd: 40, desc: 'ルーンゲージが一気に貯まり、体力も少し戻る。', cost: 360, unlock: 3 },
  freeze:  { name: '氷結の護符', icon: '❄', cd: 28, desc: '周りの敵を凍らせ、長く動きを止めて、遅くする。', cost: 280, unlock: 4 },
};
export const SKILL_ORDER = ['heal', 'shield', 'flash', 'time', 'thunder', 'gale', 'meteor', 'spring', 'freeze'];

// 周回（クリアの回数）で解放されるもの一覧。解放されたら、ギルドの知らせでも教える
export const UNLOCKS = [
  { at: 1, name: '疾風の護符（魔道具）', desc: '武器と魔道具の店に並ぶ' },
  { at: 1, name: 'ルーンの継承', desc: '出撃の前に、祝福をひとつ持ち込める（◆80）' },
  { at: 1, name: '酒場の噂', desc: 'ギルドで、噂話や攻略のヒントが聞ける' },
  { at: 2, name: '魔眼の照門・雷のルーン', desc: '新しい武器の部品' },
  { at: 2, name: '流星の杖（魔道具）', desc: '敵の足もとに星を降らせる' },
  { at: 2, name: '精鋭討伐の依頼', desc: 'ギルドの掲示板に、精鋭の依頼が出る' },
  { at: 3, name: '魔獣の腱・長銃身・改', desc: '新しい武器の部品' },
  { at: 3, name: '武器の強化 Lv6', desc: '強化の上限が伸びる' },
  { at: 3, name: '冒険者保険', desc: '倒れても魂晶が全部残る（出撃前に◆60）' },
  { at: 3, name: 'ルーンの泉（魔道具）', desc: 'ルーンゲージが一気に貯まる' },
  { at: 4, name: '毒のルーン・追撃の刻印', desc: '新しい武器の部品' },
  { at: 4, name: '氷結の護符（魔道具）', desc: '周りの敵を凍らせる' },
  { at: 4, name: '継承の枠が2つに', desc: '祝福を2つ持ち込める' },
  { at: 5, name: '連撃の銃身', desc: '新しい武器の部品' },
  { at: 6, name: '英雄の刻印', desc: '新しい武器の部品' },
  { at: 6, name: '武器の強化 Lv7', desc: '強化の上限がさらに伸びる' },
  { at: 7, name: '継承の枠が3つに', desc: '祝福を3つ持ち込める' },
  { at: 8, name: '魔物の顔ぶれが最大に', desc: '章ごとに9組、すべての魔物が出る' },
];

// ---------- スキルツリー（3系統×5段） ----------
export const TREE = {
  sword: { name: '剣技', color: '#ff8a6a', nodes: [
    { id: 's1', name: '鋭い刃', desc: '剣の威力+30%。' },
    { id: 's2', name: '弾き返し', desc: '剣で敵の弾を弾けるようになる（振った瞬間）。' },
    { id: 's3', name: '回避斬り', desc: '回避の直後の剣は威力2倍。' },
    { id: 's4', name: '剣の舞', desc: '剣の振りが30%速くなり、届く範囲が広がる。' },
    { id: 's5', name: '断罪の一閃', desc: '剣でとどめを刺すと、魔道具の待ち時間が2秒縮む。' },
  ] },
  arcane: { name: '魔導', color: '#9a8cff', nodes: [
    { id: 'a1', name: '魔力の泉', desc: '魔道具の待ち時間-15%。' },
    { id: 'a2', name: '結界の心得', desc: '結界と聖水の効果+40%。' },
    { id: 'a3', name: '第二の器', desc: '体力の最大値+30。' },
    { id: 'a4', name: '魔力の循環', desc: '敵を倒すたびに魔道具の待ち時間が0.5秒縮む。' },
    { id: 'a5', name: '聖印の加護', desc: '一度だけ、倒れてもHP50%で立ち上がる（出撃ごと）。' },
  ] },
  gun: { name: '射撃', color: '#7fd8ff', nodes: [
    { id: 'g1', name: '素早い装填', desc: '装填の時間-25%。' },
    { id: 'g2', name: '急所の見切り', desc: '頭への一撃+25%。' },
    { id: 'g3', name: '反動の制御', desc: '反動とばらつき-20%。' },
    { id: 'g4', name: '魔弾の充填', desc: '敵を倒すと、弾倉に弾が2発戻る。' },
    { id: 'g5', name: '狩人の集中', desc: '覗き込み中の威力+20%。' },
  ] },
};

// ---------- 章 ----------
export const CHAPTERS = [
  { id: 0, name: '序章　燃える村', sub: 'PROLOGUE', theme: 'village', song: 'tutorial' },
  { id: 1, name: '第一章　落ちた城下町', sub: 'CHAPTER I — THE FALLEN CITY', theme: 'city', song: 'ch1', boss: 'golem' },
  { id: 2, name: '第二章　嘆きの墓所', sub: 'CHAPTER II — CATACOMBS OF LAMENT', theme: 'crypt', song: 'ch2', boss: 'lich' },
  { id: 3, name: '第三章　黒き森', sub: 'CHAPTER III — THE BLACK FOREST', theme: 'forest', song: 'ch3', boss: 'beast' },
  { id: 4, name: '第四章　魔族の城塞', sub: 'CHAPTER IV — FORTRESS OF THE FIENDS', theme: 'fortress', song: 'ch4', boss: 'general' },
  { id: 5, name: '終章　深淵の玉座', sub: 'FINAL — THRONE OF THE ABYSS', theme: 'abyss', song: 'ch5', boss: 'king' },
];

// ---------- 経験値 ----------
export const xpNeed = lv => Math.round(80 + lv * 55 + lv * lv * 6);

function fresh() {
  return {
    v: 1,
    level: 1, xp: 0, sp: 0, crystals: 0,
    tree: {},                        // ノードid → true
    weapons: { bow: 1 },             // 持っている銃 → 強化段階
    parts: { scope0: 1, grip0: 1, mag0: 1, barrel0: 1, eng0: 1 },
    build: {},                       // 銃ごとの部品
    loadout: ['bow', null],          // 持ち込む2丁
    skills: { heal: 1, shield: 1 },  // 持っている魔道具
    skillLoadout: ['heal', 'shield'],
    fragments: [],                   // 聖印の欠片（0〜6）
    clears: 0, trueClear: false,
    heirs: [], insured: false, fails: 0,       // 継承の祝福（次の出撃に持ち込む）／冒険者保険
    vows: {},                        // 次の出撃で選んでいる誓約
    runs: 0, deaths: 0, kills: 0, bestChapter: 0, reached: 1,
    seenOpening: false, tutorialDone: false,
    loreSeen: [],
    checkpoint: null,                // 出撃の途中の記録（部屋を片付けるたびに更新）
    settings: { gyro: false, gyroSens: 1.0, gyroInvert: false, lookSens: 1.0, autoFire: true, aimAssist: 0.6, quality: 'auto', vibrate: true, wake: true, silentPlay: false, fullscreen: true, homeGuideSeen: false },
  };
}

export let S = load();

function merge(d) { const f = fresh(); return { ...f, ...d, settings: { ...f.settings, ...(d.settings || {}) } }; }
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (d && d.v === 1) return merge(d);
  } catch (e) { }
  return fresh();
}
// 保存。容量が足りないなどで失敗したら false
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { return false; } }
export function reset() { const st = S.settings; S = fresh(); S.settings = st; save(); return S; }

// ---------- 記録の枠（自動セーブとは別に、好きなときに保存できる） ----------
export const SLOTS = 3;
const slotKey = n => KEY + '_slot' + n;
export function slotData(n) {
  try { const d = JSON.parse(localStorage.getItem(slotKey(n)) || 'null'); return d && d.profile && d.profile.v === 1 ? d : null; } catch (e) { return null; }
}
// 枠の見出し（レベル・クリア・聖印・中断中の出撃・保存した日時）
export function slotInfo(p) {
  if (!p) return null;
  const cp = p.checkpoint;
  return { level: p.level, clears: p.clears, frags: (p.fragments || []).length, crystals: p.crystals, trueClear: !!p.trueClear,
    run: cp ? CHAPTERS[cp.chapter].name : null };
}
export function saveSlot(n) {
  try { localStorage.setItem(slotKey(n), JSON.stringify({ profile: S, date: Date.now() })); return true; } catch (e) { return false; }
}
// 枠から読み込む（設定はいまのものを残す）
export function loadSlot(n) {
  const d = slotData(n); if (!d) return false;
  const st = S.settings; S = merge(d.profile); S.settings = st; save(); return true;
}
// ---------- 記録の書き出し・読み込み（ホーム画面のアプリと Safari のあいだで記録を移すため） ----------
export function exportCode() {
  const json = JSON.stringify({ app: 'ashen', profile: { ...S, checkpoint: null } });
  return 'ASHEN1:' + btoa(unescape(encodeURIComponent(json)));
}
export function importCode(code) {
  try {
    const t = String(code || '').trim(); if (!t.startsWith('ASHEN1:')) return false;
    const d = JSON.parse(decodeURIComponent(escape(atob(t.slice(7)))));
    if (!d || d.app !== 'ashen' || !d.profile || d.profile.v !== 1) return false;
    const st = S.settings; S = merge(d.profile); S.settings = st; save(); return true;
  } catch (e) { return false; }
}
export function deleteSlot(n) { try { localStorage.removeItem(slotKey(n)); } catch (e) { } }

export const has = id => !!S.tree[id];

export function buildOf(w) {
  const b = S.build[w] || {};
  return { scope: b.scope || 'scope0', grip: b.grip || 'grip0', mag: b.mag || 'mag0', barrel: b.barrel || 'barrel0', engrave: b.engrave || 'eng0' };
}
export const partById = id => { for (const k in PARTS) { const p = PARTS[k].find(x => x.id === id); if (p) return p; } return null; };

// 経験値を足して、上がったレベルの数を返す
export function addXP(n) {
  S.xp += n; let up = 0;
  while (S.xp >= xpNeed(S.level)) { S.xp -= xpNeed(S.level); S.level++; S.sp++; up++; }
  return up;
}

// ツリーのノードが取れるか（同じ系統の一つ前を持っていること）
export function canLearn(branch, i) {
  const n = TREE[branch].nodes[i];
  if (S.tree[n.id]) return false;
  if (i > 0 && !S.tree[TREE[branch].nodes[i - 1].id]) return false;
  return S.sp >= nodeCost(i);
}
export const nodeCost = i => [1, 1, 2, 2, 3][i];

// 周回の段階（敵の種類・強さが増えていく）
export const tier = () => Math.min(3, S.clears);
// 魔物の多様さの段階：周回するほど増え続ける（強さの段階 tier とは別。強さは3で頭打ち、種類と編成は8まで広がる）
export const variety = () => Math.min(8, S.clears);

// ギルドの加護：クリアできずに倒れ（または退き）続けると、段が上がって助けが入る。クリアすると 0 に戻る
// 段ごとに：経験値+15%・魂晶+10%、魔物の体力-4%・攻撃-6%（下限あり）。2段から祝福を1つ、4段から2つ持って出撃。3段から全ボスの頭守りが一段ゆるむ・ルーンゲージ満タンで出撃
export const aidLv = () => Math.min(5, Math.max(0, S.fails || 0));
export const AID = {
  xp: () => 1 + aidLv() * 0.15,
  cr: () => 1 + aidLv() * 0.10,
  hp: () => 1 - aidLv() * 0.04,
  dmg: () => 1 - aidLv() * 0.06,
  boons: () => aidLv() >= 4 ? 2 : aidLv() >= 2 ? 1 : 0,
};
