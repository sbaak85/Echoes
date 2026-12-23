import bpy, math, os
from mathutils import Euler, Quaternion, Vector
# Adds Oppose.L / Oppose.R thumb-opposition controls (children of the hand, like Grip / Fan).
#   Oppose rot X: 0 -> 25 -> 50 -> 75 -> 100 deg = thumb pad meets the index / middle / ring / pinky pad
#   (with that finger curled to its PINCH pose below; the action keys those finger curls).
# Thumb1 (CMC: sweep + flex + axial roll), Thumb2, Thumb3 get one TRANSFORM constraint per segment
# (LOCAL, mix ADD, clamped), so the path is piecewise-linear. Each segment's delta is solved numerically
# with the earlier segments already active: minimise pad-to-pad distance + pads facing each other.
INF = os.environ.get("INF", r"I:\Codex\專案型\Echoes\characters-3d\holt-blender\Holt-v64-hands.blend")
OUTF = os.environ.get("OUTF", r"I:\Codex\專案型\Echoes\characters-3d\holt-blender\Holt-v64-thumb.blend")
bpy.ops.wm.open_mainfile(filepath=INF)
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
o = bpy.data.objects["Holt_mesh"]
for m in o.modifiers: m.show_viewport = False
upd = bpy.context.view_layer.update
R = math.radians
FING = ("Index", "Middle", "Ring", "Pinky")
SEG = [(0, 25), (25, 50), (50, 75), (75, 100)]
# finger curl (MCP, PIP, DIP) used for each pinch; written to the action too (holt_thumb_oppose.py reads it back)
PINCH = {"Index": (30, 34, 18), "Middle": (36, 36, 20), "Ring": (44, 38, 22), "Pinky": (52, 40, 24)}
PAD = 0.007

bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
eb = arm.data.edit_bones
for s in ("L", "R"):
    n = "Oppose." + s
    if n in eb: eb.remove(eb[n])
    g = eb["Grip." + s]
    b = eb.new(n); b.head = g.head.copy(); b.tail = g.tail.copy(); b.roll = g.roll
    b.head.y += 0.04; b.tail.y += 0.04
    b.parent = g.parent; b.use_deform = False
bpy.ops.object.mode_set(mode='POSE')
P = arm.pose.bones
arm.animation_data.action = None
for pb in P:
    pb.matrix_basis = pb.matrix_basis.Identity(4)
for s in ("L", "R"):
    for n in ("Grip.", "Fan.", "Oppose."): P[n + s].rotation_mode = 'XYZ'
    P["Grip." + s].rotation_euler = (R(-20), 0, 0)

CON = {}
for s, sd in (("L", "Left"), ("R", "Right")):
    for i in (1, 2, 3):
        pb = P["%sThumb%d" % (sd, i)]
        for c in [c for c in pb.constraints if c.name.startswith("Oppose")]: pb.constraints.remove(c)
        for k, (a, b) in enumerate(SEG):
            c = pb.constraints.new('TRANSFORM'); c.name = "Oppose%d" % k
            c.target = arm; c.subtarget = "Oppose." + s; c.owner_space = c.target_space = 'LOCAL'
            c.map_from = 'ROTATION'; c.map_to = 'ROTATION'; c.mix_mode_rot = 'ADD'
            c.from_min_x_rot = R(a); c.from_max_x_rot = R(b)
            c.map_to_x_from = c.map_to_y_from = c.map_to_z_from = 'X'
            CON[(s, i, k)] = c

def setdelta(s, k, v):        # v = (t1x, t1y, t1z, t2x, t3x, t2z) degrees
    c = CON[(s, 1, k)]; c.to_max_x_rot, c.to_max_y_rot, c.to_max_z_rot = R(v[0]), R(v[1]), R(v[2])
    c = CON[(s, 2, k)]; c.to_max_x_rot = R(v[3]); c.to_max_z_rot = R(v[5])
    c = CON[(s, 3, k)]; c.to_max_x_rot = R(v[4])
def setfingers(sd, k):
    for j, f in enumerate(FING):
        cu = PINCH[f] if j == k else (0, 0, 0)
        for i in (1, 2, 3):
            P["%s%s%d" % (sd, f, i)].rotation_quaternion = Quaternion((1, 0, 0), R(cu[i - 1]))
def pads(sd, f):
    t = P["%sThumb3" % sd]; q = P["%s%s3" % (sd, f)]
    tz = t.matrix.to_3x3().col[2].normalized(); qz = q.matrix.to_3x3().col[2].normalized()
    return t.tail + PAD * tz, q.tail + PAD * qz, tz, qz
def cost(s, sd, k, v):
    setdelta(s, k, v); upd()
    tp, fp, tz, qz = pads(sd, FING[k])
    d = (tp - fp).length
    face = 1 + tz.dot(qz)                     # 0 when the pads face each other
    reg = sum(x * x for x in v) * 2e-7
    # keep the thumb tip off the palm: Thumb3 tail must stay in front of the palm plane
    h = P[sd + "Hand"]; hz = h.matrix.to_3x3().col[2].normalized()
    pen = max(0.0, 0.004 - (P["%sThumb2" % sd].tail - h.head).dot(hz))
    return (d / 0.01) ** 2 + 0.6 * face + reg + 50 * pen * pen
def nelder(fn, x0, step, it=260):
    n = len(x0); S = [list(x0)] + [[x0[j] + (step[j] if j == i else 0) for j in range(n)] for i in range(n)]
    F = [fn(x) for x in S]
    for _ in range(it):
        idx = sorted(range(n + 1), key=lambda i: F[i]); S = [S[i] for i in idx]; F = [F[i] for i in idx]
        c = [sum(S[i][j] for i in range(n)) / n for j in range(n)]
        xr = [c[j] + (c[j] - S[-1][j]) for j in range(n)]; fr = fn(xr)
        if fr < F[0]:
            xe = [c[j] + 2 * (c[j] - S[-1][j]) for j in range(n)]; fe = fn(xe)
            S[-1], F[-1] = (xe, fe) if fe < fr else (xr, fr)
        elif fr < F[-2]: S[-1], F[-1] = xr, fr
        else:
            xc = [c[j] + 0.5 * (S[-1][j] - c[j]) for j in range(n)]; fc = fn(xc)
            if fc < F[-1]: S[-1], F[-1] = xc, fc
            else:
                S = [S[0]] + [[S[0][j] + 0.5 * (S[i][j] - S[0][j]) for j in range(n)] for i in range(1, n + 1)]
                F = [F[0]] + [fn(x) for x in S[1:]]
    i = min(range(n + 1), key=lambda i: F[i]); return S[i], F[i]

for s, sd, sg in (("L", "Left", 1), ("R", "Right", -1)):
    prev = [0.0] * 6
    for k, (a, b) in enumerate(SEG):
        P["Oppose." + s].rotation_euler = (R(b), 0, 0)
        setfingers(sd, k)
        fn = lambda v: cost(s, sd, k, v)
        best, bf = None, 1e9
        guesses = [[20, 10 * sg, -15 * sg, 15, 10, 0], [10, -10 * sg, 15 * sg, 20, 15, 0], [30, 0, 0, 10, 10, 0]] if k == 0 else [[0] * 6, [8, 0, -6 * sg, 4, 2, 0]]
        for g0 in guesses:
            x, f = nelder(fn, g0, [12, 12, 12, 10, 10, 8])
            x, f = nelder(fn, x, [4, 4, 4, 3, 3, 3])
            if f < bf: best, bf = x, f
        setdelta(s, k, best); upd()
        tp, fp, tz, qz = pads(sd, FING[k])
        print("RESULT %s %-6s gap %.1f mm facing %.2f delta %s" % (sd, FING[k], (tp - fp).length * 1000, -tz.dot(qz), [round(x, 1) for x in best]))
    P["Oppose." + s].rotation_euler = (0, 0, 0)
setfingers("Left", -1); setfingers("Right", -1)
bpy.ops.object.mode_set(mode='OBJECT')
for a in bpy.data.actions:
    arm.animation_data.action = a
    f0 = int(a.frame_range[0])
    for s in ("L", "R"):
        pb = P["Oppose." + s]; pb.location = (0, 0, 0); pb.rotation_euler = (0, 0, 0)
        pb.keyframe_insert("location", frame=f0, group=pb.name); pb.keyframe_insert("rotation_euler", frame=f0, group=pb.name)
arm.animation_data.action = bpy.data.actions["HandStretch"]
for m in o.modifiers: m.show_viewport = True
bpy.ops.wm.save_as_mainfile(filepath=OUTF); print("RESULT saved", OUTF)
