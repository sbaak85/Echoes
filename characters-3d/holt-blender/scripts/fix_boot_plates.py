import bpy, bmesh, os
from mathutils.bvhtree import BVHTree
IN=os.environ["IN"]; OUT=os.environ["OUT"]
YC=float(os.environ.get("YC","-0.125")); FD=float(os.environ.get("FD","0.012")); DEP=float(os.environ.get("DEP","0.0012"))
bpy.ops.wm.open_mainfile(filepath=IN)
ob=bpy.data.objects["Holt_mesh"]; me=ob.data
bm=bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bm.verts.ensure_lookup_table()
mat=lambda f: me.materials[f.material_index].name
vs=[v.co.copy() for v in bm.verts]
DL={}
for side in (-1,1):
    shell=[f for f in bm.faces if mat(f)=="Boot" and side*f.calc_center_median().x>0.04 and f.calc_center_median().z<0.26]
    tree=BVHTree.FromPolygons(vs,[[v.index for v in f.verts] for f in shell])
    seen=set(); targets=set()
    for f in bm.faces:
        if f.index in seen: continue
        st=[f]; isl=[]; seen.add(f.index)
        while st:
            g=st.pop(); isl.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in seen: seen.add(h.index); st.append(h)
        vv={v for g in isl for v in g.verts}
        if not all(side*v.co.x>0.04 and v.co.z<0.26 for v in vv): continue
        n=len(isl); m=mat(isl[0])
        if (m=="Seam" and n==60) or (m=="Leather" and n==360): targets|={v.index for v in vv}
    for i in targets:
        c=vs[i]
        if c.y>=YC: continue
        loc,nor,idx,d=tree.find_nearest(c)
        if loc is None: continue
        sd=(c-loc).dot(nor)
        if sd<=-DEP: continue
        t=min(1.0,(YC-c.y)/FD)
        DL[i]=((loc-nor*DEP)-c)*t
    print("side",side,"targets",len(targets))
kb=me.shape_keys.key_blocks if me.shape_keys else []
for i,d in DL.items():
    me.vertices[i].co+=d
    for k in kb: k.data[i].co+=d
me.update()
print("RESULT moved",len(DL),"max %.1fmm"%(max((d.length for d in DL.values()),default=0)*1000))
bpy.ops.wm.save_as_mainfile(filepath=OUT)
