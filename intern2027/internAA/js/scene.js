/* 絵本の背景。季節と時間が、章ごとに進む */
const uri = (s) => 'data:image/svg+xml,' + encodeURIComponent(s);
const rnd = (s) => () => ((s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0) >>> 0) / 2 ** 32;
/* 空の上・下、遠い山、丘、手前、道、葉、かざり */
const LOOK = {
  title: ['#f9dfb8', '#fff4dc', '#c9cfb8', '#a9bf93', '#86a877', '#f0dcb0', ['#8fb07a', '#a6bf85', '#d9b36a'], 'sun'],
  0: ['#bfe0ea', '#fdf1e0', '#c5d8c6', '#b3d199', '#93bd7d', '#f2e0b5', ['#f3b9c4', '#f7cdd2', '#eba5b5'], 'petal'],
  1: ['#8fcbe3', '#eaf6ea', '#a5cdb9', '#8fc486', '#62a468', '#f0deae', ['#5f9f63', '#78b46f', '#4f8d5c'], 'cloud'],
  2: ['#f2c391', '#fdebcf', '#d5b496', '#dbab68', '#c08a4c', '#f3dfb4', ['#d9744a', '#e3ae3c', '#c9563c'], 'leaf'],
  3: ['#a9b9dc', '#ffe6cf', '#bcc3da', '#dfe6ee', '#c6d3de', '#fbf3e2', ['#8fa6a0', '#a9bcb4', '#7d9690'], 'snow'],
  end: ['#26365c', '#6a6f9c', '#4b587f', '#3f5a66', '#2f4a4e', '#d9c08f', ['#35565a', '#416a66', '#2c4a52'], 'star'],
};
const memo = {};
export function sceneUrl(k) {
  if (memo[k]) return memo[k]; const [s0, s1, far, hill, near, road, leaf, deco] = LOOK[k], r = rnd(String(k).charCodeAt(0) * 977), W = 600, H = 420, n = (v) => v.toFixed(1);
  const tree = (x, y, z, i) => { let o = `<path d="M${n(x - 4 * z)} ${n(y)} Q${n(x - 1 * z)} ${n(y - 26 * z)} ${n(x)} ${n(y - 50 * z)} Q${n(x + 2 * z)} ${n(y - 26 * z)} ${n(x + 5 * z)} ${n(y)}Z" fill="#8a6a55"/>`; for (let j = 0; j < 7; j++) { const a = j / 7 * 6.283 + i, d = j ? 17 * z : 0; o += `<ellipse cx="${n(x + Math.cos(a) * d)}" cy="${n(y - 58 * z + Math.sin(a) * d * .8)}" rx="${n((17 + r() * 5) * z)}" ry="${n((15 + r() * 5) * z)}" fill="${leaf[(j + i) % 3]}" opacity=".86"/>`; } return o; };
  let sky = '', bits = '';
  if (deco === 'sun') sky = '<circle cx="430" cy="120" r="74" fill="#fff6d8" opacity=".55"/><circle cx="430" cy="120" r="42" fill="#fff3c4"/>';
  if (deco === 'star') { sky = '<circle cx="470" cy="76" r="30" fill="#fff3cf"/><circle cx="458" cy="70" r="27" fill="#3a4a72"/>'; for (let i = 0; i < 90; i++) sky += `<circle cx="${n(r() * W)}" cy="${n(r() * 210)}" r="${n(.7 + r() * 1.7)}" fill="#fff6dc" opacity="${n(.4 + r() * .6)}"/>`; } else for (let i = 0; i < (deco === 'cloud' ? 5 : 3); i++) { const x = 60 + r() * 480, y = 40 + r() * 90; for (let j = 0; j < 5; j++) sky += `<ellipse cx="${n(x + j * 19 - 38)}" cy="${n(y - (j % 2) * 10)}" rx="26" ry="${n(13 + r() * 7)}" fill="#fff" opacity=".6"/>`; }
  for (let i = 0; i < 46; i++) { const x = r() * W, y = deco === 'snow' || deco === 'petal' || deco === 'leaf' ? r() * H : 290 + r() * 130; if (deco === 'petal' || deco === 'leaf') bits += `<ellipse cx="${n(x)}" cy="${n(y)}" rx="4.4" ry="2.5" fill="${leaf[i % 3]}" opacity=".85" transform="rotate(${n(r() * 180)} ${n(x)} ${n(y)})"/>`; else if (deco === 'snow') bits += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(1.2 + r() * 2.4)}" fill="#fff" opacity=".9"/>`; else if (deco !== 'star') bits += `<circle cx="${n(x)}" cy="${n(y)}" r="2.3" fill="${['#fff8e0', '#f3b9c4', '#f6d36c'][i % 3]}"/>`; }
  let trees = ''; for (const [x, y, z] of [[52, 262, .8], [118, 250, .6], [500, 256, .75], [560, 272, 1], [395, 240, .5], [8, 300, 1.25], [592, 318, 1.4]]) trees += tree(x, y, z, Math.floor(r() * 5));
  return memo[k] = uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * 2}" height="${H * 2}" preserveAspectRatio="xMidYMax slice"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="${s0}"/><stop offset=".75" stop-color="${s1}"/></linearGradient>
<filter id="w" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="3" seed="4" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="9"/></filter>
<filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".011 .016" numOctaves="4" seed="9"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 .97  0 0 0 0 .9  .9 .5 0 0 -.47"/></filter></defs>
<rect width="${W}" height="${H}" fill="url(#s)"/><g filter="url(#w)">${sky}
<path d="M-20 232 Q60 150 150 204 Q230 130 320 200 Q410 140 480 196 Q550 160 630 220 V430 H-20Z" fill="${far}" opacity=".85"/>
<path d="M-20 270 Q120 206 270 250 Q430 204 630 262 V430 H-20Z" fill="${hill}"/>${trees.slice(0)}
<path d="M-20 322 Q150 274 320 300 Q470 280 630 326 V430 H-20Z" fill="${near}"/>
<path d="M312 247 Q270 268 318 290 Q372 314 270 346 Q160 378 130 432 H470 Q470 382 402 346 Q352 316 352 290 Q350 266 318 247Z" fill="${road}"/>
<path d="M-20 392 Q120 364 200 430 H-20Z M620 384 Q480 366 420 430 H620Z" fill="${near}" opacity=".75"/>${bits}</g>
<rect width="${W}" height="${H}" filter="url(#g)" opacity="${deco === 'star' ? .16 : .5}"/></svg>`);
}
