#!/usr/bin/env python3
"""アイコンを作る（夜明けの地平線と TH の文字）。python3 tools/make_icons.py"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os
S = 1024
def draw(maskable=False):
    im = Image.new('RGB', (S, S))
    d = ImageDraw.Draw(im)
    for y in range(S):
        k = y / S
        r = int(20 + (255 - 20) * max(0, k - 0.35) * 1.2); g = int(18 + (150 - 18) * max(0, k - 0.45)); b = int(56 + (120 - 56) * k)
        d.line([(0, y), (S, y)], fill=(min(r, 255), min(g, 255), min(b, 255)))
    glow = Image.new('L', (S, S), 0); gd = ImageDraw.Draw(glow)
    gd.ellipse([S*0.2, S*0.5, S*0.8, S*1.1], fill=255); glow = glow.filter(ImageFilter.GaussianBlur(90))
    im = Image.composite(Image.new('RGB', (S, S), (255, 214, 150)), im, glow)
    d = ImageDraw.Draw(im)
    d.rectangle([0, S*0.7, S, S], fill=(26, 24, 56))
    d.rectangle([S*0.12, S*0.695, S*0.88, S*0.705], fill=(255, 240, 210))
    try: f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf', int(S * (0.34 if maskable else 0.4)))
    except Exception: f = ImageFont.load_default()
    t = 'TH'; w = d.textlength(t, font=f)
    d.text(((S - w) / 2, S * (0.26 if maskable else 0.2)), t, font=f, fill=(255, 246, 225))
    return im
os.makedirs('icons', exist_ok=True)
base = draw()
for n in (180, 192, 512): base.resize((n, n), Image.LANCZOS).save(f'icons/icon-{n}.png')
draw(True).resize((512, 512), Image.LANCZOS).save('icons/icon-maskable-512.png')
print('ok')
