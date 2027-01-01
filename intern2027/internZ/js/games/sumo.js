/* 押し出しずもう と、その1対3版「横綱がやってきた」 */
import { DT, BODY, NONE, base, four, player, walk, collide, lastStanding, rankBy, thinker, rnd, trait, SPOTS } from './kit.js';
export const R0 = 5.3, R1 = 1.6, SHRINK_AT = 12, SHRINK_END = 48;
const LIMIT = 58, BIG = 1.25;

function make(boss) {
  const limit = boss ? 30 : LIMIT;
  const radiusAt = (t) => (boss ? R0 : R0 + (R1 - R0) * Math.min(1, Math.max(0, (t - SHRINK_AT) / (SHRINK_END - SHRINK_AT))));
  const rad = (p) => (p.f ? BIG : BODY), mass = (p) => (p.f ? 1.4 : 1);
  const move = (p, inp, dt) => walk(p, inp, dt, { speed: p.f ? 3.3 : 4.7, dash: true, dashK: p.f ? 0.8 : 1, cd: p.f ? 2.3 : 0 });
  /* つよいCPU：はじいたら落とせる相手をねらい、自分がはじかれて落ちる位置には立たない */
  const FLY = 3.1, hit = (a, b) => FLY * Math.min(1.1, mass(a) / mass(b)), after = (q, nx, nz, d) => Math.hypot(q.x + nx * d, q.z + nz * d);
  function smart(s, i, level, m, R) {
    const me = s.p[i], foes = s.p.filter((q, j) => j !== i && !q.out && !(boss && s.ex.team[i] === s.ex.team[j])), act = trait(m, 'act'), care = trait(m, 'care');
    /* 1. 落とせるなら、すぐ打つ */
    let shot = null, top = 0;
    if (me.cd <= 0 && me.stun <= 0) for (const q of foes) {
      const rr = rad(me) + rad(q), d0 = Math.hypot(q.x - me.x, q.z - me.z), t = Math.max(0, d0 - rr) / (me.f ? 8.8 : 11), x = q.x + q.vx * t, z = q.z + q.vz * t, d = Math.hypot(x - me.x, z - me.z) || 1; if (d > rr + (me.f ? 1.6 : 2)) continue;
      const nx = (x - me.x) / d, nz = (z - me.z) / d, end = after({ x, z }, nx, nz, hit(me, q)), safe = Math.hypot(me.x + nx * Math.min(d, 2.4), me.z + nz * Math.min(d, 2.4)) < R - 0.1; if (!safe) continue;
      const v = (end > R ? 3 : end > R - 1 ? 1.1 : 0.45) * (q.cd > 0.2 || q.stun > 0 ? 1.25 : 1) * (boss && !me.f ? 1.4 : 1); if (v > top) { top = v; shot = { x: nx, z: nz, dash: true, fast: 1 }; }
    }
    if (shot && top > 2) return shot;
    /* はじかれたら落ちる位置で、こちらは打てないときだけ逃げる。それ以外は先手を取りに行く */
    if (me.cd < 0.2 || !foes.some((q) => { const d = Math.hypot(q.x - me.x, q.z - me.z) || 1; return q.cd < 0.3 && q.stun < 0.1 && d < rad(q) + rad(me) + 2.4 && after(me, (me.x - q.x) / d, (me.z - q.z) / d, hit(q, me)) > R - 0.2; })) return null;
    /* 2. 立ち位置：16方向の少し先を採点する */
    let best = -1e9, g = null; const sp = me.f ? 3.3 : 4.7;
    for (let a = -1; a < 16; a++) {
      const k = a < 0 ? 0 : sp * 0.3, dx = Math.sin(a * Math.PI / 8), dz = Math.cos(a * Math.PI / 8), x = me.x + me.vx * 0.08 + dx * k, z = me.z + me.vz * 0.08 + dz * k, r = Math.hypot(x, z); let v = Math.random() * (level > 2 ? 0.15 : 0.5) - (r > R - 0.75 ? (r - R + 0.75) * 14 : 0) - r * 0.25 * care;
      for (const q of foes) {
        const qx = q.x + q.vx * 0.2, qz = q.z + q.vz * 0.2, d = Math.hypot(x - qx, z - qz) || 1, nx = (x - qx) / d, nz = (z - qz) / d, reach = rad(q) + rad(me) + (q.f ? 2 : 2.5), ready = q.cd < 0.35 && q.stun < 0.15;
        if (ready && d < reach) { const end = after({ x, z }, nx, nz, hit(q, me)); v -= (end > R ? 3.4 : 0.7) * care * (1.2 - d / reach * 0.7); }
        const mine = after(q, -nx, -nz, hit(me, q)), want = me.cd < 0.45 ? 1 : 0.15; v += want * (mine > R ? 1.7 : 0.35) * Math.max(0, 1 - Math.abs(d - rad(me) - rad(q) - 1.1) / 4) * (0.7 + act * 0.3) / Math.sqrt(foes.length);      // 相手の内がわに回る
      } if (v > best) { best = v; g = a < 0 ? { x: 0, z: 0 } : { x: dx, z: dz, fast: 1 }; }
    } return g;
  }
  const g = {
    limit, radiusAt, move,
    create(opt = {}) {
      const s = base(four(2.2));
      if (boss) {
        const solo = opt.solo ?? 0; s.ex.team = [0, 1, 2, 3].map((i) => (i === solo ? 0 : 1));
        let k = 0; s.p = s.p.map((_, i) => { if (i === solo) return Object.assign(player(0, 0), { f: 1, dir: 0 }); const a = k++ * Math.PI * 2 / 3; return player(Math.sin(a) * 3.6, Math.cos(a) * 3.6); });
      }
      return s;
    },
    step(s, inputs) {
      if (s.over) return; s.time += DT; const R = radiusAt(s.time);
      s.p.forEach((p, i) => move(p, inputs[i] || NONE, DT));
      collide(s, { knock: 10.5, rad, mass });
      for (const p of s.p) if (!p.out && Math.hypot(p.x, p.z) > R + 0.12) p.out = s.time;
      if (boss) { const solo = s.p.find((p) => p.f); if (solo.out || s.p.every((p) => p.f || p.out) || s.time >= limit) s.over = true; }
      else if (s.p.filter((p) => !p.out).length <= 1 || s.time >= limit) s.over = true;
    },
    ranks(s) {
      if (!boss) return lastStanding(s);
      const win = s.p.every((p) => (p.f ? !p.out : p.out)); return rankBy(s.p.map((p) => (!!p.f === win ? 1 : 0)));
    },
    ai(s, i, level, m) {
      const me = s.p[i]; if (me.out) return NONE;
      const R = radiusAt(s.time);
      return thinker(m, level, () => {
        const r = Math.hypot(me.x, me.z), edge = Math.min([1.3, 1.4, 1.6, 1.5][level] * (0.6 + trait(m, 'care') * 0.4), R * 0.45);
        if (level > 2) { const g = smart(s, i, level, m, R); if (g) return g; }
        let foe = null, best = 1e9, pick = -1;
        s.p.forEach((q, j) => {
          if (j === i || q.out || (boss && s.ex.team[i] === s.ex.team[j])) return;
          const sc = Math.hypot(q.x - me.x, q.z - me.z) - Math.hypot(q.x, q.z) * 0.5 + (m.foe === j ? -0.6 : 0) + Math.random() * 1.5;
          if (sc < best) { best = sc; foe = q; pick = j; }
        }); m.foe = pick;
        if (r > R - edge) return { x: -me.x, z: -me.z, fast: 1 };
        if (!foe) return { x: -me.x, z: -me.z };
        const lead = level * 0.08, fx = foe.x + foe.vx * lead, fz = foe.z + foe.vz * lead, d = Math.hypot(fx - me.x, fz - me.z) || 1, rr = rad(me) + rad(foe);
        if (boss && !me.f && d < 3 && (me.cd > 0.2 || Math.random() < 0.5)) {        // 横綱からは横へ逃げる
          const sgn = m.sgn ||= Math.random() < 0.5 ? 1 : -1; if (Math.random() < 0.15) m.sgn = -sgn;
          return { x: (me.x - fx) * 0.5 - me.x * 0.6 + sgn * (fz - me.z), z: (me.z - fz) * 0.5 - me.z * 0.6 - sgn * (fx - me.x), fast: 1 };
        }
        if (me.cd > 0.35 && d < 2.4) return { x: (me.x - fx) * 0.6 - me.x * 0.9 + (fz - me.z) * 0.5, z: (me.z - fz) * 0.6 - me.z * 0.9 - (fx - me.x) * 0.5, fast: 1 };
        const nx = (fx - me.x) / d, nz = (fz - me.z) / d;
        if (d < rr + [0.8, 1.2, 1.6, 1.7][level] && me.cd <= 0 && Math.hypot(me.x + nx * 2.4, me.z + nz * 2.4) < R + (level ? 0 : 0.8) && Math.random() < [0.3, 0.5, 0.95, 1][level] * (0.6 + trait(m, 'act') * 0.4)) return { x: nx, z: nz, dash: true, fast: 1 };
        const inside = d > 1.8 ? 0.7 : 0, fr = Math.hypot(fx, fz) || 1;
        return { x: fx - fx / fr * inside - me.x, z: fz - fz / fr * inside - me.z, fast: 1 };
      });
    },
    clock: (t) => (!boss && t < SHRINK_AT ? `ふたが縮むまで ${Math.ceil(SHRINK_AT - t)}` : null),
  };
  return g;
}
export const sumo = { ...make(false), info: { id: 'sumo', name: '押し出しずもう', rule: '湯ぶねに浮かぶ桶のふたから、相手を落とそう。最後まで残った人の勝ち！', tips: ['画面をなぞって移動', '「ドン！」で体当たり', 'ふたは だんだん小さくなる'], btn: 'ドン！', stick: true, arena: 'lid' } };
export const boss = { ...make(true), info: { id: 'boss', name: '横綱がやってきた', team: '1v3', rule: '大きな横綱1人と、3人の対決。', tips: ['横綱：30秒以内に3人とも落とせば勝ち', '3人：だれかが残るか、横綱を落とせば勝ち', '「ドン！」で体当たり'], btn: 'ドン！', stick: true, arena: 'lid' } };

/* まわるデッキブラシ：回る棒をジャンプでよける */
export const sweep = (() => {
  const angle = (t) => 0.4 + 1.15 * t + 0.048 * t * t, move = (p, inp, dt) => { walk(p, inp, dt, { speed: 3.4, jump: true }); };
  return {
    info: { id: 'sweep', name: 'まわるデッキブラシ', rule: '回ってくるブラシをジャンプでよけて、最後まで残ろう！', tips: ['画面をなぞって移動', '「ジャンプ」でとびこえる', 'だんだん速くなる'], btn: 'ジャンプ', stick: true, arena: 'lid' },
    limit: 60, angle, move, radiusAt: () => R0,
    create: () => base(four(2.3)),
    step(s, inputs) {
      if (s.over) return; s.time += DT; const a = angle(s.time), bx = Math.sin(a), bz = Math.cos(a);
      s.p.forEach((p, i) => {
        move(p, inputs[i] || NONE, DT); if (p.out) return;
        const r = Math.hypot(p.x, p.z); if (r < 1.15) { const k = 1.15 / (r || 1); p.x = p.x * k || 1.15; p.z *= k; }   // 真ん中の柱
        if (r > R0 + 0.12 && p.y <= 0) { p.out = s.time; return; }
        const side = p.x * bz - p.z * bx;                                          // 棒までの距離（符号つき）
        const ahead = Math.sign(p.x * bx + p.z * bz) || 1;
        if (Math.abs(side) < 0.42 && p.y < 0.42 && p.cd <= 0) { const q = Math.hypot(p.x, p.z) || 1; p.vx = bz * ahead * 7 + p.x / q * 6; p.vz = -bx * ahead * 7 + p.z / q * 6; p.stun = 0.55; p.cd = 0.8; p.hits++; }
      });
      collide(s);
      if (s.p.filter((p) => !p.out).length <= 1 || s.time >= 60) s.over = true;
    },
    ranks: lastStanding,
    ai(s, i, level, m) {
      const me = s.p[i]; if (me.out) return NONE;
      const o = thinker(m, level, () => { const a = Math.atan2(me.x, me.z); return { x: Math.sin(a) * 2.6 - me.x, z: Math.cos(a) * 2.6 - me.z }; });
      // 棒が来るまでの時間を見て、少し手前で跳ぶ。弱いほどタイミングがずれる
      const w = 1.15 + 0.096 * s.time; let d = (Math.atan2(me.x, me.z) - angle(s.time)) % Math.PI; if (d < 0) d += Math.PI;
      const eta = d / w; if (m.slip === undefined || eta > m.eta + 0.3) m.slip = rnd(-1, 1) * [0.3, 0.24, 0.17, 0.125][level] * (1 + s.time / 40); m.eta = eta;
      o.dash = me.y <= 0 && eta < 0.3 + m.slip && eta > 0.02; return o;
    },
  };
})();
