"""絵の素材（PNG）から、ゲーム用の小さな WebP を作る。
使い方: python3 tools/art.py <素材のフォルダ> [書き出し先。省くと art/]      必要なもの: pip install pillow numpy opencv-python-headless
素材: 01_travelers 02_gear 03_gear_and_chest 04_keeper 05_work_memories 06_quest_backgrounds 07_journey_backgrounds travelers_smiles life_tree tree_flowers と、traveler_normal traveler_white equip_* cover props
旅人は、完成した姿の1枚から、白い姿・育つ途中・笑顔をすべて作る。*_white.png があれば、白い姿はそれを使う。
新しい旅人は TRAVELERS に1行足す。座標は、もとの絵の画素。"""
import math, os, sys
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

# 旅人は、どの人も同じ大きさ・同じ足の位置（1024×1536、靴の底が y=1498、体の中心が x=512）にそろえてから加工する。
# hair: 髪と上着の境の高さ  waist: ズボンの見え始め  eyes, mouth: 目と口の中心  neck: 首の下端
TRAVELERS = [
    dict(src='traveler_normal', eyes=[(487, 151), (545, 151)], mouth=(518, 196), hair=268, waist=532, neck=326, white='traveler_white'),
    dict(src='01_travelers', cell=(0, 323), cx=168, eyes=[(154, 142), (188, 142)], mouth=(170, 173), hair=206, waist=440, neck=262),
    dict(src='01_travelers', cell=(323, 621), cx=468, eyes=[(453, 151), (485, 151)], mouth=(470, 181), hair=206, waist=424, neck=260),
    dict(src='01_travelers', cell=(621, 918), cx=768, eyes=[(749, 172), (787, 172)], mouth=(768, 201), hair=232, waist=398, neck=288),
    dict(src='01_travelers', cell=(918, 1225), cx=1073, eyes=[(1052, 161), (1089, 161)], mouth=(1073, 191), hair=212, waist=438, neck=272),
    dict(src='01_travelers', cell=(1225, 1536), cx=1380, eyes=[(1363, 176), (1398, 176)], mouth=(1380.5, 205), hair=238, waist=396, neck=288),
]
SCALE, BOX, HEM, BOOTS = 1.66, (216, 20, 800, 1510), 1128, 1246
GEAR = {'02_gear': ['hammer', 'brush', 'flag', 'ladle', 'ball', 'map', 'dice', 'gem', 'hat', 'goggles', 'flower', 'phones'],
        '03_gear_and_chest': ['medal', 'camera', 'kite', 'guitar', 'boots', 'cat', 'dog', 'bird', '#chest0', '#chest1', '#machine0', '#machine1']}      # 4列×3段の順。# は、同じ枠のまま切り出す
ITEMS = {'net': 'equip_net', 'scarf': 'equip_scarf', 'bag': 'equip_backpack'}
CUTS = {'k_h': (376, 762, 514, 940), 'k_y': (118, 758, 258, 938), 'k_t': (240, 684, 390, 876), 'k_n': (432, 898, 576, 1076), 'k_m': (50, 892, 190, 1078), 'i_book': (640, 625, 936, 950), 'i_lantern': (915, 600, 1030, 806)}   # props.png から切り抜く
PANELS = {'07_journey_backgrounds': ['s_title', 's_0', 's_1', 's_2', 's_3', 's_tower'], '06_quest_backgrounds': ['s_bridge', 's_ruins', 's_fork', 's_hall', 's_vault', 's_end'], '05_work_memories': ['w_m', 'w_y', 'w_n', 'w_t', 'w_h', 'w_all']}   # 3列×2段の順
KEEPER = [[(0, 0), (340, 0), (340, 350), (350, 400), (380, 450), (400, 500), (445, 550), (445, 750), (420, 800), (385, 900), (385, 1024), (0, 1024)], [(340, 0), (340, 350), (350, 400), (380, 450), (400, 500), (445, 550), (445, 750), (420, 800), (385, 900), (385, 1024), (679, 1024), (679, 0)], [(679, 0), (994, 0), (994, 1024), (679, 1024)], [(994, 0), (1268, 0), (1268, 1024), (994, 1024)], [(1268, 0), (1536, 0), (1536, 1024), (1268, 1024)]]
H = 900
def blur(a, s):
    a = a.astype(np.float32)
    if s < 9: return cv2.GaussianBlur(a, (0, 0), s)
    return cv2.resize(cv2.GaussianBlur(cv2.resize(a, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA), (0, 0), s / 4), (a.shape[1], a.shape[0]), interpolation=cv2.INTER_LINEAR)



image = lambda a: Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
light = lambda c: c @ [.299, .587, .114]


lab = lambda rgb: cv2.cvtColor(np.clip(blur(rgb, 3), 0, 255).astype('uint8'), cv2.COLOR_RGB2LAB).astype(float) * [.55, 1, 1]


def closer(rgb, yes, no):
    """yes の場所の色に、no の場所の色より近いか。見本の点ごとに比べる"""
    c = lab(rgb); d = lambda pts: np.min([np.linalg.norm(c - c[int(y), int(x)], axis=2) for x, y in pts], axis=0); return d(yes) < d(no)


def line_up(src, t):
    """大きさと足の位置をそろえ、座標もそれに合わせる"""
    im = src.convert('RGBA')
    if 'cell' not in t: return im, dict(t)
    f = lambda x, y: ((x - t['cx']) * SCALE + 512, (y - 964) * SCALE + 1498); im = im.crop((t['cell'][0], 0, t['cell'][1], 1024)); im = im.resize((round(im.width * SCALE), round(im.height * SCALE)), Image.LANCZOS); out = Image.new('RGBA', (1024, 1536)); x, y = f(t['cell'][0], 0)
    out.paste(im, (round(x), round(y))); g = lambda v: round(f(0, v)[1]); return out, {**t, 'eyes': [f(*e) for e in t['eyes']], 'mouth': f(*t['mouth']), 'hair': g(t['hair']), 'waist': g(t['waist']), 'neck': g(t['neck'])}


def legs_mask(rgb, t):
    w = t['waist']; area = np.zeros(rgb.shape[:2], 'uint8'); cv2.fillPoly(area, [np.array([(452, w - 2), (512, w + 6), (580, w - 2), (652, 900), (664, 1100), (690, 1536), (330, 1536), (362, 1100), (376, 900)])], 255)
    m = closer(rgb, [(455, 820), (570, 820), (430, 1180), (590, 1180), (512, w + 50), (440, 1000), (590, 1000)], [(365, 840), (665, 840), (360, 990), (670, 990), (514, 1040), (512, 1085), (400, 640), (632, 640)])
    m = cv2.medianBlur((m & (area > 0)).astype('uint8') * 255, 9); m[HEM:] = 255; m = cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))
    _, ids, st, _ = cv2.connectedComponentsWithStats(m); m = np.isin(ids, [i for i in range(1, len(st)) if st[i, 4] > 9000]).astype('uint8') * 255      # 上着にとんだ点を消す
    return np.minimum(blur(m, 1.5), area)


def whiten(rgb, alpha, t):
    """完成した姿から、髪も服も白い姿を作る。場所ごとの色をならし、線と影だけを残す"""
    L = light(rgb); y = np.arange(L.shape[0])[:, None] * np.ones(L.shape); on = alpha > 128; legs = legs_mask(rgb, t) > 128; (ax, ay), (bx, _) = t['eyes']; cx = (ax + bx) / 2; mx, my = t['mouth']
    tones = np.array([[96, 74, 58], [172, 152, 132], [222, 209, 192], [249, 242, 231]], float)
    def tone(mask, sig, k, top=.9):
        m = mask.astype(float); base = blur(L * m, sig) / (blur(m, sig) + 1e-3); v = np.clip(top - (1 - np.clip(L / (base + 1), 0, 1.3)) * k, 0, 1); return np.dstack([np.interp(v, [0, .45, .75, 1], tones[:, i]) for i in range(3)])
    head = y < t['hair'] - 6; coat = tone(on & ~head & ~legs, 42, .62); trousers = tone(on & ~head & legs, 42, .62); hair = tone(on & head, 36, .5) * [.955, .96, .975]
    lm = blur(legs, 1)[..., None]; body = coat * (1 - lm) + trousers * lm
    g = blur(~legs & ~head & (L > blur(L, 12) + 26) & (rgb[..., 0] - rgb[..., 2] > 62) & (np.abs(np.arange(L.shape[1])[None] - 512) > 62), 1)[..., None] * .85; body = body * (1 - g) + np.array([196, 158, 92]) * (.55 + .45 * (L / 170))[..., None] * g
    face = np.zeros(L.shape, 'uint8'); cv2.ellipse(face, (round(cx), round(ay + 14)), (80, 82), 0, 0, 360, 1, -1); area = face.copy(); cv2.fillPoly(area, [np.array([(cx - 40, my + 26), (cx + 40, my + 26), (cx + 38, t['neck'] - 50), (cx + 2, t['neck']), (cx - 38, t['neck'] - 50)]).astype(int)], 1)
    skin = [(cx, ay + 28), (cx - 26, ay + 30), (cx + 26, ay + 30), (cx, my + 22), (cx, my + 62)]; s = closer(rgb, skin, [(cx - 30, ay - 78), (cx + 30, ay - 78), (cx, ay - 92), (cx - 76, ay - 40), (cx + 76, ay - 40), (cx - 84, ay - 5), (cx + 84, ay - 5), (cx - 100, my + 130), (cx + 100, my + 130)]) & (area > 0)
    hands = (blur(rgb, 2)[..., 0] > 150) & (blur(rgb, 2)[..., 0] / (blur(rgb, 2)[..., 1] + 1) > 1.17) & (y > 695) & (y < 850) & (np.abs(np.arange(L.shape[1])[None] - 512) > 185); s = cv2.morphologyEx(cv2.morphologyEx((s | hands).astype('uint8'), cv2.MORPH_CLOSE, np.ones((9, 9))), cv2.MORPH_OPEN, np.ones((5, 5)))
    cs, _ = cv2.findContours(s, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); s = np.zeros_like(s); cv2.drawContours(s, [c for c in cs if cv2.contourArea(c) > 250], -1, 1, -1)
    eyes = np.zeros_like(s); cv2.ellipse(eyes, (round(cx), round(ay + 15)), (55, 50), 0, 0, 360, 1, -1); eyes[:round(ay - 20)] = 0; s = np.maximum(s, eyes)
    hm, sm = blur(head, 5)[..., None], blur(s, 1.3)[..., None]; out = (hair * hm + body * (1 - hm)) * (1 - sm) + (rgb * .93 + np.array([255, 241, 229]) * .07) * sm
    return Image.fromarray(np.dstack([np.clip(out, 0, 255), alpha]).astype('uint8'))


# 笑顔の原画（travelers_smiles.png、左から旅人1〜5）。eyes: 閉じた目の中心  mouth: 口の中心  chin: あごの先
SMILES = [None, dict(eyes=[(212, 336), (317, 335)], mouth=(260, 443), chin=505), dict(eyes=[(627, 350), (730, 350)], mouth=(681, 452), chin=505), dict(eyes=[(1040, 350), (1149, 350)], mouth=(1095, 446), chin=503), dict(eyes=[(1460, 350), (1572, 350)], mouth=(1519, 454), chin=512), dict(eyes=[(1888, 352), (1999, 352)], mouth=(1945, 450), chin=505)]


def smile(rgb, alpha, t, sheet, k):
    """笑顔の原画から、顔の中だけを移す。髪・輪郭・服は元の立ち絵のまま"""
    a = SMILES[k or 3]; h, w = rgb.shape[:2]; (ax, ay), (bx, _) = a['eyes']; (cx, cy), (dx, _) = t['eyes']; mx, my = t['mouth']; sx, sy = (dx - cx) / (bx - ax), (my - cy) / (a['mouth'][1] - ay); sy = np.clip(sy, sx * .86, sx * 1.14); ox, oy = (cx + dx) / 2, (cy + my) / 2
    M = np.float32([[sx, 0, ox - sx * (ax + bx) / 2], [0, sy, oy - sy * (ay + a['mouth'][1]) / 2]]); src = cv2.warpAffine(sheet.astype(np.float32), M, (w, h), flags=cv2.INTER_AREA); e, m = oy + sy * (ay - (ay + a['mouth'][1]) / 2), oy + sy * (a['mouth'][1] - (ay + a['mouth'][1]) / 2); d = dx - cx
    mask = np.zeros((h, w), np.float32); R = lambda *v: tuple(int(round(x)) for x in v); el = lambda c, r, v=1: cv2.ellipse(mask, R(*c), R(*r), 0, 0, 360, v, -1)
    if k:
        el((ox, e + d * .12), (d * .92, d * .72)); el((ox, m - d * .04), (d * .56, d * .36)); mask[:int(e - d * t.get('brow', .46))] = 0
    else:
        el((cx, e - 1), (d * .44, d * .30)); el((dx, e - 1), (d * .44, d * .30)); el((ox, m + 1), (d * .50, d * .33))
    near = mask > 0; lo = lambda x: blur(x, 5); skin = lambda im: near & (light(im) > np.median(light(im)[near]) * .9); A, B = skin(src), skin(rgb); src = np.clip((src - src[A].mean(0)) * (rgb[B].std(0) / (src[A].std(0) + 1e-3)).clip(.8, 1.15) + rgb[B].mean(0), 0, 255)       # 肌の色を元の絵に合わせる
    soft = blur(mask, 3.2)[..., None] if k else blur(mask, 4)[..., None]; out = rgb * (1 - soft) + src * soft
    return Image.fromarray(np.dstack([np.clip(out, 0, 255), np.minimum(alpha, soft[..., 0] * 400 * (soft[..., 0] > .004))]).astype('uint8'))


def head_icon(sheet, a):
    """顔アイコン用の笑顔。まわりの淡い緑を抜く"""
    (ax, ay), (bx, _) = a['eyes']; r = (bx - ax) * 1.92; x, y = (ax + bx) / 2 - r, ay - r * 1.08; im = sheet[int(y):int(y + r * 2), int(x):int(x + r * 2)].astype(float); bg = np.array([217, 229, 206.]); bg = np.median(im[:6].reshape(-1, 3), 0); d = np.linalg.norm(im - bg, axis=2); f = (d < 26).astype('uint8'); n, ids = cv2.connectedComponents(f); edge = set(np.concatenate([ids[0], ids[:, 0], ids[:, -1]])) - {0}; out = np.isin(ids, list(edge)); al = np.where(out, np.clip((d - 12) / 14, 0, 1), 1)
    return Image.fromarray(np.dstack([im, al * 255]).astype('uint8')).resize((144, 144), Image.LANCZOS)


def cut(sheet, box):
    """1枚に並んだ絵から、1点を切り抜く"""
    im = np.asarray(sheet.convert('RGB').crop(box)).copy(); h, w = im.shape[:2]; mk = np.full((h, w), cv2.GC_BGD, 'uint8'); cv2.rectangle(mk, (5, 5), (w - 6, h - 6), int(cv2.GC_PR_FGD), -1)
    cv2.grabCut(im[..., ::-1].copy(), mk, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK); m = cv2.morphologyEx((mk & 1).astype('uint8'), cv2.MORPH_CLOSE, np.ones((5, 5)))
    c = max(cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea); m = np.zeros_like(m); cv2.drawContours(m, [c], -1, 255, -1); m = cv2.erode(m, np.ones((3, 3)))
    return Image.fromarray(np.dstack([im, blur(m, 1)]).astype('uint8'))


def square(im, side):
    im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()); s = max(im.size) + 8; sq = Image.new('RGBA', (s, s)); sq.paste(im, ((s - im.width) // 2, (s - im.height) // 2)); return sq.resize((side, side), Image.LANCZOS)


def crisp(im, side):
    return im.resize((side, round(im.height * side / im.width)), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.4, 55, 2))


def clear(im):
    """ほとんど透明な、にごった画素を消す"""
    im = im.copy(); im.putalpha(im.getchannel('A').point(lambda v: 0 if v < 20 else v)); return im


def tools(src, out):
    read = lambda n: Image.open(os.path.join(src, n + '.png')); return read, lambda im, name, q=84: im.save(os.path.join(out, name + '.webp'), 'WEBP', quality=q, method=4)


def hero(src, out, k, full=None):
    """記録画像のポーズ。道具をかかげる手の位置は、どの旅人も同じ所にそろえる（js/ending.js の HAND）"""
    import pose
    read, save = tools(src, out); full = full or line_up(clear(read(TRAVELERS[k]['src']).convert('RGBA')), TRAVELERS[k])[0]; im = np.asarray(full.crop(BOX)); body, tip = pose.pose(im, k); s = im.shape[0] / 900
    page = Image.new('RGBA', (round(620 * s), round(780 * s))); page.paste(Image.fromarray(body), (round((520 - tip[0]) * s), round((70 - tip[1]) * s))); save(page.resize((930, 1170), Image.LANCZOS), f't{k}_hero', 84)


def traveler(src, out, k):
        cv2.setNumThreads(1); read, save = tools(src, out); t0 = TRAVELERS[k]
        full, t = line_up(clear(read(t0['src']).convert('RGBA')), t0); a = np.asarray(full).astype(float); rgb, alpha = a[..., :3], a[..., 3]; white = read(t['white']).convert('RGBA') if t.get('white') else whiten(rgb, alpha, t)
        y = np.arange(a.shape[0])[:, None] * np.ones(a.shape[:2]); mix = lambda m: Image.composite(full, white, image(m)); legs = legs_mask(rgb, t)
        steps = [white, mix(blur(y < t['hair'], 8) * 255), mix(255 - legs), mix(255 - blur(y > BOOTS, 2) * 255), full]; wide = round((BOX[2] - BOX[0]) * H / (BOX[3] - BOX[1])); fit = lambda im: im.crop(BOX).resize((wide, H), Image.LANCZOS)
        for n, im in enumerate(steps): save(fit(im), f't{k}_{n}', 82)
        ex, ey = (t['eyes'][0][0] + t['eyes'][1][0]) / 2, t['eyes'][0][1]; head = [round(v) for v in (ex - 112, ey - 126, ex + 112, ey + 98)]
        for n in range(3): save(steps[n].crop(head).resize((144, 144), Image.LANCZOS), f't{k}_f{n}')
        sheet = np.asarray(read('travelers_smiles').convert('RGB')); face = smile(rgb, alpha, t, sheet, k); save(fit(face), f't{k}_smile', 90); hero(src, out, k, full)
        save(head_icon(sheet, SMILES[k]) if k else Image.alpha_composite(full, face).crop(head).resize((144, 144), Image.LANCZOS), f't{k}_f3')


def things(src, out):
    read, save = tools(src, out)
    for sheet, names in GEAR.items():
        im = clear(read(sheet).convert('RGBA'))
        for i, n in enumerate(names): c = im.crop((i % 4 * 384, [0, 341, 683][i // 4], i % 4 * 384 + 384, [341, 683, 1024][i // 4])); save(c if n[0] == '#' else square(c, 176), 'x_' + n[1:] if n[0] == '#' else 'i_' + n)
    faint = lambda im: (im.putalpha(im.getchannel('A').point(lambda v: 0 if v < 48 else v)), im)[1]      # 花のまわりに散った、にごりを消す
    save(read('life_tree').convert('RGBA').resize((900, 1125), Image.LANCZOS), 'x_tree', 86); im = faint(read('tree_flowers').convert('RGBA'))
    for c, k in enumerate('mynth'):
        for r in range(2): f = im.crop((round(im.width * c / 5), round(im.height * r / 2), round(im.width * (c + 1) / 5), round(im.height * (r + 1) / 2))); f = f.crop(f.getchannel('A').point(lambda v: 255 if v > 150 else 0).getbbox()); f.thumbnail((240, 240), Image.LANCZOS); save(f, f'f_{k}{r}')
    for k, n in ITEMS.items(): save(square(read(n).convert('RGBA'), 176), 'i_' + k)
    for k, b in CUTS.items():
        im = cut(read('props'), b)
        if k == 'k_n': a = np.asarray(im).copy(); h = cv2.cvtColor(a[..., :3], cv2.COLOR_RGB2HSV); h[..., 0] = 11; h[..., 1] = np.clip(h[..., 1] * 1.9 + 30, 0, 255); h[..., 2] = np.clip(h[..., 2] * 1.35, 0, 255); a[..., :3] = cv2.cvtColor(h, cv2.COLOR_HSV2RGB); im = Image.fromarray(a)   # むらさきの石を、だいだい色に
        save(square(im, 176), k)


def places(src, out):
    read, save = tools(src, out)
    for sheet, names in PANELS.items():
        im = read(sheet).convert('RGB')
        for i, n in enumerate(names): x, y = i % 3 * 512 + 4, i // 3 * 512 + 4; save(crisp(im.crop((x, y, x + 503, y + 503)), 760), n, 78)
    im = clear(read('04_keeper').convert('RGBA'))
    for i, poly in enumerate(KEEPER):
        m = Image.new('L', im.size, 0); ImageDraw.Draw(m).polygon(poly, fill=255); c = im.copy(); c.putalpha(Image.fromarray(np.minimum(np.asarray(m), np.asarray(im.getchannel('A'))))); x0, _, x1, _ = c.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox(); save(c.crop((x0 - 4, 86, x1 + 4, 936)).resize((round((x1 - x0 + 8) * 720 / 850), 720), Image.LANCZOS), f'c_{i}')
    save(read('cover').convert('RGB').crop((0, 230, 1024, 1400)).resize((860, 983), Image.LANCZOS), 's_cover', 80)


def build(src, out):
    os.makedirs(out, exist_ok=True)
    with ProcessPoolExecutor() as ex:
        for f in [ex.submit(traveler, src, out, k) for k in range(len(TRAVELERS))] + [ex.submit(things, src, out), ex.submit(places, src, out)]: f.result()
    print('合計 %dKB' % (sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out)) / 1024))


if __name__ == '__main__': build(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'art'))
