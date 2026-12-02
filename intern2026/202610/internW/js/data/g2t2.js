// ============================================================
//  2年2学期「崩れゆく秩序」 Unit 4〜6 ＋ Stage Activity 2（My School and School Life）＋ 学期末の大ボス
//  単元の題材と文法の順番は、東京書籍の令和7年度用「NEW HORIZON」年間指導計画（略案）2年 に合わせた
//  （Unit 4 What is important in a homestay?／Unit 5 What design is good for everyone?／Unit 6 How can we make a good presentation?）
//  例文・会話はすべてこのゲームのオリジナル
// ============================================================
import { C, R, O, TF, L, FX, F, RD } from './q.js?v=26';
import { wordQs } from './wordq.js?v=26';

const MOB = {
  rule:   { name: 'ルールバインダー', shape: 'cube', c1: '#161a24', c2: '#ff5a5a', glyph: 'MUST', seed: 51 },
  gerund: { name: 'ループ・ウォーカー', shape: 'ghost', c1: '#10201e', c2: '#5ff0d0', glyph: 'ing ing', seed: 52 },
  hush:   { name: 'サイレンサー', shape: 'bat', c1: '#201418', c2: '#ffb03d', glyph: 'quiet', seed: 53 },
  rank:   { name: 'ランカー', shape: 'blob', c1: '#14161e', c2: '#c9a7ff', glyph: 'rank', seed: 54 },
};

export const T = {
  id: 'g2t2', grade: 2, term: 2, title: '2年2学期', sub: '崩れゆく秩序', color: '#ff9a7f', song: 'town',
  songs: { map: 'g2t2_map', talk: 'g2t2_talk', prep: 'g2t2_prep', battle: 'g2t2_battle', gate: 'g2t2_battle', boss: 'g2t2_boss', bigboss: 'g2t2_big' },
  review: 0.25,
  units: [
    // ======================= Unit 4 =======================
    {
      id: 'g2u4', no: 4, title: 'What is important in a homestay?', ja: 'ホームステイで大切なこと', bg: 'home', grammar: 'have to / must / 動名詞', ally: 'eddy',
      q: {
        p1: [
          C('I ___ finish my homework today.', ['have to', 'has to', 'must to', 'having to'], 0, '私は今日、宿題を終えなければなりません。', 'have-to', { 1: 'have-to', 2: 'must', 3: 'have-to' }),
          C('She ___ to go home early.', ['has', 'have', 'is', 'must'], 0, '彼女は早く帰らなければなりません。', 'have-to', { 1: 'have-to', 2: 'have-to', 3: 'must' }),
          C("You ___ come with me. It's OK.", ["don't have to", 'must not', "can't", "haven't to"], 0, '私と来る必要はありません。大丈夫です。', 'have-to', { 1: 'must', 2: 'have-to', 3: 'have-to' }),
          C('He ___ to wash the dishes yesterday.', ['had', 'has', 'have', 'must'], 0, '彼は昨日、皿洗いをしなければなりませんでした。', 'have-to', { 1: 'have-to', 2: 'have-to', 3: 'must' }),
          R('anna', 'Do I have to take off my shoes here?', ['Yes, you do.', 'Yes, you have.', 'Yes, you are.'], 0, 'have-to', { 1: 'have-to', 2: 'have-to' }, 'ここでは靴を脱がなければいけませんか。'),
          O(['I', 'have', 'to', 'be', 'home', 'by', 'nine'], '私は9時までに帰宅しなければなりません。', 'have-to'),
          O(['You', "don't", 'have', 'to', 'bring', 'a', 'gift'], 'おみやげを持ってくる必要はありません。', 'have-to'),
          FX(['She', 'have', 'to', 'cook', 'dinner'], 1, 'has', '彼女は夕食を作らなければなりません。', 'have-to'),
          TF('Do you have to wear a uniform?', true, null, '制服を着なければいけませんか。', 'have-to'),
          TF('He has to goes to school.', false, 'He has to go to school.', '彼は学校へ行かなければなりません。', 'have-to'),
          L('I have to get up at six tomorrow.', ['私は明日6時に起きなければなりません。', '私は昨日6時に起きました。', '私は明日6時に起きたいです。', '私は6時に起きる必要はありません。'], 0, 'have-to'),
        ],
        p2: [
          C('You ___ run in the hall. (禁止)', ['must not', "don't have to", 'have to', 'must'], 0, '廊下を走ってはいけません。', 'must', { 1: 'have-to', 2: 'have-to', 3: 'must' }),
          C('We ___ follow the rules.', ['must', 'must to', 'musts', 'must be'], 0, '私たちは規則を守らなければなりません。', 'must', { 1: 'must', 2: 'must', 3: 'must' }),
          C('You must ___ late for dinner.', ['not be', 'not to be', "don't be", 'be not'], 0, '夕食に遅れてはいけません。', 'must', { 1: 'must', 2: 'must', 3: 'must' }),
          R('eddy', 'Must I finish this tonight?', ["No, you don't have to.", 'No, you must.', 'No, you are not.'], 0, 'must', { 1: 'must', 2: 'must' }, 'これ、今夜中に終わらせなきゃいけない？'),
          O(['You', 'must', 'not', 'use', 'your', 'phone', 'here'], 'ここで携帯電話を使ってはいけません。', 'must'),
          O(['We', 'must', 'respect', 'other', 'cultures'], '私たちは他の文化を尊重しなければなりません。', 'must'),
          TF('You must not forget the rules.', true, null, '規則を忘れてはいけません。', 'must'),
          TF('He must goes home now.', false, 'He must go home now.', '彼は今、帰らなければなりません。', 'must'),
          FX(['You', 'must', 'to', 'take', 'a', 'bath', 'early'], 2, '', '早めにお風呂に入らなければなりません。', 'must'),
          L('You must not touch the paintings.', ['絵にさわってはいけません。', '絵にさわらなければなりません。', '絵にさわる必要はありません。', '絵にさわってもいいです。'], 0, 'must'),
        ],
        p3: [
          C('I enjoy ___ English.', ['studying', 'to study', 'study', 'studies'], 0, '私は英語を勉強するのを楽しんでいます。', 'ger-obj', { 1: 'ger-obj', 2: 'ger-obj', 3: 'ger-obj' }),
          C('She finished ___ the room.', ['cleaning', 'to clean', 'clean', 'cleans'], 0, '彼女は部屋の掃除を終えました。', 'ger-obj', { 1: 'ger-obj', 2: 'ger-obj', 3: 'ger-obj' }),
          C('___ English is fun.', ['Speaking', 'Speak', 'To speaks', 'Speaks'], 0, '英語を話すことは楽しいです。', 'ger-subj', { 1: 'ger-subj', 2: 'ger-subj', 3: 'ger-subj' }),
          C('My hobby is ___ pictures.', ['taking', 'take', 'takes', 'to takes'], 0, '私の趣味は写真を撮ることです。', 'ger-subj', { 1: 'ger-subj', 2: 'ger-subj', 3: 'ger-subj' }),
          C('Thank you for ___ me.', ['helping', 'help', 'to help', 'helped'], 0, '手伝ってくれてありがとう。', 'ger-obj', { 1: 'ger-obj', 2: 'ger-obj', 3: 'ger-obj' }),
          O(['Reading', 'books', 'is', 'my', 'favorite', 'thing'], '本を読むことは私の大好きなことです。', 'ger-subj'),
          O(['I', 'enjoyed', 'talking', 'with', 'my', 'host', 'family'], '私はホストファミリーと話すのを楽しみました。', 'ger-obj'),
          FX(['He', 'enjoys', 'to', 'playing', 'soccer'], 2, '', '彼はサッカーをして楽しんでいます。', 'ger-obj'),
          TF('Swimming is good for your health.', true, null, '泳ぐことは健康によいです。', 'ger-subj'),
          RD("In my homestay, I had to follow some rules. I must not stay out late. I don't have to wash dishes every day, but I enjoy helping my host mother. Talking with her is the best part of my day.", 'What is the best part of the writer\'s day?', ['Talking with the host mother.', 'Washing dishes.', 'Staying out late.'], 0, 'ger-subj'),
          L('I like listening to music.', ['私は音楽を聞くのが好きです。', '私は音楽を聞いていました。', '私は音楽を聞きたいです。', '私は音楽を聞かなければなりません。'], 0, 'ger-obj'),
        ],
        w: wordQs(['homestay', 'host family', 'rule', 'manner', 'allow', 'prohibit', 'permission', 'obey', 'follow', 'promise', 'advice', 'advise', 'suggest', 'warn', 'respect', 'cooperate', 'private', 'public', 'safety', 'danger']),
      },
      nodes: [
        { id: 'g2u4-t', type: 'talk', title: '留学生と、見えない規則', script: 'g2u4intro' },
        { id: 'g2u4-b1', type: 'battle', title: 'Part 1：have to', pool: ['g2u4.p1', 'g2u4.w'], n: 7, enemy: MOB.rule, hp: 160 },
        { id: 'g2u4-b2', type: 'battle', title: 'Part 2：must / must not', pool: ['g2u4.p2', 'g2u4.w'], n: 7, enemy: MOB.hush, hp: 164 },
        { id: 'g2u4-b3', type: 'battle', title: 'Read & Think：動名詞', pool: ['g2u4.p3', 'g2u4.w'], n: 7, enemy: MOB.gerund, hp: 168 },
        { id: 'g2u4-pr', type: 'prep', title: '準備クエスト', boss: 'g2u4-x', pool: ['g2u4.p1', 'g2u4.p2', 'g2u4.p3'], n: 10 },
        { id: 'g2u4-x', type: 'boss', title: '中ボス：戒律者 コマンドメント', pool: ['g2u4.p1', 'g2u4.p2', 'g2u4.p3'], weak: ['have-to', 'must', 'ger-obj', 'ger-subj'], hp: 430, atk: 24, script: 'g2u4boss',
          enemy: { name: '戒律者 コマンドメント', shape: 'knight', c1: '#14161c', c2: '#ff5a5a', glyph: 'MUST NOT', horns: true, size: 1.2, seed: 55 } },
      ],
    },
    // ======================= Unit 5 =======================
    {
      id: 'g2u5', no: 5, title: 'What design is good for everyone?', ja: 'だれにとってもやさしいデザイン', bg: 'sg', grammar: '疑問詞＋to ／ be動詞＋形容詞＋that', ally: 'riko',
      q: {
        p1: [
          C('Tell me ___ use this machine.', ['how to', 'how', 'what to', 'to how'], 0, 'この機械の使い方を教えて。', 'how-to', { 1: 'how-to', 2: 'how-to', 3: 'how-to' }),
          C("I don't know ___ to go.", ['where', 'what', 'who', 'why'], 0, 'どこへ行けばいいか分かりません。', 'how-to', { 1: 'how-to', 2: 'how-to', 3: 'how-to' }),
          C('Please show me ___ to open this door.', ['how', 'where', 'which', 'what'], 0, 'このドアの開け方を教えてください。', 'how-to', { 1: 'how-to', 2: 'how-to', 3: 'how-to' }),
          O(['I', 'know', 'how', 'to', 'use', 'a', 'ramp'], '私はスロープの使い方を知っています。', 'how-to'),
          O(['She', 'knows', 'what', 'to', 'do', 'in', 'an', 'emergency'], '彼女は緊急時に何をすべきか知っています。', 'how-to'),
          FX(['I', "don't", 'know', 'how', 'use', 'it'], 4, 'to use', '私はそれの使い方を知りません。', 'how-to'),
          TF('I want to learn how to read braille.', true, null, '私は点字の読み方を学びたいです。', 'how-to'),
          R('riko', 'Do you know how to get to the station?', ["Yes, I do. Go straight and turn left.", 'Yes, I know to get.', 'No, I how to.'], 0, 'how-to', { 1: 'how-to', 2: 'how-to' }, '駅への行き方、知ってる？'),
          L('I know where to buy it.', ['私はそれをどこで買えばいいか知っています。', '私はそれをどこで買ったか知っています。', '私はそれを買いたいです。', '私はそれをどこで買うか知りません。'], 0, 'how-to'),
          F('I want to know what ___ do.', 'to', '私は何をすべきか知りたいです。', 'how-to'),
        ],
        p2: [
          C('She told me ___ to use the elevator.', ['how', 'what for', 'when of', 'that how'], 0, '彼女は私にエレベーターの使い方を教えてくれました。', 'wh-to', { 1: 'wh-to', 2: 'wh-to', 3: 'wh-to' }),
          C('Can you tell ___ where to go?', ['me', 'I', 'my', 'mine'], 0, 'どこへ行けばいいか教えてくれますか。', 'wh-to', { 1: 'obj-pron', 2: 'obj-pron', 3: 'obj-pron' }),
          O(['Please', 'tell', 'me', 'what', 'to', 'bring'], '何を持ってくればいいか教えてください。', 'wh-to'),
          O(['He', 'showed', 'us', 'how', 'to', 'cross', 'the', 'street'], '彼は私たちに道の渡り方を教えてくれました。', 'wh-to'),
          R('riko', 'Could you teach me how to read this sign?', ['Sure. It means "no entry."', 'Sure. I teach how.', "It's me to read."], 0, 'wh-to', { 1: 'wh-to', 2: 'wh-to' }, 'この標識の読み方を教えてもらえますか。'),
          FX(['Please', 'show', 'I', 'how', 'to', 'use', 'it'], 2, 'me', '使い方を私に見せてください。', 'wh-to'),
          TF('She taught me how to play the piano.', true, null, '彼女は私にピアノのひき方を教えてくれました。', 'wh-to'),
          TF('He told me what to doing.', false, 'He told me what to do.', '彼は私に何をすべきか教えてくれました。', 'wh-to'),
          L('Tell me when to start.', ['いつ始めればいいか教えて。', 'いつ始めたか教えて。', '始め方を教えて。', 'もう始めたよ。'], 0, 'wh-to'),
        ],
        p3: [
          C("I'm sure ___ he will come.", ['that', 'to', 'of', 'what'], 0, '彼はきっと来ると思います。', 'sv-adj-that', { 1: 'sv-adj-that', 2: 'sv-adj-that', 3: 'sv-adj-that' }),
          C("I'm glad ___ you came.", ['that', 'to that', 'of', 'what'], 0, 'あなたが来てくれてうれしいです。', 'sv-adj-that', { 1: 'sv-adj-that', 2: 'sv-adj-that', 3: 'sv-adj-that' }),
          O(['I', 'am', 'afraid', 'that', 'it', 'will', 'rain'], '雨が降るのではないかと心配です。', 'sv-adj-that'),
          O(['We', 'are', 'sure', 'that', 'this', 'design', 'is', 'useful'], '私たちはこのデザインは役に立つと確信しています。', 'sv-adj-that'),
          TF("I'm happy that everyone can use it.", true, null, 'みんなが使えてうれしいです。', 'sv-adj-that'),
          FX(['I', 'am', 'sure', 'that', 'he', 'are', 'right'], 5, 'is', '彼は正しいと確信しています。', 'sv-adj-that'),
          RD("Universal design is for everyone. A ramp helps a person in a wheelchair, and it also helps a parent with a baby. Ronald Mace thought that good design should work for all people. I'm sure that his idea made the world better.", 'What did Ronald Mace think?', ['Good design should work for all people.', 'Only some people need design.', 'Ramps are not useful.'], 0, 'sv-adj-that'),
          R('riko', 'Are you sure that this sign is clear?', ["Yes, I'm sure that it is clear.", 'Yes, I sure that.', 'No, I am clear.'], 0, 'sv-adj-that', { 1: 'sv-adj-that', 2: 'sv-adj-that' }, 'この標識がわかりやすいと確信してる？'),
          L("I'm glad that you understand.", ['あなたが理解してくれてうれしいです。', 'あなたは理解したと言いました。', '私は理解してうれしいです。', 'あなたは理解できません。'], 0, 'sv-adj-that'),
        ],
        w: wordQs(['universal design', 'barrier', 'disability', 'wheelchair', 'ramp', 'handrail', 'sidewalk', 'crosswalk', 'braille', 'sign language', 'symbol', 'pictogram', 'information', 'helpful', 'convenient', 'inconvenient', 'comfortable', 'simple', 'clear', 'generation']),
      },
      nodes: [
        { id: 'g2u5-t', type: 'talk', title: '誰も使えない街', script: 'g2u5intro' },
        { id: 'g2u5-b1', type: 'battle', title: 'Part 1：how to ～', pool: ['g2u5.p1', 'g2u5.w'], n: 7, enemy: MOB.rank, hp: 172 },
        { id: 'g2u5-b2', type: 'battle', title: 'Part 2：tell me how to ～', pool: ['g2u5.p2', 'g2u5.w'], n: 7, enemy: MOB.rule, hp: 176 },
        { id: 'g2u5-b3', type: 'battle', title: 'Read & Think：I\'m sure that ～', pool: ['g2u5.p3', 'g2u5.w'], n: 7, enemy: MOB.hush, hp: 180 },
        { id: 'g2u5-pr', type: 'prep', title: '準備クエスト', boss: 'g2u5-x', pool: ['g2u5.p1', 'g2u5.p2', 'g2u5.p3'], n: 10 },
        { id: 'g2u5-x', type: 'boss', title: '中ボス：閉鎖体 バリア', pool: ['g2u5.p1', 'g2u5.p2', 'g2u5.p3'], weak: ['how-to', 'wh-to', 'sv-adj-that'], hp: 450, atk: 25, script: 'g2u5boss',
          enemy: { name: '閉鎖体 バリア', shape: 'monolith', c1: '#10161c', c2: '#7fe8ff', glyph: 'HOW TO', horns: true, size: 1.2, seed: 56 } },
      ],
    },
    // ======================= Unit 6 =======================
    {
      id: 'g2u6', no: 6, title: 'How can we make a good presentation?', ja: 'よい発表のしかた', bg: 'school', grammar: '比較表現（-er / -est / more / most / better / best / as ～ as）', ally: 'anna',
      q: {
        p1: [
          C('This bag is ___ than that one.', ['bigger', 'biggest', 'more big', 'big'], 0, 'このかばんはあれより大きいです。', 'comp-er', { 1: 'sup-est', 2: 'comp-more', 3: 'comp-er' }),
          C('My brother is ___ than me.', ['taller', 'tallest', 'more tall', 'tall'], 0, '兄は私より背が高いです。', 'comp-er', { 1: 'sup-est', 2: 'comp-more', 3: 'comp-er' }),
          C('Mt. Fuji is the ___ mountain in Japan.', ['highest', 'higher', 'most high', 'high'], 0, '富士山は日本でいちばん高い山です。', 'sup-est', { 1: 'comp-er', 2: 'comp-more', 3: 'sup-est' }),
          C('She is the ___ girl in our class.', ['fastest', 'faster', 'most fast', 'fast'], 0, '彼女はクラスでいちばん足の速い女の子です。', 'sup-est', { 1: 'comp-er', 2: 'comp-more', 3: 'sup-est' }),
          C('This question is ___ than that one.', ['easier', 'easyer', 'more easy', 'easiest'], 0, 'この問題はあの問題より簡単です。', 'comp-er', { 1: 'comp-er', 2: 'comp-more', 3: 'sup-est' }),
          O(['Curling', 'is', 'slower', 'than', 'soccer'], 'カーリングはサッカーよりゆっくりです。', 'comp-er'),
          O(['This', 'is', 'the', 'biggest', 'city', 'in', 'Japan'], 'ここは日本でいちばん大きい都市です。', 'sup-est'),
          FX(['He', 'is', 'taller', 'then', 'me'], 3, 'than', '彼は私より背が高いです。', 'than'),
          TF('Tokyo is bigger than Osaka.', true, null, '東京は大阪より大きいです。', 'comp-er'),
          TF('She is the taller in her class.', false, 'She is the tallest in her class.', '彼女はクラスでいちばん背が高いです。', 'sup-est'),
          L('Winter is colder than autumn.', ['冬は秋より寒いです。', '冬は秋でいちばん寒いです。', '秋は冬より寒いです。', '冬は秋と同じくらい寒いです。'], 0, 'comp-er'),
        ],
        p2: [
          C('This book is ___ interesting than that one.', ['more', 'most', 'much', 'very'], 0, 'この本はあの本よりおもしろいです。', 'comp-more', { 1: 'comp-more', 2: 'comp-more', 3: 'comp-more' }),
          C('This is the ___ beautiful park in town.', ['most', 'more', 'much', 'many'], 0, 'ここは町でいちばん美しい公園です。', 'comp-more', { 1: 'comp-more', 2: 'comp-more', 3: 'comp-more' }),
          C('English is ___ difficult than math for me.', ['more', 'most', 'difficulter', 'the more'], 0, '私には英語のほうが数学より難しいです。', 'comp-more', { 1: 'comp-more', 2: 'comp-more', 3: 'comp-more' }),
          R('anna', 'Which is more useful, a map or a phone?', ['A phone is more useful.', 'A phone is usefuler.', 'A phone is most useful than a map.'], 0, 'comp-more', { 1: 'comp-more', 2: 'comp-more' }, '地図と携帯、どちらが便利？'),
          O(['This', 'game', 'is', 'more', 'exciting', 'than', 'that', 'one'], 'このゲームはあれよりわくわくします。', 'comp-more'),
          O(['She', 'is', 'the', 'most', 'popular', 'singer', 'in', 'Japan'], '彼女は日本でいちばん人気のある歌手です。', 'comp-more'),
          FX(['This', 'is', 'more', 'cheaper', 'than', 'that'], 2, '', 'これはあれより安いです。', 'comp-more'),
          TF('This is the most important point.', true, null, 'これはいちばん大切な点です。', 'comp-more'),
          L('Which is the most popular sport?', ['どのスポーツがいちばん人気ですか。', 'どのスポーツがいちばん難しいですか。', 'どのスポーツが好きですか。', 'そのスポーツはもっと人気です。'], 0, 'comp-more'),
        ],
        p3: [
          C('I can swim ___ than you.', ['better', 'good', 'well', 'best'], 0, '私はあなたより上手に泳げます。', 'irr-comp', { 1: 'irr-comp', 2: 'irr-comp', 3: 'irr-comp' }),
          C('Soccer is the ___ sport for me.', ['best', 'better', 'goodest', 'most good'], 0, '私にとってサッカーはいちばんのスポーツです。', 'irr-comp', { 1: 'irr-comp', 2: 'irr-comp', 3: 'irr-comp' }),
          C('He is as ___ as his father.', ['tall', 'taller', 'tallest', 'more tall'], 0, '彼は父親と同じくらいの背の高さです。', 'as-as', { 1: 'as-as', 2: 'as-as', 3: 'as-as' }),
          C('This bag is not as ___ as that one.', ['big', 'bigger', 'biggest', 'more big'], 0, 'このかばんはあれほど大きくありません。', 'as-as', { 1: 'as-as', 2: 'as-as', 3: 'as-as' }),
          O(['I', 'run', 'as', 'fast', 'as', 'my', 'brother'], '私は兄と同じくらい速く走ります。', 'as-as'),
          O(['Which', 'do', 'you', 'like', 'better', 'tea', 'or', 'coffee'], '紅茶とコーヒー、どちらのほうが好きですか。', 'irr-comp', '?'),
          TF('This is the best way to learn English.', true, null, 'これは英語を学ぶいちばんよい方法です。', 'irr-comp'),
          FX(['I', 'like', 'summer', 'gooder', 'than', 'winter'], 3, 'better', '私は冬より夏のほうが好きです。', 'irr-comp'),
          RD("We asked 30 students, 'Which sport do you like the best?' Soccer was the most popular. Basketball was as popular as baseball. Curling was not as popular as tennis. Our results were clearer than we thought.", 'Which sport was the most popular?', ['Soccer.', 'Basketball.', 'Curling.'], 0, 'sup-est'),
          L('She sings better than I do.', ['彼女は私より歌が上手です。', '私は彼女より歌が上手です。', '彼女は私と同じくらい上手です。', '彼女はいちばん上手です。'], 0, 'irr-comp'),
        ],
        w: wordQs(['presentation', 'audience', 'topic', 'theme', 'point', 'conclude', 'summarize', 'emphasize', 'compare', 'graph', 'chart', 'data', 'summary', 'result', 'purpose', 'fact', 'height', 'length', 'weight', 'distance']),
      },
      nodes: [
        { id: 'g2u6-t', type: 'talk', title: '格付けされる教室', script: 'g2u6intro' },
        { id: 'g2u6-b1', type: 'battle', title: 'Part 1：-er と -est', pool: ['g2u6.p1', 'g2u6.w'], n: 7, enemy: MOB.rank, hp: 184 },
        { id: 'g2u6-b2', type: 'battle', title: 'Part 2：more と most', pool: ['g2u6.p2', 'g2u6.w'], n: 7, enemy: MOB.rule, hp: 188 },
        { id: 'g2u6-b3', type: 'battle', title: 'Read & Think：better / best と as ～ as', pool: ['g2u6.p3', 'g2u6.w'], n: 7, enemy: MOB.gerund, hp: 192 },
        { id: 'g2u6-pr', type: 'prep', title: '準備クエスト', boss: 'g2u6-x', pool: ['g2u6.p1', 'g2u6.p2', 'g2u6.p3'], n: 10 },
        { id: 'g2u6-x', type: 'boss', title: '中ボス：序列体 ヒエラルキー', pool: ['g2u6.p1', 'g2u6.p2', 'g2u6.p3'], weak: ['comp-er', 'sup-est', 'comp-more', 'irr-comp', 'as-as', 'than'], hp: 470, atk: 26, script: 'g2u6boss',
          enemy: { name: '序列体 ヒエラルキー', shape: 'golem', c1: '#14121e', c2: '#d0b0ff', glyph: 'BEST BETTER', horns: true, size: 1.2, seed: 57 } },
      ],
    },
    // ======================= Stage Activity 2・学期末 =======================
    {
      id: 'g2s2', no: 'SA2', title: 'My School and School Life', ja: '学期末：壁', bg: 'mute', grammar: '2年2学期のまとめ（＋2年1学期の振り返り）', ally: 'chen', stage: true,
      q: {},
      nodes: [
        { id: 'g2s2-t', type: 'talk', title: '壁（秩序の城壁）', script: 'g2sa2intro' },
        { id: 'g2s2-g', type: 'gate', title: '壁：My School and School Life', pool: ['g2u4.*', 'g2u5.*', 'g2u6.*'], n: 18, need: { acc: 0.78, sum: 202 } },
        { id: 'g2s2-pr', type: 'prep', title: '決戦準備', boss: 'g2s2-x', pool: ['g2u4.*', 'g2u5.*', 'g2u6.*', 'g2u1.*', 'g2u2.*', 'g2u3.*'], n: 14 },
        { id: 'g2s2-x', type: 'boss', big: true, title: '大ボス：序列卿 スーペリア', pool: ['g2u4.p1', 'g2u4.p2', 'g2u4.p3', 'g2u5.p1', 'g2u5.p2', 'g2u5.p3', 'g2u6.p1', 'g2u6.p2', 'g2u6.p3', 'g2u1.p1', 'g2u1.p2', 'g2u1.p3', 'g2u2.p1', 'g2u2.p2', 'g2u3.p1', 'g2u3.p2'],
          weak: ['have-to', 'must', 'ger-obj', 'ger-subj', 'how-to', 'wh-to', 'sv-adj-that', 'comp-er', 'sup-est', 'comp-more', 'irr-comp', 'as-as'], hp: 880, atk: 28, script: 'g2bigboss2',
          enemy: { name: '序列卿 スーペリア', shape: 'king', c1: '#0e0c18', c2: '#c9a7ff', glyph: 'SUPERIOR', crown: true, horns: true, size: 1.32, seed: 58 } },
        { id: 'g2s2-e', type: 'talk', title: 'エピローグ「兄の手帳」', script: 'g2term2end' },
      ],
    },
  ],
};
