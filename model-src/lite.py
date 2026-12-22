"""Light versions for the website: few triangles, the detail painted into small pictures. blender -b -P lite.py -- salami olive ..."""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from food import *
from more import *
import bmesh
Mat.REST = True
LITE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build', 'lite'); os.makedirs(LITE, exist_ok=True)

def only(o, also=()):
    bpy.ops.object.select_all(action='DESELECT')
    for x in also: x.select_set(True)
    o.select_set(True); bpy.context.view_layer.objects.active = o

def copy(o):
    c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c); return c

def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)

def join(os_):
    only(os_[0], os_); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(os_) > 1: bpy.ops.object.join()
    return bpy.context.view_layer.objects.active

def outward(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()

def thin(o, n):
    only(o); t = o.modifiers.new('t', 'TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t'); k = n / len(o.data.polygons)
    if k < 1: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = k; bpy.ops.object.modifier_apply(modifier='d')
    return o

def soften(o, n):
    only(o); s = o.modifiers.new('s', 'SMOOTH'); s.iterations = n; s.factor = .5; bpy.ops.object.modifier_apply(modifier='s')

def unwrap(o, angle=66, margin=.006):
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name='bake'); only(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin, area_weight=.4); bpy.ops.object.mode_set(mode='OBJECT')

def unwrap_round(o, pieces):
    """For lumps seen from their middle: six sides each, so the pictures stay in large sharp areas. pieces = [(first vertex, last, centre)]"""
    me = o.data
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    uv = me.uv_layers.new(name='bake').data; P = np.array([v.co[:] for v in me.vertices]); n = len(pieces) * 6; cols = math.ceil(math.sqrt(n)); rows = math.ceil(n / cols)
    for k, (a, b, c) in enumerate(pieces):
        Q = P[a:b] - c; ext = np.abs(Q).max(0); P[a:b] = Q / ext
    for p in me.polygons:
        k = next(i for i, (a, b, _) in enumerate(pieces) if a <= p.vertices[0] < b); q = P[list(p.vertices)]; m = q.mean(0); ax = int(np.argmax(np.abs(m))); s = 1 if m[ax] > 0 else -1; u, v = [i for i in range(3) if i != ax]; tile = k * 6 + ax * 2 + (s > 0)
        if (s > 0) == (ax == 1): u, v = v, u
        for l, w in zip(p.loop_indices, q): d = max(abs(w[ax]), .35); uv[l].uv = ((tile % cols + .5 + .5 * math.atan(w[u] / d) / .785 * .86) / cols, (tile // cols + .5 + .5 * math.atan(w[v] / d) / .785 * .86) / rows)

def cycles(samples):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; pr = bpy.context.preferences.addons['cycles'].preferences
    try:
        pr.compute_device_type = 'OPTIX'; pr.get_devices()
        for d in pr.devices: d.use = d.type == 'OPTIX'
        sc.cycles.device = 'GPU'
    except Exception as e: print('CPU', e)

def as_light(mats, on):
    """Shows the plain colour of a material, without light, so it can be painted into a picture."""
    for m in mats:
        t = m.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); out = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL')
        if on:
            e = t.nodes.new('ShaderNodeEmission'); e.name = 'flat'; s = b.inputs['Base Color']
            if s.links: t.links.new(s.links[0].from_socket, e.inputs[0])
            else: e.inputs[0].default_value = s.default_value
            t.links.new(e.outputs[0], out.inputs[0])
        else: t.links.new(b.outputs[0], out.inputs[0]); t.nodes.remove(t.nodes['flat'])

def bake(low, highs, size, name, ext=.03, ao_in=.5, nsize=None, dist=.5, reach=0):
    """Paints colour, relief, shine and contact shade of the heavy model onto the light one."""
    src = {m for o in (highs or [low]) for m in o.data.materials}; sc = bpy.context.scene
    if highs: low.data.materials.clear(); low.data.materials.append(bpy.data.materials.new('low')); low.data.materials[0].use_nodes = True
    low.data.uv_layers.active = low.data.uv_layers['bake']; got = {}
    if not sc.world: sc.world = bpy.data.worlds.new('w')
    sc.world.light_settings.distance = dist
    for kind, ty, smp in (('color', 'EMIT', 12), ('rough', 'ROUGHNESS', 6), ('normal', 'NORMAL', 12), ('ao', 'AO', 96)):
        s = (nsize or size) if kind == 'normal' else size; im = bpy.data.images.new(name + kind, s, s, float_buffer=True, is_data=kind != 'color'); tmp = []
        for m in low.data.materials: n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; m.node_tree.nodes.active = n; tmp.append((m, n))
        if kind == 'color': as_light(src, True)
        cycles(smp); only(low, highs or []); sc.render.bake.margin = 12
        bpy.ops.object.bake(type=ty, use_selected_to_active=bool(highs), cage_extrusion=ext, max_ray_distance=(reach or ext * 3) if highs else 0, margin=12, use_clear=True)
        if kind == 'color': as_light(src, False)
        a = np.empty(s * s * 4, 'f'); im.pixels.foreach_get(a); got[kind] = a.reshape(s, s, 4)[..., :3].copy()
        for m, n in tmp: m.node_tree.nodes.remove(n)
    ao = got['ao'][..., :1]; toS = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055)
    col = toS(np.clip(got['color'] * (1 - ao_in + ao_in * ao), 0, 1)); orm = np.concatenate([ao, got['rough'][..., :1], ao * 0], 2)
    def keep(a, nm, data):
        h = a.shape[0]; im = bpy.data.images.new(nm, h, h, is_data=data); im.pixels.foreach_set(np.concatenate([np.clip(a, 0, 1), np.ones((h, h, 1))], 2).astype('f').ravel()); im.filepath_raw = f'{LITE}/{nm}.png'; im.file_format = 'PNG'; im.save(); return im
    ims = [keep(col, name + '_color', False), keep(got['normal'], name + '_normal', True), keep(orm, name + '_orm', True)]
    for m in list(low.data.materials): pass
    low.data.polygons.foreach_set('material_index', [0] * len(low.data.polygons)); low.data.materials.clear(); m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    def tex(i): n = t.nodes.new('ShaderNodeTexImage'); n.image = i; return n.outputs[0]
    t.links.new(tex(ims[0]), b.inputs['Base Color']); nm = t.nodes.new('ShaderNodeNormalMap'); t.links.new(tex(ims[1]), nm.inputs['Color']); t.links.new(nm.outputs[0], b.inputs['Normal'])
    sp = t.nodes.new('ShaderNodeSeparateColor'); t.links.new(tex(ims[2]), sp.inputs[0]); t.links.new(sp.outputs['Green'], b.inputs['Roughness']); t.links.new(sp.outputs['Blue'], b.inputs['Metallic']); low.data.materials.append(m)
    if 'UVMap' in low.data.uv_layers: low.data.uv_layers.remove(low.data.uv_layers['UVMap'])
    return low

def shade(o, colour=None, dist=.35, floor=.25):
    """Contact shade kept in the corners of the model, no picture needed."""
    c = o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = c; sc = bpy.context.scene
    if not sc.world: sc.world = bpy.data.worlds.new('w')
    sc.world.light_settings.distance = dist; cycles(128); only(o); bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    c = o.data.color_attributes['Color']; n = len(o.data.vertices); a = np.empty(n * 4, 'f'); c.data.foreach_get('color', a); a = a.reshape(n, 4); k = floor + (1 - floor) * a[:, :1]
    a[:, :3] = k * (colour if colour is not None else 1) if colour is None else colour * np.concatenate([k ** .55, k ** .8, k ** 1.25], 1); a[:, 3] = 1; c.data.foreach_set('color', a.ravel())

def save(objs, name):
    for o in objs:
        for a in [x.name for x in o.data.attributes if x.name in ('v', 'rest', 'oil', 'g')]: o.data.attributes.remove(o.data.attributes[a])
    only(objs[0], objs); bpy.ops.export_scene.gltf(filepath=f'{LITE}/{name}.glb', use_selection=True, export_format='GLB', export_yup=True, export_apply=True, export_vertex_color='ACTIVE', export_tangents=False)
    print('CHECK', name, sum(tris(o) for o in objs), 'triangles', round(os.path.getsize(f'{LITE}/{name}.glb') / 1024), 'KB', flush=True)

def plain(name, col, rough): m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; return m

# ---------- the pieces ----------
def salami():
    hi = slice_(salami_mats(), 1., .2, 2); outward(hi); lo = thin(copy(hi), 1700); unwrap(lo, 50); save([bake(lo, [hi], 1024, 'salami', .03, .2)], 'salami')

def olive_():
    hi = olive(olive_mat(), 1); outward(hi); lo = thin(copy(hi), 700); unwrap_round(lo, [(0, len(lo.data.vertices), (0, 0, 0))]); save([bake(lo, [hi], 512, 'olive', .03, .2)], 'olive')

def shred(rng, length, w, h, n=4):
    """One shred off the grater: a short flat stick, nearly straight, square edges, ends cut askew."""
    bend, tw, sk = rng.normal(0, .16), rng.normal(0, .35), rng.uniform(-.6, .6); vs = []
    for i in range(n + 1):
        t = i / n * 2 - 1; r = tw * t; k = 1 - .22 * t * t
        for y, z in ((-w, -h), (w, -h), (w, h), (-w, h)):
            y *= k; vs.append((t * length / 2 + sk * y * abs(t), y * math.cos(r) - z * math.sin(r) + bend * (t * t - .4) * length, y * math.sin(r) + z * math.cos(r)))
    f = [(i * 4 + j, i * 4 + (j + 1) % 4, (i + 1) * 4 + (j + 1) % 4, (i + 1) * 4 + j) for i in range(n) for j in range(4)] + [(3, 2, 1, 0), tuple(n * 4 + j for j in range(4))]
    return np.array(vs), f

def wedge():
    """A small piece of cheese with holes and a rind, to say at once what the shreds are."""
    L, B, H, n = 1.12, .40, .46, 5; bm = bmesh.new(); prof = [(0, 0), (L, -B), (L, B)]
    lo = [bm.verts.new((x, y, 0)) for x, y in prof]; hi = [bm.verts.new((x, y, H)) for x, y in prof]
    bm.faces.new(lo[::-1]); bm.faces.new(hi)
    for i in range(3): bm.faces.new((lo[i], lo[(i + 1) % 3], hi[(i + 1) % 3], hi[i]))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.022, segments=1, affect='EDGES'); bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .3], cuts=3, use_grid_fill=True); me = bpy.data.meshes.new('wedge'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('wedge', me); bpy.context.scene.collection.objects.link(o); outward(o); holes = []
    side = lambda t, z, k: (t * L, -t * B * k, z)                                       # on one of the two cut sides
    for p, r in ((side(.40, .25, 1), .075), (side(.66, .33, 1), .095), (side(.80, .13, 1), .070), (side(.56, .10, 1), .050), (side(.90, .34, 1), .045), (side(.5, .3, -1), .08), (side(.78, .16, -1), .09), ((.52, .03, H), .062), ((.80, -.14, H), .088), ((.82, .16, H), .060)):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=r, location=p); holes.append(bpy.context.object)
    h = join(holes); only(o); m = o.modifiers.new('b', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.object = h; m.solver = 'EXACT'; bpy.ops.object.modifier_apply(modifier='b'); bpy.data.objects.remove(h)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.dissolve_degenerate(bm, dist=1e-4, edges=bm.edges)
    bmesh.ops.split_edges(bm, edges=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .6]); bm.to_mesh(o.data); bm.free()
    v = np.array([x.co[:] for x in o.data.vertices]); f = [tuple(p.vertices) for p in o.data.polygons]; bpy.data.objects.remove(o)
    rind = (v[:, 0] > L - .05).astype(float); v = v - [L * .56, 0, 0]
    e = np.array(Euler((math.radians(-20), math.radians(-5), math.radians(28))).to_matrix()); return v @ e.T + [0, .10, .20], f, rind

def cheese():
    rng = np.random.default_rng(11); V, F, C = [], [], []; b = 0
    for i in range(112):
        a = rng.random() * 6.28; q = .30 + .70 * rng.random() ** .7; p = np.array([math.cos(a) * q * .82, math.sin(a) * q * .62 - .10, .22 * (1 - q * q) * rng.random() + .03])
        v, f = shred(rng, rng.uniform(.34, .64), rng.uniform(.027, .037), rng.uniform(.010, .014)); e = np.array(Euler((rng.normal(0, .28), rng.normal(0, .22), rng.random() * 6.28)).to_matrix()); v = v @ e.T + p
        V.append(v); F += [tuple(x + b for x in q_) for q_ in f]; C += [rng.random()] * len(v); b += len(v)
    o = mesh('cheese', np.concatenate(V), F, plain('cheese', (1, 1, 1), .42)); outward(o); n = len(C); wv, wf, rind = wedge()
    V2 = np.concatenate([np.array([x.co[:] for x in o.data.vertices]), wv]); F2 = [tuple(p.vertices) for p in o.data.polygons] + [tuple(x + n for x in f) for f in wf]; bpy.data.objects.remove(o); o = mesh('cheese', V2, F2, plain('cheese', (1, 1, 1), .42)); C = np.array(C)[:, None]
    col = np.concatenate([np.array(srgb(255, 242, 190)) * (1 - C) + np.array(srgb(255, 250, 222)) * C, np.array(srgb(255, 214, 104)) * (1 - rind[:, None]) + np.array(srgb(206, 132, 48)) * rind[:, None]])
    shade(o, col, .35, .34); save([o], 'cheese')

def tuna():
    t = tuna_mat(); his, los = [], []
    for i, s in enumerate((3, 11, 20)): h = flake(t, s, 5); soften(h, 1); outward(h); h.location.x = i * 5; his.append(h); los.append(thin(copy(h), 900))
    n = [len(l.data.vertices) for l in los]; lo = join(los); o_ = np.cumsum([0] + n); unwrap_round(lo, [(o_[i], o_[i + 1], (i * 5, 0, 0)) for i in range(3)]); bake(lo, his, 1024, 'tuna', .06, .35)
    me = lo.data; P = np.array([v.co[:] for v in me.vertices]); off = np.cumsum([0] + n); uv = me.uv_layers['bake'].data; fs = [(list(p.vertices), [tuple(uv[l].uv) for l in p.loop_indices]) for p in me.polygons]
    rng = np.random.default_rng(4); V, F, U = [], [], []; b = 0
    for i in range(13):
        k = i % 3; a = i * 2.4; r = .58 * math.sqrt(i / 13); e = np.array(Euler(tuple(rng.uniform(0, 6.28, 3))).to_matrix()); q = (P[off[k]:off[k + 1]] - [k * 5, 0, 0]) @ e.T * (rng.uniform(.34, .46) if i < 8 else rng.uniform(.22, .32)) + [r * math.cos(a) * 1.15, r * math.sin(a) * .9, rng.uniform(-.10, .18)]
        for f, u in fs:
            if off[k] <= f[0] < off[k + 1]: F.append(tuple(x - off[k] + b for x in f)); U += u
        V.append(q); b += len(q)
    o = mesh('tuna', np.concatenate(V), F, me.materials[0]); o.data.uv_layers.new(name='bake').data.foreach_set('uv', np.array(U, 'f').ravel())
    for h in his + [lo]: bpy.data.objects.remove(h)
    shade(o, None, .4, .5); save([o], 'tuna')

def mechouia():
    R = 1.3; hi = paste(2.7, 2.7, 110, mechouia_mat(), 3)
    for v in hi.data.vertices:
        d = math.hypot(v.co.x, v.co.y) / R; v.co.z = v.co.z * 1.1 + .24 * (1 - d * d) + .05
    bm = bmesh.new(); bm.from_mesh(hi.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if math.hypot(v.co.x, v.co.y) > R], context='VERTS'); bm.to_mesh(hi.data); bm.free()
    lo = thin(copy(hi), 5200); u = lo.data.uv_layers.new(name='bake')
    for l in lo.data.loops: c = lo.data.vertices[l.vertex_index].co; u.data[l.index].uv = (.5 + c.x / R * .49, .5 + c.y / R * .49)
    bake(lo, [hi], 1024, 'mechouia', .04, .5)
    prof = [(1e-3, -.60), (.62, -.60), (.66, -.66), (.74, -.64), (.80, -.52), (1.12, -.24), (1.30, .08), (1.37, .26), (1.35, .30), (1.31, .27), (1.25, .10), (1.1, -.1), (1e-3, -.12)]
    bowl = lathe('bowl', prof, 64, plain('glaze', srgb(236, 226, 206), .22), None, .012, 3); outward(bowl); bpy.data.objects.remove(hi); shade(bowl, None, .6, .35); save([lo, bowl], 'mechouia')

def bread_lite(mats, sd, T0=112):
    T0 = math.radians(T0); n = 3000; top = TURNS + SLANT; tab = np.cumsum([0] + [2 * math.pi * rad(i / n * TURNS) * top / n for i in range(n)]); V, F, C, O, IX, UV, BK = [], [], [], [], [], [], []
    def pt(u, f, o):
        """u: turns counted from the edge of the bread, f: place along the roll, o: outside (1) or inside (-1)"""
        wav = .035 * N.noise(Vector((f * 7, sd, 3))) + .012 * N.noise(Vector((f * 26, sd, 4))); t = u; a = T0 - 2 * math.pi * (u + SLANT * f + wav * max(0, 1 - u * 2)); ar = float(np.interp(u, np.linspace(0, top, n + 1), tab))
        y0 = .022 * N.noise(Vector((u * 9, sd, 1))) + .045 * N.noise(Vector((u * 2, sd, 7))); y = y0 + (L - y0) * f; bub = .034 * max(0, N.noise(Vector((ar * 2.6, y * 2.6, sd + 20)))) ** 1.2
        lift = .075 * max(0, 1 - u / .09) ** 2 * max(0, .55 + N.noise(Vector((y * 1.5, sd, 3)))); th = TH * min(1, .45 + u * 8) * (1 + .45 * N.noise(Vector((u * 7, y, 2)))); buck = .012 * N.noise(Vector((math.cos(a) * 2.2, math.sin(a) * 2.2, u * 1.3 + y))) * min(1, u)
        edge = max(0, 1 - u / .05) if u < .05 else 0; c = min(1.5, abs(math.sin(a)) ** 1.6 + .9 * edge) if o > 0 else .25
        deep = min(1, max(0, (u - 1.0) * 8)) if o > 0 else 1.; soak = max(deep, .55 * math.exp(-y / .10)); sink = (-.020 if f > .5 and u > 1.04 else 0) - .05 * max(0, (f - .78) / .22) ** 1.5 * u; return warp(a, rad(t) + lift + buck + sink + (bub if o > 0 else 0) + o * th / 2, y, sd), (ar + sd * 3, y + (0 if o > 0 else 30)), c, soak, ar
    def patch(ts, row, rect, look, idx):
        b = len(V); m = len(row); f0 = len(F)
        for i, t in enumerate(ts):
            for j, (f, o, bulge) in enumerate(row):
                p, uv, c, ok, ar = pt(t, f, o); V.append(p + Vector((0, bulge, 0))); UV.append(uv if idx == 0 else (ar, o * .1 + (40 if f else 20))); C.append(c); O.append(ok); BK.append((rect[0] + (rect[2] - rect[0]) * i / (len(ts) - 1), rect[1] + (rect[3] - rect[1]) * j / (m - 1)))
        for i in range(len(ts) - 1):
            for j in range(m - 1): F.append((b + i * m + j, b + i * m + j + 1, b + (i + 1) * m + j + 1, b + (i + 1) * m + j)); IX.append(idx)
        s = 0
        for q in F[f0:]: nn = (V[q[1]] - V[q[0]]).cross(V[q[2]] - V[q[0]]); c = V[q[0]]; s += nn.dot(Vector((c.x, 0, c.z))) * look if abs(look) == 1 else nn.y * look
        if s < 0: F[f0:] = [q[::-1] for q in F[f0:]]
    full = np.linspace(0, TURNS, 190); rest = np.linspace(1.06, TURNS, 140); S = lambda a, b, k, o: [(f, o, 0) for f in np.linspace(a, b, k)]; R = lambda k: (.004, .80 + k * .0285, .996, .80 + k * .0285 + .021)
    patch(np.concatenate([np.linspace(0, .06, 5)[:-1], np.linspace(.06, 1.07, 104)]), S(0, 1, 46, 1), (.004, .004, .996, .785), 1, 0)
    patch(rest, S(0, .06, 3, 1), R(0), 1, 0); patch(full, S(0, .06, 3, -1), R(1), -1, 0); patch(rest, S(.822, 1, 9, 1), R(2), 1, 0); patch(full, S(.822, 1, 9, -1), R(3), -1, 0)
    patch(np.linspace(0, TURNS, 420), [(0, 1, 0), (0, 0, -.016), (0, -1, 0)], R(4), -2, 1); patch(full, [(1, 1, 0), (1, 0, .016), (1, -1, 0)], R(5), 2, 1)
    b = len(V); k = 60   # thickness of the edge that crosses the roll, and a little of its underside
    for j in range(k + 1):
        f = j / k
        for q, (u, o) in enumerate(((0, 1), (0, -1), (.05, -1))): p, uv, c, ok, ar = pt(u, f, o); V.append(p); UV.append((uv[0], p.y)); C.append(1.2); O.append(.2); BK.append((.004 + .99 * f, .9725 + q * .011))
    for j in range(k):
        for q in range(2): F.append((b + j * 3 + q, b + j * 3 + q + 1, b + j * 3 + q + 4, b + j * 3 + q + 3)); IX.append(0)
    o = mesh('bread', V, F, mats, IX, col=C); at = o.data.attributes.new('oil', 'FLOAT', 'POINT'); at.data.foreach_set('value', np.array(O, 'f')); vi = np.zeros(len(o.data.loops), 'i'); o.data.loops.foreach_get('vertex_index', vi)
    for nm, u in (('UVMap', UV), ('bake', BK)): o.data.uv_layers.new(name=nm).data.foreach_set('uv', np.array(u, 'f')[vi].ravel())
    return o

def mlewi():
    sd = 1.7; f = fill_mats(); br = bread_lite(bread_mats(), sd); parts = half(None, f, sd, True); t0 = time.time()
    for p in parts[1:]: outward(p)
    hi = join(parts); from mathutils.bvhtree import BVHTree
    bvh = BVHTree.FromObject(hi, bpy.context.evaluated_depsgraph_get()); res = 66; Vs, Uv, D = [], [], []
    for j in range(res + 1):
        for i in range(res + 1):
            x, z = (i / res * 2 - 1), (j / res * 2 - 1); d = max(abs(x), abs(z)); h = math.hypot(x, z) or 1; x, z = x * d / h, z * d / h; Uv.append((.5 + x * .49, .5 + z * .49)); x, z = x * 1.0, z * .77; Vs.append((x, -.3, z))
            y = [(bvh.ray_cast(Vector((x + a, -1, z + b)), Vector((0, 1, 0)))[0] or Vector((0, .1, 0))).y for a, b in ((0, 0), (.008, 0), (-.008, 0), (0, .008), (0, -.008))]; D.append(sum(y) / 5)
    F = [(j * (res + 1) + i, j * (res + 1) + i + 1, (j + 1) * (res + 1) + i + 1, (j + 1) * (res + 1) + i) for j in range(res) for i in range(res)]; lo = mesh('filling', Vs, F, plain('x', (1, 1, 1), 1))
    vi = np.zeros(len(lo.data.loops), 'i'); lo.data.loops.foreach_get('vertex_index', vi); lo.data.uv_layers.new(name='bake').data.foreach_set('uv', np.array(Uv, 'f')[vi].ravel())
    bake(lo, [hi], 1024, 'filling', .05, .5, dist=.35, reach=1.2); bpy.data.objects.remove(hi)
    for v, y in zip(lo.data.vertices, D): v.co.y = y
    n = 14; Pv, Pu = [], []
    for j in range(n + 1):
        for i in range(n + 1): x, z = (i / n * 2 - 1), (j / n * 2 - 1); d = max(abs(x), abs(z)); h = math.hypot(x, z) or 1; x, z = x * d / h, z * d / h; Pu.append((.5 + x * .49, .5 + z * .49)); Pv.append((-x * .92, L * .84, z * .65))
    plug = mesh('plug', Pv, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)], lo.data.materials[0]); vi = np.zeros(len(plug.data.loops), 'i'); plug.data.loops.foreach_get('vertex_index', vi); plug.data.uv_layers.new(name='bake').data.foreach_set('uv', np.array(Pu, 'f')[vi].ravel())
    for o, s in ((lo, -1), (plug, 1)): o.data.normals_split_custom_set_from_vertices([(0, s, 0)] * len(o.data.vertices))
    bake(br, None, 2048, 'bread', ao_in=.6, nsize=1024, dist=.6); save([br, lo, plug], 'mlewi')

def weld(o): bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(o.data); bm.free()

def pile(name, fns, mat, hi, lo, size, inst, ao_in=.3, floor=.45, dist=.45, cage=.03):
    """A few different pieces, painted once, then repeated. inst = [(which, place, turn in degrees, size)]"""
    his, los = [], []
    for i, f in enumerate(fns):
        r = (.004, i / len(fns) + .006, .996, (i + 1) / len(fns) - .006); h = surf(f, *hi, mat); weld(h); outward(h); l = surf(f, *lo, mat, r); outward(l); h.location.x = l.location.x = i * 6; his.append(h); los.append(l)
    off = np.cumsum([0] + [len(l.data.vertices) for l in los]); low = join(los); bake(low, his, size, name, cage, ao_in); me = low.data; P = np.array([v.co[:] for v in me.vertices]); uv = me.uv_layers['bake'].data; fs = [(list(p.vertices), [tuple(uv[l].uv) for l in p.loop_indices]) for p in me.polygons]; V, F, U = [], [], []; b = 0
    for k, at, rot, s in inst:
        e = np.array(Euler([math.radians(x) for x in rot]).to_matrix()); q = (P[off[k]:off[k + 1]] - [k * 6, 0, 0]) @ e.T * s + np.array(at); V.append(q)
        for f, u in fs:
            if off[k] <= f[0] < off[k + 1]: F.append(tuple(x - off[k] + b for x in f)); U += u
        b += len(q)
    o = mesh(name, np.concatenate(V), F, me.materials[0]); o.data.uv_layers.new(name='bake').data.foreach_set('uv', np.array(U, 'f').ravel())
    for h in his + [low]: bpy.data.objects.remove(h)
    shade(o, None, dist, floor); save([o], name)

def fries():
    r = np.random.default_rng(12); I = []
    for i in range(30): lay = i // 6; a = i * 2.4; q = .60 * math.sqrt((i % 6 + .5) / 6) * (1 - .10 * lay); I.append((i % 5, (q * math.cos(a), q * math.sin(a) * .9, -.36 + .165 * lay + r.uniform(-.02, .03)), (r.uniform(0, 360) // 90 * 90 + r.normal(0, 8), r.normal(0, 9), [20, 100, 55, 150, 80][lay % 5] + r.normal(0, 24)), r.uniform(.92, 1.08)))
    pile('fries', [fry(s) for s in (1, 4, 7, 9, 13)], fry_mat(), (170, 96), ([0, .03, .06, .085, .2, .4, .6, .8, .915, .94, .97, 1], 10), 1024, I)

def escalope():
    mats = chicken_mats(); his, los, n = [], [], len(CUTS) + 1
    for i in range(n): h = chicken_slice(i, mats, 46, 330, 46); lo = chicken_slice(i, mats, 4, 40, 4, True); h.location.x = lo.location.x = i * 4; his.append(h); los.append(lo)
    for lo in los[1:]:   # the hidden side of each cut must not paint over the visible one
        me = lo.data; uv = me.uv_layers['bake'].data; k = [p for p in me.polygons if p.material_index == 1]
    cnt = [len(x.data.vertices) for x in los]; keep_uv = []
    low = join(los); me = low.data; uv = me.uv_layers['bake'].data; back = [p for p in me.polygons if p.material_index == 1 and p.normal.x > 0]
    for p in back:
        for q in p.loop_indices: keep_uv.append((q, tuple(uv[q].uv))); uv[q].uv = (uv[q].uv[0] + 5, uv[q].uv[1])
    bake(low, his, 2048, 'escalope', .06, .35, nsize=2048, dist=.25); uv = me.uv_layers['bake'].data
    for q, w in keep_uv: uv[q].uv = w
    rng = np.random.default_rng(3); off = np.cumsum([0] + cnt)
    for i in range(n):   # fan: every slice leans on the next one
        idx = range(off[i], off[i + 1]); mid = -BL / 2 + .18 if i == 0 else BL / 2 - .18 if i == n - 1 else (CUTS[i - 1] + CUTS[i]) / 2; M4 = Euler((rng.normal(0, .03), math.radians(30 + rng.normal(0, 3)) * (1 if 0 < i else .35), rng.normal(0, .06))).to_matrix(); P = [M4 @ (me.vertices[v].co - Vector((i * 4 + mid, 0, 0))) for v in idx]; low_z = min(p.z for p in P)
        for v, p in zip(idx, P): me.vertices[v].co = p + Vector(((i - (n - 1) / 2) * .435 + (-.05 if i == 0 else 0), rng.normal(0, .0) + .03 * math.sin(i * 2.1), -low_z - .4))
    me.update(); bpy.ops.object.select_all(action='DESELECT')
    for h in his: bpy.data.objects.remove(h)
    shade(low, np.array([1., 1., 1.]), .5, .30); save([low], 'escalope')

def chawarma():
    r = np.random.default_rng(21); I = []
    for i in range(27): lay = i // 9; a = i * 2.4; q = (.62 - .15 * lay) * math.sqrt((i % 9 + .6) / 9); I.append((i % 5, (q * math.cos(a), q * math.sin(a) * .85, -.16 + .17 * lay + r.uniform(-.03, .03)), (r.normal(0, 20), r.normal(0, 13), r.uniform(0, 360)), r.uniform(.60, .80)))
    pile('chawarma', [shave(s) for s in (2, 5, 8, 11, 17)], shave_mat(), (220, 110), ([0, .035, .07, .18, .3, .42, .54, .66, .78, .90, .93, .965, 1], 8), 1024, I, .30, .50)

def onion():
    R = (.98, .76, .55, .36); r = np.random.default_rng(5); c = [(k, (-.28, .18, .0), (0, 0, 30 * k), 1) for k in range(4)]; I = c + [(0, (.62, -.40, .22), (14, 10, 70), .96), (2, (.66, -.36, .25), (12, 13, 150), 1.06), (1, (-.60, -.66, .24), (-13, 12, 40), .98), (3, (-.62, -.64, .30), (-16, 8, 10), 1.1), (1, (.50, .74, .30), (18, -16, 200), .9)]
    pile('onion', [ring(20 + k, x) for k, x in enumerate(R)], onion_mat(), (300, 64), (60, 8), 1024, I, .25, .55)

def omelette():
    m = omelette_mat(); hi = omelette_sheet(460, m, flat=True); weld(hi); lo = omelette_sheet(48, m, flat=True, rim_=.985); so = omelette_sheet(48, m); shape = [v.co.copy() for v in so.data.vertices]; bpy.data.objects.remove(so); bake(lo, [hi], 2048, 'omelette', .06, .3, nsize=2048, dist=.2)
    bpy.data.objects.remove(hi)
    for v, p in zip(lo.data.vertices, shape): v.co = p
    lo.data.update()
    for o in [o for o in bpy.data.objects if o != lo]: bpy.data.objects.remove(o)
    shade(lo, np.array([1., 1., 1.]), .35, .35); save([lo], 'omelette')

def harissa():
    R = 1.02; hi = harissa_top(R + .04, 170, harissa_mat()); bm = bmesh.new(); bm.from_mesh(hi.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if math.hypot(v.co.x, v.co.y) > R], context='VERTS'); bm.to_mesh(hi.data); bm.free(); lo = thin(copy(hi), 3600); u = lo.data.uv_layers.new(name='bake')
    for l in lo.data.loops: c = lo.data.vertices[l.vertex_index].co; u.data[l.index].uv = (.5 + c.x / R * .49, .5 + c.y / R * .49)
    bake(lo, [hi], 1024, 'harissa', .04, .45); prof = [(1e-3, -.56), (.56, -.56), (.60, -.60), (.66, -.58), (.70, -.48), (.94, -.22), (1.07, .06), (1.12, .24), (1.10, .285), (1.06, .25), (1.0, .06), (.9, -.1), (1e-3, -.12)]
    bowl = lathe('bowl', prof, 56, plain('terre', srgb(142, 66, 38), .34), None, .014, 6); outward(bowl); bpy.data.objects.remove(hi); shade(bowl, None, .6, .35); save([lo, bowl], 'harissa')

for n in sys.argv[sys.argv.index('--') + 1:]: reset(); globals()[n](); print('DONE', n, flush=True)
