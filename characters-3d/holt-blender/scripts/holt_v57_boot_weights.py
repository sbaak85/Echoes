import bpy, os
bpy.ops.wm.open_mainfile(filepath=r"I:\Codex\專案型\Echoes\characters-3d\holt-blender\Holt-v56.blend")
ob = bpy.data.objects["Holt_mesh"]; me = ob.data
Z0 = float(os.environ.get("Z0", "0.13")); Z1 = float(os.environ.get("Z1", "0.20"))
MATS = {"Boot", "Leather", "Seam", "Alloy", "Rubber", "Thread", "Edge", "Rivet", "Black", "Strap"}
mi_ok = {i for i, m in enumerate(me.materials) if m.name in MATS}
vs = set()
for p in me.polygons:
    if p.material_index in mi_ok: vs.update(p.vertices)
def ss(x): x = max(0.0, min(1.0, x)); return x * x * (3 - 2 * x)
changed = 0
for side in ("Left", "Right"):
    gF = ob.vertex_groups[side + "Foot"]; gL = ob.vertex_groups[side + "Leg"]; gT = ob.vertex_groups[side + "ToeBase"]
    sg = 1 if side == "Left" else -1
    leg_names = {gF.index, gL.index, gT.index}
    for v in vs:
        co = me.vertices[v].co
        if co.x * sg <= 0.02 or co.z > 0.30 or co.z < Z0: continue
        ws = {g.group: g.weight for g in me.vertices[v].groups if g.weight > 1e-4}
        tot = sum(ws.values()); legw = sum(w for k, w in ws.items() if k in leg_names)
        if tot <= 0 or legw / tot < 0.95: continue          # only pure lower-leg/foot verts
        t = ss((co.z - Z0) / (Z1 - Z0))
        for g in (gF, gL, gT): g.remove([v])
        if t < 1: gF.add([v], 1 - t, 'REPLACE')
        if t > 0: gL.add([v], t, 'REPLACE')
        changed += 1
print("RESULT changed verts", changed)
bpy.ops.wm.save_as_mainfile(filepath=r"I:\Codex\專案型\Echoes\characters-3d\holt-blender\Holt-v57.blend"); print("RESULT saved")
