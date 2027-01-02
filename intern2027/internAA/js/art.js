/* 手描きの絵。アドレスに ?art=1 がある時だけ使う（旅人が6人そろうまでの試し表示）。
   絵が1枚でも読めない時は使わず、avatar.js の SVG のまま遊ぶ。絵は tools/art.py で作る */
const TRAVELERS = 1, PAINTED = ['net', 'scarf', 'bag', 'book', 'lantern'], SHARDS = ['m', 'y', 'n', 't', 'h'], SCENES = ['title', '0', '1', '2', '3', 'end'];       // そろっている旅人の数と、絵のある装備
const at = (f) => new URL(`../art/${f}.webp`, import.meta.url).href, who = (seat) => 't' + seat % TRAVELERS;
export const wanted = new URLSearchParams(location.search).get('art') === '1';
export let ready = false;
const kept = [];                                              // 読み込んだ絵を手放さず、切り替わりのちらつきを防ぐ
export async function load() {
  if (!wanted || ready) return ready;
  const files = [...PAINTED.map((k) => 'i_' + k), ...SHARDS.map((k) => 'k_' + k), ...SCENES.map((k) => 's_' + k), ...Array.from({ length: TRAVELERS }, (_, k) => ['0', '1', '2', '3', '4', 'f0', 'f1', 'f2', 'smile'].map((n) => `t${k}_${n}`)).flat()];
  try { await Promise.all(files.map((f) => { const i = new Image(); i.src = at(f); kept.push(i); return i.decode(); })); ready = true; } catch (e) { kept.length = 0; }
  return ready;
}
/* 育ち具合 0〜4。何回の旅でも、最後にはみんな完成する */
export function grown(R) {
  if (!R || R.phase === 'lobby' || !R.total) return 0;
  const done = R.phase === 'end' ? R.total : R.n + (R.phase === 'reveal' ? 1 : 0); return done ? Math.max(1, Math.min(4, Math.floor(done * 4 / R.total))) : 0;
}
export const bodyArt = (seat, step) => at(`${who(seat)}_${step}`), smileArt = (seat) => at(who(seat) + '_smile'), faceArt = (seat, step) => at(`${who(seat)}_f${Math.min(2, step)}`);
export const itemArt = (id) => (ready && PAINTED.includes(id) ? at('i_' + id) : '');
export const shardArt = (k) => (ready ? at('k_' + k) : ''), sceneArt = (k) => (ready ? at('s_' + k) : '');
