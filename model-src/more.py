"""Second set of ingredients: fries, harissa, omelette, escalope, onion. Used by lite.py. Own work."""
from food import *
W = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a))))
def rs(b, n): c, s = math.cos(b), math.sin(b); g = (abs(c) ** n + abs(s) ** n) ** (-1 / n); return c * g, s * g, (g - 1) / (2 ** (.5 - 1 / n) - 1)   # rounded square: x, z, how much of a corner

def surf(f, nu, nv, mat, rect=(0, 0, 1, 1)):
    """Surface f(u, v) -> (point, value) as a grid, painted inside rect."""
    V, C, U = [], [], []; us = nu if hasattr(nu, '__len__') else [i / nu for i in range(nu + 1)]; nu = len(us) - 1
    for u in us:
        for j in range(nv + 1): p, c = f(u, j / nv); V.append(p); C.append(min(1, max(0, c))); U.append((rect[0] + (rect[2] - rect[0]) * u, rect[1] + (rect[3] - rect[1]) * j / nv))
    F = [(i * (nv + 1) + j, i * (nv + 1) + j + 1, (i + 1) * (nv + 1) + j + 1, (i + 1) * (nv + 1) + j) for i in range(nu) for j in range(nv)]; o = mesh('surf', V, F, mat, col=C); vi = np.zeros(len(o.data.loops), 'i'); o.data.loops.foreach_get('vertex_index', vi)
    o.data.uv_layers.new(name='bake').data.foreach_set('uv', np.array(U, 'f')[vi].ravel()); return o

def ends(u, e):
    """Along a stick: place 0..1 and width, the first and last part of u closes the end."""
    if u < e: return 0., math.sin(u / e * 1.45)
    if u > 1 - e: return 1., math.sin((1 - u) / e * 1.45)
    return (u - e) / (1 - 2 * e), 1.

def fry(seed):
    r = np.random.default_rng(seed); l, w, h = r.uniform(1.45, 2.25), r.uniform(.078, .104), r.uniform(.072, .096); bend, tw, skew, tap = r.normal(0, .10), r.normal(0, .35), r.normal(0, .16), r.uniform(-.16, .16); off = Vector(r.random(3) * 40); s0, s1 = r.normal(0, .12, 2)
    def f(u, v):
        t, k = ends(u, .06); y, z, q = rs(v * 6.28318, 7); hol = 1 - .11 * (1 - q) * math.sin(min(1, max(0, t)) * 3.14159); k2 = k * (1 - .10 * max(0, 1 - min(t, 1 - t) / .05)); y, z = y * w * hol * k2 * (1 + tap * (t - .5)), z * h * hol * k2 * (1 - tap * (t - .5)); z += skew * y; a = tw * (t - .5)
        x = (t - .5) * l + (s0 if t < .5 else s1) * y * abs(2 * t - 1) ** 6; y, z = y * math.cos(a) - z * math.sin(a), y * math.sin(a) + z * math.cos(a); p = Vector((x, y, z + bend * (2 * t - 1) ** 2)); n = N.fractal(p * 5 + off, 1, 2, 4); b = max(0, N.noise(p * 13 + off)) ** 1.5
        d = Vector((0, y, z)); d = d.normalized() if d.length > 1e-5 else Vector((0, 0, 0)); tip = max(0, 1 - min(t, 1 - t) / .16) ** 1.6; return p + d * (.016 * n + .014 * b), .20 + .36 * q ** 2.2 + .27 * tip + .50 * n + .30 * b
    return f

def fry_mat():
    m = Mat('fry', Roughness=.45); h = m.attr(); n = m.noise(9, 7, .66); g = m.noise(44, 6, .7); x = m.math('ADD', h, m.math('ADD', m.math('MULTIPLY', m.math('SUBTRACT', n, .5), .75), m.math('MULTIPLY', m.math('SUBTRACT', g, .5), .22)))
    c = m.ramp(x, (.0, srgb(252, 224, 142)), (.22, srgb(247, 206, 108)), (.42, srgb(236, 176, 70)), (.62, srgb(212, 136, 42)), (.82, srgb(164, 88, 26)), (1., srgb(104, 52, 18))); m.set(Base_Color=c, Roughness=m.ramp(n, (.3, .34), (.7, .58)), Normal=m.bump(n, .5, .03, m.bump(g, .45, .012))); return m.m

# ---------- escalope: one grilled breast, sliced and fanned ----------
BL, CUTS = 2.5, [-.86, -.52, -.17, .18, .54, .88]
def body(x, th):
    """Skin of the whole breast at length x, angle th (0 = side, 90 degrees = top)."""
    t = min(1, max(0, x / BL + .5)); s = max(0, math.sin(math.pi * t ** .80)) ** .58; c, q = math.cos(th), math.sin(th); k = (abs(c) ** 2.5 + abs(q) ** 2.5) ** (-.4)
    lump = 1 + .10 * N.noise(Vector((x * 1.1, c * 1.2, q * 1.2 + 4))) + .035 * N.noise(Vector((x * 3, c * 3, q * 3))); return c * k * .70 * s * lump + .10 * math.sin(x * 1.3), q * k * (.50 if q > 0 else .17) * s * lump
def cut_x(i, y, z): return -BL / 2 if i < 0 else BL / 2 if i >= len(CUTS) else CUTS[i] + .30 * y + .16 * z
def skin_x(i, th):
    x = cut_x(i, 0, 0)
    if 0 <= i < len(CUTS):
        for _ in range(12): y, z = body(x, th); x = .5 * x + .5 * cut_x(i, y, z)
    return x

def crust_pt(x, th):
    y, z = body(x, th); p = Vector((x, y, z)); n = N.fractal(p * 3.2, 1, 2, 5); up = W(-.15, .5, math.sin(th)); g = (x * .78 + y * .62) / .225 + .20 * N.noise(p * 1.4) + .05 * N.noise(p * 7); d = abs(g - round(g)) * 2; hit = W(-.75, -.05, N.noise(p * 1.5 + Vector((8, 0, 0))) + .6 * n); wid = .17 + .13 * N.noise(p * 5)
    line = W(wid + .16, wid - .08, d) * hit * max(up, .25); halo = W(.95, .2, d) * hit * max(up, .25); peb = N.noise(p * 13) + .6 * N.noise(p * 27); q = Vector((0, y, z)); q = q.normalized() if q.length > 1e-6 else q
    return p + q * (.020 * n + .006 * peb - .020 * line), min(1, max(0, .26 + .50 * n + .10 * peb + .17 * halo)), line

def chicken_slice(i, mats, nr, nt, ns, low=False):
    """Slice i: cut face, crust, cut face. The two sides of one cut share the same picture."""
    V, C, G, F, IX, U = [], [], [], [], [], []
    def grid(rows, cols, f, idx, flip):
        b = len(V)
        for r in rows:
            for c in cols: p, v, g, u = f(r, c); V.append(p); C.append(v); G.append(g); U.append(u)
        m = len(cols)
        for a in range(len(rows) - 1):
            for k in range(m - 1): q = (b + a * m + k, b + a * m + k + 1, b + (a + 1) * m + k + 1, b + (a + 1) * m + k); F.append(q[::-1] if flip else q); IX.append(idx)
    ths = [-math.pi / 2 + 2 * math.pi * k / nt for k in range(nt + 1)]; vv = lambda th: .004 + .492 * ((th + math.pi / 2) / (2 * math.pi))
    def band(s, th):
        if i == 0: s = s ** 1.8
        if i == len(CUTS): s = 1 - (1 - s) ** 1.8
        a, b = skin_x(i - 1, th), skin_x(i, th); x = a + (b - a) * s; p, v, g = crust_pt(x, th); return p, v, g, (.004 + .992 * (x / BL + .5), vv(th))
    grid([k / ns for k in range(ns + 1)], ths, band, 0, False)
    for cut, sd_ in ((i - 1, -1), (i, 1)):
        if not 0 <= cut < len(CUTS): continue
        def face(r, th):
            x1 = skin_x(cut, th); e, _, _ = crust_pt(x1, th); y, z = e.y * r, e.z * r; x = cut_x(cut, y, z) * (1 - r ** 8) + e.x * r ** 8; p = Vector((x, y, z)); fib = N.noise(Vector((y * 5 + z * 3, z * 17 - y * 8, cut * 7))) + .6 * N.noise(Vector((y * 11, z * 34 - y * 16, cut * 7))); big = N.noise(Vector((y * 3.2, z * 4.5, cut * 3 + 1)))
            h = (.015 * fib + .034 * big) * (1 - r ** 6) + .035 * (1 - r * r); tx, ty = cut % 3, cut // 3; return p + Vector((sd_ * h if not low else sd_ * .02 * (1 - r * r), 0, 0)), r, .5 + .4 * fib, ((tx + .5 + y * .60) / 3, .5 + .25 * (ty + .40 + z * 1.05))
        grid([1 - (1 - k / nr) ** 1.5 for k in range(nr + 1)], ths, face, 1, sd_ > 0)
    o = mesh('slice', V, F, mats, IX, col=C); o.data.attributes.new('g', 'FLOAT', 'POINT').data.foreach_set('value', np.array(G, 'f')); vi = np.zeros(len(o.data.loops), 'i'); o.data.loops.foreach_get('vertex_index', vi); o.data.uv_layers.new(name='bake').data.foreach_set('uv', np.array(U, 'f')[vi].ravel()); return o

def chicken_mats():
    m = Mat('crust', Roughness=.34); M = m.math; h = m.attr(); g = m.attr('g'); n = m.noise(7, 8, .7); f = m.noise(30, 7, .72); peb = m.ramp(m.cells(24), (.05, 1.), (.5, 0.)); x = M('ADD', h, M('ADD', M('MULTIPLY', M('SUBTRACT', n, .5), .55), M('ADD', M('MULTIPLY', M('SUBTRACT', f, .5), .42), M('MULTIPLY', M('SUBTRACT', peb, .4), .07))))
    c = m.ramp(x, (.0, srgb(244, 200, 122)), (.16, srgb(234, 170, 78)), (.34, srgb(214, 132, 44)), (.54, srgb(182, 96, 30)), (.74, srgb(136, 62, 21)), (.95, srgb(78, 33, 15))); edge = m.ramp(M('ADD', g, M('MULTIPLY', M('SUBTRACT', f, .5), .7)), (.22, 0.), (.95, 1.)); c = m.mix(edge, c, m.mix(f, srgb(34, 16, 11), srgb(104, 48, 20)))
    def specks(scale, size, few, sq=(1, 1, 1)):
        v = m.scaled(sq); r = m.node('SeparateColor', 0, i0=m.cells(scale, v, 'Color')); return M('MULTIPLY', m.ramp(M('ADD', m.cells(scale, v), M('MULTIPLY', f, .12)), (size, 1.), (size + .05, 0.)), m.ramp(r, (few, 0.), (few + .01, 1.)))
    pep, red, herb = specks(26, .20, .86), specks(22, .20, .86), specks(11, .15, .86, (1, 1.9, 1.4)); c = m.mix(red, c, srgb(168, 44, 12)); c = m.mix(M('MULTIPLY', pep, .85), c, srgb(32, 20, 14)); c = m.mix(herb, c, m.mix(f, srgb(44, 58, 16), srgb(96, 112, 36)))
    sp = M('ADD', pep, M('ADD', red, herb)); m.set(Base_Color=c, Roughness=m.ramp(M('ADD', M('MULTIPLY', f, .6), M('MULTIPLY', edge, .3)), (.2, .22), (.75, .58)), Normal=m.bump(sp, .5, .015, m.bump(n, .4, .03, m.bump(f, .6, .014))))
    e = Mat('meat', Roughness=.36); M = e.math; r = e.attr(); g = e.attr('g'); fib = e.noise(8, 8, .68, .25, e.scaled((1., .8, 3.2))); fn = e.noise(34, 6, .7, 0, e.scaled((1., .7, 2.2))); bun = e.cells(7, e.scaled((1., .7, 1.9)))
    x = M('ADD', M('MULTIPLY', fib, .75), M('ADD', M('MULTIPLY', M('SUBTRACT', fn, .5), .35), M('MULTIPLY', bun, .22))); c = e.ramp(x, (.30, srgb(186, 136, 98)), (.42, srgb(224, 186, 148)), (.54, srgb(246, 226, 200)), (.68, srgb(255, 248, 236)))
    rim = M('ADD', r, M('MULTIPLY', M('SUBTRACT', fib, .5), .10)); c = e.mix(e.ramp(rim, (.62, 0.), (.94, .75)), c, srgb(236, 190, 122)); c = e.mix(e.ramp(rim, (.925, 0.), (.975, 1.)), c, srgb(166, 88, 32)); e.set(Base_Color=c, Roughness=e.ramp(fn, (.3, .36), (.7, .60)), Normal=e.bump(bun, .30, .025, e.bump(fib, .62, .030, e.bump(fn, .45, .010)))); return [m.m, e.m]

# ---------- chawarma: thin strips shaved off the grill, curled, with dark edges ----------
def shave(seed):
    r = np.random.default_rng(seed); L, w, h = r.uniform(1.15, 1.65), r.uniform(.185, .265), r.uniform(.032, .044); curl, tw, side, rip = r.uniform(.30, .75) * r.choice((-1, 1)), r.normal(0, .55), r.normal(0, .16), r.uniform(.05, .09); ph = r.random(3) * 6.28; off = Vector(r.random(3) * 40); tap = r.uniform(-.30, .30)
    def f(u, v):
        t, k = ends(u, .07); y, z, q = rs(v * 6.28318, 5); s = 2 * t - 1; e = Vector((s * 1.6, 1.5 * np.sign(y), 0)) + off
        edge = 1 + .40 * N.noise(e * 1.9) + .26 * N.noise(e * 4.6); Y = y * w * edge * k ** .6 * (1 - .28 * s * s) * (1 + tap * s); th = h * (1 - .45 * abs(y) ** 3) * k * (1 + .35 * N.noise(Vector((s * 3, y * 2, 4)) + off))
        a = tw * s * .5; Z = z * th + rip * math.sin(s * 4.2 + ph[0] + y * .9) + .05 * math.sin(s * 8.5 + ph[1]) * y + .07 * y * y * math.cos(ph[2])
        Y, Z = Y * math.cos(a) - Z * math.sin(a), Y * math.sin(a) + Z * math.cos(a); Y += side * math.sin(s * 2.6 + ph[1]); ang = s * curl * .75; R = L / 2 / (curl * .75); x, Z = math.sin(ang) * (R - Z), R - math.cos(ang) * (R - Z)
        p = Vector((x, Y, Z)); g = Vector((s * 2.2, y * w * 14, z * .4)) + off; fib = N.noise(g) + .5 * N.noise(g * 2.3); big = N.noise(Vector((s * 2.4, y * 1.3, z * .5)) + off)
        return p + Vector((0, 0, z * (.012 * fib + .010 * big))), .24 + .20 * abs(y) ** 6 + .30 * max(0, (abs(s) - .80) / .20) ** 1.5 + .46 * big + .12 * fib
    return f

def shave_mat():
    m = Mat('chawarma', Roughness=.40); M = m.math; h = m.attr(); fib = m.noise(5, 8, .68, .3, m.scaled((.8, 4.2, 4.2))); n = m.noise(6, 8, .7); f = m.noise(34, 7, .72)
    x = M('ADD', h, M('ADD', M('MULTIPLY', M('SUBTRACT', n, .5), .62), M('ADD', M('MULTIPLY', M('SUBTRACT', fib, .5), .55), M('MULTIPLY', M('SUBTRACT', f, .5), .30))))
    c = m.ramp(x, (.0, srgb(248, 206, 150)), (.18, srgb(232, 170, 100)), (.36, srgb(206, 128, 58)), (.54, srgb(172, 88, 34)), (.74, srgb(118, 54, 23)), (.96, srgb(58, 27, 15)))
    def specks(scale, size, few): r = m.node('SeparateColor', 0, i0=m.cells(scale, None, 'Color')); return M('MULTIPLY', m.ramp(M('ADD', m.cells(scale), M('MULTIPLY', f, .12)), (size, 1.), (size + .05, 0.)), m.ramp(r, (few, 0.), (few + .01, 1.)))
    red, herb = specks(20, .20, .84), specks(9, .17, .88); c = m.mix(M('MULTIPLY', red, .8), c, srgb(176, 54, 16)); c = m.mix(herb, c, m.mix(f, srgb(48, 78, 20), srgb(104, 136, 44)))
    m.set(Base_Color=c, Roughness=m.ramp(M('ADD', M('MULTIPLY', f, .6), M('MULTIPLY', h, .3)), (.2, .26), (.8, .62)), Normal=m.bump(M('ADD', red, herb), .4, .014, m.bump(fib, .65, .030, m.bump(n, .4, .03, m.bump(f, .5, .012))))); return m.m

# ---------- omelette: folded shut, two layers at the lip, lacy browning ----------
def omelette_sheet(res, mat, sd=3, flat=False, rim_=1.):
    # Folded loosely and askew: the upper half ends well before the lower one, so the pale inside and both layers show.
    R, th, V, C, I_, U, F = 1.5, .085, [], [], [], [], []; r0 = .165
    def fold(s, h, y=0.):
        if flat: return s, h
        xf = -.06 + .13 * y + .03 * math.sin(y * 2.3 + 1); reach = R - xf - math.pi * r0
        a = (s - xf) / r0; lift = .16 * (min(0, s + .85)) ** 2
        if a < 0: return s, h + lift
        if a < math.pi: return xf + math.sin(a) * (r0 - h), r0 - math.cos(a) * (r0 - h)
        q = (s - xf - math.pi * r0) / reach; x = xf - q * reach; ruffle = .075 * max(0, q - .35) * math.sin(y * 5.2 + 1.4 * math.sin(y * 2.1)) + .05 * max(0, q - .6) * math.sin(y * 11 + 2)
        return x, 2 * r0 + (.150 - 2 * r0) * q ** 1.1 + .13 * math.sin(math.pi * min(1, q)) + ruffle + .16 * (min(0, x + .85)) ** 2 - h
    for side in (1, -1):
        b = len(V)
        for j in range(res + 1):
            for i in range(res + 1):
                x, y = i / res * 2 - 1, j / res * 2 - 1; d = max(abs(x), abs(y)); q = math.hypot(x, y) or 1; x, y = x * d / q, y * d / q; a = math.atan2(y, x); ca, sa = math.cos(a), math.sin(a); rim = 1 + .05 * N.noise(Vector((ca * 2, sa * 2, sd))) + .030 * N.noise(Vector((ca * 7, sa * 7, sd))) + .018 * N.noise(Vector((ca * 22, sa * 22, sd))); rim *= rim_
                X, Y = x * R * rim, y * R * rim * .94; p = Vector((X, Y, sd)); rf = max(0, (d - .70) / .30) ** 1.5; n = N.fractal(p * 2.6, 1, 2, 6); w = p + .10 * Vector((N.noise(p * 6), N.noise(p * 6 + Vector((9, 0, 0))), 0)); vd, _ = N.voronoi(w * 7.5); vs, _ = N.voronoi(w * 17); bub = max(0, 1 - (vd[0] / .50) ** 2) * W(-.15, .25, N.noise(p * 2.1 + Vector((4, 4, 0)))); pit = max(0, 1 - (vs[0] / .38) ** 2) * W(-.05, .3, N.noise(p * 3 + Vector((1, 7, 0))))
                t = th * .5 * (1 - d ** 14) ** .5 * (1 + .35 * n) * (1 - .45 * rf); fx, _ = fold(X, 0, Y); wave = .055 * N.noise(Vector((fx * 1.3, Y * 1.3, 2))) + .022 * N.noise(Vector((fx * 3.2, Y * 3.2, 5))); wr = .020 * N.noise(Vector((X * 1.5, Y * 8, 1))) * math.exp(-((X - .19) / .5) ** 2)
                h = side * (t + .016 * bub - .012 * pit + .008 * n) + .05 * rf * N.noise(Vector((ca * 5, sa * 5, sd + 4))) + wr; fx, fz = fold(X, h, Y); V.append((fx + .74, Y, fz + wave)); I_.append(1. if side < 0 else 0.)
                C.append(min(1, max(0, .30 + .62 * n + .22 * bub - .14 * pit + .34 * rf if side < 0 else .20 + .50 * n + .16 * bub - .12 * pit + .40 * rf))); U.append((.645 + .350 * x if side < 0 else .145 + .140 * x, .5 + y * .495))
        F += [(b + j * (res + 1) + i, b + j * (res + 1) + i + 1, b + (j + 1) * (res + 1) + i + 1, b + (j + 1) * (res + 1) + i)[::side] for j in range(res) for i in range(res)]
    o = mesh('omelette', V, F, mat, col=C); o.data.attributes.new('g', 'FLOAT', 'POINT').data.foreach_set('value', np.array(I_, 'f')); sh = np.array([(u[0] * 3 + (9 if k else 0), u[1] * 3, 0) for u, k in zip([(x[0] / .35 * .5, x[1]) if k else (x[0] / .14 * .5, x[1]) for x, k in zip(U, I_)], I_)], 'f'); o.data.attributes['rest'].data.foreach_set('vector', sh.ravel())
    vi = np.zeros(len(o.data.loops), 'i'); o.data.loops.foreach_get('vertex_index', vi); o.data.uv_layers.new(name='bake').data.foreach_set('uv', np.array(U, 'f')[vi].ravel()); return o

def omelette_mat():
    m = Mat('omelette', Roughness=.42); M = m.math; h = m.attr(); g = m.attr('g'); warp_ = m.node('VectorMath', 0, {'operation': 'ADD'}, i0=m.co, i1=m.node('VectorMath', 0, {'operation': 'MULTIPLY'}, i0=m.node('TexNoise', 1, Vector=m.co, Scale=4., Detail=6., Roughness=.65), i1=(.22, .22, 0.)))
    web = lambda s: m.node('TexVoronoi', 'Distance', {'feature': 'DISTANCE_TO_EDGE'}, Vector=warp_, Scale=s); isl, isl2 = m.ramp(web(7.), (.02, 0.), (.22, 1.)), m.ramp(web(17.), (.02, 0.), (.25, 1.)); n = m.noise(5, 9, .72, .3); f = m.noise(36, 7, .72); patch = m.ramp(m.noise(1.5, 4, .6, .5), (.38, 0.), (.66, 1.))
    lace = M('ADD', M('MULTIPLY', isl, .24), M('MULTIPLY', isl2, .13)); x = M('ADD', M('MULTIPLY', h, .62), M('ADD', M('MULTIPLY', M('MULTIPLY', lace, M('ADD', .25, patch)), g), M('ADD', M('MULTIPLY', M('SUBTRACT', n, .5), .55), M('MULTIPLY', M('SUBTRACT', f, .5), .26))))
    c = m.ramp(x, (.0, srgb(255, 236, 168)), (.18, srgb(252, 220, 124)), (.34, srgb(243, 196, 84)), (.50, srgb(226, 160, 54)), (.66, srgb(194, 116, 36)), (.82, srgb(146, 78, 26)), (1., srgb(94, 48, 20)))
    r = m.node('SeparateColor', 0, i0=m.cells(4.2, warp_, 'Color')); hb = M('MULTIPLY', m.ramp(M('ADD', m.cells(4.2, warp_), M('MULTIPLY', f, .16)), (.235, 1.), (.262, 0.)), m.ramp(r, (.46, 0.), (.47, 1.))); c = m.mix(hb, c, m.mix(f, srgb(44, 84, 18), srgb(104, 150, 44)))
    m.set(Base_Color=c, Roughness=m.ramp(M('ADD', M('MULTIPLY', f, .7), M('MULTIPLY', isl2, .15)), (.25, .36), (.7, .62)), Normal=m.bump(hb, .6, .025, m.bump(M('ADD', isl, M('MULTIPLY', isl2, .5)), .30, .025, m.bump(n, .55, .03, m.bump(f, .5, .010))))); return m.m

def ring(seed, R):
    r = np.random.default_rng(seed); ov, H, T = r.uniform(.86, .97), r.uniform(.095, .125), r.uniform(.050, .066); ph = r.random() * 6
    def f(u, v):
        a = u * 6.28318; ca, sa = math.cos(a), math.sin(a); x, z, q = rs(v * 6.28318, 5); e = Vector((ca * 1.6, sa * 1.6, seed)); t = T * (1 + .30 * N.noise(e * 1.3)); rr = R * (1 + .07 * N.noise(e * .8) + .015 * N.noise(e * 3)) + x * t + .016 * (1 - z * z) * (1 if x > 0 else -1) * abs(x); zz = z * H * (1 + .14 * N.noise(e * 1.7)) + .06 * R * math.sin(2 * a + ph) + .03 * N.noise(e * 2)
        lay = (x + 1) / 2; p = Vector((ca * rr, sa * rr * ov, zz)); return p + Vector((0, 0, .004 * math.sin(lay * 26) * (1 if z > .9 else 0))), lay * .86 + .07 + (.07 if lay > .985 else 0) - (.07 if lay < .015 else 0)
    return f

def onion_mat():
    m = Mat('onion', Roughness=.24); h = m.attr(); st = m.noise(5, 6, .6, .2); lin = m.noise(6, 5, .6, 0, m.scaled((1., 1., 7.))); g = m.noise(26, 5, .6); x = m.math('ADD', h, m.math('MULTIPLY', m.math('SUBTRACT', st, .5), .16))
    c = m.ramp(x, (.0, srgb(226, 190, 214)), (.12, srgb(246, 234, 242)), (.50, srgb(252, 247, 246)), (.80, srgb(243, 226, 236)), (.91, srgb(192, 122, 158)), (1., srgb(132, 52, 92))); skin = m.ramp(h, (.86, 0.), (.95, 1.)); c = m.mix(m.ramp(st, (.56, 0.), (.75, .22)), c, srgb(222, 180, 204)); c = m.mix(m.math('MULTIPLY', skin, m.ramp(lin, (.38, .75), (.62, 0.))), c, srgb(214, 160, 184)); c = m.mix(m.math('MULTIPLY', skin, m.ramp(g, (.5, 0.), (.75, .55))), c, srgb(96, 26, 62)); m.set(Base_Color=c, Roughness=m.ramp(g, (.3, .18), (.7, .36)), Normal=m.bump(st, .3, .02, m.bump(g, .15, .006))); return m.m

def harissa_top(R, res, mat):
    n = int(2 * R * res); V, C = [], []
    for j in range(n + 1):
        for i in range(n + 1):
            x, y = (i / n * 2 - 1) * R, (j / n * 2 - 1) * R; q = math.hypot(x, y) / R; a = math.atan2(y, x); p = Vector((x, y, 7)); wb = N.fractal(p * 1.6, 1, 2, 4); s = math.sin(a + q * 10.5 + wb * 1.5); rid = (.5 + .5 * s) ** 1.7 * W(1.0, .55, q) * W(.02, .20, q)   # the trace of the spoon
            vd, _ = N.voronoi(p * 9); gr = N.fractal(p * 10, 1, 2, 4); z = .13 * (1 - q * q) + .115 * rid + .05 * wb + .022 * gr + .016 * max(0, 1 - vd[0] / .5); V.append((x, y, z)); C.append(min(1, max(0, .20 + .55 * rid + .55 * gr + .25 * (1 - q) + .3 * wb)))
    return mesh('harissa', V, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)], mat, col=C)

def harissa_mat():
    m = Mat('harissa', Roughness=.3); h = m.attr(); n = m.noise(7, 8, .7); g = m.noise(34, 6, .7); x = m.math('ADD', h, m.math('MULTIPLY', m.math('SUBTRACT', n, .5), .7)); c = m.ramp(x, (.0, srgb(168, 44, 6)), (.22, srgb(108, 15, 5)), (.5, srgb(134, 22, 9)), (.8, srgb(166, 40, 18)), (1., srgb(190, 70, 32)))
    c = m.mix(m.ramp(g, (.60, 0.), (.72, .6)), c, srgb(62, 8, 4)); rnd = m.node('SeparateColor', 0, i0=m.cells(11, out='Color')); sd_ = m.math('MULTIPLY', m.ramp(m.cells(11), (.16, 1.), (.21, 0.)), m.ramp(rnd, (.80, 0.), (.81, 1.))); c = m.mix(sd_, c, srgb(236, 178, 92))
    m.set(Base_Color=c, Roughness=m.ramp(x, (.1, .12), (.6, .40)), Normal=m.bump(sd_, .5, .02, m.bump(n, .5, .03, m.bump(g, .5, .012)))); return m.m
