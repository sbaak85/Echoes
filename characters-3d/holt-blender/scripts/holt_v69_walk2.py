"""Blender 5.3: load Holt-v68-walk2.blend and pass -- <new>.blend.
Ease the lateral sweep of Walk2 at the two ends of the arm swing.
Only the existing IK hand location keys are changed.
"""
import bpy
import sys
from math import cos, pi
from pathlib import Path

dest = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
assert dest.suffix == '.blend' and not dest.exists()
scene = bpy.context.scene
arm = bpy.data.objects['Holt_mesh'].parent
anim = arm.animation_data
act = anim.action
assert act.name == 'Walk2' and tuple(act.curve_frame_range) == (1, 26)
bag = act.layers[0].strips[0].channelbag(anim.action_slot)
current = scene.frame_current
for side, sign in [('L', 1), ('R', -1)]:
    hand = arm.pose.bones['IK_Hand.' + side]
    channels = sorted((f for f in bag.fcurves if f.data_path == hand.path_from_id('location')),
                      key=lambda f: f.array_index)
    assert len(channels) == 3
    keys = [key.co.x for key in channels[0].keyframe_points]
    assert all([key.co.x for key in f.keyframe_points] == keys for f in channels)
    posed = []
    for frame in keys:
        scene.frame_set(int(frame), subframe=frame % 1)
        # Same phase as the pouch clearance in v68. Preserve the widest passing pose.
        swing = sign * cos(2 * pi * ((frame - 4) % 25) / 25 - .4)
        outward = (.019 if swing > 0 else .008) * swing**2
        target = hand.matrix.copy()
        target.translation.x += sign * outward
        # Convert a pure lateral offset through the moving chest parent.
        local = arm.convert_space(pose_bone=hand, matrix=target,
                                  from_space='POSE', to_space='LOCAL')
        posed.append(local.translation.copy())
    posed[-1] = posed[0]
    for fc in channels:
        for key, location in zip(fc.keyframe_points, posed):
            key.co.y = location[fc.array_index]
        fc.update()
scene.frame_set(current)
bpy.ops.wm.save_as_mainfile(filepath=str(dest), check_existing=False, relative_remap=True)

