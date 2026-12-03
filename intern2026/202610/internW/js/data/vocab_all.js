// 単語帳の全語を、どこかのユニットで必ず履修できるように割り振る（既存の単語プールに入っていない語を、学年ごとのユニットに配る）
//  ・小学校の語（E）と中1の語 → 1年のユニット　／　中2の語 → 2年　／　中3の語 → 3年
//  ・やさしい語（★）から順に、同じカテゴリがまとまるように並べて、各ユニットにほぼ同数ずつ配る
//  ・各ユニットに「単語の修行」ステージ（プール wa）を足す。まだ習っていない語を優先して出す
import { unusedWords, wordQs } from './wordq.js?v=40';

export function addAllVocab(TERMS) {
  const units = TERMS.map(T => T.units.filter(U => !U.stage && U.q && U.nodes.some(n => n.type === 'prep')));
  const byGrade = { 1: [], 2: [], 3: [] };
  TERMS.forEach((T, i) => { const g = T.grade; units[i].forEach(U => byGrade[g].push(U)); });
  const rest = unusedWords();
  const grp = { 1: [], 2: [], 3: [] };
  rest.forEach(w => { const g = w.gr === '3' ? 3 : w.gr === '2' ? 2 : 1; grp[g].push(w); });
  const report = {};
  for (const g of [1, 2, 3]) {
    const list = grp[g].sort((a, b) => (a.lv - b.lv) || String(a.cat).localeCompare(String(b.cat)) || a.en.localeCompare(b.en));
    const us = byGrade[g]; if (!us.length) continue;
    const per = Math.ceil(list.length / us.length);
    us.forEach((U, i) => {
      const part = list.slice(i * per, (i + 1) * per); if (!part.length) return;
      U.q.wa = wordQs(part.map(w => w.en), undefined, { double: true });
      const bi = U.nodes.findIndex(n => n.type === 'prep');
      const enemy = (U.nodes.find(n => n.type === 'battle') || {}).enemy;
      U.nodes.splice(bi, 0, { id: U.id + '-v', type: 'battle', title: `単語の修行（${part.length}語）`, pool: [U.id + '.wa'], n: 12, enemy, hp: 52, fresh: true });
      report[U.id] = part.length;
    });
  }
  return report;
}
