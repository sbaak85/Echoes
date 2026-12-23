"""Blender 5.3: Holt-v76-strap-hem.blend --python holt_v77_strap_hem.py -- <new>.blend
Refit the sternum webbing and adjust only the distal Jog8_v2 hem curves.
"""
import bpy, sys, math
import numpy as np
from pathlib import Path
from mathutils import Vector, Quaternion, Euler

dest=Path(sys.argv[sys.argv.index('--')+1]).resolve()
assert dest.suffix=='.blend' and not dest.exists()
s=bpy.context.scene
o=bpy.data.objects['Holt_mesh']
arm=o.parent
act=arm.animation_data.action
bag=act.layers[0].strips[0].channelbag(arm.animation_data.action_slot)
assert act.name=='Jog8_v2' and tuple(act.curve_frame_range)==(1,18)
me=o.data
co=np.empty((len(me.vertices),3),dtype='f')
me.vertices.foreach_get('co',co.ravel())
x,y,z=co.T
me.calc_loop_triangles()
faces=np.empty((len(me.loop_triangles),3),dtype='i')
me.loop_triangles.foreach_get('vertices',faces.ravel())
mat=np.empty(len(faces),dtype='i')
me.loop_triangles.foreach_get('material_index',mat)

# The v76 profile used a depth threshold that split the inner surface.
# Recover its prior position on both faces before refitting the whole strap.
base=co.astype(float)
new=base.copy()
material=np.zeros(len(co),dtype=int)
material[faces.ravel()]=mat.repeat(3)
def part(start,end,slot):
    ix=np.arange(start,end)
    assert (material[ix]==slot).all() and np.all(abs(x[ix])<.156)
    return ix

web=part(309660,309954,15)
buckle=np.r_[part(234346,234640,9),part(296841,297429,14)]
keepers=part(251679,252855,11)
anchors=np.r_[part(233758,234346,9),part(306769,307945,15),part(308484,309660,15)]
# Only the inner face rows below escaped v76's displacement.
inside=web[abs(x[web])<.115]
untouched=np.r_[309758+np.array([4,6,8]),309905+np.array([4,5,6,7,8,9,13,16,17,18])]
v=np.r_[np.setdiff1d(inside,untouched),buckle,keepers]
assert len(v)==2186,len(v)
weight=1-(x[v]/.130)**2
base[v,1]-=.010*weight
base[v,2]+=.004*weight
new[:]=base
# Smooth bow over the jacket lips, settling slightly lower at the buckle.
def drop(xmm):
    return 6.8*(1-(xmm/130)**2)
def depth(xmm):
    return 183.5-5.8*(xmm/130)**2
def olddepth(xmm):
    return np.interp(np.abs(xmm),[0,43.3,86.7,129],[182.1,182.1,186.3,193.1])
for ix in (web,keepers):
    q=base[ix,0]*1000
    new[ix,1]+=(olddepth(q)-depth(q))*.001
    new[ix,2]-=drop(q)*.001
# Seat both outer leather loops into the new webbing profile.
outer=keepers[np.abs(x[keepers])>.08]
new[outer,1]+=np.where(x[outer]<0,.0018,.0027)
# Keep the clasp and metal tabs as one rigid piece, tangent to the belt.
pivot=Vector((.01275,-.1821,1.373))
rot=Vector((1,0,0)).rotation_difference(Vector((1,.009,.010))).to_matrix()
new[buckle]=(base[buckle]-np.array(pivot))@np.array(rot).T+np.array(pivot)
new[buckle,1]+=(182.1-depth(12.75))*.001
new[buckle,2]-=drop(12.75)*.001
# Recline each mounting pad into the padded shoulder strap. Preserve the ridges.
for side in [-1,1]:
    ix=anchors[side*x[anchors]>0]
    pivot=np.array([side*.133,-.185,1.375])
    rot=np.array(Euler((-.22,0,side*.061)).to_matrix())
    new[ix]=(base[ix]-pivot)@rot.T+pivot
    new[ix,1]+=.0087
# Preserve morph deltas and the skinning, UVs and topology of the jacket.
off=(new-co).astype('f')
for key in me.shape_keys.key_blocks:
    data=np.empty_like(co)
    key.data.foreach_get('co',data.ravel())
    key.data.foreach_set('co',(data+off).ravel())
me.vertices.foreach_set('co',(co+off).ravel())
me.update()

# The connected distal controls ignore local translation. Rotate about
# their actual attachment points, leading each thigh through its recovery.
curves={}
for fc in bag.fcurves:
    name=fc.data_path.split('"')[1]
    if not name.startswith('Hem_') or not name.endswith('_02') or not fc.data_path.endswith('.rotation_quaternion'):
        continue
    _,u,w,_=name.split('_')
    if 'F' in (u,w):
        curves.setdefault(name,{})[fc.array_index]=fc
assert len(curves)==4
for name,channels in curves.items():
    _,u,w,_=name.split('_')
    side=1 if 'L' in (u,w) else -1
    peak=15.25 if side==1 else 6.75
    rest=arm.data.bones[name].matrix_local.to_3x3()
    axis=rest.inverted()@Vector((-1,-side*.74,0)).normalized()
    for keys in zip(*(channels[i].keyframe_points for i in range(4))):
        t=math.tau*(keys[0].co.x-peak)/17
        wave=math.exp(3.25*(math.cos(t)-1))
        angle=math.radians(8 if u=='F' else 12)*wave
        q=Quaternion(axis,angle)@Quaternion(tuple(k.co.y for k in keys))
        for k,val in zip(keys,q.normalized()):k.co.y=val
    for fc in channels.values():fc.update()
s.frame_set(4)
bpy.ops.wm.save_as_mainfile(filepath=str(dest),check_existing=False)

