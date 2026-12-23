"""Holt v82. Rebuild the two sleeve heads from the v81 cuff-side boundary.
blender -b Holt-v81-neck-shoulder.blend -P scripts/holt_v82_shoulders.py -- Holt-v82-shoulders.blend
"""
import sys, math, bpy, bmesh
from pathlib import Path
import numpy as np
from math import sin,cos,pi,exp

dest=Path(sys.argv[sys.argv.index('--')+1]).resolve()
if dest.exists() or dest.suffix.lower() != '.blend':
    raise ValueError('Supply a new .blend destination')
obj=bpy.data.objects['Holt_mesh']
me=obj.data
assert len(me.vertices)==425221 and len(me.polygons)==551807 and obj.active_shape_key_index==0
assert me.shape_keys.key_blocks.keys()==['Basis','ShoulderFix.L','ShoulderFix.R','HemFix.R','HemFix.L']
def get(seq,prop,w=1,dtype='i'):
    a=np.empty((len(seq),w),dtype=dtype)
    seq.foreach_get(prop,a.ravel())
    return a if w>1 else a.ravel()

normals=get(me.corner_normals,'vector',3,'f')
indices=get(me.loops,'vertex_index')
starts=get(me.polygons,'loop_start')
positions=get(me.vertices,'co',3,'f')
bm=bmesh.new()
bm.from_mesh(me)
verts=list(bm.verts)
uvs=bm.loops.layers.uv.values()
color=bm.loops.layers.color['Color']
shape=bm.verts.layers.shape.values()
weights=bm.verts.layers.deform.active
removed=np.zeros(len(verts),bool)
join=np.zeros_like(removed)
newdata={}
def smooth(x):
    x=max(0,min(1,x))
    return x*x*(3-2*x)
def gauss(x):return exp(-x*x)
def mix(a,b,t):return a+(b-a)*t

def add(p,fields,side,uv,shade):
    v=bm.verts.new(p*.001)
    for i,k in enumerate(shape):
        v[k]=v.co
    v[shape[1 if side>0 else 2]]=(p+fields[:3])*.001
    g=16 if side>0 else 8
    w=min(1,max(0,fields[3]))
    v[weights][g]=1-w
    v[weights][g+1]=w
    newdata[v]=(uv,shade)
    return v

def face(vs,side):
    f=bm.faces.new(vs if side>0 else vs[::-1])
    f.material_index=10
    f.smooth=True
    for l in f.loops:
        uv,value=newdata[l.vert]
        for uv_layer in uvs:l[uv_layer].uv=uv
        l[color]=(value,value,value,1)

def stitch(base,top,side):
    n=len(base)
    for i in range(n):
        a,b=base[i],base[(i+1)%n]
        if len(top)==n:
            face([a,b,top[(i+1)%n],top[i]],side)
        else:
            p,q,r=top[2*i],top[2*i+1],top[(2*i+2)%(2*n)]
            face([a,b,q],side)
            face([a,q,p],side)
            face([b,r,q],side)

# Cross sections in mm: axis, front offset, breadth, depth, elevation, roll.
# The cap exhausts its fullness below the webbing, with a shallower inside.
profile=np.array([
 [202,-7,68,88,1412,18],
 [197,-6,65,86,1436,16],
 [191,-6,60,79,1461,12],
 [186,-5,51,67,1481,8],
 [180,-5,39,51,1496,5],
 [175,-5,21,28,1506,2],
 [172,-5,0,0,1510,0]],float)
def loft(t):
    r=min(int(t*6),5)
    f=t*6-r
    a,b=profile[r:r+2]
    m=(b-profile[r-1])*.5 if r else b-a
    n=(profile[r+2]-a)*.5 if r<5 else np.array([-3.,0.,-22.,-29.,0.,-2.])
    return mix(a,b,smooth(f))+f*(1-f)*((1-f)*m-f*n)

def fabric(t,a,side):
    # A long bias fold from under the strap, a counterfold above the
    # deltoid and two short pleats relaxing into the back of the sleeve.
    u,v=sin(a),cos(a)
    s=t+.022*side*v+.02*sin(3*a+side)*sin(pi*t)
    def fold(line,w,depth,envelope):
        q=(s-line)/w
        return depth*envelope*(gauss(q)-.68*gauss((q+.99)*1.45))
    front=smooth((v+.18)/.63)
    rear=smooth((.19-v)/.69)
    h=fold(.70-.48*u+.05*u*u,.057,4.4,front*gauss((u-.51)/.50))
    h+=fold(.73-.25*u,.046,3.2,front*gauss((u-.54)/.38))
    h+=fold(.39-.33*u,.05,2.5,front*gauss((u-.28)/.35))
    h+=fold(.64-.40*u+.035*cos(4*a),.068,4.0,rear*gauss((u-.50)/.48))
    h+=fold(.83-.33*u,.052,3.0,rear*gauss((u-.63)/.39))
    h+=fold(.28-.20*u,.057,2.4,rear*gauss((u-.32)/.41))
    h+=fold(.32-.23*v+.045*side,.075,2.9,gauss((u-1)/.15))
    h+=fold(.69-.36*v,.043,2.7,gauss((u-.88)/.19)*gauss((v-.31)/.36))
    h+=.8*sin(7*a+4*t+side)+.45*cos(13*a-6*t)
    return h*smooth(t/.16)*smooth((.88-t)/.22)

def build(side,start):
    grid=start+np.arange(15,21)[:,None]*49+np.r_[1,0,2:49][None,:]
    if side<0:grid=grid[:,::-1]
    removed[grid]=True
    join[grid[0]-49]=True
    base=positions[grid[0]].astype(float)*1000
    assert 1390<base[0,2]<1420 and base[12,0]*side>260
    # Resample the original arm weights and corrective field only, never
    # the collapsed geometry on the upper five rows.
    fields=np.empty((*grid.shape,4))
    for ij in np.ndindex(grid.shape):
        v=verts[grid[ij]]
        fields[ij][:3]=(v[shape[1 if side>0 else 2]]-v.co)*1000
        fields[ij][3]=v[weights].get(17 if side>0 else 9,0)
    fields[:,0]=(fields[:,0]+fields[:,-1])*.5
    base[0]=(base[0]+base[-1])*.5
    base[0]=.5*base[0]+.25*(base[1]+base[47])
    fields=fields[:,:48]
    raw=fields.copy()
    for _ in range(4):
        fields=(np.roll(fields,1,1)+2*fields+np.roll(fields,-1,1))*.25
    fields[-1]=fields[-1].mean(0)
    def sample(t,i):
        j=min(4,int(t*5))
        k=int(i)%48
        col=mix(fields[:,k],fields[:,(k+1)%48],i%1)
        return mix(mix(raw[0,k],raw[0,(k+1)%48],i%1),mix(col[j],col[j+1],t*5-j),smooth(t/.28))
    def tex(t,a):
        return (.25+.111*(1-t)*sin(a)*side,.75-.13*(1-t)*cos(a))
    row=[add(base[i],raw[0,i],side,tex(0,i*pi/24),.72) for i in range(48)]
    # Re-panel the short sleeve section below the cap. Keep the original
    # weave and UV split, welding the cap end of the split into one vertex.
    low=[verts[k] for k in grid[0]-49]
    for i in range(48):
        for j in [i,i+1]:
            u=.016+.466*(j/48 if side>0 else 1-j/48)
            newdata[low[j]]=((u,.8442),.948)
            newdata[row[j%48]]=((u,.8675),.8)
        face([low[i],low[i+1],row[(i+1)%48],row[i]],side)
    face([low[-1],low[0],row[0]],side)
    for i,w in enumerate(row):newdata[w]=(tex(0,i*pi/24),.68)
    for k in range(1,41):
        t=k/44
        count=96 if k<=30 else 48 if k<=37 else 24
        cx,cy,rx,ry,h,roll=loft(t)
        ring=[]
        for l in range(count):
            i=l*48/count
            a=i*pi/24
            u,v=sin(a),cos(a)
            b=mix(base[int(i)],base[int(i)+1 if i<47 else 0],i%1)
            p=np.array([side*(cx+rx*u),cy-ry*v,h-roll*u])
            p+=(b-np.array([side*(202+68*u),-7-88*v,1412-18*u]))*(1-smooth(t/.36))
            # Smooth roll from near-vertical arm to horizontal shoulder.
            phi=pi*.5*t
            d=fabric(t,a,side)
            d+=1.25*gauss((t-.026)/.019)
            p+=d*np.array([side*u*cos(phi),-v*cos(phi),sin(phi)])
            shade=min(.999,.936+.013*sin(5*a+5*t)+.014*d-.085*smooth((t-.68)/.3))
            # Edge welt and a fine, tonal stitch track at the join above the sleeve badge.
            if k==1:shade=.954 if l%2 else .79
            if k==2:shade*=.92
            ring.append(add(p,sample(t,i),side,tex(t,a),shade))
        if len(row)>count:stitch(ring,row,-side)
        else:stitch(row,ring,side)
        row=ring
    # 6x6 quad crown with a continuous boundary instead of a pinched pole.
    n=len(row)//4
    index={}
    for i in range(n):
        for j,xy in enumerate([(i,0),(n,i),(n-i,n),(0,n-i)]):index[xy]=row[n*j+i]
    for x in range(1,n):
        for y in range(1,n):
            # Coons interpolation on circular boundary.
            u,v=x/n,y/n
            def patch(data):
                def f(i,j):return data(index[i,j])
                return (mix(f(0,y),f(n,y),u)+mix(f(x,0),f(x,n),v)
                        -mix(mix(f(0,0),f(n,0),u),mix(f(0,n),f(n,n),u),v))
            pos=patch(lambda w:np.array(w.co)*1000)
            pos[2]+=1.6*16*u*v*(1-u)*(1-v)
            key=shape[1 if side>0 else 2]
            delta=patch(lambda w:np.array(w[key]-w.co)*1000)
            w=patch(lambda w:w[weights][17 if side>0 else 9])
            uv=patch(lambda w:np.array(newdata[w][0]))
            index[x,y]=add(pos,np.r_[delta,w],side,uv,.865)
    for x in range(n):
        for y in range(n):face([index[x,y],index[x+1,y],index[x+1,y+1],index[x,y+1]],side)

# A recessed lining panel under each rear armscye. Retain perimeter
# vertices & per-loop data, replace the two interior rows with three.
retire=[]
exclude=np.zeros(len(me.polygons),bool)
def lining(side,rows):
    ids=np.array(rows)[:,None]+np.arange(5)[None,:]
    removed[ids[1:3,1:4]]=True
    join[ids]=True
    mask=np.logical_and.reduceat(np.isin(indices,ids),starts)
    assert mask.sum()==24
    exclude[mask]=True
    old=set(verts[i] for i in ids.ravel())
    fs={f for v in old for f in v.link_faces if all(t in old for t in f.verts)}
    assert len(fs)==24
    shading={l.vert:(list(l[uvs[0]].uv),list(l[color])) for f in fs for l in f.loops}
    # Sample controls around a recessed inside arc. Blend to the
    # original armhole and neck edges without moving the boundary.
    idx={}
    for j in range(4):
        for i in range(5):
            idx[i,j]=verts[ids[j,i]]
    for i in range(1,4):
        for j in range(1,3):
            w=idx[i,j]
            t=i/4
            u=idx[0,j]
            v=idx[4,j]
            b=idx[i,0]
            e=idx[i,3]
            p=mix(u.co,v.co,t)
            p.x+=side*.004*sin(t*pi)
            p.y-=.005*sin(t*pi)
            p.z=mix(p.z,mix(b.co.z,e.co.z,j/3),.20)
            nv=bm.verts.new(p)
            for k in shape:nv[k]=p+(w[k]-w.co)
            for g,value in w[weights].items():nv[weights][g]=value
            shading[nv]=shading[w]
            idx[i,j]=nv
    for i in range(1,4):
        src=idx[i,1]
        dst=idx[i,2]
        nv=bm.verts.new((src.co+dst.co)*.5)
        for k in shape:nv[k]=(src[k]+dst[k])*.5
        for g in set(src[weights].keys())|set(dst[weights].keys()):
            nv[weights][g]=.5*(src[weights].get(g,0)+dst[weights].get(g,0))
        shading[nv]=tuple((np.array(a)+b)*.5 for a,b in zip(shading[src],shading[dst]))
        idx[i,1.5]=nv
    retire.extend(fs)
    for j,j1 in [(0,1),(1,1.5),(1.5,2),(2,3)]:
        for i in range(4):
            vs=[idx[x,y] for x,y in [(i,j),(i+1,j),(i+1,j1),(i,j1)] if (x,y) in idx]
            if len(vs)==3 and i==0 and j==1.5:vs[0:0]=[idx[0,1]]
            if len(vs)==3 and i==3 and j==1:vs.insert(2,idx[4,2])
            f=bm.faces.new(vs)
            f.material_index=8
            f.smooth=True
            for l in f.loops:
                uv,col=shading[l.vert]
                l[color]=col
                for layer in uvs:l[layer].uv=uv
lining(1,[232904,232944,232982,233016])
lining(-1,[232879,232919,232959,232997])

build(1,245918)
build(-1,243713)
bmesh.ops.delete(bm,geom=retire,context='FACES')
bmesh.ops.delete(bm,geom=[verts[i] for i in np.flatnonzero(removed) if verts[i].is_valid],context='VERTS')
bm.normal_update()
bm.to_mesh(me)
bm.free()
me.update()
# Restore untouched custom normals. BMesh preserves relative loop order.
keep=np.repeat(~(exclude|np.logical_or.reduceat(removed[indices],starts)),np.diff(np.r_[starts,len(indices)]))
ids=get(me.loops,'vertex_index')
offset=np.cumsum(removed)
assert np.array_equal(ids[:keep.sum()],(indices-offset[indices])[keep])
normals[join[indices]]=0
out=np.zeros((len(ids),3),'f')
out[:keep.sum()]=normals[keep]
me.normals_split_custom_set(out.tolist())
me.update()
assert np.array_equal(get(me.vertices,'co',3,'f')[:(~removed).sum()],positions[~removed])
assert len(me.shape_keys.animation_data.drivers)==4
obj['sleeve_cap_v82_start']=int((~removed).sum())+18
obj['rear_lining_v82_start']=int((~removed).sum())
print("v82",len(me.vertices),len(me.polygons),len(bpy.data.actions),flush=True)
bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True,check_existing=False)

