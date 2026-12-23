"""Blender 5.3.1: blender -b Holt-v77-strap-hem.blend -P holt_v78_transitions.py -- <new.blend>
All actions are in place at 24 fps. Custom properties specify loop splice frames.
Keep copies of legacy actions. Preview marks the starts of clips with shared endpoints.
"""
import bpy,sys,math,numpy as np
from mathutils import Vector
s=bpy.context.scene
o=bpy.data.objects['Holt_mesh']
arm=o.parent
P=arm.pose.bones
B=arm.data.bones
a=arm.animation_data
act=a.action
from mathutils import Quaternion,Euler
from pathlib import Path
from math import sin,cos,pi,radians as rad
target=Path(sys.argv[sys.argv.index('--')+1]).resolve()
assert target.suffix=='.blend' and target!=Path(bpy.data.filepath).resolve() and not target.exists(),target
I,W,F,J='Idle_b','Walk2','Fast6_v3','Jog8_v2'
period={I:168,W:25,F:21,J:17}
stance={W:.56,F:.55,J:.37}
def bank(clip):
    return clip.layers[0].strips[0].channelbag(clip.slots[0])
def channels(name):
    return {(f.data_path,f.array_index):f for f in bank(bpy.data.actions[name]).fcurves}

assert act.name==J and s.render.fps==24 and not s.timeline_markers
keys=list(channels(J))
names=sorted({k.split('"')[1] for k,i in keys})
idx={n:j for j,n in enumerate(names)}
isq=np.array([P[n].rotation_mode=='QUATERNION' for n in names])
spec=[(idx[k.split('"')[1]],i+(0 if k.endswith('.location') else 3)) for k,i in keys]
rows,cols=np.array(spec).T

# Support the two existing walking clips with relief on just the front coat panels.
# Resolve the cloth in the source loop as well as during transitions for continuous hems.
for name in (W,F):
    fs=channels(name)
    for n in names:
        if not n.startswith("Hem_") or not n.endswith("01"):continue
        _,u,v,k=n.split('_')
        if 'F' not in (u,v):continue
        sign=1 if 'L' in (u,v) else -1
        axis=B[n].matrix_local.to_3x3().inverted()@Vector((sign*.28,-1,.12))
        for dim in range(3):
            fc=fs[(f'pose.bones["{n}"].location',dim)]
            for key in fc.keyframe_points:
                phase=(key.co.x-4)/period[name]
                lift=.5-.5*sign*cos(math.tau*(phase+.04))
                amount=(.012+.010*lift+.004*(1-lift) if sign<0 else .012+.011*lift)*(1 if u=='F' else .87)
                delta=axis[dim]*amount
                key.co.y+=delta
                key.handle_left.y+=delta
                key.handle_right.y+=delta
            fc.update()

curves={}
for name in period:
    d=channels(name)
    assert set(d)<=set(keys)
    curves[name]=[d.get(k) for k in keys]
neutral=np.zeros((len(names),7))
neutral[isq,3]=1.
def read(name,f):
    r=neutral.copy()
    r[rows,cols]=[c.evaluate(f) if c else neutral[i,j] for c,(i,j) in zip(curves[name],spec)]
    r[isq,3:]/=np.linalg.norm(r[isq,3:],axis=1)[:,None]
    return r
def gait(name,p):
    return read(name,1+(3+p*period[name])%period[name])
def smooth(t,x=0.,y=1.):
    u=max(0.,min(1.,(t-x)/(y-x)))
    return u*u*(3-2*u)
def mix(x,y,w):return x+(y-x)*w
def blend(x,y,w):
    b=y.copy()
    b[isq&((x[:,3:]*b[:,3:]).sum(1)<0),3:]*=-1
    r=mix(x,b,w)
    r[isq,3:]/=np.linalg.norm(r[isq,3:],axis=1)[:,None]
    return r
sides=[('Right','R',-1),('Left','L',1)]
mesh=o.data
sole={v for poly in mesh.polygons if mesh.materials[poly.material_index].name=='WedgeSole' for v in poly.vertices}
footdata={}
for side,c,sg in sides:
    ankle=B[side+'Foot'].head_local
    T=B[side+'ToeBase'].head_local
    ids=[i for i in sole if mesh.vertices[i].co.x*sg>0]
    group=o.vertex_groups[side+'ToeBase'].index
    wt=np.array([sum(g.weight for g in mesh.vertices[i].groups if g.group==group) for i in ids])
    v=np.array([mesh.vertices[i].co[:] for i in ids])
    footdata[c]=(v[:,1]-ankle.y,v[:,2]-ankle.z,T.y-ankle.y,T.z-ankle.z,wt)

def floor_offset(c,th,bend):
    y,z,ty,tz,w=footdata[c]
    sy=sin(rad(th)); cz=cos(rad(th))
    hz=y*sy+z*cz
    toe=ty*sy+tz*cz+(y-ty)*sin(rad(th-bend))+(z-tz)*cos(rad(th-bend))
    return -float((hz+(toe-hz)*w).min())
def boot(p,c):
    n='IK_Foot.'+c
    M=B[n].matrix_local
    R=M.to_3x3()
    v=p[idx[n]]
    x,y,z=M@Vector(v[:3])
    pitch,banking,yaw=np.degrees((R@Quaternion(v[3:]).to_matrix()@R.transposed()).to_euler())
    bend=math.degrees(Quaternion(p[idx['LeftToeBase' if c=='L' else 'RightToeBase'],3:]).to_euler().x)
    return np.array([x,y,z-floor_offset(c,pitch,bend),pitch,yaw,bend])
def put(p,c,b):
    x,y,g,pitch,yaw,bend=b
    n='IK_Foot.'+c
    M=B[n].matrix_local
    R=M.to_3x3()
    p[idx[n],:3]=M.inverted()@Vector((x,y,g+floor_offset(c,pitch,bend)))
    p[idx[n],3:]=(R.transposed()@Euler((rad(pitch),0,rad(yaw))).to_matrix()@R).to_quaternion()
    p[idx['LeftToeBase' if c=='L' else 'RightToeBase'],3:]=Quaternion((1,0,0),rad(bend))
idle=read(I,1.)
contact=gait(W,0.)
def curve(t,knots):
    for (x,a,da),(y,b,db) in zip(knots,knots[1:]):
        if t<=y:
            u=max(0.,(t-x)/(y-x))
            return mix(a,b,smooth(u))+(y-x)*u*(1-u)*((1-u)*da-u*db)
    return knots[-1][1]
def envelope(t,a,b,c):
    return smooth(t,a,b)*(1-smooth(t,b,c))
# Delay upper limbs behind the trunk. Keep hip and hand targets in their own parent spaces.
delay=np.array([1.6 if ('Hand' in n or 'Elbow' in n or 'Shoulder' in n) else
                .8 if n in ('Head','Neck','Backpack') else 0. for n in names])
def start(t):
    if t<=0:return idle
    if t>=20:return read(W,10)
    moving=gait(W,(t-14)/25)
    p=blend(idle,moving,np.array([smooth(t,1+d,14+d) for d in delay])[:,None])
    # Settle onto L before lifting R. Hips local Y is up, local Z is backwards.
    p[idx['Hips'],:3]+=[.012*envelope(t,0,5,12),-.010*envelope(t,0,4,10),.010*envelope(t,0,6,14)]
    p[idx['Hips'],1]-=.015*envelope(t,5,9.3,13.2)
    p[idx['IK_Hand.L'],0]+=.022*envelope(t,1,5.5,10)
    for n in ('Hem_F_R_01','Hem_R_F_01'):
        p[idx[n],:3]+=B[n].matrix_local.to_3x3().inverted()@Vector((-.002,-.007,.001))*envelope(t,1,5.5,10)
    if t<14:
        x,y,g,r,yaw,b=boot(idle,'R')
        end=boot(contact,'R')
        w=smooth(t,4,13)
        y=curve(t,[(0,y,0),(4,y+.022,.012),(5.1,y+.029,0),(12.95,-.279,0),(14,end[1],.050)])
        g=curve(t,[(0,0,0),(4,0,0),(8,.040,0),(10,.034,0),(11.8,.041,0),(13,.020,-.020),(14,0,-.016)])
        r=curve(t,[(0,0,0),(2,0,0),(6,17,0),(9,7,-5),(13,-15,0),(14,end[3],1)])
        swing=[mix(x,end[0],w)-.009*envelope(t,4,8,13),y,g,r,mix(yaw,end[4],w),13*envelope(t,2,5.5,8)]
        put(p,'R',mix(np.array(swing),boot(moving,'R'),smooth(t,12.4,13.9)))
    l=boot(moving,'L')
    base=boot(idle,'L')
    # Keep support foot splayed until toe-off, narrow it on the first recovery swing.
    l[[0,4]]=mix(base[[0,4]],l[[0,4]],smooth(t,15.5,20))
    if t<14:
        w=smooth(t,6,11)
        # progressive forward speed, preserving ankle travel due to toe roll
        l[1]=base[1]+.414*(t/14)**1.894 + w*(l[1]-(base[1]+.414+.056*(t-14)))
        l[2]=0.
        l[[3,5]]*=w
    put(p,'L',l)
    return p

def stop(t):
    if t<=0:return contact
    if t>=20:return idle
    moving=gait(W,t/25)
    p=blend(moving,idle,np.array([smooth(t,1+d,16.+d) for d in delay])[:,None])
    p[idx['Hips'],:3]+=[.008*envelope(t,10,15,20),-.007*envelope(t,8,12,18),-.008*envelope(t,1,8,16)]
    p[idx['IK_Hand.L'],0]+=.027*envelope(t,7,13,17)
    # R accepts body weight and brakes. L takes a short step, R gently opens back out.
    r=boot(moving,'R')
    rest=boot(idle,'R')
    r[1]=curve(t,[(0,boot(contact,'R')[1],.048),(2.4,-.161,.052),(6,.001,.035),(11,.087,0),(13,.092,0),(17,rest[1],0)])
    w=smooth(t,11,17)
    r[[0,4]]=mix(r[[0,4]],rest[[0,4]],w)
    r[2]=.012*envelope(t,11,14,17)
    r[[3,5]]*=1-smooth(t,5,6.5)
    r[3]+=5*envelope(t,10,12.5,16)
    r[5]+=4*envelope(t,10,12,14)
    put(p,'R',r)
    l=boot(moving,'L')
    rest=boot(idle,'L')
    orig=boot(contact,'L')
    l[1]=curve(t,[(0,orig[1],.036),(2.6,.401,0),(6,.210,-.093),(10,-.004,0),(12,rest[1],0)])
    l[[0,4]]=mix(l[[0,4]],rest[[0,4]],smooth(t,2,10))
    l[2]=curve(t,[(0,0,0),(1.5,0,0),(4,.039,0),(7,.026,0),(9,.030,0),(11,0,0)])
    l[3]=curve(t,[(0,orig[3],7.7),(2.6,51,0),(6,25,-11),(10,-5,0),(12,0,0)])
    l[5]*=1-smooth(t,2,7)
    put(p,'L',l)
    return p

def speed_change(A,D,duration):
    # Integrate stride duration over phase so velocity matches the two source loops.
    phase=np.linspace(0,1,2001)
    period_at=np.array([mix(period[A],period[D],smooth(q,.07,.93)) for q in phase])
    time=np.r_[0,np.cumsum((period_at[1:]+period_at[:-1])*.5/2000)]
    assert abs(time[-1]-duration)<1e-6
    def sample(t):
        if t<=0:return gait(A,0)
        if t>=duration:return gait(D,0)
        p=np.interp(t,time,phase)
        w=smooth(p,.07,.93)
        body=blend(gait(A,p),gait(D,p),np.array([smooth(p,.07+d*.019,.93+d*.019) for d in delay])[:,None])
        # Synchronize push-off, especially where double support turns into flight.
        midpoint=mix(stance[A],stance[D],w)
        for side,c,sg in sides:
            q=(p+(.5 if c=='L' else 0))%1
            def at(name):
                shift=(stance[name]-midpoint)*envelope(q,0,midpoint,1)
                return boot(gait(name,p+shift),c)
            v=mix(at(A),at(D),w)
            if q<=midpoint:v[2]=0.
            put(body,c,v)
        return body
    return sample

def write(name,data,loop=False):
    assert name not in bpy.data.actions
    c=act.copy()
    c.name=name
    c.use_fake_user=True
    for k in list(c.keys()):del c[k]
    fc=bank(c).fcurves
    for f in list(fc):fc.remove(f)
    frames=1+np.arange(len(data))*.25
    c.use_frame_range=True
    c.frame_start=1
    c.frame_end=int(frames[-1])-int(loop)
    c.use_cyclic=loop
    vals=np.stack(data)
    assert np.isfinite(vals).all()
    for j in range(1,len(data)):
        vals[j,isq&((vals[j,:,3:]*vals[j-1,:,3:]).sum(1)<0),3:]*=-1
    for (path,index),(row,col) in zip(keys,spec):
        f=fc.new(path,index=index,group_name=names[row])
        pts=f.keyframe_points
        pts.add(len(data))
        pts.foreach_set('co',np.column_stack((frames,vals[:,row,col])).astype('f').ravel())
        for pt in pts:pt.interpolation='LINEAR'
        f.update()
    print(name,'duration',frames[-1]-1,flush=True)
    return c

timeline=[]
def add(label,data):
    s.timeline_markers.new(label,frame=1+max(0,len(timeline)-1)//4)
    if timeline:
        assert np.max(abs(data[0][:,:3]-timeline[-1][:,:3]))<1e-5
        timeline.pop()
    timeline.extend(data)
def splice(A,D,frames,fun,first=4,last=4):
    label=A+'_to_'+D
    data=[fun(j*.25) for j in range(4*frames+1)]
    c=write(label,data)
    c['from_action'],c['from_frame']=A,first
    c['to_action'],c['to_frame']=D,last
    c['duration_frames']=frames
    add(label,data)
def sustain(name,frames,first=4):
    add(name,[read(name,1+(first-1+j*.25)%period[name]) for j in range(frames*4+1)])
# Show a little of the actual idle around the entry and exit, looping through its seam.
add(I,[read(I,1+(-14*smooth(j,0,56)*(1-smooth(j,0,56)))%168) for j in range(57)])
splice(I,W,20,start,1,10)
sustain(W,19,10)
for A,D in [(W,F),(F,J),(J,F),(F,W)]:
    frames=(period[A]+period[D])//2
    splice(A,D,frames,speed_change(A,D,frames))
    sustain(D,period[D]*(2 if D==J else 1))
splice(W,I,20,stop,4,1)
# End on the same still breath as frame one using a brief time remap.
add('Idle_b settle',[read(I,1+14*smooth(j,0,56)*(1-smooth(j,0,56))) for j in range(57)])
preview=write('Preview_Gaits_v78',timeline,True)
a.action=preview
s.use_preview_range=False
s.frame_start=1
s.frame_end=int(preview.frame_end)
s.frame_set(1)
bpy.context.view_layer.update()
print('markers',[(m.frame,m.name) for m in s.timeline_markers])
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)

