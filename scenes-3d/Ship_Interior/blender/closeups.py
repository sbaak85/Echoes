# blender -b ship.blend --python closeups.py -- outdir samples scale% name:x:y:zoom ...
import bpy,sys
from mathutils import Vector
a=sys.argv[sys.argv.index('--')+1:];S=bpy.context.scene;S.cycles.samples=int(a[1]);S.render.resolution_percentage=int(a[2]);S.render.use_persistent_data=True
pr=bpy.context.preferences.addons['cycles'].preferences;pr.compute_device_type='OPTIX';pr.get_devices()
for q in pr.devices:q.use=q.type=='OPTIX'
c=S.camera;v=c.matrix_world.to_quaternion()@Vector((0,0,1));base=c.data.ortho_scale
for s in a[3:]:
    n,x,y,z=s.split(':');c.location=Vector((float(x),-float(y),.7))+v*60;c.data.ortho_scale=base/float(z);S.render.filepath=f'{a[0]}/{n}.png';bpy.ops.render.render(write_still=True)
