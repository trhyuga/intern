// ============================================================
//  1年1学期「はじまりの春」 Unit 0〜4 ＋ Stage Activity 1 ＋ 学期末の大ボス
//  単元の題材と文法の順番は、東京書籍の令和7年度用「NEW HORIZON」年間指導計画（略案）1年 に合わせた
//  例文・会話はすべてこのゲームのオリジナル
// ============================================================
import { C, R, O, TF, L, FX, F } from './q.js?v=29';
import { wordQs } from './wordq.js?v=29';

// ---------- 敵 ----------
const MOB = {
  noise:  { name: 'エコー', shape: 'blob', c1: '#2a2346', c2: '#a98bff', glyph: 'hello', seed: 1 },
  hush:   { name: 'ホロウ', shape: 'ghost', c1: '#1e2742', c2: '#7fd0ff', glyph: 'voice', seed: 2 },
  muteb:  { name: 'サイレント・ウィング', shape: 'bat', c1: '#2a1830', c2: '#ff5fb0', glyph: 'words', seed: 3 },
  cubey:  { name: 'ブランク・モノリス', shape: 'cube', c1: '#1c2a3a', c2: '#5ff0d0', glyph: 'blank', seed: 4 },
};
// ---------- 会話の書き方 ----------
// [話す人, 表情, 英語, 日本語]。英語が '' のときは日本語だけ。'narr' は語り
// { bg }, { cast: [[id, x, expr], ...] }, { q: 問題, ok: [...], ng: [...] }, { song }, { sfx }, { name: 1 }, { enemy: spec }

export const T = {
  id: 'g1t1', grade: 1, term: 1, title: '1年1学期', sub: '沈黙の春', color: '#ff8fb1', song: 'town',
  songs: { map: 'g1t1_map', talk: 'g1t1_talk', prep: 'g1t1_prep', battle: 'g1t1_battle', gate: 'g1t1_battle', boss: 'g1t1_boss', bigboss: 'g1t1_big' },
  review: 0.0,          // 前の学期の復習の割合（最初の学期なので 0）
  units: [
    // ======================= Unit 0 =======================
    {
      id: 'g1u0', no: 0, title: 'Nice to Meet You', ja: 'はじめまして', bg: 'gate', grammar: '小学校の復習・あいさつ', ally: 'eddy',
      q: {
        p1: [
          R('chen', 'Hello! Nice to meet you.', ['Nice to meet you, too.', "I'm fine, thank you.", 'See you.'], 0, 'greet', null, 'こんにちは！はじめまして。'),
          R('eddy', 'How are you?', ["I'm good, thanks.", "I'm Eddy.", 'Nice to meet you.'], 0, 'greet', null, '元気？'),
          R('chen', "What's your name?", ['My name is Yuki.', 'I like Yuki.', 'Yes, I do.'], 0, 'greet', null, 'お名前は？'),
          R('eddy', 'Thank you!', ["You're welcome.", 'Yes, I am.', 'Good morning.'], 0, 'greet', null, 'ありがとう！'),
          R('chen', 'See you tomorrow!', ['See you!', 'Nice to meet you.', 'How are you?'], 0, 'greet', null, 'また明日！'),
          C('Good ___!', ['morning', 'night', 'bye', 'see'], 0, 'おはよう！', 'greet'),
          L('Good morning.', ['おはよう', 'こんばんは', 'さようなら', 'ありがとう'], 0),
          L('See you.', ['またね', 'はじめまして', 'ごめんなさい', 'おめでとう'], 0),
        ],
        p2: [
          C('I ___ dogs.', ['like', 'am', 'is', 'are'], 0, '私は犬が好きです。', 'subj-verb', { 1: 'be-vs-do', 2: 'be-vs-do', 3: 'be-vs-do' }),
          C('I ___ swim.', ['can', 'am', 'is', 'are'], 0, '私は泳げます。', 'can', { 1: 'be-vs-do', 2: 'be-vs-do', 3: 'be-vs-do' }),
          R('eddy', 'Do you like sushi?', ['Yes, I do.', 'Yes, I am.', 'Yes, I like.'], 0, 'do-ans', { 1: 'do-ans', 2: 'do-ans' }, 'すしは好き？'),
          O(['I', 'like', 'music'], '私は音楽が好きです。', 'subj-verb'),
          O(['I', 'can', 'play', 'the', 'piano'], '私はピアノをひくことができます。', 'can'),
          L('I like apples.', ['私はりんごが好きです。', '私はりんごを持っています。', '私はりんごを食べます。', '私はりんごが好きではありません。'], 0),
          TF('I like cats.', true, null, '私はねこが好きです。', 'subj-verb'),
          TF('I am like cats.', false, 'I like cats.', '私はねこが好きです。', 'be-vs-do'),
        ],
        w: wordQs(['hello', 'goodbye', 'thanks', 'sorry', 'friend', 'family', 'dog', 'cat', 'apple', 'banana', 'red', 'blue', 'soccer', 'tennis', 'music', 'spring', 'school', 'teacher', 'morning', 'name']),
      },
      nodes: [
        { id: 'g1u0-t', type: 'talk', title: 'プロローグ「声を喰う霧」', script: 'prologue' },
        { id: 'g1u0-b1', type: 'battle', title: '奪還：あいさつ', pool: ['g1u0.p1', 'g1u0.w'], n: 5, enemy: MOB.noise, hp: 40, tutorial: true },
        { id: 'g1u0-b2', type: 'battle', title: '奪還：I like / I can', pool: ['g1u0.p2', 'g1u0.w'], n: 5, enemy: MOB.hush, hp: 44 },
        { id: 'g1u0-pr', type: 'prep', title: '準備クエスト', boss: 'g1u0-x', pool: ['g1u0.p1', 'g1u0.p2', 'g1u0.w'], n: 6 },
        { id: 'g1u0-x', type: 'boss', title: '中ボス：門の残響 ゲートキーパー', pool: ['g1u0.p1', 'g1u0.p2'], weak: ['greet', 'do-ans', 'be-vs-do'], hp: 130, atk: 9, script: 'u0boss',
          enemy: { name: '門の残響 ゲートキーパー', shape: 'golem', c1: '#231c3e', c2: '#ffcf5a', glyph: 'NICE TO MEET YOU', crown: true, size: 1.1, seed: 5 } },
      ],
    },
    // ======================= Unit 1 =======================
    {
      id: 'g1u1', no: 1, title: 'Hello, Everyone!', ja: 'みなさん、こんにちは！', bg: 'school', grammar: 'I am ～ / I like ～ / Do you ～? / Are you ～?', ally: 'eddy',
      q: {
        p1: [
          C('I ___ Eddy.', ['am', 'is', 'are', 'do'], 0, 'ぼくはエディです。', 'be-am', { 1: 'be-am', 2: 'be-am', 3: 'be-vs-do' }),
          C('I ___ from South Africa.', ['am', 'is', 'like', 'are'], 0, 'ぼくは南アフリカ出身です。', 'be-am', { 1: 'be-am', 2: 'be-vs-do', 3: 'be-am' }),
          C('I ___ daifuku.', ['like', 'am', 'is', 'am like'], 0, 'ぼくは大福が好きです。', 'be-vs-do', { 1: 'be-vs-do', 2: 'be-vs-do', 3: 'be-vs-do' }),
          C('I ___ twelve.', ['am', 'like', 'is', 'have'], 0, '私は12歳です。', 'be-am', { 1: 'be-vs-do', 2: 'be-am', 3: 'be-vs-do' }),
          C("I'm ___ Osaka.", ['from', 'to', 'at', 'on'], 0, '私は大阪出身です。', 'from', { 1: 'from', 2: 'from', 3: 'from' }),
          FX(['I', 'is', 'Jun'], 1, 'am', '私は純です。', 'be-am'),
          O(['I', 'am', 'from', 'Canada'], '私はカナダ出身です。', 'be-am'),
          O(['Call', 'me', 'Eddy'], 'エディと呼んでね。', 'greet'),
          TF("I'm Jun.", true, null, '私は純です。', 'be-am'),
          TF('I like is anime.', false, 'I like anime.', '私はアニメが好きです。', 'be-vs-do'),
          L("I'm hungry.", ['おなかがすいた', 'のどがかわいた', 'ねむい', 'つかれた'], 0),
          F('I ___ a student.', 'am', '私は生徒です。', 'be-am'),
        ],
        p2: [
          C('___ you like rugby?', ['Do', 'Are', 'Is', 'Am'], 0, 'あなたはラグビーが好きですか。', 'do-q', { 1: 'do-q', 2: 'do-q', 3: 'do-q' }),
          R('eddy', 'Do you play basketball?', ["No, I don't.", "No, I'm not.", "No, I can't."], 0, 'do-ans', { 1: 'do-ans', 2: 'do-ans' }, 'バスケットボールをする？'),
          C('I ___ like natto.', ['do not', 'am not', 'not', 'no'], 0, '私は納豆が好きではありません。', 'neg-do', { 1: 'neg-do', 2: 'neg-do', 3: 'neg-do' }),
          C('I ___ eat breakfast.', ["don't", 'am not', 'not', "isn't"], 0, '私は朝食を食べません。', 'neg-do', { 1: 'neg-do', 2: 'neg-do', 3: 'neg-do' }),
          O(['Do', 'you', 'like', 'anime'], 'あなたはアニメが好きですか。', 'do-q', '?'),
          O(['I', 'do', 'not', 'play', 'tennis'], '私はテニスをしません。', 'neg-do'),
          FX(['Are', 'you', 'like', 'music'], 0, 'Do', 'あなたは音楽が好きですか。', 'do-q', '?'),
          TF("I don't like snakes.", true, null, '私はヘビが好きではありません。', 'neg-do'),
          R('jun', 'Do you watch anime?', ['Yes, I do. I love it!', 'Yes, I am.', 'Yes, you do.'], 0, 'do-ans', { 1: 'do-ans', 2: 'do-ans' }, 'アニメ見る？'),
          L('Do you have a pet?', ['あなたはペットを飼っていますか。', 'あなたはペットが好きですか。', 'あなたはペットを見ましたか。', 'あなたはペットですか。'], 0),
          F('___ you play the guitar?', 'do', 'あなたはギターをひきますか。', 'do-q'),
        ],
        p3: [
          C('___ you hungry?', ['Are', 'Do', 'Is', 'Am'], 0, 'あなたはおなかがすいていますか。', 'be-q', { 1: 'be-q', 2: 'be-q', 3: 'be-q' }),
          R('chen', 'Are you from Tokyo?', ['Yes, I am.', 'Yes, I do.', 'Yes, you are.'], 0, 'be-ans', { 1: 'be-ans', 2: 'be-ans' }, '東京出身？'),
          R('eddy', 'Are you in the tea ceremony club?', ["No, I'm not.", "No, I don't.", 'No, I am.'], 0, 'be-ans', { 1: 'be-ans', 2: 'be-ans' }, '茶道部に入ってる？'),
          C('I ___ not sleepy.', ['am', 'do', 'is', 'are'], 0, '私は眠くありません。', 'neg-be', { 1: 'neg-be', 2: 'be-am', 3: 'be-am' }),
          O(['Are', 'you', 'a', 'soccer', 'fan'], 'あなたはサッカーファンですか。', 'be-q', '?'),
          O(['I', 'am', 'not', 'a', 'teacher'], '私は先生ではありません。', 'neg-be'),
          FX(['Do', 'you', 'tired'], 0, 'Are', 'あなたは疲れていますか。', 'be-q', '?'),
          TF('Are you busy?', true, null, 'あなたは忙しいですか。', 'be-q'),
          TF("I'm not like sushi.", false, "I don't like sushi.", '私はすしが好きではありません。', 'be-vs-do'),
          C('Are you Eddy? — Yes, I ___.', ['am', 'do', 'are', 'is'], 0, 'あなたはエディですか。―はい、そうです。', 'be-ans', { 1: 'be-ans', 2: 'be-ans', 3: 'be-ans' }),
          C('Do you like cats? — No, I ___.', ["don't", 'am not', 'not', "isn't"], 0, 'ねこは好き？―いいえ。', 'do-ans', { 1: 'do-ans', 2: 'do-ans', 3: 'do-ans' }),
          L('Are you OK?', ['あなたはだいじょうぶですか。', 'あなたは忙しいですか。', 'あなたは眠いですか。', 'あなたはおなかがすいていますか。'], 0),
        ],
        w: wordQs(['sport', 'baseball', 'basketball', 'swimming', 'judo', 'dance', 'guitar', 'club', 'practice', 'cake', 'fruit', 'hobby', 'anime', 'comic', 'hungry', 'sleepy', 'tired', 'busy', 'happy', 'student']),
      },
      nodes: [
        { id: 'g1u1-t', type: 'talk', title: 'ねじれた自己紹介', script: 'u1intro' },
        { id: 'g1u1-b1', type: 'battle', title: 'Part 1：I am / I like', pool: ['g1u1.p1', 'g1u1.w'], n: 5, enemy: MOB.noise, hp: 48 },
        { id: 'g1u1-b2', type: 'battle', title: 'Part 2：Do you ～?', pool: ['g1u1.p2', 'g1u1.w'], n: 5, enemy: MOB.muteb, hp: 50 },
        { id: 'g1u1-b3', type: 'battle', title: 'Part 3：Are you ～?', pool: ['g1u1.p3', 'g1u1.w'], n: 5, enemy: MOB.hush, hp: 52 },
        { id: 'g1u1-pr', type: 'prep', title: '準備クエスト', boss: 'g1u1-x', pool: ['g1u1.p1', 'g1u1.p2', 'g1u1.p3'], n: 8 },
        { id: 'g1u1-x', type: 'boss', title: '中ボス：混線体 クロスワイヤ', pool: ['g1u1.p1', 'g1u1.p2', 'g1u1.p3'], weak: ['be-vs-do', 'do-q', 'be-q', 'do-ans', 'be-ans'], hp: 180, atk: 11, script: 'u1boss',
          enemy: { name: '混線体 クロスワイヤ', shape: 'serpent', c1: '#2a1236', c2: '#ff3d8a', glyph: 'AM DO ARE', horns: true, size: 1.12, seed: 6 } },
      ],
    },
    // ======================= Unit 2 =======================
    {
      id: 'g1u2', no: 2, title: 'Our New Teacher', ja: '新しい先生', bg: 'school', grammar: 'He [She] is ～ / I can ～ / This [That] is ～', ally: 'chen',
      q: {
        p1: [
          C('Ms. Chen ___ from Canada.', ['is', 'am', 'are', 'does'], 0, 'チェン先生はカナダ出身です。', 'be-is', { 1: 'be-is', 2: 'be-is', 3: 'be-vs-do' }),
          C('This is Ms. Chen. ___ is our English teacher.', ['She', 'He', 'I', 'You'], 0, 'こちらはチェン先生です。彼女は私たちの英語の先生です。', 'he-she', { 1: 'he-she', 2: 'be-is', 3: 'be-is' }),
          C('This is Jun. ___ is my friend.', ['He', 'She', 'I', 'You'], 0, 'こちらは純です。彼は私の友だちです。', 'he-she', { 1: 'he-she', 2: 'be-is', 3: 'be-is' }),
          R('riko', 'Is she a teacher?', ['Yes, she is.', 'Yes, she does.', 'Yes, I am.'], 0, 'is-q', { 1: 'is-q', 2: 'is-q' }, '彼女は先生なの？'),
          C('___ he your brother?', ['Is', 'Are', 'Does', 'Am'], 0, '彼はあなたのお兄さんですか。', 'is-q', { 1: 'is-q', 2: 'is-q', 3: 'is-q' }),
          O(['She', 'is', 'good', 'at', 'cooking'], '彼女は料理が得意です。', 'be-is'),
          TF('He are kind.', false, 'He is kind.', '彼は親切です。', 'be-is'),
          F('Eddy ___ from South Africa.', 'is', 'エディは南アフリカ出身です。', 'be-is'),
          FX(['She', 'am', 'my', 'sister'], 1, 'is', '彼女は私の姉[妹]です。', 'be-is'),
          L('He is my classmate.', ['彼は私の同級生です。', '彼女は私の同級生です。', '彼は私の先生です。', '私は彼の同級生です。'], 0),
        ],
        p2: [
          C('I ___ play the guitar.', ['can', 'am', 'is', 'cans'], 0, '私はギターをひけます。', 'can', { 1: 'can', 2: 'can', 3: 'can' }),
          C('Ms. Chen can ___ Chinese food.', ['cook', 'cooks', 'cooking', 'to cook'], 0, 'チェン先生は中華料理を作れます。', 'can', { 1: 'can', 2: 'can', 3: 'can' }),
          R('chen', 'Can you swim?', ['Yes, I can.', 'Yes, I do.', 'Yes, I am.'], 0, 'can-q', { 1: 'can-q', 2: 'can-q' }, '泳げる？'),
          O(['Can', 'you', 'speak', 'Japanese'], 'あなたは日本語を話せますか。', 'can-q', '?'),
          F("I ___ ski.", ["can't", 'cannot', 'can not'], '私はスキーができません。', 'can', { hint: '「できない」を1語で' }),
          FX(['He', 'can', 'runs', 'fast'], 2, 'run', '彼は速く走れます。', 'can'),
          TF('Can you play the piano?', true, null, 'あなたはピアノをひけますか。', 'can-q'),
          TF('I can sings well.', false, 'I can sing well.', '私は上手に歌えます。', 'can'),
          L("I can't cook.", ['私は料理ができません。', '私は料理ができます。', '私は料理が好きです。', '私は料理をしません。'], 0),
          R('eddy', 'Can you read this kanji?', ["Sorry, I can't.", "Sorry, I don't.", "Sorry, I'm not."], 0, 'can-q', { 1: 'can-q', 2: 'can-q' }, 'この漢字、読める？'),
        ],
        p3: [
          C('___ is my bag. (近くのもの)', ['This', 'That', 'He', 'She'], 0, 'これは私のかばんです。', 'this-that', { 1: 'this-that', 2: 'he-she', 3: 'he-she' }),
          C('___ is a totem pole. (遠くのもの)', ['That', 'This', 'He', 'She'], 0, 'あれはトーテムポールです。', 'this-that', { 1: 'this-that', 2: 'he-she', 3: 'he-she' }),
          R('jun', 'Is this your eraser?', ['Yes, it is. Thanks!', 'Yes, this is. Thanks!', 'Yes, I am. Thanks!'], 0, 'is-this', { 1: 'is-this', 2: 'is-this' }, 'これ、きみの消しゴム？'),
          C("Is that a dog? — No, ___ isn't.", ['it', 'that', 'he', 'this'], 0, 'あれは犬ですか。―いいえ、ちがいます。', 'is-this', { 1: 'is-this', 2: 'is-this', 3: 'is-this' }),
          O(['Is', 'this', 'your', 'pen'], 'これはあなたのペンですか。', 'is-this', '?'),
          O(['That', 'is', 'a', 'famous', 'castle'], 'あれは有名な城です。', 'this-that'),
          TF('This is my friend, Riko.', true, null, 'こちらは私の友だちの理子です。', 'this-that'),
          L("That's a nice cap.", ['あれはすてきな帽子ですね。', 'これはすてきな帽子ですね。', 'あれは私の帽子です。', 'それは新しい帽子です。'], 0),
          FX(['Is', 'this', 'you', 'notebook'], 2, 'your', 'これはあなたのノートですか。', 'poss', '?'),
          C("What's this? — ___ a koala.", ["It's", "This's", "He's", 'That'], 0, 'これは何ですか。―コアラです。', 'is-this', { 1: 'is-this', 2: 'he-she', 3: 'is-this' }),
        ],
        w: wordQs(['country', 'Japan', 'English', 'cook', 'panda', 'koala', 'kangaroo', 'bear', 'wolf', 'castle', 'dictionary', 'bag', 'eraser', 'ruler', 'notebook', 'tall', 'kind', 'friendly', 'cheerful', 'famous']),
      },
      nodes: [
        { id: 'g1u2-t', type: 'talk', title: '教壇の監視者', script: 'u2intro' },
        { id: 'g1u2-b1', type: 'battle', title: 'Part 1：He [She] is ～', pool: ['g1u2.p1', 'g1u2.w'], n: 5, enemy: MOB.cubey, hp: 52 },
        { id: 'g1u2-b2', type: 'battle', title: 'Part 2：I can ～', pool: ['g1u2.p2', 'g1u2.w'], n: 5, enemy: MOB.muteb, hp: 54 },
        { id: 'g1u2-b3', type: 'battle', title: 'Part 3：This [That] is ～', pool: ['g1u2.p3', 'g1u2.w'], n: 5, enemy: MOB.noise, hp: 56 },
        { id: 'g1u2-pr', type: 'prep', title: '準備クエスト', boss: 'g1u2-x', pool: ['g1u2.p1', 'g1u2.p2', 'g1u2.p3'], n: 8 },
        { id: 'g1u2-x', type: 'boss', title: '中ボス：否定騎士 キャンノット', pool: ['g1u2.p1', 'g1u2.p2', 'g1u2.p3'], weak: ['can', 'can-q', 'be-is', 'he-she', 'is-this'], hp: 190, atk: 12, script: 'u2boss',
          enemy: { name: '否定騎士 キャンノット', shape: 'knight', c1: '#1e222e', c2: '#ff4a4a', glyph: "CAN'T", size: 1.12, seed: 7 } },
      ],
    },
    // ======================= Unit 3 =======================
    {
      id: 'g1u3', no: 3, title: 'Our School', ja: 'わたしたちの学校', bg: 'school', grammar: 'What / Who / How / When / Where ＋ 前置詞', ally: 'riko',
      q: {
        p1: [
          C('___ is this? — It\'s a map symbol.', ['What', 'Who', 'Where', 'When'], 0, 'これは何ですか。―地図記号です。', 'wh-what', { 1: 'wh-who', 2: 'wh-where', 3: 'wh-when' }),
          C("___ is that girl? — She's Riko.", ['Who', 'What', 'Where', 'How'], 0, 'あの女の子はだれですか。―理子です。', 'wh-who', { 1: 'wh-what', 2: 'wh-where', 3: 'wh-how' }),
          R('riko', "What's your favorite food?", ['I like ramen.', 'Yes, I like it.', "It's on Monday."], 0, 'wh-what', { 1: 'wh-what', 2: 'wh-when' }, 'いちばん好きな食べ物は？'),
          O(['What', 'do', 'you', 'have', 'in', 'your', 'bag'], 'あなたはかばんの中に何を持っていますか。', 'wh-q-order', '?'),
          R('riko', 'Who is that man?', ["He's our P.E. teacher.", "It's a camera.", "He's in the gym."], 0, 'wh-who', { 1: 'wh-who', 2: 'wh-where' }, 'あの男の人はだれ？'),
          TF("Who is this? — It's a map.", false, "What is this? — It's a map.", 'これは何ですか。―地図です。', 'wh-what'),
          L("What's this?", ['これは何ですか。', 'これはだれですか。', 'これはどこですか。', 'これはいつですか。'], 0),
          F("___ is he? — He's my brother.", 'who', '彼はだれですか。―私の兄です。', 'wh-who'),
        ],
        p2: [
          C('___ do you come to school? — By bike.', ['How', 'When', 'What', 'Who'], 0, 'どうやって学校に来ますか。―自転車で。', 'wh-how', { 1: 'wh-when', 2: 'wh-what', 3: 'wh-who' }),
          C('___ do you practice? — After school.', ['When', 'How', 'Who', 'What'], 0, 'いつ練習しますか。―放課後です。', 'wh-when', { 1: 'wh-how', 2: 'wh-who', 3: 'wh-what' }),
          R('riko', 'When do you have math?', ['On Mondays and Fridays.', 'By bus.', 'In the classroom.'], 0, 'wh-when', { 1: 'wh-how', 2: 'wh-where' }, '数学はいつあるの？'),
          R('eddy', 'How do you go home?', ['I walk.', 'On Sundays.', "It's my bag."], 0, 'wh-how', { 1: 'wh-when', 2: 'wh-what' }, 'どうやって帰るの？'),
          O(['When', 'do', 'you', 'play', 'basketball'], 'あなたはいつバスケットボールをしますか。', 'wh-q-order', '?'),
          O(['How', 'do', 'you', 'say', 'this', 'in', 'English'], 'これを英語で何と言いますか。', 'wh-how', '?'),
          TF('How do you come to school? — By bus.', true, null, 'どうやって学校に来ますか。―バスで。', 'wh-how'),
          TF('When do you go to the library? — By train.', false, 'When do you go to the library? — On Saturdays.', 'いつ図書館に行きますか。―土曜日に。', 'wh-when'),
          L('How do you spell your name?', ['名前はどうつづりますか。', '名前は何ですか。', 'いつ名前を書きますか。', '名前はどこにありますか。'], 0),
          F('___ do you get up? — At six.', ['when', 'what time'], 'あなたはいつ起きますか。―6時です。', 'wh-when'),
        ],
        p3: [
          C("___ is the gym? — It's next to the library.", ['Where', 'When', 'Who', 'How'], 0, '体育館はどこですか。―図書館のとなりです。', 'wh-where', { 1: 'wh-when', 2: 'wh-who', 3: 'wh-how' }),
          C('My cat is ___ the desk. (机の下)', ['under', 'on', 'in', 'by'], 0, '私のねこは机の下にいます。', 'prep', { 1: 'prep', 2: 'prep', 3: 'prep' }),
          C('The ball is ___ the box. (箱の中)', ['in', 'on', 'under', 'by'], 0, 'ボールは箱の中にあります。', 'prep', { 1: 'prep', 2: 'prep', 3: 'prep' }),
          C('Your pen is ___ the desk. (机の上)', ['on', 'in', 'under', 'by'], 0, 'あなたのペンは机の上にあります。', 'prep', { 1: 'prep', 2: 'prep', 3: 'prep' }),
          R('riko', 'Where is the music room?', ["It's on the third floor.", "It's at three.", "It's my room."], 0, 'wh-where', { 1: 'wh-when', 2: 'wh-what' }, '音楽室はどこ？'),
          O(['Where', 'do', 'you', 'live'], 'あなたはどこに住んでいますか。', 'wh-where', '?'),
          TF("Where is my bag? — It's under the chair.", true, null, '私のかばんはどこ？―いすの下だよ。', 'wh-where'),
          L('The library is by the gym.', ['図書館は体育館のそばにあります。', '図書館は体育館の中にあります。', '体育館は図書館のそばにあります。', '図書館は体育館の上にあります。'], 0, 'prep'),
          FX(['Where', 'is', 'you', 'live'], 1, 'do', 'あなたはどこに住んでいますか。', 'wh-q-order', '?'),
          F("Where ___ my eraser? — It's on the desk.", 'is', '私の消しゴムはどこ？―机の上だよ。', 'be-is'),
        ],
        w: wordQs(['classroom', 'gym', 'library', 'playground', 'subject', 'math', 'science', 'art', 'homeroom', 'schedule', 'bike', 'bus', 'train', 'map', 'station', 'hospital', 'temple', 'Monday', 'Friday', 'afternoon']),
      },
      nodes: [
        { id: 'g1u3-t', type: 'talk', title: '消された問い', script: 'u3intro' },
        { id: 'g1u3-b1', type: 'battle', title: 'Part 1：What / Who', pool: ['g1u3.p1', 'g1u3.w'], n: 5, enemy: MOB.cubey, hp: 56 },
        { id: 'g1u3-b2', type: 'battle', title: 'Part 2：How / When', pool: ['g1u3.p2', 'g1u3.w'], n: 5, enemy: MOB.hush, hp: 58 },
        { id: 'g1u3-b3', type: 'battle', title: 'Part 3：Where と場所のことば', pool: ['g1u3.p3', 'g1u3.w'], n: 5, enemy: MOB.muteb, hp: 60 },
        { id: 'g1u3-pr', type: 'prep', title: '準備クエスト', boss: 'g1u3-x', pool: ['g1u3.p1', 'g1u3.p2', 'g1u3.p3'], n: 8 },
        { id: 'g1u3-x', type: 'boss', title: '中ボス：問喰らい クエスチョンイーター', pool: ['g1u3.p1', 'g1u3.p2', 'g1u3.p3'], weak: ['wh-what', 'wh-who', 'wh-how', 'wh-when', 'wh-where', 'prep'], hp: 200, atk: 12, script: 'u3boss',
          enemy: { name: '問喰らい クエスチョンイーター', shape: 'mask', c1: '#132a2a', c2: '#ffe14d', glyph: 'WHAT WHO WHERE', horns: true, size: 1.12, seed: 8 } },
      ],
    },
    // ======================= Unit 4 =======================
    {
      id: 'g1u4', no: 4, title: 'Friends in New Zealand', ja: 'ニュージーランドの友だち', bg: 'nz', grammar: 'How many ～? / What time ～? / What ＋名詞 / 命令文・複数形', ally: 'anna',
      q: {
        p1: [
          C('How many ___ do you have?', ['pens', 'pen', 'a pen', 'penes'], 0, 'あなたはペンを何本持っていますか。', 'how-many', { 1: 'how-many', 2: 'how-many', 3: 'plural' }),
          R('anna', 'How many dogs do you have?', ['I have two dogs.', 'I have two dog.', "I'm two."], 0, 'how-many', { 1: 'plural', 2: 'how-many' }, '犬を何匹飼ってる？'),
          C('I have three ___.', ['boxes', 'boxs', 'box', 'a box'], 0, '私は箱を3つ持っています。', 'plural', { 1: 'plural', 2: 'plural', 3: 'plural' }),
          F('I want two ___. (dish)', 'dishes', '皿が2枚ほしいです。', 'plural'),
          C('I eat ___ apple every morning.', ['an', 'a', 'two', 'many'], 0, '私は毎朝りんごを1個食べます。', 'a-an', { 1: 'a-an', 2: 'plural', 3: 'plural' }),
          O(['How', 'many', 'brothers', 'do', 'you', 'have'], 'あなたには何人の兄弟がいますか。', 'how-many', '?'),
          TF('I have five cat.', false, 'I have five cats.', '私はねこを5匹飼っています。', 'plural'),
          L('I have fifteen pencils.', ['鉛筆を15本持っています。', '鉛筆を50本持っています。', '鉛筆を5本持っています。', '鉛筆を14本持っています。'], 0, 'number'),
          C('twelve', ['12', '20', '2', '11'], 0, null, 'number', null, { mode: 'e2j' }),
        ],
        p2: [
          C("___ time is it? — It's 7:30.", ['What', 'How', 'When', 'Who'], 0, '何時ですか。―7時30分です。', 'what-time', { 1: 'what-time', 2: 'what-time', 3: 'what-time' }),
          R('anna', 'What time is it in New Zealand now?', ["It's ten in the morning.", "It's Monday.", "It's in Wellington."], 0, 'what-time', { 1: 'what-time', 2: 'wh-where' }, 'ニュージーランドは今何時？'),
          C('What ___ do you like? — I like netball.', ['sport', 'time', 'color', 'day'], 0, '何のスポーツが好きですか。―ネットボールです。', 'what-noun', { 1: 'what-time', 2: 'what-noun', 3: 'what-noun' }),
          O(['What', 'time', 'do', 'you', 'get', 'up'], 'あなたは何時に起きますか。', 'what-time', '?'),
          O(['What', 'animal', 'do', 'you', 'like'], 'あなたは何の動物が好きですか。', 'what-noun', '?'),
          TF("What time is it? — It's sunny.", false, "What time is it? — It's eight o'clock.", '何時ですか。―8時です。', 'what-time'),
          L("It's six fifteen.", ['6時15分です。', '6時50分です。', '5時15分です。', '16時です。'], 0, 'number'),
          R('jun', 'What color do you like?', ['I like blue.', 'I like at six.', 'Yes, I like.'], 0, 'what-noun', { 1: 'what-time', 2: 'what-noun' }, '何色が好き？'),
        ],
        p3: [
          C('___ here, please.', ['Come', 'Comes', 'You come', 'Coming'], 0, 'こちらに来てください。', 'imp', { 1: 'imp', 2: 'imp', 3: 'imp' }),
          C('___ careful!', ['Be', 'Are', 'Is', 'Do'], 0, '気をつけて！', 'imp-be', { 1: 'imp-be', 2: 'imp-be', 3: 'imp-be' }),
          C('___ run in the hall.', ["Don't", 'Not', 'No', "Aren't"], 0, '廊下を走ってはいけません。', 'imp-dont', { 1: 'imp-dont', 2: 'imp-dont', 3: 'imp-dont' }),
          O(["Don't", 'touch', 'the', 'animals'], '動物にさわってはいけません。', 'imp-dont'),
          O(['Please', 'open', 'the', 'window'], '窓を開けてください。', 'imp'),
          TF('Be quiet in the library.', true, null, '図書館では静かにしなさい。', 'imp-be'),
          TF("Don't are late.", false, "Don't be late.", '遅れないで。', 'imp-be'),
          L('Look at the kiwi bird!', ['キーウィ（鳥）を見て！', 'キーウィを食べて！', 'キーウィはどこ？', 'キーウィが好き！'], 0),
          R('anna', "Let's take a picture!", ['Sounds good!', 'Yes, I am.', "No, I don't."], 0, 'lets', { 1: 'lets', 2: 'lets' }, '写真をとろう！'),
          F('___ your textbook to page 10.', 'open', '教科書の10ページを開きなさい。', 'imp'),
        ],
        w: wordQs(['pen', 'pencil', 'scissors', 'box', 'sheep', 'horse', 'bird', 'rabbit', 'eleven', 'fifteen', 'twenty', 'thirty', 'hour', 'minute', 'night', 'summer', 'winter', 'mountain', 'lake', 'island']),
      },
      nodes: [
        { id: 'g1u4-t', type: 'talk', title: '南半球からの通信', script: 'u4intro' },
        { id: 'g1u4-b1', type: 'battle', title: 'Part 1：How many ～?', pool: ['g1u4.p1', 'g1u4.w'], n: 5, enemy: MOB.cubey, hp: 60 },
        { id: 'g1u4-b2', type: 'battle', title: 'Part 2：What time ～?', pool: ['g1u4.p2', 'g1u4.w'], n: 5, enemy: MOB.noise, hp: 62 },
        { id: 'g1u4-b3', type: 'battle', title: 'Part 3：命令文', pool: ['g1u4.p3', 'g1u4.w'], n: 5, enemy: MOB.muteb, hp: 64 },
        { id: 'g1u4-pr', type: 'prep', title: '準備クエスト', boss: 'g1u4-x', pool: ['g1u4.p1', 'g1u4.p2', 'g1u4.p3'], n: 8 },
        { id: 'g1u4-x', type: 'boss', title: '中ボス：命令体 ディクテーター', pool: ['g1u4.p1', 'g1u4.p2', 'g1u4.p3'], weak: ['how-many', 'plural', 'what-time', 'what-noun', 'imp', 'imp-be', 'imp-dont'], hp: 215, atk: 13, script: 'u4boss',
          enemy: { name: '命令体 ディクテーター', shape: 'king', c1: '#1a1a2a', c2: '#7affd9', glyph: "DON'T TALK", size: 1.15, seed: 9 } },
      ],
    },
    // ======================= Stage Activity 1・学期末 =======================
    {
      id: 'g1s1', no: 'SA1', title: '"All about Me" Poster', ja: '学期末：壁', bg: 'mute', grammar: '1学期のまとめ', ally: 'chen', stage: true,
      q: {},
      nodes: [
        { id: 'g1s1-t', type: 'talk', title: '壁', script: 'sa1intro' },
        { id: 'g1s1-g', type: 'gate', title: '壁：自己紹介ポスター（All about Me）', pool: ['g1u0.*', 'g1u1.*', 'g1u2.*', 'g1u3.*', 'g1u4.*'], n: 12, need: { acc: 0.7, sum: 82 } },
        { id: 'g1s1-pr', type: 'prep', title: '決戦準備', boss: 'g1s1-x', pool: ['g1u1.*', 'g1u2.*', 'g1u3.*', 'g1u4.*'], n: 10 },
        { id: 'g1s1-x', type: 'boss', big: true, title: '大ボス：沈黙卿 ハッシュ', pool: ['g1u1.p1', 'g1u1.p2', 'g1u1.p3', 'g1u2.p1', 'g1u2.p2', 'g1u2.p3', 'g1u3.p1', 'g1u3.p2', 'g1u3.p3', 'g1u4.p1', 'g1u4.p2', 'g1u4.p3'],
          weak: ['be-vs-do', 'do-q', 'be-q', 'can', 'he-she', 'wh-q-order', 'imp', 'plural'], hp: 380, atk: 15, script: 'bigboss1',
          enemy: { name: '沈黙卿 ハッシュ', shape: 'king', c1: '#160c26', c2: '#ff3d8a', glyph: 'SILENCE', crown: true, horns: true, size: 1.25, seed: 10 } },
        { id: 'g1s1-e', type: 'talk', title: 'エピローグ「夏へ」', script: 'term1end' },
      ],
    },
  ],
};
