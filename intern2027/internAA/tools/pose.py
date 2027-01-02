"""記録画像のポーズ。直立の旅人（art/t?_4 の元の絵）の腕と上着を骨組みで動かす。
道具を高くかかげ、もう片方の手を腰に当てた姿にする。絵の質感を保つため、網の目の形をなるべく変えずに曲げる（as-rigid-as-possible）"""
import cv2
import numpy as np
import scipy.sparse as sp
from scipy.sparse.linalg import splu

# 高さ900の絵での座標。R=向かって右（かかげる腕）、L=向かって左（腰に当てる腕）。肩・ひじ・手首・指先
RIGHT = [[(255, 188), (288, 305), (318, 408), (335, 480)], [(268, 192), (290, 305), (305, 408), (310, 485)], [(266, 192), (288, 305), (305, 408), (312, 485)], [(255, 212), (282, 320), (302, 412), (305, 480)], [(264, 207), (286, 315), (303, 415), (306, 490)], [(253, 212), (278, 320), (300, 412), (308, 480)]]
LEFT = [[(98, 188), (62, 305), (35, 408), (20, 478)], [(85, 192), (62, 305), (45, 408), (42, 485)], [(88, 192), (66, 305), (48, 408), (42, 485)], [(98, 212), (74, 320), (52, 412), (47, 478)], [(88, 207), (68, 315), (47, 415), (43, 490)], [(100, 212), (78, 320), (52, 412), (45, 478)]]
PIT = [262, 282, 285, 285, 295, 285]                 # わきの高さ。ここより上で、腕と胴がつながる
PAD, TOP, STEP = 110, 120, 4                         # まわりに足す余白と、網の目の細かさ
UP, FORE, PALM = -36, -76, -84                       # かかげる腕の向き（右が0度、上が-90度）
HIP_UP, HIP_FORE, HIP_PALM = 139, 36, 44             # 腰に当てる腕の向き


def chain(p, angles, stretch=(1, 1, 1)):
    p = np.array(p, float); q = [p[0]]
    for a, b, d, k in zip(p[:-1], p[1:], angles, stretch): q.append(q[-1] + np.linalg.norm(b - a) * k * np.array([np.cos(np.radians(d)), np.sin(np.radians(d))]))
    return p, np.array(q)


def near(v, a, b):
    d = b - a; t = np.clip(((v - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(v - (a + t[:, None] * d), axis=1), t


def arap(v, tri, pins, goal, weight, rounds=60):
    n = len(v); e = np.unique(np.sort(np.vstack([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]), axis=1), axis=0); i, j = np.hstack([e[:, 0], e[:, 1]]), np.hstack([e[:, 1], e[:, 0]])
    L = sp.csr_matrix((np.ones(len(i)), (i, j)), (n, n)); L = sp.diags(np.asarray(L.sum(1)).ravel()) - L; W = np.zeros(n); W[pins] = weight; G = np.zeros((n, 2)); G[pins] = goal; lu = splu((L + sp.diags(W + 1e-9)).tocsc())
    p = lu.solve(W[:, None] * G); rest = v[i] - v[j]
    for _ in range(rounds):
        cur = p[i] - p[j]; c = np.zeros((n, 2, 2)); np.add.at(c, i, rest[:, :, None] * cur[:, None, :]); ang = np.arctan2(c[:, 0, 1] - c[:, 1, 0], c[:, 0, 0] + c[:, 1, 1]); R = np.stack([np.stack([np.cos(ang), -np.sin(ang)], 1), np.stack([np.sin(ang), np.cos(ang)], 1)], 1)
        b = np.zeros((n, 2)); np.add.at(b, i, np.einsum('kab,kb->ka', (R[i] + R[j]) / 2, rest)); p = lu.solve(b + W[:, None] * G)
    return p


def pose(im, k):
    """im: 高さが900の倍数の透明つきの絵（numpy、RGBA）。返すのは、余白を足した同じ倍率の絵と、指先の位置"""
    s = im.shape[0] / 900; small = cv2.resize(im[..., 3], (round(im.shape[1] / s), 900), interpolation=cv2.INTER_AREA); mask = cv2.dilate((small > 20).astype('uint8'), np.ones((5, 5))); h, w = mask.shape
    gx, gy = np.arange(0, w + STEP, STEP), np.arange(0, h + STEP, STEP); X, Y = np.meshgrid(gx, gy); v = np.stack([X.ravel(), Y.ravel()], 1).astype(float); c = len(gx); a = (np.arange(len(gy) - 1)[:, None] * c + np.arange(c - 1)).ravel(); tri = np.vstack([np.stack([a, a + 1, a + c], 1), np.stack([a + 1, a + c + 1, a + c], 1)])
    own, pits = np.zeros(mask.shape, int), []                 # 0=胴 1=かかげる腕 2=腰の腕。わきより下は、すき間で腕と胴が分かれている。別々の所は、つながない
    for n, pts in ((1, RIGHT[k]), (2, LEFT[k])):
        for cutoff in (60, 120, 180, 225):
            solid = (small > cutoff).astype('uint8'); pit = next((y for y in range(PIT[k] - 12, PIT[k] + 14) if (lambda c: c[pts[1][1] - y, pts[1][0]] not in (0, c[pts[1][1] - y, 176]))(cv2.connectedComponents(solid[y:520], connectivity=4)[1])), None)
            if pit: break
        c = cv2.connectedComponents(solid[pit:520], connectivity=4)[1]; arm = (c == c[pts[1][1] - pit, pts[1][0]]).astype('uint8'); trunk = (c == c[pts[1][1] - pit, 176]).astype('uint8'); far = lambda m: cv2.distanceTransform(1 - m, cv2.DIST_L2, 5)
        half = np.zeros(arm.shape, bool); half[:, 177:] = n == 1; half[:, :176] = n == 2; own[pit:520][(far(arm) < far(trunk)) & half] = n; pits.append(pit)
    vl = own[np.clip(v[:, 1], 0, h - 1).astype(int), np.clip(v[:, 0], 0, w - 1).astype(int)]; top = np.where(v[:, 0] > 176, pits[0], pits[1]); low = (v[:, 1] >= top) & (v[:, 1] < 520); a, b, c3 = tri.T; tear = lambda m, n: low[m] & low[n] & (vl[m] != vl[n]); tri = tri[~(tear(a, b) | tear(b, c3) | tear(a, c3))]
    mid = v[tri].mean(1).astype(int); tri = tri[mask[np.clip(mid[:, 1], 0, h - 1), np.clip(mid[:, 0], 0, w - 1)] > 0]; used, tri = np.unique(tri, return_inverse=True); tri = tri.reshape(-1, 3); v, low, vl = v[used], low[used], vl[used]
    (r0, r1), (l0, l1) = chain(RIGHT[k], (UP, FORE, PALM)), chain(LEFT[k], (HIP_UP, HIP_FORE, HIP_PALM)); pins, goal = [], []
    for rest, to in ((r0, r1), (l0, l1)):
        side = v[:, 0] > 176 if rest is r0 else v[:, 0] < 176
        for n, (lo, hi, wide) in enumerate([(.5, .8, 14), (.24, 1, 20), (0, 1, 22)]):
            d, t = near(v, rest[n], rest[n + 1]); m = np.where(side & (d < wide) & (t > lo) & (t < hi) & (~low | (vl == (1 if rest is r0 else 2))))[0]; A, B = rest[n + 1] - rest[n], to[n + 1] - to[n]; th = np.arctan2(B[1], B[0]) - np.arctan2(A[1], A[0]); M = np.array([[np.cos(th), -np.sin(th)], [np.sin(th), np.cos(th)]]); pins.append(m); goal.append((v[m] - rest[n]) @ M.T + to[n])
    body = np.where((abs(v[:, 0] - 176) < 62) | (v[:, 1] > 690) | (v[:, 1] < RIGHT[k][0][1] - 45))[0]; pins.append(body); goal.append(v[body])
    hem = np.where((v[:, 1] > 590) & (v[:, 1] < 670) & (abs(v[:, 0] - 176) > 108))[0]; pins.append(hem); goal.append(v[hem] + np.where(v[hem, :1] < 176, [[-46, -26]], [[40, -20]])); pins, first = np.unique(np.hstack(pins), return_index=True); goal = np.vstack(goal)[first]
    p = arap(v, tri, pins, goal, 20.0) + [PAD, TOP]; mid = v[tri].mean(1); which = np.zeros(len(tri), int); reach = lambda pts: np.min([near(mid, pts[n], pts[n + 1])[0] for n in range(3)], axis=0)
    which[(mid[:, 1] > PIT[k] - 34) & (reach(r0) < 46) & (mid[:, 0] > 236) & (mid[:, 1] < 520)] = 1; which[(mid[:, 1] > PIT[k] - 34) & (reach(l0) < 46) & (mid[:, 0] < 117) & (mid[:, 1] < 520)] = 2
    q = mid.astype(int); at = own[np.clip(q[:, 1], 0, h - 1), np.clip(q[:, 0], 0, w - 1)]; deep = (mid[:, 1] > np.where(mid[:, 0] > 176, *pits)) & (mid[:, 1] < 519); which[deep] = at[deep]
    which[(which == 2) & (near(mid, l0[1], l0[2])[1] <= .02) & (near(mid, l0[2], l0[3])[1] <= .02)] = 4      # 上腕は、前腕の下
    which[(which == 2) & (near(mid, l0[2], l0[3])[1] > .06)] = 3                 # 腰の手は、上着のうしろへ回す
    W, H = round((w + PAD * 2) * s), round((h + TOP) * s); src = np.dstack([im[..., :3].astype(np.float32) * (im[..., 3:] / 255.), im[..., 3].astype(np.float32)]); out = np.zeros((H, W, 4), np.float32)
    for layer in (3, 0, 4, 2, 1):
        pick = which == layer; near_v = np.zeros(len(v), bool); near_v[tri[pick].ravel()] = True; pick = near_v[tri].any(1); mx = np.full((H, W), -9, np.float32); my = mx.copy()
        for t in tri[pick]:
            P, Q = p[t] * s, v[t] * s; x0, y0 = np.floor(P.min(0)).astype(int) - 1; x1, y1 = np.ceil(P.max(0)).astype(int) + 2; x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, W), min(y1, H)
            if x1 <= x0 or y1 <= y0: continue
            M = np.linalg.pinv(np.vstack([P.T, np.ones(3)])); gx, gy = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); b = np.einsum('ab,bij->aij', M, np.stack([gx, gy, np.ones_like(gx)]).astype(float)); ins = (b > -.02).all(0); u = np.einsum('aij,ab->bij', b, Q); mx[y0:y1, x0:x1][ins] = u[0][ins]; my[y0:y1, x0:x1][ins] = u[1][ins]
        hit = (mx > -5).astype('uint8'); hole = (cv2.morphologyEx(hit, cv2.MORPH_CLOSE, np.ones((5, 5))) > 0) & (hit == 0); name = cv2.distanceTransformWithLabels(1 - hit, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)[1]; look = np.zeros((name.max() + 1, 2), np.float32); look[name[hit > 0]] = np.stack([mx[hit > 0], my[hit > 0]], 1); mx[hole], my[hole] = look[name[hole]].T      # つぶれた網の目の、点の穴をうめる
        lay = cv2.remap(src, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=0); out = np.clip(lay, 0, 255) + out * (1 - np.clip(lay[..., 3:], 0, 255) / 255)
    al = out[..., 3:]; res = np.dstack([np.clip(out[..., :3] / np.maximum(al, 1) * 255, 0, 255), al]).astype('uint8')
    full = (res[..., 3] > 245).astype('uint8'); inner = cv2.erode(cv2.morphologyEx(full, cv2.MORPH_CLOSE, np.ones((9, 9))), np.ones((7, 7))); gap = cv2.dilate(((inner > 0) & (full == 0)).astype('uint8'), np.ones((3, 3))); res[..., :3] = cv2.inpaint(res[..., :3].copy(), gap, 4, cv2.INPAINT_TELEA); res[..., 3][gap > 0] = 255      # 内がわに残った小さな穴を、まわりの色でうめる
    return res, (r1[3] + [PAD, TOP])
