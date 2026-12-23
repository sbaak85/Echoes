"""Blender 5.3: load Holt-v72-walk2.blend and run with -- <new file>.blend.
Create an independent in-place Fast6_v2 action. 21 frames at 24 fps, +1 seam key.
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
assert 'Fast6_v2' not in bpy.data.actions and arm.name in s.objects
source=bpy.data.actions['Walk2']
assert 'CTRL_Abdomen' in P and 'CTRL_Ribcage' in P
assert tuple(source.curve_frame_range)==(1,26)
N=21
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
# Distance covered in one in-place cycle at 6 km/h.
stride=6/3.6*N/24
# Compute ankle height from the skinned outsole instead of toe-bone height.
def floor_offset(c,th,bend):
    y,z,ty,tz,w=footdata[c]
    sy=sin(rad(th)); cz=cos(rad(th))
    hz=y*sy+z*cz
    toe=ty*sy+tz*cz+(y-ty)*sin(rad(th-bend))+(z-tz)*cos(rad(th-bend))
    return -float((hz+(toe-hz)*w).min())
def foot_roll(q):
    pitch=curve([(0,-17,0),(.092,0,0),(.268,0,0),(.38,14,224),(.50,41,210),(.55,51,200),(.62,59,0),(.78,21,-346),(.951,-18,0),(1,-17,0)],q)
    bend=curve([(0,0,0),(.268,0,0),(.38,12,173),(.50,30,110),(.55,34,0),(.65,22,-217),(.782,0,0),(1,0,0)],q)
    return pitch,bend
def foot(side,c,sg,q):
    # Heel, midsole and ball rotate over a moving floor. One frame of double support.
    th,tb=foot_roll(q)
    yaw=sg*(4.0+2.7*sin(pi*max(0,(q-.55)/.45))**2)
    lateral=.090+curve([(0,0,0),(.55,0,0),(.694,.010,0),(.884,-.005,0),(1,0,0)],q)
    def ground(t):
        a=rad(foot_roll(t)[0])
        y0=-.302+stride*t
        # Account for the thickness under the toe joint as the heel rises.
        return y0+.083*(1-cos(a))-.118*sin(a) if a<=0 else y0-.1334*(1-cos(a))-.0813*sin(a)-.022*a
    if q<=.55:
        y=ground(q)
    else:
        y=curve([(.55,ground(.55),(ground(.55)-ground(.549))/.001),(.612,ground(.55)+.039,0),(.778,.010,-3.40),(.967,ground(0)-.015,0),(1,ground(0),stride)],q)
    clearance=curve([(0,0,0),(.55,0,0),(.634,.039,0),(.755,.025,0),(.873,.051,0),(.96,.019,-.57),(1,0,0)],q)
    z=floor_offset(c,th,tb)+clearance
    # Counter the sideways travel of the supporting sole on an outward-facing boot.
    roll_y=ground(q)-(-.302+stride*q)
    lateral-=sin(rad(4))*roll_y*(1-smooth((q-.55)/.22))
    orient('IK_Foot.'+c,turn(th,0,yaw),(sg*lateral,y,z))
    P[side+'ToeBase'].rotation_quaternion=turn(tb).to_quaternion()
    upd()
# Read each original pose first, including original hand and twist controls.
# Store matrices before writing the duplicate action so no source key is edited.
for mod in o.modifiers:
    if mod.type=='ARMATURE': mod.show_viewport=False
bank=source.layers[0].strips[0].channelbag(arm.animation_data.action_slot)
keys={fc.data_path.split('"')[1] for fc in bank.fcurves}
records=[]
for i in range(2*N):
    # Match the v72 heel strike at frame 4; sample its unbaked rig inputs.
    phase=((i*.5-3)%N)/N
    set_frame(1+(3+25*phase)%25)
    t=phase*tau
    for side,c,sg in sides:
        foot(side,c,sg,(phase+(.5 if c=='L' else 0))%1)
    h=curve([(0,.969,-.23),(.102,.947,0),(.22,.970,.18),(.30,.978,0),(.41,.981,0),(.5,.969,-.23)],phase%.5)
    x=-.021*sin(t+.055)+.002*sin(3*t+.2)
    y=-.006*cos(2*t+.1)
    twist=6.6*cos(t-.03)
    tilt=3.05*sin(t-.42)
    orient('Hips',turn(5.7,tilt,twist),(x,y,h))
    # Soft reach ceiling prevents a locked knee when transferring load.
    for side,c,sg in sides:
        a=P[side+'UpLeg'].head
        target=P['IK_Foot.'+c].head
        u=B[side+'UpLeg'].length
        v=B[side+'Leg'].length
        r2=u*u+v*v+2*u*v*cos(rad(11))
        limit=P['Hips'].head.z-a.z+target.z+sqrt(r2-(a.x-target.x)**2-(a.y-target.y)**2)
        h-=.5*((h-limit)+sqrt((h-limit)**2+.004**2))
    orient('Hips',turn(5.7,tilt,twist),(x,y,h))
    # Waist absorbs the load first. Keep ribcage counterturn through pelvis reversal.
    P['Spine'].rotation_quaternion=P['Spine'].rotation_quaternion@turn(1.2).to_quaternion()
    for n,amp in [('CTRL_Abdomen',1.12),('CTRL_Ribcage',1.15)]:
        b=P[n]
        b.rotation_euler=tuple(v*amp for v in b.rotation_euler)
        b.location*=amp
    P['CTRL_Ribcage'].rotation_euler.y-=rad(1.75*cos(t-.25))
    upd()
    # Stabilize his line of sight without locking the thorax.
    orient('Neck',turn(4.45+.61*cos(2*t-2.15),-.76*sin(t-1.25),-3.7*cos(t-.48)))
    orient('Head',turn(2.7+.65*cos(2*t-2.68),-.45*sin(t-1.5),-1.8*cos(t-.52)+.39*sin(2*t-.22)))
    err=1.620+.54*(h-.964)-P['Head'].head.z
    translate('Neck',(0,0,.56*err))
    translate('Head',(0,0,.44*err))
    for side,c,sg in sides:
        # Left arm leads at right heel contact. Delay wrist reversal relative to elbow.
        a=t+(pi if c=='R' else 0)
        k=1.025 if c=='L' else .975
        push=cos(a-.18)
        start=P[side+'Arm'].head.copy()
        ua=rad(-8.2+k*(22.0*cos(a-.325)+1.1*sin(2*a-.59)))
        flex=rad(31.5+k*(9.0*cos(a-.96)-1.65*cos(2*a-1.05)))
        lo=ua+flex
        swing=cos(a-.4)
        clearance=1-swing*swing
        ex=sg*(.249+.026*clearance-.014*swing)-.007*sin(t)
        # Briefly clear the outside of the thigh pouch, then recover toward the body.
        wx=sg*(.247+.074*clearance-.008*swing-.053*smooth((swing-.30)/.70)+.004*sin(2*a-.37)+.008*math.exp(5*(cos(a-pi-1.39)-1)))-.008*sin(t)
        wx+=sg*(.031 if swing>0 else .013)*swing**2
        L1=sqrt(B[side+'Arm'].length**2-(ex-start.x)**2)
        L2=sqrt(B[side+'ForeArm'].length**2-(wx-ex)**2)
        wrist=(wx,start.y-L1*sin(ua)-L2*sin(lo),start.z-L1*cos(ua)-L2*cos(lo))
        hand='IK_Hand.'+c
        m=P[hand].matrix.copy()
        m.translation=Vector(wrist)
        P[hand].matrix=m
        P[hand].rotation_quaternion=turn(-3.6+4.8*sin(a-.72),sg*2.9,sg*(3.8+1.6*push)).to_quaternion()
        elbow='IK_Elbow.'+c
        translate(elbow,(sg*.006,0,.003*cos(a-.2)))
        # Preserve Walk2's relaxed Grip, Fan and thumb controls.
    rot('Backpack',turn(.12*sin(2*t-.8),.11*sin(t-1),.19*sin(t-.62)))
    translate('Backpack',(.0006*cos(t),.0007*sin(2*t),.0009*cos(2*t-.17)))
    records.append({n:P[n].matrix_basis.copy() for n in keys})
for mod in o.modifiers:
    if mod.type=='ARMATURE': mod.show_viewport=True
act=source.copy()
act.name='Fast6_v2'
act.use_fake_user=True
act['stride_m']=stride
act['target_kmh']=6.0
arm.animation_data.action=act
bag=act.layers[0].strips[0].channelbag(arm.animation_data.action_slot)
for fc in list(bag.fcurves):
    if fc.data_path.split('"')[1] in records[0]:bag.fcurves.remove(fc)
records.append(records[0])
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
    assert len(fc.keyframe_points)==2*N+1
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

