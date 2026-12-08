// ============================================================
//  起動：タップ（音を鳴らすため）→ オープニング（初回）→ タイトル → マップ
//  開発用：?debug=1&node=<ステージID>（そのステージを開く）&open=1（全部開く）&skipop=1
// ============================================================
import { S, save, hasSave, reset } from './save.js?v=65';
import { G } from './core.js?v=65';
import * as audio from './audio.js?v=65';
import { h, btn, layer, hud, $, confirmBox } from './ui.js?v=65';
import * as stage from './stage.js?v=65';
import { opening, titleOverlay } from './cinema.js?v=65';
import { showMap, openNode, isClear } from './game.js?v=65';
import { runTalk } from './talk.js?v=65';
import { initWake } from './wake.js?v=65';
import { NODE, ORDER } from './review.js?v=65';
import { missing } from './data/wordq.js?v=65';
import { purgeArt } from './art.js?v=65';
import { unlockSpeech } from './speech.js?v=65';
import { loginEntry } from './login_entry.js?v=65';
import { ask } from './quiz.js?v=65';
import { QB } from './review.js?v=65';

if (G.debug) window.__THZ_DEBUG = true;
if (G.debug && G.q.get('nospeak') === '1') S.settings.speak = false;
if (G.debug) window.__THZ = { ask, QB, audio };
if (missing.length) console.warn('単語帳にない語:', missing.join(', '));
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => { });
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); purgeArt(); } });
['pointerdown', 'touchend'].forEach(ev => document.addEventListener(ev, () => audio.init(true), { capture: true, passive: true }));
initWake();
// 原因のわからない不具合を調べられるように、エラーを画面の上に数秒だけ出す（タップで消える）。最後のエラーは localStorage に残す
function showErr(msg) {
  try { localStorage.setItem('thz_lasterr', new Date().toISOString() + ' ' + msg); } catch (e) { }
  try {
    let el = document.getElementById('errbar');
    if (!el) { el = document.createElement('div'); el.id = 'errbar'; el.style.cssText = 'position:fixed;left:6px;right:6px;top:calc(env(safe-area-inset-top,0px) + 6px);z-index:99999;background:rgba(120,10,30,.92);color:#fff;font:11px/1.4 monospace;padding:6px 8px;border-radius:6px;word-break:break-all'; el.onclick = () => el.remove(); document.body.append(el); }
    el.textContent = 'エラー: ' + String(msg).slice(0, 220); clearTimeout(el._t); el._t = setTimeout(() => el.remove(), 9000);
  } catch (e) { }
}
window.addEventListener('error', e => showErr((e.message || 'error') + ' @' + String(e.filename || '').split('/').pop() + ':' + (e.lineno || '')));
window.addEventListener('unhandledrejection', e => showErr('Promise: ' + ((e.reason && (e.reason.stack || e.reason.message)) || e.reason)));

if (G.debug && G.q.get('monsters') === '1') {
  // 敵の絵の見本（開発用）：全種を並べて描く
  import('./monsters.js?v=65').then(m => {
    const shapes = ['wraith', 'knight', 'wing', 'monolith', 'echo', 'king', 'clock', 'tower', 'mask', 'serpent', 'golem', 'king'];
    const cols = [['#1e2742', '#7fd0ff'], ['#1e222e', '#ff4a4a'], ['#2a1830', '#ff5fb0'], ['#1c2a3a', '#5ff0d0'], ['#2a2346', '#a98bff'], ['#160c26', '#ff3d8a'], ['#0c1018', '#7fd8ff'], ['#1c1410', '#ffd23f'], ['#10121a', '#e8e8ff'], ['#10232a', '#2ef0e0'], ['#241612', '#ffb03d'], ['#06060c', '#ffffff']];
    stage.ST.bg = 'boss'; stage.ST.overlay = (c, w, h, t) => { const sz = Math.min(w / 3.3, h / 4.3); shapes.forEach((sh, i) => { const x = w * (0.17 + (i % 3) * 0.33), y = h * (0.12 + Math.floor(i / 3) * 0.235) + sz * 0.5; m.drawMonster(c, { shape: sh, c1: cols[i][0], c2: cols[i][1], glyph: sh.toUpperCase(), crown: i === 5 || i === 11, horns: i === 5 || i === 1 || i === 10, seed: i + 3 }, x, y, sz, t, {}); }); };
    document.getElementById('tap').classList.remove('show');
  });
}
const tap = $('#tap');
tap.addEventListener('click', async () => {
  unlockSpeech('Transcend Horizon.'); audio.init(true);
  tap.classList.remove('show');
  S.log.sessions = (S.log.sessions || 0) + 1;
  const ct = G.debug && G.q.get('clearto');
  if (ct && ORDER.includes(ct)) { S.seenOpening = true; ORDER.slice(0, ORDER.indexOf(ct)).forEach(id => { S.nodes[id] = S.nodes[id] || { clear: true, best: 0.8, rank: 'A', plays: 1 }; S.nodes[id].clear = true; }); save(); }
  const lvq = G.debug && +G.q.get('level'); if (lvq) { S.level = Math.max(S.level, lvq); save(); }   // 開発用：レベルを指定
  const boost = G.debug && +G.q.get('boost');
  if (boost) { Object.keys(S.pts).forEach(k => { S.pts[k] = Math.max(S.pts[k] || 0, boost / 5); }); save(); }
  const node = G.debug && G.q.get('node');
  if (node && NODE[node]) return openNode(node);
  if (!S.seenOpening && !(G.debug && G.q.get('skipop') === '1')) { await opening(); S.seenOpening = true; save(); }
  title();
}, { once: true });

// 遊んでいる最中に、ページが読み込み直された（iPhone のメモリ不足など）ときは、「タップしてはじめる」画面もタイトルも飛ばして、マップへ戻る。
// 音は最初のタッチで鳴り始める（audio.init と読み上げの準備を、最初のタッチに任せる）
try {
  if (!G.debug && sessionStorage.getItem('thz_play') === '1' && hasSave() && isClear(ORDER[0])) {
    tap.classList.remove('show');
    document.addEventListener('click', () => { unlockSpeech('Welcome back.'); audio.init(true); }, { once: true, capture: true });
    S.log.sessions = (S.log.sessions || 0) + 1;
    startOrPrologue();
  }
} catch (e) { }

function title() {
  G.mode = 'title';
  hud().innerHTML = '';
  titleOverlay();
  audio.play('title');
  const started = hasSave() && isClear(ORDER[0]);
  // 遊んでいる最中に、ページが自動で読み込み直された（iPhone のメモリ不足や更新など）ときは、タイトルで止めずにマップへ戻す
  try { if (started && !(G.debug && G.q.get('title') === '1') && sessionStorage.getItem('thz_play') === '1') { sessionStorage.removeItem('thz_resume'); return startOrPrologue(); } } catch (e) { }
  const box = h('div', { class: 'titlemenu' },
    started ? btn(`つづきから <small>Lv ${S.level}</small>`, startOrPrologue, 'big') : null,
    started ? btn('はじめから', async () => { if (!(await confirmBox('今の記録を消して、はじめからにしますか？'))) return; reset(); try { sessionStorage.removeItem('thz_play'); } catch (e) { } location.reload(); }, 'sub') : btn('はじめる', startOrPrologue, 'big'),
    btn('オープニングを見る', async () => { stage.ST.overlay = null; await opening(); title(); }, 'sub small'),
    h('div', { class: 'tnote', text: '🔊 音が出ます　／　iPhone は縦持ちで' }));
  layer().innerHTML = ''; layer().className = 'title'; layer().append(box);
}
// 名前がない（プロローグをまだ見ていない）ならプロローグへ。プロローグの中で名前を聞く
async function startOrPrologue() { stage.ST.overlay = null; try { sessionStorage.setItem('thz_play', '1'); } catch (e) { } if (!isClear(ORDER[0])) return openNode(ORDER[0]); await loginEntry(); showMap(); }   // 毎日ログイン・おかえりの表示のあとで、マップへ
