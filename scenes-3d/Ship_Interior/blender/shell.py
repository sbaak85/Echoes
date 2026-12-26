# Hull, decks, bulkheads and doors, modelled fresh on the draft's exact plan. Plan numbers are draft (x, z); height is z here.
import math,random
from mathutils import Matrix,Vector,geometry as geo
from kit import C,CI
OUT=[(-14.4,-.7),(-13.45,-2.8),(-8.6,-5),(12.5,-5),(14,-3.6),(14,3.6),(12.5,5),(-8.6,5),(-13.45,2.8),(-14.4,.7)]
WELL=[(-14.1,-.65),(-13.2,-2.8),(-12.55,-3.15),(-10.3,-3.15),(-10.3,-1.),(-8.95,-1.),(-8.95,1.),(-10.3,1.),(-10.3,3.15),(-12.55,3.15),(-13.2,2.8),(-14.1,.65)]
WELLC=[p for i,p in enumerate(WELL) if i not in(4,5,6,7)]
ROOMS=[('bridge',-15,-8.6,-6,6),('command',-8.6,-4.25,-6,6),('galley',-4.25,.8,-6,-1.25),('core',.8,7.3,-6,-1.25),('shop',7.3,15,-6,-1.25),('bath',-4.25,-.85,1.25,6),('quarters',-.85,3.4,1.25,6),('cargo',3.4,15,1.25,6),('hall',-4.25,15,-1.25,1.25)]
def room(x,z):
    for n,a,b,c,d in ROOMS:
        if a<=x<b and c<=z<d:return n
    return 'out'
ACC={'bridge':'L_blueUnder','command':'L_blueUnder','galley':'L_warm','core':'L_redGlow','shop':'L_cyanSoft','bath':'L_cyanSoft','quarters':'L_warm','cargo':'L_amber','hall':'L_amber'}
LAMP={'bridge':'L_cyanSoft','command':'L_warm','galley':'L_warm','core':'L_redGlow','shop':'L_white','bath':'L_white','quarters':'L_warm','cargo':'L_amber','hall':'L_warm'}
b2=lambda p:(p[0],-p[1])
def clip(poly,region):
    A=sum(region[i][0]*region[(i+1)%len(region)][1]-region[(i+1)%len(region)][0]*region[i][1] for i in range(len(region)))
    if A<0:region=region[::-1]
    for i in range(len(region)):
        a,b=region[i],region[(i+1)%len(region)];cr=lambda p:(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);nx=[]
        for j,p in enumerate(poly):
            q=poly[(j+1)%len(poly)];cp,cq=cr(p),cr(q)
            if cp>=0:nx.append(p)
            if (cp>=0)!=(cq>=0):t=cp/(cp-cq);nx.append((p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])))
        poly=nx
        if len(poly)<3:return []
    r=[]
    for p in poly:
        if not r or math.dist(p,r[-1])>.012:r.append(p)
    if len(r)>1 and math.dist(r[0],r[-1])<=.012:r.pop()
    return r if len(r)>2 else []
def slab(k,mat,outer,hole,z,down=None):
    pts=[b2(p) for p in outer]+[b2(p) for p in hole];tri=geo.tessellate_polygon([[Vector((*b2(p),0)) for p in outer],[Vector((*b2(p),0)) for p in hole]]);f=[]
    for t in tri:
        a,b,c=(Vector(pts[i]) for i in t);f.append(tuple(t) if (b-a).cross(c-a)>0 else tuple(t[::-1]))
    k.put(mat,[(*p,z) for p in pts],f)
    if down is not None:
        n=len(outer);m=len(hole)
        for i in range(m):
            a,b=pts[n+i],pts[n+(i+1)%m];k.put('gun',[(*a,z),(*b,z),(*b,down),(*a,down)],[(0,1,2,3),(3,2,1,0)])
# ---------------------------------------------------------------- bulkheads
def face(k,rg,L,H,n,where,plain=False):
    """One dressed side, looking along +y. 'where' gives the room in front of a point."""
    step=L/n
    k.box('dark',(0,-.145,.085),(L,.10,.17))
    for i in range(n):
        px=-L/2+step*(i+.5);w=step-.17;rm=where(px);acc=ACC.get(rm,'L_amber')
        if rm=='out':continue
        k.box(acc,(px,-.170,.19),(w*.92,.014,.016),.002)
        for s in ([-1,1] if i==0 else [1]):
            e=px+s*step/2;e=max(-L/2+.055,min(L/2-.055,e));k.box('wall2',(e,-.155,H/2-.06),(.11,.13,H-.14),.018)
            for z in(.34,1.03,1.78):
                if z<H-.1:k.bolt((e,-.222,z),.016,'-y')
        kind=rg.choices(['plain','louver','lamp','pipes','box','hatch'],[2.4,1.6,2.2,1.5,1.7,1.5])[0] if step>.7 else 'plain'
        lo=.245;hi=1.86;mid=1.0
        if H<1.2:   # low wall under a window
            k.box('wall',(px,-.140,(lo+H-.06)/2),(w,.055,H-.06-lo),.016);k.box('wall2',(px,-.170,(lo+H-.06)/2),(w*.7,.02,(H-lo)*.5),.01);continue
        k.box('wall',(px,-.140,(lo+mid)/2),(w,.055,mid-lo-.03),.016)
        if rg.random()<.45:
            for q in range(5):k.box('dark',(px,-.172,lo+.17+q*.075),(w*.62,.018,.03),.004)
        else:
            k.box('wall2',(px,-.170,(lo+mid)/2),(w*.66,.02,(mid-lo)*.55),.01)
            for sx in(-1,1):
                for z in(lo+.10,mid-.12):k.bolt((px+sx*(w/2-.06),-.168,z),.012,'-y')
        k.box('gun',(px,-.160,mid+.012),(step-.10,.05,.035),.008)
        if kind!='pipes':k.box('wall',(px,-.140,(mid+hi)/2+.02),(w,.055,hi-mid-.05),.016)
        zc=(mid+hi)/2+.02
        if kind=='louver':
            k.box('black',(px,-.166,zc),(w*.74,.012,.56),.004)
            for q in range(8):k.box('steel',(px,-.182,zc-.24+q*.068),(w*.70,.035,.012),.003,rot=Matrix.Rotation(.6,4,'X'))
        elif kind=='lamp':
            k.box('black',(px,-.185,zc),(.17,.07,.60),.02);k.box(LAMP.get(rm,'L_warm'),(px,-.222,zc),(.055,.012,.47),.004)
            for z in(-.27,.27):k.box('trim',(px,-.215,zc+z),(.19,.045,.045),.01)
        elif kind=='pipes':
            k.box('black',(px,-.108,zc),(w,.01,hi-mid-.04))
            for q,mt in enumerate(('copper','steel','copper','black')):
                x=px-w*.33+q*w*.22;k.cyl(mt,(x,-.155,zc),.030 if q%2 else .038,hi-mid-.04,'z',16)
                for z in(-.24,.2):k.box('trim',(x,-.165,zc+z),(.10,.07,.035),.006)
            if rg.random()<.6:
                x=px-w*.33;k.ring('red',(x,-.23,zc),.085,.012,'y',28);k.box('red',(x,-.23,zc),(.16,.012,.014),.003);k.cyl('brushed',(x,-.20,zc),.018,.08,'y',12)
        elif kind=='box':
            bx=px+rg.uniform(-.1,.1);k.box('panel',(bx,-.215,zc+.02),(w*.52,.12,.44),.016);k.box('dark',(bx,-.280,zc+.02),(w*.43,.012,.34),.004)
            for q in range(3):k.box(rg.choice(['L_green','L_led','L_cyan','L_led']),(bx-w*.13+q*w*.13,-.290,zc+.13),(.028,.01,.014),.002)
            for q in range(4):k.box('trim',(bx-w*.15+q*w*.1,-.292,zc-.02),(.022,.025,.07),.004)
            k.tube('black',[(bx-w*.14,-.20,zc+.24),(bx-w*.14,-.20,H-.24)],.016,8);k.tube('copper',[(bx+w*.08,-.20,zc+.24),(bx+w*.08,-.20,H-.24)],.013,8);k.tube('black',[(bx,-.21,zc-.20),(bx,-.21,1.0)],.018,8)
        elif kind=='hatch':
            k.box('wall2',(px,-.178,zc),(w*.72,.03,.62),.02);k.box('wall',(px,-.198,zc),(w*.58,.025,.49),.016)
            k.box('yellow' if rg.random()<.4 else 'trim',(px+w*.17,-.222,zc),(.035,.03,.17),.006)
            for sx in(-1,1):
                for z in(-.25,.25):k.bolt((px+sx*w*.32,-.196,zc+z),.013,'-y')
        else:
            k.box('wall2',(px,-.168,zc+.05),(w*.78,.014,.46),.01)
            if rg.random()<.5:k.box('cream',(px-w*.2,-.178,zc+.18),(.16,.006,.07),.001);k.box('red',(px-w*.2+.13,-.178,zc+.18),(.04,.006,.07),.001)
    if not plain:
        # service run under the coping
        for z,r,mt in((H-.17,.030,'black'),(H-.245,.024,'copper'),(H-.315,.020,'steel')):k.cyl(mt,(0,-.165,z),r,L-.02,'x',14,.002)
        for i in range(int(L/.62)+1):k.box('trim',(-L/2+.12+i*.62 if -L/2+.12+i*.62<L/2 else L/2-.05,-.185,H-.24),(.035,.075,.23),.006)
def coping(k,rg,L,H,w=.42):
    k.box('navy',(0,0,H-.035),(L,w-.06,.11),.01)
    n=max(1,round(L/1.55));s=L/n
    for i in range(n):
        x=-L/2+s*(i+.5)
        for y in(-1,1):
            k.box('hull',(x,y*(w/2-.045),H+.0),(s-.014,.09,.15),.02)
            for q in(-1,1):k.bolt((x+q*(s/2-.09),y*(w/2-.045),H+.074),.014)
        if rg.random()<.42:
            k.box('hull',(x+s*.32,0,H+.012),(.24,w+.02,.155),.024)
            for y in(-.12,.12):k.bolt((x+s*.32,y,H+.088),.02)
        elif rg.random()<.5:
            for q in range(4):k.box('gun',(x-.12+q*.08,0,H+.026),(.035,w*.42,.02),.004)
    if L>1.2:
        k.cyl('black',(0,.045,H+.035),.018,L-.05,'x',10,.002);k.cyl('copper',(0,-.03,H+.031),.013,L-.05,'x',10,.002)
def hullside(k,rg,L,H):
    n=max(1,round(L/1.3));s=L/n
    for i in range(n):
        x=-L/2+s*(i+.5);c='red' if i%4==1 else ('hull' if i%2 else 'wall2');k.box(c,(x,.155,H*.5),(s-.03,.08,H-.12),.03)
        if c=='wall2':
            for q in range(6):k.box('black',(x,.200,H*.34+q*.075),(s*.5,.02,.035),.004)
            k.box('L_warm',(x+s*.05,.200,H*.78),(.40,.014,.05),.004)
        for sx in(-1,1):
            for z in(.2,H-.2):k.bolt((x+sx*(s/2-.09),.196,z),.02,'y')
def wall(k,it,seed):
    rg=random.Random(seed);L,H,side=it['length'],it['height'],it['side']
    if side in('ends','door') and (it['exterior'] or it.get('ext')):   # the dressed side always looks into the ship
        c=k.T.translation;f=(k.T.to_3x3()@Vector((0,-1,0)));k.T=k.T@Matrix.Rotation(math.pi if f.x*c.x*(abs(c.x)>13.9)+f.y*c.y*(abs(c.y)>4.9)>0 else 0,4,'Z')
    M=k.T
    n=max(1,round(L/1.25))
    inner=lambda s:(lambda px:(lambda w:room(w.x,-w.y))(M@Vector((px,s*.45,1))))
    if side=='starboard' or (side=='bow' and (M@Vector((0,0,0))).y<-.9):
        h=.30;k.box('dark',(0,0,h/2),(L,.30,h));coping(k,rg,L,h+.02,.44);return
    k.box('dark',(0,0,H/2-.03),(L,.20,H-.06),.004)
    face(k,rg,L,H,n,inner(-1),H<1.2)
    if side in('partitions','door') and not it.get('ext'):
        k.push(Matrix.Rotation(math.pi,4,'Z'));face(k,rg,L,H,n,lambda px:inner(1)(-px));k.pop()
    if it['exterior'] or it.get('ext'):hullside(k,rg,L,H)
    if H>1.2:coping(k,rg,L,H)
def door(k,it):
    o=it['opening'];H=it['H'];outer='對外' in it['name']
    for s in(-1,1):
        x=s*(o/2+.13);k.box('hull',(x,0,1.12),(.26,.50,2.26),.03);k.box('navy',(x-s*.135,0,1.08),(.03,.30,2.1),.006)
        for y in(-1,1):
            k.box('black',(x,y*.262,1.36),(.12,.05,.52),.014);k.box('L_warm',(x,y*.292,1.36),(.045,.012,.42),.003)
            k.box('black',(x+s*.20,y*.215,1.12),(.13,.08,.22),.012);k.box('L_cyan',(x+s*.20,y*.262,1.15),(.075,.012,.10),.002)
            for z in(.22,.7,1.95):k.bolt((x+s*.07,y*.252,z),.02,'-y' if y<0 else 'y')
            k.box('yellow',(x,y*.256,.30),(.20,.012,.10),.002)
    k.box('hull',(0,0,2.27),(o+.62,.54,.20),.035);k.box('navy',(0,0,2.155),(o,.34,.05),.006)
    for x in(-.75,-.25,.25,.75):k.bolt((x*o*.55,.18,2.372),.022);k.bolt((x*o*.55,-.18,2.372),.022)
    for y in(-1,1):k.box('L_warm',(0,y*.274,2.24),(.62,.012,.035),.003)
    k.box('gun',(0,0,.035),(o,.62,.05),.01)
    for q in range(9):
        for y in(-1,1):k.box('yellow' if q%2 else 'black',(-o/2+o*(q+.5)/9,y*.255,.063),(o/9-.006,.075,.006),.001)
    for y in(-.06,.06):k.box('black',(0,y,.064),(o,.022,.008),.001)
    if it['open']:
        for s in(-1,1):k.box('steel',(s*(o/2-.035),0,1.06),(.07,.15,2.04),.012);k.box('rubber',(s*(o/2-.075),0,1.06),(.014,.12,2.0),.003)
    else:
        for s in(-1,1):
            x=s*o/4;k.box('steel',(x,0,1.07),(o/2-.012,.17,2.06),.02)
            for y in(-1,1):
                k.box('panel',(x,y*.10,1.45),(o/2-.18,.05,.86),.03);k.box('window',(x,y*.132,1.55),(.30,.012,.36),.01);k.box('panel',(x,y*.10,.52),(o/2-.18,.05,.72),.03)
                for q in range(6):k.box('yellow' if q%2 else 'black',(x-.27+q*.108,y*.13,.95),(.104,.012,.10),.001)
                k.box('trim',(x-s*.30,y*.15,1.02),(.05,.06,.40),.01)
        k.box('L_redGlow',(0,-.292,2.40),(.36,.02,.05),.003)
# ---------------------------------------------------------------- decks and hull
def decks(k,seed=5):
    rg=random.Random(seed);k.g='甲板'
    slab(k,'black',OUT,WELL,-.10,-.62)
    ch=lambda x0,x1,z0,z1:[(x0,z0),(x1,z0),(x1,z1),(x0,z1)]
    def tile(x0,x1,z0,z1,mat,top=.02,reg=OUT,g=.010,b=.010):
        p=clip(ch(x0+g,x1-g,z0+g,z1-g),reg)
        if p:k.prism(mat,[b2(q) for q in p],top-.07,top,b)
        return p
    # shaped upper bridge deck: strips clipped by the outline, minus the well
    slab(k,'floor',[p for p in clip(ch(-15,-8.62,-6,6),OUT)],WELL,.02,-.46)
    i=0
    for nm,a,b,c,d in ROOMS:
        if nm in('bridge','hall','bath'):continue
        a=max(a,-8.6);b=min(b,14.);c=max(c,-5);d=min(d,5);nx=max(1,round((b-a)/1.02));nz=max(1,round((d-c)/1.02));sx,sz=(b-a)/nx,(d-c)/nz;used=set()
        for ix in range(nx):
            for iz in range(nz):
                if (ix,iz) in used:continue
                w=2 if ix+1<nx and (ix+1,iz) not in used and rg.random()<.38 else 1
                for q in range(w):used.add((ix+q,iz))
                mat={'core':'floor2','cargo':'floor2' if (ix+iz)%3 else 'floor','shop':'floor','command':'floor'}.get(nm,'floor')
                if nm=='command' and rg.random()<.18:mat='floor2'
                x0,x1,z0,z1=a+ix*sx,a+(ix+w)*sx,c+iz*sz,c+(iz+1)*sz;p=tile(x0,x1,z0,z1,mat)
                if p and rg.random()<.8:
                    for X in(x0+.07,x1-.07):
                        for Z in(z0+.07,z1-.07):
                            if len(clip(ch(X-.03,X+.03,Z-.03,Z+.03),OUT))>3:k.bolt((X,-Z,.02),.011)
    # corridor: lit service trench under a real grating
    hx0,hx1=-4.25,13.9
    k.box('black',((hx0+hx1)/2,0,-.42),(hx1-hx0,.86,.04))
    for y in(-.43,.43):k.box('gun',((hx0+hx1)/2,y,-.2),(hx1-hx0,.03,.42))
    for y,r,m in((-.27,.055,'copper'),(-.12,.035,'black'),(.02,.05,'steel'),(.17,.03,'copper'),(.29,.045,'black')):k.cyl(m,((hx0+hx1)/2,y,-.30),r,hx1-hx0,'x',14)
    for y in(-.40,.40):k.box('L_amberUnder',((hx0+hx1)/2,y,-.10),(hx1-hx0-.2,.012,.02),.002)
    x=hx0
    while x<hx1-.1:
        w=min(1.02,hx1-x)
        for s in(-1,1):k.box('gun',(x+w/2,s*.40,.0),(w-.012,.05,.05),.008)
        for e in(x+.025,x+w-.025):k.box('gun',(e,0,.0),(.035,.80,.05),.006)
        for q in range(9):k.box('grate',(x+w/2,-.34+q*.085,.004),(w-.05,.012,.036),.002)
        for q in range(1,6):k.box('grate',(x+w*q/6,0,-.004),(.012,.76,.03),.002)
        for s in(-1,1):tile(x,x+w,(.43 if s>0 else -1.2),(1.2 if s>0 else -.43),'floor' if int((x-hx0)/1.02)%2 else 'floor2')
        x+=1.02
    q=hx0+.35
    while q<hx1-.3:
        for s in(-1,1):k.box('yellow',(q+.18,s*.56,.024),(.36,.055,.010),.002)
        q+=.72
    # lower bridge deck, dark and glossy so the screens mirror in it
    for ix in range(5):
        for iz in range(8):
            x0=-14.3+ix*.82;z0=-3.2+iz*.8;tile(x0,x0+.82,z0,z0+.8,'deckblue',-.455,WELLC,.007)
    # rim light in the well
    for i in range(len(WELL)):
        a,b=WELL[i],WELL[(i+1)%len(WELL)]
        if a[0]==-8.95 and b[0]==-8.95:continue
        v=Vector((b[0]-a[0],-(b[1]-a[1])));L=v.length;M=Matrix.Translation(((a[0]+b[0])/2,-(a[1]+b[1])/2,0))@Matrix.Rotation(math.atan2(v.y,v.x),4,'Z');k.push(M);k.box('trim',(0,0,.035),(L,.07,.04),.01);k.box('L_blueUnder',(0,.045,-.03),(L*.97,.012,.02),.002);k.pop()
    # hazard outline in cargo
    def haz(x0,z0,x1,z1,w=.09):
        L=math.hypot(x1-x0,z1-z0);n=int(L/.16);a=math.atan2(-(z1-z0),x1-x0)
        for i in range(n):
            t=(i+.5)/n;k.box('yellow' if i%2 else 'black',(x0+(x1-x0)*t,-(z0+(z1-z0)*t),.0235),(L/n-.004,w,.008),.001,rot=Matrix.Rotation(a,4,'Z'))
    haz(9.1,1.62,13.6,1.62);haz(6.55,2.78,10.5,2.78);haz(1.85,-1.72,6.2,-1.72)
def hull(k,seed=9):
    rg=random.Random(seed);k.g='船殼外側';n=len(OUT)
    cx=sum(p[0] for p in OUT)/n
    ins=lambda d:[(p[0]*(1-d/14),p[1]*(1-d/5)) for p in OUT]
    low=ins(1.15);mid=ins(.0)
    for i in range(n):
        a,b=OUT[i],OUT[(i+1)%n];v=Vector((b[0]-a[0],-(b[1]-a[1])));L=v.length;ang=math.atan2(v.y,v.x);M=Matrix.Translation(((a[0]+b[0])/2,-(a[1]+b[1])/2,0))@Matrix.Rotation(ang,4,'Z');k.push(M);m=max(1,round(L/1.55));s=L/m
        # which local side is outside
        out=1 if (M@Vector((0,1,0))-Vector((cx,0,0))).length>(M@Vector((0,-1,0))-Vector((cx,0,0))).length else -1
        k.box('dark',(0,-out*.02,-.33),(L+.12,.30,.62),.01)
        for j in range(m):
            x=-L/2+s*(j+.5);c=['hull','wall2','hull','hull','wall2','red'][(j+i)%6] if m>2 else 'hull'
            k.box(c,(x,out*.17,-.30),(s-.022,.12,.50),.03);k.box('hull' if j%3 else 'wall2',(x,out*.10,.0),(s-.022,.28,.075),.02)
            for q in(-1,1):k.bolt((x+q*(s/2-.1),out*.232,-.14),.022,'y' if out>0 else '-y');k.bolt((x+q*(s/2-.1),out*.232,-.46),.022,'y' if out>0 else '-y')
            if c=='wall2':
                for q in range(4):k.box('black',(x,out*.235,-.18-q*.07),(s*.55,.02,.032),.004)
            if j%4==2:k.box('black',(x,out*.24,-.30),(.52,.04,.13),.012);k.box('L_warm',(x,out*.263,-.30),(.42,.012,.055),.003)
        # belly plates
        for j in range(m):
            x=-L/2+s*(j+.5);k.box('wall2' if (j+i)%3 else 'dark',(x,-out*.33,-1.0),(s-.03,.10,1.12),.03,rot=Matrix.Rotation(-out*.72,4,'X'))
        k.cyl('gun',(0,out*.09,-.63),.07,L,'x',16);k.cyl('copper',(0,-out*.02,-.72),.035,L,'x',12);k.pop()
    k.prism('dark',[b2(p) for p in ins(1.25)],-1.75,-.7,.02)
    # stern: manoeuvring thrusters
    for z in(-2.4,0,2.4):
        for h in(-.42,):
            k.lathe('gun',[(.0,0),(.20,0),(.24,.10),(.33,.34),(.30,.34),(.20,.12),(0,.10)],Matrix.Translation((14.12,-z,h))@Matrix.Rotation(math.pi/2,4,'Y'),40);k.cyl('L_thrust',(14.25,-z,h),.17,.02,'x',32)
