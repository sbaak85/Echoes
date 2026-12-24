"""Blender 5.3 -b Echo-v01.blend -P scripts/echo_v02_use.py -- <new .blend path>
Retarget the 52-frame Echo_Rummage_NW sprite take. All motions are in-place.
Phase lengths exclude the shared pose at the right end of each interval.
"""
import bpy, sys, math
from pathlib import Path
from math import pi, sin, cos, radians
from mathutils import Vector as V, Quaternion as Q, Matrix as M
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from motion import spin
from body import S, X, Y, Z, ease

target=Path(sys.argv[sys.argv.index('--')+1]).resolve()
assert target.suffix=='.blend' and target!=Path(bpy.data.filepath).resolve()
assert not target.exists() or target.name=='draft.blend'
scene=bpy.context.scene
arm=bpy.data.objects['Echo']
ad=arm.animation_data
bones=arm.data.bones
pb=arm.pose.bones
rest={b.name:b.matrix_local.copy() for b in bones}
clips=[('idle_loop',78,True),('start_use',13,False),('use_loop',28,True),('End_use',11,False)]
assert all(bpy.data.actions.get(k) is None for k,_,_ in clips)
assert len(bones)==60 and scene.render.fps==26

lengths={n:l for n,l,_ in clips}

def activate(action):
    ad.action=action
    ad.action_slot=action.slots[0]
activate(bpy.data.actions['Idle'])
scene.frame_set(1)
anchor={b.name:b.matrix.copy() for b in pb}
# Preserve the tiny clearance under the toe in the original idle.
skin0={b:anchor[b]@rest[b].inverted() for b in rest}
pivot={b:rest[b].translation/S for b in rest}
orig={}
for b in bones:
    par=b.parent
    orig[b.name]=(skin0[par.name].inverted()@skin0[b.name] if par else skin0[b.name])
tags=['Fore.L','Fore.R','Hind.L','Hind.R']
chains={tag:[tag+'.'+str(i) for i in range(1,5)] for tag in tags}
legs={tag:[pivot[b] for b in names]+[bones[names[-1]].tail_local/S] for tag,names in chains.items()}
pad={tag:anchor['Paw.'+tag].translation/S for tag in tags}

# Hand-authored contact landmarks from NW frames. First long scoop, opposite
# paw in the gap, a glance up, a short rake, then back to the ready pose.
# Each row: frame, forward inclination, head nod, yaw, cant, side, forward, drop.
ready=(17,4,1,-2,0,13,24)
body=[
(1,0,0,0,0,0,0,0),(3,1,1,1,1,1,1,0),(6,5,1,-5,3,-2,5,2),
(9,10,4,-9,4,-5,10,7),(11,13,6,-5,1,-4,11,14),(14,*ready),
(17,21,9,8,-6,6,15,30),(19.5,23,11,12,-7,9,17,31),
(22,25,8,8,-4,10,24,32),(24.5,26,5,1,2,4,26,32),
(27,22,3,-5,5,-4,18,26),(30,14,-4,-12,6,-9,8,14),
(32,12,-5,-13,5,-10,6,12),(34,14,1,-9,2,-7,9,17),
(37,20,8,-3,-3,-2,17,26),(39.5,22,7,3,-4,3,18,30),
(42,*ready),(44,15,2,-3,1,-3,12,20),(47,9,-1,-5,3,-4,7,9),
(50,2,-3,-2,1,-1,1,1),(51.5,-.5,-1,.5,-.3,0,-.5,-.5),(53,0,0,0,0,0,0,0)]
# Distances in sprite units relative to the standing toe. Open at extension,
# then curl the petal under at the catch instead of sliding the leg backwards.
# Columns: frame, extra reach, height, outward offset, petal pitch, fanning.
L=(9,28,4,6,1)
R=(41,48,5,-9,4)
foreL=[
 (1,0,0,0,0,0),(11,0,0,0,0,0),(12.5,1,9,2,5,2),(14,*L),
 (16,22,54,10,8,8),(18,81,86,25,-13,7),(20,127,97,34,-27,4),
 (21.5,149,100,33,-30,1),(23,140,104,26,-22,-5),(25,87,92,5,-6,-9),
 (27.5,44,74,-3,4,-5),(30,30,44,5,6,2),(32,25,32,10,7,6),
 (34.5,47,48,14,-5,6),(37,106,59,11,-23,0),(38.5,99,54,3,-16,-5),
 (40,49,39,-3,0,-5),(42,*L),(45,7,20,4,6,2),(48,0,0,0,0,0),(53,0,0,0,0,0)]
foreR=[
 (1,0,0,0,0,0),(9,0,0,0,0,0),(11,12,12,2,-2,2),(14,*R),
 (16.5,53,49,6,-11,2),(19,28,39,7,4,4),(21,24,35,5,7,3),
 (24,56,48,12,-6,6),(27,99,77,13,-22,5),(29.5,129,87,4,-28,-1),
 (31,132,84,-1,-24,-4),(33,91,76,-9,-9,-5),(36,31,44,2,8,-2),
 (38,24,31,5,8,1),(40,40,43,7,-10,6),(42,*R),
 (44,31,32,7,-4,6),(46,16,16,6,4,2),(48.5,0,0,0,0,0),(53,0,0,0,0,0)]

def spline(keys,t):
    # Monotone cubic Hermite with a flat shared handle at both branch poses.
    if t<=keys[0][0]:return keys[0][1:]
    if t>=keys[-1][0]:return keys[-1][1:]
    i=next(i for i in range(len(keys)-1) if t<=keys[i+1][0])
    a,b=keys[i:i+2]
    def slope(j,k):
        if j in (0,len(keys)-1) or keys[j][0] in (14,42):return 0.
        p,q,r=keys[j-1:j+2]
        left=(q[k]-p[k])/(q[0]-p[0]);right=(r[k]-q[k])/(r[0]-q[0])
        return 2*left*right/(left+right) if left*right>0 else 0.
    d=b[0]-a[0];u=(t-a[0])/d
    return [a[k]+(b[k]-a[k])*ease(u)+u*(1-u)*d*((1-u)*slope(i,k)-u*slope(i+1,k)) for k in range(1,len(a))]

def limb(skin,tag,t,activity):
    names=chains[tag];j=legs[tag]
    paw='Paw.'+tag
    s=1 if tag.endswith('L') else -1
    front=tag.startswith('Fore')
    base=skin['Mantle']@(j[0]*S)/S
    zero=pad[tag];p=zero.copy()
    curl=0
    if front and activity:
        reach,lift,spread,angle,sweep=spline(foreL if s>0 else foreR,t)
        p+=V((spread*s,-reach,lift))
        rot=Q(Z,radians(s*sweep))@Q(X,radians(angle))
        curl=ease(lift/56)
    else:
        rot=Q()
    skin[paw]=M.Translation(p*S)@rot.to_matrix().to_4x4()@M.Translation(-pivot[paw]*S)
    ankle=p+rot@(j[4]-pivot[paw])
    axis=ankle-base
    def point(u):
        restBend=j[round(u*4)]-j[0].lerp(j[4],u)
        # As the belly drops the back pair bow outwards to support the weight.
        kneel=ease((147-axis.length)/47)
        oppose=V((s*(2+6*kneel),(-2-3*kneel) if front else (1.8+11*kneel),0))
        raw=base.lerp(ankle,u)+restBend+oppose*sin(pi*u)
        if not curl:return raw
        # Arch the reaching stem towards the upturned pad, leaving clearance
        # below the bib. The final tangent follows the pad's long axis.
        v0=V((s*35,-22,-91))+axis*.27
        v1=rot@V((s*3,-5,-min(axis.length*1.15,109)))
        reach=base.lerp(ankle,ease(u))+u*(1-u)*((1-u)*v0-u*v1)
        return raw.lerp(reach,curl*.92)
    for i,label in enumerate(names):
        p0=point(i/4);p1=point((i+1)/4)
        v=j[i+1]-j[i]
        rotation=v.rotation_difference(p1-p0).to_matrix().to_4x4()
        basis=rest[label].to_3x3().to_4x4()
        scale=M.Diagonal((1,(p1-p0).length/v.length,1,1))
        skin[label]=M.Translation(p0*S)@rotation@basis@scale@basis.inverted()@M.Translation(-j[i]*S)

def take(name,t):
    idle=name=='idle_loop'
    if idle:
        u=t*2*pi/78
        tilt=1.1*sin(u);nod=1.4*sin(u)-.5*sin(2*u)
        yaw=3.4*sin(u)+2.4*(1-cos(u))*sin(2*u-.18)
        roll=.95*(1-cos(u))+.27*sin(2*u)
        side=1.5*sin(u);fwd=1.8*sin(u-.5)+.86;drop=-3.85*sin(u)-.5*sin(2*u)
        breathe=sin(u);weight=0;lag=0;turn=0;rustle=sin(2*u)*.5
        blend=ease(t/7)*ease((78-t)/7)
        frame=1
    else:
        frame=t+{'start_use':1,'use_loop':14,'End_use':42}[name]
        tilt,nod,yaw,roll,side,fwd,drop=spline(body,frame)
        breathe=0
        weight=tilt/26
        blend=ease((frame-1)/5)*ease((53-frame)/5)
        # Taper secondary motion to the same listening pose on each splice.
        fade=ease(min(abs(frame-14),abs(frame-42))/3)
        before=spline(body,frame-1.55)
        lag=(before[0]+before[1]-tilt-nod)*fade
        turn=(before[2]-yaw)*fade
        rustle=fade*sin((frame-12)*pi/5)
    if t in (0,lengths[name]) and (idle or frame in (1,53)):
        return anchor
    skin={'Root':M.Identity(4)}
    skin['Mantle']=spin(V((0,0,224)),tilt,.45*roll,yaw*.28,(side,-fwd,-drop))@orig['Mantle']
    skin['Crown']=skin['Mantle']@spin(pivot['Crown'],nod,roll*.7,.72*yaw)@orig['Crown']
    skin['Mask']=skin['Crown']@spin(pivot['Mask'],.13*nod,.12*roll,.45*rustle)@orig['Mask']
    for b in bones:
        n=b.name
        if n in skin or n.startswith(('Paw.','Fore','Hind')):continue
        s=1 if '.L' in n else -1
        a=r=z=0
        if n.startswith('Ruff'):
            i,k=map(int,n.split('.')[1:])
            az=i*pi/4
            a=.36*lag+1.9*weight+(.85*breathe+.6*rustle)*cos(az)
            r=-.6*roll+.85*(weight+breathe)*sin(az)
            z=(.14*yaw+.14*turn) if k==1 else -.19*yaw
        elif n.startswith('Eye'):
            z=.65*turn
        else:
            k=int(n[-1])
            pulse=rustle+.22*turn*s+.35*lag
            if n.startswith('Fan'):
                a=.18*lag+(.48*rustle-.32*breathe)*k
                r=s*(-1.36*weight+.65*breathe+.13*pulse)
                z=s*(1.5*weight+.57*breathe+.15*pulse)+.16*turn
            if n.startswith('Diadem'):
                a=.36*lag-.8*breathe-.49*rustle
                r=.17*turn+.36*s*breathe
            if n.startswith('Spiral'):
                a=.41*lag+1.52*rustle+1.6*breathe
                r=s*(.35*turn+1.4*weight)
                z=.29*turn+1.5*s*rustle
            if n.startswith('Feeler'):
                a=-11*weight+.42*lag+1.8*rustle+1.4*breathe
                r=s*(1.85*weight+.3*turn-1.7*breathe)
                z=.24*turn+1.7*s*rustle
        skin[n]=skin[b.parent.name]@spin(pivot[n],a,r,z)@orig[n]
    for tag in tags:limb(skin,tag,frame,not idle)
    result={n:skin[n]@rest[n] for n in rest}
    if blend<1:
        result={n:anchor[n].lerp(mx,blend) for n,mx in result.items()}
    return result

def bake(name,length,loop):
    action=bpy.data.actions.new(name)
    action.use_fake_user=True;ad.action=action
    action['cycle_samples']=length;action['ground_speed_mps']=0.
    action['in_place']=True;action['heading']='-Y'
    action.use_frame_range=True;action.frame_start=1;action.frame_end=length+1
    action.use_cyclic=loop
    prev={}
    for frame in range(1,length+2):
        pose=take(name,frame-1)
        for b in bones:
            n=b.name;parent=b.parent
            kw={} if not parent else dict(parent_matrix=pose[parent.name],parent_matrix_local=rest[parent.name])
            basis=b.convert_local_to_pose(pose[n],rest[n],invert=True,**kw)
            loc,q,scale=basis.decompose()
            if n in prev and prev[n].dot(q)<0:q.negate()
            prev[n]=q.copy()
            posebone=pb[n]
            posebone.rotation_quaternion=q
            posebone.keyframe_insert('rotation_quaternion',frame=frame,group=n)
            if n=='Mantle' or n.startswith('Paw.'):
                posebone.location=loc;posebone.keyframe_insert('location',frame=frame,group=n)
            if n.startswith(('Fore','Hind')):
                posebone.scale=scale;posebone.keyframe_insert('scale',frame=frame,group=n)
    for fc in action.layers[0].strips[0].channelbag(action.slots[0]).fcurves:
        if loop:fc.modifiers.new('CYCLES')
        for key in fc.keyframe_points:
            key.interpolation='BEZIER'
            key.handle_left_type='AUTO_CLAMPED';key.handle_right_type='AUTO_CLAMPED'
        fc.update()
    print('Action',name,length,'intervals, cyclic:',loop,flush=True)
    return action

for spec in clips:bake(*spec)
# A fifth, preview-only action joins the editable source clips without NLA tracks
# that would otherwise override playback when switching actions in the editor.
cuts=[('idle_loop',40,39),('start_use',1,13),('use_loop',1,28),
      ('use_loop',1,28),('End_use',1,11),('idle_loop',1,39)]
def channels(action):
    return action.layers[0].strips[0].channelbag(action.slots[0]).fcurves
def splice():
    player=bpy.data.actions['idle_loop'].copy()
    player.name='Preview_Use';player.use_fake_user=True
    player.frame_end=159;player['cycle_samples']=158
    player['preview_only']=True
    bank={n:{(f.data_path,f.array_index):f for f in channels(bpy.data.actions[n])} for n in lengths}
    stamps=[]
    for clip,start,count in cuts:
        marker=player.pose_markers.new(clip)
        marker.frame=1+len(stamps)
        stamps.extend((clip,k) for k in range(start,start+count))
    stamps.append(stamps[0])
    for fc in channels(player):
        key=(fc.data_path,fc.array_index)
        vs=[bank[n][key].keyframe_points[j-1].co.y for n,j in stamps]
        fc.keyframe_points.clear()
        fc.keyframe_points.add(len(vs))
        fc.keyframe_points.foreach_set('co',[z for i,v in enumerate(vs) for z in (i+1,v)])
        for k in fc.keyframe_points:
            k.interpolation='BEZIER'
            k.handle_left_type='AUTO_CLAMPED';k.handle_right_type='AUTO_CLAMPED'
        fc.update()
    return player
activate(splice())
scene.frame_start=1;scene.frame_end=158
scene.frame_set(1)
cam=scene.camera
delta=4*V((cos(radians(8))*sin(radians(45)),-cos(radians(8))*cos(radians(45)),sin(radians(8))))
cam.location=V((0,-.061,.694))+delta
cam.rotation_euler=(-delta).to_track_quat('-Z','Y').to_euler()
cam.data.ortho_scale=1.82
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_rotation=cam.rotation_euler.to_quaternion()
            area.spaces.active.region_3d.view_location=(0,-.06,.694)
scene.render.filepath='//../../output/echo-v02/Echo-'
info=bpy.data.texts[0]
old=info.as_string()
info.clear()
info.write("""迴聲    /    ECHO    •    02
目前選用 Preview_Use，空白鍵觀看待機、探頭、翻找兩輪及收身。F12 預覽材質。
Preview_Use 1–158 只供預覽，請使用下方四個獨立動作製作遊戲。
四段動作共用交界姿勢，以下範圍不含最後一張銜接幀。
idle_loop     1–78    呼吸與留意四周
start_use     1–13    前傾，依次抬起前足
use_loop      1–28    伸長、回扒、抬頭、換足短撥，可循環
End_use       1–11    放低前足，收身回待機
以 26 fps 播放，單次翻找含進出共 52 幀。每段尾鍵和下段首鍵重合。
從 idle_loop 第 1 幀姿勢進入 start_use。use_loop 由循環邊界進入 End_use。
原有 Idle、Walk、Run 仍可在 Action Editor 選用。
"""+old[old.index('Idle    1'):])
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
