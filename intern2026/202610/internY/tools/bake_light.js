// 舞台の間接光を高品質で前計算し、assets/light/ に置く。舞台（js/zones.js）の形を変えたら実行しなおす
// 使い方: node tools/bake_light.js [鍵の一部]      （playwright と Chromium が必要。引数なしで全部）
//         node tools/bake_light.js --index        （index.json を作りなおす）
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const R = path.resolve(__dirname, '..'), OUT = path.join(R, 'assets/light'); fs.mkdirSync(OUT, { recursive: true });
const L = [['toilet'], ['tunnel'], ['ward'], ['stairs'], ['stairs', { dark: 1 }], ['roof'], ['bridge'], ['bridge', { block: 1 }], ['ground'], ['street'], ['gym'], ['gym', { dark: 1 }], ['classroom', { aisle: 1 }], ['classroom', { mess: 1, aisle: 1 }], ['classroom', { infirm: 1 }],
...[null, [5], [2, 4], [2, 5], [1, 4, 6]].map(open => ['corridor', { floor: 1, ...(open && { open }) }]), ...[[3], [1, 2, 5, 6], [0, 3, 5]].map(open => ['corridor', { floor: 2, open }])];
const index = () => { const t = {}; for (const f of fs.readdirSync(OUT)) if (f.endsWith('.bin')) t[f.slice(0, -4)] = zlib.gunzipSync(fs.readFileSync(path.join(OUT, f))).length / 2; fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(t)); console.log('index', Object.keys(t).length); };
if (process.argv[2] == '--index') { index(); process.exit(0); }
(async () => {
  const { chromium } = require('playwright'); const srv = http.createServer((q, r) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(R)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { '.js': 'text/javascript', '.html': 'text/html' }[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(0);
  await new Promise(ok => srv.on('listening', ok)); const b = await chromium.launch(), p = await b.newPage(); p.setDefaultTimeout(0); p.on('pageerror', e => console.log('ERR', e.message)); await p.route('**/blank.html', r => r.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html>' })); await p.goto(`http://localhost:${srv.address().port}/blank.html`);
  for (const [n, o = {}] of L) {
    const r = await p.evaluate(async ([n, o, want]) => { const { ZONES } = await import('/js/zones.js'), { lightKey } = await import('/js/world/lightkey.js'); const k = lightKey(n, o); if (want && !want.some(w => w == k)) return null; const t = performance.now(); const out = ['ground', 'street', 'bridge', 'roof'].includes(n); globalThis.__bake = out ? { rays: 80, bounce: 1 } : { rays: 176, bounce: 3 }; const z = ZONES[n](o); await z.b.light(k); let s = ''; const d = z.b.data; for (let i = 0; i < d.length; i += 8192) s += String.fromCharCode(...d.subarray(i, i + 8192)); return [k, btoa(s), performance.now() - t]; }, [n, o, process.argv.length > 2 ? process.argv.slice(2) : null]);
    if (!r) continue; const g = zlib.gzipSync(Buffer.from(r[1], 'base64'), { level: 9 }); fs.writeFileSync(path.join(OUT, r[0] + '.bin'), g); console.log(r[0], (r[2] / 1000).toFixed(1) + 's', (g.length / 1024).toFixed(0) + 'KB');
  }
  index(); await b.close(); srv.close();
})();
