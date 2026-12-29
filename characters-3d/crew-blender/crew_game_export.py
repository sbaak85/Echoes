"""Export a crew member (reduced NPC) for the browser 3D scenes.

blender -b --factory-startup <Ian-v11-45k.blend> -P crew_game_export.py -- Ian <out.glb> [body size] [head size]

Never saves the .blend. The Blender-only shaders (procedural weave, painted colours, the two face projections)
are baked into two atlases, one for the body with all its gear and one for head and eyes. Parts without a picture
(webbing, metal, thread, soles) take their colour from the vertices and only a swatch of the atlas, so they need no
seams. The hair keeps its strand picture and vertex colours. What was 60 material slots becomes four draws:
  <who> body   base colour, normal, roughness/metal, light of the small displays
  <who> head   the same for face, neck and eyes
  <who> hair   strands (hair, beard, brows, lashes) and the smooth shell under them
Writes <out.glb> and <out>.json (clip lengths, walking speed). The runtime is scenes-3d/_shared/crew-avatar.js.
"""
import bpy, sys, json, math, time
import numpy as np
from pathlib import Path

who, out, *rest = sys.argv[sys.argv.index('--') + 1:]
out = Path(out).resolve(); assert out.suffix == '.glb'; out.parent.mkdir(parents=True, exist_ok=True)
BODY, HEAD = (int(rest[0]) if rest else 2048), (int(rest[1]) if len(rest) > 1 else 2048)
t0 = time.time(); sc = bpy.context.scene; fps = sc.render.fps
body = bpy.data.objects['Holt_mesh']; rig = body.parent
D = lambda n: bpy.data.objects.get(f'{who} | {n}')
# game name: (action, authored speed m/s)
CLIPS = {'Idle_b': ('Idle_b', 0), 'Idle_a': ('Idle_a', 0), 'Walk': ('Walk2_v87', 4.8 / 3.6), 'Jog': ('Jog8_v2_v87', 8 / 3.6),
         'Idle_to_Use': ('Idle_to_Use', 0), 'Use': ('Use', 0), 'Use_to_Idle': ('Use_to_Idle', 0)}
tris = lambda m: sum(len(p.vertices) - 2 for p in m.polygons)
total = sum(tris(o.data) for o in bpy.data.objects if o.type == 'MESH')

def only(objs, active=None):
    for x in bpy.context.selected_objects: x.select_set(False)
    for x in objs: x.select_set(True)
    bpy.context.view_layer.objects.active = active or objs[0]

# ---- 1. Atlases ------------------------------------------------------------------------
rig.data.pose_position = 'REST'
sc.render.engine = 'CYCLES'; sc.cycles.samples = 4; sc.cycles.use_denoising = False
sc.render.threads_mode = 'FIXED'; sc.render.threads = 12

STRIP = 32 / 2048                                       # swatches along the top edge
def flat(m): return not any(n.type == 'TEX_IMAGE' and n.image for n in m.node_tree.nodes) and 'Skin' not in m.name
swatches = {}

def unwrap(objs, scale, px):
    for o in objs:
        me = o.data
        old = me.uv_layers.active.name if me.uv_layers else None
        # texture nodes without a map of their own keep reading the old one
        for m in {m for m in me.materials if m}:
            nt = m.node_tree
            for n in [n for n in nt.nodes if n.type == 'TEX_IMAGE' and not n.inputs[0].is_linked]:
                u = nt.nodes.new('ShaderNodeUVMap'); u.uv_map = old or ''; nt.links.new(u.outputs[0], n.inputs[0])
        a = me.uv_layers.new(name='Atlas'); me.uv_layers.active = a; a.active_render = True
    painted = {o: [flat(o.data.materials[p.material_index]) for p in o.data.polygons] for o in objs}
    for o in objs:
        for p, f in zip(o.data.polygons, painted[o]):
            if f: swatches.setdefault(o.data.materials[p.material_index].name, len(swatches))
    def pick():
        for o in objs:
            me = o.data; me.vertices.foreach_set('select', [False] * len(me.vertices)); me.edges.foreach_set('select', [False] * len(me.edges)); me.polygons.foreach_set('select', [not f for f in painted[o]]); me.polygons.foreach_set('hide', painted[o])      # packing takes every face it can see
        only(objs); bpy.context.tool_settings.mesh_select_mode = (False, False, True); bpy.ops.object.mode_set(mode='EDIT')
    pick()
    bpy.ops.uv.smart_project(angle_limit=math.radians(80), island_margin=.001, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    # the same number of pixels everywhere, more where it is looked at
    for o in objs:
        me = o.data; uv = np.empty(len(me.loops) * 2, 'f'); me.uv_layers['Atlas'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
        a3 = a2 = 0.
        for p, skip in zip(me.polygons, painted[o]):
            if skip: continue
            q = uv[p.loop_start:p.loop_start + p.loop_total]; x, y = q[:, 0], q[:, 1]
            a2 += abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1))) / 2; a3 += p.area
        k = math.sqrt(a3 / max(a2, 1e-12)); f = np.ones(len(me.loops), 'f')
        for p in me.polygons:
            f[p.loop_start:p.loop_start + p.loop_total] = k * scale(o, me.materials[p.material_index].name, p)
        uv *= f[:, None]; me.uv_layers['Atlas'].data.foreach_set('uv', uv.ravel())
    pick(); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(udim_source='ACTIVE_UDIM', margin_method='FRACTION', margin=5 / px, shape_method='CONCAVE', rotate=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in objs: o.data.polygons.foreach_set('hide', [False] * len(o.data.polygons)); o.data.vertices.foreach_set('hide', [False] * len(o.data.vertices)); o.data.edges.foreach_set('hide', [False] * len(o.data.edges))
    used = 0
    for o in objs:
        me = o.data; uv = np.empty(len(me.loops) * 2, 'f'); me.uv_layers['Atlas'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
        uv[:, 1] *= 1 - STRIP                              # a hair's breadth lower, to free the swatch row
        for p, f in zip(me.polygons, painted[o]):
            if f: uv[p.loop_start:p.loop_start + p.loop_total] = ((swatches[me.materials[p.material_index].name] + .5) * STRIP, 1 - STRIP / 2)
        me.uv_layers['Atlas'].data.foreach_set('uv', uv.ravel())
        for p in me.polygons:
            q = uv[p.loop_start:p.loop_start + p.loop_total]; x, y = q[:, 0], q[:, 1]; used += abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1))) / 2
    print('ATLAS', objs[0].name, 'filled %.0f%%' % (used * 100), round(time.time() - t0, 1), flush=True)

def fill(a, hole):
    """Give the empty part of a picture the colours next to it, so nothing dark creeps in at a distance."""
    w = (~hole).astype('f')[..., None]; levels = [(a * w, w)]
    while levels[-1][0].shape[0] > 1:
        c, v = levels[-1]; q = lambda t: t[::2, ::2] + t[1::2, ::2] + t[::2, 1::2] + t[1::2, 1::2]
        c, v = q(c), q(v); n = np.maximum(v, 1); levels.append((c / n, v / n))
    c = levels[-1][0] / np.maximum(levels[-1][1], 1e-6)
    for d, v in reversed(levels[:-1]): c = np.where(v > 1e-6, d / np.maximum(v, 1e-6), np.repeat(np.repeat(c, 2, 0), 2, 1))
    return c

def bake(objs, sizes, tag):
    """Every channel of the real shaders, read straight from the Principled inputs."""
    mats = {m for o in objs for i, m in enumerate(o.data.materials) if m}
    img = {}
    for ch, size in sizes.items():
        im = bpy.data.images.new(f'{who} {tag} {ch}', size, size, alpha=False, is_data=True, float_buffer=True); im.pixels.foreach_set(np.full(size * size * 4, -1, 'f')); im.update()
        undo = []
        for m in mats:
            nt = m.node_tree; bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); outn = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output)
            tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = im
            for n in nt.nodes: n.select = False
            tx.select = True; nt.nodes.active = tx; made = [tx]; back = outn.inputs[0].links[0].from_socket
            if ch != 'Normal':
                em = nt.nodes.new('ShaderNodeEmission'); made.append(em); s = bs.inputs[ch]
                if s.is_linked: nt.links.new(s.links[0].from_socket, em.inputs[0])
                else:
                    v = s.default_value; em.inputs[0].default_value = (*v[:3], 1) if hasattr(v, '__len__') else (v, v, v, 1)
                if ch == 'Emission Color': em.inputs[1].default_value = bs.inputs['Emission Strength'].default_value
                nt.links.new(em.outputs[0], outn.inputs[0])
            undo.append((nt, made, back, outn))
        only(objs)
        kw = dict(use_clear=False, margin=3, margin_type='EXTEND', uv_layer='Atlas')
        if ch == 'Normal': bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT', **kw)
        else: bpy.ops.object.bake(type='EMIT', **kw)
        a = np.empty((size, size, 4), 'f'); im.pixels.foreach_get(a.ravel()); a = a[..., :3]
        if ch == 'Base Color' and swatches and tag == 'body':
            for o in objs: c = o.data.color_attributes.new('Paint', 'FLOAT_COLOR', 'CORNER'); o.data.color_attributes.active_color = c; o.data.attributes.active_color_index = list(o.data.color_attributes).index(c)
            bpy.ops.object.bake(type='EMIT', target='VERTEX_COLORS', use_clear=False)
        a = fill(a, a.min(-1) < -.5)
        k = size * 32 // 2048
        for name, i in (swatches if tag == 'body' else {}).items():
            bs = next(n for n in bpy.data.materials[name].node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); v = (1, 1, 1) if ch == 'Base Color' else (.5, .5, 1) if ch == 'Normal' else bs.inputs[ch].default_value
            if ch == 'Emission Color': v = np.array(v[:3]) * bs.inputs['Emission Strength'].default_value
            assert ch in ('Base Color', 'Normal') or not bs.inputs[ch].is_linked, (name, ch)
            a[-k:, i * k:(i + 1) * k] = v
        for nt, made, back, outn in undo:
            nt.links.new(back, outn.inputs[0])
            for n in made: nt.nodes.remove(n)
        img[ch] = (im, a)
        print('BAKE', tag, ch, round(float(a[..., :3].mean()), 3), 'max', round(float(a[..., :3].max()), 2), round(time.time() - t0, 1), flush=True)
    return img

def picture(name, a, data):
    h, w = a.shape[:2]; im = bpy.data.images.new(name, w, h, alpha=False, is_data=data); b = np.ones((h, w, 4), 'f'); b[..., :3] = np.clip(a[..., :3], 0, 1)
    im.pixels.foreach_set(b.ravel()); im.update(); im.pack(); return im

srgb = lambda e: np.where(e <= .0031308, e * 12.92, 1.055 * np.maximum(e, 1e-9) ** (1 / 2.4) - .055)
def finish(img, tag):
    m = bpy.data.materials.new(f'{who} {tag}'); m.use_nodes = True; nt = m.node_tree; bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    def tex(im): n = nt.nodes.new('ShaderNodeTexImage'); n.image = im; return n.outputs[0]
    if who == 'Rena' and tag == 'body':                    # her slate navy sank to black under the lamps of the ship
        c = img['Base Color'][1]; l = c.mean(-1); k = np.clip((c[..., 2] / np.maximum(c[..., 0], 1e-5) - 1.15) / .25, 0, 1) * np.clip((.10 - l) / .05, 0, 1)
        c *= 1 + k[..., None] * (np.array((1.7, 2.0, 2.45)) - 1)
    colour = tex(picture(f'{who} {tag} colour', srgb(np.clip(img['Base Color'][1], 0, 1)), False))
    if tag == 'body':                                      # painted parts: white swatch x vertex colour
        c = nt.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'Paint'; x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1
        nt.links.new(c.outputs[0], x.inputs[6]); nt.links.new(colour, x.inputs[7]); colour = x.outputs[2]
    nt.links.new(colour, bs.inputs['Base Color'])
    n = img['Normal'][1]; nm = nt.nodes.new('ShaderNodeNormalMap'); nm.uv_map = 'Atlas'
    nt.links.new(tex(picture(f'{who} {tag} normal', n, True)), nm.inputs['Color']); nt.links.new(nm.outputs[0], bs.inputs['Normal'])
    r = img['Roughness'][1][..., 0]; rm = np.ones((*r.shape, 3), 'f'); rm[..., 1] = r; rm[..., 2] = img['Metallic'][1][..., 0]
    if 'Specular IOR Level' in img: rm[..., 1] = 1 - (1 - r) * np.clip(.25 + .75 * img['Specular IOR Level'][1][..., 0] / .38, 0, 1)      # dull where the shader takes the shine away
    sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(tex(picture(f'{who} {tag} rough metal', rm, True)), sp.inputs[0]); nt.links.new(sp.outputs[1], bs.inputs['Roughness']); nt.links.new(sp.outputs[2], bs.inputs['Metallic'])
    if 'Emission Color' in img:
        e = img['Emission Color'][1][..., :3]; top = float(e.max())
        if top > .01:
            nt.links.new(tex(picture(f'{who} {tag} light', srgb(e / top), False)), bs.inputs['Emission Color']); bs.inputs['Emission Strength'].default_value = min(top, 4)
    return m

gear = [o for o in (body, *(D(n) for n in ('Harness L', 'Harness R', 'Scapular bridge', 'Comms R', 'Telemetry L', 'Hair tie',
    'Driver roll and ring spanner', 'Locking D clip', 'Open tool pouch', 'Rear locking plate', 'Terry towel', 'Mouth lining',
    'Standing collar', 'Gold zips and cargo pockets', 'Rank bars and buckle', 'Brass studs',
    'Arms', 'Brass zips and cargo pockets', 'Field electronics', 'Wrist computer', 'Spectacles', 'Radio', 'Radio lamp'))) if o]
# strands with a picture stay hair; plain ones (Mira's brows and lashes) take their colour from the vertices like the gear
pictured = lambda o: any(n.type == 'TEX_IMAGE' and n.image for m in o.data.materials for n in m.node_tree.nodes)
strands = [o for o in (D('Hair'), D('Beard'), D('Brows'), D('Lashes')) if o]
gear += [o for o in strands if not pictured(o)]; strands = [o for o in strands if pictured(o)]
face = [D('Head'), D('Eyes')]
def body_scale(o, mat, p):
    if o is body: return 1.35 if mat == 'Profile' or 'Skin' in mat else 1.6 if 'E7' in mat or 'zip teeth' in mat or who in ('Mira', 'Rena') and 'upper arms' in mat else .8 if mat == 'WedgeSole' else 1.
    if 'Zip strip' in mat: return 1.6
    if 'Labels' in mat or 'Wrist screen' in mat: return 2.6         # small print
    return 1.5 if 'Telemetry' in o.name or 'Comms' in o.name else 1.1
def head_scale(o, mat, p):
    if 'Eyes' in o.name: return 2.6
    c = p.center; return .35 if c.z < 1.52 else .4 if c.y > .0 or c.z > 1.76 else 1.5 if c.y < -.07 else .9
unwrap(gear, body_scale, BODY); unwrap(face, head_scale, HEAD)
bm = finish(bake(gear, {'Base Color': BODY, 'Normal': BODY, 'Roughness': BODY // 2, 'Metallic': BODY // 2, 'Emission Color': BODY // 2}, 'body'), 'body')
hm = finish(bake(face, {'Base Color': HEAD, 'Normal': HEAD // 2, 'Roughness': HEAD // 2, 'Metallic': HEAD // 2, 'Specular IOR Level': HEAD // 2}, 'head'), 'head')

# ---- 2. Hair: strand pictures and vertex colours, nothing to bake --------------------------
def hair_material(src, tag, width):
    old = next(n for n in src.node_tree.nodes if n.type == 'TEX_IMAGE').image
    im = old.copy(); im.name = f'{who} {tag}'
    if old.colorspace_settings.name == 'Non-Color':        # glTF reads every colour picture as sRGB: without this the strands come out at half their brightness
        px = np.empty((old.size[0] * old.size[1], 4), 'f'); old.pixels.foreach_get(px.ravel()); px[:, :3] = srgb(px[:, :3])
        im.colorspace_settings.name = 'sRGB'; im.pixels.foreach_set(px.ravel()); im.update()
    im.scale(min(width, old.size[0]), old.size[1]); im.update(); im.pack()
    m = bpy.data.materials.new(f'{who} {tag}'); m.use_nodes = True; nt = m.node_tree; bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; c = nt.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'Color'; x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1
    nt.links.new(c.outputs[0], x.inputs[6]); nt.links.new(t.outputs[0], x.inputs[7]); nt.links.new(x.outputs[2], bs.inputs['Base Color']); nt.links.new(t.outputs[1], bs.inputs['Alpha']); bs.inputs['Roughness'].default_value = .66; shine = next(n for n in src.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Specular IOR Level'].default_value
    if shine < .05: bs.inputs['Specular IOR Level'].default_value = shine; bs.inputs['Roughness'].default_value = .74      # dark hair: the usual reflection of the browser would lay grey over it
    m.surface_render_method = 'BLENDED'; return m
if who in ('Mira', 'Rena'):                                       # their dark hair was tuned under the strong studio lamps and came out black in the ship; the silver lock stays
    for o in strands:
        d = o.data.color_attributes['Color'].data; c = np.empty(len(d) * 4, 'f'); d.foreach_get('color', c); c = c.reshape(-1, 4); l = c[:, :3].mean(1)
        c[:, :3] *= (1 + (1.4 if who == 'Mira' else 1.1) * np.clip((.25 - l) / .2, 0, 1))[:, None]; c[:, :3] *= (.70, .93, 1.02) if who == 'Rena' else 1; d.foreach_set('color', c.ravel())
made = {}
for o in strands:
    for i, m in enumerate(o.data.materials):
        kind = 'hair shell' if 'shell' in m.name else 'hair strands'
        made.setdefault(kind, hair_material(m, kind, 1024 if 'shell' in kind else 2048)); o.data.materials[i] = made[kind]

# ---- 3. Three meshes --------------------------------------------------------------------
if 'Collar_v79' in body.vertex_groups: body.vertex_groups.remove(body.vertex_groups['Collar_v79'])
def merge(objs, name, mat=None):
    for o in objs:
        me = o.data
        if mat:
            me.uv_layers['Atlas'].active = True
            for u in [u.name for u in me.uv_layers if u.name != 'Atlas']: me.uv_layers.remove(me.uv_layers[u])
            if mat == bm:                                  # one colour per vertex and material, white where the atlas has it
                a = me.color_attributes['Paint']; v = np.empty(len(me.loops) * 4, 'f'); a.data.foreach_get('color', v); v = v.reshape(-1, 4); v[:, 3] = 1; mean = {}
                for p in me.polygons:
                    for j in p.loop_indices:
                        if me.materials[p.material_index].name not in swatches: v[j] = 1
                        else: mean.setdefault((me.loops[j].vertex_index, p.material_index), []).append(j)
                for js in mean.values(): v[js] = v[js].mean(0)
                # a weave or grain sampled at the corners alone would make light and dark triangles: one colour instead
                for i, m in enumerate(me.materials):
                    if m.name in swatches and not any(n.type in ('ATTRIBUTE', 'VERTEX_COLOR') for n in m.node_tree.nodes):
                        js = [j for p in me.polygons if p.material_index == i for j in p.loop_indices]
                        if js: v[js] = np.median(v[js], axis=0); print('PLAIN', o.name, m.name, np.round(v[js[0]][:3], 3))
                a.data.foreach_set('color', v.ravel())
            for c in [c.name for c in me.color_attributes if c.name != 'Paint']: me.color_attributes.remove(me.color_attributes[c])
            for i in range(len(me.materials)): me.materials[i] = mat
        for a in [a.name for a in me.attributes if a.name not in ('position', 'Color', 'custom_normal', 'sharp_edge', 'sharp_face', 'material_index', 'Atlas', 'UVMap', 'Paint') and not a.name.startswith('.')]: me.attributes.remove(me.attributes[a])
    only(objs)
    if len(objs) > 1: bpy.ops.object.join()
    o = objs[0]; bpy.ops.object.material_slot_remove_unused()
    if mat:
        o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons))
        while len(o.data.materials) > 1: o.data.materials.pop()
    else:
        first = {}                                       # the same material twice after joining
        idx = [first.setdefault(o.data.materials[p.material_index].name, p.material_index) for p in o.data.polygons]; o.data.polygons.foreach_set('material_index', idx); bpy.ops.object.material_slot_remove_unused()
        # strands face the way their shading points
        n = np.array([sum((o.data.corner_normals[j].vector.dot(p.normal) for j in p.loop_indices)) for p in o.data.polygons]); print('HAIR faces turned over', int((n < 0).sum()), 'of', len(n))
        turn = set(np.where(n < 0)[0].tolist())
        if turn:
            keep = {v.index: None for v in o.data.vertices}
            for p in o.data.polygons:
                for j in p.loop_indices: keep[o.data.loops[j].vertex_index] = o.data.corner_normals[j].vector.copy()
            for p in o.data.polygons: p.select = p.index in turn
            for e in o.data.edges: e.select = False
            for v in o.data.vertices: v.select = False
            bpy.context.tool_settings.mesh_select_mode = (False, False, True)
            import bmesh
            b = bmesh.new(); b.from_mesh(o.data); b.faces.ensure_lookup_table(); bmesh.ops.reverse_faces(b, faces=[b.faces[i] for i in turn]); b.to_mesh(o.data); b.free(); o.data.normals_split_custom_set_from_vertices([keep[v.index] or (0, 0, 1) for v in o.data.vertices])
    o.name = name; o.data.name = name; print('MESH', name, tris(o.data), 'tris', len(o.data.vertices), 'verts', [m.name for m in o.data.materials], flush=True); return o
B = merge(gear, who + '_body', bm); H = merge(face, who + '_head', hm); S = merge(strands, who + '_hair')
assert total == sum(tris(o.data) for o in (B, H, S)), 'faces were lost'
print('KEYS', [k.name for k in B.data.shape_keys.key_blocks], 'drivers', [d.driver.is_valid for d in B.data.shape_keys.animation_data.drivers])

# ---- 4. Clips ---------------------------------------------------------------------------
rig.data.pose_position = 'POSE'; rig.animation_data_create(); rig.animation_data.action = None
for t in list(rig.animation_data.nla_tracks): rig.animation_data.nla_tracks.remove(t)
use = {a: n for n, (a, _) in CLIPS.items()}
for a in list(bpy.data.actions):
    if a.name not in use: bpy.data.actions.remove(a)
meta = {'fps': fps, 'who': who, 'source': Path(bpy.data.filepath).name, 'tris': total, 'clips': {}}
for a in list(bpy.data.actions):
    n = use[a.name]; a.name = n; a.use_fake_user = True; f0, f1 = a.frame_range
    if a.use_cyclic: a.frame_end = a.frame_end + 1        # the closing frame equals the first
    meta['clips'][n] = {'duration': (f1 - f0 + (1 if a.use_cyclic else 0)) / fps, 'speed': round(CLIPS[n][1], 4)}
sc.frame_set(1)
for pb in rig.pose.bones: pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0); pb.rotation_euler = (0, 0, 0); pb.scale = (1, 1, 1)

only([B, H, S, rig], rig)
bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', use_selection=True, export_yup=True, export_apply=False,
    export_texcoords=True, export_normals=True, export_tangents=False, export_vertex_color='MATERIAL', export_image_format='WEBP', export_image_quality=85,
    export_skins=True, export_def_bones=True, export_influence_nb=4, export_morph=True, export_morph_normal=False, export_morph_animation=True,
    export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_step=1, export_optimize_animation_size=True,
    export_anim_slide_to_zero=True, export_rest_position_armature=True, export_leaf_bone=False, export_lights=False, export_cameras=False)
out.with_suffix('.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding='utf-8')
print('EXPORTED', out.name, round(out.stat().st_size / 1e6, 2), 'MB', round(time.time() - t0, 1), 's', flush=True)
