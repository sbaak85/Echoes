# Screens, stencils and labels for the ship interior. Run with any Python that has Pillow.
import math,os,random
from PIL import Image,ImageDraw,ImageFont,ImageFilter,ImageChops
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'textures')
os.makedirs(OUT,exist_ok=True)
F=lambda s,b=True:ImageFont.truetype('C:/Windows/Fonts/'+('bahnschrift.ttf'),s)
TC=lambda s:ImageFont.truetype('C:/Windows/Fonts/msjhbd.ttc',s)
BG=(2,10,17);CY=(92,214,255);DIM=(20,74,98);MID=(44,140,178);AM=(255,176,84);WH=(214,244,255);RD=(255,86,64)
def base(w,h,step=48):
    im=Image.new('RGB',(w,h),BG);d=ImageDraw.Draw(im)
    for x in range(0,w,step):d.line((x,0,x,h),fill=(6,26,38))
    for y in range(0,h,step):d.line((0,y,w,y),fill=(6,26,38))
    return im,d
def frame(d,w,h,title,code):
    d.rectangle((14,14,w-14,h-14),outline=DIM,width=2);d.rectangle((14,14,w-14,58),fill=(6,34,48))
    d.text((28,20),title,font=F(30),fill=WH);t=d.textlength(code,font=F(24));d.text((w-28-t,24),code,font=F(24),fill=AM)
    for x,y in((14,14),(w-14,14),(14,h-14),(w-14,h-14)):d.rectangle((x-5,y-5,x+5,y+5),fill=CY)
def rows(d,x,y,w,n,r,gap=30):
    for i in range(n):
        d.text((x,y+i*gap),r.choice(['AUX','PRS','TMP','FLW','CEL','MGN','VAC','COR'])+f'-{r.randint(1,99):02}',font=F(20),fill=MID)
        v=r.random();d.rectangle((x+92,y+6+i*gap,x+w,y+18+i*gap),outline=DIM);d.rectangle((x+92,y+6+i*gap,x+92+(w-92)*v,y+18+i*gap),fill=AM if v>.86 else CY)
def wave(d,x,y,w,h,r,c=CY):
    p=[];a,b,k=r.random()*6,r.random()*6,r.uniform(5,11)
    for i in range(0,w,3):
        t=i/w;p.append((x+i,y+h/2+h*.42*math.sin(t*k*2+a)*math.sin(t*3+b)*(.6+.4*math.sin(t*40))))
    d.line(p,fill=c,width=3)
def glow(im,name):
    b=im.filter(ImageFilter.GaussianBlur(9));im=Image.blend(im,Image.merge('RGB',[Image.eval(c,lambda v:min(255,int(v*1.5))) for c in b.split()]),.32)
    d=ImageDraw.Draw(im,'RGBA')
    for y in range(0,im.height,4):d.line((0,y,im.width,y),fill=(0,0,0,38))
    im.save(f'{OUT}/{name}.png')
W,H=1024,680
def stars(d,r,x0,y0,x1,y1,n):
    for _ in range(n):
        x,y=r.uniform(x0,x1),r.uniform(y0,y1);s=r.choice([1,1,1,2,3]);d.ellipse((x-s,y-s,x+s,y+s),fill=r.choice([WH,CY,MID]))
def nav(name,seed,title,code):
    r=random.Random(seed);im,d=base(W,H);frame(d,W,H,title,code);cx,cy=390,370;stars(d,r,30,70,760,650,150)
    for k,R in enumerate((70,130,195,262)):
        d.ellipse((cx-R*1.25,cy-R,cx+R*1.25,cy+R),outline=DIM if k%2 else MID,width=2);a=r.random()*6.28;x,y=cx+R*1.25*math.cos(a),cy+R*math.sin(a);d.ellipse((x-9,y-9,x+9,y+9),fill=AM if k==2 else CY);d.text((x+14,y-12),f'E-{r.randint(100,999)}',font=F(20),fill=WH)
    d.ellipse((cx-26,cy-26,cx+26,cy+26),fill=(255,214,150));p=[(60+i*7,600-(i*7)**1.13*.62+30*math.sin(i/14)) for i in range(96)];d.line(p,fill=AM,width=4);d.polygon([(p[60][0]-14,p[60][1]+12),(p[60][0]+16,p[60][1]-2),(p[60][0]-8,p[60][1]-16)],fill=WH)
    rows(d,790,90,200,9,r);wave(d,790,380,200,90,r);wave(d,790,480,200,90,r,AM);d.text((790,600),f'{r.uniform(1,9):.3f} AU',font=F(38),fill=WH);glow(im,name)
def attitude(name,seed,title,code):
    r=random.Random(seed);im,d=base(W,H);frame(d,W,H,title,code);cx,cy,R=390,370,262
    a=math.radians(11);m=Image.new('L',(W,H),0);ImageDraw.Draw(m).ellipse((cx-R,cy-R,cx+R,cy+R),fill=255);q=Image.new('RGB',(W,H),(10,64,96));e=ImageDraw.Draw(q);e.polygon([(cx-600,cy-600*math.tan(a)),(cx+600,cy+600*math.tan(a)),(cx+600,1400),(cx-600,1400)],fill=(54,34,16));e.line((cx-600,cy-600*math.tan(a),cx+600,cy+600*math.tan(a)),fill=AM,width=5)
    for i in range(-5,6):
        if i:
            y=cy+i*42;l=70 if i%2 else 120;e.line((cx-l,y-l*math.tan(a),cx+l,y+l*math.tan(a)),fill=WH,width=3)
    im.paste(q,(0,0),m);d.ellipse((cx-R,cy-R,cx+R,cy+R),outline=CY,width=5)
    for i in range(72):
        t=i/72*6.283;l=26 if i%6==0 else 12;d.line((cx+R*math.cos(t),cy+R*math.sin(t),cx+(R-l)*math.cos(t),cy+(R-l)*math.sin(t)),fill=CY,width=3)
    d.line((cx-150,cy,cx-50,cy),fill=AM,width=7);d.line((cx+50,cy,cx+150,cy),fill=AM,width=7);d.ellipse((cx-7,cy-7,cx+7,cy+7),fill=AM);rows(d,720,100,270,16,r);glow(im,name)
def bars(name,seed,title,code,hot=False):
    r=random.Random(seed);im,d=base(W,H);frame(d,W,H,title,code);c0=RD if hot else CY
    for i in range(14):
        v=r.uniform(.3,.98);x=44+i*44
        for k in range(22):
            on=k/22<v;d.rectangle((x,600-k*22,x+32,600-k*22+16),fill=(AM if k>17 else c0) if on else (7,32,44))
        d.text((x,622),f'{i+1:02}',font=F(20),fill=MID)
    for k,cy in enumerate((190,430)):
        cx=830;d.arc((cx-105,cy-105,cx+105,cy+105),140,400,fill=DIM,width=18);v=r.uniform(.4,.9);d.arc((cx-105,cy-105,cx+105,cy+105),140,140+260*v,fill=AM if k else c0,width=18);t=f'{v*100:.0f}';d.text((cx-d.textlength(t,font=F(64))/2,cy-40),t,font=F(64),fill=WH)
    wave(d,710,570,270,70,r);glow(im,name)
def schematic(name,seed,title,code):
    r=random.Random(seed);im,d=base(W,H);frame(d,W,H,title,code);o=[(-14.4,-.7),(-13.45,-2.8),(-8.6,-5),(12.5,-5),(14,-3.6),(14,3.6),(12.5,5),(-8.6,5),(-13.45,2.8),(-14.4,.7)];P=lambda x,z:(420+x*24,300+z*24)
    d.polygon([P(*p) for p in o],outline=CY,fill=(5,36,52));d.line([P(*p) for p in o+o[:1]],fill=CY,width=4)
    for x in(-8.6,-4.25):d.line((*P(x,-5),*P(x,5)),fill=MID,width=3)
    for z in(-1.25,1.25):d.line((*P(-4.25,z),*P(14,z)),fill=MID,width=3)
    for x,a,b in((.8,-5,-1.25),(7.3,-5,-1.25),(-.85,1.25,5),(3.4,1.25,5),(5.95,-1.25,1.25)):d.line((*P(x,a),*P(x,b)),fill=MID,width=3)
    d.rectangle((*P(2,-4.4),*P(6.2,-2)),fill=(110,30,20),outline=RD,width=3);d.text((P(2.6,-3.6)),'CORE',font=F(26),fill=WH)
    for i in range(16):
        x,z=r.uniform(-12,13),r.uniform(-4,4);X,Y=P(x,z);d.ellipse((X-6,Y-6,X+6,Y+6),fill=r.choice([CY,CY,AM]))
    rows(d,800,90,195,10,r);wave(d,40,470,440,80,r);wave(d,40,560,440,80,r,AM);d.text((520,480),'HULL  98.2%',font=F(38),fill=WH);d.text((520,540),'O2    20.9%',font=F(38),fill=WH);d.text((520,600),'WARP  READY',font=F(38),fill=AM);glow(im,name)
nav('scr_NAV',1,'NAVIGATION','NAV-01');attitude('scr_ATTITUDE',2,'ATTITUDE','ATT-02');bars('scr_THRUST',3,'THRUST VECTOR','THR-03');schematic('scr_SYSTEM',4,'ITHACA  SYSTEMS','SYS-04')
nav('scr_FLIGHT',5,'ROUTE MONITOR','RTE-11');bars('scr_POWER',6,'WARP CORE','PWR-07',True);attitude('scr_TEST',7,'DIAGNOSTIC','TST-09');schematic('scr_FLIGHT2',8,'DECK STATUS','DCK-01');bars('scr_FLIGHT3',9,'COMMS ARRAY','COM-05');nav('scr_MAP',10,'LOCAL MAP','MAP-00')
# Cargo inventory strip, matching the continuous L display.
im,d=base(3072,512,64);r=random.Random(12);d.text((40,22),'CARGO BAY  /  INVENTORY CONTROL',font=F(56),fill=WH);d.text((2560,30),'ITHACA  D1',font=F(46),fill=AM)
for i in range(12):
    x=44+i*250;d.rectangle((x,120,x+214,330),outline=CY,width=4,fill=(6,40,56) if i%3 else (16,70,84));d.text((x+18,130),f'{"TF"[i%2]}-{i+1:03}',font=F(44),fill=WH)
    for k in range(4):d.rectangle((x+18,196+k*30,x+60+r.randint(20,130),208+k*30),fill=MID)
    v=r.random();d.rectangle((x,360,x+214,384),outline=DIM);d.rectangle((x,360,x+214*v,384),fill=AM if v>.8 else CY)
wave(d,44,410,2960,80,r);glow(im,'scr_CARGO')
# System wall of the command room: one picture over six panels, few and large shapes so it reads from the game camera.
def wallscreen():
    r=random.Random(31);w,h=2400,1392;im,d=base(w,h,80);stars(d,r,20,110,1590,1370,300);cx,cy,R=560,1120,560
    pl=Image.new('RGB',(w,h),(0,0,0));e=ImageDraw.Draw(pl)
    for i in range(60):t=i/59;q=R*(1-t*.55);e.ellipse((cx-q+t*150,cy-q-t*130,cx+q+t*150,cy+q-t*130),fill=(int(4+20*t),int(30+96*t),int(52+120*t)))
    for i in range(16):y=cy-R+60+i*70;e.arc((cx-R*1.5,y-150,cx+R*1.5,y+150),20,160,fill=(16,84,116),width=r.choice([6,12,20]))
    pl=pl.filter(ImageFilter.GaussianBlur(5));m=Image.new('L',(w,h),0);ImageDraw.Draw(m).ellipse((cx-R,cy-R,cx+R,cy+R),fill=255);im.paste(pl,(0,0),m);d=ImageDraw.Draw(im)
    d.ellipse((cx-R,cy-R,cx+R,cy+R),outline=CY,width=9)
    for k,q in enumerate((1.22,1.46,1.75)):d.ellipse((cx-R*q,cy-R*q,cx+R*q,cy+R*q),outline=MID if k!=1 else CY,width=5 if k!=1 else 7)
    p=[(1560-1330*(i/100)**1.05,190+330*(i/100)**2.1+60*math.sin(i/100*5)) for i in range(101)];d.line(p,fill=AM,width=16,joint='curve')
    for i in(0,38,72,100):x,y=p[i];d.ellipse((x-24,y-24,x+24,y+24),fill=BG,outline=WH,width=8)
    x,y=p[55];d.polygon([(x-48,y+6),(x+34,y-34),(x+16,y+6),(x+34,y+40)],fill=WH);d.text((x-60,y-120),'ITHACA',font=F(64),fill=WH)
    d.rectangle((1604,96,w-1,h-1),fill=(3,16,25));d.line((1602,96,1602,h),fill=MID,width=6)
    for k,(cy2,v,t) in enumerate(((310,.92,'O2'),(310,.64,'PWR'))):
        cx2=1810+k*390;d.arc((cx2-160,cy2-160,cx2+160,cy2+160),140,400,fill=DIM,width=34);d.arc((cx2-160,cy2-160,cx2+160,cy2+160),140,140+260*v,fill=AM if k else CY,width=34);s=f'{v*100:.0f}';d.text((cx2-d.textlength(s,font=F(120))/2,cy2-76),s,font=F(120),fill=WH);d.text((cx2-d.textlength(t,font=F(60))/2,cy2+92),t,font=F(60),fill=MID)
    wave(d,1650,540,700,120,r)
    for i in range(9):
        v=r.uniform(.35,.98);x=1650+i*79
        for k in range(13):d.rectangle((x,1270-k*42,x+58,1270-k*42+30),fill=(AM if k>10 else CY) if k/13<v else (8,38,52))
    d.text((1650,1312),'COMMS  /  LIFE SUPPORT',font=F(52),fill=MID);d.rectangle((0,0,w,94),fill=(6,40,56));d.text((36,16),'SYSTEMS OVERVIEW',font=F(64),fill=WH);d.text((w-330,20),'ONLINE',font=F(60),fill=(110,255,170));glow(im,'scr_WALL')
wallscreen()
# Star table: concentric route chart, drawn round.
im=Image.new('RGB',(1600,1600),(1,6,11));d=ImageDraw.Draw(im);r=random.Random(20);c=800
for k,R in enumerate((130,250,372,500,610,722)):
    d.ellipse((c-R,c-R,c+R,c+R),outline=CY if k in(1,4) else MID,width=7 if k in(1,4) else 3)
    a=r.random()*6.28;x,y=c+R*math.cos(a),c+R*math.sin(a);d.ellipse((x-17,y-17,x+17,y+17),fill=AM if k%3==2 else CY)
for i in range(120):
    t=i/120*6.283;l=44 if i%10==0 else 18;d.line((c+722*math.cos(t),c+722*math.sin(t),c+(722-l)*math.cos(t),c+(722-l)*math.sin(t)),fill=CY,width=4)
for i in range(12):
    t=i/12*6.283;d.line((c+150*math.cos(t),c+150*math.sin(t),c+700*math.cos(t),c+700*math.sin(t)),fill=(12,54,74),width=2)
for _ in range(330):
    t,R=r.random()*6.28,700*math.sqrt(r.random());x,y=c+R*math.cos(t),c+R*math.sin(t);s=r.choice([2,2,3,4,6]);d.ellipse((x-s,y-s,x+s,y+s),fill=r.choice([WH,CY,MID]))
p=[(c-560+i*11,c+300-430*math.sin(i/100*2.2)+40*math.sin(i/9)) for i in range(101)];d.line(p,fill=AM,width=9)
for i in(12,47,88):x,y=p[i];d.ellipse((x-20,y-20,x+20,y+20),outline=WH,width=6)
im=im.filter(ImageFilter.GaussianBlur(1));glow(im,'scr_HOLO')
# Stencils: white on transparent. Kept short; paint wear is added in the material.
def sten(name,lines,size,color=(224,226,220),w=None,arrow=False):
    f=[F(size)]+[F(int(size*.42))]*(len(lines)-1);t=Image.new('RGBA',(10,10));q=ImageDraw.Draw(t);W=w or int(max(q.textlength(l,font=f[i]) for i,l in enumerate(lines)))+40
    H=int(size*1.15+(len(lines)-1)*size*.5)+30;t=Image.new('RGBA',(W,H),color+(0,));q=ImageDraw.Draw(t);y=10
    for i,l in enumerate(lines):q.text((20,y),l,font=f[i],fill=color+(255,));y+=int(size*(1.12 if i==0 else .5))
    t.save(f'{OUT}/dec_{name}.png')
for n,l in dict(bridge=['BRIDGE','DECK 01  /  FWD'],galley=['GALLEY','DECK 01  /  A2'],core=['WARP CORE','AUTHORIZED CREW ONLY'],shop=['WORKSHOP','DECK 01  /  A4'],bath=['WASH','DECK 01  /  B2'],quarters=['QUARTERS','DECK 01  /  B3'],cargo=['CARGO','DECK 01  /  B4'],airlock=['AIRLOCK','CHECK SEAL BEFORE CYCLE'],aft=['A - 04'],fwd=['A - 01']).items():sten(n,l,150)
sten('ithaca',['ITHACA'],300,(196,198,196));sten('reg',['EB - 0427','DEEP SPACE FREIGHT'],180,(196,198,196))
sten('danger',['DANGER','HIGH ENERGY FIELD'],130,(255,190,70));sten('n1',['01'],260,(230,176,70));sten('n2',['02'],260,(230,176,70));sten('n3',['03'],260,(230,176,70))
# Room names on the door headers, dark on the pale paint: the one place no wall can hide.
for n,l in dict(bridge='BRIDGE',hall='CORRIDOR',galley='GALLEY',core='WARP CORE',shop='WORKSHOP',bath='WASH',quarters='QUARTERS',cargo='CARGO',lock='AIRLOCK').items():sten('h_'+n,[l],150,(26,33,40))
# Personal touches.
def photo(name,seed):
    r=random.Random(seed);im=Image.new('RGB',(320,240),(238,232,218));d=ImageDraw.Draw(im);t=r.choice([((250,170,110),(80,70,110)),((130,190,220),(40,90,80)),((40,40,80),(20,20,40))])
    for y in range(16,200):k=(y-16)/184;d.line((16,y,304,y),fill=tuple(int(a*(1-k)+b*k) for a,b in zip(*t)))
    for _ in range(5):x,y=r.randint(20,280),r.randint(110,170);d.polygon([(x-60,200),(x,y),(x+70,200)],fill=tuple(int(v*.45) for v in t[1]))
    d.ellipse((200,40,240,80),fill=(255,236,190));im.crop((0,0,320,240)).save(f'{OUT}/photo_{name}.png')
for i in range(4):photo(i,i+3)
# Space behind the ship: layered cloud noise, dust and stars.
def cloud(w,h,seed,oct=6):
    r=random.Random(seed);a=Image.new('F',(w,h),0);amp=1
    for o in range(oct):
        n=3*2**o;im=Image.new('L',(n*4//3+1,n));im.putdata([r.randrange(256) for _ in range((n*4//3+1)*n)]);a=ImageChops.add(a.convert('L'),im.resize((w,h),Image.BICUBIC).point(lambda v,q=amp:int(v*q*.5))) if o else im.resize((w,h),Image.BICUBIC).point(lambda v:int(v*.5));amp*=.55
    return a
W,H=4096,3072;c1,c2=cloud(W//2,H//2,3),cloud(W//2,H//2,8);sp=lambda im,a,b:im.point(lambda v:max(0,min(255,int((v-a)*255/(b-a)))))
im=Image.new('RGB',(W//2,H//2),(3,5,10));im=Image.composite(Image.new('RGB',im.size,(14,30,52)),im,sp(c1,120,235));im=Image.composite(Image.new('RGB',im.size,(38,22,48)),im,sp(ImageChops.multiply(c1,c2),75,170));im=im.filter(ImageFilter.GaussianBlur(6)).resize((W,H),Image.BICUBIC)
d=ImageDraw.Draw(im);r=random.Random(5)
for _ in range(5200):
    x,y,b=r.randrange(W),r.randrange(H),int(40+190*r.random()**4);c=r.choice([(1,1,1),(.8,.9,1),(1,.88,.75)]);s=1 if b<150 else 2;d.ellipse((x,y,x+s,y+s),fill=tuple(int(b*q) for q in c))
im.save(f'{OUT}/space.png')
# What the bridge windows look out on: a planet's lit edge, a bright band of dust and plenty of stars.
W,H=1300,1050;a,b=cloud(W,H,21),cloud(W,H,34);im=Image.new('RGB',(W,H),(5,16,38))
im=Image.composite(Image.new('RGB',(W,H),(28,92,150)),im,sp(a,95,235));im=Image.composite(Image.new('RGB',(W,H),(126,74,132)),im,sp(ImageChops.multiply(a,b),70,190));im=im.filter(ImageFilter.GaussianBlur(3));d=ImageDraw.Draw(im);r=random.Random(12)
for _ in range(1500):
    x,y,q=r.randrange(W),r.randrange(H),90+int(165*r.random()**2);s=r.choice([1,1,1,2,2,3]);d.ellipse((x,y,x+s,y+s),fill=(q,q,min(255,q+18)))
cx,cy,R=W*.36,H*1.52,H*1.02   # planet: air glow outside, sunlit rim, dark body
for g,c in((70,(20,70,120)),(42,(44,130,196)),(20,(120,206,246))):
    m=Image.new('L',(W,H),0);ImageDraw.Draw(m).ellipse((cx-R-g,cy-R-g,cx+R+g,cy+R+g),fill=200);im=Image.composite(Image.new('RGB',(W,H),c),im,m.filter(ImageFilter.GaussianBlur(g*.6)))
m=Image.new('L',(W,H),0);ImageDraw.Draw(m).ellipse((cx-R,cy-R,cx+R,cy+R),fill=255);body=Image.composite(Image.new('RGB',(W,H),(40,104,140)),Image.new('RGB',(W,H),(9,34,60)),sp(b,100,210));im=Image.composite(body,im,m.filter(ImageFilter.GaussianBlur(5)))
im.save(f'{OUT}/view.png')
print(sorted(os.listdir(OUT)))
