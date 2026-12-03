// ============================================================
//  親密度のメリット と、5つの力の「効き目」
//  ・戦闘（battle.js）とステータス画面（game.js）が、同じ数字を使う
//  ・親密度：仲間ごとの特技。レベル0〜5。レベルが上がるほど効く。ヒントの数にも効く
//  ・5つの力：pts（伸びた分）に応じて、攻撃・耐える・かわす・クリティカル・コンボ などに効く
// ============================================================
import { S, stat } from './save.js?v=54';
import { CHARS } from './data/chars.js?v=54';

export const BOND_AT = [0, 6, 16, 32, 55, 85];            // 親密度ポイントのしきい値（レベル0〜5）
export const bondPts = id => (S.bond && S.bond[id]) || 0;
export const bondLv = id => { const p = bondPts(id); let l = 0; BOND_AT.forEach((t, i) => { if (p >= t) l = i; }); return l; };
export const bondNext = id => { const l = bondLv(id); return l >= 5 ? null : BOND_AT[l + 1]; };

// 仲間ごとの特技（1レベルあたり）。ヒントは、全員に共通の分（Lv2で+1、Lv4で+2）に、チェン先生は加えて Lv1・Lv3 で+1
const PERKS = {
  eddy:   { name: 'ラグビー魂',   per: { atk: 0.04 },               text: '攻撃力' },
  chen:   { name: '励ましの一言', per: {},                          text: 'ヒント（多め）' },
  jun:    { name: '技名ひらめき', per: { gauge: 0.10 },             text: '必殺ゲージの溜まり' },
  anna:   { name: '段取り上手',   per: { heal: 0.07, hp: 0.04 },    text: '回復量・最大HP' },
  riko:   { name: '取材の目',     per: { crit: 0.04 },              text: 'クリティカル率' },
  daniel: { name: '抜かりない支援', per: { assist: 0.25 },          text: '仲間の援護の威力' },
  fumiya: { name: 'のんびり呼吸', per: { regen: 0.006 },            text: 'ターンごとの自然回復' },
};
export function bondPerks(id) {
  const lv = bondLv(id), P = PERKS[id];
  const o = { id, lv, name: P ? P.name : '', atk: 0, gauge: 0, heal: 0, hp: 0, crit: 0, assist: 0, regen: 0, hints: 0 };
  if (P) for (const k in P.per) o[k] = P.per[k] * lv;
  o.hints = (lv >= 4 ? 2 : lv >= 2 ? 1 : 0) + (id === 'chen' ? (lv >= 1 ? 1 : 0) + (lv >= 3 ? 1 : 0) : 0);
  const parts = [];
  if (o.atk) parts.push(`攻撃力 +${Math.round(o.atk * 100)}%`);
  if (o.gauge) parts.push(`必殺ゲージ +${Math.round(o.gauge * 100)}%`);
  if (o.heal) parts.push(`回復量 +${Math.round(o.heal * 100)}%`);
  if (o.hp) parts.push(`最大HP +${Math.round(o.hp * 100)}%`);
  if (o.crit) parts.push(`クリティカル率 +${Math.round(o.crit * 100)}%`);
  if (o.assist) parts.push(`援護の威力 +${Math.round(o.assist * 100)}%`);
  if (o.regen) parts.push(`毎ターン HP ${(o.regen * 100).toFixed(1)}% 回復`);
  if (o.hints) parts.push(`ヒント +${o.hints}`);
  o.parts = parts; o.text = parts.join(' ／ ');
  return o;
}
export const allyName = id => (CHARS[id] ? CHARS[id].name : id);

// 5つの力の効き目（stat は 10＋伸びた分。ここでは伸びた分 pts で計算する）
export function statEffects() {
  const p = k => Math.max(0, stat(k) - 10);
  const e = {
    atkBase: 8 + stat('VOC') * 0.6,                       // 基本の攻撃力（レベルの分は別）
    vocabBonus: Math.min(0.5, p('VOC') * 0.01),           // 単語・つづり・聞き取りの語彙問題でのダメージ増
    hp: 60 + Math.floor(stat('GRM') * 1.5),               // （レベルの分は別）
    reduce: Math.min(0.45, stat('GRM') * 0.008),          // 被ダメージ軽減
    guard: Math.min(0.35, p('GRM') * 0.006),              // 攻撃を耐えきる確率
    dodge: Math.min(0.30, p('LIS') * 0.005),              // 攻撃をかわす確率
    chargeReduce: Math.min(0.4, stat('LIS') * 0.008),     // 溜め攻撃の被ダメージ軽減
    crit: Math.min(0.35, p('RDG') * 0.006),               // クリティカル率（×1.8）
    burst: 2.6 + stat('RDG') * 0.02,                      // 構文バーストの倍率
    comboStep: Math.min(0.2, 0.08 + p('EXP') * 0.0015),   // コンボ1つごとのダメージ加算
    gauge: 0.12 + stat('EXP') * 0.006,                    // 正解1回で溜まる必殺ゲージ
    limitAt: Math.max(5, 8 - Math.min(3, Math.floor(p('EXP') / 20))),   // LIMIT BREAK に必要なコンボ数
  };
  return e;
}
