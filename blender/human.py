"""Sculpted human figure -> public/models/human.glb

A smooth, stylised body grown from a skeleton with Blender's Skin modifier and
subdivided. Joint positions match lib/human.ts, so the VR headset, controllers and
the turntable framing still fit. Meshes in the file:

  body_a, head_a          A-pose (3D Animation turntable, room visitors)
  body_vr, head_vr        VR user, right hand reaching forward
  body_a_low, head_a_low  low-poly A-pose for the wireframe pass

Heads are modelled round the neck pivot (y = 0 at NECK_Y), like lib/human.ts.
"""
import math
import os
import sys

import bpy

sys.path.append(os.path.dirname(__file__))
from common import P, export_glb, preview, reset  # noqa: E402

NECK_Y = 1.4

POSES = {
    'a': {
        'R': ((0.32, 1.12, 0.0), (0.55, 0.62, 0.02), (0.72, 0.14, 0.06)),
        'L': ((-0.32, 1.12, 0.0), (-0.55, 0.62, 0.02), (-0.72, 0.14, 0.06)),
    },
    'vr': {
        'R': ((0.32, 1.12, 0.0), (0.44, 0.76, 0.3), (0.36, 0.96, 0.64)),
        'L': ((-0.32, 1.12, 0.0), (-0.47, 0.66, 0.12), (-0.5, 0.36, 0.38)),
    },
}


def add(vs, rs, p, r):
    vs.append(p)
    rs.append(r)
    return len(vs) - 1


def skeleton(pose):
    """Vertices (three.js coords), radii (rx, ry) and edges of the figure's skeleton."""
    vs, rs, es = [], [], []
    pelvis = add(vs, rs, (0, 0.06, 0.0), (0.235, 0.16))
    belly = add(vs, rs, (0, 0.4, 0.01), (0.2, 0.145))
    chest = add(vs, rs, (0, 0.78, 0.03), (0.27, 0.17))
    upper = add(vs, rs, (0, 1.06, 0.0), (0.27, 0.15))
    neck0 = add(vs, rs, (0, 1.25, 0.0), (0.1, 0.095))
    neck1 = add(vs, rs, (0, NECK_Y + 0.02, 0.01), (0.085, 0.082))
    es += [(pelvis, belly), (belly, chest), (chest, upper), (upper, neck0), (neck0, neck1)]

    for x in (0.147, -0.147):
        hip = add(vs, rs, (x, 0.02, 0.0), (0.165, 0.16))
        thigh = add(vs, rs, (x * 1.04, -0.38, 0.02), (0.15, 0.148))
        knee = add(vs, rs, (x * 1.07, -0.78, 0.03), (0.105, 0.105))
        calf = add(vs, rs, (x * 1.1, -1.06, -0.015), (0.105, 0.105))
        ankle = add(vs, rs, (x * 1.14, -1.55, 0.0), (0.075, 0.075))
        ball_ = add(vs, rs, (x * 1.15, -1.67, 0.12), (0.085, 0.055))
        toe = add(vs, rs, (x * 1.15, -1.69, 0.25), (0.072, 0.042))
        es += [(pelvis, hip), (hip, thigh), (thigh, knee), (knee, calf), (calf, ankle), (ankle, ball_), (ball_, toe)]

    for side in ('R', 'L'):
        s, e, w = POSES[pose][side]
        sx = 1 if side == 'R' else -1
        clav = add(vs, rs, (sx * 0.18, 1.12, 0.0), (0.1, 0.085))
        sho = add(vs, rs, s, (0.13, 0.125))
        mid_u = tuple(s[i] * 0.5 + e[i] * 0.5 for i in range(3))
        bicep = add(vs, rs, mid_u, (0.112, 0.105))
        elbow = add(vs, rs, e, (0.084, 0.08))
        mid_l = tuple(e[i] * 0.45 + w[i] * 0.55 for i in range(3))
        fore = add(vs, rs, mid_l, (0.086, 0.074))
        wrist = add(vs, rs, w, (0.06, 0.05))
        d = [w[i] - e[i] for i in range(3)]
        n = math.sqrt(sum(c * c for c in d))
        d = [c / n for c in d]
        palm = add(vs, rs, tuple(w[i] + d[i] * 0.07 for i in range(3)), (0.082, 0.04))
        tip = add(vs, rs, tuple(w[i] + d[i] * 0.15 for i in range(3)), (0.062, 0.03))
        es += [(upper, clav), (clav, sho), (sho, bicep), (bicep, elbow), (elbow, fore), (fore, wrist), (wrist, palm), (palm, tip)]
    return vs, rs, es, pelvis


def build_body(name, pose, levels):
    vs, rs, es, root = skeleton(pose)
    me = bpy.data.meshes.new(name)
    me.from_pydata([P(*v) for v in vs], es, [])
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    skin = o.modifiers.new('skin', 'SKIN')
    skin.branch_smoothing = 0.6
    skin.use_smooth_shade = True
    for i, sv in enumerate(me.skin_vertices[0].data):
        sv.radius = rs[i]
        sv.use_root = i == root
    if levels:
        sub = o.modifiers.new('sub', 'SUBSURF')
        sub.levels = levels
        sub.render_levels = levels
    bpy.ops.object.modifier_apply(modifier='skin')
    if levels:
        bpy.ops.object.modifier_apply(modifier='sub')
    bpy.ops.object.shade_smooth()
    o.select_set(False)
    return o


def ellipsoid(name, r, c, seg):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=max(8, seg // 2), radius=1, location=P(*c))
    o = bpy.context.active_object
    o.scale = (r[0], r[2], r[1])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bpy.ops.object.shade_smooth()
    o.name = name
    return o


def build_head(name, low=False):
    """Designer-mannequin head round the neck pivot: egg-shaped skull and jaw, fused and smoothed."""
    seg = 12 if low else 40
    parts = [
        ellipsoid(name + '_skull', (0.15, 0.19, 0.17), (0, 0.2, 0.0), seg),
        ellipsoid(name + '_jaw', (0.1, 0.1, 0.12), (0, 0.09, 0.04), seg),
    ]
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    o = bpy.context.active_object
    if not low:
        # fuse the pieces into one smooth surface
        rm = o.modifiers.new('remesh', 'REMESH')
        rm.mode = 'VOXEL'
        rm.voxel_size = 0.012
        bpy.ops.object.modifier_apply(modifier='remesh')
        sm = o.modifiers.new('smooth', 'CORRECTIVE_SMOOTH')
        sm.iterations = 6
        bpy.ops.object.modifier_apply(modifier='smooth')
        dec = o.modifiers.new('dec', 'DECIMATE')
        dec.ratio = 0.35
        bpy.ops.object.modifier_apply(modifier='dec')
        bpy.ops.object.shade_smooth()
    o.name = name
    o.select_set(False)
    return o


reset()
objs = [
    build_body('body_a', 'a', 2), build_head('head_a'),
    build_body('body_vr', 'vr', 2), build_head('head_vr'),
    build_body('body_a_low', 'a', 0), build_head('head_a_low', low=True),
]
export_glb('human.glb', objs)

# preview: A-pose and VR side by side, heads placed on the necks
for o in objs:
    o.hide_render = o.name not in ('body_a', 'head_a', 'body_vr', 'head_vr')
for o in objs:
    if o.name.startswith('head'):
        o.location = P(0, NECK_Y, 0)
    if o.name.endswith('_vr'):
        o.location = (o.location.x + 1.8, o.location.y, o.location.z)
preview('human.png', (0.9, 0.0, 7.5), (0.9, -0.05, 0), lens=45)
