// ============================================================
//  冒険者ギルド：ランク（F〜S）・依頼の掲示板・狩場・訓練場・仲間
//  ・ギルドの点（GP）は、章のボス・狩場・訓練のメダル・依頼で貯まる。貯まるとランクが上がる
//  ・狩場：本筋とは別に、気軽に鍛える場所。魂晶と経験値は本筋より少なめ（退いても全部持ち帰れる）
//  ・訓練場：的当てと剣の稽古。熟練の段は少しずつしか上がらず、上限も小さい（1日に熟練が伸びる回数にも限り）
//  ・仲間：出会い方はそれぞれ（危ないときに駆けつける・ランクで登録される・狩場の出来事）
// ============================================================
import { S, save } from './progress.js?v=37';
import { TYPES } from './enemies.js?v=37';

export const RANKS = [
  { id: 'F', name: '見習い',   need: 0,    perk: '狩場「風見の草原」・訓練場が使える' },
  { id: 'E', name: '駆け出し', need: 40,   perk: '狩場「狼の森」が開く' },
  { id: 'D', name: '一人前',   need: 120,  perk: '狩場「古の地下墓」が開く。狙撃手がギルドに登録する' },
  { id: 'C', name: '熟練',     need: 260,  perk: '狩場「焼けた砦跡」が開く。出会った仲間を狩場に指名できる' },
  { id: 'B', name: '精鋭',     need: 460,  perk: '依頼の報酬が1.5倍になる。狩場「終わらぬ闘技場」が開く' },
  { id: 'A', name: '英雄',     need: 750,  perk: '仲間が駆けつけやすくなる' },
  { id: 'S', name: '伝説',     need: 1150, perk: '王国に名を刻む、最高の冒険者' },
];

// 狩場（rank：開くランク、diff：敵の強さ、waves：波の数、pts：踏破のGP）
export const HUNTS = [
  { id: 'meadow', name: '風見の草原', sub: 'WINDSWEPT MEADOW', theme: 'village', song: 'ch1', rank: 0, lv: 'Lv1〜', pool: ['goblin', 'wolf'], nushi: 'ogre', nushiName: '草原の暴れオーガ',
    diff: { hpMul: 0.85, dmgMul: 0.8 }, waves: 4, pts: 10, desc: '王都の外れの草原。ゴブリンと魔狼が出る。最後に「ヌシ」が現れる。' },
  { id: 'woods', name: '狼の森', sub: 'WOLFWOOD', theme: 'forest', song: 'ch3', rank: 1, lv: 'Lv4〜', pool: ['wolf', 'goblin', 'imp', 'bomber', 'raider'], nushi: 'gargoyle', nushiName: '森の主ガーゴイル',
    diff: { hpMul: 1.15, dmgMul: 1.0 }, waves: 5, pts: 15, desc: '魔狼の群れと、空から火を吐くインプ。足を止めると囲まれる。' },
  { id: 'crypt', name: '古の地下墓', sub: 'OLD CATACOMBS', theme: 'crypt', song: 'ch2', rank: 2, lv: 'Lv7〜', pool: ['skeleton', 'priest', 'gargoyle', 'imp', 'archer', 'wraith'], nushi: 'knight', nushiName: '墓守の黒騎士',
    diff: { hpMul: 1.45, dmgMul: 1.15 }, waves: 5, pts: 22, desc: '盾を持つ骸骨兵と呪術司祭。頭を狙わないと手こずる。' },
  { id: 'ruins', name: '焼けた砦跡', sub: 'BURNT BASTION', theme: 'fortress', song: 'ch4', rank: 3, lv: 'Lv10〜', pool: ['knight', 'gargoyle', 'priest', 'ogre', 'bomber', 'guardian', 'archer'], nushi: 'ogre', nushiName: '砦跡の鬼将オーガ',
    diff: { hpMul: 1.85, dmgMul: 1.3 }, waves: 6, pts: 30, desc: '魔族の残党が巣くう砦跡。腕に覚えのある者だけが行け。' },
];
// 終わらぬ闘技場（ランクB）：倒れるまで波が続く。到達した波の数が記録になる
HUNTS.push({ id: 'arena', name: '終わらぬ闘技場', sub: 'ENDLESS ARENA', theme: 'fortress', song: 'ch4', rank: 4, lv: 'Lv12〜', endless: true,
  pool: ['goblin', 'wolf', 'skeleton', 'imp', 'bomber', 'raider', 'archer', 'gargoyle', 'wraith', 'knight', 'guardian', 'priest', 'ogre'], nushi: 'ogre', nushiName: '闘技場の覇者',
  diff: { hpMul: 1.5, dmgMul: 1.15 }, waves: 0, pts: 0, desc: '倒れるまで、波が続く。波を重ねるほど魔物は強くなる。3波ごとに祝福を選べ、5波ごとに「覇者」が現れる。到達した波の数が記録（自己ベストを超えるとGP）になる。' });
// 狩場で得られる魂晶と経験値の割合（本筋より少なめ）
export const HUNT_RATE = { cr: 0.6, xp: 0.8 };

// 訓練場（medals：銅・銀・金に必要な数、prof：熟練の効き目）
export const DRILLS = [
  { id: 'shoot', name: '早撃ち', sub: 'QUICK DRAW', time: 30, medals: [8, 14, 20], unit: '枚',
    desc: '次々に現れる的を、30秒でできるだけ多く撃ち抜く。照準の補助と自動射撃は切れる。', prof: '射撃熟練：銃の威力 +2% ／ 段' },
  { id: 'head', name: '急所撃ち', sub: 'HEADHUNTER', time: 40, medals: [4, 8, 12], unit: '発',
    desc: '的の上の光る頭だけを撃ち抜く。頭に当たらないと数えない。', prof: '急所熟練：頭への一撃 +6% ／ 段' },
  { id: 'blade', name: '剣の稽古', sub: 'SWORDPLAY', time: 30, medals: [6, 10, 14], unit: '体',
    desc: '近くに立つ藁人形を、剣で斬り倒す。回避で間合いを詰めるのがこつ。', prof: '剣術熟練：剣の威力 +4% ／ 段' },
];
export const PROF_NEED = [0, 20, 50, 90, 140, 200]; // 熟練の段（最大5段）に必要な熟練点
export const DRILL_DAILY = 5;                       // 1日に熟練点が入る回数

// 仲間
export const ALLIES = {
  garde: { name: '剣士ガルド', sub: 'BLADE FOR HIRE', role: 'blade', hp: 260, color: '#c85a40',
    desc: '「銃なんざ、性に合わねえ」。魔導銃を持たず、剣一本で群れに突っ込む。近くの敵しか斬れないが、魔物の目を引きつけてくれる。',
    how: '危ないときに、どこからともなく駆けつけるらしい', hello: '「下がってろ、銃の騎士さんよ。ここは俺の剣の出番だ！」', join: '「暇つぶしに来てやったぜ」', down: '「ちっ……あとは頼んだ」' },
  rine: { name: '狙撃手リーネ', sub: 'SILENT MARKSWOMAN', role: 'sniper', hp: 90, color: '#5a8a6a',
    desc: '遠くの物陰から、たまに一発だけ撃つ。その一発は必ず頭を撃ち抜く。近寄られると弱い。',
    how: 'ギルドのランクが D になると、ギルドに登録してくる', hello: '「……狙撃手のリーネ。用があるときだけ呼んで」', join: '「……一発だけ、貸してあげる」', down: '「……撤退する」' },
  milia: { name: '聖女ミリア', sub: 'SAINT OF THE DAWN', role: 'saint', hp: 70, color: '#e8e4f8',
    desc: '祈りで、あなたと仲間の傷を癒す。戦う力はなく、魔物にすぐ狙われる。守らないと、すぐに倒れてしまう。',
    how: '「古の地下墓」に、誰かが取り残されているという噂がある', hello: '「あなたの傷は、私が癒します。……だから、どうか私を守ってくださいね」', join: '「お手伝いします！」', down: '「ご、ごめんなさい……！」' },
};
export const ALLY_ORDER = ['garde', 'rine', 'milia'];

// ---------- ギルドの記録 ----------
function freshGuild() {
  return {
    pts: 0, rankSeen: 0,
    hunts: {},                                        // id → { clears, best }
    drills: {},                                       // id → { best, prof, medal }
    day: '', dayCount: 0,                             // 熟練点が入った回数（日ごと）
    allies: {},                                       // id → { met: true, assists }
    partner: null,                                    // 狩場に指名する仲間（ランク C から）
    bounties: [], bountyDone: 0,
    news: [],                                         // ギルドで知らせること
  };
}
export function guild() {
  if (!S.guild) S.guild = freshGuild();
  const g = S.guild, f = freshGuild();
  for (const k in f) if (g[k] === undefined) g[k] = f[k];
  if (!g.bounties.length) refillBounties();
  // ランク D 以上なのに狙撃手がまだ登録していなければ、ここで登録する
  if (!(g.allies.rine && g.allies.rine.met) && rankIndex(g.pts) >= 2) { g.allies.rine = { met: true, assists: 0, bond: 0 }; g.news.push(`${ALLIES.rine.name}が仲間になった。${ALLIES.rine.hello}`); save(); }
  return g;
}
export const rankIndex = (pts = guild().pts) => { let i = 0; RANKS.forEach((r, k) => { if (pts >= r.need) i = k; }); return i; };
export const rank = () => RANKS[rankIndex()];
export const met = id => !!(guild().allies[id] && guild().allies[id].met);
export const metList = () => ALLY_ORDER.filter(met);

// GP を足す。ランクが上がったら、上がった先のランクの情報を返す
export function addPts(n) {
  const g = guild(), before = rankIndex(g.pts);
  g.pts += Math.round(n);
  const after = rankIndex(g.pts);
  let up = null;
  if (after > before) {
    up = RANKS[after];
    const bonus = 40 * after;
    S.crystals += bonus;
    g.news.push(`ランク ${up.id}「${up.name}」に昇格した！ 祝い金 ◆${bonus}`);
    // 条件で出会う仲間
    if (after >= 2 && !met('rine')) meet('rine');
  }
  save();
  return up;
}
export function meet(id) {
  const g = guild();
  if (met(id)) return false;
  g.allies[id] = { met: true, assists: 0, bond: 0 };
  g.news.push(`${ALLIES[id].name}が仲間になった。${ALLIES[id].hello}`);
  save();
  return true;
}

// ---------- 依頼の掲示板 ----------
const BOUNTY_TYPES = [['goblin', 'wolf', 'raider'], ['imp', 'skeleton', 'bomber', 'archer'], ['gargoyle', 'priest', 'wraith'], ['knight', 'ogre', 'guardian']];
function refillBounties() {
  const g = S.guild, ri = rankIndex(g.pts);
  const types = BOUNTY_TYPES.slice(0, Math.min(4, ri + 1)).flat();
  while (g.bounties.length < 3) {
    const used = g.bounties.map(b => b.type);
    const pool = S.clears >= 2 && ri >= 1 ? types.concat(['elite', 'elite']) : types; // 周回2回から、精鋭討伐の依頼が混じる
    const cand = pool.filter(t => !used.includes(t));
    const type = (cand.length ? cand : pool)[Math.floor(Math.random() * (cand.length || pool.length))];
    const heavy = type === 'ogre' || type === 'knight';
    if (type === 'elite') { const need = 3 + Math.floor(Math.random() * 3); g.bounties.push({ type, need, got: 0, pts: Math.round(12 * (ri >= 4 ? 1.5 : 1)), cr: Math.round(75 * (ri >= 4 ? 1.5 : 1)) }); continue; }
    const need = heavy ? 3 + Math.floor(Math.random() * 3) : 8 + Math.floor(Math.random() * 8);
    const mul = ri >= 4 ? 1.5 : 1;
    g.bounties.push({ type, need, got: 0, pts: Math.round((heavy ? 10 : 6 + need * 0.3) * mul), cr: Math.round((heavy ? 50 : 20 + need * 3) * mul) });
  }
}
// 倒した魔物を依頼に数える。達成した依頼の一覧を返す
export function countKill(type, elite) {
  const g = guild(), done = [];
  g.bounties.forEach(b => { if ((b.type === type || (b.type === 'elite' && elite)) && b.got < b.need) { b.got++; if (b.got >= b.need) done.push(b); } });
  done.forEach(b => {
    g.bounties.splice(g.bounties.indexOf(b), 1); g.bountyDone++;
    S.crystals += b.cr;
  });
  if (done.length) refillBounties();
  return done;
}
export const bountyName = b => b.type === 'elite' ? `精鋭の魔物を ${b.need} 体` : `${TYPES[b.type].name}を ${b.need} 体`;

// ---------- 訓練場 ----------
export const profLv = id => { const d = guild().drills[id]; const p = d ? d.prof : 0; let lv = 0; PROF_NEED.forEach((n, k) => { if (p >= n) lv = k; }); return lv; };
// 熟練の効き目（weapons.js が使う）
export function profBonus() {
  if (!S.guild) return { gun: 1, crit: 0, blade: 1 };
  return { gun: 1 + profLv('shoot') * 0.02, crit: profLv('head') * 0.06, blade: 1 + profLv('blade') * 0.04 };
}
export const medalOf = (dr, score) => score >= dr.medals[2] ? 3 : score >= dr.medals[1] ? 2 : score >= dr.medals[0] ? 1 : 0;
export const MEDAL = ['なし', '銅', '銀', '金'];
const today = () => new Date().toDateString();
export function drillsLeftToday() { const g = guild(); return g.day === today() ? Math.max(0, DRILL_DAILY - g.dayCount) : DRILL_DAILY; }
// 訓練の結果を記録する
export function recordDrill(id, score) {
  const g = guild(), dr = DRILLS.find(d => d.id === id);
  const rec = g.drills[id] || (g.drills[id] = { best: 0, prof: 0, medal: 0 });
  const lvBefore = profLv(id);
  let profGain = 0;
  if (g.day !== today()) { g.day = today(); g.dayCount = 0; }
  if (g.dayCount < DRILL_DAILY && score > 0) {
    g.dayCount++;
    profGain = Math.min(12, 2 + Math.round(score * 10 / dr.medals[2]));
    rec.prof = Math.min(PROF_NEED[5], rec.prof + profGain);
  }
  const best = score > rec.best; if (best) rec.best = score;
  const medal = medalOf(dr, score);
  let pts = 0;
  // メダルのGPは、初めてそのメダルを取ったときだけ（銅3・銀6・金10）
  for (let m = rec.medal + 1; m <= medal; m++) pts += [0, 3, 6, 10][m];
  if (medal > rec.medal) rec.medal = medal;
  const up = pts ? addPts(pts) : (save(), null);
  return { score, best, medal, profGain, lvUp: profLv(id) > lvBefore, lv: profLv(id), pts, up };
}

// ---------- 仲間との絆（内部の数値。一緒に戦うほど増える） ----------
// 絆が深まると、一緒にいる部屋の数が増え、セリフが増え、ボス戦や魔物の多い部屋で助けに来やすくなる。聖女は癒しが強くなる
export const BOND_NAMES = ['顔見知り', '顔なじみ', '信頼', '戦友'];
export const STAY_ROOMS = [1, 2, 3, 4];
export const bondOf = id => (guild().allies[id] && guild().allies[id].bond) || 0;
export const bondTier = id => { const b = bondOf(id); return b >= 15 ? 3 : b >= 8 ? 2 : b >= 3 ? 1 : 0; };
// 絆を足す。段が上がったら true
export function addBond(id, n) {
  const a = guild().allies[id]; if (!a) return false;
  const before = bondTier(id); a.bond = (a.bond || 0) + n; save();
  return bondTier(id) > before;
}
// セリフ：idle＝戦いの最中のひとこと（段ごと）、leave＝去るとき（段ごと）、up＝絆が深まったとき（段ごと）、
// low＝プレイヤーが危ないとき、boss＝ボス戦、call＝助けに来たとき、win＝ボスを倒したあと
export const LINES = {
  garde: {
    idle: [[], ['「まだまだ余裕だな」', '「背中は預けたぜ」'], ['「あんたとなら、どこまでも行けそうだ」', '「次は俺が前に出る。下がってな」'], ['「相棒、派手にいこうぜ！」', '「いい腕だ。惚れ直したぜ」']],
    leave: [['「じゃあな。危なくなったら、また来てやる」'], ['「また呼べよ。すぐ行くぜ」'], ['「先に行ってろ。すぐ追いつく」'], ['「次も一緒だ。くたばるなよ、相棒」']],
    up: [null, '「……悪くねえ。あんたとは、気が合いそうだ」', '「あんたの背中なら、安心して預けられる」', '「もう他人じゃねえ。戦友だ」'],
    low: ['「しっかりしろ！ まだ倒れるな！」', '「下がれ、俺が受ける！」'], boss: ['「でけえ獲物だな。腕が鳴る」', '「正面は俺がやる。あんたは隙を狙え」'], call: ['「待たせたな！」', '「手が足りねえんだろ？ 加勢するぜ」'], win: ['「やったな！ 最高の戦いだった」'],
  },
  rine: {
    idle: [[], ['「……右」', '「……見えてる」'], ['「あなたの背中、悪くない」', '「……次、あそこ」'], ['「……行こう」', '「あなたとなら、外さない」']],
    leave: [['「……撤退する」'], ['「……またね」'], ['「……生きて。また会おう」'], ['「……あなたの勝ちを、信じてる」']],
    up: [null, '「……少しだけ、信じてもいい」', '「……あなたの撃ち方、わかってきた」', '「……私の弾は、あなたのために」'],
    low: ['「……危ない。下がって」', '「……援護する」'], boss: ['「……頭を狙う。合わせて」', '「……あれは大きい。でも、的は的」'], call: ['「……来た。援護する」', '「……撃つ」'], win: ['「……見事」'],
  },
  milia: {
    idle: [[], ['「お怪我はありませんか？」', '「私が癒します。無理はしないで」'], ['「あなたは、私が守ります」', '「どうか、ご無事で」'], ['「あなたの光になれて、うれしい」', '「みんなで、帰りましょう！」']],
    leave: [['「ご無事で！」'], ['「またお呼びくださいね」'], ['「お祈りしています。必ず戻ってください」'], ['「あなたの帰る場所は、私が守ります」']],
    up: [null, '「少しだけ、お役に立てているでしょうか」', '「あなたのためなら、もっと癒せる気がします」', '「あなたと一緒なら、怖くありません」'],
    low: ['「大変！ いま癒します！」', '「しっかり！ 光よ、この人に！」'], boss: ['「あの魔物……どうか、お気をつけて」', '「大丈夫、私がついています！」'], call: ['「お手伝いします！」', '「お怪我をなさる前に、駆けつけました！」'], win: ['「やりました！ 本当に、おめでとうございます！」'],
  },
};
