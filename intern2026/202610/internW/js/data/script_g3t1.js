// ============================================================
//  3年1学期「経験という名の痕」の会話。すべてのセリフを英語で読み上げ、下に日本語を出す
// ============================================================
import { R } from './q.js?v=60';

export const SCRIPTS = {
  g3u0intro: [
    { bg: 'hq', song: 'talk', cast: [['riko', 0.5, 'normal']] },
    ['narr', '', 'April, the final year. The Agency was quiet. Chen had not come to work for three days.', '最終学年の四月。機関は静かだった。チェンは、三日前から姿を見せていない。'],
    ['riko', 'think', 'She is searching for the voice in the throne room. I\'m sure of it.', '先生は、玉座の間で聞いた声を探しているのよ。……間違いない。'],
    ['riko', 'normal', 'While we wait, let\'s discover a new side of each other. What are you into these days?', 'その間に、お互いの意外な一面を知りましょう。最近、何に夢中？'],
    { q: R('riko', 'What are you into these days?', ["I'm into drawing. I find it relaxing.", "I'm into draw.", 'I am drawn into.'], 0, 'because', { 1: 'ger-obj', 2: 'passive' }, '最近、何に夢中？'),
      ok: [['riko', 'smug', 'Good. I never knew that about you.', 'いいね。あなたのそんな一面、知らなかった。']],
      ng: [['riko', 'normal', '"Be into" is followed by a noun or an "-ing" form.', 'be into のあとは、名詞か ing 形よ。']] },
    ['riko', 'angry', 'The Mute is erasing the second-year grammar from our memories. Let\'s protect it first.', 'ミュートが、二年生の文法を記憶から消しはじめてる。まず、それを守りましょう。'],
  ],
  g3u0boss: {
    pre: [
      { bg: 'mute', cast: [['riko', 0.5, 'angry']] },
      ['riko', 'normal', 'The Recurrence. It comes back again and again, each time with one more grammar point erased.', '〈再来体 リカレンス〉。何度でも蘇り、そのたびに文法をひとつずつ消していく。'],
      ['riko', 'angry', 'Then we will remember. Every time.', 'なら、私たちは覚えている。……何度でも。'],
    ],
    post: [
      { bg: 'hq', cast: [['riko', 0.5, 'smug']] },
      ['riko', 'smug', 'Never forget what you have learned.', '学んだことは、決して忘れないで。'],
    ],
  },
  g3u1intro: [
    { bg: 'school', song: 'talk', cast: [['jun', 0.5, 'normal']] },
    ['narr', '', 'May. A cultural exchange event on Japanese pop culture. Foreign students asked about anime and manga.', '五月。日本のポップカルチャーの交流イベント。留学生たちがアニメやマンガについて質問してくる。'],
    ['jun', 'normal', 'I have watched anime since I was five. I have seen this movie ten times.', '俺は五歳からアニメを見てきた。この映画は十回見ている。'],
    ['jun', 'think', 'Listen: "have seen." That is experience. Things you have done, and still carry.', '聞け。have seen。それが「経験」だ。やったことが、今も自分の中にある。'],
    { q: R('jun', 'Have you ever seen Japanese anime?', ['Yes, I have. Many times.', 'Yes, I did many times.', 'Yes, I do.'], 0, 'pf-exp-q', { 1: 'pf-exp-q', 2: 'pf-exp-q' }, '日本のアニメを見たことはあるか？'),
      ok: [['jun', 'smug', 'Right. "Have you ever" gets "Yes, I have."', 'そうだ。Have you ever ～? には Yes, I have. だ。']],
      ng: [['jun', 'normal', 'A "have" question gets a "have" answer.', 'have で聞かれたら、have で答える。']] },
    ['jun', 'angry', 'But the Mute is erasing experiences. People forget what they have already done.', 'だがミュートが、「経験」を消している。人は、すでにやったことを忘れていく。'],
  ],
  g3u1boss: {
    pre: [
      { bg: 'mute', cast: [['jun', 0.5, 'angry']] },
      ['jun', 'normal', 'The Never. It says "you have never done it," and makes you believe it.', '〈未経験体 ネバー〉。「おまえは一度もやったことがない」と言って、信じさせる。'],
      ['jun', 'angry', 'I have seen worse. Come.', 'もっとひどいものを見てきた。……来い。'],
    ],
    post: [
      { bg: 'school', cast: [['jun', 0.5, 'smug']] },
      ['jun', 'smug', 'Experience is the one thing no one can take away.', '経験だけは、誰にも奪えない。'],
    ],
  },
  g3u2intro: [
    { bg: 'ramen', song: 'talk', cast: [['anna', 0.5, 'normal']] },
    ['narr', '', 'June. A town shopping street. Clothes in every shop window had lost their colors. People stood still, unable to choose.', '六月。街の商店街。どの店の服も色を失い、人々は選べずに立ち尽くしていた。'],
    ['anna', 'normal', 'I have just checked the data. This has been going on since last night.', 'さっきデータを確認したわ。……昨夜からずっと、これが続いている。'],
    ['anna', 'think', '"Have just." "Since last night." Both are the present perfect. One is completion, the other is continuation.', 'have just に since last night。どちらも現在完了。ひとつは「完了」、もうひとつは「継続」ね。'],
    { q: R('anna', 'How long have you lived in Yunagi?', ["I've lived here for five years.", 'I lived here since five years.', 'I live here for five years.'], 0, 'pf-cont', { 1: 'pf-cont', 2: 'pf-cont' }, 'どのくらい夕凪に住んでるの？'),
      ok: [['anna', 'smug', 'Copy that. "For" plus a period.', '受信。for ＋ 期間ね。']],
      ng: [['anna', 'normal', 'Use "have lived," and "for" for a period.', 'have lived を使って、期間には for。']] },
    ['anna', 'angry', 'Something has been eating the color from the clothes. I\'ll find it.', '服の色を食べ続けている何かがいる。……探し出すわ。'],
  ],
  g3u2boss: {
    pre: [
      { bg: 'mute', cast: [['anna', 0.5, 'angry']] },
      ['anna', 'normal', 'The Streak. It has been running for centuries, and it stops time for everyone it touches.', '〈継続体 ストリーク〉。何世紀も走り続け、触れた者の時間を止める。'],
      ['anna', 'angry', 'I have been waiting for this.', '……この時を、ずっと待っていた。'],
    ],
    post: [
      { bg: 'ramen', cast: [['anna', 0.5, 'smug']] },
      ['anna', 'smug', 'Color is back. I have never seen such a beautiful street.', '色が戻った。……こんなに美しい通りは、見たことがない。'],
    ],
  },
  g3u3intro: [
    { bg: 'nz', song: 'talk', cast: [['riko', 0.5, 'normal']] },
    ['narr', '', 'July. A report on endangered animals. Sea otters, wild cats, birds. Every species had a missing name in the list.', '七月。絶滅危惧種のレポート。ラッコ、山猫、鳥たち。リストのどの種からも、名前が欠けていた。'],
    ['riko', 'normal', 'It is important for us to protect them. I want you to help me.', '私たちが守ることが大切。……あなたに、手を貸してほしい。'],
    { q: R('riko', 'What do you want me to do?', ['I want you to take a photo.', 'I want you take a photo.', 'I want to you take a photo.'], 0, 'want-obj-to', { 1: 'want-obj-to', 2: 'want-obj-to' }, '私に何をしてほしい？'),
      ok: [['riko', 'smug', 'Right. "Want you to," and a base verb.', 'そう。want you to ＋ 原形。']],
      ng: [['riko', 'normal', 'It\'s "want you to" plus a base verb.', 'want 人 to ＋ 原形よ。']] },
    ['riko', 'angry', 'The Mute eats the last of a species. Let me help them stay in the world.', 'ミュートは、種の「最後の一匹」を喰う。……この世界に、残らせてあげたい。'],
  ],
  g3u3boss: {
    pre: [
      { bg: 'mute', cast: [['riko', 0.5, 'angry']] },
      ['riko', 'normal', 'The Extinct. It takes the last of a name, and the name vanishes forever.', '〈絶滅体 エクスティンクト〉。名前の最後のひとつを奪い、永遠に消す。'],
      ['riko', 'angry', 'Let me say your name. Let me help you live.', '名前を呼ばせて。……生きるのを、手伝わせて。'],
    ],
    post: [
      { bg: 'nz', cast: [['riko', 0.5, 'smug']] },
      ['riko', 'smug', 'A name that is remembered cannot die.', '覚えられている名前は、死なない。'],
    ],
  },
  g3sa1intro: [
    { bg: 'mute', song: 'gate', cast: [['chen', 0.5, 'normal']] },
    ['narr', '', 'The end of the first term of the final year. The wall had a crack, and a faint human voice came through it.', '最終学年の一学期の終わり。壁には亀裂があり、そこから、かすかな人の声が漏れていた。'],
    ['chen', 'normal', 'The theme is "Discover Japan." Introduce what you love about Japan, with the experience to back it up.', 'お題は "Discover Japan"。日本の好きなところを、経験を交えて紹介しなさい。'],
    ['chen', 'think', 'Seventy-eight percent correct or more, and total power of two hundred seventy or more. The second year is also on the test.', '条件は正答率78％以上、力の総量270以上。……二年の範囲も試験に入るわ。'],
    ['chen', 'smug', 'I have not slept for two nights. Don\'t make me wait.', '二晩、眠っていない。……待たせないで。'],
  ],
  g3bigboss1: {
    pre: [
      { bg: 'boss', cast: [['chen', 0.2, 'angry'], ['jun', 0.42, 'angry'], ['riko', 0.64, 'angry'], ['anna', 0.86, 'angry']] },
      ['narr', '', 'Beyond the wall, a gallery of countless pictures hung in the dark. Every picture was a moment someone had lived.', '壁の奥。暗がりの中に、無数の絵が飾られた回廊があった。どの絵も、誰かが生きた瞬間。'],
      ['jun', 'angry', 'Lord Experience. The sixth rank of the Silence. He collects experiences and keeps them from their owners.', '〈経験卿 エクスペリエンス〉。沈黙の第六位階。人の経験を集め、持ち主から取り上げる。'],
      ['chen', 'normal', 'These pictures. This one... is my brother.', 'この絵。……これは、兄だわ。'],
      ['riko', 'angry', 'Then we will take them back, every one.', 'なら、全部、取り返す。'],
    ],
    post: [
      { bg: 'dawn', cast: [['chen', 0.5, 'think']] },
      ['narr', '', 'The pictures fell from the walls, and returned to the people who had lived them. One picture remained, a young man smiling.', '絵が壁から落ち、生きた人々のもとへ帰っていく。ひとつだけ残った絵――笑う、若い男。'],
      ['chen', 'think', 'He is smiling. He has always been smiling. And I have never once smiled back.', 'あの人は笑っている。ずっと笑っていた。……私は、一度も笑い返さなかった。'],
    ],
  },
  g3term1end: [
    { bg: 'gate', song: 'ending', cast: [['eddy', 0.16, 'smug'], ['jun', 0.38, 'normal'], ['riko', 0.62, 'think'], ['anna', 0.84, 'normal']] },
    ['narr', '', 'Summer vacation. In the Agency, Chen finally told them her brother\'s name, and the rest of his story.', '夏休み。機関の一室で、チェンはついに兄の名前と、その物語を語った。'],
    ['chen', 'normal', 'His name was Ren. He was the first Speaker. He went into the Silence to bring someone back, and he did not return.', '兄の名前はレン。最初の話者だった。誰かを連れ戻すために沈黙へ入り、帰ってこなかった。'],
    ['riko', 'think', 'Who was he trying to bring back?', '誰を、連れ戻そうとしたの？'],
    ['chen', 'think', 'I don\'t know yet. But I think the Silence knows.', 'まだ分からない。……でも、沈黙は知っている気がする。'],
    ['narr', '', 'Third Year, Term One. "Scars of Experience." The end.', '3年1学期「経験という名の痕」 ― 完'],
  ],
};
