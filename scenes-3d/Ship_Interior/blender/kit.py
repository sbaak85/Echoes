# Geometry kit: everything is collected per (group, material) and written as one mesh each.
import bpy,math,random
from mathutils import Matrix,Vector
import numpy as np
C=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)));CI=C.inverted()  # draft axes (y up) -> Blender (z up)
def P(x,y,z=None):return Vector((x,y)) if z is None else Vector((x,y,z))
class Mesh:
    def __init__(s):s.v=[];s.f=[];s.r=[];s.uv={}
class Kit:
    def __init__(s,seed=7):s.m={};s.T=Matrix();s.g='misc';s.rng=random.Random(seed);s.stack=[];s.fixed=None
    def push(s,M):s.stack.append(s.T);s.T=s.T@M;return s
    def pop(s):s.T=s.stack.pop()
    def rnd(s):return s.fixed if s.fixed is not None else s.rng.random()
    def put(s,mat,verts,faces,r=None,uv=None,T=None):
        m=s.m.setdefault((s.g,mat),Mesh());o=len(m.v);T=s.T if T is None else T
        flip=T.to_3x3().determinant()<0
        m.v+=[tuple(T@Vector(v)) for v in verts];r=s.rnd() if r is None else r
        for k,f in enumerate(faces):
            if uv:m.uv[len(m.f)]=[uv[i] for i in (f[::-1] if flip else f)]
            m.f.append(tuple(o+i for i in (f[::-1] if flip else f)));m.r.append(r)
    # centre, full size, chamfer
    def box(s,mat,c,d,b=None,r=None,rot=None):
        x,y,z=(abs(a)/2 for a in d);k=min(x,y,z)*2;b=min(.012 if b is None else b,.24*k)
        vs=[];ix={}
        for sx in(-1,1):
            for sy in(-1,1):
                for sz in(-1,1):
                    for a in range(3):
                        q=[x-b,y-b,z-b];q[a]+=b;ix[sx,sy,sz,a]=len(vs);vs.append((sx*q[0],sy*q[1],sz*q[2]))
        fs=[]
        def quad(a,b_,c_,d_):
            n=(Vector(vs[b_])-Vector(vs[a])).cross(Vector(vs[c_])-Vector(vs[a]));m=Vector(vs[a])+Vector(vs[b_])+Vector(vs[c_])+Vector(vs[d_])
            fs.append((a,b_,c_,d_) if n.dot(m)>0 else (d_,c_,b_,a))
        for a in range(3):
            u,w=(a+1)%3,(a+2)%3
            for sg in(-1,1):
                def k3(p,q):
                    t=[0,0,0];t[a]=sg;t[u]=p;t[w]=q;return ix[t[0],t[1],t[2],a]
                quad(k3(-1,-1),k3(1,-1),k3(1,1),k3(-1,1))
            for p in(-1,1):
                for q in(-1,1):
                    t0=[0,0,0];t0[a]=-1;t0[u]=p;t0[w]=q;t1=list(t0);t1[a]=1
                    quad(ix[(*t0,u)],ix[(*t1,u)],ix[(*t1,w)],ix[(*t0,w)])
        for sx in(-1,1):
            for sy in(-1,1):
                for sz in(-1,1):
                    t=[ix[sx,sy,sz,a] for a in range(3)];n=(Vector(vs[t[1]])-Vector(vs[t[0]])).cross(Vector(vs[t[2]])-Vector(vs[t[0]]));fs.append(tuple(t) if n.dot(Vector(vs[t[0]]))>0 else tuple(t[::-1]))
        M=Matrix.Translation(c)
        if rot is not None:M=M@rot
        s.put(mat,[M@Vector(v) for v in vs],fs,r)
    def rbox(s,mat,c,d,b=.05,n=4,r=None,rot=None):  # soft, rounded box for cushions and bedding
        x,y,z=(a/2 for a in d);b=min(b,x*.96,y*.96,z*.96);g=n*2+2;vs=[];fs=[];ix={}
        def co(i,h):
            t=i/(n) if i<=n else (i-n-1)/n
            return (-h+b-b*math.cos(t*math.pi/2+0) if i<=n else h-b+b*math.sin(t*math.pi/2)) , (i<=n)
        # sphere-mapped grid on six faces
        lin=[-1+2*i/(g-1) for i in range(g)]
        def pt(p):
            core=Vector((max(-(x-b),min(x-b,p[0]*x)),max(-(y-b),min(y-b,p[1]*y)),max(-(z-b),min(z-b,p[2]*z))));q=Vector((p[0]*x,p[1]*y,p[2]*z))-core
            return core+(q.normalized()*b if q.length>1e-6 else q)
        def axis(h):  # grid lines concentrated in the rounded border
            e=[ -1+(b/h)*(1-math.cos(i/n*math.pi/2)) if False else -1+(b/h)*(i/n) for i in range(n+1)];return e+[-v for v in e[::-1]]
        A=[axis(x),axis(y),axis(z)]
        for a in range(3):
            u,w=(a+1)%3,(a+2)%3
            for sg in(-1,1):
                for i in range(g):
                    for j in range(g):
                        t=[0,0,0];t[a]=sg;t[u]=A[u][i];t[w]=A[w][j];vv=pt(t);ix[a,sg,i,j]=len(vs);vs.append(vv)
                for i in range(g-1):
                    for j in range(g-1):
                        q=(ix[a,sg,i,j],ix[a,sg,i+1,j],ix[a,sg,i+1,j+1],ix[a,sg,i,j+1]);fs.append(q if sg>0 else q[::-1])
        M=Matrix.Translation(c)
        if rot is not None:M=M@rot
        s.put(mat,[M@v for v in vs],fs,r)
    def cyl(s,mat,c,r,h,axis='z',seg=32,b=None,rr=None,r2=None,rot=None):
        b=min(.012 if b is None else b,.3*r,.3*h);r2=r if r2 is None else r2;prof=[(0,-h/2),(r-b,-h/2),(r,-h/2+b),(r2,h/2-b),(r2-b,h/2),(0,h/2)]
        R={'z':Matrix(),'x':Matrix.Rotation(math.pi/2,4,'Y'),'y':Matrix.Rotation(-math.pi/2,4,'X')}[axis];s.lathe(mat,prof,Matrix.Translation(c)@(rot if rot is not None else R),seg,rr)
    def lathe(s,mat,prof,M=Matrix(),seg=32,r=None):
        vs=[];fs=[];rings=[]
        for R,z in prof:
            if R<1e-5:rings.append([len(vs)]);vs.append(M@Vector((0,0,z)));continue
            rings.append(list(range(len(vs),len(vs)+seg)));vs+=[M@Vector((R*math.cos(i/seg*math.tau),R*math.sin(i/seg*math.tau),z)) for i in range(seg)]
        for A,B in zip(rings,rings[1:]):
            for i in range(seg):
                j=(i+1)%seg
                if len(A)==1 and len(B)==1:break
                if len(A)==1:fs.append((A[0],B[j],B[i]))
                elif len(B)==1:fs.append((A[i],A[j],B[0]))
                else:fs.append((A[i],A[j],B[j],B[i]))
        s.put(mat,vs,fs,r)
    def tube(s,mat,pts,r,seg=12,corner=.12,rr=None):  # straight runs with rounded elbows, like real pipework
        pts=[Vector(p) for p in pts];path=[pts[0]]
        for a,b,c in zip(pts,pts[1:],pts[2:]):
            u,w=(a-b),(c-b);k=min(corner,u.length*.48,w.length*.48)
            if u.length<1e-4 or w.length<1e-4 or abs(u.normalized().dot(w.normalized())+1)<1e-3:path.append(b);continue
            p0,p2=b+u.normalized()*k,b+w.normalized()*k
            for i in range(7):t=i/6;path.append(p0*(1-t)**2+b*2*t*(1-t)+p2*t*t)
        path.append(pts[-1]);s.sweep(mat,path,r,seg,rr)
    def sweep(s,mat,path,r,seg=12,rr=None,closed=False):
        path=[Vector(p) for p in path];n=len(path);t0=(path[1]-path[0]).normalized();N=t0.orthogonal().normalized();vs=[];fs=[]
        for i,p in enumerate(path):
            t=((path[min(i+1,n-1)]-path[max(i-1,0)])).normalized() if not closed else (path[(i+1)%n]-path[i-1]).normalized();N=(N-t*N.dot(t)).normalized();B=t.cross(N)
            vs+=[p+(N*math.cos(k/seg*math.tau)+B*math.sin(k/seg*math.tau))*r for k in range(seg)]
        for i in range(n-1 if not closed else n):
            for k in range(seg):a,b=i*seg+k,i*seg+(k+1)%seg;j=((i+1)%n)*seg;fs.append((a,b,j+(k+1)%seg,j+k))
        if not closed:fs+=[tuple(range(seg))[::-1],tuple(range((n-1)*seg,n*seg))]
        s.put(mat,vs,fs,rr)
    def ring(s,mat,c,R,r,axis='z',seg=56,rr=None):
        Q={'z':Matrix(),'x':Matrix.Rotation(math.pi/2,4,'Y'),'y':Matrix.Rotation(-math.pi/2,4,'X')}[axis];M=Matrix.Translation(c)@Q
        s.sweep(mat,[M@Vector((R*math.cos(i/seg*math.tau),R*math.sin(i/seg*math.tau),0)) for i in range(seg)],r,12,rr,True)
    def prism(s,mat,poly,z0,z1,b=.012,r=None,bottom=False):  # convex polygon in plan, chamfered top rim
        n=len(poly);A=sum(poly[i][0]*poly[(i+1)%n][1]-poly[(i+1)%n][0]*poly[i][1] for i in range(n))
        if A<0:poly=poly[::-1]
        poly=[Vector(p[:2]) for p in poly];ins=[]
        for i in range(n):
            a,p,c=poly[i-1],poly[i],poly[(i+1)%n];e,f=(p-a).normalized(),(c-p).normalized();n1,n2=Vector((-e.y,e.x)),Vector((-f.y,f.x));d=1+n1.dot(n2);ins.append(p+(n1+n2)*(b/max(d,.2)))
        vs=[(*p,z0) for p in poly]+[(*p,z1-b) for p in poly]+[(*p,z1) for p in ins];fs=[]
        for k in(0,1):
            for i in range(n):j=(i+1)%n;fs.append((k*n+i,k*n+j,(k+1)*n+j,(k+1)*n+i))
        fs.append(tuple(range(2*n,3*n)))
        if bottom:fs.append(tuple(range(n))[::-1])
        s.put(mat,vs,fs,r)
    def bolt(s,c,r=.018,n='z',mat='bolt'):
        Q={'z':Matrix(),'-z':Matrix.Rotation(math.pi,4,'X'),'y':Matrix.Rotation(-math.pi/2,4,'X'),'-y':Matrix.Rotation(math.pi/2,4,'X'),'x':Matrix.Rotation(math.pi/2,4,'Y'),'-x':Matrix.Rotation(-math.pi/2,4,'Y')}[n]
        s.lathe(mat,[(r*1.0,0),(r*1.0,r*.35),(r*.62,r*.7),(0,r*.7)],Matrix.Translation(c)@Q,10)
    def quad(s,mat,M,w,h,uv=((0,0),(1,0),(1,1),(0,1)),r=.5):
        s.put(mat,[M@Vector(p) for p in((-w/2,-h/2,0),(w/2,-h/2,0),(w/2,h/2,0),(-w/2,h/2,0))],[(0,1,2,3)],r,uv)
    def raw(s,mat,verts,tris,M,uv=None,merge=True,r=None):
        v=np.array(verts).reshape(-1,3);t=np.array(tris).reshape(-1,3)
        if merge:
            k,inv=np.unique(np.round(v,4),axis=0,return_inverse=True);inv=inv.reshape(-1);t=inv[t];v=k;t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
        s.put(mat,v.tolist(),[tuple(int(a) for a in q) for q in t],r,uv,T=M)
    def build(s,mats,root):
        out=[]
        for (g,mat),m in s.m.items():
            col=bpy.data.collections.get(g)
            if not col:col=bpy.data.collections.new(g);root.children.link(col)
            me=bpy.data.meshes.new(f'{g}_{mat}');me.from_pydata(m.v,[],m.f);me.validate()
            if len(me.polygons)==len(m.r):
                a=me.attributes.new('rnd','FLOAT','FACE');a.data.foreach_set('value',m.r)
            if m.uv:
                l=me.uv_layers.new(name='UVMap')
                for p in me.polygons:
                    if p.index in m.uv:
                        for i,c in zip(p.loop_indices,m.uv[p.index]):l.data[i].uv=c
            me.shade_smooth();me.set_sharp_from_angle(angle=math.radians(52))
            o=bpy.data.objects.new(me.name,me);col.objects.link(o);me.materials.append(mats(mat,g));w=o.modifiers.new('WN','WEIGHTED_NORMAL');w.keep_sharp=True;w.weight=80;out.append(o)
        return out
