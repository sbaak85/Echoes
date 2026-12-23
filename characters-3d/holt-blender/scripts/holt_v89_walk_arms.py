"""Holt v89: v88's soldier bearing with arms that swing naturally again, built on v87.

v88 held the arms too still (a near-constant elbow, hands always in front, no lag): it read as
robotic. v89 keeps the compact, bent tactical arm but swings it like a pendulum: a larger upper-arm
swing that passes the hip, an elbow that bends on the forward swing and opens on the back swing,
a follow-through lag behind the shoulders, and a wrist that trails the forearm.

1. Lean from the lower back, chest held up (the lumbar takes the lean, the ribcage tilts back).
2. Level gaze, head drawn back over the chest.
3. Compact arms: elbows bent ~35-40 deg, a shorter swing held in front near the belt, the hand
   following the forearm.
4. A steadier upper body: 30% less shoulder counter-rotation, shoulders set down and back.
5. Cadence 115 -> 120 steps/min: the cycle is resampled from 25 to 24 frames around the shared
   right heel strike at frame 4. Stride is kept, so the walk becomes 5.0 km/h.
6. The legs, feet and v87 straight-leg plant are untouched (only retimed).
Transitions keep their own middle and take the new upper body over the frames on their walk side.
Preview_Gaits_v78 is left as it was (it still shows the v87 walk).

Blender 5.3 -b Holt-v87-walk.blend -P holt_v89_walk_arms.py -- Holt-v89-walk.blend
For the reduced mesh: -b Holt-v87-56k.blend -P holt_v89_walk_arms.py -- Holt-v89-56k.blend Holt-v89-walk.blend
"""
import bpy, sys, math, numpy as np
from pathlib import Path
from math import cos, sin, pi, tau, radians as rad
from mathutils import Matrix, Vector, Euler, Quaternion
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
OLD, NEW = 25, 24                       # frames per cycle
CONTACT = 4                             # shared right heel strike frame
assert s.render.fps == 24 and tuple(actions[W].curve_frame_range) == (1, 26)
affected = [W, 'Idle_b_to_Walk2', 'Walk2_to_Idle_b', 'Walk2_to_Fast6_v3', 'Fast6_v3_to_Walk2']
UPPER = ['CTRL_Abdomen', 'CTRL_Ribcage', 'Neck', 'Head', 'LeftShoulder', 'RightShoulder', 'IK_Hand.L', 'IK_Hand.R']
def bank(c): return c.layers[0].strips[0].channelbag(c.slots[0])
def channels(c): return {(f.data_path, f.array_index): f for f in bank(actions[c]).fcurves}
def ease(t):
    t = min(max(t, 0), 1)
    return t * t * (3 - 2 * t)
def finish():
    a.action = actions[W]
    s.use_preview_range = False
    s.frame_start = 1; s.frame_end = NEW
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

# ---- tuning ------------------------------------------------------------------------------
LUMBAR_FWD = 1.0        # deg, lower back takes more of the lean
CHEST_BACK = 2.4        # deg, ribcage tilts back: chest up
NECK_BACK = 3.0         # deg, draws the head back over the chest
HEAD_PITCH = 0.6        # deg, target mean head pitch (+ = looking down); v87 is 2.5
YAW_KEEP = 0.8          # share of the shoulder-line counter-rotation that is kept
CLAV_BACK, CLAV_DOWN = 3.0, 1.5   # deg, shoulders set back and down
ARM_SWING, ARM_CENTER = 15.0, -8.0        # upper-arm swing amplitude / centre (deg, + = forward)
BEND_MEAN, BEND_AMP = 42.0, 10.0          # elbow bend (deg): more on the forward swing, less behind
ARM_LAG = 0.38          # rad (~1.5 frames): the arm follows the shoulders
WRIST_FOLLOW, WRIST_DRAG = 0.6, 5.0       # share of the forearm turn the hand takes; trailing wrist (deg)
# -------------------------------------------------------------------------------------------

clip = actions[W + '_v87'].copy()
clip.name = W
clip.use_fake_user = True
a.action = clip
update = bpy.context.view_layer.update
def frame(t): s.frame_set(int(t), subframe=float(t % 1))
def rot_world(n, axis, deg, pivot=None):
    p = P[n]
    m = p.matrix.copy()
    pv = p.head.copy() if pivot is None else pivot
    R = Matrix.Rotation(rad(deg), 4, axis)
    p.matrix = Matrix.Translation(pv) @ R @ Matrix.Translation(-pv) @ m
def pitch(v): return math.degrees(math.atan2(-v.y, v.z))
def shoulder_yaw():
    v = P['LeftArm'].head - P['RightArm'].head
    return math.degrees(math.atan2(v.y, v.x))
hide = o.hide_viewport
o.hide_viewport = True
# A pose bone's .matrix is only refreshed by a view-layer update, so every edit is followed by one.
# Pass 1: the v87 shoulder-line yaw and head pitch over the cycle.
yaw0, head0 = [], []
for j in range(50):
    frame(1 + j * .5); update()
    yaw0.append(shoulder_yaw()); head0.append(pitch(P['Head'].tail - P['Head'].head))
yaw0 = np.array(yaw0) - np.mean(yaw0)
head_mean = float(np.mean(head0))
sides = [('Right', 'R', -1), ('Left', 'L', 1)]
records = []
for j in range(50):
    frame(1 + j * .5); update()
    t = tau * (j - 6) / 50
    fore0 = {c: (P[sd + 'ForeArm'].tail - P[sd + 'ForeArm'].head).normalized() for sd, c, sg in sides}
    hand0 = {c: P['IK_Hand.' + c].matrix.copy() for sd, c, sg in sides}
    # 1 + 4: lean from the lower back, chest up, less counter-turn of the shoulders.
    rot_world('CTRL_Abdomen', 'X', LUMBAR_FWD); update()
    rot_world('CTRL_Ribcage', 'X', -CHEST_BACK - LUMBAR_FWD); update()
    rot_world('CTRL_Ribcage', 'Z', -(1 - YAW_KEEP) * yaw0[j]); update()
    # 2: head back over the chest, gaze level (the delayed nod of each step is kept).
    rot_world('Neck', 'X', -NECK_BACK); update()
    hp = pitch(P['Head'].tail - P['Head'].head)
    rot_world('Head', 'X', (HEAD_PITCH - head_mean) - (hp - head0[j])); update()
    # 4: shoulders down and back.
    for sd, c, sg in sides:
        rot_world(sd + 'Shoulder', 'Z', sg * CLAV_BACK); update()
        rot_world(sd + 'Shoulder', 'Y', sg * CLAV_DOWN)
    update()
    # 3: compact arms (same parametrisation as v85, new values).
    for sd, c, sg in sides:
        u = t + (pi if c == 'R' else 0) - ARM_LAG
        hand = 'IK_Hand.' + c
        start = P[sd + 'Arm'].head.copy()
        x = hand0[c].translation.x
        k = 1.016 if c == 'L' else .984
        upper = rad(ARM_CENTER + k * (ARM_SWING * cos(u - .265) + .5 * sin(2 * u - .65)))
        bend = rad(BEND_MEAN + BEND_AMP * cos(u - .98) + 1.0 * cos(2 * u - 1.65))
        l1 = B[sd + 'Arm'].length; l2 = B[sd + 'ForeArm'].length
        reach = math.sqrt(max(1e-6, l1 * l1 + l2 * l2 + 2 * l1 * l2 * cos(bend) - (x - start.x) ** 2))
        ang = upper + math.atan2(l2 * sin(bend), l1 + l2 * cos(bend))
        m = hand0[c].copy()
        m.translation = Vector((x, start.y - reach * sin(ang), start.z - reach * cos(ang)))
        P[hand].matrix = m
    update()
    # The hand follows most of the forearm turn and trails the swing a little at the wrist.
    for sd, c, sg in sides:
        u = t + (pi if c == 'R' else 0) - ARM_LAG
        f1 = (P[sd + 'ForeArm'].tail - P[sd + 'ForeArm'].head).normalized()
        q = Quaternion().slerp(fore0[c].rotation_difference(f1), WRIST_FOLLOW)
        q = (Quaternion(Vector((1, 0, 0)), rad(-WRIST_DRAG * sin(u - .265 - .35))) @ q).to_matrix().to_4x4()
        m = P['IK_Hand.' + c].matrix.copy()
        P['IK_Hand.' + c].matrix = Matrix.Translation(m.translation) @ q @ Matrix.Translation(-m.translation) @ m
    update()
    records.append({n: P[n].matrix_basis.copy() for n in UPPER})
records.append(records[0])
for f in bank(clip).fcurves:
    n = f.data_path.split('"')[1]
    if n not in UPPER: continue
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

# 5: resample the whole cycle to 24 frames around the right heel strike.
def old_time(tn):
    t = CONTACT + (tn - CONTACT) * OLD / NEW
    return 1 + (t - 1) % OLD
times = [1 + i * .5 for i in range(NEW * 2 + 1)]
for f in bank(clip).fcurves:
    vals = [f.evaluate(old_time(tn)) for tn in times]
    vals[-1] = vals[0]
    kps = f.keyframe_points
    while len(kps) > len(times): kps.remove(kps[-1], fast=True)
    if len(kps) < len(times): kps.add(len(times) - len(kps))
    for kp, tn, v in zip(kps, times, vals):
        kp.co = (tn, v); kp.interpolation = 'BEZIER'
        kp.handle_left_type = kp.handle_right_type = 'AUTO_CLAMPED'
    f.update()
if clip.use_frame_range:
    clip.frame_start, clip.frame_end = 1, NEW
clip['speed_kmh'] = 4.8 * OLD / NEW                     # same stride, shorter cycle -> 5.0 km/h
print('WALK2', tuple(clip.frame_range), tuple(clip.curve_frame_range), clip['speed_kmh'])

# Transitions: retime their Walk2 anchor and blend the new upper body into their walk side.
def new_frame(fo):
    t = CONTACT + (fo - CONTACT) * NEW / OLD
    return 1 + (t - 1) % NEW
new = channels(W); orig = channels(W + '_v87')
for name in affected[1:]:
    trans = actions[name + '_v87'].copy()
    trans.name = name
    trans.use_fake_user = True
    begin = trans['from_action'] == W + '_v87'
    key = 'from_frame' if begin else 'to_frame'
    trans['from_action' if begin else 'to_action'] = W
    anchor_old = trans[key]
    trans[key] = round(new_frame(anchor_old), 3)
    duration = trans['duration_frames']
    for k, f in channels(name).items():
        if k[0].split('"')[1] not in UPPER: continue
        for pt in f.keyframe_points:
            d = pt.co.x - 1 - (0 if begin else duration)
            if abs(d) >= 9: continue
            tn = 1 + (trans[key] - 1 + d) % NEW
            v = (new[k].evaluate(tn) - orig[k].evaluate(old_time(tn))) * (1 - ease(abs(d) / 9))
            pt.co.y += v; pt.handle_left.y += v; pt.handle_right.y += v
        f.update()
    print('TRANSITION', name, key, anchor_old, '->', trans[key])
finish()
