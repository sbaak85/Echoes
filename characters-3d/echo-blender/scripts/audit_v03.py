"""Blender -b --factory-startup -P scripts/audit_v03.py -- [report.json]. Reads, never saves.
Compares v03 with v02 (master and 40k), then checks every frame of every action."""
import bpy,bmesh,sys,json,hashlib,numpy as np
from pathlib import Path
from mathutils.bvhtree import BVHTree
from mathutils import Vector
here=Path(__file__).resolve().parent;root=here.parent
index=dict(np.load(here.parents[2]/'output/echo-v02-40k/source-indices.npz'))
LEGS=['08 | Fore.L','08 | Fore.R'];NEW='07 | Shoulder'
def meshes():return {o.name:o for o in bpy.data.objects['Echo'].children if o.type=='MESH'}
def co(m):x=np.empty((len(m.vertices),3),np.float32);m.vertices.foreach_get('co',x.ravel());return x
def digest(o):
    m=o.data;uv=np.empty(len(m.loops)*2,np.float32);m.uv_layers.active.data.foreach_get('uv',uv)
    w=repr([[(g.group,g.weight) for g in v.groups] for v in m.vertices])+repr([g.name for g in o.vertex_groups])
    f=repr([tuple(p.vertices) for p in m.polygons])
    return hashlib.sha256((w+f).encode()+uv.tobytes()).hexdigest()
def actions():
    out={}
    for a in bpy.data.actions:
        out[a.name]=hashlib.sha256(repr([(f.data_path,f.array_index,[(tuple(p.co),tuple(p.handle_left),tuple(p.handle_right),p.interpolation) for p in f.keyframe_points]) for f in a.layers[0].strips[0].channelbag(a.slots[0]).fcurves]).encode()).hexdigest()
    return out
def rig():return [(b.name,b.parent and b.parent.name,[tuple(r) for r in b.matrix_local]) for b in bpy.data.objects['Echo'].data.bones]
def snapshot():return {n:(co(o.data),digest(o)) for n,o in meshes().items()},actions(),rig()
def pose(clip,f):
    ad=bpy.data.objects['Echo'].animation_data;a=bpy.data.actions[clip]
    if ad.action!=a:ad.action=a;ad.action_slot=a.slots[0]
    bpy.context.scene.frame_set(f);return bpy.context.evaluated_depsgraph_get()
def within(tree,p):
    # Odd number of crossings means inside; three rays vote, because one ray may graze an edge.
    votes=0
    for d in ((.137,.231,.963),(-.713,.402,-.574),(.581,-.79,.196)):
        d=Vector(d).normalized();q=p.copy();n=0
        while n<40:
            hit=tree.ray_cast(q,d)[0]
            if hit is None:break
            n+=1;q=hit+d*1e-5
        votes+=n%2
    return votes>=2
def inside(trees,p):
    # Signed depth under the surface of any of these closed shells.
    best=-1e9
    for t in trees:
        d=t.find_nearest(p)[3];best=max(best,d if within(t,p) else -d)
    return best
def shells(o,dg):
    # One tree per material: the mantle core and the head core are separate closed globes.
    m=o.evaluated_get(dg).data;v=[x.co.copy() for x in m.vertices];f={}
    for p in m.polygons:f.setdefault(p.material_index,[]).append(tuple(p.vertices))
    return [BVHTree.FromPolygons(v,x) for x in f.values()]
report={};master={}
for old,new in (('Echo-v02-use','Echo-v03'),('Echo-v02-40k','Echo-v03-40k')):
    bpy.ops.wm.open_mainfile(filepath=str(root/(old+'.blend')));A,actA,rigA=snapshot()
    bpy.ops.wm.open_mainfile(filepath=str(root/(new+'.blend')));B,actB,rigB=snapshot()
    assert actA==actB and rigA==rigB and set(B)==set(A)|{NEW}
    for n in A:
        assert A[n][1]==B[n][1],n
        if n in LEGS:
            d=np.abs(A[n][0]-B[n][0]).max(axis=1);assert (d[A[n][0][:,2]<.44]==0).all(),n
        else:assert np.array_equal(A[n][0],B[n][0]),n
    tris=0
    for n,o in meshes().items():
        o.data.calc_loop_triangles();tris+=len(o.data.loop_triangles)
        if n in LEGS+[NEW]:
            bm=bmesh.new();bm.from_mesh(o.data)
            assert all(e.is_manifold and e.is_contiguous for e in bm.edges),n
            assert bm.calc_volume(signed=True)>0 and min(f.calc_area() for f in bm.faces)>1e-14,n;bm.free()
        assert all(abs(sum(g.weight for g in v.groups)-1)<1e-5 for v in o.data.vertices),n
    rep=report[new]=dict(triangles=tris,meshes=len(B),actions={});low='40k' in new
    for clip in actB:
        cnt=bpy.data.actions[clip]['cycle_samples'];bad=[];cap=1e9;deep=0;diff=0
        for f in range(1,cnt+2):
            dg=pose(clip,f);ob=meshes()
            T={n:BVHTree.FromObject(ob[n],dg) for n in LEGS+['08 | Hind.L','08 | Hind.R','06 | Feelers',NEW]};core=shells(ob['01 | Heart'],dg)
            legs=[n for n in T if n.startswith('08')]
            bad+=[(f,a,b) for i,a in enumerate(legs) for b in legs[:i] if T[a].overlap(T[b])]
            if clip not in('Idle','idle_loop'):bad+=[(f,'feelers',n) for n in LEGS if T['06 | Feelers'].overlap(T[n])]
            for n in LEGS:
                o=ob[n].evaluated_get(dg);v=o.data.vertices
                # Open end: the ring with the highest rest position, i.e. the first ring plus its centre.
                uv={};lay=ob[n].data.uv_layers.active.data
                if (n,'top') not in master or master[n,'top'][0]!=new:
                    top=[l.vertex_index for i,l in enumerate(ob[n].data.loops) if lay[i].uv.y<1e-6];master[n,'top']=(new,sorted(set(top)))
                cap=min(cap,min(inside(core,v[i].co) for i in master[n,'top'][1]))
                if T[NEW].overlap(T[n]):deep=max(deep,max(inside([T[NEW]],p.co) for p in v))
            for n in LEGS+[NEW]:
                x=co(ob[n].evaluated_get(dg).data)
                if not low:master[n,clip,f]=x
                elif n in LEGS:diff=max(diff,float(np.abs(x-master[n,clip,f][index[n]]).max()))
                else:diff=max(diff,max(float(np.abs(master[n,clip,f]-p).max(axis=1).min()) for p in x[::7]))
        rep['actions'][clip]=dict(frames=cnt,collisions=bad[:6],collisionCount=len(bad),endInsideCoreMm=round(cap*1000,1),legIntoPlumeMm=round(deep*1000,1),vsMasterMm=round(diff*1000,5))
        print(new,clip,rep['actions'][clip],flush=True)
    print(new,'triangles',tris,flush=True)
if '--' in sys.argv:Path(sys.argv[sys.argv.index('--')+1]).write_text(json.dumps(report,indent=1,ensure_ascii=False),encoding='utf8')
for r in report.values():
    for c in r['actions'].values():assert c['collisionCount']==0 and c['endInsideCoreMm']>0 and c['vsMasterMm']<.01,c
print('PASS')
