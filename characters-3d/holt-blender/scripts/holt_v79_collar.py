"""Blender 5.3: blender -b Holt-v78-transitions.blend -P holt_v79_collar.py -- <new.blend>
Re-fit inner panels, and tailor an armature-bound facing and crew neck to Holt's existing collar.
"""
import bpy,sys,math,numpy as np
from math import sin,cos,pi,tau,exp,radians
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
dest=Path(sys.argv[sys.argv.index('--')+1]).resolve()
assert dest.suffix=='.blend' and not dest.exists()
s=bpy.context.scene
o=bpy.data.objects['Holt_mesh']
arm=o.parent
me=o.data
assert len(me.vertices)==414192 and len(me.shape_keys.key_blocks)==5 and len(bpy.data.actions)==26
co=np.empty((len(me.vertices),3),dtype='f')
me.vertices.foreach_get('co',co.ravel())
orig=co.astype(float)*1000
x,y,z=orig.T
r=np.hypot(x,y)
ang=np.degrees(np.arctan2(np.abs(x),-y))
def ss(x,a,b):
    t=np.clip((x-a)/(b-a),0,1)
    return t*t*(3-2*t)
new=orig.copy()
# Tuck the old loose shirt facings down below the new continuous yoke.
v=np.r_[232318:233147,233563:233758]
new[v,2]-=ss(z[v],1450,1530)*37*ss(r[v],154,120)
# Pull the shell opening outward at the clavicle, lower its hidden back lip.
v=np.arange(237928,240034)
factor=ss(z[v],1450,1502)*ss(r[v],132,100)
new[v,2]-=factor*(23+9*ss(ang[v],110,140))
new[v,0]+=np.sign(x[v])*factor*ss(ang[v],64,30)*17
# Preserve the outside shell. Set its former loose backing under the new lining.
v=np.arange(233147,233563)
new[v,:2]*=(1-ss(z[v],1575,1540)*ss(z[v],1450,1500)*3/r[v])[:,None]
new[233519:233523,0]-=[1.8,3.0,4.0,4.0]
# Fair the inward pinch at the left rear fold.
new[240488:240494,0]-=[2.0,3.8,4.3,4.1,3.3,1.0]
# Lay the two lapel returns and seam allowances inside the raised stand.
v=np.r_[240905:241427,242309:242831,259719:260135,260199:260615,268967:269383,269703:270119]
w=ss(z[v],1472,1526)*ss(ang[v],26,61)
new[v,2]-=w*22
new[v,0]+=np.sign(x[v])*w*8
# Keep the inner edge of the shoulder pads beneath the collar roll.
v=np.r_[379760:381056,381634:382930]
w=ss(z[v],1480,1530)*ss(abs(x[v]),145,109)*ss(y[v],-95,-16)*ss(y[v],134,66)
new[v,0]+=np.sign(x[v])*w*11
new[v,2]-=w*8
# Fold back the corners of the existing undershirt under the new ribbing.
v=np.arange(383508,393684)
new[v,2]-=ss(z[v],1458,1520)*ss(abs(x[v]),35,85)*22
new[v,0]*=1-.105*ss(abs(x[v]),92,122)*ss(z[v],1464,1528)
off=((new-orig)*.001).astype('f')
for key in me.shape_keys.key_blocks:
    ar=np.empty_like(co)
    key.data.foreach_get('co',ar.ravel())
    key.data.foreach_set('co',(ar+off).ravel())
me.vertices.foreach_set('co',(co+off).ravel())
me.update()

# Tileable cloth swatches in UV space. A diagonal twill, a fine rib knit, and binding.
def fabric(name,base,kind):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    m.diffuse_color=(*base,1.)
    nodes=m.node_tree.nodes
    bs=nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value=(*base,1.)
    bs.inputs['Roughness'].default_value=.76
    bs.inputs['Sheen Weight'].default_value=.014
    bs.inputs['Specular IOR Level'].default_value=.095
    if not kind:return m
    N=256
    yy,xx=np.mgrid[:N,:N]*tau/N
    rng=np.random.default_rng(173)
    fine=np.sin(48*xx)*np.sin(48*yy)
    if kind==1:
        tone=.86+.13*np.cos(19*(xx-yy))+.075*fine+.034*np.sin(38*(xx-yy))
    else:
        tone=.78+.18*np.cos(20*xx)+.055*np.cos(40*xx)+.07*fine
    tone+=rng.normal(0,.035,(N,N))
    img=bpy.data.images.new(name+' | weave',width=N,height=N,alpha=False)
    img.colorspace_settings.name='Non-Color'
    pixels=np.ones((N,N,4),dtype='f')
    pixels[:,:,:3]=np.clip(tone[:,:,None],0,1)
    img.pixels.foreach_set(pixels.ravel())
    img.pack()
    tx=nodes.new('ShaderNodeTexImage');tx.image=img;tx.location=(-720,190)
    mix=nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1.
    mix.inputs[1].default_value=(*base,1.);mix.location=(-390,210)
    link=m.node_tree.links.new
    link(tx.outputs[0],mix.inputs[2]);link(mix.outputs[0],bs.inputs['Base Color'])
    bump=nodes.new('ShaderNodeBump');bump.location=(-380,-65)
    bump.inputs['Strength'].default_value=.24
    bump.inputs['Distance'].default_value=.00024
    link(tx.outputs[0],bump.inputs['Height']);link(bump.outputs[0],bs.inputs['Normal'])
    return m
mats=[fabric('Holt | oiled cotton facing',(.044,.031,.022),1),
      fabric('Holt | graphite rib knit',(.026,.021,.019),2),
      fabric('Holt | bias binding',(.038,.027,.021),0),
      fabric('Holt | saddle thread',(.193,.138,.083),0),
      fabric('Holt | neck tape',(.020,.017,.015),0)]
# Measure the complete undistorted neck at rest. Place the inner rim just clear of it.
me.calc_loop_triangles()
f=np.empty((len(me.loop_triangles),3),dtype='i')
me.loop_triangles.foreach_get('vertices',f.ravel())
f=f[(f.min(1)>=2798)&(f.max(1)<=5752)]
skin=BVHTree.FromPolygons(orig[2798:5753].tolist(),(f-2798).tolist(),all_triangles=True)
def neckline(t):
    d=np.degrees(np.arccos(np.clip(cos(t),-1,1)))
    h=1483+52*(1-cos(t))*.5+9.5*sin(t)**2
    return h
def radius(t,h):
    v=skin.ray_cast((0,0,h),(sin(t),-cos(t),0))[3]
    assert v is not None
    return v
def xyz(t,r,h):
    return np.array((r*sin(t),-r*cos(t),h))
def knit(t):
    h=neckline(t)
    R=sum(radius(t+j*.026,neckline(t+j*.026))*w for j,w in [(-2,.11),(-1,.23),(0,.32),(1,.23),(2,.11)])
    return R,h
verts=[];polys=[];mi=[];uv=[];weights=[]
def vertex(v,w):
    verts.append(tuple(v*.001));weights.append(w);return len(verts)-1
def quad(indices,coords,m):
    polys.append(indices);mi.append(m);uv.append(coords)
def sheet(rows,ws,material,wrap=False,scale=35,reverse=False):
    # UV arclength rather than world projection to keep grain continuous around the neck.
    rows=np.asarray(rows)
    n,k,_=rows.shape
    vi=[[vertex(v,w) for v,w in zip(row,ww)] for row,ww in zip(rows,ws)]
    dist=np.r_[0,np.linalg.norm(np.diff(np.vstack((rows[:,0],rows[:1,0])),axis=0),axis=1).cumsum()]
    us=dist/scale if not wrap else dist/dist[-1]*round(dist[-1]/scale)
    vs=np.c_[np.zeros(n),np.linalg.norm(np.diff(rows,axis=1),axis=2).cumsum(1)/scale]
    for i in range(n if wrap else n-1):
        l=(i+1)%n
        for j in range(k-1):
            idx=(vi[i][j],vi[l][j],vi[l][j+1],vi[i][j+1])
            tx=[(us[i],vs[i,j]),(us[i+1],vs[l,j]),(us[i+1],vs[l,j+1]),(us[i],vs[i,j+1])]
            quad(idx[::-1] if reverse else idx,tx[::-1] if reverse else tx,material[j] if isinstance(material,list) else material)
    return vi
def tube(points,ws,radius,mat,n=8,closed=False):
    data=[]
    for i,p in enumerate(points):
        v=Vector(points[(i+1)%len(points) if closed else min(i+1,len(points)-1)]-points[i-1 if i or closed else 0]).normalized()
        side=v.cross(Vector((0,0,1))).normalized()
        up=v.cross(side)
        ring=[p+np.array(side*cos(j*tau/n)+up*sin(j*tau/n))*radius for j in range(n+1)]
        data.append(ring)
    # Stitch each tube seam with shared indices and cap the thread ends.
    vi=[[vertex(v,w) for v in ring[:-1]] for ring,w in zip(data,ws)]
    for i in range(len(vi) if closed else len(vi)-1):
        k=(i+1)%len(vi)
        for j in range(n):
            jj=(j+1)%n
            quad([vi[i][j],vi[i][jj],vi[k][jj],vi[k][j]],[(0,0),(1,0),(1,1),(0,1)],mat)
    if not closed:
        for i in [0,-1]:
            indices=vi[i][::-1] if i==0 else vi[i]
            quad(indices,[(.5+.45*cos(a*tau/n),.5+.45*sin(a*tau/n)) for a in range(n)],mat)

# Closed ribbed neckband with a rolled lip, then a flared shoulder panel under the jacket.
rows=[];ww=[]
for t in np.arange(160)*tau/160:
    R,h=knit(t)
    side=ss(1-cos(t),.06,.45)
    end=114+side*3
    profile=[(5.6,-7),(2.65,-1.4),(2.05,.35),(2.95,1.1),(4.2,.9),(5.5,-.25),(6.5,-2.7),(8.4,-6.5),(11.3,-11.7),(12.5,-13.7),(14,-14.6),(16,-14.6),(19,-14)]
    row=[xyz(t,R+dr,h+dh) for dr,dh in profile]
    for b in (.32,.68,1.):
        row.append(xyz(t,(R+19)*(1-b)+end*b,h-14+b*(21-23*side)))
    row.append(xyz(t,end+1,h-22))
    rows.append(row)
    ww.append([max(0,min(.86,(h-1467)*.012))*u for u in [1,1,1,1,1,1,.98,.93,.88,.82,.8,.78,.7,.44,.18,0,0]])
sheet(rows,ww,[4,4,1,1,1,1,1,1,1,4,4,1,1,1,1,1],True,scale=31,reverse=True)
tube(np.array(rows)[:,9],np.array(ww)[:,9],.62,4,closed=True)

# Follow the inner edge of the existing outer piping exactly, including the asymmetric fold.
rim=orig[np.r_[240839,240838,240840:240905]]
rows=[];ww=[]
for i,top in enumerate(rim):
    t=math.atan2(top[0],-top[1])%tau
    R,h=knit(t)
    rt=np.linalg.norm(top[:2]);ht=top[2]
    front=ss(cos(t),.01,.88)
    low=R+15+front*12
    hl=h-7+front*3
    row=[top+xyz(t,1.5,.5),top,xyz(t,rt-1.65,ht-1.5)]
    for j in range(1,15):
        u=j/14
        roll=1-cos(pi*.5*u)
        radius0=rt-1-(rt-1-low)*(.24*u+.76*roll)
        ripple=sin(u*pi)*(.9*cos(14*t+u*2)+.53*cos(25*t-3*u))
        row.append(xyz(t,radius0+ripple-3.7*sin(pi*min(1.,u*2.3)),ht-1.5+(hl-ht+1.5)*sin(u*pi*.5)))
    row.extend([xyz(t,low-.8,hl-1.4),xyz(t,low,hl-4),xyz(t,low+7,hl-15)])
    rows.append(row)
    ww.append([0]*len(row))
# Roll the free front ends into the placket. Each fold follows the end of the existing piping.
for end,sg in [(0,1),(-1,-1)]:
    edge=np.array(rows[end])
    end_top=np.array([sg*60,-112,1502.])
    end_bottom=np.array([sg*54,-113,1477.])
    target=[]
    for j in range(len(edge)):
        b=j/19
        target.append((1-b)*end_top+b*end_bottom+np.array([-sg*1.7,3,-2])*sin(pi*b))
    for u in (.19,.38,.57,.76,.91,1):
        fold=edge*(1-u)+np.array(target)*u+np.array([-sg*4.5,1.1,1.1])*sin(pi*u)
        at=0 if sg==1 else len(rows)
        rows.insert(at,fold)
        ww.insert(at,[0]*len(edge))
sheet(rows,ww,[2,2]+[0]*14+[2]*3)
rows=np.asarray(rows)
for j in (4,16):
    tube(rows[:,j],np.zeros(len(rows)),.82 if j==4 else 1.34,2)
def stitch(path,amount,offset):
    d=np.r_[0,np.linalg.norm(np.diff(path,axis=0),axis=1).cumsum()]
    def sample(u):
        p=np.array([np.interp(u,d,axis) for axis in path.T])
        return p+offset*np.r_[-p[:2]/np.linalg.norm(p[:2]),.32]
    for a in np.arange(3,d[-1]-3,amount):
        u=sample(a);v=sample(a+amount*.58)
        tube([u,(u+v)/2+np.array((0,0,.08)),v],[0]*3,.24,3,5)
stitch(rows[3:-3,5],4.4,.42)
stitch(rows[3:-3,15],4.4,.36)
mesh=bpy.data.meshes.new('Holt | fitted collar')
mesh.from_pydata(verts,[],polys)
mesh.update()
lining=bpy.data.objects.new('Holt_collar',mesh)
o.users_collection[0].objects.link(lining)
lining.parent=arm
lining.matrix_parent_inverse=o.matrix_parent_inverse.copy()
lining.matrix_basis=o.matrix_basis.copy()
for m in mats:mesh.materials.append(m)
mesh.polygons.foreach_set('material_index',np.array(mi,dtype='i'))
mesh.polygons.foreach_set('use_smooth',np.ones(len(polys),dtype=bool))
layer=mesh.uv_layers.new(name='UVMap')
layer.uv.foreach_set('vector',np.array([pair for face in uv for pair in face],dtype='f').ravel())
neck=lining.vertex_groups.new(name='Neck')
chest=lining.vertex_groups.new(name='Chest')
for i,w in enumerate(weights):
    if w:neck.add([i],w,'REPLACE')
    chest.add([i],1-w,'REPLACE')
mod=lining.modifiers.new('Armature','ARMATURE')
mod.object=arm
mod.use_deform_preserve_volume=o.modifiers[0].use_deform_preserve_volume
mesh.update()
s.frame_set(1)
bpy.context.view_layer.update()
print('lining',len(mesh.vertices),len(mesh.polygons),len(bpy.data.images))
bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True,check_existing=False)

