"""Refine Holt's forelock and crown without changing the hairline, face or rig.
blender -b Holt-v66-profile-v1.blend --python-exit-code 1 -P scripts/holt_v67_hair_v2.py -- Holt-v67-hair-v2.blend
All guide coordinates below are rest-space millimetres.
"""
from pathlib import Path
import sys
import bpy
import numpy as np

dest = Path(sys.argv[sys.argv.index('--')+1]).resolve()
assert dest.suffix == '.blend' and not dest.exists(), 'Use an unused .blend filename'
m = bpy.data.objects['Holt_mesh'].data
assert len(m.vertices) == 414192 and [s.name for s in m.materials[6:8]] == ['Hair', 'Ash']
assert 'HoltFront' in m.attributes and 'Holt | combed fibers 65' in bpy.data.images

def read(seq, attr, n=1, dtype='i'):
    arr = np.empty(len(seq)*n, dtype=dtype)
    seq.foreach_get(attr, arr)
    return arr.reshape(-1,n) if n > 1 else arr

def ramp(a,b,x):
    t = np.clip((x-a)/(b-a), 0., 1.)
    return t*t*(3.-2.*t)

def bell(x, c, r):
    return np.exp(-((x-c)/r)**2)

h = slice(11631, 232318)
corners = read(m.loops, 'vertex_index')
hair_mask = (corners >= h.start) & (corners < h.stop)
mat = read(m.polygons, 'material_index')
assert np.array_equal(np.repeat((mat==6)|(mat==7), read(m.polygons,'loop_total')), hair_mask)
tris = corners[hair_mask].reshape(-1,3)-h.start
original = read(m.vertices,'co',3,'f')
p = original[h].astype(float)*1000.
assert 1814 < p[:,2].max() < 1814.2, 'Use the v66 groom as input'
x,y,z = p.T
d = -y
# Lift the undercoat, brown locks and flyaways together. The falloff at the
# perimeter keeps the nape, hairline and silver strands by the ears rooted.
vault = ramp(1738,1808,z)
upper = ramp(1729,1788,z)
side = ramp(31,84,abs(x))
dz = 7.15*vault + 1.85*upper*bell(d,83,39)
dx = np.sign(x)*1.65*upper*side
dy = upper*(1.35*ramp(12,63,y) - 2.45*ramp(18,97,d))
# Sweep the wave forwards and curl its tapered ends gently back down.
# Keep roots under the scalp. Only the loose locks extend past the brow.
fringe = ramp(106,128,d)*ramp(75,34,abs(x))
roll = ramp(1701,1748,z)*ramp(1802,1765,z)
dy -= fringe*(2.7 + 2.05*roll)
dz -= fringe*(3.25 + 1.45*bell(x,-16,22))*ramp(1767,1736,z)
dx += fringe*1.75*ramp(1760,1732,z)
# Roll the outer ridge onto the forehead instead of extending a lip.
# Shift the broad waves as a group, with a soft limit at isolated tips.
bend = ramp(114,132,d)*ramp(75,38,abs(x))
dy += bend*(1.65*bell(z,1769,10) + 2.5*ramp(1739,1706,z))
dy -= 2.20*fringe*bell(z,1750,13)
dz -= 2.35*bend*bell(z,1763,16)
dy += .47*np.maximum(0.,d-dy-138.)
# Pin the lowest undercoat ring exactly where v66 meets the skin.
offset = np.column_stack((dx,dy,dz))
cap_rows = np.repeat(np.arange(35),119)
cap_rows[:238] = 0
offset[:4165] *= ramp(0,5,cap_rows)[:,None]
q = p + offset
# Slightly broaden the middle of each five-vertex lock above the temples.
# Leave the two-vertex flyaways fine and the part, roots and tips undisturbed.
ends = np.maximum.accumulate(tris.max(axis=1))
breaks = np.where(tris[1:].min(1)>ends[:-1])[0]+1
bounds = np.r_[0, ends[breaks-1]+1, len(p)]
assert bounds[1]==4165 and len(bounds)==5125
for n in (70,90):
    starts = bounds[:-1][np.diff(bounds)==n]
    rows = np.arange(n).reshape(-1,5)
    rows[:2] = [[0,1,4,6,8],[3,2,5,7,9]]
    rows[2:,[0,1]] = rows[2:,[1,0]]
    ids = rows[None,:,:] + starts[:,None,None]
    locks = q[ids]
    center = locks[:,:,2:3,:]
    t = np.linspace(0,1,n//5)
    body = ramp(.04,.35,t)*ramp(.94,.59,t)
    loft = np.maximum(upper[ids[:,:,2]], fringe[ids[:,:,2]])
    q[ids] = locks + (locks-center)*(.087*loft*body)[:,:,None,None]

def area(points):
    a,b,c = points[tris].transpose(1,0,2)
    return np.cross(b-a,c-a)
old, new = area(p),area(q)
ok = np.linalg.norm(old,axis=1)>1e-5
cosine = (old[ok]*new[ok]).sum(axis=1)/(np.linalg.norm(old[ok],axis=1)*np.linalg.norm(new[ok],axis=1))
print('min cosine',cosine.min(),'flipped',(cosine<0).sum())
print('forelock and crown (mm)',p[:,1].min(),q[:,1].min(),p[:,2].max(),q[:,2].max())
print('displacement (mm)',(q-p).min(0),(q-p).max(0))
assert np.isfinite(q).all() and np.all(cosine>0)
assert np.array_equal(q[:238],p[:238])
assert np.array_equal(q[z<1700],p[z<1700])
for data in [m.vertices]+[key.data for key in m.shape_keys.key_blocks]:
    out = read(data, 'co',3,'f')
    assert np.array_equal(out[h],original[h])
    out[h] = q*.001
    data.foreach_set('co',out.ravel())
m.update()
bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True,relative_remap=True)
print('Saved',dest)

