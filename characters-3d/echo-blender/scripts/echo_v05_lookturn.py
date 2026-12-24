"""Blender 5.3 -b --factory-startup <Echo-v04.blend | Echo-v04-40k.blend> -P scripts/echo_v05_lookturn.py -- <new .blend>
Adds eyelids (bones Lid.L/R, hidden inside the eyeball while open) and the action LookTurn: the
head turns 135 degrees to the left and looks back, blinks twice, then the body steps round after it.
Frame 1 is Idle's first pose. The last frame is Walk's first pose turned by 135 degrees about the
root, so a game adds 135 degrees to the heading and starts Walk at its beginning.
Meshes, weights and the poses of all other actions stay as they are.
"""
import bpy,sys
from pathlib import Path
from math import pi,sin,cos,radians
from mathutils import Vector as V,Quaternion as Q,Matrix as M
sys.dont_write_bytecode=True
here=Path(__file__).resolve().parent;sys.path.insert(0,str(here))
from body import S,X,Y,Z,ease
from motion import spin

target=Path(sys.argv[sys.argv.index('--')+1]).resolve();source=Path(bpy.data.filepath).resolve()
assert target!=source and not(target.exists() and target.parent==here.parent),'never overwrite a saved version'
NAME='LookTurn';N=95;TURN=135;scene=bpy.context.scene
arm=bpy.data.objects['Echo'];ad=arm.animation_data;bones=arm.data.bones
assert NAME not in bpy.data.actions and 'Lid.L' not in bones

# ---- 1. Eyelids --------------------------------------------------------------------------
# A curved shell over the eyeball, turning about the line between the corners of the eye. Open,
# it is parked behind the eye and shrunk into the ball; closed, a thin dark line stays below it.
BALL=7.94;OUT=8.42;IN=8.06;OPEN=.9;LOW,TOP=-37,94;SWING=140
ad.action=None
for p in arm.pose.bones:p.matrix_basis=M.Identity(4)
bpy.context.view_layer.objects.active=arm;arm.select_set(True)
eyes={}
for s,side in((1,'.L'),(-1,'.R')):
    a=V((s*.48,-.87,.12)).normalized();h=Z.cross(a).normalized();u=a.cross(h).normalized()
    eyes[side]=(V((s*16.8,-117.9,346.4)),a,h,u)
bpy.ops.object.mode_set(mode='EDIT');eb=arm.data.edit_bones
for side,(p,a,h,u) in eyes.items():
    b=eb.new('Lid'+side);b.head=p*S;b.tail=(p+h*9)*S;b.parent=eb['Mask'];b.inherit_scale='NONE';b.use_deform=True
    arm.data.collections['01 | Eyes'].assign(b)
bpy.ops.object.mode_set(mode='OBJECT')
bones=arm.data.bones;pb=arm.pose.bones
like=bpy.data.objects['03 | Onyx.L']
for side,(p,a,h,u) in eyes.items():
    nt,na=(12,8) if '40k' in source.stem else (22,16);ring=[(OUT,LOW+(TOP-LOW)*i/na) for i in range(na+1)]+[(IN,TOP-(TOP-LOW)*i/na) for i in range(na+1)]
    # u x: positive swing carries the lid from the front over the top to the back.
    pts=[];fs=[];uv=[];mat=[]
    k=len(ring)
    for i in range(1,nt):
        t=pi*i/nt
        for r,al in ring:
            al=radians(al+SWING)
            pts.append((p+OPEN*r*(cos(t)*h+sin(t)*(cos(al)*a+sin(al)*u)))*S)
    for i in range(nt-2):
        for j in range(k):
            f=(i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j);fs.append(f);mat.append(1 if j in(k-1,0,k-2) else 0)
    for i,c in((0,1),(nt-2,-1)):
        n=len(pts);pts.append((p+OPEN*(OUT+IN)/2*c*h)*S)
        for j in range(k):fs.append((n,i*k+(j+1)%k,i*k+j) if c>0 else (n,i*k+j,i*k+(j+1)%k));mat.append(0)
    me=bpy.data.meshes.new('03 | Lid'+side);me.from_pydata(pts,[],fs)
    for m in('Opal | inner quills','Umber | inner eyelids'):me.materials.append(bpy.data.materials[m])
    me.polygons.foreach_set('material_index',mat);me.polygons.foreach_set('use_smooth',[True]*len(fs))
    layer=me.uv_layers.new(name='PetalUV')
    for l in me.loops:
        q=(V(pts[l.vertex_index])/S-p)/OPEN/OUT;layer.data[l.index].uv=(.5+.3*q.dot(h),.45+.2*q.dot(u))
    import bmesh
    bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(me);bm.free()
    o=bpy.data.objects.new(me.name,me)
    for c in like.users_collection:c.objects.link(o)
    o.vertex_groups.new(name='Lid'+side).add(range(len(pts)),1,'REPLACE')
    o.parent=arm;m=o.modifiers.new('Petal binding','ARMATURE');m.object=arm
# Every other take holds the lids open.
for act in bpy.data.actions:
    ad.action=act;ad.action_slot=act.slots[0]
    for side in eyes:
        q=pb['Lid'+side];q.rotation_mode='QUATERNION';q.rotation_quaternion=(1,0,0,0);q.scale=(1,1,1)
        for c in('rotation_quaternion','scale'):q.keyframe_insert(c,frame=1,group='Lid'+side)

# ---- 2. Poses to start from and to arrive at ----------------------------------------------
rest={b.name:b.matrix_local.copy() for b in bones};pivot={n:m.translation/S for n,m in rest.items()}
def grab(clip,f):
    a=bpy.data.actions[clip];ad.action=a;ad.action_slot=a.slots[0];scene.frame_set(f)
    return {p.name:p.matrix@rest[p.name].inverted() for p in pb}
idle=[grab('Idle',f%78+1) for f in range(N+1)];stride=grab('Walk',1)
tags=['Fore.L','Fore.R','Hind.L','Hind.R']
chain={t:[f'{t}.{i}' for i in range(1,5)] for t in tags}
legs={t:[pivot[b] for b in c]+[bones[c[-1]].tail_local/S] for t,c in chain.items()}
sole={}
for t in tags:
    o=bpy.data.objects['08 | '+t];sole[t]=[v.co.copy() for v in o.data.vertices if v.co.z/S<40]
def Rz(d):return M.Rotation(radians(d),4,'Z')

# ---- 3. Timing ---------------------------------------------------------------------------
def keys(t,rows):
    """Through the given values, at rest at each of them."""
    if t<=rows[0][0]:return rows[0][1]
    for (a,x),(b,y) in zip(rows,rows[1:]):
        if t<=b:return x+(y-x)*ease((t-a)/(b-a))
    return rows[-1][1]
def bump(t,a,b,c,d):return ease((t-a)/(b-a))*ease((d-t)/(d-c))
HEAD=[(0,0),(4,-5),(23,139),(30,TURN)]                       # heading of the face
BODY=[(5,0),(27,36),(57,36),(60,33),(92,TURN)]              # heading of the body
BLINKS=[(33,36,38,42),(46,49,50,54)]                       # closing, closed, opening, open
START,BEAT,FLY=58,6.4,8.6
# Diagonal pairs step in turn; (beat, heading reached). No foot catches up with the one ahead.
A=[(0,30),(2,100),(4,TURN)];B=[(1,60),(3,TURN)]
STEPS={'Hind.L':A,'Fore.R':A,'Fore.L':B,'Hind.R':B}
def foot(tag,t):
    """Heading of a foot and how far through its flight it is."""
    at=0
    for b,to in STEPS[tag]:
        t0=START+b*BEAT+(.7 if tag.startswith('Hind') else 0)
        if t<t0:return at,0
        if t<t0+FLY:
            x=(t-t0)/FLY;return at+(to-at)*ease(x),x
        at=to
    return at,0
def shut(t):return max(bump(t,*b) for b in BLINKS)

def pose(t):
    w=ease((t-63)/26);sk={n:idle[t][n].lerp(stride[n],w) for n in rest}
    face=keys(t,HEAD);body=keys(t,BODY);twist=face-body
    vf=face-keys(t-2,HEAD);vb=body-keys(t-2,BODY);lagf=(face-keys(t-3.5,HEAD))*.5
    look=bump(t,6,27,57,79);b=shut(t);b1=shut(t-1.5);walk=bump(t,START,START+5,87,N)
    beat=pi*(t-START)/BEAT
    out={'Root':sk['Root']}
    def child(n,rx=0,ry=0,rz=0,at=None):
        p=bones[n].parent.name
        return out[p]@spin(pivot[n] if at is None else at,rx,ry,rz)@sk[p].inverted()@sk[n]
    dip=-3.2*bump(t,1,5,7,14)-5*bump(t,55,60,63,71)+2.6*walk*sin(beat)**2
    out['Mantle']=Rz(body)@spin(V((0,0,224)),1.2*look-1.2*walk,-2.4*look+1.6*walk*cos(beat),0,(-5*look,4*look,dip))@sk['Mantle']
    # Chin a little up and the head tilted: it looks back at someone taller.
    out['Crown']=child('Crown',-3.5*look+1.3*b1-.10*vf,5.5*look+.06*vf+1.2*bump(t,43,48,55,61),twist)
    out['Mask']=child('Mask',-2.5*look+1.4*b,1.2*look,0)
    for side,(p,a,h,u) in eyes.items():
        n='Lid'+side;grow=1+(1/OPEN-1)*min(1,max(ease((t-B0+1.2)/1.0)*ease((B3+1.2-t)/1.0) for B0,_,_,B3 in BLINKS))
        out[n]=out['Mask']@M.Translation(p*S)@M.Rotation(radians(SWING*b),4,h)@M.Scale(grow,4)@M.Translation(-p*S)@sk['Mask'].inverted()@sk[n]
    for bone in bones:
        n=bone.name
        if n in out or n.startswith(('Fore','Hind','Paw')):continue
        a=r=z=0;s=-1 if '.R' in n else 1;k=int(n[-1]) if n[-1].isdigit() else 1
        if n.startswith('Ruff'):
            # The collar shares the twist between head and body, the tips lag behind.
            az=int(n.split('.')[1])*pi/4
            if k==1:out[n]=child(n,0,0,.50*twist-.35*vb,V((0,0,0)));continue
            out[n]=child(n,0,0,-.36*twist-.5*vb,V((0,0,0)));continue
        if n.startswith('Fan'):z=-.22*lagf*k*.6;r=s*(-2.2*b1+1.5*look);a=.8*b1
        elif n.startswith('Diadem'):z=-.16*lagf*k;a=1.3*b1*k*.6;r=.06*lagf
        elif n.startswith('Spiral'):z=-.20*lagf*k*.7;a=.7*b1
        elif n.startswith('Feeler'):z=-.30*lagf*k*.7;a=1.5*b1
        out[n]=child(n,a,r,z)
    phase=2*pi*t/78
    for tag in tags:
        j=legs[tag];names=chain[tag];paw='Paw.'+tag;m=1 if tag.startswith('Fore') else -1
        turn,x=foot(tag,t);wf=turn/TURN
        flat=sk0(t,wf,paw)
        lift=0;tilt=0
        if x:
            up=ease(x/.42)*ease((1-x)/.5);lift=27*up;tilt=15*ease(x/.3)*ease((.85-x)/.5)-6*ease((x-.55)/.2)*ease((1-x)/.25)
            toe=flat@(pivot[paw]*S)
            before=min((flat@v).z for v in sole[tag])
            flat=M.Translation(toe)@M.Rotation(radians(tilt),4,'X')@M.Translation(-toe)@flat
            low=min((flat@v).z for v in sole[tag]);flat=M.Translation((0,0,before-low+lift*S))@flat
        out[paw]=Rz(turn)@flat
        root=out['Mantle']@(j[0]*S)/S;ankle=out[paw]@(j[4]*S)/S;L=(ankle-root).length
        def yaw(q):return body+(turn-body)*ease(q)
        def point(q):
            bow=j[round(q*4)]-j[0].lerp(j[4],q)
            width=.31+.69*ease((L-50)/78)-.68*ease((L-148)/72)
            bend=ease(lift/40)*.55
            return root.lerp(ankle,q)+Rz(yaw(q))@(bow*width+V((0,-m*(.9*sin(phase-.5*q)+15*bend),0))*sin(q*pi))
        for i,n in enumerate(names):
            p=point(i/4);q=point((i+1)/4);v=j[i+1]-j[i];spinz=Rz(yaw((i+.5)/4))
            d=(spinz@v).rotation_difference(q-p).to_matrix().to_4x4()@spinz;ax=rest[n].to_3x3().to_4x4()
            out[n]=M.Translation(p*S)@d@ax@M.Diagonal((1,(q-p).length/v.length,1,1))@ax.inverted()@M.Translation(-j[i]*S)
    # Exactly Idle's pose first and Walk's pose last.
    e=ease((N-t)/5);end=Rz(TURN)
    if t<4:out={n:idle[t][n].lerp(out[n],ease(t/4)) for n in out}
    if e<1:out={n:(end@stride[n]).lerp(out[n],e) for n in out}
    return {n:out[n]@rest[n] for n in rest}
def sk0(t,w,paw):return idle[t][paw].lerp(stride[paw],w)

idle0=bpy.data.actions['Idle']
act=bpy.data.actions.new(NAME);act.use_fake_user=True;ad.action=act
act['cycle_samples']=N;act['ground_speed_mps']=0.;act['in_place']=True;act['heading']='-Y'
act['turn_degrees']=TURN;act['next']='Walk'
act.use_frame_range=True;act.frame_start=1;act.frame_end=N+1;act.use_cyclic=False
prev={};stretch=[9,0]
for f in range(N+1):
    P=pose(f)
    for b in bones:
        n=b.name;par=b.parent
        kw=dict(parent_matrix=P[par.name],parent_matrix_local=rest[par.name]) if par else {}
        loc,q,sc=b.convert_local_to_pose(P[n],rest[n],invert=True,**kw).decompose()
        if n in prev and prev[n].dot(q)<0:q.negate()
        prev[n]=q.copy();p=pb[n];p.rotation_mode='QUATERNION';p.rotation_quaternion=q
        p.keyframe_insert('rotation_quaternion',frame=f+1,group=n)
        # The collar swings about the axis of the body, away from its own joints.
        if n=='Mantle' or n.startswith(('Paw.','Ruff')):p.location=loc;p.keyframe_insert('location',frame=f+1,group=n)
        if n.startswith(('Fore','Hind','Lid')):p.scale=sc;p.keyframe_insert('scale',frame=f+1,group=n)
        if n.startswith(('Fore','Hind')):stretch=[min(stretch[0],sc.y),max(stretch[1],sc.y)]
for fc in act.layers[0].strips[0].channelbag(act.slots[0]).fcurves:
    for key in fc.keyframe_points:key.interpolation='BEZIER';key.handle_left_type='AUTO_CLAMPED';key.handle_right_type='AUTO_CLAMPED'
    fc.update()
print('LookTurn leg stretch',[round(x,2) for x in stretch],flush=True)
# Other actions never moved the collar's location: hold it at zero there.
for a in bpy.data.actions:
    if a is act:continue
    ad.action=a;ad.action_slot=a.slots[0]
    for b in bones:
        if b.name.startswith('Ruff'):pb[b.name].location=(0,0,0);pb[b.name].keyframe_insert('location',frame=1,group=b.name)
ad.action=act;ad.action_slot=act.slots[0]
scene.frame_start=1;scene.frame_end=N+1;scene.frame_set(1)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
print('SAVED',target.name)
