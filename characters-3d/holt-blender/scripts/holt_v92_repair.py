"""Holt-v92-56k: repair the hand-reduced game mesh from the full-resolution master.

blender -b --factory-startup Holt-v91-56k.blend -P holt_v92_repair.py -- Holt-v91-walk.blend <out.blend>

1. Sole: the inner treads become one plain plate; the lugs round the edge stay.
2. Boots: the thin side and toe seams, which the reduction had torn into slivers that look like cracks, are taken off
   (welt=15 lays an even welt there instead); the leather under them is whole.
3/5. Face and head: one welded, mirror-symmetric skin reduced again from the master, so lips and cheeks have no gaps.
4. Thumbs: a constant outward swing in every action (see THUMB). Only the thumb bones' keys change.
Weights, projection attributes, UVs and normals of new parts are read off the master's surface. Bones stay as they are.
"""
import bpy, bmesh, sys, math
import numpy as np
from mathutils import Vector, Matrix, Quaternion
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform, tessellate_polygon

args = sys.argv[sys.argv.index('--') + 1:]
hi_path, out_path = args[0], args[1]
opt = dict(a.split('=') for a in args[2:])
HEAD_TRIS = int(opt.get('head', 4100))
o = bpy.data.objects['Holt_mesh']; me = o.data; arm = o.parent
own_actions = {a.name for a in bpy.data.actions}
with bpy.data.libraries.load(hi_path) as (src, dst):
    dst.objects = ['Holt_mesh']
hi = dst.objects[0]; hm = hi.data; hm.calc_loop_triangles()
MAT = {m.name: i for i, m in enumerate(me.materials)}
HMAT = {m.name.split('.0')[0]: i for i, m in enumerate(hm.materials)}
VG = [g.name for g in o.vertex_groups]; HVG = [g.name for g in hi.vertex_groups]
POINT = ('Stubble', 'HoltFront', 'HoltProfile', 'HoltSideTint')

# ---- The master's surface, by set of materials ----
hco = np.empty(len(hm.vertices) * 3, 'f'); hm.shape_keys.key_blocks[0].data.foreach_get('co', hco); hco = hco.reshape(-1, 3)
htri = np.empty(len(hm.loop_triangles) * 3, 'i'); hm.loop_triangles.foreach_get('vertices', htri); htri = htri.reshape(-1, 3)
hloop = np.empty(len(hm.loop_triangles) * 3, 'i'); hm.loop_triangles.foreach_get('loops', hloop); hloop = hloop.reshape(-1, 3)
hmat = np.empty(len(hm.loop_triangles), 'i'); hm.loop_triangles.foreach_get('material_index', hmat)
hnor = np.empty(len(hm.loops) * 3, 'f'); hm.corner_normals.foreach_get('vector', hnor); hnor = hnor.reshape(-1, 3)
huv = {}
for u in hm.uv_layers:
    a = np.empty(len(hm.loops) * 2, 'f'); u.data.foreach_get('uv', a); huv[u.name] = a.reshape(-1, 2)
hattr = {}
for n in POINT:
    a = hm.attributes[n]; k = 1 if a.data_type == 'FLOAT' else 3
    b = np.empty(len(hco) * k, 'f'); a.data.foreach_get('value' if k == 1 else 'vector', b); hattr[n] = b.reshape(-1, k)
W = np.zeros((len(hco), len(VG)), 'f'); remap = {i: VG.index(n) for i, n in enumerate(HVG) if n in VG}
for v in hm.vertices:
    for e in v.groups:
        if e.group in remap: W[v.index, remap[e.group]] = e.weight

class Surface:
    def __init__(self, sel):
        self.ids = np.nonzero(sel)[0]
        self.bvh = BVHTree.FromPolygons([Vector(c) for c in hco], [tuple(map(int, t)) for t in htri[self.ids]])
    def at(self, p, normal=None):
        """Nearest triangle (with a like-facing normal if asked) -> master triangle index, barycentric weights."""
        best = None
        if normal is not None:
            for loc, n, i, d in self.bvh.find_nearest_range(Vector(p), .012):
                s = d + (.02 if n.dot(normal) < .2 else 0)
                if best is None or s < best[0]: best = (s, loc, i)
        if best is None:
            loc, n, i, d = self.bvh.find_nearest(Vector(p)); best = (d, loc, i)
        t = self.ids[best[2]]; a, b, c = [Vector(hco[k]) for k in htri[t]]
        w = barycentric_transform(best[1], a, b, c, Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1)))
        w = np.clip(np.array(w), 0, None); return t, w / max(w.sum(), 1e-9), best[1]
zc = hco[htri].mean(1)
FACE = [HMAT['Face'], HMAT['Profile']]
def components(tris):
    p = np.arange(len(hco)); e = np.vstack([tris[:, :2], tris[:, 1:]])
    while True:
        q = p.copy(); m = np.minimum(p[e[:, 0]], p[e[:, 1]]); np.minimum.at(q, p[e[:, 0]], m); np.minimum.at(q, p[e[:, 1]], m); q = q[q]
        if (q == p).all(): return p
        p = q
head_sel = np.isin(hmat, FACE) & (zc[:, 2] > 1.40)
head = Surface(head_sel)

new_parts = []   # (name, verts Nx3, faces, material per face, surface to read from, how to shade)

# ---- 3 / 5. Head skin --------------------------------------------------------------------
bm = bmesh.new(); vmap = {}
for t in np.nonzero(head_sel)[0]:
    vs = []
    for k in htri[t]:
        if k not in vmap: vmap[k] = bm.verts.new(hco[k])
        vs.append(vmap[k])
    try: f = bm.faces.new(vs)
    except ValueError: continue
    f.material_index = 0 if hmat[t] == FACE[0] else 1; f.smooth = True
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)
# Keep his left half and mirror it: both mouth corners, eyes and cheeks then match exactly.
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_inner=True)
for v in bm.verts:
    if abs(v.co.x) < 1e-4: v.co.x = 0
bmesh.ops.mirror(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], axis='X', merge_dist=1e-5)
bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
hd = bpy.data.meshes.new('head'); bm.to_mesh(hd); print('HEAD hi', len(hd.polygons), 'open edges', sum(1 for e in bm.edges if e.is_boundary), 'nonman', [tuple(round(c, 3) for c in e.verts[0].co) for e in bm.edges if len(e.link_faces) > 2]); bm.free()
ho = bpy.data.objects.new('head', hd); bpy.context.scene.collection.objects.link(ho)
# Region by region, so that features keep their shape and the scalp under the hair gives up the most.
bpy.context.view_layer.objects.active = ho
for x in bpy.context.selected_objects: x.select_set(False)
ho.select_set(True)
def region(c):
    x, y, z = abs(c[0]), c[1], c[2]
    if x > .071 and 1.625 < z < 1.725 and -.03 < y < .045: return 'ears'
    if x < .040 and y < -.075 and 1.590 < z < 1.637: return 'mouth'
    if x < .024 and y < -.085 and 1.637 <= z < 1.70: return 'nose'
    if .010 < x < .056 and y < -.070 and 1.664 < z < 1.706: return 'eyes'
    if z > 1.735 and y > -.075 or y > .02 and z > 1.60: return 'scalp'
    if z < 1.575 and y > -.07 or z < 1.545: return 'neck'
    return 'cheeks'
SHARE = dict(ears=520, mouth=460, nose=330, eyes=430, scalp=170, neck=270, cheeks=1000)
scale = HEAD_TRIS / sum(SHARE.values()) * 1.03
for name, want in SHARE.items():
    bpy.ops.object.mode_set(mode='OBJECT')
    pick = [region(p.center) == name for p in hd.polygons]
    hd.vertices.foreach_set('select', [False] * len(hd.vertices)); hd.edges.foreach_set('select', [False] * len(hd.edges)); hd.polygons.foreach_set('select', pick)
    n = sum(pick)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='FACE')
    bpy.ops.mesh.decimate(ratio=min(1, want * scale / n), use_symmetry=True, symmetry_axis='X')
    bpy.ops.object.mode_set(mode='OBJECT')
    print('  ', name, n, '->', sum(1 for p in hd.polygons if region(p.center) == name))
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.decimate(ratio=min(1, HEAD_TRIS / len(hd.polygons)), use_symmetry=True, symmetry_axis='X')
bpy.ops.object.mode_set(mode='OBJECT')
bm = bmesh.new(); bm.from_mesh(hd); bmesh.ops.dissolve_degenerate(bm, dist=1e-5, edges=bm.edges); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
print('HEAD low', len(bm.faces), 'open', sum(1 for e in bm.edges if e.is_boundary), 'nonman', sum(1 for e in bm.edges if len(e.link_faces) > 2)); bm.to_mesh(hd); bm.free()
hv = np.array([v.co[:] for v in hd.vertices]); hf = [tuple(p.vertices) for p in hd.polygons]
mir = BVHTree.FromPolygons([Vector(c) for c in hv], hf)
print('HEAD symmetry mm', round(1000 * max(mir.find_nearest(Vector((-c[0], c[1], c[2])))[3] for c in hv), 3))
# Shading: the master's normals, averaged over a few millimetres where a coarse triangle would otherwise carry
# the slope of one tiny fold across a whole cheek.
hids = np.unique(htri[head_sel]); vn_ = np.zeros_like(hco)
for k in range(3): np.add.at(vn_, htri[head_sel][:, k], hnor[hloop[head_sel][:, k]])
hp, hn = hco[hids], vn_[hids]; hn /= np.maximum(np.linalg.norm(hn, axis=1, keepdims=True), 1e-9)
SOFT = dict(cheeks=.008, neck=.008, scalp=.008, nose=.003, eyes=.0025, mouth=.0018, ears=0)
low_n = np.array([v.normal[:] for v in hd.vertices]); head_n = []
for c, n in zip(hv, low_n):
    r = SOFT[region(c)] * float(opt.get('soft', 1.7))
    if not r: head_n.append(None); continue
    acc = np.zeros(3)
    for q, sgn in ((c, 1), (c * [-1, 1, 1], -1)):          # both halves of the face alike
        w = np.exp(-((hp - q) ** 2).sum(1) / (r * r)) * (hn @ (n * [sgn, 1, 1]) > .3); acc += (hn * w[:, None]).sum(0) * [sgn, 1, 1]
    head_n.append(Vector(acc).normalized() if np.linalg.norm(acc) > 1e-6 else None)
new_parts.append(('head', hv, hf, [MAT['Face'] if p.material_index == 0 else MAT['Profile'] for p in hd.polygons], head, 'surface'))
bpy.data.objects.remove(ho, do_unlink=True)

# ---- What goes from the reduced mesh ------------------------------------------------------
me.calc_loop_triangles()
co = np.array([v.co[:] for v in me.vertices]); mi = np.array([p.material_index for p in me.polygons])
pc = np.array([co[list(p.vertices)].mean(0) for p in me.polygons])
key = {}; wid = np.empty(len(co), 'i')
for i, c in enumerate(np.round(co / 2e-5).astype(np.int64)): wid[i] = key.setdefault(tuple(c), len(key))
par = list(range(len(key)))
def root(i):
    while par[i] != i: par[i] = par[par[i]]; i = par[i]
    return i
for p in me.polygons:
    if p.material_index in (MAT['WedgeSole'], MAT['Seam'], MAT['Boot']):
        r = root(wid[p.vertices[0]])
        for v in p.vertices[1:]: par[root(wid[v])] = r
isle = {}
for p in me.polygons:
    if p.material_index in (MAT['WedgeSole'], MAT['Seam'], MAT['Boot']): isle.setdefault((p.material_index, root(wid[p.vertices[0]])), []).append(p.index)
drop = np.zeros(len(me.polygons), bool)
drop |= np.isin(mi, [MAT['Face'], MAT['Profile']]) & (pc[:, 2] > 1.40)
drop |= mi == MAT['Blend']                      # transparent leftovers of the old face feathering

# ---- 1. Sole plate -------------------------------------------------------------------------
sole_base = Surface(hmat == HMAT['WedgeSole'])
for side in (1, -1):
    ring, inner = [], []
    for (mt, r), faces in isle.items():
        if mt != MAT['WedgeSole'] or len(faces) > 100: continue
        q = co[sorted({v for f in faces for v in me.polygons[f].vertices})] * [side, 1, 1]
        if q[:, 0].mean() < 0: continue
        c = (q.min(0) + q.max(0)) / 2
        if -.19 <= c[1] <= .05 and .105 < c[0] < .1765: inner.append((faces, q)); drop[faces] = True
        else: ring.append((c, q))
    print('SOLE side', side, 'lugs kept', len(ring), 'treads removed', len(inner))
    rows = np.linspace(-.200, .061, 13); allq = sorted([(c[1], q[:, 2].min()) for c, q in ring] + [((q[:, 1].min() + q[:, 1].max()) / 2, q[:, 2].min()) for _, q in inner])
    ys = np.array([a for a, _ in allq]); zs = np.array([b for _, b in allq])
    pts = []
    for y in rows:
        near = [(c, q) for c, q in ring if q[:, 1].min() - .012 < y < q[:, 1].max() + .012]
        L = [q[:, 0].max() for c, q in near if c[0] < .125]; R = [q[:, 0].min() for c, q in near if c[0] > .165]
        pts.append([max(L) if L else np.nan, min(R) if R else np.nan])
    pts = np.array(pts)
    for k in (0, 1):
        ok = ~np.isnan(pts[:, k]); pts[:, k] = np.interp(rows, rows[ok], pts[ok, k])
        s = pts[:, k].copy(); pts[1:-1, k] = (s[:-2] + 2 * s[1:-1] + s[2:]) / 4
    pts[:, 0] += .003; pts[:, 1] -= .003
    mid_ = pts.mean(1); half = (pts[:, 1] - pts[:, 0]) / 2
    half[0] *= .62; half[-1] *= .72; half[1] *= .93; half[-2] *= .95
    k = np.exp(-((rows[:, None] - ys[None]) / .012) ** 2); zb = (k * zs).sum(1) / k.sum(1)
    V, F = [], []
    for y, c, h, z in zip(rows, mid_, half, zb):
        for lift, u in ((.0135, -1), (.0055, -.93), (.0050, 0), (.0055, .93), (.0135, 1)): V.append((side * (c + u * h), y, z + lift))
    n = 5
    for r in range(len(rows) - 1):
        for u in range(n - 1): F.append((r * n + u, r * n + u + 1, (r + 1) * n + u + 1, (r + 1) * n + u))
    F.append((0, 1, 2, 3, 4)); e = (len(rows) - 1) * n; F.append((e + 4, e + 3, e + 2, e + 1, e))
    if side < 0: F = [f[::-1] for f in F]
    new_parts.append(('sole', np.array(V), F, [MAT['WedgeSole']] * len(F), sole_base, 'flat'))

# ---- 4a. Thumbs and fingers: reduced again, each in one piece --------------------------------------
# Their skin takes the fingers' material: it reads the same strip of the profile photograph.
def thumb_uv(p, tris):
    zlo = min(hco[k][2] for k in np.unique(tris)); ylo = min(hco[k][1] for k in np.unique(tris))
    return {'Stubble': (0,), 'HoltFront': (.555 + (p[2] - zlo) * 1.5, .028 + (p[1] - ylo) * 1.5, 0),
            'HoltProfile': (.555 + (p[2] - zlo) * 1.5, .028 + (p[1] - ylo) * 1.5, .658), 'HoltSideTint': (.658,) * 3}
fixed = {}
for side in ('Left', 'Right'):
    cols = [VG.index(side + 'Thumb%d' % i) for i in (1, 2, 3)]
    hw = W[:, cols].sum(1)[htri].mean(1)
    mw = np.array([sum(e.weight for e in v.groups if e.group in cols) for v in me.vertices])
    fcols = [VG.index(side + f + str(i)) for f in ('Index', 'Middle', 'Ring', 'Pinky') for i in (1, 2, 3)]
    hf_ = W[:, fcols].sum(1)[htri].mean(1); mf_ = np.array([sum(e.weight for e in v.groups if e.group in fcols) for v in me.vertices])
    jobs = [('Skin', hw > .5, int(opt.get('tskin', 130)), 'thumb'), ('Boot', hw > .5, int(opt.get('tboot', 90)), 'thumb')]
    fsel = (hmat == HMAT['Profile']) & (hf_ > .5); lab_ = components(htri[fsel])[htri[fsel][:, 0]]; near_ = np.nonzero(fsel)[0]
    # The master's pieces are not joined at their seams, so group them by finger instead of by island.
    owner = np.array([VG[fcols[int(np.argmax(W[htri[t]][:, fcols].sum(0)))]][len(side):-1] for t in near_])
    for f in ('Index', 'Middle', 'Ring', 'Pinky'):
        m_ = np.zeros(len(htri), bool); m_[near_[owner == f]] = True; jobs.append(('Profile', m_, int(opt.get('finger', 110)), f))
    for mname, where, goal, what in jobs:
        sel = (hmat == HMAT[mname]) & where; t = htri[sel]; ids, inv = np.unique(t, return_inverse=True)
        tb = bmesh.new(); vs = [tb.verts.new(hco[k]) for k in ids]
        for f in inv.reshape(-1, 3):
            if len(set(f)) == 3: tb.faces.new([vs[k] for k in f])
        bmesh.ops.remove_doubles(tb, verts=tb.verts, dist=2e-5)
        # Pin-prick holes at the fingertips close to a point.
        left = {v for e in tb.edges if e.is_boundary for v in e.verts}
        while left:
            loop = [left.pop()]
            for v in loop:
                for e in v.link_edges:
                    u = e.other_vert(v)
                    if e.is_boundary and u in left: left.discard(u); loop.append(u)
            mid_ = sum((v.co for v in loop), Vector()) / len(loop)
            if max((v.co - mid_).length for v in loop) < .0025: bmesh.ops.pointmerge(tb, verts=loop, merge_co=mid_)
        open_ = sum(1 for e in tb.edges if e.is_boundary)
        tm = bpy.data.meshes.new('t'); tb.to_mesh(tm); n0 = len(tb.faces); tb.free(); to = bpy.data.objects.new('t', tm); bpy.context.scene.collection.objects.link(to)
        bpy.context.view_layer.objects.active = to; dm = to.modifiers.new('d', 'DECIMATE'); dm.ratio = goal / len(tm.polygons); dm.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier='d'); tm.update()
        V = np.array([v.co[:] for v in tm.vertices]); F = [tuple(p.vertices) for p in tm.polygons]
        name = ' '.join((side, what, mname)); print('  ', name, n0, 'open', open_, '->', len(F))
        if mname == 'Skin':
            fixed[name] = [thumb_uv(v, t) for v in V]
            for i, v in enumerate(tm.vertices):         # the end inside the sleeve draws in, so it cannot show through
                k = min(1, max(0, (V[i][2] - .8165) / .008)); V[i] -= np.array(v.normal) * .0028 * k
        elif what == 'thumb':
            for i, v in enumerate(tm.vertices): V[i] += np.array(v.normal) * .0006
        new_parts.append((name, V, F, [MAT['Profile' if mname == 'Skin' else mname]] * len(F), Surface(sel), 'surface'))
        bpy.data.objects.remove(to, do_unlink=True)
    for p in me.polygons:
        if p.material_index in (MAT['Skin'], MAT['Boot']) and np.mean([mw[v] for v in p.vertices]) > .5: drop[p.index] = True
        if p.material_index == MAT['Profile'] and np.mean([mf_[v] for v in p.vertices]) > .5: drop[p.index] = True

# ---- 2. Boot seams ---------------------------------------------------------------------------
# The welt follows the master's seam line but is laid on the reduced boot, a hair above the leather.
big = [f for (mt, r), fs in isle.items() if mt == MAT['Boot'] and len(fs) > 300 for f in fs]
btris = [t for t in me.loop_triangles if t.polygon_index in set(big)]
boot = BVHTree.FromPolygons([Vector(c) for c in co], [tuple(t.vertices) for t in btris])
hs = np.nonzero((hmat == HMAT['Seam']) & (zc[:, 2] < .25))[0]; comp = components(htri[hs]); lab = comp[htri[hs][:, 0]]
key2 = {}; w2 = np.array([key2.setdefault(tuple(k), len(key2)) for k in np.round(hco / 2e-5).astype(np.int64)])
seam_surface = Surface(hmat == HMAT['Boot'])
lines = 0; WELT = int(opt.get('welt', 0))
for r in np.unique(lab):
    q = hco[np.unique(htri[hs][lab == r])]; lo, up = q.min(0), q.max(0); ext = up - lo
    x0 = abs(q[:, 0].mean()); ymid = q[:, 1].mean()
    kind = 'side' if ext[2] > .15 and abs(lo[1] + .051) < .012 and abs(up[1] + .027) < .012 and 200 < (lab == r).sum() < 230 else 'toe' if abs(lo[1] + .158) < .012 and abs(up[1] + .119) < .012 and ext[2] < .06 else None
    if not kind: continue
    lines += 1
    # Centre line: walk along the strip in slices of its long axis.
    ax = 2; s = (q[:, ax] - lo[ax]) / ext[ax]; N = (WELT or 15) if kind == 'side' else 8
    if kind == 'toe':
        c0 = q - q.mean(0); ax_v = np.linalg.svd(c0, full_matrices=False)[2][0]; s = c0 @ ax_v; s = (s - s.min()) / np.ptp(s)
    line = []
    for u in np.linspace(.01, .99, N):
        k = np.exp(-((s - u) / (.35 / N)) ** 2); line.append((q * k[:, None]).sum(0) / k.sum())
    line = np.array(line)
    V, F = [], []; wd = .0019
    P = []
    for p in line:
        loc, n, i, d = boot.find_nearest(Vector(p)); P.append((loc, n))
    P = [(l, sum((P[max(0, min(len(P) - 1, i + k))][1] for k in (-1, 0, 1)), Vector()).normalized()) for i, (l, n) in enumerate(P)]
    for i, (loc, n) in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)][0] - P[max(i - 1, 0)][0]).normalized(); b = t.cross(n).normalized()
        taper = 1 if 0 < i < len(P) - 1 else .55
        for u, h in ((-1, -.0007), (-.45, .0009), (.45, .0009), (1, -.0007)):
            a = loc + b * (u * wd * taper); l2, n2, _, _ = boot.find_nearest(a); V.append((l2 + n * h)[:])
    for i in range(len(P) - 1):
        for u in range(3): F.append((i * 4 + u, i * 4 + u + 1, i * 4 + u + 5, i * 4 + u + 4))
    a, b_, c = [Vector(V[k]) for k in F[1][:3]]
    if (b_ - a).cross(c - a).dot(P[0][1]) < 0: F = [f[::-1] for f in F]
    if WELT: new_parts.append(('welt', np.array(V), F, [MAT['Seam']] * len(F), seam_surface, 'smooth'))
    # Remove its torn counterpart(s): slivers of the reduced strip lying along this line.
    for (mt, rr), faces in isle.items():
        if mt != MAT['Seam']: continue
        qq = co[sorted({v for f in faces for v in me.polygons[f].vertices})]
        if qq[:, 2].max() > .25: continue
        far = max(min(np.linalg.norm(line - x, axis=1)) for x in qq)
        if far < (.011 if kind == 'side' else .010): drop[faces] = True
print('WELTS', lines)
print('DROP faces', drop.sum(), 'tris', sum(len(me.polygons[i].vertices) - 2 for i in np.nonzero(drop)[0]))

# ---- Assemble: keep every surviving vertex, weight, key, UV and normal -------------------------
old_n = np.empty(len(me.loops) * 3, 'f'); me.corner_normals.foreach_get('vector', old_n); old_n = old_n.reshape(-1, 3)
tag = me.attributes.new('_n', 'FLOAT_VECTOR', 'CORNER'); tag.data.foreach_set('vector', old_n.ravel())
drv_ok = len(me.shape_keys.animation_data.drivers)
bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
dl = bm.verts.layers.deform.verify(); nl = bm.loops.layers.float_vector['_n']
uvl = {u.name: bm.loops.layers.uv[u.name] for u in me.uv_layers}; cl = bm.loops.layers.color.get('Color')
pl = {n: (bm.verts.layers.float if hattr[n].shape[1] == 1 else bm.verts.layers.float_vector)[n] for n in POINT}
keys = [bm.verts.layers.shape[k.name] for k in me.shape_keys.key_blocks]
bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.nonzero(drop)[0]], context='FACES')
stats = {}
for name, V, F, mats, surf, shade in new_parts:
    tmp = bmesh.new(); tv = [tmp.verts.new(v) for v in V]
    for f in F: tmp.faces.new([tv[i] for i in f]).smooth = shade != 'flat'
    tmp.normal_update(); vn = [v.normal.copy() for v in tv]; fn = [f.normal.copy() for f in tmp.faces]; tmp.free()
    bv = []
    hits = []
    for vi, (v, n) in enumerate(zip(V, vn)):
        t, w, loc = surf.at(v, n if shade == 'surface' else None); hits.append((t, w))
        x = bm.verts.new(v); bv.append(x)
        ww = (W[htri[t]] * w[:, None]).sum(0); idx = np.argsort(ww)[::-1][:4]; tot = ww[idx].sum()
        for i in idx:
            if ww[i] > 1e-4: x[dl][int(i)] = float(ww[i] / tot)
        for a in POINT:
            val = fixed[name][vi][a] if name in fixed else (hattr[a][htri[t]] * w[:, None]).sum(0); x[pl[a]] = float(val[0]) if len(val) == 1 else Vector(val)
        for k in keys: x[k] = Vector(v)
    for f, m, n in zip(F, mats, fn):
        face = bm.faces.new([bv[i] for i in f]); face.material_index = m; face.smooth = True
        for l, i in zip(face.loops, f):
            t, w = hits[i]
            l[nl] = n if shade == 'flat' else head_n[i] if name == 'head' and head_n[i] else (Vector((hnor[hloop[t]] * w[:, None]).sum(0)).normalized() if shade == 'surface' else vn[i])
            for u in uvl: l[uvl[u]].uv = (huv[u][hloop[t]] * w[:, None]).sum(0) if u in huv else (0, 0)
            if cl: l[cl] = (.62, .62, .62, 1) if name == 'welt' else (1, 1, 1, 1)
    s = stats.setdefault(name, [0, 0]); s[0] += len(V); s[1] += sum(len(f) - 2 for f in F)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
bm.to_mesh(me); bm.free()
nn = np.empty(len(me.loops) * 3, 'f'); me.attributes['_n'].data.foreach_get('vector', nn)
me.attributes.remove(me.attributes['_n'])
me.normals_split_custom_set([tuple(v) for v in nn.reshape(-1, 3)])
me.update(); me.calc_loop_triangles()
print('PARTS', stats, 'TOTAL tris', len(me.loop_triangles), 'verts', len(me.vertices), 'keys', len(me.shape_keys.key_blocks), 'drivers', len(me.shape_keys.animation_data.drivers), '/', drv_ok)

# ---- 4. Thumbs ------------------------------------------------------------------------------
# Degrees about armature axes through each joint at rest, for his left hand; the right one mirrors.
THUMB = {'Thumb1': [float(x) for x in opt.get('t1', '-10,16,0').split(',')], 'Thumb2': [float(x) for x in opt.get('t2', '0,0,0').split(',')], 'Thumb3': [float(x) for x in opt.get('t3', '0,0,0').split(',')]}
def swing(side, bone):
    x, y, z = THUMB[bone]; s = 1 if side == 'Left' else -1
    R = (Matrix.Rotation(math.radians(z * s), 3, 'Z') @ Matrix.Rotation(math.radians(y * s), 3, 'Y') @ Matrix.Rotation(math.radians(x), 3, 'X'))
    B = arm.data.bones[side + bone].matrix_local.to_3x3(); return (B.inverted() @ R @ B).to_quaternion()
def curves(a):
    for l in a.layers:
        for s in l.strips:
            for b in s.channelbags: yield from b.fcurves
turned = 0
for a in bpy.data.actions:
    for side in ('Left', 'Right'):
        for bone in THUMB:
            if not any(THUMB[bone]): continue
            q = swing(side, bone); path = 'pose.bones["%s%s"].rotation_quaternion' % (side, bone)
            fc = {c.array_index: c for c in curves(a) if c.data_path == path}
            if len(fc) < 4: continue
            n = len(fc[0].keyframe_points); assert all(len(c.keyframe_points) == n for c in fc.values()), (a.name, bone)
            for i in range(n):
                k = q @ Quaternion([fc[j].keyframe_points[i].co[1] for j in range(4)])
                for j in range(4):
                    kp = fc[j].keyframe_points[i]; d = k[j] - kp.co[1]; kp.co[1] = k[j]; kp.handle_left[1] += d; kp.handle_right[1] += d
            for c in fc.values(): c.update()
            turned += 1
print('THUMB curves', turned)
# Use, right hand: while it grips (Oppose.R above .11) the index finger closes over the thumb. The thumb gives
# way by GRIP degrees more, in and out with the grip, so that it rests against the finger instead of inside it.
GRIP = float(opt.get('grip', 17)); use = list(curves(bpy.data.actions['Use']))
grip = next(c for c in use if c.data_path == 'pose.bones["Oppose.R"].rotation_euler' and c.array_index == 0)
fc = {c.array_index: c for c in use if c.data_path == 'pose.bones["RightThumb1"].rotation_quaternion'}
B_ = arm.data.bones['RightThumb1'].matrix_local.to_3x3(); peak = 0
for i in range(len(fc[0].keyframe_points)):
    u = min(1, max(0, (grip.evaluate(fc[0].keyframe_points[i].co[0]) - .11) / .09)); u = u * u * (3 - 2 * u); peak = max(peak, u)
    k = (B_.inverted() @ Matrix.Rotation(math.radians(-GRIP * u), 3, 'Y') @ B_).to_quaternion() @ Quaternion([fc[n].keyframe_points[i].co[1] for n in range(4)])
    for n in range(4):
        kp = fc[n].keyframe_points[i]; d = k[n] - kp.co[1]; kp.co[1] = k[n]; kp.handle_left[1] += d; kp.handle_right[1] += d
for c in fc.values(): c.update()
print('GRIP peak', round(peak, 2))
for a in list(bpy.data.actions):
    if a.name not in own_actions: bpy.data.actions.remove(a)
# The dark backing between the lips caught the rim light as a white speck, and left room to look past it from the side.
lip = {v for p in me.polygons if p.material_index == MAT['Mouth'] for v in p.vertices}
for v in lip:
    for k in me.shape_keys.key_blocks: k.data[v].co.y -= float(opt.get('lip', .008))
    me.vertices[v].co.y -= float(opt.get('lip', .008))
me.update()
bpy.data.materials['Mouth'].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0
for x in list(bpy.data.objects):
    if x.name.startswith('Holt_mesh') and x is not o: bpy.data.objects.remove(x, do_unlink=True)
bpy.data.meshes.remove(hm)
for m in list(bpy.data.materials):
    if m.users == 0: bpy.data.materials.remove(m)
bpy.ops.outliner.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True) if opt.get('purge') else None
bpy.ops.wm.save_as_mainfile(filepath=out_path, compress=bpy.data.use_autopack or True)
print('SAVED', out_path)
