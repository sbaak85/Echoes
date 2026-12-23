import bpy,sys,math,numpy as np
from mathutils import Matrix,Vector
s=bpy.context.scene
o=bpy.data.objects['Holt_mesh']
arm=o.parent
P=arm.pose.bones
B=arm.data.bones
a=arm.animation_data
act=a.action
bag=act.layers[0].strips[0].channelbag(a.action_slot)
chain=['Hips','Spine','Spine1','Chest','Neck','Head']
def angles(n):return np.degrees((P[n].matrix@B[n].matrix_local.inverted()).to_euler())

me=o.data
co=np.empty((len(me.vertices),3),dtype='f')
me.vertices.foreach_get('co',co.ravel())
x,y,z=co.T
me.calc_loop_triangles()
faces=np.empty((len(me.loop_triangles),3),dtype='i')
me.loop_triangles.foreach_get('vertices',faces.ravel())
mat=np.empty(len(faces),dtype='i')
me.loop_triangles.foreach_get('material_index',mat)

from pathlib import Path
dest=Path(sys.argv[sys.argv.index('--')+1]).resolve()
assert not dest.exists() and act.name=='Jog8_v2'
v=np.unique(faces[np.isin(mat,[9,11,14,15])])
v=v[(abs(x[v])<.115)&(y[v]<-.172)&(z[v]>1.353)&(z[v]<1.394)]
off=np.zeros_like(co)
off[v,1]=.010*(1-(x[v]/.130)**2)
off[v,2]=-.004*(1-(x[v]/.130)**2)
for b in me.shape_keys.key_blocks:
 data=np.empty_like(co)
 b.data.foreach_get('co',data.ravel())
 b.data.foreach_set('co',(data+off).ravel())
me.vertices.foreach_set('co',(co+off).ravel())
me.update()
for fc in bag.fcurves:
 n=fc.data_path.split('"')[1]
 if not n.startswith('Hem_') or not fc.data_path.endswith('.location'):continue
 _,u,w,seg=n.split('_')
 if 'F' not in (u,w):continue
 sg=1 if 'L' in (u,w) else -1
 for k in fc.keyframe_points:
  t=(k.co.x-1)*math.tau/17
  lift=.5+.5*sg*math.cos(t-math.tau*8/17)
  amount=(.014+.021*lift)*(.65 if seg=='01' else .35)
  vec=Vector((sg*.42,-1,.16))*amount*(1 if u=='F' else .80)
  k.co.y+=(B[n].matrix_local.to_3x3().inverted()@vec)[fc.array_index]
 fc.update()
s.frame_set(4)
bpy.ops.wm.save_as_mainfile(filepath=str(dest),check_existing=False)

