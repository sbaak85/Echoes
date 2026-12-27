// Scene 6, south trail. The central flagstone seam and the two planting beds
// use the same 0.94 spacing as the lower end of the old road.
const approachPath={x1:-3.55,x2:-.45,z1:-12.53,z2:-8.77,y:1.824}
function buildApproach(){
 const saved=seed
 seed=60917
 const {z1,z2,y}=approachPath,mid=-2,half=2.82
 walkSurfaces.push(approachPath)
 slab(mid,(z1+z2)/2,2*half,z2-z1,y-.04,14,1,.01)
 // Plant both shoulders a little way along the original two-tile causeway.
 for(const side of [-1,1]){
  const X=d=>mid+side*d
  slab(X(1.88),z2+.45,1.86,.94,y-.05,14,2,.05,.92)
  for(let j=0;j<11;j++){
   const z=z1+.21+j*.424,x=X(half-.07+r(-.055,.047)),h=y+r(-.018,.105)
   slab(x,z,.39,.464,h,13.6,0,.128,.81)
   patch(x,h,z,r(.09,.23))
   if(j%3!==1)vine(x+side*.18,h,z,r(.95,3.14))
   if(j%3===1){
    const t=h-r(.4,1.42)
    rock(x+side*.34,t,z,.56,.77,12,true)
   }
  }
  for(let j=0;j<5;j++){
   const x=X(1.15+j*.36),z=z2+.87,h=y+r(-.032,.073)
   slab(x,z,.383,.38,h,13.4,0,.11,.86)
   patch(x,h,z,.155)
   vine(x,h,z+.18,r(.74,2.21),1)
   if(j!==0)plants(x,h,z,r(.31,.55),pick([0,1,2]))
  }
  // Uneven capstones, fiddleheads and overlapping fans, facing the open lane.
  for(const [d,offset,h,s,k] of (side<0?
   [[2.39,.24,.48,1.24,0],[1.84,.75,0,1.03,1],[2.49,1.35,.27,1.06,0],
    [1.96,1.93,0,1.17,3],[2.5,2.55,.16,1.26,1],[1.93,3.18,0,.85,0],
    [2.35,3.88,.07,1.13,0],[1.47,4.19,0,.69,1]]:
   [[2.18,.3,.21,1.17,1],[2.52,1.01,.09,1.04,0],[1.99,1.48,0,.94,0],
    [2.45,2.11,.22,1.06,1],[1.85,2.65,0,.82,1],[2.32,3.22,.08,1.04,3],
    [1.62,3.86,0,.74,0],[2.43,4.18,0,.97,0]])){
   const x=X(d),z=z1+offset
   if(h)slab(x,z,.76,.73,y+h,h+.17,0,.14,.69)
   patch(x,y+h,z,.24)
   plants(x,y+h+.015,z,s,k)
  }
  for(let j=0;j<44;j++){
   const a=r(.09,4.34),d=r(a>3.79?1.11:1.46,2.69),x=X(d),z=z1+a
   patch(x,y,z,r(.07,.19))
   plants(x,y+.023,z,r(.21,.5),pick([2,2,0,1]))
  }
 }
 // The landing now runs on past the old brink. Drop the greenery that hung where its floor is.
 const buried=([x,h,z])=>onLanding(x,z)&&h<y-.06
 for(const [list,gone] of [[foliage,buried],[trails,p=>onLanding(p[0],p[2])]]){
  const keep=list.filter((p,i)=>i<(list===foliage?originalPlants:originalTrails)||!gone(p))
  list.length=0;list.push(...keep)
 }
 buildEntranceSoil(mid,half,z1,z2,y)
 seed=saved
}
// Scene 6's ground: earth and turf over buried flagstones. Real pavers run under the whole lane; the
// painted soil lies on them and thins out towards the stairs. Repaint it with entrance-soil.cjs.
function buildEntranceSoil(mid,half,z1,z2,y){
 seed=61211
 for(let i=0;i<4;i++)for(let j=0;j<4;j++)
  slab(mid+.97*(i-1.5),z2-.94*(j+.5),.989,.959,y+r(-.013,.013),r(.24,.34),0,.074,.93)
 for(let i=-4;i<4;i++)for(let j=1;j<9;j++){
  const x=mid+.97*(i+.5),z=z2-.94*(j+.5)
  if(onLanding(x,z)&&(abs(i+.5)>2||j>3))slab(x,z,.989,.959,y+r(-.013,.013),r(.24,.34),0,.074,.93)
 }
 const [x0,x1,Z0,Z1]=[-6.6,2.6,-17.4,-2.6],pos=[],uv=[],index=[]
 for(const [a,b,c,d] of [[mid-half,mid+half,z1,z2],[mid-.97,mid+.97,z2,Z1],...landingRects]){
  const n=pos.length/3
  for(const [x,z] of [[a,c],[a,d],[b,d],[b,c]]){pos.push(x,y+.019,z);uv.push((x-x0)/(x1-x0),1-(z-Z0)/(Z1-Z0))}
  index.push(n,n+1,n+2,n,n+2,n+3)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(index);g.computeVertexNormals()
 const cut=im=>tex(im,0,0,im.width,im.height),map=cut(approachSoil),relief=cut(approachRelief)
 relief.colorSpace=T.NoColorSpace;map.anisotropy=relief.anisotropy=8
 const soil=commonShader(std(0xf3f0e1,{map,bumpMap:relief,alphaMap:relief,bumpScale:.019,roughness:.93,transparent:true,depthWrite:false}))
 const o=mesh(g,soil,ruins,'Scene 6 • entrance soil');o.receiveShadow=true;o.renderOrder=-1
}

// The rest of the landing, drawn by the user around the first one: [x1,x2,z1,z2], no overlaps.
const landingRects=[[-6.35,-4.82,-12.53,-9.75],[-6.35,2.4,-15.2,-12.53],[.82,2.4,-12.53,-11.65],[-3.7,2.4,-17.25,-15.2]]
function onLanding(x,z){return landingRects.some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d)}
function buildLanding(){
 const saved=seed,y=approachPath.y
 seed=61403
 // Open ground between the plant beds.
 walkSurfaces.push({x1:-3.35,x2:-.15,z1:-14.8,z2:-12.53,y},{x1:-1.6,x2:0,z1:-17.05,z2:-14.8,y},{x1:-.15,x2:1.9,z1:-15.05,z2:-14.45,y})
 for(const [a,b,c,d] of landingRects)slab((a+b)/2,(c+d)/2,b-a+.02,d-c+.02,y-.04,14,1,.01)
 // Same broken curb, ivy and rooted ledges as the first landing. [from, to, outward]
 for(const [x1,z1,x2,z2,nx,nz] of [[-6.35,-15.2,-6.35,-9.75,-1,0],[-6.35,-9.75,-4.82,-9.75,0,1],[-6.35,-15.2,-3.7,-15.2,0,-1],
  [-3.7,-17.25,-3.7,-15.2,-1,0],[-3.7,-17.25,2.4,-17.25,0,-1],[2.4,-17.25,2.4,-11.65,1,0],[.82,-11.65,2.4,-11.65,0,1]]){
  const l=Math.hypot(x2-x1,z2-z1),n=Math.round(l/.424),front=nx>0||nz>0
  for(let j=0;j<n;j++){
   const t=(j+.5)/n,x=x1+(x2-x1)*t-nx*.07+r(-.05,.05)*abs(nx),z=z1+(z2-z1)*t-nz*.07+r(-.05,.05)*abs(nz)
   // The way out at the back stays level with the path.
   const gate=nz<0&&z1< -17&&x>-1.7&&x<.1,h=y+(gate?r(-.02,.022):r(-.018,.105))
   slab(x,z,nx?.39:l/n+.04,nx?l/n+.04:.39,h,13.6,0,.128,.81)
   if(gate)continue
   patch(x,h,z,r(.09,.23))
   if(front&&j%3!==1)vine(x+nx*.18,h,z+nz*.18,r(.95,3.14),nx?0:1)
   if(front&&j%3===1)rock(x+nx*.34,h-r(.4,1.42),z+nz*.34,.56,.77,12,true)
   if(!front&&r()<.5)plants(x,h,z,r(.3,.62),pick([0,1,2]))
  }
 }
 // The four beds: tall fans on low capstones at the back, smaller leaves around them.
 for(const [cx,cz,R,big] of [
  [-4.3,-14.05,.8,[[-.35,-.45,.3,1.22,0],[.3,-.3,.12,1.02,1],[-.5,.35,.1,1.08,1],[.2,.4,0,.86,0]]],
  [-2.7,-15.9,.95,[[-.45,-.6,.36,1.28,1],[.35,-.62,.2,1.16,0],[-.05,.12,.06,1.12,3],[-.6,.42,0,1,0],[.52,.3,0,.78,1]]],
  [.72,-13.35,.85,[[.45,-.5,.28,1.2,0],[-.2,-.45,.1,.92,1],[.55,.4,.12,1.1,1],[0,.3,0,.84,0],[.95,.95,.08,1.02,0]]],
  [1.15,-16.1,1,[[.5,-.6,.4,1.32,0],[-.3,-.62,.22,1.12,1],[.15,.05,.08,1.16,3],[.75,.35,.12,1.08,1],[-.5,.35,0,.86,0]]]]){
  for(const [dx,dz,h,s,k] of big){
   const x=cx+dx,z=cz+dz
   if(h)slab(x,z,.74,.7,y+h,h+.17,0,.14,.69)
   patch(x,y+h,z,.24);plants(x,y+h+.015,z,s,k)
  }
  for(let j=0;j<15;j++){
   const a=tau*j/15+r(-.2,.2),d=R*r(.62,1.12),x=cx+d*cos(a),z=cz+d*sin(a)
   if(!onLanding(x,z))continue
   patch(x,y,z,r(.07,.19));plants(x,y+.023,z,r(.21,.5),pick([2,2,0,1]))
  }
 }
 // Spires for the stretch of gorge left bare behind the landing. [x, z, top]
 for(const [x,z,h] of [[-8.3,-11.1,.7],[-8.2,-13.5,-.6],[-8.6,-15.9,.9],[-5.6,-17.6,-1.3],[-7.7,-18.4,1.6],[-10.6,-12.4,2.1],[-10.9,-14.9,.4],
  [-10.5,-17.6,2.4],[-4.6,-20.1,.8],[-9.4,-20.4,3],[-6.9,-21.2,2.2],[-12.9,-13.8,1.5],[-13,-16.6,3.1],[-12.2,-19.6,2.6],[-2,-20.4,-.7],[-4,-22.8,2.7]]){
  const w=r(1.8,2.7)
  rock(x,h+r(-.3,.3),z,w,r(1.8,2.6),h+25,false)
  if(r()<.7)plants(x,h+.1,z,r(.8,1.6),0)
 }
 // Low growth in the grass behind the left bank and along the right brink.
 for(const [a,b,c,d,n] of [[-6.1,-5,-15,-10,24],[1.75,2.25,-15.3,-11.9,9]])for(let j=0;j<n;j++){
  const x=r(a,b),z=c+(d-c)*(j+r(0,1))/n
  patch(x,y,z,r(.07,.2));plants(x,y+.023,z,r(.24,.72),pick([2,1,0,0]))
 }
 seed=saved
}

// Scene 6's three luminous nectar pearls and coiled fourth tendril.
// Share geometry/materials and pivot each stalk with its pearl at the root.
const approachPearl=std(0x0b7aac,{roughness:.16,metalness:.46,emissive:0x004d96})
approachPearl.onBeforeCompile=s=>s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
 float e=pow(1.-abs(normal.z),1.52);
 outgoingLight=outgoingLight*.53+vec3(.0,.51,1.)*e+vec3(.12,.76,.96)*pow(e,4.);
 outgoingLight+=vec3(.9,1.,1.)*pow(max(0.,dot(normal,normalize(vec3(-.4,.54,.75)))),76.);
 #include <opaque_fragment>`)
const tendrilMat=std(0x056377,{emissive:0x047c9b,roughness:.41})
const approachLights=[]
function approachBloom(x,y,z,s){
 const phase=r(0,tau)
 for(let j=0;j<4;j++){
  const a=phase+j*2.4,dx=cos(a),dz=sin(a),h=s*r(.67,1.04),L=s*r(.25,.61)
  const path=[],add=(d,v)=>path.push(new V(dx*d,v,dz*d))
  if(j===3){
   for(let i=0;i<10;i++)add(L*(i/10)**2,(h-s*.226)*i/10)
   for(let i=0;i<42;i++){
    const t=i/41,rad=(1-t*.91)*s*.226
    add(L+rad*sin(t*8.7),h-rad*cos(t*8.7))
   }
  }else{
   for(let i=0;i<=20;i++)add(L*(i/20)**2+.058*sin(i*.3),h*i/20)
  }
  const tube=new T.TubeGeometry(new T.CatmullRomCurve3(path),path.length,.014*s,7,false)
  const stalk=mesh(tube,tendrilMat,jungle,'Spiral tendril')
  stalk.position.set(x,y,z)
  if(j===3)continue
  const tip=path.at(-1),radius=s*(j===0?.116:r(.049,.083))
  const o=mesh(sphere,approachPearl,stalk,'Nectar pearl')
  o.position.copy(tip);o.scale.setScalar(radius)
  const halo=glow(0,0,0,radius*5.4,0x05afff,.38)
  stalk.add(halo);halo.position.copy(tip)
  approachLights.push({stalk,halo,phase:phase+j})
 }
}
function swayApproach(t){
 for(const {stalk,halo,phase} of approachLights){
  stalk.rotation.set(sin(t*1.28+phase)*.024,0,cos(t*1.54+phase)*.016)
  halo.material.opacity=.42+.17*sin(2.2*t+phase)
 }
}
