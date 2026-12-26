"""Translate Holt's v66 skin and v79 collar to portable PBR in the export session."""
import math

import bpy
import numpy as np


def image(name, pixels, data=False):
    h, w, _ = pixels.shape
    im = bpy.data.images.new(name, width=w, height=h, alpha=False, is_data=data)
    rgba = np.ones((h, w, 4), dtype='f')
    # Byte image buffers store sRGB samples for albedo and linear samples for normals.
    rgba[:, :, :3] = pixels if data else np.where(
        pixels <= .0031308, 12.92 * pixels, 1.055 * pixels ** (1 / 2.4) - .055)
    im.pixels.foreach_set(rgba.ravel())
    im.update()
    im.pack()
    return im


def textured(nt, im):
    node = nt.nodes.new('ShaderNodeTexImage')
    node.image = im
    return node.outputs['Color']


def surface(mat):
    nt = mat.node_tree
    nt.nodes.clear()
    shader = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(shader.outputs[0], nt.nodes.new('ShaderNodeOutputMaterial').inputs[0])
    return shader.inputs


def skin_atlas(obj, slots):
    """Evaluate the actual shared projection, tint, stubble and finish at rest.
    Unwrap a temporary mesh. Only the copied UV corners go back onto Holt.
    """
    src = obj.data
    tris = [t for t in src.loop_triangles if t.material_index in slots]
    faces = np.array([t.vertices[:] for t in tris])
    ids, inv = np.unique(faces, return_inverse=True)
    mesh = bpy.data.meshes.new('Holt bake surface')
    mesh.from_pydata([src.vertices[i].co[:] for i in ids], [], inv.reshape(-1, 3).tolist())
    mesh.update()
    bake = bpy.data.objects.new(mesh.name, mesh)
    sc = bpy.context.scene
    sc.collection.objects.link(bake)
    for name in ('HoltFront', 'HoltProfile', 'HoltSideTint', 'Stubble'):
        a = src.attributes[name]
        k = 'value' if a.data_type == 'FLOAT' else 'vector'
        attr = mesh.attributes.new(name, a.data_type, 'POINT')
        buf = np.empty((len(src.vertices), 1 if k == 'value' else 3), 'f')
        a.data.foreach_get(k, buf.ravel())
        attr.data.foreach_set(k, buf[ids].ravel())

    # Face and Profile share the continuous skin group. Keep their individual
    # shader graphs for the bake, including the procedural beard.
    for slot in slots:
        mesh.materials.append(src.materials[slot].copy())
    mesh.polygons.foreach_set('material_index', np.array(
        [slots.index(t.material_index) for t in tris], dtype='i'))
    mesh.uv_layers.new(name='Atlas')
    for x in bpy.context.selected_objects:
        x.select_set(False)
    bake.select_set(True)
    bpy.context.view_layer.objects.active = bake
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(55), island_margin=.002)
    bpy.ops.object.mode_set(mode='OBJECT')
    # Spend most of the texels on the face and temples, less on the arms.
    for p in mesh.polygons:
        scale = 2.1 if p.material_index == 0 else (1. if p.center.z > 1.3 else .52)
        for j in p.loop_indices:
            mesh.uv_layers.active.data[j].uv *= scale
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(udim_source='ACTIVE_UDIM', margin_method='FRACTION',
                           margin=.005, shape_method='CONVEX')
    bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.empty((len(mesh.loops), 2), 'f')
    mesh.uv_layers.active.data.foreach_get('uv', uv.ravel())
    assert uv.min() >= 0 and uv.max() <= 1
    for t, coords in zip(tris, uv.reshape(-1, 3, 2)):
        for j, pair in zip(t.loops, coords):
            src.uv_layers.active.data[j].uv = pair

    # The ship's rim light reaches into the sub-millimetre lip fold.
    # Mask specular there while preserving the forehead and cheek finish.
    mask = mesh.attributes.new('LipSpecular', 'FLOAT', 'POINT')
    for v in mesh.vertices:
        x, y, z = v.co
        fade = max((abs(x) - .025) / .009, (y + .11) / .01, (abs(z - 1.615) - .003) / .005)
        mask.data[v.index].value = max(0., min(1., fade))
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 4
    sc.cycles.use_denoising = False
    outputs = []
    for channel, size in [('Base Color', 2048), ('Roughness', 1024), ('LipSpecular', 512)]:
        target = bpy.data.images.new('Holt skin ' + channel, width=size, height=size,
                                     alpha=False, is_data=channel != 'Base Color')
        for m in mesh.materials:
            nt = m.node_tree
            bs = nt.nodes['Principled BSDF']
            em = nt.nodes.new('ShaderNodeEmission')
            if channel == 'LipSpecular':
                attr = nt.nodes.new('ShaderNodeAttribute')
                attr.attribute_name = channel
                nt.links.new(attr.outputs['Fac'], em.inputs[0])
            else:
                nt.links.new(bs.inputs[channel].links[0].from_socket, em.inputs[0])
            nt.links.new(em.outputs[0], nt.nodes['Material Output'].inputs[0])
            tx = nt.nodes.new('ShaderNodeTexImage')
            tx.image = target
            nt.nodes.active = tx
        bpy.ops.object.bake(type='EMIT', use_clear=True, margin_type='EXTEND', margin=size // 256)
        if channel == 'LipSpecular':
            # KHR_materials_specular samples alpha only. Request it explicitly
            # so the WebP encoder cannot drop the mask as an opaque RGB map.
            rgba = np.empty((size * size, 4), 'f')
            target.pixels.foreach_get(rgba.ravel())
            rgba[:, 3] = rgba[:, 0]
            rgba[:, :3] = 1.
            target = bpy.data.images.new('Holt skin specular', width=size, height=size,
                                         alpha=True, is_data=True)
            target.alpha_mode = 'CHANNEL_PACKED'
            target.pixels.foreach_set(rgba.ravel())
            target.update()
        target.pack()
        outputs.append(target)
    bpy.data.objects.remove(bake, do_unlink=True)
    bpy.data.meshes.remove(mesh)
    return outputs


def lining(material):
    """The v79 weave is a linear height field, not a tangent-space normal."""
    nt = material.node_tree
    mix = nt.nodes['Mix (Legacy)']
    tint = np.array(mix.inputs[1].default_value[:3])
    weave = nt.nodes['Image Texture'].image
    w, h = weave.size
    pixels = np.empty((h, w, 4), 'f')
    weave.pixels.foreach_get(pixels.ravel())
    height = pixels[:, :, 0]
    albedo = image(material.name + ' dyed', height[:, :, None] * tint)
    bump = nt.nodes['Bump'].inputs
    repeat = .031 if 'rib knit' in material.name else .035
    strength = bump['Strength'].default_value * bump['Distance'].default_value / repeat
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * (.5 * w * strength)
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * (.5 * h * strength)
    normal = np.stack((-dx, -dy, np.ones_like(dx)), axis=2)
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    normal_map = image(material.name + ' normal', normal * .5 + .5, data=True)
    bs = nt.nodes['Principled BSDF'].inputs
    nt.links.new(textured(nt, albedo), bs['Base Color'])
    normal_node = nt.nodes.new('ShaderNodeNormalMap')
    nt.links.new(textured(nt, normal_map), normal_node.inputs['Color'])
    nt.links.new(normal_node.outputs[0], bs['Normal'])


def prepare(obj):
    mesh = obj.data
    slots = {m.name: i for i, m in enumerate(mesh.materials) if m}
    neutral = set()
    if 'HoltFront' in mesh.attributes:
        skin = [slots[n] for n in ('Face', 'Profile')]
        color, rough, spec = skin_atlas(obj, skin)
        for slot in skin:
            mat = mesh.materials[slot]
            bs = surface(mat)
            nt = mat.node_tree
            nt.links.new(textured(nt, color), bs['Base Color'])
            split = nt.nodes.new('ShaderNodeSeparateColor')
            nt.links.new(textured(nt, rough), split.inputs[0])
            nt.links.new(split.outputs[1], bs['Roughness'])
            if slot == slots['Face']:
                tex = nt.nodes.new('ShaderNodeTexImage')
                tex.image = spec
                nt.links.new(tex.outputs['Alpha'], bs['Specular IOR Level'])
        neutral.update(skin)
        # v66 kept the old feather strip for vertex indices but made it entirely
        # transparent. A masked zero-alpha material also discards it in shadows.
        mat = mesh.materials[slots['Blend']]
        if mat.node_tree.nodes['Material Output'].inputs[0].links[0].from_node.type == 'BSDF_TRANSPARENT':
            bs = surface(mat)
            bs['Alpha'].default_value = 0.
            mat.surface_render_method = 'DITHERED'
        # The procedural stubble mix obscures the constant eyelid/skin tint.
        mat = mesh.materials[slots['Skin']]
        nt = mat.node_tree
        nt.links.new(nt.nodes['Mix'].outputs['Result'], nt.nodes['Principled BSDF'].inputs['Base Color'])

    for part in ('oiled cotton facing', 'graphite rib knit', 'bias binding', 'saddle thread', 'neck tape'):
        name = 'Holt | ' + part
        if name not in slots:
            continue
        slot = slots[name]
        mat = mesh.materials[slot]
        if 'Bump' in mat.node_tree.nodes:
            lining(mat)
        # glTF sheen colour is already weighted. A white tint alone blows out
        # the inside of the collar. Fold the Blender weight into the tint.
        bs = mat.node_tree.nodes['Principled BSDF'].inputs
        weight = bs['Sheen Weight'].default_value
        bs['Sheen Tint'].default_value = (weight, weight, weight, 1.)
        neutral.add(slot)

    # The pack and the boot soles were joined in later: their corners were never painted (black) and
    # their Blender materials do not read the colour layer, but glTF multiplies it in all the same.
    for i, mat in enumerate(mesh.materials):
        if mat and (mat.name.startswith('Pack') or mat.name == 'WedgeSole'):
            neutral.add(i)
    # The side pockets' weave is procedural and finer than a pixel in the game: use its middle grey.
    if 'PackMesh' in slots:
        nt = mesh.materials[slots['PackMesh']].node_tree
        base = nt.nodes['Principled BSDF'].inputs['Base Color']
        if base.is_linked:
            mix = [i for i in base.links[0].from_node.inputs if i.type == 'RGBA']
            middle = [(x + y) / 2 for x, y in zip(mix[0].default_value, mix[1].default_value)]
            nt.links.remove(base.links[0])
            base.default_value = (*middle[:3], 1.)
            print('POCKETS', [round(x, 4) for x in middle[:3]], flush=True)

    # Export uses ACTIVE vertex colour for the rest of Holt. Avoid both a
    # second multiplication of baked skin and black, unpainted lining corners.
    colors = mesh.color_attributes.active_color
    if neutral:
        assert colors.domain == 'CORNER'
        for p in mesh.polygons:
            if p.material_index in neutral:
                for j in p.loop_indices:
                    colors.data[j].color = (1., 1., 1., 1.)
        if 'HoltFront' in mesh.attributes:
            for p in mesh.polygons:
                if p.material_index != slots['Face']:
                    continue
                for j in p.loop_indices:
                    v = mesh.vertices[mesh.loops[j].vertex_index]
                    x, y, z = v.co
                    # Only shade the lip return. The outward-facing vermilion
                    # and the moustache keep their baked colours.
                    if abs(x) < .026 and y < -.11 and abs(z - 1.615) < .004:
                        cavity = min(1., max(0., (v.normal.y + .38) / .54))
                        colors.data[j].color = (*([1. - .94 * cavity] * 3), 1.)
    mesh.update()
