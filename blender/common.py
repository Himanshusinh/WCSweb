"""Shared helpers for the WCS model scripts.

Run a script with Blender (no add-ons needed), for example:
    blender --background --factory-startup --python blender/facade.py

Coordinates in these scripts are given in the website's three.js frame
(x right, y up, z towards the viewer) and converted to Blender's Z-up frame
here; the glTF exporter converts back, so the exported model lands exactly
where the scene code expects it.
"""
import math
import os
import sys

import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT_DIR = os.path.join(ROOT, 'public', 'models')


def P(x, y, z=0.0):
    """three.js (x, y, z) -> Blender (x, -z, y)."""
    return (x, -z, y)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def _finish(obj, name):
    obj.name = name
    return obj


def box(name, w, h, d, x, y, z, bevel=0.0):
    """Axis-aligned box: size (w, h, d) centred at (x, y, z) in three.js units."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=P(x, y, z))
    o = bpy.context.active_object
    o.scale = (w, d, h)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0:
        m = o.modifiers.new('bevel', 'BEVEL')
        m.width = bevel
        m.segments = 2
        m.limit_method = 'ANGLE'
    return _finish(o, name)


def cylinder(name, r_bottom, r_top, h, x, y_bottom, z, verts=32, axis='y'):
    """Vertical (three.js y) cylinder/frustum standing on y_bottom."""
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r_bottom, radius2=r_top, depth=h,
                                    location=P(x, y_bottom + h / 2, z))
    o = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    return _finish(o, name)


def torus(name, major, minor, x, y, z, rot=(0, 0, 0), major_seg=48, minor_seg=12):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=major_seg,
                                     minor_segments=minor_seg, location=P(x, y, z), rotation=rot)
    o = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    return _finish(o, name)


def prism(name, pts2d, depth, z_front, y0=0.0):
    """Extrude a polygon given in three.js (x, y) by `depth` towards -z from z_front."""
    mesh = bpy.data.meshes.new(name)
    verts = []
    n = len(pts2d)
    for zz in (z_front, z_front - depth):
        for (px, py) in pts2d:
            verts.append(P(px, py + y0, zz))
    faces = [list(range(n)), list(range(2 * n - 1, n - 1, -1))]
    for i in range(n):
        j = (i + 1) % n
        faces.append([i, j, n + j, n + i])
    mesh.from_pydata(verts, [], faces)
    mesh.validate()
    o = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    # consistent outward normals
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    return o


def join_all(name):
    bpy.ops.object.select_all(action='SELECT')
    objs = [o for o in bpy.context.selected_objects if o.type == 'MESH']
    for o in objs:
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.active_object
    o.name = name
    return o


def export_glb(filename, objects=None):
    os.makedirs(OUT_DIR, exist_ok=True)
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.object.select_all(action='DESELECT')
    for o in (objects or [o for o in bpy.context.scene.objects if o.type == 'MESH']):
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_apply=True,
        export_materials='NONE', export_normals=True, export_texcoords=False,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
        export_yup=True,
    )
    tris = sum(len(p.vertices) - 2 for o in bpy.context.selected_objects for p in o.data.polygons)
    print(f'EXPORTED {path}  ~{tris} triangles  {os.path.getsize(path) // 1024} KB')
    return path


def preview(filename, cam_pos, look_at, lens=40, size=(960, 640)):
    """Quick Workbench render so the model can be checked without opening Blender."""
    scn = bpy.context.scene
    scn.render.engine = 'BLENDER_WORKBENCH'
    scn.display.shading.light = 'STUDIO'
    scn.display.shading.color_type = 'SINGLE'
    scn.display.shading.single_color = (0.82, 0.8, 0.76)
    scn.display.shading.show_cavity = True
    scn.display.shading.show_shadows = True
    scn.render.resolution_x, scn.render.resolution_y = size
    cam_data = bpy.data.cameras.new('cam')
    cam_data.lens = lens
    cam = bpy.data.objects.new('cam', cam_data)
    scn.collection.objects.link(cam)
    cam.location = P(*cam_pos)
    tx, ty, tz = P(*look_at)
    d = (tx - cam.location.x, ty - cam.location.y, tz - cam.location.z)
    from mathutils import Vector
    cam.rotation_euler = Vector(d).to_track_quat('-Z', 'Y').to_euler()
    scn.camera = cam
    out = os.path.join(ROOT, 'blender', 'previews', filename)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    scn.render.filepath = out
    bpy.ops.render.render(write_still=True)
    print('PREVIEW', out)
