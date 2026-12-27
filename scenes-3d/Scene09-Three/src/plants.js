// Receding spires at the edge of the gorge. Keep the playable terraces unobstructed.
for(let i=0;i<128;i++){
 let a=tau*(i/128),radius=r(10.6,18.5)
 const x=cos(a)*radius
 let z=sin(a)*radius
 // Pull distant spires beyond the new landing without rerolling the scenery.
 if(x>-6.5&&x<2.5&&z< -8&&z> -14.5)z-=4.7
 const h=x+z>1?r(-9,-6.75):r(-4,6),w=r(1.34,3),d=r(1.34,3)
 // Nothing may stand in the entrance landing, nor rise in front of it.
 let y=h
 if(x+w/2>-6.6&&x-w/2<2.65&&z+d/2>-17.6&&z-d/2< -9.5)z=-17.7-d/2-clamp((-9.5-z)/9)*3.4
 else if(x>2.4&&z< -8)y=min(h,1+(x-w/2-2.6)*1.41)
 rock(x,y,z,w,d,y+25,false)
 if(h>-2&&r()<.75)plants(x,y,z,r(.56,1.61),0)
}
for(let i=0;i<32;i++){
 let x=r(-9.55,-4.05),z=r(-6.86,.25),y=r(2.48,6.22)
 rock(x,y,z,r(.75,1.93),r(.92,1.85),14,true)
 if(r()<.63)vine(x+.52,y,z+.41,2.7)
}
for(let i=0;i<27;i++){
 let x=r(-2.88,4.7),z=r(-9.7,-6.3),y=r(-1.54,2.26)
 if(x<-1)continue
 rock(x,y,z,r(.65,1.68),r(.66,1.75),11,true)
}
for(let i=0;i<21;i++){
 let x=r(-.82,1.09),z=r(-1.69,.69),y=r(-1.31,1.03)
 rock(x,y,z,r(.45,.9),r(.48,.96),10,true)
}
for(let i=0;i<15;i++){
 let x=r(5.75,9.1),z=r(1.38,4.71),y=r(-4.15,-1.95)
 rock(x,y,z,r(.571,1.5),r(.52,1.6),8,true)
}
for(let i=0;i<20;i++){
 let x=r(-2.4,1.5),z=r(8.79,10.84),y=r(-3.1,-1.9)
 rock(x,y,z,r(.4,1.3),r(.83,1.86),9,true)
}
for(const [x,y,z,sz,kind] of [
 [-1.77,5.45,4.32,1.59,1],[-1.06,5.24,4.59,1.25,0],[-1.38,5.35,.47,1.25,0],
 [.35,.99,.18,1.28,0],[.76,.76,.46,.96,3],[-2.92,1.82,-4.38,.99,3],
 [5.25,.03,-1.72,.73,0],[2.84,.923,-3.83,1.21,0],[-.78,1.46,-4.35,1.46,1],
 [3.11,.023,5.49,.5,3],[2.95,-.3,7.75,1.09,0],[5.79,-1.17,1.17,1.49,3],
 [6.8,-1.8,2.77,1.74,1],[.94,-1.63,9,1.37,3],[1.73,-1.28,9.15,1.11,0],[-.55,-.12,5.56,1.19,1],
 [-.48,.12,6.27,.93,0],[1.51,-.54,8.28,1.11,1],[-1.1,5.47,-.28,1.17,3]]){
 if((x>5.3||z>7.5||z<-4&&x>-.99||z>4.9&&x<0||x===.76))rock(x,y,z,sz*.65,sz*.63,y+7.5)
 plants(x,y,z,sz,kind)
}
// Dark riverbed and layered eroded banks
for(let i=0;i<27;i++){
 const z=.77+i*.367,h=-.18-.14*max(z-4.09,0)-.32*(z>5.31)-.28*(z>7.38)
 if(z<10.38)slab(.92,z,4.55,.54,h-.215,14,1,.041)
 for(const x of [-1.43,3.32]){
  if(x>0&&z<7.48)continue
  let y=h+r(.24,.91)
  rock(x+r(-.13,.13),y,z,r(.59,.94),r(.54,.94),13,r()<.38)
  if(i%2===0)rock(x+(x>0?.42:-.52),y+r(-.3,.27),z,r(.56,1.2),.95,14,r()<.55)
 }
}
for(let j=0;j<8;j++){
 let z=.77+.55*j
 rock(-7.15,r(5.32,5.76),z,1.05,.87,19,true)
 if(j<5)rock(-.68,r(-.21,.41),.74-j*.36,1.32,.61,10,true)
}
function brush(x,y,z,s){
 plants(x,y+.018,z,s,2)
 for(let j=0;j<4;j++){
  let k=r(.09,.25)*s
  slab(x+r(-.32,.32)*s,z+r(-.28,.28)*s,k,r(.6,1.27)*k,y+r(.016,.038),.066,2,.214,2.35,2)
 }
}
const pavingBeds=[paverBounds,[1,2.93,-3.98,-1.76,.912],[-2.97,-1.03,-8.77,-1.93,1.824],[-.33,3.1,1.27,2.99,0]]
for(const bed of pavingBeds){
 const [x1,x2,z1,z2,y]=bed,inscribed=bed===paverBounds
 for(let t=-1;t<=1;t+=2)for(let j=0;j<Math.ceil((z2-z1)*6);j++){
  let x=t===1?x2:x1,z=r(z1+.045,z2-.045)
  if(x===3.1&&z<3.14||x===1&&z<-2||x===-1.03&&z>-4||x===-.33)continue
  if(r()<.82)brush(x-t*r(.04,inscribed ? .1 : .19),y,z,r(.1,inscribed ? .28 : .41))
  if(r()<.33)vine(x+.1*t,y-.05,z,r(.86,2.78))
  if(t===1){
    let ry=y-r(.62,2.75)
    rock(x+r(-.03,.09),ry,z,r(.33,.59),r(.28,.57),10,r()<.35)
  }
 }
 if(z2>0){
  for(let i=0;i<13;i++){
   let x=r(x1,x2)
   brush(x,y,z2-r(.04,inscribed ? .08 : .2),r(.16,inscribed ? .24 : .37))
   if(i%3===0)vine(x,y,z2+.075,r(.61,2.14),1)
  }
 }
}
for(let j=0;j<20;j++){
 const x=r(5.3,8.4),z=r(-2.24,2.1)
 rock(x,r(-4.36,-3.19),z,r(.64,1.2),r(.71,1.3),13,true)
}
for(let j=0;j<11;j++){
 let z=r(-5.83,-4.37)
 rock(r(-.95,2.58),r(-2.98,-1.11),z,r(.68,1),r(.92,1.34),10,true)
}
for(let i=0;i<12;i++)plants(r(4.97,5.4),r(-2.35,-1.16),r(2,4.86),r(.55,1.54),pick([0,2]))
for(let i=0;i<16;i++)plants(r(-.33,1.7),r(-1.8,-1.1),r(8.13,9.4),r(.55,1.41),pick([0,2]))
// Creeping moss follows the splits in the paving, leaving the centers worn smooth.
const oldRng=seed
for(const [x0,x1,z0,z1,y] of pavingBeds){
 let nx=Math.round((x1-x0)/.94),nz=Math.round((z1-z0)/.94)
 for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
  let x=x0+(x1-x0)*i/nx,z=z0+(z1-z0)*j/nz
  if(r()<.24)continue
  for(let a=0;a<10;a++){
   const t=r(.04,.137),dx=r(-.12,.12),dz=r(-.13,.13),k=a%4===0?0:2
   slab(x+dx,z+dz,t,r(.4,1.1)*t,y+r(.006,.027),.052,k,.25,k===0?.95:1.82,k)
  }
 }
}
for(const [x,z,y] of [[-1.03,-3.98,1.824],[1,-1.76,.912]]){
 for(let i=0;i<8;i++)for(let j=0;j<2;j++){
  let a=x+(i<4?.39+i*.167:1.31+(i-4)*.17),c=z+(i<4?.54:0)+j*1.51
  for(let k=0;k<6;k++){
   let s=r(.023,.085)
   slab(a-r(.028,.092),c+(1-2*j)*r(0,.21),s*.8,s,y-i*.114+.009,.045,k===3?0:2,.22,1.78,2)
  }
 }
}
for(let [x,z,h,w] of boulders){
 let y=waterY(x,z)
 for(let i=0;i<5;i++){
  let a=tau*i/5
  rock(x+cos(a)*w*.47,y+h*r(.21,.79),z+sin(a)*w*.41,w*r(.27,.58),w*r(.31,.67),1.86)
 }
}
for(const [x,y,z,s] of foliage.slice(-28))slab(x,z,s*.67,s*.66,y,12,1,.195,.8)
rock(.35,.99,.18,.71,.63,10)
seed=oldRng
const originalPlants=foliage.length,originalTrails=trails.length
buildApproach()
const approachPlants=foliage.length,approachTrails=trails.length
buildLanding()
for(const s of surfaces)s.flush()
const leaves=leafMaps.map((map,i)=>new Batch(commonShader(std(0xffffff,{map,vertexColors:true,alphaTest:.47,side:T.DoubleSide,roughness:.59,emissive:i===3?0x112d44:0x071d0e,emissiveMap:map}),true),jungle,['Split leaves','Tree ferns','Ivy','Night lilies'][i]))
const stems=new Batch(commonShader(std(0xffffff,{vertexColors:true,side:T.DoubleSide}),true),jungle,'Trailers')
function blade(k,x,y,z,len,width,theta,elevation,bow,twist,shade,stiff=1){
 const g=leaves[k],cols=len>.48?4:2,rows=len>.48?8:3
 const u=cos(theta),v=sin(theta),p=g.p.length/3,origin=r(.77,1.14)
 let co=new C([0xaafce7,0xcfd89a,0xd7e89f,0x92d8ff][k]).multiplyScalar(shade*origin)
 for(let i=0;i<=rows;i++){
  let t=i/rows,q=len*t,ang=elevation-bow*t*.56
  let dx=q*cos(ang),dy=q*sin(ang),b=sin(pi*t)
  for(let j=0;j<=cols;j++){
   let s=j/cols*2-1,l=s*width*.5,w=twist*t
   let a=l*cos(w),h=l*sin(w)+abs(l)*.28*b+.044*len*sin(t*pi)
   const idx=g.v([x+u*dx-v*a,y+dy+h,z+v*dx+u*a],[j/cols,t],co.clone().multiplyScalar(.29+.77*t+.29*b-.056*abs(s)),stiff*q*t*.038)
   if(i&&j)g.quad(idx-cols-2,idx-1,idx,idx-cols-1)
  }
 }
}
function cord(pts,rad,c){
 let a=stems.p.length/3
 for(let i=0;i<pts.length;i++){
  let p=pts[i],t=i/(pts.length-1),w=rad*(1-.66*t)
  for(let j=0;j<4;j++){
   const b=stems.v([p[0]+w*cos(j*pi/2),p[1],p[2]+w*sin(j*pi/2)],[0,0],c,.024*t)
   if(i){const next=b+(j===3?-3:1);stems.quad(b-4,b,next,next-4)}
  }
 }
}
function glowTexture(){
 const c=document.createElement('canvas');c.width=c.height=128
 const ctx=c.getContext('2d'),s=ctx.createRadialGradient(64,64,0,64,64,64)
 for(const [k,v] of [[0,1],[.12,.75],[.32,.35],[.68,.08],[1,0]])s.addColorStop(k,'rgba(255,255,255,'+v+')')
 ctx.fillStyle=s;ctx.fillRect(0,0,128,128);return new T.CanvasTexture(c)
}
const soft=glowTexture()
function glow(x,y,z,size,color,opacity,sy=1){
 let o=new T.Sprite(new T.SpriteMaterial({color,map:soft,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending}))
 o.position.set(x,y,z);o.scale.set(size,size*sy,1);o.renderOrder=5;air.add(o);return o
}
const pearl=std(0x3278ce,{roughness:.22,metalness:.3,emissive:0x0074cd}),lightCore=new T.MeshBasicMaterial({color:0xbaffff})
const sphere=new T.SphereGeometry(1,16,10)
function bloom(x,y,z,s){
 for(let j=0;j<3;j++){
  const a=r(0,tau),off=s*r(.12,.49),h=s*r(.6,1.22)
  let points=[]
  for(let i=0;i<16;i++){
   let t=i/15
   points.push([x+cos(a)*off*t*t,y+h*t,z+sin(a)*off*t*t])
  }
  cord(points,.011*s,new C(0x21bcdd))
  let v=points.at(-1),o=mesh(sphere,pearl,jungle,'Lumen')
  o.position.set(...v);o.scale.setScalar(s*r(.027,.046));o.scale.y*=1.23
  let n=mesh(sphere,lightCore,jungle,'Light');n.position.copy(o.position).add(new V(.48,.86,.42).multiplyScalar(o.scale.x));n.scale.setScalar(o.scale.x*.28)
  glow(...v,s*.48,0x00eaff,.78)
 }
}
function populateBank(rosettes,vines,approach=false){
for(let [x,y,z,s,k] of rosettes){
 const count=k===2?6:k===3?16:12,a=r(0,tau)
 for(let j=0;j<count;j++){
  let q=j/count,theta=a+2.39996*j,t=k
  if(k===0&&j%3===0)t=2
  if(k===3&&j%5===0)t=0
  let l=s*(1-q*.35)*r(.71,1.12)
  blade(t,x,y-.025*s,z,l,l*r(.36,.58),theta,.58+q*1.1,r(1.36,2.15),r(-.82,.82),k===1?.85:k===2?1.62:1.14)
 }
 if(k===3)(approach?approachBloom:bloom)(x,y,z,s)
}
for(let [x,y,z,s,dir] of vines){
 let pts=[],n=1+floor(s/.082),ph=r(0,tau)
 for(let i=0;i<=n;i++){
  let t=i/n,d=.088+.066*sin(t*pi),a=.054*sin(t*6+ph)
  let p=[x+(dir?a:d),y-s*t,z+(dir?d:a)]
  pts.push(p)
  if(i<n)blade(2,...p,r(.125,.25)*(1-.5*t),r(.05,.108)*(1-.47*t),dir?pi*.5+(-1)**i*1.18:(-1)**i*1.04,r(-.51,.52),1.4,r(-.5,.5),r(1.04,2.6),2)
 }
 cord(pts,.012,new C(0x587828))
}
}
populateBank(foliage.slice(0,originalPlants),trails.slice(0,originalTrails))
{
 const saved=seed
 seed=60973
 populateBank(foliage.slice(originalPlants,approachPlants),trails.slice(originalTrails,approachTrails),true)
 seed=61637
 populateBank(foliage.slice(approachPlants),trails.slice(approachTrails),true)
 seed=saved
}
for(let g of [...leaves,stems])g.flush(true,true)
