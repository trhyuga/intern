// ============================================================
//  1年3学期「凍てつく記憶」の会話と、1年の結末。すべてのセリフを英語で読み上げる
// ============================================================
import { R } from './q.js?v=16';

export const SCRIPTS = {
  u9intro: [
    { bg: 'winter', song: 'winter', cast: [['riko', 0.5, 'think']] },
    ['narr', '', 'January. After winter vacation, something felt wrong in the classroom.', '一月。冬休み明けの教室は、どこかおかしかった。'],
    ['riko', 'think', 'No one can talk about their winter vacation. "Went." "Ate." The past tense is gone, along with their memories.', '誰も、冬休みのことを話せない。「行った」「食べた」――過去形が、記憶ごと消えてる。'],
    { cast: [['riko', 0.28, 'think'], ['chen', 0.72, 'normal']] },
    ['chen', 'normal', 'I went back to Canada. I saw my family.', 'カナダに帰っていたわ。家族に会ってきた。'],
    ['chen', 'think', 'There was fog there too. Those who can\'t talk about their past lose who they were.', '向こうにも霧が出ていた。……過去を語れない者は、自分が何者だったかも失う。'],
    { q: R('chen', 'Did you enjoy your winter vacation?', ['Yes, I did.', 'Yes, I do.', 'Yes, I enjoyed.'], 0, 'past-q', { 1: 'past-q', 2: 'past-q' }, '冬休みは楽しめた？'),
      ok: [['chen', 'smug', 'Good. Answer a "did" question with "did."', '過去の質問には did で返す。それでいい。']],
      ng: [['chen', 'normal', 'Again. When the question uses "did," answer with "did."', 'Did で聞かれたら、did で答えなさい。']] },
    { cast: [['jun', 0.5, 'think']] },
    ['jun', 'think', 'Regular verbs take "-ed." But "go" becomes "went," "eat" becomes "ate"... The irregular ones, we take back one by one.', '規則動詞は -ed。だが go → went、eat → ate……不規則なやつは、一つずつ取り返すしかない。'],
  ],
  u9boss: {
    pre: [
      { bg: 'mute', cast: [['chen', 0.28, 'angry'], ['eddy', 0.72, 'angry']] },
      ['chen', 'angry', 'Amnesia. It steals the past tense, and erases yesterday itself.', '〈忘却体 アムネジア〉。過去形を奪って、昨日そのものを消す。'],
      ['eddy', 'angry', 'I remember. We fought together.', '覚えてる。俺たちは一緒に戦った。'],
    ],
    post: [
      { bg: 'winter', cast: [['riko', 0.5, 'normal']] },
      ['riko', 'normal', 'I remember everything now.', '……全部、思い出した。'],
      ['riko', 'think', 'Deep inside the stolen memories, there was a place I didn\'t know. This city, ten years ago.', '消された冬休みの記憶の奥に、知らない景色があった。十年前の、この街。'],
    ],
  },
  u10intro: [
    { bg: 'school', song: 'talk', cast: [['anna', 0.5, 'think']] },
    ['narr', '', 'February. The year was coming to an end. The video of the chorus contest was covered in noise.', '二月。一年の終わりが近づく。合唱コンクールの記録映像が、ノイズにまみれていた。'],
    ['anna', 'think', 'Us, in the video... "was" and "were" have fallen out. The memories are losing their shape.', '映像の中の私たち……was と were が抜け落ちて、思い出が形を失ってる。'],
    { cast: [['anna', 0.28, 'normal'], ['eddy', 0.72, 'smug']] },
    ['eddy', 'smug', 'We were great. I was happy.', '俺たちは最高だった。俺は、うれしかった。'],
    { q: R('anna', 'What were you doing at the contest?', ['I was singing.', 'I am singing.', 'I sang singing.'], 0, 'past-prog', { 1: 'past-prog', 2: 'past-prog' }, 'コンクールのとき、何をしていた？'),
      ok: [['anna', 'smug', 'Copy that. Record restored. "Was" plus "-ing." Accurate.', '記録、復元。was ＋ ing、正確ね。']],
      ng: [['anna', 'normal', 'For "what you were doing then," use "was" or "were" plus "-ing."', '「そのとき～していた」は was / were ＋ ing。']] },
    { cast: [['jun', 0.5, 'normal']] },
    ['jun', 'normal', '"There was." "There were." What was there, is a memory too.', 'There was ～、There were ～。そこに何があったか――それも記憶だ。'],
  ],
  u10boss: {
    pre: [
      { bg: 'mute', cast: [['anna', 0.28, 'angry'], ['jun', 0.72, 'angry']] },
      ['jun', 'angry', 'The Archive. It seals the past in a block of ice, so no one can ever tell it again.', '〈凍結記録 アーカイヴ〉。過去を一枚の氷に閉じこめて、二度と語らせない。'],
      ['anna', 'angry', 'There were many good days. Don\'t take them!', 'いい日は、たくさんあった。……奪わせない！'],
    ],
    post: [
      { bg: 'school', cast: [['anna', 0.5, 'smug']] },
      ['anna', 'smug', 'It was a good year.', '……いい一年だったわね。'],
    ],
  },
  sa3intro: [
    { bg: 'mute', song: 'gate', cast: [['chen', 0.5, 'normal']] },
    ['narr', '', 'March. The tallest wall yet rose into the sky over Yunagi City.', '三月。夕凪市の空に、これまででいちばん高い壁が立った。'],
    ['chen', 'normal', 'The theme is "My Favorite Event This Year." Can you talk about the moment that stayed with you most?', 'お題は "My Favorite Event This Year"。この一年で、いちばん心に残った出来事を語れるか。'],
    ['chen', 'think', 'Seventy-six percent correct or more, and total power of one hundred thirty-five or more. Everything so far will be tested.', '条件は正答率76％以上、力の総量135以上。……ここまでの全部が試される。'],
    ['chen', 'smug', 'You came this far.', 'ここまで来たのよ、あなたは。'],
  ],
  bigboss3: {
    pre: [
      { bg: 'boss', song: 'bigboss', cast: [['eddy', 0.14, 'angry'], ['jun', 0.38, 'angry'], ['chen', 0.62, 'angry'], ['riko', 0.86, 'angry']] },
      ['narr', '', 'At the very back of the wall, on a soundless throne, sat the King.', '壁の最奥。音のない玉座に、王がいた。'],
      ['chen', 'angry', 'The King of Silence. The thing at the center of the Great Silence, ten years ago.', '〈沈黙の王〉。十年前の大沈黙――その中心にいたもの。'],
      ['riko', 'surprised', 'Ten years ago...? Ms. Chen, you knew about this...', '十年前……？ 先生、あなたはそれを――'],
      ['chen', 'angry', 'Later. Hit it with every word from this whole year.', '話はあと。一年分のことばを、すべて叩きこむ。'],
      ['eddy', 'angry', 'Let\'s go, everyone.', '行くぞ、全員。'],
    ],
    post: [
      { bg: 'dawn', cast: [['chen', 0.5, 'think']] },
      ['narr', '', 'The King crumbled. But his voice was laughing. "I am only a fragment. When spring comes, the true Silence will wake."', '王が崩れる。だが、その声は笑っていた――「我は欠片にすぎぬ。春が来れば、真の沈黙が目を覚ます」'],
      ['chen', 'think', 'It\'s not over yet.', '……まだ、終わりじゃない。'],
    ],
  },
  term3end: [
    { bg: 'gate', song: 'ending', cast: [['eddy', 0.14, 'smug'], ['jun', 0.38, 'normal'], ['anna', 0.62, 'smug'], ['riko', 0.86, 'normal']] },
    ['narr', '', 'The end of March. The cherry buds were beginning to swell.', '三月の終わり。桜のつぼみが、ふくらみはじめていた。'],
    ['riko', 'normal', 'Ms. Chen never told us about ten years ago. But someday, I\'ll get the truth out of her.', '十年前のこと、先生は話してくれなかった。……でも、いつか必ず聞き出す。'],
    ['jun', 'smug', 'Second year: infinitives, comparisons, the passive voice. The enemies get longer, and so do the sentences.', '二年は不定詞、比較、受け身。……敵も、文も、長くなる。'],
    ['anna', 'normal', 'I\'ve already planned operations for the whole second year.', '作戦表は、もう二年生のぶんまで組んであるわ。'],
    ['eddy', 'smug', 'I\'m ready.', 'いつでも行ける。'],
    { cast: [['chen', 0.5, 'smug']] },
    ['chen', 'smug', 'You did well this year.', 'この一年、よくやったわ。'],
    ['narr', '', 'TRANSCEND HORIZON. Part One, "The First Year." The end.', 'TRANSCEND HORIZON 第一部「一年」 ― 完'],
  ],
};
