"""Each ingredient, modelled after Rayen's reference photos. blender -b -P food.py -- salami cheese ..."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from foodkit import *
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build', 'food'); os.makedirs(OUT, exist_ok=True)

# ---------- salami: smooth, pink, fine crumb on the cut ----------
def salami_mats(fur=1.):
    cut = Mat('salami_cut', Roughness=.46, Subsurface_Weight=.35, Subsurface_Radius=(1, .4, .3), Subsurface_Scale=.06, IOR=1.4)
    fine = cut.noise(70, 6, .7); crumb = cut.cells(34); mid = cut.noise(17, 6, .65); big = cut.noise(3.2, 4); pit = cut.cells(9); size = cut.noise(11, 2)
    pits = cut.ramp(cut.math('SUBTRACT', pit, cut.math('MULTIPLY', cut.ramp(size, (.50, 0.), (.68, 1.)), .22)), (0., 0.), (.05, 1.))
    c = cut.mix(cut.ramp(mid, (.32, 0.), (.68, 1.)), srgb(214, 118, 134), srgb(240, 164, 172)); c = cut.mix(cut.ramp(big, (.35, 0.), (.7, .4)), c, srgb(226, 128, 146)); c = cut.mix(cut.ramp(fine, (.5, 0.), (.72, .55)), c, srgb(252, 204, 204)); c = cut.mix(cut.ramp(crumb, (.0, .35), (.25, 0.)), c, srgb(196, 92, 112))
    cut.set(Base_Color=cut.mix(pits, srgb(158, 58, 72), c), Normal=cut.bump(pits, .7 * fur, .03, cut.bump(crumb, .45 * fur, .012, cut.bump(mid, .5 * fur, .02, cut.bump(fine, .5 * fur, .008)))))
    skin = Mat('salami_skin', Roughness=.3, Subsurface_Weight=.3, Subsurface_Radius=(1, .4, .3), Subsurface_Scale=.06, Coat_Weight=.25, Coat_Roughness=.22)
    s = skin.noise(3.5, 5); d = skin.ramp(skin.cells(6), (.02, 0.), (.05, 1.))
    skin.set(Base_Color=skin.mix(d, srgb(170, 62, 84), skin.mix(s, srgb(208, 102, 124), srgb(228, 132, 148))), Normal=skin.bump(skin.noise(16, 4), .12, .01))
    return [cut.m, skin.m]

def slice_(mats, r=1., h=.15, seed=0):
    e = .022; n = 26
    prof = [(r * k / n + 1e-4, 0) for k in range(n)] + [(r - e, 0), (r - e * .3, e * .3), (r, e)] + [(r, e + (h - 2 * e) * k / 4) for k in range(1, 5)] + [(r - e * .3, h - e * .3), (r - e, h)] + [(r * k / n + 1e-4, h) for k in range(n - 1, -1, -1)]
    o = lathe('slice', prof, 220, mats, lambda i: 0 if i < n or i > n + 6 else 1, .035, seed)
    for v in o.data.vertices:   # crumbly rim and a soft bend
        q = math.hypot(v.co.x, v.co.y); k = max(0, (q - r * .93) / (r * .07)); t = N.noise(v.co * 24 + Vector((seed * 5, 0, 0)))
        v.co.z += .006 * k * t + .02 * N.noise(v.co * 1.2 + Vector((seed * 3, 1, 0))); v.co.x *= 1 + .006 * k * t; v.co.y *= 1 + .006 * k * t
    return o

def salami():
    m = salami_mats(); L = 3.2
    prof = [(k / 26 + 1e-4, 0) for k in range(26)] + [(.985, 0), (1, .02)] + [(1, .02 + (L - .6) * k / 24) for k in range(1, 25)] + [(math.cos(a) * .42 + .58, L - .58 + math.sin(a) * .5) for a in np.linspace(.05, 1.5, 16)] + [(.6 * (1 - k / 8) + 1e-4, L - .08) for k in range(1, 9)]
    log = lathe('log', prof, 220, m, lambda i: 0 if i < 26 else 1, .02, 4); place(log, (1.25, .25, .98), (0, 90, 18))
    for i, (x, y, z, rx, ry) in enumerate([(-2.75, -.75, .0, 0, 0), (-1.9, -.68, .325, 1, 19), (-1.04, -.6, .33, -1, 19.5), (-.18, -.5, .335, 1, 20)]): place(slice_(m, .97, .27, i), (x, y, z), (rx, ry, 6))
    bpy.ops.mesh.primitive_plane_add(size=30); bpy.context.object.data.materials.append(wood())
    light((-3.5, -1.5, 5.5), 900, 1.5, (1, .96, .9)); light((4, -5, 4), 200, 4, (.9, .95, 1)); light((2, 5, 3), 120, 2, (1, .9, .8))
    shoot(OUT + '/salami.png', (-2.4, -9.6, 5.2), (.1, .1, .5), 62, (900, 620), fstop=1.4, sky=.6)

# ---------- grated cheese ----------
def strand(rng, length, w, h, n=22, m=10):
    """A bent strip with soft corners and thin ends, around the origin."""
    p = np.zeros(3); d = rng.random() * 6.28; pts = []; turn = rng.normal(0, .95); wob = rng.normal(0, 1.5); tilt = rng.normal(0, .14); ph = rng.random() * 6
    for i in range(n + 1):
        pts.append(p.copy()); t = i / n; d += (turn + wob * math.sin(t * 4 + ph)) / n * 1.25; p = p + np.array([math.cos(d), math.sin(d), tilt + .3 * math.sin(t * 5 + ph) * .5]) * length / n
    pts = np.array(pts); pts -= pts.mean(0); vs = []; tw = rng.normal(0, .8)
    for i, q in enumerate(pts):
        a = pts[min(i + 1, n)] - pts[max(i - 1, 0)]; a /= np.linalg.norm(a); side = np.cross([0, 0, 1], a); side /= np.linalg.norm(side) + 1e-9; up = np.cross(a, side)
        t = i / n; k = min(1, (min(t, 1 - t) * n / 1.6 + .30)) ** .6 * (1 + .13 * math.sin(t * 15 + ph) + .07 * math.sin(t * 31 + ph * 2)); r = tw * t
        s2, u2 = side * math.cos(r) + up * math.sin(r), up * math.cos(r) - side * math.sin(r)
        for j in range(m):
            b = 6.28318 * j / m; c, s = math.cos(b), math.sin(b); vs.append(q + (s2 * w * math.copysign(abs(c) ** .78, c) + u2 * h * math.copysign(abs(s) ** .78, s)) * k)
    f = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n) for j in range(m)] + [tuple(range(m))[::-1], tuple(n * m + j for j in range(m))]
    return np.array(vs), f

def cheese_mat():
    m = Mat('cheese', Roughness=.42, Emission_Color=(1, .70, .24, 1), Emission_Strength=.10, Subsurface_Weight=.45, Subsurface_Radius=(1, .8, .5), Subsurface_Scale=.03, IOR=1.42, Coat_Weight=.12, Coat_Roughness=.3)
    v = m.attr(); n = m.noise(14, 5); m.set(Base_Color=m.mix(m.ramp(n, (.35, 0.), (.7, .5)), m.mix(v, srgb(255, 222, 138), srgb(255, 240, 192)), srgb(255, 206, 104)), Normal=m.bump(m.noise(38, 5), .22, .01)); return m.m

def heap(n, R, H, seed, size=1.):
    rng = np.random.default_rng(seed); V, F, C = [], [], []; b = 0
    for i in range(n):
        lay = (i / n) ** .7; r = R * math.sqrt(rng.random()) * (1 - .12 * lay); a = rng.random() * 6.283; z = lay * H * (1 - (r / R) ** 2.4 * .8) + rng.random() * .03
        v, f = strand(rng, size * rng.uniform(.5, 1.5), size * rng.uniform(.034, .062), size * rng.uniform(.018, .030)); v = v + [r * math.cos(a), r * math.sin(a), z]
        V.append(v); F += [tuple(x + b for x in q) for q in f]; C += [rng.random()] * len(v); b += len(v)
    return mesh('cheese', np.concatenate(V), F, cheese_mat(), col=C)

def cheese():
    bowl = wood('bowl', (140, 72, 34), (196, 118, 62)); R = 2.05
    prof = [(1e-3, -.55), (1.2, -.55), (1.75, -.2), (R, .5), (R + .06, .58), (R + .17, .58), (R + .22, .48), (R + .05, -.2), (1.5, -.75), (1e-3, -.8)]; o = lathe('bowl', prof, 160, bowl, None, .006); o.modifiers.new('s', 'SUBSURF').render_levels = 2
    heap(1900, 1.9, 1.0, 5).location.z = -.02
    w = Mat('white', Roughness=.5, Base_Color=(.9, .9, .9)).m; bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, -.8)); bpy.context.object.data.materials.append(w)
    light((-4, 4, 6), 1000, 1.6, (1, .96, .9)); light((5, -2, 5), 260, 4, (.95, .97, 1))
    shoot(OUT + '/cheese.png', (0, -2.6, 11), (0, -.03, .2), 75, (800, 760), sky=.85, sky_col=(1, .97, .92))

# ---------- mechouia with tuna and olives ----------
def mechouia_mat():
    m = Mat('mechouia', Roughness=.34, Subsurface_Weight=.25, Subsurface_Radius=(.6, .8, .2), Subsurface_Scale=.05, Coat_Weight=1., Coat_Roughness=.06, Coat_IOR=1.47)
    h = m.attr(); n = m.noise(4.2, 8, .65, .4); f = m.noise(21, 7, .7); sk = m.cells(8.5, m.scaled((1, 1.9, 1)), 'Color')
    c = m.ramp(h, (.1, srgb(74, 64, 16)), (.45, srgb(108, 96, 28)), (.85, srgb(150, 134, 56))); c = m.mix(m.ramp(n, (.42, 0.), (.62, .6)), c, srgb(92, 94, 26)); c = m.mix(m.ramp(f, (.56, 0.), (.72, .4)), c, srgb(62, 54, 14)); c = m.mix(m.ramp(sk, (.80, 0.), (.98, .30)), c, srgb(150, 136, 56))
    m.set(Base_Color=c, Normal=m.bump(f, .22, .015, m.bump(m.noise(60, 5), .10, .006))); return m.m

def paste(sx, sy, res, mat, seed=0, amp=1.):
    nx, ny = int(sx * res), int(sy * res); V, C = [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y = (i / nx - .5) * sx, (j / ny - .5) * sy; p = Vector((x, y, seed)); w = p + .12 * Vector((N.noise(p * 3), N.noise(p * 3 + Vector((7, 0, 0))), 0))
            d, _ = N.voronoi(w * 3.6); d2, _ = N.voronoi(w * 8.5 + Vector((3, 1, 0))); lump = max(0, 1 - (d[0] / .62) ** 2) ** .7; sm = max(0, 1 - (d2[0] / .6) ** 2) ** .8
            keep = min(1, max(0, .8 + .9 * N.noise(p * 1.1 + Vector((4, 2, 0))))); z = .13 * lump * keep + .045 * sm * (.4 + .6 * keep) + .09 * N.fractal(p * 1.3, 1, 2, 4) + .008 * N.fractal(p * 11, 1, 2, 3)
            z = max(z, .01 + .45 * (z - .01))   # sauce fills the low places
            V.append((x, y, z * amp)); C.append(min(1, max(0, z * 3.2 + .12)))
    F = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
    return mesh('paste', V, F, mat, col=C)

def tuna_mat(name='tuna', lo=(164, 106, 90), md=(212, 162, 144), hi=(238, 206, 188)):
    m = Mat(name, Roughness=.42, Subsurface_Weight=.4, Subsurface_Radius=(1, .5, .35), Subsurface_Scale=.06, Coat_Weight=.35, Coat_Roughness=.2)
    h = m.attr(); n = m.noise(5, 6); g = m.noise(15, 8, .68, .15, m.scaled((.28, 2.6, 2.6)))
    c = m.ramp(h, (.12, srgb(*lo)), (.45, srgb(*md)), (.85, srgb(*hi))); c = m.mix(m.ramp(n, (.5, 0.), (.75, .5)), c, srgb(176, 120, 96)); c = m.mix(m.ramp(g, (.35, .55), (.55, 0.)), c, srgb(168, 108, 90))
    m.set(Base_Color=c, Normal=m.bump(g, 1., .05)); return m.m

def flake(mat, seed, sub=5):
    v, f = blob(sub); rng = np.random.default_rng(seed); s = np.array([rng.uniform(.8, 1.3), rng.uniform(.5, .8), rng.uniform(.32, .55)]); out, C = [], []; off = Vector(rng.random(3) * 50)
    for p in v:
        q = np.sign(p) * np.abs(p) ** .62 * s; b = Vector(q) * 1.6 + off; lay = q[1] * 3.4 + q[2] * 2.2 + .9 * N.noise(b * .8)   # muscle layers
        saw = lay % 1; step = saw ** 2.2; fib = N.noise(Vector((q[0] * 1.5, q[1] * 13, q[2] * 13)) + off); rag = N.fractal(b * 1.3, 1, 2, 4)
        r = 1 + .16 * step + .035 * fib + .36 * rag; o = q * r; o[0] += .16 * N.noise(Vector((q[1] * 5, q[2] * 5, 3)) + off) * np.sign(q[0]) * min(1, abs(q[0])); out.append(o); C.append(min(1, max(0, .42 + .45 * step + .35 * fib + .5 * rag)))
    return mesh('tuna', out, f, mat, col=C)

def olive_mat():
    m = Mat('olive', Roughness=.22, Coat_Weight=.8, Coat_Roughness=.1, Subsurface_Weight=.05, Subsurface_Scale=.05)
    n = m.noise(3, 5); s = m.ramp(m.cells(26), (.04, 1.), (.1, 0.)); m.set(Base_Color=m.mix(m.math('MULTIPLY', s, .5), m.mix(n, srgb(20, 19, 26), srgb(44, 40, 52)), srgb(96, 90, 100)), Roughness=m.ramp(m.noise(7, 5), (.3, .34), (.75, .56)), Normal=m.bump(m.noise(5, 4), .35, .03, m.bump(m.noise(40, 5, .7), .3, .012))); return m.m

def olive(mat, seed):
    v, f = blob(5); off = Vector((seed * 7, 1, 2)); out = []
    for p in v:
        k = 1 + .035 * N.noise(Vector(p) * 1.3 + off); r = math.hypot(p[0], p[1]); dent = .10 * math.exp(-(r / .16) ** 2) if p[2] > 0 else 0; out.append((p[0] * k * .8, p[1] * k * .8, (p[2] * k - dent) * 1.02))
    return mesh('olive', out, f, mat)

def mechouia():
    o = paste(8.4, 6.4, 62, mechouia_mat()); rng = np.random.default_rng(3); seed = Mat('seed', Roughness=.3, Base_Color=srgb(196, 172, 96), Subsurface_Weight=.4, Subsurface_Scale=.04, Coat_Weight=.8, Coat_Roughness=.1).m
    from mathutils.bvhtree import BVHTree
    bvh = BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get()); z = lambda x, y: (bvh.ray_cast(Vector((x, y, 5)), Vector((0, 0, -1)))[0] or Vector((0, 0, 0))).z
    v, f = blob(2)
    for i in range(26):
        x, y = rng.uniform(-4, 4), rng.uniform(-3, 3); place(mesh('seed', v * [.055, .042, .016], f, seed), (x, y, z(x, y) + .006), (rng.uniform(-25, 25), rng.uniform(-25, 25), rng.random() * 360))
    t = tuna_mat()
    for i in range(58):
        r = 1.25 * math.sqrt(rng.random()); a = rng.random() * 6.28; x, y = .5 + r * 1.25 * math.cos(a), -.15 + r * .8 * math.sin(a); s = rng.uniform(.10, .34); place(flake(t, i), (x, y, z(x, y) + .10 + .34 * (1 - r / 1.25) * rng.random()), (rng.uniform(-40, 40), rng.uniform(-35, 35), rng.random() * 360), s)
    om = olive_mat()
    for i, (x, y, h, rx) in enumerate([(.75, .1, .62, 80), (-2.7, 1.5, .18, 75), (2.3, 1.15, .18, 82), (-1.5, -1.6, .18, 70)]): place(olive(om, i), (x, y, z(x, y) + h * .9), (rx, 10 * i, 40 + 70 * i), .40)
    light((-3, 4.5, 6), 900, 1.8, (1, .97, .92)); light((4, -4, 6), 160, 4, (.92, .96, 1))
    shoot(OUT + '/mechouia.png', (0, -5.2, 7.6), (0, -.1, .1), 62, (900, 680), fstop=2, sky=.5)

# ---------- mlewi: thin layers, leopard toasting, squeezed far end ----------
L, TH, PITCH, TURNS, OUTER, SLANT = 5.0, .029, .034, 4.35, 3.75, .42   # SLANT: the edge of the bread crosses the roll diagonally
def bread_mats():
    m = Mat('bread', Subsurface_Weight=.12, Subsurface_Radius=(1, .6, .3), Subsurface_Scale=.05); uv = m.node('UVMap', 0, {'uv_map': 'UVMap'}); M = m.math
    soft = m.node('VectorMath', 0, {'operation': 'ADD'}, i0=uv, i1=m.node('VectorMath', 0, {'operation': 'MULTIPLY'}, i0=m.node('TexNoise', 1, Vector=uv, Scale=2.6, Detail=5.), i1=(.16, .16, .16))); m.co = soft
    con = m.attr(); oil = m.attr('oil'); cloud = m.noise(.75, 4, .5, .3); patch = m.noise(2.3, 5, .55, .3); fine = m.noise(9, 8, .68); grain = m.noise(46, 6, .7)
    def spots(scale, size, few):
        """Round toasted spots of random size, soft at the edge."""
        d = m.cells(scale); rnd = m.node('SeparateColor', 0, i0=m.cells(scale, out='Color')); rad_ = M('MULTIPLY', m.ramp(rnd, (few, 0.), (1., 1.)), size); return m.ramp(M('SUBTRACT', M('ADD', rad_, M('MULTIPLY', fine, .16)), M('ADD', d, .08)), (0., 0.), (.20, 1.))
    s1, s2, s3 = spots(2.1, .56, .22), spots(4.6, .60, .12), spots(10.5, .52, .30)
    where = M('ADD', M('MULTIPLY', cloud, .85), M('ADD', M('MULTIPLY', patch, .42), M('MULTIPLY', con, .34)))   # where the roll lay on the plate
    warm = m.ramp(where, (.56, 0.), (.90, 1.)); near = m.ramp(where, (.50, .10), (.76, 1.))
    heat = M('ADD', M('MULTIPLY', warm, .36), M('ADD', M('MULTIPLY', M('SUBTRACT', fine, .5), .62), M('ADD', M('MULTIPLY', M('MULTIPLY', s1, near), .40), M('ADD', M('MULTIPLY', M('MULTIPLY', s2, near), .36), M('MULTIPLY', M('MULTIPLY', s3, near), .26)))))
    heat = M('ADD', heat, M('ADD', .14, M('MULTIPLY', M('SUBTRACT', grain, .5), .10)))
    c = m.ramp(heat, (.0, srgb(252, 230, 186)), (.16, srgb(247, 214, 160)), (.32, srgb(230, 176, 104)), (.46, srgb(188, 118, 48)), (.60, srgb(134, 68, 25)), (.76, srgb(82, 36, 17)), (.94, srgb(36, 18, 13)))
    c = m.mix(M('MULTIPLY', oil, .62), c, m.mix(patch, srgb(196, 108, 42), srgb(234, 166, 92)))
    blister = M('ADD', M('MULTIPLY', M('ADD', s2, s1), .45), M('MULTIPLY', fine, .8)); wr = m.noise(3.2, 5, .6, .5, m.node('Mapping', Vector=uv, Scale=(2.6, .55, 1.)))
    m.set(Base_Color=c, Roughness=m.ramp(heat, (.1, .58), (.5, .42), (.85, .34)), Normal=m.bump(blister, .65, .045, m.bump(wr, .45, .05, m.bump(grain, .35, .010))))
    e = Mat('dough', Roughness=.6, Subsurface_Weight=.4, Subsurface_Radius=(1, .7, .4), Subsurface_Scale=.06); e.co = e.node('UVMap', 0, {'uv_map': 'UVMap'}); n = e.noise(3.2, 6, .7)
    e.set(Base_Color=e.ramp(n, (.30, srgb(250, 222, 172)), (.46, srgb(236, 184, 112)), (.58, srgb(200, 122, 50)), (.70, srgb(122, 60, 22))), Normal=e.bump(e.noise(14, 6, .7), .7, .02)); return [m.m, e.m]

def rad(t):
    if t <= OUTER: return 1 - PITCH * t
    k = (t - OUTER) / (TURNS - OUTER); return (1 - PITCH * OUTER) * (1 - .50 * (k * k * (3 - 2 * k) * .6 + k * .4))
def warp(a, r, y, sd):
    c, s = math.cos(a), math.sin(a); f = lambda v: math.copysign(abs(v) ** .9, v); P = Vector((c * 1.1 + sd, s * 1.1, y * .55))
    w = 1 + .07 * N.noise(P) + .035 * N.noise(P * 2.3) - .16 * max(0, N.noise(Vector((c * 1.6 + sd, s * 1.6 + 5, y * 1.3 + c))) - .1)
    k = max(0, (y - (L - 1.25)) / 1.25) ** 1.5; x, z = f(c) * r * w * (1.10 + .10 * k), f(s) * r * w * .84 * (1 - .34 * k)
    ruf = k * (.09 * math.sin(a * 3 + sd) + .42 * N.noise(Vector((c * 1.5 + sd, s * 1.5, y * .7 + r * 2.2)))) * r; return Vector((x * (1 + ruf * .6), y + .5 * k * N.noise(Vector((c * 1.3, s * 1.3 + sd, 2 + r * 5))), z + ruf * .75 - .08 * k))

def bread(mats, sd):
    nt, ny = int(TURNS * 280), 220; T0 = math.radians(215); V, UV, C, F, IX = [], [], [], [], []
    arc = np.cumsum([0] + [2 * math.pi * rad(i / nt * TURNS) * TURNS / nt for i in range(nt)])
    def pt(i, j, o):
        t = i / nt * TURNS; a = T0 - 2 * math.pi * t; y0 = .018 * N.noise(Vector((t * 9, sd, 1))) + .035 * N.noise(Vector((t * 2, sd, 7))); y = y0 + (L - y0) * j / ny
        bubble = .030 * max(0, N.noise(Vector((arc[i] * 3.2, y * 3.2, sd + 20)))) ** 1.3 + .010 * N.noise(Vector((arc[i] * 9, y * 9, sd))); loose = .05 * max(0, 1 - t / .10) ** 2 * max(0, .4 + N.noise(Vector((y * 1.4, sd, 3))))
        th = TH * min(1, .35 + t * 6) * (1 + .3 * N.noise(Vector((t * 8, y, 2)))); return a, y, warp(a, rad(t) + loose + (bubble if o > 0 else 0) + o * th / 2, y, sd)
    for o in (1, -1):
        for i in range(nt + 1):
            for j in range(ny + 1):
                a, y, p = pt(i, j, o); V.append(p); UV.append((arc[i] + sd * 3, y + (0 if o > 0 else 30))); C.append(max(0, abs(math.sin(a)) ** 1.5) if o > 0 else .1)
    n1 = (nt + 1) * (ny + 1); q = lambda i, j: i * (ny + 1) + j
    for i in range(nt):
        for j in range(ny):
            f = (q(i + 1, j), q(i + 1, j + 1), q(i, j + 1), q(i, j)); F.append(f); IX.append(0); F.append(tuple(n1 + x for x in f[::-1])); IX.append(0)
    for j0 in (0, ny):   # cut edges, softly rounded
        b = len(V)
        for i in range(nt + 1):
            A, B = V[q(i, j0)], V[n1 + q(i, j0)]
            for s in (0, .25, .5, .75, 1): p = A.lerp(B, s); p = p + Vector((0, (-1 if j0 == 0 else 1) * .022 * math.sin(s * math.pi), 0)); V.append(p); UV.append((arc[i], s)); C.append(0)
        for i in range(nt):
            for k in range(4): F.append((b + i * 5 + k, b + i * 5 + k + 1, b + i * 5 + k + 6, b + i * 5 + k + 5)); IX.append(1)
    for j in range(ny): F.append((q(0, j), n1 + q(0, j), n1 + q(0, j + 1), q(0, j + 1))); IX.append(0)
    o = mesh('bread', V, F, mats, IX, col=C); u = o.data.uv_layers.new(name='UVMap'); vi = np.zeros(len(o.data.loops), 'i'); o.data.loops.foreach_get('vertex_index', vi); u.data.foreach_set('uv', np.array(UV, 'f')[vi].ravel()); return o

def cut(o, y):
    """Slices a piece at the cut, like the knife did."""
    import bmesh
    bpy.context.view_layer.update(); bm = bmesh.new(); bm.from_mesh(o.data); bm.transform(o.matrix_world); o.matrix_world = Matrix()
    r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, y, 0), plane_no=(0, -1, 0), clear_outer=True); ed = [e for e in r['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
    if ed: bmesh.ops.holes_fill(bm, edges=ed, sides=0)
    bm.to_mesh(o.data); bm.free(); return o

def slab(mat, r, a0, a1, th, sd, sy=.8, ly=1.6):
    """A slice of salami or omelette, bent along the roll."""
    V, F = [], []; n, m = 70, 24; ring = [(0, 1), (1, 1), (1, -1), (0, -1)]
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n; e = min(1, min(i, n - i) / 3 + .25)
        for j in range(m):
            b = 6.2832 * j / m; y = -.3 + ly * (.5 + .5 * math.copysign(abs(math.cos(b)) ** .3, math.cos(b))); o = math.copysign(abs(math.sin(b)) ** .5, math.sin(b)) * th / 2 * e
            R = r + o + .10 * r * N.noise(Vector((a * 1.5, y, sd))) + .02 * min(1, r * 1.6) * N.noise(Vector((a * 6, y * 3, sd))); V.append((math.cos(a) * R * 1.1, y, math.sin(a) * R * sy))
    F = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n) for j in range(m)] + [tuple(range(m))[::-1], tuple(n * m + j for j in range(m))]
    return mesh('slab', V, F, mat)

def strip(mat, rng, l, w, h):
    """A little stick of salami: cut with a knife, so flat sides, clear corners and a slight bend."""
    n, m = 10, 20; V = []; bend = rng.uniform(-.05, .05) * l; tw = rng.uniform(-.25, .25); ph = rng.random() * 50
    for i in range(n + 1):
        s = i / n; k = 1 - .10 * (i in (0, n)); r = tw * (s - .5)
        for j in range(m):
            b = 6.28318 * (j + .5) / m; c, q = math.cos(b), math.sin(b); g = max(abs(c), abs(q)); u, v = c / g * (1 - .12 * abs(q / g) ** 6), q / g * (1 - .12 * abs(c / g) ** 6); u, v = u * w * k, v * h * k; x = (s - .5) * l
            p = Vector((x, u * math.cos(r) - v * math.sin(r) + bend * 4 * (s - .5) ** 2, u * math.sin(r) + v * math.cos(r))); V.append(p + Vector((0, N.noise(p * 7 + Vector((ph, 0, 0))), N.noise(p * 7 + Vector((0, ph, 0))))) * .005)
    F = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n) for j in range(m)] + [tuple(range(m))[::-1], tuple(n * m + j for j in range(m))]
    return mesh('strip', V, F, mat)

def half(mats, f, sd, lite=False):
    parts = [] if lite else [bread(mats, sd)]; rng = np.random.default_rng(int(sd * 10) + 1); A = math.radians
    def keep(o, y=None): parts.append(cut(o, rng.uniform(-.01, .06) if y is None else y)); return o
    res = 150; V, C, F = [], [], []
    for j in range(res + 1):
        for i in range(res + 1):
            x, z = (i / res * 2 - 1), (j / res * 2 - 1); d = max(abs(x), abs(z)); h = math.hypot(x, z) or 1; x, z = x * d / h, z * d / h; p = Vector((x * 2.6, z * 2.6, sd)); b = N.fractal(p, 1, 2, 5); vd, _ = N.voronoi(p * 1.9); lump = max(0, 1 - (vd[0] / .62) ** 2) ** .6
            hole = max(0, N.noise(p * 2.2 + Vector((5, 1, 0))) - .40) * .7; V.append((x * 1.02, .03 - .018 * lump - .05 * b + hole * .8, z * .79)); C.append(min(1, max(0, .62 + b * .75 - hole * 1.4)))
    F = [(j * (res + 1) + i, j * (res + 1) + i + 1, (j + 1) * (res + 1) + i + 1, (j + 1) * (res + 1) + i) for j in range(res) for i in range(res)]; parts.append(mesh('base', V, F, f['base'], col=C))
    def arc(k, r, a, b, th, x=0., z=0., y=None, sy=.8): keep(place(slab(f[k], r, A(a), A(b), th, sd + r, sy), (x, 0, z)), y)
    arc('egg', .72, 345, 438, .17, y=-.02); arc('egg', .44, 235, 330, .13, .10, -.08, -.02)
    for x, z, s, sq in ((.12, .30, .26, 3), (-.02, -.14, .24, 8), (.44, -.04, .25, 14), (-.56, -.20, .20, 21), (.30, -.36, .17, 27), (-.42, .20, .15, 31), (.16, .04, .17, 35), (-.26, -.02, .15, 41), (.56, -.30, .15, 44), (-.10, .46, .16, 47), (-.74, .06, .13, 52), (.34, .46, .14, 55)): keep(place(flake(f['tuna2'], sq, 5), (x, .04, z), tuple(rng.uniform(0, 360, 3)), s), rng.uniform(-.09, -.02))
    for i in range(38):   # salami, chopped: most lie flat across the cut, some show their square end
        a = i * 2.4 + rng.normal(0, .08); q = .80 * math.sqrt((i + .5) / 38); flat = i % 4 != 0; s = strip(f['salami'], rng, rng.uniform(.17, .31), rng.uniform(.027, .036), rng.uniform(.020, .026))
        turn_ = (90 + rng.uniform(-8, 8), rng.uniform(0, 360), rng.uniform(-5, 5)) if flat else (rng.uniform(-25, 25), rng.uniform(0, 360), 90 + rng.uniform(-30, 30)); keep(place(s, (q * math.cos(a), rng.uniform(-.06, .02) if flat else .06, q * .77 * math.sin(a)), turn_), -.12 if flat else rng.uniform(-.08, -.03))
    for i in range(16):
        a, q = rng.random() * 6.28, .74 * math.sqrt(rng.random()); keep(place(flake(f['tuna2'], i + int(sd * 100), 4), (q * math.cos(a), .04, q * .74 * math.sin(a)), tuple(rng.uniform(0, 360, 3)), rng.uniform(.05, .11)), rng.uniform(-.05, .02))
    for i in range(9):
        v, g = strand(rng, rng.uniform(.16, .32), .030, .020); a, q = rng.random() * 6.28, .70 * math.sqrt(rng.random()); keep(place(mesh('c', v, g, f['cheese'], col=[rng.random()] * len(v)), (q * math.cos(a), -.01, q * .74 * math.sin(a)), (rng.uniform(-30, 30) + 90, rng.uniform(0, 360), 0)), -.07)
    for x, z in ((-.18, -.40), (.62, .24)): keep(place(olive(f['olive'], x), (x, .10, z), (20, 60 * x, 40), .13), -.01)
    if lite: return parts
    e = bpy.data.objects.new('half', None); bpy.context.scene.collection.objects.link(e)
    for p in parts: p.parent = e
    return e

def fill_mats():
    b = Mat('base', Roughness=.34, Subsurface_Weight=.2, Subsurface_Scale=.05); h = b.attr(); n = b.noise(1.9, 6, .6, .4); g = b.noise(2.3, 5, .6, .5, b.scaled((1, 1, 1.4))); k = b.noise(13, 7, .7)
    melt = b.ramp(h, (.0, srgb(120, 52, 14)), (.30, srgb(206, 112, 34)), (.60, srgb(238, 168, 66)), (.90, srgb(252, 212, 124))); red = b.ramp(h, (.1, srgb(96, 20, 8)), (.8, srgb(206, 62, 22))); green = b.ramp(h, (.1, srgb(44, 40, 10)), (.8, srgb(128, 122, 42)))
    c = b.mix(b.ramp(n, (.56, 0.), (.63, 1.)), melt, red); c = b.mix(b.ramp(g, (.57, 0.), (.63, 1.)), c, green); c = b.mix(b.ramp(k, (.55, 0.), (.75, .45)), c, srgb(150, 66, 20)); b.set(Base_Color=c, Normal=b.bump(k, .6, .03))
    eg = Mat('egg', Roughness=.5, Subsurface_Weight=.4, Subsurface_Radius=(1, .7, .3), Subsurface_Scale=.06); k = eg.noise(8, 6); eg.set(Base_Color=eg.ramp(k, (.3, srgb(236, 166, 66)), (.5, srgb(246, 204, 110)), (.7, srgb(255, 238, 196))), Normal=eg.bump(eg.noise(18, 6, .7), .7, .03))
    return dict(base=b.m, salami=salami_mats(.18)[0], egg=eg.m, tuna=tuna_mat(), tuna2=tuna_mat('tuna2', (186, 124, 78), (236, 194, 146), (252, 232, 200)), cheese=cheese_mat(), olive=olive_mat(), green=mechouia_mat())

def mlewi():
    f = fill_mats(); m = bread_mats()
    place(half(m, f, .3), (-2.9, -1.15, .80), (0, 2, -80)); place(half(m, f, 1.7), (-.75, .25, 2.0), (-15, -8, -20))
    bpy.ops.mesh.primitive_plane_add(size=40); bpy.context.object.data.materials.append(wood('board', (58, 32, 18), (112, 68, 38)))
    w = Mat('wall', Roughness=.9, Base_Color=srgb(58, 30, 24)).m; bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 14, 0), rotation=(math.pi / 2, 0, 0)); bpy.context.object.data.materials.append(w)
    light((-4.5, -3.5, 6), 900, 1.8, (1, .95, .87), (0, 0, 1)); light((4.5, 4, 4.5), 560, 1.5, (1, .93, .84), (0, 0, 1)); light((4, -7, 3), 170, 4, (.95, .97, 1), (0, 0, 1))
    shoot(OUT + '/mlewi.png', (-1.9, -13.4, 5.2), (-.35, -.35, 1.2), 74, (1200, 760), 200, fstop=1.0, sky=.4, sky_col=(1, .93, .86))

if __name__ == '__main__':
    for n in sys.argv[sys.argv.index('--') + 1:]: reset(); globals()[n](); print('DONE', n)
