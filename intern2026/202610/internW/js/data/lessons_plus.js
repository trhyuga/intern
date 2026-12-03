// ============================================================
//  レッスンの本編（初めて習う人にも分かるように、意味 → 語順 → 作り方の手順 → よくある間違い の順で説明する）
//  LP[キー] = { what: 「これは何のための形か」, steps: [[見出し, 説明, [[例文, 日本語], ...]], ...] }
//  例文の [ ] は黒板で色が付く（変わるところ・ポイント）
//  キーは lessons.js と同じ（各パートの最初の出題範囲）
// ============================================================
export const LP = {
  // ================= 1年1学期 =================
  'g1u0.p1': { what: 'はじめて会った人とのあいさつは、文法ではなく「決まったセット」で覚えます。聞かれた言い方に、そろった言い方で返せば会話は止まりません。', steps: [
    ['まず「聞かれ方」と「返し方」をセットで', 'Nice to meet you.（はじめまして）には、too を付けて Nice to meet you, [too].（こちらこそ）と返す。How are you?（元気？）には I\'m [good], thanks.（元気だよ、ありがとう）。', [['Nice to meet you. — Nice to meet you, [too].', 'はじめまして。―こちらこそ。'], ['How are you? — I\'m [fine], thank you.', '元気？―元気です、ありがとう。']]],
    ['場面ごとに言い方が決まっている', '朝は Good [morning].、別れるときは See you.、お礼には Thank you.→ You\'re [welcome].。場面と言い方の対応を、そのまま覚えるのがコツ。', [['Good [morning]. / Good [night].', 'おはよう。／おやすみ。'], ['Thank you. — You\'re [welcome].', 'ありがとう。―どういたしまして。']]]] },
  'g1u0.p2': { what: '「私は犬が好きです」「私は泳げます」のように、自分のことを言う最初の文です。英語は日本語と語順がちがいます。', steps: [
    ['語順：日本語と英語はちがう', '日本語は「私は／犬が／好きです」で、動詞が最後。英語は「だれが→どうする→何を」の順で、動詞が真ん中に来る。I（私は）→ like（好き）→ dogs（犬を）。', [['I [like] dogs.', '私は犬が好きです。（I＋動詞＋もの）'], ['I [play] tennis.', '私はテニスをします。']]],
    ['can を入れると「できる」', '動詞の前に can を置くと「～できる」。can のあとの動詞は、形を変えずそのまま。', [['I [can] swim.', '私は泳げます。'], ['Do you like sushi? — Yes, I [do].', 'すしは好き？―はい、好きです。（聞かれた Do で返す）']]],
    ['1つの文に動詞は1つ', 'like は「好き」を表す動詞。だから am / is / are は入れない。I am like ～ のように動詞を2つ並べない。', [['× I am like dogs.', '動詞が2つで文がこわれる'], ['○ I like dogs.', '動詞は like の1つだけ']]]] },
  'g1u1.p1': { what: '自己紹介の文です。「～です」と「～が好きです」は、使う動詞がちがいます。', steps: [
    ['「～です」は be動詞（I のときは am）', '名前・出身・年齢・気持ちなど「何者か・どんな状態か」を言うときは be動詞。I のあとは am。短くして I\'m とも言う。', [['I [am] Eddy.', '私はエディです。'], ['I [am] from South Africa.', '私は南アフリカ出身です。'], ['I\'m twelve.', '私は12歳です。']]],
    ['「～が好き・～する」は一般動詞', 'like / play / have など「動き・好み」を表す語が一般動詞。I のあとにそのまま置く。', [['I [like] daifuku.', '私は大福が好きです。'], ['I [play] rugby.', '私はラグビーをします。']]],
    ['混ぜてはいけない', 'be動詞（am）と一般動詞（like）を同じ文に入れない。am が必要かどうかは、「～です」なのか「～する・好き」なのかで決まる。', [['× I am like daifuku.', '「です」と「好き」が混ざっている'], ['○ I like daifuku.', '好きなら like だけ']]]] },
  'g1u1.p2': { what: '相手に「～しますか？」とたずねる文（疑問文）と、その答え方です。', steps: [
    ['作り方：文の頭に Do を足すだけ', '「あなたはアニメが好きです」を疑問文にするには、文の最初に Do を足す。ほかの語の順番は変えず、最後は ? にする。', [['You like anime. → [Do] you like anime[?]', 'アニメが好きです。→ 好きですか？']]],
    ['答え方：聞かれた Do で返す', 'Do you ～? には Yes, I [do]. / No, I [don\'t]. で答える。am や like では返さない。', [['Do you play tennis? — Yes, I [do].', 'テニスをしますか。―はい、します。'], ['Do you like natto? — No, I [don\'t].', '納豆は好きですか。―いいえ、好きではありません。']]],
    ['否定文：動詞の前に don\'t', '「～しません」は、動詞の前に do not（短く don\'t）を置く。I [don\'t] like snakes.（私はヘビが好きではありません）。', [['I [do not] play baseball.', '私は野球をしません。']]]] },
  'g1u1.p3': { what: '「あなたは～ですか？」と状態をたずねる文です。be動詞を使う文は、Do を使わず be動詞を動かします。', steps: [
    ['作り方：be動詞を文の頭へ（順番を入れかえる）', 'You [are] hungry.（おなかがすいている）→ [Are] you hungry?（すいていますか）。be動詞と主語の順番を入れかえるだけ。', [['You are hungry. → [Are] you hungry[?]', '主語と be動詞を入れかえる']]],
    ['答え方：be動詞で返す', 'Are you ～? には Yes, I [am]. / No, I\'m [not]. で答える。I のときの be動詞は am。', [['Are you busy? — Yes, I [am].', '忙しいですか。―はい、忙しいです。'], ['Are you a teacher? — No, I\'m [not].', '先生ですか。―いいえ、ちがいます。']]],
    ['否定文：be動詞のあとに not', '「～ではありません」は be動詞のあとに not。I am [not] a teacher.（私は先生ではありません）。', [['I am [not] sleepy.', '私は眠くありません。']]]] },
  'g1u2.p1': { what: '自分と相手以外の「1人」を紹介する文です。男性か女性かで、使う語が変わります。', steps: [
    ['1人の人は he（男性）か she（女性）', '名前のかわりに、男の人は he、女の人は she を使う。このとき be動詞は is。', [['Ms. Chen is from Canada. [She] is our teacher.', 'チェン先生はカナダ出身です。彼女は私たちの先生です。'], ['This is Jun. [He] is my friend.', 'こちらは純です。彼は私の友だちです。']]],
    ['疑問文：is を前に出す', 'He is ～. → [Is] he ～? と、is を文頭に。答えは Yes, he [is]. / No, he [isn\'t].', [['She is a teacher. → [Is] she a teacher[?]', '彼女は先生です。→ 先生ですか。'], ['Is she a teacher? — Yes, she [is].', '先生ですか。―はい、そうです。']]]] },
  'g1u2.p2': { what: '「～できる」「～できない」を言う形です。助動詞 can は、あとの動詞の形を変えません。', steps: [
    ['can ＋ 動詞のそのままの形', '主語が I でも he でも、can は同じ形。あとの動詞は s や ing を付けない原形。', [['I [can] play the guitar.', '私はギターがひけます。'], ['He [can] swim.', '彼は泳げます。（× He can swims）']]],
    ['疑問文と否定文', '疑問文は can を文頭へ：[Can] you swim?。否定文は can のあとに not：I [cannot]（can\'t）swim.。', [['Can you swim? — Yes, I [can]. / No, I [can\'t].', '泳げますか。―はい／いいえ。']]]] },
  'g1u2.p3': { what: '近くのものと遠くのものを指して「これは～です」「あれは～です」と言う文です。', steps: [
    ['近くなら this、遠くなら that', '手の届く近さのものは This is ～.、離れたものは That is ～.。be動詞は is。', [['[This] is my bag.', 'これは私のかばんです。'], ['[That] is a castle.', 'あれは城です。']]],
    ['疑問文と答え方：答えは it', 'Is this ～? は is を前に出す。答えるときは this / that を it に言いかえて Yes, it [is].', [['Is this your pen? — Yes, [it] is.', 'これはあなたのペン？―はい、そうです。']]]] },
  'g1u3.p1': { what: '知りたいことを聞く文（疑問詞の文）です。What は「何」、Who は「だれ」。', steps: [
    ['疑問詞は文のいちばん前', '知りたいことばを文頭に置く。What is this?（これは何？）、Who is that girl?（あの女の子はだれ？）。', [['[What] is this?', 'これは何ですか。'], ['[Who] is that girl?', 'あの女の子はだれですか。']]],
    ['あとは、ふつうの疑問文の語順', '疑問詞のあとは、Do you ～?／Is ～? の語順。What [do you] have in your bag?（かばんの中に何を持っていますか）。', [['[What] do you have in your bag?', 'かばんの中に何を持っていますか。'], ['× What you have in your bag?', 'Do が抜けている']]]] },
  'g1u3.p2': { what: '「どうやって」「いつ」を聞く文です。答えるときも、聞かれたことだけを答えます。', steps: [
    ['How は方法、When は時', 'How do you come to school?（どうやって来る？）→ By bike. / I walk.。When do you practice?（いつ練習する？）→ After school.', [['[How] do you come to school? — By bike.', 'どうやって学校へ来ますか。―自転車で。'], ['[When] do you practice? — After school.', 'いつ練習しますか。―放課後です。']]],
    ['語順は「疑問詞 ＋ do you ～?」', '前のパートと同じ。疑問詞のあとに、do you ＋ 動詞。', [['[When] [do you] play basketball?', 'いつバスケットボールをしますか。']]]] },
  'g1u3.p3': { what: '「どこ？」とたずねる文と、場所を表すことばです。', steps: [
    ['Where は「どこ」', 'Where is the gym?（体育館はどこ？）。Where do you live?（どこに住んでいますか）。', [['[Where] is the gym?', '体育館はどこですか。'], ['[Where] do you live?', 'どこに住んでいますか。']]],
    ['位置のことば：in・on・under・by', 'in は「中に」、on は「上に（くっついて）」、under は「下に」、by は「そばに」。', [['The ball is [in] the box.', 'ボールは箱の中にあります。'], ['The cat is [under] the desk.', 'ねこは机の下にいます。']]]] },
  'g1u4.p1': { what: '「いくつ？」と数をたずねる文と、ものの数え方です。', steps: [
    ['How many ＋ 名詞の複数形', 'How many のうしろの名詞は複数形（s・es を付ける）。How many pen[s] do you have?', [['[How many] pens do you have?', 'ペンは何本持っていますか。'], ['I have three [boxes].', '箱を3つ持っています。（box → boxes）']]],
    ['a と an の使い分け', 'ひとつのものには a。ただし、母音の音（a・i・u・e・o）で始まる語の前では an。', [['[a] dog / [an] apple / [an] egg', '犬／りんご／卵']]]] },
  'g1u4.p2': { what: '時刻をたずねる文と、「何の～？」とたずねる文です。', steps: [
    ['時刻は What time', 'What time is it?（何時ですか）に、It\'s 7:30. と答える。what と time はひとまとまり。', [['[What time] is it? — It\'s 7:30.', '何時ですか。―7時30分です。']]],
    ['What ＋ 名詞で「何の」', 'What のうしろに名詞を続けると「何の～」。What [sport] do you like?（何のスポーツが好き？）。', [['What [color] do you like?', '何色が好きですか。'], ['What [animal] do you like?', '何の動物が好きですか。']]]] },
  'g1u4.p3': { what: '相手に「～して」「～するな」と言う文（命令文）です。主語を言いません。', steps: [
    ['命令文は動詞で始める', '「あなたは」は言わず、動詞の原形から始める。ていねいにしたいときは please を付ける。', [['[Come] here, please.', 'こちらへ来てください。'], ['[Open] the window.', '窓を開けて。']]],
    ['be動詞のときは Be、禁止は Don\'t', 'be動詞の命令は Be ～.（Be careful! 気をつけて）。「～するな」は Don\'t ＋ 動詞の原形。', [['[Be] quiet.', '静かにしなさい。'], ['[Don\'t] run here.', 'ここで走ってはいけません。']]]] },
  // ================= 1年2学期 =================
  'g1u5.p1': { what: '自分とあなた以外の「1人」について、今のことを言う文です。動詞の形が少し変わります。', steps: [
    ['he・she・1人の名前のときは、動詞に s', 'I play tennis. → He play[s] tennis. 主語が 3人称単数（he / she / it / 1人の名前）のとき、動詞のうしろに s を付ける。', [['I play tennis. → Fumiya [plays] tennis.', '私はテニスをする。→ 文也はテニスをする。'], ['I live in Hawaii. → He [lives] in Hawaii.', '私はハワイに住む。→ 彼はハワイに住む。']]],
    ['s の付け方に注意する動詞', 'go → [goes]、watch → [watches]、study → [studies]（y を i にして es）、have → [has]。', [['She [studies] English every day.', '彼女は毎日英語を勉強します。'], ['He [has] a dog.', '彼は犬を飼っています。']]]] },
  'g1u5.p2': { what: '「彼は～しますか？」と3人称単数でたずねる文です。', steps: [
    ['作り方：Does を文頭に、動詞は元の形へ', 'He plays tennis. → [Does] he [play] tennis? s は Does が引き受けるので、動詞の s は消えて原形になる。', [['He plays tennis. → [Does] he [play] tennis[?]', '彼はテニスをする。→ 彼はテニスをしますか。']]],
    ['答え方', 'Does he ～? には Yes, he [does]. / No, he [doesn\'t]. で答える。', [['Does she speak Japanese? — Yes, she [does].', '彼女は日本語を話しますか。―はい。']]]] },
  'g1u5.p3': { what: '「彼は～しません」と3人称単数で否定する文です。', steps: [
    ['作り方：動詞の前に doesn\'t、動詞は原形', 'He likes cold weather. → He [doesn\'t] [like] cold weather. s は doesn\'t が引き受ける。', [['He [doesn\'t] like cold weather.', '彼は寒い天気が好きではありません。'], ['She [doesn\'t] drink coffee.', '彼女はコーヒーを飲みません。']]],
    ['Does と doesn\'t のあとは、必ず原形', 'doesn\'t likes や Does he plays は誤り。s は一か所（does）にだけ付く。', [['× He doesn\'t likes ～', '二重に s を付けている'], ['○ He doesn\'t like ～', '']]]] },
  'g1u6.p1': { what: '「彼を」「私たちに」のように、動詞や前置詞のうしろで使う人称代名詞の形です。', steps: [
    ['主語の形と「～を・～に」の形', 'I → me、you → you、he → him、she → her、it → it、we → us、they → them。', [['I like [him].', '私は彼が好きです。'], ['Look at [her]!', '彼女を見て。'], ['Please help [us].', '私たちを助けてください。']]],
    ['どこで使うか', '動詞のうしろ、前置詞（at, with, for など）のうしろに置く。主語の形（I, he）は使わない。', [['× Please call I.', '動詞のあとに主語の形は使えない'], ['○ Please call [me].', '']]]] },
  'g1u6.p2': { what: '「これはだれの？」とたずねる文と、「～のもの」の言い方です。', steps: [
    ['Whose ＋ 名詞 ＋ is this?', '「だれの」は Whose。Whose ticket is this?（これはだれのチケット？）。', [['[Whose] ticket is this?', 'これはだれのチケットですか。']]],
    ['「～のもの」は mine・yours・hers など', 'my（私の）は名詞が続く、mine（私のもの）は単独で使う。It\'s [mine]. / It\'s [yours]. / It\'s [hers].', [['This is my pen. → This pen is [mine].', 'これは私のペン。→ このペンは私のものです。']]]] },
  'g1u6.p3': { what: '「どちら？」と選ばせる質問と、「～してもいい？」とお願いする言い方です。', steps: [
    ['Which は選ばせる質問', 'Which do you like, A or B?（A と B、どちらが好き？）。答えは選んだほうを言う。', [['[Which] do you like, tea or coffee? — I like tea.', '紅茶とコーヒー、どちらが好き？―紅茶です。']]],
    ['Can I ～? と Can you ～?', 'Can I ～? は「私が～してもいい？」（許可）、Can you ～? は「あなたが～してくれる？」（依頼）。', [['[Can I] use your pen? — Sure.', 'ペンを借りてもいい？―いいよ。'], ['[Can you] help me? — Sure.', '手伝ってくれる？―いいよ。']]]] },
  'g1u7.p1': { what: '「今、～しているところ」を言う文（現在進行形）です。', steps: [
    ['作り方：be動詞 ＋ 動詞の ing 形', '主語に合わせた be動詞（I am / he is / they are）のうしろに、動詞に ing を付けた形を置く。', [['I [am eating] lunch now.', '私は今昼食を食べています。'], ['They [are running] in the park.', '彼らは公園で走っています。']]],
    ['ing の付け方', '基本は ing を付ける。e で終わる語は e をとる（make → making）。短い母音＋子音の語は子音を重ねる（run → running、swim → swimming）。', [['We are [making] a video.', '私たちはビデオを作っています。'], ['He is [running].', '彼は走っています。']]]] },
  'g1u7.p2': { what: '進行形の疑問文と、道案内の言い方です。', steps: [
    ['疑問文：be動詞を文頭へ', 'You [are] watching. → [Are] you watching? be動詞と主語を入れかえる。答えは Yes, I [am]. / No, I\'m not.', [['[Are] you watching the tour? — Yes, I [am].', 'ツアーを見ていますか。―はい。']]],
    ['道案内は命令文', 'Go straight.（まっすぐ行って）、Turn left [right] at ～.（～で左［右］へ曲がって）。', [['[Go straight] and [turn left] at the bank.', 'まっすぐ行って、銀行で左へ曲がって。']]]] },
  'g1u7.p3': { what: '「なんて～だろう！」と感動を伝える文（感嘆文）です。', steps: [
    ['形容詞だけなら How', 'How ＋ 形容詞！　How [beautiful]!（なんて美しい）', [['[How] beautiful!', 'なんて美しいんだ！']]],
    ['名詞があるなら What a', 'What ＋ a ＋ 形容詞 ＋ 名詞！　What [a] big clock!（なんて大きな時計）。名詞があるときは What、ないときは How。', [['[What a] big clock!', 'なんて大きな時計だ！'], ['[What a] nice castle!', 'なんてすてきな城だ！']]]] },
  'g1u8.p1': { what: '「～したい」「～しようとする」「～する必要がある」を言う形です。', steps: [
    ['want to ＋ 動詞の原形', '「～したい」は want to のあとに動詞の原形。try to は「～しようとする」、need to は「～する必要がある」。', [['I [want to] visit Kenya.', '私はケニアを訪れたい。'], ['We [try to] save water.', '私たちは水を節約しようとしている。'], ['I [need to] clean the beach.', '私は浜辺を掃除する必要がある。']]],
    ['to のあとは原形', 'want to のあとに s や ing を付けない。She wants to [play]（○）、wants to plays（×）。', [['She wants to [play] soccer.', '彼女はサッカーをしたがっています。']]]] },
  'g1u8.p2': { what: '「何がしたい？」とたずねる文と、店での注文の言い方です。', steps: [
    ['What do you want to ＋ 動詞?', '疑問詞のあとは Do you の語順。What [do you want to] do?（何がしたい？）。', [['What do you [want to] be?', '何になりたいですか。']]],
    ['I\'d like ～ は、ていねいな I want ～', 'I\'d like a sandwich.（サンドイッチをください）。店では Would you like ～?（～はいかが？）と聞かれ、Yes, please. / No, thank you. で答える。', [['I\'d [like] a sandwich.', 'サンドイッチをください。'], ['Would you like some tea? — Yes, [please].', 'お茶はいかが？―はい、お願いします。']]]] },
  'g1u8.p3': { what: '「～に見える」を言う形です。', steps: [
    ['look ＋ 形容詞', 'look は、あとに形容詞を置くと「～に見える」。副詞（happily）は使わない。', [['You [look] happy today.', '今日はうれしそうだね。'], ['He looks [tired].', '彼は疲れているように見える。']]]] },
  // ================= 1年3学期 =================
  'g1u9.p1': { what: '「過ぎたこと」を言う文（過去形）です。動詞の形を変えます。', steps: [
    ['ふつうの動詞は -ed を付ける', 'play → played、visit → visited。e で終わる語は d だけ（like → liked）、y で終わる語は i にして ed（study → studied）。', [['I [visited] Kyoto last winter.', 'この前の冬、京都を訪れた。']]],
    ['不規則に変わる動詞は覚える', 'go → went、eat → ate、see → saw、have → had、make → made。-ed は付かない。', [['She [went] to Canada.', '彼女はカナダへ行った。'], ['We [ate] soba.', '私たちはそばを食べた。']]]] },
  'g1u9.p2': { what: '「～しましたか？」と過去のことをたずねる文です。', steps: [
    ['作り方：Did を文頭に、動詞は原形へ', 'You went skiing. → [Did] you [go] skiing? 過去を表す働きは Did が引き受けるので、動詞は原形に戻る。', [['You went skiing. → [Did] you [go] skiing[?]', 'スキーに行きましたか。']]],
    ['答え方', 'Did ～? には Yes, I [did]. / No, I [didn\'t]. で答える。What did you [do]?（何をしましたか）のように疑問詞のあとも Did の語順。', [['Did you enjoy it? — Yes, I [did].', '楽しめましたか。―はい。']]]] },
  'g1u9.p3': { what: '「～しなかった」を言う文です。', steps: [
    ['作り方：didn\'t ＋ 動詞の原形', 'I went out. → I [didn\'t] [go] out. 過去は didn\'t が引き受けるので、動詞は原形。', [['I [didn\'t] go out yesterday.', '私は昨日出かけなかった。'], ['He didn\'t [finish] his homework.', '彼は宿題を終えなかった。']]]] },
  'g1u10.p1': { what: '過去の「状態・気持ち」を言う文です。be動詞が過去の形になります。', steps: [
    ['am・is → was、are → were', 'I・he・she・it・1人の名前には [was]、you・we・they・複数には [were]。', [['I [was] nervous.', '私は緊張していた。'], ['We [were] very happy.', '私たちはとてもうれしかった。']]],
    ['疑問文と否定文は be動詞だけで', '疑問は Was it ～?、否定は wasn\'t / weren\'t。Did は使わない。', [['[Was] it exciting? — Yes, it [was].', 'わくわくした？―うん。']]]] },
  'g1u10.p2': { what: '「そのとき～していた」を言う文（過去進行形）です。', steps: [
    ['作り方：was / were ＋ 動詞の ing 形', '現在進行形の be動詞を過去（was / were）にするだけ。', [['I [was watching] TV at nine.', '私は9時にテレビを見ていた。'], ['They [were practicing] then.', '彼らはそのとき練習していた。']]]] },
  'g1u10.p3': { what: '「～がある・いる」を言う文です。ある物が1つか複数かで形が変わります。', steps: [
    ['There is ＋ 単数 ／ There are ＋ 複数', 'あとに来る名詞が1つなら is、2つ以上なら are。過去のときは was / were。', [['There [is] a big tree here.', 'ここに大きな木がある。'], ['There [are] many stars in the sky.', '空にたくさんの星がある。']]],
    ['疑問文は is [are] を前に', 'Is there a lake near here? — Yes, there [is]. / No, there [isn\'t].', [['[Is] there a shop near here?', 'この近くに店はありますか。']]]] },
};
