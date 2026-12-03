// 全問題を1問ずつ描画し、正しい答えで答えて「正解」と判定されるかを確かめる（Playwright）
// 使い方: （リポジトリのルートで http サーバーを起動してから）node tools/smoke_all.cjs [ポート]
const { chromium } = require('playwright');
(async () => {
  const port = process.argv[2] || '8765';
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push('PE ' + e.message));
  await p.goto(`http://localhost:${port}/intern2026/202610/internW/?debug=1&skipop=1&nospeak=1`); await p.waitForTimeout(600);
  const r = await p.evaluate(async () => {
    const { ask, QB } = window.__THZ; const host = document.createElement('div'); document.body.append(host);
    const bad = []; let n = 0;
    for (const id in QB) {
      const q0 = QB[id]; n++;
      const pr = ask(host, q0, { autoSpeak: false });
      await new Promise(r => setTimeout(r, 5));
      const q = window.__THZ_Q, t = q.t, qs = host.querySelector('.quiz');
      try {
        if (['choice', 'listen', 'reply', 'read'].includes(t)) { const a = t === 'read' ? q.sub.a : q.a; qs.querySelectorAll('.choice')[a].click(); }
        else if (t === 'tf') qs.querySelectorAll('.choice')[q.a ? 0 : 1].click();
        else if (t === 'fixit') qs.querySelectorAll('.fword')[q.bad].click();
        else if (t === 'fill') { qs.querySelector('.fillin').value = q.a[0]; qs.querySelector('.go').click(); }
        else if (t === 'order') { for (const w of q.w) { const x = [...qs.querySelectorAll('.pool .tile')].find(e => e.textContent === w && !e.classList.contains('used')); x.click(); } qs.querySelector('.go').click(); }
        else if (t === 'spell') { for (const l of q.w.split('')) { const x = [...qs.querySelectorAll('.pool .tile')].find(e => e.textContent === l && !e.classList.contains('used')); x.click(); } }
        else if (t === 'match') { for (const [en, ja] of q.pairs) { [...qs.querySelectorAll('.mcol:first-child .mitem')].find(e => e.textContent === en).click(); [...qs.querySelectorAll('.mcol:last-child .mitem')].find(e => e.textContent === ja).click(); } }
      } catch (e) { bad.push(id + ' 操作できない: ' + e.message); host.innerHTML = ''; continue; }
      const res = await Promise.race([pr, new Promise(r => setTimeout(() => r({ timeout: true }), 600))]);
      if (!res || res.timeout || !res.ok) bad.push(id + ' (' + t + ') が正解と判定されない');
      host.innerHTML = '';
    }
    return { n, bad };
  });
  console.log(`${r.n} 問を描画して回答`); console.log(r.bad.length ? r.bad.slice(0, 30).join('\n') : '全問題 OK');
  console.log(errs.join('\n') || 'ページのエラーなし'); await b.close(); process.exit(r.bad.length || errs.length ? 1 : 0);
})();
