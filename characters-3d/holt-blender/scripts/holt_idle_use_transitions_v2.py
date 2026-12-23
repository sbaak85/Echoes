import bpy, math, os, re
from mathutils import Quaternion, Matrix, Vector
# v2: left/right hands offset in time (right leads going in, left leads coming out).
# Idle_b <-> Use transitions (~0.6 s). Frame 1 = source pose, last frame = target pose (same convention as gait transitions).
# Idle side keeps playing (breathing continuity); Use side is its loop-start pose. Body leads, arms follow with an arc
# in front of the thigh and a slight settle, fingers last on the way in / first on the way out.
HB = "I:/Codex/專案型/Echoes/characters-3d/holt-blender/"
INF = os.environ.get("INF", HB + "Holt-v64-all-v3.blend"); OUTF = os.environ.get("OUTF", HB + "Holt-v64-all-v5.blend")
F_IN = int(os.environ.get("F_IN", "16")); F_OUT = int(os.environ.get("F_OUT", "14"))
ARC = float(os.environ.get("ARC", "0.05")); LIFT = float(os.environ.get("LIFT", "0.012"))
bpy.ops.wm.open_mainfile(filepath=INF)
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]; P = arm.pose.bones
sc = bpy.context.scene; upd = bpy.context.view_layer.update
for n in ("Idle_to_Use", "Use_to_Idle"):
    if n in bpy.data.actions: bpy.data.actions.remove(bpy.data.actions[n])
def fcs(act):
    out = {}
    for l in act.layers:
        for st in l.strips:
            for cb in st.channelbags:
                for fc in cb.fcurves: out[(fc.data_path, fc.array_index)] = fc
    return out
def ss(t): t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)
def seg(x, a, b): return max(0.0, min(1.0, (x - a) / (b - a)))
def bump2(x, a, b): u = seg(x, a, b); return math.sin(math.pi * u) ** 2 if 0 < u < 1 else 0.0
ARMB = re.compile(r'^(IK_Hand|IK_Elbow|.*ForeArmTwist|LeftShoulder|RightShoulder)')
FINB = re.compile(r'^(Grip|Fan|Oppose|.*(Thumb|Index|Middle|Ring|Pinky)\d)')
def group(bn):
    if bn in ("IK_Foot.R", "RightToeBase"): return "step"
    g = "fin" if FINB.match(bn) else ("arm" if ARMB.match(bn) else "body")
    if g == "body": return g
    return g + (".L" if (bn.startswith("Left") or bn.endswith(".L")) else ".R")
# weight curves per group, x in [0,1]
LAG = float(os.environ.get("LAG", "0.18"))                   # fraction of the transition (~3 frames)
W_IN = {"body": lambda x: ss(seg(x, 0.0, 0.80)),                # right hand leads, left follows
        "arm.R": lambda x: ss(seg(x, 0.0, 1 - LAG)) + 0.045 * bump2(x, 0.55, 0.95),
        "arm.L": lambda x: ss(seg(x, LAG, 1.0)) + 0.04 * bump2(x, 0.70, 1.0),
        "fin.R": lambda x: ss(seg(x, 0.30, 0.90)),
        "fin.L": lambda x: ss(seg(x, 0.45, 1.0)),
        "step": lambda x: ss(seg(x, 0.12, 0.62))}                # right foot steps up to the console
W_OUT = {"fin.L": lambda x: ss(seg(x, 0.0, 0.45)),               # left hand lets go first
         "fin.R": lambda x: ss(seg(x, 0.12, 0.60)),
         "arm.L": lambda x: ss(seg(x, 0.0, 1 - LAG)) + 0.035 * bump2(x, 0.62, 0.95),
         "arm.R": lambda x: ss(seg(x, LAG, 1.0)) + 0.03 * bump2(x, 0.78, 1.0),
         "body": lambda x: ss(seg(x, 0.12, 1.0)),
         "step": lambda x: ss(seg(x, 0.32, 0.86))}
def build(name, src, dst, F, W, src_live, dst_live):
    """src_live/dst_live: (action, loop_len) evaluated continuing / pre-rolling, else static at frame 1"""
    FA, FB = fcs(bpy.data.actions[src]), fcs(bpy.data.actions[dst])
    NA = int(bpy.data.actions[src].frame_range[1]); NB = int(bpy.data.actions[dst].frame_range[1])
    act = bpy.data.actions.new(name); act.use_fake_user = True; arm.animation_data.action = act
    bones = {}
    for (dp, ix) in set(FA) | set(FB):
        m = re.match(r'pose\.bones\["(.+?)"\]\.(\w+)', dp)
        if m and m.group(1) in P: bones.setdefault(m.group(1), set()).add(m.group(2))
    def val(FX, dp, i, fr, d):
        fc = FX.get((dp, i)); return d if fc is None else fc.evaluate(fr)
    # forward axis (armature space) from rest feet
    fwd = (P["LeftToeBase"].bone.head_local - P["LeftFoot"].bone.head_local); fwd.z = 0; fwd.normalize()
    for f in range(F + 1):
        x = f / F
        fa = (1 + f) if src_live else 1                         # source keeps playing from its loop start
        fb = (1 + ((f - F) % NB)) if dst_live else 1             # target pre-rolls into its loop start
        for bn, props in bones.items():
            w = W[group(bn)](x); pb = P[bn]
            for pr in props:
                dp = 'pose.bones["%s"].%s' % (bn, pr)
                n = 4 if pr == "rotation_quaternion" else 3
                d = [1, 0, 0, 0] if pr == "rotation_quaternion" else ([1, 1, 1] if pr == "scale" else [0, 0, 0])
                va = [val(FA, dp, i, fa, d[i]) for i in range(n)]; vb = [val(FB, dp, i, fb, d[i]) for i in range(n)]
                if pr == "rotation_quaternion":
                    qa, qb = Quaternion(va), Quaternion(vb)
                    if qa.dot(qb) < 0: qb.negate()
                    if w <= 1: v = qa.slerp(qb, w)
                    else: v = qa.slerp(qb, 1.0); v = (qa.rotation_difference(qb)); v = qb @ Quaternion(v.axis, v.angle * (w - 1))
                    v.normalize(); pb.rotation_quaternion = v
                else:
                    setattr(pb, pr, [va[i] + (vb[i] - va[i]) * w for i in range(n)])
        upd()
        for sd in ("L", "R"):                                   # arc the hand forward, clear of the thigh
            ik = P["IK_Hand." + sd]; wa = min(1.0, W["arm." + sd](x))
            off = fwd * (ARC * math.sin(math.pi * wa))
            ik.matrix = Matrix.Translation(off) @ ik.matrix
        lift = LIFT * math.sin(math.pi * W["step"](x))           # small foot lift instead of sliding
        P["IK_Foot.R"].matrix = Matrix.Translation((0, 0, lift)) @ P["IK_Foot.R"].matrix
        upd()
        for bn, props in bones.items():
            for pr in props: P[bn].keyframe_insert(pr, frame=f + 1, group=bn)
    for fc in fcs(act).values():
        for k in fc.keyframe_points: k.interpolation = 'BEZIER'
    act.use_frame_range = True; act.frame_start = 1; act.frame_end = F + 1
    # checks: knee angles + foot drift
    kn = []; drift = 0
    sc.frame_set(1); f0 = {s: P[s + "Foot"].head.copy() for s in ("Left", "Right")}
    hz = []
    for f in range(1, F + 2):
        sc.frame_set(f)
        for s in ("Left", "Right"):
            a = P[s + "UpLeg"].head; k = P[s + "Leg"].head; t = P[s + "Foot"].head
            kn.append(round(180 - math.degrees((a - k).angle(t - k)), 1)); drift = max(drift, (P[s + "Foot"].head - f0[s]).length)
        hz.append(round(P["IK_Hand.R"].head.z, 3))
    print("RESULT", name, "frames", F + 1, "knee", min(kn), max(kn), "footdrift_mm", round(drift * 1000, 1), "handR_z", hz[::3])
for a in ("Idle_b", "Use"): print("RANGE", a, tuple(bpy.data.actions[a].frame_range))
build("Idle_to_Use", "Idle_b", "Use", F_IN, W_IN, True, False)
build("Use_to_Idle", "Use", "Idle_b", F_OUT, W_OUT, False, True)
arm.animation_data.action = bpy.data.actions["Use"]
bpy.ops.wm.save_as_mainfile(filepath=OUTF); print("RESULT saved", OUTF)
