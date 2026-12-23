"""Blender 5.3 • re-groom only the disconnected Hair and Ash strips in Holt-v64-all-v5.
Run in background on the v64 file with --python-exit-code 1 -P this_script.py -- newfilename.blend.
No remeshing, vertex/face reordering or animation edits. All guide measurements in mm.
"""
import sys,os
from pathlib import Path
from math import pi
import bpy, numpy as np
o=bpy.data.objects['Holt_mesh'];m=o.data
pos=np.empty(len(m.vertices)*3,dtype='f');m.vertices.foreach_get('co',pos);pos=pos.reshape(-1,3)*1000
def grid(start,width,rows):
 a=np.arange(width*rows).reshape(rows,width)
 a[:2]=np.array([[0,1]+list(range(4,width*2,2)),[3,2]+list(range(5,width*2,2))])
 a[2:,[0,1]]=a[2:,[1,0]]
 return a+start
cap=grid(11631,119,35)

assert len(m.vertices)==414192 and [x.name for x in m.materials][6:8]==['Hair','Ash']
dest=Path(sys.argv[sys.argv.index('--')+1]).resolve()
assert dest.suffix=='.blend' and not dest.exists(), 'Choose an unused destination'
assert dest!=Path(bpy.data.filepath).resolve()
rng=np.random.default_rng(54017)
r=rng.uniform
sin,cos,exp=np.sin,np.cos,np.exp
def unit(a):
 return a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-10)
def sat(a):
 return np.clip(a,0.,1.)
def ease(a):
 x=sat(a)
 return x*x*(3-2*x)
def col(a):return np.asarray(a)[...,None]
def bell(a):return exp(-a*a)
hair=slice(11631,232318)
# Separate ribbons are contiguous. Recover the existing grid layout by its triangle indices.
corners=np.empty(len(m.loops),dtype='i');m.loops.foreach_get('vertex_index',corners)
mask=(corners>=hair.start)&(corners<hair.stop)
polys=np.empty(len(m.polygons),dtype='i');m.polygons.foreach_get('material_index',polys)
lengths=np.empty(len(m.polygons),dtype='i');m.polygons.foreach_get('loop_total',lengths)
assert np.array_equal(np.repeat((polys==6)|(polys==7),lengths),mask)
print(np.unique(lengths[(polys==6)|(polys==7)],return_counts=True))
faces=corners[mask].reshape(-1,3)
# infer sheet lengths from contiguous vertex runs (union by forward edge span)
ends=np.maximum.accumulate(faces.max(1))
split=np.where(faces[1:].min(1)>ends[:-1])[0]+1
bounds=np.r_[hair.start,ends[split-1]+1,hair.stop]
groups={n:[] for n in (70,90,36,28)}
for i,j in zip(bounds[1:-1],bounds[2:]):
 n=j-i
 groups[n].append(grid(i,5 if n>=70 else 2,n//(5 if n>=70 else 2)))
assert bounds[1]==15796 and [len(x) for x in groups.values()]==[458,563,2367,1735]
# Work on a smoothed copy of the scalp. Keep the forehead's fine baked baby hairs exposed.
C=pos[cap[:,:118]].astype(float)
C[14:19,59]=C[14:19,58]*.5+C[14:19,60]*.5
for i in range(3):
 C=(np.roll(C,1,1)+np.roll(C,-1,1)+2*C)*.25
 C[1:-1]=(C[:-2]+2*C[1:-1]+C[2:])*.25
origin=np.array([0,-15,1700])
def surface(u,v,h=0):
 u,v=np.broadcast_arrays(u,v)
 a=np.floor(u).astype(int);f=col(u-a);i=(a+59)%118;j=(i+1)%118
 k=np.clip(np.floor(v).astype(int),0,33);g=col(v-k)
 q=(C[k,i]*(1-f)+C[k,j]*f)*(1-g)+(C[k+1,i]*(1-f)+C[k+1,j]*f)*g
 return q+unit(q-origin)*col(h)
def smooth_path(p):
 for _ in range(2):
  p[1:-1]=(p[:-2]+p[2:]+2*p[1:-1])*.25
 return p
def spline(ctrl,t):
 ctrl=np.array(ctrl,dtype=float)
 # chord-length knots keep the tips from changing speed abruptly
 knots=np.r_[0,np.cumsum(np.linalg.norm(np.diff(ctrl,axis=0),axis=1))]
 knots/=knots[-1]
 d=np.diff(ctrl,axis=0)/col(np.diff(knots))
 d=np.vstack([d[0],(d[1:]+d[:-1])*.5,d[-1]])
 i=np.clip(np.searchsorted(knots,t)-1,0,len(knots)-2)
 span=col(knots[i+1]-knots[i]);q=(col(t)-col(knots[i]))/span
 return (1-ease(q))*ctrl[i]+ease(q)*ctrl[i+1]+span*q*(1-q)*((1-q)*d[i]-q*d[i+1])
def vectors(p):
 n=unit(p-origin)
 f=unit(np.gradient(p,axis=0))
 side=unit(np.cross(f,n))
 up=unit(np.cross(side,f))
 return side,up
# Densely packed UV bands with individual longitudinal fibers and feathered tips.
uv=np.zeros((len(pos),2),dtype='f')
tint=np.zeros((len(pos),4),dtype='f')
tint[:,3]=1
painted=np.zeros(len(pos),bool)
def write(idx,q,color,strip):
 assert not painted[idx].any()
 painted[idx]=True
 pos[idx]=q
 t=np.linspace(0,1,len(idx))
 uv[idx,0]=strip/32+np.linspace(.025,.975,idx.shape[1])/32
 uv[idx,1]=col(.004+.992*t)
 tint[idx,:3]=color
# undercoat
v,u=np.mgrid[0:35,-59:60]
drop=-(3.3+2.6*bell(u/15))*(1-ease(v/7))
base=surface(u,v,drop)
pos[cap]=base
painted[cap]=True
tint[cap,:3]=[.013,.008,.006]
uv[cap]=[.016,.51]
# Main waves on the brow, running away from an off-centre part.
# Each contour starts within the head; the last strand turns back toward the hairline.
guides=[
 [(29,-95,1749),(26,-110,1764),(9,-118,1771),(-11,-121,1762),(-27,-121,1749),(-30,-121,1734),(-26,-123,1717)],
 [(30,-92,1752),(20,-108,1769),(2,-118,1774),(-21,-120,1765),(-41,-111,1753),(-54,-101,1739),(-58,-102,1724)],
 [(26,-87,1755),(10,-112,1772),(-14,-120,1776),(-32,-115,1765),(-42,-107,1748),(-40,-112,1731)],
 [(12,-94,1752),(3,-109,1762),(-9,-113,1759),(-20,-118,1751),(-28,-117,1742),(-35,-114,1739)],
 [(33,-83,1761),(25,-104,1780),(7,-111,1786),(-14,-115,1775),(-42,-108,1768),(-61,-91,1758),(-73,-71,1739)],
 [(34,-78,1766),(17,-97,1785),(-6,-106,1787),(-28,-105,1776),(-53,-97,1770),(-72,-76,1764),(-79,-58,1749)],
 [(26,-70,1772),(10,-90,1790),(-14,-95,1793),(-38,-93,1785),(-59,-75,1772),(-78,-53,1769),(-84,-33,1751)],
 [(32,-62,1775),(10,-77,1797),(-15,-81,1796),(-34,-92,1788),(-57,-85,1783),(-77,-59,1772),(-86,-32,1751)],
 [(33,-44,1784),(9,-60,1803),(-22,-69,1805),(-49,-68,1788),(-67,-55,1784),(-85,-31,1769)],
 [(35,-30,1780),(19,-42,1802),(-12,-48,1808),(-37,-55,1800),(-60,-47,1785),(-78,-42,1779),(-88,-17,1760)],
 [(32,-93,1746),(40,-101,1763),(52,-97,1765),(62,-90,1753),(65,-84,1738),(69,-75,1725)],
 [(34,-92,1753),(43,-103,1771),(54,-101,1774),(67,-84,1760),(75,-68,1754),(79,-58,1740)],
 [(30,-83,1758),(41,-100,1776),(60,-91,1778),(72,-76,1765),(80,-55,1757),(84,-31,1746)],
 [(33,-75,1767),(42,-89,1783),(61,-77,1784),(77,-56,1768),(86,-36,1767),(91,-12,1753)],
 [(26,-56,1778),(39,-72,1793),(58,-63,1789),(75,-40,1774),(86,-17,1764),(91,9,1742)],
 [(25,-37,1787),(44,-48,1798),(63,-40,1788),(77,-23,1775),(87,-3,1761),(91,18,1737)],
 [(21,-20,1785),(42,-22,1800),(62,-24,1788),(74,-13,1778),(83,8,1760),(89,25,1736)],
 [(26,-90,1749),(19,-106,1758),(7,-113,1756),(-3,-116,1749),(-6,-118,1739),(-13,-118,1734)],
 [(36,-87,1748),(45,-99,1760),(53,-97,1757),(55,-96,1748),(51,-100,1736)]
]
def front(j,t):
 k=j%len(guides)
 ctrl=np.array(guides[k],float)
 delta=r(-1,1)
 off=np.array([r(-4,4),-delta*3.3,delta*4.3])+rng.normal(0,1.65,ctrl.shape)
 ctrl+=off
 # use a sweep of interpolated profiles rather than parallel ridges
 if k in (4,5,6,7,8,9,11,12,13,14,15,16):
  other=k-1 if k not in (4,11) else k+1
  ctrl=ctrl*.71+spline(guides[other],np.linspace(0,1,len(ctrl)))*.29
  ctrl[1:-1,1]+=r(-7.,8.)+np.linspace(0,1,len(ctrl)-2)*r(-11,11)
  ctrl[1:-1,2]+=r(-2.,1.)
  ctrl[0,0]+=r(-8,4)
  ctrl[1:,0]-=5.0
 if k in (0,1,2,3,17):
  ctrl[:,0]+=r(-5,5)
  ctrl[1:-1,1]+=r(-3,3)
  ctrl[-2:,2]+=r(-5,3)
 if k in (0,2,17):
  ctrl[-1,0]+=r(-4,4)
  ctrl[-1,2]-=r(0,5)
  ctrl[-1,1]-=2
 ctrl[0,2]-=3
 if k in (5,6,7,8,9,12,13,14,15,16):
  ctrl[:,1]+=8*sin(np.linspace(0,pi,len(ctrl))) * (1 if k<11 else .76)
  ctrl[:,1]-=3.9*sin(np.linspace(0,2*pi,len(ctrl)))
  ctrl[1:-1,2]-=1.15
 ctrl[:,1]+=ease((-ctrl[:,1]-97)/21)*3.25
 if k in (0,2,3,17):
  ctrl[-2:,0]+=[-2.,1.]
  ctrl[-2:,2]-=[3.,4.]
  ctrl[-2:,1]-=[2.,3.]
 if k in (0,2,17):
  ctrl[-2:,1]+=1.4
  ctrl[-2:,0]+=np.array([-1,2.])
 ctrl[-1]+=rng.normal(0,[3,2,4])
 p=spline(ctrl,t)
 return p,r(1.25,2.99) if k not in (0,3,17,18) else r(.56,1.33),.04,'front'
def crown(j,t):
 # layers radiating from the part over the vertex, blending into the occipital flow
 a=(j*.61803399%1)*118-59
 v0=r(28,35.5);length=r(12,24)
 f=r(0,6.28)
 v=v0-length*t
 # mirror behind the pole
 u=a+sin(t*5+f)*1.3+sin(a*pi/59)*t*6+4*sin(t*pi)
 u=np.where(v>34,u+59,u)
 v=np.where(v>34,68-v,v)
 h=-2.8+ease(t/.23)*r(4.8,9.)+2.1*sin(t*8+f)+1.2*sin(t*11-f)
 p=surface(u,v,h)
 p[:,0]+=ease((v-18)/16)*10
 p[:,1]+=ease((v-20)/14)*7
 return smooth_path(p),r(2.4,4.4),.04,'crown'
def flank(j,t):
 s=1 if j%2 else -1
 a=r(13,34)
 v0=r(0.7,19)
 f=r(0,6.28)
 u=a+r(9,16)*t+sin(t*5+f)*.84
 v=v0+sin(t*5+f)*.98+r(-6,-.4)*t
 h=-2.8+ease(t/.25)*r(4.2,8.)+1.4*sin(t*8+f)+1.3*sin(t*pi)
 p=surface(s*u,np.maximum(v,.2),h)
 return smooth_path(p),r(1.95,3.1),.06+.31*bell((a-18)/7)*bell((v0-6)/7),'side'
def nape(j,t):
 a=36+(j*.61803399%1)*46
 if j%5==0:a=48+(j*.61803399%1)*22
 f=r(0,6.28)
 v0=r(6,30)
 if j%5==0:v0=33-(j*.382%1)*5
 u=a+1.55*sin(6*t+f)+t*(59-a)*r(.07,.34)
 v=v0-min(r(11,21),v0+r(-.25,1.5))*t
 h=-2+ease(t/.27)*r(4.,7.5)+1.7*sin(t*6.5+f)
 p=surface(u,np.maximum(v,0),h)
 p[:,2]+=np.minimum(v,0)*9
 p[:,1]-=np.maximum(0,-v)*4
 return smooth_path(p),r(1.95,3.86),.06,'back'
def edge(j,t):
 # fine staggered roots at temples and forehead
 a=r(-18,18)
 s=-1 if a<5.6 else 1
 v=r(-.8,3)+r(6,13)*t+.57*sin(t*6+r(0,6.28))
 u=a+s*(r(2,7)*t+sin(t*6+r(0,6.28))*.7)
 h=-3.8+ease(t/.42)*r(5,11)+1.5*sin(t*6)
 p=surface(u,v,h)
 return smooth_path(p),r(.9,2),.06,'edge'
def silver(j,t):
 s=1 if j%2 else -1
 # narrow, combed temple locks taper above the ear
 z=r(0,1);f=r(0,6.28)
 ctrl=[[62,-75,1733],[70,-66,1726],[78,-49,1721],[84,-31,1722],[89,-11,1725],[92,7,1717],[89,22,1699]]
 ctrl=np.array(ctrl,float)
 ctrl[:,2]+=z*30-16+3*sin(f+np.arange(7)*1.1)
 ctrl[:,0]+=r(-2.7,1.75)+rng.normal(0,1,7)
 ctrl[:,1]+=r(-6,5)
 ctrl[:,0]*=s
 return spline(ctrl,t),r(.42,1.18),.36+.47*(1-z),'silver'
def temple(j,t):
 s=1 if j%2 else -1
 f=r(0,1)
 ctrl=np.array([[68,-64,1740],[72,-61,1729],[74,-56,1715],[73,-54,1707],[72,-53,1700]],float)
 ctrl[:,0]+=r(-2,1)
 ctrl[:,1]+=f*17-6
 ctrl[:,2]+=r(-5,7)
 ctrl[-1,2]-=r(0,17)
 ctrl[-2:,0]-=r(0,2)
 ctrl[2:,1]+=np.arange(3)*r(-2,4)
 ctrl[:,0]*=s
 return spline(ctrl,t),r(.28,.62),.75,'temple'

def part(j,t):
 # loose irregular wave over the part blending the front into the whorl
 f=r(0,1);s=-1 if j%3 else 1
 path=np.array([[27,-87+64*f,1758+29*f],[23,-94+73*f,1780+24*f],[7,-102+88*f,1787+24*f],[-15,-103+94*f,1787+23*f],[-36,-92+94*f,1783+19*f],[-53,-80+96*f,1782+10*f],[-67,-60+88*f,1774],[-80,-45+84*f,1754]])
 if s==1:
  path[:,0]=path[:,0]*(-.64)+35
  path[:,2]-=np.arange(8)*1.4
 phase=r(0,6.28)
 path[:,0]+=r(-9,6)+3*cos(np.arange(8)*1.4+phase)
 path[:,1]+=np.linspace(-10,14,8)+6*sin(np.arange(8)*1.26+phase)
 path[:,2]+=3.6*sin(np.arange(8)*1.55+phase)+r(-3.5,.2)
 # second layer: curl diagonally into the swept crown
 if j%4!=2:
  path[:,1]+=np.array([-7,-6,-3,2,7,8,9,8])
  path[:,2]+=np.array([0,3,4,3,2,1,0,0])
  path[0,0]-=5
 return spline(path,t),r(.7,2.03),.035,'front'

def blend(j,t):
 # vertical accents pulled back from the front hairline
 a=r(-14,14)
 u=a+sin(t*6+r(0,6.28))*1.8+(1 if a>6 else -1)*r(11,22)*t
 v=r(-.7,5)+t*r(11,18)
 h=-4+ease(t/.36)*r(10,12)+2*sin(t*8+r(0,6.28))
 p=surface(u,v,h)
 return smooth_path(p),r(.68,1.55),.055,'edge'
from mathutils.bvhtree import BVHTree
scalp=BVHTree.FromPolygons(pos.tolist(),faces[:34*118*2].tolist(),all_triangles=True)
# Bind a longitudinal highlight and separate warm/cool undertones to each ribbon.
def strand(idx,p,w,gray,kind,is_base):
 t=np.linspace(0,1,len(idx));u=np.linspace(-1,1,idx.shape[1])
 s,n=vectors(p)
 fan=(.18+.82*ease(t/.22))*(1-.987*ease((t-.33)/.71))**.56
 if kind in ('edge','temple'):fan*=.24+.76*ease(t/.42)
 if is_base:
  lift=.18*w*(1-u**2)
  depth=col(fan)*lift
  x=col(w*fan)*u
  shade=r(.68,1.24)
 else:
  f=r(0,6.28)
  offset=r(-.95,.95)*(.68+.51*fan)+.21*sin(5*t+f)+r(-1,1)*t**3
  h=r(.57,1.67)+sin(t*6+f)*.82+sin(t*pi)*r(-.47,.67)
  if kind not in ('temple','edge') and r()<.285:
   h+=r(1.63,4.82)*sin(t*pi)
   offset+=r(-2,2)*t
  p=p+col(w*offset)*s+col(h)*n
  x=col(r(.065,.19)*fan)*u
  depth=np.zeros_like(x)
  shade=r(.94,2.28)
 if kind in ('front','crown'):
  p[1:-1]=.18*(p[:-2]+p[2:])+.64*p[1:-1]
  s,n=vectors(p)
 q=p[:,None,:]+s[:,None,:]*x[:,:,None]+n[:,None,:]*depth[:,:,None]
 # Bury each root in the base, with a smooth falloff over the first 20 percent.
 root=q[0].mean(axis=0)
 point,normal,_,_=scalp.find_nearest(root)
 direction=unit(root-origin)
 depth_mm=np.dot(root-point,normal)
 if depth_mm> -1.9:
  q-=direction*(depth_mm+2.05)/max(.65,np.dot(normal,direction))*col(col(1-ease(t/.26)))
 # feather the outline above the exposed forehead; lift clear of the baked baby hairs
 if kind in ('edge','front') and is_base:
  taper=ease((q[:,0,2]-1739)/18)*ease((-q[:,0,1]-88)/12)
  q=q[:,2:3,:]+(q-q[:,2:3,:])*(1-.62*col(col(taper*(1-ease(t/.37)))))
 base_color=np.array([.036,.023,.018])*shade
 if gray or kind=='temple':
  base_color=np.array([.27,.236,.218])*r(.61,1.75)
 elif kind=='silver':base_color*=r(1.82,3.8)
 fade=.52+ease(t/.32)*.47+.12*sin(9*t+r(0,6))
 color=base_color*col(fade)[:,None,:]
 write(idx,q,color,rng.integers(0,20) if is_base else rng.integers(20,32))
# 1021 groups. Preserve existing per-ribbon topology, vertex groups and shape keys.
for count,plan in [(90,[(front,133),(part,82),(crown,126),(flank,139),(nape,83)]),
                   (70,[(front,38),(nape,127),(edge,81),(blend,60),(silver,82),(temple,25),(flank,45)])]:
 bases=groups[count]
 thin=groups[count*2//5]
 ash=[x for x in thin if x[0,0]>=217026];brown=[x for x in thin if x[0,0]<217026]
 t=np.linspace(0,1,count//5)
 locks=[]
 for fn,num in plan:
  for j in range(num):
   p,w,g,kind=fn(j,t)
   locks.append((p,w,g,kind))
 assert len(locks)==len(bases)
 awards=[]
 for j,(p,w,g,kind) in enumerate(locks):
  strand(bases[j],p,w,False,kind,True)
  for _ in range(len(thin)*(j+1)//len(bases)-len(thin)*j//len(bases)):
   awards.append((r()**(1/g),j))
 for k,(_,j) in enumerate(sorted(awards,reverse=True)):
  p,w,g,kind=locks[j];grey=k<len(ash)
  strand(ash[k] if grey else brown[k-len(ash)],p,w,grey,kind,False)
# Blend the tallest flyaways into the crown while retaining isolated tips.
z=pos[hair,2]
z-=np.maximum(0,z-1808)*.50
assert np.all(painted[hair]) and painted.sum()==hair.stop-hair.start and np.isfinite(pos).all()
# Preserve every nonhair value, including the split normals on the head.
for data in [m.vertices]+[k.data for k in m.shape_keys.key_blocks]:
 xyz=np.empty(len(m.vertices)*3,dtype='f')
 data.foreach_get('co',xyz)
 xyz.reshape(-1,3)[hair]=pos[hair]*.001
 data.foreach_set('co',xyz)
for attr,field,fmt,size,values in [('custom_normal','value','i',2,0),('UVMap','vector','f',2,uv),('Color','color','f',4,tint)]:
 ar=np.empty(len(m.loops)*size,dtype=fmt)
 data=m.attributes[attr].data
 data.foreach_get(field,ar)
 ar.reshape(-1,size)[mask]=values if isinstance(values,int) else values[corners[mask]]
 data.foreach_set(field,ar)
m.update()
# One packed fiber map, UV strips 0-19 for locks, 20-31 for individual filaments.
W,H=4096,512
atlas=np.empty((H,W,4),dtype='f')
x=np.linspace(-1,1,W//32)[None,:];t=np.linspace(0,1,H)[:,None]
for k in range(32):
 wide=k<20
 if wide:
  intensity=np.zeros((H,x.size))
  for i in range(33):
   a=r(-1.06,1.06);f=r(0,6.28)
   line=a+.04*sin(t*6+f)+.08*t*sin(t*5+f*2)
   intensity+=bell((x-line)/r(.018,.058))*r(.3,1.35)
  alpha=(.65+.18*intensity)*(1-ease((abs(x)-.22)/.74))+.41*intensity
  lum=.45+.48*intensity+.19*sin(x*70+t*7)
  alpha*=ease((.96-abs(x))/.21)*ease(t/.25)*ease((1-t)/.16)
 else:
  alpha=ease((1-abs(x))/.55)*ease(t/.1)*ease((1-t)/.16)
  lum=.81+.19*cos(4*x)
 sl=atlas[:,k*x.size:(k+1)*x.size,:]
 sl[:,:,:3]=col(sat(lum*.67))
 sl[:,:,3]=sat(alpha)
atlas[248:264,60:68,3]=1.0
img=bpy.data.images.new('Holt | combed fibers 65',width=W,height=H,alpha=True)
img.colorspace_settings.name='Non-Color'
img.alpha_mode='CHANNEL_PACKED'
img.pixels.foreach_set(atlas.ravel());img.update();img.pack()
for a in (m.materials[6],m.materials[7]):
 nt=a.node_tree;nt.nodes.clear()
 def new(name,x,y):
  n=nt.nodes.new('ShaderNode'+name);n.location=x,y;return n
 def link(src,out,to,port):nt.links.new(src.outputs[out],to.inputs[port])
 shader=new('BsdfPrincipled',240,250)
 link(shader,0,new('OutputMaterial',570,250),'Surface')
 shader.inputs['Roughness'].default_value=.59
 shader.inputs['Specular IOR Level'].default_value=.235
 tex=new('TexImage',-650,80);tex.image=img
 attr=new('VertexColor',-600,290);attr.layer_name='Color'
 mix=new('MixRGB',-155,310);mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1
 link(attr,0,mix,1);link(tex,0,mix,2)
 link(mix,0,shader,'Base Color');link(tex,'Alpha',shader,'Alpha')
 bump=new('Bump',-100,-100);bump.inputs['Strength'].default_value=.35;bump.inputs['Distance'].default_value=.00013
 link(tex,'Color',bump,'Height');link(bump,0,shader,'Normal')
 a.surface_render_method='DITHERED'
bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True,relative_remap=True)
print('Finished',dest)

