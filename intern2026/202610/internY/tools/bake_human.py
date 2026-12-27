#!/usr/bin/env python3
"""人体データの焼き込み（開発時に1回だけ実行。ゲームの実行には不要）
MakeHuman の CC0 素材（基本メッシュ・変形ターゲット・骨の重み）から、このゲームで使う分だけを
assets/human.bin と assets/human.json にまとめる。
  python3 tools/bake_human.py <makehuman/data のフォルダ>
※ 付属の歩行データ(.bvh)は AGPL3 表記のため使っていない。
"""
import json, sys, os
import numpy as np
D = sys.argv[1].rstrip('/') + '/'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')

V, VT, F, g = [], [], {}, None
for l in open(D + '3dobjs/base.obj'):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': VT.append([float(x) for x in p[1:3]])
    elif p[0] == 'g': g = p[1]
    elif p[0] == 'f': F.setdefault(g, []).append([tuple(int(y) - 1 for y in x.split('/')[:2]) for x in p[1:]])
V = np.array(V); VT = np.array(VT); N0 = len(V)

# ---- 骨：163本のうち、動きに必要なものだけ残し、残りは親へまとめる ----
sk = json.load(open(D + 'rigs/default.mhskel')); wt = json.load(open(D + 'rigs/default_weights.mhw'))['weights']
keep = ['root', 'spine05', 'spine03', 'spine01', 'neck01', 'neck03', 'head']
for s in 'LR':
    keep += [f'clavicle.{s}', f'upperarm01.{s}', f'lowerarm01.{s}', f'lowerarm02.{s}', f'wrist.{s}']
    keep += [f'finger{i}-{j}.{s}' for i in range(1, 6) for j in (1, 2, 3)]
    keep += [f'upperleg01.{s}', f'lowerleg01.{s}', f'foot.{s}', f'toe2-1.{s}']
def up(b):
    if b.startswith('toe'): return 'toe2-1.' + b[-1]
    while b not in keep: b = sk['bones'][b]['parent']
    return b
parent = [-1 if b == 'root' else keep.index(up(sk['bones'][b]['parent'])) for b in keep]
W = np.zeros((N0, len(keep)))
for b, l in wt.items():
    k = keep.index(up(b))
    for i, x in l: W[i, k] += x
joint = [sk['joints'][sk['bones'][b]['head']] for b in keep]
ends = {b: sk['joints'][sk['bones'][b]['tail']] for b in ['head', 'wrist.L', 'wrist.R', 'toe2-1.L', 'toe2-1.R'] + [f'finger{i}-3.{s}' for i in range(1, 6) for s in 'LR']}
extra = joint + list(ends.values())

# ---- 頂点の選び直し ----
groups = {'body': 'body', 'tongue': 'helper-tongue', 'teethL': 'helper-lower-teeth', 'teethU': 'helper-upper-teeth', 'eyeL': 'helper-l-eye', 'eyeR': 'helper-r-eye', 'tights': 'helper-tights', 'skirt': 'helper-skirt'}
F['lash'] = sum((F[f'helper-{s}-eyelashes-{i}'] for s in 'lr' for i in (1, 2)), []); groups['lash'] = 'lash'
# 服の下になる胴と脚は、データとして持たない（頭・首まわり・腕だけを残し、胴と脚は服の形から作る）
def bare(q):
    c = np.mean([V[a] for a, _ in q], 0); return c[1] > 5.05 or (abs(c[0]) > 1.75 and c[1] > 0)
F['body'] = [q for q in F['body'] if bare(q)]
used = sorted({a for g in groups.values() for q in F[g] for a, _ in q}); rm = {a: i for i, a in enumerate(used)}
def pick(d): return np.vstack([d[used], [d[j].mean(0) for j in extra]])
P = pick(V); NV = len(used)
print('verts', NV, 'joints', len(joint), 'all', len(P))

chunks, head, off = [], {'nv': NV, 'nj': len(joint), 'bones': keep, 'parent': parent, 'ends': list(ends), 'arrays': {}, 'targets': {}}, 0
def put(a):
    global off
    b = a.tobytes(); b += b'\0' * (-len(b) % 4); o = off; chunks.append(b); off += len(b); return o
def arr(n, a, t): a = np.asarray(a, t); head['arrays'][n] = [put(a), a.size, t]
S = 3000.
arr('pos', np.round(P * S), 'i2' if np.abs(P * S).max() < 32767 else 'i4'); head['scale'] = S
w = W[used]; o = np.argsort(-w, 1)[:, :4]; wv = np.take_along_axis(w, o, 1); wv /= np.maximum(wv.sum(1, keepdims=True), 1e-9)
arr('si', o, 'u1'); arr('sw', np.round(wv * 255), 'u1')
# 面：四角形のまま。uv は頂点と別番号
arr('uv', np.round(VT * 65535), 'u2')
for n, g in groups.items():
    arr('f_' + n, [[rm[a] for a, _ in q] for q in F[g]], 'u2'); arr('t_' + n, [[b for _, b in q] for q in F[g]], 'u2')

# ---- 変形ターゲット ----
def load(n):
    d = np.zeros((N0, 3))
    for l in open(D + 'targets/' + n + '.target'):
        if l[0] == '#' or not l.strip(): continue
        p = l.split(); d[int(p[0])] = [float(x) for x in p[1:4]]
    return pick(d)
def add(n, d):
    m = np.abs(d).max(); q = np.round(d / max(m, 1e-9) * 32767).astype('i2'); nz = np.nonzero(np.abs(d).max(1) > 1e-4)[0]
    if len(nz) > len(d) * .7: head['targets'][n] = [m / 32767, 0, len(d), put(q)]
    else: head['targets'][n] = [m / 32767, 1, len(nz), put(nz.astype('u2')), put(q[nz])]
M = 'macrodetails/'
for s in ('male', 'female'):
    for a in ('young', 'old'):
        add(f'asian-{s}-{a}', load(M + f'asian-{s}-{a}'))
        for mu, we in (('average', 'average'), ('average', 'min'), ('average', 'max'), ('max', 'average'), ('min', 'average')):
            if a == 'old' and (mu, we) not in (('average', 'average'), ('average', 'min')): continue
            add(f'{s}-{a}-{mu}m-{we}w', load(M + f'universal-{s}-{a}-{mu}muscle-{we}weight'))
    for h in ('min', 'max'): add(f'{s}-{h}height', load(M + f'height/{s}-young-averagemuscle-averageweight-{h}height'))
    add(f'{s}-ideal', load(M + f'proportions/{s}-young-averagemuscle-averageweight-idealproportions'))
# 左右のあるものは両側をまとめて1つに
both = lambda a: load('eyes/l-' + a) + load('eyes/r-' + a)
for n in ['eye-scale-decr', 'eye-scale-incr', 'eye-eyefold-convex', 'eye-eyefold-concave', 'eye-eyefold-down', 'eye-eyefold-up', 'eye-eyefold-angle-down', 'eye-epicanthus-in', 'eye-epicanthus-out', 'eye-height1-decr', 'eye-height2-decr', 'eye-height2-incr', 'eye-height3-decr', 'eye-height3-incr', 'eye-height1-incr', 'eye-corner1-up', 'eye-corner1-down', 'eye-corner2-up', 'eye-corner2-down', 'eye-bag-incr', 'eye-bag-decr', 'eye-bag-out', 'eye-bag-in', 'eye-push1-in', 'eye-push1-out', 'eye-push2-in', 'eye-push2-out', 'eye-trans-in', 'eye-trans-out', 'eye-trans-up', 'eye-trans-down']: add(n, both(n))
for n in ['cheek-bones-incr', 'cheek-bones-decr', 'cheek-volume-incr', 'cheek-volume-decr', 'cheek-inner-incr', 'cheek-inner-decr', 'cheek-trans-up', 'cheek-trans-down']: add(n, load('cheek/l-' + n) + load('cheek/r-' + n))
for n in ['ear-scale-decr', 'ear-wing-decr', 'ear-wing-incr', 'ear-lobe-incr', 'ear-lobe-decr']: add(n, load('ears/l-' + n) + load('ears/r-' + n))
for d, L in {
    'head': 'oval round square triangular invertedtriangular diamond rectangular fat-incr fat-decr age-incr age-decr scale-horiz-decr scale-horiz-incr scale-vert-incr scale-vert-decr scale-depth-incr scale-depth-decr angle-in angle-out back-scale-depth-incr back-scale-depth-decr',
    'nose': 'width1-decr width1-incr width2-decr width2-incr width3-decr width3-incr hump-incr hump-decr point-up point-down point-width-decr point-width-incr volume-decr volume-incr scale-depth-incr scale-depth-decr scale-vert-decr scale-vert-incr scale-horiz-decr scale-horiz-incr greek-incr greek-decr nostrils-width-decr nostrils-width-incr nostrils-angle-up nostrils-angle-down flaring-decr curve-convex curve-concave compression-compress compression-uncompress trans-up trans-down trans-forward trans-backward base-up base-down',
    'mouth': 'scale-horiz-decr scale-horiz-incr scale-vert-decr scale-vert-incr scale-depth-decr scale-depth-incr upperlip-volume-incr upperlip-volume-decr lowerlip-volume-incr lowerlip-volume-decr upperlip-height-incr upperlip-height-decr lowerlip-height-incr lowerlip-height-decr cupidsbow-incr cupidsbow-decr angles-up angles-down trans-up trans-down trans-forward trans-backward philtrum-volume-incr philtrum-volume-decr laugh-lines-in laugh-lines-out',
    'chin': 'height-incr height-decr width-incr width-decr prominent-incr prominent-decr bones-incr bones-decr triangle jaw-drop-incr jaw-drop-decr prognathism-incr prognathism-decr',
    'forehead': 'scale-vert-incr scale-vert-decr trans-forward trans-backward nubian-decr nubian-incr temple-incr temple-decr',
    'eyebrows': 'trans-up trans-down trans-forward trans-backward angle-up angle-down',
    'neck': 'scale-horiz-incr scale-horiz-decr scale-depth-incr scale-depth-decr scale-vert-incr scale-vert-decr double-incr',
    'torso': 'scale-horiz-incr scale-horiz-decr vshape-incr vshape-decr scale-depth-incr scale-depth-decr', 'hip': 'scale-horiz-incr scale-horiz-decr', 'stomach': 'tone-decr tone-incr'}.items():
    for n in L.split(): add(f'{d}-{n}', load(f'{d}/{d}-{n}'))
for n in ['asym-eye-1', 'asym-eye-4', 'asym-eye-8', 'asym-mouth-1', 'asym-mouth-2', 'asym-jaw-1', 'asym-jaw-3', 'asym-nose-1', 'asym-cheek-1', 'asym-brown-1', 'asym-brown-2']: add(n, load(f'asym/{n}-l'))
# 表情
E = 'expression/units/asian/'
head['expr'] = []
for n in 'mouth-open eye-left-closure eye-right-closure eye-left-opened-up eye-right-opened-up eye-left-slit eye-right-slit eyebrows-left-down eyebrows-right-down eyebrows-left-up eyebrows-right-up eyebrows-left-inner-up eyebrows-right-inner-up mouth-corner-puller mouth-depression mouth-depression-retraction mouth-retraction mouth-upward-retraction mouth-parling mouth-part-later mouth-compression mouth-pursing mouth-protusion mouth-elevation mouth-eversion nose-left-elevation nose-right-elevation nose-compression neck-platysma'.split():
    add('x-' + n, load(E + n)); head['expr'].append(n)
tv = [rm[a] for q in F['helper-tights'] for a, _ in q]; head['foot'] = [min(tv), max(tv) + 1]
open(OUT + '/human.bin', 'wb').write(b''.join(chunks)); json.dump(head, open(OUT + '/human.json', 'w'), separators=(',', ':'))
print('bin', off, 'targets', len(head['targets']))
