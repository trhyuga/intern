// ============================================================
//  2年1学期「揺らぐ地平」の会話。すべてのセリフを英語で読み上げ、下に日本語を出す
// ============================================================
import { R } from './q.js?v=16';

export const SCRIPTS = {
  g2u0intro: [
    { bg: 'hq', song: 'talk', cast: [['anna', 0.5, 'normal']] },
    ['narr', '', 'April, the second year. Beneath the school gym, a place no student knew: the Horizon Agency.', '二年目の四月。体育館の地下に、生徒の誰も知らない場所があった。話者の機関〈ホライズン〉。'],
    ['anna', 'normal', 'Welcome back, Speakers. I\'m Anna, your operator. Let\'s review spring vacation.', 'おかえりなさい、話者たち。オペレーターのアナよ。春休みの報告から始めましょう。'],
    { cast: [['anna', 0.3, 'normal'], ['eddy', 0.72, 'smug']] },
    ['eddy', 'smug', 'I went to the sea. I saw the sun come up.', '俺は海に行った。日の出を見た。'],
    ['anna', 'think', 'Good. But the Mute has been moving during the break. The King said "the true Silence will wake." We have to track it.', '結構。でも休みのあいだに、ミュートが動いていた。王は「真の沈黙が目を覚ます」と言った。……追跡するわ。'],
    { q: R('anna', 'What did you do during spring vacation?', ['I trained every day.', 'I train every day.', 'Yes, I did.'], 0, 'past-q', { 1: 'past-q', 2: 'past-q' }, '春休みは何をしていた？'),
      ok: [['anna', 'smug', 'Copy that. Logging it.', '受信。記録しておくわ。']],
      ng: [['anna', 'normal', 'A past question needs a past answer. Try again.', '過去の質問には過去形で。もう一度。']] },
    ['anna', 'normal', 'First, your past tenses. If your sentences about yesterday are weak, the Mute will repeat them forever.', 'まず過去形の確認。昨日を語る文が弱いと、ミュートはそれを永遠に繰り返させる。'],
  ],
  g2u0boss: {
    pre: [
      { bg: 'mute', cast: [['anna', 0.28, 'angry'], ['eddy', 0.72, 'angry']] },
      ['anna', 'normal', 'The Refrain. It traps a past sentence in a loop, so you can never move forward.', '〈反復体 リフレイン〉。過去の文を輪にして閉じこめ、前へ進ませない。'],
      ['eddy', 'angry', 'Then I\'ll break the loop.', '……なら、輪を叩き割る。'],
    ],
    post: [
      { bg: 'hq', cast: [['anna', 0.5, 'smug']] },
      ['anna', 'smug', 'The loop is broken. Good.', '輪は切れた。上出来。'],
      ['anna', 'normal', 'A signal came from Singapore. Riko\'s uncle needs us.', 'シンガポールから信号が来てる。理子のおじさんが、助けを求めているわ。'],
    ],
  },
  g2u1intro: [
    { bg: 'sg', song: 'uk', cast: [['riko', 0.28, 'normal'], ['daniel', 0.72, 'smug']] },
    ['narr', '', 'Singapore, at night. The bay was beautiful, and silent.', '夜のシンガポール。湾は美しく、そして静かだった。'],
    ['daniel', 'smug', 'Riko! Welcome. I\'m going to show you the whole city.', '理子！ようこそ。街を全部案内しよう。'],
    ['riko', 'normal', 'Uncle Daniel. You said on the phone that the Mute is here.', 'ダニエルおじさん。電話でミュートが来てるって言ったよね。'],
    ['daniel', 'normal', 'Yes. They are stealing tomorrow. People here can no longer say "I will" or "I am going to."', 'ああ。やつらは「明日」を盗んでいる。ここの人々は、もう I will や I am going to が言えない。'],
    { q: R('daniel', 'What are you going to do tomorrow?', ["I'm going to stop the Mute.", 'I went to stop the Mute.', "I'm go to stop the Mute."], 0, 'going-to', { 1: 'going-to', 2: 'going-to' }, '明日は何をする予定だ？'),
      ok: [['daniel', 'smug', 'That\'s the spirit.', 'いい心がけだ。']],
      ng: [['daniel', 'normal', 'For plans, use "be going to" plus a base verb.', '予定は be going to ＋動詞の原形だ。']] },
    ['daniel', 'angry', 'At the Merlion, something is waiting for you.', 'マーライオンのところで、何かが待っている。'],
  ],
  g2u1boss: {
    pre: [
      { bg: 'mute', cast: [['riko', 0.28, 'angry'], ['daniel', 0.72, 'normal']] },
      ['daniel', 'normal', 'The Void. It swallows the words for the future, and leaves only a blank.', '〈未来蝕 ヴォイド〉。未来を語ることばを呑みこみ、空白だけを残す。'],
      ['riko', 'angry', 'We will see tomorrow. I will make sure of it.', '明日は来る。必ず、来させる。'],
    ],
    post: [
      { bg: 'sg', cast: [['riko', 0.28, 'smug'], ['daniel', 0.72, 'smug']] },
      ['daniel', 'smug', 'Well done. I\'ll give you this map. It will show you where the Mute is moving.', 'よくやった。この地図を渡そう。ミュートの動きを示してくれる。'],
      ['riko', 'smug', 'Thanks, Uncle. I will use it well.', 'ありがとう、おじさん。大切に使う。'],
    ],
  },
  g2u2intro: [
    { bg: 'ramen', song: 'talk', cast: [['anna', 0.5, 'normal']] },
    ['narr', '', 'A ramen street in Yunagi City. Normally, steam and noise filled the air. Today, it was quiet.', '夕凪市のラーメン通り。いつもなら湯気と喧騒に満ちているのに、今日は静かだった。'],
    ['anna', 'think', 'Every shop lost its flavor. The Mute eats the words that connect ideas: when, if, because, that.', 'どの店も味を失っている。ミュートが食べたのは、考えをつなぐことば――when、if、because、that よ。'],
    { cast: [['anna', 0.3, 'normal'], ['eddy', 0.72, 'normal']] },
    ['eddy', 'normal', 'I like ramen because it is warm. When I eat it, I feel strong.', '俺はラーメンが好きだ。温かいから。食べると、力が出る。'],
    { q: R('anna', 'Why do you like ramen?', ['Because it is delicious.', 'When it is delicious.', 'If it is delicious.'], 0, 'because', { 1: 'conj-choose', 2: 'conj-choose' }, 'なぜラーメンが好き？'),
      ok: [['anna', 'smug', 'Good. "Because" gives a reason.', 'because は理由ね。']],
      ng: [['anna', 'normal', '"Why" asks for a reason. Use "because."', 'Why には because で答える。']] },
    ['anna', 'angry', 'Something is cutting every sentence in half. Let\'s go.', '文が片っぱしから半分に断ち切られてる。行くわよ。'],
  ],
  g2u2boss: {
    pre: [
      { bg: 'mute', cast: [['anna', 0.28, 'angry'], ['eddy', 0.72, 'angry']] },
      ['anna', 'normal', 'The Disconnect. It cuts the conjunctions, and every sentence falls apart into pieces.', '〈断絶者 ディスコネクト〉。接続詞を断ち切り、文をばらばらの破片にする。'],
      ['eddy', 'angry', 'If you cut it, I\'ll connect it.', '断つなら、俺がつなぐ。'],
    ],
    post: [
      { bg: 'ramen', cast: [['anna', 0.3, 'smug'], ['eddy', 0.72, 'smug']] },
      ['narr', '', 'Steam rose again. The noise of the street returned.', '湯気が戻る。通りに、喧騒が戻ってくる。'],
      ['eddy', 'smug', 'I think that this is the best ramen in the world.', 'これは世界でいちばんうまいラーメンだと思う。'],
      ['anna', 'smug', 'You say that about every bowl.', '……どの一杯にもそう言うでしょ。'],
    ],
  },
  g2u3intro: [
    { bg: 'hq', song: 'talk', cast: [['jun', 0.5, 'normal']] },
    ['narr', '', 'Work experience week. The school called it "career education." For Speakers, it was a placement at the Agency.', '職場体験の週。学校はそれを「キャリア教育」と呼んだ。話者にとっては、機関への配属だった。'],
    ['jun', 'normal', 'I\'m an analyst. I came here to learn how the Mute thinks.', '俺は解析担当だ。ミュートの思考を知るために、ここへ来た。'],
    ['jun', 'think', 'It is important to know why a word is stolen. "To" plus a verb tells us the purpose.', 'なぜそのことばが盗まれるのか知ることが重要だ。to ＋動詞は、目的を示す。'],
    { q: R('jun', 'Why did you come here?', ['To learn about jobs.', 'Because learn about jobs.', 'For to learn jobs.'], 0, 'inf-purpose', { 1: 'inf-purpose', 2: 'inf-purpose' }, 'なぜここに来た？'),
      ok: [['jun', 'smug', 'Right. "To learn" means "in order to learn."', 'そうだ。to learn は「学ぶために」。']],
      ng: [['jun', 'normal', 'To state a purpose, use "to" plus a base verb.', '目的は to ＋動詞の原形だ。']] },
    ['jun', 'angry', 'But the Mute is erasing the purpose from every job. Now no one knows why they work.', 'だがミュートは、あらゆる仕事から「目的」を消している。もう誰も、なぜ働くのか分からない。'],
  ],
  g2u3boss: {
    pre: [
      { bg: 'mute', cast: [['jun', 0.5, 'angry']] },
      ['jun', 'normal', 'The Telos. It eats purposes, and people forget what they live for.', '〈目的喰い テロス〉。目的を喰らい、人から「何のために生きるか」を忘れさせる。'],
      ['jun', 'angry', 'I have something to protect.', '……俺には、守るべきものがある。'],
    ],
    post: [
      { bg: 'hq', cast: [['jun', 0.5, 'smug']] },
      ['jun', 'smug', 'It is not easy to be a Speaker. But I\'m glad to be one.', '話者でいるのは楽じゃない。……でも、なれてよかった。'],
    ],
  },
  g2sa1intro: [
    { bg: 'mute', song: 'gate', cast: [['chen', 0.5, 'normal']] },
    ['narr', '', 'The end of the first term of the second year. A wall rose again, taller than ever.', '二年目の一学期の終わり。壁がふたたび、これまでにない高さでそびえ立った。'],
    ['chen', 'normal', 'The theme is "My Favorite Japanese Food." Describe the food you love and why, in English.', 'お題は "My Favorite Japanese Food"。好きな日本食と、その理由を英語で語りなさい。'],
    ['chen', 'think', 'Seventy-six percent correct or more, and total power of one hundred seventy or more. The first year is also on the exam.', '条件は正答率76％以上、力の総量170以上。……一年の範囲も試験に混ざるわ。'],
    ['chen', 'smug', 'Show me what you learned.', '学んだことを見せなさい。'],
  ],
  g2bigboss1: {
    pre: [
      { bg: 'boss', cast: [['chen', 0.2, 'angry'], ['jun', 0.42, 'angry'], ['anna', 0.64, 'angry'], ['riko', 0.86, 'angry']] },
      ['narr', '', 'Beyond the wall stood a giant clock. Its hands were frozen at the exact moment of the Great Silence.', '壁の向こうに、巨大な時計があった。針は、大沈黙のその瞬間で止まっている。'],
      ['jun', 'angry', 'The Time Eater, Chronophage. The third rank of the Silence.', '〈刻喰らい クロノフェイジ〉。沈黙の第三位階。'],
      ['chen', 'angry', 'This clock... It stopped ten years ago, when my brother disappeared.', 'この時計……十年前、私の兄が消えたときに止まったものよ。'],
      ['riko', 'surprised', 'Your brother?', '先生の……お兄さん？'],
      ['chen', 'angry', 'Later. First, we break the clock.', 'あとで話す。まず、あの時計を壊す。'],
    ],
    post: [
      { bg: 'dawn', cast: [['chen', 0.5, 'think']] },
      ['narr', '', 'The hands moved for the first time in ten years. Time flowed again, just a little.', '十年ぶりに、針が動いた。ほんの少し、時が流れだす。'],
      ['chen', 'think', 'My brother was the first Speaker to face the Silence. He did not come back.', '兄は、沈黙に立ち向かった最初の話者だった。……帰ってこなかった。'],
    ],
  },
  g2term1end: [
    { bg: 'gate', song: 'ending', cast: [['eddy', 0.16, 'smug'], ['jun', 0.38, 'normal'], ['riko', 0.62, 'think'], ['anna', 0.84, 'normal']] },
    ['narr', '', 'Summer vacation began. But in the Agency, the lights stayed on.', '夏休みが始まった。けれど機関の灯りは、消えなかった。'],
    ['riko', 'think', 'Ms. Chen has a brother. I want to know more about him.', '先生にはお兄さんがいた。……もっと知りたい。'],
    ['jun', 'normal', 'Next term, the rules get harder: must, have to, comparisons. The Silence is building an order.', '二学期は規則が重くなる。must、have to、比較。……沈黙は「秩序」をつくろうとしてる。'],
    ['anna', 'normal', 'See you in September.', '九月に会いましょう。'],
    ['narr', '', 'Second Year, Term One. "The Trembling Horizon." The end.', '2年1学期「揺らぐ地平」 ― 完'],
  ],
};
