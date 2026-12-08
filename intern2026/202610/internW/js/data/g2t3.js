// ============================================================
//  2年3学期「名のない傷」 Unit 7 ＋ Stage Activity 3（Let's Have a Discussion）＋ 2年の大ボス
//  単元の題材と文法の順番は、東京書籍の令和7年度用「NEW HORIZON」年間指導計画（略案）2年 に合わせた
//  （Unit 7 What are World Heritage sites and their problems?：受け身の平叙文・疑問文・by つき・助動詞つき）
//  例文・会話はすべてこのゲームのオリジナル
// ============================================================
import { C, R, O, TF, L, FX, F, RD } from './q.js?v=67';
import { wordQs, irregQs } from './wordq.js?v=67';

const MOB = {
  pale:  { name: 'ペイル', shape: 'ghost', c1: '#161a24', c2: '#bfe8ff', glyph: 'was done', seed: 61 },
  rust:  { name: 'ラスト', shape: 'cube', c1: '#241612', c2: '#ffb03d', glyph: 'by ?', seed: 62 },
  ash:   { name: 'アッシュ', shape: 'bat', c1: '#1a1a1e', c2: '#ff6a5a', glyph: 'ruin', seed: 63 },
  vein:  { name: 'ヴェイン', shape: 'blob', c1: '#1a1424', c2: '#c9a7ff', glyph: 'heritage', seed: 64 },
};

export const T = {
  id: 'g2t3', grade: 2, term: 3, title: '2年3学期', sub: '名のない傷', color: '#c9a7ff', song: 'town',
  songs: { map: 'g2t3_map', talk: 'g2t3_talk', prep: 'g2t3_prep', battle: 'g2t3_battle', gate: 'g2t3_battle', boss: 'g2t3_boss', bigboss: 'g2t3_big' },
  review: 0.28,
  units: [
    // ======================= Unit 7 =======================
    {
      id: 'g2u7', no: 7, title: 'What are World Heritage sites and their problems?', ja: '世界遺産とその課題', bg: 'uk', grammar: '受け身（平叙文・疑問文・by つき・助動詞つき）', ally: 'jun',
      q: {
        p1: [
          C('English ___ in many countries.', ['is spoken', 'speaks', 'is speaking', 'spoke'], 0, '英語は多くの国で話されています。', 'passive', { 1: 'passive', 2: 'passive', 3: 'passive' }),
          C('This temple ___ in 1200.', ['was built', 'built', 'is building', 'builds'], 0, 'この寺は1200年に建てられました。', 'passive', { 1: 'passive', 2: 'passive', 3: 'passive' }),
          C('These pictures ___ by my father.', ['were taken', 'took', 'was taken', 'are take'], 0, 'これらの写真は父によって撮られました。', 'passive', { 1: 'passive', 2: 'passive', 3: 'passive' }),
          C('Rice ___ in many parts of Asia.', ['is grown', 'grows', 'is grew', 'is growing'], 0, '米はアジアの多くの地域で栽培されています。', 'passive', { 1: 'passive', 2: 'passive', 3: 'passive' }),
          O(['This', 'castle', 'was', 'built', 'in', 'the', '16th', 'century'], 'この城は16世紀に建てられました。', 'passive'),
          O(['Many', 'languages', 'are', 'used', 'in', 'India'], 'インドでは多くの言語が使われています。', 'passive'),
          FX(['The', 'window', 'was', 'break', 'yesterday'], 3, 'broken', '窓は昨日割られました。', 'passive'),
          TF('The Taj Mahal is visited by many people.', true, null, 'タージ・マハルは多くの人々が訪れます。', 'passive'),
          TF('The book was wrote by a famous author.', false, 'The book was written by a famous author.', 'その本は有名な作家によって書かれました。', 'passive'),
          L('Japanese is spoken in Japan.', ['日本語は日本で話されています。', '日本語を日本で話しています。', '日本では日本語を学んでいます。', '日本語は日本で話されました。'], 0, 'passive'),
          F('Mt. Fuji ___ loved by many people. (be)', 'is', '富士山は多くの人に愛されています。', 'passive'),
        ],
        p2: [
          C('___ English spoken in Singapore?', ['Is', 'Does', 'Was', 'Did'], 0, 'シンガポールでは英語が話されていますか。', 'passive-q', { 1: 'passive-q', 2: 'passive-q', 3: 'passive-q' }),
          C('When ___ this bridge built?', ['was', 'did', 'is', 'does'], 0, 'この橋はいつ建てられましたか。', 'passive-q', { 1: 'passive-q', 2: 'passive-q', 3: 'passive-q' }),
          R('jun', 'Is this temple visited by many people?', ['Yes, it is.', 'Yes, it does.', 'Yes, it visits.'], 0, 'passive-q', { 1: 'passive-q', 2: 'passive-q' }, 'この寺は多くの人が訪れるのか？'),
          C('What languages ___ used here?', ['are', 'do', 'does', 'is'], 0, 'ここではどんな言語が使われていますか。', 'passive-q', { 1: 'passive-q', 2: 'passive-q', 3: 'passive-q' }),
          O(['Was', 'this', 'photo', 'taken', 'in', 'Kyoto'], 'この写真は京都で撮られましたか。', 'passive-q', '?'),
          O(['Where', 'was', 'this', 'picture', 'painted'], 'この絵はどこで描かれましたか。', 'passive-q', '?'),
          TF('Was the Merlion built in 1972? — Yes, it was.', true, null, 'マーライオンは1972年に作られましたか。―はい。', 'passive-q'),
          FX(['Is', 'English', 'speak', 'in', 'this', 'country'], 2, 'spoken', 'この国では英語が話されていますか。', 'passive-q', '?'),
          L('Was this song written by Jun?', ['この曲は純が書いたのですか。', '純はこの曲を書きたいですか。', 'この曲は純に聞かれましたか。', '純が書いた曲です。'], 0, 'passive-q'),
        ],
        p3: [
          C('This painting was painted ___ a famous artist.', ['by', 'with', 'to', 'at'], 0, 'この絵は有名な画家によって描かれました。', 'passive-by', { 1: 'passive-by', 2: 'passive-by', 3: 'passive-by' }),
          C('The Taj Mahal was built ___ Shah Jahan.', ['by', 'for to', 'of', 'in'], 0, 'タージ・マハルはシャー・ジャハーンによって建てられました。', 'passive-by', { 1: 'passive-by', 2: 'passive-by', 3: 'passive-by' }),
          O(['This', 'novel', 'was', 'written', 'by', 'a', 'young', 'writer'], 'この小説は若い作家によって書かれました。', 'passive-by'),
          O(['The', 'temple', 'is', 'cleaned', 'by', 'volunteers', 'every', 'week'], 'その寺は毎週ボランティアによって掃除されます。', 'passive-by'),
          FX(['The', 'photo', 'was', 'taken', 'on', 'my', 'sister'], 4, 'by', 'その写真は姉によって撮られました。', 'passive-by'),
          TF('Mt. Fuji is loved by many people.', true, null, '富士山は多くの人に愛されています。', 'passive-by'),
          RD("The Taj Mahal was built by Shah Jahan in the 17th century. It is visited by millions of people every year. But the white walls are being damaged by air pollution. We must protect it.", 'Who built the Taj Mahal?', ['Shah Jahan.', 'Many tourists.', 'Air pollution.'], 0, 'passive-by'),
          R('jun', 'Who painted this picture?', ['It was painted by Eddy.', 'It painted by Eddy.', 'Eddy painted by it.'], 0, 'passive-by', { 1: 'passive', 2: 'passive-by' }, 'この絵を描いたのは誰だ？'),
          L('This bridge was designed by a famous architect.', ['この橋は有名な建築家によって設計されました。', 'この橋は有名な建築家を設計しました。', 'この橋は有名な建築家です。', 'この橋は設計されていません。'], 0, 'passive-by'),
        ],
        p4: [
          C('Old buildings ___ be protected.', ['must', 'must to', 'musts', 'must being'], 0, '古い建物は守られなければなりません。', 'passive-modal', { 1: 'passive-modal', 2: 'passive-modal', 3: 'passive-modal' }),
          C('The nature of this island can ___ seen from here.', ['be', 'is', 'been', 'being'], 0, 'この島の自然はここから見ることができます。', 'passive-modal', { 1: 'passive-modal', 2: 'passive-modal', 3: 'passive-modal' }),
          C('This temple will ___ opened next year.', ['be', 'is', 'was', 'been'], 0, 'この寺は来年公開されます。', 'passive-modal', { 1: 'passive-modal', 2: 'passive-modal', 3: 'passive-modal' }),
          O(['Many', 'animals', 'can', 'be', 'seen', 'in', 'this', 'park'], 'この公園ではたくさんの動物が見られます。', 'passive-modal'),
          O(['The', 'forest', 'must', 'be', 'protected'], 'その森は守られなければなりません。', 'passive-modal'),
          FX(['These', 'old', 'houses', 'must', 'protected'], 4, 'be protected', 'これらの古い家は守られなければなりません。', 'passive-modal'),
          TF('The ruins can be visited by anyone.', true, null, 'その遺跡はだれでも訪れることができます。', 'passive-modal'),
          TF('The door will be open tomorrow.', false, 'The door will be opened tomorrow.', 'ドアは明日開けられます。', 'passive-modal'),
          L('The wall must be repaired soon.', ['その壁はすぐに修理されなければなりません。', 'その壁はすぐに修理されました。', 'その壁を修理したいです。', 'その壁は修理されていません。'], 0, 'passive-modal'),
        ],
        w: wordQs(['heritage', 'monument', 'ruins', 'architecture', 'treasure', 'ancient', 'preserve', 'destroy', 'damage', 'pollution', 'climate', 'wildlife', 'species', 'endangered', 'extinct', 'resource', 'global warming', 'valley', 'cliff', 'coast']),
      },
      nodes: [
        { id: 'g2u7-t', type: 'talk', title: '誰がやったのか分からない世界', script: 'g2u7intro' },
        { id: 'g2u7-b1', type: 'battle', title: 'Part 1：受け身', pool: ['g2u7.p1', 'g2u7.w'], n: 7, enemy: MOB.pale, hp: 200 },
        { id: 'g2u7-b2', type: 'battle', title: 'Part 2：受け身の疑問文', pool: ['g2u7.p2', 'g2u7.w'], n: 7, enemy: MOB.rust, hp: 204 },
        { id: 'g2u7-b3', type: 'battle', title: 'Read & Think：by ～', pool: ['g2u7.p3', 'g2u7.w'], n: 7, enemy: MOB.vein, hp: 208 },
        { id: 'g2u7-b4', type: 'battle', title: 'Read & Think：be ＋ 過去分詞（助動詞つき）', pool: ['g2u7.p4', 'g2u7.w'], n: 7, enemy: MOB.ash, hp: 212 },
        { id: 'g2u7-pr', type: 'prep', title: '準備クエスト', boss: 'g2u7-x', pool: ['g2u7.p1', 'g2u7.p2', 'g2u7.p3', 'g2u7.p4'], n: 12 },
        { id: 'g2u7-x', type: 'boss', title: '中ボス：匿名体 アノニマス', pool: ['g2u7.p1', 'g2u7.p2', 'g2u7.p3', 'g2u7.p4'], weak: ['passive', 'passive-q', 'passive-by', 'passive-modal'], hp: 500, atk: 27, script: 'g2u7boss',
          enemy: { name: '匿名体 アノニマス', shape: 'mask', c1: '#10121a', c2: '#e8e8ff', glyph: 'WAS DONE', horns: true, size: 1.22, seed: 65 } },
      ],
    },
    // ======================= Stage Activity 3・2年の総決算 =======================
    {
      id: 'g2s3', no: 'SA3', title: "Let's Have a Discussion", ja: '2年の総決算：最後の壁', bg: 'mute', grammar: '2年のすべて', ally: 'chen', stage: true,
      q: {},
      nodes: [
        { id: 'g2s3-t', type: 'talk', title: '最後の壁（二年目）', script: 'g2sa3intro' },
        { id: 'g2s3-g', type: 'gate', title: '壁：Let\'s Have a Discussion', pool: ['g2u7.*'], n: 18, need: { acc: 0.78, sum: 222 } },
        { id: 'g2s3-pr', type: 'prep', title: '決戦準備', boss: 'g2s3-x', pool: ['g2u1.*', 'g2u2.*', 'g2u3.*', 'g2u4.*', 'g2u5.*', 'g2u6.*', 'g2u7.*'], n: 16 },
        { id: 'g2s3-x', type: 'boss', big: true, title: '2年の大ボス：受動卿 パシヴ', pool: ['g2u1.p1', 'g2u1.p2', 'g2u1.p3', 'g2u2.p1', 'g2u2.p2', 'g2u2.p3', 'g2u3.p1', 'g2u3.p2', 'g2u3.p3', 'g2u4.p1', 'g2u4.p2', 'g2u4.p3', 'g2u5.p1', 'g2u5.p2', 'g2u5.p3', 'g2u6.p1', 'g2u6.p2', 'g2u6.p3', 'g2u7.p1', 'g2u7.p2', 'g2u7.p3', 'g2u7.p4'],
          weak: ['passive', 'passive-q', 'passive-by', 'passive-modal', 'going-to', 'will', 'because', 'if', 'inf-purpose', 'have-to', 'must', 'how-to', 'comp-er', 'sup-est', 'comp-more'], hp: 1100, atk: 31, script: 'g2bigboss3',
          enemy: { name: '受動卿 パシヴ', shape: 'king', c1: '#0a0a14', c2: '#e8e8ff', glyph: 'IT WAS DONE', crown: true, horns: true, size: 1.34, seed: 66 } },
        { id: 'g2s3-e', type: 'talk', title: 'エピローグ「名のない傷」', script: 'g2term3end' },
      ],
    },
  ],
};
