"""Inspect the four new actions in a reopened scene and compare to the actual v01 file."""
import bpy, json, hashlib, sys
from mathutils.bvhtree import BVHTree
from pathlib import Path
import numpy as np

project=Path(__file__).resolve().parents[3]
out=project/'output/echo-v02'
out.mkdir(exist_ok=True,parents=True)
scene=bpy.context.scene
arm=bpy.data.objects['Echo']
assert arm.animation_data.action.name=='Preview_Use'
assert (scene.frame_start,scene.frame_end,scene.render.fps)==(1,158,26)
objects=sorted([o for o in arm.children if o.type=='MESH'],key=lambda o:o.name)
feet=[o for o in objects if o.name.startswith('08 |')]
modes={'idle_loop':78,'start_use':13,'use_loop':28,'End_use':11}
def bind(name):
    a=bpy.data.actions[name]
    arm.animation_data.action=a
    arm.animation_data.action_slot=a.slots[0]
def pose(time):
    scene.frame_set(int(time),subframe=time-int(time))
def coords(o):
    me=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    arr=np.empty(len(me.vertices)*3,dtype=np.float32)
    me.vertices.foreach_get('co',arr)
    return arr.reshape(-1,3)
def snapshot(name,time):
    bind(name);pose(time)
    return np.concatenate([coords(o) for o in objects])
def fc_hash(action):
    bag=action.layers[0].strips[0].channelbag(action.slots[0])
    h=hashlib.sha256()
    for f in bag.fcurves:
        h.update(repr((f.data_path,f.array_index,[m.type for m in f.modifiers])).encode())
        for p in f.keyframe_points:
            h.update(repr((tuple(p.co),tuple(p.handle_left),tuple(p.handle_right),p.interpolation)).encode())
    return h.hexdigest()
originals={n:fc_hash(bpy.data.actions[n]) for n in ('Idle','Walk','Run')}
joins={}
for a,b in [('Idle','idle_loop'),('idle_loop','idle_loop'),('idle_loop','start_use'),('start_use','use_loop'),('use_loop','use_loop'),('use_loop','End_use'),('End_use','idle_loop'),('End_use','Idle')]:
    delta=snapshot(a,modes.get(a,78)+1)-snapshot(b,1)
    joins[a+' > '+b]=round(float(np.abs(delta).max())*1000,6)
report={'blend':Path(bpy.data.filepath).name,'joints':len(arm.data.bones),'triangles':sum(len(o.data.loop_triangles) for o in objects),'textures':len([i for i in bpy.data.images if i.packed_file]),'joins_mm':joins,'fps':scene.render.fps}
previewOrder=[('idle_loop',40,39),('start_use',1,13),('use_loop',1,28),('use_loop',1,28),('End_use',1,11),('idle_loop',1,39)]
timeline=[(n,i) for n,start,count in previewOrder for i in range(start,start+count)]
def matrices(name,frames):
    bind(name)
    result={}
    for i in frames:
        pose(i)
        result[i]=np.array([list(map(tuple,b.matrix)) for b in arm.pose.bones])
    return result
matricesByName={n:matrices(n,range(1,c+1)) for n,c in modes.items()}
timeline.append(timeline[0])
joined=matrices('Preview_Use',range(1,160))
report['previewError']=max(float(np.abs(joined[i+1]-matricesByName[n][j]).max()) for i,(n,j) in enumerate(timeline))
print(report,flush=True)
assert report['previewError']<1e-5
bind('Idle');pose(1)
anchors=[coords(o).copy() for o in feet]
polys=[list(map(lambda p:tuple(p.vertices),ob.data.polygons)) for ob in feet]
adjacent=[list(map(set,ps)) for ps in polys]
detail='--deep' in sys.argv
for name,N in modes.items():
    bind(name);act=bpy.data.actions[name]
    assert act.use_cyclic==name.endswith('_loop')
    assert int(act.frame_range[1])==N+1
    worst=0.;ground=0.;slip=0.;selfhits=[];collisions=[];scales=[];whiskers=[];zlist=[]
    samples=4 if detail else 1
    for j in range(N*samples):
        t=1+j/samples
        pose(t)
        dg=bpy.context.evaluated_depsgraph_get()
        footxyz=[coords(o) for o in feet]
        lows=[float(a[:,2].min())*1000 for a in footxyz]
        if not j%samples:zlist.append([round(x,2) for x in lows])
        worst=min(worst,*lows)
        for i,pts in enumerate(footxyz):
            if i>=2 or name=='idle_loop':
                ground=max(ground,abs(lows[i]))
                sole=anchors[i][:,2]<.06
                slip=max(slip,float(np.max(np.abs(pts[sole]-anchors[i][sole])))*1000)
        scales.extend(b.scale.y for b in arm.pose.bones if b.name.startswith(('Fore.','Hind.')))
        trees=[BVHTree.FromObject(o,dg) for o in feet]
        for i,tree in enumerate(trees):
            for k in range(i):
                if tree.overlap(trees[k]):collisions.append([t,i,k])
            pairs=[(a//36,b//36) for a,b in tree.overlap(tree) if a<b and not adjacent[i][a].intersection(adjacent[i][b])]
            if pairs:selfhits.append((t,i,len(pairs),min(pairs),max(pairs)))
        if name!='idle_loop':
            sensory=BVHTree.FromObject(bpy.data.objects['06 | Feelers'],dg)
            for i in range(2):
                pairs=sensory.overlap(trees[i])
                if pairs:whiskers.append([t,i,len(pairs)])
    result=dict(intervals=N,sampling=samples,minFootZmm=round(worst,5),contactDeviationMm=round(ground,5),driftMm=round(slip,5),
          selfCrossing=selfhits,interLeg=collisions,feelerContact=whiskers,minScale=round(min(scales),4),maxScale=round(max(scales),4))
    print(name,result,flush=True)
    result['footHeightsMm']=zlist
    report[name]=result

bpy.ops.wm.open_mainfile(filepath=str(project/'characters-3d/echo-blender/Echo-v01.blend'))
report['preserved']={k:fc_hash(bpy.data.actions[k])==v for k,v in originals.items()}
print('Preserved',report['preserved'],flush=True)
(out/'validation.json').write_text(json.dumps(report,indent=2),encoding='utf8')
assert all(report['preserved'].values()) and max(joins.values())<.01
assert report['joints']==60 and report['triangles']==359808 and report['textures']==6
for n in modes:
    r=report[n]
    assert r['driftMm']<.01 and r['minFootZmm']>-.01
    assert not(r['interLeg'] or r['selfCrossing'] or r['feelerContact'])
