# blender -b ship.blend --python shot.py -- out.png [scale%] [samples] [x y zoom] ; x y = plan position to centre on
import bpy,sys
from mathutils import Vector
a=sys.argv[sys.argv.index('--')+1:];S=bpy.context.scene;S.render.filepath=a[0];S.render.resolution_percentage=int(a[1]) if len(a)>1 else 100;S.cycles.samples=int(a[2]) if len(a)>2 else 128
pr=bpy.context.preferences.addons['cycles'].preferences;pr.compute_device_type='OPTIX';pr.get_devices()
for q in pr.devices:q.use=q.type=='OPTIX'
if len(a)>5:
    c=S.camera;v=c.matrix_world.to_quaternion()@Vector((0,0,1));c.location=Vector((float(a[3]),-float(a[4]),.7))+v*60;c.data.ortho_scale/=float(a[5])
bpy.ops.render.render(write_still=True)
