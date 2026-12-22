"""Shared tools for modelling food in Blender. Own work. 1 unit is about 5 cm."""
import bpy, math, os, random
import numpy as np
from mathutils import Vector, noise as N, Matrix, Euler

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene

def mesh(name, verts, faces, mats, idx=None, smooth=True, col=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.validate()
    for m in (mats if isinstance(mats, (list, tuple)) else [mats]): me.materials.append(m)
    if idx is not None: me.polygons.foreach_set('material_index', idx)
    me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))
    if col is not None:
        a = me.attributes.new('v', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(col, 'f'))
    a = me.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', np.asarray([tuple(v) for v in verts], 'f').ravel())   # own coordinates, kept when pieces are joined
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o

class Mat:
    REST = False
    """Small helper: m = Mat('x'); m.noise(scale) returns a socket; m.set(Roughness=.4)."""
    def __init__(s, name, **kw):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree
        s.b = next(n for n in s.t.nodes if n.type == 'BSDF_PRINCIPLED'); s.co = s.node('Attribute', 'Vector', {'attribute_name': 'rest'}) if Mat.REST else s.t.nodes.new('ShaderNodeTexCoord').outputs['Object']; s.set(**kw)
    def set(s, **kw):
        for k, v in kw.items():
            i = s.b.inputs[k.replace('_', ' ')]
            if hasattr(v, 'is_output'): s.t.links.new(v, i)
            else: i.default_value = (*v, 1) if k == 'Base_Color' or k == 'Coat_Tint' else v
        return s
    def node(s, kind, out=0, props=None, **inp):
        n = s.t.nodes.new('ShaderNode' + kind)
        for k, v in (props or {}).items(): setattr(n, k, v)
        for k, v in inp.items():
            i = n.inputs[int(k[1:])] if k[0] == 'i' and k[1:].isdigit() else n.inputs[k.replace('_', ' ')]
            if hasattr(v, 'is_output'): s.t.links.new(v, i)
            else: i.default_value = v
        return n.outputs[out]
    def scaled(s, v): return s.node('Mapping', Vector=s.co, Scale=v)
    def noise(s, scale, detail=6, rough=.55, dist=0, vec=None): return s.node('TexNoise', Vector=vec or s.co, Scale=scale, Detail=detail, Roughness=rough, Distortion=dist)
    def cells(s, scale, vec=None, out='Distance', rnd=1): return s.node('TexVoronoi', out, Vector=vec or s.co, Scale=scale, Randomness=rnd)
    def attr(s, name='v'): return s.node('Attribute', 'Fac', {'attribute_name': name})
    def ramp(s, fac, *stops):
        n = s.t.nodes.new('ShaderNodeValToRGB'); s.t.links.new(fac, n.inputs[0]); e = n.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for el, (p, c) in zip(e, stops): el.position = p; el.color = (c, c, c, 1) if not isinstance(c, tuple) else (*c, 1)
        return n.outputs[0]
    def math(s, op, a, b=0.): return s.node('Math', 0, {'operation': op}, i0=a, i1=b)
    def mix(s, f, a, b):
        n = s.t.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'
        for i, v in ((0, f), (6, a), (7, b)):
            if hasattr(v, 'is_output'): s.t.links.new(v, n.inputs[i])
            else: n.inputs[i].default_value = (*v, 1) if isinstance(v, tuple) else v
        return n.outputs[2]
    def bump(s, h, strength=.4, dist=.01, under=None):
        n = s.t.nodes.new('ShaderNodeBump'); s.t.links.new(h, n.inputs['Height']); n.inputs['Strength'].default_value = strength; n.inputs['Distance'].default_value = dist
        if under: s.t.links.new(under, n.inputs['Normal'])
        return n.outputs[0]

def srgb(*c): return tuple(((v / 255 + .055) / 1.055) ** 2.4 if v > 10 else v / 255 / 12.92 for v in c)

def lathe(name, prof, seg, mats, pick=None, wob=0., seed=0, caps=True):
    """Turns a profile [(radius, z)] around z. pick(i) gives the material of ring i."""
    vs, fs, ix = [], [], []
    for r, z in prof:
        for k in range(seg):
            a = 2 * math.pi * k / seg; w = 1 + wob * N.noise(Vector((math.cos(a) * 1.3 + seed * 9, math.sin(a) * 1.3, z * .6)))
            vs.append((r * w * math.cos(a), r * w * math.sin(a), z))
    for i in range(len(prof) - 1):
        for k in range(seg):
            a, b = i * seg + k, i * seg + (k + 1) % seg; fs.append((a, b, b + seg, a + seg)); ix.append(pick(i) if pick else 0)
    return mesh(name, vs, fs, mats, ix)

def blob(sub):
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    v = np.array([x.co[:] for x in bm.verts]); f = [[x.index for x in p.verts] for p in bm.faces]; bm.free(); return v, f

def place(o, loc, rot=(0, 0, 0), scale=1):
    o.location = loc; o.rotation_euler = Euler([math.radians(a) for a in rot]); o.scale = (scale,) * 3 if not isinstance(scale, tuple) else scale; return o

def wood(name='wood', a=(92, 50, 24), b=(176, 104, 50)):
    m = Mat(name, Roughness=.42); v = m.scaled((.22, 3.6, 1)); g = m.noise(3.4, 8, .6, .6, v); f = m.noise(70, 5, .7, 0, m.scaled((.05, 1.6, 1)))
    c = m.ramp(g, (.3, srgb(*a)), (.52, srgb(*b)), (.7, srgb(*a))); m.set(Base_Color=m.mix(m.ramp(f, (.4, .0), (.7, .45)), c, srgb(60, 30, 14)), Normal=m.bump(f, .25, .01)); return m.m

def light(p, e, size, c=(1, 1, 1), at=(0, 0, .2)):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = size; l.color = c; x = bpy.data.objects.new('l', l); x.location = p
    x.rotation_euler = (Vector(at) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.collection.objects.link(x)

def shoot(path, loc, at, lens=85, res=(900, 700), samples=160, fstop=None, sky=.25, expo=0., sky_col=(.75, .85, 1)):
    sc = bpy.context.scene; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (*sky_col, 1); bg.inputs[1].default_value = sky
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.location = loc; cam.data.lens = lens
    cam.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    if fstop: cam.data.dof.use_dof = True; cam.data.dof.focus_distance = (Vector(at) - Vector(loc)).length; cam.data.dof.aperture_fstop = fstop
    sc.render.resolution_x, sc.render.resolution_y = res; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = True
    sc.view_settings.view_transform = 'Khronos PBR Neutral'; sc.view_settings.exposure = expo
    pr = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'ONEAPI'):
        try:
            pr.compute_device_type = kind; pr.get_devices()
            if any(d.type == kind for d in pr.devices):
                for d in pr.devices: d.use = d.type == kind
                sc.cycles.device = 'GPU'; print('GPU', kind); break
        except Exception: pass
    sc.render.filepath = os.path.abspath(path); bpy.ops.render.render(write_still=True)
