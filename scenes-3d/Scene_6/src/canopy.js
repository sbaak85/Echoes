const leaves=leafMaps.map((map,i)=>new Batch(commonShader(std(0xffffff,{map,vertexColors:true,alphaTest:.47,side:T.DoubleSide,roughness:.52,emissive:i===3?0x192e58:0x193119,emissiveMap:map}),true),jungle,['Split leaves','Tree ferns','Ivy','Night lilies'][i]))
const stems=new Batch(commonShader(std(0xffffff,{vertexColors:true,side:T.DoubleSide}),true),jungle,'Trailers')
function blade(k,x,y,z,len,width,theta,elevation,bow,twist,shade,stiff=1){
 const g=leaves[k],cols=len>.78?8:len>.35?4:2,rows=len>.78?15:len>.35?7:3
 const u=cos(theta),v=sin(theta),p=g.p.length/3,origin=r(.77,1.14)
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
// Offset individual luminaires and uncurling fiddleheads from the same rosette.
const bead=new T.SphereGeometry(1,28,16)
const blue=std(0x0b7aac,{roughness:.16,metalness:.46,emissive:0x004d96})
blue.onBeforeCompile=s=>s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
 float e=pow(1.-abs(normal.z),1.52);
 outgoingLight=outgoingLight*.53+vec3(.0,.51,1.)*e+vec3(.12,.76,.96)*pow(e,4.);
 outgoingLight+=vec3(.9,1.,1.)*pow(max(0.,dot(normal,normalize(vec3(-.4,.54,.75)))),76.);
 #include <opaque_fragment>`)
const luminous=[]
function bloom(x,y,z,s){
 const phase=r(0,tau)
 for(let j=0;j<4;j++){
  const a=phase+j*2.4,dx=cos(a),dz=sin(a),h=s*r(.67,1.04),L=s*r(.25,.61)
  const p=[]
  if(j===3){
   for(let i=0;i<42;i++){
    const t=i/41,angle=t*8.7,rad=(1-t*.91)*s*.226
    const d=rad*sin(angle)+L
    p.push([x+dx*d,y+h-rad*cos(angle),z+dz*d])
   }
   for(let i=1;i<=10;i++)p.unshift([x+dx*L*(1-i/10)**2,y+(h-s*.226)*(1-i/10),z+dz*L*(1-i/10)**2])
  }else{
   for(let i=0;i<=20;i++){
    let t=i/20,d=L*t*t+.058*sin(t*6)
    p.push([x+dx*d,y+h*t,z+dz*d])
   }
  }
  const curve=new T.CatmullRomCurve3(p.map(q=>vec(...q))),tube=new T.TubeGeometry(curve,p.length,.014*s,7,false)
  let m=std(0x056377,{emissive:0x047c9b,roughness:.41,vertexColors:true})
  let aColor=[]
  for(let k=0;k<tube.attributes.position.count;k++)aColor.push(.42,.88,.92)
  tube.setAttribute('color',new T.Float32BufferAttribute(aColor,3))
  const stalk=mesh(tube,m,jungle,'Spiral tendril')
  if(j===3)continue
  const q=p.at(-1),R=s*(j===0?.116:r(.049,.083))
  let o=mesh(bead,blue,jungle,'Nectar pearl')
  o.position.set(...q);o.scale.setScalar(R)
  const halo=glow(...q,R*5.4,0x05afff,.38)
  luminous.push([o,halo,stalk,phase+j,...q])
 }
}
onFrame.push(t=>{
 for(let [o,halo,stalk,p,x,y,z] of luminous){
  let a=sin(t*1.28+p)*.024,b=cos(t*1.54+p)*.016
  const base=stalk.geometry.attributes.position
  if(!stalk.userData.origin){
   const v=vec(0,0,0)
   for(let j=0;j<7;j++)v.add(vec(base.getX(j),base.getY(j),base.getZ(j)))
   v.multiplyScalar(1/7);stalk.geometry.translate(-v.x,-v.y,-v.z);stalk.position.copy(v);stalk.userData.origin=v
  }
  stalk.rotation.set(a,0,b)
  o.position.set(x,y,z).sub(stalk.position).applyQuaternion(stalk.quaternion).add(stalk.position)
  halo.position.copy(o.position);halo.material.opacity=.42+.17*sin(2.2*t+p)
 }
})
lamp(jungle,6.53,1.21,6.42,0x12adff,2.24,2.82)
lamp(jungle,11.61,1.1,2.15,0x12bdff,1.65,2.59)

// Keep the old foliage, vines and grass on their original random stream.
function populateBank(plants,vines){
for(let [x,y,z,s,k,gone] of plants){
 muted=gone
 const count=k===2?6:k===3?16:12,a=r(0,tau)
 for(let j=0;j<count;j++){
  let q=j/count,theta=a+2.39996*j,t=k
  if(k===0&&j%3===0)t=2
  if(k===3&&j%5===0)t=0
  let l=s*(1-q*.35)*r(.71,1.12)
  blade(t,x,y-.025*s,z,l,l*r(.36,.62),theta,.58+q*1.1,r(1.36,2.15),r(-.82,.82),k===1?1.22:k===2?1.47:k===3?1.15:1.47)
 }
 if(k===3)bloom(x,y,z,s)
}
for(let [x,y,z,s,dir,gone] of vines){
 muted=gone
 let pts=[],n=1+floor(s/.082),ph=r(0,tau)
 for(let i=0;i<=n;i++){
  let t=i/n,d=.088+.066*sin(t*pi),a=.054*sin(t*6+ph)
  let p=[x+(dir?a:d),y-s*t,z+(dir?d:a)]
  pts.push(p)
  if(i<n)blade(2,...p,r(.125,.25)*(1-.5*t),r(.05,.108)*(1-.47*t),dir?pi*.5+(-1)**i*1.18:(-1)**i*1.04,r(-.51,.52),1.4,r(-.5,.5),r(1.04,2.6),2)
 }
 cord(pts,.012,new C(0x587828))
}
muted=false
}
populateBank(foliage.slice(0,originalPlants),trails.slice(0,originalTrails))
{
 const saved=seed
 seed=610306
 populateBank(foliage.slice(originalPlants,campPlants),trails.slice(originalTrails,campTrails))
 seed=60631
 populateBank(foliage.slice(campPlants),trails.slice(campTrails))
 seed=saved
}
for(let g of [...leaves,stems])g.flush(true,true)

