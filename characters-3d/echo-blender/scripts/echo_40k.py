"""Blender 5.3 -b Echo-v02-use.blend -P scripts/echo_40k.py -- <new .blend>.
Simplify each original loft in parameter space. No change to the rig, rest
positions, materials or animation. Source indices are written to output for QA.
"""
import bpy, sys
import numpy as np
from pathlib import Path
from collections import defaultdict

here=Path(__file__).resolve().parent
out=here.parents[2]/'output/echo-v02-40k'
out.mkdir(parents=True,exist_ok=True)
target=Path(sys.argv[sys.argv.index('--')+1]).resolve()
assert target.suffix=='.blend' and target!=Path(bpy.data.filepath).resolve()
assert not target.exists() or target==out/'draft.blend'
arm=bpy.data.objects['Echo']
scene=bpy.context.scene
objects=sorted([o for o in arm.children if o.type=='MESH'],key=lambda o:o.name)
assert len(objects)==17 and sum(len(o.data.loop_triangles) for o in objects)==359808

def budget(name,i):
    # (number of rings, samples around each ring)
    if name.startswith('01'):return 10,16
    if name.startswith('02'):return (16,24) if i==0 else (13,10)
    if name.startswith('03'):return [(9,16),(6,24),(15,24)][i]
    if name.startswith('04'):return 44,24
    if name.startswith('05'):
        if i>=20:return [(21,12),(20,10),(20,10)][i-20]
        if i%10==0:return 26,12
        return (21,10) if i%10 in [2,3] else (17,10)
    if name.startswith('06'):return (20 if i>=6 else 22 if i in (2,5) else 18),8
    if name.startswith('07'):return (15 if 'Bib' in name else 16 if name.endswith('4') else 14),8
    if name.startswith('08'):return 48,12
    raise ValueError(name)

def sections(ob):
    # Quad strips followed by the two cap fans. The gold iris ring wraps in both axes.
    mesh=ob.data
    f=off=idx=0
    while f<len(mesh.polygons):
        face=mesh.polygons[f]
        k=max(face.vertices)-off-1
        torus=ob.name.startswith('03') and idx==1
        if torus:
            h=12;end=f+h*k
        else:
            end=f
            while end<len(mesh.polygons) and len(mesh.polygons[end].vertices)==4:end+=1
            h=(end-f)//k+1
            assert all(len(mesh.polygons[j].vertices)==3 for j in range(end,end+2*k))
            end+=2*k
        assert tuple(face.vertices)==(off,off+1,off+k+1,off+k)
        yield idx,off,h,k,torus,face.material_index
        f=end;off+=h*k+(0 if torus else 2);idx+=1
    assert off==len(mesh.vertices)

def choose_rows(xyz,normal,weights,count,leg):
    # Refine the span with the worst geometric, shading or deformation error.
    # Preserve the exact toe roll/contact rows and all changing skeletal influences.
    high=len(xyz)-1
    rows={0,high}
    if leg:rows.update([7,21,35,49,63,*range(84,98)])
    def best(l,r):
        if r-l<2:return -1,None
        t=np.arange(1,r-l)/(r-l)
        def deviation(a):
            blend=a[l,None]+(a[r]-a[l])[None]*t[:,None,None]
            return np.linalg.norm(a[l+1:r]-blend,axis=-1).max(axis=1)
        score=deviation(xyz)+.002*deviation(normal)+.011*deviation(weights)+.000002*(r-l)**2
        j=score.argmax()
        return score[j],int(l+j+1)
    spans={(l,r):best(l,r) for l,r in zip(sorted(rows),sorted(rows)[1:])}
    while len(rows)<count:
        l,r=max(spans,key=spans.get)
        _,c=spans.pop((l,r))
        assert c is not None
        rows.add(c)
        spans[l,c]=best(l,c);spans[c,r]=best(c,r)
    return sorted(rows)

def reduce_object(ob):
    old=ob.data
    oldname=old.name
    size=len(old.vertices)
    groups=[g.name for g in ob.vertex_groups]
    weights=np.zeros((size,len(groups)),np.float32)
    for v in old.vertices:
        for g in v.groups:weights[v.index,g.group]=g.weight
    xyz=np.empty((size,3),np.float32)
    normals=np.empty_like(xyz)
    old.vertices.foreach_get('co',xyz.ravel())
    old.vertices.foreach_get('normal',normals.ravel())
    uv=np.empty((len(old.loops),2),np.float32)
    old.uv_layers.active.data.foreach_get('uv',uv.ravel())
    loopvid=np.empty(len(old.loops),np.int32)
    old.loops.foreach_get('vertex_index',loopvid)
    coords=np.empty((size,2),np.float32)
    coords[loopvid]=uv
    assert np.array_equal(coords[loopvid],uv)
    keep=[];faces=[];materials=[]
    for idx,off,h,k,torus,slot in sections(ob):
        nr,nc=budget(ob.name,idx)
        loc=len(keep);prev=len(faces)
        def grid(a):return a[off:off+k*h].reshape(h,k,-1)
        if torus:rows=np.rint(np.arange(nr)*h/nr).astype(int)
        elif ob.name.startswith(('01','03')):rows=np.rint(np.arange(1,nr+1)*(h+1)/(nr+1)).astype(int)-1
        else:rows=choose_rows(grid(xyz),grid(normals),grid(weights),nr,ob.name.startswith('08'))
        cols=np.rint(np.arange(nc)*k/nc).astype(int)
        # Keep the last toe ring at source resolution. It supplies the lowest
        # point at steep toe-off angles. Stitch the 12-to-36 transition at
        # the penultimate row without gaps or an overlapping fan.
        toe=ob.name.startswith('08')
        for r in rows:
            keep.extend(off+r*k+(np.arange(k) if toe and r==h-1 else cols))
        for r in range(nr if torus else nr-1-int(toe)):
            a=loc+r*nc;b=loc+((r+1)%nr)*nc
            for c in range(nc):
                d=(c+1)%nc
                faces.append((a+c,a+d,b+d,b+c))
        if not torus:
            poles=len(keep)
            keep.extend([off+h*k,off+h*k+1])
            hi=loc+(nr-1)*nc
            if toe:
                assert k==3*nc
                for c in range(nc):
                    a=hi-nc+c;b=hi-nc+(c+1)%nc
                    p,q,r,s=[hi+(3*c+i)%k for i in range(4)]
                    faces.extend([(a,q,p),(a,b,r,q),(b,s,r)])
            for c in range(nc):faces.append((poles,loc+(c+1)%nc,loc+c))
            top=k if toe else nc
            for c in range(top):faces.append((poles+1,hi+c,hi+(c+1)%top))
        materials.extend([slot]*(len(faces)-prev))
    keep=np.asarray(keep,dtype=np.int32)
    assert len(set(keep))==len(keep)
    me=bpy.data.meshes.new(oldname+' low')
    me.from_pydata(xyz[keep].tolist(),[],faces)
    for m in old.materials:me.materials.append(m)
    me.polygons.foreach_set('material_index',materials)
    me.polygons.foreach_set('use_smooth',[True]*len(faces))
    loopvid=np.empty(len(me.loops),np.int32)
    me.loops.foreach_get('vertex_index',loopvid)
    layer=me.uv_layers.new(name=old.uv_layers.active.name)
    layer.data.foreach_set('uv',coords[keep[loopvid]].ravel())
    me.update()
    assert not me.validate()
    me.normals_split_custom_set_from_vertices(normals[keep].tolist())
    ob.data=me
    if len(ob.vertex_groups)==0:
        for name in groups:ob.vertex_groups.new(name=name)
    assert [g.name for g in ob.vertex_groups]==groups
    for i,vg in enumerate(ob.vertex_groups):
        subsets=defaultdict(list)
        for j,w in enumerate(weights[keep,i]):
            if w>0:subsets[float(w)].append(j)
        for w,verts in subsets.items():vg.add(verts,w,'REPLACE')
    assert not old.users
    bpy.data.meshes.remove(old)
    me.name=oldname
    print(ob.name,len(keep),len(me.loop_triangles),flush=True)
    return keep

index={o.name:reduce_object(o) for o in objects}
np.savez_compressed(out/'source-indices.npz',**index)
total=sum(len(o.data.loop_triangles) for o in objects)
print('Character triangles:',total,flush=True)
assert total==40000
scene.render.filepath='//../../output/echo-v02-40k/Echo-'
txt=bpy.data.texts[0]
old=txt.as_string()
txt.clear()
txt.write("""迴聲    /    ECHO    •    02    /    40K
角色網格共 40,000 個三角面，沿用 v02 的 60 根骨骼、動作和內嵌材質。
此版本已實際減面，無需套用額外修改器。腳底接觸點、頂點權重及 UV 取自原模型。
"""+old.split('\n',1)[1])
bpy.context.preferences.filepaths.save_version=0
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
