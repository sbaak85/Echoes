import bpy, os
from mathutils import Vector
E = lambda k, d: float(os.environ.get(k, d))
IN = os.environ["IN"]; OUT = os.environ["OUT"]
H, WD, TS, LG = E("H", "0.35"), E("WD", "0.12"), E("TS", "0.018"), E("LG", "0.006")
Y0, YT, ZS = E("Y0", "-0.10"), -0.219, E("ZS", "0.035")
bpy.ops.wm.open_mainfile(filepath=IN)
o = bpy.data.objects["Holt_mesh"]; me = o.data
def ss(t): t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)
kb = me.shape_keys.key_blocks if me.shape_keys else None
basis = kb["Basis"] if kb else None
n = 0; maxd = 0
for v in me.vertices:
    c = v.co
    ax = abs(c.x)
    if not (0.06 < ax < 0.25 and c.z < 0.17 and c.y < Y0): continue
    u = max(0.0, min(1.0, (Y0 - c.y) / (Y0 - YT)))
    s = ss(u); sg = 1 if c.x > 0 else -1; xc = 0.143 * sg
    nz = c.z if c.z <= ZS else ZS + (c.z - ZS) * (1 + H * s)
    nx = xc + (c.x - xc) * (1 + WD * s)
    ny = c.y - LG * s
    nz += TS * u * u
    d = Vector((nx, ny, nz)) - c
    if d.length < 1e-7: continue
    maxd = max(maxd, d.length); n += 1
    if kb:
        for k in kb: k.data[v.index].co += d
    v.co += d
me.update()
print("RESULT moved", n, "max cm", round(maxd * 100, 2))
bpy.ops.wm.save_as_mainfile(filepath=OUT); print("RESULT saved", OUT)
