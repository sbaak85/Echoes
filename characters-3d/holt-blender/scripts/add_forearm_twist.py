import bpy, os
from mathutils import Vector
# Adds Left/RightForeArmTwist deform bones (child of the forearm, along elbow->wrist) and moves the
# wrist half of each forearm's skin weight onto them with a smooth 0 (elbow) -> 1 (wrist) ramp.
# Actions that don't key the twist bones deform exactly as before (twist bone at rest = forearm).
INF = os.environ.get("INF", r"I:\Codex\專案型\Echoes\characters-3d\holt-blender\Holt-v64-all-v2.blend")
OUTF = os.environ.get("OUTF", r"I:\Codex\專案型\Echoes\characters-3d\holt-blender\Holt-v64-twist.blend")
bpy.ops.wm.open_mainfile(filepath=INF)
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
o = bpy.data.objects["Holt_mesh"]
def ss(t): t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
eb = arm.data.edit_bones
seg = {}
for sd in ("Left", "Right"):
    el = eb[sd + "ForeArm"].head.copy(); wr = eb[sd + "Hand"].head.copy()
    n = sd + "ForeArmTwist"
    if n in eb: eb.remove(eb[n])
    b = eb.new(n); b.head = el; b.tail = wr
    b.align_roll(eb[sd + "ForeArm"].x_axis)       # keep the same lateral X as the forearm
    b.parent = eb[sd + "ForeArm"]; b.use_connect = False; b.use_deform = True
    seg[sd] = (el, wr)
bpy.ops.object.mode_set(mode='OBJECT')
for sd in ("Left", "Right"):
    el, wr = seg[sd]; ax = wr - el; L2 = ax.length_squared
    fg = o.vertex_groups[sd + "ForeArm"]
    tg = o.vertex_groups.get(sd + "ForeArmTwist") or o.vertex_groups.new(name=sd + "ForeArmTwist")
    moved = 0
    for v in o.data.vertices:
        wf = 0.0
        for g in v.groups:
            if g.group == fg.index: wf = g.weight
        if wf <= 0: continue
        s = (v.co - el).dot(ax) / L2
        f = ss((s - 0.08) / 0.84)
        if f <= 0: continue
        fg.add([v.index], wf * (1 - f), 'REPLACE'); tg.add([v.index], wf * f, 'REPLACE'); moved += 1
    print("RESULT", sd, "verts moved", moved)
bpy.ops.wm.save_as_mainfile(filepath=OUTF); print("RESULT saved", OUTF)
