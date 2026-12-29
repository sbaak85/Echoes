# Furniture: the draft's own parts re-surfaced, plus the pieces that needed proper modelling, plus lived-in clutter.
import math,random,os,bpy
TEX=os.path.join(os.path.dirname(os.path.abspath(__file__)),'textures')
import numpy as np
from mathutils import Matrix,Vector
from kit import C,CI
RZ=lambda a:Matrix.Rotation(a,4,'Z');TR=lambda x,y,z:Matrix.Translation((x,y,z))
ALI={'cyan':'L_cyan','amber':'L_amber','glass':'window','glassclear':'shower','sofa-upholstery':'leather','sofa-base':'leatherD','sofa-welt':'welt','tool-brushed-steel':'brushed','tool-red-rubber':'red','tool-blue-rubber':'mat','tool-yellow-grip':'yellow','workbench-mat':'mat','bath-tile':'tile','bath-ceramic':'ceramic','bath-rubber':'rubber','bath-mirror':'mirror','bunk-mattress':'mattress','chemical-tank':'tank','chemical-band':'yellow','forklift-yellow':'yellow','forklift-tyre':'tyre','forklift-seat':'seat','lamp-command':'L_white','lamp-galley':'L_warm','lamp-workshop':'L_white','lamp-reactor':'L_redGlow','lamp-cargo':'L_amber','bridge-recess-floor':'dark','dark':'slate','black':'inkpad'}
CHAIR=.9;TABLE=(-1.05,3.12,.9)   # chairs, and the dining table (x, y, size) with everything on it
def small(k):x,y,s=TABLE;k.push(TR(x,y,0)@Matrix.Scale(s,4)@TR(-x,-y,0))
def cname(p):return '設備｜'+{'bay':'駕駛艙機電','':'固定構件'}.get(p,p)
def importdraft(k,d,mdraft):
    rg=random.Random(3);sc=[]
    for it in d['items']:
        if it['k'] in('wall','door'):continue
        M=C@Matrix(np.array(it['m']).reshape(4,4).T.tolist())@CI;t=M.translation;x,z=t.x,-t.y;prop=it.get('prop','');k.g=cname(prop)
        if it['k']=='monitor':sc.append((M,it,prop));continue
        if it['k']=='chair':k.push(M@Matrix.Scale(CHAIR,4));chair(k,'pilot' if prop=='駕駛座椅' else 'work');k.pop();continue
        m=it['mat'];mat='viewport' if it.get('name')=='bridge-observation-window' else ALI.get(m,m);bow=not prop and it.get('tag')!='bridge'
        if bow:
            if z>.9 and x<-8 and t.z>.5 and it.get('name')!='x' and it.get('tag')!='ship':continue      # front-left hull is cut away
            if abs(z)>4.3 and z>0:continue
            if it['k']=='box' and it.get('tag')=='ship' and -11<x<-8:k.g='甲板'
            elif t.z>1. and x<-8.5:k.g='W_船頭艙壁'
            else:k.g='W_肋柱' if it['k']=='box' and it['s'][1]>1.7 else '固定構件'
        if m=='glassclear' and it.get('t')=='ConeGeometry':continue
        if prop=='航圖全息圓桌' and it['k']=='mesh' and it['t'] in('CylinderGeometry','TorusGeometry') and math.hypot(x+6.5,z)<.3:continue
        if prop=='航圖全息圓桌' and it['k']=='box' and t.z>.9:continue
        if prop=='反應爐總成' and it['k']=='mesh' and abs(z+3.2)<.05 and it['t'] in('CylinderGeometry','TorusGeometry'):continue
        if prop=='反應爐總成' and it['k']=='box' and m=='yellow' and it['s'][0]==.08:continue
        if prop=='反應爐總成' and m=='steel':mat='gun'
        if prop=='餐飲艙料理台' and m=='cream':mat='counter' if it.get('s',[0,9])[1]<.2 else 'panel'
        if prop=='餐飲艙料理台' and m=='trim' and it.get('s',[0,0,0])[2]>.8:mat='counter'
        if prop=='餐桌與沙發' and m=='cream':mat='counter'
        if prop=='工作台與工具牆' and m=='cream' and it.get('s',[0])[0]>1:mat='counter'
        if prop=='貨櫃堆疊' and m=='olive':mat=rg.choice(['olive','olive','wall2'])
        if prop=='貨櫃堆疊' and m=='steel' and it.get('s',[0,0])[1]>.3:mat='panel'
        # the old flat wash basin is drawn into a group that is thrown away, so every other part keeps its own paint tone
        if prop=='浴室衛生設備' and abs(z-2.27)<.05 and -3.7<x<-3.55 and t.z<1.1 and (m in('dark','black') or m=='steel' or m=='bath-ceramic'):k.g='_drop'
        table=prop=='餐桌與沙發' and it['k']=='mesh' and it['t']=='CylinderGeometry' and math.hypot(x-TABLE[0],-z-TABLE[1])<.5
        if table:small(k)
        if it['k']=='box':
            w,h,dd=it['s'];s=(w,dd,h)
            if m=='blanket':continue
            if m=='bunk-mattress':k.push(M);k.rbox('mattress',(0,0,.01),(w,dd,h+.03),.07);k.pop();continue
            if prop=='休息艙床鋪' and m=='cream' and h==.16:continue
            if m=='steel' and prop=='休息艙床鋪' and w==1.07:mat='gun'
            k.push(M);k.box(mat,(0,0,0),s,.016 if min(s)>.09 else None);k.pop()
        else:
            g=d['geos'][it['g']];v=np.array(g['p']).reshape(-1,3);v=np.stack([v[:,0],-v[:,2],v[:,1]],1)
            if it['t']=='CylinderGeometry':
                r=float(np.abs(v[:,0]).max());h=float(np.ptp(v[:,2]));k.push(M);k.cyl(mat,(0,0,0),r,h,'z',48 if r>.1 else 20,.018 if r>.12 else None);k.pop()
            elif it['t']=='PlaneGeometry':k.push(M);pegboard(k);k.pop()
            elif it['t']=='BufferGeometry':
                uv=np.array(g['uv']).reshape(-1,2);k.raw('scr_CARGO',v,g['i'],M,[(1-u[0],u[1]) for u in uv],False,.5)
            else:k.raw(mat,v,g['i'] if g['i'] else list(range(len(v))),M)
        if table:k.pop()
    fl=iter(['scr_FLIGHT','scr_FLIGHT2','scr_FLIGHT3']*9)
    for M,it,prop in sc:
        if it['caption']=='MAP':continue
        k.g=cname(prop);k.push(M);s={'FLIGHT':None}.get(it['caption'],'scr_'+it['caption']) or next(fl);monitor(k,it['w'],it['h'],s);k.pop()
def monitor(k,w,h,tex):
    k.box('black',(0,.02,0),(w+.12,.09,h+.12),.02);k.box('gun',(0,.09,0),(w*.6,.08,h*.6),.02)
    for s in(-1,1):k.box('gun',(s*(w/2+.045),-.03,0),(.035,.05,h+.10),.008);k.box('gun',(0,-.03,s*(h/2+.045)),(w+.12,.05,.035),.008)
    k.quad(tex,TR(0,-.032,0)@Matrix.Rotation(math.pi/2,4,'X'),w,h);k.box('L_green',(w*.42,-.058,-h/2-.045),(.03,.006,.01),.001)
def pegboard(k):
    k.push(Matrix.Rotation(math.pi/2,4,'X'))
    k.box('wall2',(0,0,.0),(3.76,1.10,.012),.003)
    for i in range(46):
        for j in range(13):k.cyl('black',(-1.82+i*.081,-.50+j*.083,.0065),.012,.002,'z',8,0)
    k.pop()
def chair(k,kind):
    k.lathe('gun',[(0,0),(.36,0),(.36,.03),(.30,.07),(.12,.09),(.10,.13),(0,.13)],Matrix(),40)
    for a in range(6):k.bolt((.32*math.cos(a*1.047),.32*math.sin(a*1.047),.05),.018)
    k.cyl('brushed',(0,0,.34),.055,.45,'z',24);k.cyl('black',(0,0,.22),.085,.20,'z',24)
    k.box('gun',(0,0,.60),(.50,.52,.07),.02);sh='white' if kind=='pilot' else 'gun';w=.60 if kind=='pilot' else .52
    k.rbox(sh,(0,0,.665),(w+.06,.64,.10),.045);k.rbox('seat',(0,-.02,.745),(w-.04,.56,.13),.06)
    tilt=Matrix.Rotation(-.16,4,'X');k.push(TR(0,.27,.74)@tilt)
    k.rbox(sh,(0,.07,.40),(w+.06,.10,.86),.05);k.rbox('seat',(0,-.01,.24),(w-.12,.11,.42),.05);k.rbox('seat',(0,-.01,.60),(w-.16,.11,.26),.05)
    for s in(-1,1):k.rbox('seat',(s*(w/2-.02),-.03,.34),(.10,.15,.62),.045)
    k.rbox('seat',(0,-.01,.92),(.32,.13,.20),.06);k.box('brushed',(-.08,.06,.84),(.02,.02,.14));k.box('brushed',(.08,.06,.84),(.02,.02,.14))
    if kind=='pilot':
        for s in(-1,1):k.box('orange',(s*.12,-.075,.36),(.035,.01,.66),.003)
        k.box('brushed',(0,-.085,.12),(.09,.02,.07),.006)
    k.pop()
    for s in(-1,1):
        k.box('gun',(s*(w/2+.07),.10,.80),(.05,.07,.28),.01);k.rbox('black',(s*(w/2+.07),-.02,.96),(.10,.46,.06),.025)
        if kind=='pilot':k.box('dark',(s*(w/2+.07),-.20,1.0),(.09,.12,.03),.008);k.box('L_cyan' if s>0 else 'L_amber',(s*(w/2+.07),-.20,1.018),(.05,.05,.004),.001);k.cyl('black',(s*(w/2+.07),-.10,1.04),.017,.10,'z',14)
def holotable(k):
    k.g=cname('航圖全息圓桌');k.push(TR(-6.5,0,0)@Matrix.Diagonal((.798,.798,.9025,1)))   # table size
    k.lathe('dark',[(0,.02),(.95,.02),(.95,.10),(.80,.16),(.62,.22),(.56,.60),(.70,.74),(1.12,.80),(1.12,.70)],Matrix(),64)
    k.lathe('steel',[(1.05,.74),(1.26,.78),(1.30,.84),(1.30,.93),(1.22,1.0),(1.09,1.0),(1.07,.965),(0,.965)],Matrix(),96)
    k.ring('L_cyan',(0,0,.905),1.303,.011);k.ring('L_cyan',(0,0,.985),1.075,.010);k.ring('L_blueUnder',(0,0,.13),.93,.016)
    n=96;vs=[(1.06*math.cos(i/n*math.tau),1.06*math.sin(i/n*math.tau),.972) for i in range(n)];k.put('scr_HOLO',vs,[tuple(range(n))],.5,[(.5+.5*math.cos(i/n*math.tau),.5+.5*math.sin(i/n*math.tau)) for i in range(n)])
    for i in range(8):
        a=i/8*math.tau+.39;k.push(RZ(a)@TR(1.22,0,1.0));k.box('gun',(0,0,.035),(.20,.42,.10),.02);k.box('black',(-.01,0,.088),(.13,.34,.012),.003)
        if i%2:k.quad('scr_MAP',TR(-.01,0,.096)@RZ(math.pi/2),.30,.12)
        else:
            for q in range(5):
                for r in range(2):k.box(['L_cyan','trim','L_amber','trim','L_cyan'][(q+r+i)%5],(-.04+r*.06,-.13+q*.065,.099),(.035,.042,.012),.004)
        for s in(-1,1):k.bolt((.07,s*.18,.085),.014)
        k.pop();k.push(RZ(a));k.box('gun',(.80,0,.42),(.10,.09,.62),.02,rot=Matrix.Rotation(-.35,4,'Y'));k.pop()
    # projection: a small planet, its orbits and a few route markers
    rg=random.Random(4);k.g='全息投影';z=1.62
    for R,tx,ty in((.30,.35,.1),(.44,-.25,.3),(.60,.12,-.22)):
        Q=TR(0,0,z)@Matrix.Rotation(tx,4,'X')@Matrix.Rotation(ty,4,'Y');k.sweep('L_holo',[Q@Vector((R*math.cos(i/80*math.tau),R*math.sin(i/80*math.tau),0)) for i in range(80)],.0035,6,.5,True);a=rg.random()*6.28;c=Q@Vector((R*math.cos(a),R*math.sin(a),0));sphere(k,'L_holo',c,.022)
    for i in range(9):
        t=-1.2+i*.3;R=.17*math.cos(t);k.sweep('L_holo',[Vector((R*math.cos(j/48*math.tau),R*math.sin(j/48*math.tau),z+.17*math.sin(t))) for j in range(48)],.0024,5,.5,True)
    for i in range(6):
        Q=TR(0,0,z)@RZ(i*math.pi/6)@Matrix.Rotation(math.pi/2,4,'X');k.sweep('L_holo',[Q@Vector((.17*math.cos(j/48*math.tau),.17*math.sin(j/48*math.tau),0)) for j in range(48)],.0020,5,.5,True)
    k.pop()
def sphere(k,mat,c,r,seg=16):k.lathe(mat,[(r*math.sin(i/8*math.pi),-r*math.cos(i/8*math.pi)) for i in range(9)],Matrix.Translation(c),seg)
def reactor(k):
    k.g=cname('反應爐總成');k.push(TR(4,3.2,1.26)@Matrix.Rotation(math.pi/2,4,'Y'))  # local z runs aft along the ship
    pr=[(0,-1.62),(.70,-1.62),(.80,-1.56),(.98,-1.50)];z=-1.50
    segs=[('s',.34),('g',.09),('s',.30),('g',.09),('s',.46),('g',.09),('s',.46),('g',.09),('s',.30),('g',.09),('s',.34)]
    k.lathe('reactor',pr,Matrix(),96)
    for t,w in segs:
        w*=3.0/2.65
        if t=='s':
            k.lathe('reactor',[(.93,z),(1.0,z+.03),(1.0,z+w-.03),(.93,z+w)],Matrix(),96)
            for i in range(24):
                a=i/24*math.tau
                if w>.4 and i%3==0:k.push(RZ(a)@TR(1.0,0,z+w/2));k.box('gun',(.012,0,0),(.035,.17,w*.66),.01);k.pop()
                k.push(RZ(a)@TR(1.0,0,z+.06));k.bolt((0,0,0),.014,'x');k.pop()
        else:
            k.cyl('L_coreHot',(0,0,z+w/2),.915,w,'z',96,0);k.ring('gun',(0,0,z),.975,.030);k.ring('gun',(0,0,z+w),.975,.030)
            for i in range(20):k.push(RZ(i/20*math.tau)@TR(.955,0,z+w/2));k.box('gun',(0,0,0),(.05,.055,w),.008);k.pop()
        z+=w
    # aft end: nested plates around a burning core
    k.lathe('reactor',[(1.0,z-.01),(1.05,z+.02),(1.05,z+.13),(.97,z+.17),(.86,z+.17),(.84,z+.10),(0,z+.10)],Matrix(),96)
    k.ring('L_coreHot',(0,0,z+.125),.80,.022);k.lathe('gun',[(.74,z+.10),(.74,z+.16),(.60,z+.19),(.44,z+.19),(.40,z+.12),(0,z+.12)],Matrix(),72)
    k.cyl('L_coreHot',(0,0,z+.125),.385,.02,'z',64,0)
    for i in range(8):k.push(RZ(i/8*math.tau));k.box('gun',(.29,0,z+.15),(.24,.05,.05),.012);k.box('trim',(.93,0,z+.185),(.10,.09,.05),.012);k.box('L_redGlow',(.67,0,z+.183),(.10,.030,.012),.002);k.pop()
    k.lathe('brushed',[(0,z+.24),(.11,z+.24),(.16,z+.20),(.16,z+.12)],Matrix(),40)
    k.lathe('gun',[(1.0,-1.52),(1.05,-1.50),(1.05,-1.38),(1.0,-1.36)],Matrix(),96)
    k.pop()
    # feed lines over the shoulder of the drum, tied to the rear wall
    for x,r,m in((2.75,.075,'copper'),(3.6,.055,'steel'),(4.45,.075,'copper'),(5.2,.055,'steel')):
        k.tube(m,[(x,3.55,2.18),(x,3.9,2.42),(x,4.62,2.42)],r,16,.16);k.cyl('gun',(x,3.52,2.17),r*1.7,.10,'z',24)
def cloth(k,mat,w,l,c,sd):  # a slept-under blanket: broad swells, sharp creases, edges falling over the mattress
    from mathutils import noise
    nx,ny=44,72;vs=[];fs=[]
    for j in range(ny+1):
        for i in range(nx+1):
            u,v=i/nx*2-1,j/ny*2-1;x,y=u*w/2,v*l/2;p=Vector((x*1.5+sd,y*1.1,sd*.7));warp=noise.noise(p*1.2)*.9
            cr=1-abs(noise.noise(Vector((x*2.1+warp+sd,y*3.6-warp*1.4,3.1))))*2.6;cr=max(0,cr)**3;fall=max(0,(abs(u)-.90)/.10)**2*.13+max(0,(v-.95)/.05)**2*.10
            z=.020*noise.noise(p*2.2)+.030*cr*(1-max(0,abs(u)-.8)*3)-fall;vs.append((c[0]+x*(1-.012*fall*10),c[1]+y,c[2]+z))
    for j in range(ny):
        for i in range(nx):a=j*(nx+1)+i;fs.append((a,a+1,a+nx+2,a+nx+1))
    k.put(mat,vs,fs)
def softs(k):
    rg=random.Random(8);k.g=cname('休息艙床鋪')
    for s in(-1,1):
        x=1.25+s*1.32
        for y,mt in((.35,'blanket'),(1.45,'blanket' if s<0 else 'blanket2')):
            top=y+.235
            k.push(TR(x,-3.23,top));cloth(k,mt,1.03,1.74,(0,.33,.085),x*7+y);k.rbox(mt,(0,-.40,.075),(1.01,.34,.07),.034);k.rbox('white',(0,-.60,.05),(.98,.12,.05),.024)
            k.rbox('pillow',(rg.uniform(-.06,.06),-1.02,.10),(.70,.42,.17),.082,5,rot=RZ(rg.uniform(-.12,.12)));k.pop()
def clutter(k):
    rg=random.Random(21)
    def mug(x,y,z,m='white'):k.lathe(m,[(0,0),(.036,0),(.040,.01),(.042,.10),(.036,.10),(.034,.02),(0,.02)],TR(x,y,z),24);k.sweep(m,[Vector((x+.04+.028*math.sin(t/8*3.14),y,z+.022+.058*t/8)) for t in range(9)],.007,8)
    def tablet(x,y,z,a,t='scr_MAP'):k.push(TR(x,y,z)@RZ(a));k.box('black',(0,0,.008),(.26,.18,.014),.005);k.quad(t,TR(0,0,.0162),.235,.155);k.pop()
    def paper(x,y,z,a,n=1):
        for i in range(n):k.push(TR(x+rg.uniform(-.02,.02),y+rg.uniform(-.02,.02),z+.0015*i)@RZ(a+rg.uniform(-.25,.25)));k.box('paper',(0,0,.001),(.21,.29,.0012),0);k.pop()
    def book(x,y,z,a,m,h=.03):k.push(TR(x,y,z)@RZ(a));k.box(m,(0,0,h/2),(.16,.22,h),.004);k.box('paper',(.004,0,h/2),(.158,.212,h*.72),.001);k.pop()
    def bottle(x,y,z,m='liquid',h=.24):k.lathe(m,[(0,0),(.036,0),(.038,.01),(.038,h*.62),(.014,h*.82),(.014,h),(0,h)],TR(x,y,z),20);k.cyl('orange',(x,y,z+h),.017,.02,'z',16)
    def plant(x,y,z,s=1):
        k.lathe('white',[(0,0),(.07*s,0),(.095*s,.13*s),(.085*s,.13*s),(.08*s,.11*s),(0,.11*s)],TR(x,y,z),28)
        for i in range(16):
            a=i*2.4;e=rg.uniform(.35,1.15);L=rg.uniform(.13,.24)*s;p=[Vector((x,y,z+.11*s))+Vector((math.cos(a)*math.sin(e*t)*L*t*1.4,math.sin(a)*math.sin(e*t)*L*t*1.4,math.cos(e*t)*L*t*1.5)) for t in(0,.35,.7,1)];w=Vector((-math.sin(a),math.cos(a),0))*.022*s
            v=[p[0]-w*.3,p[0]+w*.3,p[1]-w,p[1]+w,p[2]-w*.85,p[2]+w*.85,p[3]];k.put('leaf',v,[(0,1,3,2),(2,3,5,4),(4,5,6)])
    def cable(pts,m='black',r=.012):k.tube(m,pts,r,8,.10)
    def extinguisher(x,y,z,ax):k.cyl('red',(x,y,z+.26),.075,.44,'z',28,.03);k.cyl('black',(x,y,z+.52),.03,.08,'z',16);k.box('black',(x,y,z+.57),(.12,.03,.03),.008);cable([(x,y,z+.54),(x+.09,y,z+.50),(x+.09,y,z+.22)],'black',.012);k.box('trim',(x,y,z+.30),(.17,.17,.03),.004)
    def firstaid(x,y,z,face):k.push(TR(x,y,z)@RZ(face));k.box('white',(0,-.05,0),(.34,.10,.26),.02);k.box('red',(0,-.103,0),(.13,.006,.04),.001);k.box('red',(0,-.103,0),(.04,.006,.13),.001);k.pop()
    k.g='生活雜物'
    # galley
    small(k);mug(-.95,2.95,1.025,'orange');mug(-1.22,3.42,1.025);tablet(-1.02,3.32,1.022,.5,'scr_NAV');k.pop();plant(-3.6,4.42,1.158,1.15);bottle(-3.75,2.15,1.158);bottle(-3.62,2.05,1.158,'olive',.2);small(k);k.lathe('ceramic',[(0,0),(.06,0),(.13,.07),(.12,.07),(.05,.015),(0,.015)],TR(-1.1,2.78,1.022),32)
    for i,c in enumerate(('orange','leaf','red')):sphere(k,c,(-1.1+.045*math.cos(i*2.1),2.78+.045*math.sin(i*2.1),1.075),.036)
    k.pop()
    k.lathe('brushed',[(0,0),(.12,0),(.13,.02),(.13,.14),(.12,.14),(.12,.02),(0,.02)],TR(-2.87,4.31,1.215),36);k.box('black',(-2.70,4.18,1.33),(.22,.03,.02),.006,rot=RZ(-.8));k.rbox('towel',(-3.13,2.6,.80),(.03,.26,.34),.012)
    for i in range(4):k.cyl(['white','cream','orange','white'][i],(-3.8,3.55+i*.115,1.21),.042,.10,'z',20)
    k.box('panel',(-1.15,4.66,1.78),(1.5,.30,.06),.012)
    for i in range(9):k.box(rg.choice(['cream','olive','red','white','orange','mat']),(-1.78+i*.16,4.66,1.81+.09),(.10,.14,rg.uniform(.13,.2)),.012)
    k.box('L_warm',(-1.15,4.55,1.742),(1.3,.03,.012),.002)
    k.rbox('leather',(-.05,3.95,1.02),(.34,.13,.34),.06,rot=RZ(.7));k.rbox('blanket',(-1.35,4.33,1.0),(.36,.13,.34),.06,rot=RZ(.12))
    # command room
    tablet(-6.0,3.95,1.15,.3);mug(-7.45,3.85,1.15,'red');paper(-5.35,3.95,1.145,.3,3)
    k.push(TR(-6.55,3.1,0)@Matrix.Scale(CHAIR,4)@TR(6.55,-3.1,0));k.rbox('blanket2',(-6.52,3.33,1.33),(.40,.06,.46),.028);k.pop()
    # workshop
    k.g='生活雜物';paper(9.05,4.0,1.175,.2,4);mug(11.0,4.35,1.175,'yellow');bottle(12.1,4.42,1.175,'orange',.16)
    for i in range(7):k.cyl('brushed',(10.3+rg.uniform(-.25,.25),4.0+rg.uniform(-.2,.2),1.185),rg.uniform(.012,.03),.02,'z',rg.choice([6,16]))
    k.box('steel',(9.7,4.02,1.21),(.34,.22,.06),.008)
    for i in range(12):k.box(rg.choice(['copper','L_green','black','yellow']),(9.58+(i%4)*.08,3.95+(i//4)*.07,1.245),(.04,.03,.02),.003)
    cable([(9.86,4.1,1.22),(10.0,4.2,1.19),(10.05,4.46,1.19)],'red',.008);k.box('black',(8.35,2.05,.05),(1.3,.8,.02),.006)
    for x,y,a in((13.1,2.2,.3),(8.3,2.25,.1)):k.box('red',(x,y,.20),(.52,.24,.24),.02,rot=RZ(a));k.box('dark',(x,y,.33),(.54,.26,.03),.01,rot=RZ(a));k.tube('brushed',[(x-.14*math.cos(a),y-.14*math.sin(a),.34),(x-.14*math.cos(a),y-.14*math.sin(a),.42),(x+.14*math.cos(a),y+.14*math.sin(a),.42),(x+.14*math.cos(a),y+.14*math.sin(a),.34)],.013,10,.04)
    k.tyre=None
    for i in range(4):k.ring('black',(9.4,1.75,.05+i*.035),.24-.008*i,.018)
    # quarters
    k.box('blanket2',(1.25,-2.75,.028),(1.0,2.0,.014),.004)
    for y in(-1.82,-3.68):k.box('cream',(1.25,y,.036),(1.0,.05,.004),.001)
    for s in(-1,1):k.rbox('rubber',(1.02+s*.075,-3.35,.075),(.11,.28,.07),.03,rot=RZ(s*.08))
    k.rbox('olive',(1.72,-3.95,.19),(.62,.30,.30),.12,5,rot=RZ(.5));k.tube('black',[(1.55,-4.05,.32),(1.62,-3.98,.42),(1.82,-3.87,.42),(1.90,-3.83,.32)],.014,8)
    book(1.05,-4.5,1.578,.3,'red');book(1.06,-4.51,1.608,.1,'mat',.025);mug(1.45,-4.45,1.575,'white');plant(1.72,-4.55,1.575,.8)
    tablet(2.6,-3.0,1.80,1.2);k.rbox('white',(-.2,-2.6,.72),(.30,.36,.05),.02,rot=RZ(.2))
    for i in range(4):
        k.push(TR(-.72,-2.3-.30*i+.1*(i%2),1.98-.16*(i%2))@RZ(math.pi/2)@Matrix.Rotation(math.pi/2,4,'X')@RZ(rg.uniform(-.1,.1)));k.quad(f'photo_{i}',Matrix(),.20,.15);k.pop()
    # wash room
    k.rbox('towel',(-1.05,-2.65,1.15),(.05,.42,.60),.02);k.rbox('white',(-3.945,-2.60,1.056),(.06,.10,.035),.015);bottle(-3.945,-1.90,1.04,'white',.15);bottle(-3.945,-2.01,1.04,'liquid',.12)
    # cargo
    paper(4.1,-2.9,1.17,1.2,2);mug(4.05,-3.95,1.17,'orange');tablet(5.3,-4.3,1.17,.1)
    for x,z in((8.6,1.82),(8.2,1.78)):k.cyl('gun',(x,-z+.0,.30),.15,.56,'z',28,.02)
    for (x,y,m) in((13.55,-1.75,'orange'),(13.35,-1.62,'orange')):k.lathe(m,[(.18,.02),(.18,.05),(.13,.06),(.035,.50),(0,.50)],TR(x,y,.0),28);k.cyl('white',(x,y,.30),.092,.09,'z',28,.0,r2=.074)
    # corridor and doors
    extinguisher(-4.02,1.05,.02,0);extinguisher(5.72,-1.02,.02,0);firstaid(2.0,1.07,1.45,0);firstaid(-7.6,-4.80,1.5,math.pi)
    cable([(6.2,.9,.035),(6.8,.72,.035),(7.2,.95,.035),(7.75,1.02,.035)],'orange',.016)
    k.box('white',(-7.9,-4.45,.25),(.42,.36,.46),.03);k.box('orange',(-7.9,-4.262,.30),(.30,.01,.07),.002);k.rbox('orange',(-8.15,-SUIT,1.25),(.10,.46,.62),.045);sphere(k,'white',(-8.15,-SUIT,1.74),.155,28);k.rbox('window',(-8.06,-SUIT,1.75),(.14,.22,.17),.06)
SUIT=4.28   # where the space suit hangs (plan z)
def basin(k):   # wash basin: one piece of ceramic, bowl sunk into the cabinet
    k.g=cname('浴室衛生設備');state=k.rng.getstate();n=10;cx,cy=-3.64,-2.27;bx=-3.605
    def loop(x,hx,hy,r,z):return [(x+sx*(hx-r)+r*math.cos(a),cy+sy*(hy-r)+r*math.sin(a),z) for q,(sx,sy) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))) for a in [(q+i/n)*math.pi/2 for i in range(n+1)]]
    L=[loop(cx,.38,.47,.035,.94),loop(cx,.38,.47,.035,1.028),loop(cx,.376,.466,.033,1.037),loop(cx,.368,.458,.03,1.04),loop(bx,.262,.322,.085,1.04),loop(bx,.254,.314,.083,1.036),loop(bx,.248,.308,.082,1.024),loop(bx,.232,.292,.085,.93),loop(bx,.215,.275,.09,.875),loop(bx,.185,.245,.09,.853),loop(bx,.05,.05,.049,.843)]
    m=len(L[0]);vs=[p for l in L for p in l];fs=[(j*m+i,j*m+(i+1)%m,(j+1)*m+(i+1)%m,(j+1)*m+i) for j in range(len(L)-1) for i in range(m)]+[tuple((len(L)-1)*m+i for i in range(m))]
    k.put('ceramic',vs,fs);k.ring('brushed',(bx,cy,.846),.040,.007);k.cyl('black',(bx,cy,.846),.034,.006,'z',24,0)
    k.box('dark',(-3.67,cy,.565),(.65,.87,.49))
    for s in(-1,1):k.box('dark',(-3.67,cy+s*.42,.875),(.65,.03,.14),.004);k.box('dark',(-3.67+s*.31,cy,.875),(.03,.87,.14),.004)
    k.rng.setstate(state)
def screenwall(k):   # six panels showing one picture, on the wall between bridge and command room
    k.g=cname('系統螢幕牆');state=k.rng.getstate();w,h=1.52,.88;k.push(TR(-8.6,-3.02,1.33)@RZ(math.pi/2))   # looks towards the star table
    k.box('gun',(0,-.262,0),(w+.10,.09,h+.10),.02);k.box('black',(0,-.309,0),(w+.03,.012,h+.03),.004);k.quad('scr_WALL',TR(0,-.3165,0)@Matrix.Rotation(math.pi/2,4,'X'),w,h)
    for x in(-w/6,w/6):k.box('black',(x,-.317,0),(.010,.006,h),.001)
    k.box('black',(0,-.317,0),(w,.006,.010),.001)
    for s in(-1,1):k.box('gun',(s*(w/2+.035),-.315,0),(.035,.035,h+.10),.008);k.box('gun',(0,-.315,s*(h/2+.035)),(w+.10,.035,.035),.008)
    for sx in(-1,1):
        for z in(-1,1):k.bolt((sx*(w/2+.035),-.334,z*(h/2+.035)),.012,'-y')
        k.tube('black',[(sx*.5,-.25,h/2+.04),(sx*.5,-.20,h/2+.32)],.016,8)
    k.box('L_cyanSoft',(0,-.285,-h/2-.062),(w*.9,.02,.012),.002);k.box('L_green',(w/2-.05,-.335,-h/2-.035),(.03,.006,.01),.001);k.pop();k.rng.setstate(state)
def marks(k):
    k.g='標示'
    def fl(n,x,y,w,a=0,h=None,z=.0215):
        r={'dec_ithaca':.43}.get(n,.42);k.quad(n,TR(x,y,z)@RZ(a),w,h or w*r)
    def wl(n,x,y,z,w,f):k.quad(n,TR(x,y,z)@RZ(f)@Matrix.Rotation(math.pi/2,4,'X'),w,w*.40)
    fl('dec_airlock',-6.4,-3.7,1.5);
    k.g='W_門楣標示'   # names lie on top of the door headers
    for n,x,z,w,a in(('bridge',-8.6,0,.80,1),('hall',-4.25,0,1.06,1),('galley',-1.75,-1.25,.80,0),('core',4.,-1.25,1.14,0),('shop',10.5,-1.25,1.10,0),('bath',-2.5,1.25,.62,0),('quarters',1.25,1.25,1.02,0),('cargo',4.65,1.25,.74,0),('cargo',10.,1.25,.74,0)):
        im=bpy.data.images.load(os.path.join(TEX,f'dec_h_{n}.png'),check_existing=True);k.quad('dec_h_'+n,TR(x,-z,2.374)@RZ(a*math.pi/2),w,w*im.size[1]/im.size[0])
    k.g='標示'
    # name along the outer sill
    k.box('wall2',(.75,-5.225,-.30),(3.0,.03,.46),.012);k.box('wall2',(5.6,-5.225,-.30),(1.9,.03,.46),.012);k.box('wall2',(14.185,-.75,1.32),(.03,2.9,.86),.014)
    for n,x,w,h in(('dec_ithaca',.75,2.6,.46),('dec_reg',5.6,1.5,.34)):k.quad(n,TR(x,-5.245,-.30)@Matrix.Rotation(math.pi/2,4,'X'),w,h)
    k.quad('dec_ithaca',TR(14.215,-.75,1.32)@RZ(math.pi/2)@Matrix.Rotation(math.pi/2,4,'X'),2.3,.62)
