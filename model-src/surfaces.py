"""Surfaces seen from straight above: floured marble and a black steel hot plate. blender -b -P surfaces.py"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from foodkit import *
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build')
def ortho(m, c, path, res):
    """The plain colour only: the page adds the light."""
    e = m.node('Emission', Color=c); m.t.links.new(e, next(n for n in m.t.nodes if n.type == 'OUTPUT_MATERIAL').inputs[0]); bpy.ops.mesh.primitive_plane_add(size=10); bpy.context.object.data.materials.append(m.m)
    k = bpy.data.cameras.new('c'); k.type = 'ORTHO'; k.ortho_scale = 10; o = bpy.data.objects.new('c', k); o.location = (0, 0, 5); sc = bpy.context.scene; sc.collection.objects.link(o); sc.camera = o
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 16; sc.render.resolution_x = sc.render.resolution_y = res; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 92; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
reset(); m = Mat('marble'); far = m.noise(.22, 5, .55, .8); v = m.noise(.30, 10, .58, .5); v2 = m.noise(.8, 9, .6, .4); g = m.noise(70, 5, .8); d = m.noise(.9, 10, .74, .3)
c = m.mix(m.ramp(far, (.35, 0.), (.65, 1.)), srgb(218, 208, 194), srgb(240, 234, 223)); c = m.mix(m.ramp(v, (.455, 0.), (.50, .42), (.545, 0.)), c, srgb(168, 152, 134)); c = m.mix(m.ramp(v2, (.485, 0.), (.50, .20), (.515, 0.)), c, srgb(160, 144, 128))
fl = m.ramp(m.math('ADD', d, m.math('MULTIPLY', m.math('SUBTRACT', g, .5), .7)), (.54, 0.), (.74, .9)); ortho(m, m.mix(fl, c, srgb(255, 252, 246)), OUT + '/marble.jpg', 1600)
reset(); m = Mat('steel'); a = m.noise(.5, 9, .66, .4); s = m.noise(3, 9, .7, 0, m.scaled((1, 18, 1))); b = m.noise(1.6, 8, .72); c = m.ramp(a, (.3, srgb(46, 39, 35)), (.5, srgb(70, 60, 53)), (.7, srgb(98, 82, 69))); c = m.mix(m.ramp(s, (.48, 0.), (.75, .35)), c, srgb(140, 122, 106)); c = m.mix(m.ramp(b, (.54, 0.), (.72, .65)), c, srgb(34, 24, 18)); ortho(m, c, OUT + '/steel.jpg', 1200)
