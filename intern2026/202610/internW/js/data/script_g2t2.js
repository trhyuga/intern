// ============================================================
//  2年2学期「崩れゆく秩序」の会話。すべてのセリフを英語で読み上げ、下に日本語を出す
// ============================================================
import { R } from './q.js?v=23';

export const SCRIPTS = {
  g2u4intro: [
    { bg: 'home', song: 'talk', cast: [['eddy', 0.5, 'normal']] },
    ['narr', '', 'September. Exchange students arrived at Yunagi City. They would stay with local families. But something strange had started in every home.', '九月。夕凪市に留学生がやってきた。各家庭に滞在する――だが、どの家でも奇妙なことが始まっていた。'],
    ['eddy', 'normal', 'I stayed with a host family when I came to Japan. The rules were not hard. Just: be kind, and be on time.', '俺も日本に来たとき、ホームステイをした。規則は難しくなかった。思いやりと、時間を守ること。'],
    ['eddy', 'angry', 'But now, the houses are filling with rules no one made. "You must not talk." "You must not leave."', 'だが今、誰も決めていない規則が家々に満ちてる。「話すな」「出るな」……。'],
    { q: R('eddy', 'Do I have to take off my shoes here?', ['Yes, you do.', 'Yes, you have.', 'Yes, you are.'], 0, 'have-to', { 1: 'have-to', 2: 'have-to' }, 'ここでは靴を脱がなきゃいけないか？'),
      ok: [['eddy', 'smug', 'Right. A real rule, with a real reason.', 'そうだ。ちゃんと理由のある、本物の規則だ。']],
      ng: [['eddy', 'normal', 'Answer a "do" question with "do." "Yes, you do."', 'Do で聞かれたら do で。Yes, you do. だ。']] },
    ['eddy', 'angry', 'Real rules protect people. Fake ones trap them. I\'ll tell the difference.', '本物の規則は人を守る。偽物は人を縛る。……俺が見分ける。'],
  ],
  g2u4boss: {
    pre: [
      { bg: 'mute', cast: [['eddy', 0.5, 'angry']] },
      ['eddy', 'angry', 'The Commandment. It forces "must" on everyone, and takes away their choices.', '〈戒律者 コマンドメント〉。全員に must を押しつけ、選ぶ自由を奪う。'],
      ['eddy', 'angry', 'You must not take people\'s choices. That is my commandment.', '人の選択を奪うな。……それが、俺の戒律だ。'],
    ],
    post: [
      { bg: 'home', cast: [['eddy', 0.5, 'smug']] },
      ['eddy', 'smug', 'Enjoying dinner with a family is the best rule of all.', '家族と食卓を囲んで楽しむ。それが、いちばんいい規則だ。'],
    ],
  },
  g2u5intro: [
    { bg: 'sg', song: 'uk', cast: [['riko', 0.5, 'normal']] },
    ['narr', '', 'October. An event on universal design was held in the city hall. Ramps, signs, elevators... everything for everyone.', '十月。市庁舎でユニバーサルデザインの展示会が開かれた。スロープ、標識、エレベーター――すべての人のための設計。'],
    ['riko', 'normal', 'But look. Every instruction has lost its "how to." Nobody can use anything.', 'でも見て。どの案内からも「使い方（how to）」が消えてる。誰も何も使えない。'],
    { q: R('riko', 'Do you know how to use this elevator?', ["Yes. Push the button and wait.", 'Yes, I know to use.', 'No, I how to.'], 0, 'how-to', { 1: 'how-to', 2: 'how-to' }, 'このエレベーターの使い方、分かる？'),
      ok: [['riko', 'smug', 'Good. "How to" plus a verb. Remember it.', 'how to ＋動詞。覚えておいて。']],
      ng: [['riko', 'normal', 'Say "how to" plus a base verb.', 'how to のあとは動詞の原形よ。']] },
    ['riko', 'angry', 'A design that people can\'t use is just a wall. Let\'s remove it.', '使えない設計は、ただの壁よ。……取り払いましょう。'],
  ],
  g2u5boss: {
    pre: [
      { bg: 'mute', cast: [['riko', 0.5, 'angry']] },
      ['riko', 'normal', 'The Barrier. It hides the "how to" from every sign, and shuts people out.', '〈閉鎖体 バリア〉。あらゆる案内から how to を隠し、人を締め出す。'],
      ['riko', 'angry', 'I\'m sure that I can open this door.', 'この扉は、絶対にこじ開ける。'],
    ],
    post: [
      { bg: 'sg', cast: [['riko', 0.5, 'smug']] },
      ['riko', 'smug', 'I don\'t know how to thank you.', 'あなたに、どうお礼を言えばいいかしら。'],
      ['riko', 'normal', 'Good design makes everyone stronger.', '本当にいい設計は、みんなを強くする。'],
    ],
  },
  g2u6intro: [
    { bg: 'school', song: 'talk', cast: [['anna', 0.5, 'normal']] },
    ['narr', '', 'November. The class made presentations. Charts, graphs, surveys. But today, the results had all gone wrong.', '十一月。クラスで発表会。グラフ、図表、アンケート。――だが今日は、結果がすべておかしくなっていた。'],
    ['anna', 'think', 'All the comparisons are broken. "Taller than." "The best of." The Mute is turning everything into a ranking.', '比較表現が壊れてる。taller than、the best of……ミュートはすべてを「順位」にしようとしてる。'],
    { q: R('anna', 'Which is more useful, a map or a phone?', ['A phone is more useful.', 'A phone is usefuler.', 'A phone is most useful than a map.'], 0, 'comp-more', { 1: 'comp-more', 2: 'comp-more' }, '地図と携帯、どちらが便利？'),
      ok: [['anna', 'smug', 'Copy that. Long words take "more."', '受信。長い語は more を使う。']],
      ng: [['anna', 'normal', 'Long words use "more," not "-er."', '長い語は -er ではなく more を使うの。']] },
    ['anna', 'angry', 'A ranking has only one winner. But people are not numbers.', '順位には勝者が一人しかいない。……でも人は、数字じゃない。'],
  ],
  g2u6boss: {
    pre: [
      { bg: 'mute', cast: [['anna', 0.5, 'angry']] },
      ['anna', 'normal', 'The Hierarchy. It ranks everything, and crushes those at the bottom.', '〈序列体 ヒエラルキー〉。すべてに順位を付け、下位の者を押しつぶす。'],
      ['anna', 'angry', 'I\'m as strong as anyone here.', '私は、ここにいる誰とも同じだけ強い。'],
    ],
    post: [
      { bg: 'school', cast: [['anna', 0.5, 'smug']] },
      ['anna', 'smug', 'The best presentation is the one that is true.', '最高の発表とは、本当のことを語ったものよ。'],
    ],
  },
  g2sa2intro: [
    { bg: 'mute', song: 'gate', cast: [['chen', 0.5, 'normal']] },
    ['narr', '', 'December. A great wall surrounded the city like a fortress, with ranks of enemies at every level.', '十二月。巨大な壁が、城塞のように街を囲んだ。階級ごとに敵が並んでいる。'],
    ['chen', 'normal', 'The theme is "My School and School Life." Present your school, your friends, and your days, in English.', 'お題は "My School and School Life"。学校、友だち、日々のことを、英語で発表しなさい。'],
    ['chen', 'think', 'Seventy-eight percent correct or more, and total power of two hundred two or more. This term\'s grammar, plus the last term.', '条件は正答率78％以上、力の総量202以上。今学期の文法に、前学期の範囲も加わるわ。'],
    ['chen', 'smug', 'Go.', '行きなさい。'],
  ],
  g2bigboss2: {
    pre: [
      { bg: 'boss', cast: [['chen', 0.2, 'angry'], ['jun', 0.42, 'angry'], ['anna', 0.64, 'angry'], ['eddy', 0.86, 'angry']] },
      ['narr', '', 'At the top of the fortress, a king sat on a throne built from rankings.', '城塞の頂。順位でできた玉座に、王が座っていた。'],
      ['jun', 'angry', 'Lord Superior. The fourth rank of the Silence. He decides who is better and who is worse.', '〈序列卿 スーペリア〉。沈黙の第四位階。誰が上で誰が下かを決める。'],
      ['chen', 'normal', 'My brother\'s notebook was found here. In it, he wrote: "No one is above another."', 'ここで、兄の手帳が見つかった。そこにはこう書いてあった。「誰も、他の誰かの上にはいない」と。'],
      ['eddy', 'angry', 'Then let\'s prove it.', 'なら、それを証明しよう。'],
    ],
    post: [
      { bg: 'dawn', cast: [['chen', 0.5, 'think']] },
      ['narr', '', 'The throne crumbled. In the ashes lay a worn notebook. The last page was torn.', '玉座が崩れた。灰の中に、擦り切れた手帳。……最後の一頁は、破り取られていた。'],
      ['chen', 'think', 'The missing page. Someone took it. The true Silence has it.', '欠けた最後の一頁。……誰かが持ち去った。真の沈黙が、持っている。'],
    ],
  },
  g2term2end: [
    { bg: 'winter', song: 'winter', cast: [['eddy', 0.16, 'smug'], ['jun', 0.38, 'normal'], ['riko', 0.62, 'think'], ['anna', 0.84, 'normal']] },
    ['narr', '', 'The first snow of December. In the Agency, Chen opened her brother\'s notebook for the first time in ten years.', '十二月の初雪。機関の一室で、チェンは十年ぶりに兄の手帳を開いた。'],
    ['chen', 'think', 'He wrote: "The Silence is not an enemy. It is a wound." I don\'t know what it means yet.', '兄はこう書いていた。「沈黙は敵ではない。傷だ」。……意味は、まだ分からない。'],
    ['jun', 'normal', 'Next term: the passive voice. Things done to people, and by whom. It will be about the wound.', '三学期は受け身。何かが誰かに「される」文。……傷の話になる。'],
    ['anna', 'normal', 'I\'ll prepare the operations.', '作戦は、私が組んでおく。'],
    ['narr', '', 'Second Year, Term Two. "The Crumbling Order." The end.', '2年2学期「崩れゆく秩序」 ― 完'],
  ],
};
