// ============================================================
//  3年3学期「願いのことば」の会話と、物語の結末。すべてのセリフを英語で読み上げ、下に日本語を出す
// ============================================================
import { R } from './q.js?v=64';

export const SCRIPTS = {
  g3u6intro: [
    { bg: 'sg', song: 'uk', cast: [['chen', 0.5, 'normal']] },
    ['narr', '', 'January. A campaign about being global citizens. Children from many countries, standing under one sky.', '一月。地球市民をテーマにしたキャンペーン。たくさんの国の子どもたちが、ひとつの空の下に立っていた。'],
    ['chen', 'normal', 'My brother told me the way to the deepest Silence. "Bring words that wish," he said.', '兄が、沈黙の最奥への道を教えてくれた。「願いのことばを持ってきて」と。'],
    ['chen', 'think', '"I wish I could." "If I were..." Words for things that are not true yet. That is the language of hope.', 'I wish I could。If I were ～。まだ本当ではないことを語ることば。……それが、希望のことば。'],
    { q: R('chen', 'What would you do if you were me?', ['I would tell him the truth.', 'I will tell him the truth.', 'I told him the truth.'], 0, 'if-were', { 1: 'if-were', 2: 'if-were' }, 'もしあなたが私だったら、どうする？'),
      ok: [['chen', 'smug', 'Yes. "Would" is the sound of a wish.', 'そう。would は、願いの音よ。']],
      ng: [['chen', 'normal', 'For a wish, use "would," not "will."', '願いには will ではなく would を使うの。']] },
    ['chen', 'angry', 'But the Mute is taking all the wishes. People have stopped dreaming.', 'ミュートが、あらゆる願いを奪っている。人々は、夢を見るのをやめてしまった。'],
  ],
  g3u6boss: {
    pre: [
      { bg: 'mute', cast: [['chen', 0.5, 'angry']] },
      ['chen', 'normal', 'The Wish Eater. It eats the wishes in every heart, and leaves only "it can\'t be helped."', '〈願い喰い ウィッシュイーター〉。人の心の願いを喰い、「仕方ない」だけを残す。'],
      ['chen', 'angry', 'I wish I could have told you. And now I can.', '伝えられたらよかった、と思っていた。……今なら、伝えられる。'],
    ],
    post: [
      { bg: 'sg', cast: [['chen', 0.5, 'smug']] },
      ['chen', 'smug', 'A wish is the first step toward the horizon.', '願いは、地平線への第一歩よ。'],
    ],
  },
  g3sa3intro: [
    { bg: 'mute', song: 'gate', cast: [['chen', 0.5, 'normal']] },
    ['narr', '', 'March. The last wall. A wall made of every unsaid word in the world, blocking the road to the Silence\'s heart.', '三月。最後の壁。世界じゅうの「言えなかったことば」でできた壁が、沈黙の心臓への道を塞ぐ。'],
    ['chen', 'normal', 'The theme is "Let\'s Have a Mini Debate." Say what you think, and say why. And listen to the other side.', 'お題は "Let\'s Have a Mini Debate"。考えを述べ、理由を述べ、そして相手の声を聞く。'],
    ['chen', 'think', 'Eighty percent correct or more, and total power of three hundred eighteen or more. Three years of words stand here.', '条件は正答率80％以上、力の総量318以上。……三年間のことばが、ここに並んでいる。'],
    ['chen', 'smug', 'You are ready. I believe that.', 'あなたは、準備ができている。……そう信じてる。'],
  ],
  g3finalboss: {
    pre: [
      { bg: 'boss', song: 'bigboss', cast: [['eddy', 0.14, 'angry'], ['jun', 0.36, 'angry'], ['chen', 0.58, 'angry'], ['riko', 0.78, 'angry'], ['anna', 0.94, 'angry']] },
      ['narr', '', 'The deepest place of the Silence. There was no floor, no sky. Only unsaid words, drifting like snow.', '沈黙の最奥。床も空もない。言えなかったことばだけが、雪のように漂っていた。'],
      ['chen', 'angry', 'The Great Silence. The wound that formed when ten years of wishes went unheard.', '〈沈黙の本体〉。十年分の願いが、誰にも聞かれなかったときにできた、傷。'],
      ['eddy', 'angry', 'Then we listen. We say every word back to it.', 'なら、聞いてやる。……ことばを全部、返してやる。'],
      ['jun', 'angry', 'Every grammar point of the past three years. Use all of them.', '三年分の文法を、すべて使え。'],
      ['anna', 'normal', 'All units, final operation. Ready.', '全員、最終作戦。配置完了。'],
      ['riko', 'angry', 'We are the Speakers. And we are not afraid of silence.', '私たちは話者。……沈黙を、恐れない。'],
    ],
    post: [
      { bg: 'dawn', cast: [['chen', 0.5, 'surprised']] },
      ['narr', '', 'The Silence trembled. And it began to speak. Not with noise, but with a young man\'s voice.', '沈黙が震えた。そして、話しはじめた。――ノイズではなく、若い男の声で。'],
      ['chen', 'surprised', 'Ren...', '……兄さん。'],
    ],
  },
  g3finalend: [
    { bg: 'dawn', song: 'ending', cast: [['chen', 0.5, 'sad']] },
    ['narr', '', 'In the light, the Silence unraveled into words, thousands of them, rising like birds into the dawn sky.', '光の中で、沈黙はことばへとほどけていった。何千ものことばが、鳥のように明け方の空へ昇っていく。'],
    ['chen', 'sad', 'Brother. I wish I could have told you... that I was not angry. I was only afraid.', '兄さん。……伝えたかった。怒っていたんじゃない。ただ、怖かっただけなんだって。'],
    ['chen', 'happy', 'If I had been braver, I would have gone with you.', 'もっと勇気があったら、あなたと一緒に行ったのに。'],
    ['narr', '', 'A warm voice answered. "Thank you, Mei. I heard you." Then the voice became light, and the light became morning.', 'あたたかい声が答える。「ありがとう、メイ。ちゃんと、聞こえたよ」。声は光になり、光は朝になった。'],
    { cast: [['eddy', 0.14, 'smug'], ['jun', 0.36, 'smug'], ['chen', 0.58, 'happy'], ['riko', 0.78, 'happy'], ['anna', 0.94, 'happy']] },
    ['eddy', 'smug', 'We did it.', 'やったな。'],
    ['jun', 'smug', 'Not bad. Not bad at all.', '……悪くない。まったく、悪くない。'],
    ['riko', 'happy', 'What will you do now?', 'これから、どうするの？'],
    ['chen', 'happy', 'I will teach. Words that can reach people. Words that stay.', '教えるわ。人に届くことばを。残ることばを。'],
    ['anna', 'normal', 'The next operation is already planned.', '次の作戦は、もう組んである。'],
    ['narr', '', 'The horizon is not the end of the world. It is the place where the next words begin.', '地平線は、世界の果てじゃない。次のことばが始まる場所だ。'],
    ['narr', '', 'TRANSCEND HORIZON. The end.', 'TRANSCEND HORIZON ― 完'],
  ],
};
