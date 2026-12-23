import bpy, math, os
from mathutils import Matrix, Vector, Quaternion
# Holt "Use": standing at a waist-high console, both forearms raised, hands working a panel.
# Not typing: one slow right-hand slide, a single left press, a right dial twist, a small reach,
# head mostly down on the panel with one glance up.
# v2: IK_Hand carries only the wrist-relative rotation (HandIK copies it in LOCAL space); pronation is
# shared with the new ForeArmTwist bones; elbow poles keyed slightly out.
# v5: fingers are alive: hand shapes (relax / two-finger / point / hold / open) blended per event with a
#     springy rise+release (~10% overshoot), small idle fidgets; thumb follows a little via Oppose/Fan.
# v4: built on the Grip/Fan/Oppose hand rig; index + middle out, ring + pinky tucked, thumb relaxed
#     (Fan/Oppose keyed at 0). Index/middle tap, lift, hook the dial, straighten on the reach.
# v3: per-finger keys on top of Grip (Grip at -20 = rest): open hand with a natural index->pinky cascade,
# light spread, thumb relaxed out; contact fingers curl a touch on press / dial. 6 s (144 f @ 24 fps) seamless loop.
OUTF = os.environ.get("OUTF", r"I:\Codex\專案型\Echoes\characters-3d\holt-blender\Holt-v64-use-v5.blend")
bpy.ops.wm.open_mainfile(filepath=os.environ.get("INF", r"I:\Codex\專案型\Echoes\characters-3d\holt-blender\Holt-v64-thumb-demo.blend"))
ACTN = os.environ.get("ACTN", "Use")
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
o = bpy.data.objects["Holt_mesh"]
P = arm.pose.bones; B = arm.data.bones
for _a in [a for a in bpy.data.actions if a.name == ACTN]: bpy.data.actions.remove(_a)
for m in o.modifiers: m.show_viewport = False
upd = bpy.context.view_layer.update
E = lambda k, d: float(os.environ.get(k, d))

N = int(E("N", "144")); FPS = 24
HEM = ["F_L", "L_F", "L_B", "B_L", "B_R", "R_B", "R_F", "F_R"]
KEYED = (["Hips", "Spine", "Chest", "Neck", "Head", "IK_Foot.L", "IK_Foot.R", "LeftToeBase", "RightToeBase",
          "IK_Hand.L", "IK_Hand.R", "Grip.L", "Grip.R", "LeftShoulder", "RightShoulder",
          "IK_Elbow.L", "IK_Elbow.R", "LeftForeArmTwist", "RightForeArmTwist", "Fan.L", "Fan.R", "Oppose.L", "Oppose.R"]
         + ["Hem_%s%s" % (n, s) for n in HEM for s in ("_01", "_02")])
FING = ["%s%s%d" % (s_, f, i) for s_ in ("Left", "Right") for f in ("Thumb", "Index", "Middle", "Ring", "Pinky") for i in (1, 2, 3)]
KEYED += FING
for n in ("Grip.L", "Grip.R", "Fan.L", "Fan.R", "Oppose.L", "Oppose.R"): P[n].rotation_mode = 'XYZ'
# relaxed open hand: (MCP, PIP, DIP) curl in degrees, spread at MCP (+ = away from middle finger)
def ss(t): t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)
def env(t, t0, t1, r0, r1=None):
    r1 = r0 if r1 is None else r1
    return ss((t - t0) / r0) * (1 - ss((t - (t1 - r1)) / r1))
def bump(t, t0, t1):
    """one smooth 0->1->0 hump over [t0,t1]"""
    if t <= t0 or t >= t1: return 0.0
    return 0.5 - 0.5 * math.cos(2 * math.pi * (t - t0) / (t1 - t0))
SH = {  # (MCP, PIP, DIP) per finger; thumb row = (T1, T2, T3); extras: oppose deg, fan extend, fan spread
    "relax": {"Index": (8, 10, 7), "Middle": (10, 12, 8), "Ring": (14, 18, 11), "Pinky": (17, 21, 13), "Thumb": (6, 10, 10), "opp": 0, "ext": 0, "spr": 3},
    "two":   {"Index": (4, 4, 3), "Middle": (6, 6, 4), "Ring": (22, 28, 16), "Pinky": (26, 32, 18), "Thumb": (10, 16, 12), "opp": 6, "ext": 0, "spr": 0},
    "point": {"Index": (2, 3, 2), "Middle": (18, 24, 14), "Ring": (24, 30, 17), "Pinky": (28, 34, 19), "Thumb": (10, 18, 14), "opp": 7, "ext": 0, "spr": 0},
    "hold":  {"Index": (30, 36, 20), "Middle": (34, 38, 21), "Ring": (38, 40, 22), "Pinky": (42, 42, 23), "Thumb": (12, 22, 16), "opp": 12, "ext": 0, "spr": 2},
    "open":  {"Index": (0, 2, 2), "Middle": (0, 2, 2), "Ring": (2, 4, 3), "Pinky": (4, 6, 4), "Thumb": (2, 4, 4), "opp": 0, "ext": -6, "spr": 10},
}
FN = ("Thumb", "Index", "Middle", "Ring", "Pinky")
def spring(x):
    """0 -> 1 with a quick rise and ~10% overshoot that settles; 0 for x<=0, exactly 1 for x>=1."""
    if x <= 0: return 0.0
    if x >= 1: return 1.0
    return (1 - math.exp(-5 * x) * math.cos(7 * x)) + math.exp(-5.0) * math.cos(7.0) * x   # ends exactly at 1
def envS(t, t0, t1, r0, r1):
    """springy hold: rises over r0 from t0, releases over r1 ending at t1 (release overshoots past 0 a touch)."""
    return spring((t - t0) / r0) - spring((t - (t1 - r1)) / r1)
def hand(sd, wts, dip=0.0, wig=None):
    """blend shapes (relax is the base; wts = {shape: weight}); dip = extra MCP flex on index(+middle) for a tap."""
    sg = 1 if sd == "Left" else -1
    tot = {f: list(SH["relax"][f]) for f in FN}; ex = {k: SH["relax"][k] for k in ("opp", "ext", "spr")}
    for nm, wv in wts.items():
        for f in FN:
            for i in range(3): tot[f][i] += wv * (SH[nm][f][i] - SH["relax"][f][i])
        for k in ex: ex[k] += wv * (SH[nm][k] - SH["relax"][k])
    tot["Index"][0] += dip; tot["Index"][1] -= 0.25 * dip
    tot["Middle"][0] += 0.5 * dip * wts.get("two", 0)
    for f, dv in (wig or {}).items():
        tot[f][0] += dv; tot[f][1] += 0.6 * dv
    for f in FN:
        for i in (1, 2, 3):
            P["%s%s%d" % (sd, f, i)].rotation_quaternion = Quaternion((1, 0, 0), math.radians(tot[f][i - 1]))
    P["Fan." + sd[0]].rotation_euler = (math.radians(ex["ext"]), 0, math.radians(max(0.0, ex["spr"])))
    P["Oppose." + sd[0]].rotation_euler = (math.radians(max(0.0, ex["opp"])), 0, 0)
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
for fi in FR:
    t = (fi % N) / FPS; ph = (fi % N) / N; w = 2 * math.pi
    reset()
    # ---------- events (seconds)
    sl = bump(t, 0.3, 1.9)                 # right hand slides out to the right and back
    pr = bump(t, 1.9, 2.5)                 # left hand: one press
    dl = env(t, 2.7, 4.3, 0.35, 0.45)      # right hand on a dial
    dt = math.sin(math.pi * max(0.0, min(1.0, (t - 2.95) / 1.0))) * (1 if 2.95 < t < 3.95 else 0)  # twist and back
    rc = bump(t, 4.4, 5.6)                 # left hand reaches up/forward to a far control
    up = env(t, 3.5, 4.6, 0.3, 0.45)       # glance up at a screen
    br = 0.5 - 0.5 * math.cos(2 * w * ph - 0.4)  # 2 breaths
    ws = math.cos(w * ph)                  # tiny weight shift
    # ---------- feet: square to the console, shoulder width
    place("IK_Foot.L", Vector((-0.02, 0.0, 0)), yaw=5)
    place("IK_Foot.R", Vector((0.02, 0.012, 0)), yaw=-6)
    # ---------- hips: a little back, chest over the console
    place("Hips", Vector((0.012 * ws - 0.006 * sl, 0.012, E("DZ0", "-0.006") + 0.0015 * br)), yaw=0.8 * ws - 1.2 * sl, roll=-1.2 * ws, pitch=2)
    rot("Spine", 'Y', 0.9 * ws); rot("Spine", 'X', -E("LEAN", "4") * 0.5 + 0.4 * br)
    rot("Chest", 'X', -E("LEAN", "4") - 0.9 * br - 1.5 * rc); rot("Chest", 'Z', -2.0 * sl + 1.5 * rc + 1.0 * dl)
    # ---------- head: looks down at the panel, follows the active hand, one glance up
    rot("Neck", 'X', E("NX", "16") - 7 * up); rot("Neck", 'Z', -4 * sl + 3 * rc - 2 * dl)
    rot("Head", 'X', E("HX", "14") - 11 * up + 0.4 * br); rot("Head", 'Z', -7 * sl + 5 * rc - 3 * dl + 2 * pr)
    for sd, sg in (("Left", 1), ("Right", -1)):
        rot(sd + "Shoulder", 'Y', sg * (0.6 * br + (1.5 * rc if sd == "Left" else 0.8 * sl)))
    # ---------- arms: FK guess (chest space) -> IK targets, then per-event offsets
    D = P["Chest"].matrix @ D0; D3 = D.to_3x3()
    for sd, sg in (("Left", 1), ("Right", -1)):
        L = sd == "Left"
        th_u = E("U0", "25") + 0.8 * br
        th_e = E("E0", "62")
        abd = E("AB", "6")
        ir = E("IR", "-20")                    # internal rotation: forearms swing in toward the midline
        u0, f0 = ARM[sd]
        Rir = Matrix.Rotation(math.radians(sg * -ir), 3, u0.normalized())
        Ru = Matrix.Rotation(math.radians(-th_u), 3, 'X') @ Matrix.Rotation(math.radians(sg * abd), 3, 'Y') @ Rir
        Re = Matrix.Rotation(math.radians(-th_e), 3, 'X')
        Rf = Ru @ Re                         # forearm orientation from rest
        Wp = P[sd + "Arm"].head + D3 @ (Ru @ u0 + Rf @ f0)
        # event offsets (chest space: +X = character's left, -Y = forward, +Z = up)
        off = Vector((0, 0, 0))
        if L:
            off += Vector((0.0, 0.0, -0.016)) * pr
            off += Vector((-0.02, -0.07, 0.06)) * rc
        else:
            off += Vector((-0.085, -0.01, 0.006)) * sl
            off += Vector((0.0, -0.025, 0.004)) * dl
        off += Vector((0, 0, 0.003 * br))
        Wp = Wp + D3 @ off
        ik = "IK_Hand." + sd[0]; R0 = B[ik].matrix_local.to_3x3()
        place("IK_Elbow." + sd[0], D3 @ Vector((sg * E("PX", "0.12"), 0, E("PZ", "-0.05"))))
        P[ik].matrix = Matrix.Translation(Wp) @ (D3 @ R0).to_4x4(); upd()      # position only
        tw = sg * (E("PRON", "-55") + (dt * E("DIAL", "28") if not L else 0) + (8 * rc if L else 0))
        fl = sg * (E("WF", "12") + (10 * pr if L else 0) - (6 * sl if not L else 0) + (-8 * rc if L else 0))
        dv = E("DEV", "0")
        q = Quaternion((0, 1, 0), math.radians(tw)) @ Quaternion((0, 0, 1), math.radians(fl)) @ Quaternion((1, 0, 0), math.radians(dv))
        P[ik].rotation_quaternion = q
        P[sd + "ForeArmTwist"].rotation_quaternion = Quaternion((0, 1, 0), math.radians(-tw * E("TWK", "1.0")))
        upd()
    # ---------- fingers: loose working curl; closes on the dial, opens a touch for the press
    P["Grip.L"].rotation_euler = (math.radians(-20), 0, 0); P["Grip.R"].rotation_euler = (math.radians(-20), 0, 0)
    # ---- right hand: two fingers for the slide, closes on the dial, idle double-tap while waiting
    r_two = envS(t, 0.15, 1.95, 0.35, 0.4)
    r_hold = envS(t, 2.6, 4.35, 0.3, 0.35)
    r_tap = 7 * (bump(t, 4.85, 5.1) + 0.8 * bump(t, 5.15, 5.4))
    hand("Right", {"two": r_two, "hold": r_hold}, dip=r_tap + 4 * sl)
    # ---- left hand: idle lift of middle+ring, point + press, opens on the reach then a pointed tap at the far control
    l_pt = envS(t, 1.6, 2.75, 0.3, 0.35) + envS(t, 4.85, 5.75, 0.25, 0.4)
    l_open = envS(t, 4.35, 5.0, 0.3, 0.3)
    l_dip = 16 * pr + 12 * bump(t, 5.0, 5.35)
    fid = {"Middle": -5 * bump(t, 0.7, 1.15), "Ring": -4 * bump(t, 0.8, 1.25)}
    hand("Left", {"point": l_pt, "open": l_open}, dip=l_dip, wig=fid)
    upd()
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
