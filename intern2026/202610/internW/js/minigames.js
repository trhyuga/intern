// ============================================================
//  修行場のサブゲーム（時間制限つき。ベストスコアを記録し、コインと力が少し手に入る）
//   ・茶道部（Eddy）  ：単語を「名詞・動詞・形容詞」に仕分ける早押し
//   ・技名ラボ（Jun） ：クリア済みの範囲の並べ替え問題を、時間内にいくつ組めるか
//   ・取材ラッシュ（Riko）：答えを見て、合う疑問詞を選ぶ
//  戦闘のようにダメージはなく、何度でも遊べる。コインは購買部で回復薬・ヒント券に変えられる
// ============================================================
import { S, save, grow, addXP, dailyAdd } from './save.js?v=18';
import { h, btn, layer, hud, toast, face } from './ui.js?v=18';
import { sfx, play } from './audio.js?v=18';
import { speak, idle } from './speech.js?v=18';
import * as stage from './stage.js?v=18';
import { BANK } from './data/wordq.js?v=18';
import { ask, explain, afterCorrect, answerText } from './quiz.js?v=18';
import { QB, NODE, ORDER } from './review.js?v=18';
import { shuffle, sleep, pick, esc } from './core.js?v=18';

const isClear = id => !!(S.nodes[id] && S.nodes[id].clear);

// ---------- 共通：タイマー・終了画面 ----------
function frame(title, ally, secs, bg) {
  stage.ST.bg = bg; stage.setEnemy(null); stage.ST.ground = 0.46;
  stage.setActors(ally ? [{ id: ally, x: 0.5, expr: 'normal' }] : []);
  const bar = h('div', { class: 'bar e' }, h('i'));
  const info = h('div', { class: 'bprog', text: '' });
  const top = h('div', { class: 'bhud' }, h('div', { class: 'ename', text: title }), bar, info);
  hud().innerHTML = ''; hud().append(top);
  const host = h('div', { class: 'qhost' });
  const panel = h('div', { class: 'bpanel' }, host);
  layer().innerHTML = ''; layer().className = 'battle'; layer().append(panel);
  const T = { left: secs, total: secs, over: false };
  const t0 = performance.now();
  const iv = setInterval(() => { T.left = Math.max(0, secs - (performance.now() - t0) / 1000); bar.firstChild.style.width = (T.left / secs * 100) + '%'; bar.firstChild.style.background = T.left < 10 ? 'linear-gradient(90deg,#ff2d55,#ff7a4a)' : 'linear-gradient(90deg,#4fd1ff,#2be38f)'; if (T.left <= 0) T.over = true; }, 100);
  return { host, info, T, stop: () => clearInterval(iv) };
}
function finish(key, title, score, extra = '') {
  return new Promise(res => {
    const best = (S.mini && S.mini[key]) || 0;
    S.mini = S.mini || {};
    const isBest = score > best; if (isBest) S.mini[key] = score;
    const coins = Math.round(score * 2.5);
    S.coins += coins; dailyAdd('mini'); const ups = addXP(Math.round(score * 2));
    save();
    hud().innerHTML = '';
    sfx(score >= 10 ? 'level' : 'coin');
    const el = h('div', { class: 'result win' },
      h('div', { class: 'rtitle', text: 'TIME UP' }),
      h('div', { class: 'rsub', text: title }),
      h('div', { class: 'rgrid', style: { gridTemplateColumns: '1fr 1fr' } }, h('div', {}, h('small', { text: 'スコア' }), h('b', { text: score })), h('div', {}, h('small', { text: 'ベスト' }), h('b', { text: Math.max(best, score) }))),
      isBest && best ? h('div', { class: 'over', text: '🏆 ベスト更新！' }) : null,
      h('div', { class: 'rrew', html: `🪙 +${coins}　EXP +${Math.round(score * 2)}${ups ? '<div class="lvup">LEVEL UP!</div>' : ''}` }),
      extra ? h('div', { class: 'radvice', html: extra }) : null,
      h('div', { class: 'row' }, btn('もう一度', () => res('again'), 'sub'), btn('修行場へ', () => res('back'))));
    layer().innerHTML = ''; layer().className = 'resultL'; layer().append(el);
  });
}

// ---------- 茶道部：品詞の仕分け ----------
const POS = { noun: ['名詞', 'もの・人・場所'], verb: ['動詞', '動き・状態'], adjective: ['形容詞', 'ようす・性質'] };
const AMBIG = new Set('drink watch cook light kind fine free left right hard fast cold close open play show walk dance rain snow answer study cry smile laugh call visit plan work practice report text end turn cross try help talk stay trip fish cut paint mix wash clean iron present second order point rest park bat race fan match mind miss mean change finish count camp ski sing swim run jump love hope wish need act step guide pack pass hold last lead press store watch fly bank can may will bear lie rule'.split(' '));
function teaPool() {
  const learned = Object.keys(S.words).map(w => w.toLowerCase());
  const all = Object.values(BANK).filter(w => POS[w.pos] && !AMBIG.has(w.en.toLowerCase()) && !w.en.includes(' ') && ['E', '1', '2'].includes(w.gr));
  const mine = all.filter(w => learned.includes(w.en.toLowerCase()));
  return mine.length >= 24 ? mine : shuffle(all).slice(0, 80).concat(mine);
}
export async function teaGame() {
  for (;;) {
    play('prep');
    const F = frame('🍵 茶道部：品詞の仕分け', 'eddy', 50, 'yose');
    stage.actorExpr('eddy', 'smug');
    const pool = shuffle(teaPool());
    let score = 0, combo = 0, best = 0, i = 0, miss = 0;
    F.info.textContent = 'Eddy「名詞・動詞・形容詞に仕分けろ。茶碗は割るなよ」';
    while (!F.T.over) {
      const w = pool[i++ % pool.length];
      const p = await new Promise(res => {
        F.host.innerHTML = '';
        const q = h('div', { class: 'quiz' }, h('div', { class: 'qlabel', text: 'この語は？ ／ What kind of word?' }), h('div', { class: 'qmain', style: { justifyContent: 'center', fontSize: '38px' } }, w.en));
        const row = h('div', { class: 'choices', style: { gridTemplateColumns: '1fr 1fr 1fr' } });
        Object.entries(POS).forEach(([k, v]) => { const b = h('button', { class: 'choice', style: { textAlign: 'center', minHeight: '64px' } }, h('div', { text: v[0] }), h('small', { text: v[1], style: { fontSize: '10px', opacity: .7, fontWeight: 500 } })); b.onclick = () => { if (b.disabled) return; row.querySelectorAll('button').forEach(x => x.disabled = true); b.classList.add(k === w.pos ? 'ok' : 'ng'); res(k); }; row.append(b); });
        q.append(row); F.host.append(q); speak(w.en, { interrupt: true });
        const chk = setInterval(() => { if (F.T.over) { clearInterval(chk); res(null); } }, 120);
      });
      if (p === null) break;
      if (p === w.pos) { score += 1 + Math.min(combo, 5) * 0; combo++; best = Math.max(best, combo); sfx('ok'); stage.burst(stage.size().w / 2, stage.size().h * 0.3, '#2be38f', 8); S.words[w.en] = w.ja; await sleep(220); }
      else { combo = 0; miss++; sfx('ng'); F.info.textContent = `${w.en}（${w.ja}）は ${POS[w.pos][0]}`; await sleep(900); F.info.textContent = ''; }
      if (combo && combo % 5 === 0) { score += 2; stage.floatText(stage.size().w / 2, stage.size().h * 0.25, `${combo} COMBO +2`, '#ffd23f', 30); sfx('level'); }
    }
    F.stop(); grow('VOC', Math.min(1.2, score * 0.03));
    const r = await finish('tea', '🍵 茶道部', score, `ミス ${miss} 回　最大コンボ ${best}　<br>仕分けた単語は図鑑に載ります。`);
    if (r !== 'again') return;
  }
}

// ---------- 技名ラボ：並べ替え ----------
export async function labGame() {
  const ids = Object.keys(QB).filter(id => QB[id].t === 'order' && isClear(NODE_OF(QB[id].unit)));
  if (ids.length < 5) { toast('まず Unit 1 以降をクリアしよう'); return; }
  for (;;) {
    play('battle');
    const F = frame('🎬 技名ラボ：構文を組み上げろ', 'jun', 90, 'school');
    stage.actorExpr('jun', 'smug');
    F.info.textContent = 'Jun「正しい語順の文だけが、技になる。制限時間は90秒」';
    const pool = shuffle(ids); let i = 0, score = 0, miss = 0;
    while (!F.T.over) {
      const q = QB[pool[i++ % pool.length]];
      const res = await ask(F.host, q, {});
      if (res.ok) { score++; sfx('ok'); speak(answerText(q)); stage.burst(stage.size().w / 2, stage.size().h * 0.3, '#4fd1ff', 12); await sleep(450); }
      else { miss++; F.info.textContent = '正解：' + answerText(q); sfx('ng'); await sleep(1600); F.info.textContent = ''; }
      F.info.textContent = F.info.textContent || `${score} 完成`;
    }
    F.stop(); grow('EXP', Math.min(1.2, score * 0.1)); grow('GRM', Math.min(0.8, score * 0.06));
    const r = await finish('lab', '🎬 技名ラボ', score, `完成 ${score}　ミス ${miss}`);
    if (r !== 'again') return;
  }
}
const NODE_OF = unitId => ORDER.find(id => NODE[id].unit.id === unitId && NODE[id].node.type === 'boss') || ORDER.find(id => NODE[id].unit.id === unitId);

// ---------- 取材ラッシュ：疑問詞 ----------
const WH = ['What', 'Who', 'Where', 'When', 'How', 'How many', 'What time', 'Whose'];
const REPORT = [
  ["It's a camera.", 'What', 'それはカメラです。'], ["It's a famous castle.", 'What', 'それは有名な城です。'], ['I like soccer.', 'What', '私はサッカーが好きです。'], ['I have a headache.', 'What', '頭が痛いです。'],
  ["He's my brother.", 'Who', '彼は私の兄です。'], ['That girl is Riko.', 'Who', 'あの女の子は理子です。'], ["She's our new teacher.", 'Who', '彼女は私たちの新しい先生です。'], ['Jun broke it.', 'Who', '純がこわしました。'],
  ["It's next to the gym.", 'Where', '体育館のとなりです。'], ['I live in Osaka.', 'Where', '私は大阪に住んでいます。'], ['In the library.', 'Where', '図書館の中です。'], ["It's under the desk.", 'Where', '机の下です。'],
  ['On Monday.', 'When', '月曜日です。'], ['After school.', 'When', '放課後です。'], ['Last summer.', 'When', 'この前の夏です。'], ['In April.', 'When', '4月です。'],
  ['By bus.', 'How', 'バスで。'], ['I walk.', 'How', '歩いて行きます。'], ["I'm fine, thank you.", 'How', '元気です、ありがとう。'], ['With a pen.', 'How', 'ペンで。'],
  ['Three.', 'How many', '3つです。'], ['I have two dogs.', 'How many', '犬を2匹飼っています。'], ['Thirty students.', 'How many', '30人の生徒です。'], ['Five pencils.', 'How many', '鉛筆5本です。'],
  ["It's seven thirty.", 'What time', '7時30分です。'], ['At six.', 'What time', '6時です。'], ["It's ten o'clock.", 'What time', '10時です。'],
  ["It's mine.", 'Whose', 'それは私のものです。'], ["It's Eddy's.", 'Whose', 'それはエディのです。'], ["They're hers.", 'Whose', 'それらは彼女のものです。'],
];
export async function reportGame() {
  for (;;) {
    play('uk');
    const F = frame('📰 取材ラッシュ：疑問詞', 'riko', 60, 'school');
    stage.actorExpr('riko', 'smug');
    F.info.textContent = 'Riko「答えから逆算して、聞くべき質問を当てて！」';
    const pool = shuffle(REPORT); let i = 0, score = 0, miss = 0, combo = 0;
    while (!F.T.over) {
      const [ans, wh, ja] = pool[i++ % pool.length];
      const got = await new Promise(res => {
        F.host.innerHTML = '';
        const q = h('div', { class: 'quiz' }, h('div', { class: 'qlabel', text: 'この答えに合う質問は？ ／ Which question fits?' }), h('div', { class: 'qmain', style: { justifyContent: 'center' } }, '“' + ans + '”'), S.settings.ja ? h('div', { class: 'qsub', style: { textAlign: 'center' }, text: ja }) : null);
        const row = h('div', { class: 'choices', style: { gridTemplateColumns: '1fr 1fr 1fr 1fr' } });
        WH.forEach(k => { const b = h('button', { class: 'choice', style: { textAlign: 'center', minHeight: '54px', fontSize: '14px', padding: '4px' }, text: k + ' ～?' }); b.onclick = () => { if (b.disabled) return; row.querySelectorAll('button').forEach(x => x.disabled = true); b.classList.add(k === wh ? 'ok' : 'ng'); if (k !== wh) [...row.children].find(x => x.textContent.startsWith(wh + ' ～')).classList.add('ok'); res(k); }; row.append(b); });
        q.append(row); F.host.append(q); speak(ans, { interrupt: true });
        const chk = setInterval(() => { if (F.T.over) { clearInterval(chk); res(null); } }, 120);
      });
      if (got === null) break;
      if (got === wh) { score++; combo++; sfx('ok'); await sleep(260); if (combo % 5 === 0) { score += 2; sfx('level'); stage.floatText(stage.size().w / 2, stage.size().h * 0.25, `${combo} COMBO +2`, '#ffd23f', 30); } }
      else { miss++; combo = 0; sfx('ng'); await sleep(1100); }
    }
    F.stop(); grow('LIS', Math.min(0.6, score * 0.03)); grow('GRM', Math.min(1, score * 0.05));
    const r = await finish('report', '📰 取材ラッシュ', score, `ミス ${miss}`);
    if (r !== 'again') return;
  }
}

// ---------- 購買部 ----------
export const SHOP = [
  { id: 'potion', icon: '🧪', name: '回復薬', desc: 'ボス戦・通常戦でHPを45%回復', price: 30, max: 5 },
  { id: 'hint', icon: '💡', name: 'ヒント券', desc: '選択肢を2つ消す（ボス戦・通常戦）', price: 40, max: 5 },
];
export function buy(id) {
  const it = SHOP.find(x => x.id === id); if (!it) return false;
  if ((S.items[id] || 0) >= it.max) { toast('これ以上は持てません'); return false; }
  if (S.coins < it.price) { sfx('ng'); toast('コインが足りません'); return false; }
  S.coins -= it.price; S.items[id] = (S.items[id] || 0) + 1; save(); sfx('coin'); return true;
}
