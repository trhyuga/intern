// ============================================================
//  3年2学期「つながる声」 Unit 4〜5 ＋ Stage Activity 2（My Activity Report）＋ 学期末の大ボス
//  単元の題材と文法の順番は、東京書籍の令和7年度用「NEW HORIZON」年間指導計画（略案）3年 に合わせた
//  （Unit 4 How can we help each other in a disaster?／Unit 5 What makes a good leader?）
//  例文・会話はすべてこのゲームのオリジナル
// ============================================================
import { C, R, O, TF, L, FX, F, RD } from './q.js?v=63';
import { wordQs, irregQs } from './wordq.js?v=63';

const MOB = {
  quake: { name: 'クエイク', shape: 'cube', c1: '#1a1618', c2: '#ffb03d', glyph: 'quake', seed: 81 },
  flood: { name: 'フラッド', shape: 'ghost', c1: '#10181e', c2: '#6fe3ff', glyph: 'flood', seed: 82 },
  smoke: { name: 'スモーク', shape: 'blob', c1: '#1c1a1a', c2: '#ff7a5a', glyph: 'smoke', seed: 83 },
  link:  { name: 'リンク', shape: 'bat', c1: '#161420', c2: '#c9a7ff', glyph: 'who', seed: 84 },
};

export const T = {
  id: 'g3t2', grade: 3, term: 2, title: '3年2学期', sub: 'つながる声', color: '#ff9aa0', song: 'town',
  songs: { map: 'g3t2_map', talk: 'g3t2_talk', prep: 'g3t2_prep', battle: 'g3t2_battle', gate: 'g3t2_battle', boss: 'g3t2_boss', bigboss: 'g3t2_big' },
  review: 0.3,
  units: [
    // ======================= Unit 4 =======================
    {
      id: 'g3u4', no: 4, title: 'How can we help each other in a disaster?', ja: '災害のとき、どう助け合う？', bg: 'home', grammar: '間接疑問文 / SVOO（what 節）/ 分詞の後置修飾', ally: 'anna',
      q: {
        p1: [
          C("I don't know ___ he lives.", ['where', 'where does', 'where did', 'does where'], 0, '私は彼がどこに住んでいるか知りません。', 'indirect-q', { 1: 'indirect-q', 2: 'indirect-q', 3: 'indirect-q' }),
          C('Do you know what time ___?', ['it is', 'is it', 'does it', 'it does'], 0, '今何時か知っていますか。', 'indirect-q', { 1: 'indirect-q', 2: 'indirect-q', 3: 'indirect-q' }),
          C('Can you tell me ___ the station is?', ['where', 'where is', 'where does', 'is where'], 0, '駅がどこか教えてくれますか。', 'indirect-q', { 1: 'indirect-q', 2: 'indirect-q', 3: 'indirect-q' }),
          C('I wonder why ___ was late.', ['she', 'was she', 'did she', 'she did'], 0, '彼女はなぜ遅れたのだろう。', 'indirect-q', { 1: 'indirect-q', 2: 'indirect-q', 3: 'indirect-q' }),
          O(['Do', 'you', 'know', 'where', 'the', 'shelter', 'is'], '避難所がどこにあるか知っていますか。', 'indirect-q', '?'),
          O(['I', 'want', 'to', 'know', 'what', 'they', 'need'], '私は彼らが何を必要としているか知りたいです。', 'indirect-q'),
          FX(['I', "don't", 'know', 'where', 'does', 'he', 'lives'], 4, '', '私は彼がどこに住んでいるのか知りません。', 'indirect-q'),
          TF('Please tell me how you got here.', true, null, 'どうやってここに来たか教えてください。', 'indirect-q'),
          TF('I know what is your name.', false, 'I know what your name is.', '私はあなたの名前が何か知っています。', 'indirect-q'),
          L('I want to know when the train will arrive.', ['電車がいつ着くか知りたいです。', '電車が着きました。', '電車はいつ出ましたか。', '電車に乗りたいです。'], 0, 'indirect-q'),
        ],
        p2: [
          C('Tell me ___ you need.', ['what', 'that', 'which of', 'who'], 0, 'あなたが何を必要としているか教えて。', 'svoo-wh', { 1: 'svoo-wh', 2: 'svoo-wh', 3: 'svoo-wh' }),
          C('She showed ___ where she lives.', ['me', 'I', 'my', 'mine'], 0, '彼女は私に自分の住んでいる場所を教えてくれました。', 'svoo-wh', { 1: 'obj-pron', 2: 'obj-pron', 3: 'obj-pron' }),
          O(['Please', 'tell', 'me', 'what', 'happened', 'yesterday'], '昨日何があったか教えてください。', 'svoo-wh'),
          O(['He', 'asked', 'me', 'what', 'I', 'needed'], '彼は私に何が必要かたずねました。', 'svoo-wh'),
          R('anna', 'Could you tell me what you saw?', ['I saw a big wave.', 'I saw what.', 'You told me what.'], 0, 'svoo-wh', { 1: 'svoo-wh', 2: 'svoo-wh' }, '何を見たか教えてもらえる？'),
          FX(['She', 'told', 'me', 'what', 'did', 'she', 'needs'], 4, '', '彼女は私に何が必要か教えてくれました。', 'svoo-wh'),
          TF('Show me what you have in your bag.', true, null, 'かばんの中に何があるか見せて。', 'svoo-wh'),
          L('Tell me why you are worried.', ['なぜ心配なのか教えて。', 'あなたが心配だと教えて。', '私が心配だと伝えます。', 'いつ心配になったの？'], 0, 'svoo-wh'),
          F('Can you tell me ___ the nearest shelter is?', 'where', '一番近い避難所がどこか教えてくれますか。', 'indirect-q'),
        ],
        p3: [
          C('The girl ___ the guitar is my sister.', ['playing', 'played', 'plays', 'to play'], 0, 'ギターをひいている女の子は私の姉です。', 'ing-mod', { 1: 'ing-mod', 2: 'ing-mod', 3: 'ing-mod' }),
          C('This is a picture ___ by my brother.', ['painted', 'painting', 'paints', 'to paint'], 0, 'これは兄が描いた絵です。', 'pp-mod', { 1: 'pp-mod', 2: 'pp-mod', 3: 'pp-mod' }),
          C('Japanese is a language ___ in Japan.', ['spoken', 'speaking', 'speaks', 'spoke'], 0, '日本語は日本で話されている言語です。', 'pp-mod', { 1: 'pp-mod', 2: 'pp-mod', 3: 'pp-mod' }),
          C('The boy ___ over there is Ken.', ['running', 'run', 'ran', 'runs'], 0, 'あそこを走っている男の子はケンです。', 'ing-mod', { 1: 'ing-mod', 2: 'ing-mod', 3: 'ing-mod' }),
          O(['The', 'house', 'built', 'by', 'my', 'grandfather', 'is', 'old'], '祖父が建てた家は古いです。', 'pp-mod'),
          O(['Look', 'at', 'the', 'baby', 'sleeping', 'in', 'the', 'car'], '車の中で眠っている赤ちゃんを見て。', 'ing-mod'),
          FX(['The', 'window', 'breaking', 'by', 'the', 'storm', 'is', 'mine'], 2, 'broken', '嵐で割られた窓は私のです。', 'pp-mod'),
          TF('The man standing there is my uncle.', true, null, 'そこに立っている男性は私のおじです。', 'ing-mod'),
          RD("In 2011, a huge earthquake hit eastern Japan. People living near the coast ran to higher places. Houses destroyed by the waves were everywhere. But the support sent from all over the world gave people hope.", 'What gave people hope?', ['Support sent from all over the world.', 'The waves.', 'Destroyed houses.'], 0, 'pp-mod'),
          L('Who is the girl talking to Eddy?', ['エディと話している女の子はだれですか。', '女の子は話すのをやめました。', 'エディは女の子と話したいです。', 'その女の子は話されました。'], 0, 'ing-mod'),
        ],
        w: wordQs(['disaster', 'earthquake', 'storm', 'typhoon', 'flood', 'emergency', 'shelter', 'safety', 'danger', 'warn', 'rescue', 'cooperate', 'support', 'volunteer', 'public', 'private', 'traffic', 'signal', 'information', 'permission']),
      },
      nodes: [
        { id: 'g3u4-t', type: 'talk', title: '止まった避難所', script: 'g3u4intro' },
        { id: 'g3u4-b1', type: 'battle', title: 'Part 1：間接疑問文', pool: ['g3u4.p1', 'g3u4.w'], n: 7, enemy: MOB.quake, hp: 300 },
        { id: 'g3u4-b2', type: 'battle', title: 'Part 2：tell me what ～', pool: ['g3u4.p2', 'g3u4.w'], n: 7, enemy: MOB.flood, hp: 306 },
        { id: 'g3u4-b3', type: 'battle', title: 'Read & Think：分詞の後置修飾', pool: ['g3u4.p3', 'g3u4.w'], n: 7, enemy: MOB.smoke, hp: 312 },
        { id: 'g3u4-pr', type: 'prep', title: '準備クエスト', boss: 'g3u4-x', pool: ['g3u4.p1', 'g3u4.p2', 'g3u4.p3'], n: 10 },
        { id: 'g3u4-x', type: 'boss', title: '中ボス：混乱体 パニック', pool: ['g3u4.p1', 'g3u4.p2', 'g3u4.p3'], weak: ['indirect-q', 'svoo-wh', 'pp-mod', 'ing-mod'], hp: 680, atk: 35, script: 'g3u4boss',
          enemy: { name: '混乱体 パニック', shape: 'echo', c1: '#14101a', c2: '#ffb03d', glyph: 'WHERE? WHAT?', horns: true, size: 1.22, seed: 85 } },
      ],
    },
    // ======================= Unit 5 =======================
    {
      id: 'g3u5', no: 5, title: 'What makes a good leader?', ja: '良いリーダーとは？', bg: 'school', grammar: '接触節 / 関係代名詞 who / that / which', ally: 'jun',
      q: {
        p1: [
          C('This is the book ___ I read yesterday.', ['that', 'what', 'who', 'where'], 0, 'これは私が昨日読んだ本です。', 'rel-contact', { 1: 'rel-contact', 2: 'rel-contact', 3: 'rel-contact' }),
          C('The man ___ yesterday is a doctor.', ['I met', 'met I', 'I did meet', 'I meeting'], 0, '私が昨日会った男性は医者です。', 'rel-contact', { 1: 'rel-contact', 2: 'rel-contact', 3: 'rel-contact' }),
          O(['This', 'is', 'the', 'song', 'I', 'like', 'the', 'best'], 'これは私がいちばん好きな曲です。', 'rel-contact'),
          O(['The', 'movie', 'we', 'saw', 'was', 'great'], '私たちが見た映画はすばらしかった。', 'rel-contact'),
          FX(['The', 'bag', 'I', 'bought', 'it', 'is', 'red'], 4, '', '私が買ったかばんは赤いです。', 'rel-contact'),
          TF('The girl you met is my cousin.', true, null, 'あなたが会った女の子は私のいとこです。', 'rel-contact'),
          R('jun', 'Which book do you recommend?', ['The one I just read.', 'The one I just read it.', 'The one just read I.'], 0, 'rel-contact', { 1: 'rel-contact', 2: 'rel-contact' }, 'どの本がおすすめだ？'),
          L('This is the picture I took in Hawaii.', ['これは私がハワイで撮った写真です。', 'これはハワイの写真を撮りました。', '私はこの写真が好きです。', 'ハワイで写真を撮りたい。'], 0, 'rel-contact'),
        ],
        p2: [
          C('I know a girl ___ can speak four languages.', ['who', 'which', 'what', 'where'], 0, '私は4か国語を話せる女の子を知っています。', 'rel-who', { 1: 'rel-who', 2: 'rel-who', 3: 'rel-who' }),
          C('The man ___ is standing there is my uncle.', ['who', 'which', 'whose', 'what'], 0, 'そこに立っている男性は私のおじです。', 'rel-who', { 1: 'rel-who', 2: 'rel-who', 3: 'rel-who' }),
          C('Gandhi was a leader ___ believed in peace.', ['who', 'which', 'whom he', 'what'], 0, 'ガンディーは平和を信じた指導者でした。', 'rel-who', { 1: 'rel-who', 2: 'rel-who', 3: 'rel-who' }),
          O(['I', 'have', 'a', 'friend', 'who', 'lives', 'in', 'Hawaii'], '私にはハワイに住んでいる友だちがいます。', 'rel-who'),
          O(['She', 'is', 'a', 'teacher', 'who', 'is', 'loved', 'by', 'everyone'], '彼女はみんなに愛されている先生です。', 'rel-who'),
          FX(['The', 'boy', 'who', 'play', 'the', 'drums', 'is', 'Ken'], 3, 'plays', 'ドラムをたたいている男の子はケンです。', 'rel-who'),
          TF('I know someone who likes Japanese food.', true, null, '私は日本食が好きな人を知っています。', 'rel-who'),
          R('jun', 'What kind of leader do you respect?', ['A leader who listens to others.', 'A leader which listens to others.', 'A leader what listens.'], 0, 'rel-who', { 1: 'rel-who', 2: 'rel-who' }, 'どんなリーダーを尊敬する？'),
          L('She is a girl who can run very fast.', ['彼女はとても速く走れる女の子です。', '彼女は速く走る女の子を知っています。', '彼女は走るのが好きです。', 'とても速い女の子は彼女です。'], 0, 'rel-who'),
        ],
        p3: [
          C('The book ___ I bought yesterday is interesting.', ['that', 'who', 'what', 'where'], 0, '私が昨日買った本はおもしろいです。', 'rel-that', { 1: 'rel-that', 2: 'rel-that', 3: 'rel-that' }),
          C('This is a car ___ runs very fast.', ['which', 'who', 'what', 'whose'], 0, 'これはとても速く走る車です。', 'rel-that', { 1: 'rel-that', 2: 'rel-that', 3: 'rel-that' }),
          C('She has a bag ___ was made in Italy.', ['that', 'who', 'what', 'where'], 0, '彼女はイタリアで作られたバッグを持っています。', 'rel-that', { 1: 'rel-that', 2: 'rel-that', 3: 'rel-that' }),
          O(['This', 'is', 'the', 'house', 'that', 'my', 'father', 'built'], 'これは父が建てた家です。', 'rel-that'),
          O(['I', 'read', 'a', 'story', 'which', 'made', 'me', 'cry'], '私は私を泣かせた物語を読みました。', 'rel-that'),
          FX(['The', 'bag', 'that', 'is', 'on', 'the', 'table', 'are', 'mine'], 7, 'is', 'テーブルの上にあるかばんは私のものです。', 'rel-that'),
          TF('This is the best movie that I have ever seen.', true, null, 'これは私が今まで見た中でいちばんいい映画です。', 'rel-that'),
          RD("Mahatma Gandhi was a leader who believed in peace. He taught people that they could change the world without violence. The peaceful marches that he led inspired millions. A good leader is a person who listens, and who acts.", 'What kind of person is a good leader?', ['A person who listens and acts.', 'A person who is rich.', 'A person who talks the most.'], 0, 'rel-who'),
          L('The song that I like is on the radio.', ['私の好きな曲がラジオで流れています。', 'ラジオで好きな曲を聞きました。', '私はその曲を作りました。', '私は曲が好きではありません。'], 0, 'rel-that'),
        ],
        w: wordQs(['leader', 'peace', 'hero', 'history', 'inspire', 'respect', 'cooperate', 'persuade', 'encourage', 'agree', 'disagree', 'discuss', 'opinion', 'idea', 'reason', 'law', 'rule', 'public', 'private', 'society']),
      },
      nodes: [
        { id: 'g3u5-t', type: 'talk', title: '誰もついていかないリーダー', script: 'g3u5intro' },
        { id: 'g3u5-b1', type: 'battle', title: 'Part 1：名詞 ＋ 主語 ＋ 動詞', pool: ['g3u5.p1', 'g3u5.w'], n: 7, enemy: MOB.link, hp: 318 },
        { id: 'g3u5-b2', type: 'battle', title: 'Part 2：関係代名詞 who', pool: ['g3u5.p2', 'g3u5.w'], n: 7, enemy: MOB.smoke, hp: 324 },
        { id: 'g3u5-b3', type: 'battle', title: 'Read & Think：that / which', pool: ['g3u5.p3', 'g3u5.w'], n: 7, enemy: MOB.quake, hp: 330 },
        { id: 'g3u5-pr', type: 'prep', title: '準備クエスト', boss: 'g3u5-x', pool: ['g3u5.p1', 'g3u5.p2', 'g3u5.p3'], n: 10 },
        { id: 'g3u5-x', type: 'boss', title: '中ボス：断線体 ブレイクライン', pool: ['g3u5.p1', 'g3u5.p2', 'g3u5.p3'], weak: ['rel-contact', 'rel-who', 'rel-that'], hp: 720, atk: 37, script: 'g3u5boss',
          enemy: { name: '断線体 ブレイクライン', shape: 'knight', c1: '#12121c', c2: '#c9a7ff', glyph: 'WHO WHICH THAT', horns: true, size: 1.22, seed: 86 } },
      ],
    },
    // ======================= Stage Activity 2・学期末 =======================
    {
      id: 'g3s2', no: 'SA2', title: 'My Activity Report', ja: '学期末：壁', bg: 'mute', grammar: '3年2学期のまとめ（＋3年1学期の振り返り）', ally: 'chen', stage: true,
      q: {},
      nodes: [
        { id: 'g3s2-t', type: 'talk', title: '壁（声の城壁）', script: 'g3sa2intro' },
        { id: 'g3s2-g', type: 'gate', title: '壁：My Activity Report', pool: ['g3u4.*', 'g3u5.*'], n: 18, need: { acc: 0.8, sum: 300 } },
        { id: 'g3s2-pr', type: 'prep', title: '決戦準備', boss: 'g3s2-x', pool: ['g3u4.*', 'g3u5.*', 'g3u1.*', 'g3u2.*', 'g3u3.*'], n: 16 },
        { id: 'g3s2-x', type: 'boss', big: true, title: '大ボス：関係卿 リレイティヴ', pool: ['g3u4.p1', 'g3u4.p2', 'g3u4.p3', 'g3u5.p1', 'g3u5.p2', 'g3u5.p3', 'g3u1.p1', 'g3u1.p2', 'g3u2.p1', 'g3u2.p2', 'g3u2.p3', 'g3u3.p1', 'g3u3.p2', 'g3u3.p3'],
          weak: ['indirect-q', 'svoo-wh', 'pp-mod', 'ing-mod', 'rel-contact', 'rel-who', 'rel-that', 'pf-exp', 'pf-cont', 'pf-prog'], hp: 1500, atk: 38, script: 'g3bigboss2',
          enemy: { name: '関係卿 リレイティヴ', shape: 'king', c1: '#0c0c18', c2: '#c9a7ff', glyph: 'WHO WHICH THAT', crown: true, horns: true, size: 1.36, seed: 87 } },
        { id: 'g3s2-e', type: 'talk', title: 'エピローグ「つながる声」', script: 'g3term2end' },
      ],
    },
  ],
};
