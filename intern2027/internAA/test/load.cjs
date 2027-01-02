/* 絵が遅い時・読めない時の見え方。準備と実行は e2e.cjs と同じ: node test/load.cjs [画像の保存先] */
const { chromium } = require('playwright'), { PeerServer } = require('peer'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const ROOT = path.join(__dirname, '..'), OUT = process.argv[2], sleep = (t) => new Promise((r) => setTimeout(r, t)), TYPE = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.webp': 'image/webp', '.mp3': 'audio/mpeg' };
const web = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.statusCode = e ? 404 : 200; r.setHeader('content-type', TYPE[path.extname(f)] || 'text/plain'); r.end(d); }); }).listen(8130);
const sig = PeerServer({ port: 9030, host: '127.0.0.1', path: '/' }), name = (r) => path.basename(new URL(r.url()).pathname, '.webp');
(async () => {
  const b = await chromium.launch();
  /* 昔の簡単な絵（SVG）が一瞬でも画面に入ったら、数える */
  async function open(art, js = 0) {
    const x = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await x.newPage(), bad = []; p.on('pageerror', (e) => bad.push(e.message));
    await p.addInitScript(() => { window.old = 0; const look = (e) => { if (e.nodeType !== 1) return; for (const n of [e, ...e.querySelectorAll('*')]) if ((n.tagName === 'IMG' && n.src.startsWith('data:image/svg')) || (n.style && n.style.backgroundImage.includes('data:image/svg'))) window.old++; }; new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach(look))).observe(document, { childList: true, subtree: true }); });
    await p.route(/\.webp$/, art); if (js) await p.route(/\/js\/main\.js/, async (r) => { await sleep(js); r.continue(); }); await p.goto('http://localhost:8130/?peerhost=localhost&peerport=9030', { waitUntil: 'commit' }); return { p, bad };
  }
  const shot = (p, n) => (OUT ? p.screenshot({ path: path.join(OUT, `load_${n}.png`) }) : null), make = async (p) => { await p.fill('#name', 'ひなた'); await p.click('text=部屋をつくる'); await p.waitForSelector('.party figure', { timeout: 20000 }); };
  const slow = async () => {
    const { p, bad } = await open(async (r) => { await sleep(3000); r.continue(); }, 900); await p.waitForSelector('.logo'); await sleep(300); assert.equal(await p.locator('#name').count(), 0); await shot(p, 'a'); await p.waitForSelector('#name'); await shot(p, 'b'); await p.focus('#name');
    await sleep(3300); await shot(p, 'c'); assert.equal(await p.evaluate(() => document.activeElement.id), 'name', '絵が届いても、入力は途切れない'); await make(p); await shot(p, 'd'); await sleep(4000); await shot(p, 'e');
    assert.equal(await p.evaluate(() => window.old), 0, '昔の絵が出た'); assert.deepEqual(bad, []); console.log('遅い時 OK');
  };
  const one = async () => {
    let n = 0, m = 0; const { p, bad } = await open((r) => (name(r.request()) === 'i_cat' || (name(r.request()) === 's_cover' && n++ < 2) || (name(r.request()) === 't3_f2' && m++ < 2) ? r.abort() : r.continue())); await make(p); await sleep(6000); assert.ok(m >= 3); assert.equal(await p.locator('.looks img.none').count(), 0, '後から読めた絵が戻らない');
    assert.equal(await p.evaluate(() => window.old), 0, '昔の絵が出た'); assert.deepEqual(bad, []); console.log('1枚だけ読めない時 OK');
  };
  const none = async () => {
    const { p, bad } = await open((r) => r.abort()); await sleep(4000); await shot(p, 'f'); await make(p); await sleep(800); await shot(p, 'g');
    assert.equal(await p.evaluate(() => window.old), 0, '昔の絵が出た'); assert.equal(await p.evaluate(() => [...document.images].filter((i) => !i.naturalWidth && !i.classList.contains('none')).length), 0, 'こわれた絵の印が見えている'); assert.deepEqual(bad, []); console.log('全部読めない時 OK');
  };
  await Promise.all([slow(), one(), none()]); await b.close(); web.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
