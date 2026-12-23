"""Holt v87: Walk2 holds the kicked-out leg straight into heel strike, then loads it gradually.

In v86 the lead knee is straight for about one frame (7 deg at frame 2.5) and is already bent
15 deg at heel strike (frame 4), 20 deg half a frame later, because the hips start sinking
before contact. v87 delays and softens that sink so the leg stays nearly straight until
contact and bends into the stance over about three frames. The foot paths (and so the planted
feet, stride and ground speed) are unchanged. Hands, elbows and the pack follow the chest.

Blender 5.3 -b Holt-v86-walk.blend -P holt_v87_walk_hold.py -- Holt-v87-walk.blend
For the reduced mesh: -b Holt-v86-56k.blend -P holt_v87_walk_hold.py -- Holt-v87-56k.blend Holt-v87-walk.blend
"""
import bpy, sys, numpy as np
from pathlib import Path
from mathutils import Vector
args = sys.argv[sys.argv.index('--') + 1:]
target = Path(args[0]).resolve()
assert not target.exists() and target.suffix == '.blend'
s = bpy.context.scene
arm = bpy.data.objects['Holt_mesh'].parent
a = arm.animation_data
B = arm.data.bones
actions = bpy.data.actions
W = 'Walk2'
assert s.render.fps == 24 and tuple(actions[W].curve_frame_range) == (1, 26)
affected = [W, 'Idle_b_to_Walk2', 'Walk2_to_Idle_b', 'Walk2_to_Fast6_v3', 'Fast6_v3_to_Walk2', 'Preview_Gaits_v78']
BONE = 'Hips'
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
    assert name + '_v86' not in actions
    old = actions[name]
    old.use_fake_user = True
    old.name = name + '_v86'
    if 'from_action' in old:
        for key in ('from_action', 'to_action'):
            if old[key] == W: old[key] = W + '_v86'

if len(args) > 1:
    # Reduced mesh: take the finished clips from the full-resolution file (same rig).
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

clip = actions[W + '_v86'].copy()
clip.name = W
clip.use_fake_user = True
# Extra hip height in mm against the time from heel strike (frames), the same for both feet.
# The hips glide level from just before contact to half a frame after it, then sink; gone 3 frames later.
lift = {-1.5: 1.6, -1.0: 3.4, -0.5: 6.4, 0.0: 8.8, 0.5: 10.2, 1.0: 8.8, 1.5: 6.1, 2.0: 4.2, 2.5: 2.1}
contacts = (4.0, 16.5)                      # right, left heel strike
rest = (arm.matrix_world.to_3x3() @ B[BONE].matrix_local.to_3x3()).inverted()
fs = sorted([f for f in bank(clip).fcurves if f.data_path == f'pose.bones["{BONE}"].location'], key=lambda f: f.array_index)
assert len(fs) == 3 and all(len(f.keyframe_points) == 51 for f in fs)
for c in contacts:
    for d, mm in lift.items():
        i = int(round((c + d - 1) * 2))
        delta = rest @ Vector((0, 0, mm * .001))
        for f in fs:
            for k in ((i,) if i not in (0, 50) else (0, 50)):
                kp = f.keyframe_points[k]
                v = delta[f.array_index]
                kp.co.y += v; kp.handle_left.y += v; kp.handle_right.y += v
for f in fs: f.update()

# Transitions keep their own middle; the change fades in over the frames on their walk side.
new = channels(W); original = channels(W + '_v86')
for name in affected[1:]:
    trans = actions[name + '_v86'].copy()
    trans.name = name
    trans.use_fake_user = True
    if name == 'Preview_Gaits_v78': continue
    begin = trans['from_action'] == W + '_v86'
    trans['from_action' if begin else 'to_action'] = W
    duration = trans['duration_frames']
    anchor = trans['from_frame' if begin else 'to_frame']
    for key, f in channels(name).items():
        if key[0] != f'pose.bones["{BONE}"].location': continue
        for pt in f.keyframe_points:
            d = pt.co.x - 1 - (0 if begin else duration)
            if abs(d) >= 9: continue
            t = 1 + (anchor - 1 + d) % 25
            v = (new[key].evaluate(t) - original[key].evaluate(t)) * (1 - ease(abs(d) / 9))
            pt.co.y += v; pt.handle_left.y += v; pt.handle_right.y += v
        f.update()
# The Blender preview strip of all gaits: re-sample the hips from the updated clips.
markers = sorted((m.frame, m.name) for m in s.timeline_markers)
preview = channels('Preview_Gaits_v78')
for (start, name), (stop, _) in zip(markers, markers[1:]):
    if name not in affected: continue
    source = channels(name)
    for key, f in preview.items():
        if key[0] != f'pose.bones["{BONE}"].location': continue
        for i in range((stop - start) * 4 + 1):
            t = 1 + i / 4 if name != W else 1 + ((9 if start == 35 else 3) + i / 4) % 25
            f.keyframe_points[(start - 1) * 4 + i].co.y = source[key].evaluate(t)
        f.update()
finish()
