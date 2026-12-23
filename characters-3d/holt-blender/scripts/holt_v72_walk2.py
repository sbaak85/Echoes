"""Run in Blender 5.3 on Holt-v71-walk2.blend with -- <new>.blend.
Two zero-rest additive torso handles and a revised Walk2. Keep the deform rig intact.
"""
from pathlib import Path
from math import sin, cos, pi, radians
import bpy, sys
from mathutils import Matrix, Vector, Euler
dest=Path(sys.argv[sys.argv.index('--')+1]).resolve()
assert dest.suffix=='.blend' and not dest.exists()
s=bpy.context.scene
o=bpy.data.objects['Holt_mesh']
arm=o.parent
a=arm.animation_data
act=a.action
assert act.name=='Walk2' and tuple(act.curve_frame_range)==(1,26)
bag=act.layers[0].strips[0].channelbag(a.action_slot)
current=s.frame_current
upd=bpy.context.view_layer.update
# Controls sit in front of the jacket, matching local axes of the driven segments.
controls={'CTRL_Abdomen':('Spine','Hips'),'CTRL_Ribcage':('Chest','Spine1')}
assert not set(controls).intersection(arm.data.bones.keys())
bpy.context.view_layer.objects.active=arm
arm.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
edit=arm.data.edit_bones
for n,(src,parent) in controls.items():
    b=edit.new(n)
    b.use_deform=False
    b.parent=edit[parent]
    b.head=edit[src].head+Vector((0,-.244,0))
    b.tail=b.head+Vector((0,0,.099))
    b.roll=edit[src].roll
bpy.ops.object.mode_set(mode='OBJECT')
P=arm.pose.bones
B=arm.data.bones
coll=arm.data.collections.new('Torso | additive')
for n in controls:
    coll.assign(B[n])
    B[n].color.palette='THEME04'
    P[n].rotation_mode='XYZ'
    P[n].lock_scale=(True,True,True)
for dst,src,influence in [('Spine','CTRL_Abdomen',1.),('Spine1','CTRL_Abdomen',.18),('Chest','CTRL_Ribcage',1.)]:
    for typ in ['COPY_ROTATION','COPY_LOCATION']:
        c=P[dst].constraints.new(typ)
        c.name='Torso follow · '+src
        c.target=arm
        c.subtarget=src
        c.owner_space=c.target_space='LOCAL'
        if typ=='COPY_ROTATION':c.mix_mode='AFTER'
        else:c.use_offset=True
        c.influence=influence
upd()
names=['Neck','Head','LeftShoulder','RightShoulder','Backpack','IK_Hand.L','IK_Hand.R','IK_Elbow.L','IK_Elbow.R']
records=[]
def motion(n,pitch,lean,twist,z):
    b=P[n]
    b.rotation_euler=(radians(pitch),radians(twist),-radians(lean))
    b.location=(0,z,0)
def aim(n,orig,weight):
    # Blend in pose space to damp head and backpack rotation, preserving joint attachment.
    bone=P[n]
    rot=bone.matrix.to_quaternion().slerp(orig[n].to_quaternion(),weight)
    bone.matrix=Matrix.Translation(bone.head)@rot.to_matrix().to_4x4()
def frame(i):
    s.frame_set(1+i//2,subframe=.5*(i%2))
for i in range(50):
    for n in controls:P[n].matrix_basis=Matrix.Identity(4)
    frame(i)
    upd()
    base={n:P[n].matrix.copy() for n in names+['Chest','Spine','Spine1']}
    t=(i*.5-3)*2*pi/25
    # Early compression as the lead heel loads. The waist follows the pelvis.
    compression=cos(2*t-1.03)+.16*cos(4*t-1.87)
    waist=1.48*cos(t-.28)+.27*sin(2*t-.78)
    motion('CTRL_Abdomen',.82*compression,-.84*sin(t+.17),waist,-.0021*compression)
    # Keep the diaphragm moving through the instant when the hips reverse.
    upd()
    mid=P['Spine1']
    mid.rotation_quaternion=mid.rotation_quaternion@Euler(tuple(map(radians,(
        .92*cos(2*t-2.02)-.80*compression,
        -1.18*waist-1.20*cos(t-.62),
        -.42*sin(t-.48)-.98*sin(t+.17))))).to_quaternion()
    upd()
    # Counterturn of the ribcage reacts later than the belt. Small upper-back recoil.
    lag=cos(2*t-2.56)
    motion('CTRL_Ribcage',1.17*lag-.99*cos(2*t-2.02)-.25*compression,
           -.73*sin(t-.50)-.42*sin(t-.48),
           -2.05*cos(t-.77)-.28*sin(t-.08),-.00105*lag)
    upd()
    aim('Neck',base,.68)
    aim('Backpack',base,.34)
    for side in ['Left','Right']:aim(side+'Shoulder',base,.34)
    upd()
    # Take up a few mm at the neck to stabilize the gaze, not the chest.
    offset=base['Head'].translation-P['Head'].head
    for n,ratio in [('Neck',.47),('Head',.35)]:
        m=P[n].matrix.copy()
        m.translation+=Vector((.63*offset.x,.63*offset.y,offset.z))*ratio
        P[n].matrix=m
        upd()
    aim('Head',base,.94)
    # Chest is also the parent of IK handles. Keep wrist trajectories in armature space.
    for n in names:
        if n.startswith('IK_'):P[n].matrix=base[n]
    upd()
    records.append({n:P[n].matrix_basis.copy() for n in names+['Spine1',*controls]})
records.append(records[0])
for i,rec in enumerate(records):
    for n in controls:
        pb=P[n]
        pb.matrix_basis=rec[n]
        for path in ('rotation_euler','location'):
            pb.keyframe_insert(path,frame=1+i*.5,group=n)
for fc in bag.fcurves:
    n=fc.data_path.split('"')[1]
    if n in controls:
        if not fc.modifiers:fc.modifiers.new('CYCLES')
        for k in fc.keyframe_points:
            k.interpolation='BEZIER'
            k.handle_left_type=k.handle_right_type='AUTO_CLAMPED'
    elif n in names+['Spine1']:
        assert len(fc.keyframe_points)==51
        for i,k in enumerate(fc.keyframe_points):
            m=records[i][n]
            v=m.translation if fc.data_path.endswith('location') else m.to_quaternion()
            k.co.y=v[fc.array_index]
    else:continue
    fc.update()
# Blender retains unkeyed channels on action changes. Set only NEW channels
# neutral in the other clips, leaving their original keys and durations intact.
for other in bpy.data.actions:
    if other==act:continue
    f=other.curve_frame_range[0]
    bank=other.layers[0].strips[0].channelbag(other.slots[0])
    for n in controls:
        for path in ['location','rotation_euler']:
            for axis in range(3):
                c=bank.fcurves.new(P[n].path_from_id(path),index=axis,group_name=n)
                c.keyframe_points.insert(f,0)
s.frame_set(current)
bpy.ops.wm.save_as_mainfile(filepath=str(dest),check_existing=False,relative_remap=True)

