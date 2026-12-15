// Hanging ivy, ferns on ledges, moss cushions and lily pads. Leaf and frond
// sprites are painted on canvas so the page carries no extra image files.
function paint(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
// 4 ivy-leaf variants side by side
const leafAtlas=paint(512,128,x=>{
 for(let k=0;k<4;k++){
  x.save();x.translate(64+k*128,118);const s=1-k*.08
  x.beginPath();x.moveTo(0,0)
  if(k%2){x.bezierCurveTo(-60*s,-30,-55*s,-90,0,-112*s);x.bezierCurveTo(55*s,-90,60*s,-30,0,0)}
  else{x.bezierCurveTo(-58*s,-14,-62*s,-70,-30*s,-96*s);x.quadraticCurveTo(0,-82*s,0,-110*s);x.quadraticCurveTo(0,-82*s,30*s,-96*s);x.bezierCurveTo(62*s,-70,58*s,-14,0,0)}
  const g=x.createLinearGradient(0,-110,0,0);g.addColorStop(0,'#9fd08a');g.addColorStop(1,'#3f7a46')
  x.fillStyle=g;x.fill()
  x.strokeStyle='rgba(225,245,200,.55)';x.lineWidth=3;x.beginPath();x.moveTo(0,-2);x.lineTo(0,-100*s);x.stroke()
  x.lineWidth=1.6;for(const t of [.3,.5,.7]){x.beginPath();x.moveTo(0,-100*s*t);x.lineTo(-30*s,-100*s*t-18);x.moveTo(0,-100*s*t);x.lineTo(30*s,-100*s*t-18);x.stroke()}
  x.restore()
 }
})
const frondTex=paint(128,512,x=>{
 x.strokeStyle='#4d8a4a';x.lineWidth=5;x.beginPath();x.moveTo(64,512);x.lineTo(64,10);x.stroke()
 for(let y=490;y>20;y-=13){
  const t=1-y/512,L=58*sin(pi*min(1,(1-t)*1.05))*(t<.08?.4:1)
  for(const s of [-1,1]){
   const g=x.createLinearGradient(64,y,64+s*L,y-20);g.addColorStop(0,'#3f7f43');g.addColorStop(1,'#8fcc7e')
   x.fillStyle=g;x.beginPath();x.moveTo(64,y);x.quadraticCurveTo(64+s*L*.5,y-16,64+s*L,y-22);x.quadraticCurveTo(64+s*L*.5,y-2,64,y+6);x.fill()
  }
 }
})
const swayMat=(map,rough=.8)=>{
 const m=new T.MeshStandardMaterial({map,alphaTest:.45,side:T.DoubleSide,vertexColors:true,roughness:rough})
 m.onBeforeCompile=s=>{
  s.uniforms.tScene=time
  s.vertexShader='attribute float bend;uniform float tScene;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vec4 wp=modelMatrix*vec4(transformed,1.);
   transformed.x+=sin(tScene*.8+wp.y*.5+wp.z*.3)*.09*bend;transformed.z+=cos(tScene*.65+wp.x*.4)*.07*bend;`)
 }
 m.customProgramCacheKey=()=>'sway';return m
}
class Quads{
 constructor(name,mat){Object.assign(this,{name,mat,p:[],u:[],c:[],b:[],i:[]})}
 // quad from base point along up-vector u (length) and side-vector s (half width)
 add(base,up,side,uv,col,bend0,bend1){
  const k=this.p.length/3,q=[base.clone().sub(side),base.clone().add(side),base.clone().add(side).add(up),base.clone().sub(side).add(up)]
  for(const v of q)this.p.push(v.x,v.y,v.z)
  this.u.push(uv[0],uv[1],uv[2],uv[1],uv[2],uv[3],uv[0],uv[3])
  for(let j=0;j<4;j++)this.c.push(col.r,col.g,col.b)
  this.b.push(bend0,bend0,bend1,bend1);this.i.push(k,k+1,k+2,k,k+2,k+3)
 }
 flush(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.u,2))
  g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.setAttribute('bend',new T.Float32BufferAttribute(this.b,1))
  g.setIndex(this.i);g.computeVertexNormals()
  const m=new T.Mesh(g,this.mat);m.name=this.name;m.castShadow=true;m.receiveShadow=true;G.flora.add(m)
 }
}
const ivy=new Quads('Ivy • hanging strands',swayMat(leafAtlas,.75))
const ferns=new Quads('Ferns',swayMat(frondTex,.85))
const leafTone=()=>new C().setHSL(r(.25,.36),r(.35,.55),r(.22,.4))
// A strand hanging from (x,y,z) down length L, leaning out along (nx,ny).
function strand(x,y,z,L,nx,ny){
 const n=floor(L/.17),drift=r(-.4,.4),out=W(nx,ny,0)
 let prev=W(x,y,z)
 for(let i=0;i<n;i++){
  const t=i/n,p=W(x+nx*(.15+.25*sin(pi*t))+drift*t*(ny?1:0),y+ny*(.15+.25*sin(pi*t))+drift*t*(nx?1:0),z-L*t)
  const s=r(.32,.55)*(1-.3*t),a=r(0,tau),dir=new V(cos(a)*.5,r(-.9,-.2),sin(a)*.5).add(out.clone().multiplyScalar(.6)).normalize()
  const side=new V().crossVectors(dir,new V(0,1,0)).normalize().multiplyScalar(s*.5)
  const v=floor(r(0,4)),uv=[v/4,0,(v+1)/4,1]
  ivy.add(p,dir.multiplyScalar(s),side,uv,leafTone().multiplyScalar(1-.3*t),t,t+.05)
  prev=p
 }
}
function fernClump(x,y,z,s=1,n=9){
 for(let i=0;i<n;i++){
  const a=i/n*tau+r(-.3,.3),L=s*r(.8,1.3),lean=r(.55,.85)
  const segs=5;let base=W(x,y,z),dir=new V(cos(a)*lean,1-lean*.6,sin(a)*lean).normalize()
  const col=leafTone().multiplyScalar(r(.85,1.15))
  for(let k=0;k<segs;k++){
   const up=dir.clone().multiplyScalar(L/segs),side=new V().crossVectors(up,new V(0,1,0)).normalize().multiplyScalar(s*.22*(1-.6*k/segs))
   ferns.add(base,up,side,[0,k/segs,1,(k+1)/segs],col,k/segs*.6,(k+1)/segs*.6)
   base=base.clone().add(up);dir.y-=.32;dir.normalize()
  }
 }
}

// ---- ivy anchors
for(let x=-18;x<16;x+=r(.9,1.8)){if(abs(x+13.5)<2.6||abs(x-13)<2.6||(x>6.6&&x<9.4))continue;if(r()<.75)strand(x,-16.3,22.9,r(1.2,r()<.3?9:4.5),0,1)}
for(let y=-15.5;y<3.5;y+=r(.9,1.8)){if(abs(y+10)<1.3)continue;if(r()<.75)strand(-16.1,y,22.9,r(1.2,r()<.3?9:4.5),1,0)}
for(let y=-15.5;y<-9;y+=r(.7,1.4)){strand(-1.85,y,11.4,r(.8,4.6),-1,0);strand(1.85,y,11.4,r(.8,4.6),1,0)}
for(let x=-15.5;x<-9;x+=r(.7,1.4)){strand(x,-1.85,11.4,r(.8,4.6),0,-1);strand(x,1.85,11.4,r(.8,4.6),0,1)}
for(let a=0;a<tau;a+=r(.15,.35)){const deg=a*180/pi;if(abs(deg-180)<20||abs(deg-270)<20||abs(deg-339)<14)continue;strand(6.65*cos(a),6.65*sin(a),10.9,r(.8,3.2),cos(a),sin(a))}
for(let y=4.5;y<16;y+=r(.8,1.6))strand(-16.3,y,11.2,r(1,5),1,0)
for(let x=-19;x<17;x+=r(.5,1.2))if(r()<.8)strand(x,-19.6,H-r(0,1.5),r(3,r()<.4?16:9),0,1)
for(let y=-19;y<19;y+=r(.5,1.2))if(abs(y-18.65)>1.4&&r()<.8)strand(-19.6,y,H-r(0,1.5),r(3,r()<.4?16:9),1,0)
for(let x=-16;x<6;x+=r(1.2,2.6))strand(x,-8.85,23.4,r(.6,2.8),0,1)
for(const x of [-8.6,8.2])strand(x,-15.6,11.4,r(2,5),0,1)
// ---- ferns on ledges and landings
for(const [x,y,z,s] of [
 [-17.2,-3.2,L1,1.1],[-17,3.2,L1,.9],[-17,15,L1,1],[-17.2,18.8,L1,1.1],[-19.3,-18.4,.6,1],[-17.1,-18,.6,.8],
 [-6.1,-1.6,L1,.8],[-1.2,-6.2,L1,.7],[4.6,-4.4,L1,.8],[-4.6,4.8,L1,.7],[5.6,2.9,L1,.6],
 [-8.2,-16.6,L1,.9],[8.6,-16.6,L1,.9],[-5.6,-16.5,L1,.7],
 [-8.2,-7.8,.6,.8],[7.6,7.4,.6,.7],[-3.9,8.3,.6,.7],[8.6,-3.8,.6,.6],
 [6.2,-8.2,.6,.7],[11,-8.4,.6,.6],[14.2,-19.2,.8,.9],[15.4,-18,.8,.7],
 [-19,-19,L3,.8],[-14.8,-19.2,L3,.7],[-19.2,3.4,L2,.8],[-17.2,-15.6,L2,.7],[15,-19.2,L2,.8],[-19,-19.2,L2,.9]
])fernClump(x,y,z,s)
for(const [x,y] of STONES)if(r()<.35)fernClump(x+r(-.2,.2),y+r(-.2,.2),.65,.35,6)
// ---- moss cushions
for(const [x,y,z,n] of [[-18.5,10,L1,5],[-18.6,-1,L1,4],[0,-18.5,L1,6],[-12,-18.8,2.2,3],[13,-18.8,2.2,3],[-18.8,-12,L2,4],[-6,-18.9,L2,4],[11,-18.9,L2,4],[-17.5,-17.5,L3,3],[0,-8,L1,2],[-8,0,L1,2]])
 for(let i=0;i<n;i++)rock(x+r(-1.2,1.2),y+r(-.6,.6),z-.05,r(.25,.55),{flat:true,side:'moss',top:'moss',k:.95})
// ---- lily pads and a few pale flowers
{
 const pads=new T.Mesh(new T.BufferGeometry(),new T.MeshStandardMaterial({vertexColors:true,roughness:.55,side:T.DoubleSide}))
 const gs=[]
 const blossom=[]
 for(const [cx,cy,n,sx,sy] of [[-12,5,24,1.5,1],[12,5,16,1,1.4],[-6,13.5,10,1.2,.8],[4,-14.6,8,1,.8],[-16,9,8,.8,1.2],[15.5,13,10,1,1]]){
  for(let i=0;i<n;i++){
   const a=r(0,tau),d=r(0,2.6),x=cx+cos(a)*d*sx,y=cy+sin(a)*d*sy,s=r(.32,.62)
   const g=new T.CircleGeometry(s,18,.25,tau-.5).rotateX(-pi/2).rotateY(r(0,tau));g.translate(x,.035+r(0,.01),y)
   const col=new C().setHSL(r(.25,.33),r(.35,.55),r(.22,.34)),cols=[]
   for(let k=0;k<g.attributes.position.count;k++)cols.push(col.r,col.g,col.b)
   g.setAttribute('color',new T.Float32BufferAttribute(cols,3));g.deleteAttribute('uv');gs.push(g)
   if(r()<.18)blossom.push([x,y,s])
  }
 }
 let P=[],N=[],Cc=[];for(const g of gs){const q=g.toNonIndexed();P.push(...q.attributes.position.array);N.push(...q.attributes.normal.array);Cc.push(...q.attributes.color.array)}
 pads.geometry.setAttribute('position',new T.Float32BufferAttribute(P,3));pads.geometry.setAttribute('normal',new T.Float32BufferAttribute(N,3));pads.geometry.setAttribute('color',new T.Float32BufferAttribute(Cc,3))
 pads.name='Lily pads';pads.receiveShadow=true;pads.renderOrder=3;G.flora.add(pads)
 const petal=new T.MeshStandardMaterial({color:0xe8f4f0,emissive:0x5fbfb8,emissiveIntensity:.35,roughness:.5})
 for(const [x,y,s] of blossom){const f=new T.Mesh(new T.ConeGeometry(s*.32,s*.35,7,1,true),petal);f.position.copy(W(x,y,.18));f.rotation.x=pi;G.flora.add(f)}
}
ivy.flush();ferns.flush()
