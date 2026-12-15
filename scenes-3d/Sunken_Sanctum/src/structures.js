// Every built element of the sanctum. Numbers follow blueprint v0.2 with the
// walkability fixes noted in 做法說明.md (spiral outside the deck, 0.3 m risers).

// ============================================================ temple (north, L1 portico + L2 upper hall)
arcade({axis:'x',a:-9,b:9,w0:-20,w1:-16,z0:-.3,z1:L1,spans:[[-2.2,2.2,1]],o:{k:.96}})
for(const x of [-8.6,-4.4,4,8.2])box(x,-16,-.3,.4,.35,11.7,{k:1.05})
box(-9.3,-16.3,11.2,18.6,.5,.4,{k:1.04})
for(const x of [-7.4,-2.6,2.6,7.4])column(x,-17.2,L1,10.5,.55)
box(-9,-20,22.5,18,3.6,1.5,{k:1})
frieze(0,-16.35,23.1,18,.9)
// portico door frame on the rock wall
box(-2.6,-20,L1,.8,.5,5.6,{k:1.05});box(1.8,-20,L1,.8,.5,5.6,{k:1.05});box(-2.8,-20,L1+5.6,5.6,.6,.6,{k:1.08})
// upper hall facade with the sealed door, pilasters and pediment
arcade({axis:'x',a:-6.5,b:6.5,w0:-20,w1:-19.5,z0:L2,z1:32,spans:[[-1.9,1.9,25]],o:{k:.98}})
for(const x of [-4.4,4.4])box(x-.45,-19.5,L2,.9,.3,7.6,{k:1.06})
box(-7.2,-20,31.6,14.4,.9,.6,{k:1.06})
profile([[-7.5,32.2],[7.5,32.2],[0,36.2]],'x',-20,-19.3,{k:1.02})
frieze(0,-19.42,33.6,13,1.1)

// ============================================================ atlas colossi holding the L2 gallery
function atlas(x){
 box(x-2.3,-20,-.3,4.6,2.4,2.5,{k:.92});box(x-2.6,-20,1.9,5.2,2.7,.4,{k:1.04})
 const y=-19.2,z0=2.3,S={side:'statue',top:'statue',bottom:'statue'}
 // robe: lathe profile with deep vertical folds, flattened into the wall
 const prof=[[2.05,0],[2.25,.35],[2.05,1.6],[1.8,4],[1.55,7],[1.42,9.2],[1.55,10.6],[1.9,12],[2.3,13.4],[2.45,14.2],[2.1,14.9],[1.2,15.4],[.7,15.7]]
 const g=new T.LatheGeometry(prof.map(([rr,h])=>new T.Vector2(rr,h)),48),P=g.attributes.position
 for(let i=0;i<P.count;i++){
  const px=P.getX(i),pz=P.getZ(i),py=P.getY(i),a=atan2(pz,px),fold=1+(.07+.05*(1-py/15.7))*sin(a*11+sin(py*.4)*1.2)
  P.setXYZ(i,px*fold,py,pz*fold*.72)
 }
 g.computeVertexNormals();put(g,at(x,y,z0),{...S,uv:'keep',us:9,vs:15,tint:stoneTone(1.02)})
 // sash at the waist
 put(new T.TorusGeometry(1.48,.16,8,40).rotateX(pi/2).scale(1,1,.72),at(x,y,z0+9.6),{...S,uv:'keep',us:6,vs:1,tint:stoneTone(.95)})
 // bowed head, hood, calm closed eyes
 const hz=z0+16.55
 put(new T.SphereGeometry(.95,28,20).scale(.92,1.12,.95),new T.Matrix4().makeRotationX(.35).premultiply(new T.Matrix4().makeTranslation(x,hz,y+.45)),{...S,uv:'keep',us:6,vs:3,tint:stoneTone(1.06)})
 put(new T.SphereGeometry(1.3,28,18,0,tau,0,pi*.62).scale(1,1.15,1),new T.Matrix4().makeRotationX(.5).premultiply(new T.Matrix4().makeTranslation(x,hz+.15,y+.05)),{...S,uv:'keep',us:8,vs:3,tint:stoneTone(.96)})
 for(const s of [-1,1])put(new T.BoxGeometry(.36,.05,.06),new T.Matrix4().makeRotationX(.35).premultiply(new T.Matrix4().makeTranslation(x+s*.33,hz-.02,y+1.3)),{side:'dark',top:'dark',bottom:'dark',tint:new C(1,1,1)})
 // arms raised, sleeves flaring at the elbow, palms flat under the gallery
 for(const s of [-1,1]){
  limb([x+s*2.05,y+.1,z0+14.3],[x+s*3.25,y+.35,z0+17.9],.66,.56,{...S,k:1})
  limb([x+s*3.25,y+.35,z0+17.6],[x+s*3.15,y+.3,z0+18.5],.82,.62,{...S,k:.95})
  limb([x+s*3.2,y+.3,z0+18.3],[x+s*2.75,y+.25,z0+20.3],.42,.38,{...S,k:1.04})
  box(x+s*2.75-.5,y-.45,z0+20.2,1,1.45,.5,{...S,k:1.04})
 }
}
atlas(-13.5);atlas(13)

// ============================================================ high galleries (L2)
box(-20,-20,23,36,3.6,1,{k:1.02})
box(-20,-16.4,23,3.8,20.4,1,{k:1.02})
for(let x=-18;x<=15;x+=3)if(abs(x+13.5)>2.5&&abs(x-13)>2.5&&abs(x)>10)box(x,-20,21.4,.8,2.6,1.6,{k:.95})
for(let y=-14;y<=3;y+=3)box(-20,y,21.4,2.6,.8,1.6,{k:.95})
rail(-16.2,-16.4,-9.2,-16.4,L2);rail(-9.2,-16.4,6.9,-16.4,L2);rail(9.1,-16.4,16,-16.4,L2)
rail(-16.2,-16.4,-16.2,-11.1,L2);rail(-16.2,-8.9,-16.2,4,L2);rail(-18.3,4,-16.2,4,L2)
// entrance tunnel frame on the west wall
arcade({axis:'y',a:-10.2,b:-5.8,w0:-20,w1:-19.6,z0:L2,z1:30.6,spans:[[-9.4,-6.6,25.9]],o:{k:1.04}})
box(-23,-9.4,23.6,3,2.8,.4,{k:.9})

// ============================================================ L3 terrace and its stair along the west wall
{
 const s=flight({x:-20,y:2,z:L2,dir:'-y',width:1.4,n:40,rise:.3,run:.4,t:.45})
 for(let y=1;y>-14;y-=2)box(-20,y-.3,L2+(2-y)/16*12-1.6,1.2,.6,1.1,{k:.93})
 railSlope(-18.6,2,L2,-18.6,-14,L3)
 box(-20,-20,35.2,6,6,.8,{k:1.02})
 for(let x=-19.5;x<-14;x+=1.4)box(x,-20,33.8,.7,5.4,1.4,{k:.94})
 rail(-14,-20,-14,-14,L3);rail(-18.6,-14,-14,-14,L3)
 box(-18.8,-18.8,L3,3.6,3.6,.35,{k:1.05})
 for(const [dx,dy] of [[-1.25,-1.25],[1.25,-1.25],[-1.25,1.25],[1.25,1.25]])column(-17+dx,-17+dy,L3+.35,2.6,.17,{base:false})
 box(-18.9,-18.9,L3+2.95,3.8,3.8,.35,{k:1.04})
 const dome=new T.SphereGeometry(1.9,28,12,0,tau,0,pi/2);put(dome,at(-17,-17,L3+3.3),{uv:'keep',us:6,vs:3,tint:stoneTone(1.02)})
}

// ============================================================ west side: landing, stair B, bastion, L1 ledge, stair A, south landing
box(-20,-19.6,-.3,3.6,2.6,.9,{k:.98})
flight({x:-20,y:-17,z:.6,dir:'+y',width:1.8,n:38,rise:.3,run:.34,solid:true})
railSlope(-18.2,-17,.6,-18.2,-4.1,L1)
arcade({axis:'y',a:-4,b:4,w0:-20,w1:-16.4,z0:-.3,z1:L1,spans:[[-1.5,1.5,1.1]],o:{k:.96}})
rail(-16.4,-4,-16.4,-1.8,L1);rail(-16.4,1.8,-16.4,4,L1);rail(-18.2,-4,-16.4,-4,L1)
box(-20,4,11.2,3.6,12,.8,{k:1})
for(let y=5;y<=15;y+=2.5)box(-20,y,9.6,2.4,.7,1.6,{k:.94})
flight({x:-20,y:16,z:L1,dir:'-y',width:1.7,n:40,rise:.3,run:.3,solid:true})
railSlope(-18.3,16,L1,-18.3,4,L2)
rail(-16.4,4,-16.4,19.6,L1)
arcade({axis:'y',a:16,b:19.6,w0:-20,w1:-16.4,z0:-.3,z1:L1,spans:[[16.9,18.7,.9]],o:{k:.95}})
rail(-20,19.6,-16.4,19.6,L1)

// ============================================================ central tower, spiral stair, altar
const DOCK=9.2,DECK=6.6,SP_IN=6.6,SP_OUT=8.3
prism(circle(0,0,DOCK,64),circle(0,0,DOCK,64),-.3,.6,{k:.96})
prism(circle(0,0,DOCK+.4,64),circle(0,0,DOCK,64),-3,-.3,{k:.8})
cyl(0,0,-.3,9.9,4.6,4.6,48,{k:.98})
cyl(0,0,9.6,1.2,4.6,DECK,48,{k:.95})
prism(circle(0,0,DECK,64),circle(0,0,DECK,64),10.8,L1,{k:1.02})
// tower windows (dark arched slits)
for(const [ang,z] of [[10,3.2],[80,6.6],[45,8],[-20,5.4],[110,2.6],[150,6.2],[200,3.6],[250,7.2],[300,4.4]]){
 const a=ang*pi/180;put(new T.BoxGeometry(.75,1.7,.3),at(4.55*cos(a),4.55*sin(a),z,a+pi/2),{side:'dark',top:'dark',bottom:'dark',tint:new C(1,1,1)})
}
// spiral stair outside the deck: 38 risers of 0.3 m over 1.25 turns
const SP0=30*pi/180,SPN=38,SPA=450*pi/180/SPN
for(let i=0;i<SPN;i++){
 const a0=SP0+i*SPA,a1=a0+SPA*1.02,z=.6+(i+1)*.3
 const arc=(rad,from,to)=>Array.from({length:4},(_,k)=>{const a=from+(to-from)*k/3;return [rad*cos(a),rad*sin(a)]})
 const outline=[...arc(SP_IN,a1,a0),...arc(SP_OUT,a0,a1)]
 const bot=z<2.4?.6:z-.75
 prism(outline,outline,bot,z,{k:r(.95,1.04)})
 if(z>2.4&&i%2===0){const am=(a0+a1)/2;limb([4.5*cos(am),4.5*sin(am),z-1.6],[SP_IN*cos(am),SP_IN*sin(am),z-.75],.22,.2,{k:.9})}
 if(i%2===1){const am=(a0+a1)/2;box(SP_OUT*cos(am)-.25*cos(am)-.09,SP_OUT*sin(am)-.25*sin(am)-.09,z,.18,.18,.9,{k:.97})}
}
{
 const pts=[];for(let i=0;i<=120;i++){const t=i/120,a=SP0+t*SPN*SPA,z=.6+.3+t*(SPN-1)*.3;pts.push(W((SP_OUT-.25)*cos(a),(SP_OUT-.25)*sin(a),z+.95))}
 put(new T.TubeGeometry(new T.CatmullRomCurve3(pts),240,.08,6,false),new T.Matrix4(),{uv:'keep',us:30,vs:.5,tint:stoneTone(1.05)})
}
// deck parapet with gaps for the two aqueducts, the east bridge and the stair arrival
{
 const gaps=[[180,17],[270,17],[-20.7,11.5],[SP0*180/pi+450-13,13]].map(([c,h])=>[c,h])
 const inGap=a=>gaps.some(([c,h])=>abs(((a-c+540)%360)-180)<h)
 for(let d=0;d<360;d+=6){
  if(inGap(d+3))continue
  const a0=d*pi/180,a1=(d+6)*pi/180,ro=DECK,ri=DECK-.3
  const o=[[ri*cos(a0),ri*sin(a0)],[ro*cos(a0),ro*sin(a0)],[ro*cos(a1),ro*sin(a1)],[ri*cos(a1),ri*sin(a1)]]
  prism(o,o,L1,L1+.85,{k:1.03})
 }
}
// altar: three tiers, steps on all four sides, four pillars with crystal lamps
box(-3.4,-3.4,L1,6.8,6.8,.85,{k:1.06})
for(let i=0;i<3;i++){
 const h=.85-(i+1)*.28,o=3.4+i*.45
 box(-1.6,o,L1,3.2,.45,h,{k:1.04});box(-1.6,-o-.45,L1,3.2,.45,h,{k:1.04})
 box(o,-1.6,L1,.45,3.2,h,{k:1.04});box(-o-.45,-1.6,L1,.45,3.2,h,{k:1.04})
}
box(-2.1,-2.1,L1+.85,4.2,4.2,.7,{k:1.08})
box(-1.1,-1.1,L1+1.55,2.2,2.2,1.5,{k:1.1})
box(-1.4,-1.4,L1+3.05,2.8,2.8,.35,{k:1.12})
const PILLARS=[[-4.3,-4.3],[4.3,-4.3],[-4.3,4.3],[4.3,4.3]]
for(const [x,y] of PILLARS){column(x,y,L1,5.4,.36);box(x-.5,y-.5,L1+5.4,1,1,.35,{k:1.05})}

// ============================================================ aqueduct bridges (L1)
// north: temple terrace -> tower deck; the last 2 m is a slab so the spiral passes beneath
arcade({axis:'y',a:-16,b:-8.6,w0:-1.8,w1:1.8,z0:-.3,z1:L1,spans:[[-15.2,-12.6,4.6],[-11.8,-9.4,4.6]],holes:[[-15.6,-14.5,8.4,7.6],[-14.1,-13,8.4,7.6],[-12.6,-11.5,8.4,7.6],[-11.1,-10,8.4,7.6]],o:{k:.97}})
box(-1.8,-8.6,10.9,3.6,2.5,1.1,{k:1})
parapet(-1.64,-16,-1.64,-6.4,L1);parapet(1.64,-16,1.64,-6.4,L1)
// west: bastion -> tower deck
arcade({axis:'x',a:-16.4,b:-8.6,w0:-1.8,w1:1.8,z0:-.3,z1:L1,spans:[[-15.6,-12.8,4.6],[-12,-9.4,4.6]],holes:[[-16,-14.9,8.4,7.6],[-14.5,-13.4,8.4,7.6],[-13,-11.9,8.4,7.6],[-11.5,-10.4,8.4,7.6]],o:{k:.97}})
box(-8.6,-1.8,10.9,2.5,3.6,1.1,{k:1})
parapet(-16.4,-1.64,-6.4,-1.64,L1);parapet(-16.4,1.64,-6.4,1.64,L1)
// cutwaters at the aqueduct piers
for(const y of [-16,-12.2,-8.9])prism([[-1.8,y-.5],[0,y-1.6],[1.8,y-.5],[1.8,y+.5],[-1.8,y+.5]].map(([a,b])=>[a,b]),[[-1.8,y-.5],[0,y-1.6],[1.8,y-.5],[1.8,y+.5],[-1.8,y+.5]],-.3,1.2,{k:.9})

// ============================================================ flying bridge (L2) and its single pier
{
 const y0=-11.1,y1=-8.9,xa=-16.2,xb=6.5,xp0=-8.7,xp1=-7.3
 box(xp0,y0+.4,-.3,1.4,1.4,21.6,{k:.95});box(xp0-.25,y0+.15,21.3,1.9,1.9,.4,{k:1.04})
 const pts=[[xa,24]],sp=(a,b)=>{for(let i=0;i<=16;i++){const t=i/16;pts.push([a+(b-a)*t,21.7+1.35*sin(pi*t)])}}
 pts.push([xa,21.7]);sp(xa,xp0);sp(xp1,xb);pts.push([xb,24])
 profile([...pts.slice(0,1),...pts.slice(1)].reverse(),'x',y0+.15,y1-.15,{k:1})
 box(xa,y0,23.4,xb-xa,y1-y0,.6,{k:1.03})
 rail(xa+.2,y0+.15,xb,y0+.15,L2);rail(xa+.2,y1-.15,xb,y1-.15,L2)
}

// ============================================================ lift tower (L0 <-> L2), its bridge to the north gallery
box(5.8,-12.4,-.3,5.8,4.6,.9,{k:.97})
box(6.8,-11.2,-.3,2.4,2.4,23.7,{k:.96})
for(let z=3;z<22;z+=4.5)put(new T.BoxGeometry(.3,1.2,.7),at(9.2,-10,z+.6),{side:'dark',top:'dark',bottom:'dark',tint:new C(1,1,1)})
box(6.5,-11.5,23.4,3,3,.6,{k:1.04})
for(const [dx,dy] of [[-1.25,-1.25],[1.25,-1.25],[-1.25,1.25],[1.25,1.25]])column(8+dx,-10+dy,L2,2.7,.2,{base:false})
box(6.4,-11.6,26.9,3.2,3.2,.4,{k:1.04})
box(9.3,-10.6,26.5,2.4,1.2,.5,{k:1})
{
 const wheel=new T.TorusGeometry(.6,.1,8,24);put(wheel,at(10.6,-10,26.2),{uv:'keep',us:4,vs:.6,tint:stoneTone(.7)})
 // cage parked at the water dock, chains to the winch
 const cx=10.4,cy=-10,cz=.6
 for(const [dx,dy] of [[-.85,-.75],[.85,-.75],[-.85,.75],[.85,.75]])box(cx+dx-.06,cy+dy-.06,cz,.12,.12,2.4,{k:.55})
 for(const z of [cz,cz+2.4])box(cx-.9,cy-.8,z,1.8,1.6,.12,{k:.55})
 for(let i=-2;i<=2;i++){box(cx+i*.38-.025,cy+.75,cz,.05,.05,2.4,{k:.5});box(cx+.85,cy+i*.32-.025,cz,.05,.05,2.4,{k:.5})}
 for(const dy of [-.4,.4])limb([cx,cy+dy,cz+2.5],[10.6,-10+dy*.3,26.2],.035,.035,{k:.45,seg:5})
}
box(6.9,-16.4,23.4,2.2,4.9,.6,{k:1.02})
profile([[-16.4,23.4],[-11.5,23.4],[-11.5,22.6],[-14,22.9],[-16.4,22.4]],'y',6.9,9.1,{k:.98})
rail(7.05,-16.4,7.05,-11.5,L2);rail(8.95,-16.4,8.95,-11.5,L2)
rail(9.5,-11.5,9.5,-10.95,L2);rail(9.5,-9.05,9.5,-8.5,L2);rail(6.5,-8.5,9.5,-8.5,L2)

// ============================================================ waterfall basin (L2) and grotto platform (L0)
box(16,-20,21.5,4,3.6,1,{k:.98})
box(16,-20,22.5,.35,3.6,.6,{k:1.02})
box(16,-16.75,22.5,.8,.35,.6,{k:1.02})
box(13.5,-20,-.3,6.5,3,1.1,{k:.95})
for(const [x,y,s] of [[14.2,-17.4,.5],[19.5,-17.2,.4]])rock(x,y,.8,s,{k:.8})

// ============================================================ east broken bridge (L1)
{
 const y0=-3.7,y1=-1.3
 box(8.8,y0+.1,-.3,1.5,2.2,11.3,{k:.94})
 box(6,y0,11.2,4.8,y1-y0,.8,{k:1})
 prism([[10.8,y0],[11.6,y0+.3],[11.1,y0+.9],[11.9,y0+1.5],[11.3,y1],[10.8,y1]],[[10.8,y0],[11.5,y0+.35],[11.2,y0+.9],[11.8,y0+1.5],[11.2,y1],[10.8,y1]],11.3,12,{k:.98})
 parapet(6.2,y0+.16,10.6,y0+.16,L1);parapet(6.2,y1-.16,9.2,y1-.16,L1)
 for(let i=0;i<5;i++)limb([11.4,y1-.4,11.25],[11.4+r(-.2,.2),y1-.4,11.25-1.2-i*.6],.03,.03,{k:.4,seg:5})
 for(const [x,y,s] of [[12.6,-2.1,.7],[13.9,-3.2,.55],[13.1,-.4,.5],[14.9,-2.4,.6]])block(x,y,FLOOR,s*1.4,s*1.2,-FLOOR+.3+r(0,.4),{k:.85,rot:r(0,1),jit:.15})
}

// ============================================================ drowned colonnade and stepping stones (L0)
for(const x of [-12,-8.5])column(x,11.5,FLOOR,11.2,.5)
box(-12.7,10.9,4.7,4.9,1.2,.6,{k:1})
for(const [x,h] of [[-15.5,1.2],[-5,2.6],[4.5,1.4],[8,3.6],[11.5,2.2]])column(x,11.5,FLOOR,-FLOOR+h,.5,{broken:true})
const STONES=[[-2,9.4],[.2,10.6],[2.2,9.8],[-3.6,11],[1.2,12.6],
 [-16.2,-16],[-15.8,-14.6],[-14.2,-13.2],[-12.6,-12],[-11.2,-10.8],[-10.2,-9.4],[-9.2,-8.1],[-8.1,-7.2],
 [6.4,-7.5],[11.9,-11.4],[12.4,-13],[13.2,-14.6],[13.7,-16]]
for(const [x,y] of STONES)block(x-.5,y-.5,FLOOR,1,1,-FLOOR+.65+r(-.08,.08),{k:.9,rot:r(-.3,.3),jit:.06})
