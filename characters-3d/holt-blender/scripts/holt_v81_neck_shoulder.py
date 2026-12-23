"""Blender 5.3: blender -b Holt-v80-integrated.blend -P holt_v81_neck_shoulder.py -- <new.blend>
1) Collar ribbing / neck tape: measure, across every action, how deep the nape skin dips into the knit band
   (up to 2.65 mm when the head bows in Use) and open the band radially by that depth + 1 mm. Weights untouched.
2) Shoulder tops under the pack straps: fair the crumpled sleeve-cap band and tuck the back panel / undershirt beneath it.
"""
import bpy, bmesh, sys, os, numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree
argv=sys.argv[sys.argv.index('--')+1:]
dest=argv[0]
assert dest.endswith('.blend') and not os.path.exists(dest), dest
SMOOTH_IT=int(os.environ.get("IT","25")); RINGS=int(os.environ.get("RINGS","4")); TUCK=float(os.environ.get("TUCK","1.5"))/1000; FEATHER=int(os.environ.get("FEATHER","6")); RAD=float(os.environ.get("RAD","6"))/1000; CLEAR=float(os.environ.get("CLEAR","1.0"))/1000; SPREAD=float(os.environ.get("SPREAD","14"))/1000
o=bpy.data.objects['Holt_mesh']; me=o.data; mats=[m.name for m in me.materials]
assert len(me.vertices)==425221
vgi={g.name:g.index for g in o.vertex_groups}; vgn={g.index:g.name for g in o.vertex_groups}
N=len(me.vertices)
vm=np.full(N,-1)
for p in me.polygons:
    for v in p.vertices: vm[v]=p.material_index
M=lambda *n:np.isin(vm,[mats.index(x) for x in n])
rest=np.empty(N*3,'f'); me.vertices.foreach_get('co',rest); rest=rest.reshape(-1,3).astype(float)
# ---------- 1) rib band ----------
rest_off_rib=np.zeros((N,3))
skinV=np.where(M("Skin","Face","Profile","Blend")&(rest[:,2]>1.38)&(rest[:,2]<1.62))[0]
kd=KDTree(len(skinV))
for i,v in enumerate(skinV): kd.insert(rest[v],i)
kd.balance()
def ss(x,a,b):
    t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
col=[v.index for v in me.vertices if any(g.group==vgi['Collar_v79'] for g in v.groups)]
# Measure, over every action, how far the neck skin moves inside the knit band; open the band by that much (+clearance).
ribV=np.where(M("Holt | graphite rib knit","Holt | neck tape"))[0]
skinF=[p.index for p in me.polygons if mats[p.material_index] in ("Skin","Face","Profile","Blend") and 1.38<rest[list(p.vertices)].mean(0)[2]<1.62]
spolys=[list(me.polygons[i].vertices) for i in skinF]
arm=o.parent; sc=bpy.context.scene; dg=bpy.context.evaluated_depsgraph_get()
need=np.zeros(N)
keep_act=arm.animation_data.action; keep_f=sc.frame_current
for act in bpy.data.actions:
    if act.name.startswith("Preview"): continue
    f0,f1=[int(x) for x in act.frame_range]
    for f in sorted({int(x) for x in np.linspace(f0,f1,7)}):
        arm.animation_data.action=act; sc.frame_set(f)
        ev=o.evaluated_get(dg); m=ev.to_mesh()
        co=np.empty(N*3,'f'); m.vertices.foreach_get('co',co); co=co.reshape(-1,3); ev.to_mesh_clear()
        vs=[Vector(c) for c in co]; bs=BVHTree.FromPolygons(vs,spolys)
        for v in ribV:
            loc,nrm,_,d=bs.find_nearest(vs[v],0.02)
            if loc is not None and (vs[v]-loc).dot(nrm)<0: need[v]=max(need[v],d)
arm.animation_data.action=keep_act; sc.frame_set(keep_f)
pen=np.where(need>0)[0]
print("R rib verts that ever dip into skin",len(pen),"max mm",round(need.max()*1000,2))
kc=KDTree(len(col))
for j,v in enumerate(col): kc.insert(rest[v],j)
kc.balance()
# spread: every collar vertex takes the largest need nearby, fading with distance, then average for smoothness
O=np.zeros(len(col)); colarr=np.array(col)
for v in pen:
    amt=need[v]+CLEAR
    for _,j,d in kc.find_range(Vector(rest[v]),SPREAD):
        O[j]=max(O[j],amt*float(ss(np.array(d),SPREAD,SPREAD*0.35)))
for _ in range(2):
    O=np.array([np.mean([O[k] for _,k,_ in kc.find_range(Vector(rest[v]),RAD)]) for v in col])
nk=arm.data.bones["Neck"].head_local; hd=arm.data.bones["Head"].head_local
c0=np.array(arm.matrix_world@nk); ax=np.array(arm.matrix_world.to_3x3()@(hd-nk)); ax/=np.linalg.norm(ax)
for j,v in enumerate(col):
    if O[j]<1e-5: continue
    r=rest[v]-c0; r=r-ax*(r@ax); r/=np.linalg.norm(r)
    newco_rib=O[j]*r
    rest_off_rib[v]=newco_rib
nchg=int((O>1e-5).sum())
print("R rib band opened verts",nchg,"max mm",round(O.max()*1000,2))
# ---------- 2) shoulders ----------
bm=bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bm.verts.ensure_lookup_table()
SH=mats.index("Shell"); isl={}; sizes=[]
for f in bm.faces:
    if f.material_index!=SH or f.index in isl: continue
    k=len(sizes); st=[f]; isl[f.index]=k; n=0
    while st:
        g=st.pop(); n+=1
        for e in g.edges:
            for h in e.link_faces:
                if h.material_index==SH and h.index not in isl: isl[h.index]=k; st.append(h)
    sizes.append(n)
strapF=[f for f in bm.faces if mats[f.material_index] in ("PackOlive","PackTrim")]
strapC=np.array([f.calc_center_median() for f in strapF])
kds=KDTree(len(strapC))
for i,c in enumerate(strapC): kds.insert(Vector(c),i)
kds.balance()
def near_strap(p,r): return kds.find(Vector(p))[2]<r
def shoulder(p,s): return 0.07<p[0]*s<0.24 and -0.10<p[1]<0.14 and 1.40<p[2]<1.58
newco=rest+rest_off_rib
for s in (-1,1):
    # sleeve island = biggest shell island whose faces are mostly in this shoulder top, excluding the largest (back/body)
    cnt={}
    for f in bm.faces:
        if f.material_index==SH and shoulder(f.calc_center_median(),s): cnt[isl[f.index]]=cnt.get(isl[f.index],0)+1
    body=int(np.argmax(sizes))
    sleeve=max((k for k in cnt if k!=body and sizes[k]==1920),key=lambda k:cnt[k])
    SF=[f for f in bm.faces if f.material_index==SH and isl[f.index]==sleeve]
    bad=set()
    for f in SF:
        c=f.calc_center_median()
        if not shoulder(c,s) or not near_strap(c,0.03): continue
        nb=[g for e in f.edges for g in e.link_faces if g is not f and g.material_index==SH]
        if nb and min(f.normal.dot(g.normal) for g in nb)<0.3:
            for v in f.verts: bad.add(v.index)
    # grow 2 rings within sleeve
    sv={v.index for f in SF for v in f.verts}
    sel=set(bad)
    for _ in range(RINGS):
        sel|={w.index for i in list(sel) for e in bm.verts[i].link_edges for w in e.verts if w.index in sv}
    fixed={v.index for f in SF for e in f.edges if e.is_boundary for v in e.verts}
    mov=sorted(sel)
    # interior verts use all sleeve neighbours; open-edge verts slide only along the open edge
    nb={}
    for i in mov:
        if i in fixed: nb[i]=[w.index for e in bm.verts[i].link_edges if e.is_boundary for w in e.verts if w.index!=i]
        else: nb[i]=[w.index for e in bm.verts[i].link_edges for w in e.verts if w.index!=i and w.index in sv]
    # keep the outer ring of the selection pinned so it blends into the untouched sleeve
    outer={i for i in sel if any(w.index in sv and w.index not in sel for e in bm.verts[i].link_edges for w in e.verts)}
    mov=[i for i in mov if i not in outer]
    P=newco
    for it in range(SMOOTH_IT):
        for lam in (0.5,-0.53):
            upd={i:P[i]+lam*(P[nb[i]].mean(0)-P[i]) for i in mov if nb[i]}
            for i,p in upd.items(): P[i]=p
    print("R side",s,"sleeve isl",sleeve,"bad",len(bad),"smoothed",len(mov),"maxmove mm",round(np.linalg.norm(P[mov]-rest[mov],axis=1).max()*1000,1))
    # layer order at the shoulder top: sleeve outside, body panel beneath it, undershirt innermost
    c0=np.array([s*0.10,0.0,1.36])
    inbox=(rest[:,0]*s>0.07)&(rest[:,0]*s<0.25)&(rest[:,2]>1.39)&(rest[:,2]<1.59)&(rest[:,1]>-0.12)&(rest[:,1]<0.15)
    BF=[f for f in bm.faces if f.material_index==SH and isl[f.index]==body]
    bodyV=sorted({v.index for f in BF for v in f.verts if inbox[v.index] and near_strap(rest[v.index],0.03)})
    shirtV=[v for v in np.where(M("Shirt")&inbox)[0]]
    def tuck(verts,covers,gap,label):
        tris=[[v.index for v in f.verts] for f in covers]
        bvh=BVHTree.FromPolygons([Vector(p) for p in P],tris)
        D={}
        for v in verts:
            loc,n,fi,d=bvh.find_nearest(Vector(P[v]),0.015)
            if loc is None: continue
            n=np.array(n)
            if n@(np.array(loc)-c0)<0: n=-n
            sd=(P[v]-np.array(loc))@n
            if sd>-gap: D[v]=(sd+gap)*n
        # feather the push over the panel so it does not leave a crease
        vs=set(verts); seed=dict(D)
        for _ in range(FEATHER):
            nd={}
            for v in set(D)|{w.index for i in D for e in bm.verts[i].link_edges for w in e.verts if w.index in vs}:
                nbv=[w.index for e in bm.verts[v].link_edges for w in e.verts if w.index!=v and w.index in vs]
                m=np.mean([D.get(w,np.zeros(3)) for w in nbv],axis=0) if nbv else np.zeros(3)
                cur=D.get(v,np.zeros(3))
                c=0.5*cur+0.5*m
                if v in seed and np.linalg.norm(c)<np.linalg.norm(seed[v]): c=seed[v]
                if np.linalg.norm(c)>1e-5: nd[v]=c
            D=nd
        for v,d in D.items(): P[v]=P[v]-d
        mx=max((np.linalg.norm(d) for d in seed.values()),default=0)
        print("R side",s,label,"pushed",len(seed),"feathered",len(D),"max mm",round(mx*1000,1))
    tuck(bodyV,SF,TUCK,"body<sleeve")
    tuck(shirtV,SF+BF,TUCK+0.0005,"shirt<jacket")
SHB=[]
for s_ in (-1,1):
    SHB+=list(np.where(M("Shell","Shirt")&(rest[:,0]*s_>0.07)&(rest[:,0]*s_<0.25)&(rest[:,2]>1.39)&(rest[:,2]<1.59)&(rest[:,1]>-0.12)&(rest[:,1]<0.15))[0])
bm.free()
TOUCH=set()
off=(newco-rest).astype('f')
for key in me.shape_keys.key_blocks:
    a=np.empty(N*3,'f'); key.data.foreach_get('co',a); key.data.foreach_set('co',(a.reshape(-1,3)+off).ravel())
had=me.has_custom_normals
if had:
    ln=np.empty(len(me.loops)*3,'f'); me.corner_normals.foreach_get('vector',ln); ln=ln.reshape(-1,3)
me.vertices.foreach_set('co',(rest+off).astype('f').ravel()); me.update()
if had:
    moved=np.linalg.norm(off,axis=1)>1e-6
    # refresh the split normals of moved verts and their one-ring from the new geometry
    ring=moved.copy()
    if os.environ.get("NORMBOX","1")=="1": ring[SHB]=True
    ev=np.empty(len(me.edges)*2,'i'); me.edges.foreach_get('vertices',ev); ev=ev.reshape(-1,2)
    for _ in range(2):
        r2=ring.copy(); r2[ev[ring[ev[:,0]],1]]=True; r2[ev[ring[ev[:,1]],0]]=True; ring=r2
    vn=np.empty(N*3,'f'); me.vertex_normals.foreach_get('vector',vn); vn=vn.reshape(-1,3)
    lv=np.empty(len(me.loops),'i'); me.loops.foreach_get('vertex_index',lv)
    sel=ring[lv]; ln[sel]=vn[lv[sel]]
    me.normals_split_custom_set(ln.tolist()); me.update()
    print("R custom normals refreshed loops",int(sel.sum()))
print("R moved verts",int((np.linalg.norm(off,axis=1)>1e-6).sum()))
bpy.ops.wm.save_as_mainfile(filepath=dest,compress=True,check_existing=False)
print("RESULT saved",dest)
