// ============================================================
//  ルーンの祝福：出撃のあいだだけ効く強化（ローグライトの要）
//  ・部屋を片付けるたび、章のボスを倒した次の章の始めに、3つの中から1つ選ぶ
//  ・同じ祝福は重ねられる（段が上がるほど強い）。出撃が終われば消えるので、毎回違う戦い方ができる
//  ・途中の記録（セーブ）にも入るので、再開しても消えない
// ============================================================
import { G } from './core.js?v=28';
import { has } from './progress.js?v=28';

// max：重ねられる上限、w：選択肢に出やすさ、from：出てくる章（1〜）
export const BOONS = {
  dmg:   { name: '魔弾の冴え',   icon: '✦', max: 5, w: 10, from: 1, desc: s => `銃の威力 +${s * 10}%`, per: '銃の威力 +10%' },
  rate:  { name: '疾風の指',     icon: '≫', max: 4, w: 8,  from: 1, desc: s => `連射の速さ +${s * 8}%`, per: '連射の速さ +8%' },
  crit:  { name: '鷹の眼',       icon: '◎', max: 4, w: 8,  from: 1, desc: s => `頭への一撃 +${s * 20}%`, per: '頭への一撃の倍率 +0.2' },
  mag:   { name: '満ちる弾倉',   icon: '▮', max: 4, w: 7,  from: 1, desc: s => `装弾数 +${s * 20}%`, per: '装弾数 +20%' },
  hp:    { name: '鋼の心',       icon: '♥', max: 5, w: 10, from: 1, desc: s => `体力の最大値 +${s * 20}`, per: '体力の最大値 +20（その場で20回復）' },
  spd:   { name: '風の足',       icon: '➶', max: 4, w: 6,  from: 1, desc: s => `移動の速さ +${s * 6}%`, per: '移動の速さ +6%' },
  guard: { name: '守りの加護',   icon: '◈', max: 3, w: 7,  from: 1, desc: s => `受ける傷 -${s * 7}%`, per: '受ける傷 -7%' },
  leech: { name: '命の灯',       icon: '✚', max: 4, w: 6,  from: 1, desc: s => `倒すたび体力 +${s * 2}`, per: '敵を倒すたび体力 +2' },
  cd:    { name: '魔力の泉',     icon: '⧗', max: 3, w: 6,  from: 1, desc: s => `魔道具の待ち時間 -${s * 12}%`, per: '魔道具の待ち時間 -12%' },
  sword: { name: '剣の祝福',     icon: '†', max: 4, w: 6,  from: 1, desc: s => `剣の威力 +${s * 30}%`, per: '剣の威力 +30%' },
  dash:  { name: '風渡り',       icon: '»', max: 2, w: 5,  from: 1, desc: s => `回避の待ち時間 -${s * 18}%`, per: '回避の待ち時間 -18%' },
  xp:    { name: '学びの徒',     icon: '✎', max: 2, w: 5,  from: 1, desc: s => `経験値 +${s * 15}%`, per: '得る経験値 +15%' },
  gold:  { name: '黄金の手',     icon: '◆', max: 2, w: 5,  from: 1, desc: s => `魂晶 +${s * 20}%`, per: '得る魂晶 +20%' },
  // 希少：二章から
  burst: { name: '連鎖の祝福',   icon: '✹', max: 1, w: 3,  from: 2, rare: true, desc: () => '倒した敵が爆ぜ、まわりを巻き込む', per: '倒した敵が爆ぜ、まわりを巻き込む' },
  rev:   { name: '不屈の魂',     icon: '☼', max: 1, w: 3,  from: 2, rare: true, desc: () => '倒れても、一度だけ体力50%で立ち上がる', per: '倒れても、一度だけ体力50%で立ち上がる' },
  haste: { name: '勇者の鼓動',   icon: '☆', max: 2, w: 3,  from: 3, rare: true, desc: s => `撃破の直後 ${s * 2} 秒、連射 +30%`, per: '敵を倒した直後、連射が速くなる（段ごとに長く）' },
};
export const BOON_ORDER = Object.keys(BOONS);

// 重ねた段（出撃のあいだ）
export const bn = id => (G.run && G.run.boons && G.run.boons[id]) || 0;

// 選択肢を n 個えらぶ（上限まで重ねたものは出ない。出やすさはおもみ付き）
export function rollChoices(chapter, n = 3) {
  const pool = BOON_ORDER.filter(id => bn(id) < BOONS[id].max && BOONS[id].from <= Math.max(1, chapter) && !(id === 'rev' && has('a5'))); // 不屈の魂は、スキル「聖印の加護」と同じ効果なので、持っていれば出さない
  const out = [];
  while (out.length < n && pool.length) {
    const total = pool.reduce((s, id) => s + BOONS[id].w, 0);
    let r = Math.random() * total, k = 0;
    for (; k < pool.length - 1; k++) { r -= BOONS[pool[k]].w; if (r <= 0) break; }
    out.push(pool.splice(k, 1)[0]);
  }
  return out;
}
export function boonList(run = G.run) {
  const b = (run && run.boons) || {};
  return BOON_ORDER.filter(id => b[id]).map(id => ({ id, n: b[id], ...BOONS[id] }));
}

// ---------- 挑戦の誓約：出撃前に選ぶ危険な条件。そのぶん魂晶と経験値が増える（一度クリアしたら選べる） ----------
export const VOWS = {
  horde: { name: '魔物の大群', icon: '☠', reward: 0.25, desc: '部屋に出る魔物が3割ほど増える' },
  frail: { name: '脆き鎧',     icon: '♢', reward: 0.30, desc: '受ける傷が4割増える' },
  fury:  { name: '荒ぶる魔物', icon: '☄', reward: 0.25, desc: '魔物が2割速く、2割強く殴ってくる' },
};
export const VOW_ORDER = Object.keys(VOWS);
export const vow = id => !!(G.run && G.run.vows && G.run.vows[id]);
// 誓約による、魂晶と経験値の倍率
export const vowReward = () => 1 + VOW_ORDER.reduce((s, id) => s + (vow(id) ? VOWS[id].reward : 0), 0);
