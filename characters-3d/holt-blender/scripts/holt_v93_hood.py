"""Holt-v93-56k: the hood collar and the two lapels hanging from it become one piece on each side.

blender -b --factory-startup Holt-v92-56k.blend -P holt_v93_hood.py -- <out.blend>

The collar is cut across, a little behind where the pack straps cross it. From the very vertices of that cut a new
sheet runs forward, turns down at the throat and narrows along the opening; its lower end passes behind the jacket's
zip band and stops behind the sternum strap. The rolled edge of the collar runs on along it. The old collar corner,
lapels, their seam and piping are removed in front of the cut. Weights and shape-key offsets are read off the old
surfaces. Bones and actions are not touched.
"""
import bpy, bmesh, sys, math
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform

args = sys.argv[sys.argv.index('--') + 1:]
out, opt = args[0], dict(a.split('=') for a in args[1:])
o = bpy.data.objects['Holt_mesh']; me = o.data
MAT = {m.name: i for i, m in enumerate(me.materials)}
CUT = math.radians(float(opt.get('cut', 47))); AXIS = Vector((0, .03, 0)); STATIONS = int(opt.get('n', 20))
old_n = np.empty(len(me.loops) * 3, 'f'); me.corner_normals.foreach_get('vector', old_n)
me.attributes.new('_n', 'FLOAT_VECTOR', 'CORNER').data.foreach_set('vector', old_n)
bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()
NL = bm.loops.layers.float_vector['_n']; UV = bm.loops.layers.uv['UVMap']; COL = bm.loops.layers.color['Color']
DL = bm.verts.layers.deform.verify(); KEYS = [bm.verts.layers.shape[k.name] for k in me.shape_keys.key_blocks]

# ---- The parts, as islands of one material ----
key = {}; wid = [key.setdefault(tuple(round(c / 2e-5) for c in v.co), len(key)) for v in bm.verts]
par = {}
def root(k):
    par.setdefault(k, k)
    while par[k] != k: par[k] = par[par[k]]; k = par[k]
    return k
for f in bm.faces:
    m = f.material_index
    for v in f.verts[1:]: par[root((m, wid[v.index]))] = root((m, wid[f.verts[0].index]))
isl = {}
for f in bm.faces: isl.setdefault(root((f.material_index, wid[f.verts[0].index])), []).append(f)
collar, roll, lapel, snaps = [], [], [], []
for (m, _), fs in isl.items():
    c = np.array([v.co[:] for f in fs for v in f.verts]); lo, hi = c.min(0), c.max(0)
    if m == MAT['Shell'] and hi[2] > 1.57 and lo[2] > 1.4: collar += fs
    elif m == MAT['Edge'] and lo[2] > 1.5: roll += fs
    elif m in (MAT['Shell'], MAT['Edge'], MAT['Seam']) and 1.36 < lo[2] and hi[2] < 1.54 and hi[0] - lo[0] < .1 and .04 < abs(c[:, 0]).min(): lapel += fs
    elif m == MAT['Alloy'] and lo[2] > 1.49 and hi[2] < 1.51 and abs(c[:, 0]).max() < .09 and hi[1] < -.11: snaps.append(fs)
print('PARTS collar', len(collar), 'roll', len(roll), 'lapel', len(lapel), 'snaps', len(snaps))
shell = max((fs for (m, _), fs in isl.items() if m == MAT['Shell']), key=len)
tree = lambda fs: BVHTree.FromPolygons([v.co for v in bm.verts], [tuple(v.index for v in f.verts) for f in fs])
jacket = tree(shell)
cloth = [f for f in collar + lapel if f.material_index == MAT['Shell']]; src = tree(cloth)
facts = [[(v.co.copy(), dict(v[DL].items()), [Vector(v[k]) - v.co for k in KEYS]) for v in f.verts[:3]] for f in cloth]   # before anything is cut
def read(p):
    """Weights and shape-key offsets of the old cloth nearest to p."""
    loc, n, i, d = src.find_nearest(p); vs = facts[i]
    w = barycentric_transform(loc, *[v[0] for v in vs], Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1)))
    w = np.clip(np.array(w), 0, None); w /= w.sum(); g = {}
    for v, a in zip(vs, w):
        for k, x in v[1].items(): g[k] = g.get(k, 0) + x * a
    return g, [sum((v[2][k] * a for v, a in zip(vs, w)), Vector()) for k in range(len(KEYS))]

def angle(p, s): return math.atan2(p.x * s, -(p.y - .03))
def roll_at(A, s):
    dif = lambda c: math.remainder(angle(c, s) - A, 2 * math.pi)
    q = [v.co for v in {v for f in roll for v in f.verts} if abs(dif(v.co)) < math.radians(10)]
    w = np.array([math.exp(-(dif(c) / math.radians(4)) ** 2) for c in q]); c = np.array([c[:] for c in q])
    r = np.hypot(c[:, 0], c[:, 1] - .03); r0, z0 = (r * w).sum() / w.sum(), (c[:, 2] * w).sum() / w.sum()
    return Vector((s * r0 * math.sin(A), .03 - r0 * math.cos(A), z0))
def spline(P, u):
    """Catmull-Rom through P at parameter u in 0..len-1."""
    i = min(int(u), len(P) - 2); t = u - i; a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
    return .5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
smooth = lambda x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, x)))

# Inner edge (the roll) below the throat, and outer edge, in millimetres; x is outward. y None = on the jacket.
# The sheet lies over the zip band until it is as narrow as the band's inner side, then slips behind the band.
THROAT = {1: [(71, -99, 1518), (62, -110, 1506), (56, -120, 1493), (52, -130, 1478), (50, -139, 1463), (49, -146, 1448)],
          -1: [(70, -91, 1531), (61, -102, 1519), (55, -114, 1503), (51, -126, 1485), (49, -137, 1467), (49, -146, 1449)]}
DOWN = [(50, -151, 1434), (51, -154, 1421), (53, -154, 1409), (56, -153, 1398), (60, -153, 1387), (63, -153, 1374)]
OUTER = [(107, None, 1494), (105, None, 1489), (102, None, 1483), (99, None, 1476), (96, None, 1468), (92, None, 1459), (86, -145, 1449),
         (78, -151, 1439), (71, -154, 1429), (67, -156, 1419), (66, -156, 1408), (67, -155, 1396), (69, -155, 1385), (70, -156, 1374)]
BULGE = [0, 4, 7, 9, 10, 10.5, 10.5, 9, 7, 4.5, 2.5, 1.5, 1, .5, 0]
RING = {s: [roll_at(math.radians(a), s) for a in np.linspace(180, math.degrees(CUT), 27)] for s in (1, -1)}
m = (RING[1][0] + RING[-1][0]) / 2; RING[1][0] = m; RING[-1][0] = m.copy()
roll_pts = {(s, a): roll_at(math.radians(a), s) for s in (1, -1) for a in range(36, 76)}
def roll_c(a, s):
    d = math.degrees(a); i = int(d); return roll_pts[s, i].lerp(roll_pts[s, i + 1], d - i)
made = []
for s in (1, -1):
    normal = Vector((s * math.cos(CUT), math.sin(CUT), 0))
    front = lambda f: angle(f.calc_center_median(), s) < CUT and f.calc_center_median().x * s > 0 and f.calc_center_median().y < .03
    I = [roll_at(CUT, s), roll_at(math.radians(38), s)]
    I += [Vector((s * x, y, z)) * .001 for x, y, z in THROAT[s] + DOWN]
    I.append(I[-1] + Vector((0, .001, -.010)))
    # Cut all of the old parts on one plane and drop what lies in front of it.
    near = [f for f in collar + roll + lapel if f.is_valid and any(v.co.x * s > .02 and v.co.y < .02 for v in f.verts)]
    geom = list({e for f in near for e in f.edges} | {v for f in near for v in f.verts}) + near
    r = bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-6, plane_co=AXIS, plane_no=normal)
    edges = [e for e in r['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
    parts = {f for f in r['geom'] if isinstance(f, bmesh.types.BMFace)}
    collar = [f for f in set(collar) | {f for f in parts if f.material_index == MAT['Shell'] and any(e in edges for e in f.edges)} if f.is_valid]
    # The visible outer skin of the collar along the cut, from the roll down to below the jacket's neckline.
    shell_e = [e for e in edges if any(f.material_index == MAT['Shell'] for f in e.link_faces)]
    q = lambda v: tuple(round(c / 2e-5) for c in v.co)
    link = {}
    for e in shell_e:
        a, b = e.verts; link.setdefault(q(a), []).append((q(b), b)); link.setdefault(q(b), []).append((q(a), a)); 
    pos = {q(v): v.co.copy() for e in shell_e for v in e.verts}
    rz = lambda c: (math.hypot(c.x, c.y - .03) * 1000, c.z * 1000)
    # outer skin = widest radius in the band between roll and neckline
    startk = min((k for k in pos if rz(pos[k])[1] > 1505), key=lambda k: -rz(pos[k])[0])
    def walk(k, up):
        path, seen = [k], {k}
        while True:
            nxt = [a for a, _ in link[path[-1]] if a not in seen]
            nxt = [a for a in nxt if (pos[a].z - pos[path[-1]].z > -2e-3) == up or len(path) > 1]
            if not nxt: return path
            path.append(nxt[0]); seen.add(nxt[0])
    chain = walk(startk, True)[::-1][:-1] + walk(startk, False)
    pts = [pos[k] for k in chain]
    top = min(range(len(pts)), key=lambda i: (pts[i] - I[0]).length if rz(pts[i])[0] >= rz(I[0])[0] - 2.5 else 9)
    end = next((i for i in range(top + 1, len(pts)) if rz(pts[i])[1] < 1500 and rz(pts[i])[0] < 134), len(pts) - 1)
    pts = pts[top:end + 1]
    keep = [pts[0]]
    for p in pts[1:]:
        if (p - keep[-1]).length > .0016 or p is pts[-1]: keep.append(p)
    pts = keep; print('CHAIN', s, [tuple(round(v) for v in rz(p)) for p in pts])
    dl = [0]
    for a, b in zip(pts, pts[1:]): dl.append(dl[-1] + (b - a).length)
    T = [d / dl[-1] for d in dl]
    O = [pts[-1].copy()]
    for x, y, z in OUTER:
        if y is None:
            h = jacket.ray_cast(Vector((s * x, -400, z)) * .001, Vector((0, 1, 0))); y = h[0].y * 1000 + 1.2
        O.append(Vector((s * x, y, z)) * .001)
    assert len(I) == len(O) == len(BULGE), (len(I), len(O), len(BULGE))
    K = len(I) - 1; us = [K * k / STATIONS for k in range(STATIONS + 1)]
    Ic = [spline(I, u) for u in us]; Oc = [spline(O, u) for u in us]; Ic[0], Oc[0] = pts[0], pts[-1]
    # Let the first stations leave the collar's own line of joining gradually.
    lead = pts[0] - I[0]
    for k in range(1, STATIONS + 1): Ic[k] = Ic[k] + lead * (1 - smooth(us[k] / 2.5))
    def frame(k):
        t = (Ic[min(k + 1, STATIONS)] + Oc[min(k + 1, STATIONS)]) - (Ic[max(k - 1, 0)] + Oc[max(k - 1, 0)]); c = (Oc[k] - Ic[k]).normalized()
        n = t.cross(c).normalized(); ref = Vector((s * .3, -1, .25)); n = -n if n.dot(ref) < 0 else n
        return c, n, n.cross(c).normalized()
    c0, n0, t0 = frame(0); own = []
    for p, t in zip(pts, T): d = p - pts[0].lerp(pts[-1], t); own.append((d.dot(c0), d.dot(n0), d.dot(t0)))
    grid = []
    for k, u in enumerate(us):
        if k == 0: grid.append([p.copy() for p in pts]); continue
        c, n, tt = frame(k); fade = 1 - smooth(u / 3.2); i = min(int(u), K - 1); b = BULGE[i] + (BULGE[i + 1] - BULGE[i]) * (u - i); row = []
        for t, w in zip(T, own):
            p = Ic[k].lerp(Oc[k], t) + (c * w[0] + n * w[1]) * fade
            p += n * (b * .001 * (1 - .35 * fade) * math.sin(math.pi * t) ** .75)
            row.append(p)
        grid.append(row)
    # Even out kinks between stations; the cut itself and the far end stay.
    for _ in range(3):
        g = [[p.copy() for p in r] for r in grid]
        for k in range(1, STATIONS):
            for j in range(len(T)): grid[k][j] = g[k][j] * .5 + (g[k - 1][j] + g[k + 1][j]) * .25
    # Never inside the jacket while it lies on top of it.
    for k in range(1, STATIONS + 1):
        if us[k] > 7: break
        for j in range(1, len(T) - 1):
            h = jacket.ray_cast(grid[k][j] + Vector((0, -.05, 0)), Vector((0, 1, 0)), .1)
            if h[0] and grid[k][j].y > h[0].y - .0015: grid[k][j].y = h[0].y - .0015
    # The outer edge rides clear of the jacket's uneven neckline.
    lift = []
    for k in range(STATIONS + 1):
        n = frame(k)[1]; need = 0
        if 0 < k and us[k] < 7:
            for w in (0, .004, .008):
                a = grid[k][-1] + (grid[k][-1] - grid[k][-2]).normalized() * w
                h = jacket.ray_cast(a + n * .03, -n, .045)
                if h[0]: need = max(need, (h[0] - a).dot(n) + .0012)
        lift.append(min(need, float(opt.get('cap', .009))))
    lift = [max(lift[max(0, k - 1):k + 2]) for k in range(len(lift))]
    for _ in range(2): lift = [0] + [(lift[k - 1] + 2 * lift[k] + lift[min(k + 1, STATIONS)]) / 4 for k in range(1, STATIONS + 1)]
    print('LIFT mm', s, [round(x * 1000, 1) for x in lift])
    for k in range(1, STATIONS + 1):
        for j in range(len(T)): grid[k][j] = grid[k][j] + frame(k)[1] * lift[k] * smooth((T[j] - .3) / .7)
    made.append((s, grid, T, Ic, us, normal))
    # Remember the collar's own UV and normal along the cut.
    info = []
    for p in pts:
        best = min((l for e in shell_e if e.is_valid for f in e.link_faces if f.material_index == MAT['Shell'] and angle(f.calc_center_median(), s) > CUT for l in f.loops), key=lambda l: (l.vert.co - p).length)
        info.append((best[UV].uv.copy(), best[NL].copy(), best[COL].copy()))
    made[-1] += (info,)

new = []
def vert(p, g, off):
    v = bm.verts.new(p)
    top4 = sorted(g.items(), key=lambda a: -a[1])[:4]; tot = sum(x for _, x in top4)
    for i, x in top4:
        if x / tot > 1e-3: v[DL][i] = x / tot
    for k, d in zip(KEYS, off): v[k] = p + d
    return v
for s, grid, T, Ic, us, normal, info in made:
    R, C = len(grid), len(T)
    W = [[read(p) for p in row] for row in grid]
    ids = sorted({i for r in W for g, _ in r for i in g}); A = np.array([[[g.get(i, 0) for i in ids] for g, _ in r] for r in W]); A /= A.sum(2, keepdims=True)
    for _ in range(4):
        B = A.copy(); A[1:-1] = B[1:-1] * .5 + (B[:-2] + B[2:]) * .25
    offs = [[w[1] for w in r] for r in W]
    grp = lambda a: {i: float(x) for i, x in zip(ids, a)}
    vs = [[vert(grid[r][c], grp(A[r, c]), offs[r][c]) for c in range(C)] for r in range(R)]
    N = [[None] * C for _ in range(R)]
    for r in range(R):
        for c in range(C):
            a = grid[min(r + 1, R - 1)][c] - grid[max(r - 1, 0)][c]; b = grid[r][min(c + 1, C - 1)] - grid[r][max(c - 1, 0)]
            n = a.cross(b).normalized(); N[r][c] = n if n.dot(Vector((s * .3, -1, .3))) > 0 else -n
    for c in range(C): N[0][c] = info[c][1].normalized()
    for r in (1, 2):
        for c in range(C): N[r][c] = N[r][c].lerp(N[0][c], .45 / r).normalized()
    # Cloth: continue the collar's own weave from the cut, easing its stretch out on the way down.
    uv = [[i[0].copy() for i in info]]; run = 0
    mid = np.mean([i[0].x for i in info]); du = Vector((float(opt.get('du', .73)) * (1 if mid < .25 else -1), 0)); print('UV at cut', s, [tuple(round(x, 2) for x in i[0]) for i in info])
    for r in range(1, R):
        step = np.mean([(grid[r][c] - grid[r - 1][c]).length for c in range(C)]); run += step; row = []
        ease = smooth(run / .09); width = 0
        for c in range(C):
            if c: width += (grid[r][c] - grid[r][c - 1]).length
            base = info[0][0] + du * run; vv = info[c][0] - info[0][0]
            own_v = vv.y; flat = -width * .9
            row.append(Vector((min(.48, max(.02, base.x + vv.x * (1 - ease))), min(.98, max(.52, base.y + own_v * (1 - ease) + flat * ease)))))
        uv.append(row)
    for r in range(R - 1):
        for c in range(C - 1):
            q = [(r, c), (r, c + 1), (r + 1, c + 1), (r + 1, c)]
            a, b, d = [grid[i][j] for i, j in q[:3]]
            if (b - a).cross(d - a).dot(N[r][c] + N[r + 1][c + 1]) < 0: q = q[::-1]
            f = bm.faces.new([vs[i][j] for i, j in q]); f.material_index = MAT['Shell']; f.smooth = True; new.append(f)
            for l, (i, j) in zip(f.loops, q):
                l[NL] = N[i][j]; l[UV].uv = uv[i][j]; sh = .93 - .2 * smooth((T[j] - .8) / .2) * smooth(us[i]); l[COL] = (sh, sh, sh, 1)
    def tube(path, rad, wt, M=7):
        rings = []; ref = None
        for i, p in enumerate(path):
            t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
            ref = Vector((0, 0, 1)) if ref is None else ref; ref = (ref - t * ref.dot(t)).normalized(); b = t.cross(ref); g, off = wt(i)
            dirs = [ref * math.cos(2 * math.pi * k / M) + b * math.sin(2 * math.pi * k / M) for k in range(M)]
            rings.append([(vert(p + d * rad(i), g, off), d) for d in dirs])
        for i in range(len(rings) - 1):
            for k in range(M):
                q = [rings[i][k], rings[i][(k + 1) % M], rings[i + 1][(k + 1) % M], rings[i + 1][k]]
                a, b, d = [x[0].co for x in q[:3]]
                if (b - a).cross(d - a).dot(q[0][1]) < 0: q = q[::-1]
                f = bm.faces.new([x[0] for x in q]); f.material_index = MAT['Edge']; f.smooth = True; new.append(f)
                for l, x in zip(f.loops, q): l[NL] = x[1]; l[COL] = (1, 1, 1, 1)
    # One rolled edge from the nape round to the lower end, in place of the old one that stopped at the corner.
    ring = RING[s]; H = len(ring)
    path = ring + [Ic[k] + N[k][0] * .0004 for k in range(1, R)]
    for k in range(H - 2, H + 3): path[k] = (path[k - 1] + path[k] * 2 + path[k + 1]) * .25
    near = [read(p) for p in ring]
    tube(path, lambda i: .0034 if i < H else .0034 - .0012 * smooth((i - H) / 8), lambda i: near[i] if i < H else (grp(A[i - H + 1, 0]), offs[i - H + 1][0]))
    # Thin piping down the outer edge; it closes the line where the cloth meets the jacket.
    # The collar stands inside the neckline while the lapel lies on top of the jacket. So the lapel's lower hem runs on
    # backwards round the foot of the collar, over the neckline, until the pack strap hides it.
    K0 = int(opt.get('k0', 4)); skin2 = BVHTree.FromPolygons([p for f in facts for p, _, _ in f], [(3 * i, 3 * i + 1, 3 * i + 2) for i in range(len(facts))])
    a0 = math.degrees(angle(grid[K0][-1], s)); hem = [[grid[K0][-3] - N[K0][-3] * .0030, grid[K0][-2] - N[K0][-2] * .0010, grid[K0][-1].copy()]]; r0 = math.hypot(grid[K0][-1].x, grid[K0][-1].y - .03)
    for da in (3.5, 7, 10.5, 14, 18, 24, 32):
        a = math.radians(a0 + da); d = Vector((s * math.sin(a), -math.cos(a), 0)); hit = []
        for r_ in np.arange(.112, .185, .002):
            h = jacket.ray_cast(Vector((0, .03, 1.56)) + d * float(r_), Vector((0, 0, -1)), .12)
            hit.append((float(r_), h[0].z if h[0] else 0))
        rim = next(r_ for r_, z in hit if z > 1.474); out_ = float(opt.get('out', .012)); ro = max(rim + out_, r0 + (rim + out_ - r0) * smooth(da / 18)); z = max(z for r_, z in hit if ro - .007 <= r_ <= ro + .002) + .0016
        o_ = Vector((0, .03, z + .009)); h = skin2.ray_cast(o_ + d * .3, -d, .3); ri = min((h[0] - o_).dot(d) - .001 if h[0] else ro - .012, ro - .004)
        q = [Vector((0, .03, z + .009)) + d * ri, Vector((0, .03, z + .0042)) + d * (ri + (ro - ri) * .45), Vector((0, .03, z)) + d * ro]; hem.append(q)
    for _ in range(2):
        g = [[p.copy() for p in r] for r in hem]
        for r in range(1, len(hem) - 1):
            for c in range(3): hem[r][c] = g[r][c] * .5 + (g[r - 1][c] + g[r + 1][c]) * .25
    # Raise each cross-section until the jacket is nowhere above it, half-way to its neighbours included.
    def above(p):
        h = jacket.ray_cast(p + Vector((0, 0, .03)), Vector((0, 0, -1)), .05); return (h[0].z + .0018 - p.z) if h[0] else 0
    for _ in range(4):
        up_ = [0] * len(hem)
        for r in range(len(hem)):
            for r2, t in ((r, 0), (max(r - 1, 0), .35), (min(r + 1, len(hem) - 1), .35), (max(r - 1, 0), .7), (min(r + 1, len(hem) - 1), .7)):
                L = [hem[r][c].lerp(hem[r2][c], t) for c in range(3)]
                for q in (L[1], L[1].lerp(L[2], .5), L[2], L[2] + (L[2] - L[1]) * .25): up_[r] = max(up_[r], above(q))
        for r in range(1, len(hem)):
            for c, w in ((0, .7), (1, 1), (2, 1)): hem[r][c].z += min(up_[r], .012) * w
    for _ in range(6):
        for r in range(1, len(hem) - 1):
            for c in range(3): hem[r][c].z = max(hem[r][c].z, (hem[r - 1][c].z + hem[r + 1][c].z) / 2)
    print('HEM', s, round(a0), [[round(v * 1000) for v in r[2]] for r in hem])
    hv = [[vert(p, *read(p)) for p in r] for r in hem]; run = 0
    for r in range(len(hem) - 1):
        step = (hem[r + 1][1] - hem[r][1]).length
        for c in range(2):
            q = [(r, c), (r, c + 1), (r + 1, c + 1), (r + 1, c)]; up = Vector((s * .5, -.6, .7))
            if (hem[q[1][0]][q[1][1]] - hem[r][c]).cross(hem[q[2][0]][q[2][1]] - hem[r][c]).dot(up) < 0: q = q[::-1]
            f = bm.faces.new([hv[i][j] for i, j in q]); f.material_index = MAT['Shell']; f.smooth = True; new.append(f)
            for l, (i, j) in zip(f.loops, q):
                a = hem[min(i + 1, len(hem) - 1)][j] - hem[max(i - 1, 0)][j]; b = hem[i][min(j + 1, 2)] - hem[i][max(j - 1, 0)]; n = a.cross(b).normalized(); n = n if n.dot(up) > 0 else -n
                if i == 0: n = N[K0][-3 + j]
                base = uv[K0][-3 + j]; l[NL] = n; l[UV].uv = (min(.48, max(.02, base.x - du.x * (run + (step if i > r else 0)))), base.y); l[COL] = (.88, .88, .88, 1)
        run += step
    trim = [r[2] + Vector((0, 0, .0004)) for r in hem[:0:-1]] + [grid[k][-1] + N[k][-1] * .0006 for k in range(K0, R)]; nh = len(hem) - 1; tw = [read(p) for p in trim[:nh]]
    tube(trim, lambda i: .0019, lambda i: tw[i] if i < nh else (grp(A[i - nh + K0, -1]), offs[i - nh + K0][-1]), 6)
    # Turned-under hem on the opening side, so the cloth has a thickness when seen from across.
    under = []
    for r in range(1, R):
        a = grid[r][0]; c = (grid[r][-1] - a).normalized(); under.append((vs[r][0], vert(a + c * .012 - N[r][0] * .010, grp(A[r, 0]), offs[r][0]), -N[r][0]))
    for i in range(len(under) - 1):
        q = [under[i][0], under[i][1], under[i + 1][1], under[i + 1][0]]; n = under[i][2]
        if (q[1].co - q[0].co).cross(q[2].co - q[0].co).dot(n) < 0: q = q[::-1]
        f = bm.faces.new(q); f.material_index = MAT['Shell']; f.smooth = True; new.append(f)
        for l in f.loops: l[NL] = n; l[UV].uv = uv[i + 1][0]; l[COL] = (.6, .6, .6, 1)
    # On his left the reduced collar gapes just below the roll behind the cut: close it with a strip of the same cloth.
    # It rises out of the new sheet a little before the cut and sinks back into the old collar at the far end.
    if s == 1:
        skin = BVHTree.FromPolygons([p for f in facts for p, _, _ in f], [(3 * i, 3 * i + 1, 3 * i + 2) for i in range(len(facts))])
        front = BVHTree.FromPolygons([p for r in grid for p in r], [(r * C + c, r * C + c + 1, (r + 1) * C + c + 1, (r + 1) * C + c) for r in range(R - 1) for c in range(C - 1)])
        row = []; start, stop, count = math.degrees(CUT) - 11, 72, 14; run = 0; last = None
        for deg in np.linspace(start, stop, count):
            a = math.radians(deg); top = roll_c(a, s); d = Vector((s * math.sin(a), -math.cos(a), 0)); rt = (top - Vector((0, .03, top.z))).dot(d); line = []
            over = -.0030 + .0038 * smooth((deg - start) / 12) - .0022 * smooth((deg - stop + 9) / 9)
            for dz in (0, .006, .012, .019):
                o_ = Vector((0, .03, top.z - dz)); h = (front if deg < math.degrees(CUT) - .3 else skin).ray_cast(o_ + d * .3, -d, .3); line.append((h[0] - o_).dot(d) if h[0] else rt)
            if deg >= math.degrees(CUT) - .3: line = [max(x, rt + (line[3] - rt) * t) for x, t in zip(line, (0, .33, .66, 1))]
            line[0] = rt; pts4 = [Vector((0, .03, top.z - dz)) + d * (x + (over if k < 3 else min(over, 0) - .0005)) for k, (x, dz) in enumerate(zip(line, (0, .006, .012, .019)))]
            run += (pts4[1] - last).length if last else 0; last = pts4[1]; w = [read(p) for p in pts4]
            u = info[0][0].x + abs(run - .02) * .73
            row.append([[vert(p, *x), None, Vector((u, .98 - 6 * dz))] for p, x, dz in zip(pts4, w, (0, .006, .012, .019))])
            for x in row[-1]: x.append(d)
        for r_ in range(count):
            for k in range(4):
                a = row[min(r_ + 1, count - 1)][k][0].co - row[max(r_ - 1, 0)][k][0].co; b = row[r_][min(k + 1, 3)][0].co - row[r_][max(k - 1, 0)][0].co; n = a.cross(b).normalized(); row[r_][k][1] = n if n.dot(row[r_][k][3]) > 0 else -n
        for a, b in zip(row, row[1:]):
            for k in range(3):
                q = [a[k], b[k], b[k + 1], a[k + 1]]
                if (q[1][0].co - q[0][0].co).cross(q[2][0].co - q[0][0].co).dot(q[0][1]) < 0: q = q[::-1]
                f = bm.faces.new([x[0] for x in q]); f.material_index = MAT['Shell']; f.smooth = True; new.append(f)
                for l, x in zip(f.loops, q): l[NL] = x[1]; l[UV].uv = x[2]; l[COL] = (.93, .93, .93, 1)
    # Snap fasteners: a small round cap on the new surface instead of the few faceted leftovers.
    for fs in snaps:
        c = sum((v.co for f in fs for v in f.verts), Vector()) / sum(len(f.verts) for f in fs)
        if c.x * s < 0: continue
        aim = Vector((s * .082, -.128, 1.494)); r, j = min(((r, j) for r in range(R) for j in range(2, C - 2)), key=lambda a: (grid[a[0]][a[1]] - aim).length)
        n = N[r][j]; base = grid[r][j]; e1 = n.orthogonal().normalized(); e2 = n.cross(e1); g = grp(A[r, j]); prev = None; shade = fs[0].loops[0][COL][:]
        for rad, h, up in ((.0040, -.0012, 0), (.0038, .0010, .5), (.0024, .0019, 1)):
            ring = [(vert(base + (e1 * math.cos(a) + e2 * math.sin(a)) * rad + n * h, g, offs[r][j]), (e1 * math.cos(a) + e2 * math.sin(a)) * (1 - up) + n * (up + .1)) for a in [math.pi * k / 5 for k in range(10)]]
            if prev:
                for k in range(10):
                    q = [prev[k], prev[(k + 1) % 10], ring[(k + 1) % 10], ring[k]]; f = bm.faces.new([x[0] for x in q]); f.material_index = MAT['Alloy']; f.smooth = True; new.append(f)
                    for l, x in zip(f.loops, q): l[NL] = x[1].normalized(); l[COL] = shade
            prev = ring
        f = bm.faces.new([x[0] for x in prev]); f.material_index = MAT['Alloy']; new.append(f)
        for l in f.loops: l[NL] = n; l[COL] = shade
    # What lies under the new cloth stays under it: neckline of the jacket, and the corner of the lining.
    P3 = [p for row in grid for p in row]; quads = [(r * C + c, r * C + c + 1, (r + 1) * C + c + 1, (r + 1) * C + c) for r in range(R - 1) for c in range(C - 1)]
    sheet = BVHTree.FromPolygons(P3, quads); moved = {}
    def put(v, to):
        d = to - v.co; v.co = to; moved[0] = moved.get(0, 0) + 1
        for k in KEYS: v[k] = Vector(v[k]) + d
    for v in {v for f in shell for v in f.verts}:
        if v.co.z < 1.462 or v.co.x * s < .04 or v.co.y > 0: continue
        loc, n, i, d = sheet.find_nearest(v.co, .016)
        if loc is None: continue
        r, c = divmod(i, C - 1); n = N[r][c]; h = (v.co - loc).dot(n); side = (v.co - loc - n * h).length
        if side < .0025 and h > -.0022: put(v, loc - n * .0022)
    liner = {v for f in bm.faces if me.materials[f.material_index].name in ('Holt | oiled cotton facing', 'Holt | bias binding') for v in f.verts}
    line = RING[s][-3:] + Ic[1:]
    for v in liner:
        if v.co.x * s < .03 or v.co.y > -.045 or v.co.z < 1.478: continue
        k = min(range(len(line)), key=lambda k: abs(line[k].z - v.co.z) + .3 * (line[k] - v.co).length); e = line[k]
        x = max(v.co.x * s, e.x * s + .0035); y = max(v.co.y, e.y + .0045)
        if (x, y) != (v.co.x * s, v.co.y): put(v, Vector((s * x, y, min(v.co.z, e.z - .001 if abs(e.z - v.co.z) < .004 else v.co.z))))
    print('TUCKED', s, moved)

gone = []
fresh = set(new); valid = [f for f in bm.faces if f not in fresh]
near = {MAT['Shell'], MAT['Edge'], MAT['Seam']}
old = {f for f in collar + roll if f.is_valid}
# faces split by the cut inherit nothing from the lists: find them by touching them
lap = {f for f in lapel if f.is_valid}
for group in (old, lap):
    grow = list(group)
    while grow:
        f = grow.pop()
        for e in f.edges:
            for g in e.link_faces:
                if g not in group and g not in fresh and g.material_index == f.material_index: group.add(g); grow.append(g)
for f in old:
    c = f.calc_center_median(); s = 1 if c.x > 0 else -1
    if f.material_index != MAT['Shell'] or angle(c, s) < CUT and c.y < .03: gone.append(f)
# loose scraps of undershirt that stuck out between the neckline and the collar
def scrap(f):
    c = f.calc_center_median(); return f.material_index == MAT['Shirt'] and .085 < abs(c.x) < .16 and -.115 < c.y < .0 and c.z > 1.474
gone += [f for f in bm.faces if scrap(f)]
gone += [f for f in lap if f not in gone] + [f for fs in snaps for f in fs]
bmesh.ops.delete(bm, geom=gone, context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
print('OLD faces removed', len(gone), 'new', len(new))
bm.to_mesh(me); bm.free()
nn = np.empty(len(me.loops) * 3, 'f'); me.attributes['_n'].data.foreach_get('vector', nn); me.attributes.remove(me.attributes['_n'])
me.normals_split_custom_set([tuple(v) for v in nn.reshape(-1, 3)]); me.update(); me.calc_loop_triangles()
print('TOTAL tris', len(me.loop_triangles), 'verts', len(me.vertices), 'keys', len(me.shape_keys.key_blocks), 'drivers', len(me.shape_keys.animation_data.drivers), 'actions', len(bpy.data.actions))
bpy.ops.wm.save_as_mainfile(filepath=out, compress=True)
