"""Test pictures from the exported file. blender -b -P render.py -- <model.glb> <out folder>"""
import bpy, math, os, sys
from mathutils import Vector
glb, out = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=os.path.abspath(glb)); o = next(x for x in bpy.context.scene.objects if x.type == 'MESH')
# the stored contact shading is multiplied in, like the website does
for m in o.data.materials:
    nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Subsurface Weight'].default_value = .12; b.inputs['Subsurface Radius'].default_value = (.03, .015, .006); b.inputs['Subsurface Scale'].default_value = 1
bpy.ops.mesh.primitive_plane_add(size=20); pl = bpy.context.object; m = bpy.data.materials.new('plate'); m.use_nodes = True
b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (.72, .72, .74, 1); b.inputs['Roughness'].default_value = .5; pl.data.materials.append(m)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND').inputs[0].default_value = (.55, .62, .72, 1); next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND').inputs[1].default_value = .35
def light(p, e, size, c):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = size; l.color = c; x = bpy.data.objects.new('l', l); x.location = p; x.rotation_euler = (Vector((0, 0, .2)) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(x)
light((2.2, -2.6, 3), 110, 1.2, (1, .9, .76)); light((-3, -1, 1.6), 22, 2.5, (.8, .88, 1)); light((-.5, 3, 2), 40, 1.5, (1, .85, .7))
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
def shot(name, loc, at, lens, res):
    cam.location = loc; cam.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens
    sc.render.resolution_x, sc.render.resolution_y = res; sc.render.filepath = os.path.join(os.path.abspath(out), name); bpy.ops.render.render(write_still=True)
sc.render.engine = 'CYCLES'; sc.cycles.samples = 96; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .35
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
    for d in pr.devices: d.use = d.type == 'OPTIX'
    sc.cycles.device = 'GPU'
except Exception: pass
root = o
while root.parent: root = root.parent
shot('side.png', (2.3, -1.9, 1.5), (0, 0, .2), 50, (1000, 640))
shot('end.png', (.35, -2.6, .75), (0, -.85, .22), 85, (800, 700))
o2 = o.copy(); sc.collection.objects.link(o2); o2.parent = None; o2.matrix_world = o.matrix_world.copy()
from mathutils import Matrix
o2.matrix_world = Matrix.Translation((.1, .12, .36)) @ Matrix.Rotation(math.radians(9), 4, 'Z') @ Matrix.Rotation(math.radians(-4), 4, 'X') @ Matrix.Rotation(math.radians(150), 4, 'Y').to_4x4() @ Matrix.Translation((0, 0, -.22)) @ o.matrix_world
o2.location.z += .22
shot('pair.png', (1.25, -2.1, 1.35), (-.02, -.35, .34), 48, (800, 1000))
