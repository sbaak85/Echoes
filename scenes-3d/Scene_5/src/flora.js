// Night flora: giant phototropic lanterns ringing the pool and bending toward
// the beacon, small lanterns on the ledge, the creature's nest in its alcove.
function slopeAt(x,y){const e=.25;return hypot(H(x+e,y)-H(x-e,y),H(x,y+e)-H(x,y-e))/(2*e)}
const swayU={tScene:time}
function sway(m,key,amp=.12,top=null){
 m.onBeforeCompile=s=>{
  s.uniforms.tScene=time
  s.vertexShader='uniform float tScene;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  {
   ${top===null?`
   vec3 wp=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
   float k=transformed.y*transformed.y;`:`
   vec3 wp=position;
   float k=clamp((${top.toFixed(2)}-position.y)/7.5,0.,1.);k*=k;`}
   float ph=wp.x*.37+wp.z*.29;
   transformed.x+=sin(tScene*1.3+ph)*${amp.toFixed(3)}*k;
   transformed.z+=cos(tScene*1.05+ph*1.3)*${(amp*.6).toFixed(3)}*k;
  }`)
 }
 m.customProgramCacheKey=()=>key
 return m
}

// ---------------------------------------------------------------- grass atlas
function grassTexture(){
 const cv=document.createElement('canvas');cv.width=256;cv.height=256;const c=cv.getContext('2d')
 for(let i=0;i<70;i++){
  const x0=128+r(-50,50),h=r(110,250),lean=r(-60,60),w=r(2,5)
  const g=c.createLinearGradient(0,256,0,256-h)
  const hue=r(38,62),l=r(48,66)
  g.addColorStop(0,`hsl(${hue},35%,${l*.5}%)`);g.addColorStop(1,`hsl(${hue-8},${r(30,50)}%,${l+18}%)`)
  c.fillStyle=g;c.beginPath();c.moveTo(x0-w,256);c.quadraticCurveTo(x0+lean*.3,256-h*.6,x0+lean,256-h);c.quadraticCurveTo(x0+lean*.3+w*.4,256-h*.6,x0+w,256);c.fill()
 }
 const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;return t
}
{
 const geo=new T.BufferGeometry(),p=[],uv=[],idx=[]
 for(let k=0;k<2;k++){const a=k*pi/2,dx=cos(a)*.5,dz=sin(a)*.5,b=p.length/3
  p.push(-dx,0,-dz,dx,0,dz,dx,1,dz,-dx,1,-dz);uv.push(0,0,1,0,1,1,0,1);idx.push(b,b+1,b+2,b,b+2,b+3)}
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals()
 const mat=sway(new T.MeshStandardMaterial({map:grassTexture(),alphaTest:.45,side:T.DoubleSide,roughness:1}),'grass',.07)
 const spots=[]
 for(let k=0;k<20000&&spots.length<260;k++){
  const [x,y]=randPoint(.4),z=H(x,y),sl=slopeAt(x,y)
  if(sl>.45)continue
  const rr=hypot(x,y),plain=rr>RIM_R+1.5,floor=rr<FLOOR_R+.5
  const dens=plain?.55:floor?.12:.04
  if(r()>dens*fbm(x*.25,y*.25+5)*1.6)continue
  if(rr<POOL_R+1.8)continue
  spots.push([x,y,z,plain?r(.35,.65):r(.25,.45)])
 }
 const im=new T.InstancedMesh(geo,mat,spots.length),M=new T.Matrix4(),q=new T.Quaternion(),cc=new C()
 spots.forEach(([x,y,z,s],i)=>{q.setFromAxisAngle(new V(0,1,0),r(0,tau));M.compose(W(x,y,z-.04),q,new V(s*1.4,s,s*1.4));im.setMatrixAt(i,M);im.setColorAt(i,cc.setHSL(r(.45,.6),r(.15,.3),r(.45,.65)))})
 im.name='Dry grass';G.flora.add(im)
}

function leafTexture(){
 const cv=document.createElement('canvas');cv.width=cv.height=128;const c=cv.getContext('2d')
 const g=c.createLinearGradient(0,128,0,0);g.addColorStop(0,'#3e5a2c');g.addColorStop(1,'#8aa65a')
 c.fillStyle=g;c.beginPath();c.moveTo(64,124);c.bezierCurveTo(4,90,10,22,64,6);c.bezierCurveTo(118,22,124,90,64,124);c.fill()
 c.strokeStyle='rgba(30,45,20,.55)';c.lineWidth=3;c.beginPath();c.moveTo(64,122);c.lineTo(64,14);c.stroke()
 c.lineWidth=1.5;for(let i=0;i<5;i++){const y=100-i*18;c.beginPath();c.moveTo(64,y);c.lineTo(34,y-16);c.moveTo(64,y);c.lineTo(94,y-16);c.stroke()}
 const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;return t
}

// ---------------------------------------------------------------- phototropic lanterns
const stemMat=new T.MeshStandardMaterial({color:0x4b5f46,roughness:.8})
const bulbMat=new T.MeshStandardMaterial({color:0xb9a8c8,emissive:0x8e52c8,emissiveIntensity:.55,roughness:.55})
const leafMat=new T.MeshStandardMaterial({map:leafTexture(),alphaTest:.5,side:T.DoubleSide,roughness:.8,color:0x8a9a8a})
const target=W(PROBE.x,PROBE.y,1.4)
function lantern(x,y,h,{glow=false,toward=target,thick=1}={}){
 const z=H(x,y),base=W(x,y,z-.1)
 const dir=toward.clone().sub(base);dir.y=0;const dist=dir.length();dir.normalize()
 const lean=min(dist*.55,h*.75)
 const tip=W(x,y,z+h*.78).addScaledVector(dir,lean)
 const pts=[base,W(x,y,z+h*.4),W(x,y,z+h*.85).addScaledVector(dir,lean*.4),W(x,y,z+h).addScaledVector(dir,lean*.8),tip]
 const curve=new T.CatmullRomCurve3(pts)
 const st=new T.Mesh(new T.TubeGeometry(curve,24,.04*h*thick,7),stemMat);st.castShadow=true;st.name='Lantern stem';G.flora.add(st)
 // nodding head: the bulb hangs from the end of the arch, facing the light
 const bg=new T.SphereGeometry(.085*h,16,12),BP=bg.attributes.position
 for(let i=0;i<BP.count;i++){const yy=BP.getY(i)/(.085*h);const k=1-.35*max(0,yy);BP.setX(i,BP.getX(i)*k);BP.setZ(i,BP.getZ(i)*k)}
 bg.computeVertexNormals()
 const b=new T.Mesh(bg,bulbMat);b.scale.set(1,1.6,1)
 b.position.copy(tip).add(new V(0,-.1*h,0));b.quaternion.setFromUnitVectors(new V(0,1,0),curve.getTangentAt(1));b.castShadow=true;b.name='Lantern bulb';G.flora.add(b)
 // sepals cupping the bulb
 for(let k=0;k<5;k++){
  const lg=new T.PlaneGeometry(.12*h,.3*h);lg.translate(0,.15*h,0)
  const lf=new T.Mesh(lg,leafMat);lf.position.copy(b.position);lf.quaternion.copy(b.quaternion)
  lf.rotateY(k/5*tau);lf.rotateX(2.6);G.flora.add(lf)
 }
 for(let k=0;k<5;k++){
  const a=k/5*tau+r(-.3,.3),L=r(.3,.5)*h
  const lg=new T.PlaneGeometry(.22*h,L,1,3);lg.translate(0,L/2,0)
  const P=lg.attributes.position;for(let i=0;i<P.count;i++){const v=P.getY(i)/L;P.setZ(i,-v*v*.3*L)}
  lg.computeVertexNormals()
  const lf=new T.Mesh(lg,leafMat);lf.position.copy(W(x,y,z+.03));lf.rotation.set(-pi/2+.6,a,0,'YXZ');lf.castShadow=true;G.flora.add(lf)
 }
 if(glow){const pl=new T.PointLight(0xc690ff,.9,5,2);pl.position.copy(b.position);G.light.add(pl)}
 GLOWS.push({pos:b.position.clone(),color:new C(.55,.32,.85),size:.25*h,k:()=>.35})
}
{
 // the ring: giants on the bowl floor, all bowed to the probe
 const n=13
 for(let i=0;i<n;i++){
  const a=i/n*tau+r(-.12,.12),rr=r(POOL_R+.9,FLOOR_R+.2)
  if(abs(angDiff(a,NEST.a))<.3)continue
  lantern(cos(a)*rr,sin(a)*rr,r(2.4,3.8),{glow:i%4===0,thick:1.05})
  if(r()<.6){const a2=a+r(-.15,.15),r2=rr+r(.6,1.2);lantern(cos(a2)*r2,sin(a2)*r2,r(1.2,2))}
 }
 // a few small ones on the ledge, leaning into the crater
 for(const s of [.12,.3,.58,.74,.88]){const [x,y]=ledgePoint(s,-.55);lantern(x,y,r(.7,1.1),{toward:W(PROBE.x,PROBE.y,0)})}
}

// ---------------------------------------------------------------- glow crystals: sparse, on ledge edges
{
 const mat=new T.MeshStandardMaterial({color:0xbff6f2,emissive:0x3ad8d0,emissiveIntensity:1.1,roughness:.2,transparent:true,opacity:.9})
 const g=new T.OctahedronGeometry(1,0)
 for(const s of [.06,.22,.4,.66,.95]){
  const [x,y,z]=ledgePoint(s,.95)
  for(let k=0;k<r(3,6);k++){const m=new T.Mesh(g,mat);m.scale.set(r(.05,.09),r(.18,.42),r(.05,.09));m.position.copy(W(x+r(-.3,.3),y+r(-.3,.3),H(x,y)+.08));m.rotation.set(r(-.5,.5),r(0,tau),r(-.5,.5));G.flora.add(m)}
  const pl=new T.PointLight(0x5ff0e0,.5,3.5,2);pl.position.copy(W(x,y,H(x,y)+.5));G.light.add(pl)
 }
}

// ---------------------------------------------------------------- the creature's nest
{
 const a=NEST.a,rr=NEST.r1-1.6,x=cos(a)*rr,y=sin(a)*rr,z=H(x,y)
 const fiber=new T.MeshStandardMaterial({color:0x7d7356,roughness:1})
 const tubes=[]
 for(let k=0;k<26;k++){
  const pts=[],ph=r(0,tau),rad=r(.65,.95),h0=r(0,.45)
  for(let i=0;i<=14;i++){const t=i/14,aa=ph+t*tau*r(.9,1.2);pts.push(W(x+cos(aa)*rad*(1+r(-.08,.08)),y+sin(aa)*rad*(1+r(-.08,.08)),z+h0+sin(t*9+k)*.06))}
  tubes.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts),40,r(.02,.04),5))
 }
 for(const g of tubes){const m=new T.Mesh(g,fiber);m.castShadow=true;m.name='Nest fiber';G.flora.add(m)}
 // lining and the hoard: hull scraps, a pried-out lens, a crystal shard
 const lining=new T.Mesh(new T.CircleGeometry(.75,20).rotateX(-pi/2),new T.MeshStandardMaterial({color:0x4d4636,roughness:1}));lining.position.copy(W(x,y,z+.12));G.flora.add(lining)
 for(let k=0;k<4;k++){const m=new T.Mesh(new T.BoxGeometry(r(.2,.4),.02,r(.12,.25)),hullMat);m.position.copy(W(x+r(-.4,.4),y+r(-.4,.4),z+.16));m.rotation.y=r(0,tau);m.rotation.x=r(-.2,.2);G.flora.add(m)}
 const lens=new T.Mesh(new T.SphereGeometry(.12,14,8,0,tau,0,pi/2),new T.MeshStandardMaterial({color:0xffe9c0,emissive:0xffa040,emissiveIntensity:.6,metalness:.3,roughness:.2}));lens.position.copy(W(x+.15,y-.1,z+.15));G.flora.add(lens)
 const shard=new T.Mesh(new T.OctahedronGeometry(1,0),new T.MeshStandardMaterial({color:0xbff6f2,emissive:0x3ad8d0,emissiveIntensity:1.2}));shard.scale.set(.05,.16,.05);shard.position.copy(W(x-.25,y+.2,z+.2));shard.rotation.z=1.1;G.flora.add(shard)
 const pl=new T.PointLight(0xffb070,.5,2.5,2);pl.position.copy(W(x,y,z+.6));G.light.add(pl)
 NEST.pos=[x,y,z]
}
