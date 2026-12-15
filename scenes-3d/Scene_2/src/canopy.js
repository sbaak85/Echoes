const leaves=leafMaps.map((map,i)=>new Batch(commonShader(std(0xffffff,{map,vertexColors:true,alphaTest:.47,side:T.DoubleSide,roughness:.52,emissive:i===3?0x192e58:0x193119,emissiveMap:map}),true),jungle,['Split leaves','Tree ferns','Ivy','Night lilies'][i]))
const stems=new Batch(commonShader(std(0xffffff,{vertexColors:true,side:T.DoubleSide}),true),jungle,'Trailers')
function blade(k,x,y,z,len,width,theta,elevation,bow,twist,shade,stiff=1){
 const g=leaves[k],cols=len>.78?8:len>.35?4:2,rows=len>.78?15:len>.35?7:3
 const u=cos(theta),v=sin(theta),p=g.p.length/3,origin=r(.77,1.14)
 // Zero span reserves the original random sequence without emitting a blade.
 if(!len)return
 let co=new C([0xc5f8d6,0xcfd89a,0xd7e89f,0xe9cee3][k]).multiplyScalar(shade*origin)
 for(let i=0;i<=rows;i++){
  let t=i/rows,q=len*t,ang=elevation-bow*t*.56
  let dx=q*cos(ang),dy=q*sin(ang),b=sin(pi*t)
  for(let j=0;j<=cols;j++){
   let s=j/cols*2-1,l=s*width*.5,w=twist*t
   let a=l*cos(w),h=l*sin(w)+abs(l)*.28*b+.044*len*sin(t*pi)
   const idx=g.v([x+u*dx-v*a,y+dy+h,z+v*dx+u*a],[j/cols,t],co.clone().multiplyScalar(.29+.77*t+.29*b-.056*abs(s)),stiff*q*t*.029)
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
seed=1608043329
let plantIndex=0
for(let [x,y,z,s,k] of foliage){
 if(plantIndex===uplandPlants)seed=3592381571
 if(crownSeeds.has(plantIndex))seed=crownSeeds.get(plantIndex)
 plantIndex++
 // Keep the tread clear. Only shorten leaves immediately over the foothold.
 if(y>-.1&&z>2.52&&z<2.76&&x>3.08&&x<3.47)s=0
 if(y>-.1&&z>2.52&&z<2.76&&x>3.64&&x<3.8)s*=.72
 // Low ledge rosettes are independent of trunks and follow the rock batches.
 if(y< -1.5&&y> -2.4&&(
    (x>=1.2&&x<3.38&&z>=2.56&&z<=4.06)||
    (x>2.48&&x<=4.12&&z>5.36&&z<6.36)
 ))s=0
 const count=k===2?6:k===3?16:12,a=r(0,tau)
 for(let j=0;j<count;j++){
  let q=j/count,theta=a+2.39996*j,t=k
  if(k===0&&j%3===0)t=2
  if(k===3&&j%3===0)t=0
  let l=s*(1-q*.35)*r(.71,1.12)
  blade(t,x,y-.025*s,z,l,l*r(.36,.62),theta,.58+q*1.1,r(1.36,2.15),r(-.82,.82),k===1?1.22:k===2?1.47:k===3?.51:1.47)
 }

}
const originalIvy=1530011929
seed=1569597275
let runnerIndex=0
for(let [x,y,z,s,dir] of trails){
 // Continue the untouched highland stream after the new lower-bank trailers.
 if(runnerIndex++===uplandTrails)seed=originalIvy
 const rubbed=x>2.95&&x<3.25&&z>2.6&&z<2.8&&y>0

 let pts=[],n=1+floor(s/.082),ph=r(0,tau)
 for(let i=0;i<=n;i++){
  let t=i/n,d=.088+.066*sin(t*pi),a=.054*sin(t*6+ph)
  let p=[x+(dir?a:d),y-s*t,z+(dir?d:a)]
  pts.push(p)
  if(i<n)blade(2,...p,r(.125,.25)*(rubbed?0:1-.5*t),r(.05,.108)*(1-.47*t),dir?pi*.5+(-1)**i*1.18:(-1)**i*1.04,r(-.51,.52),1.4,r(-.5,.5),r(1.04,2.6),2)
 }
 if(!rubbed)cord(pts,.012,new C(0x587828))
}
for(let g of [...leaves,stems])g.flush(true,true)

