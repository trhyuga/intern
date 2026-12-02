// ============================================================
//  登場人物。名前・出身などの設定は教科書（NEW HORIZON 2025年度版）に合わせ、
//  性格・役割・見た目はこのゲーム独自のもの
//  世界観：ことばを喰う「沈黙（ミュート）」と戦う、話者（スピーカー）たち
// ============================================================
const UNI = '#1b2033', UNI_F = '#1d2236';
export const CHARS = {
  eddy: {
    name: 'Eddy', ja: 'エディ', full: 'Edward Trout', from: '南アフリカ共和国', age: 12, color: '#ff7a2f',
    role: '前衛（ブレイカー）',
    bio: '南アフリカから来た転校生。ラグビーで鍛えた体で、沈黙の群れにも真正面から突っこむ。迷いがなく、仲間が倒れそうなときほど笑う。作戦の前に大福を一つ食べるのが、彼なりの儀式。',
    look: { g: 'm', skin: '#f3d3b8', hair: '#e8c060', hairDark: '#b8882a', eye: '#2a78d6', style: 'spiky', outfit: UNI, accent: '#ff7a2f', pants: '#2a2d3c' },
  },
  chen: {
    name: 'Ms. Chen', ja: 'チェン先生', from: 'カナダ', color: '#e2384f',
    role: '教官（話者機関〈ホライズン〉所属）',
    bio: 'カナダから来た ALT ――表向きは。実際は話者の機関〈ホライズン〉の現場要員。冷静で、文法のミスは一つも見逃さない。認めるときは短く、はっきりと。口ぐせは「Again.」。',
    look: { g: 'f', skin: '#f2d2bc', hair: '#14121a', hairDark: '#08070c', eye: '#4a2e20', style: 'long', outfit: '#262833', coat: '#262833', accent: '#e2384f', inner: '#e9e6ee', extra: 'maple' },
  },
  jun: {
    name: 'Jun', ja: '純', color: '#5b7cff',
    role: '解析（アナリスト）',
    bio: 'クラスメート。皮肉屋で口数は少ないが、敵の「文のこわれ方」を一瞬で読み解く参謀。好きなアニメの話になると早口になるのは、本人いわく「仕様」。',
    look: { g: 'm', skin: '#f1cfb0', hair: '#22222e', hairDark: '#101018', eye: '#3a3f60', style: 'messy', outfit: UNI, accent: '#5b7cff', extra: 'headphones', pants: '#24273a' },
  },
  anna: {
    name: 'Anna', ja: 'アナ', color: '#25b87f',
    role: '指揮（オペレーター）',
    bio: '作戦を秒単位で組む司令塔。通信越しの声はいつも落ち着いているが、計画が狂うと英語で予定表を早口で読み上げはじめる。ラーメンの好みにも一切の妥協がない。',
    look: { g: 'f', skin: '#f6d9c5', hair: '#8a3f22', hairDark: '#5e2814', eye: '#2a8a5a', style: 'ponytail', outfit: UNI_F, accent: '#25b87f', extra: 'glasses' },
  },
  riko: {
    name: 'Riko', ja: '理子', color: '#ff4f9a',
    role: '調査（インベスティゲーター）',
    bio: '真実を追う記者志望。What? Who? Where? ――質問ひとつで相手の嘘を追いつめる。ハワイにいる兄・文也のことになると、少しだけ声が弾む。',
    look: { g: 'f', skin: '#f3d0b0', hair: '#2e211b', hairDark: '#160f0b', eye: '#7a3a1e', style: 'bob', outfit: UNI_F, accent: '#ff4f9a', extra: 'hairpin' },
  },
  fumiya: {
    name: 'Fumiya', ja: '文也', from: 'ハワイ・ホノルル在住', age: 20, color: '#ff9a1f',
    role: '先輩の話者',
    bio: '理子の兄。ホノルルを拠点にする20歳の話者。のんびりした口調の裏に、場数を踏んだ者の余裕がある。波を読むように、敵の動きを読む。',
    look: { g: 'm', skin: '#d29a6c', hair: '#1f140d', hairDark: '#100a06', eye: '#3a2416', style: 'short', outfit: '#d9822b', accent: '#2ec4c4', inner: '#f2efe6', extra: 'sunglasses', pants: '#33415e' },
  },
  daniel: {
    name: 'Daniel', ja: 'ダニエル', from: 'シンガポール在住', color: '#14a3a3',
    role: '情報屋',
    bio: '理子のおじ。シンガポールに住み、アジアじゅうの沈黙の動きを追っている。頼まれていない情報まで全部くれる。',
    look: { g: 'm', skin: '#e6be98', hair: '#2b221b', hairDark: '#15100c', eye: '#3a2a20', style: 'short', outfit: '#1b5f60', accent: '#ffd36a', extra: 'beard', pants: '#2a2d3c' },
  },
};
// 話し手の表示名（プレイヤーは S.name）
export const speakerName = (id, S) => id === 'me' ? (S.name || 'あなた') : id === 'narr' ? '' : (CHARS[id] ? CHARS[id].name : id);
