// ============================================================
//  親密度イベント：仲間との親密度が上がると、学習のコツを教えてくれる会話が増える
//  ・Jun（分析官）だけは、いまの成績（苦手な文法・まちがえやすい単語・復習の時期・いちばん低い力）をもとに、その場で分析と対策を話す
//  ・ほかの6人は、書いておいた会話（js/data/bond_tips_*.js）。シャドーイング、忘れる直前の復習、後ろ読み など
//  ・親密度 Lv1〜5 に対応して5本ずつ。何度でも聞き返せる（図鑑の「話者たち」から）
// ============================================================
import { S, save, STATS, STAT_INFO } from './save.js?v=39';
import { EXPL, TAGNAME } from './data/explain.js?v=39';
import { QB } from './review.js?v=39';
import { bondLv, allyName } from './perks.js?v=39';
import A from './data/bond_tips_a.js?v=39';
import B from './data/bond_tips_b.js?v=39';
import C from './data/bond_tips_c.js?v=39';

const TIPS = { ...A, ...B, ...C };
const JUN_TITLES = ['分析開始', '間違いのくせ', '復習の優先順位', '伸びしろの分析', '総合診断'];
export const hasEvents = id => id === 'jun' || !!TIPS[id];
export const eventTitle = (id, lv) => (id === 'jun' ? JUN_TITLES[lv - 1] : (TIPS[id] && TIPS[id][lv - 1] ? TIPS[id][lv - 1].title : ''));
export const seenKey = (id, lv) => id + ':' + lv;
export const isSeen = (id, lv) => !!(S.bondSeen && S.bondSeen[seenKey(id, lv)]);
export function markSeen(id, lv) { (S.bondSeen || (S.bondSeen = {}))[seenKey(id, lv)] = true; save(); }
export function eventList(id) {
  if (!hasEvents(id)) return [];
  const cur = bondLv(id);
  return [1, 2, 3, 4, 5].map(lv => ({ lv, title: eventTitle(id, lv), open: cur >= lv, seen: isSeen(id, lv) }));
}

// ---------- Jun の分析（いまの成績から作る）----------
const pct = v => Math.round(v * 100);
function analysis() {
  const tags = Object.entries(S.tags || {}).map(([t, v]) => ({ t, n: v.ok + v.ng, acc: (v.ok + v.ng) ? v.ok / (v.ok + v.ng) : 1, ng: v.ng })).filter(x => x.n >= 3 && EXPL[x.t] && !['word', 'listen', 'read', 'spell'].includes(x.t)).sort((a, b) => a.acc - b.acc || b.ng - a.ng);
  const words = []; const seen = new Set();
  Object.entries(S.mastery || {}).forEach(([id, m]) => { const q = QB[id]; if (!q || !q.word || !q.word.en || m.ng < 2 || m.ng <= m.ok) return; if (seen.has(q.word.en)) return; seen.add(q.word.en); words.push({ en: q.word.en, ja: q.word.ja, ng: m.ng, ok: m.ok }); });
  words.sort((a, b) => b.ng - a.ng);
  const due = Object.values(S.mastery || {}).filter(m => S.clock >= m.due && m.b <= 3).length;
  const low = STATS.slice().sort((a, b) => (S.pts[a] || 0) - (S.pts[b] || 0))[0];
  const ans = S.log.answered || 0, acc = ans ? S.log.correct / ans : 0;
  return { tags, words, due, low, ans, acc };
}
const tagLine = x => `「${(TAGNAME && TAGNAME[x.t]) || x.t}」 ${pct(x.acc)}%（${x.n}問中${Math.round(x.acc * x.n)}問）`;
const STAT_ADVICE = {
  VOC: ['Build your word power. Use the Word Practice stage.', '語彙力を上げる。各ユニットの「単語の修行」と、修行場の「つづり特訓」を使え。'],
  GRM: ['Build your grammar. Read the lesson again.', '文法力を上げる。ユニットのレッスン📖をもう一度読み、戦闘では📌要点のヒントを使え。'],
  LIS: ['Build your listening. Try shadowing.', '聞く力を上げる。聞き取りの問題を増やし、🔊の英文をシャドーイングしろ（聞こえた音を、少し遅れて口に出す）。'],
  RDG: ['Build your reading. Read the long sentences in chunks.', '読む力を上げる。長い文は塊に分け、後ろの数語から読んで塊を増やし、最後に頭から読め。'],
  EXP: ['Build your expression. Make sentences by yourself.', '表現力を上げる。並べ替えの問題と、修行場の「技名ラボ」で、自分で文を組み立てろ。'],
};
function junScript(lv) {
  const A = analysis(), L = [];
  const say = (expr, en, ja) => L.push(['jun', expr, en, ja]);
  if (lv === 1) {
    say('smug', 'Analysis start. Give me a minute.', '分析を始める。少し待て。');
    if (A.ans < 20) { say('normal', 'There is not enough data yet.', `まだデータが足りない（いまは ${A.ans} 問）。20問以上こたえたら、また来い。`); say('smug', 'Play more battles first.', 'まずは戦闘をこなせ。そうすれば、おまえの穴が見える。'); }
    else {
      say('normal', 'This is your overall accuracy.', `全体の正答率は ${pct(A.acc)}%（${A.ans}問中${S.log.correct}問）。`);
      if (A.tags.length) { say('think', 'These are your weakest grammar points.', `いまの苦手トップ${Math.min(3, A.tags.length)}：` + A.tags.slice(0, 3).map(tagLine).join(' ／ ')); say('smug', 'Fix the first one first.', `まずは「${(TAGNAME && TAGNAME[A.tags[0].t]) || A.tags[0].t}」からつぶせ。ユニットのレッスン📖をもう一度見て、そのあと修行場の「復習ラッシュ」だ。`); }
      else say('smug', 'I cannot find a clear weak point.', 'はっきりした苦手は、まだない。……悪くない。');
    }
    say('normal', 'Come back after more battles. I will update the data.', '戦闘を重ねてから、また来い。データを更新しておく。');
  } else if (lv === 2) {
    say('normal', 'Now I check your mistake habits.', '次は、おまえの「まちがいのくせ」を見る。');
    if (A.words.length) { say('think', 'These words are hard for you.', 'よくまちがえる単語：' + A.words.slice(0, 3).map(w => `${w.en}（${w.ja}）`).join('、')); say('smug', 'Say each word three times. Then write it once.', 'その単語は、声に出して3回、そのあと書いて1回。見て、隠して、書いて、確かめる。'); say('normal', 'Use the spelling practice in the Training Ground.', '修行場の「つづり特訓」に、そのまま使える。'); }
    else say('smug', 'You do not miss the same words again and again.', '同じ単語を何度もまちがえる、というくせは、いまのところない。');
    say('think', 'Keep a mistake notebook.', 'まちがえた問題は「まちがい→正しい形→理由」を1行でノートに残せ。ステータス画面の「文法ごとの正答率」が、ノートの見出しになる。');
    say('normal', 'The same mistake twice means the rule is not in your head yet.', '同じまちがいが2回出たら、ルールがまだ頭に入っていない印だ。');
  } else if (lv === 3) {
    say('normal', 'Let me check what you will forget soon.', 'これから忘れそうなものを調べる。');
    say('think', 'This is the number of questions due for review.', `いま復習の時期が来ている問題は ${A.due} 問。`);
    say('smug', 'The best time to review is just before you forget.', '復習は、忘れる直前がいちばん効く。早すぎても、遅すぎても、効果は落ちる。');
    say('normal', 'Review Rush picks those questions for you.', A.due >= 3 ? '修行場の「復習ラッシュ」が、その問題を選んで出す。いまからやれ。' : '修行場の「復習ラッシュ」が、その問題を選んで出す。いまは少ないから、次の戦闘のあとでいい。');
    say('think', 'Look at the rust mark on the map. It means the review time.', 'マップの「さび」マークは、復習の時期の合図だ。見かけたら、先にそこへ行け。');
  } else if (lv === 4) {
    say('normal', 'Next, your growth room.', '次は、伸びしろの分析だ。');
    const l = A.low;
    say('think', 'This is your lowest power.', `いちばん低い力は「${STAT_INFO[l].ja}」（${STAT_INFO[l].short}）。伸びしろが大きい、ということでもある。`);
    say('smug', STAT_ADVICE[l][0], STAT_ADVICE[l][1]);
    say('normal', 'A low power is not a weakness. It is a plan.', '低い力は、弱点ではなく「これからの計画」だ。');
  } else {
    say('smug', 'Final report. Listen carefully.', '総合診断だ。よく聞け。');
    say('normal', 'Your accuracy is this.', `正答率 ${pct(A.acc)}%（${A.ans}問）。`);
    if (A.tags.length) say('think', 'Your weakest grammar point is this.', `いちばんの苦手：${tagLine(A.tags[0])}`);
    say('normal', 'The review is due for this many questions.', `復習が必要な問題：${A.due} 問。最も低い力：${STAT_INFO[A.low].ja}。`);
    say('smug', 'Here is today\'s plan.', '今日の作戦：①復習ラッシュ ②苦手な文法のレッスン📖を見直す ③いちばん低い力を補う練習。');
    say('normal', 'Do it. I will check again.', 'やれ。また診断してやる。……おまえなら、伸びる。');
  }
  return L;
}

// ---------- 会話の台本 ----------
export function eventScript(id, lv) {
  const lines = id === 'jun' ? junScript(lv) : ((TIPS[id] && TIPS[id][lv - 1] ? TIPS[id][lv - 1].lines : []).map(([expr, en, ja]) => [id, expr || 'normal', en, ja]));
  if (!lines.length) return null;
  return [{ bg: 'hq', cast: [[id, 0.5, 'normal']] }, ...lines, { board: null }];
}
