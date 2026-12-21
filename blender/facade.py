"""Classical facade for the Projection Mapping stage -> public/models/facade.glb

Same footprint as the old code-built temple (7.2 wide, 4.7 tall, steps at y = 0),
so the projection shows and the film still line up with it.
"""
import math
import os
import sys

import bmesh
import bpy

sys.path.append(os.path.dirname(__file__))
from common import P, box, cylinder, torus, prism, join_all, export_glb, preview, reset  # noqa: E402

reset()

FRONT = 0.45            # column line (z)
COLS = [-2.6 + i * 1.04 for i in range(6)]
TOP_STEP = 0.54


def vertical_torus(name, major, minor, x, y, z, half=False, seg=48):
    """Torus standing in the facade plane (three.js x/y), optionally only its upper half (an arch)."""
    o = torus(name, major, minor, x, y, z, rot=(math.pi / 2, 0, 0), major_seg=seg, minor_seg=10)
    if half:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        cz = P(x, y, z)[2]
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y < -0.001], context="VERTS")  # local y is up after the 90° turn
        bm.to_mesh(o.data)
        bm.free()
    return o


def fluted_shaft(name, x, y0, y1, z, r0, r1, flutes=20):
    """Column shaft with flutes and a slight taper (entasis)."""
    verts_n = flutes * 2
    o = cylinder(name, r0, r1, y1 - y0, x, y0, z, verts=verts_n)
    me = o.data
    cx, cy = P(x, 0, z)[0], P(x, 0, z)[1]
    for v in me.vertices:
        dx, dy = v.co.x, v.co.y          # object space (origin at the shaft centre)
        ang = math.atan2(dy, dx)
        k = round(ang / (2 * math.pi / verts_n))
        if k % 2:
            v.co.x *= 0.9
            v.co.y *= 0.9
    # a few horizontal loops so the taper reads as a curve
    m = o.modifiers.new('sub', 'SUBSURF')
    m.levels = 1
    m.subdivision_type = 'SIMPLE'
    return o


# ---------------------------------------------------------------- steps
box('step1', 7.2, 0.18, 2.2, 0, 0.09, 0.3, bevel=0.012)
box('step2', 6.8, 0.18, 1.9, 0, 0.27, 0.2, bevel=0.012)
box('step3', 6.4, 0.18, 1.6, 0, 0.45, 0.1, bevel=0.012)

# ---------------------------------------------------------------- cella wall behind the columns
box('wall', 6.0, 2.46, 0.8, 0, TOP_STEP + 1.23, -0.35)
box('wall_base', 6.1, 0.16, 0.88, 0, TOP_STEP + 0.08, -0.35, bevel=0.01)
box('string_course', 6.08, 0.07, 0.86, 0, 2.32, -0.35, bevel=0.01)
for sx in (-1, 1):
    box(f'anta_{sx}', 0.32, 2.46, 0.92, sx * 2.92, TOP_STEP + 1.23, -0.33, bevel=0.01)
    box(f'anta_cap_{sx}', 0.4, 0.1, 1.0, sx * 2.92, 2.96, -0.33, bevel=0.01)

# door with architrave frame, panels and a small pediment over it
DOOR_W, DOOR_H = 0.92, 1.62
box('door', DOOR_W, DOOR_H, 0.06, 0, TOP_STEP + DOOR_H / 2, 0.02)
for sx in (-1, 1):
    box(f'door_jamb_{sx}', 0.12, DOOR_H + 0.06, 0.1, sx * (DOOR_W / 2 + 0.06), TOP_STEP + DOOR_H / 2 + 0.03, 0.08, bevel=0.01)
box('door_lintel', DOOR_W + 0.34, 0.14, 0.12, 0, TOP_STEP + DOOR_H + 0.13, 0.09, bevel=0.01)
prism('door_ped', [(-0.66, 0), (0.66, 0), (0, 0.26)], 0.12, 0.15, y0=TOP_STEP + DOOR_H + 0.2)
for row in range(3):
    for sx in (-1, 1):
        box(f'door_panel_{row}_{sx}', 0.32, 0.4, 0.03, sx * 0.21, TOP_STEP + 0.28 + row * 0.5, 0.06, bevel=0.008)

# arched windows either side of the door
for sx in (-1, 1):
    wx = sx * 1.56
    box(f'win_glass_{sx}', 0.58, 0.82, 0.03, wx, 1.86, 0.03)
    box(f'win_mull_v_{sx}', 0.03, 0.82, 0.05, wx, 1.86, 0.05)
    box(f'win_mull_h_{sx}', 0.58, 0.03, 0.05, wx, 1.9, 0.05)
    box(f'win_sill_{sx}', 0.82, 0.06, 0.16, wx, 1.42, 0.1, bevel=0.01)
    for jx in (-1, 1):
        box(f'win_jamb_{sx}_{jx}', 0.07, 0.86, 0.09, wx + jx * 0.325, 1.88, 0.07, bevel=0.006)
    vertical_torus(f'win_arch_{sx}', 0.32, 0.04, wx, 2.3, 0.07, half=True)
    box(f'win_keystone_{sx}', 0.1, 0.14, 0.11, wx, 2.62, 0.09, bevel=0.01)
    # fanlight inside the arch
    bpy.ops.mesh.primitive_circle_add(vertices=32, radius=0.29, fill_type='NGON', location=P(wx, 2.3, 0.03), rotation=(math.pi / 2, 0, 0))

# ---------------------------------------------------------------- Ionic columns
for i, x in enumerate(COLS):
    z = FRONT
    box(f'plinth_{i}', 0.48, 0.08, 0.48, x, TOP_STEP + 0.04, z, bevel=0.01)
    torus(f'torus_lo_{i}', 0.2, 0.045, x, TOP_STEP + 0.12, z)
    torus(f'torus_hi_{i}', 0.183, 0.028, x, TOP_STEP + 0.19, z)
    fluted_shaft(f'shaft_{i}', x, TOP_STEP + 0.2, 2.8, z, 0.19, 0.165)
    torus(f'neck_{i}', 0.168, 0.02, x, 2.81, z)
    cylinder(f'echinus_{i}', 0.18, 0.235, 0.08, x, 2.82, z, verts=32)
    # volutes: scrolls on the front and back faces
    for sx in (-1, 1):
        for zz in (z + 0.2, z - 0.2):
            vertical_torus(f'volute_{i}_{sx}_{zz:.2f}', 0.07, 0.026, x + sx * 0.2, 2.86, zz, seg=24)
            cylinder(f'volute_eye_{i}_{sx}_{zz:.2f}', 0.03, 0.03, 0.02, x + sx * 0.2, 2.85, zz, verts=12)
    box(f'volute_band_{i}', 0.46, 0.06, 0.42, x, 2.88, z, bevel=0.01)
    box(f'abacus_{i}', 0.52, 0.06, 0.52, x, 2.95, z, bevel=0.012)

# ---------------------------------------------------------------- entablature
box('architrave_1', 6.6, 0.09, 1.5, 0, 3.025, 0.1, bevel=0.005)
box('architrave_2', 6.64, 0.09, 1.52, 0, 3.115, 0.1, bevel=0.005)
box('architrave_3', 6.68, 0.06, 1.55, 0, 3.19, 0.1, bevel=0.005)
box('frieze', 6.6, 0.2, 1.48, 0, 3.32, 0.1)
# triglyphs over each column and between, rosettes in the metopes
xs = []
for i in range(len(COLS) - 1):
    xs += [COLS[i], (COLS[i] + COLS[i + 1]) / 2]
xs += [COLS[-1]]
for k, x in enumerate(xs):
    for gx in (-0.04, 0.0, 0.04):
        box(f'trig_{k}_{gx}', 0.028, 0.18, 0.05, x + gx, 3.32, 0.86)
    box(f'trig_cap_{k}', 0.15, 0.025, 0.06, x, 3.415, 0.86)
for k in range(len(xs) - 1):
    mx = (xs[k] + xs[k + 1]) / 2
    vertical_torus(f'rosette_{k}', 0.045, 0.018, mx, 3.32, 0.85, seg=20)
# dentils and cornice
n_dent = 60
for k in range(n_dent):
    x = -3.3 + k * (6.6 / (n_dent - 1))
    box(f'dentil_{k}', 0.055, 0.055, 0.07, x, 3.46, 0.87)
box('cornice', 6.92, 0.08, 1.7, 0, 3.53, 0.1, bevel=0.012)
box('cornice_crown', 6.84, 0.05, 1.62, 0, 3.595, 0.08, bevel=0.01)

# ---------------------------------------------------------------- pediment
PED_Y, PED_HW, PED_H = 3.62, 3.4, 1.05
prism('tympanum', [(-PED_HW + 0.25, 0), (PED_HW - 0.25, 0), (0, PED_H - 0.12)], 1.35, 0.72, y0=PED_Y)
prism('ped_back', [(-PED_HW, 0), (PED_HW, 0), (0, PED_H)], 1.2, 0.55, y0=PED_Y)
slope = math.atan2(PED_H, PED_HW)
length = math.hypot(PED_HW, PED_H) + 0.08
for sx in (-1, 1):
    o = box(f'raking_{sx}', length, 0.13, 1.66, sx * PED_HW / 2, PED_Y + PED_H / 2 + 0.04, 0.1, bevel=0.012)
    o.rotation_euler = (0, sx * slope, 0)      # three.js z-rotation == Blender -y rotation
    # modillions under the raking cornice
    for k in range(11):
        t = (k + 0.5) / 11
        mx = sx * PED_HW * (1 - t)
        my = PED_Y + PED_H * t - 0.07
        m = box(f'modillion_{sx}_{k}', 0.07, 0.05, 0.08, mx, my, 0.86)
        m.rotation_euler = (0, sx * slope, 0)
# oculus and garlands in the tympanum
vertical_torus('oculus', 0.26, 0.05, 0, PED_Y + 0.43, 0.74)
bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=0.2, depth=0.04, location=P(0, PED_Y + 0.43, 0.73), rotation=(math.pi / 2, 0, 0))
for sx in (-1, 1):
    vertical_torus(f'wreath_{sx}', 0.14, 0.035, sx * 1.35, PED_Y + 0.27, 0.74, seg=28)
    for k in range(7):
        t = k / 6
        gx = sx * (0.35 + t * 0.85)
        gy = PED_Y + 0.33 - math.sin(t * math.pi) * 0.12
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=0.035, location=P(gx, gy, 0.74))

# acroteria: palmette at the apex, urns at the corners
cylinder('acro_base', 0.14, 0.1, 0.08, 0, PED_Y + PED_H + 0.06, 0.1, verts=24)
bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.11, location=P(0, PED_Y + PED_H + 0.25, 0.1))
bpy.context.active_object.scale = (0.8, 0.5, 1.3)
for sx in (-1, 1):
    ux = sx * (PED_HW - 0.1)
    cylinder(f'urn_foot_{sx}', 0.1, 0.07, 0.06, ux, PED_Y + 0.05, 0.1, verts=20)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.11, location=P(ux, PED_Y + 0.2, 0.1))
    cylinder(f'urn_lid_{sx}', 0.06, 0.03, 0.08, ux, PED_Y + 0.29, 0.1, verts=16)

for o in bpy.context.scene.objects:
    if o.type == 'MESH' and not o.data.polygons[0].use_smooth:
        pass
facade = join_all('facade')
# crisp edges on boxes, smooth on round parts
bpy.ops.object.shade_auto_smooth(angle=math.radians(35))
export_glb('facade.glb', [facade])

preview('facade.png', (5.5, 2.6, 9.0), (0, 2.1, 0), lens=38)
