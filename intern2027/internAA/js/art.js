/* 手描きの絵（art/、tools/art.py で作る）。
   最初に要る分だけ待ち、残りは裏で読む。1枚でも読めない時は、avatar.js と scene.js の SVG に切りかえて遊べる */
const ITEMS = ['net', 'scarf', 'bag', 'book', 'lantern', 'hammer', 'brush', 'flag', 'ladle', 'ball', 'map', 'dice', 'gem', 'hat', 'goggles', 'flower', 'phones', 'medal', 'camera', 'kite', 'guitar', 'boots', 'cat', 'dog', 'bird'], SHARDS = ['m', 'y', 'n', 't', 'h'];
const LATER = ['s_0', 's_1', 's_2', 's_3', 's_bridge', 's_fork', 's_ruins', 's_tower', 's_hall', 's_vault', 's_end', 'x_chest1', 'x_machine0', 'x_machine1', 'x_tree', ...['m', 'y', 'n', 't', 'h'].flatMap((k) => [`f_${k}0`, `f_${k}1`]), ...[0, 1, 2, 3, 4].map((k) => 'c_' + k), ...['m', 'y', 'n', 't', 'h', 'all'].map((k) => 'w_' + k)];
const at = (f) => new URL(`../art/${f}.webp`, import.meta.url).href, kept = new Map();      // 読み込んだ絵を手放さず、切り替わりのちらつきを防ぐ
export let ready = false; let broken = false, told = () => {};
function get(f) { if (!kept.has(f)) { const i = new Image(); i.src = at(f); kept.set(f, i.decode().then(() => i).catch(() => i.decode())); kept.get(f).catch(fail); } return kept.get(f); }
function fail() { if (broken) return; broken = true; ready = false; told(); }
export async function load(fn) {
  told = fn; try { await Promise.all(['s_cover', 's_title', ...Array.from({ length: 6 }, (_, k) => `t${k}_f2`)].map(get)); await Promise.all([...ITEMS.map((k) => 'i_' + k), ...SHARDS.map((k) => 'k_' + k)].map(get)); if (!broken) ready = true; } catch (e) { return fail(); } told();
}
let queue = Promise.resolve(); const asked = new Set();
const soon = (list) => { for (const f of list) if (!asked.has(f)) { asked.add(f); queue = queue.then(() => (broken ? null : get(f))).catch(() => {}); } };
/* 部屋にいる旅人の絵と、この先の背景を、順に読んでおく */
export function need(looks, playing) { if (!ready) return; for (const k of looks) { get(`t${k}_0`); get(`t${k}_f0`); soon(['1', '2', '3', '4', 'f1', 'f3', 'smile'].map((n) => `t${k}_${n}`)); } if (playing) soon(LATER); }
export const picture = (f) => get(f);
/* 育ち具合 0〜4。何回の旅でも、前半の最後にはみんな完成する */
export function grown(R) { if (!R || R.phase === 'lobby' || !R.total || R.n < 0) return 0; const done = R.phase === 'end' || R.phase === 'step' ? R.total : R.n + (R.phase === 'reveal' ? 1 : 0); return done ? Math.max(1, Math.min(4, Math.floor(done * 4 / R.total))) : 0; }
export const bodyArt = (look, step) => at(`t${look}_${step}`), smileArt = (look) => at(`t${look}_smile`), faceArt = (look, step, glad) => at(`t${look}_f${glad ? 3 : Math.min(2, step)}`), file = at;
export const itemArt = (id) => (ready ? at('i_' + id) : ''), shardArt = (k) => (ready ? at('k_' + k) : ''), sceneArt = (k) => (ready ? at(k[1] === '_' ? k : 's_' + k) : '');
