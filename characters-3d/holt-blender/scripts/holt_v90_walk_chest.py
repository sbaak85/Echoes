"""Holt v90: v87's Walk2 with a slightly lifted, steadier chest. Nothing else changes.

The user preferred v87's natural arms over the v88/v89 tactical rework, so v90 starts again from
v87 and only:
- lifts the chest: the ribcage tilts back 1.5 deg, the lower back takes 0.7 deg more lean;
- keeps 85% of the shoulder-line counter-rotation (about 15.6 -> 13 deg).
The head is turned back to its v87 world orientation, so the gaze is unchanged. Arms (IK hands
follow the chest), legs, feet, timing and cadence are v87's. Transitions take the change over the
frames on their walk side.

Blender 5.3 -b Holt-v87-walk.blend -P holt_v90_walk_chest.py -- Holt-v90-walk.blend
For the reduced mesh: -b Holt-v87-56k.blend -P holt_v90_walk_chest.py -- Holt-v90-56k.blend Holt-v90-walk.blend
"""
import bpy, sys, math, numpy as np
from pathlib import Path
from math import radians as rad
from mathutils import Matrix
args = sys.argv[sys.argv.index('--') + 1:]
target = Path(args[0]).resolve()
assert not target.exists() and target.suffix == '.blend'
s = bpy.context.scene
o = bpy.data.objects['Holt_mesh']
arm = o.parent
a = arm.animation_data
P = arm.pose.bones
B = arm.data.bones
actions = bpy.data.actions
W = 'Walk2'
assert s.render.fps == 24 and tuple(actions[W].curve_frame_range) == (1, 26)
affected = [W, 'Idle_b_to_Walk2', 'Walk2_to_Idle_b', 'Walk2_to_Fast6_v3', 'Fast6_v3_to_Walk2']
EDIT = ['CTRL_Abdomen', 'CTRL_Ribcage', 'Head']
LUMBAR_FWD, CHEST_BACK, YAW_KEEP = 0.7, 1.5, 0.85
def bank(c): return c.layers[0].strips[0].channelbag(c.slots[0])
def channels(c): return {(f.data_path, f.array_index): f for f in bank(actions[c]).fcurves}
def ease(t):
    t = min(max(t, 0), 1)
    return t * t * (3 - 2 * t)
def finish():
    a.action = actions[W]
    s.use_preview_range = False
    s.frame_start = 1; s.frame_end = 25
    s.frame_set(1)
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(target), compress=True)

for name in affected:
    assert name + '_v87' not in actions
    old = actions[name]
    old.use_fake_user = True
    old.name = name + '_v87'
    if 'from_action' in old:
        for key in ('from_action', 'to_action'):
            if old[key] == W: old[key] = W + '_v87'

if len(args) > 1:
    with bpy.data.libraries.load(str(Path(args[1]).resolve()), link=False) as (src, dst):
        assert set(affected) <= set(src.actions)
        dst.actions = affected[:]
        dst.armatures = src.armatures[:]
    for rig in dst.armatures:
        assert set(rig.bones.keys()) == set(B.keys())
        assert all(np.allclose(b.matrix_local, B[b.name].matrix_local, atol=1e-6) for b in rig.bones)
        bpy.data.armatures.remove(rig)
    for c in dst.actions: c.use_fake_user = True
    finish()
    raise SystemExit

clip = actions[W + '_v87'].copy()
clip.name = W
clip.use_fake_user = True
a.action = clip
update = bpy.context.view_layer.update
def frame(t): s.frame_set(int(t), subframe=float(t % 1))
# A pose bone's .matrix is only refreshed by a view-layer update, so every edit is followed by one.
def rot_world(n, axis, deg):
    p = P[n]
    m = p.matrix.copy()
    pv = p.head.copy()
    p.matrix = Matrix.Translation(pv) @ Matrix.Rotation(rad(deg), 4, axis) @ Matrix.Translation(-pv) @ m
    update()
def shoulder_yaw():
    v = P['LeftArm'].head - P['RightArm'].head
    return math.degrees(math.atan2(v.y, v.x))
hide = o.hide_viewport
o.hide_viewport = True
yaw0 = []
for j in range(50):
    frame(1 + j * .5); update()
    yaw0.append(shoulder_yaw())
yaw0 = np.array(yaw0) - np.mean(yaw0)
records = []
for j in range(50):
    frame(1 + j * .5); update()
    head_rot = P['Head'].matrix.to_3x3().copy()
    rot_world('CTRL_Abdomen', 'X', LUMBAR_FWD)
    rot_world('CTRL_Ribcage', 'X', -CHEST_BACK - LUMBAR_FWD)
    rot_world('CTRL_Ribcage', 'Z', -(1 - YAW_KEEP) * yaw0[j])
    # Head back to its v87 orientation in the world.
    h = P['Head']
    h.matrix = Matrix.Translation(h.matrix.translation) @ head_rot.to_4x4()
    update()
    records.append({n: P[n].matrix_basis.copy() for n in EDIT})
records.append(records[0])
for f in bank(clip).fcurves:
    n = f.data_path.split('"')[1]
    if n not in EDIT: continue
    assert len(f.keyframe_points) == 51, (f.data_path, len(f.keyframe_points))
    mode = P[n].rotation_mode
    for rec, kp in zip(records, f.keyframe_points):
        m = rec[n]
        if f.data_path.endswith('location'): v = m.translation
        elif f.data_path.endswith('rotation_euler'): v = m.to_euler(mode)
        elif f.data_path.endswith('rotation_quaternion'): v = m.to_quaternion()
        else: continue
        kp.co.y = v[f.array_index]
        kp.handle_left_type = kp.handle_right_type = 'AUTO_CLAMPED'
    f.update()
o.hide_viewport = hide

new = channels(W); orig = channels(W + '_v87')
for name in affected[1:]:
    trans = actions[name + '_v87'].copy()
    trans.name = name
    trans.use_fake_user = True
    begin = trans['from_action'] == W + '_v87'
    trans['from_action' if begin else 'to_action'] = W
    duration = trans['duration_frames']
    anchor = trans['from_frame' if begin else 'to_frame']
    for k, f in channels(name).items():
        if k[0].split('"')[1] not in EDIT: continue
        for pt in f.keyframe_points:
            d = pt.co.x - 1 - (0 if begin else duration)
            if abs(d) >= 9: continue
            t = 1 + (anchor - 1 + d) % 25
            v = (new[k].evaluate(t) - orig[k].evaluate(t)) * (1 - ease(abs(d) / 9))
            pt.co.y += v; pt.handle_left.y += v; pt.handle_right.y += v
        f.update()
finish()
