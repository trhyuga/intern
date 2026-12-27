// ============================================================
//  光の前計算。面の頂点ごとに「窓・空から届く光」「照明から届く光」を、はね返りまで含めて求める
//  ふだんは assets/light/*.bin（tools/bake_light.js で作る）を読むだけ。無い時だけ、その場で粗く計算する
//  quads: 平行四辺形 {o,u,v,n, i0,nu,nv,su,sv, al}  pts: 頂点の位置と向き
// ============================================================
const DIRS = n => { const D = [], a = Math.round(Math.sqrt(n / 1.6)), b = Math.round(n / a); for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const r = Math.sqrt((i + .5) / a), f = (j + (i % 2) * .5) / b * Math.PI * 2; D.push(r * Math.cos(f), r * Math.sin(f), Math.sqrt(1 - r * r)); } return D; };
function bvh(Q) { // 箱の木
  const N = Q.length, ix = Array.from({ length: N }, (_, i) => i), B = new Float32Array(N * 6), C = new Float32Array(N * 3);
  Q.forEach((q, i) => { for (let k = 0; k < 3; k++) { const a = q.o[k], b = a + q.u[k], c = a + q.v[k], d = q.tri ? a : b + q.v[k]; B[i * 6 + k] = Math.min(a, b, c, d) - 1e-4; B[i * 6 + 3 + k] = Math.max(a, b, c, d) + 1e-4; C[i * 3 + k] = (B[i * 6 + k] + B[i * 6 + 3 + k]) / 2; } });
  const nb = [], nl = [], nr = [], ns = [], ne = [], ord = [];
  const mk = (l) => { const id = nl.length; nl.push(-1); nr.push(-1); ns.push(0); ne.push(0); const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], c = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const i of l) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], B[i * 6 + k]); b[k + 3] = Math.max(b[k + 3], B[i * 6 + 3 + k]); c[k] = Math.min(c[k], C[i * 3 + k]); c[k + 3] = Math.max(c[k + 3], C[i * 3 + k]); } nb.push(...b); if (l.length <= 4) { ns[id] = ord.length; ord.push(...l); ne[id] = ord.length; return id; } let ax = 0; for (let k = 1; k < 3; k++) if (c[k + 3] - c[k] > c[ax + 3] - c[ax]) ax = k; l.sort((a, b) => C[a * 3 + ax] - C[b * 3 + ax]); const m = l.length >> 1; nl[id] = mk(l.slice(0, m)); nr[id] = mk(l.slice(m)); return id; };
  if (N) mk(ix); return { nb: new Float32Array(nb), nl, nr, ns, ne, ord };
}
export function bakeLight(Q, P, Nn, lamps, o = {}) {
  const { rays = 144, bounce = 2, ground = .22, far = 60, sky = null } = o, n = P.length / 3, H = bvh(Q), S = new Float32Array(n), L = new Float32Array(n), S0 = new Float32Array(n), L0 = new Float32Array(n);
  const F = new Float64Array(Q.length * 12); Q.forEach((q, i) => { const { u, v, o: a } = q; const nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0], l = Math.hypot(nx, ny, nz) || 1; F.set([a[0], a[1], a[2], nx / l, ny / l, nz / l, u[0], u[1], u[2], v[0], v[1], v[2]], i * 12); q.uu = u[0] ** 2 + u[1] ** 2 + u[2] ** 2; q.vv = v[0] ** 2 + v[1] ** 2 + v[2] ** 2; q.uv = u[0] * v[0] + u[1] * v[1] + u[2] * v[2]; q.det = q.uu * q.vv - q.uv * q.uv || 1e-12; });
  const st = new Int32Array(128); let hq = -1, ha = 0, hb = 0, hs = 0;
  const cast = (ox, oy, oz, dx, dy, dz, tm, any) => {
    hq = -1; if (!Q.length) return tm; const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9); let sp = 0; st[sp++] = 0; const nb = H.nb;
    while (sp) {
      const id = st[--sp], k = id * 6; let a = (nb[k] - ox) * ix, b = (nb[k + 3] - ox) * ix, t0 = Math.min(a, b), t1 = Math.max(a, b); a = (nb[k + 1] - oy) * iy; b = (nb[k + 4] - oy) * iy; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); a = (nb[k + 2] - oz) * iz; b = (nb[k + 5] - oz) * iz; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); if (t1 < Math.max(t0, 0) || t0 > tm) continue;
      if (H.nl[id] >= 0) { st[sp++] = H.nl[id]; st[sp++] = H.nr[id]; continue; }
      for (let e = H.ns[id]; e < H.ne[id]; e++) { const j = H.ord[e], f = j * 12, dn = dx * F[f + 3] + dy * F[f + 4] + dz * F[f + 5]; if (Math.abs(dn) < 1e-7) continue; const t = ((F[f] - ox) * F[f + 3] + (F[f + 1] - oy) * F[f + 4] + (F[f + 2] - oz) * F[f + 5]) / dn; if (t < 1e-4 || t >= tm) continue; const px = ox + dx * t - F[f], py = oy + dy * t - F[f + 1], pz = oz + dz * t - F[f + 2], q = Q[j], pu = px * F[f + 6] + py * F[f + 7] + pz * F[f + 8], pv = px * F[f + 9] + py * F[f + 10] + pz * F[f + 11], x = (pu * q.vv - pv * q.uv) / q.det, y = (pv * q.uu - pu * q.uv) / q.det; if (x < 0 || y < 0 || x > 1 || y > 1 || (q.tri && x + y > 1)) continue; tm = t; hq = j; ha = x; hb = y; hs = dn; if (any) return t; }
    } return tm;
  };
  const look = (E, q, x, y) => { if (q.tri) return (E[q.a] + E[q.b] + E[q.c]) / 3; const g = (s, x) => { let i = 0; while (i < s.length - 2 && s[i + 1] < x) i++; return [i, Math.min(1, Math.max(0, (x - s[i]) / (s[i + 1] - s[i] || 1)))]; }; const [i, a] = g(q.su, x), [j, b] = g(q.sv, y), w = q.su.length, k = q.i0 + j * w + i; return (E[k] * (1 - a) + E[k + 1] * a) * (1 - b) + (E[k + w] * (1 - a) + E[k + w + 1] * a) * b; };
  const D = DIRS(rays), nd = D.length / 3; const skyF = (dx, dy, dz) => dy > -.02 ? (sky ? sky(dx, dy, dz) : 1) : ground;
  const hits = bounce ? new Int32Array(n * nd) : null, hx = bounce ? new Float32Array(n * nd * 2) : null;
  for (let i = 0; i < n; i++) {
    const nx = Nn[i * 3], ny = Nn[i * 3 + 1], nz = Nn[i * 3 + 2], x = P[i * 3] + nx * .012, y = P[i * 3 + 1] + ny * .012, z = P[i * 3 + 2] + nz * .012; const s = nz >= 0 ? 1 : -1, a = -1 / (s + nz), b = nx * ny * a; const tx = 1 + s * nx * nx * a, ty = s * b, tz = -s * nx, bx = b, by = s + ny * ny * a, bz = -ny; let e = 0;
    for (let k = 0; k < nd; k++) { const p = D[k * 3], q = D[k * 3 + 1], r = D[k * 3 + 2], dx = p * tx + q * bx + r * nx, dy = p * ty + q * by + r * ny, dz = p * tz + q * bz + r * nz; cast(x, y, z, dx, dy, dz, far, false); if (hq < 0) e += skyF(dx, dy, dz); if (hits) { hits[i * nd + k] = hq < 0 ? -1 : hs < 0 || Q[hq].two ? hq : -2; hx[(i * nd + k) * 2] = ha; hx[(i * nd + k) * 2 + 1] = hb; } }
    S0[i] = e / nd; let l = 0;
    for (const m of lamps) { const W = m.w, U = m.l, A = 4 * W * U; for (let c = 0; c < 5; c++) { const f = (c + .5) / 5 * 2 - 1, px = m.x + m.ax * U * f - x, py = m.y - y, pz = m.z + m.az * U * f - z, d2 = px * px + py * py + pz * pz, d = Math.sqrt(d2); if (d > 40) continue; const cs = (px * nx + py * ny + pz * nz) / d; if (cs <= 0) continue; const cl = m.all ? .5 : Math.max(.0, py / d) * .8 + .34 * Math.sqrt(1 - (py / d) ** 2); if (cl <= 0) continue; const w = cs * cl * A / 5 / (d2 + .02); if (w < 1e-5) continue; cast(x, y, z, px / d, py / d, pz / d, d - .06, true); if (hq < 0) l += w * (m.k || 1); } } L0[i] = l * (o.lampK || 46);
  }
  S.set(S0); L.set(L0);
  for (let b = 0; b < bounce; b++) { const s2 = new Float32Array(n), l2 = new Float32Array(n); for (let i = 0; i < n; i++) { let e = 0, l = 0; for (let k = 0; k < nd; k++) { const h = hits[i * nd + k]; if (h < 0) continue; const q = Q[h], x = hx[(i * nd + k) * 2], y = hx[(i * nd + k) * 2 + 1]; e += look(S, q, x, y) * q.al; l += look(L, q, x, y) * q.al; } s2[i] = S0[i] + e / nd; l2[i] = L0[i] + l / nd; } S.set(s2); L.set(l2); }
  const out = new Uint8Array(n * 2), c = x => Math.round(Math.sqrt(Math.min(1, Math.max(0, x))) * 255); for (let i = 0; i < n; i++) { out[i * 2] = c(S[i]); out[i * 2 + 1] = c(L[i] / 2.5); } return out;
}
let INDEX = null; const cache = {};
export async function loadLight(key, n) { try { INDEX ||= fetch(new URL('../../assets/light/index.json', import.meta.url)).then(r => r.ok ? r.json() : {}).catch(() => ({})); const t = await INDEX; if (t[key] !== n) return null; if (!cache[key]) { const r = await fetch(new URL('../../assets/light/' + key + '.bin', import.meta.url)); if (!r.ok) return null; const s = r.body.pipeThrough(new DecompressionStream('gzip')); cache[key] = new Uint8Array(await new Response(s).arrayBuffer()); } return cache[key].length == n * 2 ? cache[key] : null; } catch (e) { return null; } }
