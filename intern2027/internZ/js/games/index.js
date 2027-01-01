/* ミニゲームの一覧。新しいゲームはここに足す（見た目は views.js） */
import { sumo, boss, sweep } from './sumo.js';
import { coins, tiles, paint, bomb, hockey, daruma } from './field.js';
import { stop, mash, count } from './quick.js';
import { noren, zabuton, tug, shoot } from './more.js';
import { shuffle } from './kit.js';
export const GAMES = [sumo, coins, tiles, stop, paint, bomb, sweep, daruma, mash, count, noren, zabuton, hockey, tug, boss, shoot];
export const byId = (id) => GAMES.find((g) => g.info.id === id) || sumo;
/* 組み分け。1対3の1人役は last（前回までに1人役をした席）を避ける */
export function teamsFor(g, soloed = []) {
  if (g.info.team === '2v2') return { team: shuffle([0, 0, 1, 1]) };
  if (g.info.team === '1v3') { const c = [0, 1, 2, 3].filter((i) => !soloed.includes(i)); return { solo: shuffle(c.length ? c : [0, 1, 2, 3])[0] }; }
  return {};
}
/* 連戦の順番。同じゲームはひと回りするまで出さず、組み分けのあるゲームは続けない */
export function playlist(n) {
  let out = []; while (out.length < n) { let a; do { a = shuffle(GAMES); } while ((out.length && a[0] === out.at(-1)) || a.some((g, i) => i && g.info.team && a[i - 1].info.team) || a[0].info.team); out = out.concat(a); }
  return out.slice(0, n).map((g) => g.info.id);
}
/* ショートモードの4本：全員が敵 → 2対2 → 1対3 → 全員が敵（宝船） */
export function shortlist() { const t = (k) => shuffle(GAMES.filter((g) => g.info.team === k)).map((g) => g.info.id), a = t(undefined); return [a[0], t('2v2')[0], t('1v3')[0], a[1]]; }
/* もらえるコイン。組のゲームは勝ち10・負け3 */
export function gains(g, ranks) { const draw = ranks.every((r) => r === 1); return ranks.map((r) => (draw ? 5 : g.info.team ? (r === 1 ? 10 : 3) : [10, 6, 3, 1][r - 1])); }
