"""Holt: refine Walk2 without changing the gameplay clip names or the v84 rig.
Blender 5.3 -b Holt-v84-run-start-stop.blend -P holt_v85_walk.py -- Holt-v85-walk.blend
For the reduced mesh: -b Holt-v84-56k.blend -P holt_v85_walk.py -- Holt-v85-56k.blend Holt-v85-walk.blend
"""
import bpy, sys, math, numpy as np
from pathlib import Path
from mathutils import Matrix, Vector, Quaternion, Euler
from math import cos, sin, pi, radians as rad, tau
args=sys.argv[sys.argv.index('--')+1:]
target=Path(args[0]).resolve()
assert not target.exists() and target.suffix=='.blend'
s=bpy.context.scene
o=bpy.data.objects['Holt_mesh']
arm=o.parent
a=arm.animation_data
P=arm.pose.bones
B=arm.data.bones
actions=bpy.data.actions
W='Walk2'
assert s.render.fps==24 and tuple(actions[W].curve_frame_range)==(1,26)
affected=[W,'Idle_b_to_Walk2','Walk2_to_Idle_b','Walk2_to_Fast6_v3','Fast6_v3_to_Walk2','Preview_Gaits_v78']
def bank(c):return c.layers[0].strips[0].channelbag(c.slots[0])
def channels(c):return {(f.data_path,f.array_index):f for f in bank(actions[c]).fcurves}
def finish():
    a.action=actions[W]
    s.use_preview_range=False
    s.frame_start=1
    s.frame_end=25
    s.frame_set(1)
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
for name in affected:
    assert name+'_v84' not in actions
    old=actions[name]
    old.use_fake_user=True
    old.name=name+'_v84'
    if 'from_action' in old:
        for key in ('from_action','to_action'):
            if old[key]==W:old[key]=W+'_v84'
if len(args)>1:
    with bpy.data.libraries.load(str(Path(args[1]).resolve()),link=False) as (src,dst):
        assert set(affected)<=set(src.actions)
        dst.actions=affected[:]
        dst.armatures=src.armatures[:]
    for rig in dst.armatures:
        assert set(rig.bones.keys())==set(B.keys())
        assert all(np.allclose(b.matrix_local,B[b.name].matrix_local,atol=1e-6) for b in rig.bones)
        bpy.data.armatures.remove(rig)
    for c in dst.actions:c.use_fake_user=True
    finish()
else:
    a.action=actions[W+'_v84']
    clip=a.action.copy()
    clip.name=W
    clip.use_fake_user=True
    sides=[('Right','R',-1),('Left','L',1)]
    def frame(t):s.frame_set(int(t),subframe=float(t%1))
    def ease(x):
        x=max(0.,min(1.,x))
        return x*x*(3-2*x)
    # Track the actual lowest rubber through heel strike, flat support and toe roll.
    # Integrate residual contact velocities relative to the game's moving floor.
    mesh=o.data
    sole=np.unique([v for f in mesh.polygons if f.material_index==35 for v in f.vertices])
    assert mesh.materials[35].name=='WedgeSole'
    coords=np.empty((len(mesh.vertices),3),'f')
    mesh.vertices.foreach_get('co',coords.ravel())
    pts={c:sole[coords[sole,0]*sg>0] for side,c,sg in sides}
    snapshots=[]
    for j in range(50):
        frame(1+j*.5)
        o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.vertices.foreach_get('co',coords.ravel())
        snapshots.append({c:coords[v].copy() for c,v in pts.items()})
    offsets={}
    for side,c,sg in sides:
        first=6 if c=='R' else 31
        path=[np.array([0.,.004])]
        for j in range(first,first+28):
            v=snapshots[j%50][c]
            w=snapshots[(j+1)%50][c]
            z=v[:,2]+w[:,2]
            delta=np.median((w-v)[z<z.min()+.003,:2],axis=0)
            path.append(path[-1]+[0.,4.8/3.6/48]-delta)
        print('contact correction',c,path[0],path[-1])
        # Continue through lift, release in swing, approach the contact velocity before load.
        for j in range(29,50):
            path.append(path[28]+(path[0]-path[28])*ease((j-28)/19))
        offsets[c]=np.roll(path,first,axis=0)
    hide=o.hide_viewport
    o.hide_viewport=True
    update=bpy.context.view_layer.update
    def shift(n,delta):
        m=P[n].matrix.copy()
        m.translation+=Vector(delta)
        P[n].matrix=m
    def rotate(n,x,y,z):
        p=P[n]
        p.matrix=Matrix.Translation(p.head) @ (Euler((rad(x),rad(y),rad(z))).to_matrix() @ p.matrix.to_3x3()).to_4x4()
    records=[]
    bones=['Hips','CTRL_Ribcage','CTRL_Abdomen','Neck','Head','Backpack']
    for side,c,sg in sides:bones.extend(['IK_Foot.'+c,'IK_Hand.'+c,'IK_Elbow.'+c,side+'Shoulder'])
    for j in range(50):
        frame(1+j*.5)
        t=tau*(j-6)/50
        old={n:P[n].matrix.copy() for n in bones}
        for side,c,sg in sides:
            dx,dy=offsets[c][j]
            # Soften the last three frames of heel descent and the change into swing.
            q=((j-6-(25 if c=='L' else 0))%50)
            dz={44:0,45:.0005,46:.0008,47:.001,48:.001,49:.0011,
                29:.0015,30:.001,31:-.001,32:-.002,33:-.001}.get(q,0)
            dy+={29:-.0015,30:-.005,31:-.009,32:-.011,33:-.008,34:-.004,35:-.001,
                 44:0,45:-.001,46:-.003,47:-.006,48:-.007,49:-.003}.get(q,0)
            shift('IK_Foot.'+c,(dx,dy,dz))
        # Smooth double support and carry the weight through the passing pose.
        hips=P['Hips'].head.copy()
        height=.9691-.0107*cos(2*t-1.02)-.0015*cos(4*t-2.12)-.0024*math.exp(7*(cos(2*t+.08)-1))
        shift('Hips',(-.022*sin(t+.14)+.001*sin(3*t+.2)-hips.x,-.004*cos(2*t-.18)-hips.y,height-hips.z))
        update()
        for side,c,sg in sides:
            thigh=P[side+'UpLeg']
            calf=P[side+'Leg']
            d=thigh.head-P['IK_Foot.'+c].head
            limit=math.sqrt(thigh.length**2+calf.length**2+2*thigh.length*calf.length*cos(rad(11.5))-d.x*d.x-d.y*d.y)
            delta=d.z-limit
            shift('Hips',(0,0,-.5*(delta+math.sqrt(delta*delta+.003**2))))
            update()
        # Some of the impact stays in the lumbar controls. Ease the chest counterturn.
        P['CTRL_Abdomen'].rotation_euler.x+=rad(.23*cos(2*t-.98))
        ribs=P['CTRL_Ribcage'].rotation_euler
        ribs.x+=rad(.85-.65*cos(2*t-2.6))
        ribs.y+=rad(1.55*cos(t-.24))
        ribs.z+=rad(.55*cos(t+.06))
        update()
        rotate('Neck',-.35,.18*sin(t-.65),-.49*cos(t-.50))
        rotate('Backpack',-.28+.17*sin(2*t-1.6),0,-.35*cos(t-.65))
        for side,c,sg in sides:
            u=t+(pi if c=='R' else 0)
            rotate(side+'Shoulder',.3*sin(u-.3),sg*.54*cos(u-.72),sg*.74*cos(u-.14))
        update()
        head=P['Head']
        # Stabilise gaze without cancelling the small delayed nod from each heel strike.
        m=head.matrix.copy()
        r=(Euler((rad(2.5+.57*cos(2*t-2.93)),rad(.57*cos(t-1.95)),rad(-1.58*cos(t-.79)+.17*sin(2*t-.4)))).to_matrix() @ B['Head'].matrix_local.to_3x3())
        head.matrix=Matrix.Translation(m.translation) @ r.to_4x4()
        for side,c,sg in sides:
            u=t+(pi if c=='R' else 0)
            hand='IK_Hand.'+c
            elbow='IK_Elbow.'+c
            start=P[side+'Arm'].head.copy()
            lead=cos(u-.42)
            # Pass the cargo pocket with a softer lateral arc and a lagging forearm.
            x=sg*(.306-.023*lead-.029*lead**2+.005*sin(2*u-.26))-.009*sin(t)
            k=1.016 if c=='L' else .984
            upper=rad(-6.9+k*(17.3*cos(u-.265)+.78*sin(2*u-.65)))
            bend=rad(24.2+7.45*cos(u-.98)+1.5*cos(2*u-1.65))
            l1=B[side+'Arm'].length
            l2=B[side+'ForeArm'].length
            reach=math.sqrt(l1*l1+l2*l2+2*l1*l2*cos(bend)-(x-start.x)**2)
            angle=upper+math.atan2(l2*sin(bend),l1+l2*cos(bend))
            m=old[hand].copy()
            m.translation=(x,start.y-reach*sin(angle),start.z-reach*cos(angle))
            r=Euler((rad(2.1*sin(u-.57)),rad(sg*.55*cos(u)),rad(sg*.44*sin(u)))).to_matrix()
            P[hand].matrix=Matrix.Translation(m.translation) @ (r @ m.to_3x3()).to_4x4()
            m=old[elbow].copy()
            m.translation.x-=sg*.018
            P[elbow].matrix=m
        update()
        records.append({n:P[n].matrix_basis.copy() for n in bones})
    records.append(records[0])
    for f in bank(clip).fcurves:
        n=f.data_path.split('"')[1]
        if n not in bones:continue
        assert len(f.keyframe_points)==51
        for rec,k in zip(records,f.keyframe_points):
            m=rec[n]
            if f.data_path.endswith('location'):v=m.translation
            elif f.data_path.endswith('rotation_euler'):v=m.to_euler()
            else:v=m.to_quaternion()
            k.co.y=v[f.array_index]
        f.update()
    o.hide_viewport=hide

    # Preserve the original middle of each transition and blend the change in
    # the moving walk pose into the last/first few frames on its walk side.
    new=channels(W)
    original=channels(W+'_v84')
    for name in affected[1:]:
        trans=actions[name+'_v84'].copy()
        trans.name=name
        trans.use_fake_user=True
        if name=='Preview_Gaits_v78':continue
        begin=trans['from_action']==W+'_v84'
        trans['from_action' if begin else 'to_action']=W
        duration=trans['duration_frames']
        anchor=trans['from_frame' if begin else 'to_frame']
        for key,f in channels(name).items():
            if key[0].split('"')[1] not in bones:continue
            for pt in f.keyframe_points:
                d=pt.co.x-1-(0 if begin else duration)
                if abs(d)>=9:continue
                t=1+(anchor-1+d)%25
                pt.co.y+=(new[key].evaluate(t)-original[key].evaluate(t))*(1-ease(abs(d)/9))
            f.update()
    markers=sorted((m.frame,m.name) for m in s.timeline_markers)
    preview=channels('Preview_Gaits_v78')
    for (start,name),(stop,_) in zip(markers,markers[1:]):
        if name not in affected:continue
        source=channels(name)
        for key,f in preview.items():
            if key[0].split('"')[1] not in bones:continue
            for i in range((stop-start)*4+1):
                t=1+i/4 if name!=W else 1+((9 if start==35 else 3)+i/4)%25
                f.keyframe_points[(start-1)*4+i].co.y=source[key].evaluate(t)
            f.update()
    finish()

