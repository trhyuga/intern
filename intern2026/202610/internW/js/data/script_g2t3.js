// ============================================================
//  2年3学期「名のない傷」の会話。すべてのセリフを英語で読み上げ、下に日本語を出す
// ============================================================
import { R } from './q.js?v=11';

export const SCRIPTS = {
  g2u7intro: [
    { bg: 'uk', song: 'talk', cast: [['jun', 0.5, 'normal']] },
    ['narr', '', 'January. A class trip to see World Heritage sites. Ancient walls and temples, protected for hundreds of years.', '一月。世界遺産を巡る校外学習。何百年も守られてきた城壁と寺院。'],
    ['jun', 'normal', 'This castle was built in the 16th century. It is visited by many people every year.', 'この城は16世紀に建てられた。毎年、多くの人が訪れる。'],
    ['jun', 'think', 'Listen to those sentences. "Was built." "Is visited." They don\'t say who did it.', '今の文を聞け。was built、is visited。……「誰が」やったのかは、言ってない。'],
    ['jun', 'angry', 'The Silence uses this. It turns "someone broke it" into "it was broken," and hides the person.', '沈黙はそれを使う。「誰かが壊した」を「壊された」に変えて、人の姿を隠すんだ。'],
    { q: R('jun', 'Was this wall built in the 16th century?', ['Yes, it was.', 'Yes, it did.', 'Yes, it built.'], 0, 'passive-q', { 1: 'passive-q', 2: 'passive-q' }, 'この壁は16世紀に建てられたか？'),
      ok: [['jun', 'smug', 'Right. A passive question gets a "be" answer.', 'そうだ。受け身の疑問には be動詞で答える。']],
      ng: [['jun', 'normal', 'A passive question is answered with the "be" verb: "Yes, it was."', '受け身の質問は be動詞で答える。Yes, it was. だ。']] },
    ['jun', 'angry', 'Walls are being cracked. By whom? ...No one will say.', '城壁にひびが入っている。誰が？ ……誰も言わない。'],
  ],
  g2u7boss: {
    pre: [
      { bg: 'mute', cast: [['jun', 0.5, 'angry']] },
      ['jun', 'normal', 'The Anonymous. It hides the doer from every sentence, so no one is ever responsible.', '〈匿名体 アノニマス〉。すべての文から「した人」を隠し、誰も責任を負わない世界にする。'],
      ['jun', 'angry', 'Who did this? I will find out.', '誰がやった？ ……必ず、見つけ出す。'],
    ],
    post: [
      { bg: 'uk', cast: [['jun', 0.5, 'smug']] },
      ['jun', 'smug', 'This wall can be saved. It must be protected, and by people like us.', 'この壁は、まだ救える。守らなければならない。……俺たちのような者の手で。'],
    ],
  },
  g2sa3intro: [
    { bg: 'mute', song: 'gate', cast: [['chen', 0.5, 'normal']] },
    ['narr', '', 'March. At the end of the second year, a wall rose with a faint voice behind it, like someone calling for help.', '三月。二年目の終わりに、壁が立った。その奥から、助けを呼ぶような微かな声がする。'],
    ['chen', 'normal', 'The theme is "Let\'s Have a Discussion." Say what you think, and why.', 'お題は "Let\'s Have a Discussion"。自分の意見と、その理由を述べなさい。'],
    ['chen', 'think', 'Seventy-eight percent correct or more, and total power of one hundred forty-eight or more. Be ready.', '条件は正答率78％以上、力の総量148以上。……覚悟して。'],
    ['chen', 'smug', 'You can do it.', 'あなたなら、できる。'],
  ],
  g2bigboss3: {
    pre: [
      { bg: 'boss', cast: [['chen', 0.2, 'angry'], ['jun', 0.42, 'angry'], ['riko', 0.64, 'angry'], ['anna', 0.86, 'angry']] },
      ['narr', '', 'Beyond the wall was an empty throne, and a voice that said, "It was done. It was decided. It was ... unavoidable."', '壁の奥。空の玉座と、声。「それは為された。決められた。避けられなかった」。'],
      ['jun', 'angry', 'Lord Passive. The fifth rank of the Silence. He turns every choice into "it happened."', '〈受動卿 パシヴ〉。沈黙の第五位階。あらゆる選択を「そうなった」に変える。'],
      ['chen', 'angry', 'My brother wrote: "The Silence was made. By whom?" He was looking for that "by."', '兄は書いていた。「沈黙は作られた。誰によって？」……彼は、その by を探していたのね。'],
      ['riko', 'angry', 'Then we will say it. By us. By them. By anyone who stayed silent.', 'なら、私たちが言う。私たちによって。彼らによって。黙っていた誰かによって。'],
    ],
    post: [
      { bg: 'dawn', cast: [['chen', 0.5, 'think']] },
      ['narr', '', 'The throne cracked. In the light, a voice said softly: "Found me... at last." It was a young man\'s voice.', '玉座が割れる。その光の中から、やさしい声が言った。「ようやく……見つけてくれた」。若い男の声だった。'],
      ['chen', 'surprised', 'That voice... It can\'t be.', 'その声……まさか。'],
    ],
  },
  g2term3end: [
    { bg: 'gate', song: 'ending', cast: [['eddy', 0.16, 'smug'], ['jun', 0.38, 'normal'], ['riko', 0.62, 'think'], ['anna', 0.84, 'normal']] },
    ['narr', '', 'The end of March. The voice in the light was gone, but Chen would not leave the throne room.', '三月の終わり。光の中の声は消えた。それでもチェンは、玉座の間から動かなかった。'],
    ['chen', 'think', 'It sounded like my brother. If it is true, he was never lost. He was waiting.', '兄の声に聞こえた。……もしそうなら、兄は消えたんじゃない。待っていた。'],
    ['jun', 'normal', 'Third year: the present perfect. Experience, completion, continuation. Everything that has happened, and still is.', '三年生は現在完了。経験、完了、継続。……起きたことと、今も続いていること。'],
    ['riko', 'think', 'I have never seen her like this.', 'あんな先生、見たことない。'],
    ['narr', '', 'Second Year, Term Three. "The Nameless Wound." The end.', '2年3学期「名のない傷」 ― 完'],
  ],
};
