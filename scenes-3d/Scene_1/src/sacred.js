// Sanctuary. Coordinates below are right / height / outward from the heart of the hollow.
{
 const tree=group('Solitary cradle | 迴聲的神木'),prevSeed=seed
 seed=107482
 const OX=-8,OY=3.2,OZ=2.5
 const pos=(x,y,z)=>vec(OX+(x+z)*Math.SQRT1_2,OY+y,(z-x)*Math.SQRT1_2+OZ)
 const toLocal=(wx,wy,wz,w)=>{const dx=wx-OX,dz=wz-OZ;return [(dx-dz)*Math.SQRT1_2,wy-OY,(dx+dz)*Math.SQRT1_2,w]}
 const pt=(...p)=>pos(...p).toArray()
 // Scene 6 longitudinal fiber texture
const barkMap=(()=>{
 let q=60917
 const rr=(a=0,b=1)=>(q=(Math.imul(q,1664525)+1013904223)>>>0,a+(b-a)*q/4294967296)
 const cv=document.createElement('canvas');cv.width=512;cv.height=1024
 const c=cv.getContext('2d'),w=512,h=1024
 c.fillStyle='#c4c2cf';c.fillRect(0,0,w,h)
 for(let i=0;i<3700;i++){
  const x=rr(-52,w+46),v=rr(-190,h+25),len=rr(36,273),a=rr(.12,.62)
  c.strokeStyle=i%3?'rgba(53,30,37,'+a+')':'rgba(255,226,170,.75)'
  c.lineWidth=rr(.44,3.9);c.beginPath()
  for(let k=0;k<11;k++){
   const yy=v+len*k*.1,dx=14*sin(x*.013+yy*.011)+7*cos(yy*.023+x*.039)+3*sin(x*.083-yy*.052)
   c.lineTo(x+dx,yy)
  }
  c.stroke()
 }
 const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace
 t.wrapS=t.wrapT=T.MirroredRepeatWrapping;t.anisotropy=6;return t
})()

 const wood=new Batch(std(0xe2e8ff,{map:barkMap,bumpMap:barkMap,bumpScale:.034,vertexColors:true,side:T.DoubleSide,roughness:.44,metalness:.085}),tree,'Banyan • fluted heartwood')
 const twig=new Batch(std(0xffefcf,{vertexColors:true,side:T.DoubleSide,roughness:.65}),tree,'Pendant racemes')
 const gold=new Batch(std(0xffe685,{vertexColors:true,emissive:0xffab18,emissiveIntensity:1.75,side:T.DoubleSide}),tree,'Nectar lamps')
 // Parallel transport along the entire spline keeps grain and buttresses continuous.
 function limb(path,N=20,M=12,b=wood,tone=1,base=0xb0774b){
  const curve=new T.CatmullRomCurve3(path.map(p=>pos(...p)))
  const phase=r(0,tau)
  let tangent=curve.getTangent(0),u=vec(.8,0,.6).cross(tangent).normalize(),v=vec()
  let len=0,prev=curve.getPoint(0)
  for(let i=0;i<=N;i++){
   const t=i/N,q=t*(path.length-1),k=min(path.length-2,floor(q)),f=q-k
   const center=curve.getPoint(t),axis=curve.getTangent(t)
   len+=center.distanceTo(prev);prev=center
   u.applyQuaternion(new T.Quaternion().setFromUnitVectors(tangent,axis));v.crossVectors(axis,u);tangent=axis
   const rad=path[k][3]*(1-f)+path[k+1][3]*f
   for(let j=0;j<=M;j++){
    let a=tau*j/M,rot=phase+t*2+.3*sin(t*6),crest=.5+.32*cos(5*a+rot*3)+.18*cos(8*a+2*rot)
    let R=rad*(b===wood?.89+.23*crest:1),p=center.clone().addScaledVector(u,R*cos(a)).addScaledVector(v,R*sin(a))
    let color=new C(base)
    if(b===wood){
     color.lerp(new C(0x291f35),1-.83*crest).lerp(new C(0x263c73),.36)
     color.multiplyScalar((.62+1.17*crest)*(.27+.73*clamp((p.y-1.41)*3.8)))
    }
    const a0=b.v(p.toArray(),[j/M*max(1,path[0][3]*4)+.12*sin(3*t+phase),len*.51],color.multiplyScalar(tone))
    if(j&&i)b.quad(a0-M-2,a0-M-1,a0,a0-1)
   }
  }
 }

 function beadAt(b,x,y,z,rx,ry,rz,col,M=6,N=4){
  for(let i=0;i<=N;i++)for(let j=0;j<=M;j++){
   let h=pi*i/N,a=tau*j/M
   const vi=b.v(pt(x+rx*sin(h)*cos(a),y+ry*cos(h),z+rz*sin(h)*sin(a)),[j/M,i/N],new C(col))
   if(i&&j)b.quad(vi-M-2,vi-M-1,vi,vi-1)
  }
 }
 // ---- Rebuild: braided trunk, sprawling roots, clustered crown ----------------
 const sparks=[]
 // Back wall of the hollow
 limb([[0,-.5,-.75,1.45],[.1,1.6,-.85,1.3],[.25,3.6,-.7,1.1],[.5,5.6,-.6,.9],[.8,7.5,-.55,.62],[1,8.8,-.5,.3]],44,40)
 // Five strands twisted into a rope. The two front strands part at the base and
 // meet again as a pointed arch, carving a real hollow around the cradle.
 const sstep=(a,b,t)=>{t=clamp((t-a)/(b-a));return t*t*(3-2*t)}
 const baseAng=[.1,-.2,-.5,-.8,-1.1].map(a=>a*pi)
 const strandTops=[]
 for(let k=0;k<5;k++){
  const path=[],front=k===0?1:k===4?-1:0
  for(let i=0;i<=18;i++){
   const t=i/18,y=(front?-.65:-.45)+t*9.4
   const twist=1.15*pi*pow(max(0,(t-.36)/.64),1.2)
   const close=front*.37*pi*sstep(.0,.5,t)
   const phi=baseAng[k]+close+twist
   const flare=front?1.05*pow(max(0,1-t/.34),2):0
   const R=(2.15+(front?.2*sin(pi*sstep(0,.45,t)):0))*(1-t)+.7*t+flare
   const w=(front?.74:.86)*(1-t)+.36*t
   path.push([R*cos(phi)+.95*t*t,y,R*sin(phi)-.35-.35*t*t,w])
  }
  if(front){const [x0,y0,z0,w0]=path[0];path.unshift([x0*1.07,y0-.75,(z0+.35)*1.07-.35,w0*1.04],[x0*1.12,y0-1.45,(z0+.35)*1.12-.35,w0*1.06])}
  strandTops.push(path.at(-1));limb(path,104,24,wood,.95+k*.03)
 }
 // Lip of the hollow: a fluted rim under the arch and a dark inner chamber
 limb([[-1.55,.1,.75,.34],[-1.45,1.4,1.0,.3],[-1.05,2.5,1.25,.26],[-.4,3.1,1.45,.22],[.15,3.2,1.5,.2],[.75,2.9,1.4,.22],[1.25,2.1,1.15,.26],[1.5,1,.9,.3],[1.55,.05,.7,.34]],60,14,wood,.75)
 beadAt(wood,0,1.1,-.15,1.35,1.9,.75,0x1a1220,18,10)
 const cave=new Batch(std(0x3a2414,{vertexColors:true,side:T.BackSide,emissive:0x5a2a08,emissiveIntensity:.55,roughness:.9}),tree,'Hollow • inner chamber')
 beadAt(cave,0,.9,.55,1.45,1.75,1.15,0x6a4426,20,12)
 cave.flush(false)
 // Roots: crawl over the terraces, drape down the column faces and taper to a point
 const ground=(wx,wz)=>atCell(wx,wz)?.y
 function root(way,r0,veins,maxFall=2.6,press=0){
  const first=way[0],dir=Math.atan2(first[1]-(OZ-.25),first[0]-(OX-.25))
  const pts=[[OX-.25+cos(dir)*1.3,OY+.35,OZ-.25+sin(dir)*1.3]]
  let y=OY
  for(const [wx,wz,wy] of way){
   const g=ground(wx,wz)
   y=wy!==undefined?wy:g===undefined?y-1.3:max(g,y-1.6)
   pts.push([wx,y,wz])
  }
  ;[1,.75,.35].forEach((f,i)=>{if(pts[i]&&i<pts.length-2)pts[i][1]-=press*f})
  const last=pts.at(-1),prev=pts.at(-2),dx=last[0]-prev[0],dz=last[2]-prev[2],l=hypot(dx,dz)||1,ux=dx/l,uz=dz/l
  const ahead=ground(last[0]+ux*.7,last[2]+uz*.7),fall=ahead===undefined?maxFall:min(maxFall,last[1]-ahead)
  let hs=-1
  if(fall>.4){
   hs=pts.length
   // Hug the cliff face: bend over the lip, then hang and curl in against the stone
   for(const [k,d] of [[.16,.22],[.26,.6],[.31,1.05],[.33,1.5],[.31,1.9],[.26,2.25],[.2,2.55]])
    pts.push([last[0]+ux*k*(.6+.4*fall/2.6),last[1]-d*fall/2.6,last[2]+uz*k*(.6+.4*fall/2.6)])
  }else{
   // Dive back into the soil
   pts.push([last[0]+ux*.45,last[1]-.08,last[2]+uz*.45],[last[0]+ux*.8,last[1]-.32,last[2]+uz*.8])
  }
  const n=pts.length,path=pts.map(([x,yy,z],i)=>{
   const t=i/(n-1),w=(r0*pow(1-t,.8)*(1-.15*t)+.012)*(i?1+.11*sin(i*2.3+r0*7):1)
   return toLocal(x,yy+min(w,.5)*.42,z,w)
  })
  limb(path,10*n,14,wood,.9)
  if(veins)limb(path.slice(1,-3).map(([x,yy,z,w],i)=>[x+.06*sin(i*2.1),yy+w*.93,z+.06*cos(i*1.7),.022*min(1,w*3)]),8*n,5,gold)
  if(hs>0){
   // The hanging part splits into a few thinner strands, with ivy and moss caught on it
   for(const [k,a0] of [[hs+1,-.7],[hs+3,.8],[hs+4,-.2]]){
    if(!path[k])continue
    const [x,yy,z,w]=path[k],a=Math.atan2(ux+uz,ux-uz)+a0,L=r(.6,.95)*fall*.45
    limb([[x,yy,z,w*.55],[x+cos(a)*L*.25,yy-L*.4,z+sin(a)*L*.25,w*.3],[x+cos(a)*L*.32,yy-L*.75,z+sin(a)*L*.32,w*.14],[x+cos(a)*L*.28,yy-L,z+sin(a)*L*.28,.008]],16,7,wood,.85)
   }
   const side=abs(uz)>abs(ux)?1:0
   for(const k of [hs-1,hs+1,hs+3]){
    const q=pts[k];if(!q)continue
    vine(q[0]+ux*.12,q[1]+.1,q[2]+uz*.12,r(.7,1.7),side)
   }
   plants(last[0],last[1]+.15,last[2],r(.22,.32),2)
   plants(pts[hs+1][0],pts[hs+1][1]+.1,pts[hs+1][2],r(.16,.24),2)
  }
  // A few rootlets near the tip so the ending reads as alive, not cut
  for(let j=0;j<2;j++){
   const i=n-3-j*2,[x,yy,z,w]=path[i]
   if(!(w>.06))continue
   const a=r(0,tau),L=r(.35,.6)
   limb([[x,yy,z,w*.45],[x+cos(a)*L*.5,yy-L*.35,z+sin(a)*L*.5,w*.22],[x+cos(a)*L,yy-L*.8,z+sin(a)*L,.008]],10,6,wood,.85)
  }
 }
 root([[-9.4,2.6],[-10.6,2.5],[-11.6,2.4],[-12.5,2.3],[-13.3,2.4],[-13.9,2.5]],.85,true)
 root([[-8.9,3.8],[-9.8,5.0],[-10.6,6.3],[-11.3,7.5],[-11.9,8.6],[-12.4,9.6]],.8,true)
 root([[-7.6,4.2],[-7.4,5.4],[-7.1,6.6],[-6.8,7.6],[-6.6,8.5]],.72,true,5,1.05)
 root([[-8.4,1.1],[-8.8,-.4],[-9.1,-1.8],[-9.4,-3.1],[-9.6,-4.4]],.78,true)
 root([[-9.6,1.3],[-10.8,.4],[-12,-.6],[-13.2,-1.4]],.62,false)
 // Roots that break out of the rock faces lower down and hang free
 function hang(pts,r0,veins,ex=.8){
  const n=pts.length,path=pts.map(([x,y,z],i)=>{const t=i/(n-1);return toLocal(x,y,z,r0*pow(1-t,ex)+.01)})
  limb(path,12*n,12,wood,1.05)
  if(veins){const vp=path.filter(p=>p[3]>.14);if(vp.length>2)limb(vp.map(([x,y,z,w],i)=>[x+.05*sin(i*2.3),y+w*.9,z+.05*cos(i*1.9),min(.022,w*.08)]),10*vp.length,5,gold)}
  for(const i of [1,n-3]){
   const [x,y,z,w]=path[i],a=r(0,tau),L=r(.3,.5)
   limb([[x,y,z,w*.4],[x+cos(a)*L*.4,y-L*.4,z+sin(a)*L*.4,w*.2],[x+cos(a)*L*.7,y-L,z+sin(a)*L*.7,.008]],10,6,wood,.85)
  }
 }
 // Above the pool: out of the terrace wall, over the little ledge, down to the bank
 // One continuous root: from the trunk across the terrace, over the lip, down to the pool bank
 hang([[-7.6,2.5,3.0],[-7.0,2.55,3.35],[-6.4,2.85,3.7],[-5.7,2.66,4.05],[-5.0,1.74,4.35],[-4.3,1.7,4.52],[-3.6,1.66,4.6],[-3.05,1.5,4.62],[-2.7,1.1,4.66],[-2.45,.5,4.72],[-2.3,-.25,4.8],[-2.2,-.68,4.98],[-2.08,-.95,5.28],[-1.98,-1.32,5.42],[-1.9,-1.6,5.52],[-1.84,-1.72,5.72],[-1.8,-1.86,5.92],[-1.79,-2.02,6.05]],.62,true,1.45)
 // Grows out of the tree-side terrace wall (x=-3) and creeps away along its foot toward the lookout
 hang([[-3.75,.62,-.3],[-3.15,.5,-.38],[-2.75,.3,-.58],[-2.42,.24,-.92],[-2.3,.22,-1.32],[-2.42,.2,-1.78],[-2.62,.18,-2.2],[-2.52,.16,-2.6],[-2.45,.15,-2.9],[-2.42,.12,-3.15],[-2.4,-.08,-3.5],[-2.38,-.45,-3.88],[-2.4,-.95,-4.15],[-2.44,-1.5,-4.3],[-2.5,-2.05,-4.32],[-2.55,-2.5,-4.22],[-2.58,-2.8,-4.08]],.5,true)
 // Sprawling limbs, each ending in a cluster of foliage
 const crown=new Batch(commonShader(std(0xffffff,{map:leafMaps[2],vertexColors:true,alphaTest:.47,side:T.DoubleSide,roughness:.55,emissive:0x0c2a24,emissiveMap:leafMaps[2]}),true),tree,'Crown • clustered leaves')
 function leaf(x,y,z,len,width,theta,elevation,col){
  const u=cos(theta),v=sin(theta),cols=2,rows=2
  for(let i=0;i<=rows;i++){
   const t=i/rows,q=len*t,ang=elevation-.9*t*.56,dx=q*cos(ang),dy=q*sin(ang),b=sin(pi*t)
   for(let j=0;j<=cols;j++){
    const s=j/cols*2-1,l=s*width*.5
    const idx=crown.v(pt(x+u*dx-v*l,y+dy+abs(l)*.25*b,z+v*dx+u*l),[j/cols,t],col.clone().multiplyScalar(.45+.75*t+.2*b),.02*q*t)
    if(i&&j)crown.quad(idx-cols-2,idx-1,idx,idx-cols-1)
   }
  }
 }
 function clump(x,y,z,R){
  // A few twigs fan out from the branch tip; leaves gather around the twig ends and along them
  const hubs=[[x,y,z,.42]]
  for(let k=0;k<4;k++){
   const a=r(0,tau)+k*tau/4,e=r(-.15,.55),c=sqrt(1-e*e),L=R*r(.6,.85)
   const ex=x+L*c*cos(a),ey=y+L*e*.6,ez=z+L*c*sin(a)
   limb([[x,y-.1,z,.08],[(x+ex)/2,(y+ey)/2+.12,(z+ez)/2,.05],[ex,ey,ez,.014]],12,6,wood,.9)
   hubs.push([ex,ey,ez,.36],[(x+ex)/2,(y+ey)/2+.1,(z+ez)/2,.3])
  }
  const n=floor(18*R*R)
  for(let i=0;i<n;i++){
   const [hx,hy,hz,hr]=hubs[i%hubs.length],a=r(0,tau),e=r(-.4,1),c=sqrt(1-e*e),d=R*hr*Math.cbrt(r(.15,1))
   const px=hx+d*c*cos(a),py=hy+d*.6*e,pz=hz+d*c*sin(a)
   const lift=e>.3?r(.2,.9):r(-.6,.2)
   const tone=new C(pick([0x5fae8a,0x4f9c86,0x6fbf8e,0x3f8a7a,0x86c98a,0x2f7a6e])).multiplyScalar(.75+.45*(e+1)/2)
   leaf(px,py,pz,r(.76,1.16),r(.57,.81),a+r(-.6,.6),lift,tone)
  }
 }
 const beads=[]
 const clumps=[]
 const ends=[[-7.6,10.4,-1.4],[-5.6,12,-4.6],[-1.4,12.8,-6.6],[3.6,12.6,-5.4],[7.2,11.2,-1.8],[7.4,10.2,2.4],[-6.6,9.8,2.8],[2.2,12.4,1.4],[-2.6,13.2,-1.4],[.4,10.8,4.2]]
 for(const [x,y,z] of ends){
  const s0=strandTops[floor(r(0,5))],y0=r(6.6,8)
  const mid=[x*.45,y0+(y-y0)*.3,z*.45-.3]
  limb([[s0[0]*.6,y0,s0[2]*.6,.62],[mid[0],mid[1],mid[2],.42],[x*.82,y-.6,z*.82,.24],[x,y,z,.08]],36,14)
  clumps.push([x,y+.3,z,r(1.7,2.3)])
  for(let j=0;j<2;j++){
   const fx=x*.7+r(-1.6,1.6),fy=y-r(-.4,1.2),fz=z*.7+r(-1.6,1.6)
   limb([[mid[0],mid[1],mid[2],.3],[(mid[0]+fx)/2,(mid[1]+fy)/2+.5,(mid[2]+fz)/2,.18],[fx,fy,fz,.05]],22,9)
   clumps.push([fx,fy+.2,fz,r(1.2,1.7)])
  }
 }
 for(const [x,y,z,R] of clumps)clump(x,y,z,R)
 // Golden racemes hang from the underside of the clusters
 for(const [x,y,z,R] of clumps){
  for(let k=0;k<3;k++){
   const X=x+r(-.8,.8)*R,Z=z+r(-.8,.8)*R,Y=y-R*.45
   if(abs(X)<2.2&&Z>.4)continue
   const H=r(4.2,7.2),slope=r(-.25,.25),drop=t=>[X+.1*sin(t*pi)+slope*t,Y-H*t,Z+t*.1]
   limb([0,.2,.4,.6,.8,1].map(t=>[...drop(t),.022-.014*t]),14,5,twig,.78,0xbda040)
   for(let i=1;i<=10;i++){
    let [u,h,v]=drop(i/10),m=r(.034,.07)*(1.15-.35*i/10)
    u+=i%2?-.05:.05
    beads.push(...pt(u,h,v),m*2.9)
    if(i%3===0)sparks.push([...pt(u,h,v),r(0,tau),.42])
   }
  }
 }
 // Curled silken bracts cup the resting form, each with a bright rim and a curled tip.
 function petal(b,path,w,a,color,vein){
  let curve=new T.CatmullRomCurve3(path.map(p=>vec(...p)))
  let normal=vec(...a).normalize(),veins=[]
  for(let i=0;i<=14;i++){
   const t=i/14,f=sin(pi*t),p=curve.getPoint(t),d=curve.getTangent(t)
   const u=normal.clone().cross(d).normalize(),n=d.clone().cross(u)
   for(let q=0;q<=6;q++){
    const s=q/3-1,r=w*pow(max(0,f),.62)*(1.18-.34*t)
    const v=p.clone().addScaledVector(u,r*s).addScaledVector(n,r*(.17-.35*abs(s)))
    if(q===3&&!(i%2))veins.push([...v.toArray(),.007])
    let tint=new C(color).multiplyScalar((.44+.47*f+.37*t)*(1.15-.26*abs(s)))
    const vi=b.v(pt(...v.toArray()),[q/6,t],tint)
    if(i&&q)b.quad(vi-8,vi-7,vi,vi-1)
   }
  }
  if(vein)limb(veins,11,4,gold)
 }
 // Nest of fine dry grass in the cradle: a woven rim, a soft hollow floor and stray wisps
 const hay=new Batch(std(0xffffff,{vertexColors:true,side:T.DoubleSide,roughness:.92,emissive:0x3a2008,emissiveIntensity:.5}),tree,'Cradle • dry grass nest')
 {
  let q=88231
  const rn=(a=0,b=1)=>(q=(Math.imul(q,1664525)+1013904223)>>>0,a+(b-a)*q/4294967296)
  const tones=[0xd9bf85,0xc8a465,0xb38a52,0xe6d3a0,0x9c7b4a,0xcfae6e]
  const C0=[0,.14,1.25]
  function straw(pts,w,col){
   const n=pts.length-1
   for(let i=0;i<=n;i++){
    const p=pts[i],q2=pts[min(n,i+1)],q1=pts[max(0,i-1)]
    const dx=q2[0]-q1[0],dz=q2[2]-q1[2],l=hypot(dx,dz)||1
    const nx=-dz/l*w*.5,nz=dx/l*w*.5,f=1-.55*abs(i/n-.5)*2
    const c=col.clone().multiplyScalar(.75+.4*sin(pi*i/n))
    const a=hay.v(pt(p[0]+nx*f,p[1]+.004,p[2]+nz*f),[0,i/n],c)
    hay.v(pt(p[0]-nx*f,p[1]-.004,p[2]-nz*f),[1,i/n],c)
    if(i)hay.quad(a-2,a-1,a+1,a)
   }
  }
  // Rim: strands wound around the bowl in overlapping layers
  for(let j=0;j<520;j++){
   const R=rn(.62,1.0),a0=rn(0,tau),span=rn(.5,1.4),lift=rn(-.05,.2),pts=[]
   for(let i=0;i<=10;i++){
    const t=i/10,a=a0+span*t,rr=R+.05*sin(t*7+j)
    pts.push([C0[0]+rr*cos(a),C0[1]+lift+.18*(rr-.62)+.03*sin(t*9+j)+(R-.62)*.25,C0[2]+rr*.66*sin(a)])
   }
   straw(pts,rn(.012,.024),new C(tones[j%6]))
  }
  // Floor: finer strands criss-crossing the hollow, dipping toward the middle
  for(let j=0;j<760;j++){
   const a=rn(0,tau),d=sqrt(rn(0,1))*.66,L=rn(.35,.8),th=rn(0,tau),pts=[]
   const cx=C0[0]+d*cos(a),cz=C0[2]+d*.66*sin(a)
   for(let i=0;i<=8;i++){
    const t=i/8-.5,x=cx+L*t*cos(th),z=cz+L*t*.66*sin(th)
    const rr=hypot((x-C0[0]),(z-C0[2])/.66)
    pts.push([x+.02*sin(i*2+j),C0[1]+.07+.2*rr*rr+.018*sin(i*3+j)+(j%3)*.008,z])
   }
   straw(pts,rn(.01,.018),new C(tones[(j+3)%6]).multiplyScalar(.9))
  }
  // Stray wisps poking out over the rim
  for(let j=0;j<90;j++){
   const a=rn(0,tau),R=rn(.8,1.02),L=rn(.18,.42),out=rn(.6,1.2),pts=[]
   for(let i=0;i<=6;i++){
    const t=i/6,rr=R+L*t*out
    pts.push([C0[0]+rr*cos(a+.3*t),C0[1]+.2+L*t*.55-L*t*t*.45,C0[2]+rr*.66*sin(a+.3*t)])
   }
   straw(pts,rn(.008,.014),new C(tones[(j+1)%6]))
  }
 }
 hay.flush(false)
 for(let i=0;i<36;i++){
  let a=r(0,tau),l=r(1.94,3.23),x=l*cos(a),z=l*sin(a)
  if(abs(x)<1&&z>0)continue
  const [X,,Z]=pt(x,0,z),g=atCell(X,Z)?.y;if(g===undefined)continue
  plants(X,g+.025,Z,r(.114,.42),2)
 }
 wood.flush();crown.flush(true,true);gold.flush(false);twig.flush(false)
 lamp(tree,...pt(-2.9,4.6,1.8),0xffbd5f,3.4,6.5)
 lamp(tree,...pt(2.6,4.4,1.2),0xffba5b,2.2,6)
 const light=lamp(tree,...pt(-.18,1.1,2.2),0xff8c20,4.2,7.5)
 const aura=glow(...pt(.04,.9,1.5),4.2,0xffaf31,.55,.8)
 glow(...pt(0,1.4,1.1),3.2,0xffc25a,.35,1)
 glow(...pt(0,.32,1.94),1.71,0xffae30,.21,.33)
 // Shader-animated pollen uses a single draw call including the raceme halos.
 const fixed=sparks.length
 // Scattered fireflies drift over the worn track past the tree roots.
 for(let i=0;i<61;i++){
  const x=r(-6.6,.95),z=2.32-.7*sin(x*.69+.72)+r(-.24,.24)
  let y=atCell(x,z)?.y;if(y===undefined)continue
  sparks.push([x,y+r(.13,.46),z,r(0,tau),r(.044,.123)])
 }
 for(let j=0;j<520;j++){
  const a=r(0,tau),d=r(.5,4.6)
  sparks.push([...pt(cos(a)*d,r(.1,3.2),1.9+.75*d*sin(a)),r(0,tau),r(.067,.16)])
 }
 for(let j=0;j<260;j++){
  const a=r(0,tau),d=r(2,8.5)
  sparks.push([...pt(cos(a)*d,r(3.5,11),-1.5+.8*d*sin(a)),r(0,tau),r(.06,.13)])
 }
 const gp=new T.BufferGeometry()
 gp.setAttribute('position',new T.Float32BufferAttribute(sparks.flatMap(s=>s.slice(0,3)),3))
 gp.setAttribute('aBloom',new T.Float32BufferAttribute(sparks.flatMap(([x,y,z,p,r],i)=>[p,r,i<fixed?0:1]),3))
 const dia={value:1}
 const sm=new T.ShaderMaterial({
  transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  uniforms:{stamp:{value:time.value},dia},
  vertexShader:`
   uniform float stamp,dia;
   attribute vec3 aBloom;
   varying float pulse;
   void main(){
    vec3 p=position;
    float k=aBloom.x, a=stamp*(.52+.07*k)+k;
    p+=aBloom.z*vec3(.17*sin(a),.25*sin(a*.81+p.z),.19*cos(a*.75+k));
    pulse=.57+.43*sin(2.3*a+position.x);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    gl_PointSize=max(2.5,dia*aBloom.y*(1.+pulse*.45));
   }`,
  fragmentShader:`
   varying float pulse;
   void main(){
    float d=2.*length(gl_PointCoord-.5);
    if(d>1.)discard;
    vec3 col=mix(vec3(1.,.41,.03),vec3(1.,.98,.62),1.-smoothstep(.11,.26,d));
    gl_FragColor=vec4(col,pulse*(.62*exp(-4.*d*d)+1.-smoothstep(.04,.19,d)));
   }`
 })
// Nectar beads as round lit sprites (one draw call instead of ~1,200 small spheres)
 const gb=new T.BufferGeometry(),bp=[],bs=[]
 for(let i=0;i<beads.length;i+=4){bp.push(beads[i],beads[i+1],beads[i+2]);bs.push(beads[i+3])}
 gb.setAttribute('position',new T.Float32BufferAttribute(bp,3));gb.setAttribute('aSize',new T.Float32BufferAttribute(bs,1))
 const bm=new T.ShaderMaterial({uniforms:{dia},vertexShader:`
   uniform float dia; attribute float aSize;
   void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=max(1.5,dia*aSize);}`,
  fragmentShader:`
   void main(){
    vec2 q=gl_PointCoord-.5;q.x*=1.5;float d=2.*length(q);
    if(d>1.)discard;
    float lit=clamp(1.15-length(q-vec2(-.12,-.14))*2.2,0.,1.);
    gl_FragColor=vec4(mix(vec3(1.,.62,.12),vec3(1.,.95,.62),lit)*1.25,1.);
   }`})
 const nectar=new T.Points(gb,bm);nectar.name='Nectar beads';tree.add(nectar)
 const dust=new T.Points(gp,sm);dust.renderOrder=6;air.add(dust)
 onFrame.push(t=>{
  sm.uniforms.stamp.value=t;dia.value=.69*view.height*camera.projectionMatrix.elements[5]
  const u=sin(1.84*t)+.37*sin(t*2.34)
  light.intensity=3.6+.4*u;aura.material.opacity=.5+.05*u
 })
 seed=prevSeed
}
