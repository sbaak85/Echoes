"""Holt v83. Run Blender -b Holt-v82-shoulders.blend -P scripts/holt_v83_straps.py -- Holt-v83-straps.blend"""
import sys,bpy
import numpy as np
from pathlib import Path

dest=Path(sys.argv[sys.argv.index('--')+1]).resolve()
if dest.exists() or dest.suffix.lower()!='.blend':
    raise ValueError('Provide a fresh .blend destination')
o=bpy.data.objects['Holt_mesh']
me=o.data
assert len(me.vertices)==431361 and len(me.polygons)==557769
assert [me.materials[i].name for i in (24,26,29,30,31)]==['PackOlive','PackTrim','PackCase','PackMesh','PackGlow']
assert [o.vertex_groups[i].name for i in (2,3,4,7)]==['Spine','Spine1','Chest','Backpack']
def read(seq,name,n=3,dtype='f'):
    a=np.empty((len(seq),n),dtype)
    seq.foreach_get(name,a.ravel())
    return a
old=read(me.vertices,'co')
pos=old.astype(float)*1000
normals=read(me.corner_normals,'vector')
ids=read(me.loops,'vertex_index',1,'i').ravel()
# The two 72-by-9 skins of each pad share the black edge band.
# Fit smooth longitudinal rails, preserving the pack & chest anchor zones.
def fair(values,penalty):
    n=len(values)
    D=np.diff(np.eye(n),n=3,axis=0)
    w=np.ones(n)
    w[[0,-1]]=100
    return np.linalg.solve(np.diag(w)+penalty*D.T@D,values*w[:,None])

def unit(a):
    return a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1.e-12)
def ramp(a):
    q=np.clip(a,0,1)
    return q*q*(3-2*q)
affected=np.zeros(len(pos),bool)
target_norm=np.zeros_like(pos)
for start,side in [(379160,1),(381034,-1)]:
    idx=np.arange(start,start+1296).reshape(2,72,9)
    lamp=np.arange(start+1778,start+1874)
    affected[idx]=True
    affected[lamp]=True
    data=pos[idx]*[side,1,1]
    assert np.allclose(data[1,27,4],[141,16,1530],atol=9)
    j=np.arange(72)
    mid=data.mean(0)
    axis=fair((mid[:,0]+mid[:,-1])*.5,290)
    across=unit(fair(mid[:,-1]-mid[:,0],400))
    width=fair(np.linalg.norm(mid[:,-1]-mid[:,0],axis=1)[:,None],52)[:,0]
    # Ease the neck-side rail away from the flared collar.
    clearance=np.exp(-((j-25.0)/10.8)**2)
    axis[:,0]+=(23.5 if side==1 else 19.0)*clearance
    width-=8.0*clearance
    along=unit(np.gradient(axis,axis=0))
    up=unit(np.cross(along,across))
    # Blend towards the original outward direction near the rear attachment.
    out=unit(fair((data[1]-data[0]).mean(1),190))
    blend=(.43+.42*ramp((j-10)/10)*ramp((55-j)/10))[:,None]
    up=unit(up*blend+out*(1-blend))
    u=np.array([-1.,-.975,-.887,-.52,0.,.52,.887,.975,1.])
    # The pad has a gentle domed face and eased rolled edges.
    depth=np.array([4.7,6.45,7.45,8.25,8.6,8.25,7.45,6.45,4.7])
    shape=axis[:,None]+across[:,None]*(width[:,None,None]*.5*u[None,:,None])
    # Roll the inboard lip above the jacket yoke at the back of the neck.
    arch=np.exp(-((j-23.8)/6.9)**2)
    shape[:,:,2]+=arch[:,None]*(2.15-4.25*u[None,:])
    top=shape+up[:,None]*depth[None,:,None]
    bottom=shape-up[:,None]*(depth[None,:,None]*.94)
    pad=np.stack([bottom,top])
    pad=pad*np.array([side,1,1])
    pos[idx]=pad
    # Explicit rounded cross-section normals keep both long borders smooth
    # even at the oblique triangles that join the two material slots.
    outer=unit(np.cross(up,along))
    tilt=np.radians([-73,-40,-12,-4,0,4,12,40,73])
    for layer,sgn in [(0,-1),(1,1)]:
        n=sgn*up[:,None]*np.cos(tilt)[None,:,None]+outer[:,None]*np.sin(tilt)[None,:,None]
        target_norm[idx[layer]]=unit(n)*[side,1,1]
    # Uniform weights through each section avoid differential skinning of
    # the facing, the piping and the underside at the pack/chest handoffs.
    source=np.array([[sum(v.weight for v in me.vertices[k].groups if v.group==g)
                      for g in (2,3,4,7)] for k in idx.ravel()]).reshape(2,72,9,4)
    w=source.mean((0,2))
    w[10:54]=[0,0,1,0]
    for k in range(4):
        we=np.pad(w,((1,1),(0,0)),mode='edge')
        w=(we[:-2]+2*we[1:-1]+we[2:])*.25
    w[w<1e-5]=0
    w/=w.sum(1,keepdims=True)
    for r in j:
        section=idx[:,r].ravel().tolist()
        for group,value in zip((2,3,4,7),w[r]):
            g=o.vertex_groups[group]
            if value>0:g.add(section,float(value),'REPLACE')
            else:g.remove(section)
    # Align the rigid lamp with the local tangent plane so the base sits
    # into the pad, not through the face at one end.
    r=44
    normal=up[r]
    axisX=unit(np.cross(normal,along[r]))
    axisZ=unit(np.cross(normal,axisX))
    rot=np.stack([axisX,-normal,axisZ])
    center=top[r,4]+normal*4.20
    box=pos[lamp]*[side,1,1]
    local=box-box[:48].mean(0)
    # Round the eight housing corners, without the inverted scallop in
    # the original bevel. The emitter uses the same miniature topology.
    ln=np.empty_like(local)
    for seg,radius in [(local[:48],6.),(local[48:],.9)]:
        for corner in seg.reshape(8,6,3):
            origin=corner[:3].mean(0)-np.sign(corner[:3].mean(0)-seg.mean(0))*radius/3
            directions=unit(corner[:3]-origin)
            corner[3:]=origin+radius*unit(.52*directions+.48*directions.sum(0))
    pos[lamp]=(center+local@rot)*[side,1,1]
    lamp_loops=(ids>=lamp.min())&(ids<=lamp.max())
    for off,radius in [(0,6.),(48,.9)]:
        for i in range(off,off+48,6):
            pts=local[i:i+3]
            origin=pts.mean(0)-np.sign(pts.mean(0)-local[off:off+48].mean(0))*radius/3
            ln[i:i+6]=unit(local[i:i+6]-origin)
    normals[lamp_loops]=(ln[ids[lamp_loops]-lamp.min()]@rot)*[side,1,1]
    loops=(ids>=start)&(ids<start+1296)
    normals[loops]=target_norm[ids[loops]]

base=old.copy()
base[affected]=pos[affected]*.001
for k in me.shape_keys.key_blocks:
    p=read(k.data,'co')
    assert np.array_equal(p[affected],old[affected])
    p[affected]=base[affected]
    k.data.foreach_set('co',p.ravel())
me.vertices.foreach_set('co',base.ravel())
me.update()
me.normals_split_custom_set(normals.tolist())
me.update()
assert not me.validate(clean_customdata=False)
print('Updated',affected.sum(),'vertices')
bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True,check_existing=False)

