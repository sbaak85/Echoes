// Grid coordinates are shared by top meshes, dressing and the route checks.
const pitch=.72
const pads={
 in:[1,-36,1.65],
 gate:[1,-18,1.65],
 grove:[-7,-18,2.05],
 spring:[-7,-8,1.35],
 fork:[1,-8,0.48],
 east:[11,-18,0.6],
 ledge:[11,-8,-0.38],
 shelf:[11,2,-0.9],
 heart:[1,2,0.04],
 high:[-17,-8,2.08],
 west:[-17,2,1.07],
 arch:[-9,2,0.35],
 ash:[-9,13,1.15],
 snag:[1,13,0.28],
 end:[1,21,-0.55],
 wing:[11,13,-0.33],
 spur:[-9,21,0.25],
 approach:[1,-27,1.65]
}
const circuits=[
 "in approach gate",
 "gate grove spring fork",
 "gate east ledge fork",
 "spring high west arch heart fork",
 "arch ash snag",
 "heart shelf ledge",
 "snag end spur ash",
 "snag wing"
]
const tiles=new Map(),paths=[],perches=[]
const key=(i,j)=>i+':'+j
const moisture=(x,z)=>clamp(.41+(x-z)*.034+.075*sin(.83*x-.2*z))
function makeTrail(){
 // Two tiles wide between crowns. Interpolate only on the exposed risers.
 for(const [name,[i,j,h]] of Object.entries(pads)){
  const large=['gate','snag','east','ash','spring','heart','end'].includes(name)
  const w=large?3:2,d=large||name==='ledge'?3:2
  for(let u=-w;u<w;u++)for(let v=-d;v<d;v++){
   if(abs(u+.5)+abs(v+.5)===w+d-1&&r()<.67)continue
   tiles.set(key(i+u,j+v),{i:i+u,j:j+v,h,name})
  }
 }
 for(const circuit of circuits){
  const steps=circuit.split(' ')
  for(let k=1;k<steps.length;k++){
   const [a,b,y]=pads[steps[k-1]],[c,d,h]=pads[steps[k]]
   const n=abs(c-a)+abs(d-b),dx=(c-a)/n,dz=(d-b)/n
   if(dx*dz)throw Error('Non-axial ridge')
   const rows=[]
   for(let t=0;t<n;t++){
    let i=a+dx*t+min(0,dx),j=b+dz*t+min(0,dz)
    if(!tiles.has(key(i,j)))rows.push([i,j])
   }
   rows.forEach(([i,j],m)=>{
    const f=(m+1)/(rows.length+1)
    for(let u=-1;u<=0;u++){
     const x=i+abs(dz)*u,z=j+abs(dx)*u
     tiles.set(key(x,z),{i:x,j:z,h:y+(h-y)*f,arch:sin(pi*f)})
    }
   })
  }
 }
 for(let t of tiles.values()){
  const {i,j,h}=t
  t.x=(i+.5)*pitch;t.z=(j+.5)*pitch
  t.edge=[[-1,0],[1,0],[0,1],[0,-1]].filter(([u,v])=>!tiles.has(key(i+u,j+v)))
  paths.push([t.x,h,t.z,t.edge.find(([u])=>u)?.[0]||0])
 }
}
function buildRocks(){
 const rock=tex(basalt),soil=tex(ash)
 // Desaturate the old crater palette, retaining its granular relief.
 for(const t of [soil,rock]){
  const c=t.image.getContext('2d'),d=c.getImageData(0,0,t.image.width,t.image.height)
  for(let i=0;i<d.data.length;i+=4){
   let l=d.data[i]*.32+d.data[i+1]*.55+d.data[i+2]*.13
   l=t===rock?57+l*1.41:99+l*.99
   d.data.set([l,l,l],i)
  }
  c.putImageData(d,0,0)
 }
 function batch(name,t){return new Batch(std(0xffffff,{map:t,bumpMap:t,bumpScale:.095,vertexColors:true,flatShading:true}),ruins,name)}
 const shafts=batch('Spire basalt',rock),tops=batch('Crown trail',soil),remote=batch('Spire caps',soil)
 function shaft(x,z,h,s,live=false,needle=false,arch=0){
  const w=s*.5,corner=r(.14,.38),a=1-corner,b=r(.72,.93)
  const rim=[[-a,-1],[-1,-b],[-1,a],[-b,1],[a,1],[1,b],[1,-a],[b,-1]]
  const hue=new C(pick([0x9292a8,0x9094a6,0xb0aabc,0x9c9bb1,0xb1a6b5])).multiplyScalar(r(.78,1))
  const u=r(0,3),v=r(0,3),cap=live?tops:remote
  let prev
  const ring=(y,k,variation,brightness)=>{
   const row=rim.map(([dx,dz],i)=>{
    const px=x+dx*w*(k+r(-variation,variation)),pz=z+dz*w*(k+r(-variation,variation)),py=y+r(-variation,variation)*w
    return shafts.v([px,py,pz],[u+(i<5?i:8-i)*w*.33,v+py*.23],hue.clone().multiplyScalar(brightness*r(.84,1)))
   })
   if(prev)for(let i=0;i<8;i++){let j=(i+1)%8;shafts.quad(prev[i],prev[j],row[j],row[i])}
   prev=row
  }
  if(arch){
   ring(h-1.1-5.7*(1-arch)+r(-.15,.15),.87,.06,.53)
   for(let i=1;i<7;i++)shafts.tri(prev[0],prev[i+1],prev[i])
  }else{
  ring(-32,1.06,.03,.38)
  ring(h-5.3,1.02,.05,.69)
  ring(h-r(1.4,3.4),1,.08,.74)
  }
  ring(h-.94*s,1,.06,.62)
  ring(h-.88*s,1.045,.033,.93)
  ring(h-.155*s,1,.048,1.1)
  ring(h,needle?.26:.985,0,1.85)
  let k=needle?.26:.985
  const tint=live?new C(0xb8a9b7).lerp(new C(0xdcc290),moisture(x,z)).multiplyScalar(r(.81,1.09)):hue
  const row=rim.map(([dx,dz])=>cap.v([x+dx*w*k,h,z+dz*w*k],[u+dx*w*.4,v+dz*w*.4],tint.clone().multiplyScalar(live?1.14:1.06)))
  for(let i=1;i<7;i++)cap.tri(row[0],row[i],row[i+1])
 }
 makeTrail()
 for(const t of tiles.values())shaft(t.x,t.z,t.h,pitch,true,false,t.arch)
 // Reject any projected summit crossing a trail at the home elevation.
 const skyline=[]
 function tower(x,z,h,size,n=3,spire=false){
  const radius=size*n*.5
  if(skyline.some(([a,b,w])=>hypot(x-a,z-b)<w+radius+.42))return
  for(const [px,y,pz] of paths){
   const side=abs((x-z)-(px-pz))*.707
   const front=((x+z)-(px+pz))*.707
   if(side<radius*1.25+.47&&front>-radius*1.18-.48&&front<(h-y)*1.17+radius*1.3+.44)return
  }
  skyline.push([x,z,radius])
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
   const a=i-(n-1)*.5,b=j-(n-1)*.5
   if(n>=3&&abs(a)+abs(b)>n-1.1&&r()<.46)continue
   const H=max(3.2,h-max(0,hypot(a,b)-.47)*r(.82,1.95)-r(0,.38))
   shaft(x+a*size,z+b*size,H,size,false,spire)
   if(!spire&&i===floor(n/2)&&j===floor(n/2))perches.push([x+a*size,H,z+b*size])
  }
 }
 // Narrow pinnacles framed in the gaps between return paths.
 for(const [i,j,y] of [[-10,-1.5,5.48],[-2,9.5,4.35],[7.5,-10.5,4.97],[8,-.5,4.44],[-2.5,18.5,3.61],[0,-11.5,5.56]]){
  tower(i*pitch,j*pitch,y,.274,3,true)
 }
 seed=75327
 for(let [i,j,h] of [[2,-12,5.2],[1,8,4.35],[-12,-3,4.6],[-4,7,4],[6,-13,5.8],[6,-3,4.2],[-4,17,3.8],[-19,11,6.7],[15,-7,5.2],[14,9,6.4],[4,22,5.4],[-16,18,7.1],[-20,-1,7.5],[-9,-14,5.6]])tower(i*pitch,j*pitch,h,.46,3)
 for(let i=0;i<1650;i++){
  const x=r(-32,30),z=r(-33,31)
  if(abs(x-z)>40||abs(x+z)>49)continue
  const needle=r()<.22
  tower(x,z,r(4.8,9.55),needle?r(.18,.32):r(.4,.77),pick([2,3,3,4]),needle)
 }
 for(let g of [shafts,tops,remote])g.flush()
}
