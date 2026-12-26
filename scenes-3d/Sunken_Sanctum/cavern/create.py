"""The drowned orrery. Blender coordinates: +Y north, Z up. Units in metres."""
from pathlib import Path
import json, math, sys, random, time
from math import sin,cos,pi,tau,atan2,hypot,ceil,sqrt
from collections import defaultdict
import bpy,bmesh
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
import numpy as np

here=Path(__file__).resolve().parent
out=here.parents[2]/'output'/'Sanctum_Cavern'
out.mkdir(exist_ok=True,parents=True)
assets=here.parent/'assets'
argv=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
sc=bpy.context.scene
sc.render.engine='CYCLES'
sc.unit_settings.system='METRIC'
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
sc.render.resolution_percentage=100
rng=random.Random(8912)
r,choose=rng.uniform,rng.choice
clock=time.time()
def log(*args): print(round(time.time()-clock,1),*args,flush=True)
def clamp(t): return max(0,min(1,t))
def mix(a,b,t): return a+(b-a)*t
def polar(a,d=1): return V((cos(a)*d,sin(a)*d))
def xyz(p,z): return V((p[0],p[1],z))
def perp(p): return V((-p[1],p[0]))
def cross2(p,q): return p.x*q.y-p.y*q.x
def col(name):
    if name not in bpy.data.collections:
        group=bpy.data.collections.new(name)
        sc.collection.children.link(group)
    return bpy.data.collections[name]
layers=['01 | Rift • bedrock','02 | East descent','03 | North sanctuary','04 | Tidal orrery',
        '05 | West gallery','06 | Moss and creepers','07 | Understory','08 | Water and spray',
        '09 | Votives','10 | Apertures','11 | Composition']
def link(obj,n): col(layers[n]).objects.link(obj);return obj
# One UV stream, a controlled number of draw calls. Each stone retains its own shell.
class Batch:
    def __init__(self):
        self.points=[];self.faces=[];self.uv=[];self.shades=[];self.parts=[]
    def add(self,P,F,uv=None,shade=1):
        k=len(self.points)
        self.parts.append((k,len(P),len(self.faces),len(F)))
        self.points.extend(P)
        self.faces.extend([tuple(i+k for i in face) for face in F])
        if uv is not None: self.uv.extend(uv)
        self.shades.extend(shade if isinstance(shade,list) else [shade]*len(P))
    def trim(self,remove):
        keep=Batch()
        for a,n,b,h in self.parts:
            pts=self.points[a:a+n]
            if remove(pts):continue
            keep.add(pts,[tuple(i-a for i in f) for f in self.faces[b:b+h]],
                     self.uv[a:a+n] if self.uv else None,self.shades[a:a+n])
        return keep
batch=defaultdict(Batch)
styles={}
def style(key,tex,tint,span,rough=.8,metal=0,emit=0):
    styles[key]=(tex,tint,span,rough,metal,emit)
style('Schist','rock',(.76,.72,.69),4.3,.74)
style('Shale','rock',(.5,.54,.57),6,.66)
style('Ochre','rock',(.97,.78,.55),3.4)
style('Drowned','rock',(.26,.64,.54),3,.35)
style('Crust','moss',(.73,.68,.28),1.6)
style('Moss','moss',(1,.91,.39),1.17)
style('Forest','leaves',(.69,.53,.55),1)
style('Fern','leaves',(.63,.48,.41),1)
style('Sprigs',None,(.144,.179,.036),1)
style('Tendril',None,(.074,.083,.019),1)
style('Pad',None,(.1,.24,.055),1,.37)
style('Petals',None,(1,.88,.52),1,.43,0,.45)
style('Lintel','wall',(.66,.63,.56),3.6)
style('Relief','frieze',(.59,.54,.43),1)
style('Tufa','floor',(.55,.57,.58),5.8)
style('Lime','wall',(.66,.69,.7),6)
style('Ash','wall',(.41,.43,.42),4.85)
style('Bronze',None,(.33,.17,.051),1,.39,.64)
style('Inlay',None,(.83,.47,.12),1,.29,.6,.13)
style('Lumen',None,(1,.43,.1),1,.33,0,7)
style('Silt',None,(.021,.075,.054),1)
style('Void',None,(.006,.009,.014),1)
style('Lake',None,(.026,.175,.14),1,.14,.18)
style('Falls',None,(.34,.75,.8),1,.26,0,.105)
style('Spume',None,(.61,.93,1),1,.46,0,.085)
style('Ripple',None,(.42,.83,.84),1,.26,0,.17)

def shell(n,m,rings,shade=1,cap=True):
    # Profile rings ordered counterclockwise from foot to crown.
    k=len(rings[0]); P=[v for row in rings for v in row]
    F=[(i+j*k,(i+1)%k+j*k,(i+1)%k+(j+1)*k,i+(j+1)*k) for j in range(len(rings)-1) for i in range(k)]
    if cap:F.extend([tuple(reversed(range(k))),tuple(range(len(P)-k,len(P)))])
    batch[n,m].add(P,F,shade=shade)

def column(n,m,x,y,profile,k=12,phase=0,tint=1):
    shell(n,m,[[(x+d*cos(i*tau/k+phase),y+d*sin(i*tau/k+phase),z) for i in range(k)] for z,d in profile],tint)
def rod(n,m,u,v,a,b=None,k=6,tint=1):
    u,v=V(u),V(v);direction=(v-u).normalized()
    l=direction.orthogonal().normalized();s=direction.cross(l)
    shell(n,m,[[p+(l*cos(i*tau/k)+s*sin(i*tau/k))*rad for i in range(k)] for p,rad in [(u,a),(v,a if b is None else b)]],tint)
def prism(n,m,outline,top,h,bevel=.025,tint=None):
    # Hewn planar faces and broken chamfers, with vertical mortar lines.
    q=[V(p) for p in outline]
    c=sum(q,V((0,0)))/len(q)
    if sum(cross2(a,b) for a,b in zip(q,q[1:]+q[:1]))<0:q.reverse()
    b=min(bevel,h*.35)
    # Shallow wear on traversable flags keeps bevels below the walker's slope limit.
    bevel_drop=min(.003,b) if n in (1,3,4) and m in ('Tufa','Lime','Ash') else b
    rings=[[xyz(p,z) for p in q] for z in [top-h,top-bevel_drop]]
    if b:
        rings.append([xyz(p+(c-p).normalized()*b*r(.65,1.55),top) for p in q])
    shell(n,m,rings,tint if tint!=None else r(.73,1.14))
def rect(n,m,x,y,z,w,d,h,cut=.04,rot=0,b=.025):
    cut=min(cut,min(w,d)*.31);u=polar(rot);v=perp(u)
    q=[]
    for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]:
        a=cut*r(.47,1.37);c=cut*r(.63,1.47)
        local=[(i*(w/2-a),j*d/2),(i*w/2,j*(d/2-c))]
        if i*j==1:local.reverse()
        q.extend(V((x,y))+u*t+v*l for t,l in local)
    prism(n,m,q,z,h,b)

def rock(n,m,x,y,top,w,d,height,rot=0,flat=.1,k=8):
    # Jointed strata, split along inclined bedding planes. Size is full footprint.
    u=polar(rot,w*.5);v=perp(u.normalized())*(d*.5)
    start=r(0,tau)
    q=[]
    for i in range(k):
        a=start+(i+r(-.19,.19))*tau/k
        def f(t):return math.copysign(abs(t)**.68,t)
        q.append((u*f(cos(a))+v*f(sin(a)))*r(.81,1.14))
    lean=polar(r(0,tau),min(height*.2,w*.31)*r(.3,1.1))
    slope=polar(r(0,tau),flat)
    rings=[]
    c=V((x,y))
    profile=[(0,.85),(.32,1.02),(.76,1),(.93,.94),(1,r(.62,.86))] if height>1 else [(0,.7),(.52,1),(.89,.9),(1,.64)]
    for t,scale in profile:
        ring=[]
        for p in q:
            a=c+p*scale*r(.94,1.07)+lean*(1-t)
            h=top-height*(1-t)+p.dot(slope)*t + r(-1,1)*min(height*.037,(1-t)*.32+.027)
            ring.append(xyz(a,h))
        rings.append(ring)
    shade=r(.64,1.14)
    shell(n,m,rings,[shade*mix(.54,1,t) for t,s in profile for i in q])
def chip(n,m,x,y,z,s):
    u=polar(r(0,tau),s);v=perp(u)*r(.48,1.07);p=V((x,y))
    ring=[p-u,p+v*.74-u*.56,p+u*.9+v*.46,p+u*.79-v*.58,p-v]
    shell(n,m,[[xyz(a,z-s*.34) for a in reversed(ring)],[xyz(mix(p,a,.65),z+s*r(.24,.87)) for a in reversed(ring)]],r(.55,1.22))
def band(n,m,c,z,inner,outer,a,b,h,k=7,bevel=.015):
    q=[c+polar(mix(a,b,i/k),rad) for rad,order in ((outer,range(k+1)),(inner,range(k,-1,-1))) for i in order]
    prism(n,m,q,z,h,bevel)
def loop(n,m,c,z,d,width,h=.025,parts=8):
    for i in range(parts):band(n,m,c,z,d-width,d,i*tau/parts,(i+1)*tau/parts,h,10,.002)

# The centreline is cut into low stair runs with level, gently turning rests.
EAST=[(8.25,16.3,11.25),(8.25,13.35,11.25),(6.2,9.45,9.0),(6.45,7.15,9.0),
      (9.05,3.65,6.84),(9.1,1.42,6.84),(6.25,-1.65,4.68),(6.07,-3.35,4.68),
      (8.24,-6.65,2.70),(8.32,-8.45,2.70),(6.35,-11.78,.48),
      (4.84,-12.02,.48),(2.85,-10.74,.48),(-.65,-8.05,.48)]
WEST=[(-7.95,12.6,7.84),(-8.4,9.35,7.84),(-7.9,5.84,5.5),(-7.01,3.6,5.5),
      (-8.63,.82,3.88),(-8.38,-.83,3.88),(-6.94,-3.7,2.26),(-6.39,-5.25,2.26),
      (-8.72,-8.3,.46),(-8.74,-11.4,.46)]
paths={}
def trail(nodes):
    # Intersect offset lines at each bend so no corner gaps open on the outside.
    P=[V(v[:2]) for v in nodes]
    dirs=[(b-a).normalized() for a,b in zip(P,P[1:])]
    normals=[]
    for a,b in zip([dirs[0]]+dirs,dirs+[dirs[-1]]):
        u=perp((a+b).normalized());normals.append(u/u.dot(perp(a)))
    cells=[]
    for i,(a,b) in enumerate(zip(P,P[1:])):
        z0,z1=nodes[i][2],nodes[i+1][2]
        steps=round((z0-z1)/.185)
        N=steps or max(1,round((a-b).length/.99))
        for j in range(N):
            cells.append((mix(a,b,j/N),mix(a,b,(j+1)/N),mix(normals[i],normals[i+1],j/N),mix(normals[i],normals[i+1],(j+1)/N),mix(z0,z1,(j+1)/N),steps,i))
    return cells
paths[1]=trail(EAST);paths[4]=trail(WEST)
gap=5
piers=[(-1.46,1.05,6.12),(2.76,1.16,6.12)]
# West stair ends on a landing. A free-standing stone, water on both sides, leads to the dais.
toe=V((-6.94,-3.7))
axis=V((4.85,-1.99)).normalized()
def saddle(t,z):return (*list(toe+axis*t),z)
LAND=1.62;STONE=3.0;stone_z=1.36
ledge=[saddle(0,2.26),saddle(1.3,2.26)]
# Entrance landing to the far end of the gallery.
GALLERY=[(8.25,14.0,11.25),(7.05,13.7,11.06),(6.3,13.0,11.04),(4.6,12.4,11.02),(-4.6,12.4,11.02)]
routes=[EAST[:gap+1],EAST[gap+1:],WEST[3:6]+ledge,GALLERY]
centre=V((-.65,-8.05))
blooms=[];lashes=[];lamps=[]
def nearest(p,cells):
    best=1e4;z=0
    for a,b,u,v,h,*_ in cells:
        d=b-a
        f=(p-mix(a,b,clamp((p-a).dot(d)/d.length_squared))).length
        if f<best: best=f;z=h
    return best,z

def pave(n):
    for i,(a,b,u,v,z,steps,part) in enumerate(paths[n]):
        if n==1 and part>=12:continue
        if n==4 and part in (0,1,6,7,8):continue
        mid=(a+b)*.5
        ledge=not steps
        half=1.28 if steps else (1.58 if part!=11 else 1.34)
        D=(b-a).normalized()
        def slab(m,left,right,top,H,expand,edge):
            prism(n,m,[a+u*left-D*expand,b+v*left+D*expand,b+v*right+D*expand,a+u*right-D*expand],top,H,edge)
        pier=n==1 and part>=11
        slab('Schist' if not pier else 'Ash',-half-.07,half+.07,z-.072,.49 if pier else z+3,.022,.014)
        div=[-half,half]
        if ledge or r(0,1)<.17:div=[-half,r(-.62,.58),half]
        for l,g in zip(div,div[1:]):slab(choose(['Tufa','Lime','Lime']) if steps else 'Tufa',l+.006,g-.006,z+r(-.006,.006),.24,-.006,.021)
        for s in (-1,1):
            side=(u+v)*s*.5
            p=mid+side*(half+.3)
            if pier:continue
            if not ledge and (i%7 in (1,2,3) or r(0,1)<.35):
                slab('Ash',min(s*1.23,s*1.54),max(s*1.23,s*1.54),z+r(.09,.19),.46,.0,.028)
            if ledge or i%2==0:
                size=r(.8,1.67) if not steps else r(.52,1.17)
                p=mid+side*(half+size*.32+.16)
                if nearest(p,paths[n])[0]<size*.64+.91:continue
                rock(n,choose(['Schist','Ochre','Shale']),*p,z-.07,size,size*r(.9,1.6),z+3,r(-.6,.6))
                if r(0,1)<.77:
                    blooms.append((*p,z-.08,size*r(.31,.76)))
                    if s==(1 if n==4 else -1): lashes.append((*(p+side*.35*size),z-.10,r(.54,2.7)))
            if r(0,1)<.37:
                for j in range(4): chip(n,'Schist',*(mid+side*r(1.02,1.27)+D*r(-.09,.09)),z,r(.02,.082))
        if ledge and (n,part) in [(1,4),(1,8),(4,8)] and (i==0 or paths[n][i-1][-1]!=part):
            s=-1 if n==1 else 1
            pt=mid+s*(u+v)*.69
            lamps.append((*pt,z))
    if n==1:
        a,b,u,v,z,*_=paths[1][-1]
        # Last span meets a recessed seat on the radial paving.
        a=V(EAST[-2][:2]);b=mix(a,centre,.33)
        u=next(row[2] for row in paths[1] if row[-1]==12); v=perp((centre-a).normalized())
        for i in range(5):
            p,q=mix(a,b,i/5),mix(a,b,(i+1)/5)
            e,f=mix(u,v,i/5),mix(u,v,(i+1)/5)
            prism(1,'Lime',[p-1.32*e,q-1.32*f,q+1.32*f,p+1.32*e],.48+.001*i,.42,.02)
        for i in [0,.65]:column(1,'Ash',*mix(a,b,i),[(-2,.7),(.09,.62),(.19,.8)])
pave(1);pave(4)
log("Stair runs")


# The island at the end of the trail. Position mortar below the worn tread surfaces.
x,y=centre
column(3,'Drowned',x,y,[(-3.3,4.28),(-.32,3.85),(.16,3.61),(.394,3.55)],48)
column(3,'Relief',x,y,[(.388,1.15),(.51,1.15),(.534,1.126)],64)
for ring,(ri,ro,count) in enumerate([(1.16,1.48,17),(1.49,2.28,17),(2.30,2.58,23),(2.59,3.52,25)]):
    for i in range(count):
        a=(i+ring*.29)*tau/count
        h=r(.456,.49) if ring%2 else .50
        band(3,choose(['Tufa','Lime','Lime','Ash']),centre,h,ri,ro+(r(-.13,.25) if ring==3 else 0),a+.003,a+tau/count-.003,.275,4)
        if ring==2 and i%3:
            band(3,'Bronze',centre,h+.004,2.402,2.467,a+.025,a+tau/count-.025,.014,6,.001)
        if ring==3:
            p=centre+polar(a,3.52)
            if nearest(p,paths[1])[0]<1.56:continue
            rock(3,'Schist',*p,r(.22,.49),r(.6,1.2),r(.52,1.31),1.6,a)
            if sin(a)<-.42 or r(0,1)<.27:blooms.append((*p,.38,r(.29,.77)))
            for j in range(8):
                chip(3,'Ash',*(p+polar(r(0,tau),r(.22,.51))),.38,r(.09,.26))
for d in [1.125,1.475,2.308]:loop(3,'Bronze',centre,.524,d,.036)
for i in range(8):
    a=i*pi/4
    p=centre+polar(a,1.89);u=polar(a,.31 if i%2==0 else .21);v=perp(u)*.31
    prism(3,'Inlay',[p+u,p+v,p-u,p-v],.499,.06,.006)
    for d in [1.59,2.19]:
        if i%2:column(3,'Bronze',*(centre+polar(a,d)),[(.45,.042),(.516,.042)],10)
    a+=pi/8
    for j in range(3):
        p=centre+polar(a+.042*(j-1),1.87)
        rect(3,'Bronze',*p,.498,.35 if j==1 else .17,.038,.06,.01,a,.004)
for s in [-1,1]:
    p=centre+V((s*1.22,-2.94))
    column(3,'Ash',*p,[(.32,.46),(.67,.46),(.71,.38),(.85,.32)],8)
    column(3,'Lime',*p,[(.8,.32),(1.34,.27),(1.47,.32),(1.55,.3)],12)
    column(3,'Bronze',*p,[(1.54,.26),(1.62,.38),(1.66,.39)],16)
    column(3,'Lumen',*p,[(1.65,.31),(1.68,.22)],16)
    blooms.append((p.x+s*.21,p.y-.24,.56,.69))
    laps=V((s*.45,-3.11))
    p=centre+laps
    for j in range(3):
        rect(3,'Lime',p.x,p.y-.22*j,.554-.077*j,1.03,.24,.4,.05,0)
for j in range(37):
    p=centre+polar(r(0,tau),r(3.5,4.16))
    if nearest(p,paths[1])[0]>1.7:rock(0,'Drowned',*p,r(-.52,.19),r(.3,.76),r(.39,.75),1.6)
log("Orrery")

# Ashlar ribs and radial voussoirs, entirely geometric. Positive Y is behind the arcade.
def wedge(cx,y,z,ri,ro,a,b,depth,m):
    poly=[V((cx+rad*cos(t),z+rad*sin(t))) for rad,t in [(ri,a),(ro,a),(ro,b),(ri,b)]]
    p=sum(poly,V((0,0)))/4
    def row(off,s):
        return [(q.x,y+off,q.y) for q in (mix(p,v,s) for v in poly)]
    shell(2,m,[row(depth*.5,1),row(-depth*.5+.033,1),row(-depth*.5,.947)],r(.8,1.14))
def arch(x,y,base,width,shoulder,thick,depth,segments=15):
    rad=(width-thick)*.5
    z=base+shoulder
    for i in range(segments):
        a=i*pi/segments;b=(i+1)*pi/segments
        key=i==segments//2
        wedge(x,y,z,rad-(.12 if key else 0),rad+thick*1.03,a+.002,b-.002,depth+(.18 if key else 0),'Ash' if i%4==1 else 'Lime')
        wedge(x,y-depth*.51,z,rad+.02,rad+.096,a,b,.15,'Lintel')
        wedge(x,y-depth*.51,z,rad+thick*.81,rad+thick*1.12,a,b,.12,'Tufa')
        # Masonry over curved springers, flush upper surface.
        L=rad+thick*.81
        ta=max(-width/2,min(width/2,L*cos(a)));tb=max(-width/2,min(width/2,L*cos(b)))
        if abs(tb-ta)>.005:
            P=[(x+ta,z+sin(a)*L-.046),(x+ta,z+rad+thick*1.21),(x+tb,z+rad+thick*1.21),(x+tb,z+sin(b)*L-.046)]
            shell(2,'Ash',[[(u,y+off,v) for u,v in P] for off in [depth*.44,-depth*.39]],r(.8,1.0))
    return z+rad+thick*1.21
def pillar(x,y,base,high,d):
    for h,s,h0 in [(.28,1.62,.39),(.49,1.34,.21),(high-.25,1.5,.21),(high,1.82,.24)]:
        rect(2,'Lintel',x,y,base+h,s*d,s*d,.03+h0,d*.084,b=.034)
    column(2,'Lime',x,y,[(base+.44,d*.65),(base+.61,d*.64),(base+.69,d*.53),
        (base+high-.78,d*.493),(base+high-.72,d*.62),(base+high-.59,d*.62),
        (base+high-.53,d*.59),(base+high-.36,d*.74)],12)
    for f in [.88,high-.85]:
        column(2,'Ash',x,y,[(base+f-.089,d*.53),(base+f,d*.565),(base+f+.036,d*.54)],12)
    for j in range(12):
        a=j*tau/12
        rod(2,'Lintel',(x+d*.49*cos(a),y+d*.49*sin(a),base+.85),
            (x+d*.46*cos(a),y+d*.46*sin(a),base+high-.83),.041,.027,5)

def frieze(left,right,y,z,h):
    count=round((right-left)/(h*1.6))
    for i in range(count):
        a=mix(left,right,i/count);b=mix(left,right,(i+1)/count)
        batch[2,'Relief'].add([(a,y,z),(b,y,z),(b,y,z+h),(a,y,z+h)],[(0,1,2,3)],[(0,.17),(1,.17),(1,.83),(0,.83)])
def sanctuary():
    # A grotto behind the fall, two bays of its lower cloister broken away.
    for j,x in enumerate([-6.7,-1.9,2.9]):
        z=arch(x,12.14,3.32,4.8,4.08,.61,1.44,17)
        if j!=1:
            rect(2,'Shale',x,14.34,10.37,5.03,1.75,11.9,.09)
            for i in range(14):
                p=(x+r(-1.75,1.75),r(10.27,13.8))
                rock(0,'Schist',*p,r(-.19,4.9),r(.76,2.35),r(.86,2.46),7.34,r(-.5,.5))
        else:
            rect(2,'Void',x,16,10.5,4.9,.35,13)
            rect(2,'Shale',x,13,8.91,3.58,2.32,1.37,.28)
    for j,x in enumerate([-9.1,-4.3,.5,5.3]):
        pillar(x,12.14,3.32,4.08,1.01)
        rock(0,'Schist',x,12,3.45,3.43,3.48,6.4)
        for i in range(7):
            p=V((x,12.12))+polar(r(pi,2*pi),r(.96,1.61))
            rock(0,'Shale',*p,r(.63,3.37),r(.86,1.56),r(.68,1.87),5.51)
        blooms.append((x,11.45,3.49,.77))
    # Ledge and coping.
    for i in range(11):
        x=-9.69+(i+.5)*1.416
        rect(2,'Lime',x,12.82,z+.13,1.413,3.95,.3,.077)
        rect(2,'Lintel',x,12.8,z+.62,1.409,3.71,.53)
        rect(2,'Tufa',x,12.59,z+.79,1.412,3.99,.2,.053)
    frieze(-9.68,5.88,10.936,z+.13,.428)
    for i in range(6):
        x=-9.2+2.45*i
        if i!=0:
            pillar(x,14.25,z+.77,2.69,.61)
            h=arch(x+1.225,14.25,z+.77,2.45,2.69,.36,.93,11)
            rect(2,'Void',x+1.225,15.63,h,2.52,.31,4.47)
            rect(2,'Ash',x+1.225,14.4,h+.23,2.43,1.94,.33)
            rect(2,'Lintel',x+1.225,14.23,h+.345,2.44,2.04,.15)
            for j in range(3):blooms.append((x+r(0,2),13.28,h+.35,r(.35,1.13)))
        for j in range(3):
            p=(x+r(0,2.28),r(10.72,11.32))
            if j==1 and i not in [0,3,4]:
                rect(2,'Ash',*p,z+1.33,.69,.59,.54)
            if i not in [1,3] or j==0:
                blooms.append((*p,z+.79,r(.32,.94)))
                lashes.append((p[0],10.55,z+.84,r(.93,3.59)))
    pillar(5.5,14.25,z+.77,2.69,.61)
    # East portal opens into a recessed, illuminated passage.
    arch(8.25,15.73,11.25,3.93,2.46,.49,1.28,15)
    for x in [6.285,10.215]:
        pillar(x,15.7,11.25,2.46,.75)
        rect(2,'Shale',x,17.9,15.85,.96,4.5,6)
        lamps.append((x+(.53 if x<8 else -.53),14.78,11.25))
        blooms.append((x,14.78,11.27,.73))
    rect(2,'Tufa',8.25,17.39,11.245,3.45,3.48,1.24)
    rect(2,'Void',8.25,18.68,16.5,4.25,.25,6)
    rect(2,'Schist',8.25,16.9,16.82,5.67,3.52,1.096,.12)
    for i in range(5):
        p=(r(6,10.2),15.08)
        blooms.append((*p,16.73,r(.36,1.05)))
        lashes.append((*p,16.67,r(.75,1.55)))
    for x,h in [(-9.22,2.35),(-7.2,1.09),(-8.14,3.97)]:
        pillar(x,-12,.25,h,.6) if h>1.6 else rect(2,'Ash',x,-12,h,.76,.77,1.66)
        rock(0,'Schist',x,-12,.33,1.64,1.26,1.28)
    for i in range(2):
        p=(-8.28-i*.28,-11.75)
        blooms.append((*p,.42,.77))
sanctuary()
log("Arcades")

# Successive beds are cleaved in the same direction but break at irregular heights.
def crag(x,y,top,w,d,rot,base=-4,side=False):
    mat=choose(['Schist','Shale','Shale','Ochre','Schist'])
    extent=top-base
    N=max(1,round(extent/r(3.7,8.3)))
    offset=polar(rot+pi/2,r(-.14,.14))
    for i in range(N):
        h=extent/N
        p=V((x,y))+offset*(i-N+1)
        rock(0,mat,*p,base+(i+1)*h,w*r(.87,1.1),d,h+.26,rot,r(.09,.32),choose([7,8,9,11]))
        if i and r(0,1)<.52:
            rock(0,'Schist',*p,base+i*h+.19,w*1.12,d*1.09,r(.36,.77),rot,.13)
    if side and top>7:
        for j in range(3):
            p=V((x,y))+polar(rot)*w*r(-.36,.36)+V((-.36*d if x>0 else .36*d,0))
            rock(0,mat,*p,top-r(0,1),r(.44,.81),r(.42,.85),extent,r(-.1,.1),.22,6)
def cavern():
    for s in [-1,1]:
        for j in range(22):
            y=-20+j*1.99
            x=(15.53+sin(y*.51)*1.1)*s
            h=17.5+.29*y+r(-2,3.3)
            crag(x,y,h,4.3,7.41,1.52+r(-.27,.22),side=True)
        for j in range(45):
            y=r(-18.82,17.15)
            cells=paths[1 if s==1 else 4]
            h=nearest(V((s*9,y)),cells)[1]
            p=V(((11.99+sin(y*.81)*.69+r(-.72,.55))*s,y))
            w=r(1.41,3.85)
            if nearest(p,cells)[0]<1.62+.54*w:continue
            top=max(.7,h+r(-1.4,7.5))
            crag(*p,top,r(1.3,3.43),w,1.58+r(-.38,.38),side=True)
            blooms.append((*p,top,r(.58,1.54)))
            lashes.append((p.x-s*.43*w,y,top-.08,r(1.5,4.71)))
        for j in range(88):
            y=r(-17,15.2)
            p=V((s*r(5.3,11.2),y))
            d,h=nearest(p,cells)
            if d<1.89:continue
            w=min(1.43*(d-1.08),r(1.3,3.66))
            top=h+r(-1.12,2.1) if abs(p.x)>8.87 else r(-.36,.69)
            if y<-12:top=r(-.67,1.62)
            if y>11 and s==1 and p.x>7 and p.x<9.95:continue
            crag(*p,top,w,w*r(.83,1.3),r(-.78,.89))
            if top>0: blooms.append((*p,top,r(.38,1.18)))
        # Scree fingers and submerged shelves along the margins.
        for j in range(105):
            p=V((s*(5+sin(j*.15)*1.15+r(-.89,1.74)),r(-16.2,11.1)))
            if (p-centre).length<3.97:continue
            t=r(-1.43,.23)
            rock(0,'Drowned' if t<0 else 'Schist',*p,t,r(.41,2.52),r(.57,1.72),2.37,r(-.7,.87))
        for j in range(12):
            p=(s*r(3.9,12.18),r(-19.2,-15.4))
            crag(*p,r(.19,4.57),r(1.61,4.31),r(1.3,4.12),r(-.83,.83))
    for j in range(19):
        x=-18.5+j*2
        crag(x,21+r(-1,.7),r(19,26),r(3.32,6),r(5.8,7.13),r(-.28,.28))
        crag(x,-21+r(-1.1,.37),r(1.3,6.27),r(3.2,5),r(4.87,7.13),r(-.28,.28))
    for j in range(24):
        x=r(-14,13)
        if 5.55<x<10.9: continue
        crag(x,17.9,r(15.83,23.12),r(1.48,4.1),r(3.3,5.92),r(-.49,.64))
    for i in range(42):
        x=r(-5.61,5.65);y=r(-19.1,-15.34)
        crag(x,y,r(-.61,.91),r(.63,2.52),r(.7,2.71),r(-.48,.48))
    for i in range(38):
        x=r(-3.66,.17);y=r(8.15,13)
        z=(y-8.45)*1.24+r(-.61,1)
        rock(0,'Schist',x,y,z,r(.74,1.89),r(.71,2.21),z+3,.34,.26)
    rect(0,'Silt',0,0,-3.05,29,38,.5)
    # Solid breakwater behind the lowest outcrops closes the front cutaway.
    state=rng.getstate()
    for side in (-1,1):
        rect(0,'Void',side*16.3,0,12,3.65,49,21)
    rect(0,'Void',0,-20.21,1.24,38,3.72,7.82)
    rng.setstate(state)
cavern()
def recess():
    # Crags of the back wall that break through the dark panels behind the upper
    # arcade show as loose slabs. Slide each whole block back behind the panels.
    moved=0
    for (n,m),g in batch.items():
        if n!=0 or m=='Void':continue
        for a,k,*_ in g.parts:
            pts=[V(p) for p in g.points[a:a+k]]
            lo=[min(p[i] for p in pts) for i in range(3)];hi=[max(p[i] for p in pts) for i in range(3)]
            if (lo[1]+hi[1])*.5<15.4 or lo[1]>15.85:continue
            if hi[0]<-6.9 or lo[0]>5.7 or hi[2]<8.4 or lo[2]>15.6:continue
            for i in range(a,a+k):
                x,y,z=g.points[i];g.points[i]=(x,y+15.88-lo[1],z)
            moved+=1
    log('Recessed crags',moved)
recess()
log("Canyon")


def flow():
    # Water is a continuous sheet below the footpath, with an actual bed.
    batch[7,'Lake'].add([(-16,-21,0),(16,-21,0),(16,21,0),(-16,21,0)],[(0,1,2,3)])
    # Broken curtains in two cascades.
    for phase,(x,y,top,h,w,drift) in enumerate([(-1.9,11.92,9.12,6.16,1.18,2.59),(-1.82,9.11,3.61,3.73,1.67,1.80)]):
        for i in range(40):
            P=[];F=[];uv=[]
            a=(i+.5)/40-.5
            offset=r(0,2*pi)
            x0=x+a*w
            y0=y+.19*cos(i*.63);wide=r(.009,.049)*(.62+.42*cos(19*a))
            tx=r(-.25,.25)+.31*sin(a*15);ty=r(-.38,.35)+.12*cos(a*10)
            for j in range(30):
                t=j/29
                X=x0+tx*t+a*.39*t+.119*sin(offset+t*19)*t
                Y=y0-(drift+ty)*t+.1*t*sin(7*t+offset)
                Z=top-h*t*t+r(-.027,.027)
                width=wide*(1.12+.6*sin(t*31+offset))
                P.extend([(X-width,Y,Z),(X+width,Y-.013,Z)])
                uv.extend([(0,t),(1,t)])
                if j:F.append((2*j-2,2*j,2*j+1,2*j-1))
            batch[7,'Falls'].add(P,F,uv,r(.21,1.02))
        for i in range(730):
            t=r(.06,1.03)
            p=V((x+r(-.66,.66)*w+t*r(-.51,.51),y-drift*t+r(-.38,.22),top-h*t*t))
            a=r(.004,.019)
            rod(7,'Spume',p,p+V((0,-a,-a*r(1,7))),a,.002,3,r(.52,1.27))
        for i in range(315):
            a=r(0,tau);d=r(.31,1.76);v=polar(a,d)+V((x,y-drift))
            chip(7,'Spume',*v,max(top-h,0)+r(0,.26)*(1.8-d),r(.007,.044))
    for X,Y,s in [(-1.82,7.29,1),(-4.41,-.83,.29),(2.8,-5,.32),(-.6,-8.05,2.38)]:
        for i in range(32):
            a=r(0,tau);d=r(1.3,3.26)*s
            band(7,'Ripple',V((X,Y)),.017,d,d+r(.009,.026),a,a+r(.08,.99),.01,9,0)
flow()

def lamp(x,y,z):
    column(8,'Ash',x,y,[(z-.21,.26),(z+.12,.26),(z+.22,.19),(z+.71,.15),(z+.77,.23),(z+.81,.24)],8)
    column(8,'Bronze',x,y,[(z+.82,.21),(z+.94,.29),(z+.97,.295)],16)
    column(8,'Lumen',x,y,[(z+.945,.175),(z+1.04,.157),(z+1.17,.065),(z+1.22,.008)])
    for j in range(6):
        p=V((x,y))+polar(j*tau/6,.178)
        rod(8,'Bronze',xyz(p,z+.95),xyz(p,z+1.14),.035,.014)
for args in lamps:lamp(*args)

def leaf(p,a,l,w,rise,curl,kind,tint,roll=0,segments=5):
    forward=polar(a);side=perp(forward)
    points=[];faces=[];tex=[];shade=[]
    u0,width=[(4,304),(318,302),(637,292),(953,289)][kind]
    for i in range(segments+1):
        f=i/segments
        mid=p+xyz(forward*(l*f)+side*l*.14*sin(3*f)*roll,l*(rise*f-curl*f*f))
        for j in range(3):
            s=j-1
            points.append(mid+xyz(side*s*w*.5,w*(abs(s)*.14*sin(pi*f)+s*.36*roll*f)))
            tex.append(((u0+width*j/2)/1254,.036+.93*f))
            shade.append(tint*(.36+.65*f+.37*sin(pi*f))*(1 if j==1 else .81))
            k=i*3+j
            if i*j:faces.append((k-4,k-1,k,k-3))
    batch[6,'Fern' if kind==1 else 'Forest'].add(points,faces,tex,shade)
def rosette(x,y,z,s,kind):
    p=V((x,y,z-.018))
    for i in range(choose([6,8,10])):
        a=i*2.396+r(-.3,.3)
        l=s*r(.59,1.03)
        leaf(p,a,l,l*r(.29,.55),r(.72,1.38),r(.62,1.38),kind,r(.71,1.36),r(-.81,.81))
def creeper(x,y,z,length):
    p=V((x,y,z));a=r(0,tau)
    for j in range(ceil(length/.147)):
        k=j*.147/length
        q=p+V((sin(a+j*.75)*.061,r(-.036,.025),-.147))
        rod(6,'Tendril',p,q,.021-.014*k,.018-.012*k,4)
        if r(0,1)<.83:
            t=r(.082,.185)*(1-.41*k)
            leaf(p,a+j*2.39,t,t*.79,-.037,r(.73,1.29),2,r(.96,1.88),r(-1,1),2)
        p=q

def plants():
    rng.seed(405)
    # The west shelf has largely fallen into the lake.
    for x,y,z,d in [(-8.7,7.4,6.96,5.55),(-6.51,8.45,6.64,3.36),(-9,5.8,5.4,4.66),
                    (-8.6,-4.6,2.33,4.52),(-9,-7,1.51,3.83),(-9,-9,.37,4.5),
                    (-6.97,-10.5,.56,2.1),(-4.92,9.14,3.53,2.7),(4.1,9.17,4.63,2.51)]:
        rock(0,'Schist',x,y,z,d,d,z+4,.26,.11)
        for j in range(12):
            p=V((x,y))+polar(r(0,tau),d*r(.27,.51))
            h=z+r(-1,.34)
            if abs(y)<6 and nearest(p,paths[4])[0]<1.45:continue
            rock(0,choose(['Schist','Ochre']),*p,h,r(.58,2),r(1,2.35),h+3,r(-.93,.6))
            blooms.append((*p,h,r(.37,1.01)))
    for j in range(35):
        x=r(-11,-6.79);y=r(-9,-5.64)
        p=V((x,y));h=r(.46,2)
        rock(0,'Schist',x,y,h,1.78,1.41,h+3,.16)
        blooms.append((x,y,h,r(.37,1.01)))
    for j in range(23):
        x=r(-9.38,-6.29);y=r(11,13.18)
        rock(0,'Schist',x,y,r(10.8,11.64),1.78,1.41,1.61,.16)
        blooms.append((x,y,11.29,r(.49,1.11)))
    # Shoulder slabs undercut by water. They run below, never on top of the treads.
    rng.seed(470)
    for n,cells in paths.items():
        for index,(a,b,u,v,z,steps,i) in enumerate(cells):
            if n==1 and i>=11 or n==4 and i not in (2,3,4,5):continue
            if steps and index%2:continue
            for side in [-1,1]:
                p=mix(a,b,.5)+side*(u+v)*r(.64,1.04)
                size=r(.75,2.45)
                dist,alt=nearest(p,cells)
                top=min(z-.27,alt-.23)-r(0,.58)
                rock(0,choose(['Schist','Ochre','Schist']),*p,top,size,size*r(.72,1.31),1.42,r(-.68,.68),.18)
                if top>.52:
                    rock(0,'Schist',*p,top-.62,size*.77,size*.87,top+2,r(-.6,.6),.26)
                    blooms.append((*p,top,r(.53,1.16)))
                    if r(0,1)<.31:lashes.append((p.x+side*size*.28,p.y,top,r(.81,2.85)))
        for j in range(29):
            y=r(-13,12.6)
            x=(1 if n==1 else -1)*r(9.9,12.53)
            v,d=nearest(V((x,y)),cells)
            if v<2.33:continue
            top=d+r(1.1,6.51)
            rock(0,choose(['Schist','Ochre','Shale']),x,y,top,r(.73,1.5),r(1,2.1),top+2.86,r(-.53,.59),.32)
            blooms.append((x,y,top,.89))
    for j in range(390):
        p=V((r(-6.9,6.9),r(-16,10)))
        d=min((p-centre).length-3.1,5.92-abs(p.x),p.y+16)
        if d<.14:continue
        h=-.27-.61*d+r(-.22,.12)
        rock(0,'Drowned',*p,h,r(.57,1.76),r(.46,2.28),1.27,r(-.53,.59),.22,6)
    for j in range(97):
        y=r(10.25,12.93);x=r(-9.23,5.16)
        if abs(x+1.92)<1.15:continue
        blooms.append((x,y,r(10.79,11.22),r(.32,.84)))
    for j in range(56):
        x=r(-12.56,12.16);y=r(-17.3,-14.06)
        h=r(.44,2.39)
        rock(0,choose(['Ochre','Schist']),x,y,h,r(.88,2.28),r(1.14,2.19),h+2,r(-.83,.83),.31)
        blooms.append((x,y,h,1.23))
    rng.seed(484)
    for j in range(49):
        p=V((r(-11,-6.1),r(-12.14,-7.5)))
        z=r(.42,1.13)
        rock(0,'Schist',*p,z,r(.6,1.9),r(.8,2.31),z+2.81,r(-.84,.6))
        blooms.append((*p,z,r(.31,1)))
    # A high, riven outcrop buries one end of the gallery.
    for j in range(21):
        x=r(-11.6,-8.39);y=r(8.64,12.27)
        z=r(9.68,15.32)-.54*(x+10.26)
        rock(0,choose(['Schist','Shale','Ochre']),x,y,z,r(1.64,2.85),r(1.66,3.3),z-2.7,.54,.44)
        blooms.append((x,y,z,r(.71,1.42)))
        lashes.append((x,y-.9,z,r(1.31,3.34)))
    # Fractured shelves, inherited joint direction and curtains of flowstone.
    rng.seed(2837)
    for x,y,z,s in [(-7.1,6.93,6.94,1.74),(-6.53,-5.46,2.27,1.18),
            (4.92,8.04,8.77,1.08),(10.61,2.73,6.8,1.42),
            (5.23,-2.49,4.37,1.35),(8.81,-7.86,2.54,1.31),
            (-8.1,-9.72,1.49,1.74),(5.26,13.48,12.8,1.08),(-7.48,11.44,12.04,1.19)]:
        for i in range(24):
            p=V((x,y))+polar(r(0,tau),r(.32,1.72)*s)
            if p.x>0 and nearest(p,paths[1])[0]<1.99:continue
            if p.x<0 and nearest(p,paths[4])[0]<1.32 and -4<p.y<5.4:continue
            w=r(.45,1.57);h=z+r(-1.81,.82)
            if p.x>3 and p.y>7 and p.y<11:h-=r(0,3.4)
            if h<.05:continue
            rock(0,choose(['Schist','Schist','Ochre']),*p,h,w,w*r(.63,1.56),h+2.87,.53,.34,7)
            if i%2:blooms.append((*p,h,r(.38,1.13)))
            if i%4==0:lashes.append((p.x,p.y-.32*w,h-.14,r(.62,2.91)))
    for j in range(140):
        y=r(-16,13);x=choose([1,-1])*r(10.47,13.75)
        if nearest(V((x,y)),paths[1])[0]<2.41:continue
        z=r(6,18.1)
        if abs(x)<11.84 and y<-8:z*=.48
        w=r(.12,.57);l=r(1.43,7.67)
        column(0,choose(['Ochre','Shale','Schist']),x,y,[(z-l,.018),(z-l*.64,w*.42),(z-l*.27,w*.78),(z,w),(z+1.47,w*1.48)],7)
        # Join calcite flutes to the cliffs behind them.
        rock(0,'Schist',x+math.copysign(1,x),y,z+1.53,3.46,2.47,r(2.47,6.78),.12,.46)
    # Natural lip underneath the spray and a veil of broken water on its face.
    for j in range(14):
        x=r(-3.18,-.45);y=r(9.6,9.99)
        rock(0,'Drowned',x,y,r(3.02,3.36),r(.61,1.38),r(.89,1.77),5.8,.31,.28)
    for i in range(9):
        p=V((-1.88,9.16))+V((r(-.82,.78),r(-.28,.16)))
        rock(0,'Drowned',*p,r(3.19,3.47),r(.3,.61),.63,1,.8,.22)
    for j in range(220):
        p=V((r(-2.74,-1.05),r(8.82,9.44)))
        chip(7,'Spume',*p,r(3.39,3.68),r(.014,.047))
    # Extra fins by the water, with secondary fractures.
    for side in [-1,1]:
        for i in range(65):
            y=r(-7,11); x=side*r(4.18,7.34)
            p=V((x,y))
            if nearest(p,paths[1])[0]<1.75 or (p-centre).length<4.1:continue
            z=r(-.44,1.77)
            rock(0,choose(['Schist','Ochre','Shale']),x,y,z,r(.47,1.2),r(.61,1.4),z+2.26,r(-1,1),.4)
            if z>.19:blooms.append((x,y,z,r(.22,.78)))
    rng.seed(2697)
    # Moss follows the rock surface. Derive actual planting heights from its facets.
    P=[];F=[]
    for (n,m),g in batch.items():
        if n>4:continue
        k=len(P);P.extend(g.points);F.extend([tuple(i+k for i in f) for f in g.faces])
    bvh=BVHTree.FromPolygons(P,F)
    def floor(x,y,z):
        p,n,_,_=bvh.ray_cast(V((x,y,z+.87)),V((0,0,-1)),1.9)
        if p is None or n.z<.41 or p.z<.09:return
        if x>0 and nearest(V((x,y)),paths[1])[0]<1.48:return
        return p
    for a,b,u,v,z,steps,i in paths[1][:]:
        if i>=11:continue
        for side in [-1,1]:
            p=(a+b)/2+(u+v)*(.78*side)
            blooms.append((*p,z,r(.32,.72)))
    for j in range(210):
        x=r(-12,12);y=r(-16,14)
        p=V((x,y))
        if abs(x)<5.5 and y>-12:continue
        blooms.append((x,y,r(.2,1.06),r(.29,.97)))
    for x,y,z,s in blooms:
        p=floor(x,y,z)
        if p is None:continue
        if p.x>0:s=min(s,max(.27,(nearest(p.xy,paths[1])[0]-1)*.59))
        for j in range(choose([5,7,11])):
            a,b=p.xy+polar(r(0,tau),r(0,.91)*s)
            q=floor(a,b,p.z)
            if q is None:continue
            size=r(.2,.81)*s
            rock(6,'Crust' if j%3 else 'Moss',a,b,q.z+size*r(.15,.42),size,size*r(.59,1.3),size*.61,r(0,tau),.17,6)
            if r(0,1)<.64:
                tip=q+V((0,0,size*.21))
                for k in range(5):
                    l=r(.099,.31)*s
                    u=polar(r(0,tau),l);v=perp(u)*r(.16,.39)
                    point=tip+xyz(u,l*r(.38,1.67))
                    mid=mix(tip,point,.57)+V((0,0,l*.23))
                    batch[6,'Sprigs'].add([tip,mid+xyz(v,0),point,mid-xyz(v,0)],[(0,3,2),(0,2,1)],shade=[.24,r(.74,1.12),r(1.29,1.76),r(.44,.94)])
        if r(0,1)<.82:rosette(*p,s*r(.64,1.48),choose([0,1,1,2]))
        if r(0,1)<.3:
            for j in range(6):
                q=p+xyz(polar(r(0,tau),s*r(0,.33)),s*r(.23,.54))
                rod(6,'Tendril',p,q,.009,.004,3)
                chip(6,'Petals',*q,r(.019,.041))
    def attached(x,y,z,length):
        # Find the nearest face beneath an overhanging lip and grow from it.
        q,n,idx,d=bvh.find_nearest((x,y,z),.72)
        if q is None or q.z<=0:return
        if q.x>0 and nearest(q.xy,paths[1])[0]<1.41:return
        anchor=V((x,y,z))
        rod(6,'Tendril',q-n*.022,anchor,.026,.018)
        creeper(*anchor,length)
    for x,y,z,l in lashes:
        for i in range(3):attached(x+r(-.24,.24),y+r(-.1,.15),z,l*r(.5,1.42))
    for j in range(64):
        x=r(-12.66,10.82);y=11.0 if x<5 else 15.27
        z=10.99 if x<5 else 16.85
        if abs(x+1.82)<1.32 or 6.04<x<10.39:continue
        if x<-9.48 or x>5.58:continue
        attached(x,y-.5,z,r(.4,2.74))
    for j in range(37):
        x=r(-8,5.51);y=r(12.9,14);z=15.87
        p=floor(x,y,z)
        if p:attached(x,13.17,p.z,r(.6,2.42))
    # Small vines drape below their stone anchors.
    # Rock pools and small blossoms at the waterline.
    for x,y in [(-4.6,-4.3),(3.3,4.12),(-4,2.3),(-4.62,-9.63),(2.8,-12.62)]:
        for j in range(17):
            p=V((x,y))+polar(2.4*j,sqrt(j)*.318)
            a=r(0,tau);d=r(.099,.31);h=r(.018,.048)
            band(6,'Pad',p,h,.009,d,a,a+6.02,.018,14,.003)
            if j in (3,14):
                for k in range(11):
                    u=polar(k*2.4,r(.08,.16));v=perp(u)*.34
                    P=[xyz(p,.055),xyz(p+u*.62+v,.082),xyz(p+u,r(.12,.2)),xyz(p+u*.62-v,.082)]
                    batch[6,'Petals'].add(P,[(0,3,2,1)])
    # Loose stone, interrupted bands of calcite and tiny pockets of scree against the risers.
    rng.seed(7373)
    for a,b,u,v,z,steps,i in paths[1]:
        if i>=11:continue
        for s in [-1,1]:
            if steps and r(0,1)<.45:continue
            t0=r(.15,.85)
            for j in range(choose([5,7,10])):
                t=clamp(t0+r(-.31,.28))
                p=mix(a,b,t)+mix(u,v,t)*s*r(.965,1.34)
                chip(1,choose(['Ash','Schist','Ochre','Tufa']),*p,z+.008,r(.016,.061))
    # Tarnished metal around the altar bowls and a smaller second reveal.
    for s in [-1,1]:
        p=centre+V((s*1.22,-2.94))
        column(3,'Bronze',*p,[(.64,.442),(.7,.446),(.73,.404),(.761,.389)],8)
        column(3,'Bronze',*p,[(1.35,.289),(1.37,.328),(1.41,.318),(1.45,.315)],12)
        for j in range(8):
            q=p+polar(j*tau/8,.303)
            rod(3,'Bronze',xyz(q,1.63),xyz(p+polar(j*tau/8,.257),1.83),.038,.009)
    for j in range(24):
        a=tau*(j+.5)/24
        p=centre+polar(a,2.552)
        column(3,'Bronze',*p,[(.48,.034),(.511,.033)],8)
    # Detached chips on the tide line hide the regular cut of the submerged plates.
    for j in range(300):
        p=V((choose([-1,1])*r(3.72,6.6),r(-14.1,11.46)))
        if (p-centre).length<3.84:continue
        q,n,_,_=bvh.ray_cast(xyz(p,.12),V((0,0,-1)),1.69)
        if q is None:continue
        chip(0,'Drowned',*q,r(.057,.27))
    log('Banks',len(blooms),'sites')

plants()

# Local edits are applied after the seeded planting pass. Retain the identical
# cave, water, and vegetation away from the three changes.
def cutback(n,m,pts):
    x,y,z=pts[0]
    if (x>3 and -4<y<4) or (-10<x<-.2 and -8<y<5):
        a,b,_=zip(*pts)
        x=(min(a)+max(a))*.5;y=(min(b)+max(b))*.5;z=max(p[2] for p in pts)
        if x>3:
            t=(9.10-x)*.68+(1.42-y)*.733
            w=(x-9.10)*.733-(y-1.42)*.68
            if .35<t<3.86 and abs(w)<2.86 and 1.6<z<7.45:return True
            # Leave a clear landing on the lake side of the upper stair.
            return n!=1 and 6.5<x<8.3 and 1.02<y<2.6 and 6.6<z<8
        if n==4 and (m in ('Lime','Tufa') or (m=='Schist' and len(pts)==12)):return False
        t=V((x,y))-toe
        f,w=t.dot(axis),t.dot(perp(axis))
        if n==6 and -1.<f<LAND+.25 and -1.25<w<1.05:return True
        if n!=3 and n!=6 and -.4<f<LAND+.1 and abs(w)<.95 and z>2.2:return True
        if n in (5,6) and LAND<f<5.2 and -1.6<w<1.5 and z>.3:return True
        if n!=3 and LAND+.1<f<4.45 and -1.3<w<1.45 and z>-.35:return True
        if n!=4 and -4.65<y<4.01 and -10<x<-5:
            d,h=nearest(V((x,y)),paths[4])
            if d<1.44 and z>h-.27:return True
    return False
for (n,m),g in list(batch.items()):
    if n in (0,1,4,6):
        batch[n,m]=g.trim(lambda pts:cutback(n,m,pts))

def collapse():
    direction=(V(EAST[6][:2])-V(EAST[5][:2])).normalized()
    normal=perp(direction)
    def at(t,w):return V(EAST[5][:2])+direction*t+normal*w
    # Two broken lips, with tooth-like fractures and exposed strata underneath.
    for end,sign,z in [(0,1,6.66),(4.19,-1,4.68)]:
        for i in range(5):
            a=-1.29+i*.516
            t=end+sign*r(.35,.82)
            profile=[at(end,a),at(t-.07*sign,a),at(t+.05*sign,a+.26),
                     at(t-.17*sign,a+.512),at(end,a+.512)]
            prism(1,choose(['Lime','Tufa']),profile,z-r(.012,.065),.28,.027)
            rock(1,'Schist',*at(end+.17*sign,a+.25),z-.31,.7,.73,r(.8,1.67),.7,.16)
            for j in range(6):
                chip(1,choose(['Schist','Ash','Tufa']),*at(end+.23*sign,a+r(.05,.46)),z-.026,r(.032,.11))
    for j in range(25):
        p=at(r(.64,3.63),r(-1.93,1.68))
        h=r(-.21,1.47)
        rock(1,choose(['Shale','Schist']),*p,h,r(.48,1.4),r(.63,1.57),3.71,.63,.24)
        if j%4==0:rect(1,'Ash',*p,h+.12,.91,.37,.28,.09,r(-1,1))
    for w in (-1.32,1.24):creeper(*at(.13,w),6.66,r(1.5,2.5))
collapse()

def pier(x,y,h):
    # Full-height, fluted and water-stained, with a square, level bearing slab.
    column(2,'Drowned',x,y,[(-3.28,1.08),(.16,.91),(.39,.79),(.5,.82)],12)
    column(2,'Ash',x,y,[(.43,.87),(.58,.87),(.69,.7)],12)
    column(2,'Lime',x,y,[(.64,.68),(.89,.65),(h-.97,.58),(h-.75,.73)],12)
    for j in range(12):
        u=polar(j*tau/12)
        rod(2,'Lintel',xyz(V((x,y))+u*.65,.81),xyz(V((x,y))+u*.58,h-.83),.052,.04)
    for z,d in [(1.01,.69),(2.88,.65),(h-1.03,.64),(h-.76,.75)]:
        column(2,'Lintel',x,y,[(z-.07,d-.05),(z-.03,d),(z+.053,d),(z+.08,d-.05)],12)
    rect(2,'Ash',x,y,h-.49,1.51,1.51,.32,.12)
    rect(2,'Lintel',x,y,h-.3,1.83,1.87,.21,.1)
    rect(2,'Tufa',x,y,h,2.04,2.08,.315,.13,b=.042)
    for i in (-1,1):
        rect(2,'Lintel',x+i*.88,y,h+.006,.06,1.79,.026,.008,b=.003)
        rect(2,'Lintel',x,y+i*.88,h+.006,1.7,.06,.026,.008,b=.003)
        for j in (-1,1):
            column(2,'Bronze',x+i*.79,y+j*.79,[(h-.014,.049),(h+.01,.049)],8)
    for side in [-1,1]:
        creeper(x+side*.74,y-.89,h-.32,r(.54,1.38))
        rosette(x+side*.68,y-.88,.38,.36,2)
    for j in range(7):
        a=r(0,tau)
        band(7,'Ripple',V((x,y)),.014,1.02+j*.068,1.035+j*.068,a,a+r(.6,2.31),.008,11,0)
for pt in piers:pier(*pt)

def stepping_stone():
    u=perp(axis);at=lambda t,w:toe+axis*t+u*w
    # A landing keyed under the last skewed tread, broken off above the water.
    prism(4,'Schist',[at(-.55,-1.12),at(LAND-.12,-1.03),at(LAND-.02,.2),at(LAND-.14,.98),at(-.2,1.2)],2.185,5.4,.06,.95)
    cuts=[-.5,.52,LAND]
    for a,b in zip(cuts,cuts[1:]):
        m=r(-.2,.25)
        for lo,hi in [(-1.02,m),(m,.98)]:
            e=r(-.1,.03) if b==LAND else 0
            prism(4,choose(['Tufa','Lime']),[at(a+.008,lo+.006),at(b-.008+e,lo+.006),at(b-.008+e*.3,hi-.006),at(a+.008,hi-.006)],2.262,.23,.024)
    for w in (-1.28,1.2):
        rock(4,'Schist',*at(.95,w),2.12,.9,.95,5.2,.4,.12)
        rosette(*at(1.0,w*1.06),2.1,.5,2)
    # The stone: one hewn, worn step on a rough stump that stands free in the lake.
    # Long side runs out into the lake; the end by the dais stays where it was.
    c=at(STONE,.45);q=atan2(axis.y,axis.x)
    for w in (-.42,.42):
        e=c+u*w
        rock(4,'Drowned',*e,.34,1.58,1.5,3.9,q,.05,9)
        rock(4,'Schist',*e,stone_z-.2,1.3,1.32,3.4,q+.1,.04,9)
    rect(4,'Ash',*c,stone_z-.17,1.2,2.02,.2,.13,q+.02,.03)
    prism(4,'Lime',[c+axis*x+u*y for x,y in [(-.64,-.86),(-.47,-1.05),(.5,-1.04),(.63,-.9),(.62,.88),(.47,1.06),(-.5,1.04),(-.63,.9)]],stone_z,.19,.034,1.17)
    for j in range(10):
        a=r(0,tau);p=c+axis*cos(a)*r(.76,.9)+u*sin(a)*r(1.1,1.26)
        rock(4,'Drowned',*p,r(-.3,.13),r(.26,.5),r(.26,.5),1.2,a)
    for x,y,z,l in [(-.72,-.6,.62,.34),(.3,-1.08,.5,.34),(.7,.75,.45,.36)]:
        rosette(*(c+axis*x+u*y),z,l,2)
    for w in (-.8,.83):chip(4,'Ash',*(c+u*w-axis*.42),stone_z,r(.03,.06))
    creeper(*(c-u*1.0-axis*.2),stone_z-.1,.75)
    for s in (-1,1):
        for j in range(6):
            a=atan2(u.y,u.x)+(0 if s>0 else pi)+r(-1.3,.2)
            band(7,'Ripple',c+u*s*.4,.014,.98+j*.075,.995+j*.075,a,a+r(.6,1.6),.008,11,0)
stepping_stone()
def gallery():
    # Behind the upper arcade: living rock in place of the flat black panels, dark
    # under the cornice, with a planted shelf along its foot.
    rng.seed(5151)
    batch[2,'Void']=batch[2,'Void'].trim(lambda pts:all(15.4<p[1]<15.85 for p in pts))
    first={k:len(batch[k].parts) for k in [(0,'Schist'),(0,'Shale'),(6,'Fern'),(6,'Forest'),(6,'Tendril'),(6,'Moss'),(6,'Crust')]}
    def fresh(k):
        g=batch[k]
        for a,n,b,h in g.parts[first[k]:]:
            for i in range(a,a+n):yield g,i
    for row,(y,low,high,gap) in enumerate([(16.58,15.05,16.35,.83),(17.25,15.9,17.9,1.13)]):
        x=-8.5
        while x<5.75:
            top=r(low,high)
            rock(0,choose(['Shale','Schist','Shale']),x,y+r(-.13,.16),top,r(1.5,2.1),r(1.7,2.1),top-9.7,r(-.2,.2),r(.18,.42),choose([6,7,8]))
            x+=gap*r(.8,1.15)
    for i in range(17):
        # Broken ribs give the face some relief at eye level.
        x=r(-7.4,5.3);top=r(11.7,14.3)
        rock(0,choose(['Shale','Schist']),x,15.86+r(-.1,.1),top,r(.6,1.15),r(.62,.85),top-10.2,r(-.4,.4),.3,7)
    for k in [(0,'Schist'),(0,'Shale')]:
        for g,i in fresh(k):
            z=g.points[i][2];g.shades[i]*=mix(.56,.5,clamp((z-14.7)/1.7))
    P=[];F=[]
    for k in [(0,'Schist'),(0,'Shale')]:
        g=batch[k];o=len(P);a=g.parts[first[k]][0];P.extend(g.points[a:])
        for _,_,b,h in g.parts[first[k]:]:F.extend([tuple(i-a+o for i in f) for f in g.faces[b:b+h]])
    face=BVHTree.FromPolygons(P,F)
    def wall(x,z):
        p=face.ray_cast(V((x,14.6,z)),V((0,1,0)),2.6)[0]
        return p.y if p else None
    # Shelf between the paving and the rock.
    for i in range(12):rect(2,'Shale',-7.4+i*1.16,15.3,10.98+r(-.03,.03),1.2,1.34,1.1,.09,0,.05)
    for i in range(58):
        x=r(-7.6,5.35);y=r(14.95,15.55)
        s=r(.2,.5)
        rock(6,'Crust' if i%3 else 'Moss',x,y,11+s*r(.25,.5),s,s*r(.7,1.2),s*.7,r(0,tau),.17,6)
    for x in [-6.9,-5.5,-4.7,-3.1,-2.3,-.7,.2,1.8,2.7,4.2,5.0]:
        x+=r(-.22,.22)
        rosette(x,r(15.12,15.4),11.05,r(.6,1.05),choose([0,1,1,2]))
        if r(0,1)<.6:rosette(x+r(-.5,.5),r(15,15.3),11.04,r(.35,.55),choose([0,1,2]))
    # Ferns rooted in ledges of the face.
    for i in range(15):
        x=r(-7,5.1);z=r(11.9,14.1);y=wall(x,z)
        if y is None:continue
        rock(6,'Moss',x,y+.03,z+.05,r(.22,.4),.26,.22,0,.1,6)
        for j in range(5):
            l=r(.3,.52);leaf(V((x,y-.04,z)),-pi/2+r(-1.15,1.15),l,l*r(.3,.5),r(.4,.9),r(.9,1.5),choose([1,1,0,2]),r(.8,1.2),r(-.5,.5))
    # Vines cling to the rock instead of hanging free of it.
    for i in range(20):
        x=r(-6.9,5.2);z=r(14.0,14.9);p=None;a=r(0,tau)
        for j in range(int(r(9,24))):
            y=wall(x,z)
            if y is None or z<11.2:break
            q=V((x,y-.035,z))
            if p is not None and abs(q.y-p.y)<.35:
                rod(6,'Tendril',p,q,.015,.013,4)
                if r(0,1)<.8:
                    t=r(.09,.17);leaf(q,-pi/2+r(-1.3,1.3),t,t*.8,-.03,r(.7,1.2),2,r(.9,1.6),r(-.8,.8),2)
            p=q;x+=.05*sin(a+j*.7);z-=.13
    for k in [(6,'Fern'),(6,'Forest'),(6,'Tendril'),(6,'Moss'),(6,'Crust')]:
        for g,i in fresh(k):g.shades[i]*=.72
    log('Gallery wall')
gallery()
def carve(shapes,extra=()):
    # Boolean cut through every block of bedrock that stands in the way.
    def solid(name,pts,faces):
        me=bpy.data.meshes.new(name);me.from_pydata([V(p) for p in pts],[],faces);me.validate()
        b=bmesh.new();b.from_mesh(me);bmesh.ops.recalc_face_normals(b,faces=b.faces);b.to_mesh(me);b.free()
        o=bpy.data.objects.new(name,me);sc.collection.objects.link(o)
        return o
    cutters=[solid(*q) for q in shapes]
    limits=[]
    for c in cutters:
        q=[v.co for v in c.data.vertices];limits.append([(min(v[i] for v in q),max(v[i] for v in q)) for i in range(3)])
    count=0
    for (n,m),g in list(batch.items()):
        if (n!=0 and (n,m) not in extra) or m in ('Void','Silt'):continue
        keep=Batch()
        for a,num,b,h in g.parts:
            pts=g.points[a:a+num];faces=[tuple(i-a for i in f) for f in g.faces[b:b+h]];tone=g.shades[a:a+num]
            for c,lim in zip(cutters,limits):
                if not pts or any(max(p[i] for p in pts)<lim[i][0] or min(p[i] for p in pts)>lim[i][1] for i in range(3)):continue
                o=solid('Block',pts,faces)
                mod=o.modifiers.new('Carve','BOOLEAN');mod.object=c;mod.operation='DIFFERENCE';mod.solver='EXACT'
                ev=o.evaluated_get(bpy.context.evaluated_depsgraph_get());me=ev.to_mesh()
                new=[tuple(v.co) for v in me.vertices];nf=[tuple(p.vertices) for p in me.polygons]
                if len(new)!=len(pts):
                    old=[V(p) for p in pts]
                    tone=[tone[min(range(len(old)),key=lambda i:(old[i]-V(p)).length_squared)] for p in new];count+=1
                    pts=new;faces=nf
                ev.to_mesh_clear();me=o.data;bpy.data.objects.remove(o);bpy.data.meshes.remove(me)
            if pts:keep.add(pts,faces,None,tone)
        batch[n,m]=keep
    for c in cutters:
        me=c.data;bpy.data.objects.remove(c);bpy.data.meshes.remove(me)
    return count

def passage():
    # The east portal is a real opening: the crags behind it are cut away and a
    # rough cave runs on from the masonry, bending east until its end is out of sight.
    rng.seed(9137)
    batch[2,'Void']=batch[2,'Void'].trim(lambda pts:all(18.4<p[1]<19 and 6<p[0]<10.5 for p in pts))
    line=[V(p) for p in [(8.25,18.3),(8.24,19.3),(8.22,20.3),(8.27,21.2),(8.42,22.1),(8.7,23),(9.1,23.85),(9.62,24.65),(10.25,25.35),(10.97,25.95),(11.75,26.45),(12.55,26.85)]]
    base=11.2
    section=[(-1.02,0),(-1.17,.2),(-1.13,.47),(-.93,.74),(-.52,.94),(0,1),(.5,.95),(.95,.75),(1.15,.48),(1.16,.19),(1.03,0),(.38,0),(-.36,0)]
    rings=[];grow=[]
    for i,p in enumerate(line):
        t=i/(len(line)-1)
        d=(line[min(i+1,len(line)-1)]-line[max(i-1,0)]).normalized();side=V((d.y,-d.x))
        w=mix(1.62,1.32,t)*(1 if i<2 else r(.93,1.16));h=mix(4.35,2.85,min(1,t*1.9))*(1 if i<2 else r(.94,1.07))
        row=[];wide=[]
        for j,(a,b) in enumerate(section):
            low=b==0
            u=a*w+(0 if low else r(-.17,.17));z=base+(r(-.025,.02) if low else b*h+r(-.13,.13))
            slip=0 if low or i==0 else r(-.2,.2)
            q=p+side*u+d*slip
            row.append(xyz(q,z))
            wide.append(xyz(p+side*(u*1.07)+d*slip,z-.16 if low else base+(z-base)*1.045))
        rings.append(row);grow.append(wide)
    k=len(section)
    # Open tube, facing inward, with a flange tucked into the masonry at its mouth.
    flange=[xyz(line[0]+(v.xy-line[0])*1.75,max(v.z-1,base+(v.z-base)*1.32) if v.z>base+.1 else base-1) for v in rings[0]]
    P=[v for row in [flange]+rings for v in row];F=[];shade=[]
    for i,row in enumerate([flange]+rings):
        t=max(0,i-1)/(len(rings)-1)
        shade.extend([r(.82,1.2)*mix(1.12,.72,t) for v in row])
        if i:
            for j in range(k):
                q=((i-1)*k+j,(i-1)*k+(j+1)%k,i*k+(j+1)%k,i*k+j)
                F.extend([(q[0],q[2],q[1]),(q[0],q[3],q[2])] if (i+j)%2 else [(q[0],q[3],q[1]),(q[1],q[3],q[2])])
    F.append(tuple(range(len(P)-k,len(P))))
    first={key:len(batch[key].parts) for key in [(0,'Schist'),(0,'Shale'),(0,'Ochre')]}

    tube=[v for row in grow for v in row]
    TF=[((i-1)*k+j,(i-1)*k+(j+1)%k,i*k+(j+1)%k) for i in range(1,len(grow)) for j in range(k)]
    TF+=[((i-1)*k+j,i*k+(j+1)%k,i*k+j) for i in range(1,len(grow)) for j in range(k)]
    TF+=[tuple(range(k)),tuple(range(len(tube)-k,len(tube)))]
    box=[(x,y,z) for z in (11.0,15.75) for x,y in [(6.74,15.6),(9.76,15.6),(9.76,18.9),(6.74,18.9)]]
    BF=[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    count=carve([('Cut • cave',tube,TF),('Cut • masonry',box,BF)])
    # Trodden earth underfoot, split rock for the walls and vault.
    ground=[f for f in F[:-1] if all(i%k in (0,k-3,k-2,k-1) for i in f)];under=set(ground)
    batch[0,'Schist'].add(P,[f for f in F if f not in under],None,shade)
    batch[0,'Ochre'].add(P,ground,None,[1.25*v for v in shade])

    # Ribs, broken ledges and rubble, so that the bore reads as split rock.
    def at(t,w):
        f=t*(len(line)-1);i=min(int(f),len(line)-2)
        d=(line[i+1]-line[i]).normalized();return mix(line[i],line[i+1],f-i)+V((d.y,-d.x))*w
    for i in range(26):
        t=r(.2,.95);s=choose([-1,1]);p=at(t,s*r(1.5,1.72));h=choose([r(.25,.9),r(1.2,2.7)])
        rock(0,choose(['Schist','Shale','Ochre']),*p,base+h,r(.45,.8),r(.5,1.1),h+.6,r(-.7,.7),.25,7)
    for i in range(34):
        t=r(.17,.95);p=at(t,choose([-1,1])*r(1.0,1.42));w=r(.12,.34)
        rock(0,choose(['Schist','Ochre']),*p,base+w*r(.35,.7),w,w*r(.7,1.3),w+.1,r(0,tau),.12,6)
    for i in range(15):
        t=r(.24,.9);p=at(t,r(-.95,.95));l=r(.25,.85);w=r(.07,.17);top=base+mix(4.35,2.85,min(1,t*1.9))*.99
        column(0,choose(['Ochre','Schist']),*p,[(top-l,.012),(top-l*.6,w*.4),(top-l*.2,w*.85),(top+.35,w*1.5)],7)
    # The paving frays out into the cave floor.
    for i in range(6):
        y=19.12+i*.62
        for x in (-1.0,-.02,.98):
            if i>1 and r(0,1)<(i-1)*.21:continue
            t=(y-18.3)/(21.2-18.3)*3/(len(line)-1)
            p=at(t,x+r(-.05,.05));rect(2,choose(['Tufa','Lime']),*p,11.245-r(0,.02),.93*r(.86,1),.57*r(.9,1),.2,.09,r(-.05,.05)*(i+1),.02)
    # Moss and ferns follow the damp air a short way in.
    for i in range(16):
        t=r(.1,.46);s=choose([-1,1]);p=at(t,s*r(1.02,1.36));w=r(.18,.38)
        rock(6,'Crust' if i%3 else 'Moss',*p,base+.04+w*.35,w,w*r(.7,1.2),w*.6,r(0,tau),.14,6)
        if i%3==0:rosette(*p,base+.12,r(.32,.6),choose([0,1,2]))
    # Rock over the back of the bore; seen only when the view is swung overhead.
    for i in range(14):
        p=at(r(.45,1),r(-2.2,2.2))+V((r(-.3,.5),r(.2,1.6)));rock(0,choose(['Shale','Schist']),*p,r(15.6,18.6),r(2.4,3.6),r(2.3,3.4),r(1.3,2.2),r(-.5,.5),.3)
    for i in range(9):
        p=line[-1]+polar(mix(-1.2,2.1,i/8),2.9);rock(0,'Shale',*p,r(15.5,18),2.7,2.7,7,r(-.5,.5),.3)
    # Broken natural flags and grit, so that the ground never reads as standing water.
    start={m:len(batch[0,m].parts) for m in ('Tufa','Ochre','Ash')}
    for i in range(17):
        for j in range(4):
            t=mix(.2,.99,(i+r(-.2,.2))/16);w=r(.62,.88)
            p=at(t,-1.05+j*.7+r(-.09,.09)+(.17 if i%2 else -.17))
            rock(0,choose(['Tufa','Ochre','Ash','Tufa']),*p,base+r(.025,.085),w,w*r(.8,1.05),.3,r(0,tau),.05,choose([5,6,7]))
    for i in range(90):
        p=at(r(.16,.98),r(-1.2,1.2));chip(0,choose(['Tufa','Ochre']),*p,base+.075,r(.02,.07))
    for m,n in start.items():
        g=batch[0,m]
        for a,num,_,_ in g.parts[n:]:
            for i in range(a,a+num):g.shades[i]*=.62
    log('Passage cut through',count,'blocks')
passage()
def niche():
    # Behind the fall: broken rock closes in on the dark backing from every side,
    # leaving only an uneven hollow, mostly veiled by the water.
    rng.seed(6607)
    kinds=['Schist','Shale','Schist','Ochre']
    first={m:len(batch[0,m].parts) for m in set(kinds)}
    for side in (-1,1):
        for u,y,top,w in [(2.3,13.75,9.3,1.0),(2.25,14.5,9.9,1.3),(1.95,15.15,8.8,1.25),(1.72,14.25,7.35,.85),
                          (1.45,15.3,7.7,.95),(1.5,13.7,5.75,.8),(1.12,14.8,6.25,.8),(.98,15.45,6.8,.75)]:
            rock(0,choose(kinds),-1.9+side*(u+r(-.13,.13)),y+r(-.12,.12),top+r(-.42,.42),w*r(.9,1.2),w*r(.85,1.25),top-1.4,r(-.6,.6),r(.18,.4),choose([5,6,7]))
    # Tumbled blocks on the sill.
    for i in range(17):
        x=-1.9+r(-1.9,1.9);y=r(13.5,15.5);w=r(.5,1.05)
        top=3.95+(y-13.5)*.55+abs(x+1.9)*.3+r(-.25,.4)
        rock(0,choose(kinds),x,y,top,w,w*r(.75,1.3),top-1.6,r(0,tau),r(.15,.4),choose([5,6,7]))
    # Fangs of rock under the straight edge of the lintel, and a ragged vault above it.
    for i in range(15):
        x=-4.0+i*.3+r(-.1,.1);w=r(.24,.46);y=r(12.45,13.75)
        low=7.05-.75*(abs(x+1.9)/2)**2-r(-.25,.5)
        column(0,choose(['Schist','Shale']),x,y,[(low,w*.22),(mix(low,7.7,.4),w*.7),(7.75,w),(8.3,w*1.1)],choose([5,6,7]))
    for i in range(11):
        x=-4.1+i*.44+r(-.12,.12)
        rock(0,choose(kinds),x,r(14.5,15.4),10.3,r(.7,1.2),r(.7,1.1),r(2.6,3.75)+.35*abs(x+1.9),r(-.5,.5),.35,6)
    for i in range(9):
        x=-4.0+i*.53+r(-.1,.1)
        rock(0,choose(kinds),x,13.05+r(-.1,.4),10.2,r(.6,.9),r(.7,1.),r(1.0,1.7),r(-.4,.4),.3,6)
    # Knock the straight front arris off the lintel.
    for i in range(12):
        x=-3.62+i*.313+r(-.09,.09)
        if abs(x+1.9)<.35:continue
        w=r(.34,.62);rock(0,choose(['Schist','Shale']),x,12.03+r(-.05,.08),r(7.85,8.3),w,r(.42,.6),r(.55,1.0),r(-.5,.5),.3,choose([5,6,7]))
    for m,n in first.items():
        g=batch[0,m]
        for a,num,_,_ in g.parts[n:]:
            for i in range(a,a+num):g.shades[i]*=mix(.95,.5,clamp((g.points[i][1]-13.2)/2.2))
    P=[];F=[]
    for m in ('Schist','Shale','Ochre'):
        g=batch[0,m];o=len(P);P.extend(g.points);F.extend([tuple(i+o for i in f) for f in g.faces])
    ground=BVHTree.FromPolygons(P,F)
    for x,y,z in [(-3.55,13.35,6),(-.35,13.4,6),(-3.2,14.1,6.2),(-.75,14.2,6.2)]:
        for i in range(5):
            a=x+r(-.35,.35);b=y+r(-.25,.25);q,n,_,_=ground.ray_cast(V((a,b,z)),V((0,0,-1)),3)
            if q is None or n.z<.6:continue
            w=r(.2,.4);rock(6,'Crust' if i%2 else 'Moss',a,b,q.z+w*.3,w,w*r(.7,1.2),w*.6,r(0,tau),.15,6)
    log('Niche dressed')
niche()
def grotto():
    # A flooded cleft at the head of the lake. The lake runs straight in; the bore
    # turns east behind the pillar so that its end is never in sight.
    rng.seed(8812)
    line=[V(p) for p in [(1.25,9.55),(1.25,10.2),(1.24,10.85),(1.24,11.6),(1.3,12.35),(1.46,13.1),(1.76,13.8),(2.2,14.45),(2.78,15.02),(3.48,15.5),(4.25,15.85)]]
    section=[(-.8,-1.7),(-.98,-.85),(-1.04,0),(-.98,.85),(-.78,1.55),(-.46,2.08),(-.1,2.34),(.3,2.02),(.68,1.45),(.93,.78),(1.05,0),(1.0,-.85),(.82,-1.7),(.28,-1.78),(-.28,-1.76)]
    k=len(section);rings=[];grow=[]
    for i,p in enumerate(line):
        t=i/(len(line)-1)
        d=(line[min(i+1,len(line)-1)]-line[max(i-1,0)]).normalized();side=V((d.y,-d.x))
        w=.84*r(.93,1.12)*mix(1,1.22,sin(pi*t));h=mix(1,.74,max(0,t-.35)/.65)*r(.95,1.05)
        row=[];wide=[]
        for a,b in section:
            u=a*w+r(-.09,.09);z=b*(h if b>0 else 1)+r(-.08,.08);q=p+side*u+d*(r(-.13,.13) if i else 0)
            row.append(xyz(q,z));wide.append(xyz(p+(q-p)*1.05,z*1.03))
        rings.append(row);grow.append(wide)
    tube=[v for row in grow for v in row]
    TF=[f for i in range(1,len(grow)) for j in range(k) for f in [((i-1)*k+j,(i-1)*k+(j+1)%k,i*k+(j+1)%k),((i-1)*k+j,i*k+(j+1)%k,i*k+j)]]
    TF+=[tuple(range(k)),tuple(range(len(tube)-k,len(tube)))]
    count=carve([('Cut • grotto',tube,TF)],((2,'Shale'),(2,'Schist')))
    # Lining starts just inside the cut face, with its lip buried in the rock.
    skin=rings[2:];c=line[2]
    lip=[(c.x+(v[0]-c.x)*1.35,v[1]+.12,v[2]*1.2) for v in skin[0]]
    P=[v for row in [lip]+skin for v in row];F=[];shade=[]
    for i,row in enumerate([lip]+skin):
        shade.extend([r(.8,1.15)*mix(1,.62,i/len(skin)) for v in row])
        if i:
            for j in range(k):
                q=((i-1)*k+j,(i-1)*k+(j+1)%k,i*k+(j+1)%k,i*k+j)
                F.extend([(q[0],q[2],q[1]),(q[0],q[3],q[2])] if (i+j)%2 else [(q[0],q[3],q[1]),(q[1],q[3],q[2])])
    F.append(tuple(range(len(P)-k,len(P))))
    batch[0,'Schist'].add(P,F,None,shade)
    def at(t,w):
        f=t*(len(line)-1);i=min(int(f),len(line)-2)
        d=(line[i+1]-line[i]).normalized();return mix(line[i],line[i+1],f-i)+V((d.y,-d.x))*w
    # Split ribs down both walls and boulders awash at their feet.
    for i in range(16):
        t=r(.24,.95);s=choose([-1,1]);p=at(t,s*r(.86,1.02));h=choose([r(.1,.5),r(.8,1.7)])
        rock(0,choose(['Schist','Shale']),*p,h,r(.3,.52),r(.4,.75),h+1.7,r(-.6,.6),.3,choose([5,6,7]))
    for x,y,h,w in [(.36,10.02,.3,.5),(.62,10.32,.12,.36),(2.0,9.72,.42,.55),(1.86,10.2,.16,.4),(2.12,9.3,.12,.42)]:
        rock(0,choose(['Schist','Drowned']),x,y,h,w,w*r(.8,1.2),h+2.1,r(0,tau),.25,6)
    for i in range(9):
        t=r(.2,.8);p=at(t,r(-.45,.4));l=r(.2,.55);w=r(.05,.11);top=2.2*mix(1,.74,max(0,t-.35)/.65)
        column(0,choose(['Ochre','Schist']),*p,[(top-l,.01),(top-l*.6,w*.4),(top-l*.2,w*.85),(top+.3,w*1.5)],6)
    # Moss and short trailing vines take hold on the brow of the opening.
    P=[];F=[]
    for m in ('Schist','Shale','Ochre'):
        g=batch[0,m];o=len(P);P.extend(g.points);F.extend([tuple(i+o for i in f) for f in g.faces])
    face=BVHTree.FromPolygons(P,F)
    for x,z,n0 in [(.42,2.35,5),(.98,2.72,3),(1.72,2.3,4),(2.12,1.35,3)]:
        for i in range(n0):
            q,n,_,_=face.ray_cast(V((x+r(-.22,.22),8.9,z+r(-.12,.3))),V((0,1,0)),2.1)
            if q is None or q.y>10.75:continue
            w=r(.16,.34);rock(6,'Crust' if i%3 else 'Moss',q.x,q.y+w*.2,q.z+w*.15,w*1.2,w*.7,w*.7,r(-.3,.3),.15,6)
            if i==0 or r(0,1)<.3:creeper(q.x,q.y-.03,q.z,r(.45,1.25))
    log('Grotto cut through',count,'blocks')
grotto()
def threshold():
    # Open the east end of the gallery to the entrance landing. The crags that stood
    # in the way are cut off under the floor and still carry it from below.
    rng.seed(3141)
    def mid(pts):
        X,Y,Z=zip(*pts);return (min(X)+max(X))/2,(min(Y)+max(Y))/2,(min(Z)+max(Z))/2,max(Z)
    for (n,m),g in batch.items():
        if n not in (0,1):continue
        for a,num,_,_ in g.parts:
            x,y,z,top=mid(g.points[a:a+num])
            if num<30 or not (3.3<x<6.75 and 11<y<(14.5 if n==0 else 15.2) and top>10.75):continue
            level=10.74 if x<5.7 and n==0 else 10.9
            for i in range(a,a+num):
                p=g.points[i]
                if p[2]>level:g.points[i]=(p[0],p[1],level-(p[2]-level)*.004)
    # Kerb stones between the landing and the gallery.
    batch[1,'Ash']=batch[1,'Ash'].trim(lambda pts:len(pts)==12 and mid(pts)[0]<7 and mid(pts)[1]>13.2)
    def overgrown(m):
        def f(pts):
            x,y,z,_=mid(pts)
            if m=='Petals' and 4.9<x<6.2 and 10<y<10.95 and 9.8<z<11.5:return True
            if m in ('Fern','Forest','Sprigs') and len(pts)>=4:x,y,z=pts[1] if m!='Sprigs' else pts[0]
            if not (3.0<x<6.8 and 10.7<y<14.75):return False
            if m in ('Tendril','Forest') and abs(y-13.17)<.27 and z>13.75:return False
            if x>5.8 and 11.9<y and 10.7<z<14:return True
            return (y>11.3 and 10.95<z<14.3) or 12.1<z<14.3
        return f
    for (n,m),g in list(batch.items()):
        if n in (5,6) or n==0 and m=='Tufa':batch[n,m]=g.trim(overgrown(m))
    # The gallery is carried level to the first tread, so one step down from the
    # landing turns straight onto it; a half step serves the landing's own edge.
    prism(1,'Schist',[(5.6,11.9),(6.2,11.94),(6.45,12.36),(6.85,13.17),(7.03,13.54),(6.72,14.6),(5.6,14.6)],10.96,2.6,.05)
    for m,top,q in [('Tufa',11.03,[(5.87,11.86),(6.2,11.9),(6.28,12.01),(6.26,13.16),(5.87,13.2)]),
                    ('Lime',11.028,[(5.87,13.215),(6.25,13.175),(6.28,14.55),(5.87,14.55)]),
                    ('Lime',11.045,[(6.295,12.03),(6.5,12.35),(6.73,12.78),(6.9,13.15),(6.275,13.33)]),
                    ('Tufa',11.05,[(6.275,13.345),(6.905,13.165),(7.09,13.54),(6.69,13.96),(6.28,13.96)]),
                    ('Lime',11.145,[(6.285,13.975),(6.68,13.975),(6.68,14.52),(6.295,14.54)])]:
        prism(1,m,q,top,.2,.022)
    for i in range(26):
        p=V((r(5.5,6.7),choose([r(12.1,12.5),r(13.6,14.5)])));z=11.035 if p.x<6.27 or p.y<13.95 else 11.15
        if p.x>6.05 and p.y<12.6:continue
        chip(1,choose(['Ash','Schist','Tufa']),*p,z,r(.015,.045))
    # Low growth in the corners only; the way through stays clear.
    for x,y,w in [(4.9,14.42,.3),(5.0,13.95,.2),(6.1,14.5,.28),(3.35,14.4,.26),(5.05,10.9,.3),(4.75,10.8,.34),(5.2,11.1,.2),(3.3,10.9,.3)]:
        rock(6,'Crust' if x>5 else 'Moss',x,y,11.02+w*.4,w*1.3,w,w*.7,r(0,tau),.15,6)
    for x,y,z,w,k in [(5.05,10.9,11.05,.5,1),(4.6,10.85,11.05,.55,0),(6.2,14.62,11.12,.5,1),(3.7,14.72,11.03,.5,1)]:rosette(x,y,z,w,k)
    # Drop fronds and blossoms that lost their footing with the crags.
    def surface(use):
        P=[];F=[]
        for key,g in batch.items():
            if use(*key):o=len(P);P.extend(g.points);F.extend([tuple(i+o for i in f) for f in g.faces])
        return BVHTree.FromPolygons(P,F)
    def loose(tree,reach):
        def f(pts):
            x,y,z,_=mid(pts)
            if not (3<x<7 and 10.1<y<14.8 and 10<z<14.4):return False
            return tree.find_nearest(V(pts[1]),reach)[0] is None
        return f
    ground=surface(lambda n,m:n<5 or n==6 and m in ('Moss','Crust'))
    for m in ('Fern','Sprigs'):batch[6,m]=batch[6,m].trim(loose(ground,.2))
    growth=surface(lambda n,m:n==6 and m in ('Tendril','Fern','Forest','Moss','Crust'))
    batch[6,'Petals']=batch[6,'Petals'].trim(loose(growth,.05))
    log('Gallery joined to the entrance')
threshold()
def vines():
    # Loosen the planting on the arcade roof and let long vines come down the cliff
    # behind it; more of them hang from the entrance arch.
    rng.seed(6161)
    bare=[(-4.55,-1.35),(2.15,5.75)]
    shift={};
    def column_of(x):return floor_(x/.62)
    def floor_(v):return int(math.floor(v))
    for k in range(-14,12):shift[k]=(r(.0,1.45)**1.1,r(0,1)<.27)
    for m in ('Fern','Forest','Moss','Crust','Sprigs','Petals','Tendril'):
        g=batch[6,m];keep=Batch()
        for a,n,b,h in g.parts:
            pts=g.points[a:a+n];x,y,z=pts[0] if m=='Sprigs' else pts[1]
            # Vines (thin stems and nine-point leaves) already draped over the edge stay put.
            hanging=m=='Tendril' and abs(y-13.17)<.35 or m=='Forest' and n==9
            if 15.2<z<16.75 and 12.6<y<14.9 and -7.4<x<5.9 and not hanging:
                if any(u<x<v for u,v in bare):continue
                dy,drop=shift[column_of(x)]
                if drop:continue
                pts=[(p[0],p[1]+dy,p[2]) for p in pts]
            keep.add(pts,[tuple(i-a for i in f) for f in g.faces[b:b+h]],g.uv[a:a+n] if g.uv else None,g.shades[a:a+n])
        batch[6,m]=keep
    P=[];F=[]
    for (n,m),g in batch.items():
        if n in (0,2) and m!='Void':o=len(P);P.extend(g.points);F.extend([tuple(i+o for i in f) for f in g.faces])
    rock_=BVHTree.FromPolygons(P,F)
    def stem(p,q,w,f):rod(6,'Tendril',p,q,w*(1.15-.75*f),w*(1.1-.8*f),5)
    def frond(q,a,size,f):
        t=size*r(.7,1.25)*(1-.45*f)
        leaf(q,a,t,t*r(.72,.92),-t*r(.05,.35),r(.7,1.25),2,r(1.05,1.9),r(-.9,.9),2)
    def hang(p,length,size=.17,w=.021,sway=.052):
        # A free strand: slow double curve, thinner and smaller towards the tip.
        p=V(p);a=r(0,tau);b=r(.55,.95);n=max(3,ceil(length/.12))
        for j in range(n):
            f=j/n;q=p+V((sway*sin(a+j*b*.45)*(1-.3*f),.022*cos(a*2+j*b*.4),-length/n))
            stem(p,q,w,f)
            if j and r(0,1)<.86:frond(q,a+j*2.4,size,f)
            if r(0,1)<.16:frond(q,r(0,tau),size*.8,f)
            p=q
    # Follow the stone as it is seen from the front: down faces, over ledges.
    look=V((0,cos(.52),-sin(.52)));up=V((0,sin(.52),cos(.52)));edge=V((0,15.25,15.55))
    def climb(x,top,run,size):
        p=None;a=r(0,tau);n=int(run/.115);last=None
        for j in range(n):
            f=j/n;x+=.034*sin(a+j*.33)+r(-.014,.014)
            o=V((x,0,0))+edge+up*(top-j*.115)-look*3.3
            q,normal,_,_=rock_.ray_cast(o,look,16)
            if q is None:p=None;continue
            q=q+normal*.03
            if p is not None:
                gap=(q-p).length
                if gap<.75:
                    stem(p,q,.026,f)
                    for i in range(1+int(gap/.17)):
                        if r(0,1)<.8:frond(mix(p,q,r(0,1)),atan2_(normal)+r(-1.25,1.25),size,f*.7)
            p=q;last=q
        return last
    def atan2_(n):return -pi/2 if abs(n.x)+abs(n.y)<.2 else math.atan2(n.y,n.x)
    # x along the wall, height above the roof where it starts, reach, strands.
    for x,top,run,count in [(-7.15,.4,3.0,4),(-5.25,3.0,3.5,4),(-3.85,4.2,5.0,5),(-.9,1.75,2.2,3),(.65,1.8,2.5,3),(2.35,1.95,2.7,4),(4.85,2.0,2.9,4)]:
        for i in range(count):
            u=x+(i-(count-1)/2)*r(.17,.33)
            climb(u,top*r(.72,1.06),run*r(.62,1.08),r(.17,.25))
    # Some reach across the roof and spill over its front edge.
    for x,l in [(-4.2,1.25),(-3.75,.7),(-2.55,.95),(2.75,.85),(3.55,1.35),(3.9,.6),(5.05,1.05)]:
        climb(x,.05,1.2,.19)
        q=rock_.ray_cast(V((x,12.6,15.42)),V((0,1,0)),1.4)[0]
        if q is None:continue
        hang((q.x,q.y-.03,q.z),l,.17)
    # Entrance arch: uneven strands from the inner edge, clear of the way through.
    for dx,l in [(-1.62,1.9),(-1.5,1.15),(-1.34,2.3),(-1.2,2.0),(-1.05,.8),(-.8,1.45),(-.62,.6),(-.36,.95),(-.2,.45),(.3,.85),(.42,.5),(.58,1.1),(.74,1.45),(.92,.75),(1.12,1.75),(1.36,2.35),(1.48,1.3),(1.62,1.65)]:
        x=8.25+dx;z=13.71+sqrt(max(.02,1.73**2-dx*dx))
        y=r(15.0,15.3);hang((x,y,z+.05),l,.16,.02,.022)
        if l>1.2:hang((x+r(-.12,.12),y+r(.12,.4),z+.03),l*r(.35,.7),.14,.017,.022)
    log('Vines trained')
vines()

def build(n,m,g):
    name=layers[n].split(' | ')[1]+' - '+m
    me=bpy.data.meshes.new(name)
    me.from_pydata(g.points,[],g.faces)
    me.update()
    ob=link(bpy.data.objects.new(name,me),n)
    _,_,scale,*_=styles[m]
    vert=np.empty((len(me.vertices),3),np.float32)
    me.vertices.foreach_get('co',vert.ravel())
    norm=np.empty((len(me.polygons),3),np.float32)
    me.polygons.foreach_get('normal',norm.ravel())
    loops=np.empty(len(me.loops),np.int32)
    me.loops.foreach_get('vertex_index',loops)
    if g.uv:
        uv=np.array(g.uv,dtype=np.float32)[loops]
    else:
        count=np.empty(len(me.polygons),np.int32)
        me.polygons.foreach_get('loop_total',count)
        sel=np.repeat(np.abs(norm).argmax(axis=1),count)
        p=vert[loops]/scale
        uv=np.stack([np.where(sel==0,p[:,1],p[:,0]),np.where(sel==2,p[:,1],p[:,2])],axis=1)
        if n==3 and m=='Relief':uv=(vert[loops,:2]-np.array(centre))*.34+.5
    layer=me.uv_layers.new(name='Projection')
    layer.uv.foreach_set('vector',np.ascontiguousarray(uv,np.float32).ravel())
    attribute=me.color_attributes.new(name='Patina',type='FLOAT_COLOR',domain='POINT')
    rgba=np.ones((len(vert),4),np.float32)
    rgba[:,:3]=np.array(g.shades)[:,None]*np.array(styles[m][1])
    if n!=7:
        dark=np.clip(.54+vert[:,2]*.55,.23,1.)
        rgba[:,:3]*=dark[:,None]
    attribute.data.foreach_set('color',rgba.ravel())
    ob['surface']=m
    me.materials.append(mats[m])
    return ob
def node(nt,kind,x,y,**options):
    v=nt.nodes.new('ShaderNode'+kind);v.location=(x,y)
    for a,b in options.items():setattr(v,a,b)
    return v
def material(m,cycles):
    tex,tint,size,rough,metal,emit=styles[m]
    mat=bpy.data.materials.new(m)
    mat.use_nodes=True
    mat.diffuse_color=(*tint,1)
    nt=mat.node_tree
    bs=nt.nodes.get('Principled BSDF')
    bs.location=(290,50);nt.nodes['Material Output'].location=(640,20)
    def link(a,b):nt.links.new(a,b)
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Metallic'].default_value=metal
    if m=='Void':bs.inputs['Specular IOR Level'].default_value=0
    if tex:
        file=assets/('sanctum-'+tex+'.jpg') if tex!='leaves' else here.parents[1]/'Scene_6'/'assets'/'leaves.png'
        im=node(nt,'TexImage',-760,120,image=bpy.data.images.load(str(file),check_existing=True))
        link(im.outputs[0],bs.inputs[0])
        if tex=='leaves':
            link(im.outputs[1],bs.inputs['Alpha'])
            mat.surface_render_method='DITHERED'
        if cycles:
            bump=node(nt,'Bump',-17,-235)
            bump.inputs['Strength'].default_value=.48 if tex!='leaves' else .19
            bump.inputs['Distance'].default_value=.085 if tex=='rock' else .028
            link(im.outputs[0],bump.inputs['Height']);link(bump.outputs[0],bs.inputs['Normal'])
    if cycles:
        vc=node(nt,'VertexColor',-740,370,layer_name='Patina')
        if tex:
            mult=node(nt,'MixRGB',-264,267,blend_type='MULTIPLY')
            mult.inputs[0].default_value=1
            link(vc.outputs[0],mult.inputs[1]);link(im.outputs[0],mult.inputs[2])
            link(mult.outputs[0],bs.inputs[0])
        else:link(vc.outputs[0],bs.inputs[0])
    if emit:
        bs.inputs['Emission Color'].default_value=(*tint,1)
        bs.inputs['Emission Strength'].default_value=emit
    if m in ('Drowned','Silt','Schist','Shale') and cycles:
        # Turbulent bands of refracted light on the lake bed.
        coord=node(nt,'TexCoord',-1370,-690)
        sep=node(nt,'SeparateXYZ',-1120,-820)
        link(coord.outputs['Object'],sep.inputs[0])
        gate=node(nt,'MapRange',-825,-900,clamp=True)
        gate.inputs[1].default_value=-.11;gate.inputs[2].default_value=-1.62
        link(sep.outputs['Z'],gate.inputs[0])
        flow=node(nt,'TexNoise',-1100,-550,noise_dimensions='4D')
        flow.inputs['Scale'].default_value=.97
        flow.inputs['Detail'].default_value=2.3
        flow.inputs['W'].driver_add('default_value').driver.expression='frame/100'
        link(coord.outputs['Object'],flow.inputs[0])
        distort=node(nt,'VectorMath',-860,-561,operation='MULTIPLY_ADD')
        link(flow.outputs[1],distort.inputs[0]);distort.inputs[1].default_value=(.52,.52,.31)
        link(coord.outputs['Object'],distort.inputs[2])
        nets=node(nt,'TexVoronoi',-599,-564,feature='DISTANCE_TO_EDGE')
        nets.inputs['Scale'].default_value=1.52
        link(distort.outputs[0],nets.inputs['Vector'])
        fall=node(nt,'MapRange',-385,-608,clamp=True)
        fall.inputs[1].default_value=.003;fall.inputs[2].default_value=.062
        fall.inputs[3].default_value=.88;fall.inputs[4].default_value=.087
        link(nets.outputs['Distance'],fall.inputs[0])
        weight=node(nt,'Math',-100,-590,operation='MULTIPLY')
        link(fall.outputs[0],weight.inputs[0]);link(gate.outputs[0],weight.inputs[1])
        back=node(nt,'MapRange',-385,-900,clamp=True)
        for i,q in enumerate([10.1,11.9,1,.04]):back.inputs[i+1].default_value=q
        dark=node(nt,'Math',90,-590,operation='MULTIPLY')
        link(sep.outputs['Y'],back.inputs[0]);link(weight.outputs[0],dark.inputs[0]);link(back.outputs[0],dark.inputs[1])
        bs.inputs['Emission Color'].default_value=(.046,.42,.31,1)
        link(dark.outputs[0],bs.inputs['Emission Strength'])
    if m in ('Falls','Spume') and cycles:
        coord=node(nt,'TexCoord',-1100,-254)
        scale=node(nt,'VectorMath',-880,-245,operation='MULTIPLY')
        scale.inputs[1].default_value=(4.7,3.2,1.8)
        link(coord.outputs['Object'],scale.inputs[0])
        scroll=node(nt,'VectorMath',-657,-246,operation='ADD')
        scroll.inputs[1].driver_add('default_value',2).driver.expression='frame*.28'
        link(scale.outputs[0],scroll.inputs[0])
        filaments=node(nt,'TexNoise',-447,-268)
        filaments.inputs['Detail'].default_value=3.2
        link(scroll.outputs[0],filaments.inputs[0])
        opacity=node(nt,'MapRange',-156,-182,clamp=True)
        opacity.inputs[1].default_value=.28;opacity.inputs[2].default_value=.74
        opacity.inputs[3].default_value=.021;opacity.inputs[4].default_value=.72
        link(filaments.outputs[0],opacity.inputs[0]);link(opacity.outputs[0],bs.inputs['Alpha'])
    if m in ('Ripple','Falls','Spume') and cycles:
        bs.inputs['Alpha'].default_value={'Ripple':.105,'Falls':.34,'Spume':.54}[m]
    if not cycles and m in ('Lake','Ripple','Spume','Falls'):
        mat.surface_render_method='DITHERED'
        bs.inputs['Alpha'].default_value={'Lake':.67,'Ripple':.2,'Spume':.58,'Falls':.47}[m]
    if m=='Lake' and cycles:
        bs.inputs['Transmission Weight'].default_value=.82
        bs.inputs['IOR'].default_value=1.333
        bs.inputs['Specular IOR Level'].default_value=.86
        bs.inputs['Roughness'].default_value=.105
        bs.inputs['Emission Color'].default_value=(.003,.049,.046,1)
        bs.inputs['Emission Strength'].default_value=.52
        coord=node(nt,'TexCoord',-1170,-145)
        # Dim the lake as it runs back into the grotto.
        part=node(nt,'SeparateXYZ',-837,-420);link(coord.outputs['Object'],part.inputs[0])
        dim=node(nt,'MapRange',-560,-420,clamp=True)
        for i,q in enumerate([10.2,12.4,.52,.03]):dim.inputs[i+1].default_value=q
        link(part.outputs['Y'],dim.inputs[0]);link(dim.outputs[0],bs.inputs['Emission Strength'])
        wave=node(nt,'TexNoise',-837,-70,noise_dimensions='4D')
        wave.inputs['Scale'].default_value=1.92
        wave.inputs['Detail'].default_value=3.8
        wave.inputs['Roughness'].default_value=.54
        wave.inputs['W'].driver_add('default_value').driver.expression='frame/100'
        link(coord.outputs['Object'],wave.inputs['Vector'])
        bump=node(nt,'Bump',-210,-137)
        bump.inputs['Strength'].default_value=.49
        bump.inputs['Distance'].default_value=.157
        link(wave.outputs[0],bump.inputs['Height']);link(bump.outputs[0],bs.inputs['Normal'])
    return mat

mats={m:material(m,False) for m in styles}
objects=[build(n,m,g) for (n,m),g in batch.items()]
log('Meshes',len(objects),sum(len(x.data.polygons) for x in objects))
batch.clear()
bpy.context.view_layer.update()
def verify():
    P=[];T=[]
    for o in objects:
        if o.users_collection[0].name[:2] not in ['01','02','03','04','05','06','07','09']:continue
        offset=len(P);P.extend([v.co[:] for v in o.data.vertices])
        T.extend([tuple(i+offset for i in face.vertices) for face in o.data.polygons])
    tree=BVHTree.FromPolygons(P,T)
    tracks={}
    for n,cells in [(1,[c for c in paths[1] if c[-1]!=gap])]:
        samples=[];issues=[]
        for a,b,u,v,z,_,j in cells:
            for l in range(ceil((a-b).length/.079)):
                t=l/ceil((a-b).length/.079)
                p=mix(a,b,t);axis=mix(u,v,t).normalized()
                samples.append([*p,z])
                for q in range(-10,11):
                    w=p+axis*(q*.088)
                    pos,_,idx,_=tree.ray_cast(xyz(w,z+2.1),V((0,0,-1)),2.6)
                    if pos==None or abs(pos.z-z)>.255:
                        issues.append((*[round(f,3) for f in w],round(z,3),round(pos.z,3) if pos else None,j,q))
        log('route',n,len(samples),len(issues),issues[:5])
        tracks[n]=dict(samples=samples,issues=issues)
    (out/'survey.json').write_text(json.dumps(tracks),encoding='utf8')
    if tracks[1]['issues']:raise ValueError('Encroachment in the 1.76 m clear corridor')
    # Do a second headroom check, casting up from the actual walk surface.
    # This also catches thin overhangs where a downward probe would find the roof.
    errors=[]
    for x,y,z in tracks[1]['samples']:
        for j in range(12):
            delta=polar(j*tau/12,.205)
            hit=tree.ray_cast(V((x+delta.x,y+delta.y,z+.34)),V((0,0,1)),1.71)[0]
            if hit is not None:errors.append([x,y,z,*hit])
    log('Overhead and shoulder clearance',len(errors),errors[:2])
    if errors:raise ValueError('Insufficient headroom')
    if 'export' in argv:
        # Bake a sky visibility term into the Web mesh only. Sample a low discrepancy cone
        # around every stone normal. The authoring scene gets full GI instead.
        for ob in objects:
            if ob.users_collection[0].name[:2] not in ['01','02','03','04','05']:continue
            me=ob.data
            data=me.color_attributes['Patina'].data
            rgba=np.empty((len(me.vertices),4),np.float32)
            data.foreach_get('color',rgba.ravel())
            restore.append((data,rgba.copy()))
            probes=[V((cos(i*2.4)*sqrt(1-(i/10)**2),sin(i*2.4)*sqrt(1-(i/10)**2),i/10)) for i in range(1,11)]
            for i,v in enumerate(me.vertices):
                n=v.normal;p=v.co+n*.034
                weight=seen=0
                for d in probes:
                    dot=n.dot(d)
                    if dot<.02:continue
                    distance=tree.ray_cast(p,d,4.5)[3]
                    seen+=dot*(1 if distance is None else clamp(distance*.22))
                    weight+=dot
                rgba[i,:3]*=.27+.73*(seen/max(weight,.08))
            data.foreach_set('color',rgba.ravel())
        log('Baked stone occlusion')
restore=[]
verify()
(out/'stage.json').write_text(json.dumps(dict(EAST=EAST,WEST=WEST,lamps=lamps,routes=routes,piers=piers,stone=[*(toe+axis*STONE+perp(axis)*.45),stone_z])),encoding='utf8')
if 'export' in argv:
    bpy.ops.export_scene.gltf(filepath=str(out/'Sanctum.glb'),export_format='GLB',
        export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_extras=True,export_animations=False,
        export_yup=True,export_cameras=False,export_lights=False,export_attributes=False)
    log('Web geometry exported')
for data,rgba in restore:data.foreach_set("color",rgba.ravel())
old=mats
mats={m:material(m,True) for m in styles}
for ob in objects:ob.data.materials[0]=mats[ob['surface']]
for m in old.values():bpy.data.materials.remove(m)
for key,m in mats.items():m.name=key
def light(name,kind,p,color,energy,size=.16,target=None,angle=.63,blend=.74):
    data=bpy.data.lights.new(name,kind)
    data.energy=energy;data.color=color
    if kind=='AREA':data.shape='DISK';data.size=size
    else:data.shadow_soft_size=size
    if kind=='SPOT':
        data.spot_size=angle
        data.spot_blend=blend
    ob=link(bpy.data.objects.new(name,data),9)
    ob.location=p
    if kind in ('AREA','POINT'):ob.visible_glossy=False;ob.visible_transmission=False
    if target:ob.rotation_euler=(V(target)-V(p)).to_track_quat('-Z','Y').to_euler()
    return ob
light('Gap in vault','AREA',(-3,-2,19),(.68,.85,1),2360,11,(0,4,0))
light('Sun • tide stone','SPOT',(-7,-4,24),(1,.785,.49),58600,.66,(*centre,0),.394,.7)
light('Spring • boreal','SPOT',(-4,1,20),(.73,.94,1),25800,1,(-2,9,3.6),.56)
light('Eastern cleft','SPOT',(-1,-4,22),(1,.79,.5),58100,.63,(8,2,6.58),.41)
light('West wall','SPOT',(2,6,19),(.61,.94,.88),33700,.5,(-7,1,4.9),.47)
light('Under the cornice','AREA',(-5,8,17),(.64,.85,1),1500,6,(-2,13,9))
light('Approach','AREA',(5,8,19),(1,.74,.47),790,4,(8,14,11))
light('Portal','POINT',(8.29,17.9,12.68),(1,.33,.07),138,.53)
light('Grotto','POINT',(1.62,13.35,.95),(.3,.86,.8),5,.3)
light('Deep passage','POINT',(9.75,24.1,12.75),(.42,.78,1),75,.4)
light('Passage embers','POINT',(8.25,20,12.9),(1,.45,.14),42,.4)
light('Mist','POINT',(-1.9,7,1.03),(.22,.91,1),181,.85)
light('Swirl','POINT',(-1.94,9.44,4.12),(.48,.86,1),95,.67)
light('At depth','POINT',(0,2,-2.05),(.16,.91,.77),285,.48)
for X,Y in [(-3,-6),(2,-9),(-2,5),(0,-12)]:
    light('Shallows','POINT',(X,Y,-.64),(.13,.86,.72),136,.79)
for x,y,z in lamps:
    light('Wick','POINT',(x,y,z+1.32),(1,.385,.089),63,.15)
for s in [-1,1]:
    light('Offering','POINT',(centre.x+1.22*s,centre.y-2.94,1.86),(1,.53,.13),51,.23)
light('East underpass','SPOT',(2,-10,13),(1,.81,.53),7960,.32,(7.9,-9.3,2),.73,.9)
light('Wet west','AREA',(-3,-4,7),(.48,.76,1),630,7,(-12,-1,7))
light('Lateral light','AREA',(0,3,8),(.61,.82,1),625,5,(13,1,11))
light('Reflective pool','AREA',(1,-4,3),(.13,.83,.74),115,4,(-1,1,0))
light('Cliff edge','SPOT',(-3,-7,16),(1,.74,.47),21900,.6,(-10,-9,3),.45,.85)
light('Worn gold','SPOT',(-1,-9,19),(1,.81,.56),22400,.32,(10.88,-4,7.05),.42,.76)
# A fissure reflected in the lake, visible only to reflection rays.
def reflection():
    me=bpy.data.meshes.new('Broken skylight')
    vs=[];fs=[]
    prng=random.Random(51)
    for j in range(45):
        x=prng.uniform(-3.4,3.2);y=prng.uniform(5,14)
        w=prng.uniform(.11,.78);d=prng.uniform(.52,2.68);z=10.84
        k=len(vs);vs.extend([(x-w,y-d,z),(x+w,y-d,z),(x+w*.6,y+d,z),(x-w*.55,y+d,z)])
        fs.append((k,k+1,k+2,k+3))
    me.from_pydata(vs,[],fs);me.update()
    ob=link(bpy.data.objects.new('Reflector • skylight',me),9)
    ob.visible_camera=False;ob.visible_shadow=False;ob.visible_diffuse=False
    ob.visible_transmission=False;ob.visible_volume_scatter=False;ob.display_type='WIRE'
    mat=bpy.data.materials.new('Sky visible to the lake')
    mat.use_nodes=True;nt=mat.node_tree
    v=node(nt,'Emission',-213,20)
    v.inputs[0].default_value=(.56,.81,1,1);v.inputs[1].default_value=5
    nt.links.new(v.outputs[0],nt.nodes['Material Output'].inputs[0]);me.materials.append(mat)
reflection()
light('Grazing schist','AREA',(0,-11,6.45),(.55,.65,.79),900,5,(-12,-10,8))
light('Eastern rim','AREA',(3,-9,4.22),(1,.69,.41),546,4,(11,-9,6))
light('Approach • stone','SPOT',(1.7,-11,8.68),(.72,.79,1),3610,.56,(4,-12,.48),.74,.92)
light('Near shore','SPOT',(-3,-13,10.6),(.67,.92,1),9600,.74,(-3.98,-15,1),.69)
light('Outer fault','AREA',(-1,-8,12),(.59,.76,1),1380,8,(1,-18,5.1))
light('Cornice','AREA',(-3,8.61,16),(.62,.72,.83),670,4,(2,16.72,17.49))
# Local scattering volume; surrounding air is clear outside the set.
bpy.ops.mesh.primitive_cube_add(size=2,location=(0,0,10))
air=bpy.context.object;air.scale=(17,20,11);air.name='Suspended water • atmosphere'
air.display_type='WIRE';air.hide_select=True
fog=bpy.data.materials.new('Limestone haze')
fog.use_nodes=True;nt=fog.node_tree;nt.nodes.remove(nt.nodes['Principled BSDF'])
vnode=node(nt,'VolumeScatter',-300,0)
vnode.inputs['Density'].default_value=.0034
vnode.inputs['Color'].default_value=(.63,.79,.88,1)
vnode.inputs['Anisotropy'].default_value=.22
nt.links.new(vnode.outputs[0],nt.nodes['Material Output'].inputs['Volume'])
air.data.materials.append(fog)
# Slits in the roof light the dust, but the cut-away roof stays out of the view.
for j in range(4):
    light('Zenith slit','SPOT',(-8+j*.49,5.1-j*.41,19.5),(1,.85,.62),31000 if j!=2 else 49000,
          .22,(-.6+j*.67,-2-j*.47,0),.073 if j!=2 else .122,.92)
light('Basin light','SPOT',(-3.9,1.7,14.66),(.23,.79,1),9700,.3,(-.8,3.3,0),.46,.81)
world=bpy.data.worlds.new('Aperture')
world.use_nodes=True;sc.world=world
bg=world.node_tree.nodes['Background']
bg.inputs[0].default_value=(.28,.41,.54,1);bg.inputs[1].default_value=.19
def camera(name,focus,span,angle,turn=0):
    data=bpy.data.cameras.new(name);data.type='ORTHO';data.ortho_scale=span;data.clip_end=275
    obj=link(bpy.data.objects.new(name,data),10)
    a=math.radians(angle);b=math.radians(turn)
    obj.location=V(focus)+V((sin(b)*cos(a),-cos(b)*cos(a),sin(a)))*81
    obj.rotation_euler=(V(focus)-obj.location).to_track_quat('-Z','Y').to_euler()
    return obj
cameras={
    'main':(camera('01 • Descent',(0,.28,5.05),38.8,42,5),1400,1840),
    'dais':(camera('02 • Orrery',(-.1,-7.8,.4),14.4,51,-17),1520,1140),
    'falls':(camera('03 • Naiad',(-1.68,9.32,6.9),23,26,8),1600,1340)}
# Extra light skims the fault faces without filling the unlit hollows.
light('Limestone • west','SPOT',(-6,-2,20),(1,.72,.47),14900,.53,(-11.3,-3,11),.68,.94)
light('Limestone • east','SPOT',(2,9,20),(.76,.9,1),15600,.52,(10.9,6,9),.64,.88)
light('Shore','SPOT',(0,-10.8,16.41),(1,.75,.44),22000,.6,(-6.41,-13,1.03),.57,.85)
# Fine shafts passing through a narrow cleft, with mottled edges.
for j in range(4):
    light('Skylight veil','SPOT',(-5.2+j*.44,1.9,19.3),(1,.9,.74),[44000,88000,51000,33000][j],
          .15,(.21+j*.58,-4.8+j*.55,-.4),[.045,.097,.052,.027][j],.91)
# Shafts seen in the air only: columns of glowing haze that never bleach the stone.
# Same landing points as the web view: x, y, height, width, strength.
def shafts(rows,glow):
    for n,(x,y,h,w,power) in enumerate(rows):
        ray=V((-6.5,7,18))
        bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=1,depth=1,location=V((x,y,h))+ray*.5)
        ob=bpy.context.object;ob.name='Shaft of daylight';link(ob,9)
        ob.rotation_euler=ray.to_track_quat('Z','Y').to_euler();ob.scale=(w*.6,w*.6,ray.length)
        ob.visible_diffuse=ob.visible_glossy=ob.visible_transmission=ob.visible_shadow=False
        ob.display_type='WIRE'
        mat=bpy.data.materials.new('Daylight in dust');mat.use_nodes=True;nt=mat.node_tree
        nt.nodes.remove(nt.nodes['Principled BSDF'])
        def join(a,b):nt.links.new(a,b)
        def times(a,b):
            m=node(nt,'Math',0,0,operation='MULTIPLY');join(a,m.inputs[0])
            if isinstance(b,(int,float)):m.inputs[1].default_value=b
            else:join(b,m.inputs[1])
            return m.outputs[0]
        def ramp(a,p,q,u,v):
            m=node(nt,'MapRange',0,0,clamp=True,interpolation_type='SMOOTHSTEP');join(a,m.inputs[0])
            for k,value in enumerate([p,q,u,v]):m.inputs[k+1].default_value=value
            return m.outputs[0]
        co=node(nt,'TexCoord',-900,0).outputs['Object']
        xyz_=node(nt,'SeparateXYZ',-700,0);join(co,xyz_.inputs[0])
        flat=node(nt,'VectorMath',-700,200,operation='MULTIPLY');join(co,flat.inputs[0]);flat.inputs[1].default_value=(1,1,0)
        size=node(nt,'VectorMath',-500,200,operation='LENGTH');join(flat.outputs[0],size.inputs[0])
        z=xyz_.outputs['Z']
        body=times(ramp(size.outputs['Value'],0,1,1,0),times(ramp(z,-.5,-.38,0,1),ramp(z,-.12,.49,1,0)))
        grain=node(nt,'Mapping',-700,-300);join(co,grain.inputs[0]);grain.inputs['Scale'].default_value=(2.6,2.6,.7);grain.inputs['Location'].default_value=(n*3.1,n*1.7,0)
        streak=node(nt,'TexNoise',-500,-300);join(grain.outputs[0],streak.inputs['Vector'])
        body=times(body,ramp(streak.outputs[0],.3,.7,.35,1.5))
        em=node(nt,'Emission',200,0);em.inputs[0].default_value=(.98,.97,.74,1)
        join(times(body,glow*power/w**.5),em.inputs[1]);join(em.outputs[0],nt.nodes['Material Output'].inputs['Volume'])
        ob.data.materials.append(mat)
shafts([(-4.7, -1.2, 0.05, 0.9, 0.75), (-2.7, -4.1, 0.05, 1.6, 0.95), (-0.8, -7.8, 0.5, 2.5, 1.0), (1.1, -3.2, 0.05, 0.8, 0.85), (2.5, -6.1, 0.05, 1.25, 0.8), (0.9, 1.9, 0.05, 1.1, 0.65)],0.26)
sc.camera=cameras['main'][0]
sc.render.resolution_x=1400;sc.render.resolution_y=1840
sc.cycles.samples=48;sc.cycles.use_denoising=True
sc.cycles.volume_bounces=0;sc.cycles.max_bounces=5;sc.cycles.transparent_max_bounces=12
sc.cycles.sample_clamp_indirect=4.
for a in bpy.context.screen.areas:
    if a.type=='VIEW_3D':
        sp=a.spaces.active;sp.region_3d.view_perspective='CAMERA';sp.region_3d.view_camera_zoom=8
        sp.overlay.show_overlays=False;sp.shading.color_type='TEXTURE';sp.shading.light='STUDIO'
if 'export' in argv:
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Sanctum.blend'),compress=True)
    log('Blender saved')
if 'render' in argv:
    prefs=bpy.context.preferences.addons['cycles'].preferences
    try:
        prefs.compute_device_type='OPTIX'
        prefs.get_devices()
        for d in prefs.devices:d.use=d.type=='OPTIX'
        if any(d.use for d in prefs.devices):sc.cycles.device='GPU'
    except Exception as e:log(e)
    for tag,(cam,w,h) in cameras.items():
        if tag not in argv:continue
        sc.camera=cam
        k=.55 if 'draft' in argv else 1
        sc.render.resolution_x=int(k*w);sc.render.resolution_y=int(k*h)
        sc.cycles.samples=6 if 'draft' in argv else 48
        sc.render.filepath=str(out/(tag+('-draft' if 'draft' in argv else '')+'.png'))
        bpy.ops.render.render(write_still=True)
        log('render',tag)

