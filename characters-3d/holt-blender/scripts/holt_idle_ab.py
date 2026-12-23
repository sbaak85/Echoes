import bpy, math, os
from mathutils import Matrix, Vector, Quaternion
# Holt idle: 7 s (168 f @ 24 fps), seamless loop. Breathing x2, contrapposto weight shift,
# glance around. ab: ACTN=Idle_a (palm check) / VARB=1 Idle_b (no hand). v4: relaxed arms; right palm lifts once, eyes check it, lowers.
OUTF = os.environ.get("OUTF", r"I:\Codex\專案型\Echoes\characters-3d\holt-blender\Holt-v64-idle-ab.blend")
bpy.ops.wm.open_mainfile(filepath=os.environ.get("INF", r"I:\Codex\專案型\Echoes\characters-3d\holt-blender\Holt-v64.blend"))
ACTN = os.environ.get("ACTN", "Idle_a"); VARB = os.environ.get("VARB", "0") == "1"
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
o = bpy.data.objects["Holt_mesh"]; me = o.data
P = arm.pose.bones; B = arm.data.bones
for _a in [a for a in bpy.data.actions if a.name == ACTN]: bpy.data.actions.remove(_a)
for m in o.modifiers: m.show_viewport = False
upd = bpy.context.view_layer.update
E = lambda k, d: float(os.environ.get(k, d))

N = 168; FPS = 24
HEM = ["F_L", "L_F", "L_B", "B_L", "B_R", "R_B", "R_F", "F_R"]
KEYED = (["Hips", "Spine", "Chest", "Neck", "Head", "IK_Foot.L", "IK_Foot.R", "LeftToeBase", "RightToeBase",
          "IK_Hand.L", "IK_Hand.R", "Grip.L", "Grip.R", "LeftShoulder", "RightShoulder"]
         + ["Hem_%s%s" % (n, s) for n in HEM for s in ("_01", "_02")])
for n in ("Grip.L", "Grip.R"): P[n].rotation_mode = 'XYZ'

def ss(t): t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)
def lerp(a, b, t): return a + (b - a) * t
def env(t, t0, t1, r0, r1=None):
    """0 outside [t0,t1]; eases up over r0 s, down over r1 s."""
    r1 = r0 if r1 is None else r1
    return ss((t - t0) / r0) * (1 - ss((t - (t1 - r1)) / r1))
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

# strap grab target (armature rest space, right hand): palm on the padded front strap, fingers up/in
SX, SY, SZ = E("SX", "-0.135"), E("SY", "-0.225"), E("SZ", "1.40")
R_flip = Matrix(((0, 1, 0), (1, 0, 0), (0, 0, -1)))           # fingers down->up, palm side->back (toward chest)
R_strap = (Matrix.Rotation(math.radians(E("STILT", "-25")), 3, 'Y') @ Matrix.Rotation(math.radians(E("STW", "0")), 3, 'Z') @ R_flip)

act = bpy.data.actions.new(ACTN); act.use_fake_user = True
arm.animation_data.action = act
log = []
for fi in range(N + 1):
    t = (fi % N) / FPS; ph = (fi % N) / N; w = 2 * math.pi
    reset()
    # ---------- feet: relaxed, right foot a touch back, toes out
    place("IK_Foot.L", Vector((-0.012, 0.0, 0)), yaw=6)
    place("IK_Foot.R", Vector((0.014, 0.035, 0)), yaw=-9)
    # ---------- breathing (2 per 7 s), inhale = 1
    br = 0.5 - 0.5 * math.cos(2 * w * ph - 0.4)
    # ---------- weight shift: on left leg at start, drifts to right ~3.5 s, back
    ws = math.cos(w * ph)                       # +1 = weight left
    tug = 0.0                                   # (v2: strap tug removed)
    hm = env(t, 2.8, 5.0, E("HR","0.75"), 0.85)   # right palm lift envelope
    lk = env(t, 3.05, 4.85, 0.4, 0.55)            # eyes/head check the palm (slight lag)
    dx = 0.022 * ws
    roll = -2.2 * ws                            # unweighted hip drops
    dz = E("DZ0", "-0.003") - 0.004 * (1 - abs(ws)) + 0.0015 * br
    place("Hips", Vector((dx, 0.004 * ws, dz)), yaw=1.5 * ws, roll=roll, pitch=2)
    # ---------- spine: counter the hip roll, breathe, slight lean into the tug
    rot("Spine", 'Y', 1.6 * ws); rot("Chest", 'Y', 0.9 * ws)
    rot("Spine", 'Z', -1.0 * ws)
    rot("Spine", 'X', -0.6 + 0.5 * br); rot("Chest", 'X', -1.2 - 1.3 * br + 1.2 * tug)
    rot("Chest", 'Z', -2.0 * tug)
    # ---------- head: glance right (0.9-2.5 s), small look down-left (5.3-6.5 s), level otherwise
    g1 = env(t, 0.9, 2.6, 0.45, 0.6); g2 = env(t, 5.3, 6.6, 0.4, 0.5)
    if VARB:                                   # Idle_b: no palm check; glance left, later a small look down
        hm = 0.0; lk = 0.0
        g1 = -0.75 * env(t, 1.8, 3.7, 0.55, 0.65); g2 = 0.55 * env(t, 4.9, 6.3, 0.45, 0.55)
    look = E("LK","1.0") * lk
    rot("Neck", 'X', 1.2 - 0.4 * br + E("NX","5") * look); rot("Neck", 'Z', -6 * g1 + 4 * g2 + E("NZ","-4") * look)
    rot("Head", 'Z', -14 * g1 + 9 * g2 + E("HZ","-9") * look); rot("Head", 'X', 0.5 - 1.5 * g1 + 5 * g2 + E("HX","13") * look + 0.5 * br)
    rot("Head", 'Y', -1.5 * ws - 3 * g1 + 2 * g2)
    # ---------- shoulders: rise on inhale; right lifts with the tug, settles after
    for sd, sg in (("Left", 1), ("Right", -1)):
        rot(sd + "Shoulder", 'Y', sg * (0.8 * br + (2.5 * tug if sd == "Right" else 0)))
    # ---------- arms
    D = P["Chest"].matrix @ D0; D3 = D.to_3x3()
    tug_pull = tug * (0.5 - 0.5 * math.cos(w * max(0.0, min(1.0, (t - 3.3) / 0.9)))) * env(t, 3.2, 4.4, 0.1)   # one little pull down
    for sd, sg in (("Left", 1), ("Right", -1)):
        sway = math.sin(w * ph + (0.6 if sd == "Left" else 0.9)) * ws
        hk = hm if sd == "Right" else 0.0
        th_u = E("U0","0") + 1.5 * sway + 1.0 * br + E("UL","10") * hk     # +forward
        th_e = E("E0","10") + 2.0 * br + 1.5 * sway + E("EL","36") * hk
        abd = E("AB","4") + 1.0 * br - 2.0 * hk
        Ru = Matrix.Rotation(math.radians(-th_u), 3, 'X') @ Matrix.Rotation(math.radians(sg * abd), 3, 'Y')
        Re = Matrix.Rotation(math.radians(-th_e), 3, 'X')
        u0, f0 = ARM[sd]
        Wp = P[sd + "Arm"].head + D3 @ (Ru @ u0 + Ru @ Re @ f0)
        ik = "IK_Hand." + sd[0]; R0 = B[ik].matrix_local
        rm = (D3 @ R0.to_3x3()).to_4x4()
        P[ik].matrix = Matrix.Translation(Wp) @ rm; upd()
        ax = P[sd + "ForeArm"].matrix.to_3x3().col[0].normalized()
        rm = (Matrix.Rotation(math.radians(-E("WREL", "5") + E("WL","8") * hk), 3, ax) @ rm.to_3x3()).to_4x4()
        tw = P[sd + "ForeArm"].matrix.to_3x3().col[1].normalized()
        rm = (Matrix.Rotation(math.radians(E("SUP","-40") * hk), 3, tw) @ rm.to_3x3()).to_4x4()
        Mn = Matrix.Translation(Wp) @ rm
        if sd == "Right" and tug > 0:
            Sr = (D3 @ R_strap @ R0.to_3x3())
            goff = B["Grip.R"].head_local - B["RightHand"].head_local            # palm centre from the wrist (rest)
            Sp = D @ Vector((SX, SY, SZ - 0.035 * tug_pull)) - (D3 @ R_strap) @ goff
            q = rm.to_quaternion().slerp(Sr.to_quaternion(), tug)
            pos = Wp.lerp(Sp, tug)
            # lift the path a little so the hand arcs up in front of the body, not through the jacket
            pos = pos + D3 @ Vector((0, -0.06 * math.sin(math.pi * tug) * (1 - tug), 0))
            Mn = Matrix.Translation(pos) @ q.to_matrix().to_4x4()
        P[ik].matrix = Mn; upd()
    # ---------- fingers: relaxed curl; left fidgets (thumb rub ~1.6 s and ~6 s); right closes on the strap
    P["Grip.L"].rotation_euler = (math.radians(E("G0","8")), 0, 0)
    P["Grip.R"].rotation_euler = (math.radians(E("G0","8") - E("GO","5") * hm), 0, 0)
    # ---------- hems: barely move with the breath / weight
    for n in HEM:
        rot("Hem_%s_01" % n, 'X', 1.0 + 0.6 * br); rot("Hem_%s_02" % n, 'X', 1.5 + 0.8 * br)
    upd()
    log.append((fi + 1, round(knee_deg("Left"), 1), round(knee_deg("Right"), 1),
                round(max((P[s + "Hand"].head - P["IK_Hand." + s[0]].head).length for s in ("Left", "Right")) * 1000, 1)))
    for n in KEYED:
        pb = P[n]
        pb.keyframe_insert("location", frame=fi + 1, group=n)
        pb.keyframe_insert("rotation_euler" if pb.rotation_mode == 'XYZ' else "rotation_quaternion", frame=fi + 1, group=n)
print("RESULT knees L", min(r[1] for r in log), max(r[1] for r in log), "R", min(r[2] for r in log), max(r[2] for r in log), "hand ik err mm max", max(r[3] for r in log))
fcs = []
for l in act.layers:
    for st in l.strips:
        for cb in st.channelbags: fcs += list(cb.fcurves)
for fc in fcs:
    fc.modifiers.new('CYCLES')
    for k in fc.keyframe_points: k.interpolation = 'BEZIER'; k.handle_left_type = k.handle_right_type = 'AUTO'
    fc.update()
act.use_frame_range = True; act.frame_start = 1; act.frame_end = N; act.use_cyclic = True
sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = N; sc.render.fps = FPS
for m in o.modifiers: m.show_viewport = True
bpy.ops.wm.save_as_mainfile(filepath=OUTF); print("RESULT saved", OUTF)
