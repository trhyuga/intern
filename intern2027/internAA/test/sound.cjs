/* node test/sound.cjs　ほかのアプリへ移って戻った時に、音が続くか。iPhone の「止まったまま再開できない」状態は、まねて作る */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert'), ROOT = path.join(__dirname, '..');
const TYPE = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.html': 'text/html' };
const sv = http.createServer((q, r) => { const f = path.join(ROOT, q.url.split('?')[0].replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.statusCode = e ? 404 : 200; r.setHeader('content-type', TYPE[path.extname(f)] || 'text/plain'); r.end(d); }); }).listen(0);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  for (const [name, ua, stuck] of [['Android', 'Mozilla/5.0 (Linux; Android 15) Chrome/140', ''], ['iPhone 再開できない', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 'dead'], ['iPhone 動いているふり', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 'fake']]) {
    const c = await b.newContext({ userAgent: ua }), p = await c.newPage(), bad = []; p.on('pageerror', (e) => bad.push(e.message));
    await p.addInitScript((stuck) => {
      let hid = false; Object.defineProperty(document, 'hidden', { get: () => hid }); window.L = []; window.acs = [];
      const AC = AudioContext, st = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { L.push({ d: +this.buffer.duration.toFixed(1), loop: this.loop, from: a[1] || 0, ac: acs.indexOf(this.context) }); return st.apply(this, a); };
      window.AudioContext = class extends AC { constructor() { super(); acs.push(this); this.ear = this.createAnalyser(); this.ear.connect(super.destination); } get destination() { return this.ear || super.destination; } get state() { return this.broken ? (stuck === 'dead' ? 'interrupted' : 'running') : super.state; } resume() { return this.broken ? new Promise(() => {}) : super.resume(); } };
      window.hide = (v) => { hid = v; if (v && stuck) { const a = acs.at(-1); AC.prototype.suspend.call(a); a.broken = true; } document.dispatchEvent(new Event('visibilitychange')); };
      window.loud = () => { const c0 = acs.at(-1), t0 = c0.currentTime, e = c0.ear, d = new Float32Array(e.fftSize); let m = 0; return new Promise((ok) => { let n = 0; const f = () => { e.getFloatTimeDomainData(d); for (const v of d) m = Math.max(m, Math.abs(v)); ++n < 20 ? setTimeout(f, 30) : ok(c0.currentTime > t0 ? m : 0); }; f(); }); };      // 時計が進んでいなければ、鳴っていない
    }, stuck);
    await p.goto(`http://localhost:${sv.address().port}/`); await p.waitForSelector('.logo'); await p.evaluate(async () => { window.s = await import('./js/sound.js'); s.unlock(); s.scene('title', false); }); await p.click('.logo'); await sleep(2500);
    assert.ok(await p.evaluate(() => loud()) > .001, name + ' 最初の曲');
    await p.evaluate(() => hide(true)); await sleep(700); assert.ok(stuck || await p.evaluate(() => acs.at(-1).state) === 'suspended', '離れている間は止まる');
    const before = await p.evaluate(async () => { for (let i = 0; i < 5; i++) s.play('gift', 'away' + i); return L.length; }); await sleep(300); await p.evaluate(() => hide(false)); await sleep(500); assert.equal(await p.evaluate(() => L.length), before, '離れている間の効果音が、戻った時にまとめて鳴らない');
    await p.click('.logo'); await sleep(1600); const r = await p.evaluate(async () => ({ n: acs.length, loud: await loud(), L, state: acs.at(-1).state })); assert.ok(r.loud > .001, name + ' 戻った後の曲 ' + JSON.stringify(r)); assert.equal(r.n, stuck ? 2 : 1); if (stuck) { const x = r.L.filter((l) => l.loop && l.ac === 1); assert.equal(x.length, 1, '曲が重ならない'); assert.ok(x[0].from > 1.5 && x[0].from < 8, '続きから'); }
    /* 離れている間に場面が変わった時は、新しい曲に。何度くり返しても鳴る */
    for (let k = 0; k < 3; k++) { await p.evaluate((n) => { hide(true); s.scene(n, false); }, ['journey', 'keeper', 'campfire'][k]); await sleep(200); await p.evaluate(() => hide(false)); await p.click('.logo'); await sleep(900); }
    const e = await p.evaluate(async () => { s.play('tap'); return { loud: await loud(), last: L.filter((l) => l.loop).at(-1), open: acs.filter((a) => !a.broken && a.state !== 'closed').length, tap: L.at(-1).loop }; }); assert.ok(e.loud > .001 && Math.abs(e.last.d - 58.5) < .3 && e.last.from === 0 && e.open === 1 && !e.tap, name + JSON.stringify(e));
    /* 消音にしたまま行き来しても鳴らず、戻せば鳴る */
    await p.evaluate(() => { s.change('off', true); hide(true); hide(false); }); await p.click('.logo'); await sleep(900); assert.ok(await p.evaluate(() => loud()) < .002, '消音'); await p.evaluate(() => { s.change('off', false); s.unlock(); }); await p.click('.logo'); await sleep(1500); assert.ok(await p.evaluate(() => loud()) > .001, '消音を戻す');
    assert.deepEqual(bad, []); console.log(name, 'OK'); await c.close();
  }
  await b.close(); process.exit();
})().catch((e) => { console.error(e); process.exit(1); });
