// ============================================================
//  起動の見はり。ほかのファイルが1つも動かない時でも働くように、
//  古い書き方だけで、いちばん先に読みこむ（module ではない）
//  状態は body の data-boot に1つだけ持つ： loading（準備中） / ready（始められる） / failed（始められない）
// ============================================================
(function () {
  var $ = function (q) { return document.querySelector(q); }, SLOW = 15000;
  var B = window.__boot = { state: '', kind: '', detail: '', notes: [], onretry: null };
  var ua = navigator.userAgent, iOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua), edge = /Edg\//.test(ua), chrome = /Chrome\//.test(ua) && !edge, phone = iOS || android;

  // ---------- 原因と、ためすこと ----------
  function accel() {
    if (phone) return [];
    if (edge) return ['Edge の「設定」→「システムとパフォーマンス」で、グラフィックス アクセラレーションをオンにして、Edge を再起動する。'];
    if (chrome) return ['Chrome の「設定」→「システム」で、「グラフィック アクセラレーションが使用可能な場合は使用する」をオンにして、Chrome を再起動する。'];
    return ['ブラウザの設定で、グラフィック（ハードウェア）アクセラレーションが切られていないか確かめる。'];
  }
  var other = iOS ? 'アプリの中の画面で開いている時は、Safari で開きなおす。' : android ? 'アプリの中の画面で開いている時は、Chrome で開きなおす。' : '別のブラウザ（Chrome・Edge・Safari の最新版）で開いてみる。';
  var update = phone ? '端末の OS とブラウザを、最新版に更新する。' : 'ブラウザと、パソコンのグラフィックドライバーを最新版に更新する。';
  var close = 'ほかのタブやアプリを閉じて、「もう一度ためす」を押す。', again = phone ? 'ブラウザをいったん終了して開きなおす。直らなければ、端末を再起動する。' : 'ブラウザをすべて閉じて開きなおす。直らなければ、パソコンを再起動する。';
  var WHY = {
    gl: ['このブラウザで、3D の描画（WebGL 2）を始められませんでした。', function () { return [close, again].concat(accel(), [other, update]); }],
    nogl: ['このブラウザは、3D の描画（WebGL 2）に対応していないか、使えない設定になっています。', function () { return [update, other].concat(accel()); }],
    feature: ['この端末の 3D 描画には、このゲームに必要な機能（小数の描画先）がありません。', function () { return [update, other, '別の端末で開いてみる。']; }],
    old: ['ブラウザが古いため、プログラムを読みこめませんでした。', function () { return [update, other]; }],
    net: ['ゲームのデータを、最後まで読みこめませんでした。', function () { return ['通信の状態を確かめて、「もう一度ためす」を押す。', '広告や通信を止める拡張機能を使っている時は、このページだけ切ってみる。']; }],
    file: ['ファイルを直接開いているため、始められません。', function () { return ['公開ページの URL から開く。', '手元で動かす時は、フォルダを簡易サーバーで開く（README に書いてあります）。']; }],
    lost: ['3D の描画が、途中で止まりました。元にもどせませんでした。', function () { return [close, again].concat(accel(), [update]); }],
    init: ['3D の準備の途中で、問題が起きました。', function () { return ['「もう一度ためす」を押す。', close, again, other]; }]
  };

  // ---------- 表示 ----------
  function set(s) { B.state = s; document.body.setAttribute('data-boot', s); }
  function status(t) { var e = $('#boot'); if (e && e.textContent !== t) e.textContent = t; }
  var slow = 0;
  function arm() { clearTimeout(slow); slow = setTimeout(function () { if (B.state === 'loading') { status('まだ読みこんでいます… 通信が遅いのかもしれません'); arm(); } }, SLOW); }
  B.loading = function (t) { if (B.state !== 'loading') { set('loading'); $('#fail').hidden = true; } status('読みこみ中… ' + (t || '')); $('#start').disabled = true; $('#start').textContent = '準備中…'; arm(); };
  B.ready = function (label) { clearTimeout(slow); set('ready'); B.kind = ''; $('#fail').hidden = true; status(B.notes.length ? B.notes[0] : '準備ができました'); $('#start').disabled = false; $('#start').textContent = label || 'はじめる'; };
  B.note = function (t) { if (B.notes.indexOf(t) < 0) B.notes.push(t); };
  B.info = function () { return ['五時間目 起動の記録', '原因: ' + B.kind, '内容: ' + B.detail, 'ブラウザ: ' + ua, '画面: ' + innerWidth + 'x' + innerHeight + ' @' + (window.devicePixelRatio || 1), '描画: ' + (B.gpu || '不明'), 'WebGL2: ' + (window.WebGL2RenderingContext ? 'あり' : 'なし')].join('\n'); };
  B.fail = function (kind, detail) {
    if (B.state === 'failed') return; if (!WHY[kind]) kind = 'init'; clearTimeout(slow); set('failed'); B.kind = kind; B.detail = String(detail && detail.message || detail || '').slice(0, 400);
    status(''); $('#start').disabled = true; $('#start').textContent = 'はじめられません'; var f = $('#fail'), ul = f.querySelector('ol'); f.querySelector('.why').textContent = WHY[kind][0]; ul.textContent = '';
    WHY[kind][1]().forEach(function (t) { var li = document.createElement('li'); li.textContent = t; ul.appendChild(li); }); f.querySelector('pre').textContent = B.info(); f.hidden = false; $('#title').scrollTop = 0;
    if (!B.ui) ['#loadBtn', '#loopBtn', '#cfgBtn'].forEach(function (q) { $(q).disabled = true; }); // 本体が読めていない時は、押しても動かないボタンを止めておく
  };

  // ---------- WebGL が使えるか。調べたら、すぐに手ばなす ----------
  B.check = function () {
    if (!window.WebGL2RenderingContext) return { ok: false, kind: 'nogl', msg: 'WebGL2RenderingContext がありません' };
    var c = document.createElement('canvas'), why = '', gl = null, r; c.width = c.height = 1; c.addEventListener('webglcontextcreationerror', function (e) { why = e.statusMessage || ''; });
    try { gl = c.getContext('webgl2'); } catch (e) { why = e.message; }
    if (!gl) return { ok: false, kind: 'gl', msg: why || 'webgl2 の描画先を作れません' };
    try { B.gpu = String(gl.getParameter(gl.RENDERER)); var d = gl.getExtension('WEBGL_debug_renderer_info'); if (d) B.gpu = String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL) || B.gpu); } catch (e) { }
    r = gl.isContextLost() ? { ok: false, kind: 'gl', msg: '作った直後に失われました' } : gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float') ? { ok: true } : { ok: false, kind: 'feature', msg: 'EXT_color_buffer_float がありません' };
    try { var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) { } c.width = c.height = 0; return r;
  };

  // ---------- 本体が動き出す前のつまずき ----------
  addEventListener('error', function (e) {
    if (B.state !== 'loading') return; var t = e.target;
    if (t && t.id === 'main') { B.fail('net', 'js/main.js か、その中で使うファイルを読めません'); return; }
    if (!B.ui && e.message && /\/(js|lib)\//.test(e.filename || '')) B.fail(/SyntaxError|Unexpected|import|export/i.test(e.message) ? 'old' : 'init', e.message + ' ' + (e.filename || '').split('/').pop() + ':' + e.lineno);
  }, true);
  document.addEventListener('DOMContentLoaded', function () {
    $('#retry').onclick = function () { if (B.onretry) B.onretry(); else location.reload(); };
    $('#copy').onclick = function () { var b = this, done = function (t) { b.textContent = t; setTimeout(function () { b.textContent = '記録をコピー'; }, 2500); }; try { navigator.clipboard.writeText(B.info()).then(function () { done('コピーしました'); }, function () { done('下の文を選んでください'); }); } catch (e) { done('下の文を選んでください'); } };
    if (location.protocol === 'file:') B.fail('file', 'file: で開いています'); else if (!('noModule' in document.createElement('script'))) B.fail('old', 'module に対応していません');
  });
  B.begin = function () { B.loading('プログラム'); };
})();
