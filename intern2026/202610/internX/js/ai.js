/* サイコス — CPUの思考（単純な目安ベース） */
(function (g) {
  const S = g.SAI;
  const COINISH = ['coin', 'same', 'count', 'pick', 'roll', 'chain'];
  const A = S.AI = {};

  // このカードに払ってよい上限の目安
  A.value = (c) => {
    const d = S.def(c); let b = 0;
    if (c.kind === 'move') b = COINISH.includes(d.k) ? 2 : (d.k === 'step' ? -1 : 0); else b = -2;
    return S.cost(c) + b;
  };
  A.bid = (G, p, price, card) => (G.round <= 17 && p.coins > price && A.value(card) > price) ? price + 1 : 0;

  // 戻り値: 買った枚数。ops.auction(p,t,i) / ops.deck(p,t) は呼び出し側が実行（演出つき）
  A.shop = async function (G, p, ops) {
    if (G.round >= 17) return 0;
    let bought = 0;
    while (bought < 2) {
      let best = null;
      for (let t = 0; t < 3; t++) G.shop[t].forEach((c, i) => {
        const cost = S.price(c); if (cost > p.coins) return;
        const sc = A.value(c) - cost; if (sc >= 1 && (!best || sc > best.sc)) best = { kind: 'up', t, i, sc };
      });
      if (!best) for (let t = 0; t < 3; t++) { const pr = S.DECK_PRICE[t]; if (pr <= p.coins && p.coins >= pr + 1 && (!best || t > best.t)) best = { kind: 'deck', t, sc: 1 }; }
      if (!best) break;
      if (best.kind === 'up') await ops.auction(p, best.t, best.i); else await ops.deck(p, best.t);
      bought++;
    }
    return bought;
  };
  A.build = function (G, p) {
    const load = (s) => p.slots[s].length;
    while (p.hand.length) {
      const c = p.hand[0], d = S.def(c);
      let slot;
      const order = [0, 1, 2, 3, 4, 5];
      if (c.kind === 'move' && d.k === 'same') slot = order.sort((a, b) => load(b) - load(a) || S.rnd(3) - 1)[0];
      else slot = order.sort((a, b) => load(a) - load(b) || S.rnd(3) - 1)[0];
      let target = null;
      if (c.kind === 'move' && d.k === 'pick') target = [0, 1, 2, 3, 4, 5].filter((x) => x !== slot).sort((a, b) => load(b) - load(a)).slice(0, d.tn[c.tier]);
      S.place(G, p, 0, slot, target);
    }
  };
  A.convert = function (G, p) {
    const keep = G.round >= 16 ? 0 : 5;
    if (p.score + p.coins >= S.GOAL) S.convert(G, p, p.coins);
    else if (p.coins > keep) S.convert(G, p, p.coins - keep);
  };
  A.pickOpp = (G, p) => G.players.filter((x) => x !== p).sort((a, b) => b.score - a.score)[0];
  A.bet = (G, p, opp) => Math.floor(Math.min(p.coins, opp.coins) * 0.3);
})(typeof window !== 'undefined' ? window : globalThis);
