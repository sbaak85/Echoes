"""Render native 26 fps poses without re-saving or altering the source file."""
import bpy,sys
from pathlib import Path
from mathutils import Vector
from math import sin,cos,radians
sys.dont_write_bytecode=True
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here))
from render_echo import gpu,pose
scene=bpy.context.scene
out=here.parents[2]/'output/echo-v02'
args=sys.argv[sys.argv.index('--')+1:]
view=args[0]
angles={'Near':(45,8),'NW':(136,24),'Side':(86,8),'Idle':(45,8),'Face':(-36,7)}
az,el=map(radians,angles[view])
gpu(scene)
scene.render.use_persistent_data=True
cam=scene.camera
vec=4*Vector((sin(az)*cos(el),-cos(az)*cos(el),sin(el)))
cam.location=vec+Vector((0,-.061,.694))
cam.rotation_euler=(-vec).to_track_quat('-Z','Y').to_euler()
cam.data.ortho_scale=1.82
scene.render.resolution_x=480;scene.render.resolution_y=560
scene.render.resolution_percentage=100 if len(args)==1 else 80
scene.cycles.samples=9 if len(args)==1 else 4
dest=out/view
dest.mkdir(exist_ok=True,parents=True)
for i in (list(map(int,args[1:])) if len(args)>1 else range(1,79 if view=='Idle' else 53)):
    if view=='Idle':clip,k='idle_loop',i
    elif i<=13:clip,k='start_use',i
    elif i<=41:clip,k='use_loop',i-13
    else:clip,k='End_use',i-41
    pose(scene,clip,k)
    scene.render.filepath=str(dest/f'{i:03d}.png')
    bpy.ops.render.render(write_still=True)
