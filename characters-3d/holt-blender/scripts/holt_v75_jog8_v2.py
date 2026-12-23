"""Blender 5.3: load Holt-v74-fast6-v3.blend and run with -- <new file>.blend.
Create an independent in-place Jog8_v2 action. 17 frames at 24 fps, +1 seam key.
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
assert 'Jog8_v2' not in bpy.data.actions and arm.name in s.objects
source=bpy.data.actions['Fast6_v3']
assert 'CTRL_Abdomen' in P and 'CTRL_Ribcage' in P
assert tuple(source.curve_frame_range)==(1,22)
N=17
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
# Distance covered in one in-place cycle at 8 km/h.
stride=8/3.6*N/24
# Compute ankle height from the skinned outsole instead of toe-bone height.
def floor_offset(c,th,bend):
    y,z,ty,tz,w=footdata[c]
    sy=sin(rad(th)); cz=cos(rad(th))
    hz=y*sy+z*cz
    toe=ty*sy+tz*cz+(y-ty)*sin(rad(th-bend))+(z-tz)*cos(rad(th-bend))
    return -float((hz+(toe-hz)*w).min())
def foot_roll(q):
    pitch=curve([(0,-10,0),(.082,0,0),(.168,0,0),(.27,13,260),(.37,45,265),(.485,62,0),(.64,44,-189),(.82,7,-187),(.951,-12,0),(1,-10,0)],q)
    bend=curve([(0,0,0),(.168,0,0),(.27,11,224),(.37,32,0),(.465,16,-176),(.62,0,0),(1,0,0)],q)
    return pitch,bend
def foot(side,c,sg,q):
    # Brief flight after toe-off. Keep the planted outsole on a moving floor.
    th,tb=foot_roll(q)
    yaw=sg*(3.5+2.7*sin(pi*max(0,(q-.37)/.63))**2)
    lateral=.078+curve([(0,0,0),(.37,0,0),(.57,.023,0),(.86,-.005,0),(1,0,0)],q)
    def ground(t):
        a=rad(foot_roll(t)[0])
        y0=-.185+stride*t
        return y0+.083*(1-cos(a))-.118*sin(a) if a<=0 else y0-.1334*(1-cos(a))-.0813*sin(a)-.022*a
    if q<=.37:
        y=ground(q)
    else:
        y=curve([(.37,ground(.37),(ground(.37)-ground(.369))/.001),(.466,.366,0),(.62,.204,-1.78),(.82,-.148,-1.21),(.925,ground(0)-.048,0),(1,ground(0),stride)],q)
    clearance=curve([(0,0,0),(.37,0,0),(.46,.074,.84),(.534,.105,0),(.68,.066,-.27),(.774,.053,0),(.865,.064,0),(.966,.019,-.75),(1,0,0)],q)
    z=floor_offset(c,th,tb)+clearance
    lateral-=sin(rad(3.5))*(ground(q)-(-.185+stride*q))*(1-smooth((q-.37)/.15))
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
    # Match the original Jog8 contact at frame 4. Keep v74 upper-body phase relationships.
    phase=((i*.5-3)%N)/N
    set_frame(1+(3+21*phase)%21)
    t=phase*tau
    for side,c,sg in sides:
        foot(side,c,sg,(phase+(.5 if c=='L' else 0))%1)
    h=curve([(0,.973,-.25),(.141,.939,0),(.252,.954,.265),(.37,.984,.14),(.421,.987,0),(.5,.973,-.25)],phase%.5)
    x=-.017*sin(t+.38)+.0015*sin(3*t+.1)
    y=-.004*cos(2*t+.1)
    twist=6.0*cos(t-.03)
    tilt=3.25*sin(t-.40)
    orient('Hips',turn(7.1,tilt,twist),(x,y,h))
    # Soft reach ceiling prevents a locked knee when transferring load.
    for side,c,sg in sides:
        a=P[side+'UpLeg'].head
        target=P['IK_Foot.'+c].head
        u=B[side+'UpLeg'].length
        v=B[side+'Leg'].length
        r2=u*u+v*v+2*u*v*cos(rad(11))
        limit=P['Hips'].head.z-a.z+target.z+sqrt(r2-(a.x-target.x)**2-(a.y-target.y)**2)
        h-=.5*((h-limit)+sqrt((h-limit)**2+.004**2))
    orient('Hips',turn(7.1,tilt,twist),(x,y,h))
    # Keep the v74 waist, chest and neck follow; settle the pack and core on impact.
    load=cos(2*t-1.84)
    P['CTRL_Abdomen'].rotation_euler.x+=rad(.29*load)
    P['CTRL_Abdomen'].location.y+=.0017*load
    P['CTRL_Ribcage'].rotation_euler.y+=rad(1.28*cos(t-.48))
    P['CTRL_Ribcage'].rotation_euler.x+=rad(.23*cos(2*t-2.45))
    P['CTRL_Ribcage'].location.y+=.0014*cos(2*t-1.6)
    upd()
    rot('Neck',turn(-.78-.21*cos(2*t-2.0),0,-.23*cos(t-.71)))
    rot('Head',turn(-.39-.14*cos(2*t-2.54),0,-.34*cos(t-.96)))
    for side,c,sg in sides:
        a=t+(pi if c=='R' else 0)
        k=1.017 if c=='L' else .983
        swing=cos(a-.29)
        start=P[side+'Arm'].head.copy()
        # Bring the elbow forward, keeping hand and belt clear as the arm passes.
        ua=rad(-19+k*(26*swing+.9*sin(2*a-.7)))
        flex=rad(72+k*(8.2*cos(a-.76)-1.1*cos(2*a-.89)))
        lo=ua+flex
        ex=sg*(.282-.015*swing)-.007*sin(t)
        wx=sg*(.309-.122*smooth((swing+.49)/1.49)+.005*sin(2*a-.45))-.005*sin(t)
        # Elbow travels behind the rib cage; give the fingers room past the rear hem.
        wx+=sg*.016*math.exp(4.0*(cos(a-pi+.28)-1))
        L1=sqrt(B[side+'Arm'].length**2-(ex-start.x)**2)
        L2=sqrt(B[side+'ForeArm'].length**2-(wx-ex)**2)
        wrist=(wx,start.y-L1*sin(ua)-L2*sin(lo),start.z-L1*cos(ua)-L2*cos(lo))
        hand='IK_Hand.'+c
        m=P[hand].matrix.copy()
        m.translation=Vector(wrist)
        P[hand].matrix=m
        P[hand].rotation_quaternion=turn(-6+3.2*sin(a-.87),sg*2.0,sg*3.5).to_quaternion()
        translate('IK_Elbow.'+c,(sg*.024,0,.003*cos(a-.2)))
        P['Grip.'+c].rotation_euler.x=rad(1.6+1.25*cos(a-.88)+.32*sg)
        P['Fan.'+c].rotation_euler.x=rad(-11)
    upd()
    rot('Backpack',turn(.68*sin(2*t-.8),.33*sin(t-.86),.67*sin(t-.70)))
    translate('Backpack',(.001*cos(t),.002*sin(2*t),.0045*cos(2*t-.23)))
    for n in sorted(keys):
        if n.startswith('Hem_'):
            drag=1.25 if n.endswith('02') else .73
            rot(n,turn(drag*(1.25+.89*sin(2*t-1.04*drag)),0,.44*cos(t-1)))
    records.append({n:P[n].matrix_basis.copy() for n in keys})
for mod in o.modifiers:
    if mod.type=='ARMATURE': mod.show_viewport=True
act=source.copy()
act.name='Jog8_v2'
act.use_fake_user=True
act['stride_m']=stride
act['target_kmh']=8.0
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
# Self-contained handoff; keep the source v74 file unchanged.
for img in bpy.data.images:
    if not img.packed_file and img.filepath:
        img.pack()
        assert img.packed_file, img.name
bpy.ops.wm.save_as_mainfile(filepath=str(dest),check_existing=False,relative_remap=True)

