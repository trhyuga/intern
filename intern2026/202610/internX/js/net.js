/* サイコス — オンライン対戦の通信（PeerJS）
   仕組み：全員の端末が同じ乱数の種(seed)で同じゲームを動かし、「人間の操作」だけを送り合う（ロックステップ）。
   ・接続の取り次ぎだけ PeerJS 公式のクラウドサーバーを使い、対戦中のデータは端末同士で直接やりとりする
   ・ホスト（部屋を作った人）が中継役になり、参加者同士はつながない（最大4人） */
(function (g) {
  const S = g.SAI;
  const N = S.net = { on: false, me: 0, n: 1, host: false, ready: false, onClose: null, onLobby: null };
  const PREFIX = 'saikosu1-';
  const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // 読み間違えやすい文字（I O L 0 1）を除く
  let peer = null, conns = [], hostConn = null, queues = {}, waiters = {};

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
  N.reset = () => { try { peer && peer.destroy(); } catch (e) {} peer = null; conns = []; hostConn = null; queues = {}; waiters = {}; N.on = false; N.ready = false; };

  /* ---- 受信：席ごとのFIFOキュー ---- */
  function push(m) {
    const k = m.from; (queues[k] = queues[k] || []).push(m);
    if (waiters[k]) { const w = waiters[k]; waiters[k] = null; w(queues[k].shift()); }
  }
  N.next = (seat) => new Promise((res) => { const q = queues[seat]; if (q && q.length) res(q.shift()); else waiters[seat] = res; });
  // seat の人の操作を、until の種類が来るまで順に処理する（途中の操作は apply で反映）
  N.pump = async (seat, until, apply) => {
    for (;;) { const m = await N.next(seat); if (m.k === until) return m; if (apply) await apply(m); }
  };
  N.send = (m) => {
    if (!N.on) return; m.from = N.me;
    if (N.host) conns.forEach((c) => { try { c.send(m); } catch (e) {} }); else if (hostConn) try { hostConn.send(m); } catch (e) {}
  };
  function onData(c, m) {
    if (!m || typeof m !== 'object') return;
    if (m.k === 'welcome' || m.k === 'lobby' || m.k === 'start') { if (N.onLobby) N.onLobby(m); return; }
    if (typeof m.from !== 'number') return;
    if (N.host) conns.forEach((x) => { if (x !== c) try { x.send(m); } catch (e) {} }); // 他の参加者へ中継
    push(m);
  }
  function watchClose(c, who) { const f = () => { if (N.onClose) N.onClose(who); }; c.on('close', f); c.on('error', f); }

  /* ---- ホスト ---- */
  N.hostRoom = (cb) => { // cb({code}) / cb({count}) / cb({error})
    N.reset(); N.host = true; N.me = 0;
    const code = Array.from({ length: 5 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
    peer = new g.Peer(PREFIX + code, peerOptions());
    peer.on('open', () => { N.ready = true; cb({ code }); });
    peer.on('error', (e) => { if (e.type === 'unavailable-id') { N.hostRoom(cb); } else cb({ error: e.type || 'error' }); });
    peer.on('connection', (c) => {
      if (conns.length >= 3 || N.on) { c.on('open', () => { c.send({ k: 'lobby', full: true }); setTimeout(() => c.close(), 300); }); return; }
      c.on('open', () => { conns.push(c); c.send({ k: 'welcome', seat: conns.length }); broadcastLobby(); cb({ count: conns.length + 1 }); });
      c.on('data', (m) => onData(c, m));
      const gone = () => { const i = conns.indexOf(c); if (i >= 0 && !N.on) { conns.splice(i, 1); broadcastLobby(); cb({ count: conns.length + 1 }); } else if (i >= 0 && N.onClose) N.onClose(i + 1); };
      c.on('close', gone); c.on('error', gone);
    });
    return code;
  };
  function broadcastLobby() { conns.forEach((c, i) => { try { c.send({ k: 'lobby', count: conns.length + 1, seat: i + 1 }); } catch (e) {} }); }
  N.startGame = () => {
    const seed = (Math.random() * 4294967296) >>> 0, n = conns.length + 1;
    conns.forEach((c, i) => c.send({ k: 'start', seed, n, seat: i + 1 }));
    N.on = true; N.n = n; N.me = 0; return { seed, n, seat: 0 };
  };

  /* ---- 参加者 ---- */
  N.joinRoom = (code, cb) => { // cb({connected}) / cb({error})
    N.reset(); N.host = false;
    peer = new g.Peer(undefined, peerOptions());
    peer.on('error', (e) => cb({ error: e.type || 'error' }));
    peer.on('open', () => {
      hostConn = peer.connect(PREFIX + code.toUpperCase().replace(/[^A-Z0-9]/g, ''), { reliable: true });
      hostConn.on('open', () => cb({ connected: true }));
      hostConn.on('data', (m) => onData(hostConn, m));
      hostConn.on('error', (e) => cb({ error: (e && e.type) || 'error' }));
      watchClose(hostConn, 0);
    });
  };
  N.begin = (m) => { N.on = true; N.n = m.n; N.me = m.seat; };
})(window);
