# Puts Holt in the ship and shows the cutaway. blender -b ship.blend --python figure.py -- outdir samples scale% zoom name:x:z:yaw:action:frame:strength ...
import bpy,sys,os,math
from mathutils import Vector
a=sys.argv[sys.argv.index('--')+1:];S=bpy.context.scene;S.cycles.samples=int(a[1]);S.render.resolution_percentage=int(a[2]);S.render.use_persistent_data=True
pr=bpy.context.preferences.addons['cycles'].preferences;pr.compute_device_type='OPTIX';pr.get_devices()
for q in pr.devices:q.use=q.type=='OPTIX'
glb=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../_shared/holt/Holt-game.glb');old=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=glb);new=set(bpy.data.objects)-old
import json;J=json.load(open(glb[:-3]+'json'))['clips']['Walk2'];WALK=J['frames']-1
print('WALK',J['frames'],J['duration'],sum(J['speed'])/len(J['speed']))
arm=next(o for o in new if o.type=='ARMATURE')
rev=bpy.data.objects['Reveal'];st=bpy.data.node_groups['Cutaway'].nodes['strength'].outputs[0];c=S.camera;v=c.matrix_world.to_quaternion()@Vector((0,0,1));c.data.ortho_scale/=float(a[3])
body=bpy.data.collections.new('角色（示意）');S.collection.children.link(body)
for o in new:
    if o is arm or o.parent is arm:body.objects.link(o)   # the file also holds a hidden helper ball
def key(n,col,e,size):   # a soft light that follows the figure and touches nothing else
    l=bpy.data.lights.new(n,'AREA');l.color=col;l.energy=e;l.size=size;o=bpy.data.objects.new(n,l);S.collection.objects.link(o);o.visible_camera=False;o.light_linking.receiver_collection=body;o.rotation_mode='QUATERNION';return o
K=[(key('角色主光',(1,.86,.7),38,.8),Vector((-.6,-1.7,1.6))),(key('角色輪廓光',(.55,.78,1),60,.6),Vector((-1.0,1.6,1.9)))]
arm.rotation_mode='XYZ';ad=arm.animation_data or arm.animation_data_create()
for t in list(ad.nla_tracks):t.mute=True
jobs=[]
for s in a[4:]:
    if s.startswith('walk:'):   # walk:frames:fps:x0:x1:z
        _,n,fps,x0,x1,z=s.split(':');n=int(n);jobs+=[f'w{i:03}:{float(x0)+(float(x1)-float(x0))*i/(n-1)}:{z}:90:Walk2:{1+round(i*24/float(fps))%WALK}:1' for i in range(n)]
    else:jobs.append(s)
for s in jobs:
    n,x,z,yaw,act,fr,k=s.split(':');A=bpy.data.actions[act];ad.action=A
    if len(A.slots):ad.action_slot=A.slots[0]
    S.frame_set(int(fr));arm.location=(float(x),-float(z),.022);arm.rotation_euler=(0,0,math.radians(float(yaw)));rev.location=arm.location+Vector((0,0,.82));st.default_value=float(k);c.location=arm.location+Vector((0,0,.9))+v*60
    for o,d in K:o.location=arm.location+Vector((0,0,1))+d;o.rotation_quaternion=d.to_track_quat('Z','Y')
    bpy.context.view_layer.update();S.render.filepath=f'{a[0]}/{n}.png';bpy.ops.render.render(write_still=True)
