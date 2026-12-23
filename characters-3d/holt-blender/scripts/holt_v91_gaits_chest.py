"""Holt v91: the v90 chest adjustment on every gait and every locomotion transition, built on v87.

Per pose: the ribcage tilts back 1.5 deg (the lower back takes 0.7 deg more lean) and keeps 85%
of the shoulder-line counter-rotation; the head is turned back to its original world orientation,
so the gaze is unchanged. Arms, legs, feet, timing and cadence are untouched.

Weight of the change: 1 on Walk2 / Fast6_v3 / Jog8_v2 and the transitions between them; idle
starts ramp it in over the clip and stops ramp it out, so Idle_b, Idle_a and Use stay as they are.
The edit is a function of the pose alone, so wherever two clips met before they still meet.
Walk2 comes out as in v90. Preview_Gaits_v78 is left as it was.

Blender 5.3 -b Holt-v87-walk.blend -P holt_v91_gaits_chest.py -- Holt-v91-walk.blend
For the reduced mesh: -b Holt-v87-56k.blend -P holt_v91_gaits_chest.py -- Holt-v91-56k.blend Holt-v91-walk.blend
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
GAITS = ['Walk2', 'Fast6_v3', 'Jog8_v2']
CLIPS = GAITS + ['Walk2_to_Fast6_v3', 'Fast6_v3_to_Walk2', 'Fast6_v3_to_Jog8_v2', 'Jog8_v2_to_Fast6_v3',
                 'Idle_b_to_Walk2', 'Walk2_to_Idle_b', 'Idle_b_to_Jog8_v2', 'Jog8_v2_to_Idle_b']
EDIT = ['CTRL_Abdomen', 'CTRL_Ribcage', 'Head']
LUMBAR_FWD, CHEST_BACK, YAW_KEEP = 0.7, 1.5, 0.85
SUFFIX = '_v87'
def bank(c): return c.layers[0].strips[0].channelbag(c.slots[0])
def ease(t):
    t = min(max(t, 0), 1)
    return t * t * (3 - 2 * t)
def finish():
    a.action = actions['Walk2']
    s.use_preview_range = False
    s.frame_start = 1; s.frame_end = 25
    s.frame_set(1)
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(target), compress=True)

assert s.render.fps == 24
for name in CLIPS:
    assert name in actions and name + SUFFIX not in actions, name
# Keep the originals under a suffix; their transition properties point at the suffixed clips.
copies = {}
for name in CLIPS:
    old = actions[name]
    new = old.copy()
    old.name = name + SUFFIX
    new.name = name
    old.use_fake_user = new.use_fake_user = True
    copies[name] = new
    if 'from_action' in old:
        for key in ('from_action', 'to_action'):
            if old[key] in CLIPS: old[key] = old[key] + SUFFIX

if len(args) > 1:
    # Reduced mesh: replace the fresh copies with the finished clips of the full-resolution file.
    for name in CLIPS: actions.remove(copies[name])
    with bpy.data.libraries.load(str(Path(args[1]).resolve()), link=False) as (src, dst):
        assert set(CLIPS) <= set(src.actions)
        dst.actions = CLIPS[:]
        dst.armatures = src.armatures[:]
    for rig in dst.armatures:
        assert set(rig.bones.keys()) == set(B.keys())
        assert all(np.allclose(b.matrix_local, B[b.name].matrix_local, atol=1e-6) for b in rig.bones)
        bpy.data.armatures.remove(rig)
    for c in dst.actions: c.use_fake_user = True
    assert sorted(c.name for c in dst.actions) == sorted(CLIPS), [c.name for c in dst.actions]
    finish()
    raise SystemExit

update = bpy.context.view_layer.update
def frame(t): s.frame_set(int(math.floor(t)), subframe=float(t - math.floor(t)))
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
def weight(clip, t):
    src, dst = clip.get('from_action'), clip.get('to_action')
    if src is None or (src in GAITS and dst in GAITS): return 1.0
    x = (t - clip.frame_range[0]) / (clip.frame_range[1] - clip.frame_range[0])
    return ease(x) if dst in GAITS else 1 - ease(x)

hide = o.hide_viewport
o.hide_viewport = True
for name in CLIPS:
    clip = copies[name]
    a.action = clip
    curves = [f for f in bank(clip).fcurves if f.data_path.split('"')[1] in EDIT]
    times = [k.co.x for k in curves[0].keyframe_points]
    assert all([k.co.x for k in f.keyframe_points] == times for f in curves), name
    records = []
    for t in times:
        frame(t); update()
        w = weight(clip, t)
        head_rot = P['Head'].matrix.to_3x3().copy()
        yaw = shoulder_yaw()
        rot_world('CTRL_Abdomen', 'X', w * LUMBAR_FWD)
        rot_world('CTRL_Ribcage', 'X', -w * (CHEST_BACK + LUMBAR_FWD))
        rot_world('CTRL_Ribcage', 'Z', -w * (1 - YAW_KEEP) * yaw)
        h = P['Head']
        h.matrix = Matrix.Translation(h.matrix.translation) @ head_rot.to_4x4()
        update()
        records.append({n: P[n].matrix_basis.copy() for n in EDIT})
    # Quaternions stay on one hemisphere and Eulers stay continuous from key to key.
    quats, eulers = {}, {}
    for n in EDIT:
        q_prev = e_prev = None
        quats[n], eulers[n] = [], []
        for rec in records:
            q = rec[n].to_quaternion()
            if q_prev is not None and q_prev.dot(q) < 0: q.negate()
            order = P[n].rotation_mode if P[n].rotation_mode not in ('QUATERNION', 'AXIS_ANGLE') else 'XYZ'
            e = rec[n].to_euler(order, e_prev) if e_prev is not None else rec[n].to_euler(order)
            quats[n].append(q); eulers[n].append(e); q_prev, e_prev = q, e
    for f in curves:
        n = f.data_path.split('"')[1]
        for i, (rec, kp) in enumerate(zip(records, f.keyframe_points)):
            m = rec[n]
            if f.data_path.endswith('location'): v = m.translation
            elif f.data_path.endswith('rotation_euler'): v = eulers[n][i]
            elif f.data_path.endswith('rotation_quaternion'): v = quats[n][i]
            else: continue
            kp.co.y = v[f.array_index]
            kp.handle_left_type = kp.handle_right_type = 'AUTO_CLAMPED'
        f.update()
    print('EDITED', name, len(times), 'keys', 'weight', round(weight(clip, times[0]), 2), '->', round(weight(clip, times[-1]), 2), flush=True)
o.hide_viewport = hide
finish()
