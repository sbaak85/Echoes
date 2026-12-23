"""Holt v65 -> v66. Run in Blender background with v65 loaded:
blender -b Holt-v65-hair-v1.blend --python-exit-code 1 -P scripts/holt_v66_profile_v1.py -- Holt-v66-profile-v1.blend
Coordinates are rest-space millimetres, +Y posterior, +Z up.
Retains indexed geometry, weights, shape keys, animation and the packed maps.
"""
from pathlib import Path
import sys
import bpy
import numpy as np
from mathutils.kdtree import KDTree

dest = Path(sys.argv[sys.argv.index('--')+1]).resolve()
assert dest.suffix == '.blend' and not dest.exists(), 'Choose a new .blend'
obj = bpy.data.objects['Holt_mesh']
m = obj.data
assert len(m.vertices) == 414192 and [s.name for s in m.materials[:8]] == [
    'Face', 'Profile', 'Blend', 'Mouth', 'Skin', 'Iris', 'Hair', 'Ash']
assert 'HoltFront' not in m.attributes and 'Holt | combed fibers 65' in bpy.data.images

def read(items, field, size=3, dtype='f'):
    a = np.empty(len(items)*size, dtype=dtype)
    items.foreach_get(field, a)
    return a.reshape(-1, size)

def ramp(a, b, t):
    u = np.clip((t-a)/(b-a), 0., 1.)
    return u*u*(3.-2.*u)

def falloff(t, center, radius):
    return np.exp(-((t-center)/radius)**2)

co = read(m.vertices, 'co')
pos = co.astype(float)*1000.
corners = read(m.loops, 'vertex_index', 1, 'i').ravel()
vertices = np.arange(len(co))
skin = vertices < 8756
hair = (vertices >= 11631) & (vertices < 232318)
# Face and side texture islands meet in space. Use the same displacement on both.
def sculpt(points, groom):
    x, y, z = points.T
    d, w = -y, abs(x)
    # Taper before the eyes and nose root. Do not move eyeballs or lower face.
    orbit = ramp(1686, 1700, z)*ramp(1726, 1700, z)
    brow = (1.36 + 1.65*falloff(w, 29, 19))*orbit*ramp(82, 112, d)
    # Distribute the remaining correction over the frontal plane into the vault.
    vault = ramp(1700, 1743, z)*ramp(1805, 1759, z)*ramp(20, 91, d)
    temple = ramp(1680, 1716, z)*ramp(1780, 1730, z)*ramp(40, 66, w)*ramp(25, 74, d)
    dx = np.sign(x)*1.65*temple
    dy = brow - 5.5*vault - .9*temple
    dz = np.zeros_like(x)
    # Transport the hair roots with their base first, then overhang the forelock.
    if groom:
        front = ramp(37, 113, d)*ramp(1688, 1726, z)*ramp(1821, 1770, z)
        dy -= front*(2.1 + 1.3*ramp(105, 122, d))
        dz -= front*(2.2 + 1.1*ramp(25, 60, w))
    return np.column_stack([dx, dy, dz])

shift = np.zeros_like(pos)
shift[skin] = sculpt(pos[skin], False)
shift[hair] = sculpt(pos[hair], True)
changed = (np.abs(shift).max(axis=1) > 1.e-4)
assert not changed[8756:11631].any()
assert np.all(pos[changed & skin, 2] > 1680)
print('Changed skin + feather', (changed & skin).sum(), 'hair', (changed & hair).sum())
print('Skin delta range (mm)', shift[skin].min(0), shift[skin].max(0))
for items in [m.vertices] + [k.data for k in m.shape_keys.key_blocks]:
    arr = read(items, 'co')
    assert np.array_equal(arr[changed], co[changed])
    arr[changed] = (pos[changed]+shift[changed])*.001
    items.foreach_set('co', arr.ravel())
m.update()

# Transfer the old offset feather directly onto the two skin projections.
# The hidden original strips stay in the mesh to preserve animation indices.
def nearest(source, target):
    kd = KDTree(len(source))
    for v in source:
        kd.insert(pos[v], int(v))
    kd.balance()
    matches = [kd.find(pos[v]) for v in target]
    return np.array([i for _,i,d in matches]), np.array([d for _,i,d in matches])

face = np.arange(2798)
side = np.arange(2798, 8347)
overlay = np.arange(8347, 8756)
under, offset = nearest(side, overlay)
assert offset.max() < .22 and len(np.unique(under)) == len(overlay)
paired, dist = nearest(face, side)
seam, twin = side[dist < .01], paired[dist < .01]
assert len(seam) == 243
ci = np.zeros(len(pos), int)
ci[corners] = np.arange(len(corners))
uv = read(m.attributes['UVMap'].data, 'vector', 2)[ci]
color = read(m.attributes['Color'].data, 'color', 4)[ci]
front = np.zeros_like(co)
profile = np.zeros_like(co)
front[:8756, :2] = profile[:8756, :2] = uv[:8756]
front[under, :2] = uv[overlay]
# Lateral blending starts before UV compression at the temple. Keep the
# eyelid, lashes and lip area exclusively on the frontal map.
x, y, z = pos.T
d = -y
w = abs(x)
upper = ramp(1610, 1672, z)
d0 = 81 + upper*11
d1 = 109 + upper*6
amount = ramp(d0, d1, d)
outer = ramp(42, 55, w)*ramp(1585, 1610, z)*ramp(1775, 1750, z)
front[face, 2] = 1.-outer[face]*(1.-amount[face])
front[under, 2] = amount[under]
# Switch to the profile before the temple would sample sideburns or ears
# from the frontal reference. This also keeps the two beard patterns apart.
early = ramp(1609, 1642, z)*ramp(1735, 1702, z)
cheek_arc = .66*w + .34*(164. - d)
roll = ramp(47.5, 62.5, cheek_arc)*ramp(41, 50, w)
for region in [under,face]:
    front[region, 2] *= 1.-(early*roll)[region]
# Fade out UV projection on the underside of the jaw and within the hair.
front[under, 2] *= ramp(1565, 1587, z[under])*ramp(1770, 1750, z[under])
# Project the side map across the last centimetre on the front. Avoid
# stretching the end of the brow into the sideburns.
u = 825. - 4.70*d + (1.58 + .15*falloff(z, 1680, 21))*(d-52.)*ramp(1607, 1656, z)
v = 481. - 4.58*(z-1700)
mix = ramp(47, 74, d)*ramp(1590, 1620, z)*ramp(1765, 1740, z)
profile[face, 0] = u[face]/1254.
profile[face, 1] = 1.-v[face]/1254.
profile[side, 0] += (u[side]/1254. - profile[side, 0])*mix[side]
profile[side, 1] += (1.-v[side]/1254. - profile[side, 1])*mix[side]
# Retain the front pore scale on rolled cheeks as the side map takes over.
out = np.maximum(0, (99. + upper*5)-d)
# The original UV stops at the sides of the frontal photograph. Retain
# a finite slope there, including on both copies of the UV seam.
patch = np.r_[under, face]
arc = ramp(43, 59, w)*ramp(1614, 1647, z)*ramp(1735, 1712, z)
edge_u = 644. + np.sign(x)*(278. + (112. - d)*3.9)
front[patch,0] += (edge_u[patch]/1254. - front[patch,0])*arc[patch]
front[under,0] += np.sign(x[under])*out[under]*1.95*(1.-arc[under])/1254.
# Under-chin fallback outside the photographic coverage.
chin = ramp(1610, 1590, z)*ramp(102, 77, d)
front[face, 2] *= 1. - chin[face]
front[under, 2] *= 1. - chin[under]
front[seam] = front[twin]
profile[twin] = profile[seam]
# Preserve face tint at the border. Store the side tint as RGB separately.
side_tint = np.zeros_like(co)
side_tint[side] = color[side, :3]
side_tint[face] = [.5271, .5583, .6514]
# Compensate for the photographic shadow on the receding cheek.
cheek = falloff(d, 94, 20)*falloff(z, 1666, 53)*ramp(46, 63, w)
side_tint[:8347] *= 1. + cheek[:8347,None]*np.array([.15, .11, .075])
side_tint[twin] = side_tint[seam]
profile[:8756, 2] = color[:8756, 0]
profile[under, 2] = color[overlay, 0]
profile[seam, 2] = color[twin, 0]
assert all(np.array_equal(a[seam], a[twin]) for a in (front, profile, side_tint))
body = side[pos[side,2] < 1500]
assert np.array_equal(uv[body], profile[body,:2])
assert not front[body,2].any() and np.array_equal(color[body,:3], side_tint[body])
for name, data in [('HoltFront', front), ('HoltProfile', profile), ('HoltSideTint', side_tint)]:
    attr = m.attributes.new(name=name, type='FLOAT_VECTOR', domain='POINT')
    attr.data.foreach_set('vector', np.ascontiguousarray(data, dtype='f').ravel())

# Both materials evaluate identical colour, roughness and stubble at the join.
# Reuse the packed image datablocks in one shared group.
g = bpy.data.node_groups.new('Holt | continuous skin 66', 'ShaderNodeTree')
g.interface.new_socket(name='Skin', in_out='OUTPUT', socket_type='NodeSocketColor')
g.interface.new_socket(name='Roughness', in_out='OUTPUT', socket_type='NodeSocketFloat')
def node(kind, x, y, title):
    n = g.nodes.new(kind)
    n.location = x,y
    n.label = title
    return n

def attr(name, y):
    n = node('ShaderNodeAttribute', -1150, y, name)
    n.attribute_name = name
    return n.outputs['Vector']

def map_sample(image, vector, y):
    n = node('ShaderNodeTexImage', -860, y, image.name)
    n.image = image
    g.links.new(vector, n.inputs[0])
    return n.outputs['Color']

def split(socket, x, y):
    n = node('ShaderNodeSeparateXYZ', x, y, '')
    g.links.new(socket, n.inputs[0])
    return n.outputs

def combine(a, b, fac, x, y, name, op='MIX'):
    n = node('ShaderNodeMixRGB', x, y, name)
    n.blend_type = op
    for s, value in zip(n.inputs, [fac, a, b]):
        if isinstance(value, bpy.types.NodeSocket):
            g.links.new(value, s)
        else:
            s.default_value = value
    return n.outputs[0]

f = attr('HoltFront', 410)
p = attr('HoltProfile', -100)
t = attr('HoltSideTint', -390)
fac = split(f, -550, 640)[2]
intensity = split(p, -550, 10)[2]
front_map = map_sample(bpy.data.images['Image_0'], f, 470)
side_map = map_sample(bpy.data.images['Image_3'], p, -190)
rough = map_sample(bpy.data.images['Face roughness'], f, 930)
a = combine(front_map, intensity, 1., -330, 430, 'Face tint', 'MULTIPLY')
b = combine(side_map, t, 1., -330, -100, 'Profile tint', 'MULTIPLY')
for i, s in enumerate([a,b]):
    rgb = m.materials[i].node_tree.nodes['Mix'].inputs[7].default_value[:]
    result = combine(s, rgb, 1., -110, 430-i*530, 'Palette', 'MULTIPLY')
    if i == 0:
        a = result
    else:
        b = result
skin_out = combine(b, a, fac, 150, 270, 'Overlap')
r_out = combine((.68,.68,.68,1), split(rough,-550,880)[1], fac, 150, 650, 'Finish')
out_node = node('NodeGroupOutput', 440, 400, '')
g.links.new(skin_out, out_node.inputs[0])
g.links.new(r_out, out_node.inputs[1])
for mat in m.materials[:2]:
    nt = mat.node_tree
    shader = nt.nodes['Principled BSDF']
    beard = nt.nodes['Mix.002']
    new = nt.nodes.new('ShaderNodeGroup')
    new.node_tree = g
    new.width = 220
    new.location = -170, 740
    beard.location = 100, 490
    shader.location = 360, 680
    nt.nodes['Material Output'].location = 690, 680
    nt.links.new(new.outputs[0], beard.inputs[6])
    nt.links.new(new.outputs[1], shader.inputs['Roughness'])
nt = m.materials[2].node_tree
clear = nt.nodes.new('ShaderNodeBsdfTransparent')
clear.location = 0, 600
clear.label = 'Feather now applied on skin'
nt.links.new(clear.outputs[0], nt.nodes['Material Output'].inputs[0])
m.update()
bpy.ops.wm.save_as_mainfile(filepath=str(dest), compress=True, relative_remap=True)
print('Saved', dest)

