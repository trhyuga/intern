// ============================================================
//  3年2学期「つながる声」の会話。すべてのセリフを英語で読み上げ、下に日本語を出す
// ============================================================
import { R } from './q.js?v=60';

export const SCRIPTS = {
  g3u4intro: [
    { bg: 'home', song: 'talk', cast: [['anna', 0.5, 'normal']] },
    ['narr', '', 'September. A disaster drill at school. But today, the shelter\'s signs had gone blank, and the people inside could not ask a single question.', '九月。学校の防災訓練。……だが今日は、避難所の案内が真っ白になり、中の人々は一つも質問ができなくなっていた。'],
    ['anna', 'normal', 'Do you know where the shelter is? Can you tell me what you need? ...No one can say it.', '避難所がどこか知ってる？ 何が必要か教えてくれる？ ……誰も、それが言えない。'],
    ['anna', 'think', 'Indirect questions. The Mute has taken the question order from them.', '間接疑問文よ。ミュートが、「質問の語順」を人々から奪ったの。'],
    { q: R('anna', 'Do you know where the shelter is?', ["Yes. It's near the school.", 'Yes, where is the shelter.', 'Yes, it where is.'], 0, 'indirect-q', { 1: 'indirect-q', 2: 'indirect-q' }, '避難所がどこにあるか知ってる？'),
      ok: [['anna', 'smug', 'Copy that. "Where the shelter is" keeps the normal order.', '受信。where the shelter is は、ふつうの語順ね。']],
      ng: [['anna', 'normal', 'After a question word, use the normal order: subject, then verb.', '疑問詞のあとは、主語→動詞のふつうの語順よ。']] },
    ['anna', 'angry', 'People are panicking, and a question is what calms a panic. Let\'s give their questions back to them.', '人々は混乱してる。混乱を鎮めるのは、問い。……取り戻させましょう。'],
  ],
  g3u4boss: {
    pre: [
      { bg: 'mute', cast: [['anna', 0.5, 'angry']] },
      ['anna', 'normal', 'The Panic. It spreads confusion, and shatters sentences into pieces.', '〈混乱体 パニック〉。混乱を広げ、文を砕いてしまう。'],
      ['anna', 'angry', 'Where are you? What happened? We will answer every question.', 'どこ？ 何があった？ ……すべての問いに、答えてみせる。'],
    ],
    post: [
      { bg: 'home', cast: [['anna', 0.5, 'smug']] },
      ['anna', 'smug', 'People who help each other are stronger than any disaster.', '助け合う人々は、どんな災害より強い。'],
    ],
  },
  g3u5intro: [
    { bg: 'school', song: 'talk', cast: [['jun', 0.5, 'normal']] },
    ['narr', '', 'October. The student council election. Everyone gave speeches. But no one followed any candidate.', '十月。生徒会選挙。全員が演説をする。――だが、誰の背中にも誰もついていかなかった。'],
    ['jun', 'normal', 'A leader is someone who listens. A leader is someone who acts.', 'リーダーとは、人の話を聞く人。リーダーとは、行動する人。'],
    ['jun', 'think', 'Listen: "someone who listens." "The book that I read." The Mute has cut the lines that connect words.', '聞け。someone who listens。the book that I read。……ミュートは、ことばをつなぐ線を切っている。'],
    { q: R('jun', 'What kind of leader do you respect?', ['A leader who listens to others.', 'A leader which listens to others.', 'A leader what listens.'], 0, 'rel-who', { 1: 'rel-who', 2: 'rel-who' }, 'どんなリーダーを尊敬する？'),
      ok: [['jun', 'smug', 'Right. For people, use "who."', 'そうだ。人には who を使う。']],
      ng: [['jun', 'normal', 'For a person, use "who."', '人を説明するときは who だ。']] },
    ['jun', 'angry', 'People who cannot connect words cannot follow anyone.', 'ことばをつなげない者は、誰にもついていけない。'],
  ],
  g3u5boss: {
    pre: [
      { bg: 'mute', cast: [['jun', 0.5, 'angry']] },
      ['jun', 'normal', 'The Breakline. It cuts the relative pronouns, and the sentence about a person loses its person.', '〈断線体 ブレイクライン〉。関係代名詞を断ち切り、人を語る文から「人」を消す。'],
      ['jun', 'angry', 'I am a person who never gives up.', '俺は、決してあきらめない人間だ。'],
    ],
    post: [
      { bg: 'school', cast: [['jun', 0.5, 'smug']] },
      ['jun', 'smug', 'That was the speech I needed to give.', '……これが、俺の言うべき演説だった。'],
    ],
  },
  g3sa2intro: [
    { bg: 'mute', song: 'gate', cast: [['chen', 0.5, 'normal']] },
    ['narr', '', 'December. The wall was made of voices, thousands of them whispering at once.', '十二月。壁は、声でできていた。何千もの声が、いっせいにささやいている。'],
    ['chen', 'normal', 'The theme is "My Activity Report." Report what you did, what you learned, and who helped you.', 'お題は "My Activity Report"。やったこと、学んだこと、助けてくれた人を報告しなさい。'],
    ['chen', 'think', 'Eighty percent correct or more, and total power of three hundred or more.', '条件は正答率80％以上、力の総量300以上。'],
    ['chen', 'smug', 'Listen to the voices. One of them is calling you.', '声を聞きなさい。……その中の一つは、あなたを呼んでいる。'],
  ],
  g3bigboss2: {
    pre: [
      { bg: 'boss', cast: [['chen', 0.2, 'angry'], ['jun', 0.42, 'angry'], ['riko', 0.64, 'angry'], ['anna', 0.86, 'angry']] },
      ['narr', '', 'Inside the wall, a tangle of glowing threads connected thousands of voices, and at its center sat a king.', '壁の中。光る糸が無数の声をつなぎ、その中心に、王がいた。'],
      ['jun', 'angry', 'Lord Relative. The seventh rank of the Silence. He ties voices together and uses them as a net.', '〈関係卿 リレイティヴ〉。沈黙の第七位階。声を結び、網として使う。'],
      ['chen', 'angry', 'The thread in his hand. That is my brother\'s voice.', '彼が握っている糸……あれは、兄の声よ。'],
      ['riko', 'angry', 'Then we cut the net. We\'re the Speakers who bring voices back.', 'なら、網を断つ。私たちは、声を取り戻す話者よ。'],
    ],
    post: [
      { bg: 'dawn', cast: [['chen', 0.5, 'surprised']] },
      ['narr', '', 'The threads fell. Only one thread remained glowing, and from it, a voice reached her. "Mei... You came."', '糸が落ちた。ひとつだけ光り続ける糸から、声が届く。「メイ……来てくれたんだね」。'],
      ['chen', 'surprised', 'Brother...!', '……兄さん！'],
    ],
  },
  g3term2end: [
    { bg: 'winter', song: 'winter', cast: [['eddy', 0.16, 'smug'], ['jun', 0.38, 'normal'], ['riko', 0.62, 'think'], ['anna', 0.84, 'normal']] },
    ['narr', '', 'December. In the Agency, a quiet voice came through a single thread.', '十二月。機関の一室。一本の糸を通して、静かな声が届いていた。'],
    ['chen', 'think', 'He said: "I am in the deepest Silence. If you come, bring words that wish."', '兄はこう言ったわ。「僕は沈黙の最奥にいる。来るなら、願いのことばを持ってきて」と。'],
    ['jun', 'normal', 'Words that wish. The subjunctive. "If I were..." "I wish I could..."', '願いのことば。……仮定法だ。If I were ～、I wish I could ～。'],
    ['anna', 'normal', 'The last term. The last operation.', '最後の学期。……最後の作戦ね。'],
    ['narr', '', 'Third Year, Term Two. "Voices Connected." The end.', '3年2学期「つながる声」 ― 完'],
  ],
};
