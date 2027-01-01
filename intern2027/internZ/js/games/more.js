/* せまるのれん、いろいろ座ぶとん、のれん綱引き、水でっぽう番長 */
import { DT, BODY, BOX, NONE, base, four, row, player, walk, collide, lastStanding, rankBy, thinker, rnd, r2, pickOne, shuffle, trait } from './kit.js';

/* ── せまるのれん ── fix.w = [出る時刻, 速さ, すき間の幅, すき間の中心x…]。のれんは奥から手前へ動く */
export const noren = (() => {
  const Z0 = -9, EDGE = BOX[1] + 0.25, move = (p, inp, dt) => { walk(p, inp, dt, { speed: 4.9, dash: true, dashK: 0.9 }); const w = BOX[0] - BODY * 0.8; if (Math.abs(p.x) > w) { p.x = Math.sign(p.x) * w; p.vx = 0; } if (p.z < -BOX[1] + 0.5) { p.z = -BOX[1] + 0.5; p.vz = 0; } };
  const at = (w, t) => Z0 + (t - w[0]) * w[1], inGap = (w, x, m = 0.3) => w.slice(3).some((g) => Math.abs(x - g) < w[2] / 2 - m);
  return {
    info: { id: 'noren', name: 'せまるのれん', rule: 'おくから迫る のれんの、すき間をくぐり抜けよう。落ちずに残った人の勝ち！', tips: ['画面をなぞって移動', 'のれんに当たると手前へ押される', '「ドン！」で素早く動く・じゃまをする'], btn: 'ドン！', stick: true },
    limit: 50, move, at, inGap,
    create() {
      const w = []; let t = 1.4, last = 0;
      while (t < 50) { const u = t / 50, n = Math.random() < 0.35 - u * 0.3 ? 2 : 1, wd = 2.8 - u * 1.25; let a; do { a = rnd(-3.6, 3.6); } while (Math.abs(a - last) < 1.5 || Math.abs(a - last) > 5.5); last = a; const g = [r2(a)]; if (n > 1) g.push(r2(a > 0 ? a - 4.2 : a + 4.2)); w.push([r2(t), r2(4.2 + u * 6), r2(wd), ...g]); t += 2.7 - u * 1.35; }
      return base(four(2.4, 2.6), {}, { w });
    },
    step(s, inputs) {
      if (s.over) return; s.time += DT; s.p.forEach((p, i) => move(p, inputs[i] || NONE, DT)); collide(s, { knock: 7.5 });
      for (const w of s.fix.w) {
        if (s.time < w[0]) break; const z = at(w, s.time); if (z > EDGE + 2) continue;
        for (const p of s.p) { if (p.out || inGap(w, p.x)) continue; const d = p.z - z; if (d > -w[1] * DT * 2 && d < BODY * 0.75) { if (s.time - (p._at || -9) > 0.4) p.hits++; p._at = s.time; p.z = z + BODY * 0.75; p.vz = w[1]; p.stun = 0.02; p.dash = 0; } }
      }
      for (const p of s.p) if (!p.out && p.z > EDGE) p.out = s.time;
      if (s.p.filter((p) => !p.out).length <= 1 || s.time >= 50) s.over = true;
    },
    ranks: lastStanding,
    ai(s, i, level, m) {
      const me = s.p[i]; if (me.out) return NONE;
      return thinker(m, level, () => {
        const sight = [6, 9, 13, 16][level], w = s.fix.w.find((q) => s.time > q[0] && at(q, s.time) < me.z + 0.3 && me.z - at(q, s.time) < sight);
        if (!w) return { x: -me.x * 0.3, z: -1 - me.z };
        if (m.w !== w[0]) { m.w = w[0]; m.off = rnd(-1, 1) * [1.15, 0.72, 0.3, 0.14][level]; }
        const g = w.slice(3).sort((a, b) => Math.abs(a - me.x) - Math.abs(b - me.x))[0] + m.off, d = g - me.x;
        if (level > 1) {        // 着くまでの時間を比べ、間に合わないときは手前へ下がって時間をかせぐ。次のすき間も見て寄っておく
          const t = Math.max(0, me.z - at(w, s.time)) / w[1], need = Math.max(0, Math.abs(d) - w[2] / 2 + 0.35) / 4.9, nx = s.fix.w[s.fix.w.indexOf(w) + 1]; if (need < 0.02 && nx) { const n = nx[3] - me.x, side = Math.max(0, w[2] / 2 - 0.55); return { x: Math.max(-side, Math.min(side, me.x + n - (g - m.off))) + (g - m.off) - me.x, z: -2.5 - me.z, fast: 0 }; }
          const foe = me.cd <= 0 && t > 1.1 && Math.random() < 0.1 * trait(m, 'act') && s.p.find((q) => q !== me && !q.out && Math.abs(q.z - me.z) < 1 && Math.abs(q.x - me.x) < 2.2); if (foe) return { x: foe.x - me.x, z: foe.z - me.z, fast: 1, dash: true };
          return { x: d, z: need > t * 0.9 ? Math.abs(d) * 0.7 : 0, fast: 1, dash: me.cd <= 0 && need > t - 0.12 && Math.abs(d) > 1.6 };
        }
        return { x: d, z: Math.abs(d) > 2 ? 1.2 : -1 - me.z > 0 ? 0 : (-1 - me.z) * 0.4, fast: Math.abs(d) > 0.5 ? 1 : 0, dash: Math.abs(d) > 2.6 && Math.random() < [0, 0.1, 0.3, 0.6][level] };
      });
    },
  };
})();

/* ── いろいろ座ぶとん ── fix.rd = [{ t:始まる時刻, d:考える時間, c:残る色, g:マスごとの色 }] */
export const COLORS = [{ n: 'あか', c: '#d8443a', m: '♨' }, { n: 'きいろ', c: '#f0b92c', m: '★' }, { n: 'みどり', c: '#3f9a5a', m: '▲' }, { n: 'あお', c: '#3b76cf', m: '●' }, { n: 'しろ', c: '#f4efe2', m: '◆' }];
export const zabuton = (() => {
  const W = 4, H = 5, CX = 2.45, CZ = 2.8, SHOW = 1, DOWN = 1.6, move = (p, inp, dt) => walk(p, inp, dt, { speed: 5, dash: true, dashK: 0.85 });
  const cell = (x, z) => { const a = Math.floor(x / CX + W / 2), b = Math.floor(z / CZ + H / 2); return a < 0 || b < 0 || a >= W || b >= H ? -1 : b * W + a; }, mid = (k) => ({ x: (k % W + 0.5 - W / 2) * CX, z: (Math.floor(k / W) + 0.5 - H / 2) * CZ });
  /* st 0:色を見せる前 1:いそげ 2:沈んでいる */
  const at = (rd, t) => { let q = 0; while (q < rd.length - 1 && t >= rd[q + 1].t) q++; const r = rd[q], u = t - r.t; return { q, r, u, st: u < SHOW ? 0 : u < SHOW + r.d ? 1 : 2, left: SHOW + r.d - u }; };
  return {
    info: { id: 'zabuton', name: 'いろいろ座ぶとん', rule: '呼ばれた色の座ぶとんへ急げ！ ほかの色は、お湯に沈んでしまう。', tips: ['画面をなぞって移動', '色とマークが上に出たら走る', '「ドン！」でライバルをはじく'], btn: 'ドン！', stick: true },
    limit: 60, W, H, CX, CZ, mid, cell, at, move, hideClock: true,
    create() {
      const rd = []; let t = 0;
      for (let q = 0; q < 14; q++) { const many = Math.max(2, 5 - Math.floor(q / 3)), call = Math.floor(rnd(0, 5)), g = shuffle([...Array(many).fill(call), ...Array.from({ length: W * H - many }, (_, i) => (call + 1 + i % 4) % 5)]), d = r2(Math.max(1.05, 3 - q * 0.2)); rd.push({ t: r2(t), d, c: call, g }); t += SHOW + d + DOWN; }
      return base(four(2.3, 2.6), {}, { rd });
    },
    step(s, inputs) {
      if (s.over) return; s.time += DT; s.p.forEach((p, i) => move(p, inputs[i] || NONE, DT)); collide(s, { knock: 8 });
      const a = at(s.fix.rd, s.time);
      for (const p of s.p) { if (p.out) continue; const k = cell(p.x, p.z); if (k < 0 || (a.st === 2 && a.u > SHOW + a.r.d + 0.12 && a.r.g[k] !== a.r.c)) p.out = s.time; }
      const last = s.fix.rd.at(-1); if (s.p.filter((p) => !p.out).length <= 1 || s.time >= last.t + SHOW + last.d + DOWN) s.over = true;
    },
    ranks: lastStanding,
    ai(s, i, level, m) {
      const me = s.p[i]; if (me.out) return NONE;
      const a = at(s.fix.rd, s.time);
      return thinker(m, level, () => {
        if (a.st === 0) return { x: -me.x * 0.4, z: -me.z * 0.4 };
        if (level > 1 && a.st === 1 && a.left < 0.9 && m.q === a.q && me.cd <= 0 && a.r.g[cell(me.x, me.z)] === a.r.c) {       // 安全な座ぶとんから、相手を外へはじき出す
          const f = s.p.find((o) => o !== me && !o.out && Math.hypot(o.x - me.x, o.z - me.z) < 2.2 && a.r.g[cell(o.x + (o.x - me.x) * 1.4, o.z + (o.z - me.z) * 1.4)] !== a.r.c); if (f && Math.random() < 0.3 * trait(m, 'act')) return { x: f.x - me.x, z: f.z - me.z, dash: true, fast: 1 }; }
        if (m.q !== a.q) { m.q = a.q; m.wait = rnd(0.1, [1.1, 0.7, 0.35, 0.26][level]); m.bad = Math.random() < [0.16, 0.07, 0.015, 0.003][level]; }
        if (a.u < SHOW + m.wait) return null;
        let best = 1e9, g = null; a.r.g.forEach((c, k) => { if ((c === a.r.c) === m.bad) return; const q = mid(k), d = Math.hypot(q.x - me.x, q.z - me.z) + s.p.filter((o) => o !== me && !o.out && cell(o.x, o.z) === k).length * 0.8; if (d < best) { best = d; g = q; } });
        const foe = a.st === 1 && best < 0.9 && me.cd <= 0 && Math.random() < [0, 0.06, 0.2, 0.3][level] * trait(m, 'act') && s.p.find((o) => o !== me && !o.out && Math.hypot(o.x - me.x, o.z - me.z) < 1.9);
        return foe ? { x: foe.x - me.x, z: foe.z - me.z, dash: true, fast: 1 } : g && { x: g.x - me.x, z: g.z - me.z, fast: best > 0.8 ? 1 : 0, dash: best > 3.5 && a.left < 1 && Math.random() < 0.3 * level };
      });
    },
  };
})();

/* ── のれん綱引き ── 2対2。拍に合わせて引く。良し悪しは各自の端末で判定し、点 c だけを送る（通信の遅れで損をしない）。sum: true は、c を親が足しためて1回で渡す印 */
export const tug = (() => {
  const beat = (n) => 1.2 + n * 0.78 - Math.max(0, n - 10) * 0.16, near = (t) => { let n = 0; while (beat(n + 1) < t) n++; return Math.abs(t - beat(n)) < Math.abs(t - beat(n + 1)) ? n : n + 1; };
  const judge = (t) => { const d = Math.abs(t - beat(near(t))); return d < 0.07 ? 3 : d < 0.14 ? 2 : d < 0.21 ? 1 : 0; };
  return {
    info: { id: 'tug', name: 'のれん綱引き', team: '2v2', rule: '2対2。輪が重なる瞬間に「引く！」を押して、息を合わせて引っぱろう！', tips: ['輪がぴったり重なったら押す', 'タイミングが合うほど強い', 'でたらめな連打は力にならない'], btn: '引く！', stick: false },
    limit: 30, sum: true, beat, near, judge, move() {},
    create(opt = {}) { const t = opt.team || [0, 1, 1, 0], n = [0, 0]; return Object.assign(base(t.map((k) => { const a = n[k]++; const p = player(0, (k ? -1 : 1) * (2.6 + a * 1.7)); p.dir = k ? 0 : Math.PI; return p; }), { team: t, pos: 0 }), { _v: 0 }); },
    step(s, inputs) {
      if (s.over) return; s.time += DT;
      s.p.forEach((p, i) => { const g = Math.max(0, Math.min(3, (inputs[i] || NONE).c || 0)); if (g) { p.pts += g; p.dashes++; s._v += (s.ex.team[i] ? -1 : 1) * g * 0.19; } });
      s._v *= Math.exp(-2.2 * DT); s.ex.pos = r2(Math.max(-3, Math.min(3, (s._x = (s._x || 0) + s._v * DT))));
      if (Math.abs(s._x) >= 3 || s.time >= 30) s.over = true;
    },
    ranks: (s) => rankBy(s.ex.team.map((t) => (Math.abs(s.ex.pos) < 0.05 ? 0 : (s.ex.pos > 0) === (t === 0) ? 1 : -1))), note: (s, i) => s.p[i].pts + '力',
    ai(s, i, level, m) { const n = near(s.time); let c = 0; if (m.n !== n) { m.n = n; m.at = beat(n) + rnd(-1, 1) * [0.24, 0.15, 0.08, 0.055][level]; m.did = false; } if (!m.did && s.time >= m.at) { m.did = true; c = judge(s.time); } return { ...NONE, c }; },
  };
})();

/* ── 水でっぽう番長 ── 1対3。f=1 が番長。ex.sh = 水玉 [番号, x, z, 横の速さ] */
export const shoot = (() => {
  const V = 11, Z = -7.6, move = (p, inp, dt) => {
    if (p.f) { const fire = p.cd; walk(p, { x: inp.x, z: 0, dash: false }, dt, { speed: 5.2 }); p.z = Z; p.x = Math.max(-4.3, Math.min(4.3, p.x)); p.dir = 0; p.cd = fire > 0 ? Math.max(0, fire - dt) : 0; if (inp.dash && p.cd <= 0) { p.cd = 0.36; p.dashes++; } return; }
    walk(p, inp, dt, { speed: 4.3, jump: true }); p.x = Math.max(-4.35, Math.min(4.35, p.x)); p.z = Math.max(-2.2, Math.min(6.4, p.z));
  };
  return {
    info: { id: 'shoot', name: '水でっぽう番長', team: '1v3', rule: '水でっぽうを持った番長1人と、よける3人の対決。', tips: ['番長：左右に動いて発射。30秒以内に全員当てれば勝ち', '3人：動きながらジャンプでよける', '1人でも残れば、3人の勝ち'], btn: 'ジャンプ', btnSolo: '発射！', stick: true },
    limit: 30, move, Z, V,
    /* 水玉は、届いた時刻から dt 秒ぶん進めて描く */
    lead: (ex, dt) => ({ ...ex, sh: (ex.sh || []).map(([n, x, z, v]) => [n, x + v * dt, z + V * dt, v]) }),
    create(opt = {}) { const solo = opt.solo ?? 0, xs = [-2.8, 0, 2.8]; let k = 0; return Object.assign(base([0, 1, 2, 3].map((i) => (i === solo ? Object.assign(player(0, Z), { f: 1, dir: 0 }) : Object.assign(player(xs[k++], 3), { dir: Math.PI }))), { team: [0, 1, 2, 3].map((i) => (i === solo ? 0 : 1)), sh: [] }), { _id: 1 }); },
    step(s, inputs) {
      if (s.over) return; s.time += DT;
      s.p.forEach((p, i) => { const d = p.dashes; move(p, inputs[i] || NONE, DT); if (p.f && p.dashes > d) s.ex.sh = [...s.ex.sh, [s._id++, r2(p.x), Z + 0.9, r2(p.vx * 0.42)]]; });
      collide(s);
      s.ex.sh = s.ex.sh.map(([n, x, z, v]) => [n, x + v * DT, z + V * DT, v]).filter(([, x, z]) => {
        if (z > 7.4 || Math.abs(x) > 5.2) return false;
        for (const p of s.p) if (!p.f && !p.out && p.y < 0.75 && Math.hypot(p.x - x, p.z - z) < BODY + 0.32) { p.out = s.time; p.hits++; return false; } return true;
      }).map(([n, x, z, v]) => [n, Math.round(x * 1000) / 1000, Math.round(z * 1000) / 1000, v]);
      if (s.p.every((p) => p.f || p.out) || s.time >= 30) s.over = true;
    },
    ranks(s) { const win = s.p.every((p) => p.f || p.out); return rankBy(s.p.map((p) => (!!p.f === win ? 1 : 0))); },
    ai(s, i, level, m) {
      const me = s.p[i]; if (me.out) return NONE;
      if (me.f) {
        const o = thinker(m, level, () => { const live = s.p.filter((p) => !p.f && !p.out); if (!live.includes(m.foe) || Math.random() < 0.12) m.foe = pickOne(live); const f = m.foe; if (!f) return null; const t = (f.z - Z) / V, tx = f.x + f.vx * t * [0.2, 0.6, 0.9, 1][level]; m.ok = Math.abs(tx - me.x) < [1.1, 0.95, 0.8, 0.7][level]; return { x: tx - me.x, z: 0, fast: Math.abs(tx - me.x) > 0.6 ? 1 : 0 }; });
        o.dash = me.cd <= 0 && !!m.ok && Math.random() < [0.05, 0.14, 0.3, 0.4][level]; return o;
      }
      const near = s.ex.sh.filter(([, x, z, v]) => { const t = (me.z - z) / V; return t > -0.05 && t < 0.62 && Math.abs(x + v * t - me.x) < 1.3; }).sort((a, b) => b[2] - a[2])[0];
      const o = thinker(m, level, () => { if (near) { const d = me.x - near[1]; return { x: Math.abs(me.x) > 3.4 ? -me.x : d >= 0 ? 1 : -1, z: 0, fast: 1 }; } if (!m.g || Math.random() < 0.3) m.g = { x: rnd(-3.6, 3.6), z: rnd(-0.5, 5.6) }; return { x: m.g.x - me.x, z: m.g.z - me.z }; });
      if (near) { if (m.sh !== near[0]) { m.sh = near[0]; m.jump = Math.random() < [0.25, 0.42, 0.68, 0.84][level]; } const t = (me.z - near[2]) / V; o.dash = m.jump && me.y <= 0 && t < 0.24; } return o;
    },
  };
})();
