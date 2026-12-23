"""Blender 5.3: open Holt-v70-walk2.blend, pass -- <new>.blend.
Relax both hands using only the existing Walk2 finger controls.
"""
import bpy, sys
from math import radians
from pathlib import Path
dest = Path(sys.argv[sys.argv.index('--')+1]).resolve()
assert dest.suffix == '.blend' and not dest.exists()
scene = bpy.context.scene
arm = bpy.data.objects['Holt_mesh'].parent
anim = arm.animation_data
act = anim.action
assert act.name == 'Walk2' and tuple(act.curve_frame_range) == (1,26)
bag = act.layers[0].strips[0].channelbag(anim.action_slot)
for side in ('L', 'R'):
    # Keep a little of the original change of tension during the stride.
    for name, axis, angle, gain in [('Grip',0,-5.5,.54),('Fan',0,-18,0),('Fan',2,2.2,0)]:
        ctrl = arm.pose.bones[name+'.'+side]
        fc = next(c for c in bag.fcurves if c.data_path == ctrl.path_from_id('rotation_euler') and c.array_index == axis)
        for k in fc.keyframe_points:
            k.co.y = radians(angle) + gain * (k.co.y - radians(18.4))
        fc.update()
scene.frame_set(scene.frame_current)
bpy.ops.wm.save_as_mainfile(filepath=str(dest), check_existing=False, relative_remap=True)

