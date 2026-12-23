"""Holt v84: Idle_b -> Jog8_v2 run start and Jog8_v2 -> Idle_b run stop.

blender -b Holt-v83-straps.blend -P holt_v84_run_start_stop.py -- Holt-v84-run-start-stop.blend

Used when L2 (accelerate) is held: the stick takes the character straight from idle into a jog,
and releasing it from a jog brakes into idle without passing through the walk.
Both clips are in place at 24 fps like every other gait. The cadence stays at jog rate while the
stride grows (or shrinks) from zero, so the planted foot always travels at the body's ground speed,
which holt_game_export.py measures for the runtime. Helpers follow holt_v78_transitions.py.
"""
import bpy, sys, math, numpy as np
from mathutils import Vector, Quaternion, Euler
from pathlib import Path
from math import sin, cos, radians as rad

s = bpy.context.scene
o = bpy.data.objects['Holt_mesh']
arm = o.parent
P = arm.pose.bones
B = arm.data.bones
target = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
assert target.suffix == '.blend' and not target.exists(), target
assert s.render.fps == 24
I, J = 'Idle_b', 'Jog8_v2'
period = {I: 168, J: 17}
for n in ('Idle_b_to_Jog8_v2', 'Jog8_v2_to_Idle_b'):
    assert n not in bpy.data.actions

def bank(clip):
    return clip.layers[0].strips[0].channelbag(clip.slots[0])
def channels(name):
    return {(f.data_path, f.array_index): f for f in bank(bpy.data.actions[name]).fcurves}
keys = list(channels(J))
names = sorted({k.split('"')[1] for k, i in keys})
idx = {n: j for j, n in enumerate(names)}
isq = np.array([P[n].rotation_mode == 'QUATERNION' for n in names])
spec = [(idx[k.split('"')[1]], i + (0 if k.endswith('.location') else 3)) for k, i in keys]
rows, cols = np.array(spec).T
curves = {}
for name in period:
    d = channels(name)
    assert set(d) <= set(keys)
    curves[name] = [d.get(k) for k in keys]
neutral = np.zeros((len(names), 7))
neutral[isq, 3] = 1.
def read(name, f):
    r = neutral.copy()
    r[rows, cols] = [c.evaluate(f) if c else neutral[i, j] for c, (i, j) in zip(curves[name], spec)]
    r[isq, 3:] /= np.linalg.norm(r[isq, 3:], axis=1)[:, None]
    return r
def gait(name, p):
    return read(name, 1 + (3 + p * period[name]) % period[name])
def smooth(t, x=0., y=1.):
    u = max(0., min(1., (t - x) / (y - x)))
    return u * u * (3 - 2 * u)
def mix(x, y, w): return x + (y - x) * w
def blend(x, y, w):
    b = y.copy()
    b[isq & ((x[:, 3:] * b[:, 3:]).sum(1) < 0), 3:] *= -1
    r = mix(x, b, w)
    r[isq, 3:] /= np.linalg.norm(r[isq, 3:], axis=1)[:, None]
    return r
def envelope(t, a, b, c):
    return smooth(t, a, b) * (1 - smooth(t, b, c))

mesh = o.data
sole = {v for poly in mesh.polygons if mesh.materials[poly.material_index].name == 'WedgeSole' for v in poly.vertices}
footdata = {}
for side, c, sg in [('Right', 'R', -1), ('Left', 'L', 1)]:
    ankle = B[side + 'Foot'].head_local
    T = B[side + 'ToeBase'].head_local
    ids = [i for i in sole if mesh.vertices[i].co.x * sg > 0]
    group = o.vertex_groups[side + 'ToeBase'].index
    wt = np.array([sum(g.weight for g in mesh.vertices[i].groups if g.group == group) for i in ids])
    v = np.array([mesh.vertices[i].co[:] for i in ids])
    footdata[c] = (v[:, 1] - ankle.y, v[:, 2] - ankle.z, T.y - ankle.y, T.z - ankle.z, wt)
def floor_offset(c, th, bend):
    y, z, ty, tz, w = footdata[c]
    sy = sin(rad(th)); cz = cos(rad(th))
    hz = y * sy + z * cz
    toe = ty * sy + tz * cz + (y - ty) * sin(rad(th - bend)) + (z - tz) * cos(rad(th - bend))
    return -float((hz + (toe - hz) * w).min())
TOE = {'L': 'LeftToeBase', 'R': 'RightToeBase'}
def boot(p, c):
    n = 'IK_Foot.' + c
    M = B[n].matrix_local
    R = M.to_3x3()
    v = p[idx[n]]
    x, y, z = M @ Vector(v[:3])
    pitch, banking, yaw = np.degrees((R @ Quaternion(v[3:]).to_matrix() @ R.transposed()).to_euler())
    bend = math.degrees(Quaternion(p[idx[TOE[c]], 3:]).to_euler().x)
    return np.array([x, y, z - floor_offset(c, pitch, bend), pitch, yaw, bend])
def put(p, c, b):
    x, y, g, pitch, yaw, bend = b
    n = 'IK_Foot.' + c
    M = B[n].matrix_local
    R = M.to_3x3()
    p[idx[n], :3] = M.inverted() @ Vector((x, y, g + floor_offset(c, pitch, bend)))
    p[idx[n], 3:] = (R.transposed() @ Euler((rad(pitch), 0, rad(yaw))).to_matrix() @ R).to_quaternion()
    p[idx[TOE[c]], 3:] = Quaternion((1, 0, 0), rad(bend))

idle = read(I, 1.)
# Mean foot placement over the jog loop: stride offsets are scaled about this.
loop = [gait(J, q / 68) for q in range(68)]
mean = {c: np.mean([boot(p, c) for p in loop], axis=0) for c in 'LR'}
delay = np.array([1.2 if ('Hand' in n or 'Elbow' in n or 'Shoulder' in n) else
                  .6 if n in ('Head', 'Neck', 'Backpack') else 0. for n in names])

def feet(p, q, stride, lift, w):
    """Feet from jog phase q with stride scale and lift scale, blended laterally to idle by w."""
    g = gait(J, q)
    for c in 'LR':
        rest = boot(idle, c)
        b = boot(g, c)
        v = b.copy()
        v[0] = mix(rest[0], b[0], w)                       # lateral placement
        v[4] = mix(rest[4], b[4], w)                       # yaw
        v[1] = mix(rest[1], b[1], stride)                  # fore/aft grows from the idle stance
        v[2] = mix(rest[2], b[2], lift)                    # clearance
        v[3] = mix(rest[3], b[3], lift)                    # heel/toe roll
        v[5] = mix(rest[5], b[5], lift)
        put(p, c, v)
    return p

# ---- Run start: 12 frames (0.5 s) -------------------------------------------------------------
TS = 12
Q0 = 0.48          # jog phase at the first push. Phase 0 = right contact at frame 4; the left leg
                   # leads off the support of the right foot, so the swing starts on the left.
def start(t):
    q = Q0 + t / period[J]
    w = np.array([smooth(t, 0 + d, TS - 1.5 + d) for d in delay])[:, None]
    p = blend(idle, gait(J, q), np.minimum(w, 1))
    stride = smooth(t, 0, TS) ** 0.85
    lift = smooth(t, 0, TS * .45)
    p = feet(p, q, stride, lift, smooth(t, 0, TS * .8))
    # Drop and lean into the first step: hips sink a little before the push.
    p[idx['Hips'], 1] -= .018 * envelope(t, 0, 3, 8)
    return p
END_START = Q0 + TS / period[J]          # jog phase the runtime continues from

# ---- Run stop: 14 frames (0.58 s) -------------------------------------------------------------
TT = 14
def stop(t):
    q = t / period[J] * mix(1, .55, smooth(t, 0, TT))       # cadence slows as the steps shorten
    w = np.array([smooth(t, 2 + 2 * d, TT) for d in delay])[:, None]
    p = blend(gait(J, q), idle, np.minimum(w, 1))
    stride = 1 - smooth(t, 0, TT * .8)
    lift = 1 - smooth(t, 0, TT * .7)
    p = feet(p, q, stride, lift, 1 - smooth(t, 3, TT))
    # Brake: sink and lean back briefly as the last foot plants, then settle.
    p[idx['Hips'], 1] -= .022 * envelope(t, 2, 6, TT)
    p[idx['Hips'], 2] += .015 * envelope(t, 1, 5, TT)
    return p

act = bpy.data.actions[J]
def write(name, data):
    c = act.copy()
    c.name = name
    c.use_fake_user = True
    for k in list(c.keys()): del c[k]
    fc = bank(c).fcurves
    for f in list(fc): fc.remove(f)
    frames = 1 + np.arange(len(data)) * .25
    c.use_frame_range = True
    c.frame_start = 1
    c.frame_end = int(frames[-1])
    c.use_cyclic = False
    vals = np.stack(data)
    assert np.isfinite(vals).all()
    for j in range(1, len(data)):
        vals[j, isq & ((vals[j, :, 3:] * vals[j - 1, :, 3:]).sum(1) < 0), 3:] *= -1
    for (path, index), (row, col) in zip(keys, spec):
        f = fc.new(path, index=index, group_name=names[row])
        pts = f.keyframe_points
        pts.add(len(data))
        pts.foreach_set('co', np.column_stack((frames, vals[:, row, col])).astype('f').ravel())
        for pt in pts: pt.interpolation = 'LINEAR'
        f.update()
    print(name, 'duration', frames[-1] - 1, flush=True)
    return c

a = write('Idle_b_to_Jog8_v2', [start(j * .25) for j in range(4 * TS + 1)])
end_frame = 1 + (3 + END_START * period[J]) % period[J]
a['from_action'], a['from_frame'] = I, 1
a['to_action'], a['to_frame'] = J, round(end_frame, 3)
a['duration_frames'] = TS
# The last start pose must be the jog pose at the continuation frame.
assert np.abs(start(TS)[:, :3] - gait(J, END_START)[:, :3]).max() < 1e-4
b = write('Jog8_v2_to_Idle_b', [stop(j * .25) for j in range(4 * TT + 1)])
b['from_action'], b['from_frame'] = J, 4
b['to_action'], b['to_frame'] = I, 1
b['duration_frames'] = TT
assert np.abs(stop(TT)[:, :3] - idle[:, :3]).max() < 1e-4
print('start continues Jog8_v2 at frame', round(end_frame, 3))
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(target), compress=True)
