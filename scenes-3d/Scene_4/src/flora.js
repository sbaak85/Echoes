// Dry grass on rims and benches, phototropic lantern plants in the shade, and
// the vine curtain that hangs over the slot from the plant mat on the chockstone.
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
 for(let k=0;k<20000&&spots.length<1500;k++){
  const [x,y]=randPoint(.4),z=H(x,y),sl=slopeAt(x,y)
  if(sl>.45)continue
  const rim=z>TOP-1.5,bench=z>2&&z<=TOP-1.5,floor=z<=2
  const dens=rim?.9:bench?.5:.07
  if(r()>dens*fbm(x*.25,y*.25+5)*1.6)continue
  if(POOLS.some(([px,py,pr])=>hypot(x-px,y-py)<pr*1.25))continue
  spots.push([x,y,z,rim?r(.45,.8):r(.3,.55)])
 }
 const im=new T.InstancedMesh(geo,mat,spots.length),M=new T.Matrix4(),q=new T.Quaternion(),cc=new C()
 spots.forEach(([x,y,z,s],i)=>{q.setFromAxisAngle(new V(0,1,0),r(0,tau));M.compose(W(x,y,z-.04),q,new V(s*1.4,s,s*1.4));im.setMatrixAt(i,M);im.setColorAt(i,cc.setHSL(r(.1,.16),r(.25,.45),r(.85,1)))})
 im.name='Dry grass';G.flora.add(im)
}

// ---------------------------------------------------------------- shrubs on the rims
{
 const mat=new T.MeshStandardMaterial({color:0x6b6a3a,roughness:1,flatShading:true})
 for(let k=0,n=0;k<600&&n<30;k++){
  const [x,y]=randPoint(1),z=H(x,y)
  if(z<TOP-1.2||slopeAt(x,y)>.3)continue
  const g=new T.IcosahedronGeometry(1,1),P=g.attributes.position
  for(let i=0;i<P.count;i++){const f=1+(r()-.5)*.35;P.setXYZ(i,P.getX(i)*f,max(-.2,P.getY(i))*f,P.getZ(i)*f)}
  g.computeVertexNormals()
  const s=r(.35,.8),m=new T.Mesh(g,mat);m.scale.set(s*1.3,s*.8,s*1.2);m.position.copy(W(x,y,z));m.castShadow=m.receiveShadow=true;m.name='Rim shrub'
  m.material=mat.clone();m.material.color.offsetHSL(r(-.03,.03),0,r(-.08,.06));G.flora.add(m);n++
 }
}

// ---------------------------------------------------------------- phototropic lantern plants
const lanternStem=new T.MeshStandardMaterial({color:0x6d7a4e,roughness:.85})
const lanternBulb=new T.MeshStandardMaterial({color:0xcbbfb0,emissive:0x8a4fb0,emissiveIntensity:.18,roughness:.6})
const leafMat=new T.MeshStandardMaterial({color:0x4d6e3c,roughness:.85,side:T.DoubleSide})
function lantern(x,y,{h=r(.8,1.6),toward=SUN_C}={}){
 const z=H(x,y),dir=new V(toward.x,0,toward.z).normalize()
 const lean=r(.35,.7)*h
 const pts=[W(x,y,z-.05),W(x,y,z+h*.45)]
 const tipP=W(x,y,z+h).addScaledVector(dir,lean)
 pts.push(W(x,y,z+h*.82).addScaledVector(dir,lean*.45),tipP)
 const curve=new T.CatmullRomCurve3(pts)
 const st=new T.Mesh(new T.TubeGeometry(curve,16,.035*h,6),lanternStem);st.castShadow=true;st.name='Lantern stem';G.flora.add(st)
 const b=new T.Mesh(new T.SphereGeometry(.11*h,14,10),lanternBulb);b.scale.set(1,1.5,1)
 b.position.copy(tipP);b.quaternion.setFromUnitVectors(new V(0,1,0),curve.getTangentAt(1));b.castShadow=true;b.name='Lantern bulb';G.flora.add(b)
 // basal leaves, flat and broad, lying on the ground
 for(let k=0;k<4;k++){
  const a=k/4*tau+r(-.3,.3),L=r(.35,.6)*h
  const lg=new T.PlaneGeometry(.22*h,L,1,3);lg.translate(0,L/2,0)
  const P=lg.attributes.position;for(let i=0;i<P.count;i++){const v=P.getY(i)/L;P.setZ(i,-v*v*.25*L)}
  lg.computeVertexNormals()
  const lf=new T.Mesh(lg,leafMat);lf.position.copy(W(x,y,z+.03));lf.rotation.set(-pi/2+.5,a,0,'YXZ');lf.castShadow=true;G.flora.add(lf)
 }
}
{
 const sites=[[POOLS[0][0]+1.6,POOLS[0][1]-1.9],[POOLS[0][0]-1.2,POOLS[0][1]+2.4],[POOLS[0][0]+2.4,POOLS[0][1]+.9],
  [POOLS[1][0]-1.7,POOLS[1][1]+.5],[POOLS[1][0]+.3,POOLS[1][1]-1.9],
  [cx(17.2)-.6,17.4],[cx(17.9)+.7,18.1],[cx(-10.5)+2.8,-10.5],[cx(-20)-2.4,-20]]
 for(const [x,y] of sites)for(let k=0;k<(r()<.5?2:3);k++){const a=r(0,tau),d=r(.2,.7);lantern(x+cos(a)*d,y+sin(a)*d)}
}

// ---------------------------------------------------------------- vine curtain over the slot
function leafTexture(){
 const cv=document.createElement('canvas');cv.width=cv.height=128;const c=cv.getContext('2d')
 const g=c.createLinearGradient(0,128,0,0);g.addColorStop(0,'#3e5a2c');g.addColorStop(1,'#8aa65a')
 c.fillStyle=g;c.beginPath();c.moveTo(64,124);c.bezierCurveTo(4,90,10,22,64,6);c.bezierCurveTo(118,22,124,90,64,124);c.fill()
 c.strokeStyle='rgba(30,45,20,.55)';c.lineWidth=3;c.beginPath();c.moveTo(64,122);c.lineTo(64,14);c.stroke()
 c.lineWidth=1.5;for(let i=0;i<5;i++){const y=100-i*18;c.beginPath();c.moveTo(64,y);c.lineTo(34,y-16);c.moveTo(64,y);c.lineTo(94,y-16);c.stroke()}
 const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;return t
}
{
 const top=CHOCK.z+1.1,x0=CHOCK.xl+.55,x1=CHOCK.xr-.55
 const vineMat=sway(new T.MeshStandardMaterial({color:0x5a6c3c,roughness:.85}),'vine',.14,top)
 const budMat=sway(new T.MeshStandardMaterial({color:0xcfb2dc,emissive:0x9a5cc8,emissiveIntensity:.28,roughness:.5}),'bud',.14,top)
 const leafM=sway(new T.MeshStandardMaterial({map:leafTexture(),alphaTest:.5,side:T.DoubleSide,roughness:.8,vertexColors:true}),'vleaf',.14,top)
 const tubes=[],buds=[],lp=[],lu=[],lc=[]
 const leaf=(p,size,nrm)=>{
  // a quad centred on p, roughly facing nrm, randomly tilted
  const n=nrm.clone().add(new V(r(-.6,.6),r(-.3,.5),r(-.6,.6))).normalize()
  const a=new V().crossVectors(n,new V(0,1,0));if(a.lengthSq()<.01)a.set(1,0,0);a.normalize()
  const b=new V().crossVectors(a,n).normalize()
  const s=size/2,cs=[[-1,-1],[1,-1],[1,1],[-1,1]],k=r(.65,1.05)
  const q=cs.map(([u,v])=>p.clone().addScaledVector(a,u*s).addScaledVector(b,v*s-s*.6))
  for(const i of [0,1,2,0,2,3]){lp.push(q[i].x,q[i].y,q[i].z);lu.push(cs[i][0]*.5+.5,cs[i][1]*.5+.5);lc.push(k,k*r(.95,1.05),k)}
 }
 for(const s of [-1,1]){
  for(let x=x0;x<=x1;x+=r(.09,.16)){
   const fy=H(x,CHOCK.y+s*1.4),end=fy+r(.25,1.4)
   const y0=CHOCK.y+r(-.3,.3),xs=x+r(-.05,.05)
   const pts=[W(xs,y0,top),W(xs,CHOCK.y+s*1.15,top-.2),W(xs,CHOCK.y+s*1.32,top-1.1)]
   const n=5;for(let i=1;i<=n;i++){const t=i/n;pts.push(W(xs+sin(t*5+x*3)*.06,CHOCK.y+s*(1.34+t*.08),lerp(top-1.1,end,t)))}
   const c=new T.CatmullRomCurve3(pts);tubes.push(new T.TubeGeometry(c,28,r(.014,.026),5))
   const out=W(0,s,0)
   for(let t=.05;t<1;t+=r(.035,.07))leaf(c.getPointAt(t),r(.12,.22)*(1-t*.35),out)
   for(let t=r(.4,.6);t<1;t+=r(.16,.3)){const p=c.getPointAt(t),b=new T.SphereGeometry(r(.025,.045),7,5);b.translate(p.x,p.y,p.z);buds.push(b)}
  }
 }
 // the mother plant: a ragged leaf carpet over the chockstone's crown, rooted there
 for(let k=0;k<700;k++){
  const x=r(x0-.2,x1+.2),y=CHOCK.y+r(-1.25,1.25)
  const edge=sstep(.8,1.25,abs(y-CHOCK.y))
  leaf(W(x,y,top+.06-edge*r(.2,.6)+r(0,.12)),r(.16,.28),W(0,1-edge,Math.sign(y-CHOCK.y)*edge))
 }
 const merge=(list)=>{const pos=[],nor=[];for(const g0 of list){const g=g0.index?g0.toNonIndexed():g0;pos.push(...g.attributes.position.array);nor.push(...g.attributes.normal.array)}
  const out=new T.BufferGeometry();out.setAttribute('position',new T.Float32BufferAttribute(pos,3));out.setAttribute('normal',new T.Float32BufferAttribute(nor,3));return out}
 const vm=new T.Mesh(merge(tubes),vineMat);vm.name='Vine curtain';vm.castShadow=true;G.flora.add(vm)
 const bm=new T.Mesh(merge(buds),budMat);bm.name='Vine buds';G.flora.add(bm)
 const lg=new T.BufferGeometry();lg.setAttribute('position',new T.Float32BufferAttribute(lp,3));lg.setAttribute('uv',new T.Float32BufferAttribute(lu,2));lg.setAttribute('color',new T.Float32BufferAttribute(lc,3));lg.computeVertexNormals()
 const lm=new T.Mesh(lg,leafM);lm.name='Vine leaves';lm.castShadow=true;G.flora.add(lm)
}
