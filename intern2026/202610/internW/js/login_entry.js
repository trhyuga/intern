// ============================================================
//  起動時の「毎日ログイン」「おかえり」の表示（js/daily.js のロジックを使う）
// ============================================================
import { S } from './save.js?v=42';
import { alertBox } from './ui.js?v=42';
import { runTalk } from './talk.js?v=42';
import { CHARS } from './data/chars.js?v=42';
import { loginUpdate, nextEnemy } from './daily.js?v=42';

// おかえりの一言：親密度がいちばん高い仲間が言う（まだいなければ Ms. Chen）
const WELCOME = {
  chen:   [['smug', 'Welcome back. I was waiting for you.', 'おかえり。待っていたわ。'], ['normal', 'You were away. That is fine. Start with a review.', '{d}日ぶりね。空いてもかまわない。まず復習から始めなさい。']],
  eddy:   [['happy', 'You are back! Good. Now let us run again.', '戻ってきたな！ いいぞ。また走ろう。'], ['normal', 'A long break is okay. The ball is still here.', '{d}日空いたって、いい。ボールはまだここにある。']],
  jun:    [['smug', 'So you came back. I checked the data anyway.', '戻ってきたか。データはずっと見ていた。'], ['normal', 'You were gone for a while. Do a quick review first.', '{d}日ぶりだ。記憶の確認を兼ねて、軽く復習しておけ。']],
  anna:   [['normal', 'Welcome back. The plan is ready for you.', 'おかえりなさい。作戦はもう組んであるわ。'], ['smug', 'A gap is not a failure. We just start again.', '{d}日のブランクは失敗じゃない。また始めればいいだけ。']],
  riko:   [['surprised', 'You are back! I have so many questions!', '戻ってきた！ 聞きたいこと、山ほどあるんだから！'], ['happy', 'Where were you? Well, it does not matter now.', 'どこにいたの？ ……まあいい。{d}日ぶりに会えたんだし。']],
  fumiya: [['happy', 'Hey. Nice to see you again.', 'よう。また会えてよかった。'], ['normal', 'Take it easy. The waves will wait for you.', '{d}日ぶりか。のんびり行こう。波は待ってくれる。']],
  daniel: [['smug', 'Welcome back. I have news for you.', 'おかえり。いい情報があるぞ。'], ['normal', 'You were away, but your next enemy is a little weaker today.', '{d}日ぶりだな。だが次の敵は、今日は少し弱くしておいた。']],
};
function pickWelcomer() {
  const ids = Object.keys(WELCOME).filter(id => CHARS[id]).sort((a, b) => ((S.bond && S.bond[b]) || 0) - ((S.bond && S.bond[a]) || 0));
  return (S.bond && S.bond[ids[0]]) ? ids[0] : 'chen';
}
async function comebackTalk(info) {
  const id = pickWelcomer(), W = WELCOME[id], ne = nextEnemy();
  const lines = W.map(([expr, en, ja]) => [id, expr, en, ja.replace('{d}', info.gap)]);
  const target = ne ? `次の相手は「${ne.enemy || ne.title}」（${ne.title}）。` : '';
  lines.push([id, 'happy', 'Your next enemy is ready. The unit boss is easier for you now.', `${target}${info.boss ? `ユニットボスは、復帰ボーナスで攻略しやすくしておいた（敵のHP −${Math.round(info.r * 100)}%・攻撃も弱め・最低問数も短縮）。` : ''}`.trim() || 'さあ、始めよう。']);
  await runTalk([{ bg: 'hq', cast: [[id, 0.5, 'normal']] }, ...lines, { board: null }], { mobs: {} });
}
export async function loginEntry() {
  const info = loginUpdate(); if (!info) return;
  if (info.comeback) await comebackTalk(info);
  const lines = [];
  if (info.first) lines.push('🌅 はじめての日。毎日開くと、戦闘が少しずつ楽になります。');
  else if (info.comeback) lines.push(`🏠 <b>おかえり！</b>（${info.gap}日ぶり）${info.boss ? `<br>次のユニットボス「${info.boss.title}」は、敵のHP −${Math.round(info.r * 100)}%（日数が空くほど大きく下がります）` : ''}`);
  else lines.push(`🔥 <b>${info.count}日連続</b>で来てくれました！`);
  lines.push(`今日の戦闘：敵のHP <b>−${Math.round(info.bonus * 100)}%</b>（連続するほど大きく、最大 −25%）`);
  lines.push(`ログインボーナス 🪙${info.coins}${info.items.length ? '　' + info.items.join('・') : ''}`);
  await alertBox(lines.join('<br><br>'), 'OK');
}
