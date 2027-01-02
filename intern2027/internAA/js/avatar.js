/* 旅人と装備の絵。真っ白な姿から始まり、答えるたびに色と持ち物が増える。
   SVG の文字列を作って <img> にする。装備の絵は、答えの小さな絵にもそのまま使う */
import { KAKERA, byId } from './data/topics.js';
const INK = '#4b3a30', L = `stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"`;
const p = (d, fill = 'none', more = '') => `<path d="${d}" fill="${fill}" ${L} ${more}/>`;
const c = (x, y, r, fill, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${L} ${more}/>`;
const thin = 'style="stroke-width:1.8"';
/* すべて 64×64 の中に描く。s:付ける場所 g:つかむ点 z:大きさ r:傾き */
export const ITEMS = {
  net: { n: '虫とり網', s: 'hand', g: [14, 58], z: 1.05, d: p('M14 60 L38 26', 'none', 'style="stroke:#9a6b42;stroke-width:5"') + p('M30 22 Q24 4 42 5 Q60 6 54 24 Q50 34 40 30 Q32 28 30 22Z', '#e9f3ee') + p('M36 9 L50 28 M46 6 L54 18 M31 16 L43 31 M52 10 L34 25', 'none', 'style="stroke-width:1.1;opacity:.55"') },
  hammer: { n: '工具', s: 'hand', g: [16, 54], z: .9, d: p('M14 58 L40 24', 'none', `style="stroke:${INK};stroke-width:10"`) + p('M14 58 L40 24', 'none', 'style="stroke:#c08a55;stroke-width:5.5"') + p('M28 12 L54 32 L47 41 L21 21 Q20 14 28 12Z', '#9fb0b8') },
  brush: { n: '魔法の筆', s: 'hand', g: [16, 54], z: .95, d: p('M13 60 L40 26', 'none', `style="stroke:${INK};stroke-width:9"`) + p('M13 60 L40 26', 'none', 'style="stroke:#d9a05f;stroke-width:4.5"') + p('M36 24 L44 30 Q58 20 54 6 Q40 8 36 24Z', '#e08b9b') + p('M36 24 L44 30', 'none') },
  flag: { n: '旅の旗', s: 'hand', g: [14, 56], z: 1.1, d: p('M14 61 L18 5', 'none', `style="stroke:${INK};stroke-width:7"`) + p('M14 61 L18 5', 'none', 'style="stroke:#c99a63;stroke-width:3"') + p('M18 8 Q32 2 42 9 Q50 14 58 9 L55 32 Q46 37 37 31 Q28 26 17 31Z', '#d9744a') + p('M36 14 L38.500 19 L44 19.500 L40 23 L41 28 L36 25 L31.500 28 L33 23 L29 19.500 L34 19Z', '#fff3cf', thin) },
  lantern: { n: 'ランタン', s: 'hand', g: [32, 10], z: .95, d: p('M22 20 Q32 0 42 20', 'none') + p('M18 22 H46 L43 28 H21Z', '#8a6a4f') + p('M21 28 H43 L45 50 H19Z', '#ffe9a3') + p('M32 34 Q40 42 32 47 Q24 42 32 34Z', '#f0a63c', thin) + p('M17 50 H47 V57 H17Z', '#8a6a4f') },
  ladle: { n: 'おたま', s: 'hand', g: [44, 12], z: .9, d: p('M46 6 L30 38', 'none', `style="stroke:${INK};stroke-width:8"`) + p('M46 6 L30 38', 'none', 'style="stroke:#d6c4a5;stroke-width:3.500"') + p('M8 36 H42 Q40 58 25 58 Q10 58 8 36Z', '#b9c6c9') + p('M15 42 Q17 50 22 52', 'none', 'style="stroke:#fff;opacity:.8"') },
  ball: { n: 'ボール', s: 'off', g: [32, 32], z: .66, d: c(32, 32, 25, '#fff6e2') + p('M32 20 L43 28 L39 41 H25 L21 28Z', '#6d8fc2') + p('M32 20 V7 M43 28 L55 24 M39 41 L46 52 M25 41 L18 52 M21 28 L9 24', 'none') },
  book: { n: '古い本', s: 'off', g: [32, 40], z: .74, d: p('M6 14 Q20 8 32 16 Q44 8 58 14 V52 Q44 46 32 54 Q20 46 6 52Z', '#7a9c6c') + p('M11 12 Q22 8 32 15 Q42 8 53 12 V46 Q42 42 32 49 Q22 42 11 46Z', '#fff8e6') + p('M32 15 V49 M17 21 Q22 19 27 22 M17 29 Q22 27 27 30 M37 22 Q42 19 47 21 M37 30 Q42 27 47 29', 'none', thin) },
  map: { n: '旅の地図', s: 'off', g: [32, 42], z: .78, d: p('M6 14 L23 8 L41 15 L58 9 V49 L41 55 L23 48 L6 54Z', '#f3dfae') + p('M23 8 V48 M41 15 V55', 'none', thin) + p('M12 42 Q18 30 28 36 Q37 42 46 26', 'none', 'style="stroke:#c9563c;stroke-dasharray:4 5"') + p('M45 19 L52 26 M52 19 L45 26', 'none', 'style="stroke:#c9563c"') },
  dice: { n: '不思議なさいころ', s: 'off', g: [32, 34], z: .64, d: p('M32 6 L56 18 V44 L32 58 L8 44 V18Z', '#fff') + p('M8 18 L32 31 L56 18 L32 6Z', '#f6e7ee') + p('M32 31 V58 L56 44 V18Z', '#dfe7f3') + p('M32 31 V58', 'none') + [[32, 18, '#d9744a', 4.5], [16, 31, INK, 2.8], [24, 46, INK, 2.8], [39, 47, INK, 2.8], [50, 30, INK, 2.8], [44.5, 38.500, INK, 2.8]].map(([x, y, f, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`).join('') },
  gem: { n: '光る石', s: 'off', g: [32, 36], z: .62, d: p('M18 12 H46 L58 27 L32 57 L6 27Z', '#8fd0c6') + p('M6 27 H58 M18 12 L24 27 L32 57 L40 27 L46 12 M24 27 L32 12 L40 27', 'none', thin) + p('M14 24 L20 16', 'none', 'style="stroke:#fff"') },
  hat: { n: '旅人の帽子', s: 'head', g: [32, 47], z: 1.75, d: p('M3 45 Q32 60 61 45 Q56 34 47 36 L45 20 Q32 10 19 20 L17 36 Q8 34 3 45Z', '#a9764b') + p('M17 36 Q32 45 47 36 L46 29 Q32 37 18 29Z', '#d9744a') },
  goggles: { n: '発見ゴーグル', s: 'head', g: [32, 41], z: 1.5, d: p('M3 32 Q32 20 61 32 L60 40 Q32 29 4 40Z', '#8a6a4f') + c(20, 35, 12, '#bfe3e6') + c(44, 35, 12, '#bfe3e6') + p('M14 34 Q15 28 20 28 M38 34 Q39 28 44 28', 'none', 'style="stroke:#fff"') },
  flower: { n: '花かざり', s: 'head', g: [32, 41], z: 1.62, d: p('M5 42 Q32 20 59 42', 'none', 'style="stroke:#6a9f74;stroke-width:5"') + [[11, 37, '#e08b9b'], [22, 30, '#fff3cf'], [33, 27.500, '#e3ae3c'], [44, 30, '#e08b9b'], [54, 37, '#fff3cf']].map(([x, y, f]) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-4.600" rx="3.700" ry="4.600" transform="rotate(${a})" fill="${f}" stroke="${INK}" stroke-width="1.200"/>`).join('')}<circle r="2.400" fill="#c9843c"/></g>`).join('') },
  phones: { n: '耳あて', s: 'head', g: [32, 50], z: 1.6, d: p('M7 46 Q5 11 32 11 Q59 11 57 46', 'none', `style="stroke:${INK};stroke-width:8"`) + p('M7 46 Q5 11 32 11 Q59 11 57 46', 'none', 'style="stroke:#e3ae3c;stroke-width:3.500"') + p('M2 38 Q12 34 13 46 Q13 59 4 57 Q-1 48 2 38Z M62 38 Q52 34 51 46 Q51 59 60 57 Q65 48 62 38Z', '#d9744a') },
  scarf: { n: 'マフラー', s: 'neck', g: [32, 22], z: 1.12, d: p('M38 24 L50 50 L42 56 L32 30Z', '#c9563c') + p('M8 18 Q32 32 56 18 L57 27 Q32 42 7 27Z', '#d9744a') + p('M44 44 L48 42', 'none', thin) },
  medal: { n: '手作りの勲章', s: 'neck', g: [32, 8], z: .82, d: p('M14 4 L28 34 L36 34 L50 4 L41 4 L32 25 L23 4Z', '#6d8fc2') + c(32, 43, 14, '#f1c65b') + p('M32 35 L34.500 40.500 L40 41 L36 45 L37 50.500 L32 47.500 L27 50.500 L28 45 L24 41 L29.500 40.500Z', '#fff3cf', thin) },
  camera: { n: 'カメラ', s: 'neck', g: [32, 2], z: .88, d: p('M12 2 L14 28 M52 2 L50 28', 'none', 'style="stroke:#8a6a4f"') + p('M10 28 H22 L26 22 H38 L42 28 H54 V54 H10Z', '#6f7d86') + c(32, 41, 10, '#dff0f2') + c(32, 41, 4.500, '#3f5560', thin) },
  bag: { n: 'リュック', s: 'back', g: [32, 36], z: 1.5, d: p('M12 22 Q14 6 32 6 Q50 6 52 22 L55 54 Q32 62 9 54Z', '#b9825a') + p('M12 22 Q32 34 52 22', 'none') + p('M20 36 H44 V52 H20Z', '#d8a877') + p('M32 30 V40', 'none') },
  kite: { n: '風の凧', s: 'back', g: [12, 62], z: 1.05, d: p('M36 4 L58 24 L38 48 L18 20Z', '#8fb6d9') + p('M36 4 L38 48 M18 20 L58 24', 'none', thin) + p('M38 48 Q28 50 26 56 Q22 62 12 62', 'none', thin) + p('M26 51 L33 55 L25 58Z', '#e3ae3c', thin) },
  guitar: { n: '楽器', s: 'back', g: [26, 44], z: 1.35, d: p('M30 34 L54 6', 'none', `style="stroke:${INK};stroke-width:10"`) + p('M30 34 L54 6', 'none', 'style="stroke:#8a5a3c;stroke-width:5.500"') + p('M36 28 Q44 36 36 42 Q36 58 20 60 Q4 58 6 44 Q8 36 18 36 Q22 24 36 28Z', '#d99a55') + c(24, 42, 5.500, '#5d3d2b', thin) + p('M13 50 L19 55', 'none') },
  boots: { n: '旅人の靴', s: 'feet', g: [32, 32], z: 1, d: p('M8 14 H24 V38 Q34 40 34 50 H6 Q4 32 8 14Z', '#c9563c') + p('M36 14 H52 V38 Q62 40 62 50 H34 Q32 32 36 14Z', '#c9563c') + p('M8 20 H24 M36 20 H52', 'none', 'style="stroke:#fff3cf"') },
  cat: { n: '猫の相棒', s: 'pet', g: [32, 60], z: .92, d: p('M46 54 Q62 50 56 32', 'none', `style="stroke:${INK};stroke-width:8"`) + p('M46 54 Q62 50 56 32', 'none', 'style="stroke:#8d8796;stroke-width:3.500"') + p('M14 58 Q12 38 24 34 H38 Q50 40 48 58Z', '#8d8796') + p('M12 10 L20 15 H38 L46 10 L47 28 Q44 40 29 40 Q13 40 11 28Z', '#a49dae') + `<circle cx="22" cy="26" r="2.200" fill="${INK}"/><circle cx="36" cy="26" r="2.200" fill="${INK}"/>` + p('M26 31 Q29 34 29 30 Q29 34 32 31', 'none', thin) },
  dog: { n: '犬の相棒', s: 'pet', g: [32, 60], z: .96, d: p('M47 46 Q58 44 57 33', 'none', 'style="stroke-width:5"') + p('M14 58 Q12 38 24 34 H38 Q50 40 48 58Z', '#e6bb82') + p('M14 14 Q29 6 44 14 L46 28 Q42 41 29 41 Q16 41 12 28Z', '#f2d3a2') + p('M14 14 Q4 16 6 32 Q12 34 16 22Z M44 14 Q54 16 52 32 Q46 34 42 22Z', '#b9825a') + `<circle cx="22" cy="24" r="2.200" fill="${INK}"/><circle cx="36" cy="24" r="2.200" fill="${INK}"/><ellipse cx="29" cy="30" rx="3.400" ry="2.400" fill="${INK}"/>` + p('M25 35 Q29 38 33 35', 'none', thin) },
  bird: { n: '鳥の相棒', s: 'sky', g: [32, 32], z: .78, d: p('M50 40 L62 46 L50 50Z', '#5b8fb0') + p('M12 32 Q10 12 30 12 Q40 12 44 24 Q56 32 52 46 Q36 58 22 50 Q12 44 12 32Z', '#8fc0dc') + p('M12 28 L3 32 L13 36Z', '#e3ae3c') + p('M28 34 Q42 30 48 42 Q36 50 28 34Z', '#5b8fb0') + `<circle cx="21" cy="25" r="2.600" fill="${INK}"/>` },
};
const SIDE = { hand: [157, 172], off: [43, 176], head: [100, 58], neck: [100, 134], back: [100, 158], feet: [100, 232], pet: [28, 246], sky: [168, 52] };
const worn = (id) => { const t = ITEMS[id], [x, y] = id === 'kite' ? [148, 150] : id === 'guitar' ? [118, 168] : id === 'goggles' ? [100, 66] : id === 'phones' ? [100, 103] : SIDE[t.s]; return `<g transform="translate(${x} ${y}) scale(${t.z}) translate(${-t.g[0]} ${-t.g[1]})">${t.d}</g>`; };

const HAIR = { m: '#4f6288', y: '#a9616d', n: '#8f4f35', t: '#b98a3f', h: '#567a5a' };
const light = (hex, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + 255 * k).toString(16).padStart(2, '0')).join('');
const WHITE = '#fffdf6';
/* 髪型は席ごとに違う。[後ろ髪, 前髪] */
const STYLE = [
  ['', 'M56 94 Q48 44 100 42 Q152 44 144 94 Q138 84 134 74 Q128 82 118 82 Q116 74 110 68 Q100 82 84 82 Q84 76 80 72 Q66 80 56 94Z'],
  ['M58 84 Q42 126 58 142 Q100 156 142 142 Q158 126 142 84Z', 'M54 104 Q44 44 100 42 Q156 44 146 104 Q142 82 130 76 Q100 88 70 76 Q58 82 54 104Z'],
  ['M138 62 Q178 60 170 104 Q166 128 150 132 Q160 104 140 84Z', 'M56 92 Q50 42 100 42 Q150 42 144 92 Q136 66 112 62 Q88 82 56 92Z'],
  ['', 'M56 92 Q40 76 54 64 Q50 46 70 48 Q78 32 96 42 Q114 30 126 46 Q148 44 146 64 Q160 76 144 92 Q140 76 128 76 Q118 84 108 74 Q96 86 86 74 Q72 84 66 78 Q58 82 56 92Z'],
  ['M60 90 Q34 92 36 116 Q38 132 52 128 Q64 114 64 96Z M140 90 Q166 92 164 116 Q162 132 148 128 Q136 114 136 96Z', 'M55 98 Q48 42 100 42 Q152 42 145 98 Q140 78 102 64 Q62 78 55 98Z'],
  ['M60 80 Q48 110 58 126 L70 122 M140 80 Q152 110 142 126 L130 122', 'M56 96 Q46 52 74 46 L82 34 L94 42 L108 30 L116 43 L132 42 L132 52 Q150 64 144 96 L134 74 L124 84 L112 70 L98 84 L86 70 L74 84 L66 76Z'],
];
/* いまの姿。log: その人の答えの並び。fx: 'open'(にっこり) */
export function look(log) {
  const w = {}, col = []; for (const l of log) { const o = byId[l.id].o[l.o]; col.push(o.k); w[ITEMS[o.item].s] = o.item; }
  return { tunic: col[0], hair: col[1], cape: col[2], pants: col[3], w };
}
export function avatarSvg(seat, log, mood = '') {
  const a = look(log), C = (k, n) => (k ? light(KAKERA[k].color, n) : WHITE), H = a.hair ? HAIR[a.hair] : WHITE, [back, front] = STYLE[seat % 6], has = (s) => (a.w[s] ? worn(a.w[s]) : '');
  const happy = mood === 'happy', eye = happy ? p('M76 101 Q82 93 88 101 M112 101 Q118 93 124 101', 'none') : `<ellipse cx="82" cy="100" rx="4.200" ry="6" fill="${INK}"/><ellipse cx="118" cy="100" rx="4.200" ry="6" fill="${INK}"/><circle cx="80.500" cy="97.500" r="1.600" fill="#fff"/><circle cx="116.500" cy="97.500" r="1.600" fill="#fff"/>`;
  const blush = log.length ? '<ellipse cx="70" cy="111" rx="7" ry="4.500" fill="#f08a7a" opacity=".38"/><ellipse cx="130" cy="111" rx="7" ry="4.500" fill="#f08a7a" opacity=".38"/>' : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 260" width="400" height="520">
<ellipse cx="100" cy="247" rx="52" ry="8" fill="#4b3a30" opacity=".16"/>${has('back')}
${p('M76 136 Q52 176 50 222 Q100 236 150 222 Q148 176 124 136Z', C(a.cape, .12))}
${back ? p(back, H) : ''}
${p('M82 200 V236 Q82 244 72 244 H92 Q97 244 97 236 V204Z M118 200 V236 Q118 244 128 244 H108 Q103 244 103 236 V204Z', a.pants ? light(HAIR[a.pants], .25) : WHITE)}
${a.w.feet ? p('M78 220 H98 V240 Q98 246 92 246 H68 Q68 236 78 234Z M122 220 H102 V240 Q102 246 108 246 H132 Q132 236 122 234Z', '#c9563c') + p('M79 225 H97 M103 225 H121', 'none', 'style="stroke:#fff3cf"') : ''}
${p('M78 136 Q66 176 68 208 Q100 218 132 208 Q134 176 122 136Z', C(a.tunic, .22))}
${p('M71 186 Q100 195 129 186', 'none', 'style="stroke-width:5"')}${p('M71 186 Q100 195 129 186', 'none', `style="stroke:${a.tunic ? '#f6e3b6' : WHITE};stroke-width:1.800"`)}
${p('M80 140 Q56 148 48 172 Q48 180 56 179 Q66 166 78 162Z M120 140 Q144 148 152 168 Q154 177 145 178 Q134 166 122 162Z', C(a.tunic, .1))}
${c(50, 177, 7, log.length ? '#ffe3cd' : WHITE)}${c(151, 174, 7, log.length ? '#ffe3cd' : WHITE)}
${has('neck')}
${p('M58 94 Q56 50 100 50 Q144 50 142 94 Q140 134 100 134 Q60 134 58 94Z', log.length ? '#ffe9d6' : WHITE)}
${blush}${eye}${happy ? p('M92 114 Q100 126 108 114Z', '#c9563c', thin) : p('M94 116 Q100 120 106 116', 'none', thin)}
${p(front, H)}${has('head')}${has('off')}${has('hand')}${has('pet')}${has('sky')}
</svg>`;
}
const uri = (s) => 'data:image/svg+xml,' + encodeURIComponent(s);
const memo = new Map();
const keep = (k, f) => { if (!memo.has(k)) { if (memo.size > 300) memo.clear(); memo.set(k, uri(f())); } return memo.get(k); };
export const avatarUrl = (seat, log, mood = '') => keep('a' + seat % 6 + mood + log.map((l) => l.id + l.o).join(), () => avatarSvg(seat, log, mood));
/* 顔だけの丸い絵 */
export const faceUrl = (seat, log) => keep('f' + seat % 6 + log.map((l) => l.id + l.o).join(), () => avatarSvg(seat, log).replace('viewBox="0 0 200 260" width="400" height="520"', 'viewBox="38 26 124 124" width="248" height="248"'));
export const itemUrl = (id) => keep('i' + id, () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-3 -3 70 70" width="140" height="140">${ITEMS[id].d}</svg>`);
/* 宝のかけら */
export const shardUrl = (k) => keep('k' + k, () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="128" height="128">${p('M34 4 L54 24 L42 58 L18 52 L10 22Z', light(KAKERA[k].color, .15))}${p('M34 4 L30 28 L42 58 M30 28 L10 22 M30 28 L54 24', 'none', 'style="stroke-width:1.600;opacity:.6"')}${p('M18 24 L26 14', 'none', 'style="stroke:#fff;stroke-width:3.500"')}</svg>`);
