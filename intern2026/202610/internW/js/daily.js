// ============================================================
//  毎日開くメリット／久しぶりに戻ってきたメリット（ロジック）
//  ・毎日開く：連続日数が増えるほど、その日の戦闘で敵のHPが減る（1日目 −3%、1日ごとに +3%、最大 −25%）。ログインボーナスもある
//  ・3日以上空けて戻ってきた：次のユニットボス（中ボス）を、日数が空くほど大幅に攻略しやすくする（敵のHPと攻撃を下げ、最低問数も短くする）
// ============================================================
import { S, save } from './save.js?v=56';
import { ORDER, NODE } from './review.js?v=56';

const isClear = id => !!(S.nodes[id] && S.nodes[id].clear);
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayNum = key => { const [y, m, d] = key.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
export const streakBonus = c => Math.min(0.25, 0.03 + 0.03 * (c - 1));
export const comebackRate = gap => Math.min(0.7, 0.3 + 0.04 * (gap - 3));

// 次に戦う相手（まだクリアしていない最初の、戦闘かボスのステージ）
export function nextEnemy() {
  let fr = -1; for (let k = ORDER.length - 1; k >= 0; k--) if (isClear(ORDER[k])) { fr = k; break; }   // 進んだ先より前の、あとから足した未クリアのステージは数えない
  const id = ORDER.find((i, k) => k > fr && NODE[i] && !isClear(i) && ['battle', 'boss'].includes(NODE[i].node.type));
  if (!id) return null; const n = NODE[id].node;
  return { id, title: n.title, enemy: n.enemy ? n.enemy.name : '', boss: n.type === 'boss' };
}
// 復帰ボーナスの対象：まだ倒していない、いちばん近いユニットボス（大ボスは対象外）
export function nextUnitBoss() {
  const id = ORDER.find(i => NODE[i] && NODE[i].node.type === 'boss' && !NODE[i].node.big && !isClear(i));
  return id ? { id, title: NODE[id].node.title } : null;
}

// その日の最初の起動で呼ぶ。もう数えた日なら null
export function loginUpdate() {
  const t = dayKey(); const st = S.streak || (S.streak = { last: '', count: 0, best: 0 });
  if (st.last === t) return null;
  const first = !st.last;
  const gap = first ? 0 : dayNum(t) - dayNum(st.last);
  st.count = (!first && gap === 1) ? st.count + 1 : 1;
  st.best = Math.max(st.best || 0, st.count); st.last = t;
  const bonus = streakBonus(st.count);
  S.todayBonus = { date: t, hp: bonus };
  const coins = 10 + 5 * Math.min(st.count, 7); S.coins += coins;
  const items = [];
  if (st.count % 3 === 0) { S.items.hint = (S.items.hint || 0) + 1; items.push('ヒント +1'); }
  if (st.count % 7 === 0) { S.items.potion = (S.items.potion || 0) + 1; items.push('回復薬 +1'); }
  const info = { count: st.count, best: st.best, gap, first, comeback: !first && gap >= 3, bonus, coins, items };
  if (info.comeback) {
    const ub = nextUnitBoss(); const r = comebackRate(gap);
    if (ub) { S.comeback = { node: ub.id, days: gap, r }; info.boss = ub; info.r = r; }
    S.items.hint = (S.items.hint || 0) + 1; items.push('ヒント +1（おかえりボーナス）');
  }
  save();
  return info;
}
export const todayHpBonus = () => (S.todayBonus && S.todayBonus.date === dayKey() ? S.todayBonus.hp : 0);
export const comebackFor = nodeId => (S.comeback && S.comeback.node === nodeId ? S.comeback : null);
