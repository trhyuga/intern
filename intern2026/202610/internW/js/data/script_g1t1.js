// ============================================================
//  1年1学期「沈黙の春」の会話
//  英語のセリフは、その時点までに習う範囲＋決まった言い回しにとどめる
//  [話す人, 表情, 英語, 日本語]  {name} はプレイヤーの名前
// ============================================================
import { R } from './q.js?v=2';

export const SCRIPTS = {
  prologue: [
    { bg: 'dawn', song: 'talk', cast: [] },
    ['narr', '', '', '――十年前。ひとつの街から、一夜にして「ことば」が消えた。'],
    ['narr', '', '', '人々はそれを〈大沈黙〉と呼び、そして忘れた。'],
    { bg: 'gate' },
    ['narr', '', '', '四月。夕凪市、ホライズン中学校。入学式の朝。'],
    { sfx: 'roar', flash: '#8a5cff' },
    ['narr', '', '', '桜並木の向こうから、紫の霧が這い出してきた。霧にふれた者は声を失う。自分の名前さえ、言えなくなる。'],
    { cast: [['chen', 0.5, 'angry']] },
    ['chen', 'angry', 'Stay back!', '下がって！'],
    ['chen', 'normal', '', '〈ミュート〉――ことばを喰う沈黙。……あなた、霧の中でまだ声が出ているのね。'],
    { name: 1 },
    ['chen', 'normal', 'Nice to meet you, {name}. I\'m Chen.', 'はじめまして、{name}。私はチェン。'],
    { q: R('chen', 'Nice to meet you, {name}.', ['Nice to meet you, too.', 'See you tomorrow.', "I'm sorry."], 0, 'greet', null, 'はじめまして、{name}。'),
      ok: [['chen', 'smug', 'Good.', '……いい返しね。']],
      ng: [['chen', 'normal', 'Again.', 'もう一度。「はじめまして」には Nice to meet you, too. too は「～も」。']] },
    ['chen', 'normal', '', 'あなたは〈話者（スピーカー）〉。正しく組み上げた英文は、この霧を断つ刃になる。'],
    ['chen', 'think', '', '逆に、こわれた文は沈黙の餌になる。……一語でも間違えれば、喰われると思いなさい。'],
    { cast: [['chen', 0.3, 'normal'], ['eddy', 0.72, 'smug']] },
    ['eddy', 'smug', 'I\'m Edward Trout. Call me Eddy.', '俺はエドワード・トラウト。エディでいい。'],
    ['eddy', 'normal', '', '南アフリカから来た。……で、こいつらは殴れば消えるのか？'],
    ['chen', 'normal', '', '消えない。ことばでしか斬れない。'],
    ['eddy', 'smug', 'OK. I can do it.', '……上等だ。'],
    { enemy: 'noise' },
    ['chen', 'angry', 'Here it comes. {name}, speak!', '来る。{name}、話して！'],
  ],
  u0boss: {
    pre: [
      { bg: 'mute', cast: [['eddy', 0.28, 'angry'], ['chen', 0.72, 'normal']] },
      ['chen', 'normal', '', '霧の核――〈門の残響〉。あいさつと「好き」を奪った本体よ。'],
      ['eddy', 'angry', 'It\'s big.', 'でかいな。'],
      ['chen', 'smug', '', '大きさは関係ない。文が正しければ、必ず届く。'],
    ],
    post: [
      { bg: 'gate', cast: [['eddy', 0.28, 'smug'], ['chen', 0.72, 'normal']] },
      ['narr', '', '', '霧が裂け、入学式のざわめきが戻ってくる。'],
      ['chen', 'smug', 'Good.', '……合格。'],
      ['chen', 'normal', '', 'でも、霧は街じゅうに散った。明日から、あなたには私の訓練を受けてもらう。'],
      ['eddy', 'smug', 'Me too.', '俺もやる。'],
    ],
  },
  u1intro: [
    { bg: 'school', song: 'talk', cast: [['eddy', 0.28, 'normal'], ['jun', 0.72, 'normal']] },
    ['narr', '', '', '翌日、1年1組。自己紹介の時間――なのに、教室の半分が「声」を失っていた。'],
    ['eddy', 'normal', 'I am Eddy. I like daifuku. I like rugby.', 'エディだ。大福とラグビーが好きだ。'],
    ['jun', 'normal', 'I\'m Jun. I like anime.', '……純。アニメが好き。以上。'],
    ['jun', 'think', '', '霧の残り香がする。見ろ、あいつらの文。「I am like」――動詞が二つ入ってる。'],
    ['jun', 'normal', '', 'こわれた文のすき間から、沈黙は入りこむ。……一つの文に、動詞は一つだ。'],
    { q: R('jun', 'Do you like anime?', ['Yes, I do.', 'Yes, I am.', 'Yes, I like.'], 0, 'do-ans', { 1: 'do-ans', 2: 'do-ans' }, 'アニメは好きか？'),
      ok: [['jun', 'smug', 'Not bad.', '……悪くない。Do で聞かれたら do で返す。基本だ。']],
      ng: [['jun', 'normal', '', 'Do で聞かれたら、do で返せ。be動詞で返すと、文がねじれる。']] },
    ['jun', 'angry', '', '校舎の裏に、混線した何かがいる。……行くんだろ？'],
  ],
  u1boss: {
    pre: [
      { bg: 'mute', cast: [['jun', 0.28, 'angry'], ['eddy', 0.72, 'angry']] },
      ['jun', 'angry', '', '〈混線体 クロスワイヤ〉。be動詞と一般動詞を混ぜて、文をねじ切る。'],
      ['eddy', 'think', 'I am like... no. I like.', 'I am like……いや。I like だ。'],
      ['jun', 'smug', '', 'そうだ。それさえ守れば、あいつの攻撃は通らない。'],
    ],
    post: [
      { bg: 'school', cast: [['jun', 0.3, 'smug'], ['eddy', 0.7, 'smug']] },
      ['jun', 'smug', 'Not bad, {name}.', 'やるな、{name}。'],
      ['jun', 'normal', '', 'あんたの戦い方、データを取らせてもらった。次からは俺も前に出る。'],
    ],
  },
  u2intro: [
    { bg: 'school', song: 'talk', cast: [['chen', 0.5, 'normal']] },
    ['narr', '', '', '英語の授業。新任の ALT として教壇に立ったのは――あの朝の女だった。'],
    ['chen', 'normal', 'Hello, everyone. I\'m Ms. Chen. I\'m from Canada.', 'こんにちは。チェンです。カナダから来ました。'],
    { cast: [['chen', 0.3, 'normal'], ['riko', 0.72, 'think']] },
    ['riko', 'think', 'Is she really a teacher?', '……あの人、本当に先生？'],
    ['riko', 'normal', '', 'わたしは理子。記者志望。あの先生、霧の夜に校門にいた。……調べる価値がある。'],
    ['chen', 'normal', '', 'He is ～、She is ～。人を紹介する文。そして can。can のあとの動詞は、形を変えない。'],
    ['chen', 'smug', '', '……今日の授業は、ここまで。'],
    ['riko', 'surprised', '', '待って。外から声がする。「You can\'t.」って、何度も――'],
  ],
  u2boss: {
    pre: [
      { bg: 'mute', cast: [['chen', 0.28, 'angry'], ['riko', 0.72, 'angry']] },
      ['chen', 'angry', '', '〈否定騎士 キャンノット〉。「できない」と言わせて、話者の声を折る。'],
      ['riko', 'angry', 'We can do it.', '……できる。わたしたちは。'],
    ],
    post: [
      { bg: 'school', cast: [['chen', 0.3, 'normal'], ['riko', 0.72, 'think']] },
      ['chen', 'normal', 'You can. Remember that.', 'あなたたちは、できる。覚えておいて。'],
      ['riko', 'think', '', '先生。あなた、何者なの？'],
      ['chen', 'smug', '', '……質問なら、疑問詞の授業で受け付けるわ。'],
    ],
  },
  u3intro: [
    { bg: 'school', song: 'talk', cast: [['riko', 0.5, 'normal']] },
    ['riko', 'normal', 'What is the Mute? Who are you? Where is it from?', 'ミュートとは何？ あなたたちは誰？ それはどこから来たの？'],
    ['riko', 'think', '', '質問は、真実への最短ルート。……なのに、校内カメラの映像から「問い」だけが消されてる。'],
    { q: R('riko', 'Where is the library?', ["It's next to the gym.", "It's at four.", "It's a book."], 0, 'wh-where', { 1: 'wh-when', 2: 'wh-what' }, '図書館はどこ？'),
      ok: [['riko', 'smug', 'Thanks.', 'Where には場所で答える。……いいね。']],
      ng: [['riko', 'normal', '', 'Where は「どこ」。場所で答えて。']] },
    { cast: [['riko', 0.3, 'angry'], ['eddy', 0.72, 'angry']] },
    ['riko', 'angry', '', '消された問いの跡をたどる。――ついてきて。'],
  ],
  u3boss: {
    pre: [
      { bg: 'mute', cast: [['riko', 0.5, 'angry']] },
      ['riko', 'normal', '', '〈問喰らい クエスチョンイーター〉。疑問詞を喰って、誰も「問えない」街にする。'],
      ['riko', 'angry', 'Who are you?', '……あなた、何者？'],
    ],
    post: [
      { bg: 'school', cast: [['riko', 0.5, 'smug']] },
      ['riko', 'smug', 'I got it.', 'つかんだ。'],
      ['riko', 'think', '', '映像に「問い」が戻った。ミュートは、何かを探してる。……次はニュージーランドの姉妹校。通信に妙なノイズが出てる。'],
    ],
  },
  u4intro: [
    { bg: 'nz', song: 'talk', cast: [['anna', 0.5, 'normal']] },
    ['narr', '', '', 'ニュージーランドの姉妹校とのオンライン交流。回線の向こうに、眼鏡の少女。'],
    ['anna', 'normal', 'This is Anna. Can you hear me?', 'こちらアナ。聞こえる？'],
    ['anna', 'think', '', '回線にミュートが干渉してる。数と時刻――情報が片っぱしから壊されてるわ。'],
    { q: R('anna', 'How many students are in your class?', ['Thirty students.', 'At three.', "It's Monday."], 0, 'how-many', { 1: 'what-time', 2: 'what-time' }, 'そっちのクラスは何人？'),
      ok: [['anna', 'smug', 'Copy that.', '受信。How many には数で。']],
      ng: [['anna', 'normal', '', 'How many は「いくつ」。数で答えて。']] },
    ['anna', 'surprised', '', '……教室で命令の声。「Don\'t talk.」――全員が従わされてる！'],
  ],
  u4boss: {
    pre: [
      { bg: 'mute', cast: [['anna', 0.5, 'angry']] },
      ['anna', 'normal', '', '〈命令体 ディクテーター〉。命令文で人を縛る沈黙。正しい命令文で、上書きして。'],
      ['anna', 'angry', 'Don\'t stop. Talk!', '止まらないで。話して！'],
    ],
    post: [
      { bg: 'nz', cast: [['anna', 0.5, 'smug']] },
      ['anna', 'normal', 'Thank you. See you online.', '感謝するわ。また回線で。'],
      ['anna', 'smug', '', 'ここから先の作戦は、私が組む。あなたたちの「声」、データにさせてもらうわね。'],
    ],
  },
  sa1intro: [
    { bg: 'mute', song: 'gate', cast: [['chen', 0.5, 'normal']] },
    ['narr', '', '', '一学期の終わり。夕凪市の中心に、霧が凝り固まった巨大な〈壁〉が立ち上がった。'],
    ['chen', 'normal', '', '壁の向こうに、沈黙の幹部がいる。この学期に取り戻したことば――そのすべてで挑む。'],
    ['chen', 'think', '', '条件は二つ。正答率70％以上。そして、話者としての力の総量。足りなければ、戻って鍛えなさい。'],
    ['chen', 'smug', 'You can do it.', '……あなたなら、越えられる。'],
  ],
  bigboss1: {
    pre: [
      { bg: 'boss', cast: [['chen', 0.22, 'angry'], ['eddy', 0.5, 'angry'], ['jun', 0.78, 'angry']] },
      ['narr', '', '', '壁の奥。崩れた礼拝堂のような空間に、黒衣の影が立っていた。'],
      ['jun', 'angry', '', '〈沈黙卿 ハッシュ〉……沈黙の、第一位階。'],
      ['eddy', 'angry', 'Who is he?', '……何者だ、あいつ。'],
      ['chen', 'angry', '', 'この学期のすべての文法で挑む。準備の成果、見せなさい。'],
    ],
    post: [
      { bg: 'gate', cast: [['eddy', 0.2, 'smug'], ['chen', 0.5, 'normal'], ['riko', 0.8, 'think']] },
      ['narr', '', '', 'ハッシュは霧に還った。最後に、低い声で――「秋が来れば、"雑音公"が目を覚ます」。'],
      ['chen', 'normal', 'Good work, everyone.', 'よくやったわ。全員。'],
    ],
  },
  term1end: [
    { bg: 'gate', song: 'ending', cast: [['eddy', 0.2, 'smug'], ['riko', 0.5, 'think'], ['jun', 0.8, 'normal']] },
    ['narr', '', '', '夏。蝉の声が、街に戻ってきた。'],
    ['eddy', 'smug', 'I like summer.', '夏は好きだ。'],
    ['jun', 'normal', '', '……二学期は三単現だ。He likes、She plays。s を一つ落とすだけで、文はこわれる。'],
    ['riko', 'think', '', '「雑音公」……調べておく。'],
    ['chen', 'normal', 'See you in September.', '九月に会いましょう。'],
    ['narr', '', '', '1年1学期「沈黙の春」 ― 完'],
  ],
};
