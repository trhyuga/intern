/* 通信。接続の取り次ぎだけ PeerJS 公式のクラウドを使い、試合のデータは端末同士で直接送る。
   1人につき2本の道を使う：
     send()     … 必ず届く。部屋の様子など
     sendFast() … 遅れて届くくらいなら捨てる。操作と試合の状況（毎秒何十回も送る） */
const PREFIX = 'jinsei-bouken-v1-';
/* 部屋主が代わるたびに gen が1つ増え、取り次ぎに名乗る名前も変わる（部屋コードは同じまま） */
const roomId = (code, gen) => PREFIX + code + (gen ? '-' + gen : '');
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const cleanCode = (s) => String(s || '').normalize('NFKC').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(5)), (n) => LETTERS[n % LETTERS.length]).join('');

function options() {
  // 動作テスト用：手元（localhost）の取り次ぎサーバーだけ指定できる
  const q = new URLSearchParams(location.search), h = q.get('peerhost');
  if (h === 'localhost' || h === '127.0.0.1') return { host: h, port: +(q.get('peerport') || 9000), path: '/', secure: false, config: { iceServers: [] } };
  return {};
}
/* 動作テスト用：わざと遅らせる・捨てる（手元のテストのときだけ有効） */
const BAD = (() => { const q = new URLSearchParams(location.search); if (q.get('peerhost') !== 'localhost') return null; const lag = +q.get('lag') || 0, jit = +q.get('jit') || 0, loss = (+q.get('loss') || 0) / 100; return lag || jit || loss ? { lag, jit, loss } : null; })();
/* 動作テスト用：電波が切れたことにする */
let cut = false; if (new URLSearchParams(location.search).get('peerhost') === 'localhost') window.__cut = (on) => { cut = on; };
let loading = null;
function load() {
  if (window.Peer) return Promise.resolve();
  return loading ||= new Promise((ok, ng) => {
    const s = document.createElement('script'); s.src = 'lib/peerjs.min.js';
    s.onload = ok; s.onerror = () => { loading = null; s.remove(); ng(new Error('load')); };
    document.head.append(s);
  });
}

/* つながった相手1人ぶん */
class Link {
  constructor(conn) {
    this.conn = conn; this.seen = performance.now(); this.rtt = 0; this.route = ''; this.dead = false;
    this.onMsg = null; this.onClose = null;
    try {
      const f = conn.peerConnection.createDataChannel('fast', { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 });
      f.onmessage = (e) => { if (typeof e.data === 'string' && e.data.length < 8000) { try { this.take(JSON.parse(e.data)); } catch (x) { console.warn('読めないデータ', x); } } };
      this.fast = f;
    } catch (e) { console.warn('速い道を作れないので1本で続けます', e); }
    conn.on('data', (d) => this.take(d));
    conn.on('close', () => this.close());
    conn.on('error', () => this.close());
    this.timer = setInterval(() => { this.sendFast({ k: 'ping', t: performance.now() }); this.findRoute(); }, 1000);
  }
  take(d) {
    if (cut || this.dead || !d || typeof d !== 'object') return;
    this.seen = performance.now();
    if (d.k === 'ping') return this.sendFast({ k: 'pong', t: d.t });
    if (d.k === 'pong') { const r = performance.now() - d.t; if (r >= 0) this.rtt = this.rtt ? this.rtt * 0.7 + r * 0.3 : r; return; }
    if (this.onMsg) this.onMsg(d);
  }
  send(d) { if (BAD) { const at = Math.max(this.sendAt || 0, performance.now() + BAD.lag + Math.random() * BAD.jit); this.sendAt = at; const c = JSON.parse(JSON.stringify(d)); setTimeout(() => this.send2(c), at - performance.now()); } else this.send2(d); }
  sendFast(d) { if (!BAD) return this.sendFast2(d); if (Math.random() < BAD.loss) return; const c = JSON.parse(JSON.stringify(d)); setTimeout(() => this.sendFast2(c), BAD.lag + Math.random() * BAD.jit); }
  send2(d) { try { if (!cut && !this.dead && this.conn.open) this.conn.send(d); } catch (e) { console.warn(e); } }
  sendFast2(d) {
    if (cut || this.dead) return;
    const f = this.fast;
    if (f && f.readyState === 'open') { if (f.bufferedAmount < 16000) { try { f.send(JSON.stringify(d)); } catch (e) { console.warn(e); } } }
    else this.send2(d);
  }
  get silent() { return performance.now() - this.seen; }
  /* 直接つながっているか、中継サーバー経由かを調べる（実機確認のための表示用） */
  async findRoute() {
    if (this.route || this.dead) return;
    try {
      const st = await this.conn.peerConnection.getStats(); let pair = null;
      st.forEach((r) => { if (r.type === 'transport' && r.selectedCandidatePairId) pair = st.get(r.selectedCandidatePairId); });
      if (!pair) st.forEach((r) => { if (r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded') pair = r; });
      if (!pair) return;
      const a = st.get(pair.localCandidateId), b = st.get(pair.remoteCandidateId);
      if (a && b) this.route = a.candidateType === 'relay' || b.candidateType === 'relay' ? '中継' : '直接';
    } catch (e) { /* 表示できないだけなので続ける */ }
  }
  close() {
    if (this.dead) return; this.dead = true; clearInterval(this.timer);
    try { this.conn.close(); } catch (e) { /* もう閉じている */ }
    if (this.onClose) this.onClose();
  }
}

/* 部屋を作る側 */
export class HostNet {
  constructor() { this.links = new Set(); this.stopped = false; this.gen = 0; }
  /* keep: 前の部屋主から引き継ぐとき { code, gen } */
  async open(onLink, onState, keep) {
    this.onLink = onLink; this.onState = onState || (() => {});
    await load();
    if (keep) { this.code = keep.code; this.gen = keep.gen; await this.start(); }
    else for (let i = 0; i < 4; i++) {
      this.code = newCode();
      try { await this.start(); break; } catch (e) { if (e.message !== 'unavailable-id' || i === 3) throw e; }
    }
    this.timer = setInterval(() => this.revive(), 3000);
    return this.code;
  }
  start() {
    return new Promise((ok, ng) => {
      const p = this.peer = new window.Peer(roomId(this.code, this.gen), options());
      const to = setTimeout(() => { p.destroy(); ng(new Error('timeout')); }, 15000);
      p.on('open', () => { clearTimeout(to); this.onState(true); ok(); });
      p.on('disconnected', () => { if (!this.stopped) this.onState(false); });
      p.on('error', (e) => { clearTimeout(to); console.warn('host', e.type); ng(new Error(e.type || 'error')); });
      p.on('connection', (c) => c.on('open', () => {
        if (this.stopped) return c.close();
        const l = new Link(c); this.links.add(l);
        this.onLink(l);
      }));
    });
  }
  /* LINE などに切り替えると取り次ぎとの接続が切れることがあるので、つなぎ直す */
  revive() {
    if (this.stopped || !this.peer) return;
    for (const l of this.links) if (l.dead) this.links.delete(l);
    if (this.peer.destroyed) { this.start().catch(() => {}); return; }
    if (this.peer.disconnected) { try { this.peer.reconnect(); } catch (e) { console.warn(e); } }
  }
  stop() { this.stopped = true; clearInterval(this.timer); this.links.forEach((l) => l.close()); try { this.peer && this.peer.destroy(); } catch (e) { /* 無視 */ } }
}

/* 参加する側。つながるまで少しのあいだ試し続ける */
export class GuestNet {
  constructor() { this.stopped = false; this.link = null; }
  /* 部屋主が代わっているかもしれないので、見つからなければ次の gen も順に当たる */
  async connect(code, limitMs, onWait, gen = 0, each = 12000) {
    await load();
    const end = performance.now() + limitMs; let last = 'timeout', k = gen, span = 3;      // span: 何代先まで当たるか。見つからなければ広げる
    while (!this.stopped) {
      try { const l = await this.once(roomId(code, k), each); this.gen = k; return this.link = l; } catch (e) { last = e.message; }
      if (this.stopped) break;
      if (performance.now() > end) throw new Error(last);
      const wrap = k >= gen + span; if (last === 'peer-unavailable' || each < 12000) { k = wrap ? gen : k + 1; if (wrap) span = Math.min(24, span + 3); }
      if (onWait && (wrap || last !== 'peer-unavailable')) onWait(last);
      await new Promise((r) => setTimeout(r, last === 'peer-unavailable' && !wrap ? 150 : 1500));
    }
    throw new Error('stopped');
  }
  /* from代から n代ぶんを1回ずつ当たる。だれもいなければ null。電波が無くて確かめられない間は、limitMs まで待ってやり直す */
  async probe(code, from, n, limitMs) {
    await load(); const end = performance.now() + limitMs;
    for (let k = from; k < from + n && !this.stopped;) {
      try { const l = await this.once(roomId(code, k), 6000); this.gen = k; return this.link = l; } catch (e) { if (e.message === 'peer-unavailable' || e.message === 'blocked' || performance.now() > end) k++; else await new Promise((r) => setTimeout(r, 1000)); }
    }
    return null;
  }
  once(id, each) {
    return new Promise((ok, ng) => {
      this.drop(); if (cut) { setTimeout(() => ng(new Error('network')), 500); return; }
      const p = this.peer = new window.Peer(options()); let done = false, reached = false;
      const fail = (m) => { if (done) return; done = true; clearTimeout(to); p.destroy(); ng(new Error(m)); };
      this.cancel = () => fail('stopped');
      const to = setTimeout(() => fail(reached ? 'blocked' : 'timeout'), each);
      p.on('error', (e) => fail(e.type || 'error'));
      p.on('open', () => {
        reached = true;
        const c = p.connect(id, { reliable: true, serialization: 'json' });
        c.on('error', () => fail('blocked'));
        c.on('open', () => { if (done) return; done = true; clearTimeout(to); ok(new Link(c)); });
      });
    });
  }
  drop() { if (this.link) { this.link.onClose = null; this.link.close(); this.link = null; } try { this.peer && this.peer.destroy(); } catch (e) { /* 無視 */ } }
  stop() { this.stopped = true; if (this.cancel) this.cancel(); this.drop(); }
}
