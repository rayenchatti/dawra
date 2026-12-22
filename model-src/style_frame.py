"""Style frame: the reveal moment, portrait like a phone. blender -b -P style_frame.py -- <model.glb> <out.png>"""
import bpy, math, os, sys
from mathutils import Vector, Matrix
glb, out = [os.path.abspath(p) for p in sys.argv[sys.argv.index('--') + 1:][:2]]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=glb); o = next(x for x in sc.objects if x.type == 'MESH')
for m in o.data.materials:
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Subsurface Weight'].default_value = .15; b.inputs['Subsurface Radius'].default_value = (.03, .014, .005); b.inputs['Subsurface Scale'].default_value = 1
def mat(name, c, r):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; return m
bpy.ops.mesh.primitive_plane_add(size=40); bpy.context.object.data.materials.append(mat('blue', (.006, .040, .105), .8))
bpy.ops.mesh.primitive_grid_add(x_subdivisions=90, y_subdivisions=90, size=1.9); paper = bpy.context.object
from mathutils import noise
for v in paper.data.vertices:
    x, y = v.co.x, v.co.y; e = max(abs(x), abs(y)) / 1.07
    v.co.z = .010 + .022 * abs(noise.noise(Vector((x * 1.7, y * 1.7, 3)))) * e + .05 * max(0, e - .75) ** 1.5
    v.co.x += .02 * noise.noise(Vector((y * 3, 1, 0))) * e
for p in paper.data.polygons: p.use_smooth = True
paper.rotation_euler.z = math.radians(24); paper.data.materials.append(mat('paper', (.80, .74, .62), .8)); paper.location = (.05, 0, 0)
base = o.matrix_world.copy()
o.matrix_world = Matrix.Translation((-.20, .10, .03)) @ Matrix.Rotation(math.radians(-14), 4, 'Z') @ base
o2 = o.copy(); sc.collection.objects.link(o2); o2.parent = None
o2.matrix_world = Matrix.Translation((.42, .02, .03)) @ Matrix.Rotation(math.radians(196), 4, 'Z') @ base
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.45, .62, .95, 1); bg.inputs[1].default_value = .55
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 5.2; sun.angle = math.radians(1.6); sun.color = (1, .87, .68); so = bpy.data.objects.new('sun', sun); so.rotation_euler = Vector((-1.5, .75, -1.75)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(so)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.location = (.62, -2.75, 3.75); cam.rotation_euler = (Vector((.09, -.02, .12)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 69; cam.data.sensor_fit = 'HORIZONTAL'
cam.data.dof.use_dof = True; cam.data.dof.focus_distance = (cam.location - Vector((.05, -.8, .3))).length; cam.data.dof.aperture_fstop = .9; cam.data.sensor_width = 36
sc.render.resolution_x, sc.render.resolution_y = 1170, 2532; sc.render.resolution_percentage = 70
sc.render.engine = 'CYCLES'; sc.cycles.samples = 160; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .45
pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
for d in pr.devices: d.use = d.type == 'OPTIX'
sc.cycles.device = 'GPU'
sc.render.filepath = out; bpy.ops.render.render(write_still=True)
