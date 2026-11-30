# ============================================================
#  ホーム画面のアイコンを描く（Pillow + numpy）
#  中世の紋章：金縁の盾（紺と真紅、金の百合の紋）、背後に交差した長剣と魔導銃、上に王冠、空色から金色への光
#  使い方：python3 tools/make_icons.py  → icons/ に 180・192・512 と maskable 用の 512 を書き出す
# ============================================================
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

S = 2048  # 大きく描いてから縮める（なめらかにするため）
OUT = os.path.join(os.path.dirname(__file__), '..', 'icons')


def radial(size, center, stops):
    """中心からの距離で色を変える。stops = [(0〜1, (r,g,b)), ...]"""
    w, h = size
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.sqrt((x - center[0]) ** 2 + (y - center[1]) ** 2) / (max(w, h) * 0.75)
    d = np.clip(d, 0, 1)
    img = np.zeros((h, w, 3), np.float32)
    for c in range(3):
        img[..., c] = np.interp(d, [s[0] for s in stops], [s[1][c] for s in stops])
    return Image.fromarray(img.astype(np.uint8), 'RGB')


def linear(size, a, b, ca, cb):
    """点 a から点 b へ色を変える"""
    w, h = size
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    vx, vy = b[0] - a[0], b[1] - a[1]
    t = ((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy)
    t = np.clip(t, 0, 1)[..., None]
    img = np.array(ca, np.float32) * (1 - t) + np.array(cb, np.float32) * t
    return Image.fromarray(img.astype(np.uint8), 'RGB')


def mask_poly(pts):
    m = Image.new('L', (S, S), 0)
    ImageDraw.Draw(m).polygon(pts, fill=255)
    return m


def paste_fill(base, fill, mask):
    base.paste(fill, (0, 0), mask)


def shield_pts(cx, top, w, h, n=120):
    """凧形の盾（上は少し丸く、下は尖る）の外形"""
    pts = []
    # 上辺（ゆるい弧）
    for i in range(n + 1):
        t = i / n
        x = cx - w / 2 + w * t
        y = top + math.sin(t * math.pi) * -h * 0.03
        pts.append((x, y))
    # 右の辺から先端へ
    for i in range(1, n + 1):
        t = i / n
        x = cx + w / 2 * math.cos(t * math.pi / 2) ** 0.9
        y = top + h * (0.42 * t + 0.58 * (1 - math.cos(t * math.pi / 2)))
        pts.append((x, y))
    # 左の辺（右を折り返す）
    right = pts[n + 1:]
    for (x, y) in reversed(right[:-1]):
        pts.append((cx - (x - cx), y))
    return pts


def scale_pts(pts, cx, cy, k):
    return [(cx + (x - cx) * k, cy + (y - cy) * k) for (x, y) in pts]


def bez(p0, p1, p2, p3, n=24):
    out = []
    for i in range(n + 1):
        t = i / n; u = 1 - t
        out.append((u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0],
                    u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1]))
    return out


def fleur(cx, cy, s):
    """百合の紋（フルール・ド・リス）。座標は s を単位にした値"""
    def T(pts, mirror=False): return [(cx + (-x if mirror else x) * s, cy + y * s) for (x, y) in pts]
    shapes = []
    # 中央の花びら（細長いしずく形）
    left = bez((0, 0.06), (-0.24, -0.12), (-0.2, -0.5), (0, -0.8))
    shapes.append(T(left + [(-x, y) for (x, y) in reversed(left)]))
    # 左右の花びら（外へ広がり、先が下へ巻く）
    side = bez((0.05, 0.05), (0.1, -0.32), (0.48, -0.52), (0.58, -0.16)) + bez((0.58, -0.16), (0.62, 0.02), (0.47, 0.06), (0.43, -0.05)) + bez((0.43, -0.05), (0.36, -0.22), (0.18, -0.12), (0.12, 0.06))
    shapes.append(T(side)); shapes.append(T(side, True))
    # 帯
    shapes.append(T([(-0.33, 0.04), (0.33, 0.04), (0.36, 0.1), (0.33, 0.17), (-0.33, 0.17), (-0.36, 0.1)]))
    # 下の部分
    shapes.append(T([(-0.08, 0.17), (0.08, 0.17), (0, 0.46)]))
    low = bez((0.05, 0.17), (0.15, 0.3), (0.3, 0.3), (0.34, 0.44)) + bez((0.34, 0.44), (0.2, 0.42), (0.1, 0.32), (0.02, 0.22))
    shapes.append(T(low)); shapes.append(T(low, True))
    return shapes


def rotated_rect(cx, cy, length, width, ang, offset=0):
    """中心(cx,cy)を通り、角度 ang の長方形（offset は長さ方向のずれ）"""
    dx, dy = math.cos(ang), math.sin(ang)
    nx, ny = -dy, dx
    a = offset - length / 2
    b = offset + length / 2
    return [(cx + dx * a + nx * width / 2, cy + dy * a + ny * width / 2), (cx + dx * b + nx * width / 2, cy + dy * b + ny * width / 2),
            (cx + dx * b - nx * width / 2, cy + dy * b - ny * width / 2), (cx + dx * a - nx * width / 2, cy + dy * a - ny * width / 2)]


GOLD_A, GOLD_B = (255, 232, 150), (176, 118, 30)


def gold_fill(pts):
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    return linear((S, S), (min(xs), min(ys)), (max(xs), max(ys)), GOLD_A, GOLD_B)


def draw_icon(pad=0.0):
    """pad：周りの余白（maskable 用）"""
    img = radial((S, S), (S * 0.5, S * 0.42), [(0, (255, 246, 210)), (0.28, (255, 214, 120)), (0.55, (98, 160, 230)), (1, (22, 52, 120))])
    # 放射状の光の筋
    rays = Image.new('L', (S, S), 0); rd = ImageDraw.Draw(rays)
    cx, cy = S * 0.5, S * 0.45
    for i in range(24):
        a0 = i / 24 * math.pi * 2; a1 = a0 + math.pi / 48
        rd.polygon([(cx, cy), (cx + math.cos(a0) * S, cy + math.sin(a0) * S), (cx + math.cos(a1) * S, cy + math.sin(a1) * S)], fill=46)
    rays = rays.filter(ImageFilter.GaussianBlur(S * 0.01))
    img.paste((255, 250, 225), (0, 0), rays)

    k = 1 - pad  # 中身の縮め具合
    def P(pts): return scale_pts(pts, S / 2, S / 2, k)

    # ---- 交差した長剣と魔導銃（盾の後ろ） ----
    layer = Image.new('RGBA', (S, S), (0, 0, 0, 0)); ld = ImageDraw.Draw(layer)
    # 長剣（左下→右上）
    ang = -math.pi / 4
    ccx, ccy = S * 0.5, S * 0.52
    blade = P(rotated_rect(ccx, ccy, S * 0.95, S * 0.075, ang, offset=S * 0.06))
    tip_dir = (math.cos(ang), math.sin(ang))
    ld.polygon(blade, fill=(214, 224, 238, 255))
    edge = P(rotated_rect(ccx, ccy, S * 0.95, S * 0.018, ang, offset=S * 0.06))
    ld.polygon(edge, fill=(250, 252, 255, 255))
    tip = P([(ccx + tip_dir[0] * S * 0.535 - tip_dir[1] * S * 0.0375, ccy + tip_dir[1] * S * 0.535 + tip_dir[0] * S * 0.0375),
             (ccx + tip_dir[0] * S * 0.62, ccy + tip_dir[1] * S * 0.62),
             (ccx + tip_dir[0] * S * 0.535 + tip_dir[1] * S * 0.0375, ccy + tip_dir[1] * S * 0.535 - tip_dir[0] * S * 0.0375)])
    ld.polygon(tip, fill=(230, 236, 246, 255))
    gx, gy = ccx - tip_dir[0] * S * 0.4, ccy - tip_dir[1] * S * 0.4
    ld.polygon(P(rotated_rect(gx, gy, S * 0.3, S * 0.05, ang + math.pi / 2)), fill=(232, 186, 80, 255))
    ld.polygon(P(rotated_rect(gx, gy, S * 0.3, S * 0.018, ang + math.pi / 2, offset=0)), fill=(255, 236, 160, 255))
    ld.polygon(P(rotated_rect(gx - tip_dir[0] * S * 0.08, gy - tip_dir[1] * S * 0.08, S * 0.13, S * 0.05, ang)), fill=(110, 60, 30, 255))
    px, py = gx - tip_dir[0] * S * 0.16, gy - tip_dir[1] * S * 0.16
    ld.ellipse(P([(px - S * 0.04, py - S * 0.04), (px + S * 0.04, py + S * 0.04)])[0] + P([(px + S * 0.04, py + S * 0.04)])[0], fill=GOLD_A + (255,))
    # 魔導銃（右下→左上）
    ang2 = -3 * math.pi / 4
    d2 = (math.cos(ang2), math.sin(ang2))
    ld.polygon(P(rotated_rect(ccx, ccy, S * 0.9, S * 0.07, ang2, offset=S * 0.04)), fill=(54, 58, 72, 255))
    ld.polygon(P(rotated_rect(ccx, ccy, S * 0.8, S * 0.022, ang2, offset=S * 0.06)), fill=(120, 230, 255, 255))
    for t in (0.0, 0.14, 0.28):
        bx, by = ccx + d2[0] * S * t, ccy + d2[1] * S * t
        ld.polygon(P(rotated_rect(bx, by, S * 0.04, S * 0.1, ang2)), fill=(226, 176, 80, 255))
    sx, sy = ccx - d2[0] * S * 0.4, ccy - d2[1] * S * 0.4
    ld.polygon(P(rotated_rect(sx, sy, S * 0.2, S * 0.11, ang2)), fill=(126, 74, 40, 255))
    # ルーンの光
    glow = layer.split()[3].point(lambda v: 0)
    gl = Image.new('L', (S, S), 0); ImageDraw.Draw(gl).polygon(P(rotated_rect(ccx, ccy, S * 0.8, S * 0.04, ang2, offset=S * 0.06)), fill=255)
    gl = gl.filter(ImageFilter.GaussianBlur(S * 0.025))
    img.paste((120, 230, 255), (0, 0), gl)
    # 影
    sh = layer.split()[3].filter(ImageFilter.GaussianBlur(S * 0.012))
    img.paste((10, 20, 50), (int(S * 0.01), int(S * 0.016)), sh.point(lambda v: v * 0.5))
    img.paste(layer, (0, 0), layer)

    # ---- 盾 ----
    top, sw, shh = S * 0.29, S * 0.5, S * 0.58
    outer = P(shield_pts(S / 2, top, sw, shh))
    # 落ちる影
    m = mask_poly(outer).filter(ImageFilter.GaussianBlur(S * 0.02))
    img.paste((8, 16, 40), (int(S * 0.012), int(S * 0.025)), m.point(lambda v: v * 0.6))
    # 金の縁
    paste_fill(img, gold_fill(outer), mask_poly(outer))
    inner = scale_pts(outer, S / 2, top * (1 - pad) + pad * S / 2 + shh * k * 0.42, 0.9)
    # 内側の地（左：紺、右：真紅）
    mi = mask_poly(inner)
    left = Image.new('L', (S, S), 0); ImageDraw.Draw(left).rectangle([0, 0, S / 2, S], fill=255)
    from PIL import ImageChops
    blue = linear((S, S), (S * 0.3, S * 0.3), (S * 0.5, S * 0.9), (48, 96, 200), (16, 40, 110))
    red = linear((S, S), (S * 0.7, S * 0.3), (S * 0.5, S * 0.9), (220, 40, 52), (110, 10, 24))
    paste_fill(img, blue, ImageChops.multiply(mi, left))
    paste_fill(img, red, ImageChops.multiply(mi, ImageChops.invert(left)))
    # 縁沿いの内側の影（地の縁を暗く）
    edge_m = ImageChops.subtract(mi, mask_poly(scale_pts(inner, S / 2, S * 0.56, 0.93)).filter(ImageFilter.GaussianBlur(S * 0.01)))
    img.paste((0, 0, 0), (0, 0), edge_m.point(lambda v: v * 0.45))
    ImageDraw.Draw(img).line(inner + [inner[0]], fill=(120, 76, 20), width=int(S * 0.006 * k))
    # 中央の金の線
    ImageDraw.Draw(img).line([(S / 2, min(p[1] for p in inner)), (S / 2, max(p[1] for p in inner))], fill=GOLD_B, width=int(S * 0.008 * k))
    # 百合の紋
    fl = Image.new('L', (S, S), 0); fd = ImageDraw.Draw(fl)
    for shp in fleur(S / 2, S * 0.53, S * 0.27):
        fd.polygon(P(shp), fill=255)
    fs = fl.filter(ImageFilter.GaussianBlur(S * 0.006))
    img.paste((20, 10, 10), (int(S * 0.006), int(S * 0.01)), fs.point(lambda v: v * 0.6))
    paste_fill(img, linear((S, S), (S * 0.4, S * 0.4), (S * 0.6, S * 0.75), (255, 240, 170), (200, 140, 40)), fl)
    # 盾のつや（左上から）
    gloss = Image.new('L', (S, S), 0)
    gm = ImageDraw.Draw(gloss)
    gm.ellipse(P([(S * 0.1, S * 0.05), (S * 0.75, S * 0.62)])[0] + P([(S * 0.75, S * 0.62)])[0], fill=70)
    gloss = ImageChops.multiply(gloss.filter(ImageFilter.GaussianBlur(S * 0.03)), mask_poly(outer))
    img.paste((255, 255, 255), (0, 0), gloss)

    # ---- 王冠 ----
    cw, ch, cy0 = S * 0.34, S * 0.13, S * 0.165
    base = P([(S / 2 - cw / 2, cy0 + ch), (S / 2 + cw / 2, cy0 + ch), (S / 2 + cw / 2, cy0 + ch * 0.62), (S / 2 - cw / 2, cy0 + ch * 0.62)])
    crown = [(S / 2 - cw / 2, cy0 + ch * 0.62)]
    for i in range(5):
        x0 = S / 2 - cw / 2 + cw * i / 4
        crown.append((x0, cy0 + (0.0 if i % 2 == 0 else 0.18) * ch))
        if i < 4: crown.append((x0 + cw / 8, cy0 + ch * 0.5))
    crown.append((S / 2 + cw / 2, cy0 + ch * 0.62))
    crown = P(crown)
    cm = mask_poly(crown); bm = mask_poly(base)
    both = ImageChops.lighter(cm, bm)
    img.paste((20, 20, 50), (int(S * 0.008), int(S * 0.014)), both.filter(ImageFilter.GaussianBlur(S * 0.01)).point(lambda v: v * 0.5))
    paste_fill(img, gold_fill(crown), both)
    cd = ImageDraw.Draw(img)
    for i in range(5):
        x0 = S / 2 - cw / 2 + cw * i / 4
        yy = cy0 + (0.0 if i % 2 == 0 else 0.18) * ch
        (x, y), = P([(x0, yy)])
        r = S * 0.022 * k
        cd.ellipse([x - r, y - r, x + r, y + r], fill=(255, 244, 200))
    for i, col in enumerate([(40, 90, 220), (220, 30, 50), (40, 90, 220)]):
        (x, y), = P([(S / 2 - cw * 0.28 + cw * 0.28 * i, cy0 + ch * 0.81)])
        r = S * 0.022 * k
        cd.ellipse([x - r, y - r * 0.8, x + r, y + r * 0.8], fill=col)

    # 周りを少し暗く（引き締める）
    vig = radial((S, S), (S / 2, S / 2), [(0, (255, 255, 255)), (0.7, (255, 255, 255)), (1, (150, 160, 190))])
    img = ImageChops.multiply(img, vig)
    return img


def save_all():
    os.makedirs(OUT, exist_ok=True)
    big = draw_icon(0.0)
    for n in (180, 192, 512):
        big.resize((n, n), Image.LANCZOS).save(os.path.join(OUT, f'icon-{n}.png'), optimize=True)
    draw_icon(0.14).resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, 'icon-maskable-512.png'), optimize=True)


if __name__ == '__main__':
    save_all()
