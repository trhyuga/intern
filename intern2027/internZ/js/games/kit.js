/* ミニゲーム共通の部品。ここと各ゲームのファイルは画面も通信も知らない（計算だけ）。

   ゲーム1本の形：
     info   … id, name, rule, tips, btn（ボタンの文字。無ければ null）, stick, team（'2v2' | '1v3'）, arena
     create(opt) → s   s = { time, over, p:[4人], ex:{変わっていくもの}, fix:{始まる前に決まるもの。1回だけ送る} }。「_」で始まるものは参加者に送らない
     step(s, inputs)   1/60秒進める。input = { x, z, dash, n:連打数, c:選んだ答え, v:自分の端末で測った秒 }
     move(p, inp, dt)  1人ぶんの動き。参加者の端末の先読みでも使う
     ai(s, i, level, m) level は 0よわい〜3達人。m はその席の覚え書きで、m.ps に性格,
     ranks(s), note(s, i) … 結果に添える文字 */
export const DT = 1 / 60;
export const BODY = 0.7;
export const BOX = [4.9, 7];                // 四角い床の半分の幅と奥行き
export const NONE = { x: 0, z: 0, dash: false, n: 0, c: 0, v: 0 };
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
export const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const r2 = (v) => Math.round(v * 100) / 100;

/* f はゲームごとの目印（湯たんぽを持っている、ゴールした、横綱である など） */
export const player = (x, z) => ({ x, z, y: 0, vx: 0, vz: 0, vy: 0, dir: Math.atan2(-x, -z), dash: 0, cd: 0, stun: 0, out: 0, hits: 0, dashes: 0, pts: 0, f: 0 });
export const SPOTS = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
export const four = (k, kz = k) => SPOTS.map(([x, z]) => player(x * k, z * kz));
export const row = (z = 0) => [-3.6, -1.2, 1.2, 3.6].map((x) => Object.assign(player(x, z), { dir: 0 }));
export const base = (p, ex = {}, fix = {}) => ({ time: 0, over: false, p, ex, fix });

const DASH_V = 11, DASH_T = 0.2, DASH_CD = 1.15;
export const JUMP = 7.4, GRAV = 20;
export function walk(p, inp, dt, c) {
  if (p.out) return;
  p.cd = Math.max(0, p.cd - dt); p.stun = Math.max(0, p.stun - dt);
  if (Math.hypot(inp.x, inp.z) > 0.15 && p.dash <= 0 && p.stun <= 0) p.dir = Math.atan2(inp.x, inp.z);
  if (inp.dash && p.stun <= 0) {
    if (c.dash && p.cd <= 0) { const v = DASH_V * (c.dashK || 1); p.dash = DASH_T; p.cd = c.cd || DASH_CD; p.dashes++; p.vx = Math.sin(p.dir) * v; p.vz = Math.cos(p.dir) * v; }
    if (c.jump && p.y <= 0) { p.vy = JUMP; p.y = 0.001; p.dashes++; }
  }
  if (p.dash > 0) p.dash = Math.max(0, p.dash - dt);
  else { const sp = c.speed, k = 1 - Math.exp(-(p.stun > 0 ? 2.2 : 9) * dt), on = p.stun > 0 && c.freeze ? 0 : 1; p.vx += (inp.x * sp * on - p.vx) * k; p.vz += (inp.z * sp * on - p.vz) * k; }
  p.x += p.vx * dt; p.z += p.vz * dt;
  if (p.y > 0) { p.vy -= GRAV * dt; p.y += p.vy * dt; if (p.y <= 0) { p.y = 0; p.vy = 0; } }
  if (c.box) { const w = c.box[0] - BODY * 0.8, d = c.box[1] - BODY * 0.8; if (Math.abs(p.x) > w) { p.x = Math.sign(p.x) * w; p.vx = 0; } if (Math.abs(p.z) > d) { p.z = Math.sign(p.z) * d; p.vz = 0; } }
}

/* 当たり判定。順番を毎回ずらして、席による有利不利をなくす。
   opt.knock … 体当たりではじく強さ（0なら押し合うだけ） / opt.rad(p), opt.mass(p) / opt.touch(i,j) */
export function collide(s, opt = {}) {
  const o = Math.floor(Math.random() * 4), f = Math.random() < 0.5 ? 1 : 3, rad = opt.rad || (() => BODY), mass = opt.mass || (() => 1);
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
    const ia = (o + i * f) % 4, ib = (o + j * f) % 4, a = s.p[ia], b = s.p[ib];
    if (a.out || b.out || Math.abs(a.y - b.y) > 0.9) continue;
    let nx = b.x - a.x, nz = b.z - a.z, d = Math.hypot(nx, nz); const rr = rad(a) + rad(b);
    if (d >= rr + 0.06) continue;
    if (opt.touch) opt.touch(ia, ib);
    if (d >= rr) continue;
    if (d < 1e-4) { nx = 1; nz = 0; d = 1; }
    nx /= d; nz /= d; const ma = mass(a), mb = mass(b), push = Math.max(0, rr - d), wa = mb / (ma + mb), wb = 1 - wa;
    a.x -= nx * push * wa; a.z -= nz * push * wa; b.x += nx * push * wb; b.z += nz * push * wb;
    const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (rel <= 0) continue;
    const ad = a.dash > 0 && opt.knock, bd = b.dash > 0 && opt.knock;
    if (ad || bd) {
      // 当てた側は止まり、当てられた側がはじかれる。相打ちなら両方はじかれる
      if (ad) { const v = opt.knock * Math.min(1.1, ma / mb); b.vx = nx * v; b.vz = nz * v; b.stun = 0.5 * Math.min(1, ma / mb + 0.2); b.dash = 0; b.hits++; }
      if (bd) { const v = opt.knock * Math.min(1.1, mb / ma); a.vx = -nx * v; a.vz = -nz * v; a.stun = 0.5 * Math.min(1, mb / ma + 0.2); a.dash = 0; a.hits++; }
      if (ad && !bd) { a.vx *= 0.15; a.vz *= 0.15; a.dash = 0; }
      if (bd && !ad) { b.vx *= 0.15; b.vz *= 0.15; b.dash = 0; }
    } else { const k = rel * 1.6; a.vx -= nx * k * wa; a.vz -= nz * k * wa; b.vx += nx * k * wb; b.vz += nz * k * wb; }
  }
}

/* 順位づけ。大きいほど上位。同じ値は同じ順位 */
export const rankBy = (v) => v.map((a) => 1 + v.filter((b) => b > a).length);
export const lastStanding = (s) => rankBy(s.p.map((p) => p.out || Infinity));

/* CPUの考える間隔と、手元のぶれ。決めた動きを次に考えるまで続ける */
export const THINK = [0.42, 0.26, 0.13, 0.08], AIM = [0.45, 0.25, 0.08, 0.04], PACE = [0.72, 0.9, 1, 1];
/* CPUの性格（persona.js）。m.ps が無ければ、ふつう */
export const trait = (m, k) => (m.ps ? m.ps[k] : 1);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function thinker(m, level, plan) {
  m.t = (m.t || 0) - DT;
  if (m.t > 0) return { ...NONE, x: m.x || 0, z: m.z || 0 };
  m.t = THINK[level] * rnd(0.7, 1.3);
  const g = plan() || { x: 0, z: 0 }, d = Math.hypot(g.x, g.z);
  if (d < 0.15) m.x = m.z = 0;
  else { const a = Math.atan2(g.x, g.z) + rnd(-1, 1) * AIM[level], k = PACE[level] * (g.fast ? 1 : Math.min(1, d / 0.7)); m.x = Math.sin(a) * k; m.z = Math.cos(a) * k; }
  return { ...NONE, x: m.x, z: m.z, dash: !!g.dash };
}

/* 通信用：小さな配列にする／戻す／間を補う */
const KEYS = ['x', 'z', 'y', 'vx', 'vz', 'vy', 'dir', 'dash', 'cd', 'stun', 'out', 'hits', 'dashes', 'pts', 'f'];
const r3 = (v) => Math.round(v * 1000) / 1000;
export const pack = (s) => [r3(s.time), s.over ? 1 : 0, ...s.p.map((p) => KEYS.map((k) => r3(p[k]))), s.ex];
export const unpack = (a, fix = {}) => ({ fix, time: a[0], over: !!a[1], p: a.slice(2, 6).map((v) => Object.fromEntries(KEYS.map((k, i) => [k, +v[i] || 0]))), ex: a[6] || {} });
export function blend(a, b, k) {
  return {
    fix: b.fix, time: a.time + (b.time - a.time) * k, over: b.over, ex: { ...(k < 0.5 ? a : b).ex, ...(a.ex.b && b.ex.b ? { b: a.ex.b.map((v, i) => v + (b.ex.b[i] - v) * k) } : {}) },   // ex.b は動く玉の位置
    p: a.p.map((p, i) => { const q = b.p[i]; let d = q.dir - p.dir; d = Math.atan2(Math.sin(d), Math.cos(d)); return { ...(k < 0.5 ? p : q), x: p.x + (q.x - p.x) * k, z: p.z + (q.z - p.z) * k, y: p.y + (q.y - p.y) * k, dir: p.dir + d * k }; }),
  };
}
