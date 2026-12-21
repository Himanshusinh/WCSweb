"""Tower parts for the Architecture Viz stage -> public/models/tower.glb

The scene stacks one floor module 16 times (so Explode / Night keep working
per floor), then adds a podium and a rooftop crown. Meshes in the file:

  floor_frame   slab with rounded edge, balcony, glass railing, mullions (slab-local, slab centred on y = 0)
  floor_glass   curtain-wall glass, centred on its own origin (the scene lifts it by FLOOR_H / 2)
  podium        lobby plinth with steps, canopy and columns (top at y = 0)
  crown         rooftop plant room and crown frame (sits on y = 0, the roof slab top)
"""
import math
import os
import sys

import bpy

sys.path.append(os.path.dirname(__file__))
from common import box, cylinder, join_all, export_glb, preview, reset, P  # noqa: E402

FLOOR_H = 0.38
SW, SD = 2.4, 1.7          # slab
GW, GD = 2.28, 1.58        # glass line
GH = FLOOR_H - 0.06


def grouped(name, build):
    """Build some parts, join them into one object named `name`, return it."""
    before = set(bpy.data.objects)
    build()
    parts = [o for o in bpy.data.objects if o not in before]
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.join()
    o = bpy.context.active_object
    # pivot back at the world origin, so placing copies works as expected
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o.name = name
    o.select_set(False)
    return o


def floor_frame():
    box('slab', SW, 0.06, SD, 0, 0, 0, bevel=0.018)
    # balcony on the long front side, with a glass railing and a slim top rail
    box('balcony', 1.5, 0.045, 0.26, 0.2, -0.005, SD / 2 + 0.12, bevel=0.012)
    box('rail_glass', 1.46, 0.11, 0.01, 0.2, 0.085, SD / 2 + 0.245)
    box('rail_top', 1.5, 0.012, 0.02, 0.2, 0.145, SD / 2 + 0.245, bevel=0.004)
    for sx in (-1, 1):
        box(f'rail_side_{sx}', 0.01, 0.11, 0.24, 0.2 + sx * 0.745, 0.085, SD / 2 + 0.125)
    # mullions round the glass line
    y = 0.03 + GH / 2
    n_x, n_z = 13, 9
    for i in range(n_x):
        x = -GW / 2 + i * GW / (n_x - 1)
        for z in (-GD / 2, GD / 2):
            box(f'mul_x_{i}_{z}', 0.014, GH, 0.018, x, y, z)
    for i in range(1, n_z - 1):
        z = -GD / 2 + i * GD / (n_z - 1)
        for x in (-GW / 2, GW / 2):
            box(f'mul_z_{i}_{x}', 0.018, GH, 0.014, x, y, z)
    # transom: one horizontal bar at sill height all round
    box('transom_f', GW, 0.01, 0.02, 0, 0.12, GD / 2)
    box('transom_b', GW, 0.01, 0.02, 0, 0.12, -GD / 2)
    box('transom_l', 0.02, 0.01, GD, -GW / 2, 0.12, 0)
    box('transom_r', 0.02, 0.01, GD, GW / 2, 0.12, 0)


def floor_glass():
    box('glass', GW, GH, GD, 0, 0, 0)


def podium():
    box('plinth', 4.2, 0.24, 3.2, 0, -0.12, 0, bevel=0.02)
    for k in range(3):
        box(f'step_{k}', 1.8 - k * 0.2, 0.08, 0.3, 0, -0.2 + k * 0.08, 1.75 - k * 0.1, bevel=0.01)
    # recessed lobby glass and a cantilevered canopy on slim columns
    box('lobby_glass', 2.6, 0.5, 1.9, 0, 0.25, 0)
    box('canopy', 3.0, 0.05, 2.5, 0, 0.53, 0.2, bevel=0.015)
    for x in (-1.3, -0.45, 0.45, 1.3):
        cylinder(f'col_{x}', 0.03, 0.03, 0.5, x, 0.0, 1.35, verts=16)
    # planters along the edge
    for x in (-1.75, 1.75):
        box(f'planter_{x}', 0.5, 0.12, 0.5, x, 0.06, 1.2, bevel=0.01)


def crown():
    box('plant_room', 1.3, 0.28, 0.9, -0.25, 0.14, -0.15, bevel=0.015)
    # open crown frame round the roof edge
    h = 0.42
    for x in (-SW / 2 + 0.03, SW / 2 - 0.03):
        for z in (-SD / 2 + 0.03, SD / 2 - 0.03):
            box(f'post_{x}_{z}', 0.04, h, 0.04, x, h / 2, z)
    for z in (-SD / 2 + 0.03, SD / 2 - 0.03):
        box(f'beam_x_{z}', SW, 0.04, 0.04, 0, h, z)
    for x in (-SW / 2 + 0.03, SW / 2 - 0.03):
        box(f'beam_z_{x}', 0.04, 0.04, SD, x, h, 0)
    for i in range(1, 8):
        x = -SW / 2 + i * SW / 8
        box(f'louvre_{i}', 0.02, 0.03, SD, x, h, 0)
    box('mast', 0.03, 0.5, 0.03, 0.6, 0.53, 0.3)


reset()
objs = [grouped('floor_frame', floor_frame), grouped('floor_glass', floor_glass),
        grouped('podium', podium), grouped('crown', crown)]
for o in objs:
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.shade_auto_smooth(angle=math.radians(35))
    o.select_set(False)
export_glb('tower.glb', objs)

# preview: a stack of floors on the podium with the crown on top
for o in objs:
    o.hide_render = True
podium_o = objs[2].copy(); bpy.context.collection.objects.link(podium_o); podium_o.hide_render = False
for i in range(16):
    f = objs[0].copy(); bpy.context.collection.objects.link(f); f.hide_render = False
    f.location = P(0, 0.03 + i * FLOOR_H, 0)
    f.rotation_euler = (0, 0, i * 0.045)
    g = objs[1].copy(); bpy.context.collection.objects.link(g); g.hide_render = False
    g.location = P(0, 0.03 + i * FLOOR_H + FLOOR_H / 2, 0)
    g.rotation_euler = (0, 0, i * 0.045)
c = objs[3].copy(); bpy.context.collection.objects.link(c); c.hide_render = False
c.location = P(0, 0.03 + 16 * FLOOR_H + 0.03, 0)
c.rotation_euler = (0, 0, 16 * 0.045)
preview('tower.png', (6.5, 4.5, 8.5), (0, 3.0, 0), lens=40)
