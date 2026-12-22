# Builds the 1080x1350 video frames: phone, captions, finger dot, end card.
import json, os, shutil
from PIL import Image, ImageDraw, ImageFont, ImageFilter
W, H = 1080, 1350
BG = (29, 21, 18); CREAM = (255, 241, 222); SOFT = (255, 241, 222, 150)
IMPACT = 'C:/Windows/Fonts/impact.ttf'; SEGOE = 'C:/Windows/Fonts/seguisb.ttf'
log = json.load(open('log.json')); S = log['scale']; F = log['frames']
sw, sh = Image.open('raw/f00000.jpg').size
X, Y = (W - sw) // 2, 168
BORDER, R = 14, 46
out = 'comp'; shutil.rmtree(out, ignore_errors=True); os.makedirs(out)

base = Image.new('RGB', (W, H), BG)
d = ImageDraw.Draw(base)
d.rounded_rectangle((X - BORDER, Y - BORDER, X + sw + BORDER, Y + sh + BORDER), R + BORDER, fill=(10, 8, 7), outline=(60, 46, 40), width=2)
small = ImageFont.truetype(SEGOE, 25)
t = 'Dawra · concept demo · fictional restaurant'
d.text((W / 2, Y + sh + BORDER + 30), t, font=small, fill=(255, 241, 222), anchor='mm')
mask = Image.new('L', (sw, sh), 0); ImageDraw.Draw(mask).rounded_rectangle((0, 0, sw - 1, sh - 1), R, fill=255)
big = ImageFont.truetype(IMPACT, 66)

# When each caption started and ended, for fades.
spans = []
for fr in F:
    if not spans or spans[-1][0] != fr['cap']: spans.append([fr['cap'], fr['f'], fr['f']])
    spans[-1][2] = fr['f']
def cap_at(f):
    for c, a, b in spans:
        if a <= f <= b:
            return c, min(1, (f - a + 1) / 7 if a > 0 else 1, (b - f + 1) / 5 if b < F[-1]['f'] else 1)
    return '', 0

def frame(fr):
    im = base.copy()
    shot = Image.open(f"raw/f{fr['f']:05d}.jpg").convert('RGB')
    dot = fr['dot']
    if dot:
        age = 0 if dot['down'] else fr['f'] - dot['up']
        if age < 9:
            k = 1 - age / 9
            o = Image.new('RGBA', shot.size, (0, 0, 0, 0)); g = ImageDraw.Draw(o)
            x, y, r = dot['x'] * S, dot['y'] * S, 21 + 10 * (1 - k)
            g.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255, int(110 * k)), outline=(255, 255, 255, int(230 * k)), width=3)
            shot = Image.alpha_composite(shot.convert('RGBA'), o).convert('RGB')
    im.paste(shot, (X, Y), mask)
    c, a = cap_at(fr['f'])
    if c and a > 0:
        o = Image.new('RGBA', (W, 150), (0, 0, 0, 0))
        ImageDraw.Draw(o).text((W / 2, 80), c.upper(), font=big, fill=CREAM + (int(255 * a),), anchor='mm')
        im.paste(o, (0, 0), o)
    return im

for fr in F: frame(fr).save(f"{out}/{fr['f']:05d}.jpg", quality=93)
last = Image.open(f"{out}/{F[-1]['f']:05d}.jpg")

# End card: the last frame fades to the background, then the words come.
card = Image.new('RGB', (W, H), BG); g = ImageDraw.Draw(card)
g.text((W / 2, 560), 'DAWRA', font=ImageFont.truetype(IMPACT, 190), fill=CREAM, anchor='mm')
g.text((W / 2, 700), 'A concept demo for a mlewi shop', font=ImageFont.truetype(SEGOE, 44), fill=CREAM, anchor='mm')
g.text((W / 2, 768), 'Build it, roll it, order it, in 3D', font=ImageFont.truetype(SEGOE, 34), fill=(222, 190, 160), anchor='mm')
g.text((W / 2, 1150), 'Fictional restaurant: names and prices are made up.', font=ImageFont.truetype(SEGOE, 27), fill=(190, 165, 145), anchor='mm')
g.text((W / 2, 1195), 'React Three Fiber · three.js · GSAP · Blender', font=ImageFont.truetype(SEGOE, 27), fill=(190, 165, 145), anchor='mm')
n = F[-1]['f'] + 1
for i in range(105):
    if i < 15: im = Image.blend(last, Image.new('RGB', (W, H), BG), (i + 1) / 15)
    elif i < 27: im = Image.blend(Image.new('RGB', (W, H), BG), card, (i - 14) / 12)
    else: im = card
    im.save(f'{out}/{n + i:05d}.jpg', quality=93)
print('frames', n + 105)
