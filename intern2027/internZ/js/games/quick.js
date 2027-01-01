/* その場で競うゲーム：ぴったり10秒、れんだ湯わかし、アヒルなんわ */
import { DT, NONE, base, row, rankBy, rnd, r2, shuffle, pickOne } from './kit.js';
const still = () => {};

export const stop = {
  info: { id: 'stop', name: 'ぴったり10秒', rule: '心の中で数えて、ちょうど10秒で「ストップ」を押そう！', tips: ['3秒を過ぎると時計がかくれる', '早すぎても遅すぎてもダメ', '10秒にいちばん近い人の勝ち'], btn: 'ストップ', stick: false, arena: 'deck' },
  limit: 15, move: still, hideClock: true,
  create: () => base(row(0)),
  /* 秒数は各自の端末で測った値（v）を使うので、通信の遅れで損をしない */
  step(s, inputs) {
    if (s.over) return; s.time += DT;
    s.p.forEach((p, i) => { const inp = inputs[i] || NONE; if (!p.f && inp.v > 0.3) { p.f = 1; p.pts = r2(Math.min(15, inp.v)); p.dashes++; } });
    if (s.p.every((p) => p.f) || s.time >= 16) s.over = true;
  },
  ranks: (s) => rankBy(s.p.map((p) => (p.f ? -Math.round(Math.abs(p.pts - 10) * 100) : -1e6))), note: (s, i) => (s.p[i].f ? s.p[i].pts.toFixed(2) + '秒' : '押さず'),
  center: (s, local, mine) => (s.over ? '' : s.p[mine] && s.p[mine].f ? '押した！' : local < 3 ? local.toFixed(1) : '？'),
  ai(s, i, level, m) { m.v ??= 10 + (Math.random() + Math.random() - 1) * [2.6, 1.3, 0.6, 0.35][level]; return { ...NONE, v: s.time >= m.v ? m.v : 0 }; },
};

export const mash = {
  info: { id: 'mash', name: 'れんだ湯わかし', rule: '10秒間、「たたく」を連打！ いちばん高く湯柱を上げよう。', tips: ['指をかえてもOK', '押しっぱなしはダメ'], btn: 'たたく', stick: false, arena: 'deck', quiet: true },
  limit: 10, move: still,
  create: () => base(row(0)),
  step(s, inputs) { if (s.over) return; s.time += DT; s.p.forEach((p, i) => { p.pts += Math.min(6, (inputs[i] || NONE).n || 0); }); if (s.time >= 10.4) s.over = true; },   // 終わりぎわの連打が届くのを少し待つ
  ranks: (s) => rankBy(s.p.map((p) => p.pts)), note: (s, i) => s.p[i].pts + '回',
  ai(s, i, level, m) { m.r ??= [4.6, 6.2, 8, 9.4][level] * rnd(0.85, 1.15); return { ...NONE, n: Math.random() < m.r * DT ? 1 : 0 }; },
};

/* 3問。1問 = 見る6.5秒 → 答える5秒 → 答え合わせ2秒。答え c は「問題番号×10＋選んだ番号」 */
export const count = (() => {
  const SEE = 6.5, ANS = 5, SHOW = 2, ONE = SEE + ANS + SHOW;
  const at = (t) => { const q = Math.min(2, Math.floor(t / ONE)), u = t - q * ONE; return { q, u, st: u < SEE ? 0 : u < SEE + ANS ? 1 : 2 }; };
  return {
    info: { id: 'count', name: 'アヒルなんわ？', rule: '横切る黄色いアヒルは何羽？ 数えて、正しい数を選ぼう。全3問！', tips: ['白いアヒルは数えない', '早く正解するほど点が高い'], btn: null, stick: false, arena: 'none', choices: 4 },
    limit: ONE * 3, move: still, at, hideClock: true, SEE,
    create() {
      const qs = [0, 1, 2].map((q) => {
        const n = Math.floor(rnd(4, 7)) + q * 2, w = 1 + q * 2, lo = n - Math.floor(rnd(0, 4)), op = [lo, lo + 1, lo + 2, lo + 3];
        const d = shuffle([...Array(n).fill(1), ...Array(w).fill(0)]).map((y, i, a) => [y, r2(rnd(-5, 3.4)), pickOne([-1, 1]), r2(0.2 + i / a.length * (SEE - 3.4) + rnd(0, 0.3)), r2(rnd(4.6, 6.2))]);   // [黄色か, 奥行き, 向き, 出る時刻, 速さ]
        return { n, op, d };
      });
      return Object.assign(base(row(6), { a: [0, 0, 0, 0] }, { qs }), { _done: -1 });
    },
    step(s, inputs) {
      if (s.over) return; s.time += DT; const { q, u, st } = at(s.time); const Q = s.fix.qs[q];
      if (st === 0 && s._done !== q) { s._done = q; s.ex.a = [0, 0, 0, 0]; }
      if (st === 1) s.p.forEach((p, i) => { const c = (inputs[i] || NONE).c || 0, k = c - q * 10; if (!s.ex.a[i] && k >= 1 && k <= 4) { s.ex.a = s.ex.a.slice(); s.ex.a[i] = k; p._g = Q.op[k - 1] === Q.n ? 10 + Math.ceil((1 - (u - SEE) / ANS) * 5) : 0; p.dashes++; } });
      if (st === 2) s.p.forEach((p) => { if (p._g) { p.pts += p._g; } p._g = 0; });
      if (s.time >= ONE * 3) s.over = true;
    },
    ranks: (s) => rankBy(s.p.map((p) => p.pts)), note: (s, i) => s.p[i].pts + '点',
    center(s, local, mine) { if (s.over) return ''; const t = s.now ?? s.time, { q, u, st } = at(t); return st === 0 ? (u < 1 ? `第${q + 1}問` : '') : st === 1 ? (s.ex.a[mine] ? '' : '黄色は何羽？') : `正解 ${s.fix.qs[q].n}羽`; },
    /* 選べるときだけ選択肢を返す */
    options(s, mine) { const { q, st } = at(s.now ?? s.time); return st === 1 ? { q, op: s.fix.qs[q].op, a: s.ex.a[mine] } : null; },
    ai(s, i, level, m) {
      const { q, u, st } = at(s.time); if (st !== 1) return NONE;
      if (m.q !== q) { m.q = q; m.at = SEE + rnd(0.8, [4, 3, 2, 1.5][level]); const Q = s.fix.qs[q], good = Q.op.indexOf(Q.n); m.k = Math.random() < [0.4, 0.62, 0.85, 0.96][level] ? good : Math.max(0, Math.min(3, good + pickOne([-1, 1]))); }
      return u >= m.at ? { ...NONE, c: q * 10 + m.k + 1 } : NONE;
    },
  };
})();
