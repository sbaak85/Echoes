"""Blender 5.3: load Holt-v67-hair-v2.blend and run with -- <new file>.blend.
Create an independent in-place Walk2 action. 25 frames at 24 fps, +1 seam key.
"""
import bpy, math, sys
from pathlib import Path
from math import cos,sin,radians as rad,sqrt,pi
from mathutils import Matrix, Vector
import numpy as np

dest=Path(sys.argv[sys.argv.index('--')+1]).resolve()
assert dest.suffix=='.blend' and not dest.exists()
s=bpy.context.scene
o=bpy.data.objects['Holt_mesh']
arm=o.parent
P=arm.pose.bones
B=arm.data.bones
assert 'Walk2' not in bpy.data.actions and arm.name in s.objects
source=bpy.data.actions['Walk']
N=25
tau=2*pi
sides=[('Right','R',-1),('Left','L',1)]
upd=bpy.context.view_layer.update
def turn(x=0,y=0,z=0):
    return Matrix.Rotation(rad(z),3,'Z') @ Matrix.Rotation(rad(y),3,'Y') @ Matrix.Rotation(rad(x),3,'X')
def smooth(u):
    u=max(0,min(1,u))
    return u*u*(3-2*u)
def orient(n,M,origin=None):
    pb=P[n]
    R=M @ B[n].matrix_local.to_3x3()
    pb.matrix=Matrix.Translation(pb.head if origin is None else Vector(origin)) @ R.to_4x4()
    upd()
def translate(n,delta):
    m=P[n].matrix.copy()
    m.translation+=Vector(delta)
    P[n].matrix=m
    upd()
def rot(n,M):
    m=P[n].matrix.copy()
    P[n].matrix=Matrix.Translation(m.translation) @ (M @ m.to_3x3()).to_4x4()
    upd()
def curve(points,t):
    # Value and derivative at each knot, in stride units.
    for (x,a,da),(y,b,db) in zip(points,points[1:]):
        if t<=y+1e-8:
            u=(t-x)/(y-x)
            return a+(b-a)*smooth(u)+(y-x)*u*(1-u)*((1-u)*da-u*db)
    return points[-1][1]
def set_frame(f):
    s.frame_set(int(f),subframe=f-int(f))
def reset():
    arm.animation_data.action=None
    for pb in P:
        if not pb.name.startswith('MCH_'):
            pb.matrix_basis=Matrix.Identity(4)
    arm.data.pose_position='POSE'
reset()
arm.animation_data.action=source
s.frame_set(1)
mesh=o.data
sole={v for poly in mesh.polygons if mesh.materials[poly.material_index].name=='WedgeSole' for v in poly.vertices}
footdata={}
for side,c,sg in sides:
    F=B[side+'Foot'].head_local
    T=B[side+'ToeBase'].head_local
    ids=[i for i in sole if mesh.vertices[i].co.x*sg>0]
    group=o.vertex_groups[side+'ToeBase'].index
    wt=np.array([sum(g.weight for g in mesh.vertices[i].groups if g.group==group) for i in ids])
    v=np.array([mesh.vertices[i].co[:] for i in ids])
    footdata[c]=(v[:,1]-F.y,v[:,2]-F.z,T.y-F.y,T.z-F.z,wt)
# Track the planted ball in the original stride.
def ball_y(f):
    s.frame_set(f)
    R=P['RightFoot'].matrix@B['RightFoot'].matrix_local.inverted()
    return (R@Vector((-.143,-.1261,.04))).y
# Carry a little more ground per step while keeping the original cadence.
speed=(ball_y(15)-ball_y(9))/6*N*1.065
print('stride',speed,'m per 25 frames',flush=True)
# Compute ankle height from the skinned outsole instead of toe-bone height.
def floor_offset(c,th,bend):
    y,z,ty,tz,w=footdata[c]
    sy=sin(rad(th)); cz=cos(rad(th))
    hz=y*sy+z*cz
    toe=ty*sy+tz*cz+(y-ty)*sin(rad(th-bend))+(z-tz)*cos(rad(th-bend))
    return -float((hz+(toe-hz)*w).min())
def foot_roll(q):
    pitch=curve([(0,-14,0),(.092,0,0),(.268,0,0),(.38,13,215),(.50,37,195),(.56,49,200),(.626,55,0),(.788,16,-331),(.951,-15,0),(1,-14,0)],q)
    bend=curve([(0,0,0),(.268,0,0),(.38,12,173),(.50,30,110),(.56,34,0),(.65,22,-217),(.782,0,0),(1,0,0)],q)
    return pitch,bend
def foot(side,c,sg,q):
    # Heel, midsole and ball rotate over a moving floor. The swing clears it on an arc.
    th,tb=foot_roll(q)
    yaw=sg*(4.0+2.7*sin(pi*max(0,(q-.56)/.44))**2)
    lateral=.093+curve([(0,0,0),(.56,0,0),(.694,.012,0),(.884,-.005,0),(1,0,0)],q)
    def ground(t):
        a=rad(foot_roll(t)[0])
        y0=-.293+speed*t
        return y0+.083*(1-cos(a))-.1213*sin(a) if a<=0 else y0-.1334*(1-cos(a))-.0813*sin(a)
    if q<=.56:
        y=ground(q)
    else:
        y=curve([(.56,ground(.56),(ground(.56)-ground(.559))/.001),(.622,ground(.56)+.039,0),(.782,.030,-3.21),(.967,ground(0)-.015,0),(1,ground(0),speed)],q)
    clearance=curve([(0,0,0),(.56,0,0),(.642,.031,0),(.766,.020,0),(.872,.046,0),(.96,.018,-.57),(1,0,0)],q)
    z=floor_offset(c,th,tb)+clearance
    orient('IK_Foot.'+c,turn(th,0,yaw),(sg*lateral,y,z))
    P[side+'ToeBase'].rotation_quaternion=turn(tb).to_quaternion()
    upd()
# Read each original pose first, including original hand and twist controls.
# Store matrices before writing the duplicate action so no source key is edited.
for mod in o.modifiers:
    if mod.type=='ARMATURE': mod.show_viewport=False
records=[]
for i in range(51):
    f=1+i*.5
    set_frame(f)
    for n in ['Spine1','Backpack']:
        P[n].matrix_basis=Matrix.Identity(4)
    upd()
    phase=((i*.5-3)%N)/N
    t=phase*tau
    keys=set()
    for side,c,sg in sides:
        foot(side,c,sg,(phase+(.5 if c=='L' else 0))%1)
        keys.update(['IK_Foot.'+c,side+'ToeBase'])
    # Fast load after contact followed by a longer rise and a controlled push.
    h=curve([(0,.970,-.20),(.10,.951,0),(.22,.971,.15),(.303,.979,0),(.413,.981,0),(.5,.970,-.20)],phase%.5)
    x=-.023*sin(t+.055)+.002*sin(3*t+.2)
    y=-.006*cos(2*t+.1)
    twist=5.5*cos(t-.03)
    tilt=2.9*sin(t-.42)
    orient('Hips',turn(4.4,tilt,twist),(x,y,h))
    # Soft reach ceiling prevents a locked knee when transferring load.
    for side,c,sg in sides:
        a=P[side+'UpLeg'].head
        target=P['IK_Foot.'+c].head
        u=B[side+'UpLeg'].length
        v=B[side+'Leg'].length
        r2=u*u+v*v+2*u*v*cos(rad(11))
        limit=P['Hips'].head.z-a.z+target.z+sqrt(r2-(a.x-target.x)**2-(a.y-target.y)**2)
        h-=.5*((h-limit)+sqrt((h-limit)**2+.004**2))
    orient('Hips',turn(4.4,tilt,twist),(x,y,h))
    keys.add('Hips')
    wave=cos(2*t-1.35)
    counter=-5.3*cos(t-.36)-.44*sin(2*t+.6)
    for bone,pitch,roll,yaw in [
        ('Spine',5.1+.8*wave,1.12*sin(t-.3),.3*twist),
        ('Spine1',4.9+.82*cos(2*t-1.66),.48*sin(t-.86),counter*.47),
        ('Chest',3.5+.72*cos(2*t-1.98),-1.8*sin(t-1.05),counter),
        ('Neck',3.4+.5*cos(2*t-2.1),-.65*sin(t-1.25),.56*counter),
        ('Head',2.35+.64*cos(2*t-2.6),-.42*sin(t-1.48),-1.6*cos(t-.51)+.42*sin(t*2-.2))]:
        orient(bone,turn(pitch,roll,yaw))
        if bone in ['Spine','Spine1','Chest','Neck']:
            translate(bone,(0,0,(.966-h)*.11))
        keys.add(bone)
    for side,c,sg in sides:
        # Left arm leads at right heel contact. Delay wrist reversal relative to elbow.
        a=t+(pi if c=='R' else 0)
        k=1.025 if c=='L' else .975
        push=cos(a-.18)
        sh=side+'Shoulder'
        orient(sh,turn(3.8,sg*2.1-1.35*sin(t-.8),counter-sg*3.4*push))
        start=P[side+'Arm'].head.copy()
        ua=rad(-6.8+k*(19.0*cos(a-.325)+1.1*sin(2*a-.59)))
        flex=rad(23.8+k*(8.05*cos(a-.96)-1.65*cos(2*a-1.05)))
        lo=ua+flex
        swing=cos(a-.4)
        clearance=1-swing*swing
        ex=sg*(.249+.026*clearance-.014*swing)-.007*sin(t)
        # Briefly clear the outside of the thigh pouch, then recover toward the body.
        wx=sg*(.247+.074*clearance-.008*swing-.053*smooth((swing-.30)/.70)+.004*sin(2*a-.37)+.008*math.exp(5*(cos(a-pi-1.39)-1)))-.008*sin(t)
        L1=sqrt(B[side+'Arm'].length**2-(ex-start.x)**2)
        L2=sqrt(B[side+'ForeArm'].length**2-(wx-ex)**2)
        wrist=(wx,start.y-L1*sin(ua)-L2*sin(lo),start.z-L1*cos(ua)-L2*cos(lo))
        hand='IK_Hand.'+c
        m=P[hand].matrix.copy()
        m.translation=Vector(wrist)
        P[hand].matrix=m
        P[hand].rotation_quaternion=turn(-3.6+4.8*sin(a-.72),sg*2.9,sg*(3.8+1.6*push)).to_quaternion()
        elbow='IK_Elbow.'+c
        translate(elbow,(sg*(.055+.025*clearance),0,.008*cos(a-.2)))
        P['Grip.'+c].rotation_euler.x=rad(18.4+1.55*sin(a-.85)+.6*sg)
        upd()
        keys.update([sh,hand,elbow,'Grip.'+c])
    # Independent secondary motion on the existing pack and coat bones.
    rot('Backpack',turn(.39*sin(2*t-.8),.36*sin(t-1),.68*sin(t-.62)))
    translate('Backpack',(.002*cos(t),.0022*sin(2*t),.0027*cos(2*t-.17)))
    keys.add('Backpack')
    for pb in P:
        if not pb.name.startswith('Hem_'):continue
        sign=1 if 'L' in pb.name else -1
        outer=pb.name.endswith('02')
        drag=sin(t-(1.34 if outer else .88))
        rot(pb.name,turn((1.18 if outer else .75)*sign*drag,.52*sin(t-.4),.6*cos(t-1)))
        keys.add(pb.name)
    records.append({n:P[n].matrix_basis.copy() for n in keys})
for mod in o.modifiers:
    if mod.type=='ARMATURE': mod.show_viewport=True
act=source.copy()
act.name='Walk2'
act.use_fake_user=True
arm.animation_data.action=act
bag=act.layers[0].strips[0].channelbag(arm.animation_data.action_slot)
for fc in list(bag.fcurves):
    if fc.data_path.split('"')[1] in records[0]:bag.fcurves.remove(fc)
records[-1]=records[0]
previous={}
for i,pose in enumerate(records):
    for n,matrix in sorted(pose.items()):
        b=P[n]
        b.matrix_basis=matrix
        if b.rotation_mode=='QUATERNION':
            q=b.rotation_quaternion.copy()
            if n in previous and previous[n].dot(q)<0:q.negate()
            previous[n]=q
            b.rotation_quaternion=q
        for path in ['location','rotation_euler' if b.rotation_mode=='XYZ' else 'rotation_quaternion']:
            b.keyframe_insert(path,frame=1+i*.5,group=n)
for fc in bag.fcurves:
    if len(fc.keyframe_points)!=51:continue
    if not fc.modifiers:fc.modifiers.new('CYCLES')
    for k in fc.keyframe_points:
        k.interpolation='BEZIER'
        k.handle_left_type=k.handle_right_type='AUTO_CLAMPED'
    fc.update()
act.use_frame_range=True
act.frame_start=1
act.frame_end=N
act.use_cyclic=True
s.frame_start=1
s.frame_end=N
s.use_preview_range=False
s.render.fps=24
s.frame_set(4)
print('built',act.name,act.frame_range[:],act.curve_frame_range[:],len(bag.fcurves))
bpy.ops.wm.save_as_mainfile(filepath=str(dest),check_existing=False,relative_remap=True)

