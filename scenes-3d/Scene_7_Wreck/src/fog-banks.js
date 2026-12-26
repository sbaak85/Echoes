// Banks of drifting ground fog, about head high, so the player is swallowed when he walks in.
// A bank is a stack of thin level sheets that follow the ground. Each sheet samples the same
// tiling 3D noise at its own height, so together they read as one volume; the depth test cuts
// every sheet against stones, cargo and the player, which puts him inside the fog, not behind it.
// y: the floor the fog lies on. tall: metres to the highest wisps. spots: [x, z, radius].
const fogBanks=[
 // On the walkway: the billows close over Holt's head (1.75 m) and thin out above it.
 {y:levels[1],tall:3.7,spots:[[-16,.6,1.5],[-15.3,-.7,1.9],[-14.2,-1.3,1.6],[-13,-2.4,1]]},
 {y:levels[2],tall:3.7,spots:[[-7.5,-2.4,1],[-6.3,-2.8,1.5],[-4.8,-2.9,1.6],[-3.7,-1.9,1.3],[-2.6,-2.2,1.1]]},
 {y:levels[2],tall:3.7,spots:[[4.2,1.3,1.1],[4.9,.3,1.4],[5.4,-.7,1.2]]},
 {y:levels[3],tall:3.7,spots:[[-9,6.5,1.2],[-7.7,7,1.7],[-6.8,5.7,1.6],[-5.8,4.3,1.1],[-7,8.3,1.3]]},
 {y:levels[3],tall:3.7,spots:[[-8.3,18,1.2],[-7.6,16.5,1.7],[-6.5,15,1.8],[-5.3,13.6,1.4],[-5.1,15.8,1.4],[-3.4,13.6,1.3]]},
 {y:levels[3],tall:3.7,spots:[[1.1,10.3,1.2],[2.3,9.2,1.6],[3.8,8.5,1.7],[5.3,7.6,1.4]]},
 // Between the pillars below the walkway: wider, and slower to thin out.
 {y:-6.9,tall:4,deep:1,spots:[[-.1,16.5,2.4],[1.6,14.5,2.8],[4.2,13.5,2.8],[5.1,11.5,2.4],[7.8,10.6,2.8],[9.8,8.9,2.8],[10.9,7.1,1.9],[4.3,15.7,2.2],[7.2,13.5,2.3]]},
 {y:-6,tall:4,deep:1,spots:[[-26.3,5.5,2.4],[-24.4,5.4,2.8],[-22.8,4.1,2],[-21.2,2.6,1.5],[-19.9,1.6,1.2],[-22.2,7.3,2.6],[-21.7,9.7,2.4]]},
 {y:-6,tall:3.6,deep:1,spots:[[-17.9,7.4,1.7],[-17.1,6,1.9],[-15.9,4.4,1.9],[-14.5,2.9,1.8],[-13.4,2.1,1.3]]},
 {y:-8.4,tall:4.2,deep:1,spots:[[-9.1,22.3,2.6],[-6.6,22.2,2.8],[-5.3,20.4,2.6],[-3.2,20.6,2],[-5.8,23.7,2.2]]},
 {y:-6.8,tall:4.1,deep:1,spots:[[9.6,.2,1.5],[11.1,-1.4,1.8],[12.5,-3,2],[13.6,-4.9,2.6],[13.8,-7.4,2.8],[15,-9.2,2.8],[16.2,-3.9,2.6],[18.1,-5.8,2.8]]}
]
// Tiling billows: value noise plus the inverted distance to scattered points. Own random numbers,
// so adding or moving a bank does not reshuffle the plants and stones built with r().
function fogNoise(){
 const n=48,data=new Uint8Array(n**3)
 let s=90210
 const next=()=>(s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296
 const lattice=k=>Float32Array.from({length:k**3},next)
 const value=(v,k,x,y,z)=>{
  const a=floor(x*k),b=floor(y*k),c=floor(z*k),e=t=>t*t*(3-2*t),u=e(x*k-a),w=e(y*k-b),q=e(z*k-c)
  const g=(i,j,l)=>v[((c+l)%k*k+(b+j)%k)*k+(a+i)%k],m=(i,j,t)=>i+(j-i)*t
  return m(m(m(g(0,0,0),g(1,0,0),u),m(g(0,1,0),g(1,1,0),u),w),m(m(g(0,0,1),g(1,0,1),u),m(g(0,1,1),g(1,1,1),u),w),q)
 }
 const points=k=>Float32Array.from({length:3*k**3},next)
 const puff=(p,k,x,y,z)=>{
  const a=floor(x*k),b=floor(y*k),c=floor(z*k);let best=9
  for(let l=-1;l<2;l++)for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){
   const o=3*((((c+l+k)%k)*k+(b+j+k)%k)*k+(a+i+k)%k)
   const dx=a+i+p[o]-x*k,dy=b+j+p[o+1]-y*k,dz=c+l+p[o+2]-z*k
   best=min(best,dx*dx+dy*dy+dz*dz)
  }
  return 1-min(1,sqrt(best))
 }
 const v4=lattice(4),v8=lattice(8),v16=lattice(16),p4=points(4),p8=points(8)
 for(let k=0,id=0;k<n;k++)for(let j=0;j<n;j++)for(let i=0;i<n;i++,id++){
  const x=i/n,y=j/n,z=k/n
  data[id]=255*clamp(.36*value(v4,4,x,y,z)+.16*value(v8,8,x,y,z)+.08*value(v16,16,x,y,z)+.3*puff(p4,4,x,y,z)+.16*puff(p8,8,x,y,z))
 }
 const t=new T.Data3DTexture(data,n,n,n)
 t.format=T.RedFormat;t.wrapS=t.wrapT=t.wrapR=T.RepeatWrapping
 t.magFilter=t.minFilter=T.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true
 return t
}
const fogVertex=`
 attribute float cover,sheet;varying vec3 pWorld;varying vec2 vBank;uniform float tall;
 void main(){
  vec3 p=position;p.y+=sheet*tall;
  vBank=vec2(cover,sheet);
  vec4 w=modelMatrix*vec4(p,1.);pWorld=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
 }`
const fogFragment=`
 precision highp sampler3D;
 varying vec3 pWorld;varying vec2 vBank;
 uniform sampler3D puffs;uniform float elapsed,tall,stride,deep,reach;uniform vec3 middle,extent;
 // Long, low rolls lying across the picture. The bank stays where it was laid; the billows creep through it.
 vec3 roll(vec3 p){return vec3((p.x-p.z)*.052+elapsed*.0062,p.y*.13,(p.x+p.z)*.085-elapsed*.0026);}
 float vapour(float low,float h){
  float crest=.44+.56*low;
  return vBank.x*(1.-smoothstep(crest-.42,crest+.06,h));
 }
 void main(){
  vec3 ray=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
  float path=stride/max(.3,abs(ray.y));
  // Each pixel meets the sheet a little before or after its true place, in depth as well.
  // Without this the sheets draw contour lines on whatever stands in the fog.
  float slip=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+vBank.y*7.31))-.5)*path;
  gl_FragDepth=gl_FragCoord.z-slip/reach;
  vec3 p=pWorld+ray*slip;
  float h=clamp(vBank.y+ray.y*slip/tall,0.,1.);
  vec3 q=roll(p);
  float low=smoothstep(.25,.62,texture(puffs,q).r);
  float body=vapour(low,h);
  if(body<.02)discard;
  vec3 curl=p*vec3(.27,.33,.27)+vec3(.021,-.014,-.009)*elapsed+low*.22;
  float fine=smoothstep(.22,.62,texture(puffs,curl).r);
  float d=clamp((low*.55+fine*.6-.95*(1.-body))*1.05,0.,1.);
  // The outskirts dissolve instead of ending where the billows end.
  float rim=smoothstep(.06,1.,vBank.x);d*=rim*rim;
  // A thin skirt creeps over the ground around the billows.
  d+=.07*rim*fine*(1.-smoothstep(0.,.35,h));
  if(d<.006)discard;
  // Shading is fixed to the camera, not to the bank: every billow is bright towards the top of the
  // picture and dark below, and each bank grades from top to bottom along the same upright line.
  // It must not use the bank's cover, its height above the draped floor, or fog summed towards a
  // light: all of those follow the outline, so a bank laid aslant gets a slanted shadow.
  vec3 up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),lamp=normalize(up*.93+ray*.37);
  float rise=clamp(dot(p-middle,up)/dot(abs(up),extent),-1.,1.);
  float swell=low-smoothstep(.25,.62,texture(puffs,roll(p+lamp*.7)).r);
  float puff=fine-smoothstep(.22,.62,texture(puffs,curl+lamp*vec3(.27,.33,.27)*.42).r);
  float light=smoothstep(-.12,1.,.27+.4*rise+.95*swell+.5*puff+.25*(fine-.5));
  // Same violet greys as the mist in the chasm, warmed where the low sun reaches the crests.
  vec3 fog=mix(vec3(.105,.083,.158),mix(vec3(.55,.45,.585),vec3(.47,.385,.55),deep),light);
  fog+=vec3(.09,.045,.0)*light*light*(1.-deep);
  gl_FragColor=vec4(fog,1.-exp(-mix(1.25,.88,deep)*d*path));
  #include <colorspace_fragment>
 }`
function buildFogBanks(){
 const puffs=fogNoise(),CELL=.35
 for(const [n,bank] of fogBanks.entries()){
  const {y,tall,spots,deep=0}=bank,sheets=deep?20:46
  const x0=min(...spots.map(s=>s[0]-s[2]*2.2)),x1=max(...spots.map(s=>s[0]+s[2]*2.2))
  const z0=min(...spots.map(s=>s[1]-s[2]*2.2)),z1=max(...spots.map(s=>s[1]+s[2]*2.2))
  const w=Math.ceil((x1-x0)/CELL)+1,d=Math.ceil((z1-z0)/CELL)+1
  const cx=(x0+x1)/2,cz=(z0+z1)/2
  const cover=(x,z)=>{let open=1;for(const [a,b,R] of spots){const k=clamp((2.2-hypot(x-a,z-b)/R)/2.1);open*=1-k*k*(3-2*k)*.95}return 1-open}
  // On the walkway the fog lies on the paving and pours a little over its brink. Higher decks
  // beside it do not lift it.
  const floorAt=(x,z)=>{
   if(deep)return y
   let sum=0,c
   for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){c=at(floor((x+a*.45)/G),floor((z+b*.45)/G));sum+=c&&c.k<=levels.indexOf(y)?y:y-1.5}
   return sum/25
  }
  const pos=[],mask=[],index=[]
  for(let j=0;j<d;j++)for(let i=0;i<w;i++){
   const x=x0+i*CELL,z=z0+j*CELL
   pos.push(x-cx,floorAt(x,z)-y,z-cz);mask.push(cover(x,z))
  }
  for(let j=0;j<d-1;j++)for(let i=0;i<w-1;i++){
   const a=j*w+i,b=a+1,c=a+w,e=c+1
   if(max(mask[a],mask[b],mask[c],mask[e])>.01)index.push(a,c,b,b,c,e)
  }
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('cover',new T.Float32BufferAttribute(mask,1))
  // Lowest first: seen from above, that is back to front.
  g.setAttribute('sheet',new T.InstancedBufferAttribute(Float32Array.from({length:sheets},(_,i)=>(i+.5)/sheets),1))
  g.setIndex(index);g.instanceCount=sheets
  g.boundingSphere=new T.Sphere(vec(0,tall/2,0),hypot(x1-x0,z1-z0,tall+3)/2)
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
   uniforms:{puffs:{value:puffs},elapsed:time,tall:{value:tall},stride:{value:tall/sheets},deep:{value:deep},reach:{value:camera.far-camera.near},
    middle:{value:vec(cx,y+tall*.3,cz)},extent:{value:vec((x1-x0)*.36,tall*.35,(z1-z0)*.36)}},
   vertexShader:fogVertex,fragmentShader:fogFragment})
  const o=mesh(g,m,air,'Mist bank '+(n+1));o.position.set(cx,y,cz)
  // After the water, before the editor's outlines, so those stay readable.
  o.renderOrder=6.5;o.castShadow=o.receiveShadow=false;o.raycast=()=>{}
 }
}
