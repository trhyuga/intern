// ============================================================
//  1年3学期「凍てつく記憶」 Unit 9〜10 ＋ Stage Activity 3 ＋ 1年の大ボス（一段強め）
//  単元の題材と文法の順番は、東京書籍の令和7年度用「NEW HORIZON」年間指導計画（略案）1年 に合わせた
//  例文・会話はすべてこのゲームのオリジナル。不規則動詞の問題は提供資料の一覧から作る
// ============================================================
import { C, R, O, TF, L, FX, F, RD } from './q.js?v=29';
import { wordQs, irregQs } from './wordq.js?v=29';

const MOB = {
  frost:  { name: 'フロスト・エコー', shape: 'blob', c1: '#1a2430', c2: '#bfe8ff', glyph: 'past', seed: 31 },
  wraith: { name: 'メモリー・レイス', shape: 'ghost', c1: '#1a1a2a', c2: '#d0c0ff', glyph: 'memory', seed: 32 },
  crow:   { name: 'アッシュ・クロウ', shape: 'bat', c1: '#1c1c1c', c2: '#ff6a4a', glyph: 'yesterday', seed: 33 },
  slab:   { name: 'アーカイヴ・スラブ', shape: 'cube', c1: '#1a1f2a', c2: '#ffe08a', glyph: 'record', seed: 34 },
};

export const T = {
  id: 'g1t3', grade: 1, term: 3, title: '1年3学期', sub: '凍てつく記憶', color: '#9fd8ff', song: 'winter',
  songs: { map: 'g1t3_map', talk: 'g1t3_talk', prep: 'g1t3_prep', battle: 'g1t3_battle', gate: 'g1t3_battle', boss: 'g1t3_boss', bigboss: 'g1t3_big' },
  review: 0.2,
  units: [
    // ======================= Unit 9 =======================
    {
      id: 'g1u9', no: 9, title: 'Winter Vacation', ja: '冬休み', bg: 'winter', grammar: '一般動詞の過去形（肯定・疑問・否定）', ally: 'chen',
      q: {
        p1: [
          C('I ___ Kyoto last winter.', ['visited', 'visit', 'visits', 'visiting'], 0, '私はこの前の冬、京都を訪れました。', 'past-reg', { 1: 'past-reg', 2: 'past-reg', 3: 'past-reg' }),
          C('Ms. Chen ___ to Canada during the winter vacation.', ['went', 'goed', 'goes', 'go'], 0, 'チェン先生は冬休みにカナダへ行きました。', 'past-irr', { 1: 'past-irr', 2: 'past-reg', 3: 'past-reg' }),
          C("We ___ soba on New Year's Eve.", ['ate', 'eated', 'eat', 'eats'], 0, '私たちは大みそかにそばを食べました。', 'past-irr', { 1: 'past-irr', 2: 'past-reg', 3: 'past-reg' }),
          C('He ___ a lot of snow yesterday.', ['saw', 'seed', 'sees', 'see'], 0, '彼は昨日たくさんの雪を見ました。', 'past-irr', { 1: 'past-irr', 2: 'past-reg', 3: 'past-reg' }),
          O(['I', 'played', 'the', 'piano', 'yesterday'], '私は昨日ピアノをひきました。', 'past-reg'),
          FX(['Eddy', 'make', 'a', 'snowman', 'last', 'week'], 1, 'made', 'エディは先週雪だるまを作りました。', 'past-irr'),
          TF('I studied English last night.', true, null, '私は昨夜英語を勉強しました。', 'past-reg'),
          TF('She goed to the park yesterday.', false, 'She went to the park yesterday.', '彼女は昨日公園に行きました。', 'past-irr'),
          L('I enjoyed the winter vacation.', ['私は冬休みを楽しみました。', '私は冬休みを楽しみます。', '私は冬休みが好きです。', '私は冬休みを楽しみにしています。'], 0, 'past-reg'),
          F('Jun ___ a new manga yesterday. (buy)', 'bought', '純は昨日新しいマンガを買いました。', 'past-irr'),
        ],
        p2: [
          C('___ you go skiing?', ['Did', 'Do', 'Were', 'Are'], 0, 'あなたはスキーに行きましたか。', 'past-q', { 1: 'past-q', 2: 'past-q', 3: 'past-q' }),
          R('chen', 'Did you enjoy your winter vacation?', ['Yes, I did.', 'Yes, I do.', 'Yes, I enjoyed.'], 0, 'past-q', { 1: 'past-q', 2: 'past-q' }, '冬休みは楽しめた？'),
          C('Did he ___ his grandmother?', ['visit', 'visited', 'visits', 'visiting'], 0, '彼はおばあさんを訪ねましたか。', 'past-q', { 1: 'past-q', 2: 'past-q', 3: 'past-q' }),
          C("What did you ___ on New Year's Day?", ['do', 'did', 'does', 'doing'], 0, 'あなたは元日に何をしましたか。', 'past-q', { 1: 'past-q', 2: 'past-q', 3: 'past-q' }),
          O(['Did', 'you', 'watch', 'the', 'game'], 'あなたはその試合を見ましたか。', 'past-q', '?'),
          R('riko', 'Where did you go?', ['I went to Hokkaido.', 'I go to Hokkaido.', 'Yes, I did.'], 0, 'past-irr', { 1: 'past-irr', 2: 'past-q' }, 'どこに行ったの？'),
          FX(['Did', 'she', 'called', 'you'], 2, 'call', '彼女はあなたに電話しましたか。', 'past-q', '?'),
          TF('Did you see the sunrise? — Yes, I did.', true, null, '日の出を見ましたか。―はい。', 'past-q'),
          L('Did you sleep well?', ['よく眠れましたか。', 'よく眠りますか。', '今、眠っていますか。', 'よく眠れそうですか。'], 0, 'past-q'),
        ],
        p3: [
          C("I ___ go out on New Year's Day.", ["didn't", "don't", "wasn't", 'not'], 0, '私は元日に出かけませんでした。', 'past-neg', { 1: 'past-neg', 2: 'past-neg', 3: 'past-neg' }),
          C("He didn't ___ his homework.", ['finish', 'finished', 'finishes', 'finishing'], 0, '彼は宿題を終えませんでした。', 'past-neg', { 1: 'past-neg', 2: 'past-neg', 3: 'past-neg' }),
          O(['We', 'did', 'not', 'have', 'school', 'yesterday'], '私たちは昨日学校がありませんでした。', 'past-neg'),
          FX(['I', "didn't", 'went', 'to', 'the', 'party'], 2, 'go', '私はそのパーティーに行きませんでした。', 'past-neg'),
          TF("She didn't come yesterday.", true, null, '彼女は昨日来ませんでした。', 'past-neg'),
          TF("Eddy didn't ate natto.", false, "Eddy didn't eat natto.", 'エディは納豆を食べませんでした。', 'past-neg'),
          RD("On New Year's Eve, my family stayed home. We ate soba and watched TV. I didn't sleep until midnight. In the morning, we went to a shrine.", 'Where did they go in the morning?', ['To a shrine.', 'To a park.', 'To a TV station.'], 0, 'read'),
          R('chen', 'What did you do yesterday?', ['I read a book.', 'I reading a book.', 'Yes, I did.'], 0, 'past-q', { 1: 'past-q', 2: 'past-q' }, '昨日は何をした？'),
          L("I didn't watch TV last night.", ['昨夜はテレビを見ませんでした。', '昨夜はテレビを見ました。', '今夜はテレビを見ません。', '昨夜はテレビを見ていました。'], 0, 'past-neg'),
        ],
        irr: irregQs(['go', 'come', 'see', 'eat', 'have', 'make', 'take', 'get', 'give', 'buy', 'write', 'speak', 'know', 'think', 'say', 'find', 'meet', 'run', 'swim', 'sing']),
        w: wordQs(['winter', 'vacation', 'holiday', 'snow', 'cold', 'yesterday', 'last', 'ago', 'stay', 'visit', 'return', 'arrive', 'enjoy', 'climb', 'shrine', 'temple', 'family', 'grandmother', 'diary', 'memory']),
      },
      nodes: [
        { id: 'g1u9-t', type: 'talk', title: '語られない冬休み', script: 'u9intro' },
        { id: 'g1u9-b1', type: 'battle', title: 'Part 1：過去形（-ed と不規則）', pool: ['g1u9.p1', 'g1u9.irr', 'g1u9.w'], n: 7, enemy: MOB.frost, hp: 90 },
        { id: 'g1u9-b2', type: 'battle', title: 'Part 2：Did ～?', pool: ['g1u9.p2', 'g1u9.irr', 'g1u9.w'], n: 7, enemy: MOB.wraith, hp: 92 },
        { id: 'g1u9-b3', type: 'battle', title: 'Read & Think：didn\'t', pool: ['g1u9.p3', 'g1u9.irr', 'g1u9.w'], n: 7, enemy: MOB.crow, hp: 94 },
        { id: 'g1u9-pr', type: 'prep', title: '準備クエスト', boss: 'g1u9-x', pool: ['g1u9.p1', 'g1u9.p2', 'g1u9.p3', 'g1u9.irr'], n: 10 },
        { id: 'g1u9-x', type: 'boss', title: '中ボス：忘却体 アムネジア', pool: ['g1u9.p1', 'g1u9.p2', 'g1u9.p3', 'g1u9.irr'], weak: ['past-reg', 'past-irr', 'past-q', 'past-neg'], hp: 290, atk: 17, script: 'u9boss',
          enemy: { name: '忘却体 アムネジア', shape: 'wraith', c1: '#141a24', c2: '#bfe8ff', glyph: 'WENT ATE SAW', horns: true, size: 1.15, seed: 35 } },
      ],
    },
    // ======================= Unit 10 =======================
    {
      id: 'g1u10', no: 10, title: "This Year's Memories", ja: '今年の思い出', bg: 'school', grammar: 'be動詞の過去形 / 過去進行形 / There is [are] ～', ally: 'anna',
      q: {
        p1: [
          C('I ___ nervous at the chorus contest.', ['was', 'were', 'am', 'did'], 0, '私は合唱コンクールで緊張していました。', 'be-past', { 1: 'be-past', 2: 'be-past', 3: 'be-vs-do' }),
          C('We ___ very happy.', ['were', 'was', 'are', 'did'], 0, '私たちはとてもうれしかったです。', 'be-past', { 1: 'be-past', 2: 'be-past', 3: 'be-vs-do' }),
          C('___ the concert exciting?', ['Was', 'Did', 'Were', 'Is'], 0, 'そのコンサートはわくわくしましたか。', 'be-past', { 1: 'be-vs-do', 2: 'be-past', 3: 'be-past' }),
          R('jun', 'Were you tired after the contest?', ['Yes, I was.', 'Yes, I did.', 'Yes, I were.'], 0, 'be-past', { 1: 'be-past', 2: 'be-past' }, 'コンクールのあと、疲れてたか？'),
          O(['It', 'was', 'a', 'wonderful', 'day'], 'すばらしい一日でした。', 'be-past'),
          FX(['They', 'was', 'in', 'the', 'gym'], 1, 'were', '彼らは体育館にいました。', 'be-past'),
          TF("I wasn't sleepy.", true, null, '私は眠くありませんでした。', 'be-past'),
          TF('The song were beautiful.', false, 'The song was beautiful.', 'その歌は美しかった。', 'be-past'),
          L('It was cold yesterday.', ['昨日は寒かったです。', '今日は寒いです。', '昨日は暑かったです。', '明日は寒いでしょう。'], 0, 'be-past'),
        ],
        p2: [
          C('I was ___ TV at nine.', ['watching', 'watched', 'watch', 'watches'], 0, '私は9時にテレビを見ていました。', 'past-prog', { 1: 'past-prog', 2: 'past-prog', 3: 'past-prog' }),
          C('They ___ practicing then.', ['were', 'was', 'are', 'did'], 0, '彼らはそのとき練習していました。', 'past-prog', { 1: 'be-past', 2: 'past-prog', 3: 'past-prog' }),
          R('anna', 'What were you doing at seven?', ['I was eating dinner.', 'I ate dinner.', 'I am eating dinner.'], 0, 'past-prog', { 1: 'past-prog', 2: 'past-prog' }, '7時に何をしていた？'),
          O(['She', 'was', 'singing', 'on', 'the', 'stage'], '彼女はステージで歌っていました。', 'past-prog'),
          C('___ you sleeping when I called?', ['Were', 'Did', 'Was', 'Are'], 0, '私が電話したとき、あなたは寝ていましたか。', 'past-prog', { 1: 'past-prog', 2: 'be-past', 3: 'past-prog' }),
          FX(['We', 'were', 'play', 'soccer', 'then'], 2, 'playing', '私たちはそのときサッカーをしていました。', 'past-prog'),
          TF('He was reading a book at that time.', true, null, '彼はそのとき本を読んでいました。', 'past-prog'),
          L('It was snowing this morning.', ['今朝は雪が降っていました。', '今朝は雨が降っていました。', '今は雪が降っています。', '今朝は晴れていました。'], 0, 'past-prog'),
        ],
        p3: [
          C('There ___ a big tree near the camp.', ['is', 'are', 'am', 'were'], 0, 'キャンプ場の近くに大きな木があります。', 'there-is', { 1: 'there-is', 2: 'there-is', 3: 'there-is' }),
          C('There ___ many stars in the sky.', ['are', 'is', 'am', 'was'], 0, '空にたくさんの星があります。', 'there-is', { 1: 'there-is', 2: 'there-is', 3: 'there-is' }),
          C('___ there a lake near here?', ['Is', 'Are', 'Does', 'Do'], 0, 'この近くに湖はありますか。', 'there-is', { 1: 'there-is', 2: 'there-is', 3: 'there-is' }),
          R('riko', 'Is there a shop near the camp?', ['Yes, there is.', 'Yes, it is.', 'Yes, there are.'], 0, 'there-is', { 1: 'there-is', 2: 'there-is' }, 'キャンプ場の近くに店はある？'),
          O(['There', 'were', 'ten', 'students', 'on', 'the', 'bus'], 'バスには10人の生徒が乗っていました。', 'there-is'),
          FX(['There', 'is', 'three', 'cats', 'here'], 1, 'are', 'ここにねこが3匹います。', 'there-is'),
          TF('There was a fire last night.', true, null, '昨夜、火事がありました。', 'there-is'),
          RD('Last summer, we went camping. There was a beautiful lake. We were swimming all afternoon. At night, there were many stars. It was the best day of the year.', 'What were they doing in the afternoon?', ['They were swimming.', 'They were sleeping.', 'They were watching stars.'], 0, 'past-prog'),
          L('There are two parks in my town.', ['私の町には公園が2つあります。', '私の町には公園が1つあります。', '私の町には公園がありません。', '私の町には公園が3つあります。'], 0, 'there-is'),
          R('chen', "What's wrong?", ['I have a headache.', 'I am headache.', 'Yes, I do.'], 0, 'whats-wrong', { 1: 'whats-wrong', 2: 'whats-wrong' }, 'どうしたの？'),
        ],
        w: wordQs(['chorus contest', 'school trip', 'sports day', 'event', 'song', 'camping', 'lake', 'star', 'night', 'excited', 'nervous', 'proud', 'wonderful', 'year', 'month', 'headache', 'fever', 'medicine', 'friendly', 'brave']),
      },
      nodes: [
        { id: 'g1u10-t', type: 'talk', title: '凍った記録映像', script: 'u10intro' },
        { id: 'g1u10-b1', type: 'battle', title: 'Part 1：was / were', pool: ['g1u10.p1', 'g1u10.w'], n: 7, enemy: MOB.slab, hp: 96 },
        { id: 'g1u10-b2', type: 'battle', title: 'Part 2：過去進行形', pool: ['g1u10.p2', 'g1u10.w'], n: 7, enemy: MOB.wraith, hp: 98 },
        { id: 'g1u10-b3', type: 'battle', title: 'Read & Think：There is [are]', pool: ['g1u10.p3', 'g1u10.w'], n: 7, enemy: MOB.frost, hp: 100 },
        { id: 'g1u10-pr', type: 'prep', title: '準備クエスト', boss: 'g1u10-x', pool: ['g1u10.p1', 'g1u10.p2', 'g1u10.p3'], n: 10 },
        { id: 'g1u10-x', type: 'boss', title: '中ボス：凍結記録 アーカイヴ', pool: ['g1u10.p1', 'g1u10.p2', 'g1u10.p3'], weak: ['be-past', 'past-prog', 'there-is'], hp: 300, atk: 17, script: 'u10boss',
          enemy: { name: '凍結記録 アーカイヴ', shape: 'monolith', c1: '#161c26', c2: '#ffe08a', glyph: 'WAS WERE', size: 1.18, seed: 36 } },
      ],
    },
    // ======================= Stage Activity 3・1年の総決算 =======================
    {
      id: 'g1s3', no: 'SA3', title: 'My Favorite Event This Year', ja: '1年の総決算：最後の壁', bg: 'mute', grammar: '1年のすべて', ally: 'chen', stage: true,
      q: {},
      nodes: [
        { id: 'g1s3-t', type: 'talk', title: '最後の壁', script: 'sa3intro' },
        { id: 'g1s3-g', type: 'gate', title: '壁：My Favorite Event This Year', pool: ['g1u9.*', 'g1u10.*'], n: 16, need: { acc: 0.76, sum: 135 } },
        { id: 'g1s3-pr', type: 'prep', title: '決戦準備', boss: 'g1s3-x', pool: ['g1u1.*', 'g1u2.*', 'g1u3.*', 'g1u4.*', 'g1u5.*', 'g1u6.*', 'g1u7.*', 'g1u8.*', 'g1u9.*', 'g1u10.*'], n: 14 },
        { id: 'g1s3-x', type: 'boss', big: true, title: '1年の大ボス：沈黙の王', pool: ['g1u1.p1', 'g1u1.p2', 'g1u1.p3', 'g1u2.p2', 'g1u3.p1', 'g1u3.p2', 'g1u4.p3', 'g1u5.p1', 'g1u5.p2', 'g1u5.p3', 'g1u6.p1', 'g1u6.p2', 'g1u7.p1', 'g1u7.p2', 'g1u8.p1', 'g1u9.p1', 'g1u9.p2', 'g1u9.p3', 'g1u9.irr', 'g1u10.p1', 'g1u10.p2', 'g1u10.p3'],
          weak: ['be-vs-do', '3sg-s', '3sg-q', 'prog', 'past-irr', 'past-q', 'past-neg', 'be-past', 'past-prog', 'there-is'], hp: 640, atk: 21, script: 'bigboss3',
          enemy: { name: '沈黙の王', shape: 'king', c1: '#0a0810', c2: '#ff2d55', glyph: 'THE GREAT SILENCE', crown: true, horns: true, size: 1.32, seed: 37 } },
        { id: 'g1s3-e', type: 'talk', title: 'エピローグ「一年」', script: 'term3end', ending: 'part1' },
      ],
    },
  ],
};
