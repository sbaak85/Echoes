"""Blender 5.3 -b --factory-startup <Echo-v03.blend | Echo-v03-40k.blend> -P scripts/echo_v04_idle2.py -- <new .blend>
Adds the action Idle2: the 78-frame Idle, in which Echo lifts the right forefoot, scratches the
side of the head and puts it down again. First and last pose are Idle's own, so it can stand in
for any single round of Idle. Mesh, rig and all other actions stay as they are.
"""
import bpy,sys
from pathlib import Path
from math import pi,sin,cos,radians
from mathutils import Vector as V,Quaternion as Q,Matrix as M
from mathutils.bvhtree import BVHTree
sys.dont_write_bytecode=True
here=Path(__file__).resolve().parent;sys.path.insert(0,str(here))
from body import S,X,Y,Z,ease
from motion import spin

target=Path(sys.argv[sys.argv.index('--')+1]).resolve();source=Path(bpy.data.filepath).resolve()
assert target!=source and not(target.exists() and target.parent==here.parent),'never overwrite a saved version'
N=78;NAME='Idle2';scene=bpy.context.scene
arm=bpy.data.objects['Echo'];ad=arm.animation_data;bones=arm.data.bones;pb=arm.pose.bones
assert NAME not in bpy.data.actions
rest={b.name:b.matrix_local.copy() for b in bones};pivot={n:m.translation/S for n,m in rest.items()}
idle=bpy.data.actions['Idle'];ad.action=idle;ad.action_slot=idle.slots[0]
base=[]
for f in range(1,N+2):
    scene.frame_set(f);base.append({p.name:p.matrix.copy() for p in pb})
base[N]={n:m.copy() for n,m in base[0].items()}
tags=['Fore.L','Fore.R','Hind.L','Hind.R'];ARM='Fore.R'
chain={t:[f'{t}.{i}' for i in range(1,5)] for t in tags}
legs={t:[pivot[b] for b in c]+[bones[c[-1]].tail_local/S] for t,c in chain.items()}

LOW,HIGH=.96,1.085     # height of the strip, m
SKIN=-.008            # clearance of the toe, m
# ---- Where the foot scratches: a strip on the right side of the head, in head space ------
scene.frame_set(1);dg=bpy.context.evaluated_depsgraph_get()
vs=[];fs=[]
for name in ('02 | Mask','04 | Golden veil.R','05 | Crest'):
    m=bpy.data.objects[name].evaluated_get(dg).data
    fs+=[tuple(i+len(vs) for i in p.vertices) for p in m.polygons];vs+=[v.co.copy() for v in m.vertices]
skull=BVHTree.FromPolygons(vs,fs)
crown0=(base[0]['Crown']@rest['Crown'].inverted()).inverted()
# The strip is a straight line laid over the surface: it touches the highest strand and never dips
# between two petals.
AIM=(V((-.16,-.16,0))-V((-.62,-.50,0))).normalized()
def reach(z):
    a=V((-.62,-.50,z));return (skull.ray_cast(a,AIM)[0]-a).length
ZS=[LOW+(HIGH-LOW)*i/12 for i in range(13)];DS=[reach(z) for z in ZS]
tilt=(DS[-1]-DS[0])/(HIGH-LOW)
for _ in range(1):
    zm=sum(ZS)/13;dm=sum(DS)/13;tilt=sum((z-zm)*(d-dm) for z,d in zip(ZS,DS))/sum((z-zm)**2 for z in ZS)
near=min(d-tilt*(z-ZS[0]) for z,d in zip(ZS,DS))-SKIN
print('strip',[round(d,3) for d in DS],'slope',round(tilt,2),flush=True)
def contact(q):
    z=LOW+(HIGH-LOW)*(q+1)/2
    return (crown0@(V((-.62,-.50,z))+AIM*(near+tilt*(z-ZS[0]))))/S
print('contact',[round(x*S,3) for x in contact(0)],flush=True)

# ---- Timing ------------------------------------------------------------------------------
UP,ON,OFF,DOWN=3,26,50,75          # leaves the ground, on the head, off the head, on the ground
STROKES=3
BEND=95                            # how round the wrist end of the stem is
def bump(t,a,b,c,d):return ease((t-a)/(b-a))*ease((d-t)/(d-c))
def stroke(t):
    # Down-strokes are quick, the way back is slower; starts and ends at rest.
    if not ON<t<OFF:return 0.
    u=(t-ON)/(OFF-ON);ph=2*pi*STROKES*u
    return sin(ph+.45*sin(ph))*ease(u/.12)*ease((1-u)/.12)
def path(u,goal,ground):
    """Toe track from the ground (u=0) past the side of the face to the head (u=1)."""
    P=[ground,ground+V((-10,-34,52)),ground+V((-46,-66,205)),goal+V((-46,-38,-24)),goal]
    def at(x):
        i=min(3,int(x));t=x-i
        a,b,c,d=(P[max(0,min(4,j))] for j in range(i-1,i+3))
        return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
    return even([at(i/10) for i in range(41)],u)
def even(pts,u):
    """Point at the fraction u of the length of a polyline."""
    run=[0.]
    for a,b in zip(pts,pts[1:]):run.append(run[-1]+(b-a).length)
    want=max(0,min(1,u))*run[-1]
    i=next((i for i in range(len(pts)-1) if run[i+1]>=want),len(pts)-2)
    return pts[i].lerp(pts[i+1],(want-run[i])/max(1e-9,run[i+1]-run[i]))

def pose(t):
    B=base[t]
    if t in(0,N):return B
    sk={n:B[n]@rest[n].inverted() for n in B}
    lean=bump(t,1,17,56,76);on=bump(t,14,25,50,62);s=stroke(t);s1=stroke(t-1.3)
    out={'Root':sk['Root']}
    def child(n,*a):
        p=bones[n].parent.name
        return out[p]@spin(pivot[n],*a)@sk[p].inverted()@sk[n]
    # Weight over the other three feet; the head comes down to meet the foot.
    out['Mantle']=spin(V((0,0,224)),1.5*lean,-2.6*lean,-1.5*lean,(7*lean,5*lean,-5*lean))@sk['Mantle']
    out['Crown']=child('Crown',2.5*lean+2.*on+.35*s1,-4*lean-6.5*on+.55*s,-3*lean-3*on+.8*s1)
    out['Mask']=child('Mask',.8*on+.25*s,-1.2*on+.3*s1,.5*s1)
    for b in bones:
        n=b.name
        if n in out or n.startswith(('Fore','Hind','Paw')):continue
        a=r=z=0;right='.R' in n;k=int(n[-1]) if n[-1].isdigit() else 1
        if n.startswith('Ruff'):
            i=int(n.split('.')[1]);az=i*pi/4
            # Plumes over the lifted leg give way to it.
            c=rest[n].translation;near=ease((-c.x/S-5)/60)*ease((-c.y/S+25)/60)
            a=.5*lean*cos(az)-near*lean*5;r=near*lean*(9 if k==1 else 4)+.3*s1*near
        elif n.startswith('Fan'):
            a=.4*s1*(2 if right else .5);r=(1.5*on+.9*s1*k*.6 if right else -.35*s1);z=(-1.2*on if right else 0)+.4*s*(1 if right else -.4)
        elif n.startswith('Diadem'):a=(.9*s1 if right else .4*s1)*k;r=.6*s*(1 if right else .5)
        elif n.startswith('Spiral'):a=.8*s1;r=.8*s1*k*.5
        elif n.startswith('Feeler'):
            # Whiskers swing with the tilted head; the right one is brushed forward.
            a=-2.2*on+.9*s1-(4*lean if right else 0);r=(-5*lean if right else 0)+1.2*s1;z=.6*s
        out[n]=child(n,a,r,z)
    phase=2*pi*t/N
    for tag in tags:
        j=legs[tag];names=chain[tag];paw='Paw.'+tag;m=1 if tag.startswith('Fore') else -1
        root=out['Mantle']@(j[0]*S)/S;arc=0
        out[paw]=sk[paw].copy()
        if tag==ARM and UP<t<DOWN:
            u=ease((t-UP)/(ON-UP)) if t<ON else 1-ease((t-OFF)/(DOWN-OFF)) if t>OFF else 1.
            goal=out['Crown']@(contact(-.95*s)*S)/S
            ground=sk[paw]@(pivot[paw]*S)/S
            toe=path(u,goal,ground)
            w=ease(u/.92)
            rot=Q(Z,radians(-8*w))@Q(Y,radians(30*w+5*s))@Q(X,radians(-(34*ease(u/.3)+112*ease((u-.12)/.8))-7*s))
            out[paw]=M.Translation(toe*S)@rot.to_matrix().to_4x4()@M.Translation(-pivot[paw]*S)
            arc=ease(u/.34)
        ankle=out[paw]@(j[4]*S)/S;L=(ankle-root).length
        if arc:
            # Out and forward from under the plumes, then up into the ankle, in one even curve.
            v0=V((-38,-58,-78)).lerp(V((-46,-76,-54)),u);v1=(rot@V((0,.2,-.98)))*BEND
            curve=[root*(2*q**3-3*q*q+1)+ankle*(3*q*q-2*q**3)+v0*(q**3-2*q*q+q)+v1*(q**3-q*q) for q in [i/40 for i in range(41)]]
        def point(q):
            bow=j[round(q*4)]-j[0].lerp(j[4],q)
            width=.31+.69*ease((L-50)/78)-.68*ease((L-148)/72)
            raw=root.lerp(ankle,q)+bow*width+V((0,-m*.9*sin(phase-.5*q),0))*sin(q*pi)
            if not arc:return raw
            return raw.lerp(even(curve,q),arc)
        for i,n in enumerate(names):
            p=point(i/4);q=point((i+1)/4);v=j[i+1]-j[i]
            turn=v.rotation_difference(q-p).to_matrix().to_4x4();ax=rest[n].to_3x3().to_4x4()
            out[n]=M.Translation(p*S)@turn@ax@M.Diagonal((1,(q-p).length/v.length,1,1))@ax.inverted()@M.Translation(-j[i]*S)
    P={n:out[n]@rest[n] for n in rest}
    # Ease in and out of Idle's own pose over the first and last frames.
    k=ease(t/4)*ease((N-t)/4)
    return P if k>=1 else {n:B[n].lerp(P[n],k) for n in P}

act=bpy.data.actions.new(NAME);act.use_fake_user=True;ad.action=act
for k,v in idle.items():act[k]=v
act.use_frame_range=True;act.frame_start=1;act.frame_end=N+1;act.use_cyclic=True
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
        if n=='Mantle' or n.startswith('Paw.'):p.location=loc;p.keyframe_insert('location',frame=f+1,group=n)
        if n.startswith(('Fore','Hind')):
            p.scale=sc;p.keyframe_insert('scale',frame=f+1,group=n);stretch=[min(stretch[0],sc.y),max(stretch[1],sc.y)]
for fc in act.layers[0].strips[0].channelbag(act.slots[0]).fcurves:
    fc.modifiers.new('CYCLES')
    for key in fc.keyframe_points:key.interpolation='BEZIER';key.handle_left_type='AUTO_CLAMPED';key.handle_right_type='AUTO_CLAMPED'
    fc.update()
print('Idle2 leg stretch',[round(x,2) for x in stretch],flush=True)
scene.frame_start=1;scene.frame_end=N;scene.frame_set(1)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
print('SAVED',target.name)
