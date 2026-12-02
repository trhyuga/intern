// ============================================================
//  起動：タップ（音を鳴らすため）→ オープニング（初回）→ タイトル → マップ
//  開発用：?debug=1&node=<ステージID>（そのステージを開く）&open=1（全部開く）&skipop=1
// ============================================================
import { S, save, hasSave, reset } from './save.js?v=13';
import { G } from './core.js?v=13';
import * as audio from './audio.js?v=13';
import { h, btn, layer, hud, $, confirmBox } from './ui.js?v=13';
import * as stage from './stage.js?v=13';
import { opening, titleOverlay } from './cinema.js?v=13';
import { showMap, openNode, isClear } from './game.js?v=13';
import { runTalk } from './talk.js?v=13';
import { initWake } from './wake.js?v=13';
import { NODE, ORDER } from './review.js?v=13';
import { missing } from './data/wordq.js?v=13';
import { purgeArt } from './art.js?v=13';
import { unlockSpeech } from './speech.js?v=13';
import { ask } from './quiz.js?v=13';
import { QB } from './review.js?v=13';

if (G.debug) window.__THZ_DEBUG = true;
if (G.debug && G.q.get('nospeak') === '1') S.settings.speak = false;
if (G.debug) window.__THZ = { ask, QB };
if (missing.length) console.warn('単語帳にない語:', missing.join(', '));
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => { });
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); purgeArt(); } });
['pointerdown', 'touchend'].forEach(ev => document.addEventListener(ev, () => audio.init(true), { capture: true, passive: true }));
initWake();

const tap = $('#tap');
tap.addEventListener('click', async () => {
  audio.init(true); unlockSpeech();
  tap.classList.remove('show');
  S.log.sessions = (S.log.sessions || 0) + 1;
  const ct = G.debug && G.q.get('clearto');
  if (ct && ORDER.includes(ct)) { S.seenOpening = true; ORDER.slice(0, ORDER.indexOf(ct)).forEach(id => { S.nodes[id] = S.nodes[id] || { clear: true, best: 0.8, rank: 'A', plays: 1 }; S.nodes[id].clear = true; }); save(); }
  const boost = G.debug && +G.q.get('boost');
  if (boost) { Object.keys(S.pts).forEach(k => { S.pts[k] = Math.max(S.pts[k] || 0, boost / 5); }); save(); }
  const node = G.debug && G.q.get('node');
  if (node && NODE[node]) return openNode(node);
  if (!S.seenOpening && !(G.debug && G.q.get('skipop') === '1')) { await opening(); S.seenOpening = true; save(); }
  title();
}, { once: true });

function title() {
  G.mode = 'title';
  hud().innerHTML = '';
  titleOverlay();
  audio.play('title');
  const started = hasSave() && isClear(ORDER[0]);
  const box = h('div', { class: 'titlemenu' },
    started ? btn(`つづきから <small>Lv ${S.level}</small>`, startOrPrologue, 'big') : null,
    started ? btn('はじめから', async () => { if (!(await confirmBox('今の記録を消して、はじめからにしますか？'))) return; reset(); location.reload(); }, 'sub') : btn('はじめる', startOrPrologue, 'big'),
    btn('オープニングを見る', async () => { stage.ST.overlay = null; await opening(); title(); }, 'sub small'),
    h('div', { class: 'tnote', text: '🔊 音が出ます　／　iPhone は縦持ちで' }));
  layer().innerHTML = ''; layer().className = 'title'; layer().append(box);
}
// 名前がない（プロローグをまだ見ていない）ならプロローグへ。プロローグの中で名前を聞く
async function startOrPrologue() { stage.ST.overlay = null; if (!isClear(ORDER[0])) return openNode(ORDER[0]); showMap(); }
