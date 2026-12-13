/* サイコス — ルールエンジン（DOMなし。ブラウザでもNodeでも動く） */
(function (g) {
  const S = g.SAI;
  // 乱数：オンライン対戦では全員が同じ種(seed)で同じ乱数列を使い、同じ結果になるようにする
  let rng = Math.random;
  S.seed = (seed) => { let a = seed >>> 0; rng = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  S.unseed = () => { rng = Math.random; };
  const rnd = (n) => Math.floor(rng() * n);
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  S.rnd = rnd;
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  S.START_MOVE = [0, 1, 2]; // 初期手札の移動カードになれる種類（S.MOVE の番号：隣連鎖・指定連鎖・追加ロール）
  S.newGame = function (cfg) {
    const G = { players: [], decks: [[], [], []], disc: [[], [], []], shop: [[], [], []], round: 1, cur: 0, uid: 0, final: false, ended: false };
    for (let t = 0; t < 3; t++) {
      for (const kind of ['move', 'battle']) for (let type = 0; type < 8; type++) for (let k = 0; k < 2; k++) G.decks[t].push({ uid: ++G.uid, kind, type, tier: t });
      shuffle(G.decks[t]);
    }
    cfg.forEach((c, i) => G.players.push({ id: i, name: c.name, cpu: !!c.cpu, coins: 3, score: 0, pos: S.START, laps: 0, hand: [], slots: [[], [], [], [], [], []], hp: 0, nextRoll: 0, guard: 0, counter: 0, betBonus: 0 }));
    // 初期手札：「中」の山から2枚。1枚は 隣連鎖／指定連鎖／追加ロール、もう1枚はバトルカード（運の差を小さくするため）
    const pull = (pred) => { const i = G.decks[1].findIndex(pred); return i >= 0 ? G.decks[1].splice(i, 1)[0] : S.draw(G, 1); };
    G.players.forEach((p) => {
      const m = pull((c) => c.kind === 'move' && S.START_MOVE.indexOf(c.type) >= 0), b = pull((c) => c.kind === 'battle');
      [m, b].forEach((c) => { if (c) p.hand.push(c); });
    });
    S.refill(G);
    return G;
  };
  S.draw = function (G, t) {
    if (!G.decks[t].length && G.disc[t].length) { G.decks[t] = shuffle(G.disc[t]); G.disc[t] = []; }
    return G.decks[t].pop() || null;
  };
  S.refill = function (G) {
    for (let t = 0; t < 3; t++) while (G.shop[t].length < 3) { const c = S.draw(G, t); if (!c) break; c.age = 0; G.shop[t].push(c); }
  };
  // 場のカードの販売価格：売れ残って2ラウンド経つごとに1コイン安くなる（最低でもコストの半分・切り上げ）。カード自体のコスト（外す費用など）は変わらない
  S.price = (c) => Math.max(Math.ceil(S.cost(c) / 2), S.cost(c) - Math.floor((c.age || 0) / 2));
  S.checkFinal = (G) => { if (G.players.some((p) => p.score >= S.GOAL)) G.final = true; };

  /* ---- スロット発動 ---- */
  function fireSlot(G, p, s, ctx) {
    s = ((s % 6) + 6) % 6;
    for (const c of p.slots[s].slice()) {
      if (c.kind !== ctx.kind || ctx.fired.has(c.uid)) continue;
      ctx.fired.add(c.uid);
      ctx.ev.push({ t: 'fire', slot: s, card: c });
      apply(G, p, s, c, ctx);
    }
  }
  function gain(p, n, ctx) { if (n > 0) { p.coins += n; ctx.ev.push({ t: 'coin', n }); } }
  function apply(G, p, s, c, ctx) {
    const d = S.def(c), t = c.tier, v = d.v ? d.v[t] : 0;
    if (d.k === 'chain') { d.off[t].forEach((o) => fireSlot(G, p, s + o, ctx)); return; }
    if (c.kind === 'move') {
      switch (d.k) {
        case 'pick': {
          const pay = d.pay[t];
          if (pay > p.coins) { ctx.ev.push({ t: 'note', s: 'コイン不足で不発' }); break; }
          if (pay) { p.coins -= pay; ctx.ev.push({ t: 'coin', n: -pay }); }
          let tg = c.target; if (tg == null) tg = []; else if (!Array.isArray(tg)) tg = [tg];
          tg.slice(0, d.tn[t]).forEach((x) => fireSlot(G, p, x, ctx)); break;
        }
        case 'roll': for (let i = 0; i < d.n2[t]; i++) { const r = rnd(6) + 1, ok = r <= d.mx[t]; ctx.ev.push({ t: 'extraRoll', r, ok }); if (ok) fireSlot(G, p, r - 1, ctx); } break;
        case 'count': gain(p, Math.floor(sum(p.slots.map((x) => x.length)) * d.m[t]), ctx); break;
        case 'same': gain(p, Math.min(d.mx[t], d.per[t] * (p.slots[s].length - 1)), ctx); break;
        case 'coin': gain(p, v, ctx); break;
        case 'step': ctx.move += v; ctx.ev.push({ t: 'step', n: v }); break;
        case 'draw': { const x = S.draw(G, t); if (x) { p.hand.push(x); ctx.ev.push({ t: 'draw', card: x }); } break; }
      }
    } else {
      switch (d.k) {
        case 'dmg': ctx.dmg += v; ctx.ev.push({ t: 'dmg', n: v }); break;
        case 'nroll': p.nextRoll += v; ctx.ev.push({ t: 'note', s: `次の出目＋${v}` }); break;
        case 'guard': p.guard += v; ctx.ev.push({ t: 'note', s: `防御 ${v}` }); break;
        case 'heal': { const b = p.hp; p.hp = Math.min(S.HP, p.hp + v); ctx.ev.push({ t: 'heal', n: p.hp - b }); break; }
        case 'roll': for (let i = 0; i < d.n2[t]; i++) { const r = rnd(6) + 1, ok = r <= d.mx[t]; ctx.ev.push({ t: 'extraRoll', r, ok }); if (ok) fireSlot(G, p, r - 1, ctx); } break;
        case 'bet': p.betBonus += v; ctx.ev.push({ t: 'note', s: `勝てば＋${v}コイン` }); break;
        case 'counter': p.counter += v; ctx.ev.push({ t: 'note', s: `カウンター ${v}` }); break;
      }
    }
  }

  /* ---- 手番の各ステップ ---- */
  S.doRoll = function (G, p) {
    const r = rnd(6) + 1;
    const ctx = { kind: 'move', fired: new Set(), ev: [], move: 0 };
    fireSlot(G, p, r - 1, ctx);
    S.checkFinal(G);
    return { roll: r, ctx };
  };
  S.movePlayer = function (G, p, steps) {
    const path = []; let lapped = false;
    for (let i = 0; i < steps; i++) { p.pos = (p.pos + 1) % S.BOARD.length; path.push(p.pos); if (p.pos === S.START) { p.laps++; lapped = true; } }
    return { path, lapped };
  };
  S.coinAt = (p, pos) => S.BOARD[pos].v + p.laps;
  S.landing = function (G, p) {
    const b = S.BOARD[p.pos];
    if (b.t === 'coin') { const n = S.coinAt(p, p.pos); p.coins += n; return { t: 'coin', n }; }
    if (b.t === 'card') { const c = S.draw(G, b.d); if (c) p.hand.push(c); return { t: 'card', card: c, d: b.d }; }
    if (b.t === 'monster') return { t: 'monster', m: S.pickMonster() };
    return { t: 'battle' };
  };
  S.pickMonster = function () {
    const tot = S.MONSTERS.reduce((a, m) => a + m.w, 0); let r = rng() * tot;
    for (const m of S.MONSTERS) { r -= m.w; if (r < 0) return m; }
    return S.MONSTERS[0];
  };

  /* ---- バトル（結果を最後まで計算し、ラウンドの記録を返す） ---- */
  S.runBattle = function (G, a, b, bet) {
    [a, b].forEach((x) => { x.hp = x.maxHp || S.HP; x.nextRoll = 0; x.guard = 0; x.counter = 0; x.betBonus = 0; });
    bet = Math.max(0, Math.min(bet, a.coins, b.coins));
    const rounds = []; let atk = a, def = b, winner = null;
    for (let n = 0; n < 60 && !winner; n++) {
      const ctx = { kind: 'battle', fired: new Set(), ev: [], dmg: 0 };
      const r = rnd(6) + 1, bonus = atk.nextRoll + (atk.atkBonus || 0); atk.nextRoll = 0;
      ctx.dmg = r + bonus;
      fireSlot(G, atk, r - 1, ctx);
      let dmg = ctx.dmg; const red = Math.min(def.guard, dmg); dmg -= red; if (red) def.guard = 0;
      def.hp -= dmg;
      let back = 0;
      if (def.counter > 0 && dmg > 0) { back = def.counter; def.counter = 0; atk.hp -= back; }
      rounds.push({ atk: atk.id, roll: r, bonus, ev: ctx.ev, dmg, red, back, hp: { [a.id]: Math.max(0, a.hp), [b.id]: Math.max(0, b.hp) } });
      if (def.hp <= 0) winner = atk; else if (atk.hp <= 0) winner = def;
      [atk, def] = [def, atk];
    }
    if (!winner) winner = a.hp >= b.hp ? a : b;
    const loser = winner === a ? b : a;
    const win = Math.min(bet, loser.coins);
    loser.coins -= win; winner.coins += win;
    const bonus = S.BANK_BONUS + winner.betBonus; winner.coins += bonus;
    [a, b].forEach((x) => { x.nextRoll = 0; x.guard = 0; x.counter = 0; x.betBonus = 0; });
    return { rounds, winner, loser, bet, win, bonus };
  };

  // モンスター戦：バトルと同じ方式（先攻は止まった人）。勝てば銀行から報酬、負ければ少額を失う
  S.runMonster = function (G, p, m) {
    const mon = { id: 'm', name: m.e + ' ' + m.n, cpu: true, monster: true, def: m, slots: [[], [], [], [], [], []], coins: 0, score: 0, laps: 0, maxHp: m.hp, atkBonus: m.atk, hp: m.hp, nextRoll: 0, guard: 0, counter: 0, betBonus: 0 };
    const R = S.runBattle(G, p, mon, 0);
    R.monster = m; R.mon = mon; R.reward = 0; R.penalty = 0;
    if (R.winner === p) { R.reward = m.reward; p.coins += m.reward; } else { R.penalty = Math.min(p.coins, m.penalty); p.coins -= R.penalty; }
    return R;
  };

  /* ---- ショップ ---- */
  S.buyDeck = function (G, p, t) {
    const price = S.DECK_PRICE[t];
    if (p.coins < price) return null;
    const c = S.draw(G, t); if (!c) return null;
    p.coins -= price; p.hand.push(c); return c;
  };
  S.buyFaceUp = function (G, p, t, i, price) {
    const c = G.shop[t][i]; if (!c || p.coins < price) return null;
    G.shop[t].splice(i, 1); p.coins -= price; p.hand.push(c); S.refill(G); return c;
  };
  // 競売：開始＝カードのコスト（開始者が最初の入札者）。askBid(p, price, card, leader) -> 入札額 or 0
  S.auction = async function (G, buyer, card, askBid, onSkip) {
    let price = S.price(card), leader = buyer;
    const n = G.players.length; let i = (buyer.id + 1) % n, idle = 0;
    while (idle < n - 1) {
      const p = G.players[i]; i = (i + 1) % n;
      if (p === leader) continue;
      if (p.coins <= price) { idle++; if (onSkip) onSkip(p, price, leader); continue; }
      const bid = await askBid(p, price, card, leader);
      if (bid && bid > price && bid <= p.coins) { price = bid; leader = p; idle = 0; } else idle++;
    }
    return { winner: leader, price };
  };

  /* ---- ビルド ---- */
  S.place = function (G, p, handIdx, slot, target) {
    const c = p.hand.splice(handIdx, 1)[0]; if (!c) return null;
    if (target != null) c.target = target;
    p.slots[slot].push(c); return c;
  };
  S.remove = function (G, p, slot, idx) {
    const c = p.slots[slot][idx]; if (!c) return false;
    const price = S.removeCost(c); if (p.coins < price) return false;
    p.coins -= price; p.slots[slot].splice(idx, 1); G.disc[c.tier].push(c); return true;
  };
  S.convert = function (G, p, n) { n = Math.max(0, Math.min(n, p.coins)); p.coins -= n; p.score += n; S.checkFinal(G); return n; };

  S.endTurn = function (G) {
    G.cur++;
    if (G.cur >= G.players.length) { G.cur = 0; if (G.final || G.round >= S.ROUNDS) G.ended = true; else { G.round++; G.shop.forEach((row) => row.forEach((c) => { c.age = (c.age || 0) + 1; })); } }
  };
  S.ranking = (G) => G.players.slice().sort((a, b) => b.score - a.score || b.coins - a.coins);
})(typeof window !== 'undefined' ? window : globalThis);
