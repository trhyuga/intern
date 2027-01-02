/* node tools/stamp.mjs　js/ か style.css を変えたら、公開の前に実行する。
   中身から版の番号を作って index.html に書く。端末に残った古いファイルと、新しいファイルが混ざらないようにするため */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url), read = (f) => readFileSync(new URL(f, root), 'utf8');
export function stamped() {
  const files = readdirSync(new URL('js/', root), { recursive: true }).map((f) => 'js/' + String(f).replace(/\\/g, '/')).filter((f) => f.endsWith('.js')).sort(), h = createHash('sha256');
  for (const f of ['style.css', ...files]) h.update(f + '\0' + read(f) + '\0'); const v = h.digest('hex').slice(0, 10), map = JSON.stringify({ imports: Object.fromEntries(files.map((f) => ['./' + f, `./${f}?v=${v}`])) });
  return read('index.html').replace(/<link rel="stylesheet" href="style\.css[^"]*">/, `<link rel="stylesheet" href="style.css?v=${v}">`).replace(/<!-- 版 -->[\s\S]*<!-- \/版 -->/, `<!-- 版 --><script type="importmap">${map}</script>\n<script type="module">import './js/main.js';</script><!-- /版 -->`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { writeFileSync(new URL('index.html', root), stamped()); console.log('版を書きました'); }
