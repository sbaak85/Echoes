import bpy, math, os
# Adds Fan.L / Fan.R finger controls (children of the hand, like Grip):
#   Fan rot X  0 .. -30 deg  -> fingers extend back past rest (MCP most, PIP/DIP a little)
#   Fan rot Z  0 .. +30 deg  -> fingers spread apart (index/ring/pinky fan from the middle finger), thumb opens
# Each finger bone gets two extra TRANSFORM constraints (LOCAL, mix ADD) after its existing Grip one,
# so Grip curl keeps working and Fan at 0 changes nothing. Every existing action gets a rest key on Fan.
INF = os.environ.get("INF", r"I:\Codex\專案型\Echoes\characters-3d\holt-blender\Holt-v64-use-v3.blend")
OUTF = os.environ.get("OUTF", r"I:\Codex\專案型\Echoes\characters-3d\holt-blender\Holt-v64-fan.blend")
bpy.ops.wm.open_mainfile(filepath=INF)
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
R = math.radians
EXT = {"Index": (20, 6, 8), "Middle": (24, 6, 8), "Ring": (22, 6, 8), "Pinky": (20, 6, 8), "Thumb": (float(os.environ.get("TEXT", "12")), 8, 12)}
SPR = {"Index": 11, "Middle": 0, "Ring": -8, "Pinky": -17, "Thumb": float(os.environ.get("TSPR", "-22"))}
TAX = os.environ.get("TAX", "Z")          # thumb spread axis

bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
eb = arm.data.edit_bones
for s in ("L", "R"):
    n = "Fan." + s
    if n in eb: eb.remove(eb[n])
    g = eb["Grip." + s]
    b = eb.new(n); b.head = g.head.copy(); b.tail = g.tail.copy(); b.roll = g.roll
    b.head.y += 0.02; b.tail.y += 0.02          # sits just behind Grip
    b.parent = g.parent; b.use_deform = False
bpy.ops.object.mode_set(mode='POSE')
P = arm.pose.bones
for s, sd, sg in (("L", "Left", 1), ("R", "Right", -1)):
    P["Fan." + s].rotation_mode = 'XYZ'
    for f in ("Thumb", "Index", "Middle", "Ring", "Pinky"):
        for i in (1, 2, 3):
            pb = P["%s%s%d" % (sd, f, i)]
            for c in [c for c in pb.constraints if c.name in ("FanExtend", "FanSpread")]: pb.constraints.remove(c)
            c = pb.constraints.new('TRANSFORM'); c.name = "FanExtend"
            c.target = arm; c.subtarget = "Fan." + s; c.owner_space = c.target_space = 'LOCAL'
            c.map_from = 'ROTATION'; c.map_to = 'ROTATION'; c.mix_mode_rot = 'ADD'
            c.from_min_x_rot = R(-30); c.from_max_x_rot = 0
            c.map_to_x_from = 'X'; c.map_to_y_from = 'Y'; c.map_to_z_from = 'Z'
            c.to_min_x_rot = R(-EXT[f][i - 1]); c.to_max_x_rot = 0
            if i == 1:
                c = pb.constraints.new('TRANSFORM'); c.name = "FanSpread"
                c.target = arm; c.subtarget = "Fan." + s; c.owner_space = c.target_space = 'LOCAL'
                c.map_from = 'ROTATION'; c.map_to = 'ROTATION'; c.mix_mode_rot = 'ADD'
                c.from_min_z_rot = 0; c.from_max_z_rot = R(30)
                ax = TAX if f == "Thumb" else "Z"
                c.map_to_x_from = c.map_to_y_from = c.map_to_z_from = 'Z'
                for a in "xyz":
                    setattr(c, "to_min_%s_rot" % a, 0); setattr(c, "to_max_%s_rot" % a, 0)
                setattr(c, "to_max_%s_rot" % ax.lower(), R(sg * SPR[f]))
bpy.ops.object.mode_set(mode='OBJECT')
for a in bpy.data.actions:
    arm.animation_data.action = a
    f0 = int(a.frame_range[0])
    for s in ("L", "R"):
        pb = P["Fan." + s]; pb.location = (0, 0, 0); pb.rotation_euler = (0, 0, 0)
        pb.keyframe_insert("location", frame=f0, group=pb.name); pb.keyframe_insert("rotation_euler", frame=f0, group=pb.name)
arm.animation_data.action = bpy.data.actions["Use"]
print("RESULT fan bones added; actions keyed", len(bpy.data.actions))
bpy.ops.wm.save_as_mainfile(filepath=OUTF); print("RESULT saved", OUTF)
