"""Paints the mleoui bread: colour, relief and shine. Own work, no photo used."""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from shape import *

W, H, SH = 2048, 1280, 1200
here = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(7)

u = (np.arange(W) + .5) / W
turn = np.where(u <= OUTER_U, u / OUTER_U * OUTER, OUTER + (u - OUTER_U) / (1 - OUTER_U) * (TURNS - OUTER))
X, Y = np.meshgrid(turn * ARC, (np.arange(SH) + .5) / SH * LENGTH)


def noise(x, y, f, seed):
    r = np.random.default_rng(seed).random((256, 256))
    return map_coordinates(r, [(y * f) % 256, (x * f) % 256], order=3, mode='grid-wrap') * 2 - 1


def fbm(x, y, f, seed, n=4, gain=.5):
    out, a, tot = 0, 1, 0
    for i in range(n):
        out = out + a * noise(x + i * 3.7, y + i * 1.3, f * 2 ** i, seed + i); tot += a; a *= gain
    return out / tot


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def cells(x, y, f, seed):
    """Distance to the nearest random point, plus a random number for that point."""
    r = np.random.default_rng(seed); px, py, pv = r.random((3, 128, 128))
    gx, gy = np.floor(x * f), np.floor(y * f); best = np.full(x.shape, 9.); second = best.copy(); val = np.zeros(x.shape)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            ix, iy = ((gx + dx) % 128).astype(int), ((gy + dy) % 128).astype(int)
            d = np.hypot(gx + dx + px[iy, ix] - x * f, gy + dy + py[iy, ix] - y * f)
            m = d < best; second = np.where(m, best, np.minimum(second, d)); best[m] = d[m]; val[m] = pv[iy, ix][m]
    return best, val, smooth(0, .22, second - best)   # the last one fades at the border between two bubbles


wx = X + .05 * fbm(X, Y, 5, 1); wy = Y + .05 * fbm(X, Y, 5, 11)

# Bubbles in the dough: a few large, many small.
d1, v1, e1 = cells(wx, wy, 9, 3); d2, v2, e2 = cells(wx, wy, 30, 4); d3, v3, e3 = cells(wx, wy, 75, 5)
big = np.clip(1 - (d1 / (.34 + .3 * v1)) ** 2, 0, 1) ** .8 * smooth(.4, .6, v1) * e1
mid = np.clip(1 - (d2 / (.3 + .3 * v2)) ** 2, 0, 1) ** .8 * smooth(.3, .5, v2) * e2
small = np.clip(1 - d3 / .6, 0, 1) * (v3 > .3)
folds = 1 - np.abs(fbm(X * .45, Y * 1.5, 4, 21, 3)); folds = smooth(.86, 1, folds)
height = .55 * fbm(wx, wy, 4, 31, 4) + .55 * big + .28 * mid + .10 * small + .25 * folds + .05 * fbm(X, Y, 90, 41, 2)

# Toasting: the raised places touched the hot plate. Patches, each broken into speckles.
patch = fbm(wx * 1.15, wy * .8, 3.1, 51, 4) + .28 * big + .10 * mid
toast = smooth(.20, .62, patch + .10 * fbm(X, Y, 45, 61, 3))
speck = smooth(.15, .55, patch + .42 * (small - .3) + .25 * fbm(X, Y, 60, 71, 2))
dark = smooth(.50, .95, patch + .16 * fbm(X, Y, 38, 81, 3) + .12 * small)
freckle = ((v2 > .80) & (d2 < .30)) * smooth(.3, .12, d2) * smooth(-.15, .3, patch)


def mix(a, b, t):
    return a + (np.asarray(b) / 255 - a) * t[..., None]


col = np.ones((SH, W, 3)) * np.array([223, 196, 152]) / 255
col = mix(col, [240, 215, 168], smooth(.0, .5, fbm(wx, wy, 6, 91, 4)) * .8)
col = mix(col, [206, 174, 126], smooth(.0, .6, fbm(wx, wy, 4, 101, 4)) * .65)
col = mix(col, [246, 230, 196], (small * .28 + mid * .22) * (1 - toast))
col = mix(col, [212, 170, 112], toast * .70)
col = mix(col, [176, 120, 70], speck * .42)
col = mix(col, [122, 78, 46], dark * .70)
col = mix(col, [92, 42, 16], smooth(.80, 1.15, patch + .2 * fbm(X, Y, 50, 111, 3)) * .7)
col = mix(col, [160, 104, 60], freckle * .45)
col = mix(col, [196, 152, 96], folds * .25)
# Harissa oil soaks through near the cut ends.
end = np.minimum(Y, LENGTH - Y)
oil = smooth(.24, .0, end + .12 * fbm(X, Y, 7, 121, 4))
col = mix(col, [206, 128, 70], oil * .34)
rough = .50 + .10 * fbm(wx, wy, 12, 131, 3) + .12 * dark - .16 * oil - .08 * toast

# The cut edge: thin layers of dough.
EH = H - SH
ex, ey = np.meshgrid(np.arange(W) / W * 8, np.arange(EH) / EH)
ply = np.sin(ey * 2 * np.pi * 4 + 2.5 * fbm(ex, ey, 6, 141, 3))
edge = np.ones((EH, W, 3)) * np.array([240, 219, 178]) / 255
edge = mix(edge, [224, 188, 132], smooth(.1, 1, ply) * .45)
edge = mix(edge, [214, 112, 50], smooth(.0, .6, fbm(ex, ey, 5, 151, 3)) * .6)

# irregular scorching and flour, at several sizes, so no spot looks drawn
mott = fbm(X, Y, 14, 161, 5)[..., None]; grain = fbm(X, Y, 120, 171, 2)[..., None]
col = col * (1 + .055 * mott + .030 * grain)
col = np.stack([gaussian_filter(col[..., i], 1.1) for i in range(3)], 2) * .65 + col * .35
col = np.clip(np.vstack([col, edge]), 0, 1); height = np.vstack([height, ply * .06]); rough = np.vstack([rough, np.full((EH, W), .7)])
h = gaussian_filter(height, .8); k = 5.2
gy, gx = np.gradient(h); gx[:, int(W * OUTER_U):] *= .6
n = np.dstack([-gx * k, gy * k, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
save = lambda a, name: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(here, 'tex', name))
save(col, 'bread_color.png'); save(n * .5 + .5, 'bread_normal.png')
save(np.dstack([np.ones_like(rough), np.clip(rough, .28, .9), np.zeros_like(rough)]), 'bread_orm.png')
