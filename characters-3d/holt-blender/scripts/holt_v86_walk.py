"""Holt: lead with the shin before heel strike in Walk2 without changing the gameplay clip names or the v85 rig.
Blender 5.3 -b Holt-v85-walk.blend -P holt_v86_walk.py -- Holt-v86-walk.blend
For the reduced mesh: -b Holt-v85-56k.blend -P holt_v86_walk.py -- Holt-v86-56k.blend Holt-v86-walk.blend
"""
import bpy, sys, numpy as np
from pathlib import Path
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:]
target=Path(args[0]).resolve()
assert not target.exists() and target.suffix=='.blend'
s=bpy.context.scene
o=bpy.data.objects['Holt_mesh']
arm=o.parent
a=arm.animation_data
P=arm.pose.bones
B=arm.data.bones
actions=bpy.data.actions
W='Walk2'
assert s.render.fps==24 and tuple(actions[W].curve_frame_range)==(1,26)
affected=[W,'Idle_b_to_Walk2','Walk2_to_Idle_b','Walk2_to_Fast6_v3','Fast6_v3_to_Walk2','Preview_Gaits_v78']
def bank(c):return c.layers[0].strips[0].channelbag(c.slots[0])
def channels(c):return {(f.data_path,f.array_index):f for f in bank(actions[c]).fcurves}
def finish():
    a.action=actions[W]
    s.use_preview_range=False
    s.frame_start=1
    s.frame_end=25
    s.frame_set(1)
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
for name in affected:
    assert name+'_v85' not in actions
    old=actions[name]
    old.use_fake_user=True
    old.name=name+'_v85'
    if 'from_action' in old:
        for key in ('from_action','to_action'):
            if old[key]==W:old[key]=W+'_v85'
if len(args)>1:
    with bpy.data.libraries.load(str(Path(args[1]).resolve()),link=False) as (src,dst):
        assert set(affected)<=set(src.actions)
        dst.actions=affected[:]
        dst.armatures=src.armatures[:]
    for rig in dst.armatures:
        assert set(rig.bones.keys())==set(B.keys())
        assert all(np.allclose(b.matrix_local,B[b.name].matrix_local,atol=1e-6) for b in rig.bones)
        bpy.data.armatures.remove(rig)
    for c in dst.actions:c.use_fake_user=True
    finish()
else:
    a.action=actions[W+'_v85']
    clip=a.action.copy()
    clip.name=W
    clip.use_fake_user=True

    # Targets in sagittal armature space in mm, sampled at half frames before heel strike.
    # The lead ankle peaks while the heel is airborne, and moves back into stance.
    forward=[20,-59,-140,-216,-281,-328,-353,-356,-344,-321,-290]
    height=[188,182,182,185,188,188.5,185,179.1,169.6,158,146.5]
    bones=['IK_Foot.R','IK_Foot.L']
    def ease(t):
        t=min(max(t,0),1)
        return t*t*(3-2*t)
    for name,contact in zip(bones,(4,16.5)):
        bone=B[name]
        assert bone.parent.name=='Root'
        fs=sorted([f for f in bank(clip).fcurves if f.data_path==P[name].path_from_id('location')],key=lambda f:f.array_index)
        assert len(fs)==3 and all(len(f.keyframe_points)==51 for f in fs)
        loc=np.array([[k.co.y for k in f.keyframe_points] for f in fs]).T.copy()
        changed=set()
        for j,(y,z) in enumerate(zip(forward,height)):
            i=(int(2*(contact-1))-11+j)%50
            xyz=bone.matrix_local @ Vector(loc[i])
            xyz.y,xyz.z=y*.001,z*.001
            loc[i]=bone.matrix_local.inverted() @ xyz
            changed.add(i)
        loc[50]=loc[0]
        # Matched central tangents across the wrap preserve the direction of travel.
        for f in fs:
            d=f.array_index
            for i,k in enumerate(f.keyframe_points):
                if i%50 not in changed:continue
                slope=(loc[(i+1)%50,d]-loc[(i-1)%50,d])*.5
                t=1+i*.5
                v=loc[i,d]
                k.handle_left_type=k.handle_right_type='FREE'
                k.co.y=v
                k.handle_left=(t-1/6,v-slope/3)
                k.handle_right=(t+1/6,v+slope/3)
            f.update()

    # Preserve the original middle of each transition and blend the change in
    # the moving walk pose into the last/first few frames on its walk side.
    new=channels(W)
    original=channels(W+'_v85')
    for name in affected[1:]:
        trans=actions[name+'_v85'].copy()
        trans.name=name
        trans.use_fake_user=True
        if name=='Preview_Gaits_v78':continue
        begin=trans['from_action']==W+'_v85'
        trans['from_action' if begin else 'to_action']=W
        duration=trans['duration_frames']
        anchor=trans['from_frame' if begin else 'to_frame']
        for key,f in channels(name).items():
            if key[0].split('"')[1] not in bones:continue
            for pt in f.keyframe_points:
                d=pt.co.x-1-(0 if begin else duration)
                if abs(d)>=9:continue
                t=1+(anchor-1+d)%25
                pt.co.y+=(new[key].evaluate(t)-original[key].evaluate(t))*(1-ease(abs(d)/9))
            f.update()
    markers=sorted((m.frame,m.name) for m in s.timeline_markers)
    preview=channels('Preview_Gaits_v78')
    for (start,name),(stop,_) in zip(markers,markers[1:]):
        if name not in affected:continue
        source=channels(name)
        for key,f in preview.items():
            if key[0].split('"')[1] not in bones:continue
            for i in range((stop-start)*4+1):
                t=1+i/4 if name!=W else 1+((9 if start==35 else 3)+i/4)%25
                f.keyframe_points[(start-1)*4+i].co.y=source[key].evaluate(t)
            f.update()
    finish()

