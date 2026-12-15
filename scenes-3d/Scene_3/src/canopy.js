const leaves=leafMaps.map((map,i)=>new Batch(commonShader(std(0xffffff,{map,vertexColors:true,alphaTest:.47,side:T.DoubleSide,roughness:.52,emissive:i===3?0x113762:0x193119,emissiveMap:map}),true),jungle,['Split leaves','Tree ferns','Ivy','Night lilies'][i]))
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
const pearlGeometry=new T.SphereGeometry(1,16,10)
function bloom(x,y,z,s){
 for(let j=0;j<3;j++){
  const a=r(0,tau),off=s*r(.12,.49),h=s*r(.6,1.22)
  let points=[]
  for(let i=0;i<16;i++){
   let t=i/15
   points.push([x+cos(a)*off*t*t,y+h*t,z+sin(a)*off*t*t])
  }
  cord(points,.011*s,new C(0x21bcdd))
  let v=points.at(-1),o=mesh(pearlGeometry,pearl,jungle,'Lumen')
  o.position.set(...v);o.scale.setScalar(s*r(.027,.046));o.scale.y*=1.23
  let n=mesh(pearlGeometry,lightCore,jungle,'Light');n.position.copy(o.position).add(new V(.48,.86,.42).multiplyScalar(o.scale.x));n.scale.setScalar(o.scale.x*.28)
  glow(...v,s*.48,0x00eaff,.78)
 }
}
function plantBanks(shoots,runners){
for(let [x,y,z,s,k] of shoots){
 const count=k===2?6:k===3?16:12,a=r(0,tau)
 for(let j=0;j<count;j++){
  let q=j/count,theta=a+2.39996*j,t=k
  if(k===0&&j%3===0)t=2
  if(k===3&&j%5===0)t=0
  let l=s*(1-q*.35)*r(.71,1.12)
  blade(t,x,y-.025*s,z,l,l*r(.36,.58),theta,.58+q*1.1,r(1.36,2.15),r(-.82,.82),k===1?1.02:k===2?1.66:1.38)
 }
 if(k===3)bloom(x,y,z,s)
}
for(let [x,y,z,s,dir] of runners){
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
// Preserve each existing bank's leaf shapes when the western outline changes.
function growBank(start,end,leafSeed,vineSeed){
 seed=leafSeed
 plantBanks(foliage.slice(start[0],end[0]),[])
 seed=vineSeed
 plantBanks([],trails.slice(start[1],end[1]))
}
growBank([0,0],westRim,1548875581,1481006360)
growBank(roadsStart,westVerge,4092009999,457462591)
growBank(vergeEnd,approachStart,2092941250,3212087706)
growBank(westRim,roadsStart,45365,83354)
growBank(westVerge,vergeEnd,42346,96092)
seed=46136040
{
 const saved=seed
 seed=603033
 plantBanks(foliage.slice(approachStart[0]),trails.slice(approachStart[1]))
 // Night lilies rooted on three exposed shelves of the stern ridge.
 // Keep their seed independent of the older banks and hanging vines.
 seed=23806
 plantBanks([
  [3.33,7.06,-14.69,.77,3],
  [5.9,5.81,-14.27,1.06,3],
  [6.17,.94,-12.1,.86,3]
 ],[])
 seed=saved
}
for(let g of [...leaves,stems])g.flush(true,true)

