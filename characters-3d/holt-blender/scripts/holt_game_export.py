"""Export a game build of Holt for the browser 3D scenes.

blender -b --factory-startup Holt-v84-run-start-stop.blend -P holt_game_export.py -- <out.glb> [TARGET_TRIS]
blender -b --factory-startup Holt-v101-56k.blend -P holt_game_export.py -- <out.glb> 0   (game build, no decimation)

Never saves the .blend. Writes <out.glb> plus <out>.json with per-clip timing and ground speed:
- The gaits are authored in place. Loops use their authored speed (4.8 / 6 / 8 km/h). The
  start/stop clips are measured from the boot soles touching the floor, so the runtime moves the
  character exactly as far as the planted foot travels (no sliding).
- The mesh is decimated to TARGET_TRIS (default 90000). Shape keys cannot survive a topology
  change, so their offsets are re-sampled from the nearest original vertices and the drivers
  (ShoulderFix / HemFix) are rebuilt with the same expressions before export.
"""
import bpy, sys, json, math, bmesh
import numpy as np
from pathlib import Path
from mathutils.kdtree import KDTree

args = sys.argv[sys.argv.index('--') + 1:]
out = Path(args[0]).resolve()
target_tris = int(args[1]) if len(args) > 1 else 90000
assert out.suffix == '.glb'
out.parent.mkdir(parents=True, exist_ok=True)

sc = bpy.context.scene
fps = sc.render.fps
o = bpy.data.objects['Holt_mesh']
arm = o.parent
me = o.data

# Loop length (frames) and authored speed. A gait may override its speed with a 'speed_kmh'
# custom property (v88 Walk2 is 24 frames at 5.0 km/h); the period comes from its frame range.
GAIT_KMH = {'Walk2': 4.8, 'Fast6_v3': 6, 'Jog8_v2': 8}
GAITS = {n: int(round(bpy.data.actions[n].frame_range[1] - bpy.data.actions[n].frame_range[0] + 1)) for n in GAIT_KMH}
NOMINAL = {n: bpy.data.actions[n].get('speed_kmh', k) / 3.6 for n, k in GAIT_KMH.items()}
print('GAITS', GAITS, {n: round(v, 4) for n, v in NOMINAL.items()}, flush=True)
POSTURES = ('Idle_b_to_CrouchIdle', 'CrouchIdle', 'CrouchIdle_to_Idle_b',
            'InjuredIdle', 'InjuredIdle_to_Idle_b')
KEEP = ['Idle_b', 'Idle_a', 'Walk2', 'Fast6_v3', 'Jog8_v2', 'Idle_b_to_Walk2', 'Walk2_to_Idle_b',
        'Idle_b_to_Jog8_v2', 'Jog8_v2_to_Idle_b', 'Idle_to_Use', 'Use', 'Use_to_Idle', *POSTURES]
KEEP = [k for k in KEEP if k in bpy.data.actions]
# Sole travel during a kneel or a rise is part of the pose, not world movement.
STILL = ('Idle_b', 'Idle_a', 'Use', 'Idle_to_Use', 'Use_to_Idle', *POSTURES)

# ---- 1. Ground speed of every clip -----------------------------------------------------
# Contact is read from the boot soles of the evaluated mesh: the lowest sole vertices are the
# ones touching the floor, and in an in-place clip they slide +Y at the body's ground speed
# (the character faces -Y). Airborne frames are interpolated.
sole_ids = np.array(sorted({v for poly in me.polygons
                            if me.materials[poly.material_index].name == 'WedgeSole' for v in poly.vertices}))
dg = bpy.context.evaluated_depsgraph_get()
def sole_at(f):
    sc.frame_set(int(math.floor(f)), subframe=float(f - math.floor(f)))
    ev = o.evaluated_get(dg)
    m = ev.to_mesh()
    co = np.empty(len(m.vertices) * 3, 'f'); m.vertices.foreach_get('co', co)
    ev.to_mesh_clear()
    M = np.array(o.matrix_world)
    p = co.reshape(-1, 3)[sole_ids]
    return p @ M[:3, :3].T + M[:3, 3]
MOVING = [n for n in KEEP if '_to_' in n and n not in STILL]
FLOOR = 0.0
meta = {'fps': fps, 'clips': {}, 'forward': '-Y', 'source': Path(bpy.data.filepath).name}
for name in KEEP:
    a = bpy.data.actions[name]
    arm.animation_data.action = a
    f0, f1 = [int(round(x)) for x in a.frame_range]
    # InjuredIdle includes its duplicate closing sample in the playback range.
    # Count the authored period only. The GLB gets one closing sample below.
    if a.use_cyclic and 'duration_frames' in a:
        period = int(a['duration_frames'])
        assert period > 0 and f1 - f0 in (period - 1, period), name
        f1 = f0 + period - 1
    speed = np.zeros(f1 - f0 + 1)
    if name in MOVING:
        h = 0.25
        for i, f in enumerate(range(f0, f1 + 1)):
            t0, t1 = max(f0, f - h), min(f1, f + h)
            p0 = sole_at(t0); p1 = sole_at(t1)
            z = np.minimum(p0[:, 2], p1[:, 2])
            low = z.min()
            m = z < low + 0.004
            speed[i] = np.median((p1[m, 1] - p0[m, 1]) / ((t1 - t0) / fps)) if low < FLOOR + 0.03 else np.nan
        good = ~np.isnan(speed)
        idx = np.arange(len(speed))
        speed = np.interp(idx, idx[good], speed[good]) if good.any() else np.zeros(len(speed))
        # Contact hand-offs give single-frame spikes; starts only accelerate and stops only brake.
        src, dst = a.get('from_action'), a.get('to_action')
        if dst in GAITS:
            speed = np.minimum(np.maximum.accumulate(np.clip(speed, 0, None)), NOMINAL[dst])
            speed[-1] = NOMINAL[dst]
        elif src in GAITS:
            speed = np.minimum.accumulate(np.minimum(np.clip(speed, 0, None), NOMINAL[src]))
            speed[0] = NOMINAL[src]
    if name in GAITS:
        speed[:] = NOMINAL[name]            # authored stride per cycle
    speed = np.clip(speed, 0, None)
    c = dict(frames=f1 - f0 + 1, start=f0, end=f1, duration=(f1 - f0) / fps,
             cyclic=a.use_cyclic,
             speed=[round(float(x), 4) for x in speed],
             props={k: a[k] for k in a.keys() if isinstance(a[k], (int, float, str))})
    if name in GAITS:
        c['phase0Frame'] = 4                # every gait shares contact at frame 4 (holt_v78_transitions.py)
        c['period'] = GAITS[name]
    c['avgSpeed'] = round(float(speed[:-1].mean()), 4) if len(speed) > 1 else 0
    c['distance'] = round(float(((speed[1:] + speed[:-1]) * .5).sum() / fps), 4)
    meta['clips'][name] = c
    print('CLIP', name, c['frames'], 'avg m/s', c['avgSpeed'], 'dist', c['distance'], flush=True)

# ---- 2. Keep only the game clips -------------------------------------------------------
arm.animation_data.action = None
for t in list(arm.animation_data.nla_tracks):
    arm.animation_data.nla_tracks.remove(t)
for a in list(bpy.data.actions):
    if a.name not in KEEP:
        bpy.data.actions.remove(a)
for a in bpy.data.actions:
    a.use_fake_user = True
    # A cyclic action's frame end+1 equals its first frame. Export that closing frame so the clip
    # lasts exactly one period and three.js can wrap it without dropping a frame.
    if a.use_cyclic:
        c = meta['clips'][a.name]
        a.frame_end = c['end'] + 1
        c['loopFrames'] = c['frames']
        c['duration'] = c['frames'] / fps
        c['speed'].append(c['speed'][0])
sc.frame_set(1)
for pb in arm.pose.bones:
    pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0); pb.rotation_euler = (0, 0, 0); pb.scale = (1, 1, 1)

# ---- 3. Decimate, preserving shape keys and drivers ------------------------------------
# TARGET_TRIS 0 exports the mesh as authored: no decimation, custom normals and shape keys kept
# (for a mesh that was already reduced by hand, e.g. Holt-v84-56k.blend).
if target_tris > 0:
    keys = me.shape_keys
    names = [k.name for k in keys.key_blocks]
    basis = np.array([v.co[:] for v in keys.key_blocks[0].data])
    deltas = {k.name: np.array([v.co[:] for v in k.data]) - basis for k in keys.key_blocks[1:]}
    drivers = []
    for d in keys.animation_data.drivers:
        dv = d.driver
        drivers.append(dict(path=d.data_path, expr=dv.expression, type=dv.type,
                            vars=[dict(name=v.name, type=v.type,
                                       targets=[dict(id=t.id, bone=t.bone_target, data_path=t.data_path,
                                                     transform_type=t.transform_type, transform_space=t.transform_space,
                                                     rotation_mode=t.rotation_mode)
                                                for t in v.targets][:2 if v.type in ('ROTATION_DIFF', 'LOC_DIFF') else 1])
                                  for v in dv.variables]))
    o.shape_key_clear()
    if 'Collar_v79' in o.vertex_groups:
        o.vertex_groups.remove(o.vertex_groups['Collar_v79'])
    bpy.context.view_layer.objects.active = o
    for x in bpy.context.selected_objects: x.select_set(False)
    o.select_set(True)
    if me.has_custom_normals:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    tris0 = sum(len(p.vertices) - 2 for p in me.polygons)
    mod = o.modifiers.new('Decimate', 'DECIMATE')
    mod.decimate_type = 'COLLAPSE'
    mod.ratio = min(1.0, target_tris / tris0)
    mod.use_collapse_triangulate = True
    bpy.ops.object.modifier_move_to_index(modifier='Decimate', index=0)
    bpy.ops.object.modifier_apply(modifier='Decimate')
    tris1 = len(me.polygons)
    print('DECIMATE', tris0, '->', tris1, 'verts', len(me.vertices), flush=True)
    # Smooth shading with crisp creases.
    bm = bmesh.new(); bm.from_mesh(me)
    for f in bm.faces: f.smooth = True
    lim = math.radians(62)
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > lim:
            e.smooth = False
    bm.to_mesh(me); bm.free()

    kd = KDTree(len(basis))
    for i, c in enumerate(basis): kd.insert(c, i)
    kd.balance()
    co = np.array([v.co[:] for v in me.vertices])
    near = []
    for c in co:
        hits = kd.find_n(c, 4)
        w = np.array([1 / max(h[2], 1e-5) for h in hits]); w /= w.sum()
        near.append((np.array([h[1] for h in hits]), w))
    o.shape_key_add(name=names[0], from_mix=False)
    for n in names[1:]:
        kb = o.shape_key_add(name=n, from_mix=False)
        d = deltas[n]
        new = np.array([c + (d[i] * w[:, None]).sum(0) for c, (i, w) in zip(co, near)])
        kb.data.foreach_set('co', new.ravel())
    for spec in drivers:
        fc = me.shape_keys.driver_add(spec['path'])
        dv = fc.driver
        dv.type = spec['type']
        for v in spec['vars']:
            nv = dv.variables.new(); nv.name = v['name']; nv.type = v['type']
            for t, ts in zip(nv.targets, v['targets']):
                t.id = ts['id']
                if ts['bone']: t.bone_target = ts['bone']
                if ts['data_path']: t.data_path = ts['data_path']
                if v['type'] == 'TRANSFORMS':
                    t.transform_type = ts['transform_type']; t.transform_space = ts['transform_space']; t.rotation_mode = ts['rotation_mode']
        dv.expression = spec['expr']
        for m in list(fc.modifiers): fc.modifiers.remove(m)
    print('SHAPEKEYS', [k.name for k in me.shape_keys.key_blocks], 'drivers', len(me.shape_keys.animation_data.drivers), flush=True)

else:
    if 'Collar_v79' in o.vertex_groups:
        o.vertex_groups.remove(o.vertex_groups['Collar_v79'])
    tris1 = sum(len(p.vertices) - 2 for p in me.polygons)
    print('NO DECIMATE', tris1, 'tris, custom normals', me.has_custom_normals, flush=True)

# ---- 4. Resolve Blender-only shaders before glTF material discovery ---------------------
# Run on the export copy, after any decimation and before animation sampling.
import runpy
runpy.run_path(str(Path(__file__).with_name('holt_game_materials.py')))['prepare'](o)

# ---- 5. Export -------------------------------------------------------------------------
for x in bpy.context.selected_objects: x.select_set(False)
o.select_set(True); arm.select_set(True)
bpy.context.view_layer.objects.active = arm
bpy.ops.export_scene.gltf(
    filepath=str(out), export_format='GLB', use_selection=True,
    export_yup=True, export_apply=False, export_texcoords=True, export_normals=True,
    export_vertex_color='ACTIVE', export_image_format='WEBP', export_image_quality=82,
    export_skins=True, export_def_bones=True, export_influence_nb=4,
    export_morph=True, export_morph_normal=False, export_morph_animation=True,
    export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True,
    export_frame_step=1, export_optimize_animation_size=True, export_anim_slide_to_zero=True,
    export_rest_position_armature=True, export_leaf_bone=False, export_lights=False, export_cameras=False)
meta['tris'] = tris1
meta['verts'] = len(me.vertices)
Path(str(out)[:-4] + '.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding='utf-8')
print('EXPORTED', out, round(out.stat().st_size / 1e6, 2), 'MB', flush=True)
