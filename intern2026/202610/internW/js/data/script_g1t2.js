// ============================================================
//  1年2学期「雑音の秋」の会話。すべてのセリフを英語で読み上げ、下に日本語を出す
// ============================================================
import { R } from './q.js?v=41';

export const SCRIPTS = {
  u5intro: [
    { bg: 'gate', song: 'talk', cast: [['riko', 0.5, 'think']] },
    ['narr', '', 'September. A harsh noise began to mix into the air of Yunagi City.', '九月。夕凪市の空気に、耳ざわりな雑音が混じりはじめた。'],
    ['riko', 'think', 'A message from my brother. The fog is in Honolulu, too.', '兄から通信。……ホノルルにも、霧が出てる。'],
    { bg: 'hawaii', song: 'hawaii', cast: [['riko', 0.28, 'normal'], ['fumiya', 0.72, 'smug']] },
    ['fumiya', 'smug', 'Hey, Riko. Long time no see.', 'よう、理子。久しぶり。'],
    ['fumiya', 'normal', 'The fog here is nasty. It eats only the "s" from sentences about other people.', 'こっちの霧はタチが悪い。人のことを話す文から、s だけを喰っていく。'],
    ['riko', 'think', '"He lives" becomes "He live." The third person singular "s."', 'He lives が He live に……三人称単数の s。'],
    ['fumiya', 'smug', 'He surfs. She dances. Don\'t drop the "s."', 'He surfs. She dances. s を落とすなよ。'],
    { q: R('eddy', 'Does Fumiya surf?', ['Yes, he does.', 'Yes, he do.', 'Yes, he is.'], 0, '3sg-q', { 1: '3sg-q', 2: '3sg-q' }, '文也はサーフィンをするのか？'),
      ok: [['fumiya', 'smug', 'Right.', 'そういうこと。']],
      ng: [['riko', 'normal', 'A "does" question gets a "does" answer. Not "he do."', 'Does で聞かれたら does で答える。he do にはならない。']] },
    ['fumiya', 'normal', 'I\'ll back you up over the line. ...Ready, rookie?', '回線越しに手を貸す。……行けるか、新人。'],
  ],
  u5boss: {
    pre: [
      { bg: 'mute', cast: [['riko', 0.28, 'angry'], ['fumiya', 0.72, 'normal']] },
      ['fumiya', 'normal', 'The Lost S. It steals the third person "s," and with it, the power to talk about others.', '〈欠落体 ロスト・エス〉。三人称の s を奪って、他人を語る力を消す。'],
      ['riko', 'angry', 'My brother lives in Hawaii. He surfs. I\'ll take it all back.', '兄はハワイに住んでる。サーフィンをする。……全部、取り返す。'],
    ],
    post: [
      { bg: 'hawaii', cast: [['riko', 0.28, 'normal'], ['fumiya', 0.72, 'smug']] },
      ['fumiya', 'smug', 'Nice work.', 'やるじゃん。'],
      ['fumiya', 'normal', 'Take care of Riko for me. She always acts tough.', '理子をよろしくな。あいつ、強がるからさ。'],
      ['riko', 'angry', 'You don\'t need to say that.', '……余計なこと言わないで。'],
    ],
  },
  u6intro: [
    { bg: 'yose', song: 'talk', cast: [['eddy', 0.28, 'smug'], ['jun', 0.72, 'think']] },
    ['narr', '', 'October. The school festival. A rakugo stage stood in the gym, for a show in English.', '十月。文化祭。体育館に、英語落語の高座が組まれていた。'],
    ['eddy', 'smug', 'I like rakugo. Watch me.', '落語が好きだ。見てろ。'],
    ['jun', 'think', 'Eddy, on the stage? Are you serious?', 'エディが高座に？ ……正気か。'],
    ['eddy', 'normal', 'Japanese arts are my pride. I\'ll make them laugh.', '和の芸は、俺の誇りだ。笑わせてみせる。'],
    ['narr', '', 'Just before the show, every seat card was rewritten. "My" became "me." "His" became "him." The audience stood frozen in front of seats with no owner.', '開演直前。客席の札がすべて書き換わった。my は me に、his は him に。持ち主の分からない席の前で、観客が立ち尽くす。'],
    ['jun', 'angry', 'The pronouns are mirrored. Whose seat is whose, who\'s talking to whom... it\'s all a mess.', '代名詞が鏡写しにされてる。誰の席か、誰に話しているのか――全部ぐちゃぐちゃだ。'],
    { q: R('jun', 'Whose seat is this?', ["It's mine.", "It's me.", "It's my."], 0, 'whose', { 1: 'whose', 2: 'whose' }, 'この席は誰のだ？'),
      ok: [['jun', 'smug', 'Right. "Mine" means "my one." Precise.', 'mine は「私のもの」。正確だ。']],
      ng: [['jun', 'normal', '"Mine" means "my one." "Me" means the person, not the thing.', '「私のもの」は mine。me は「私を」だ。']] },
  ],
  u6boss: {
    pre: [
      { bg: 'mute', cast: [['jun', 0.28, 'angry'], ['eddy', 0.72, 'angry']] },
      ['jun', 'normal', 'The Mirror. It swaps "I" and "me," "my" and "mine," and melts the line between you and others.', '〈鏡像体 ミラー〉。I と me、my と mine を入れ替えて、自分と他人の境界を溶かす。'],
      ['eddy', 'angry', 'Look at me.', '……俺を見ろ。'],
    ],
    post: [
      { bg: 'yose', cast: [['eddy', 0.3, 'happy'], ['jun', 0.7, 'smug']] },
      ['narr', '', 'The curtain rose. Eddy\'s English rakugo made the whole audience laugh.', '幕が上がる。エディの英語落語は――客席を、確かに笑わせた。'],
      ['eddy', 'happy', 'Thank you, everyone.', '……ありがとう。'],
      ['jun', 'smug', 'Not bad.', '……悪くなかった。'],
    ],
  },
  u7intro: [
    { bg: 'uk', song: 'uk', cast: [['anna', 0.5, 'normal']] },
    ['anna', 'normal', 'Are you watching? This is London.', '見えてる？ ここがロンドンよ。'],
    ['anna', 'think', 'We planned a live tour with a local partner. But... look.', '現地の協力者と、ライブで街を案内する予定だった。……でも、見て。'],
    ['narr', '', 'London on the screen had stopped. The walking people, the running buses, even the hands of the clock.', '画面の中のロンドンは、止まっていた。歩く人も、走るバスも、時計の針さえ。'],
    ['anna', 'angry', 'The present progressive has been stolen. A city that can\'t describe its motion can\'t move.', '「今、している」を表す文――現在進行形が奪われてる。動きを語れない街は、動けなくなる。'],
    { q: R('anna', 'What are you doing now?', ["I'm watching the tour.", 'I watch the tour.', "I'm watch the tour."], 0, 'prog', { 1: 'prog', 2: 'prog' }, '今、何をしている？'),
      ok: [['anna', 'smug', 'Copy that. "Be" plus "-ing." Accurate.', '受信。be動詞＋ing、正確ね。']],
      ng: [['anna', 'normal', 'For what you are doing now, use "be" plus "-ing."', '今していることは、be動詞＋ing。']] },
  ],
  u7boss: {
    pre: [
      { bg: 'mute', cast: [['anna', 0.5, 'angry']] },
      ['anna', 'normal', 'The Freeze. It freezes the progressive, and turns the world into a single photo.', '〈停止者 フリーズ〉。進行形を凍らせて、世界を一枚の写真にする。'],
      ['anna', 'angry', 'The city is waking up. Keep going!', '街が動き出してる。続けて！'],
    ],
    post: [
      { bg: 'uk', cast: [['anna', 0.5, 'smug']] },
      ['narr', '', 'The hands began to move. Over the line, the bell of the clock tower rang out.', '針が動きだす。回線越しに、時計塔の鐘が響いた。'],
      ['anna', 'smug', 'What a view.', '……いい景色ね。'],
      ['anna', 'normal', 'The next operation is already planned.', '次の作戦は、もう組んである。'],
    ],
  },
  u8intro: [
    { bg: 'school', song: 'talk', cast: [['eddy', 0.5, 'normal']] },
    ['narr', '', 'November. In a global studies class, Eddy stood in front of everyone.', '十一月。国際理解の授業で、エディが前に立った。'],
    ['eddy', 'normal', 'I want to help children in the world.', '世界の子どもたちを助けたい。'],
    ['eddy', 'think', 'Some children in the world walk a long way every day just to get water. I don\'t want to forget that.', '世界には、水を汲むために毎日長い道を歩く子どもたちがいる。……俺は、それを忘れたくない。'],
    ['narr', '', 'At that moment, "want to" disappeared from the classroom. The light drained from the students\' eyes.', 'その瞬間、教室から「～したい」が消えた。生徒たちの目から、光が抜けていく。'],
    { cast: [['eddy', 0.28, 'angry'], ['riko', 0.72, 'angry']] },
    ['riko', 'angry', 'What do you want to do? ...No one can answer.', '何がしたい？ ……誰も、答えられない。'],
    { q: R('riko', 'What do you want to do?', ['I want to stop the Mute.', 'I want stop the Mute.', 'Yes, I want.'], 0, 'want-to', { 1: 'want-to', 2: 'want-to' }, 'あなたは、何がしたい？'),
      ok: [['riko', 'smug', 'That\'s what I wanted to hear.', '……それが聞きたかった。']],
      ng: [['riko', 'normal', 'After "want to," use the base form of the verb.', 'want to のあとは、動詞の原形。']] },
  ],
  u8boss: {
    pre: [
      { bg: 'mute', cast: [['eddy', 0.28, 'angry'], ['riko', 0.72, 'normal']] },
      ['eddy', 'angry', 'The Wantless. It eats people\'s wishes, and turns them into people who do nothing.', '〈渇望喰い ウォントレス〉。人の「～したい」を喰って、何もしない人間に変える。'],
      ['eddy', 'angry', 'I want to fight. That\'s my choice.', '戦いたい。……これは、俺の意思だ。'],
    ],
    post: [
      { bg: 'school', cast: [['eddy', 0.28, 'smug'], ['riko', 0.72, 'normal']] },
      ['eddy', 'smug', 'You look tired. Good job.', '疲れた顔してるな。よくやった。'],
      ['riko', 'smug', 'So do you.', '……あなたもね。'],
    ],
  },
  sa2intro: [
    { bg: 'mute', song: 'gate', cast: [['chen', 0.5, 'normal']] },
    ['narr', '', 'The end of the second term. A wall of noise blocked the sky over the city.', '二学期の終わり。雑音の壁が、街の空を塞いだ。'],
    ['chen', 'normal', 'The theme is "My Hero." Can you talk about the person you look up to, in English?', 'お題は "My Hero"。あなたが追いかける人を、英語で語れるか。'],
    ['chen', 'think', 'Seventy-three percent correct or more, and total power of one hundred fifteen or more. Thicker than the last wall.', '条件は正答率73％以上、力の総量115以上。……一学期より、確実に厚い。'],
    ['chen', 'smug', 'Show me.', '見せて。'],
  ],
  bigboss2: {
    pre: [
      { bg: 'boss', cast: [['anna', 0.2, 'normal'], ['jun', 0.5, 'angry'], ['chen', 0.8, 'angry']] },
      ['narr', '', 'Beyond the wall stood a tower of countless loudspeakers, pouring out a deafening noise.', '壁の向こう。無数の拡声器が積み上がった塔から、耳をつんざく雑音が流れ続けている。'],
      ['jun', 'angry', 'The Duke of Noise, Static. The second rank of the Silence. He doesn\'t erase voices. He buries meaning in noise.', '〈雑音公 スタティック〉。沈黙の第二位階。声を消すんじゃない――雑音で、意味を埋め尽くす。'],
      ['anna', 'normal', 'All units, ready.', '全員、配置について。'],
      ['chen', 'angry', 'Cut through it with every grammar point from this term.', 'この学期の文法、すべてで切り裂きなさい。'],
    ],
    post: [
      { bg: 'winter', cast: [['riko', 0.25, 'think'], ['chen', 0.72, 'normal']] },
      ['narr', '', 'The noise stopped. A quiet, real quiet, came back.', '雑音が途切れた。静かな――本物の静けさが、戻ってくる。'],
      ['chen', 'normal', 'Well done.', '……よくやったわ。'],
      ['riko', 'think', 'Hush, Static... The Silence has ranks. What is at the very top?', 'ハッシュ、スタティック……沈黙には位階がある。いちばん上には、何がいるの？'],
      ['chen', 'think', 'The King of Silence. ...We will meet him in winter.', '〈沈黙の王〉。……冬に、会うことになる。'],
    ],
  },
  term2end: [
    { bg: 'winter', song: 'winter', cast: [['eddy', 0.2, 'smug'], ['jun', 0.5, 'normal'], ['chen', 0.8, 'normal']] },
    ['narr', '', 'December. The first snow fell on the city.', '十二月。街に初雪が舞った。'],
    ['eddy', 'smug', 'I like winter, too.', '冬も悪くない。'],
    ['jun', 'normal', 'Next term is the past tense. If you can\'t talk about the past, your memories get eaten too.', '三学期は過去形だ。……過ぎたことを語れなければ、記憶ごと喰われる。'],
    ['chen', 'normal', 'See you next year.', 'また来年。'],
    ['narr', '', 'First Year, Term Two. "The Autumn of Noise." The end.', '1年2学期「雑音の秋」 ― 完'],
  ],
};
