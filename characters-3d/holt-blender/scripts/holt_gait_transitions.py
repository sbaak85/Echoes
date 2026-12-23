import bpy, math, os, re
from mathutils import Quaternion
# Build one file with Walk / Fast6 / Jog8 loops, Idle_a / Idle_b, and 4 phase-matched gait transitions.
HB = r"I:\Codex\專案型\Echoes\characters-3d\holt-blender\\"
OUTF = os.environ.get("OUTF", HB + "Holt-v64-all.blend")
CYC = float(os.environ.get("CYC", "2"))          # transition length in gait cycles (1 cycle = 2 steps)
bpy.ops.wm.open_mainfile(filepath=HB + "Holt-v64.blend")
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
for a in list(bpy.data.actions):
    if a.name in ("Idle7",): bpy.data.actions.remove(a)
bpy.data.actions["Walk"].name = "Walk"
def grab(path, src, dst):
    with bpy.data.libraries.load(path, link=False) as (fr, to): to.actions = [src]
    a = to.actions[0]; a.name = dst; a.use_fake_user = True; return a
grab(HB + "Holt-v64-fast6.blend", "Walk", "Fast6")
grab(HB + "Holt-v64-jog8.blend", "Walk", "Jog8")
grab(HB + "Holt-v64-idle-ab.blend", "Idle_a", "Idle_a")
grab(HB + "Holt-v64-idle-ab.blend", "Idle_b", "Idle_b")
for a in bpy.data.actions: a.use_fake_user = True
GAIT = {"Walk": (25, 0.55), "Fast6": (21, 0.52), "Jog8": (17, 0.32)}
def fcs(act):
    out = {}
    for l in act.layers:
        for st in l.strips:
            for cb in st.channelbags:
                for fc in cb.fcurves: out[(fc.data_path, fc.array_index)] = fc
    return out
def ss(t): t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)
def warp(p, ps_src, ps_mix):
    """common phase p (toe-off at ps_mix) -> source phase (toe-off at ps_src)"""
    p %= 1.0
    return p * ps_src / ps_mix if p < ps_mix else ps_src + (p - ps_mix) * (1 - ps_src) / (1 - ps_mix)

from mathutils import Matrix
SMD = float(os.environ.get("SMD", "0.7")); KMIN = float(os.environ.get("KMIN", "12"))
def fix_legs(act, F):
    """shorten hip->ankle distance where the blended leg over-straightens / pops (only ever shortens)"""
    sc = bpy.context.scene; P = arm.pose.bones; upd = bpy.context.view_layer.update
    arm.animation_data.action = act
    L = {}
    for sd in ("Left", "Right"):
        a = (P[sd + "Leg"].head - P[sd + "UpLeg"].head).length if False else None
    Dm = {}; data = {}
    for f in range(1, F + 2):
        sc.frame_set(f)
        for sd in ("Left", "Right"):
            H = P[sd + "UpLeg"].head.copy(); K = P[sd + "Leg"].head.copy(); A = P[sd + "Foot"].head.copy()
            a = (K - H).length; b = (A - K).length
            dk = math.sqrt(a * a + b * b + 2 * a * b * math.cos(math.radians(KMIN)))
            data.setdefault(sd, []).append(((A - H).length, dk))
    tot = 0
    for sd, ik in (("Left", "IK_Foot.L"), ("Right", "IK_Foot.R")):
        D = [d for d, _ in data[sd]]; n = len(D)
        sm = D[:]
        for _ in range(2):
            sm = [(sm[max(0, i - 2)] + 4 * sm[max(0, i - 1)] + 6 * sm[i] + 4 * sm[min(n - 1, i + 1)] + sm[min(n - 1, i + 2)]) / 16 for i in range(n)]
        for i in range(n):
            f = i + 1; edge = ss(min(f - 1, F + 1 - f) / 6.0)
            tgt = min(D[i], D[i] + SMD * (sm[i] - D[i]), data[sd][i][1])
            tgt = D[i] + (tgt - D[i]) * edge
            if D[i] - tgt < 1e-5: continue
            sc.frame_set(f)
            for _ in range(3):
                H = P[sd + "UpLeg"].head; A = P[sd + "Foot"].head
                dxy2 = (A.x - H.x) ** 2 + (A.y - H.y) ** 2
                if tgt * tgt <= dxy2: break
                dz = (H.z - math.sqrt(tgt * tgt - dxy2)) - A.z
                if abs(dz) < 1e-5: break
                P[ik].matrix = Matrix.Translation((0, 0, dz)) @ P[ik].matrix; upd()
            P[ik].keyframe_insert("location", frame=f, group=ik); tot += 1
    for fc in fcs(act).values():
        for k in fc.keyframe_points: k.interpolation = 'LINEAR'
    return tot
LEFT = ("IK_Foot.L", "LeftToeBase"); RIGHT = ("IK_Foot.R", "RightToeBase")
def build(A, B, name):
    NA, PA = GAIT[A]; NB, PB = GAIT[B]; FA, FB = fcs(bpy.data.actions[A]), fcs(bpy.data.actions[B])
    M = 0.125 * CYC
    wf = lambda ph: ss((ph - M) / (CYC - 2 * M))            # blend weight over the transition phase
    # integrate frames needed: dF = N(w) dphi
    K = 4000; fr = [0.0]
    for i in range(K):
        ph = (i + 0.5) / K * CYC; fr.append(fr[-1] + (NA + (NB - NA) * wf(ph)) * CYC / K)
    F = round(fr[-1]); sc = F / fr[-1]
    def phase_at(f):                                         # invert table, f in [0, F]
        tgt = f / sc; lo, hi = 0, K
        while hi - lo > 1:
            m = (lo + hi) // 2
            if fr[m] <= tgt: lo = m
            else: hi = m
        a = (tgt - fr[lo]) / max(1e-9, fr[hi] - fr[lo]); return (lo + a) / K * CYC
    act = bpy.data.actions.new(name); act.use_fake_user = True
    arm.animation_data.action = act
    bones = {}
    for (dp, ix) in set(FA) | set(FB):
        m = re.match(r'pose\.bones\["(.+?)"\]\.(\w+)', dp)
        if m: bones.setdefault(m.group(1), set()).add(m.group(2))
    def val(FX, N, dp, ix, ph, default):
        fc = FX.get((dp, ix))
        if fc is None: return default
        return fc.evaluate(1 + ((3 + ph * N) % N))
    log = []
    for f in range(F + 1):
        ph = phase_at(f); w = wf(ph); psm = PA + (PB - PA) * w
        for bn, props in bones.items():
            pb = arm.pose.bones[bn]
            if bn in RIGHT: pa, pbb = warp(ph, PA, psm), warp(ph, PB, psm)
            elif bn in LEFT:
                pa = (warp(ph + 0.5, PA, psm) - 0.5) % 1.0; pbb = (warp(ph + 0.5, PB, psm) - 0.5) % 1.0
            else: pa = pbb = ph % 1.0
            for pr in props:
                dp = 'pose.bones["%s"].%s' % (bn, pr)
                n = 4 if pr == "rotation_quaternion" else 3
                dflt = [1, 0, 0, 0] if pr == "rotation_quaternion" else ([1, 1, 1] if pr == "scale" else [0, 0, 0])
                va = [val(FA, NA, dp, i, pa, dflt[i]) for i in range(n)]
                vb = [val(FB, NB, dp, i, pbb, dflt[i]) for i in range(n)]
                if pr == "rotation_quaternion":
                    qa, qb = Quaternion(va), Quaternion(vb)
                    if qa.dot(qb) < 0: qb.negate()
                    v = qa.slerp(qb, w); v.normalize(); pb.rotation_quaternion = v
                else:
                    setattr(pb, pr, [va[i] + (vb[i] - va[i]) * w for i in range(n)])
                pb.keyframe_insert(pr, frame=f + 1, group=bn)
        log.append(round(w, 2))
    for fc in fcs(act).values():
        for k in fc.keyframe_points: k.interpolation = 'LINEAR'
    act.use_frame_range = True; act.frame_start = 1; act.frame_end = F + 1
    nfix = fix_legs(act, F)
    print("RESULT", name, "frames", F, "legfix", nfix, "(+1 end = %s phase 0)" % B, "w", log[0], log[F // 2], log[-1])
    return act
for A, B in (("Walk", "Fast6"), ("Fast6", "Jog8"), ("Jog8", "Fast6"), ("Fast6", "Walk")):
    build(A, B, "%s_to_%s" % (A, B))
arm.animation_data.action = bpy.data.actions["Walk"]
bpy.ops.wm.save_as_mainfile(filepath=OUTF); print("RESULT saved", OUTF, [a.name for a in bpy.data.actions])
