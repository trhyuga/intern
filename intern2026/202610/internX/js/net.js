/* サイコス — オンライン対戦の通信（PeerJS）
   仕組み：全員の端末が同じ乱数の種(seed)で同じゲームを動かし、「人間の操作」だけを送り合う（ロックステップ）。
   ・接続の取り次ぎだけ PeerJS 公式のクラウドサーバーを使い、対戦中のデータは端末同士で直接やりとりする
   ・ホスト（部屋を作った人）が中継役になり、参加者同士はつながない（最大4人）
   ・参加者の接続が切れたら、ホストが「auto」の印を全員に配り、その席はCPUが代わりに打つ
   ・ホストはゲーム中の全操作を記録（log）しており、戻ってきた参加者にそれを渡して、同じゲームを早送りで再現させる */
(function (g) {
  const S = g.SAI;
  const N = S.net = { on: false, me: 0, n: 1, host: false, ready: false, catching: false, names: [], seed: 0,
    onClose: null, onLobby: null, onPeer: null, onCaught: null, onKicked: null };
  const PREFIX = 'saikosu1-';
  const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // 読み間違えやすい文字（I O L 0 1）を除く
  const INGAME = ['roll', 'shopdone', 'end', 'bet', 'bid', 'convert', 'place', 'remove', 'deck', 'up'];
  let peer = null, hostConn = null, queues = {}, waiters = {};
  let guests = {};            // ホスト用：席 → { c: 接続(切れていれば null), token, name }
  let log = [], autoOn = {};  // ホスト用：全操作の記録 / いまCPU代行中の席
  let lobbyCb = null, hostName = '', roomCode = '', myToken = null, hb = null;

  /* ---- ニックネーム：記号などを除き、8文字まで（相手の画面にも出るので、画面を壊す文字は入れない） ---- */
  N.clean = (s) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>&"'`\\]/g, '').trim().slice(0, 8);
  const NICK = 'saikosu.nick';
  N.nick = { get() { try { return N.clean(localStorage.getItem(NICK) || ''); } catch (e) { return ''; } }, set(v) { try { localStorage.setItem(NICK, N.clean(v)); } catch (e) {} } };
  /* ---- 復帰用の記録（この端末だけ。部屋コードと本人確認用の合言葉） ---- */
  const SESS = 'saikosu.sess';
  N.session = {
    get() { try { const v = JSON.parse(localStorage.getItem(SESS) || 'null'); if (v && v.code && v.token && Date.now() - v.t < 6 * 3600 * 1000) return v; } catch (e) {} return null; },
    set(v) { try { localStorage.setItem(SESS, JSON.stringify(Object.assign({ t: Date.now() }, v))); } catch (e) {} },
    clear() { try { localStorage.removeItem(SESS); } catch (e) {} }
  };
  const rand = (n) => { const a = new Uint8Array(n); (g.crypto || {}).getRandomValues ? g.crypto.getRandomValues(a) : a.forEach((_, i) => { a[i] = Math.random() * 256; }); return Array.from(a, (x) => ALPHA[x % ALPHA.length]).join(''); };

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
    try { peer && peer.destroy(); } catch (e) {} peer = null; hostConn = null; queues = {}; waiters = {}; guests = {}; log = []; autoOn = {};
    N.on = false; N.ready = false; N.catching = false; N.host = false; lobbyCb = null; clearInterval(hb); hb = null;
  };
  // ページを閉じるときは、相手にすぐ切れたことが伝わるよう自分から閉じる
  g.addEventListener('pagehide', () => { try { if (hostConn) hostConn.close(); if (peer) peer.destroy(); } catch (e) {} });

  /* ---- 受信：席ごとのFIFOキュー（ホストの合図 ctl だけは専用のキュー） ---- */
  const qkey = (m) => (m.k === 'ctl' ? 'ctl' : m.from);
  function push(m) {
    const k = qkey(m); (queues[k] = queues[k] || []).push(m);
    if (waiters[k]) { const w = waiters[k]; waiters[k] = null; w(queues[k].shift()); }
  }
  N.pending = (seat) => (queues[seat] || []).length;
  N.endCatch = () => { if (N.catching) { N.catching = false; if (N.onCaught) N.onCaught(); } };
  N.next = (key) => new Promise((res) => {
    const q = queues[key]; if (q && q.length) return res(q.shift());
    N.endCatch();   // 記録を読み終えた＝いまの局面に追いついた
    waiters[key] = res;
  });
  // seat の人の操作を、until の種類が来るまで順に処理する（途中の操作は apply で反映）。
  // 「auto」（切断された印）が来たら、そこで止めて返す
  N.pump = async (seat, until, apply) => {
    for (;;) { const m = await N.next(seat); if (m.k === until || m.k === 'auto') return m; if (apply) await apply(m); }
  };
  function bcast(m, except) { Object.keys(guests).forEach((s) => { const c = guests[s].c; if (c && c !== except) try { c.send(m); } catch (e) {} }); }
  N.send = (m) => {
    if (!N.on) return; m.from = N.me;
    if (N.host) { log.push(m); bcast(m); } else if (hostConn) try { hostConn.send(m); } catch (e) {}
  };

  /* ---- ホスト ---- */
  const seatOf = (c) => { const k = Object.keys(guests).find((s) => guests[s].c === c); return k == null ? -1 : +k; };
  const rosterNames = () => [hostName || ''].concat(Object.keys(guests).map(Number).sort().map((s) => guests[s].name || ''));
  function lobbyBroadcast() {
    const names = rosterNames();
    Object.keys(guests).forEach((s) => { const c = guests[s].c; if (c) try { c.send({ k: 'lobby', count: names.length, names, seat: +s }); } catch (e) {} });
    if (lobbyCb) lobbyCb({ count: names.length, names });
  }
  function reject(c) { try { c.send({ k: 'lobby', full: true }); } catch (e) {} setTimeout(() => { try { c.close(); } catch (e) {} }, 300); }
  function injectAuto(seat) {
    if (autoOn[seat]) return; autoOn[seat] = true;
    const m = { k: 'auto', from: seat }; log.push(m); bcast(m); push(m);
  }
  function hello(c, m) {
    if (seatOf(c) >= 0) return;
    if (N.on) { // ゲーム中：合言葉が合えば「復帰」、それ以外は断る
      const s = m.token && Object.keys(guests).find((k) => guests[k].token === m.token);
      if (s) return rejoin(c, +s);
      return reject(c);
    }
    const free = [1, 2, 3].find((s) => !guests[s]);
    if (!free) return reject(c);
    guests[free] = { c, token: rand(12), name: N.clean(m.name) };
    try { c.send({ k: 'welcome', seat: free, token: guests[free].token }); } catch (e) {}
    lobbyBroadcast();
  }
  function rejoin(c, seat) {
    const old = guests[seat].c;
    if (old && old !== c) { injectAuto(seat); guests[seat].c = null; try { old.close(); } catch (e) {} }  // 切れたのに気づけていなかった場合
    guests[seat].c = c;
    try { c.send({ k: 'resume', seed: N.seed, n: N.n, seat, names: N.names, log }); } catch (e) {}
    if (N.onPeer) N.onPeer(seat, true);
  }
  function onHostData(c, m) {
    if (!m || typeof m !== 'object') return;
    if (m.k === 'hello') return hello(c, m);
    const seat = seatOf(c); if (seat >= 0) guests[seat].seen = Date.now();
    if (seat < 0 || !N.on || INGAME.indexOf(m.k) < 0) return;
    m = Object.assign({}, m, { from: seat });        // 送り主は接続から決める（なりすまし防止）
    log.push(m); bcast(m, c); push(m);
  }
  function onHostClose(c) {
    const seat = seatOf(c); if (seat < 0) return;
    if (!N.on) { delete guests[seat]; lobbyBroadcast(); return; }
    guests[seat].c = null; injectAuto(seat);
    if (N.onPeer) N.onPeer(seat, false);
  }
  N.hostRoom = (name, cb) => { // cb({code}) / cb({count,names}) / cb({error})
    N.reset(); N.host = true; N.me = 0; hostName = N.clean(name); lobbyCb = cb;
    const code = Array.from({ length: 5 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
    peer = new g.Peer(PREFIX + code, peerOptions());
    peer.on('open', () => { N.ready = true; cb({ code }); });
    peer.on('error', (e) => { if (e.type === 'unavailable-id') { N.hostRoom(name, cb); } else cb({ error: e.type || 'error' }); });
    peer.on('connection', (c) => {
      c.on('data', (m) => onHostData(c, m));
      c.on('close', () => onHostClose(c)); c.on('error', () => onHostClose(c));
    });
    return code;
  };
  N.startGame = () => {
    const seats = Object.keys(guests).map(Number).sort(), n = seats.length + 1;
    const ng = {}; seats.forEach((s, i) => { ng[i + 1] = guests[s]; }); guests = ng;         // 席を詰める
    const used = {};
    const names = [hostName].concat(seats.map((s, i) => ng[i + 1].name)).map((nm, i) => {
      let t = nm || ('プレイヤー' + (i + 1)); if (used[t]) { let k = 2; while (used[t + '(' + k + ')']) k++; t += '(' + k + ')'; } used[t] = 1; return t;
    });
    N.seed = (Math.random() * 4294967296) >>> 0; N.n = n; N.names = names; N.me = 0; log = []; autoOn = {}; N.on = true; lobbyCb = null;
    const now = Date.now(); Object.keys(guests).forEach((s) => { guests[s].seen = now; });
    // 一定時間なにも届かない参加者は、切れたものとして扱う（参加者は数秒おきに生存確認 hb を送る）
    clearInterval(hb); hb = setInterval(() => { const t = Date.now(); Object.keys(guests).forEach((s) => { const gg = guests[s]; if (gg.c && t - gg.seen > 20000) { const c = gg.c; onHostClose(c); try { c.close(); } catch (e) {} } }); }, 4000);
    Object.keys(guests).forEach((s) => { try { guests[s].c.send({ k: 'start', seed: N.seed, n, seat: +s, names }); } catch (e) {} });
    return { seed: N.seed, n, seat: 0, names };
  };
  // 自動で戻すかどうかの合図（ホストだけが出す）。接続が戻っている席なら、人間に操作を返す
  N.ctl = (seat) => {
    const back = !!(guests[seat] && guests[seat].c);
    if (back) autoOn[seat] = false;
    const m = { k: 'ctl', seat, back, from: 0 }; log.push(m); bcast(m); return m;
  };
  // ホストが手動で「待たずにCPUに任せる」
  N.forceAuto = (seat) => injectAuto(seat);
  N.connected = (seat) => !!(guests[seat] && guests[seat].c);

  /* ---- 参加者 ---- */
  function onGuestData(m) {
    if (!m || typeof m !== 'object') return;
    if (m.k === 'welcome') { myToken = m.token; N.me = m.seat; if (N.onLobby) N.onLobby(m); return; }
    if (m.k === 'lobby' || m.k === 'start') { if (m.k === 'start') N.begin(m); if (N.onLobby) N.onLobby(m); return; }
    if (m.k === 'resume') {
      N.begin(m); queues = {}; waiters = {}; N.catching = true;
      (m.log || []).forEach((e) => { if (e && typeof e === 'object') push(e); });
      if (N.onLobby) N.onLobby(m); return;
    }
    if (m.k === 'auto' && m.from === N.me && N.on && !N.catching) { if (N.onKicked) N.onKicked(); return; }   // 自分の席がCPU代行にされた
    if (typeof m.from !== 'number' && m.k !== 'ctl') return;
    push(m);
  }
  N.joinRoom = (code, name, cb) => { // cb({connected}) / cb({error})
    N.reset(); N.host = false; roomCode = String(code).toUpperCase().replace(/[^A-Z0-9]/g, '');
    const sess = N.session.get(); myToken = sess && sess.code === roomCode ? sess.token : null;
    peer = new g.Peer(undefined, peerOptions());
    peer.on('error', (e) => cb({ error: e.type || 'error' }));
    peer.on('open', () => {
      hostConn = peer.connect(PREFIX + roomCode, { reliable: true });
      hostConn.on('open', () => { try { hostConn.send({ k: 'hello', name: N.clean(name), token: myToken }); } catch (e) {} cb({ connected: true }); });
      hostConn.on('data', onGuestData);
      hostConn.on('error', (e) => cb({ error: (e && e.type) || 'error' }));
      const f = () => { if (N.onClose) N.onClose(0); };
      hostConn.on('close', f); hostConn.on('error', f);
    });
  };
  N.begin = (m) => {
    if (!hb) hb = setInterval(() => { if (hostConn) try { hostConn.send({ k: 'hb' }); } catch (e) {} }, 5000);
    N.on = true; N.n = m.n; N.me = m.seat; N.names = m.names || []; N.seed = m.seed;
    N.session.set({ code: roomCode, token: myToken, seat: m.seat });
  };
})(window);
