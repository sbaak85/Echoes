"""Read-only audit using evaluated vertices after opening the saved .blend."""
import bpy, json, bmesh
from pathlib import Path
from mathutils.bvhtree import BVHTree
from mathutils import Vector
import numpy as np
root=Path(__file__).resolve().parents[3]
out=root/'output/echo-v01'
scene=bpy.context.scene
arm=bpy.data.objects['Echo']
meshes=[o for o in scene.objects if o.parent==arm and o.type=='MESH']
triangles=sum(len(o.data.loop_triangles) for o in meshes)
verts=sum(len(o.data.vertices) for o in meshes)
invalid=badweights=boundary=0
for ob in meshes:
    bm=bmesh.new();bm.from_mesh(ob.data)
    boundary+=sum(not e.is_manifold or not e.is_contiguous for e in bm.edges)
    invalid+=sum(p.calc_area()<1e-14 for p in bm.faces)
    badweights+=sum(abs(sum(g.weight for g in v.groups)-1)>1e-4 for v in ob.data.vertices)
    bm.free()
    assert ob.modifiers[0].object==arm
    assert all(g.name in arm.data.bones for g in ob.vertex_groups)
data=dict(name=Path(bpy.data.filepath).name,bones=len(arm.data.bones),vertices=verts,triangles=triangles,
          objects=len(meshes),nonManifold=boundary,degenerate=invalid,badWeights=badweights,
          maps=[i.name for i in bpy.data.images if i.packed_file],fps=scene.render.fps)
print(data,flush=True)
feet=[bpy.data.objects['08 | '+t] for t in ('Hind.L','Hind.R','Fore.L','Fore.R')]
walk=json.loads((root/'app/echo-contact-shadow-assets.json').read_text(encoding='utf8'))
run=json.loads(Path(__file__).with_name('run_E.json').read_text())['samples']
def xyz(o):
    ob=o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    a=np.empty(3*len(ob.data.vertices),'f')
    ob.data.vertices.foreach_get('co',a)
    return a.reshape((-1,3))
def overlaps(o):
    ob=o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    polys=[tuple(p.vertices) for p in ob.data.polygons]
    tree=BVHTree.FromPolygons([v.co for v in ob.data.vertices],polys)
    hits=[(i//36,j//36) for i,j in tree.overlap(tree) if i<j and not set(polys[i]).intersection(polys[j])]
    if hits and o.name.endswith('.L'):print(o.name,scene.frame_current, min(hits),max(hits))
    return len(hits)
for name,N in [('Idle',78),('Walk',26),('Run',14)]:
    act=bpy.data.actions[name]
    arm.animation_data.action=act
    arm.animation_data.action_slot=act.slots[0]
    scene.frame_set(1)
    start=[xyz(o) for o in meshes]
    scene.frame_set(N+1)
    delta=max(float(np.max(abs(xyz(o)-x))) for o,x in zip(meshes,start))
    lowest=[]; planted=[];bad=[];floor=[];motion=[];floats=[];pairs=[]
    sub=8 if name=='Run' else 4
    for j in range(N*sub):
        i=j//sub;stage=j%sub
        scene.frame_set(i+1,subframe=stage/sub)
        z=[float(xyz(o)[:,2].min())*1000 for o in feet]
        lowest.append(min(z))
        if name!='Idle':
            dg=bpy.context.evaluated_depsgraph_get()
            trees=[BVHTree.FromObject(o,dg) for o in feet]
            for p,q in ((0,1),(0,2),(0,3),(1,2),(1,3),(2,3)):
                hits=trees[p].overlap(trees[q])
                if hits:pairs.append((i+1+stage/sub,p,q,len(hits)))
        if stage and name!='Idle':
            for k in range(4):
                num=overlaps(feet[k])
                if num:motion.append((i+1+stage/sub,k,num))
        if stage==0:
            if name=='Idle':lift=[0]*4
            if name=='Walk':
                pose=walk[f'characters/walk/Echo_570x720/03_E_Right/Echo_E_{i+1:02d}.png']
                lift=[pose[n][2] for n in [0,2,1,3]]
            if name=='Run':
                lift=run[i][3::2]
            if min(lift)>0:floats.append(i+1)
            for k,h in enumerate(lift):
                if not h:planted.append(abs(z[k]))
                if h>2 and z[k]<=0:bad.append((i+1,k))
                if name!='Idle' or i%26==0:
                    num=overlaps(feet[k])
                    if num:motion.append((i+1,k,num))
            floor.append([round(x,2) for x in z])
    result=dict(frames=N,samplesPerFrame=sub,loopMaxM=delta,minZmm=round(min(lowest),5),
        maxContactMm=round(max(planted),4),missedLifts=bad,airFrames=floats,
        selfCrossing=motion,interLeg=pairs,groundSpeed=act['ground_speed_mps'],feetMm=floor)
    data[name]=result
    print(name, {k:v for k,v in result.items() if k!='feetMm'},flush=True)
    if name=='Run':print(floor,flush=True)
(out/'validation.json').write_text(json.dumps(data,indent=2),encoding='utf8')
assert not (badweights or boundary or invalid)
assert 300000<=triangles<=400000 and len(data['maps'])==6
for n in ('Idle','Walk','Run'):
    c=data[n]
    assert c['loopMaxM']<1e-5 and c['minZmm']>-.01 and c['maxContactMm']<.01
    assert not (c['selfCrossing'] or c['interLeg'] or c['missedLifts'])

