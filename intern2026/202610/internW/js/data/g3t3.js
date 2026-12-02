// ============================================================
//  3年3学期「願いのことば」 Unit 6 ＋ Stage Activity 3（Let's Have a Mini Debate）＋ 最終決戦
//  単元の題材と文法の順番は、東京書籍の令和7年度用「NEW HORIZON」年間指導計画（略案）3年 に合わせた
//  （Unit 6 What does it mean to be a global citizen?：仮定法 I wish ／ If＋主語＋were ／ If＋過去形 ／ 主語を説明する関係代名詞）
//  例文・会話はすべてこのゲームのオリジナル
// ============================================================
import { C, R, O, TF, L, FX, F, RD } from './q.js?v=25';
import { wordQs } from './wordq.js?v=25';

const MOB = {
  wishless: { name: 'ウィッシュレス', shape: 'ghost', c1: '#10121a', c2: '#ffe08a', glyph: 'wish', seed: 91 },
  mirror:   { name: 'イフ', shape: 'cube', c1: '#14161e', c2: '#c9a7ff', glyph: 'if', seed: 92 },
  empty:    { name: 'エンプティ', shape: 'blob', c1: '#0e0e14', c2: '#7fe8ff', glyph: 'empty', seed: 93 },
  tangle:   { name: 'タングル', shape: 'bat', c1: '#161420', c2: '#ff7ab0', glyph: 'tangle', seed: 94 },
};

export const T = {
  id: 'g3t3', grade: 3, term: 3, title: '3年3学期', sub: '願いのことば', color: '#fff0a0', song: 'town',
  songs: { map: 'g3t3_map', talk: 'g3t3_talk', prep: 'g3t3_prep', battle: 'g3t3_battle', gate: 'g3t3_battle', boss: 'g3t3_boss', bigboss: 'g3t3_big' },
  review: 0.32,
  units: [
    // ======================= Unit 6 =======================
    {
      id: 'g3u6', no: 6, title: 'What does it mean to be a global citizen?', ja: '地球市民であるとは？', bg: 'sg', grammar: '仮定法（I wish ～ / If ＋ were ～ / If ＋ 過去形）/ 主語を説明する関係代名詞', ally: 'chen',
      q: {
        p1: [
          C('I wish I ___ fly.', ['could', 'can', 'will', 'am'], 0, '飛べたらいいのに。', 'wish', { 1: 'wish', 2: 'wish', 3: 'wish' }),
          C('I wish I ___ a bird.', ['were', 'am', 'will be', 'being'], 0, '鳥だったらいいのに。', 'wish', { 1: 'wish', 2: 'wish', 3: 'wish' }),
          C('I wish I ___ more time.', ['had', 'have', 'will have', 'having'], 0, 'もっと時間があればいいのに。', 'wish', { 1: 'wish', 2: 'wish', 3: 'wish' }),
          C('She wishes she ___ speak English well.', ['could', 'can', 'will', 'does'], 0, '彼女は英語が上手に話せたらいいのにと思っています。', 'wish', { 1: 'wish', 2: 'wish', 3: 'wish' }),
          O(['I', 'wish', 'I', 'could', 'help', 'them'], '彼らを助けられたらいいのに。', 'wish'),
          O(['I', 'wish', 'I', 'were', 'taller'], 'もっと背が高ければいいのに。', 'wish'),
          FX(['I', 'wish', 'I', 'can', 'swim', 'faster'], 3, 'could', 'もっと速く泳げたらいいのに。', 'wish'),
          TF('I wish I had a bigger room.', true, null, 'もっと大きな部屋があればいいのに。', 'wish'),
          TF('I wish I am a doctor.', false, 'I wish I were a doctor.', '医者だったらいいのに。', 'wish'),
          L('I wish I could see him again.', ['彼にもう一度会えたらいいのに。', '私は彼にもう一度会いました。', '彼は私にもう一度会えます。', '私は彼に会いたくありません。'], 0, 'wish'),
        ],
        p2: [
          C('If I ___ you, I would study harder.', ['were', 'am', 'was going to be', 'will be'], 0, 'もし私があなただったら、もっと勉強するのに。', 'if-were', { 1: 'if-were', 2: 'if-were', 3: 'if-were' }),
          C('If I had a million yen, I ___ travel the world.', ['would', 'will', 'can', 'am going to'], 0, '100万円あったら、世界を旅するのに。', 'if-past', { 1: 'if-past', 2: 'if-past', 3: 'if-past' }),
          C('If it ___ sunny, we would go to the beach.', ['were', 'is', 'will be', 'being'], 0, 'もし晴れていたら、浜辺へ行くのに。', 'if-were', { 1: 'if-were', 2: 'if-were', 3: 'if-were' }),
          C('If I had wings, I ___ fly to you.', ['could', 'can', 'will', 'am'], 0, '翼があったら、あなたのところへ飛んでいけるのに。', 'if-past', { 1: 'if-past', 2: 'if-past', 3: 'if-past' }),
          O(['If', 'I', 'were', 'a', 'bird', 'I', 'would', 'fly', 'to', 'you'], 'もし私が鳥なら、あなたのところへ飛んでいくのに。', 'if-were'),
          O(['If', 'I', 'had', 'a', 'car', 'I', 'would', 'drive', 'you', 'home'], '車があったら、あなたを家まで送るのに。', 'if-past'),
          FX(['If', 'I', 'am', 'you', 'I', 'would', 'go'], 2, 'were', 'もし私があなたなら、行くのに。', 'if-were'),
          R('chen', 'What would you do if you were me?', ['I would tell him the truth.', 'I will tell him the truth.', 'I told him the truth.'], 0, 'if-were', { 1: 'if-were', 2: 'if-were' }, 'あなたが私だったら、どうする？'),
          TF('If I had time, I would help you.', true, null, '時間があれば、手伝うのに。', 'if-past'),
          L('If I were rich, I would build a school.', ['もしお金持ちなら、学校を建てるのに。', 'お金持ちになったら学校を建てます。', '私はお金持ちで学校を建てました。', '学校を建てればお金持ちになれる。'], 0, 'if-were'),
        ],
        p3: [
          C('The boy ___ is playing the guitar is my brother.', ['who', 'which', 'what', 'whose'], 0, 'ギターをひいている男の子は私の兄です。', 'rel-subj', { 1: 'rel-subj', 2: 'rel-subj', 3: 'rel-subj' }),
          C('The book that is on the table ___ mine.', ['is', 'are', 'was being', 'be'], 0, 'テーブルの上にある本は私のものです。', 'rel-subj', { 1: 'rel-subj', 2: 'rel-subj', 3: 'rel-subj' }),
          C('The people who ___ in this town are kind.', ['live', 'lives', 'living are', 'lived to'], 0, 'この町に住んでいる人々は親切です。', 'rel-subj', { 1: 'rel-subj', 2: 'rel-subj', 3: 'rel-subj' }),
          O(['The', 'girl', 'who', 'is', 'singing', 'is', 'my', 'sister'], '歌っている女の子は私の姉です。', 'rel-subj'),
          O(['The', 'students', 'who', 'help', 'children', 'are', 'volunteers'], '子どもたちを助けている生徒たちはボランティアです。', 'rel-subj'),
          FX(['The', 'bag', 'which', 'is', 'on', 'the', 'desk', 'are', 'mine'], 7, 'is', '机の上にあるかばんは私のものです。', 'rel-subj'),
          TF('The man who lives next door is a doctor.', true, null, '隣に住んでいる男性は医者です。', 'rel-subj'),
          RD("Many children in the world cannot go to school. If I were one of them, I would want to study. I wish I could send them school bags. The students who collected old school bags in our town sent them to children in Asia. I think the world can be changed by people who act.", 'What did the students in the town do?', ['They collected old school bags and sent them.', 'They built a new school.', 'They moved to Asia.'], 0, 'rel-subj'),
          L('The woman who is talking to Jun is our teacher.', ['純と話している女性は私たちの先生です。', '純は先生と話したいです。', '先生は純の友だちです。', '女性は純の先生を知っています。'], 0, 'rel-subj'),
        ],
        w: wordQs(['global warming', 'climate', 'pollution', 'population', 'border', 'continent', 'international', 'foreign', 'peace', 'war', 'society', 'government', 'education', 'hope', 'solution', 'volunteer', 'support', 'cooperate', 'respect', 'future']),
      },
      nodes: [
        { id: 'g3u6-t', type: 'talk', title: '誰も願わなくなった世界', script: 'g3u6intro' },
        { id: 'g3u6-b1', type: 'battle', title: 'Part 1：I wish ～', pool: ['g3u6.p1', 'g3u6.w'], n: 8, enemy: MOB.wishless, hp: 340 },
        { id: 'g3u6-b2', type: 'battle', title: 'Part 2：If I were ～', pool: ['g3u6.p2', 'g3u6.w'], n: 8, enemy: MOB.mirror, hp: 348 },
        { id: 'g3u6-b3', type: 'battle', title: 'Read & Think：主語を説明する関係代名詞', pool: ['g3u6.p3', 'g3u6.w'], n: 8, enemy: MOB.tangle, hp: 356 },
        { id: 'g3u6-pr', type: 'prep', title: '準備クエスト', boss: 'g3u6-x', pool: ['g3u6.p1', 'g3u6.p2', 'g3u6.p3'], n: 10 },
        { id: 'g3u6-x', type: 'boss', title: '中ボス：願い喰い ウィッシュイーター', pool: ['g3u6.p1', 'g3u6.p2', 'g3u6.p3'], weak: ['wish', 'if-were', 'if-past', 'rel-subj'], hp: 780, atk: 39, script: 'g3u6boss',
          enemy: { name: '願い喰い ウィッシュイーター', shape: 'wraith', c1: '#0e1018', c2: '#ffe08a', glyph: 'I WISH IF I WERE', horns: true, size: 1.24, seed: 95 } },
      ],
    },
    // ======================= Stage Activity 3・最終決戦 =======================
    {
      id: 'g3s3', no: 'SA3', title: "Let's Have a Mini Debate", ja: '最後の壁：中学英語のすべて', bg: 'mute', grammar: '中学英語のすべて', ally: 'chen', stage: true,
      q: {},
      nodes: [
        { id: 'g3s3-t', type: 'talk', title: '最後の壁', script: 'g3sa3intro' },
        { id: 'g3s3-g', type: 'gate', title: '壁：Let\'s Have a Mini Debate（総合）', pool: ['g3u6.*', 'g3u5.*', 'g3u4.*', 'g3u3.*'], n: 20, need: { acc: 0.8, sum: 318 } },
        { id: 'g3s3-pr', type: 'prep', title: '最終決戦準備（総復習）', boss: 'g3s3-x', pool: ['g1u5.*', 'g1u9.*', 'g2u1.*', 'g2u4.*', 'g2u6.*', 'g2u7.*', 'g3u1.*', 'g3u2.*', 'g3u3.*', 'g3u4.*', 'g3u5.*', 'g3u6.*'], n: 20 },
        { id: 'g3s3-x', type: 'boss', big: true, title: '最終ボス：沈黙の本体 ザ・グレート・サイレンス', pool: ['g1u5.p1', 'g1u5.p2', 'g1u7.p1', 'g1u9.p1', 'g1u9.p2', 'g1u10.p1', 'g2u1.p1', 'g2u1.p2', 'g2u2.p1', 'g2u3.p1', 'g2u4.p1', 'g2u4.p2', 'g2u5.p1', 'g2u6.p1', 'g2u6.p3', 'g2u7.p1', 'g2u7.p4', 'g3u1.p1', 'g3u1.p2', 'g3u2.p1', 'g3u2.p2', 'g3u3.p1', 'g3u4.p1', 'g3u4.p3', 'g3u5.p2', 'g3u5.p3', 'g3u6.p1', 'g3u6.p2', 'g3u6.p3'],
          weak: ['3sg-s', 'past-irr', 'past-q', 'going-to', 'will', 'have-to', 'comp-er', 'passive', 'pf-exp', 'pf-cont', 'pf-prog', 'indirect-q', 'pp-mod', 'rel-who', 'rel-that', 'wish', 'if-were', 'if-past'], hp: 2400, atk: 44, script: 'g3finalboss',
          enemy: { name: '沈黙の本体 ザ・グレート・サイレンス', shape: 'king', c1: '#06060c', c2: '#ffffff', glyph: 'THE GREAT SILENCE', crown: true, horns: true, size: 1.45, seed: 99 } },
        { id: 'g3s3-e', type: 'talk', title: 'エピローグ「地平線の向こうへ」', script: 'g3finalend', ending: 'final' },
      ],
    },
  ],
};
