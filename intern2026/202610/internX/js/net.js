/* サイコス — オンライン対戦の通信（PeerJS）
   仕組み：全員の端末が同じ乱数の種(seed)で同じゲームを動かし、「人間の操作」だけを送り合う（ロックステップ）。
   ・接続の取り次ぎだけ PeerJS 公式のクラウドサーバーを使い、対戦中のデータは端末同士で直接やりとりする
   ・ホスト（親）が中継役になり、参加者同士はつながない（最大4人）
   ・全員が「ゲーム中の全操作の記録(log)」を持ち、この端末にも保存する（再読み込み・復帰・親の交代に使う）
   ・参加者の接続が切れたら、親が「auto」の印を全員に配り、その席はCPUが代わりに打つ。戻ると親が記録を渡し、早送りで再現する
   ・親が切れたら、あらかじめ決めてある「後継の親」（若番の参加者）が新しい部屋を作って引き継ぐ。元の親が戻ったら、参加者として入り、
     追いついたあとで「親に戻りますか？」と尋ねる */
(function (g) {
  const S = g.SAI;
  const N = S.net = { on: false, me: 0, n: 1, host: false, ready: false, catching: false, names: [], seed: 0, wasHost: false,
    onClose: null, onLobby: null, onPeer: null, onCaught: null, onKicked: null, onTakeover: null };
  const PREFIX = 'saikosu1-';
  const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // 読み間違えやすい文字（I O L 0 1）を除く
  const INGAME = ['roll', 'shopdone', 'end', 'bet', 'bid', 'convert', 'place', 'remove', 'deck', 'up'];
  const DEAD = 20000;       // これだけ何も届かなければ「切れた」とみなす(ms)
  let peer = null, hostConn = null, queues = {}, waiters = {};
  let guests = {};            // 親用：席 → { c: 接続(切れていれば null), token, name, seen, pending }
  let log = [];               // 全員：ゲーム中の全操作の記録
  let autoOn = {};            // 親用：いまCPU代行中の席
  let cpuN = 0, lobbyCb = null, hostName = '', roomCode = '', myToken = null, nextCode = '', succ = -1, tokens = {};
  let epoch = 0, gcode = '', leaving = false, timer = null, lastHost = 0, lost = false, saveT = null, autoAllOnCaught = false, joinSeq = 0;

  /* ---- ニックネーム：記号などを除き、8文字まで（相手の画面にも出るので、画面を壊す文字は入れない） ---- */
  N.clean = (s) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>&"'`\\]/g, '').trim().slice(0, 8);
  const NICK = 'saikosu.nick';
  N.nick = { get() { try { return N.clean(localStorage.getItem(NICK) || ''); } catch (e) { return ''; } }, set(v) { try { localStorage.setItem(NICK, N.clean(v)); } catch (e) {} } };
  /* ---- 復帰用の記録（この端末だけ） ---- */
  const SESS = 'saikosu.sess';
  N.session = {
    get() { try { const v = JSON.parse(localStorage.getItem(SESS) || 'null'); if (v && v.role && v.code && Date.now() - v.t < 6 * 3600 * 1000) return v; } catch (e) {} return null; },
    set(v) { try { localStorage.setItem(SESS, JSON.stringify(Object.assign({ t: Date.now() }, v))); } catch (e) {} },
    clear() { try { localStorage.removeItem(SESS); } catch (e) {} }
  };
  const rnd = (len) => { const a = new Uint8Array(len); if (g.crypto && g.crypto.getRandomValues) g.crypto.getRandomValues(a); else a.forEach((_, i) => { a[i] = Math.random() * 256; }); return Array.from(a, (x) => ALPHA[x % ALPHA.length]).join(''); };
  const newCode = () => rnd(5);
  // 親が交代するたびに「世代(epoch)」が1つ進む。次の世代の部屋コードは、ゲームの元の部屋コード＋世代から全員が同じ計算で求められる
  // （連絡が途中で途切れても、全員が同じ次の部屋を探せる）
  function codeFor(gc, e) {
    let h = 2166136261; const str = gc + '#' + e;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    let out = ''; for (let i = 0; i < 5; i++) { out += ALPHA[h % ALPHA.length]; h = (Math.imul(h, 1103515245) + 12345) >>> 0; }
    return out;
  }
  // 記録から、これから試す部屋コードの並び（取り逃した交代が数回あっても追えるよう、数世代先まで）
  N.codesFor = (rec, self) => { const gc = rec.gcode || rec.code, e = rec.epoch || 0, a = self ? [rec.code] : []; for (let i = 1; i <= 3; i++) a.push(codeFor(gc, e + i)); return a; };
  function doSave() {
    clearTimeout(saveT); saveT = null; if (!N.on || leaving) return;
    N.session.set({ role: N.host ? 'host' : 'guest', gcode, epoch, code: roomCode, nextCode, succ, seat: N.me, token: myToken, tokens: (N.host || N.me === succ) ? tokens : undefined,
      names: N.names, seed: N.seed, n: N.n, cpu: N.cpu || 0, wasHost: N.wasHost, log });
  }
  const save = (now) => { if (!N.on) return; if (now) doSave(); else if (!saveT) saveT = setTimeout(doSave, 1500); };
  N.save = save;

  function peerOptions() {
    // テスト用：手元（localhost）の取り次ぎサーバーを使う指定だけ受け付ける。ふだんはPeerJS公式のクラウドを使う
    const q = new URLSearchParams(location.search), h = q.get('peerhost');
    if (h && (h === 'localhost' || h === '127.0.0.1')) return { host: h, port: +(q.get('peerport') || 9000), path: q.get('peerpath') || '/', secure: false };
    return {};
  }
  N.load = () => new Promise((res, rej) => {
    if (g.Peer) return res();
    const s = document.createElement('script'); s.src = 'js/vendor/peerjs.min.js?v=1'; s.onload = () => res(); s.onerror = () => rej(new Error('PeerJSを読み込めませんでした')); document.head.append(s);
  });
  N.reset = () => {
    try { peer && peer.destroy(); } catch (e) {} peer = null; hostConn = null; queues = {}; waiters = {}; guests = {}; log = []; autoOn = {}; tokens = {}; nextCode = ''; succ = -1;
    N.on = false; N.ready = false; N.catching = false; N.host = false; lobbyCb = null; cpuN = 0; N.cpu = 0; clearInterval(timer); timer = null; lost = false; autoAllOnCaught = false; joinSeq++;
  };
  // ページを閉じる・離れるときは、記録を保存し、相手にすぐ切れたことが伝わるよう自分から閉じる
  g.addEventListener('pagehide', () => { try { if (!N.on) return; doSave(); leaving = true; if (hostConn) hostConn.close(); Object.keys(guests).forEach((s) => { if (guests[s].c) guests[s].c.close(); }); if (peer) peer.destroy(); } catch (e) {} });
  // アプリを切り替えている間に取り次ぎサーバーとの接続が切れても、戻ったらすぐ・また一定間隔で、同じ部屋コードのまま張り直す
  const revive = () => { try { if (peer && !peer.destroyed && peer.disconnected) peer.reconnect(); } catch (e) {} };
  setInterval(revive, 2500);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { revive(); setTimeout(revive, 600); } });
  g.addEventListener('pageshow', (e) => { if (e.persisted || leaving) location.reload(); });   // 戻る操作などで古い状態が復元されたら、読み込み直す
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') doSave(); });

  /* ---- 受信：席ごとのFIFOキュー（親の合図 ctl だけは専用のキュー） ---- */
  const qkey = (m) => (m.k === 'ctl' ? 'ctl' : m.from);
  function push(m) {
    const k = qkey(m); (queues[k] = queues[k] || []).push(m);
    if (waiters[k]) { const w = waiters[k]; waiters[k] = null; w(queues[k].shift()); }
  }
  const record = (m) => { log.push(m); save(); };
  N.pending = (seat) => (queues[seat] || []).length;
  N.endCatch = (skipSelf) => {
    if (!N.catching) return; N.catching = false; lastHost = Date.now();
    if (!N.host && hostConn) try { hostConn.send({ k: 'caught' }); } catch (e) {}   // 追いついた（親は、追いつくまでの沈黙を切断とみなさない）
    if (autoAllOnCaught) { autoAllOnCaught = false; for (let s = 0; s < N.n - (N.cpu | 0); s++) { if (skipSelf && s === N.me) continue; injectAuto(s); } }   // 親が再起動した：全員の席をいったんCPU代行にして、戻ってきた人から人間に返す
    if (N.onCaught) N.onCaught();
  };
  N.next = (key) => new Promise((res) => {
    let q = queues[key]; if (q && q.length) return res(q.shift());
    N.endCatch();   // 記録を読み終えた＝いまの局面に追いついた
    q = queues[key]; if (q && q.length) return res(q.shift());
    waiters[key] = res;
  });
  // seat の人の操作を、until の種類が来るまで順に処理する（途中の操作は apply で反映）。「auto」（切断の印）が来たら止めて返す
  N.pump = async (seat, until, apply) => {
    for (;;) { const m = await N.next(seat); if (m.k === until || m.k === 'auto') return m; if (apply) await apply(m); }
  };
  function bcast(m, except) { Object.keys(guests).forEach((s) => { const c = guests[s].c; if (c && c !== except) try { c.send(m); } catch (e) {} }); }
  N.send = (m) => {
    if (!N.on) return; m.from = N.me; record(m);
    if (N.host) bcast(m); else if (hostConn) try { hostConn.send(m); } catch (e) {}
  };

  /* ---- 親 ---- */
  const seatOf = (c) => { const k = Object.keys(guests).find((s) => guests[s].c === c); return k == null ? -1 : +k; };
  const rosterNames = () => [hostName || ''].concat(Object.keys(guests).map(Number).sort().map((s) => guests[s].name || ''));
  function lobbyBroadcast() {
    const names = rosterNames();
    Object.keys(guests).forEach((s) => { const c = guests[s].c; if (c) try { c.send({ k: 'lobby', count: names.length, names, seat: +s, cpu: cpuN }); } catch (e) {} });
    if (lobbyCb) lobbyCb({ count: names.length, names, cpu: cpuN });
  }
  function reject(c) { try { c.send({ k: 'lobby', full: true }); } catch (e) {} setTimeout(() => { try { c.close(); } catch (e) {} }, 300); }
  function deriveAuto() { const a = {}; log.forEach((e) => { if (e.k === 'auto') a[e.from] = true; else if (e.k === 'ctl' && e.back) a[e.seat] = false; }); return a; }
  function injectAuto(seat) {
    if (autoOn[seat]) return; autoOn[seat] = true;
    const m = { k: 'auto', from: seat }; record(m); bcast(m); push(m);
  }
  // 後継の親（接続している若番の参加者）を決めて、全員に知らせる。後継には、引き継ぎに必要な合言葉の表も渡す
  function announceSucc(force) {
    if (!N.host) return;
    const cand = Object.keys(guests).map(Number).filter((s) => guests[s].c).sort((a, b) => a - b);
    if (!force && succ >= 0 && guests[succ] && guests[succ].c) return;
    succ = cand.length ? cand[0] : -1; nextCode = codeFor(gcode, epoch + 1);
    const base = { k: 'succ', seat: succ, code: nextCode };
    Object.keys(guests).forEach((s) => { const c = guests[s].c; if (c) try { c.send(+s === succ ? Object.assign({ tokens }, base) : base); } catch (e) {} });
    save();
  }
  function hello(c, m) {
    if (seatOf(c) >= 0) return;
    if (N.on) { // ゲーム中：合言葉が合えば「復帰」、それ以外は断る
      const s = m.token && Object.keys(guests).find((k) => guests[k].token === m.token);
      if (s != null && s !== false && s !== undefined) return rejoin(c, +s);
      return reject(c);
    }
    const free = [1, 2, 3].find((s) => s <= 3 - cpuN && !guests[s]);
    if (!free) return reject(c);
    guests[free] = { c, token: rnd(12), name: N.clean(m.name) };
    try { c.send({ k: 'welcome', seat: free, token: guests[free].token }); } catch (e) {}
    lobbyBroadcast();
  }
  function rejoin(c, seat) {
    const gg = guests[seat], old = gg.c;
    if (old && old !== c) { injectAuto(seat); gg.c = null; try { old.close(); } catch (e) {} }  // 切れたのに気づけていなかった場合
    gg.c = c; gg.seen = Date.now(); gg.pending = 0; gg.grace = Date.now() + 120000;
    try { c.send({ k: 'resume', seed: N.seed, n: N.n, cpu: N.cpu || 0, seat, names: N.names, log, gcode, epoch, nextCode, succ, tokens: seat === succ ? tokens : undefined }); } catch (e) {}
    if (N.onPeer) N.onPeer(seat, true);
    announceSucc();
  }
  // 操作の中身が常識の範囲か（整数・範囲）を確かめる。変な値で全員の画面が止まらないように
  const I = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  function valid(m) {
    switch (m.k) {
      case 'roll': case 'shopdone': case 'end': return true;
      case 'convert': return I(m.n, 1, 99999);
      case 'bid': return I(m.n, 0, 99999);
      case 'bet': return I(m.opp, 0, 3) && I(m.n, 0, 99999);
      case 'place': return I(m.hi, 0, 99) && I(m.slot, 0, 5) && (m.target == null || (Array.isArray(m.target) && m.target.length <= 6 && m.target.every((x) => I(x, 0, 5))));
      case 'remove': return I(m.s, 0, 5) && I(m.i, 0, 99);
      case 'deck': return I(m.t, 0, 2);
      case 'up': return I(m.t, 0, 2) && I(m.i, 0, 9);
    }
    return false;
  }
  function onHostData(c, m) {
    if (!m || typeof m !== 'object') return;
    if (m.k === 'hello') return hello(c, m);
    const seat = seatOf(c); if (seat >= 0) guests[seat].seen = Date.now();
    if (seat < 0 || !N.on) return;
    if (m.k === 'caught') { guests[seat].grace = 0; return; }
    if (m.k === 'handback') { if (seat === 0) migrateTo(seat); return; }   // 元の親（席0）からの依頼だけ受け付ける
    if (INGAME.indexOf(m.k) < 0 || !valid(m)) return;
    m = Object.assign({ k: m.k }, m, { from: seat });        // 送り主は接続から決める（なりすまし防止）
    record(m); bcast(m, c); push(m);
  }
  function onHostClose(c) {
    if (leaving) return;
    const seat = seatOf(c); if (seat < 0) return;
    if (!N.on) { delete guests[seat]; lobbyBroadcast(); return; }
    guests[seat].c = null; injectAuto(seat);
    if (N.onPeer) N.onPeer(seat, false);
    if (seat === succ) announceSucc(true);
  }
  function attachHost() {
    peer.on('connection', (c) => {
      c.on('data', (m) => onHostData(c, m));
      c.on('close', () => onHostClose(c)); c.on('error', () => onHostClose(c));
    });
  }
  // 親の見張り：参加者へ生存確認を送り、長く何も届かない人は切れたとみなす。戻ってこない人もCPU代行にする
  function hostTimers() {
    clearInterval(timer);
    timer = setInterval(() => {
      const t = Date.now(); bcast({ k: 'hb' });
      Object.keys(guests).forEach((s) => {
        const gg = guests[s];
        if (gg.c && t - gg.seen > DEAD && !(gg.grace && t < gg.grace)) { const c = gg.c; onHostClose(c); try { c.close(); } catch (e) {} }
        else if (!gg.c && gg.pending && t - gg.pending > 30000) { gg.pending = 0; injectAuto(+s); }
      });
    }, 4000);
  }
  N.hostRoom = (name, cb) => { // cb({code}) / cb({count,names}) / cb({error})
    N.reset(); N.host = true; N.me = 0; N.wasHost = false; hostName = N.clean(name); lobbyCb = cb;
    const code = newCode();
    peer = new g.Peer(PREFIX + code, peerOptions());
    peer.on('open', () => { N.ready = true; cb({ code }); });
    peer.on('error', (e) => { if (e.type === 'unavailable-id') { N.hostRoom(name, cb); } else cb({ error: e.type || 'error' }); });
    attachHost(); roomCode = code;
    return code;
  };
  // 参加人数に足りない席をCPUで埋める（人間＋CPUで最大4人）。いまの人間の数を超えない範囲で決める
  N.setCpu = (k) => { const humans = 1 + Object.keys(guests).length; cpuN = Math.max(0, Math.min(k | 0, 4 - humans)); lobbyBroadcast(); return cpuN; };
  N.startGame = () => {
    const seats = Object.keys(guests).map(Number).sort(), n = seats.length + 1 + cpuN;
    const ng = {}; seats.forEach((s, i) => { ng[i + 1] = guests[s]; }); guests = ng;         // 席を詰める
    const used = {};
    const names = [hostName].concat(seats.map((s, i) => ng[i + 1].name), Array.from({ length: cpuN }, (_, i) => 'CPU' + (i + 1))).map((nm, i) => {
      let t = nm || ('プレイヤー' + (i + 1)); if (used[t]) { let k = 2; while (used[t + '(' + k + ')']) k++; t += '(' + k + ')'; } used[t] = 1; return t;
    });
    N.seed = (Math.random() * 4294967296) >>> 0; N.n = n; N.cpu = cpuN; N.names = names; N.me = 0; N.wasHost = true; gcode = roomCode; epoch = 0; log = []; autoOn = {}; N.on = true; lobbyCb = null;
    myToken = rnd(12); tokens = { 0: myToken }; Object.keys(guests).forEach((s) => { tokens[s] = guests[s].token; });
    const now = Date.now(); Object.keys(guests).forEach((s) => { guests[s].seen = now; });
    Object.keys(guests).forEach((s) => { try { guests[s].c.send({ k: 'start', seed: N.seed, n, seat: +s, names, gcode, cpu: cpuN }); } catch (e) {} });
    hostTimers(); succ = -1; announceSucc(true); save(true);
    return { seed: N.seed, n, seat: 0, names, cpu: cpuN };
  };
  // 自動で戻すかどうかの合図（親だけが出す）。接続が戻っている席なら、人間に操作を返す。
  // 親が交代した直後など、前の親が出した合図がまだ読まれていなければ、それを先に使う
  N.ctlNext = async (seat) => {
    if (!N.host || N.pending('ctl')) return N.next('ctl');
    const back = seat === N.me || !!(guests[seat] && guests[seat].c);
    if (back) autoOn[seat] = false;
    const m = { k: 'ctl', seat, back, from: 0 }; record(m); bcast(m); return m;
  };
  // 親が手動で「待たずにCPUに任せる」
  N.forceAuto = (seat) => injectAuto(seat);
  N.connected = (seat) => !!(guests[seat] && guests[seat].c);

  /* ---- 親の引き継ぎ（後継の親が、その場で新しい部屋を作る） ---- */
  function becomeHost(code, tk, ep) {
    epoch = ep; clearInterval(timer); timer = null; lost = false;
    try { hostConn && hostConn.close(); } catch (e) {} hostConn = null; try { peer && peer.destroy(); } catch (e) {} peer = null;
    N.host = true; roomCode = code; if (tk) tokens = tk; myToken = tokens[N.me] || myToken; autoOn = deriveAuto();
    guests = {}; const t = Date.now();
    Object.keys(tokens).forEach((s) => { if (+s !== N.me) guests[s] = { c: null, token: tokens[s], name: (N.names || [])[s] || '', seen: t, pending: t }; });
    nextCode = ''; succ = -1;
    let tries = 0;
    const open = () => {
      peer = new g.Peer(PREFIX + code, peerOptions());
      peer.on('open', () => {
        N.ready = true; hostTimers(); attachHost();
        for (let s = 0; s < N.n - (N.cpu | 0); s++) if (s !== N.me) injectAuto(s);   // ほかの席は、再接続してくるまでCPU代行
        save(true); if (N.onTakeover) N.onTakeover();
      });
      peer.on('error', (e) => { if (e.type === 'unavailable-id' && tries++ < 8) { try { peer.destroy(); } catch (x) {} setTimeout(open, 2500); } else { if (N.onClose) N.onClose('lost'); } });
    };
    open();
  }
  // 親を、参加者の一人（target）に渡す（元の親が戻ってきて、戻りたいと言ったとき）
  function migrateTo(target) {
    if (!N.host || !guests[target]) return;
    const ep = epoch + 1, code = codeFor(gcode, ep);
    Object.keys(guests).forEach((s) => { const c = guests[s].c; if (c) try { c.send({ k: 'migrate', seat: target, code, epoch: ep, tokens: +s === target ? tokens : undefined }); } catch (e) {} });
    N.session.set({ role: 'guest', gcode, epoch: ep, code, nextCode: roomCode, succ: -1, seat: N.me, token: myToken, names: N.names, seed: N.seed, n: N.n, cpu: N.cpu || 0, wasHost: N.wasHost, log: [] });
    lost = true; N.on = false; clearInterval(timer);
    setTimeout(() => { if (N.onClose) N.onClose('migrate'); }, 900);
  }
  N.handback = () => { if (hostConn) try { hostConn.send({ k: 'handback' }); } catch (e) {} };

  /* ---- 参加者 ---- */
  function hostLost() {
    if (lost || N.host) return;
    if (!N.on) { lost = true; if (N.onLobby) N.onLobby({ k: 'gone' }); return; }
    lost = true;
    if (N.me === succ && succ >= 0 && Object.keys(tokens).length) {
      // 後継：まず元の親がまだ生きていないか数回確かめ、だめなら自分が親を引き継ぐ
      let i = 0;
      const tryOld = () => {
        probe(roomCode, 3500, (ok) => {
          if (ok) { if (N.onClose) N.onClose('lost'); return; }
          if (++i < 3) setTimeout(tryOld, 500); else becomeHost(codeFor(gcode, epoch + 1), null, epoch + 1);
        });
      };
      tryOld(); return;
    }
    if (N.onClose) N.onClose('lost');
  }
  // 部屋が生きているかだけ確かめる（つないですぐ切る）
  function probe(code, ms, cb) {
    let done = false; const fin = (ok) => { if (done) return; done = true; clearTimeout(tm); try { c && c.close(); } catch (e) {} cb(ok); };
    let c = null; const tm = setTimeout(() => fin(false), ms);
    try {
      const p = peer && !peer.destroyed ? peer : null; if (!p) return fin(false);
      p.on('error', (e) => { if (e.type === 'peer-unavailable') fin(false); });
      c = p.connect(PREFIX + code, { reliable: true }); c.on('open', () => fin(true)); c.on('error', () => fin(false));
    } catch (e) { fin(false); }
  }
  function onGuestData(m) {
    if (!m || typeof m !== 'object') return;
    lastHost = Date.now();
    if (m.k === 'hb') return;
    if (m.k === 'welcome') { myToken = m.token; N.me = m.seat; if (N.onLobby) N.onLobby(m); return; }
    if (m.k === 'lobby') { if (N.onLobby) N.onLobby(m); return; }
    if (m.k === 'start') { N.begin(m); if (N.onLobby) N.onLobby(m); return; }
    if (m.k === 'resume') {
      N.begin(m); queues = {}; waiters = {}; N.catching = true; log = (m.log || []).filter((e) => e && typeof e === 'object');
      log.forEach(push);
      if (N.onLobby) N.onLobby(m); return;
    }
    if (m.k === 'succ') { succ = m.seat; nextCode = codeFor(gcode, epoch + 1); if (m.tokens) tokens = m.tokens; save(); return; }
    if (m.k === 'migrate') {
      lost = true;
      if (m.seat === N.me && m.tokens) { becomeHost(m.code, m.tokens, m.epoch); return; }
      N.session.set({ role: 'guest', gcode, epoch: m.epoch, code: m.code, nextCode: roomCode, succ: -1, seat: N.me, token: myToken, names: N.names, seed: N.seed, n: N.n, cpu: N.cpu || 0, wasHost: N.wasHost, log: [] });
      N.on = false; if (N.onClose) N.onClose('migrate'); return;
    }
    if (m.k === 'auto' && m.from === N.me && N.on && !N.catching) { if (N.onKicked) N.onKicked(); return; }   // 自分の席がCPU代行にされた
    if (typeof m.from !== 'number' && m.k !== 'ctl') return;
    if (N.on) { log.push(m); save(); }
    push(m);
  }
  // 部屋に入る。codes は試す部屋コードの並び（親の部屋→後継の部屋）。opts: { token, retryMs, wasHost }
  N.joinRoom = (codes, name, cb, opts) => { // cb({connected}) / cb({error})
    opts = opts || {}; codes = [].concat(codes).map((c) => String(c).toUpperCase().replace(/[^A-Z0-9]/g, '')).filter(Boolean);
    N.reset(); N.host = false; N.wasHost = !!opts.wasHost; myToken = opts.token || null;
    const my = joinSeq, deadline = Date.now() + (opts.retryMs || 0);
    let idx = 0, finished = false, cur = null;
    const alive = () => !finished && my === joinSeq;
    function retry(err) {
      if (!alive()) return;
      if (Date.now() < deadline) setTimeout(() => { if (alive()) attempt(); }, 2000);
      else { finished = true; cb({ error: err || 'error' }); }
    }
    function attempt() {
      if (!alive()) return;
      const code = codes[idx++ % codes.length]; let done = false, tm = null;
      let c; try { c = peer.connect(PREFIX + code, { reliable: true }); } catch (e) { return retry('error'); }
      cur = { fail: (err) => { if (done) return; done = true; clearTimeout(tm); try { c.close(); } catch (e) {} retry(err); } };
      tm = setTimeout(() => cur && cur.fail('timeout'), 7000);
      c.on('open', () => {
        if (done || !alive()) return; done = true; clearTimeout(tm); finished = true;
        hostConn = c; roomCode = code; lastHost = Date.now(); lost = false;
        c.on('data', onGuestData); c.on('close', hostLost); c.on('error', hostLost);
        try { c.send({ k: 'hello', name: N.clean(name), token: myToken }); } catch (e) {}
        clearInterval(timer);
        timer = setInterval(() => {
          if (hostConn) try { hostConn.send({ k: 'hb' }); } catch (e) {}
          if (N.on && !N.host && !lost && !N.catching && Date.now() - lastHost > DEAD) { try { hostConn.close(); } catch (e) {} hostLost(); }
        }, 5000);
        cb({ connected: true });
      });
    }
    function start() {
      try { peer && peer.destroy(); } catch (e) {}
      peer = new g.Peer(undefined, peerOptions());
      peer.on('open', () => { if (alive()) attempt(); });
      peer.on('error', (e) => {
        if (!alive()) return; const t = e.type || 'error';
        if (t === 'peer-unavailable' && cur) return cur.fail(t);
        if (opts.retryMs && Date.now() < deadline) setTimeout(() => { if (alive()) start(); }, 2000);
        else { finished = true; cb({ error: t }); }
      });
    }
    start();
  };
  N.begin = (m) => {
    N.on = true; N.n = m.n; N.cpu = m.cpu | 0; N.me = m.seat; N.names = (m.names || []).map((x) => N.clean(x)); N.seed = m.seed;
    if (m.gcode) gcode = m.gcode;
    epoch = m.epoch || 0;
    if (m.nextCode != null) nextCode = m.nextCode; if (m.succ != null) succ = m.succ; if (m.tokens) tokens = m.tokens;
    save(true);
  };
  // 親が再読み込みなどで落ちたあと、この端末に残した記録から同じ部屋を作り直す（以前の部屋コードをそのまま使う）
  N.hostResume = (rec, cb) => { // cb({ready}) / cb({error})
    N.reset(); N.host = true; N.on = true; N.me = rec.seat; N.n = rec.n; N.cpu = rec.cpu | 0; N.names = rec.names || []; N.seed = rec.seed; N.wasHost = true;
    gcode = rec.gcode || rec.code; epoch = rec.epoch || 0; tokens = rec.tokens || {}; myToken = tokens[N.me]; nextCode = rec.nextCode || ''; succ = rec.succ == null ? -1 : rec.succ; roomCode = rec.code;
    log = (rec.log || []).filter((e) => e && typeof e === 'object'); autoOn = deriveAuto(); log.forEach(push);
    N.catching = true; autoAllOnCaught = true;
    guests = {}; const t = Date.now();
    Object.keys(tokens).forEach((s) => { if (+s !== N.me) guests[s] = { c: null, token: tokens[s], name: N.names[s] || '', seen: t, pending: t }; });
    let tries = 0;
    const open = () => {
      peer = new g.Peer(PREFIX + rec.code, peerOptions());
      peer.on('open', () => { N.ready = true; hostTimers(); attachHost(); save(true); cb({ ready: true }); });
      peer.on('error', (e) => { if (e.type === 'unavailable-id' && tries++ < 15) { try { peer.destroy(); } catch (x) {} setTimeout(open, 2500); } else cb({ error: e.type || 'error' }); });
    };
    open();
  };
})(window);
