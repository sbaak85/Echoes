"""Closed sectional lofts. Design units from the 570 by 720 drawings, forward is -Y."""
from math import pi, sin, cos, radians, sqrt, exp, atan2
import bpy, bmesh
from mathutils import Vector as V, Matrix, Quaternion
from collections import defaultdict
from silk import material, painted_maps

S=.00278
Z=V((0,0,1));X=V((1,0,0));Y=V((0,1,0))
def clamp(x):return min(1.,max(0.,x))
def ease(x):
    v=clamp(x)
    return v*v*(3-2*v)

def sample(rows,t):
    o=max(0,min(len(rows)-1,t*(len(rows)-1)))
    i=min(len(rows)-2,int(o));s=o-i
    a,b,c,d=(rows[max(0,min(len(rows)-1,j))] for j in range(i-1,i+3))
    return [q+.5*s*(r-p+s*(2*p-5*q+4*r-l+s*(3*(q-r)+l-p))) for p,q,r,l in zip(a,b,c,d)]

def build_model(out,collection):
    maps=out/'ivory'; maps.mkdir(exist_ok=True)
    mats=painted_maps(maps)
    nacre=material('Opal | inner quills',(.94,.924,.918),.43,paint=mats['Silk'])
    ice=material('Mist | silver down',(.79,.84,.90),.47,paint=mats['Silk'])
    cream=material('Ivory | pendant down',(1.06,.98,.885),.47,paint=mats['Silk'])
    stem=material('Willow | feet',(1,.985,.963),.42,paint=mats['Stem'])
    wing=material('Aureole | luminous filaments',(.86,.84,.81),.38,paint=mats['Aureole'],lum=4.2)
    obsidian=material('Onyx | eyes',(.006,.0039,.0033),.165,.09)
    umber=material('Umber | inner eyelids',(.095,.057,.028),.36,.17)
    brass=material('Amber | eyelids',(.46,.28,.107),.39,.31)
    kernel=material('Pearl | mantle core',(.29,.25,.20),.52)
    rig={}; bins={}; limbs={}
    def bone(label,head,tail,parent,group,deform=True):
        rig[label]=(V(head),V(tail),parent,group,deform)
        return label
    root=bone('Root',(0,0,0),(0,-72,0),None,'00 | Motion',False)
    main=bone('Mantle',(0,0,210),(0,0,284),root,'00 | Motion')
    head=bone('Crown',(0,0,284),(0,-10,377),main,'00 | Motion')
    face=bone('Mask',(0,-19,343),(0,-114,330),head,'00 | Motion')
    def flex(label,chain,parent,group):
        result=[]
        for i in range(len(chain)-1):
            parent=bone(label+'.'+str(i+1),chain[i],chain[i+1],parent,group)
            result.append(parent)
        return result
    def dist(names,t):
        if isinstance(names,str):return [(names,1.)]
        x=clamp(t)*len(names)-.5
        i=int(max(x,0))
        if x<=0 or i==len(names)-1:return [(names[i],1.)]
        a=ease(x-i)
        return [(names[i],1-a),(names[i+1],a)]
    def add(name,mat,pts,faces,uv,wts):
        vs,fs,uvs,ws,types,ids=bins.setdefault(name,([],[],[],[],[],[]))
        start=len(vs)
        vs.extend(tuple(p*S) for p in pts)
        fs.extend(tuple(k+start for k in f) for f in faces)
        uvs.extend(uv);ws.extend(wts)
        if mat not in types:types.append(mat)
        ids.extend([types.index(mat)]*len(faces))

    def loft(name,mat,rows,orient,weights,n=40,k=24,keel=0,flute=.018):
        n=round(n*1.17); k=4*round(k*1.18/4)
        pts=[];uv=[];fs=[];ws=[];last=None
        for i in range(n+1):
            u=i/n
            x,y,z,a,b=sample(rows,u)
            core=V((x,y,z))
            line=V(sample(rows,u+.0005)[:3])-V(sample(rows,u-.0005)[:3])
            line.normalize()
            h=orient(u) if callable(orient) else V(orient)
            h=(h-h.dot(line)*line).normalized()
            if last is not None and last.dot(h)<0:h=-h
            last=h
            g=line.cross(h).normalized()
            a=max(.08,a);b=max(.08,b)
            for j in range(k):
                theta=2*pi*j/k
                xx=cos(theta);yy=sin(theta)
                ridge=keel*(exp(-abs(xx)*9)-.46*xx*xx+.10*cos(2*pi*xx))
                d=b*(yy*(1+flute*cos(xx*17+1.2*u)+ridge)+.19*keel*(xx**2))
                pts.append(core+h*(a*xx)+g*d)
                uv.append((.5+.5*xx,u))
                ws.append(weights(u) if callable(weights) else dist(weights,u))
                if i:
                    p=(i-1)*k+j;q=(i-1)*k+(j+1)%k
                    fs.append((p,q,q+k,p+k))
        for start,idx in [(0,0),(n*k,-1)]:
            mid=len(pts)
            pts.append(V(rows[idx][:3]));uv.append((.5,0 if idx==0 else 1));ws.append(ws[start])
            for j in range(k):
                p=start+j;q=start+(j+1)%k
                fs.append((mid,q,p) if start==0 else (mid,p,q))
        add(name,mat,pts,fs,uv,ws)
    def globe(name,mat,p,r,wt,k=44,n=28,axis=None,torus=0):
        pts=[];uv=[];fs=[];ws=[];C=V(p)
        rot=Z.rotation_difference(V(axis).normalized()) if axis else Quaternion()
        def vertex(x,y,z):
            pts.append(C+rot@V((r[0]*x,r[1]*y,r[2]*z)))
            uv.append((x*.48+.5,z*.48+.5))
            ws.append(wt if isinstance(wt,list) else [(wt,1)])
        for i in range(n if torus else n-1):
            a=2*pi*i/n if torus else -pi/2+pi*(i+1)/n
            for j in range(k):
                t=2*pi*j/k
                rad=torus+cos(a)
                vertex(rad*cos(t),rad*sin(t),sin(a))
                if i<n-2 or torus:
                    u=i*k+j;v=i*k+(j+1)%k
                    fs.append((u,v,(v+k)%(n*k),(u+k)%(n*k)))
        if not torus:
            s=len(pts);vertex(0,0,-1);vertex(0,0,1)
            for j in range(k):
                v=(j+1)%k
                fs.extend([(s,v,j),(s+1,s-k+j,s-k+v)])
        add(name,mat,pts,fs,uv,ws)

    globe('01 | Heart',kernel,(0,0,245),(63,68,74),main)
    globe('01 | Heart',ice,(0,-4,341),(78,87,79),head)
    # The forehead and muzzle come to a single compact point, under the eye rims.
    loft('02 | Mask',ice,[(0,-35,356,43,47),(0,-64,355,61,54),(0,-92,351,45,39),
                         (0,-109,343,27,22),(0,-118,335,11,10),(0,-122,330,.36,.46)],X,face,36,40,.04)
    def mirror(rows,s):
        return [(a*s,*row) for a,*row in rows]
    for s,side in [(1,'.L'),(-1,'.R')]:
        p=V((s*16.8,-117.9,346.4));axis=V((s*.48,-.87,.12)).normalized()
        eye=bone('Eye'+side,p-axis*5,p+axis*8,face,'01 | Eyes')
        globe('03 | Onyx'+side,umber,p-axis*1.8,(9.7,9.7,5.5),face,44,22,axis)
        globe('03 | Onyx'+side,brass,p-axis*.4,(.83,.83,.95),face,56,12,axis,10.45)
        globe('03 | Onyx'+side,obsidian,p,(7.94,7.94,7.94),eye,64,40,axis)
        # The eye grows out of a raised bract. Its tip sweeps away from the mask.
        def blade(label,rows,orient,mat,wt=head,n=46,k=28,q=.22):
            loft(label,mat,mirror(rows,s),orient,wt,n,k,q)
        blade('02 | Mask',[(1, -120,330,1,.7),(13,-116,342,13,4.7),(21,-111,358,15,6),
             (32,-104,372,14,6),(41,-99,384,10,5),(49,-88,400,2,.95),(50,-87,403,.2,.2)],
             (s*.81,0,-.59),nacre,face)
        blade('02 | Mask',[(3,-118,331,1,.6),(24,-108,341,9,6),(48,-92,351,10,6),
             (66,-81,370,9,6),(78,-71,385,4,2),(84,-70,394,.3,.2)],(s*.62,0,-.78),cream,face)
        # Deeply curved fan. Broad face visible from the front AND the side.
        ribbon=mirror([(8,-106,332,5,1.4),(35,-92,337,19,5),(69,-74,343,42,9),
            (104,-47,350,58,12),(122,-14,361,61,12),(125,22,370,58,11),
            (125,57,384,39,8),(131,80,405,19,5),(131,89,425,6,4),
            (122,91,432,4,3),(116,87,427,.5,.5)],s)
        span=flex('Fan'+side,[ribbon[j][:3] for j in (0,3,6,9)],head,'02 | Fans')
        loft('04 | Golden veil'+side,wing,ribbon,
            lambda u: V((s*(.37-.1*u),-.32,1)),span,88,56,.035,.027)
        # Forehead, tall paired flames and the trailing crest.
        tuft=flex('Diadem'+side,[(8*s,-42,377),(30*s,9,443),(28*s,57,504)],head,'03 | Crest')
        blade('05 | Crest',[(5,-80,354,5,5),(28,-45,395,25,20),(36,-11,434,35,23),
          (36,21,465,24,17),(34,51,488,13,9),(30,60,504,6,5),(20,57,510,4,4),
          (15,52,506,2.6,2.6),(17,48,501,.55,.53)],(s*.83,.45,.1),ice,tuft,62,38)
        blade('05 | Crest',[(3,-114,338,1,1),(9,-105,365,11,8),(23,-88,392,20,13),
          (39,-66,415,21,12),(53,-45,432,13,8),(64,-32,436,5,3),
          (70,-30,430,.4,.4)],(s*.91,0,-.52),nacre,head)
        blade('05 | Crest',[(9,-110,338,3,1),(38,-89,369,13,9),(55,-64,391,19,9),
          (75,-27,410,27,15),(88,7,420,22,15),(94,42,427,12,10),(101,61,435,5,4),
          (103,67,441,.7,.4)],(s*.57,-.54,-.63),cream,head,58,32)
        blade('05 | Crest',[(8,-94,350,2,2),(38,-71,383,15,9),(59,-37,407,25,17),
          (65,3,437,28,18),(69,40,453,18,12),(81,64,454,7,6),(85,71,448,3,3),
          (84,70,445,.35,.35)],(s*.72,-.53,-.54),nacre,tuft,56,32)
        blade('05 | Crest',[(0,80,330,6,4),(24,87,350,24,14),(47,79,382,27,18),
          (64,72,415,26,17),(77,61,437,14,10),(87,52,442,.4,.4)],(s*.85,.21,-.48),ice,head)
        blade('05 | Crest',[(4,99,325,2,1),(39,95,352,17,10),(65,80,373,21,11),
          (83,67,395,15,9),(101,62,404,5,4),(110,65,404,.4,.4)],(s*.69,.02,-.75),nacre,head)
        blade('05 | Crest',[(2,95,329,2,2),(21,90,359,13,10),(25,81,392,23,15),
          (29,69,419,19,13),(37,71,444,7,6),(39,76,452,.4,.4)],(s*.93,.35,-.35),cream,head)
        # Narrow coverts close the gap between ear and nape.
        blade('05 | Crest',[(26,63,308,4,4),(49,73,325,19,9),(76,84,347,22,11),
          (97,83,369,17,9),(112,78,389,8,4),(115,70,398,.3,.4)],(s*.52,0,-.86),nacre,head)
        blade('05 | Crest',[(18,82,316,4,2),(46,94,321,10,9),(72,92,330,19,9),
          (90,88,348,15,8),(97,83,362,5,4),(100,81,367,.4,.4)],(s*.37,0,-.92),cream,head)
        blade('05 | Crest',[(27,-76,360,6,4),(57,-58,374,17,10),(82,-24,388,23,11),
          (96,6,404,16,10),(105,32,408,8,4),(110,47,409,.5,.5)],(s*.52,0,-.86),ice,head)
        # Sensory curling whiskers below the face. Independent groups on either side.
        antenna=flex('Feeler'+side,[(5*s,-111,330),(37*s,-126,303),(47*s,-132,251)],face,'04 | Feelers')
        blade('06 | Feelers',[(3,-117,330,1,.9),(21,-124,322,6,4),(40,-128,305,8,4),
          (53,-131,287,6,3.5),(55,-135,274,3,2),(51,-139,269,2,1.6),
          (48,-140,271,.42,.3)],(s*.95,0,.27),cream,antenna,48,18)
        blade('06 | Feelers',[(3,-117,330,1,1),(15,-124,314,4.7,3.3),(25,-132,288,4.4,3.5),
          (33,-137,265,3,2),(33,-143,251,2,1.5),(28,-148,247,.3,.4)],(s*.96,0,.22),cream,antenna,46,18)
        curl=flex('Spiral'+side,[(74*s,30,338),(129*s,65,329),(145*s,82,281)],head,'04 | Feelers')
        blade('06 | Feelers',[(56,4,309,7,4),(91,36,304,14,10),(125,67,307,10,7),
          (144,99,309,5,4.5),(148,112,296,4,3.8),(144,114,286,3.4,3),(134,113,287,2.7,2.5),
          (134,109,292,.48,.45)],(0,-1,.8),stem,curl,56,20)
    loft('05 | Crest',nacre,[(0,-122,330,.38,.65),(0,-116,354,6,6),(0,-108,382,14,9),
         (0,-93,413,19,14),(0,-70,440,12,9),(0,-53,453,3,2),(0,-48,455,.5,.35)],X,face,56,32,.23)
    loft('05 | Crest',ice,[(0,97,323,1,1),(0,100,367,23,13),(0,93,413,26,19),
         (0,76,448,21,11),(0,65,469,9,6),(0,55,477,.3,.3)],X,head,48,28,.24)
    loft('05 | Crest',nacre,[(0,-80,383,7,5),(0,-48,419,22,16),(0,-11,461,24,16),
         (0,19,478,13,11),(0,42,480,5,5),(0,50,475,.3,.3)],X,head,48,28,.24)
    # Undercoat points down and back. Eight sectors of secondary motion per tier.
    fans=[]
    for j in range(8):
        a=j*pi/4
        direct=V((sin(a),-cos(a),0))
        start=V((0,0,302))+direct*59
        end=V((0,0,164))+direct*85
        fans.append(flex('Ruff.%02d'%j,[start,start.lerp(end,.55),end],main,'05 | Ruff'))
    for level,(count,phase,n,k) in enumerate([(12,.0,37,22),(13,.5,38,24),(14,0.,40,22),(12,.5,40,22)]):
        for j in range(count):
            a=2*pi*(j+phase)/count
            D=V((sin(a),-cos(a),0));T=V((cos(a),sin(a),0))
            r=sin(8.75*j+2*level);q=cos(a);side=sin(a)
            tip=[92,126,181,237][level]+21*q+11*r+19*abs(side)
            length=1+.055*r
            plumes=fans[round(a*4/pi)%8]
            def vec(radius,z,w,d,drift=0):
                p=radius*D+T*drift
                p.y*=.91
                return (p.x,p.y+(318-z)*.187,z,w*length,d)
            start=[236,265,308,331][level]
            rows=[vec([22,27,38,55][level],start,6,4),
                vec([43,55,64,78][level],start-(start-tip)*.17,14,8,1*r),
                vec([55,67,83,100][level],start-(start-tip)*.38,20,12,5*r),
                vec([60,78,94,115][level],start-(start-tip)*.60,16,8,9*r),
                vec([56,79,103,124][level],start-(start-tip)*.81,9,5,11*r),
                vec([56,83,107,126][level],tip+4,3.2,2.5,13*r),
                vec([56,84,106,119][level],tip,.4,.3,13*r)]
            if level==3:
                # Start under the face so the small bracts meet without a neckline.
                rows[0]=(side*23,-100 if q>.4 else -70*q,330,4,3)
                if q>.4:
                    rows[1]=(side*62,-98+10*abs(side),319,13,7)
                    rows[2]=(side*93,-99+20*abs(side),307,17,9)
                if q<-.50:
                    rows[0]=(side*40,84,327,4,4)
                    rows[1]=(side*64,87,312,13,7)
                rows[-2]=vec(126,tip+6,3.6,2.6,13*r)
                rows.append(vec(116,tip+4,.4,.3,14*r))
                rows[-2]=vec(119,tip,2.4,1.8,14*r)
            def follow(t):
                a=ease((t-.03)/.35)
                return [(head if level==3 else main,1-a)]+[(b,w*a) for b,w in dist(plumes,t)]
            mat=([cream,nacre,cream,stem],[cream,ice,nacre,nacre],
                 [nacre,ice,ice,cream],[nacre,cream,nacre,ice])[level][j%4]
            loft('07 | Ruff %d'%(level+1),mat,rows,T,follow,n,k,.22)
    # Silk bib under the eyes, swept from the chin to both shoulders.
    for s in (1,-1):
        for j in range(3):
            d=29*j
            rows=mirror([(1,-115,331,1,1),(6+.19*d,-110,310,8,5),
                       (9+.47*d,-101,283+8*j,12,7),(15+.71*d,-95,252+16*j,13,6),
                       (19+.95*d,-80,217+20*j,7,5),(24+1.02*d,-75,206+20*j,2,2),
                       (25+d,-72,202+21*j,.35,.3)],s)
            loft('07 | Bib',cream if j!=1 else nacre,rows,(s,0,.35),lambda u: [(head,1-ease(u)),(fans[s][0],ease(u))],42,24,.18)
    loft('07 | Bib',cream,[(0,-115,331,1,1),(0,-116,307,9,5),(0,-111,275,12,7),
        (0,-97,244,11,5),(0,-87,216,4,3),(0,-85,202,.3,.25)],X,
        lambda u:[(head,1-ease(u)),(fans[0][0],ease(u))],42,24,.18)
    # The ventral bib falls past the core and divides above the two forelegs.
    for s in (1,-1):
        for j in (0,1):
            rows=mirror([(6,-83,281,4,3),(14+7*j,-84,258,10,7),(18+14*j,-81,228,17,8),
                (14+24*j,-75,199,18,8),(11+26*j,-63,170+8*j,12,6),
                (14+23*j,-53,146+12*j,5,3),(13+22*j,-56,139+13*j,.3,.3)],s)
            loft('07 | Bib',cream if j else nacre,rows,(s,.15,0),fans[0],42,24,.18)
        rows=mirror([(47,47,251,5,3),(75,69,215,11,7),(88,90,185,11,7),
           (91,110,151,7,6),(99,132,127,5,4.6),(99,139,108,4.4,4),
           (96,132,101,3,3),(95,125,104,1.6,1.6),(95,125,106,.43,.4)],s)
        loft('06 | Feelers',stem,rows,(s,0,.1),fans[3*s],48,20,.11)
    # Four uninterrupted stem-to-toe skins with arc-length blend zones.
    for front in (True,False):
        for s in (1,-1):
            tag=('Fore' if front else 'Hind')+('.L' if s==1 else '.R')
            m=1 if front else -1
            x=(65 if front else 94)*s
            y=-56 if front else 69
            p0=V((44*s if front else 53*s,-39*m,210))
            ankle=V((x,y,67 if front else 62))
            toe=V((x+s*9,y-49,0))
            def rest(v):
                return p0.lerp(ankle,v)+V((5*s,-m*12,0))*sin(pi*v)+V((-1.5*s,m*4.1,0))*sin(2*pi*v)
            joints=[rest(i/4) for i in range(5)]+[toe]
            bones=flex(tag,joints[:-1],main,'06 | Forelegs' if front else '07 | Hindlegs')
            bones.append(bone('Paw.'+tag,toe,toe+Y*49,root,'08 | Pads'))
            limbs[tag]=(joints,bones)
            rows=[(*rest(v/8),11-3*v/8,11-3.5*v/8) for v in range(9)]
            for dx,dy,z,w,b in [(.5,1,.86,12,10),(3,7,.66,21,16),(7,17,.37,24,16),
                                   (11,27,.165,19,11),(12,39,.056,11,5.5),(9,49,0,.4,.27)]:
                rows.append((x+dx*s,y-dy,z*ankle.z,w if front else .95*w,b))
            def weights(t):
                a=t*14
                if a>=9:return [(bones[-1],1)]
                if a<=1:return [(bones[0],1)]
                i=int((a+1)//2)
                blend=(a-i*2+1)/2
                return [(bones[i-1],1-blend),(bones[i],blend)]
            loft('08 | '+tag,stem,rows,X,weights,84,32,.09,.012)
    objects=[]
    for name,(vs,fs,uvs,wts,types,ids) in bins.items():
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(vs,[],fs)
        for mat in types:mesh.materials.append(mat)
        mesh.polygons.foreach_set('material_index',ids)
        layer=mesh.uv_layers.new(name='PetalUV')
        layer.data.foreach_set('uv',[v for loop in mesh.loops for v in uvs[loop.vertex_index]])
        bm=bmesh.new();bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.to_mesh(mesh);bm.free()
        mesh.polygons.foreach_set('use_smooth',[True]*len(fs))
        mesh.update()
        ob=bpy.data.objects.new(name,mesh);collection.objects.link(ob)
        groups=defaultdict(lambda:defaultdict(list))
        for i,weights in enumerate(wts):
            for b,w in weights:
                if w>1e-7:groups[b][round(w,7)].append(i)
        for b,values in groups.items():
            vg=ob.vertex_groups.new(name=b)
            for w,idx in values.items():vg.add(idx,w,'REPLACE')
        objects.append(ob)
    print('BODY',sum(len(o.data.vertices) for o in objects),'vertices,',
          sum(sum(len(f.vertices)-2 for f in o.data.polygons) for o in objects),'tris',flush=True)
    return objects,rig,limbs
