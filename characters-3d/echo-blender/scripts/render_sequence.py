"""Blender -b --factory-startup <Echo .blend> -P scripts/render_sequence.py -- <out folder> [every nth frame]
Plays all takes in one line. Joins without a transition take are blended over a few frames; nothing is saved."""
import bpy,sys,json
from pathlib import Path
from math import sin,cos,radians
from mathutils import Vector
sys.dont_write_bytecode=True;sys.path.insert(0,str(Path(__file__).resolve().parent))
from render_echo import gpu
args=sys.argv[sys.argv.index('--')+1:];out=Path(args[0]);out.mkdir(parents=True,exist_ok=True);nth=int(args[1]) if len(args)>1 else 1
sc=bpy.context.scene;arm=bpy.data.objects['Echo'];ad=arm.animation_data;pb=arm.pose.bones
# take, repeats, frames of blend into the next take (0: the takes already meet exactly)
PLAN=[('Idle',1,8),('Walk',3,6),('Run',4,9),('idle_loop',1,0),('start_use',1,0),('use_loop',2,0),('End_use',1,8)]
LEN={n:bpy.data.actions[n]['cycle_samples'] for n,_,_ in PLAN}
cache={}
def grab(clip,i):
    i%=LEN[clip]
    if (clip,i) not in cache:
        a=bpy.data.actions[clip];ad.action=a;ad.action_slot=a.slots[0];sc.frame_set(i+1)
        cache[clip,i]=[b.matrix_basis.decompose() for b in pb]
    return cache[clip,i]
frames=[]
for q,(clip,rep,blend) in enumerate(PLAN):
    nxt=PLAN[(q+1)%len(PLAN)][0]
    for i in range(LEN[clip]*rep):frames.append((clip,grab(clip,i)))
    for k in range(blend):
        t=(k+1)/(blend+1);t=t*t*(3-2*t)
        hold=clip=='End_use'
        a=grab('idle_loop',k) if hold else grab(clip,k);b=grab(nxt,k-blend)
        frames.append((clip if t<.5 else nxt,[(p.lerp(u,t),r.slerp(v if r.dot(v)>=0 else -v,t),s.lerp(w,t)) for (p,r,s),(u,v,w) in zip(a,b)]))
(out/'labels.json').write_text(json.dumps([c for c,_ in frames]))
ad.action=None
for b in pb:b.rotation_mode='QUATERNION'
gpu(sc);sc.render.use_persistent_data=True;sc.cycles.samples=10;sc.render.resolution_percentage=100
sc.render.resolution_x=480;sc.render.resolution_y=560;sc.render.image_settings.file_format='PNG'
az,el=radians(52),radians(10);d=4*Vector((cos(el)*sin(az),-cos(el)*cos(az),sin(el)))
sc.camera.location=d+Vector((0,-.04,.72));sc.camera.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler();sc.camera.data.ortho_scale=2.0
low=1
for n,(clip,pose) in enumerate(frames):
    if n%nth:continue
    for b,(p,r,s) in zip(pb,pose):b.location=p;b.rotation_quaternion=r;b.scale=s
    bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get()
    low=min(low,min(v.co.z for o in arm.children if o.name.startswith('08') for v in o.evaluated_get(dg).data.vertices))
    sc.render.filepath=str(out/f'{n:04d}.png');bpy.ops.render.render(write_still=True)
print('SEQUENCE',len(frames),'frames; lowest foot point mm',round(low*1000,2))
