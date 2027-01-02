"""絵の素材（PNG）から、ゲーム用の小さな WebP を作る。
使い方: python3 tools/art.py <素材のフォルダ> [書き出し先。省くと art/]      必要なもの: pip install pillow numpy opencv-python-headless
素材: traveler_normal.png（完成した姿。1人1枚でよい）、equip_*.png、cover.png、props.png
旅人は、完成した姿の1枚から、白い姿・育つ途中・笑顔をすべて作る。*_white.png があれば、白い姿はそれを使う。
新しい旅人は TRAVELERS に1行足す。座標は元の絵（1024×1536）の画素。"""
import math, os, sys
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

# box: 切り出す枠  hair: 髪と上着の境の高さ  legs: 上着のすき間から見えるズボンを囲む形  red: ズボンとみなす赤みの強さ（None なら形だけで分ける）  hem, boots: 上着のすそと靴の上端
# head: 顔の丸い絵の枠  face: 顔の中心と半径  eyes: 左右の目の中心  mouth: 口の中心  neck: 首の形  skin: 手の見える四角  gold: 金の刺しゅうのある四角
TRAVELERS = {0: dict(name='traveler', box=(216, 20, 800, 1510), hair=268, legs=[(455, 530), (585, 530), (650, 900), (660, 1100), (680, 1536), (340, 1536), (365, 1100), (380, 900)], red=1.27, hem=1095, boots=1238,
                     head=(408, 22, 632, 246), face=(518, 166, 60, 62), eyes=[(487, 151), (545, 151)], mouth=(518, 196), neck=[(484, 225), (552, 225), (556, 268), (519, 326), (480, 268)], skin=[(215, 690, 320, 830), (715, 690, 800, 830)], gold=[(425, 290, 480, 345), (565, 290, 625, 345), (240, 900, 385, 1030), (630, 900, 785, 1030)])}
ITEMS = {'net': 'equip_net', 'scarf': 'equip_scarf', 'bag': 'equip_backpack'}
CUTS = {'k_h': (376, 762, 514, 940), 'k_y': (118, 758, 258, 938), 'k_t': (240, 684, 390, 876), 'k_n': (432, 898, 576, 1076), 'k_m': (50, 892, 190, 1078), 'i_book': (640, 625, 936, 950), 'i_lantern': (915, 600, 1030, 806)}   # props.png から切り抜く
H = 900
blur = lambda a, s: cv2.GaussianBlur(a.astype(float), (0, 0), s)
image = lambda a: Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
light = lambda c: c @ [.299, .587, .114]


def legs_mask(rgb, t):
    area = np.zeros(rgb.shape[:2], 'uint8'); cv2.fillPoly(area, [np.array(t['legs'])], 255)
    if t['red'] is None: return area.astype(float)
    c = blur(rgb, 4); m = ((c[..., 0] / (c[..., 1] + 1) > t['red']) * 255).astype('uint8'); m[t['hem']:] = 255
    return np.minimum(blur(cv2.medianBlur(m, 9), 1.5), area)


def whiten(rgb, alpha, t):
    """完成した姿から、髪も服も白い姿を作る。場所ごとの色をならし、線と影だけを残す"""
    L, b = light(rgb), blur(rgb, 2); ratio = b[..., 0] / (b[..., 1] + 1); y = np.arange(L.shape[0])[:, None] * np.ones(L.shape); on = alpha > 128; legs = legs_mask(rgb, t) > 128
    tones = np.array([[96, 74, 58], [172, 152, 132], [222, 209, 192], [249, 242, 231]], float)
    def tone(mask, sig, k, top=.9):
        m = mask.astype(float); base = blur(L * m, sig) / (blur(m, sig) + 1e-3); v = np.clip(top - (1 - np.clip(L / (base + 1), 0, 1.3)) * k, 0, 1); return np.dstack([np.interp(v, [0, .45, .75, 1], tones[:, i]) for i in range(3)])
    head = y < t['hair'] - 6; coat = tone(on & ~head & ~legs, 42, .62); trousers = tone(on & ~head & legs, 42, .62); hair = tone(on & head, 36, .45) * [.955, .96, .975]
    lm = blur(legs, 1)[..., None]; body = coat * (1 - lm) + trousers * lm
    area = np.zeros(L.shape); [area.__setitem__((slice(r[1], r[3]), slice(r[0], r[2])), 1) for r in t['gold']]
    g = blur((area > 0) & (L > blur(L, 12) + 24), 1)[..., None]; body = body * (1 - g) + np.array([196, 158, 92]) * (.55 + .45 * (L / 170))[..., None] * g
    area = np.zeros(L.shape, 'uint8'); [cv2.rectangle(area, r[:2], r[2:], 1, -1) for r in t['skin']]; cv2.fillPoly(area, [np.array(t['neck'])], 1); fx, fy, rx, ry = t['face']; cv2.ellipse(area, (fx, fy), (round(rx * 1.3), round(ry * 1.28)), 0, 0, 360, 1, -1)
    s = ((b[..., 0] > 140) & (ratio > 1.17) & (ratio < 2.4) & (area > 0)).astype('uint8'); s = cv2.morphologyEx(cv2.morphologyEx(s, cv2.MORPH_CLOSE, np.ones((9, 9))), cv2.MORPH_OPEN, np.ones((5, 5)))
    cs, _ = cv2.findContours(s, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); s = np.zeros_like(s); cv2.drawContours(s, [c for c in cs if cv2.contourArea(c) > 250], -1, 1, -1)
    brow = np.zeros_like(s); cv2.ellipse(brow, (fx, fy), (round(rx * .92), round(ry * .8)), 0, 0, 360, 1, -1); brow[:t['eyes'][0][1] - 24] = 0; s = np.maximum(s, brow)
    hm, sm = blur(head, 5)[..., None], blur(s, 1.3)[..., None]; out = (hair * hm + body * (1 - hm)) * (1 - sm) + (rgb * .93 + np.array([255, 241, 229]) * .07) * sm
    return Image.fromarray(np.dstack([np.clip(out, 0, 255), alpha]).astype('uint8'))


def smile(rgb, t):
    """目を閉じて口を開けた笑顔。目と口のまわりだけの重ね絵"""
    (fx, fy, rx, ry), (mx, my) = t['face'], t['mouth']; h, w = rgb.shape[:2]; m = np.zeros((h, w), 'uint8'); r = rx / 60
    for x, y in t['eyes']: cv2.ellipse(m, (x, y - 1), (round(21 * r), round(15 * r)), 0, 0, 360, 1, -1)
    cv2.ellipse(m, (mx, my + 3), (round(29 * r), round(10 * r)), 0, 0, 360, 1, -1); L = light(rgb); area = np.zeros((h, w), 'uint8'); cv2.ellipse(area, (fx, fy + 4), (rx, ry), 0, 0, 360, 1, -1)
    ok = ((m == 0) & (L > 150) & (area > 0)).astype(float); fill = np.dstack([blur(rgb[..., i] * ok, 11 * r) / (blur(ok, 11 * r) + 1e-3) for i in range(3)]) + blur(np.random.default_rng(1).normal(0, 9, (h, w)), .8)[..., None]
    x0, y0, s, k = fx - 120, fy - 146, 240, 4; part = image(fill).crop((x0, y0, x0 + s, y0 + s)).resize((s * k, s * k), Image.LANCZOS); d = ImageDraw.Draw(part); P = lambda x, y: ((x - x0) * k, (y - y0) * k)
    for side, (x, y) in zip((-1, 1), t['eyes']):
        for i, u in enumerate(np.linspace(-1, 1, 90)): px, py = P(x + u * 15.5 * r, y + 5 - 8.5 * r * (1 - abs(u) ** 2.2)); q = (1.6 + 4.6 * math.sin(math.pi * i / 89) ** .5) * r; d.ellipse((px - q, py - q, px + q, py + q), fill=(70, 46, 36))
    T = np.linspace(-1, 1, 40); up = [P(mx + u * 20 * r, my - .5 + 2.2 * (1 - u * u)) for u in T]; low = [P(mx + u * 20 * r, my - .5 + 14 * r * (1 - abs(u) ** 2.4) ** .8) for u in T[::-1]]
    d.polygon(up + low, fill=(160, 78, 66)); d.polygon([P(mx + u * 17.5 * r, my + .2 + 1.8 * (1 - u * u)) for u in T] + [P(mx + u * 17.5 * r, my + .2 + 5.2 * (1 - u * u)) for u in T[::-1]], fill=(250, 238, 226)); d.line(up, fill=(104, 58, 44), width=6, joint='curve'); d.line(low, fill=(140, 78, 62), width=4, joint='curve')
    full = Image.new('RGB', (w, h)); full.paste(part.filter(ImageFilter.GaussianBlur(1.8)).resize((s, s), Image.LANCZOS), (x0, y0))
    yy, xx = np.mgrid[:h, :w]; lock = (L < 95) & (yy < t['eyes'][0][1] - 5) & ((xx < t['eyes'][0][0] - 13) | (xx > t['eyes'][1][0] + 15)); cv2.ellipse(m, (mx, my + 6), (round(25 * r), round(13 * r)), 0, 0, 360, 1, -1)   # 目にかかる前髪は残す
    full.putalpha(image(blur(m, 2) * (1 - blur(lock, 1)) * 255)); return full


def cut(sheet, box):
    """1枚に並んだ絵から、1点を切り抜く"""
    im = np.asarray(sheet.convert('RGB').crop(box)).copy(); h, w = im.shape[:2]; mk = np.full((h, w), cv2.GC_BGD, 'uint8'); cv2.rectangle(mk, (5, 5), (w - 6, h - 6), int(cv2.GC_PR_FGD), -1)
    cv2.grabCut(im[..., ::-1].copy(), mk, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK); m = cv2.morphologyEx((mk & 1).astype('uint8'), cv2.MORPH_CLOSE, np.ones((5, 5)))
    c = max(cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea); m = np.zeros_like(m); cv2.drawContours(m, [c], -1, 255, -1); m = cv2.erode(m, np.ones((3, 3)))
    return Image.fromarray(np.dstack([im, blur(m, 1)]).astype('uint8'))


def square(im, side):
    im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()); s = max(im.size) + 8; sq = Image.new('RGBA', (s, s)); sq.paste(im, ((s - im.width) // 2, (s - im.height) // 2)); return sq.resize((side, side), Image.LANCZOS)


def scenes(cover):
    """表紙の、人のいない所だけをつないで、同じ道の四季と夜を作る"""
    c = np.asarray(cover.convert('RGB')).astype(float); far, near = c[270:806], c[1392:1536]; f = 46; w = np.linspace(0, 1, f)[:, None, None]; base = np.vstack([far[:-f], far[-f:] * (1 - w) + near[:f] * w, near[f:]])
    hsv = cv2.cvtColor(base.astype('uint8'), cv2.COLOR_RGB2HSV).astype(float); y = np.arange(base.shape[0])[:, None] * np.ones(base.shape[:2]); green = blur((hsv[..., 0] > 20) & (hsv[..., 0] < 90) & (hsv[..., 1] > 50) & (y > 300), 3); day = np.array([255, 250, 238])
    def season(hue, sat, mul, fog=0, tree=None):
        h = hsv.copy(); h[..., 0] = h[..., 0] + (hue - h[..., 0]) * green * .6 if hue else h[..., 0]; h[..., 1] *= 1 + (sat - 1) * green; r = cv2.cvtColor(np.clip(h, 0, [179, 255, 255]).astype('uint8'), cv2.COLOR_HSV2RGB) * np.array(mul); r = r * (1 - fog) + day * fog
        if not hue and fog > .3: k = (blur((hsv[..., 0] > 16) & (hsv[..., 0] < 90) & (hsv[..., 1] > 60) & (y < 340) & (light(base) < 225), 2.5) * .8)[..., None]; r = r * (1 - k) + (light(r)[..., None] * np.array([.98, 1, 1.05])) * k   # 冬は木の葉も色を落とす
        if tree is not None: L = light(base); k = (blur((hsv[..., 0] > 16) & (hsv[..., 0] < 45) & (hsv[..., 1] > 75) & (y < 420) & (L < 225), 2.5) * .85)[..., None]; r = r * (1 - k) + np.clip(np.array(tree) * (.45 + L / 230)[..., None], 0, 255) * k
        return image(r)
    night = base * [.25, .33, .52] + [8, 12, 30]; rng = np.random.default_rng(7); stars = np.zeros(base.shape[:2]); stars[rng.integers(0, 330, 90), rng.integers(0, 1024, 90)] = 1; night += (blur(stars, 1.3) * 1700)[..., None] * [1, .95, .8]
    return {'title': season(0, 1, (1.05, 1, .95), .1), '0': season(0, 1, (1.05, 1, .99), .16, (238, 160, 176)), '1': season(48, 1.12, (.98, 1.03, 1.02), .03), '2': season(14, 1.2, (1.1, .99, .88), .1), '3': season(0, .25, (.97, 1, 1.07), .34), 'end': image(night)}


def build(src, out):
    os.makedirs(out, exist_ok=True); read = lambda n: Image.open(os.path.join(src, n + '.png')); has = lambda n: os.path.exists(os.path.join(src, n + '.png'))
    def save(im, name, q=84): im.save(os.path.join(out, name + '.webp'), 'WEBP', quality=q, method=6)
    for k, t in TRAVELERS.items():
        full = read(t['name'] + '_normal').convert('RGBA'); a = np.asarray(full).astype(float); rgb, alpha = a[..., :3], a[..., 3]; white = read(t['name'] + '_white').convert('RGBA') if has(t['name'] + '_white') else whiten(rgb, alpha, t)
        y = np.arange(a.shape[0])[:, None] * np.ones(a.shape[:2]); mix = lambda m: Image.composite(full, white, image(m))
        steps = [white, mix(blur(y < t['hair'], 8) * 255), mix(255 - legs_mask(rgb, t)), mix(255 - blur(y > t['boots'], 2) * 255), full]; box = t['box']; wide = round((box[2] - box[0]) * H / (box[3] - box[1])); fit = lambda im: im.crop(box).resize((wide, H), Image.LANCZOS)
        for n, im in enumerate(steps): save(fit(im), f't{k}_{n}')
        for n in range(3): save(steps[n].crop(t['head']).resize((144, 144), Image.LANCZOS), f't{k}_f{n}')
        save(fit(smile(rgb, t)), f't{k}_smile', 90)
    for k, n in ITEMS.items(): save(square(read(n).convert('RGBA'), 176), 'i_' + k)
    for k, b in CUTS.items():
        im = cut(read('props'), b)
        if k == 'k_n': a = np.asarray(im).copy(); h = cv2.cvtColor(a[..., :3], cv2.COLOR_RGB2HSV); h[..., 0] = 11; h[..., 1] = np.clip(h[..., 1] * 1.9 + 30, 0, 255); h[..., 2] = np.clip(h[..., 2] * 1.35, 0, 255); a[..., :3] = cv2.cvtColor(h, cv2.COLOR_HSV2RGB); im = Image.fromarray(a)   # むらさきの石を、だいだい色に
        save(square(im, 176), k)
    for k, im in scenes(read('cover')).items(): save(im.resize((960, round(im.height * 960 / im.width)), Image.LANCZOS), 's_' + k, 80)
    print('合計 %dKB' % (sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out)) / 1024))


if __name__ == '__main__': build(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'art'))
