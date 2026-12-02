// ============================================================
//  起動：タップ（音を鳴らすため）→ オープニング（初回）→ タイトル → マップ
//  開発用：?debug=1&node=<ステージID>（そのステージを開く）&open=1（全部開く）&skipop=1
// ============================================================
import { S, save, hasSave, reset } from './save.js?v=1';
import { G } from './core.js?v=1';
import * as audio from './audio.js?v=1';
import { h, btn, layer, hud, $, confirmBox } from './ui.js?v=1';
import * as stage from './stage.js?v=1';
import { opening, titleOverlay } from './cinema.js?v=1';
import { showMap, openNode, isClear } from './game.js?v=1';
import { runTalk } from './talk.js?v=1';
import { initWake } from './wake.js?v=1';
import { NODE, ORDER } from './review.js?v=1';
import { missing } from './data/wordq.js?v=1';
import { purgeArt } from './art.js?v=1';

if (G.debug) window.__THZ_DEBUG = true;
if (missing.length) console.warn('単語帳にない語:', missing.join(', '));
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => { });
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); purgeArt(); } });
['pointerdown', 'touchend'].forEach(ev => document.addEventListener(ev, () => audio.init(true), { capture: true, passive: true }));
initWake();

const tap = $('#tap');
tap.addEventListener('click', async () => {
  audio.init(true);
  tap.classList.remove('show');
  S.log.sessions = (S.log.sessions || 0) + 1;
  const node = G.debug && G.q.get('node');
  if (node && NODE[node]) { if (!S.name) S.name = 'テスト'; return openNode(node); }
  if (!S.seenOpening && !(G.debug && G.q.get('skipop') === '1')) { await opening(); S.seenOpening = true; save(); }
  title();
}, { once: true });

function title() {
  G.mode = 'title';
  hud().innerHTML = '';
  titleOverlay();
  audio.play('title');
  const started = hasSave() && S.name;
  const box = h('div', { class: 'titlemenu' },
    started ? btn(`つづきから <small>${S.name}　Lv ${S.level}</small>`, startOrPrologue, 'big') : null,
    started ? btn('はじめから', async () => { if (!(await confirmBox('今の記録を消して、はじめからにしますか？'))) return; reset(); location.reload(); }, 'sub') : btn('はじめる', startOrPrologue, 'big'),
    btn('オープニングを見る', async () => { stage.ST.overlay = null; await opening(); title(); }, 'sub small'),
    h('div', { class: 'tnote', text: '🔊 音が出ます　／　iPhone は縦持ちで' }));
  layer().innerHTML = ''; layer().className = 'title'; layer().append(box);
}
// 名前がない（プロローグをまだ見ていない）ならプロローグへ。プロローグの中で名前を聞く
async function startOrPrologue() { stage.ST.overlay = null; if (!S.name || !isClear(ORDER[0])) return openNode(ORDER[0]); showMap(); }
