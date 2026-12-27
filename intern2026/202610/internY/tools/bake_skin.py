#!/usr/bin/env python3
"""肌テクスチャの焼き込み（開発時に1回だけ実行）。写真は使わず、すべて計算で描く。
模様は「体の表面の3D座標」で計算するので、UVの継ぎ目や顔と首の境目でずれない。
  *_c.jpg 色（血色・唇・ほくろ・くま）  *_h.jpg R=凹凸(毛穴・しわ) G=血管 B=ひび・はがれ  *_m.jpg R=ひげ G=目のくぼみ B=感染のまだら
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets/')
H = json.load(open(A + 'human.json')); buf = open(A + 'human.bin', 'rb').read()
def arr(n): o, l, t = H['arrays'][n]; return np.frombuffer(buf, '<' + t, l, o)
P = arr('pos').reshape(-1, 3) / H['scale']; NV = H['nv']
def tgt(n):
    t = H['targets'][n]; d = np.zeros_like(P)
    if t[1]: ix = np.frombuffer(buf, '<u2', t[2], t[3]); d[ix] = np.frombuffer(buf, '<i2', t[2] * 3, t[4]).reshape(-1, 3) * t[0]
    else: d[:] = np.frombuffer(buf, '<i2', t[2] * 3, t[3]).reshape(-1, 3) * t[0]
    return d
Q = P + (tgt('asian-male-young') + tgt('asian-female-young')) / 2 + (tgt('female-young-averagem-averagew') + tgt('male-young-averagem-averagew')) / 2
face = arr('f_body').reshape(-1, 4).astype(int); fuv = arr('t_body').reshape(-1, 4).astype(int); UV = arr('uv').reshape(-1, 2) / 65535.
mag = lambda *n: (lambda m: m / m.max())(sum(np.abs(tgt(x)).max(1) for x in n))
lip = np.maximum(mag('mouth-upperlip-volume-incr'), mag('mouth-lowerlip-volume-incr')); lidm = np.maximum(mag('x-eye-left-closure'), mag('x-eye-right-closure'))

# ---- 頂点の遮蔽（鼻の穴・目のくぼみ・耳・唇のすき間） ----
def normals(P, F):
    T = np.vstack([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P)
    for k in range(3): np.add.at(N, T[:, k], n)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12), T
N, TR = normals(Q, face); body = np.unique(face)
def occl():
    cache = os.environ.get('AOCACHE')
    if cache and os.path.exists(cache): return np.load(cache)
    rng = np.random.default_rng(1); D = rng.normal(size=(72, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True)
    # 体の点を細かくまいて、方向ごとに一定距離内で当たるか近似判定する
    a, b, c = Q[TR[:, 0]], Q[TR[:, 1]], Q[TR[:, 2]]; r = np.random.default_rng(2); pts = []
    for _ in range(10): u, v = r.random((2, len(TR), 1)); s = u + v > 1; u = np.where(s, 1 - u, u); v = np.where(s, 1 - v, v); pts.append(a + (b - a) * u + (c - a) * v)
    tree = cKDTree(np.vstack(pts)); out = np.ones(len(Q)); acc = np.zeros(len(body)); wt = np.zeros(len(body)); p, n = Q[body], N[body]
    for d in D:
        w = n @ d; ok = w > .08; hit = np.zeros(len(body), bool)
        for t in (.05, .09, .15, .24, .36): dd, _ = tree.query(p[ok] + n[ok] * .02 + d * t, distance_upper_bound=.028); h = np.zeros(ok.sum(), bool); h |= np.isfinite(dd); hit[np.nonzero(ok)[0][h]] = True
        acc[ok] += w[ok] * ~hit[ok]; wt[ok] += w[ok]
    out[body] = acc / np.maximum(wt, 1e-6)
    if cache: np.save(cache, out)
    return out
ao = occl()

# ---- 雑音 ----
def h3(i, s): 
    i = i.astype(np.int64); n = (i[..., 0] * 73856093) ^ (i[..., 1] * 19349663) ^ (i[..., 2] * 83492791) ^ (s * 2654435); n &= 0x7fffffff; n = ((n >> 13) ^ n) & 0x7fffffff
    return (((n * ((n * n * 15731 & 0x7fffffff) + 789221) & 0x7fffffff) + 1376312589) & 0x7fffffff) / 0x7fffffff
def vn(p, s=0):
    i = np.floor(p); f = p - i; f = f * f * (3 - 2 * f); r = 0
    for c in range(8):
        o = np.array([c & 1, c >> 1 & 1, c >> 2 & 1]); w = np.prod(np.where(o, f, 1 - f), -1); r = r + w * h3(i + o, s)
    return r
def fb(p, o=4, s=0): r, a, t = 0, .5, 0; return sum(((.5 ** (k + 1)) * vn(p * 2.03 ** k + k * 7.1, s + k) for k in range(o))) / (1 - .5 ** o)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

EY = np.array([(Q[arr('f_eyeL')].mean(0)[0]), Q[arr('f_eyeL')].mean(0)[1], Q[arr('f_eyeL')][:, 2].max()]); hb = body[(Q[body, 1] > 5.9) & (Q[body, 1] < 6.35)]
MO = Q[body][lip[body] > .5].mean(0); nz = hb[np.argmax(Q[hb, 2])]; NO = Q[nz]
print('eye', EY, 'mouth', MO, 'nose', NO)
def bake(name, W, HH, sel, mp):
    pos = np.full((HH, W, 3), np.nan, 'f4'); at = np.zeros((HH, W, 3), 'f4'); va = np.stack([lip, ao, lidm], 1)
    for q, t in zip(face[sel], fuv[sel]):
        uv = mp(UV[t]) * [W, HH]
        for tri in ((0, 1, 2), (0, 2, 3)):
            a, b, c = uv[list(tri)]; x0, y0 = np.floor(np.min([a, b, c], 0) - 2).astype(int); x1, y1 = np.ceil(np.max([a, b, c], 0) + 2).astype(int)
            x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, W - 1), min(y1, HH - 1)
            if x1 < x0 or y1 < y0: continue
            X, Y = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5); d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
            if abs(d) < 1e-9: continue
            l0 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / d; l1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / d; l2 = 1 - l0 - l1
            area = max(abs(d), 1) ** .5; e = 2.2 / area; m = (l0 > -e) & (l1 > -e) & (l2 > -e); inside = (l0 > -.001) & (l1 > -.001) & (l2 > -.001)
            sp = pos[y0:y1 + 1, x0:x1 + 1]; sa = at[y0:y1 + 1, x0:x1 + 1]; m &= inside | np.isnan(sp[..., 0]); L = np.stack([l0, l1, l2], -1)[m]; ix = [q[k] for k in tri]
            sp[m] = L @ Q[ix]; sa[m] = np.clip(L @ va[ix], 0, 1)
    M = ~np.isnan(pos[..., 0]); p = pos[M].astype('f8'); L, AO, LID = at[M].astype('f8').T; ax = np.abs(p[:, 0]); x, y, z = p.T; n = len(p); print(name, 'texels', n)
    hd = sm(4.9, 5.25, y) * (ax < 1.3)
    G = lambda cx, cy, cz, r: np.exp(-((ax - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) / r ** 2)
    # -- 色 --
    big = fb(p * 2.2, 3, 5); mid = fb(p * 9, 3, 9); fine = fb(p * 34, 3, 13); mel = fb(p * 5 + 3, 4, 21)
    c = np.ones((n, 3)) * [.800, .605, .485]
    c *= 1 + ((big - .5) * .10 + (mel - .5) * .12)[:, None] * [.8, 1, 1.15]; red = (mid - .5) * .10 + (fine - .5) * .025
    red += .13 * G(.55, MO[1] + .40, 1.2, .30) + .17 * G(0, NO[1], NO[2], .17) + .08 * G(.14, NO[1] - .02, NO[2] - .15, .13) + .10 * G(0, MO[1] - .45, 1.4, .25) + .30 * sm(.80, .92, ax) * hd * (z < .75)
    red += .10 * LID * hd + .14 * sm(4.4, 4.9, ax)
    red *= .55 + .9 * fb(p * 15, 3, 31); c *= 1 + red[:, None] * [.05, -.42, -.36]
    ye = .30 * G(.0, EY[1] + .7, 1.3, .5) + .25 * G(0, MO[1] - .05, 1.5, .3); c *= 1 + ye[:, None] * [.02, .02, -.06]
    du = G(EY[0] - .05, EY[1] - .20, EY[2], .20) * .30 + G(EY[0], EY[1] + .10, EY[2], .20) * .16; c *= 1 - du[:, None] * [.32, .42, .36]
    r = np.random.default_rng(7); cand = p[r.integers(0, n, 260)]; rad = r.uniform(.006, .013, 260); st = r.uniform(.04, .16, 260); big_ = np.arange(260) < 3; rad[big_] *= 1.3; st[big_] = .40
    dd, ii = cKDTree(cand).query(p); mole = sm(1.25, .55, dd / rad[ii]) * st[ii] * (1 - L); c *= 1 - mole[:, None] * [.45, .62, .7]
    # 毛穴：細かい点をまき、近いほどくぼませる
    dens = 900 if name == 'head' else 380; r2 = np.random.default_rng(11); area = p[r2.integers(0, n, 60000 if name == 'head' else 40000)]
    t = cKDTree(area); d1, i1 = t.query(p, k=2); pore = sm(.0075, .0015, d1[:, 0]); f21 = d1[:, 1] - d1[:, 0]
    pz = .35 + .9 * G(0, NO[1], NO[2], .3) + .6 * G(.45, NO[1] - .05, 1.3, .35) + .3 * G(0, EY[1] + .6, 1.4, .5); pore *= pz
    c *= 1 - (pore * .045)[:, None]
    # 唇
    dy = y - MO[1]; L = np.maximum(L, .92 * sm(-.088, -.060, dy) * sm(.0, -.012, dy) * sm(.215, .13, ax) * sm(1.24, 1.30, z))  # 下唇は、口の線ぎわまで色を続ける
    lt = .58 + (.12 - .58) * sm(.10, .20, ax); Ls = sm(lt - .16, lt + .14, L + (fb(p * 22, 2, 41) - .5) * .10) * hd; lc = np.array([.690, .415, .375]); crease = np.abs(vn(np.stack([x * 34 + (vn(p * 9, 3) - .5) * 2, y * 5, z * 2], 1), 17) * 2 - 1); crease = sm(.0, .5, crease)
    lcol = lc * (1 + ((mid - .5) * .2 + (crease - .7) * .12)[:, None]); lcol = lcol * (1 - .25 * sm(.10, 0, np.abs(y - MO[1]))[:, None]); c = c * (1 - Ls[:, None] * .82) + lcol * Ls[:, None] * .82
    c *= (.40 + .60 * np.clip(AO * 1.12, 0, 1))[:, None] ** np.array([.62, 1.05, 1.1])
    inside = sm(.42, .2, AO) * G(0, MO[1], MO[2] - .45, .5) * hd; 
    if name == 'head': c = c * (1 - inside[:, None]) + np.array([.34, .10, .10]) * inside[:, None]
    # -- 凹凸 --
    ln = lambda f, s: np.abs(vn(p * f + (vn(p * f * .4, s) [:, None] - .5) * 2.5, s + 1) * 2 - 1)
    cross = np.minimum(sm(0, .3, ln(62, 51)), sm(0, .3, ln(83, 61)))
    h = .55 + (fine - .5) * .07 - pore * .30 + (np.minimum(cross, 1) - .7) * .10; h = h * (1 - Ls) + Ls * (.5 + (crease - .5) * .26 + (fine - .5) * .1)
    if name != 'head': h += (sm(0, .35, ln(13, 71)) - .7) * .10
    # -- 血管 --
    w = p + (np.stack([vn(p * 3, 81), vn(p * 3, 82), vn(p * 3, 83)], 1) - .5) * .55
    rid = lambda f, s, k: sm(1 - k, 1, 1 - np.abs(vn(w * f, s) * 2 - 1)); vein = np.maximum(rid(3.4, 91, .022) * .8, np.maximum(rid(7.2, 92, .038) * .75, rid(13, 93, .055) * .55)) * sm(.44, .70, fb(p * 1.7, 2, 95))
    # -- ひび・はがれ --
    s1 = p[r2.integers(0, n, 5200)]; e = cKDTree(s1).query(p + (fb(p * 12, 2, 97)[:, None] - .5) * .12, k=2)[0]; crack = sm(.022, .002, e[:, 1] - e[:, 0]) * sm(.4, .6, fb(p * 3, 3, 98))
    peel = fb(p * 4.6, 5, 99); peel = peel * .72 + crack * .28
    # -- マスク --
    beard = np.clip(G(.0, MO[1] + .19, 1.55, .20) * 1.0 + G(.2, MO[1] + .13, 1.45, .17) * .8 + G(0, MO[1] - .42, 1.35, .30) * 1.05 + G(.45, MO[1] - .35, .95, .34) * .65 + G(.72, MO[1] + .05, .45, .30) * .5, 0, 1) * (1 - Ls) * hd
    ht = cKDTree(p[r2.integers(0, n, 90000 if name == 'head' else 10)]).query(p)[0]; beard *= .5 + .6 * sm(.010, .003, ht)
    sock = np.clip(G(EY[0] - .02, EY[1] + .03, EY[2], .30) * 1.15, 0, 1) * hd
    mot = fb(p * 2.9 + 11, 5, 111) * .6 + fb(p * 10, 4, 121) * .4; mot = sm(.36, .64, mot)
    def out(a, f, q):
        im = np.zeros((HH, W, 3), 'f4'); im[:] = a.mean(0); im[M] = a; Image.fromarray((np.clip(im[::-1], 0, 1) * 255 + .5).astype('u1')).save(A + f, quality=q, subsampling=0); print(f, os.path.getsize(A + f) // 1024, 'KB')
    out(c, name + '_c.jpg', 88); out(np.stack([h, vein, peel], 1), name + '_h.jpg', 84); out(np.stack([beard, sock, mot], 1), name + '_m.jpg', 80)
# 頭用のUV：顔の解像度を上げるため、頭・耳・口の中だけの1枚に並べ直す
isl = UV[fuv].mean(1); main = (isl[:, 0] > .638) & (isl[:, 1] > .142) & (Q[face][:, :, 1].mean(1) > 4.5); ear = (isl[:, 0] < .16) & (isl[:, 1] > .54) & (isl[:, 1] < .64); mouth = (isl[:, 0] > .752) & (isl[:, 1] <= .142)
def headmap(uv):
    u, v = uv.mean(0)
    if u > .638 and v > .142: return (uv - [.638, .142]) / [.362 / .80, .70]
    if u < .16: return (uv - [.005, .54]) / [.155 / .18, .10 / .42] + [.815, .02]
    return (uv - [.752, .005]) / [.18 / .18, .14 / .3] + [.815, .5]
hs = main | ear | mouth
if __name__ == '__main__':
    print('head faces', hs.sum(), 'ear', ear.sum(), 'mouth', mouth.sum(), 'rest', (~hs).sum()); w = sys.argv[1] if len(sys.argv) > 1 else 'both'
    if w in ('head', 'both'): bake('head', 2048, 2048, hs, headmap)
    if w in ('skin', 'both'): bake('skin', 1536, 1536, ~hs, lambda uv: uv)
