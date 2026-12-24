"""Source-space contact retargeting and a baked, editable Blender FK rig."""
import json, bpy, math
from math import sin,cos,pi,radians
from mathutils import Vector as V, Matrix as M, Quaternion as Q, Euler
from body import S, X, Y, Z, ease, sample

def spin(p,rx=0,ry=0,rz=0,delta=(0,0,0)):
    pivot=p*S
    return M.Translation(pivot+V(delta)*S)@Euler(tuple(map(radians,(rx,ry,rz)))).to_matrix().to_4x4()@M.Translation(-pivot)

def animate(scene,model,objects,rig,limbs,project,here):
    ad=bpy.data.armatures.new('Echo | four-foot rig')
    arm=bpy.data.objects.new('Echo',ad);model.objects.link(arm)
    bpy.context.view_layer.objects.active=arm
    arm.select_set(True);arm.show_in_front=True;ad.display_type='OCTAHEDRAL'
    bpy.ops.object.mode_set(mode='EDIT')
    for label,(a,b,parent,section,deform) in rig.items():
        bone=ad.edit_bones.new(label)
        bone.head=a*S;bone.tail=b*S;bone.use_deform=deform
        if parent:
            bone.parent=ad.edit_bones[parent]
            bone.inherit_scale='NONE'
            if label.startswith(('Fore','Hind')) and (bone.parent.tail-bone.head).length<1e-6:
                bone.use_connect=True
        (ad.collections.get(section) or ad.collections.new(section)).assign(bone)
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in ad.bones:
        idx=int(rig[b.name][3][:2])
        b.color.palette=['THEME04','THEME09','THEME01','THEME03','THEME06','THEME13','THEME04','THEME03','THEME09'][idx]
    for o in objects:
        o.parent=arm
        mod=o.modifiers.new('Petal binding','ARMATURE');mod.object=arm
    walk=json.loads((project/'app/echo-contact-shadow-assets.json').read_text(encoding='utf8'))
    walk=[walk[f'characters/walk/Echo_570x720/03_E_Right/Echo_E_{i:02d}.png'] for i in range(1,27)]
    run=json.loads((here/'run_E.json').read_text())['samples']
    rest={b.name:b.matrix_local.copy() for b in ad.bones}
    sole={tag:[v.co/S-joints[-1] for v in bpy.data.objects['08 | '+tag].data.vertices if v.co.z/S<63] for tag,(joints,bones) in limbs.items()}
    def at(values,f):
        i=int(f);t=f-i
        a,b,c,d=[values[j%len(values)] for j in range(i-1,i+3)]
        def slope(left,right):
            return 2*left*right/(left+right) if left*right>0 else 0.
        return b+(c-b)*ease(t)+t*(1-t)*((1-t)*slope(b-a,c-b)-t*slope(c-b,d-c))
    def posture(clip,f,N):
        phase=2*pi*f/N;idle=clip=='Idle';racing=clip=='Run'
        if idle:
            dx=1.3*sin(phase);dy=1.5*cos(phase)
            up=3.6*sin(phase)+.45*sin(2*phase)
            tilt=-.75*sin(phase-.35);yaw=1.65*sin(phase);roll=.7*cos(phase)
            pulse=phase;amt=.75
        elif racing:
            dy=at([-6,-8,-7,-4,0,3,4,5,6,5,2,0,-3,-5],f)*.78
            sample_run=[at(col,f) for col in zip(*run)]
            dx=2*sin(phase)
            up=-sample_run[0]*.92
            tilt=sample_run[1];yaw=1.4*sin(phase-.5);roll=.94*cos(phase)
            pulse=2*phase+1.14;amt=1.9
        else:
            dx=-5.8*cos(phase-1.44);dy=1.1*sin(phase*2)
            up=3.8*sin(phase*2-.47)+1.15*cos(4*phase)
            tilt=1.65+1.2*sin(phase*2-1);yaw=2.25*sin(phase+.63);roll=-1.48*cos(phase-1.4)
            pulse=2*phase;amt=1.
        skin={'Root':M.Identity(4)}
        skin['Mantle']=spin(V((0,0,244)),tilt,roll,yaw,(dx,dy,up))
        # Tiny opposing mask tilt isolates the eye line from the foot impacts.
        skin['Crown']=skin['Mantle']@spin(rig['Crown'][0],-tilt*.23+.7*sin(pulse-.9),-roll*.31,-yaw*.33)
        skin['Mask']=skin['Crown']@spin(rig['Mask'][0],.52*sin(pulse-1.6),0,.45*sin(phase+.27))
        for label,(p,q,parent,group,_) in rig.items():
            if label in skin or label.startswith(('Fore','Hind','Paw.')):continue
            side=1 if '.L' in label else -1
            a=b=c=0
            if label.startswith('Ruff'):
                i,j=map(int,label.split('.')[1:])
                az=i*pi/4
                wave=amt*sin(pulse-.56*j+cos(az)*.34)+.32*sin(phase+az)
                flare=wave*(1.35 if j==1 else 2.36)
                a=-cos(az)*flare+(2.65 if racing else .25)+.3*amt*sin(phase+j)
                b=-sin(az)*flare;c=-yaw*.23
            elif label.startswith('Eye'):
                c=.7*sin(phase)
            else:
                j=int(label[-1])
                wave=amt*sin(pulse-.61*j+.27*side)
                if label.startswith('Fan'):
                    a=-.67*wave;b=side*(.92*wave+.55*sin(phase));c=side*(.7*wave+(1.5 if racing else 0))
                if label.startswith('Feeler'):
                    a=wave*2.2+(3 if racing else 0);b=side*wave*1.6;c=1.4*sin(phase-j)
                if label.startswith('Diadem'):
                    a=-1.34*wave-(1.35 if racing else 0);b=side*.68*wave
                if label.startswith('Spiral'):
                    a=1.95*wave;b=side*wave;c=side*1.56*sin(pulse-j)
            skin[label]=skin[parent]@spin(p,a,b,c)
        for tag,(joints,names) in limbs.items():
            front=tag.startswith('Fore');s=1 if tag.endswith('.L') else -1
            near=int(s<0);m=1 if front else -1
            base=skin['Mantle']@(joints[0]*S)/S
            pole=joints[-1].copy()
            if idle:
                lift=0;angle=0
            elif not racing:
                index=(1 if front else 0)+2*near
                x,ground,lift,support=walk[int(f)][index]
                # Far and near feet are drawn with slightly different perspective.
                pole.y=-x+(274 if front else 278)
                lift=lift*.88
                angle=ease(lift/26)*min(19,max(-9,5+.51*(pole.y-joints[-1].y)))
                pole.x+=s*3*ease(lift/32)
            else:
                index=(2 if front else 0)+near
                x,lift=sample_run[2+2*index:4+2*index]
                pole.y=-(x-(274 if front else [256,240][near]))*.924
                lift=lift*.97
                # Only roll the paw in flight. Open at extension, flex on recovery.
                alpha=ease(lift/23)
                angle=alpha*max(-25,min(83,(-10 if front else 16)+(pole.y-joints[-1].y)*.58))
                # In the first flight the forefeet tuck in while the hind pair pass outside.
                cross=ease((f-3.5-.75*near)/1.9)*ease((7.45+.75*near-f)/1.6)
                pole.x+=s*((2 if front else 8)*alpha+(-13 if front else 12)*cross*ease(lift/11))
            rot=Q(X,radians(angle))
            low=min((rot@p).z for p in sole[tag])
            pole.z=lift-low
            ankle=pole+rot@(joints[-2]-joints[-1])
            toe=names[-1]
            skin[toe]=M.Translation(ankle*S)@rot.to_matrix().to_4x4()@M.Translation(-joints[-2]*S)
            # A four-section flexure follows the stem's S-curve. Length is distributed
            # instead of stretching only the segment that touches the pad.
            def curve(t):
                rest=joints[round(t*4)]-joints[0].lerp(joints[4],t)
                width=.31+.69*ease(((ankle-base).length-50)/78)-.68*ease(((ankle-base).length-148)/72)
                bend=ease(lift/60)*(.55 if racing else .75)
                sway=V((s*6*bend,-m*(16*bend+(.9 if idle else 2.5)*sin(pulse-.5*t)),0))
                raw=base.lerp(ankle,t)+rest*width+sway*sin(t*pi)
                alpha=ease(lift/39)
                if alpha<.001:return raw
                vector=ankle-base
                # Smooth end tangents when the stem is compressed in the flight phase.
                v0=V((s*13,-m*43,0))+vector*.95
                v1=rot@V((0,0,-1))*min(vector.length*1.05,145)
                cubic=base.lerp(ankle,t*t*(3-2*t))+t*(1-t)*((1-t)*v0-t*v1)
                return raw.lerp(cubic,.90*alpha)
            for i,b in enumerate(names[:4]):
                p=curve(i/4);q=curve((i+1)/4)
                vec=joints[i+1]-joints[i]
                diff=vec.rotation_difference(q-p).to_matrix().to_4x4()
                axes=rest[b].to_3x3().to_4x4()
                stretch=M.Diagonal((1,(q-p).length/vec.length,1,1))
                skin[b]=M.Translation(p*S)@diff@axes@stretch@axes.inverted()@M.Translation(-joints[i]*S)
        return {b:skin[b]@rest[b] for b in rig}
    arm.animation_data_create()
    for clip,N,travel in [('Idle',78,0),('Walk',26,3.2389),('Run',14,24*.924)]:
        action=bpy.data.actions.new(clip)
        arm.animation_data.action=action;action.use_fake_user=True
        action['cycle_samples']=N;action['ground_speed_mps']=travel*26*S
        action['in_place']=True;action['heading']='-Y'
        action.use_frame_range=True
        action.frame_start=1;action.frame_end=N+1;action.use_cyclic=True
        prev={}
        steps=3 if clip=='Run' else 1
        for k in range(N*steps+1):
            t=k/steps
            pose=posture(clip,t%N,N)
            for b,Mx in pose.items():
                if k%steps and not b.startswith(('Hind','Fore','Paw.','Mantle')):continue
                pb=arm.pose.bones[b]
                parent=rig[b][2]
                args={} if parent is None else dict(parent_matrix=pose[parent],parent_matrix_local=rest[parent])
                mat=pb.bone.convert_local_to_pose(Mx,rest[b],invert=True,**args)
                loc,rot,scale=mat.decompose()
                if b in prev and prev[b].dot(rot)<0:rot.negate()
                prev[b]=rot.copy()
                pb.rotation_mode='QUATERNION'
                pb.location=loc;pb.rotation_quaternion=rot;pb.scale=scale
                pb.keyframe_insert('rotation_quaternion',frame=1+t,group=b)
                if b=='Mantle' or b.startswith('Paw.'):pb.keyframe_insert('location',frame=1+t,group=b)
                if b.startswith(('Hind','Fore')):pb.keyframe_insert('scale',frame=1+t,group=b)
        curves=action.layers[0].strips[0].channelbag(action.slots[0]).fcurves
        for fc in curves:
            for key in fc.keyframe_points:
                key.interpolation='BEZIER'
                key.handle_left_type='AUTO_CLAMPED';key.handle_right_type='AUTO_CLAMPED'
            fc.modifiers.new('CYCLES')
            fc.update()
        print(clip,N,'samples, channels',len(curves),flush=True)
    arm.animation_data.action=bpy.data.actions['Idle']
    arm.animation_data.action_slot=arm.animation_data.action.slots[0]
    scene.frame_start=1;scene.frame_end=78;scene.frame_set(1)
    bpy.context.view_layer.update()
    return arm
