/* サイコス — データ定義（カード効果の数値はすべて「叩き台」。ここだけ直せば調整できる） */
(function (g) {
  const S = g.SAI = g.SAI || {};

  S.HP = 20;            // バトルのHP
  S.ROUNDS = 20;        // 最大ラウンド
  S.GOAL = 100;         // 勝利点
  S.MAX_BUY = 5;        // ショップで1手番に買える最大枚数
  S.BANK_BONUS = 2;     // バトル勝者が銀行から得るボーナス（要望により1→2）
  S.DECK_PRICE = [2, 5, 8]; // 伏せの山札の固定価格（小・中・強）

  S.TIERS = [
    { n: '小', base: 1 },
    { n: '中', base: 4 },
    { n: '強', base: 7 }
  ];

  // 周回ボード15マス（1〜15）。coin=お金 / card=カード（d=山 0小 1中） / battle
  // 配置はルール v0.1：1=カード中（スタート）／2=コイン1／3=コイン2／4=カード小／5=バトル／6=コイン3／7=カード小／8=コイン2／9=カード小／10=コイン1／11=バトル／12=コイン3／13=カード小／14=コイン4／15=バトル
  S.BOARD = [
    { t: 'card', d: 1, start: true }, { t: 'monster' }, { t: 'coin', v: 2 }, { t: 'card', d: 0 }, { t: 'battle' },
    { t: 'coin', v: 3 }, { t: 'card', d: 0 }, { t: 'coin', v: 2 }, { t: 'card', d: 0 }, { t: 'coin', v: 1 },
    { t: 'battle' }, { t: 'coin', v: 3 }, { t: 'card', d: 0 }, { t: 'coin', v: 4 }, { t: 'battle' }
  ];
  S.START = 0;

  // モンスターマス（要望により追加。コインマス1つをモンスターマスに置き換え、1周15マスは変えない）
  // hp=体力 / atk=攻撃のたびに出目へ足す値 / reward=倒したときに銀行からもらうコイン（強いほど多い）/ penalty=負けたときに失うコイン / w=出やすさ
  S.MONSTERS = [
    { id: 'slime', n: 'スライム', e: '🟢', hp: 14, atk: 0, reward: 2, penalty: 1, w: 6 },
    { id: 'golem', n: 'ゴーレム', e: '🗿', hp: 18, atk: 1, reward: 5, penalty: 2, w: 3 },
    { id: 'dragon', n: 'ドラゴン', e: '🐉', hp: 24, atk: 2, reward: 9, penalty: 3, w: 1 }
  ];

  const chainTxt = ['右隣のスロットも発動', '両隣のスロットも発動', '両隣と2つ先のスロットも発動'];

  // 移動用カード 8種（効果はカード叩き台 v0）
  S.MOVE = [
    { k: 'chain', n: '隣連鎖', i: 'chain', off: [[1], [-1, 1], [-2, -1, 1, 2]], cost: 1, d: (c) => chainTxt[c.tier] },
    { k: 'pick', n: '指定連鎖', i: 'target', pay: [1, 0, 0], tn: [1, 1, 2], cost: 2, d: (c, v, def) => `好きな目のスロット${def.tn[c.tier]}つも発動` + (def.pay[c.tier] ? `（コイン${def.pay[c.tier]}を払う）` : '（無料）') },
    { k: 'roll', n: '追加ロール', i: 'dice', n2: [1, 1, 2], mx: [3, 6, 6], cost: 2, d: (c, v, def) => `もう${def.n2[c.tier]}回サイコロを振り、その目のスロットも発動` + (def.mx[c.tier] < 6 ? `（${def.mx[c.tier]}以下の目だけ有効）` : '') },
    { k: 'count', n: '枚数連動コイン', i: 'stack', m: [0.5, 1, 1.5], cost: 1, d: (c, v, def) => `セット中のカード1枚につき${def.m[c.tier]}コイン（切り捨て）` },
    { k: 'same', n: '同スロット連動', i: 'slotcoin', per: [1, 1, 2], mx: [2, 4, 6], cost: 1, d: (c, v, def) => `同じスロットの他のカード1枚につき＋${def.per[c.tier]}コイン（最大${def.mx[c.tier]}）` },
    { k: 'coin', n: 'コイン獲得', i: 'coin', v: [1, 3, 5], cost: 0, d: (c, v) => `${v}コイン獲得` },
    { k: 'step', n: '追加移動', i: 'step', v: [1, 2, 3], cost: 0, d: (c, v) => `この手番、${v}マス多く進む` },
    { k: 'draw', n: 'ドロー', i: 'draw', cost: 1, d: (c) => `${S.TIERS[c.tier].n}の山から1枚引く` }
  ];

  // バトル用カード 8種
  S.BATTLE = [
    { k: 'dmg', n: '追加ダメージ', i: 'sword', v: [1, 2, 3], cost: 0, d: (c, v) => `相手に＋${v}ダメージ` },
    { k: 'nroll', n: '次の出目加算', i: 'nroll', v: [1, 2, 3], cost: 1, d: (c, v) => `自分の次の出目に＋${v}` },
    { k: 'guard', n: '防御', i: 'shield', v: [1, 2, 3], cost: 1, d: (c, v) => `次に受けるダメージを${v}減らす` },
    { k: 'heal', n: '回復', i: 'heart', v: [1, 2, 3], cost: 1, d: (c, v) => `HPを${v}回復（上限${S.HP}）` },
    { k: 'chain', n: '隣連鎖', i: 'chain', off: [[1], [-1, 1], [-2, -1, 1, 2]], cost: 1, d: (c) => chainTxt[c.tier] },
    { k: 'roll', n: '追加ロール', i: 'dice', n2: [1, 1, 2], mx: [3, 6, 6], cost: 2, d: (c, v, def) => `もう${def.n2[c.tier]}回振り、その目のスロットも発動` + (def.mx[c.tier] < 6 ? `（${def.mx[c.tier]}以下の目だけ有効）` : '') },
    { k: 'bet', n: '賭け金ボーナス', i: 'bet', v: [2, 5, 8], cost: 0, d: (c, v) => `勝てば銀行から＋${v}コイン` },
    { k: 'counter', n: 'カウンター', i: 'counter', v: [1, 2, 3], cost: 2, d: (c, v) => `次に受けた攻撃へ${v}ダメージを返す` }
  ];

  S.def = (c) => (c.kind === 'move' ? S.MOVE : S.BATTLE)[c.type];
  S.cost = (c) => S.TIERS[c.tier].base + S.def(c).cost;
  S.removeCost = (c) => Math.ceil(S.cost(c) / 2);
  S.name = (c) => S.def(c).n;
  S.desc = (c) => { const d = S.def(c); return d.d(c, d.v ? d.v[c.tier] : 0, d); };

  // アイコン（24x24 stroke）
  S.ICONS = {
    chain: '<circle cx="7" cy="12" r="3.6"/><circle cx="17" cy="12" r="3.6"/><path d="M10.6 12h2.8"/>',
    target: '<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="1.6"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="9" cy="9" r="1" fill="currentColor"/><circle cx="15" cy="15" r="1" fill="currentColor"/><circle cx="15" cy="9" r="1" fill="currentColor"/><circle cx="9" cy="15" r="1" fill="currentColor"/>',
    stack: '<rect x="3" y="9" width="9.5" height="12" rx="2"/><rect x="7" y="4" width="9.5" height="12" rx="2"/><circle cx="18" cy="17.5" r="3.6"/>',
    slotcoin: '<rect x="3.5" y="3" width="11" height="16" rx="2.2"/><circle cx="16.5" cy="16.5" r="4.6"/><path d="M16.5 14.5v4M14.5 16.5h4"/>',
    coin: '<circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="4.6"/><path d="M12 10v4M10 12h4"/>',
    step: '<path d="M5 6l6 6-6 6M12 6l6 6-6 6"/>',
    draw: '<rect x="6" y="2.5" width="12" height="11.5" rx="2.2"/><path d="M12 22v-6.5M9 19l3 3 3-3"/>',
    sword: '<path d="M5 19L19 5M19 5h-4.6M19 5v4.6M6 14l4 4M5 19l-2.2 2.2"/>',
    nroll: '<rect x="3" y="9" width="13" height="12" rx="3"/><circle cx="7.6" cy="13.6" r="1" fill="currentColor"/><circle cx="11.4" cy="16.4" r="1" fill="currentColor"/><path d="M19 13V3.5M15.8 6.7L19 3.5l3.2 3.2"/>',
    shield: '<path d="M12 3l7 3v5.2c0 5-3.4 8-7 9.8-3.6-1.8-7-4.8-7-9.8V6z"/>',
    heart: '<path d="M12 20.5s-7.5-4.6-7.5-10.3A4.2 4.2 0 0 1 12 7.7a4.2 4.2 0 0 1 7.5 2.5c0 5.7-7.5 10.3-7.5 10.3z"/>',
    bet: '<circle cx="12" cy="12" r="8.2"/><path d="M12 7.4l1.5 3.1 3.3.4-2.4 2.3.6 3.3-3-1.6-3 1.6.6-3.3-2.4-2.3 3.3-.4z"/>',
    counter: '<path d="M20 12a8 8 0 1 1-2.6-5.9M20.4 3.8V9h-5.2"/>',
    monster: '<path d="M5 20V11a7 7 0 0 1 14 0v9l-2.3-2-2.4 2-2.3-2-2.3 2-2.4-2z"/><circle cx="9.5" cy="11.5" r="1.3" fill="currentColor"/><circle cx="14.5" cy="11.5" r="1.3" fill="currentColor"/><path d="M6.5 5.5L4.5 2.5M17.5 5.5l2-3"/>',
    flag: '<path d="M6 21V4M6 5h11l-2.4 3.5L17 12H6"/>',
    swords: '<path d="M5 5l14 14M19 5L5 19M5 5h4M5 5v4M19 5h-4M19 5v4"/>',
    card: '<rect x="5.5" y="3" width="13" height="18" rx="2.5"/><path d="M9 8.5h6M9 12h6"/>'
  };
})(typeof window !== 'undefined' ? window : globalThis);
