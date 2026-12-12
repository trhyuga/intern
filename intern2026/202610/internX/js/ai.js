/* サイコス — CPUの思考 v2
   ・自分のデッキの方向性（コイン系／バトル系／連鎖系）とラウンド進行でカードの価値を見積もる
   ・競売では相手の所持コインと相手のデッキ（欲しがりそうか）を見て、入札額・降りどきを決める
   ・CPUごとに「好み」（スタイル）を持ち、同じ盤面でも買い方が少し変わる */
(function (g) {
  const S = g.SAI;
  const COINISH = ['coin', 'same', 'count', 'pick', 'roll', 'chain'];
  const COMBO = ['same', 'count', 'chain', 'pick', 'roll'];
  const A = S.AI = {};

  const STYLES = { eco: 'コイン重視', fight: 'バトル重視', combo: '連鎖重視' };
  A.styleOf = (p) => { if (!p.style) p.style = ['eco', 'fight', 'combo'][S.rnd(3)]; return p.style; };

  const cards = (p) => [].concat(...p.slots);
  // デッキの中身の集計（盤上のカードのみ。手札は含めない）
  A.profile = function (p) {
    const all = cards(p), pf = { total: all.length, move: 0, battle: 0, bpow: 0, coinish: 0, combo: 0, kinds: {}, maxLoad: 0 };
    all.forEach((c) => {
      const k = S.def(c).k; pf.kinds[c.kind + k] = (pf.kinds[c.kind + k] || 0) + 1;
      if (c.kind === 'move') { pf.move++; if (COINISH.includes(k)) pf.coinish++; if (COMBO.includes(k)) pf.combo++; } else { pf.battle++; pf.bpow += c.tier + 1; }
    });
    pf.maxLoad = Math.max(0, ...p.slots.map((s) => s.length));
    return pf;
  };
  // 画面に出す「方向性」ラベル（実際のデッキから判定）
  A.tag = function (p) {
    const pf = A.profile(p);
    if (pf.total < 4) return '育成中';
    if (pf.battle >= 3 && pf.battle >= pf.move * 0.7) return 'バトル型';
    if (pf.combo >= 3 && pf.combo >= pf.coinish * 0.7) return '連鎖型';
    if (pf.coinish >= 3) return 'コイン型';
    return '様子見';
  };
  A.style = (p) => STYLES[A.styleOf(p)];

  // このカードに払ってよい上限の目安（p を渡すと、そのプレイヤーのデッキ・好み・終盤度合いを加味）
  A.value = (c, G, p) => {
    const d = S.def(c); let v = S.cost(c);
    if (c.kind === 'move') v += COINISH.includes(d.k) ? 2 : (d.k === 'step' ? -1 : 0); else v -= 2;
    if (!p || !G) return v;
    const pf = A.profile(p), st = A.styleOf(p), same = pf.kinds[c.kind + d.k] || 0;
    if (c.kind === 'move') {
      if (d.k === 'same') v += pf.maxLoad >= 2 ? 1 : -0.5;
      if (d.k === 'count') v += pf.total >= 5 ? 1 : -0.5;
      if (d.k === 'chain') v += pf.total >= 4 ? 1 : 0;
      if (st === 'eco' && ['coin', 'count', 'same'].includes(d.k)) v += 1.5;
      if (st === 'combo' && COMBO.includes(d.k)) v += 1.5;
    } else {
      if (pf.battle < 3) v += 1.5; else v -= 0.7 * (pf.battle - 2);
      if (d.k === 'bet') v += p.coins >= 12 ? 1 : 0;
      if (st === 'fight') v += 2.5;
      if (st === 'eco') v -= 0.5;
    }
    v -= 0.7 * same;                                   // 同じ種類の重ね買いはうまみが薄い
    const H = 17 - G.round;                              // 残りラウンドが少ないほど、新しいカードの元が取れない
    if (H < 6) v *= 0.5 + Math.max(0, H) / 12;
    return v;
  };

  // 入札：戻り値は入札額（0=パス）。leader は現在の最高入札者
  A.bid = (G, p, price, card, leader) => {
    if (G.round > 17 || p.coins <= price) return 0;
    const v = A.value(card, G, p);
    const reserve = G.round >= 14 ? 0 : 1;                // 序中盤は少しコインを残す
    const maxPay = Math.min(p.coins - reserve, Math.floor(v));
    if (price + 1 > maxPay) return 0;
    // 勝ち目: 現在リーダーが「自分より強く欲しがる」相手なら、無理に張り合わない
    const rivals = G.players.filter((x) => x !== p && x.coins > price + 1);
    let bid = price + 1;
    // 本当に欲しい（余裕がある）カードで、財布の厚い相手に取られそうなら、少し上乗せして牽制する
    const threat = rivals.some((r) => r.coins >= price + 4 && A.value(card, G, r) > price + 1);
    if (threat && v - price >= 3 && maxPay >= price + 2 && S.rnd(3) > 0) bid = price + 2;
    return bid;
  };

  // 戻り値: 買った枚数。ops.auction(p,t,i) / ops.deck(p,t) は呼び出し側が実行（演出つき）
  A.shop = async function (G, p, ops) {
    if (G.round >= 17) return 0;
    if (p.score + p.coins >= S.GOAL) return 0;            // 換金すれば勝てるなら、買い物はしない
    let bought = 0;
    while (bought < 2) {
      let best = null;
      for (let t = 0; t < 3; t++) G.shop[t].forEach((c, i) => {
        const cost = S.price(c); if (cost > p.coins) return;
        const sc = A.value(c, G, p) - cost; if (sc >= 1 && (!best || sc > best.sc)) best = { kind: 'up', t, i, sc };
      });
      if (!best) {
        const pf = A.profile(p);
        for (let t = 0; t < 3; t++) {
          const pr = S.DECK_PRICE[t];
          if (pr > p.coins || p.coins < pr + 1) continue;
          if (pf.total >= 12 && t < 1) continue;          // 枠がうまってきたら小カードは買わない
          if (!best || t > best.t) best = { kind: 'deck', t, sc: 1 };
        }
      }
      if (!best) break;
      if (best.kind === 'up') await ops.auction(p, best.t, best.i); else await ops.deck(p, best.t);
      bought++;
    }
    return bought;
  };

  A.build = function (G, p) {
    const load = (kind, s) => p.slots[s].filter((c) => c.kind === kind).length;
    const order = [0, 1, 2, 3, 4, 5];
    while (p.hand.length) {
      const c = p.hand[0], d = S.def(c);
      let slot;
      if (c.kind === 'move' && d.k === 'same') slot = order.slice().sort((a, b) => load('move', b) - load('move', a) || S.rnd(3) - 1)[0];
      else if (d.k === 'chain') {
        // 連鎖は「発動先」が多く積まれているスロットの隣に置く（自分自身は空いている方が、別の目でも動く）
        const offs = d.off[c.tier];
        const gain = (s) => offs.reduce((a, o) => a + load(c.kind, (((s + o) % 6) + 6) % 6), 0);
        slot = order.slice().sort((a, b) => (gain(b) * 2 - load(c.kind, b)) - (gain(a) * 2 - load(c.kind, a)) || S.rnd(3) - 1)[0];
      } else slot = order.slice().sort((a, b) => load(c.kind, a) - load(c.kind, b) || S.rnd(3) - 1)[0];
      let target = null;
      if (c.kind === 'move' && d.k === 'pick') target = order.filter((x) => x !== slot).sort((a, b) => load('move', b) - load('move', a)).slice(0, d.tn[c.tier]);
      S.place(G, p, 0, slot, target);
    }
  };
  A.convert = function (G, p) {
    const keep = G.round >= 16 ? 0 : 5;
    if (p.score + p.coins >= S.GOAL) S.convert(G, p, p.coins);
    else if (p.coins > keep) S.convert(G, p, p.coins - keep);
  };
  // バトル相手：持っているコインが多く、バトルが弱い相手を狙う（点数トップも少し意識）
  const bpow = (p) => A.profile(p).bpow;
  A.pickOpp = (G, p) => G.players.filter((x) => x !== p).sort((a, b) => (b.score * 0.4 + b.coins * 0.6 - 1.5 * bpow(b)) - (a.score * 0.4 + a.coins * 0.6 - 1.5 * bpow(a)))[0];
  // 賭け金：自分のバトルが相手より強いほど大きく賭ける
  A.bet = (G, p, opp) => {
    const f = Math.max(0.05, Math.min(0.6, 0.25 + 0.05 * (bpow(p) - bpow(opp))));
    return Math.floor(Math.min(p.coins, opp.coins) * f);
  };
})(typeof window !== 'undefined' ? window : globalThis);
