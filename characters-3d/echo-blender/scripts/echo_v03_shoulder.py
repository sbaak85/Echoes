"""Blender 5.3 -b --factory-startup <Echo-v02-use.blend | Echo-v02-40k.blend> -P scripts/echo_v03_shoulder.py -- <new .blend>
Hides the cut-off tops of the forelegs. Works on the master and on the 40k mesh alike:
1. The top of each foreleg bends up and inwards, so it ends inside the mantle core.
2. One plume per side hangs over the root of the leg and follows it.
Rig, actions, and every other mesh stay as they are.
"""
import bpy, sys
import numpy as np
from pathlib import Path
from math import pi, sin, cos, exp
from mathutils import Vector as V, Matrix as M
sys.dont_write_bytecode=True
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here))
from body import S, X, ease, sample

target=Path(sys.argv[sys.argv.index('--')+1]).resolve()
source=Path(bpy.data.filepath)
assert target!=source and not (target.exists() and target.parent==here.parent),'never overwrite a saved version'
low='40k' in source.stem
index=dict(np.load(here.parents[2]/'output/echo-v02-40k/source-indices.npz')) if low else None
rig=bpy.data.objects['Echo']

# --- 1. Legs -------------------------------------------------------------
REACH=2.6           # rows of the leg (18 design units each) that take part in the bend
RISE=V((-21,21,40)) # where the open end goes, in design units, for the left side
def centre(s,a):
    """Centre line of a foreleg at row a, as body.py lays it out."""
    p0=V((44*s,-39,210));ankle=V((65*s,-56,67));v=a/8
    return p0.lerp(ankle,v)+V((5*s,-12,0))*sin(pi*v)+V((-1.5*s,4.1,0))*sin(2*pi*v)
def bent(s,a):
    q=max(0,1-a/REACH);d=RISE.copy();d.x*=s
    # Up first, then inwards: the leg leaves the core steeply and stays slim.
    return centre(s,a)+V((d.x*q**2.2,d.y*q**2.2,d.z*q**1.7))
def tangent(f,s,a):return (f(s,a+.02)-f(s,a-.02)).normalized()
moved=0
for s,side in ((1,'.L'),(-1,'.R')):
    me=bpy.data.objects['08 | Fore'+side].data
    uv=me.uv_layers.active.data
    row={l.vertex_index:uv[i].uv.y*14 for i,l in enumerate(me.loops)}
    for v in me.vertices:
        a=row[v.index]
        if a>=REACH:continue
        c=centre(s,a)
        turn=tangent(centre,s,a).rotation_difference(tangent(bent,s,a))
        v.co=(bent(s,a)+(turn@(v.co/S-c))*(1-.18*max(0,1-a/REACH)))*S
        moved+=1
print('leg vertices moved',moved,flush=True)

# --- 2. Plumes -----------------------------------------------------------
RINGS,COLS=48,24
def plume(s):
    a=s*PLUME['angle'];D=V((sin(a),-cos(a),0));T=V((cos(a),sin(a),0))
    rows=[]
    for radius,z,w,d,drift in PLUME['rows']:
        p=radius*D+T*drift*s;p.y*=.91
        rows.append((p.x,p.y+(318-z)*.187,z,w,d))
    pts=[];uvs=[];us=[];last=None
    for i in range(RINGS+1):
        u=i/RINGS;x,y,z,wa,b=sample(rows,u)
        line=(V(sample(rows,u+.0005)[:3])-V(sample(rows,u-.0005)[:3])).normalized()
        h=(T-T.dot(line)*line).normalized();g=line.cross(h).normalized()
        wa=max(.08,wa);b=max(.08,b)
        for j in range(COLS):
            t=2*pi*j/COLS;xx=cos(t);yy=sin(t);k=.22
            ridge=k*(exp(-abs(xx)*9)-.46*xx*xx+.10*cos(2*pi*xx))
            pts.append(V((x,y,z))+h*(wa*xx)+g*(b*(yy*(1+.018*cos(xx*17+1.2*u)+ridge)+.19*k*xx*xx)))
            uvs.append((.5+.5*xx,u));us.append(u)
    pts+= [V(rows[0][:3]),V(rows[-1][:3])];uvs+=[(.5,0),(.5,1)];us+=[0,1]
    return pts,uvs,us
PLUME=dict(angle=.68,rows=[(50,284,5,4,0),(70,262,15,8,0),(84,236,21,11,0),(93,208,19,9,0),(98,182,11,6,1),(98,164,3.6,2.6,3),(95,157,.4,.3,4)])
def mesh_grid(nr,nc):
    f=[]
    for i in range(nr):
        for j in range(nc):
            k=(j+1)%nc;f.append((i*nc+j,i*nc+k,(i+1)*nc+k,(i+1)*nc+j))
    a=(nr+1)*nc
    for j in range(nc):k=(j+1)%nc;f.append((a,k,j));f.append((a+1,nr*nc+j,nr*nc+k))
    return f
collection=bpy.data.objects['07 | Bib'].users_collection[0]
template=bpy.data.objects['07 | Bib']
full_pts=[];full_uv=[];full_u=[];full_s=[];faces=[];size=(RINGS+1)*COLS+2
for q,s in enumerate((1,-1)):
    p,uv,us=plume(s);full_pts+=[tuple(v*S) for v in p];full_uv+=uv;full_u+=us;full_s+=[s]*len(p)
    faces+=[tuple(v+q*size for v in f) for f in mesh_grid(RINGS,COLS)]
def make(pts,faces,uv):
    me=bpy.data.meshes.new('07 | Shoulder');me.from_pydata(pts,[],faces)
    import bmesh
    bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(me);bm.free()
    me.materials.append(bpy.data.materials['Mist | silver down'])
    lay=me.uv_layers.new(name='PetalUV');lay.data.foreach_set('uv',[c for l in me.loops for c in uv[l.vertex_index]])
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons));me.update();return me
me=make(full_pts,faces,full_uv);keep=list(range(len(full_pts)))
if low:
    # The same surface with every 4th ring and every 3rd column, shaded with the master's normals.
    normals=[tuple(v.normal) for v in me.vertices];bpy.data.meshes.remove(me)
    keep=[];lf=[];nr,nc=RINGS//4,COLS//3;ls=(nr+1)*nc+2
    for q in range(2):
        keep+=[q*size+4*i*COLS+3*j for i in range(nr+1) for j in range(nc)]+[q*size+size-2,q*size+size-1]
        lf+=[tuple(v+q*ls for v in f) for f in mesh_grid(nr,nc)]
    me=make([full_pts[i] for i in keep],lf,[full_uv[i] for i in keep])
    me.normals_split_custom_set_from_vertices([normals[i] for i in keep])
ob=bpy.data.objects.new('07 | Shoulder',me);collection.objects.link(ob)
ob.parent=rig;ob.matrix_parent_inverse=template.matrix_parent_inverse.copy();ob.matrix_basis=template.matrix_basis.copy()
mod=ob.modifiers.new(template.modifiers[0].name,'ARMATURE');mod.object=rig
src=template.modifiers[0]
mod.use_deform_preserve_volume=src.use_deform_preserve_volume
def weights(u,s):
    """Rooted in the mantle; the lower part goes with the leg, with a little of the ruff's sway."""
    side='.L' if s==1 else '.R';fan='Ruff.01' if s==1 else 'Ruff.07'
    e=ease((u-.12)/.6);leg=LEG*e;sway=.22*ease((u-.2)/.6)*(1-leg)
    return {'Mantle':1-leg-sway,'Fore'+side+'.1':leg,fan+'.2':sway}
LEG=.62
groups={}
for i,k in enumerate(keep):
    for b,w in weights(full_u[k],full_s[k]).items():
        assert b in rig.data.bones,b
        if w>1e-6:groups.setdefault(b,ob.vertex_groups.get(b) or ob.vertex_groups.new(name=b)).add([i],w,'REPLACE')

if low:
    # Leg shading has to come from the bent master, not from the coarse mesh.
    with bpy.data.libraries.load(str(here.parent/'Echo-v03.blend' if target.parent==here.parent else target.parent/'Echo-v03.blend')) as (a,b):
        b.meshes=['08 | Fore.L','08 | Fore.R']
    for ref,side in zip(b.meshes,('.L','.R')):
        name='08 | Fore'+side;m=bpy.data.objects[name].data;ix=index[name]
        assert max((ref.vertices[int(j)].co-m.vertices[i].co).length for i,j in enumerate(ix))<1e-6
        m.normals_split_custom_set_from_vertices([tuple(ref.vertices[int(j)].normal) for j in ix])
    for ref in list(b.meshes):bpy.data.meshes.remove(ref)
for side in ('.L','.R'):bpy.data.objects['08 | Fore'+side].data.update()
tris=0
for o in rig.children:
    if o.type=='MESH':o.data.calc_loop_triangles();tris+=len(o.data.loop_triangles)
print('Character triangles',tris,flush=True)
t=bpy.data.texts[0];old=t.as_string();t.clear()
t.write('迴聲 / ECHO / 03'+(' / 40K' if low else '')+'\n前腿根部埋入身體，左右各加一片肩羽（07 | Shoulder）。骨架、動作與其他網格同 v02。\n\n'+old)
bpy.context.preferences.filepaths.save_version=0
bpy.context.scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
