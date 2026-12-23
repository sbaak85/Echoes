import bpy, math, os
import os
from mathutils import Matrix, Vector
bpy.ops.wm.open_mainfile(filepath=r"I:\Codex\專案型\Echoes\characters-3d\holt-blender\Holt-v57.blend")
for _a in [a for a in bpy.data.actions if a.name.startswith("Walk")]: bpy.data.actions.remove(_a)
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
o = bpy.data.objects["Holt_mesh"]; me = o.data
mats = [m.name for m in me.materials]
P = arm.pose.bones; B = arm.data.bones
idle = arm.animation_data.action
if idle: idle.use_fake_user = True
arm.animation_data.action = None
for m in o.modifiers: m.show_viewport = False          # armature-only evaluation while solving
upd = bpy.context.view_layer.update

import os
WRF = float(os.environ.get("WRF", "1")); WSG = float(os.environ.get("WSG", "-1")); WOFF = float(os.environ.get("W0", "25")); WL = float(os.environ.get("WL", "12")); WDR = float(os.environ.get("WDR", "6")); G0 = float(os.environ.get("G0", "5")); GA = float(os.environ.get("GA", "20")); GRIP = {"Left": 0.0, "Right": 0.0}
SWW = float(os.environ.get("SWW", "0.5"))
HSP = float(os.environ.get("HSP", "-22")); SK = float(os.environ.get("SK", "8")); BL = float(os.environ.get("BL", "0"))
TCAP = float(os.environ.get("TCAP", "58")); N = int(os.environ.get("NF", "21")); OV = float(os.environ.get("OV", "1.3")); ARMA = float(os.environ.get("ARM", "28")); ELB = float(os.environ.get("ELB", "8")); BA = float(os.environ.get("BA", "1.3")); PS = float(os.environ.get("PS", "0.52"))                                    # frames per cycle, stance fraction
HEM = ["F_L", "L_F", "L_B", "B_L", "B_R", "R_B", "R_F", "F_R"]
KEYED = (["Hips", "Spine", "Chest", "Neck", "Head", "IK_Foot.L", "IK_Foot.R", "LeftToeBase", "RightToeBase",
          "IK_Hand.L", "IK_Hand.R", "Grip.L", "Grip.R"] + ["Hem_%s%s" % (n, s) for n in HEM for s in ("_01", "_02")])

def ss(t): t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)
def lerp(a, b, t): return a + (b - a) * t
def reset():
    for n in KEYED: P[n].matrix_basis = Matrix.Identity(4)
    upd()
def place(n, d=Vector(), yaw=0, roll=0, pitch=0):
    R = B[n].matrix_local.copy(); h = R.to_translation()
    rot = Matrix.Rotation(math.radians(yaw), 4, 'Z') @ Matrix.Rotation(math.radians(roll), 4, 'Y') @ Matrix.Rotation(math.radians(pitch), 4, 'X')
    P[n].matrix = Matrix.Translation(d + h) @ rot @ Matrix.Translation(-h) @ R; upd()
def rot(n, axis, deg):
    M = P[n].matrix.copy(); h = M.to_translation()
    P[n].matrix = Matrix.Translation(h) @ Matrix.Rotation(math.radians(deg), 4, axis) @ Matrix.Translation(-h) @ M; upd()

# ---- foot landmarks (rest, armature space)
FOOT = {}
for side, sg, s in (("Left", 1, "L"), ("Right", -1, "R")):
    vs = set()
    for p in me.polygons:
        if mats[p.material_index] == "WedgeSole": vs.update(p.vertices)
    sole = [me.vertices[i].co.copy() for i in vs if me.vertices[i].co.x * sg > 0.03]
    low = [c for c in sole if c.z < 0.012]
    heel = max(low, key=lambda c: c.y); toe = min(sole, key=lambda c: c.y)
    bh = B[side + "ToeBase"].head_local
    ball = Vector((bh.x, bh.y, min(c.z for c in sole if abs(c.y - bh.y) < 0.01)))
    FOOT[s] = dict(heel=heel, ball=ball, toe=toe, foot=side + "Foot", tb=side + "ToeBase", ik="IK_Foot." + s, dx=-0.025 * sg)
def wpt(s, key):
    """foot landmark from the IK target transform (independent of whether the leg reaches)."""
    f = FOOT[s]; ik = f["ik"]
    M = P[ik].matrix @ B[ik].matrix_local.inverted()
    if key != "toe": return M @ f[key]
    T = B[f["tb"]].matrix_local
    return M @ T @ P[f["tb"]].rotation_quaternion.to_matrix().to_4x4() @ T.inverted() @ f[key]

def toe_bend(s, deg):
    P[FOOT[s]["tb"]].rotation_quaternion = Matrix.Rotation(math.radians(deg), 4, 'X').to_quaternion(); upd()

def stance_place(s, yc, th):
    """foot pitch th; heel (th<0) or ball (th>=0) put on ground at y=yc (ball y = yc - Lhb)."""
    f = FOOT[s]; key = "heel" if th < 0 else "ball"
    want = Vector((0, yc - (0 if key == "heel" else LHB[s]), 0))
    d = Vector((f["dx"], 0, 0))
    for _ in range(3):
        place(f["ik"], d, pitch=th); toe_bend(s, min(TCAP, max(0.0, th) * 1.05))
        c = wpt(s, key); d = d + Vector((0, want.y - c.y, -c.z))
    place(f["ik"], d, pitch=th); toe_bend(s, min(TCAP, max(0.0, th) * 1.05))
    return d

# ---- reference: matched contact pose (frame 1)
reset()
place("Hips", Vector((0, 0, -0.0865)), pitch=3)
place("IK_Foot.R", Vector((0.025, -0.352, 0.004)), pitch=-26)
place("IK_Foot.L", Vector((-0.025, 0.368, 0.012)), pitch=14)
LHB = {s: (FOOT[s]["heel"] - FOOT[s]["ball"]).y for s in "LR"}
h_R = wpt("R", "heel").y
b_L = wpt("L", "ball").y
V = float(os.environ.get("SCALE", "0.895")) * (b_L + LHB["L"] - h_R) / 0.5              # ground slide per cycle-fraction (15% shorter stride than v46/47)
print("RESULT ref heelR", round(h_R, 3), "ballL", round(b_L, 3), "Lhb", round(LHB["L"], 3), "V", round(V, 3),
      "speed m/s @24fps", round(V / (N / 24), 2))

TO = float(os.environ.get("TO", "58"))
HS = float(os.environ.get("HS", "0.18"))
FL = float(__import__("os").environ.get("FL", "0.16"))
def pitch_stance(p):
    if p < FL: return lerp(HSP, 0, ss(p / FL))
    if p < HS: return 0.0
    x = (p - HS) / (PS - HS)
    return TO * (EI * x * x + (1 - EI) * ss(x))     # EI=1: pure ease-in -> heel still rising fast at toe-off (no hold)
EI = float(os.environ.get("EI", "0.8")); Y0T = float(os.environ.get("Y0T", "1.0")); PK = float(os.environ.get("PK", "0"))

LIFT = float(os.environ.get("LIFT", "0.045"))
SHIFT = float(os.environ.get("SHIFT", "0.145")); RET = float(os.environ.get("RET", "0.3"))
def foot_pose(s, p):
    y0 = h_R + SHIFT
    if p < PS:
        return stance_place(s, y0 + V * p, pitch_stance(p))
    u = (p - PS) / (1 - PS); u = u + SWW * u * (1 - u) ** 2     # front-loaded swing: recovery leg drives forward sooner (overlap)
    d0 = stance_place(s, y0 + V * PS, pitch_stance(PS))
    d1 = stance_place(s, y0, HSP)
    # pitch keeps rolling out of toe-off (matching the stance rate), then swings down to the heel-strike angle
    s0 = TO * (2 * EI) / (PS - HS) * (1 - PS) / (1 + SWW)
    g00 = 2*u**3 - 3*u**2 + 1; g10 = u**3 - 2*u**2 + u; g01 = -2*u**3 + 3*u**2
    th = g00 * TO + g10 * s0 + g01 * HSP
    # Hermite in y: leave and land with the ground's slide velocity (foot retraction before contact)
    m = V * (1 - PS) / (1 + SWW)
    h00 = 2*u**3 - 3*u**2 + 1; h10 = u**3 - 2*u**2 + u; h01 = -2*u**3 + 3*u**2; h11 = u**3 - u**2
    yy = h00 * d0.y + h10 * (Y0T * m) + h01 * d1.y + h11 * (RET * m)
    d = Vector((lerp(d0.x, d1.x, ss(u)), yy, lerp(d0.z, d1.z, ss(u)) + LIFT * 6.75 * u * (1 - u) ** 2))
    place(FOOT[s]["ik"], d, pitch=th); toe_bend(s, min(TCAP, 1.05 * TO) * (1 - ss(u / 0.4)))
    bpy.context.view_layer.update()
    mz = min(wpt(s, k).z for k in ("heel", "ball", "toe"))
    if mz < 0.002:      # swing foot never scuffs the floor
        d = d + Vector((0, 0, 0.002 - mz)); place(FOOT[s]["ik"], d, pitch=th); toe_bend(s, min(TCAP, 1.05 * TO) * (1 - ss(u / 0.4)))
    return d

act = bpy.data.actions.new("Walk"); act.use_fake_user = True
arm.animation_data.action = act
for n in ("Grip.L", "Grip.R"): P[n].rotation_mode = 'XYZ'
D0 = B["Chest"].matrix_local.inverted()
LEGL = {}
for sd in ("Left", "Right"):
    a_ = (B[sd + "Leg"].head_local - B[sd + "UpLeg"].head_local).length
    b_ = (B[sd + "Foot"].head_local - B[sd + "Leg"].head_local).length
    LEGL[sd] = (a_, b_)
def reach(sd, kdeg):
    a_, b_ = LEGL[sd]; k = math.radians(kdeg)
    return math.sqrt(a_ * a_ + b_ * b_ + 2 * a_ * b_ * math.cos(k))
def thigh_deg(sd):
    t = P[sd + "Leg"].head - P[sd + "UpLeg"].head
    return math.degrees(math.atan2(-t.y, -t.z))
def knee_deg(sd):
    t = P[sd + "Leg"].head - P[sd + "UpLeg"].head; c = P[sd + "Foot"].head - P[sd + "Leg"].head
    return math.degrees(t.angle(c))
# stance-knee flexion over the first half of stance (gait: ~5 at contact, ~17 loading, ~5 mid/terminal)
KP = [(0.00, 10), (0.12, 18), (0.24, 12), (0.36, 8), (0.50, 9)]
def kprof(q):
    for (q0, k0), (q1, k1) in zip(KP, KP[1:]):
        if q0 <= q <= q1: return lerp(k0, k1, ss((q - q0) / (q1 - q0)))
    return 8
ARM = {}
for sd in ("Left", "Right"):
    S0 = B[sd + "Arm"].head_local; E0 = B[sd + "ForeArm"].head_local; W0 = B[sd + "Hand"].head_local
    ARM[sd] = (E0 - S0, W0 - E0)
    print("RESULT ik hand offset", sd, round((B["IK_Hand." + sd[0]].head_local - W0).length * 1000, 2), "mm")
LN = ["LeftShoulder", "RightShoulder"]
for n in LN:
    if n not in KEYED: KEYED.append(n)
w = 2 * math.pi
def hipsrot(p):
    return BA * 5 * math.cos(w * p), BA * 4 * math.sin(w * (p - 0.08 * OV)), -0.018 * BA * math.sin(w * (p - 0.10 * OV))
SURGE = float(os.environ.get("SURGE", "0.006")); SPH = float(os.environ.get("SPH", "-0.03")); LEAN = float(os.environ.get("LEAN", "2.5"))
def surge(p): return -SURGE * math.cos(2 * w * (p - SPH))   # -Y = forward: hips ahead around each contact (weight falls onto the new foot)
def solve_leg(sd, kdeg, yaw, roll, dx, p):
    ank = P["IK_Foot." + sd[0]].head.copy(); want = reach(sd, kdeg)
    lo, hi = -0.25, 0.08
    for _ in range(26):
        m = (lo + hi) / 2; place("Hips", Vector((dx, surge(p), m)), yaw=yaw, roll=roll, pitch=3)
        if (P[sd + "UpLeg"].head - ank).length > want: hi = m
        else: lo = m
    return lo
# pass 1: ideal pelvis height per frame + hard ceiling (no leg straighter than 6 deg)
RAW, CEIL = [], []
for fi in range(N):
    p = ((fi - 3) % N) / N; pL = (p + 0.5) % 1.0
    reset(); foot_pose("R", p); foot_pose("L", pL)
    yaw, roll, dx = hipsrot(p)
    st, q = ("Right", p) if p < 0.5 else ("Left", pL)
    c = min(solve_leg("Right", SK if p < PS else 3.0, yaw, roll, dx, p), solve_leg("Left", SK if pL < PS else 3.0, yaw, roll, dx, p))
    RAW.append(min(solve_leg(st, kprof(q), yaw, roll, dx, p), c)); CEIL.append(c)
# cyclic low-pass (keep harmonics 0..6 of the 26-frame cycle), then lower uniformly to respect the ceiling
def lowpass(xs, H=6):
    n = len(xs); out = []
    co = [(sum(x * math.cos(2 * math.pi * k * i / n) for i, x in enumerate(xs)) * 2 / n,
           sum(x * math.sin(2 * math.pi * k * i / n) for i, x in enumerate(xs)) * 2 / n) for k in range(H + 1)]
    for i in range(n):
        v = co[0][0] / 2 + sum(a * math.cos(2 * math.pi * k * i / n) + b * math.sin(2 * math.pi * k * i / n) for k, (a, b) in enumerate(co) if k > 0)
        out.append(v)
    return out
import os
AMP = float(os.environ.get("BOB", "0.012"))
PH = float(os.environ.get("PH", "0.17"))
SHAPE = [-AMP * math.cos(2 * w * ((((fi - 3) % N) / N) - PH)) for fi in range(N)]   # low after contact, high at mid-stance
c0 = min(cv - sh for cv, sh in zip(CEIL, SHAPE))
DZ = [c0 + sh for sh in SHAPE]; margin = 0.0
print("RESULT dz raw", [round(x, 3) for x in RAW]); print("RESULT dz smooth", [round(x, 3) for x in DZ], "margin", round(margin, 4))
# ---- toe-off smoothing: hip->ankle distance per leg, smoothed in the push-off window (only ever shortened)
SMD = float(os.environ.get("SMD", "0.5")); SW = float(os.environ.get("SW", "0.15"))
DIST = {"R": [], "L": []}
for fi in range(N):
    p = ((fi - 3) % N) / N; pL = (p + 0.5) % 1.0
    reset(); foot_pose("R", p); foot_pose("L", pL)
    yaw, roll, dx = hipsrot(p)
    place("Hips", Vector((dx, surge(p), DZ[fi])), yaw=yaw, roll=roll, pitch=3); bpy.context.view_layer.update()
    for c, sd in (("R", "Right"), ("L", "Left")):
        DIST[c].append((P["IK_Foot." + c].head - P[sd + "UpLeg"].head).length)
KER = [1, 4, 6, 4, 1]
TGT = {}
for c in "RL":
    xs = DIST[c]; sm = [sum(KER[k] * xs[(i + k - 2) % N] for k in range(5)) / 16 for i in range(N)]
    sm = [sum(KER[k] * sm[(i + k - 2) % N] for k in range(5)) / 16 for i in range(N)]
    TGT[c] = [min(x, x + SMD * (y - x)) for x, y in zip(xs, sm)]
print("RESULT distR", [round(x, 3) for x in DIST["R"]]); print("RESULT tgtR ", [round(x, 3) for x in TGT["R"]])
def toeoff_fix(fi, p):
    for c, sd, q in (("R", "Right", p), ("L", "Left", (p + 0.5) % 1.0)):
        if abs(q - PS) > SW: continue
        t = TGT[c][fi % N]; ik = "IK_Foot." + c
        r = P[ik].head - P[sd + "UpLeg"].head
        if r.length <= t + 1e-5: continue
        h = -math.sqrt(max(0.0, t * t - r.x * r.x - r.y * r.y)) - r.z
        M = P[ik].matrix.copy(); M.translation.z += h; P[ik].matrix = M
    bpy.context.view_layer.update()
log = []
for fi in range(N + 1):
    p = ((fi - 3) % N) / N; pL = (p + 0.5) % 1.0      # 2D frame 4 = right-heel contact
    reset()
    # 1. feet (world targets)
    foot_pose("R", p); foot_pose("L", pL)
    # 2. pelvis: rotation/shift, height solved from the stance knee
    yaw, roll, dx = hipsrot(p)
    st, q = ("Right", p) if p < 0.5 else ("Left", pL)
    other = "Left" if st == "Right" else "Right"
    def hip_at(dz):
        place("Hips", Vector((dx, surge(p), dz)), yaw=yaw, roll=roll, pitch=3)
    def solve(sd, kdeg):
        ank = P["IK_Foot." + sd[0]].head.copy(); want = reach(sd, kdeg)
        lo, hi = -0.25, 0.08
        for _ in range(26):
            m = (lo + hi) / 2; hip_at(m)
            if (P[sd + "UpLeg"].head - ank).length > want: hi = m
            else: lo = m
        return lo
    dz = DZ[fi % N]
    hip_at(dz)
    toeoff_fix(fi, p)
    # 3. torso: counter-rotation, alternating side bend, breathing lean with the bounce (overlap: chest lags)
    down = math.cos(2 * w * (p - 0.10 * OV))
    rot("Spine", 'Z', -0.7 * yaw); rot("Chest", 'Z', -1.3 * 5 * BA * math.cos(w * (p - 0.03 * OV)))
    rot("Spine", 'Y', -0.6 * roll); rot("Chest", 'Y', -0.7 * 4 * BA * math.sin(w * (p - 0.13 * OV)))
    # upright: pelvis tilts 3 fwd, spine counters it, chest opens; breathing-like overlap with the bounce
    sX = -1.0 + BL + 1.0 * down + LEAN * math.cos(2 * w * (p - SPH + 0.04))   # lean into the fall just before contact
    cX = -1.5 + 0.8 * math.cos(2 * w * (p - 0.15 * OV))
    nX = 2.0 - 0.6 * math.cos(2 * w * (p - 0.20 * OV))
    rot("Spine", 'X', sX); rot("Chest", 'X', cX); rot("Neck", 'X', nX)
    rot("Head", 'X', -(3 + sX + cX + nX) + 1.0 + 0.5 * math.cos(2 * w * (p - 0.26 * OV)))
    rot("Head", 'Z', 1.0 * yaw * 0.9); rot("Head", 'Y', 0.35 * roll)
    # 4. arms: shoulder -> upper arm -> elbow -> wrist, each a little later (overlap)
    D = P["Chest"].matrix @ D0; D3 = D.to_3x3()
    for sd, sg in (("Left", 1), ("Right", -1)):
        ph = p if sd == "Left" else (p + 0.5) % 1.0     # left arm forward when right heel strikes
        sh = math.cos(w * (ph - 0.02 * OV)); ua = math.cos(w * (ph - 0.05 * OV))
        el = math.cos(w * (ph - 0.12 * OV)); wr = math.sin(w * (ph - 0.16 * OV))
        rot(sd + "Shoulder", 'Z', -sg * 3.0 * sh)
        rot(sd + "Shoulder", 'X', 1.5 * sh)
        th_u = float(os.environ.get("UO", "-12")) + ARMA * ua                      # +forward
        th_e = float(os.environ.get("EB", "24")) + ELB * el                      # elbow flexion 13..41
        abd = 6 + 2 * max(0.0, ua)
        Ru = Matrix.Rotation(math.radians(-th_u), 3, 'X') @ Matrix.Rotation(math.radians(sg * abd), 3, 'Y')
        Re = Matrix.Rotation(math.radians(-th_e), 3, 'X')
        u0, f0 = ARM[sd]
        Wp = P[sd + "Arm"].head + D3 @ (Ru @ u0 + Ru @ Re @ f0)
        ik = "IK_Hand." + sd[0]; R0 = B[ik].matrix_local
        # hand follows the forearm (WRF=1); wrist lifts actively while the arm drives forward, relaxes on the back swing
        drive = max(0.0, -math.sin(w * (ph - 0.05 * OV - 0.04)))
        wa = (1 - drive) * (-WDR * wr) + WL * drive
        rm = (D3 @ Matrix.Rotation(math.radians(-10 * wr), 3, 'X') @ R0.to_3x3()).to_4x4()
        GRIP[sd] = G0 + GA * drive
        if WRF > 0:
            P[ik].matrix = Matrix.Translation(Wp) @ rm; upd()
            ax = P[sd + "ForeArm"].matrix.to_3x3().col[0].normalized()     # forearm bend axis (posed)
            rm = (Matrix.Rotation(math.radians(WSG * (WOFF + wa)), 3, ax) @ rm.to_3x3()).to_4x4()
        P[ik].matrix = Matrix.Translation(Wp) @ rm; upd()
    a1 = 3 + 1.0 * math.sin(2 * w * p - 1.2); a2 = 5 + 2.0 * math.sin(2 * w * p - 1.8)
    for seg, deg in (("_01", a1), ("_02", a2)):
        for n in HEM: rot("Hem_%s%s" % (n, seg), 'X', deg)
    P["Grip.L"].rotation_euler = (math.radians(GRIP["Left"]), 0, 0); P["Grip.R"].rotation_euler = (math.radians(GRIP["Right"]), 0, 0)
    upd()
    err = max((P[s + "Foot"].head - (P["IK_Foot." + c].head)).length for s, c in (("Left", "L"), ("Right", "R")))
    gz = min(min(wpt(s, k).z for k in ("heel", "ball", "toe")) for s in "LR")
    elb = math.degrees((P["LeftForeArm"].head - P["LeftArm"].head).angle(P["LeftHand"].head - P["LeftForeArm"].head))
    log.append((fi + 1, "dz", round(dz, 3), "kneeR", round(knee_deg("Right"), 1), "kneeL", round(knee_deg("Left"), 1),
                "elbL", round(elb, 1), "ikerr", round(err * 1000, 1), "gz", round(gz * 1000, 1), "thR", round(thigh_deg("Right"), 1), "sep", round(abs(P["RightFoot"].head.y - P["LeftFoot"].head.y) * 100, 1)))
    for n in KEYED:
        pb = P[n]
        pb.keyframe_insert("location", frame=fi + 1, group=n)
        pb.keyframe_insert("rotation_euler" if pb.rotation_mode == 'XYZ' else "rotation_quaternion", frame=fi + 1, group=n)
for r in log: print("RESULT frame", r)
print("RESULT kneeR seq", [r[4] for r in log[:N]])
print("RESULT sep max cm", max(r[-1] for r in log[:N]), "kneeR min", min(r[4] for r in log[:N]))
print("RESULT thighR seq", [r[-3] for r in log[:N]], "max", max(r[-3] for r in log[:N]), "min", min(r[-3] for r in log[:N]))
print("RESULT dz range", round(min(DZ),3), round(max(DZ),3))
for k in (4, 6):
    seq = [r[k] for r in log[:N]]
    d = [seq[(i + 1) % N] - seq[i] for i in range(N)]
    print("RESULT", log[0][k - 1], "max step deg", round(max(abs(x) for x in d), 1), "max accel", round(max(abs(d[(i + 1) % N] - d[i]) for i in range(N)), 1))

fcs = []
for l in act.layers:
    for st in l.strips:
        for cb in st.channelbags: fcs += list(cb.fcurves)
for fc in fcs:
    fc.modifiers.new('CYCLES')
    for k in fc.keyframe_points: k.interpolation = 'BEZIER'; k.handle_left_type = k.handle_right_type = 'AUTO'
    fc.update()
act.use_frame_range = True; act.frame_start = 1; act.frame_end = N; act.use_cyclic = True
sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = N; sc.render.fps = 24
for m in o.modifiers: m.show_viewport = True
print("RESULT fcurves", len(fcs))
bpy.ops.wm.save_as_mainfile(filepath=r"I:\Codex\專案型\Echoes\characters-3d\holt-blender\Holt-v60-jog8-v4.blend"); print("RESULT saved")
