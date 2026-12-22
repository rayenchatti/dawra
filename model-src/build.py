"""Rolled mleoui. blender -b -P build.py -- <out folder>"""
import math, os, random, sys
here = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [here, os.path.join(here, '..', '..', '..', 'blender')]
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree
import studio_lib as s
import time
START = time.time()
def log(*a): print('CHECK', f'{time.time() - START:6.1f}s', *a, flush=True)
from shape import *

out = s.output_path(); os.makedirs(out, exist_ok=True)
s.fresh(); scene = bpy.context.scene
PITCH, THICK, HALF = .0235, .021, LENGTH / 2
TH0 = math.radians(-8)     # where the loose flap sits

# ---------- shape of the roll ----------
def radius(t):
    if t <= OUTER:
        return RADIUS - PITCH * t
    k = (t - OUTER) / (TURNS - OUTER)
    return (RADIUS - PITCH * OUTER) * (1 - .60 * (k * k * (3 - 2 * k) * .5 + k * .5))

def warp(a, r, y):
    """Turn a clean angle, radius and length into a hand-made roll."""
    c, sn = math.cos(a), math.sin(a)
    n = noise.noise(Vector((c * 1.1, sn * 1.1, y * 1.9 + 5)))
    n2 = noise.noise(Vector((c * 2.6 + 9, sn * 2.6, y * 4.5 + 1.5 * a / 6.28)))
    crease = max(0, noise.noise(Vector((c * 2 + 3, sn * 2, y * 2.2 + c * 1.2 + 20))) - .12)
    r *= 1 + .075 * n + .030 * n2 - .10 * crease
    x, z = r * c * 1.09, r * sn * .93
    floor = -.205
    if z < floor: z = floor + (z - floor) * .25
    return Vector((x + .025 * math.sin(y * 2.1 + .6), y, z + .010 * math.sin(y * 3 + 1)))

def ply(t, y, off):
    a = TH0 - 2 * math.pi * t
    thin = min(1, .45 + t / .05 * .55)                        # the loose flap gets thinner
    thick = THICK * thin * (1 + .35 * noise.noise(Vector((t * 9, y * 3, 2))))
    loose = .016 * max(0, 1 - t / .06) ** 2 * max(0, noise.noise(Vector((y * 2.3, 4, 1))) + .25)
    return warp(a, radius(t) - (1 - thin) * THICK / 2 + loose + off * thick / 2, y)

def end_y(t, side):
    a = TH0 - 2 * math.pi * t
    w = noise.noise(Vector((math.cos(a) * 1.8, math.sin(a) * 1.8, t * .9 + side * 7)))
    f = noise.noise(Vector((t * 24, side * 3, 1)))
    return side * (HALF - .03 + .045 * w + .012 * f - (.025 if t > OUTER else 0))

verts, faces, uvs = [], [], []
def grid(ts, ys, off, uvf, flip):
    """ys(t) gives the list of positions along the roll"""
    base = len(verts); m = None
    for t in ts:
        row = ys(t); m = len(row)
        for j, (y, o) in enumerate(row):
            verts.append(ply(t, y, o if off is None else off)); uvs.append(uvf(t, y, j / (m - 1)))
    for i in range(len(ts) - 1):
        for j in range(m - 1):
            q = [base + i * m + j, base + (i + 1) * m + j, base + (i + 1) * m + j + 1, base + i * m + j + 1]
            faces.append(q if flip else q[::-1])

lin = lambda a, b, n: [a + (b - a) * i / (n - 1) for i in range(n)]
sheet_uv = lambda t, y, j: (turn_to_u(t), 1 - (min(max(y, -HALF), HALF) + HALF) / LENGTH * SHEET)
DEEP = .24
tsO, tsI = lin(0, OUTER, 92), lin(OUTER, TURNS, 44)
grid(tsO, lambda t: [(y, 1) for y in lin(end_y(t, -1), end_y(t, 1), 58)], None, sheet_uv, True)
for side in (-1, 1):
    run = lambda t, o, n=6: [(y, o) for y in lin(end_y(t, side), side * (HALF - DEEP), n)]
    grid(tsI, lambda t: run(t, 1), None, sheet_uv, side < 0)
    grid(tsO + tsI[1:], lambda t: run(t, -1), None, sheet_uv, side > 0)
    # cut edge, slightly rounded
    edge_uv = lambda t, y, j: (t / TURNS, (1 - SHEET) * (.08 + .84 * j))
    def rim(t):
        e = end_y(t, side)
        b = side * .007 * min(1, t / .01)
        return [(e, 1), (e + b * .7, .62), (e + b, 0), (e + b * .7, -.62), (e, -1)]
    grid(tsO + tsI[1:], rim, None, edge_uv, side < 0)
    # inner end of the spiral
    base = len(verts)
    for y in lin(end_y(TURNS, side), side * (HALF - DEEP), 6):
        for k, o in enumerate((1, 0, -1)):
            v = ply(TURNS + (.004 if k == 1 else 0), y, o); verts.append(v); uvs.append((abs(y) * .5, (1 - SHEET) * (.1 + .4 * k)))
    for i in range(5):
        for k in range(2):
            q = [base + i * 3 + k, base + i * 3 + k + 1, base + i * 3 + k + 4, base + i * 3 + k + 3]
            faces.append(q[::-1] if side < 0 else q)
# edge of the loose flap
base = len(verts)
ys = lin(end_y(0, -1), end_y(0, 1), 58)
for y in ys:
    for k, (o, dt) in enumerate(((1, 0), (.6, 0 if y in (ys[0], ys[-1]) else -.003), (-.6, 0 if y in (ys[0], ys[-1]) else -.003), (-1, 0))):
        verts.append(ply(dt, y, o)); uvs.append(((y + HALF) / LENGTH, (1 - SHEET) * (.1 + .27 * k)))
for i in range(57):
    for k in range(3):
        faces.append([base + i * 4 + k, base + i * 4 + k + 1, base + i * 4 + k + 5, base + i * 4 + k + 4])

me = bpy.data.meshes.new('bread'); me.from_pydata(verts, [], faces); me.update()
uvl = me.uv_layers.new(name='UVMap')
for l in me.loops: uvl.data[l.index].uv = uvs[l.vertex_index]
bread = bpy.data.objects.new('bread', me); scene.collection.objects.link(bread)
for p in me.polygons: p.use_smooth = True
# check that the outside faces look outwards
wrong = sum(1 for p in me.polygons[:91 * 57] if p.normal.dot(Vector((p.center.x, 0, p.center.z))) < 0)
log('outside faces turned wrong:', wrong, 'of', 91 * 57)

bm = bmesh.new(); bm.from_mesh(me); turned = {'rim': 0, 'inside': 0, 'flap': 0}
for f in bm.faces:
    c = f.calc_center_median(); uv_v = sum(uvs[v.index][1] for v in f.verts) / len(f.verts)
    if f.index < 91 * 57: continue
    if uv_v < (1 - SHEET) and abs(c.y) > HALF - .12 and abs(f.normal.y) > .5:
        if f.normal.y * c.y < 0: f.normal_flip(); turned['rim'] += 1
bm.to_mesh(me); bm.free(); me.update(); log('faces turned round', turned)

# ---------- materials ----------
def lin_rgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*[x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c], 1)

def image_material(name, files):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    def img(p, data):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(p); n.image.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return n
    c = img(files[0], False); nt.links.new(c.outputs[0], b.inputs['Base Color'])
    nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 1
    nt.links.new(img(files[1], True).outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], b.inputs['Normal'])
    sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(img(files[2], True).outputs[0], sep.inputs[0])
    nt.links.new(sep.outputs['Green'], b.inputs['Roughness']); nt.links.new(sep.outputs['Blue'], b.inputs['Metallic'])
    return m
T = lambda n: os.path.join(here, 'tex', n)
bread.data.materials.append(image_material('bread', [T('bread_color.png'), T('bread_normal.png'), T('bread_orm.png')]))

def food(name, ramp, scale, rough, bump=.3, stain=.35, bump_scale=60, stretch=None, yolk=False):
    """Procedural food, only used to bake. stain = how much harissa oil got on it"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes.new, nt.links.new
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value = rough
    co = N('ShaderNodeAttribute'); co.attribute_name = 'rest'; ob = co.outputs['Vector']
    if stretch:
        mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; L(ob, mp.inputs[0]); src = mp.outputs[0]
    else: src = ob
    n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 6; L(src, n.inputs['Vector'])
    r = N('ShaderNodeValToRGB'); e = r.color_ramp.elements
    while len(e) < len(ramp): e.new(.5)
    for i, h in enumerate(ramp): e[i].position = .3 + .4 * i / max(1, len(ramp) - 1); e[i].color = lin_rgb(h)
    L(n.outputs[0], r.inputs[0]); colour = r.outputs[0]
    if yolk:
        d = N('ShaderNodeVectorMath'); d.operation = 'LENGTH'; L(ob, d.inputs[0])
        add = N('ShaderNodeMath'); add.operation = 'MULTIPLY_ADD'; add.inputs[1].default_value = .022; L(n.outputs[0], add.inputs[0]); L(d.outputs['Value'], add.inputs[2])
        yr = N('ShaderNodeValToRGB'); ye = yr.color_ramp.elements
        for _ in range(3): ye.new(.5)
        for i, (p, h) in enumerate(((0, '#eccf86'), (.092, '#e6c06a'), (.119, '#cfa555'), (.131, '#eae2cf'), (1, '#f3ecdc'))): ye[i].position = p; ye[i].color = lin_rgb(h)
        L(add.outputs[0], yr.inputs[0]); colour = yr.outputs[0]
    geo = N('ShaderNodeNewGeometry'); sn = N('ShaderNodeTexNoise'); sn.inputs['Scale'].default_value = 13; sn.inputs['Detail'].default_value = 7; L(geo.outputs['Position'], sn.inputs['Vector'])
    sr = N('ShaderNodeValToRGB'); sr.color_ramp.elements[0].position = .46; sr.color_ramp.elements[1].position = .68
    sr.color_ramp.elements[1].color = (stain, stain, stain, 1); L(sn.outputs[0], sr.inputs[0])
    mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; L(sr.outputs[0], mx.inputs[0]); L(colour, mx.inputs[6]); mx.inputs[7].default_value = lin_rgb('#d9662a'); L(mx.outputs[2], b.inputs['Base Color'])
    bn = N('ShaderNodeTexNoise'); bn.inputs['Scale'].default_value = bump_scale; bn.inputs['Detail'].default_value = 5; L(src, bn.inputs['Vector'])
    bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .006; L(bn.outputs[0], bp.inputs['Height']); L(bp.outputs[0], b.inputs['Normal'])
    return m

M_egg = food('egg', ['#f8f3e6', '#efe6cf'], 12, .36, .25, .55, 55, yolk=True)
M_yolk = food('yolk', ['#dcae58', '#eecb7c', '#f6e2ae'], 34, .92, 1, .25, 120)
M_fish = food('tuna', ['#b08a66', '#d2b08a', '#e8d4b4'], 16, .55, 1, .5, 40, stretch=(.8, 9, 9))
M_green = food('pepper', ['#2f3a1a', '#5a6a2c', '#8a8a45'], 14, .42, .6, .5, 60)
M_red = food('harissa', ['#94301a', '#c05a2a', '#d98848'], 40, .42, 1, 0, 110)

# ---------- pieces of filling ----------
tex = bpy.data.textures.new('lumps', 'CLOUDS'); tex.noise_scale = .05; tex.noise_depth = 3
def finish(bm, name, mat, voxel, lumps):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(mat)
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o)
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel; r.use_smooth_shade = True
    sm = o.modifiers.new('s', 'SMOOTH'); sm.factor = .5; sm.iterations = 3
    d = o.modifiers.new('d', 'DISPLACE'); d.texture = tex; d.strength = lumps; d.mid_level = .5; d.texture_coords = 'GLOBAL'
    return o

def egg_piece(rnd, centre_dir, size):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1)
    for v in bm.verts: v.co = Vector((v.co.x * .19, v.co.y * .19, v.co.z * (.235 if v.co.z > 0 else .205)))
    f = Vector(centre_dir).normalized(); p = f.orthogonal().normalized(); p.rotate(Matrix.Rotation(rnd.uniform(0, 6.28), 3, f))
    c = f * .03 + p * rnd.uniform(.085, .145)          # the yolk's edge crosses the visible cut
    for k in range(5):
        side_n = p.copy(); side_n.rotate(Matrix.Rotation(k * 1.57 + rnd.uniform(-.5, .5), 3, f))
        n = (side_n - f * rnd.uniform(-.15, .35)).normalized() if k else f
        g = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=g, plane_co=c + n * size * (rnd.uniform(.7, 1.15) if k else .1), plane_no=n, clear_outer=True)
        bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary])
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    return finish(bm, 'egg', M_egg, .0035, .024), c, f

def place(o, pos, rot, pivot=Vector()):
    o.matrix_world = Matrix.Translation(pos) @ rot.to_matrix().to_4x4() @ Matrix.Translation(-pivot)

def blob(rnd, mat, size, stretch=(1, 1, 1), lumps=.02, voxel=.004):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
    sd = rnd.random() * 50
    for v in bm.verts:
        k = 1 + .45 * noise.noise(v.co * 1.4 + Vector((sd, 0, 0)))
        v.co = Vector([v.co[i] * size * stretch[i] * k for i in range(3)])
    return finish(bm, mat.name, mat, voxel, lumps)

def strip(rnd, size):
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=20, y_segments=10, size=1)
    bend = rnd.uniform(.8, 1.7)
    for v in bm.verts:
        x, y = v.co.x * size, v.co.y * size * .45; a = x / size * bend
        v.co = Vector((math.sin(a) * size / bend, y, (1 - math.cos(a)) * size / bend + .01 * noise.noise(v.co * 2)))
    g = bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.009)
    return finish(bm, 'pepper', M_green, .003, .016)

def inner_radius(a):
    """Middle of the sheet that closes the filling, at this angle."""
    t = ((TH0 - a) / (2 * math.pi)) % 1
    return radius(t + 1 if t < OUTER - 1 else t) - .002

def filling(side, seed):
    rnd = random.Random(seed); pieces = []
    Y = side * (HALF - .062)
    def at(a, k, depth=0):
        r = inner_radius(a) * k; p = warp(a, r, side * HALF); p.y = Y + side * depth; return p
    def spin(): return Euler([rnd.uniform(0, 6.28) for _ in range(3)])
    ang = rnd.uniform(-.4, .4)
    # large egg pieces first, cut faces towards the viewer
    for a, k, sz, d in ((-.5, .60, .088, .016), (1.35, .66, .078, .010), (3.3, .64, .080, .018), (4.5, .72, .062, .006), (.45, .76, .052, .022), (2.35, .74, .056, .004), (5.2, .25, .050, .012)):
        o, c, f = egg_piece(rnd, (rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, .6)), sz)
        face = f.to_track_quat('Y' if side > 0 else '-Y', 'Z').to_matrix().inverted().to_euler()
        tilt = Euler((rnd.uniform(-.35, .35), rnd.uniform(0, 6.28), rnd.uniform(-.35, .35)), 'YXZ')
        rot = (tilt.to_matrix() @ face.to_matrix()).to_euler()
        place(o, at(a + ang, k, d), rot, c); pieces.append(o)
    for i in range(46):
        o = blob(rnd, M_fish, rnd.uniform(.012, .030), (2.3, .75, .45), .030); place(o, at(rnd.uniform(0, 6.28), math.sqrt(rnd.random()) * .88, rnd.uniform(-.02, .020)), spin()); pieces.append(o)
    for i in range(16):
        o = blob(rnd, M_yolk, rnd.uniform(.014, .030), (1.2, 1, .7), .040); place(o, at(rnd.uniform(0, 6.28), math.sqrt(rnd.random()) * .86, rnd.uniform(-.03, .022)), spin()); pieces.append(o)
    nests = [(rnd.uniform(0, 6.28), math.sqrt(rnd.random()) * .8) for _ in range(9)]
    for i in range(300):
        na, nk = rnd.choice(nests)
        o = blob(rnd, M_yolk if rnd.random() < .72 else M_fish, rnd.uniform(.0025, .0065) * rnd.uniform(.6, 1.3), (1.1, 1, .9), .016, .0019); place(o, at(na + rnd.gauss(0, .22), min(.92, abs(nk + rnd.gauss(0, .11))), rnd.uniform(.006, .028)), spin()); pieces.append(o)
    for a, k in ((2.7, .70), (3.9, .30), (.15, .42), (5.5, .76), (1.9, .30), (4.2, .80)):
        o = strip(rnd, rnd.uniform(.036, .056)); place(o, at(a + ang, k, rnd.uniform(.004, .024)), spin()); pieces.append(o)
    for i in range(22):
        o = blob(rnd, M_red, rnd.uniform(.014, .034), (1.6, 1.3, .35), .034); place(o, at(rnd.uniform(0, 6.28), rnd.uniform(.25, .95), rnd.uniform(-.015, .006)), spin()); pieces.append(o)
    log('pieces made')
    # sauce behind everything, so there are no holes
    bm = bmesh.new(); bmesh.ops.create_circle(bm, segments=64, radius=1, cap_ends=True); bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=12, use_grid_fill=True)
    for v in bm.verts:
        a, k = math.atan2(v.co.y, v.co.x), min(1, v.co.length); v.co = at(a, k * 1.03, -.015 + .03 * noise.noise(Vector((v.co.x * 5, v.co.y * 5, seed))))
    me = bpy.data.meshes.new('sauce'); bm.to_mesh(me); bm.free(); me.materials.append(M_red)
    o = bpy.data.objects.new('sauce', me); scene.collection.objects.link(o); pieces.append(o)

    # light version: a grid laid over the pieces like a cloth
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); vs, fs = [], []
    plain = [(o, bpy.data.meshes.new_from_object(o.evaluated_get(dg))) for o in pieces]
    for o, m in plain:
        o.modifiers.clear(); o.data = m; b0 = len(vs)
        xyz = np.empty(len(m.vertices) * 3, dtype=np.float32); m.vertices.foreach_get('co', xyz)
        m.attributes.new('rest', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', xyz)
        vs += [o.matrix_world @ v.co for v in m.vertices]; fs += [[b0 + i for i in p.vertices] for p in m.polygons]
    log('pieces measured', len(vs), 'points')
    tree = BVHTree.FromPolygons(vs, fs); log('tree')
    spiral = [ply(TURNS * i / 400, side * HALF, 0) for i in range(401)]; limit = [side * end_y(TURNS * i / 400, side) for i in range(401)]
    inner = [(p, l) for i, (p, l) in enumerate(zip(spiral, limit))]
    bpy.ops.object.select_all(action='DESELECT')
    for o in pieces: o.select_set(True)
    bpy.context.view_layer.objects.active = pieces[0]; bpy.ops.object.join(); pieces = [pieces[0]]; log('merged')
    G = 58; H = np.zeros((G + 1, G + 1)); P = [[None] * (G + 1) for _ in range(G + 1)]
    for i in range(G + 1):
        for j in range(G + 1):
            u, v = 2 * i / G - 1, 2 * j / G - 1     # square to disc
            if u == 0 and v == 0: r, a = 0, 0
            elif abs(u) > abs(v): r, a = u, math.pi / 4 * v / u
            else: r, a = v, math.pi / 2 - math.pi / 4 * u / v
            if r < 0: r, a = -r, a + math.pi
            p = at(a, r); hit = tree.ray_cast(Vector((p.x, side * (HALF + .5), p.z)), Vector((0, -side, 0)))[0]
            h = side * hit.y if hit else HALF - .14
            d, l = min(((q.x - p.x) ** 2 + (q.z - p.z) ** 2, l) for q, l in inner); d = math.sqrt(d)
            k = min(1, max(0, (d - .010) / .028)); h = max(min(h, l - .006 + .085 * k), HALF - .105)   # stay under the bread edge
            H[i, j] = h; P[i][j] = p
    S = H.copy(); S[1:-1, 1:-1] = .6 * H[1:-1, 1:-1] + .1 * (H[:-2, 1:-1] + H[2:, 1:-1] + H[1:-1, :-2] + H[1:-1, 2:])
    vv = [Vector((P[i][j].x, side * S[i, j], P[i][j].z)) for i in range(G + 1) for j in range(G + 1)]; ff, n = [], G + 1
    for i in range(G):
        for j in range(G):
            q = [i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1]; ff.append(q if side < 0 else q[::-1])
    me = bpy.data.meshes.new('fill'); me.from_pydata(vv, [], ff); me.update(); uvl = me.uv_layers.new(name='UVMap')
    for l in me.loops:
        i, j = divmod(l.vertex_index, n); u, v = .01 + .98 * i / G, .01 + .98 * j / G
        uvl.data[l.index].uv = ((u if side < 0 else 1 - u) * .5 + (.5 if side > 0 else 0), v)
    for p in me.polygons: p.use_smooth = True
    log('fill', side, 'faces outwards:', sum(p.normal.y * side > 0 for p in me.polygons), 'of', len(me.polygons))
    cap = bpy.data.objects.new('fill', me); scene.collection.objects.link(cap)
    return cap, pieces

capA, hiA = filling(-1, 12); capB, hiB = filling(1, 31)

# ---------- bake ----------
scene.render.engine = 'CYCLES'; cy = scene.cycles; cy.samples = 4
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
    for d in pr.devices: d.use = d.type == 'OPTIX'
    cy.device = 'GPU'; log('device', [d.name for d in pr.devices if d.use])
except Exception as e: print('CPU', e)
scene.world = bpy.data.worlds.new('w')
SZ = (2048, 1024); images = {}
fm = bpy.data.materials.new('bake'); fm.use_nodes = True; tn = fm.node_tree.nodes.new('ShaderNodeTexImage'); fm.node_tree.nodes.active = tn
for c in (capA, capB): c.data.materials.append(fm)
bread.hide_render = False
for kind in ('DIFFUSE', 'NORMAL', 'ROUGHNESS', 'AO'):
    cy.samples = 64 if kind == 'AO' else 4
    im = bpy.data.images.new(kind, *SZ, float_buffer=False); im.colorspace_settings.name = 'sRGB' if kind == 'DIFFUSE' else 'Non-Color'; tn.image = im; images[kind] = im
    for n_, (cap, hi) in enumerate(((capA, hiA), (capB, hiB))):
        bpy.ops.object.select_all(action='DESELECT')
        for o in hi: o.select_set(True)
        cap.select_set(True); bpy.context.view_layer.objects.active = cap
        bpy.ops.object.bake(type=kind, pass_filter={'COLOR'} if kind == 'DIFFUSE' else set(), use_selected_to_active=True, cage_extrusion=.03, max_ray_distance=.12, margin=8, use_clear=n_ == 0)
    log('baked', kind)
px = {k: np.array(v.pixels[:], dtype=np.float32).reshape(SZ[1], SZ[0], 4) for k, v in images.items()}
def write(name, arr, data):
    im = bpy.data.images.new(name, *SZ); im.colorspace_settings.name = 'Non-Color' if data else 'sRGB'
    a = np.ones((SZ[1], SZ[0], 4), dtype=np.float32); a[..., :3] = arr; im.pixels.foreach_set(a.ravel()); im.filepath_raw = T(name); im.file_format = 'PNG'; im.save()
ao = px['AO'][..., :1]
rs = np.random.default_rng(9); fine = rs.random((SZ[1], SZ[0]))
for _ in range(2): fine = (fine + np.roll(fine, 1, 0) + np.roll(fine, 1, 1) + np.roll(fine, -1, 0) + np.roll(fine, -1, 1)) / 5
fine = ((fine - fine.mean()) / fine.std())[..., None]
gap = np.clip((.66 - ao + .05 * fine) / .5, 0, 1); gap = gap * gap * (3 - 2 * gap) * .8
paste = np.array([.60, .27, .095]) * (1 + .22 * fine)
px['DIFFUSE'][..., :3] = px['DIFFUSE'][..., :3] * (1 - gap) + paste * gap; px['ROUGHNESS'][..., :1] = px['ROUGHNESS'][..., :1] * (1 - gap) + .33 * gap
empty = px['DIFFUSE'][..., :3].sum(2) < .02       # places no piece covered: dark sauce
px['DIFFUSE'][empty, :3] = (.62, .25, .12); px['NORMAL'][empty, :3] = (.5, .5, 1); px['ROUGHNESS'][empty, 0] = .4; ao[empty] = .5
def film(n, seed):                                # thin orange oil over everything, uneven
    g = np.random.default_rng(seed).random((n // 2 + 2, n + 2)); y = np.linspace(0, n // 2, SZ[1]); x = np.linspace(0, n, SZ[0])
    y0, x0 = y.astype(int), x.astype(int); fy, fx = (y - y0)[:, None], (x - x0)[None]; fy = fy * fy * (3 - 2 * fy); fx = fx * fx * (3 - 2 * fx)
    a = lambda i, j: g[np.ix_(y0 + i, x0 + j)]
    return (a(0, 0) * (1 - fy) + a(1, 0) * fy) * (1 - fx) + (a(0, 1) * (1 - fy) + a(1, 1) * fy) * fx
oil = np.clip(.5 * film(16, 1) + .3 * film(40, 2) + .2 * film(96, 3) - .34, 0, 1)[..., None] * 1.0
px['DIFFUSE'][..., :3] *= 1 - oil * (1 - np.array([.98, .60, .26])) * .95
px['DIFFUSE'][..., :3] *= np.array([1.0, .965, .86]); px['ROUGHNESS'][..., :1] *= 1 - .45 * oil
log('uncovered share', round(float(empty.mean()), 4))
write('fill_color.png', px['DIFFUSE'][..., :3] * (.80 + .20 * ao), False)
write('fill_normal.png', px['NORMAL'][..., :3], True)
write('fill_orm.png', np.dstack([ao[..., 0], px['ROUGHNESS'][..., 0], np.zeros_like(ao[..., 0])]), True)

# ---------- soft contact shading on the bread, stored per point ----------
for o in hiA + hiB: bpy.data.objects.remove(o)
for c in (capA, capB): c.data.materials.clear(); c.data.materials.append(image_material('fill', [T('fill_color.png'), T('fill_normal.png'), T('fill_orm.png')]) if c is capA else capA.data.materials[0])
vs, fs = [], []
for o in (bread, capA, capB): b0 = len(vs); vs += [v.co.copy() for v in o.data.vertices]; fs += [[b0 + i for i in p.vertices] for p in o.data.polygons]
tree = BVHTree.FromPolygons(vs, fs); rnd = random.Random(1); dirs = []
while len(dirs) < 48:
    v = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1)))
    if .1 < v.length < 1: dirs.append(v.normalized())
ca = bread.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
for v in bread.data.vertices:
    o, hits, tot = v.co + v.normal * .003, 0, 0
    for d in dirs:
        w = d.dot(v.normal)
        if w <= 0: continue
        tot += w; h = tree.ray_cast(o, d, .16)
        if h[0]: hits += w * (1 - h[3] / .16)
    k = 1 - .5 * hits / max(tot, .01); ca.data[v.index].color = (k ** .8, k ** 1.2, k ** 1.7, 1)   # shade goes warm brown, not grey

# ---------- stand, join, save ----------
bpy.ops.object.select_all(action='DESELECT')
low = min(v.co.z for v in bread.data.vertices)
for o in (bread, capA, capB):
    for v in o.data.vertices: v.co.z -= low
    if 'Color' not in o.data.color_attributes:
        a = o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        for x in a.data: x.color = (1, 1, 1, 1)
    o.select_set(True)
bpy.context.view_layer.objects.active = bread; bpy.ops.object.join(); bread.name = bread.data.name = 'mleoui'
log('triangles', sum(len(p.vertices) - 2 for p in bread.data.polygons), 'size', tuple(round(x, 3) for x in bread.dimensions))
bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'mleoui.glb'), export_format='GLB', export_yup=True, export_tangents=False, export_vertex_color='ACTIVE')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, 'mleoui.blend'))
