/* 四角い床のゲーム：小銭ひろい、くずれるすのこ、あわあわ塗り、あつあつ湯たんぽ、せっけんホッケー、番台アヒル */
import { DT, BODY, BOX, NONE, base, four, row, player, walk, collide, lastStanding, rankBy, thinker, rnd, r2, pickOne, shuffle, trait, clamp } from './kit.js';
const pad = BODY * 0.8, near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/* ── 小銭ひろい ── 品物 [番号, 種類, x, z, 落ちる時刻]。種類 0:小銭 1:金貨 2:焼け石 */
export const coins = (() => {
  const LIFE = 4.5, move = (p, inp, dt) => walk(p, inp, dt, { speed: 4.9, box: BOX, freeze: true });
  return {
    info: { id: 'coins', name: '小銭ひろい', rule: '降ってくるお金をひろって、いちばん多く集めよう！', tips: ['画面をなぞって移動', '大きな金貨は3枚ぶん', '赤い影は焼け石。当たると3枚落とす'], btn: null, stick: true, arena: 'deck' },
    limit: 35, LIFE, move,
    create: () => Object.assign(base(four(2.4), { it: [] }), { _next: 0, _id: 1 }),
    step(s, inputs) {
      if (s.over) return; s.time += DT; s.p.forEach((p, i) => move(p, inputs[i] || NONE, DT)); collide(s);
      if (s.time >= s._next && s.time < 33) { const u = Math.random(), k = u < 0.09 ? 1 : u < 0.3 ? 2 : 0; s.ex.it.push([s._id++, k, r2(rnd(-1, 1) * (BOX[0] - 0.9)), r2(rnd(-1, 1) * (BOX[1] - 0.9)), r2(s.time + 1.3)]); s._next = s.time + (s.time > 22 ? 0.17 : 0.28) * rnd(0.7, 1.3); }
      const order = shuffle([0, 1, 2, 3]);
      s.ex.it = s.ex.it.filter(([, k, x, z, t]) => {
        if (s.time < t) return true;
        if (k === 2) { for (const p of s.p) if (Math.hypot(p.x - x, p.z - z) < 1.15 && p.stun <= 0) { p.stun = 1.1; p.hits++; p.pts = Math.max(0, p.pts - 3); } return false; }
        for (const i of order) { const p = s.p[i]; if (p.stun <= 0 && Math.hypot(p.x - x, p.z - z) < 0.98) { p.pts += k ? 3 : 1; return false; } }
        return s.time < t + LIFE;
      });
      if (s.time >= 35) s.over = true;
    },
    ranks: (s) => rankBy(s.p.map((p) => p.pts)), note: (s, i) => s.p[i].pts + '枚',
    ai(s, i, level, m) {
      const me = s.p[i];
      return thinker(m, level, () => {
        for (const [, k, x, z, t] of s.ex.it) if (k === 2 && level > 0 && t - s.time < 1 && Math.hypot(me.x - x, me.z - z) < 1.5) return { x: me.x - x || 0.1, z: me.z - z, fast: 1 };
        if (level > 1) {        // 取りに行く順番を2つ先まで考える。ほかの人が先に着く品は値引きする
          const L = s.ex.it.filter((q) => q[1] !== 2).map(([, k, x, z, t]) => { const mine = Math.max(near(me, { x, z }) / 4.7, t - s.time), foe = Math.min(...s.p.filter((q) => q !== me).map((q) => Math.max(Math.hypot(q.x - x, q.z - z) / 4.7 + q.stun, t - s.time))); return { x, z, t, v: (k ? 3 : 1) * (foe < mine - 0.1 ? 0.3 : foe < mine + 0.15 ? 0.65 : 1), at: mine }; });
          let top = 0, go = null; for (const a of L) { let v = a.v / (a.at + 0.3); for (const b of L) if (b !== a) { const u = Math.max(a.at + near(a, b) / 4.7, b.t - s.time); v = Math.max(v, (a.v + b.v * 0.8) / (u + 0.3)); } v *= rnd(level > 2 ? 0.95 : 0.8, 1); if (v > top) { top = v; go = a; } }
          return go ? { x: go.x - me.x, z: go.z - me.z, fast: near(me, go) > 0.4 ? 1 : 0 } : { x: -me.x * 0.5, z: -me.z * 0.5 };
        }
        let g = null, best = 1e9; for (const [, k, x, z, t] of s.ex.it) { if (k === 2) continue; const d = Math.max(Math.hypot(me.x - x, me.z - z), (t - s.time) * 4) - (k ? 2.5 : 0) + rnd(0, 1.2 - level * 0.5); if (d < best) { best = d; g = { x: x - me.x, z: z - me.z, fast: 1 }; } }
        return g;
      });
    },
  };
})();

/* ── くずれるすのこ ── ex.t[マス] = 最後に踏まれた時刻（0なら無事） */
export const tiles = (() => {
  const W = 7, H = 10, C = 1.4, HOLD = 1, move = (p, inp, dt) => walk(p, inp, dt, { speed: 4.3, jump: true });
  const back = (t0) => (t0 > 22 ? 1e9 : 3 + t0 * 0.15), cell = (x, z) => { const a = Math.floor(x / C + W / 2), b = Math.floor(z / C + H / 2); return a < 0 || b < 0 || a >= W || b >= H ? -1 : b * W + a; };
  const gone = (t0, now) => t0 > 0 && now > t0 + HOLD && now < t0 + HOLD + back(t0);
  const mid = (k) => ({ x: (k % W + 0.5 - W / 2) * C, z: (Math.floor(k / W) + 0.5 - H / 2) * C });
  return {
    info: { id: 'tiles', name: 'くずれるすのこ', rule: '踏んだ板は、すぐに落ちる。動き続けて最後まで残ろう！', tips: ['画面をなぞって移動', '「ジャンプ」で穴をとびこえる', '落ちた板は、はじめのうちは戻ってくる'], btn: 'ジャンプ', stick: true, arena: 'none' },
    limit: 60, W, H, C, HOLD, gone, mid, move,
    create: () => base(four(2.8, 4.2), { t: Array(W * H).fill(0) }),
    step(s, inputs) {
      if (s.over) return; s.time += DT; s.p.forEach((p, i) => move(p, inputs[i] || NONE, DT)); collide(s);
      for (const p of s.p) {
        if (p.out || p.y > 0) continue; const k = cell(p.x, p.z), t0 = k < 0 ? 0 : s.ex.t[k];
        if (k < 0 || gone(t0, s.time)) { p.out = s.time; continue; }
        if (!t0 || s.time > t0 + HOLD) s.ex.t[k] = r2(s.time);
      }
      if (s.p.filter((p) => !p.out).length <= 1 || s.time >= 60) s.over = true;
    },
    ranks: lastStanding,
    ai(s, i, level, m) {
      const me = s.p[i]; if (me.out) return NONE;
      const ok = (k, at) => k >= 0 && !(s.ex.t[k] > 0 && at > s.ex.t[k] + HOLD - 0.05 && at < s.ex.t[k] + HOLD + back(s.ex.t[k]));
      /* つよいCPU：板が落ちるぎりぎりまで乗って板を節約し、4枚先まで道が続く方へ進む */
      const here0 = cell(me.x, me.z), t00 = s.ex.t[here0], rest = here0 >= 0 && t00 > 0 && s.time <= t00 + HOLD ? t00 + HOLD - s.time : HOLD;
      const deep = (k, at, n, seen) => { if (!n) return 0; const kx = k % W, kz = Math.floor(k / W); let top = 0; for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) { if (!dx && !dz) continue; const x = kx + dx, z = kz + dz; if (x < 0 || z < 0 || x >= W || z >= H) continue; const q = z * W + x, t = at + (dx && dz ? 0.48 : 0.34); if (seen.includes(q) || !ok(q, t)) continue; if (dx && dz && !(ok(kz * W + x, t - 0.24) && ok(z * W + kx, t - 0.24))) continue; seen.push(q); const fresh = !s.ex.t[q] || t > s.ex.t[q] + HOLD; top = Math.max(top, (fresh ? 1 : 0.35) + deep(q, t + (fresh ? 0.35 : 0), n - 1, seen)); seen.pop(); if (top >= n) return top; } return top; };
      const o = thinker(m, level, () => {
        if (level > 1 && here0 >= 0 && me.y <= 0) {
          const c0 = mid(here0), crowd = s.p.some((q) => q !== me && !q.out && near(me, q) < 1.7); if (rest > 0.5 && !crowd) return { x: (c0.x - me.x) * 0.8, z: (c0.z - me.z) * 0.8 };
          let top = -1, go = null; const kx = here0 % W, kz = Math.floor(here0 / W);
          for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) { const x = kx + dx, z = kz + dz; if ((!dx && !dz) || x < 0 || z < 0 || x >= W || z >= H) continue; const k = z * W + x, at = s.time + (dx && dz ? 0.48 : 0.34); if (!ok(k, at) || (dx && dz && !(ok(kz * W + x, at - 0.2) && ok(z * W + kx, at - 0.2)))) continue; const c = mid(k), fresh = !s.ex.t[k] || at > s.ex.t[k] + HOLD; let v = (fresh ? 1.2 : 0.2) + deep(k, at + 0.35, level > 2 ? 4 : 2, [here0, k]) + rnd(0, level > 2 ? 0.1 : 1.3) - Math.hypot(c.x, c.z) * 0.05; for (const q of s.p) if (q !== me && !q.out) v -= Math.max(0, 1.9 - near(c, q)) * 0.9; if (k === m.go) v += 0.5; if (v > top) { top = v; go = c; m.next = k; } }
          if (go) { m.go = m.next; return { x: go.x - me.x, z: go.z - me.z, fast: 1 }; }
        }
        let best = -1e9, g = null;
        for (let a = 0; a < 16; a++) {
          const dx = Math.sin(a * Math.PI / 8), dz = Math.cos(a * Math.PI / 8); let sc = rnd(0, Math.max(0.2, 1.6 - level * 0.6)) + (dx * (m.x || 0) + dz * (m.z || 0)) * 0.7;
          for (const d of [0.9, 1.6, 2.6]) { const k = cell(me.x + dx * d, me.z + dz * d); if (ok(k, s.time + d / 4.3)) { sc += 2; if (!s.ex.t[k] || s.time > s.ex.t[k] + HOLD) sc += 0.5; } else sc -= d < 1 ? 4 : d < 2 ? 2 : 0; }
          sc -= Math.hypot(me.x + dx * 2, me.z + dz * 2) * 0.14;
          for (const q of s.p) if (q !== me && !q.out) sc -= Math.max(0, 1.6 - Math.hypot(me.x + dx - q.x, me.z + dz - q.z)) * 0.5;
          if (sc > best) { best = sc; g = { x: dx, z: dz, fast: 1 }; }
        } return g;
      });
      const ahead = cell(me.x + o.x * 0.75, me.z + o.z * 0.75), land = cell(me.x + o.x * 3, me.z + o.z * 3);
      const here = cell(me.x, me.z), soon = here >= 0 && s.ex.t[here] > 0 && s.time > s.ex.t[here] + HOLD - 0.12 && s.time < s.ex.t[here] + HOLD + 0.1;
      o.dash = me.y <= 0 && (!ok(ahead, s.time + 0.12) || soon) && (ok(land, s.time + 0.74) || soon) && Math.random() < [0.15, 0.5, 0.9, 1][level]; return o;
    },
  };
})();

/* ── あわあわ塗り ── ex.g は床のマスを1文字ずつ並べたもの（'-'は未塗り、0〜3は席） */
export const paint = (() => {
  const W = 14, H = 20, C = 0.7, move = (p, inp, dt) => walk(p, inp, dt, { speed: 4.6, dash: true, box: BOX });
  return {
    info: { id: 'paint', name: 'あわあわ塗り', rule: '歩いた床が自分の色の泡になる。いちばん広く塗ろう！', tips: ['画面をなぞって移動', '「ドン！」で相手をはじき飛ばす', '相手の色は上から塗りかえせる'], btn: 'ドン！', stick: true, arena: 'deck', quiet: true },
    limit: 30, W, H, C, move,
    create: () => Object.assign(base(four(3.4, 5), { g: '-'.repeat(W * H) }), { _g: Array(W * H).fill(-1) }),
    step(s, inputs) {
      if (s.over) return; s.time += DT; s.p.forEach((p, i) => move(p, inputs[i] || NONE, DT)); collide(s, { knock: 9 });
      for (const i of shuffle([0, 1, 2, 3])) {
        const p = s.p[i]; if (p.stun > 0) continue; const a = Math.floor(p.x / C + W / 2), b = Math.floor(p.z / C + H / 2);
        for (let y = b - 1; y <= b + 1; y++) for (let x = a - 1; x <= a + 1; x++) if (x >= 0 && y >= 0 && x < W && y < H && Math.hypot((x + 0.5 - W / 2) * C - p.x, (y + 0.5 - H / 2) * C - p.z) < 0.85) s._g[y * W + x] = i;
      }
      s.p.forEach((p) => { p.pts = 0; }); for (const v of s._g) if (v >= 0) s.p[v].pts++;
      s.ex.g = s._g.map((v) => (v < 0 ? '-' : v)).join('');
      if (s.time >= 30) s.over = true;
    },
    ranks: (s) => rankBy(s.p.map((p) => p.pts)), note: (s, i) => Math.round(s.p[i].pts / (W * H) * 100) + '%',
    ai(s, i, level, m) {
      const me = s.p[i];
      return thinker(m, level, () => {
        for (const q of s.p) { const d = near(me, q); if (q !== me && d < 2.3 && me.cd <= 0 && Math.random() < [0.05, 0.15, 0.1, 0.08][level] * trait(m, 'act')) return { x: q.x - me.x, z: q.z - me.z, dash: true, fast: 1 }; }
        if (level > 1) {        // 2回曲がる道すじを比べ、いちばん広く塗れる方へ。上位の人の色を優先して消し、ダッシュでも塗る
          const most = Math.max(...s.p.filter((q) => q !== me).map((q) => q.pts), 1), worth = s.p.map((q, j) => (j === i ? 0 : 1 + 0.5 * q.pts / most)), gain = (x, z, dx, dz, n, seen) => { let v = 0; for (let q = 1; q <= n; q++) for (const w of [-0.5, 0.5]) { const a = Math.floor((x + dx * q * 0.7 + dz * w) / C + W / 2), b = Math.floor((z + dz * q * 0.7 - dx * w) / C + H / 2); if (a < 0 || b < 0 || a >= W || b >= H) { v -= 0.3; continue; } const k = b * W + a; if (seen.has(k)) continue; seen.add(k); const c = s.ex.g[k]; v += (c === '-' ? 1 : worth[c]) * (1 - q * 0.03); } return v; };
          let top = -1e9, go = null; for (let a = 0; a < 16; a++) { const dx = Math.sin(a * Math.PI / 8), dz = Math.cos(a * Math.PI / 8), seen = new Set(), v1 = gain(me.x, me.z, dx, dz, 4, seen); let v2 = 0; for (const t of [-1.6, -0.8, 0, 0.8, 1.6]) { const b = a * Math.PI / 8 + t; v2 = Math.max(v2, gain(me.x + dx * 2.8, me.z + dz * 2.8, Math.sin(b), Math.cos(b), 4, new Set(seen))); } let v = v1 * 1.3 + v2 + rnd(0, level > 2 ? 0.8 : 6) + (dx * (m.x || 0) + dz * (m.z || 0)) * (level > 2 ? 1.6 : 0.8); for (const q of s.p) if (q !== me && near({ x: me.x + dx * 1.5, z: me.z + dz * 1.5 }, q) < 1.5) v -= 1.5 * trait(m, 'care'); if (v > top) { top = v; go = { x: dx, z: dz, fast: 1, dash: me.cd <= 0 && v1 > 5 && Math.hypot(me.vx, me.vz) > 3 && Math.sin(me.dir) * dx + Math.cos(me.dir) * dz > 0.9 }; } } return go;
        }
        let best = -1e9, g = null;
        for (let a = 0; a < 12; a++) {
          const dx = Math.sin(a * Math.PI / 6), dz = Math.cos(a * Math.PI / 6); let sc = rnd(0, 3 - level) + (dx * (m.x || 0) + dz * (m.z || 0)) * 1.2;
          for (let d = 1; d < 5; d += 0.8) { const x = Math.floor((me.x + dx * d) / C + W / 2), y = Math.floor((me.z + dz * d) / C + H / 2); if (x < 0 || y < 0 || x >= W || y >= H) { sc -= 0.8; continue; } const v = s.ex.g[y * W + x]; if (v !== String(i)) sc += v === '-' ? 1 : 1.15; }
          if (sc > best) { best = sc; g = { x: dx, z: dz, fast: 1 }; }
        } return g;
      });
    },
  };
})();

/* ── あつあつ湯たんぽ ── 持っている人は f=1。いつ破裂するかは参加者に送らない */
export const bomb = (() => {
  const FUSE = [[9, 13], [7, 11], [6, 9]], move = (p, inp, dt) => walk(p, inp, dt, { speed: p.f ? 5.2 : 4.5, dash: true, dashK: 0.9, box: BOX });
  return {
    info: { id: 'bomb', name: 'あつあつ湯たんぽ', rule: '湯たんぽを持ったまま破裂すると脱落。ほかの人にさわって渡そう！', tips: ['画面をなぞって移動', '「ダッシュ」で一気に動く', 'ふくらみが速くなったら破裂が近い'], btn: 'ダッシュ', stick: true, arena: 'deck' },
    limit: 45, move,
    create: () => Object.assign(base(four(3, 3.4), { h: -1, hot: 0, pop: 0 }), { _n: 0, _at: 1.2, _end: 0, _cool: 0 }),
    step(s, inputs) {
      if (s.over) return; s.time += DT; s.p.forEach((p, i) => move(p, inputs[i] || NONE, DT));
      let to = -1; collide(s, { touch: (i, j) => { if (s.ex.h === i) to = j; else if (s.ex.h === j) to = i; } });
      const give = (i) => { s.p.forEach((p, j) => { p.f = j === i ? 1 : 0; }); s.ex.h = i; s._cool = s.time + 0.7; };
      if (s.ex.h < 0 && s.time >= s._at) { give(pickOne([0, 1, 2, 3].filter((i) => !s.p[i].out))); s._end = s.time + rnd(...FUSE[s._n]); s._n++; }
      else if (s.ex.h >= 0) {
        s.ex.hot = s._end - s.time < 1.8 ? 2 : s._end - s.time < 4 ? 1 : 0;
        if (to >= 0 && s.time > s._cool) { s.p[to].stun = 0.35; s.p[to].hits++; give(to); }
        if (s.time >= s._end) { const q = s.p[s.ex.h]; q.out = s.time; q.f = 0; s.ex.h = -1; s.ex.hot = 0; s.ex.pop++; s._at = s.time + 1.6; }
      }
      if (s.p.filter((p) => !p.out).length <= 1) s.over = true;
    },
    ranks: lastStanding,
    ai(s, i, level, m) {
      const me = s.p[i]; if (me.out) return NONE;
      return thinker(m, level, () => {
        const wall = { x: -me.x * Math.max(0, Math.abs(me.x) - 2.8) * 0.5, z: -me.z * Math.max(0, Math.abs(me.z) - 3.4) * 0.5 };
        if (s.ex.h === i && level > 1) {     // 追いつける時間がいちばん短い人を、行き先を読んで追う
          const c = s.p.filter((a) => a !== me && !a.out).map((q) => { const d = near(me, q), t = Math.min(0.5, d / 7), x = clamp(q.x + q.vx * t, -4.3, 4.3), z = clamp(q.z + q.vz * t, -6.4, 6.4), corner = Math.max(0, Math.abs(q.x) - 2.6) + Math.max(0, Math.abs(q.z) - 4.4); return { q, x, z, v: Math.hypot(x - me.x, z - me.z) - corner * 0.5 + q.stun * -2 + (m.prey === q ? -0.5 : 0) }; }).sort((a, b) => a.v - b.v)[0]; if (!c) return null; m.prey = c.q; const d = Math.hypot(c.x - me.x, c.z - me.z), f = (Math.sin(me.dir) * (c.x - me.x) + Math.cos(me.dir) * (c.z - me.z)) / (d || 1); return { x: c.x - me.x, z: c.z - me.z, fast: 1, dash: me.cd <= 0 && d < 3.1 && f > 0.85 };
        }
        if (s.ex.h === i) { const q = s.p.filter((a) => a !== me && !a.out).sort((a, b) => near(me, a) - near(me, b))[0]; if (!q) return null; const d = near(me, q); return { x: q.x + q.vx * 0.15 * level - me.x, z: q.z + q.vz * 0.15 * level - me.z, fast: 1, dash: d < 2.8 && Math.random() < [0.1, 0.3, 0.6, 0.8][level] }; }
        const h = s.p[s.ex.h]; if (!h) return { x: -me.x, z: -me.z };
        if (level > 1) {        // 逃げ道を16方向から選ぶ。角に追いこまれず、ほかの人を盾にする
          const hx = h.x + h.vx * 0.25, hz = h.z + h.vz * 0.25; let top = -1e9, go = null; const d0 = near(me, h);
          for (let a = -1; a < 16; a++) { const k = a < 0 ? 0 : 1.7, dx = Math.sin(a * Math.PI / 8), dz = Math.cos(a * Math.PI / 8), x = clamp(me.x + dx * k, -4.3, 4.3), z = clamp(me.z + dz * k, -6.4, 6.4), d = Math.hypot(x - hx, z - hz), side = Math.max(0, Math.abs(x) - 2.6) + Math.max(0, Math.abs(z) - 4.2), others = s.p.filter((q) => q !== me && q !== h && !q.out); let v = Math.min(d, 7) * 1.5 - side * 1.15 + rnd(0, level > 2 ? 0.2 : 0.8) - (d < 1.7 ? 4 : 0); for (const q of others) { if (Math.hypot(q.x - hx, q.z - hz) < d - 0.8) v += 0.5; if (Math.hypot(q.x - x, q.z - z) < 1.3) v -= 1; } if (v > top) { top = v; go = { x: a < 0 ? 0 : dx, z: a < 0 ? 0 : dz, fast: 1, dash: a >= 0 && me.cd <= 0 && d0 < 2.5 && h.stun <= 0 && Math.sin(me.dir) * dx + Math.cos(me.dir) * dz > 0.7 }; } } return go;
        }
        const d = near(me, h); if (d > 5.5) return { x: wall.x, z: wall.z };
        const tx = (me.z - h.z) * (m.sgn ||= pickOne([-1, 1])), tz = -(me.x - h.x) * m.sgn, c = Math.max(0, 1 - d / 5);
        return { x: (me.x - h.x) / d * 1.4 + tx / d * c + wall.x, z: (me.z - h.z) / d * 1.4 + tz / d * c + wall.z, fast: 1, dash: d < 2 && Math.random() < [0.05, 0.25][level] };
      });
    },
  };
})();

/* ── せっけんホッケー ── 2対2。ex.b = 石けんの [x, z]。team 0 は手前、1 は奥を守る */
export const hockey = (() => {
  const B = 0.62, GOAL = 2.1, D = [BOX[0], 7], move = (p, inp, dt) => walk(p, inp, dt, { speed: 4.8, dash: true, box: D });
  const kick = (s) => { const b = s._b; b.x = 0; b.z = 0; b.vx = rnd(-1, 1); b.vz = 0; s._wait = 1; };
  /* 1つの手を試した先の、石けんと自分の位置の良さ。ほかの人は石けんを追うものとして動かす */
  const look = (s, me0, mate, foes, inp, own, n) => {
    const h = 1 / 30, me = { ...me0 }, b = { ...s._b }, oth = [mate, ...foes].map((p) => ({ x: p.x, z: p.z, vx: p.vx, vz: p.vz, st: p.stun, own: p === mate ? own : -own })); let v = 0;
    for (let k = 0; k < n; k++) {
      move(me, k ? { x: inp.x, z: inp.z, dash: false } : inp, DT); move(me, { x: inp.x, z: inp.z, dash: false }, DT);
      for (const p of oth) { if ((p.st -= h) > 0) continue; const tx = b.x - p.x, tz = b.z + p.own * 0.9 - p.z, d = Math.hypot(tx, tz) || 1, q = 0.35; p.vx += (tx / d * 4.4 - p.vx) * q; p.vz += (tz / d * 4.4 - p.vz) * q; p.x += p.vx * h; p.z += p.vz * h; }
      b.x += b.vx * h; b.z += b.vz * h; b.vx *= 0.985; b.vz *= 0.985;
      for (const p of [me, ...oth]) { const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz) || 1; if (d >= B + BODY) continue; const nx = dx / d, nz = dz / d; b.x = p.x + nx * (B + BODY); b.z = p.z + nz * (B + BODY); const rel = (p.vx - b.vx) * nx + (p.vz - b.vz) * nz; if (rel > 0) { b.vx += nx * rel * 1.5; b.vz += nz * rel * 1.5; } }
      const f = Math.hypot(b.vx, b.vz); if (f > 13) { b.vx *= 13 / f; b.vz *= 13 / f; }
      if (Math.abs(b.x) > D[0] - B) { b.x = Math.sign(b.x) * (D[0] - B); b.vx *= -0.85; }
      if (Math.abs(b.z) > D[1] - B) { if (Math.abs(b.x) < GOAL - 0.2) return (b.z * own > 0 ? -14 : 14) - k * 0.1 * (b.z * own > 0 ? -1 : 1); b.z = Math.sign(b.z) * (D[1] - B); b.vz *= -0.85; }
      if (k > 3) v -= b.z * own * 0.012;
    }
    const end = (-own * D[1] - b.z) / (b.vz || 1e-6), mouth = end > 0 && end < 1.2 && Math.abs(b.x + b.vx * end) < GOAL - 0.3 ? 2.2 : 0, mine = (own * D[1] - b.z) / (b.vz || 1e-6), risk = mine > 0 && mine < 1.2 && Math.abs(b.x + b.vx * mine) < GOAL ? 3 : 0;
    return v - b.z * own * 0.45 - b.vz * own * 0.22 + mouth - risk - Math.min(4, Math.hypot(me.x - b.x, me.z - b.z - own * 1.2)) * 0.5;
  };
  return {
    info: { id: 'hockey', name: 'せっけんホッケー', team: '2v2', rule: '2対2。すべる石けんを、相手側の門に入れよう。先に3点！', tips: ['画面をなぞって移動し、体で石けんを押す', '「ドン！」で強く打つ・相手をはじく', '手前を守るか奥を守るかは、足もとの色で確認'], btn: 'ドン！', stick: true, arena: 'rink' },
    limit: 45, GOAL, D, B, move,
    create(opt = {}) {
      const t = opt.team || [0, 1, 1, 0], n = [0, 0]; const s = base(t.map((k) => { const a = n[k]++; const p = player(a ? 1.9 : -1.9, k ? -3.8 : 3.8); p.dir = k ? 0 : Math.PI; return p; }), { team: t, sc: [0, 0], b: [0, 0] });
      s._b = { x: 0, z: 0, vx: 0, vz: 0 }; s._wait = 0; s._n = 0; return s;
    },
    step(s, inputs) {
      if (s.over) return; s.time += DT; s._n++; s.p.forEach((p, i) => move(p, inputs[i] || NONE, DT)); collide(s, { knock: 8 });
      const b = s._b;
      if (s._wait > 0) s._wait -= DT;
      else {
        b.x += b.vx * DT; b.z += b.vz * DT; const k = Math.exp(-0.45 * DT); b.vx *= k; b.vz *= k;
        for (let q = 0; q < 4; q++) {
          const p = s.p[(q + s._n) % 4], nx0 = b.x - p.x, nz0 = b.z - p.z, d = Math.hypot(nx0, nz0) || 1; if (d >= B + BODY) continue;
          const nx = nx0 / d, nz = nz0 / d; b.x = p.x + nx * (B + BODY); b.z = p.z + nz * (B + BODY);
          const rel = (p.vx - b.vx) * nx + (p.vz - b.vz) * nz; if (rel > 0) { b.vx += nx * rel * 1.5; b.vz += nz * rel * 1.5; }
        }
        const v = Math.hypot(b.vx, b.vz); if (v > 13) { b.vx *= 13 / v; b.vz *= 13 / v; }
        if (Math.abs(b.x) > D[0] - B) { b.x = Math.sign(b.x) * (D[0] - B); b.vx = -Math.sign(b.x) * Math.abs(b.vx) * 0.85; }
        if (Math.abs(b.z) > D[1] - B) {
          if (Math.abs(b.x) < GOAL - 0.2) { if (Math.abs(b.z) > D[1] + 0.2) { const w = b.z > 0 ? 1 : 0; s.ex.sc[w]++; s.p.forEach((p, i) => { if (s.ex.team[i] === w) p.pts++; }); kick(s); } }
          else { b.z = Math.sign(b.z) * (D[1] - B); b.vz = -Math.sign(b.z) * Math.abs(b.vz) * 0.85; }
        }
      }
      s.ex.b = [r2(b.x), r2(b.z)]; s.ex.sc = s.ex.sc.slice();
      const [x, y] = s.ex.sc; if (x >= 3 || y >= 3 || (s.time >= 45 && x !== y) || s.time >= 60) s.over = true;    // 45秒で同点なら、次の1点か60秒まで
    },
    ranks: (s) => rankBy(s.ex.team.map((t) => s.ex.sc[t])), note: (s, i) => s.ex.sc[s.ex.team[i]] + '点',
    clock: (t) => (t > 45 ? '延長！つぎの1点で決着' : null),
    ai(s, i, level, m) {
      const me = s.p[i], t = s.ex.team[i], own = t ? -1 : 1, b = s._b, mate = s.p.find((_, j) => j !== i && s.ex.team[j] === t);
      return thinker(m, level, () => {
        if (level > 1) {        // つよいCPU：16方向（とドン！）を1秒先まで頭の中で動かし、石けんがいちばん良い所へ行く手を選ぶ
          const foes = s.p.filter((_, j) => s.ex.team[j] !== t), back = near(me, b) > near(mate, b) + (m.back ? -0.6 : 0.6); m.back = back;
          let top = -1e9, go = null; const gate = { x: clamp(b.x * 0.6 + b.vx * 0.25, -GOAL + 0.3, GOAL - 0.3), z: own * (D[1] - 1.6) };
          for (let a = -1; a < 16; a++) for (const dash of me.cd <= 0 && a >= 0 ? [false, true] : [false]) {
            const inp = { x: a < 0 ? 0 : Math.sin(a * Math.PI / 8), z: a < 0 ? 0 : Math.cos(a * Math.PI / 8), dash }; if (dash && near(me, b) > 3) continue;
            const v = look(s, me, mate, foes, inp, own, level > 2 ? 27 : 13) + rnd(0, level > 2 ? 0.1 : 5) - (dash ? 0.25 : 0) - (back ? Math.hypot(me.x + inp.x * 1.6 - gate.x, me.z + inp.z * 1.6 - gate.z) * 0.45 : 0); if (v > top) { top = v; go = { x: inp.x, z: inp.z, fast: 1, dash }; }
          } return go;
        }
        const px = b.x + b.vx * 0.12 * level, pz = b.z + b.vz * 0.12 * level, closer = near(me, b) <= near(mate, b) + (m.att ? 0.8 : 0); m.att = closer;
        if (!closer) return { x: px * 0.5 - me.x, z: own * (D[1] - 1.9) - me.z };                 // 1人は守りに残る
        const gx = -px * 0.3, gz = -own * D[1] - pz, gl = Math.hypot(gx, gz) || 1, bx = px - gx / gl * 1.5, bz = pz - gz / gl * 1.5;   // 石けんの後ろに回ってから打つ
        const behind = (me.z - pz) * own > 0.4, d = Math.hypot(px - me.x, pz - me.z);
        if (behind && d < 2.3) return { x: px - me.x, z: pz - me.z, fast: 1, dash: me.cd <= 0 && Math.random() < [0.15, 0.4][level] };
        const sx = !behind && Math.abs(me.x - px) < 1.5 ? (me.x >= px ? 1.8 : -1.8) : 0; return { x: bx + sx - me.x, z: bz - me.z, fast: 1 };
      });
    },
  };
})();

/* ── 番台アヒルがふりむいた ── fix.sc = [ふりむく時刻, 前を向く時刻, …] は最初に決めて全員に渡す */
export const daruma = (() => {
  const GOAL = -5.4, START = 6, WARN = 0.5, move = (p, inp, dt) => { if (p.f) return; walk(p, { x: inp.x * 0.7, z: inp.z, dash: false }, dt, { speed: 2.05, box: [BOX[0], BOX[1]], freeze: true }); };
  /* 0:前を向いている（進める） 1:ふりむきかけ 2:見ている */
  const look = (sc, t) => { for (let i = 0; i < sc.length; i += 2) { if (t < sc[i] - WARN) return 0; if (t < sc[i]) return 1; if (t < sc[i + 1]) return 2; } return 0; };
  return {
    info: { id: 'daruma', name: '番台アヒルがふりむいた', rule: 'アヒルが見ていないすきに進んで、奥の線まで先に着こう！', tips: ['上へなぞって前進、指をはなすと止まる', 'アヒルがふりむいたら止まる', '見られたまま動くと後ろへ戻される'], btn: null, stick: true, arena: 'deck' },
    limit: 45, GOAL, look, move,
    create() { const sc = []; let t = 0; while (t < 46) { t += rnd(1.5, 3.2); sc.push(r2(t)); t += rnd(1.2, 2.1); sc.push(r2(t)); } return base(row(START).map((p) => Object.assign(p, { dir: Math.PI })), {}, { sc }); },
    step(s, inputs) {
      if (s.over) return; s.time += DT; s.p.forEach((p, i) => move(p, inputs[i] || NONE, DT)); collide(s);
      const seen = look(s.fix.sc, s.time) === 2 && look(s.fix.sc, s.time - 0.28) === 2;             // 通信の遅れぶん、少し待ってから見とがめる
      for (const p of s.p) {
        if (p.f) continue;
        if (seen && p.stun <= 0 && Math.hypot(p.vx, p.vz) > 0.7) { p.stun = 1.1; p.vz = 5.2; p.vx = 0; p.hits++; }
        if (p.z <= GOAL) { p.f = 1; p.pts = r2(s.time); p.vx = p.vz = 0; }
      }
      if (s.p.filter((p) => p.f).length >= 3 || s.time >= 45) s.over = true;
    },
    ranks: (s) => rankBy(s.p.map((p) => (p.f ? 1000 - p.pts : -p.z))), note: (s, i) => (s.p[i].f ? s.p[i].pts.toFixed(1) + '秒' : ''),
    ai(s, i, level, m) {
      const k = look(s.fix.sc, s.time), slow = m.slow ??= rnd(0, 1); if (m.was !== k) { m.was = k; m.at = s.time; m.slow = Math.random(); }
      const late = [0.95, 0.75, 0.6, 0.56][level] * ([0.45, 0.45, 0.45, 0.62][level] + slow * [0.75, 0.75, 0.75, 0.5][level]);                               // ふりむきかけに気づくまでの時間
      const go = k === 0 ? s.time - m.at > [0.5, 0.3, 0.16, 0.1][level] * slow : k === 1 ? s.time - m.at < late : s.time - m.at < late - WARN;
      return { ...NONE, x: 0, z: go ? -PACE_D[level] : 0 };
    },
  };
})();
const PACE_D = [0.8, 0.92, 1, 1];
