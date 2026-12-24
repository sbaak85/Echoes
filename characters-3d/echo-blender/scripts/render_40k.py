"""Batch-render a saved Echo model at native timing.  -- <folder> <take> [<take> ...]"""
import sys,bpy
from pathlib import Path
from mathutils import Vector
from math import sin,cos,radians
sys.dont_write_bytecode=True
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here))
from render_echo import gpu,pose
scene=bpy.context.scene
options=sys.argv[sys.argv.index('--')+1:]
out=here.parents[2]/'output/echo-v02-40k'/options[0]
out.mkdir(parents=True,exist_ok=True)
gpu(scene)
scene.render.use_persistent_data=True
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
cam=scene.camera
views={'Front':(0,8),'Portrait':(41,11),'Side':(90,9),'Back':(158,18),'Game':(-45,38)}
def camera(az,el,scale,target):
    a=radians(az);e=radians(el)
    d=4*Vector((cos(e)*sin(a),-cos(e)*cos(a),sin(e)))
    cam.location=d+Vector(target)
    cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
    cam.data.ortho_scale=scale
def render(file,clip,frame):
    pose(scene,clip,frame)
    scene.render.filepath=str(file)+'.png'
    bpy.ops.render.render(write_still=True)
for take in options[1:]:
    if take in views:
        camera(*views[take],1.765,(0,0,.714))
        scene.render.resolution_x=800;scene.render.resolution_y=960
        scene.cycles.samples=28
        render(out/take,'Idle',1)
        continue
    if take=='Face':
        camera(-28,9,.755,(0,-.17,1.074))
        scene.render.resolution_x=880;scene.render.resolution_y=800
        scene.cycles.samples=32
        render(out/take,'Idle',1)
        continue
    clip,*only=take.split(':')
    action=bpy.data.actions[clip]
    if clip in ('Walk','Run'):
        camera(64,10,1.87 if clip=='Walk' else 2.04,(0,-.02,.735))
    else:camera(45,8,1.82,(0,-.061,.694))
    scene.render.resolution_x=480;scene.render.resolution_y=560
    scene.cycles.samples=10
    dest=out/clip
    dest.mkdir(exist_ok=True)
    for i in (list(map(int,only)) or range(1,action['cycle_samples']+1)):
        render(dest/f'{i:03d}',clip,i)
