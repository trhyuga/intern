// ============================================================
//  3年1学期「経験という名の痕」 Unit 0〜3 ＋ Stage Activity 1（Discover Japan）＋ 学期末の大ボス
//  単元の題材と文法の順番は、東京書籍の令和7年度用「NEW HORIZON」年間指導計画（略案）3年 に合わせた
//  （Unit 0 Discover a New Side of Classmates／Unit 1 What is special about Japanese pop culture?／Unit 2 How do you choose your clothes?／Unit 3 How can we save animals?）
//  例文・会話はすべてこのゲームのオリジナル
// ============================================================
import { C, R, O, TF, L, FX, F, RD } from './q.js?v=62';
import { wordQs, irregQs } from './wordq.js?v=62';

const MOB = {
  trace: { name: 'トレース', shape: 'ghost', c1: '#161c26', c2: '#7fe8ff', glyph: 'ever', seed: 71 },
  fade:  { name: 'フェード', shape: 'blob', c1: '#1e1a22', c2: '#ffb0d0', glyph: 'since', seed: 72 },
  claw:  { name: 'クロー', shape: 'bat', c1: '#201418', c2: '#ff6a5a', glyph: 'been', seed: 73 },
  frame: { name: 'フレーム', shape: 'cube', c1: '#141a22', c2: '#ffe08a', glyph: 'have', seed: 74 },
};

export const T = {
  id: 'g3t1', grade: 3, term: 1, title: '3年1学期', sub: '経験という名の痕', color: '#ffd36a', song: 'town',
  songs: { map: 'g3t1_map', talk: 'g3t1_talk', prep: 'g3t1_prep', battle: 'g3t1_battle', gate: 'g3t1_battle', boss: 'g3t1_boss', bigboss: 'g3t1_big' },
  review: 0.28,
  units: [
    // ======================= Unit 0 =======================
    {
      id: 'g3u0', no: 0, title: 'Discover a New Side of Classmates', ja: 'クラスメートの意外な一面', bg: 'hq', grammar: '2年までの復習（理由・比較・受け身・不定詞）', ally: 'riko',
      q: {
        p1: [
          C('I like this song ___ it makes me feel strong.', ['because', 'when', 'if', 'that'], 0, 'この曲は力が出るので好きです。', 'because', { 1: 'conj-choose', 2: 'conj-choose', 3: 'conj-choose' }),
          C('I started playing the guitar ___ I was ten.', ['when', 'because', 'but', 'if'], 0, '私は10歳のときにギターを始めました。', 'when', { 1: 'conj-choose', 2: 'conj-choose', 3: 'conj-choose' }),
          C('If you ___ time, come with me.', ['have', 'will have', 'had', 'having'], 0, '時間があるなら、いっしょに来て。', 'if', { 1: 'if', 2: 'if', 3: 'if' }),
          C('Playing games is ___ than reading for me.', ['more fun', 'fun', 'funer', 'most fun'], 0, '私にはゲームのほうが読書より楽しいです。', 'comp-more', { 1: 'comp-more', 2: 'comp-more', 3: 'comp-more' }),
          O(['I', 'practice', 'every', 'day', 'to', 'be', 'a', 'better', 'player'], '私はもっと上手な選手になるために毎日練習しています。', 'inf-purpose'),
          O(['This', 'game', 'is', 'played', 'by', 'many', 'people'], 'このゲームは多くの人にプレイされています。', 'passive-by'),
          R('riko', 'What are you into these days?', ["I'm into drawing. I find it relaxing.", "I'm into draw.", 'I am drawn into.'], 0, 'because', { 1: 'ger-obj', 2: 'passive' }, '最近何に夢中？'),
          TF('I think that cooking is more fun than cleaning.', true, null, '料理は掃除よりおもしろいと思います。', 'that-conj'),
          FX(['I', 'went', 'to', 'the', 'park', 'play', 'basketball'], 5, 'to play', '私はバスケットボールをしに公園へ行きました。', 'inf-purpose'),
          L('I have to practice because I want to win.', ['勝ちたいので練習しなければなりません。', '練習したので勝ちました。', '勝ったら練習します。', '練習は勝つためではありません。'], 0, 'because'),
        ],
        p2: [
          C('English ___ in more than 50 countries.', ['is spoken', 'speaks', 'spoke', 'speaking'], 0, '英語は50か国以上で話されています。', 'passive', { 1: 'passive', 2: 'passive', 3: 'passive' }),
          C('She is the ___ singer in our school.', ['best', 'better', 'most good', 'goodest'], 0, '彼女は学校でいちばん歌がうまい人です。', 'irr-comp', { 1: 'irr-comp', 2: 'irr-comp', 3: 'irr-comp' }),
          C('I enjoy ___ with my classmates.', ['talking', 'to talk', 'talk', 'talked'], 0, '私はクラスメートと話すのを楽しんでいます。', 'ger-obj', { 1: 'ger-obj', 2: 'ger-obj', 3: 'ger-obj' }),
          C('You ___ clean your room today.', ['have to', 'must to', 'has to', 'having to'], 0, '今日は部屋を掃除しなければなりません。', 'have-to', { 1: 'have-to', 2: 'have-to', 3: 'have-to' }),
          O(['I', "don't", 'know', 'how', 'to', 'use', 'this', 'machine'], '私はこの機械の使い方を知りません。', 'how-to'),
          O(['I', 'am', 'sure', 'that', 'you', 'will', 'win'], 'あなたはきっと勝つと思います。', 'sv-adj-that'),
          R('riko', 'Which do you like better, summer or winter?', ['I like summer better.', 'I like summer more best.', 'Yes, I do.'], 0, 'irr-comp', { 1: 'irr-comp', 2: 'irr-comp' }, '夏と冬、どっちが好き？'),
          TF('My brother is as tall as my father.', true, null, '兄は父と同じくらいの背です。', 'as-as'),
          FX(['This', 'room', 'is', 'more', 'bigger', 'than', 'mine'], 3, '', 'この部屋は私のより大きいです。', 'comp-more'),
          L('This bridge was built by a famous architect.', ['この橋は有名な建築家によって建てられました。', 'この橋は有名な建築家が好きです。', 'この橋は建築家を建てました。', '建築家が橋を壊しました。'], 0, 'passive-by'),
        ],
        irr: irregQs(['fall', 'fly', 'forget', 'grow', 'hide', 'hold', 'ride', 'sell', 'throw', 'wear', 'feel', 'sleep', 'stand', 'sit', 'draw', 'drive', 'choose', 'show']),
        w: wordQs(['hobby', 'reason', 'idea', 'practice', 'dream', 'goal', 'skill', 'ability', 'try', 'share']),
      },
      nodes: [
        { id: 'g3u0-t', type: 'talk', title: '最終学年の作戦室', script: 'g3u0intro' },
        { id: 'g3u0-b1', type: 'battle', title: '2年の復習：接続詞・比較・不定詞', pool: ['g3u0.p1', 'g3u0.w'], n: 7, enemy: MOB.trace, hp: 230 },
        { id: 'g3u0-b2', type: 'battle', title: '2年の復習：受け身・動名詞・how to', pool: ['g3u0.p2', 'g3u0.irr', 'g3u0.w'], n: 7, enemy: MOB.frame, hp: 236 },
        { id: 'g3u0-pr', type: 'prep', title: '準備クエスト', boss: 'g3u0-x', pool: ['g3u0.p1', 'g3u0.p2', 'g3u0.irr'], n: 10 },
        { id: 'g3u0-x', type: 'boss', title: '中ボス：忘却体 リカレンス', pool: ['g3u0.p1', 'g3u0.p2', 'g3u0.irr'], weak: ['because', 'when', 'if', 'comp-more', 'irr-comp', 'inf-purpose', 'passive', 'ger-obj', 'how-to'], hp: 520, atk: 29, script: 'g3u0boss',
          enemy: { name: '再来体 リカレンス', shape: 'echo', c1: '#12161e', c2: '#9fe8ff', glyph: 'AGAIN', horns: true, size: 1.2, seed: 75 } },
      ],
    },
    // ======================= Unit 1 =======================
    {
      id: 'g3u1', no: 1, title: 'What is special about Japanese pop culture?', ja: '日本のポップカルチャーの魅力', bg: 'school', grammar: '現在完了（経験）/ SVOC（C＝形容詞）/ SVOO（that 節）', ally: 'jun',
      q: {
        p1: [
          C('I ___ seen that movie three times.', ['have', 'am', 'did', 'was'], 0, '私はあの映画を3回見たことがあります。', 'pf-exp', { 1: 'pf-exp', 2: 'pf-exp', 3: 'pf-exp' }),
          C('She has ___ been to Hokkaido.', ['never', 'ever', 'yesterday', 'ago'], 0, '彼女は北海道へ行ったことがありません。', 'pf-exp', { 1: 'pf-exp', 2: 'pf-exp', 3: 'pf-exp' }),
          C('I have ___ a samurai drama before.', ['seen', 'saw', 'see', 'seeing'], 0, '私は以前、時代劇を見たことがあります。', 'pf-exp', { 1: 'pf-exp', 2: 'pf-exp', 3: 'pf-exp' }),
          C('We have read this manga ___.', ['twice', 'yesterday', 'last year', 'ago'], 0, '私たちはこのマンガを2回読んだことがあります。', 'pf-exp', { 1: 'pf-exp', 2: 'pf-exp', 3: 'pf-exp' }),
          O(['I', 'have', 'visited', 'Kyoto', 'three', 'times'], '私は京都を3回訪れたことがあります。', 'pf-exp'),
          O(['He', 'has', 'never', 'eaten', 'natto'], '彼は納豆を食べたことがありません。', 'pf-exp'),
          FX(['I', 'have', 'saw', 'this', 'anime', 'before'], 2, 'seen', '私は以前このアニメを見たことがあります。', 'pf-exp'),
          TF('I have been to Osaka twice.', true, null, '私は大阪に2回行ったことがあります。', 'pf-exp'),
          TF('I have seen him yesterday.', false, 'I saw him yesterday.', '私は昨日彼に会いました。', 'pf-exp'),
          L("I've never seen a real samurai.", ['私は本物の侍を見たことがありません。', '私は本物の侍を見ました。', '私は侍になりたいです。', '私は侍を見ていません。'], 0, 'pf-exp'),
        ],
        p2: [
          C('___ you ever eaten sushi?', ['Have', 'Do', 'Did', 'Are'], 0, 'あなたはすしを食べたことがありますか。', 'pf-exp-q', { 1: 'pf-exp-q', 2: 'pf-exp-q', 3: 'pf-exp-q' }),
          C('Has she ___ visited Japan?', ['ever', 'yesterday', 'last week', 'ago'], 0, '彼女は日本を訪れたことがありますか。', 'pf-exp-q', { 1: 'pf-exp-q', 2: 'pf-exp-q', 3: 'pf-exp-q' }),
          R('jun', 'Have you ever seen Japanese anime?', ['Yes, I have. Many times.', 'Yes, I did many times.', 'Yes, I do.'], 0, 'pf-exp-q', { 1: 'pf-exp-q', 2: 'pf-exp-q' }, '日本のアニメを見たことは？'),
          R('riko', 'Have you ever been to Singapore?', ["No, I haven't.", "No, I don't.", "No, I didn't have."], 0, 'pf-exp-q', { 1: 'pf-exp-q', 2: 'pf-exp-q' }, 'シンガポールへ行ったことある？'),
          O(['Have', 'you', 'ever', 'read', 'this', 'book'], 'あなたはこの本を読んだことがありますか。', 'pf-exp-q', '?'),
          O(['How', 'many', 'times', 'have', 'you', 'seen', 'it'], '何回それを見たことがありますか。', 'pf-exp-q', '?'),
          TF('Have you ever climbed Mt. Fuji? — Yes, I have.', true, null, '富士山に登ったことがありますか。―はい。', 'pf-exp-q'),
          FX(['Did', 'you', 'ever', 'been', 'to', 'Kyoto'], 0, 'Have', '京都に行ったことはありますか。', 'pf-exp-q', '?'),
          L('Has he ever eaten ramen?', ['彼はラーメンを食べたことがありますか。', '彼はラーメンを食べますか。', '彼はラーメンを食べていました。', '彼はラーメンが好きです。'], 0, 'pf-exp-q'),
        ],
        p3: [
          C('The song made me ___.', ['happy', 'happily', 'happiness', 'to happy'], 0, 'その歌は私を幸せな気持ちにしました。', 'svoc-adj', { 1: 'svoc-adj', 2: 'svoc-adj', 3: 'svoc-adj' }),
          C('Please keep the room ___.', ['clean', 'cleanly', 'cleaning', 'to clean'], 0, '部屋をきれいに保ってください。', 'svoc-adj', { 1: 'svoc-adj', 2: 'svoc-adj', 3: 'svoc-adj' }),
          C('I found the story ___.', ['interesting', 'interestingly', 'interest', 'to interesting'], 0, 'その話はおもしろいと思いました。', 'svoc-adj', { 1: 'svoc-adj', 2: 'svoc-adj', 3: 'svoc-adj' }),
          C('Eddy told ___ that anime was popular in Africa.', ['me', 'I', 'my', 'mine'], 0, 'エディはアニメはアフリカでも人気だと私に言いました。', 'svoo-that', { 1: 'obj-pron', 2: 'obj-pron', 3: 'obj-pron' }),
          O(['Her', 'speech', 'made', 'everyone', 'excited'], '彼女のスピーチはみんなをわくわくさせました。', 'svoc-adj'),
          O(['She', 'told', 'us', 'that', 'she', 'liked', 'manga'], '彼女は私たちにマンガが好きだと言いました。', 'svoo-that'),
          FX(['The', 'news', 'made', 'me', 'sadly'], 4, 'sad', 'そのニュースは私を悲しくさせました。', 'svoc-adj'),
          TF('Open the window and keep the air fresh.', true, null, '窓を開けて空気を新鮮に保って。', 'svoc-adj'),
          RD("Anime is loved around the world. A friend in Brazil told me that she has watched Japanese anime since she was a child. It made her interested in Japan. She has never been to Japan, but she keeps her dream alive.", 'What did the friend tell the writer?', ['She has watched anime since she was a child.', 'She lives in Japan.', 'She does not like anime.'], 0, 'svoo-that'),
          L('The movie made me cry.', ['その映画は私を泣かせました。', '私は映画で泣きたいです。', '私はその映画を作りました。', 'その映画は泣けませんでした。'], 0, 'svoc-adj'),
        ],
        w: wordQs(['culture', 'language', 'custom', 'tradition', 'traditional', 'historic', 'celebrate', 'fireworks', 'parade', 'ceremony', 'popular', 'famous', 'modern', 'foreign', 'foreigner', 'international', 'comic', 'anime', 'drama', 'instrument']),
      },
      nodes: [
        { id: 'g3u1-t', type: 'talk', title: '見たことのある景色', script: 'g3u1intro' },
        { id: 'g3u1-b1', type: 'battle', title: 'Part 1：現在完了（経験）', pool: ['g3u1.p1', 'g3u1.w'], n: 7, enemy: MOB.trace, hp: 240 },
        { id: 'g3u1-b2', type: 'battle', title: 'Part 2：Have you ever ～?', pool: ['g3u1.p2', 'g3u1.w'], n: 7, enemy: MOB.fade, hp: 246 },
        { id: 'g3u1-b3', type: 'battle', title: 'Read & Think：SVOC と SVOO', pool: ['g3u1.p3', 'g3u1.w'], n: 7, enemy: MOB.claw, hp: 252 },
        { id: 'g3u1-pr', type: 'prep', title: '準備クエスト', boss: 'g3u1-x', pool: ['g3u1.p1', 'g3u1.p2', 'g3u1.p3'], n: 10 },
        { id: 'g3u1-x', type: 'boss', title: '中ボス：未経験体 ネバー', pool: ['g3u1.p1', 'g3u1.p2', 'g3u1.p3'], weak: ['pf-exp', 'pf-exp-q', 'svoc-adj', 'svoo-that'], hp: 560, atk: 31, script: 'g3u1boss',
          enemy: { name: '未経験体 ネバー', shape: 'knight', c1: '#12141c', c2: '#7fe8ff', glyph: 'NEVER HAVE', size: 1.2, seed: 76 } },
      ],
    },
    // ======================= Unit 2 =======================
    {
      id: 'g3u2', no: 2, title: 'How do you choose your clothes?', ja: '服をどう選ぶ？', bg: 'ramen', grammar: '現在完了（完了・継続）/ 現在完了進行形', ally: 'anna',
      q: {
        p1: [
          C('I have ___ finished my homework.', ['just', 'yesterday', 'ago', 'last'], 0, '私はちょうど宿題を終えたところです。', 'pf-comp', { 1: 'pf-comp', 2: 'pf-comp', 3: 'pf-comp' }),
          C('She has already ___ lunch.', ['eaten', 'ate', 'eat', 'eating'], 0, '彼女はもう昼食を食べました。', 'pf-comp', { 1: 'pf-comp', 2: 'pf-comp', 3: 'pf-comp' }),
          C('Have you cleaned your room ___?', ['yet', 'already', 'just', 'ever'], 0, 'もう部屋を掃除しましたか。', 'pf-comp', { 1: 'pf-comp', 2: 'pf-comp', 3: 'pf-comp' }),
          C("I haven't finished it ___.", ['yet', 'already', 'just', 'ago'], 0, 'まだそれを終えていません。', 'pf-comp', { 1: 'pf-comp', 2: 'pf-comp', 3: 'pf-comp' }),
          R('anna', 'Have you decided what to wear yet?', ["No, not yet.", "No, I didn't yet.", 'Yes, I decide.'], 0, 'pf-comp', { 1: 'pf-comp', 2: 'pf-comp' }, 'もう何を着るか決めた？'),
          O(['I', 'have', 'just', 'washed', 'my', 'jacket'], '私はちょうどジャケットを洗ったところです。', 'pf-comp'),
          O(['She', 'has', 'already', 'left', 'home'], '彼女はもう家を出ました。', 'pf-comp'),
          FX(['I', 'have', 'already', 'finish', 'it'], 3, 'finished', '私はもうそれを終えました。', 'pf-comp'),
          TF('Have you finished the report yet? — Not yet.', true, null, 'もう報告書を終えましたか。―まだです。', 'pf-comp'),
          L("I've just bought a new coat.", ['私はちょうど新しいコートを買ったところです。', '私は新しいコートを買いたいです。', '私は新しいコートがほしかったです。', '私は昨日コートを買いました。'], 0, 'pf-comp'),
        ],
        p2: [
          C('I have lived here ___ ten years.', ['for', 'since', 'during', 'from'], 0, '私はここに10年間住んでいます。', 'pf-cont', { 1: 'pf-cont', 2: 'pf-cont', 3: 'pf-cont' }),
          C('She has been sick ___ Monday.', ['since', 'for', 'during', 'ago'], 0, '彼女は月曜日からずっと病気です。', 'pf-cont', { 1: 'pf-cont', 2: 'pf-cont', 3: 'pf-cont' }),
          C('How ___ have you studied English?', ['long', 'many', 'much', 'often'], 0, 'どのくらい英語を勉強していますか。', 'pf-cont', { 1: 'pf-cont', 2: 'pf-cont', 3: 'pf-cont' }),
          R('anna', 'How long have you lived in Yunagi?', ["I've lived here for five years.", 'I lived here since five years.', 'I live here for five years.'], 0, 'pf-cont', { 1: 'pf-cont', 2: 'pf-cont' }, 'どのくらい夕凪に住んでるの？'),
          O(['I', 'have', 'known', 'him', 'for', 'a', 'long', 'time'], '私は彼を長いあいだ知っています。', 'pf-cont'),
          O(['We', 'have', 'been', 'friends', 'since', 'last', 'year'], '私たちは去年から友だちです。', 'pf-cont'),
          FX(['He', 'has', 'lived', 'in', 'Tokyo', 'from', '2020'], 5, 'since', '彼は2020年から東京に住んでいます。', 'pf-cont'),
          TF('She has had this bag for three years.', true, null, '彼女はこのバッグを3年間持っています。', 'pf-cont'),
          L('I have wanted this jacket since last month.', ['先月からずっとこのジャケットがほしい。', '先月このジャケットを買いました。', '先月からこのジャケットを着ています。', '先月、ジャケットをなくしました。'], 0, 'pf-cont'),
        ],
        p3: [
          C('I have been ___ for two hours.', ['studying', 'study', 'studied', 'studies'], 0, '私は2時間ずっと勉強しています。', 'pf-prog', { 1: 'pf-prog', 2: 'pf-prog', 3: 'pf-prog' }),
          C('It has ___ raining since this morning.', ['been', 'be', 'was', 'being'], 0, '今朝からずっと雨が降っています。', 'pf-prog', { 1: 'pf-prog', 2: 'pf-prog', 3: 'pf-prog' }),
          C('She ___ been working here since April.', ['has', 'have', 'is', 'was'], 0, '彼女は4月からここで働いています。', 'pf-prog', { 1: 'pf-prog', 2: 'pf-prog', 3: 'pf-prog' }),
          O(['They', 'have', 'been', 'waiting', 'for', 'an', 'hour'], '彼らは1時間ずっと待っています。', 'pf-prog'),
          O(['How', 'long', 'have', 'you', 'been', 'playing', 'the', 'piano'], 'どのくらいピアノをひいていますか。', 'pf-prog', '?'),
          FX(['I', 'have', 'been', 'read', 'this', 'book', 'all', 'day'], 3, 'reading', '私は一日中この本を読んでいます。', 'pf-prog'),
          TF('He has been running for thirty minutes.', true, null, '彼は30分ずっと走っています。', 'pf-prog'),
          RD("Fast fashion is cheap, but it makes a lot of waste. Many companies have been trying to change this. A shop near my house has been collecting old clothes since last year. It has already collected over 1,000 pieces.", 'What has the shop been doing since last year?', ['Collecting old clothes.', 'Selling new clothes.', 'Closing the shop.'], 0, 'pf-prog'),
          L('I have been waiting for you since noon.', ['お昼からずっとあなたを待っています。', 'お昼にあなたを待ちました。', 'あなたはお昼から待っています。', '私は待たなくていいです。'], 0, 'pf-prog'),
        ],
        w: wordQs(['clothes', 'jacket', 'coat', 'sweater', 'shirt', 'jeans', 'uniform', 'scarf', 'glove', 'recycle', 'reduce', 'reuse', 'waste', 'energy', 'resource', 'product', 'service', 'customer']),
      },
      nodes: [
        { id: 'g3u2-t', type: 'talk', title: '着るものを選べない街', script: 'g3u2intro' },
        { id: 'g3u2-b1', type: 'battle', title: 'Part 1：現在完了（完了）', pool: ['g3u2.p1', 'g3u2.w'], n: 7, enemy: MOB.frame, hp: 258 },
        { id: 'g3u2-b2', type: 'battle', title: 'Part 2：現在完了（継続）', pool: ['g3u2.p2', 'g3u2.w'], n: 7, enemy: MOB.fade, hp: 264 },
        { id: 'g3u2-b3', type: 'battle', title: 'Read & Think：現在完了進行形', pool: ['g3u2.p3', 'g3u2.w'], n: 7, enemy: MOB.claw, hp: 270 },
        { id: 'g3u2-pr', type: 'prep', title: '準備クエスト', boss: 'g3u2-x', pool: ['g3u2.p1', 'g3u2.p2', 'g3u2.p3'], n: 10 },
        { id: 'g3u2-x', type: 'boss', title: '中ボス：継続体 ストリーク', pool: ['g3u2.p1', 'g3u2.p2', 'g3u2.p3'], weak: ['pf-comp', 'pf-cont', 'pf-prog'], hp: 600, atk: 32, script: 'g3u2boss',
          enemy: { name: '継続体 ストリーク', shape: 'serpent', c1: '#14121c', c2: '#ffb0d0', glyph: 'SINCE FOR', horns: true, size: 1.2, seed: 77 } },
      ],
    },
    // ======================= Unit 3 =======================
    {
      id: 'g3u3', no: 3, title: 'How can we save animals?', ja: '動物たちをどう守る？', bg: 'nz', grammar: 'It is ～ for 人 to / want 人 to / let [help] 人 ＋原形', ally: 'riko',
      q: {
        p1: [
          C('It is important ___ us to protect animals.', ['for', 'of', 'to', 'at'], 0, '私たちにとって動物を守ることは大切です。', 'it-for-to', { 1: 'it-for-to', 2: 'it-for-to', 3: 'it-for-to' }),
          C('It is difficult for me ___ get up early.', ['to', 'for', 'that', 'of'], 0, '私にとって早起きは難しいです。', 'it-for-to', { 1: 'it-for-to', 2: 'it-for-to', 3: 'it-for-to' }),
          C('It is easy ___ him to speak English.', ['for', 'of', 'in', 'at'], 0, '彼にとって英語を話すのは簡単です。', 'it-for-to', { 1: 'it-for-to', 2: 'it-for-to', 3: 'it-for-to' }),
          O(['It', 'is', 'hard', 'for', 'sea', 'otters', 'to', 'live', 'alone'], 'ラッコが一頭で生きるのは難しいです。', 'it-for-to'),
          O(['It', 'is', 'necessary', 'for', 'us', 'to', 'save', 'water'], '私たちが水を節約することは必要です。', 'it-for-to'),
          FX(['It', 'is', 'important', 'to', 'us', 'to', 'protect', 'nature'], 3, 'for', '私たちが自然を守ることは大切です。', 'it-for-to'),
          TF('It is good for you to read every day.', true, null, 'あなたが毎日読書することはよいことです。', 'it-for-to'),
          L('It is important for us to think about the future.', ['私たちが未来について考えることは大切です。', '私たちは未来を考えました。', '未来は私たちにとって大切です。', '私たちは未来について考えたくありません。'], 0, 'it-for-to'),
          F('It is hard ___ me to wake up early.', 'for', '私が早起きするのは難しいです。', 'it-for-to'),
        ],
        p2: [
          C('I want you ___ join our club.', ['to', 'for', 'that', 'of'], 0, 'あなたにうちの部に入ってほしいです。', 'want-obj-to', { 1: 'want-obj-to', 2: 'want-obj-to', 3: 'want-obj-to' }),
          C('She wants ___ to help her.', ['me', 'I', 'my', 'mine'], 0, '彼女は私に手伝ってほしいと思っています。', 'want-obj-to', { 1: 'obj-pron', 2: 'obj-pron', 3: 'obj-pron' }),
          C('What do you want me ___ do?', ['to', 'for', 'at', 'that'], 0, '私に何をしてほしいですか。', 'want-obj-to', { 1: 'want-obj-to', 2: 'want-obj-to', 3: 'want-obj-to' }),
          O(['I', 'want', 'everyone', 'to', 'know', 'this', 'problem'], '私はみんなにこの問題を知ってほしいです。', 'want-obj-to'),
          O(['My', 'teacher', 'wants', 'us', 'to', 'read', 'more', 'books'], '先生は私たちにもっと本を読んでほしいと思っています。', 'want-obj-to'),
          FX(['I', 'want', 'he', 'to', 'come', 'with', 'me'], 2, 'him', '私は彼にいっしょに来てほしいです。', 'want-obj-to'),
          TF('Do you want me to open the window?', true, null, '窓を開けましょうか。', 'want-obj-to'),
          R('riko', 'What do you want me to do?', ['I want you to take a photo.', 'I want you take a photo.', 'I want to you take a photo.'], 0, 'want-obj-to', { 1: 'want-obj-to', 2: 'want-obj-to' }, '私に何をしてほしい？'),
          L('I want you to be careful.', ['気をつけてほしい。', '私は気をつけたい。', 'あなたは気をつけています。', '私は気をつけました。'], 0, 'want-obj-to'),
        ],
        p3: [
          C('Let me ___ it.', ['carry', 'to carry', 'carrying', 'carries'], 0, '私に運ばせて。', 'let-help', { 1: 'let-help', 2: 'let-help', 3: 'let-help' }),
          C('She helped me ___ the room.', ['clean', 'cleaning to', 'to cleans', 'cleaned'], 0, '彼女は私が部屋を掃除するのを手伝ってくれました。', 'let-help', { 1: 'let-help', 2: 'let-help', 3: 'let-help' }),
          C('My parents ___ me go to the party.', ['let', 'told', 'wanted', 'asked'], 0, '両親は私がパーティーに行くことを許してくれました。', 'let-help', { 1: 'let-help', 2: 'let-help', 3: 'let-help' }),
          O(['This', 'book', 'helps', 'us', 'understand', 'animals'], 'この本は私たちが動物を理解するのに役立ちます。', 'let-help'),
          O(['Please', 'let', 'me', 'know', 'your', 'plan'], 'あなたの計画を私に知らせてください。', 'let-help'),
          FX(['He', 'helped', 'me', 'to', 'carries', 'the', 'bag'], 4, 'carry', '彼は私がかばんを運ぶのを手伝ってくれました。', 'let-help'),
          TF("Let's help them solve the problem.", true, null, '彼らが問題を解決するのを手伝おう。', 'let-help'),
          RD("Sea otters hold hands when they sleep. It helps them stay together. But sea otters are in danger. We want people to know this problem. Let us protect the sea and help them live in peace.", 'Why do sea otters hold hands?', ['To stay together.', 'To play games.', 'To find food.'], 0, 'let-help'),
          L('She let me use her pen.', ['彼女は私にペンを使わせてくれました。', '彼女は私のペンを使いました。', '私は彼女にペンを借りたいです。', '彼女はペンをなくしました。'], 0, 'let-help'),
        ],
        w: wordQs(['animal', 'danger', 'wildlife', 'species', 'endangered', 'extinct', 'nature', 'protect', 'save', 'support', 'cooperate', 'volunteer', 'ecosystem', 'forest', 'ocean', 'sea', 'peace', 'solution', 'problem', 'reduce']),
      },
      nodes: [
        { id: 'g3u3-t', type: 'talk', title: '消えゆく生きものたち', script: 'g3u3intro' },
        { id: 'g3u3-b1', type: 'battle', title: 'Part 1：It is ～ for 人 to ...', pool: ['g3u3.p1', 'g3u3.w'], n: 7, enemy: MOB.trace, hp: 276 },
        { id: 'g3u3-b2', type: 'battle', title: 'Part 2：want 人 to ～', pool: ['g3u3.p2', 'g3u3.w'], n: 7, enemy: MOB.frame, hp: 282 },
        { id: 'g3u3-b3', type: 'battle', title: 'Read & Think：let / help 人 ＋原形', pool: ['g3u3.p3', 'g3u3.w'], n: 7, enemy: MOB.fade, hp: 288 },
        { id: 'g3u3-pr', type: 'prep', title: '準備クエスト', boss: 'g3u3-x', pool: ['g3u3.p1', 'g3u3.p2', 'g3u3.p3'], n: 10 },
        { id: 'g3u3-x', type: 'boss', title: '中ボス：絶滅体 エクスティンクト', pool: ['g3u3.p1', 'g3u3.p2', 'g3u3.p3'], weak: ['it-for-to', 'want-obj-to', 'let-help'], hp: 640, atk: 33, script: 'g3u3boss',
          enemy: { name: '絶滅体 エクスティンクト', shape: 'wing', c1: '#161214', c2: '#ff8a5a', glyph: 'LAST ONE', horns: true, size: 1.22, seed: 78 } },
      ],
    },
    // ======================= Stage Activity 1・学期末 =======================
    {
      id: 'g3s1', no: 'SA1', title: 'Discover Japan', ja: '学期末：壁', bg: 'mute', grammar: '3年1学期のまとめ（＋2年の振り返り）', ally: 'chen', stage: true,
      q: {},
      nodes: [
        { id: 'g3s1-t', type: 'talk', title: '壁（最終学年）', script: 'g3sa1intro' },
        { id: 'g3s1-g', type: 'gate', title: '壁：Discover Japan', pool: ['g3u1.*', 'g3u2.*', 'g3u3.*'], n: 18, need: { acc: 0.78, sum: 270 } },
        { id: 'g3s1-pr', type: 'prep', title: '決戦準備', boss: 'g3s1-x', pool: ['g3u1.*', 'g3u2.*', 'g3u3.*', 'g2u7.*'], n: 14 },
        { id: 'g3s1-x', type: 'boss', big: true, title: '大ボス：経験卿 エクスペリエンス', pool: ['g3u1.p1', 'g3u1.p2', 'g3u1.p3', 'g3u2.p1', 'g3u2.p2', 'g3u2.p3', 'g3u3.p1', 'g3u3.p2', 'g3u3.p3', 'g2u7.p1', 'g2u7.p3', 'g2u6.p1', 'g2u5.p1'],
          weak: ['pf-exp', 'pf-exp-q', 'pf-comp', 'pf-cont', 'pf-prog', 'svoc-adj', 'it-for-to', 'want-obj-to', 'let-help', 'passive'], hp: 1300, atk: 34, script: 'g3bigboss1',
          enemy: { name: '経験卿 エクスペリエンス', shape: 'king', c1: '#0c0e16', c2: '#ffd36a', glyph: 'HAVE BEEN', crown: true, horns: true, size: 1.34, seed: 79 } },
        { id: 'g3s1-e', type: 'talk', title: 'エピローグ「兄の声」', script: 'g3term1end' },
      ],
    },
  ],
};
