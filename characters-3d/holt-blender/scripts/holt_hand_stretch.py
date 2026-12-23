import bpy, math, os
from mathutils import Matrix, Vector, Quaternion
# Holt "HandStretch": both hands up in front of the chest, palms to camera: relax -> fist -> wide open
# stretch (Fan extend+spread) -> finger roll pinky->index -> relax. 5.5 s (132 f) loop, for close-up checks.
# (base utilities from holt_use_v3) Holt "Use": standing at a waist-high console, both forearms raised, hands working a panel.
# Not typing: one slow right-hand slide, a single left press, a right dial twist, a small reach,
# head mostly down on the panel with one glance up.
# v2: IK_Hand carries only the wrist-relative rotation (HandIK copies it in LOCAL space); pronation is
# shared with the new ForeArmTwist bones; elbow poles keyed slightly out.
# v3: per-finger keys on top of Grip (Grip at -20 = rest): open hand with a natural index->pinky cascade,
# light spread, thumb relaxed out; contact fingers curl a touch on press / dial. 6 s (144 f @ 24 fps) seamless loop.
OUTF = os.environ.get("OUTF", r"I:\Codex\專案型\Echoes\characters-3d\holt-blender\Holt-v64-hands.blend")
bpy.ops.wm.open_mainfile(filepath=os.environ.get("INF", r"I:\Codex\專案型\Echoes\characters-3d\holt-blender\Holt-v64-fan.blend"))
ACTN = os.environ.get("ACTN", "HandStretch")
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
o = bpy.data.objects["Holt_mesh"]
P = arm.pose.bones; B = arm.data.bones
for _a in [a for a in bpy.data.actions if a.name == ACTN]: bpy.data.actions.remove(_a)
for m in o.modifiers: m.show_viewport = False
upd = bpy.context.view_layer.update
E = lambda k, d: float(os.environ.get(k, d))

N = int(E("N", "132")); FPS = 24
HEM = ["F_L", "L_F", "L_B", "B_L", "B_R", "R_B", "R_F", "F_R"]
KEYED = (["Hips", "Spine", "Chest", "Neck", "Head", "IK_Foot.L", "IK_Foot.R", "LeftToeBase", "RightToeBase",
          "IK_Hand.L", "IK_Hand.R", "Grip.L", "Grip.R", "LeftShoulder", "RightShoulder",
          "IK_Elbow.L", "IK_Elbow.R", "LeftForeArmTwist", "RightForeArmTwist", "Fan.L", "Fan.R"]
         + ["Hem_%s%s" % (n, s) for n in HEM for s in ("_01", "_02")])
FING = ["%s%s%d" % (s_, f, i) for s_ in ("Left", "Right") for f in ("Thumb", "Index", "Middle", "Ring", "Pinky") for i in (1, 2, 3)]
KEYED += FING
for n in ("Grip.L", "Grip.R", "Fan.L", "Fan.R"): P[n].rotation_mode = 'XYZ'
# relaxed open hand: (MCP, PIP, DIP) curl in degrees, spread at MCP (+ = away from middle finger)
CURL = {"Index": (E("CI1", "8"), 12, 8), "Middle": (E("CM1", "11"), 15, 9), "Ring": (14, 18, 11), "Pinky": (17, 21, 13), "Thumb": (4, 8, 10)}
SPREAD = {"Index": E("SPI", "6"), "Middle": 0.0, "Ring": -E("SPR", "4"), "Pinky": -E("SPP", "9"), "Thumb": E("SPT", "10")}
def fingers(sd, extra, press=0.0):
    """extra = additional curl on all fingers (deg), press = index/middle straighten for a touch."""
    sg = 1 if sd == "Left" else -1
    for f in ("Thumb", "Index", "Middle", "Ring", "Pinky"):
        for i in (1, 2, 3):
            c = CURL[f][i - 1] + extra * (0.6 if i == 1 else 1.0)
            if f in ("Index", "Middle"): c -= press * (6 if i == 1 else 8)
            q = Quaternion((1, 0, 0), math.radians(E("CSG", "1") * c))
            if i == 1: q = Quaternion((0, 0, 1), math.radians(E("SSG", "1") * sg * SPREAD[f])) @ q
            P["%s%s%d" % (sd, f, i)].rotation_quaternion = q

def ss(t): t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)
def env(t, t0, t1, r0, r1=None):
    r1 = r0 if r1 is None else r1
    return ss((t - t0) / r0) * (1 - ss((t - (t1 - r1)) / r1))
def bump(t, t0, t1):
    """one smooth 0->1->0 hump over [t0,t1]"""
    if t <= t0 or t >= t1: return 0.0
    return 0.5 - 0.5 * math.cos(2 * math.pi * (t - t0) / (t1 - t0))
def reset():
    for n in KEYED: P[n].matrix_basis = Matrix.Identity(4)
    upd()
def place(n, d=Vector(), yaw=0, roll=0, pitch=0):
    R = B[n].matrix_local.copy(); h = R.to_translation()
    rt = Matrix.Rotation(math.radians(yaw), 4, 'Z') @ Matrix.Rotation(math.radians(roll), 4, 'Y') @ Matrix.Rotation(math.radians(pitch), 4, 'X')
    P[n].matrix = Matrix.Translation(d + h) @ rt @ Matrix.Translation(-h) @ R; upd()
def rot(n, axis, deg):
    M = P[n].matrix.copy(); h = M.to_translation()
    P[n].matrix = Matrix.Translation(h) @ Matrix.Rotation(math.radians(deg), 4, axis) @ Matrix.Translation(-h) @ M; upd()
def knee_deg(sd):
    t = P[sd + "Leg"].head - P[sd + "UpLeg"].head; c = P[sd + "Foot"].head - P[sd + "Leg"].head
    return math.degrees(t.angle(c))

ARM = {}
for sd in ("Left", "Right"):
    S0 = B[sd + "Arm"].head_local; E0 = B[sd + "ForeArm"].head_local; W0 = B[sd + "Hand"].head_local
    ARM[sd] = (E0 - S0, W0 - E0)
D0 = B["Chest"].matrix_local.inverted()

act = bpy.data.actions.new(ACTN); act.use_fake_user = True
arm.animation_data.action = act
FR = [int(x) for x in os.environ.get("ONLY", "").split(",") if x] or list(range(N + 1))
log = []

def key(t, pts):
    """piecewise smoothstep through (time, value) points"""
    if t <= pts[0][0]: return pts[0][1]
    for (t0, v0), (t1, v1) in zip(pts, pts[1:]):
        if t <= t1: return v0 + (v1 - v0) * ss((t - t0) / (t1 - t0))
    return pts[-1][1]
for fi in FR:
    t = (fi % N) / FPS; ph = (fi % N) / N; w = 2 * math.pi
    reset()
    br = 0.5 - 0.5 * math.cos(2 * w * ph - 0.4)
    grip = key(t, [(0, -6), (0.5, -6), (1.15, 62), (1.6, 62), (1.95, -20), (4.6, -20), (5.2, -6)])
    ext = key(t, [(0, 0), (1.6, 0), (2.0, -30), (2.7, -30), (3.0, -8), (4.6, -8), (5.2, 0)])
    spr = key(t, [(0, 4), (1.6, 0), (2.0, 30), (2.7, 30), (3.0, 10), (4.6, 10), (5.2, 4)])
    wr = key(t, [(0, 0), (1.15, 6), (1.95, -10), (2.7, -10), (3.0, 0)])          # wrist cocks back on the stretch
    place("IK_Foot.L", Vector((-0.02, 0.0, 0)), yaw=5); place("IK_Foot.R", Vector((0.02, 0.012, 0)), yaw=-6)
    place("Hips", Vector((0, 0.008, -0.004 + 0.0015 * br)), pitch=1.5)
    rot("Spine", 'X', 0.3 * br); rot("Chest", 'X', -1.0 - 0.9 * br)
    rot("Neck", 'X', E("NX", "8")); rot("Head", 'X', E("HX", "8") + 0.4 * br)
    D = P["Chest"].matrix @ D0; D3 = D.to_3x3()
    for sd, sg in (("Left", 1), ("Right", -1)):
        L_ = sd == "Left"
        th_u = E("U0", "18") + 0.6 * br; th_e = E("E0", "118"); abd = E("AB", "12"); ir = E("IR", "-6")
        u0, f0 = ARM[sd]
        Rir = Matrix.Rotation(math.radians(sg * -ir), 3, u0.normalized())
        Ru = Matrix.Rotation(math.radians(-th_u), 3, 'X') @ Matrix.Rotation(math.radians(sg * abd), 3, 'Y') @ Rir
        Rf = Ru @ Matrix.Rotation(math.radians(-th_e), 3, 'X')
        Wp = P[sd + "Arm"].head + D3 @ (Ru @ u0 + Rf @ f0)
        ik = "IK_Hand." + sd[0]; R0 = B[ik].matrix_local.to_3x3()
        place("IK_Elbow." + sd[0], D3 @ Vector((sg * E("PX", "0.12"), 0, E("PZ", "-0.05"))))
        P[ik].matrix = Matrix.Translation(Wp) @ (D3 @ R0).to_4x4(); upd()
        tw = sg * E("TW", "-80")
        fl = sg * (E("WF", "0") + wr)
        P[ik].rotation_quaternion = Quaternion((0, 1, 0), math.radians(tw)) @ Quaternion((0, 0, 1), math.radians(fl))
        P[sd + "ForeArmTwist"].rotation_quaternion = Quaternion((0, 1, 0), math.radians(-tw))
        upd()
        P["Grip." + sd[0]].rotation_euler = (math.radians(grip), 0, 0)
        P["Fan." + sd[0]].rotation_euler = (math.radians(ext), 0, math.radians(spr))
        # finger roll: pinky -> index curl in and out, offset per finger (both hands, left slightly later)
        for k, f in enumerate(("Pinky", "Ring", "Middle", "Index")):
            t0 = 3.05 + 0.16 * k + (0.08 if L_ else 0)
            c = 70 * bump(t, t0, t0 + 0.75)
            for i in (1, 2, 3):
                P["%s%s%d" % (sd, f, i)].rotation_quaternion = Quaternion((1, 0, 0), math.radians(c * (0.7, 1.0, 0.8)[i - 1]))
        tc = 30 * bump(t, 3.85, 4.55)
        P[sd + "Thumb2"].rotation_quaternion = Quaternion((1, 0, 0), math.radians(tc))
        P[sd + "Thumb3"].rotation_quaternion = Quaternion((1, 0, 0), math.radians(tc * 1.2))
    for n in HEM:
        rot("Hem_%s_01" % n, 'X', 1.0 + 0.5 * br); rot("Hem_%s_02" % n, 'X', 1.5 + 0.6 * br)
    upd()
    log.append((fi + 1, round(knee_deg("Left"), 1), round(knee_deg("Right"), 1),
                round(max((P[s + "Hand"].head - P["IK_Hand." + s[0]].head).length for s in ("Left", "Right")) * 1000, 1)))
    for n in KEYED:
        pb = P[n]
        pb.keyframe_insert("location", frame=fi + 1, group=n)
        pb.keyframe_insert("rotation_euler" if pb.rotation_mode == 'XYZ' else "rotation_quaternion", frame=fi + 1, group=n)
print("RESULT knees L", min(r[1] for r in log), max(r[1] for r in log), "R", min(r[2] for r in log), max(r[2] for r in log), "hand ik err mm max", max(r[3] for r in log))
print("RESULT ik err per frame", [r[3] for r in log][::12])
fcs = []
for l in act.layers:
    for st in l.strips:
        for cb in st.channelbags: fcs += list(cb.fcurves)
for fc in fcs:
    if len(FR) > 20: fc.modifiers.new('CYCLES')
    for k in fc.keyframe_points: k.interpolation = 'BEZIER'; k.handle_left_type = k.handle_right_type = 'AUTO'
    fc.update()
act.use_frame_range = True; act.frame_start = 1; act.frame_end = N; act.use_cyclic = True
sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = N; sc.render.fps = FPS
for m in o.modifiers: m.show_viewport = True
bpy.ops.wm.save_as_mainfile(filepath=OUTF); print("RESULT saved", OUTF)
