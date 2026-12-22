import os
from PIL import Image, ImageDraw, ImageFont
os.chdir(os.path.dirname(os.path.abspath(__file__)))
im = Image.open('raw.png').convert('RGB'); W, H = im.size; d = ImageDraw.Draw(im); k = W / 390
def f(n, s, w=None):
    x = ImageFont.truetype('C:/Windows/Fonts/' + n, int(s * k))
    if w: x.set_variation_by_axes(w)
    return x
cream, gold, ink = '#FFF3DC', '#F4B43C', '#0B2338'
title = f('bahnschrift.ttf', 64, [700, 75]); body = f('bahnschrift.ttf', 17, [400, 100]); bold = f('bahnschrift.ttf', 19, [600, 100])
d.text((24 * k, 66 * k), "Roulé", font=title, fill=cream); d.text((24 * k, 122 * k), "par toi", font=title, fill=gold)
d.text((24 * k, H - 178 * k), "Harissa, thon, omelette, fromage, frites", font=body, fill=cream)
d.text((24 * k, H - 152 * k), "Prix d'exemple", font=body, fill='#A9C2D8'); d.text((W - 24 * k, H - 152 * k), "9,000 DT", font=bold, fill=cream, anchor='ra')
d.rounded_rectangle((24 * k, H - 112 * k, W - 24 * k, H - 56 * k), 14 * k, fill=gold); d.text((W / 2, H - 84 * k), "Envoyer en cuisine", font=bold, fill=ink, anchor='mm')
im.save('style-frame.png'); im.resize((W // 2, H // 2)).save('_s.png')
