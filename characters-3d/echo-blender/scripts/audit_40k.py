"""Blender -b Echo-v02-40k.blend -P scripts/audit_40k.py. Reads, never saves."""
import bpy,bmesh,numpy as np,hashlib,json
from pathlib import Path
from mathutils.bvhtree import BVHTree
here=Path(__file__).resolve().parent
out=here.parents[2]/'output/echo-v02-40k'
source=here.parent/'Echo-v02-use.blend'
index=dict(np.load(out/'source-indices.npz'))
names=sorted(index)
feet=[n for n in names if n.startswith('08')]
lengths={'Idle':78,'Walk':26,'Run':14,'idle_loop':78,'start_use':13,'use_loop':28,'End_use':11,'Preview_Use':158}
def signature(a):
    h=hashlib.sha256()
    h.update(repr((a.name,a.use_cyclic,a.frame_range[:],sorted(a.items()))).encode())
    for fc in a.layers[0].strips[0].channelbag(a.slots[0]).fcurves:
        h.update(repr((fc.data_path,fc.array_index,[m.type for m in fc.modifiers])).encode())
        for p in fc.keyframe_points:
            h.update(repr((tuple(p.co),tuple(p.handle_left),tuple(p.handle_right),p.interpolation)).encode())
    return h.hexdigest()
def census():
    global rig,sc,obs
    rig=bpy.data.objects['Echo']
    sc=bpy.context.scene
    obs={o.name:o for o in rig.children if o.type=='MESH'}
    assert sorted(obs)==names and sc.render.fps==26 and sc.render.fps_base==1
    assert all(ob.modifiers[0].type=='ARMATURE' and ob.modifiers[0].object==rig and len(ob.modifiers)==1 for ob in obs.values())
    bone=[(b.name,b.parent.name if b.parent else None,b.use_deform,list(map(tuple,b.matrix_local))) for b in rig.data.bones]
    mats={n:[m.name for m in ob.data.materials] for n,ob in obs.items()}
    actions={a.name:signature(a) for a in bpy.data.actions}
    images={im.name:hashlib.sha256(im.packed_file.data).hexdigest() for im in bpy.data.images if im.packed_file}
    assert len(images)==6 and len(bone)==60 and actions.keys()==lengths.keys()
    return bone,actions,mats,images
def attr(mesh):
    data=mesh.data
    groups=[g.name for g in mesh.vertex_groups]
    weights=np.zeros((len(data.vertices),len(groups)),np.float32)
    for v in data.vertices:
        for g in v.groups:weights[v.index,g.group]=g.weight
    assert np.abs(weights.sum(axis=1)-1).max()<1e-5
    cam=np.empty((len(data.loops),2),np.float32)
    data.uv_layers['PetalUV'].data.foreach_get('uv',cam.ravel())
    ids=np.empty(len(data.loops),np.int32)
    data.loops.foreach_get('vertex_index',ids)
    uv=np.empty((len(data.vertices),2),np.float32);uv[ids]=cam
    assert np.isfinite(uv).all() and np.array_equal(uv[ids],cam)
    return groups,np.column_stack((xyz(data),weights,uv))
def xyz(m):
    x=np.empty((len(m.vertices),3),np.float32)
    m.vertices.foreach_get('co',x.ravel())
    return x
def evaluate(clip,f):
    a=bpy.data.actions[clip]
    if rig.animation_data.action!=a:
        rig.animation_data.action=a
        rig.animation_data.action_slot=a.slots[0]
    sc.frame_set(int(f),subframe=f-int(f))
    return bpy.context.evaluated_depsgraph_get()
def shape(dg,high=False):
    arr=[xyz(obs[n].evaluated_get(dg).data) for n in names]
    if high:arr=[pts[index[n]] for n,pts in zip(names,arr)]
    return np.concatenate(arr)
def feet_min(dg):
    return np.array([xyz(obs[n].evaluated_get(dg).data)[:,2].min() for n in feet])
def steps(clip):
    return 8 if clip=='Run' else 4
def amax(a):return float(np.max(np.abs(a)))
def check_mesh():
    stats={}
    for n in names:
        m=obs[n].data
        bm=bmesh.new();bm.from_mesh(m)
        stats[n]=[len(m.vertices),len(m.loop_triangles)]
        assert m.has_custom_normals
        assert all(e.is_manifold and e.is_contiguous for e in bm.edges),n
        assert min(f.calc_area() for f in bm.faces)>1.e-14,n
        assert bm.calc_volume(signed=True)>0,n
        bm.free()
    return stats

lowpath=Path(bpy.data.filepath)
report={'file':lowpath.name}
orig=census()
assert rig.animation_data.action.name=='Preview_Use' and (sc.frame_start,sc.frame_end)==(1,158)
stats=report['parts']=check_mesh()
report['verts']=sum(v[0] for v in stats.values())
report['triangles']=sum(v[1] for v in stats.values())
assert report['triangles']==40000
attrs={n:attr(obs[n]) for n in names}
print(report,flush=True)
bpy.ops.wm.open_mainfile(filepath=str(source))
assert orig==census()
report.update(bones=len(orig[0]),actions=orig[1],materials=orig[2],textures=orig[3])
for n in names:
    groups,values=attr(obs[n])
    assert groups==attrs[n][0] and np.array_equal(values[index[n]],attrs[n][1]),n
report['restWeightsUVExact']=True
poses={};floor={}
for clip,count in lengths.items():
    sub=steps(clip)
    for s in range(count*sub+1):
        dg=evaluate(clip,1+s/sub)
        if s%sub==0:poses[clip,s//sub]=shape(dg,True)
        floor[clip,s]=feet_min(dg)
    print('reference',clip,flush=True)
small=lowpath
bpy.ops.wm.open_mainfile(filepath=str(small))
assert orig==census()
faces=[[set(p.vertices) for p in obs[n].data.polygons] for n in feet]
for clip,count in lengths.items():
    act=bpy.data.actions[clip]
    assert act['cycle_samples']==count and act.frame_range[1]==count+1
    sub=steps(clip)
    error=contact=miss=0.
    bad=[];lowest=10
    for s in range(count*sub+1):
        t=1+s/sub;dg=evaluate(clip,t)
        if s%sub==0:
            xyz_now=shape(dg)
            assert np.isfinite(xyz_now).all()
            error=max(error,amax(xyz_now-poses[clip,s//sub]))
        ref=floor[clip,s]
        z=feet_min(dg)
        lowest=min(lowest,float(z.min()))
        contact=max(contact,amax((ref-z)[np.abs(ref)<.00001]) if (np.abs(ref)<.00001).any() else 0)
        miss=max(miss,amax(ref-z))
        trees=[BVHTree.FromObject(obs[n],dg) for n in feet]
        for j,tr in enumerate(trees):
            for k in range(j):
                if tr.overlap(trees[k]):bad.append(('legs',t,k,j))
            if any(a<b and faces[j][a].isdisjoint(faces[j][b]) for a,b in tr.overlap(tr)):
                bad.append(('self',t,j))
        if clip not in ('Idle','idle_loop'):
            filaments=BVHTree.FromObject(obs['06 | Feelers'],dg)
            for j in range(2):
                if filaments.overlap(trees[j]):bad.append(('feeler',t,j))
    report[clip]=dict(frames=count,samplesPerFrame=sub,worstVertexMm=round(1000*error,6),
        worstGroundContactErrorMm=round(contact*1000,6),lowestMm=round(lowest*1000,6),
        worstAirOrGroundHeightDeltaMm=round(miss*1000,6),collisions=bad)
    print(clip,report[clip],flush=True)
edges=[(a,a) for a in lengths if bpy.data.actions[a].use_cyclic]+[('idle_loop','start_use'),('start_use','use_loop'),('use_loop','End_use'),('End_use','idle_loop')]
report['seamsMm']={a+' > '+b:amax(shape(evaluate(a,lengths[a]+1))-shape(evaluate(b,1)))*1000 for a,b in edges}
print(report['seamsMm'],flush=True)
(out/'validation.json').write_text(json.dumps(report,indent=2),encoding='utf8')
assert max(report['seamsMm'].values())<.01
for clip in lengths:
    c=report[clip]
    assert not c['collisions'] and c['worstGroundContactErrorMm']<.01 and c['worstAirOrGroundHeightDeltaMm']<.01 and c['lowestMm']>-.01 and c['worstVertexMm']<.01,clip
print('PASS',flush=True)
