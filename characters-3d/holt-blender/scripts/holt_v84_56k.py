"""Holt-v84-56k: the hand-reduced 56k game mesh plus the v84 run start/stop clips.

blender -b --factory-startup Holt-v83-straps-56k.blend -P holt_v84_56k.py -- Holt-v84-run-start-stop.blend Holt-v84-56k.blend

Both files share the same armature, so the two actions are appended unchanged (with their
from/to transition properties). Refuses to run if the rest poses differ or the output exists.
"""
import bpy, sys
from pathlib import Path

args = sys.argv[sys.argv.index('--') + 1:]
src, out = Path(args[0]).resolve(), Path(args[1]).resolve()
assert not out.exists(), f'{out} exists; every iteration gets a new file name'
NEW = ['Idle_b_to_Jog8_v2', 'Jog8_v2_to_Idle_b']

arm = bpy.data.objects['Holt armature']
rest = {b.name: (b.head_local.copy(), b.tail_local.copy(), b.roll if hasattr(b, 'roll') else 0) for b in arm.data.bones}

with bpy.data.libraries.load(str(src), link=False) as (data_from, data_to):
    missing = [n for n in NEW if n not in data_from.actions]
    assert not missing, missing
    assert not [n for n in NEW if n in bpy.data.actions], 'clips already present'
    data_to.actions = list(NEW)
    data_to.armatures = [n for n in data_from.armatures]

# The source armature must match this rig bone for bone.
for a in data_to.armatures:
    src_bones = {b.name: (b.head_local, b.tail_local) for b in a.bones}
    assert set(src_bones) == set(rest), 'bone names differ'
    worst = max(max((src_bones[n][0] - rest[n][0]).length, (src_bones[n][1] - rest[n][1]).length) for n in rest)
    print('REST max bone offset', round(worst * 1000, 4), 'mm')
    assert worst < 1e-4
    bpy.data.armatures.remove(a)

for a in data_to.actions:
    a.use_fake_user = True
    print('ADDED', a.name, tuple(a.frame_range), dict(a.items()))
print('ACTIONS', len(bpy.data.actions))
bpy.ops.wm.save_as_mainfile(filepath=str(out), compress=True)
print('SAVED', out)
