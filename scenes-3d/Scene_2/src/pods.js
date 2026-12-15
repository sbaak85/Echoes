// Noctilucent meadow. The leaves flex along their midribs, while each
// stalk and its removable seed case share a single pivot at soil level.
const field=group('06 • Moondew'),capsules=[]
seed=60347
function silk(){
 const cv=document.createElement('canvas');cv.width=384;cv.height=768
 const g=cv.getContext('2d'),gr=g.createLinearGradient(0,0,384,0)
 for(let [u,c] of [[0,'#f9ffff'],[.025,'#b7dbe2'],[.19,'#7489a7'],[.44,'#b2e2e1'],[.49,'#758494'],[.5,'#ffffff'],[.51,'#7083a1'],[.64,'#9bbcc8'],[.96,'#95b1ce'],[1,'#efffff']])gr.addColorStop(u,c)
 g.fillStyle=gr;g.fillRect(0,0,384,768)
 for(let side of [-1,1]){
  for(let i=0;i<66;i++){
   let y=i*15+r(-3,3)
   g.beginPath();g.moveTo(192,y);g.bezierCurveTo(192+side*12,y-56,192+side*145,y-49,192+side*195,y-191)
   g.lineWidth=i%5===0?5:3
   g.strokeStyle=i%5===0?'#dcfffffe':i%2?'#004256ab':'#a8fff8bb';g.stroke()
  }
  for(let i=0;i<265;i++){
   let x=192+side*r(10,179),y=r(0,768)
   g.fillStyle=pick(['#1039674e','#bdfcfa97','#67e2df77']);g.beginPath();g.arc(x,y,r(.6,3.5),0,tau);g.fill()
  }
 }
 for(let i=0;i<28;i++){
  let t=i*26
  g.fillStyle='#ddfffdcc';g.beginPath();g.ellipse(i%2?337:47,t,3+1.4*sin(t),5.8,0,0,tau);g.fill()
 }
 g.fillStyle='#dcffff';g.fillRect(188,0,8,768)
 return tex(cv)
}
const iridescence=silk()
const fronds=new Batch(commonShader(std(0xffffff,{map:iridescence,bumpMap:iridescence,bumpScale:.004,vertexColors:true,roughness:.42,side:T.DoubleSide}),true),field,'Iridescent leaves')
function moonLeaf(x,z,L,a,high,twist,co){
 const X=cos(a),Z=sin(a),w=r(.158,.246)*L
 for(let i=0;i<=23;i++){
  const t=i/23,d=L*(1-cos(1.89*t))*.78,b=sin(pi*t)
  const elevation=high*(sin(t*2.49)+.13*sin(t*4.44))-.26*L*t**5
  for(let j=0;j<=10;j++){
   let u=(j-5)/5,q=abs(u),lip=sin(pi*t**1.26)**.72
   let l=u*w*lip*(1+.058*sin(21*t+u*1.77)),s=l*cos(t*twist)+twist*t*t*.19*L
   let y=elevation+l*sin(t*twist)+w*lip*(.21*q-.46*q*q+.105*cos(8*t)*q*q+.075*cos(u*6.28))
   let c=co.clone().multiplyScalar(.12+1.42*b+.53*t)
   if(j===0||j===10||j===5)c.lerp(new C(0x72e4df),.36*b+.15)
   let k=fronds.v([x+d*X-s*Z,y-.008,z+d*Z+s*X],[j/10,t],c,.034*L*t**1.6)
   if(i&&j)fronds.quad(k-12,k-1,k,k-11)
  }
 }
}
// Shared indexed shell, longitudinal facets shaped like six unfurling petals.
const bulb=(()=>{
 const shell=new Batch(null,null,'')
 for(let j=0;j<=32;j++){
  let t=j/32,rad=.326*pow(sin(pi*t**.89),.76)*(1.16-.36*t)
  for(let i=0;i<=60;i++){
   let a=tau*i/60+.56*t,b=cos(6*(a-.56*t)),d=rad*(1+.041*b)
   let c=new C(0x1858b1).lerp(new C(0x35edff),clamp(1.7*sin(pi*t))*.92)
   c.lerp(new C(0xedffff),clamp(sin(pi*t*1.09))**4*(.78+.22*b)).multiplyScalar(.79+.21*b)
   let k=shell.v([cos(a)*d,t-.5,sin(a)*d],[i/60,t],c)
   if(i&&j)shell.quad(k-62,k-1,k,k-61)
  }
 }
 const g=new T.BufferGeometry()
 for(let [name,arr,n] of [['position',shell.p,3],['uv',shell.u,2],['color',shell.c,3]])g.setAttribute(name,new T.Float32BufferAttribute(arr,n))
 g.setIndex(shell.ind);g.computeVertexNormals()
 return g
})()
const membrane=std(0x86deff,{roughness:.22,metalness:.24,vertexColors:true,side:T.DoubleSide,emissive:0x22caff})
membrane.onBeforeCompile=s=>{
 s.uniforms.tm=time
 s.vertexShader='varying vec2 shellUV;varying float pulse;uniform float tm;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nshellUV=uv;pulse=.94+.13*sin(tm*1.77+modelMatrix[3].x*3.3+modelMatrix[3].z);')
 s.fragmentShader='varying vec2 shellUV;varying float pulse;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
 float face=clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
 float vein=pow(.5-.5*cos(shellUV.x*37.6991),5.);
 float belly=smoothstep(.07,.32,shellUV.y)*(1.-smoothstep(.49,.98,shellUV.y));
 float glint=pow(1.-face,3.);
 vec3 frost=vec3(.04,.47,1.)*(.48+glint*.7);
 vec3 heart=vec3(1.09,1.45,1.77)*belly*pow(face,1.6);
 outgoingLight=pulse*(frost+heart)*(.99-.42*vein)+outgoingLight*.16+vec3(.02,.44,.53)*glint;
 #include <opaque_fragment>`)
}
const stalkMat=std(0x147581,{metalness:.27,roughness:.35,emissive:0x031e33})
const frameMat=std(0xffffff,{side:T.DoubleSide,vertexColors:true,roughness:.25,metalness:.38,emissive:0x031a34})
const calyx=(()=>{
 const parent=new T.Group(),b=new Batch(frameMat,parent,'Azure ribs')
 for(let k=0;k<5;k++)for(let j=0;j<=23;j++){
  let t=j/23,f=t*(k%2===0?1.02:.83),a=k*tau/5+.83*t
  let radius=.352*pow(max(0,sin(pi*min(f,1)**.89)),.76)*(1.16-.36*f)+.031+.069*t**9
  for(let i=0;i<=6;i++){
   let x=(i-3)/3,l=.098*(1-t**.73)*x*(1+.55*sin(pi*t*1.5))
   let d=radius+.028*(1-x*x)*(1-t)
   let col=new C(i===0||i===6?0x86e5f2:i===3?0x357c98:0x0a3954)
   let v=b.v([d*cos(a)-l*sin(a),f-.522,d*sin(a)+l*cos(a)],[i/6,t],col)
   if(i&&j)b.quad(v-8,v-1,v,v-7)
  }
 }
 return b.flush(false).geometry
})()
const tendrilMat=std(0x45a9ba,{emissive:0x032c40,roughness:.41})
const socketGeo=new T.SphereGeometry(.042,10,7)
for(let [x,z,s] of garden){
 const id=String(capsules.length+1).padStart(2,'0'),a=r(0,tau),h=.4+1.03*s+r(-.105,.11),length=.112+.277*s
 const sprig=group('Lunar reed '+id,field,x,.005,z),phase=r(0,tau)
 let dx=r(-.15,.15),dz=r(-.15,.15)
 const H=h-length*.5
 cable(sprig,stalkMat,[[0,-.037,0],[dx*.34-.088,H*.36,dz*.61],[dx+.025,H*.76,dz-.009],[dx,H,dz]],.015+.012*s,17,8)
 place(sprig,socketGeo,stalkMat,dx,H,dz,'Receptacle').scale.set(.63+s*.52,.81,.63+s*.52)
 for(let j=0;j<13;j++){
  let q=j/13,l=(.315+.79*s)*r(.77,1.21)*(1-.36*q)
  let co=new C(pick([0x156382,0x40c3a1,0x507cdb,0x399aa7,0x2b549b,0x8767bc,0x85c888]))
  moonLeaf(x,z,l,a+j*2.39996,(.28+.36*s)*(.56+q*.95)*r(.82,1.09),r(-.88,.88),co)
 }
 for(let k=0;k<2;k++){
  let th=a+k*2.86,q=r(.133,.205)*s,R=q*(k===0?1.32:.78),Y=H*(k===0?1.08:.69),b=R*2.35,pts=[[0,0,0]]
  for(let j=1;j<=6;j++){
   let t=j/6,u=t*t*(3-2*t)
   pts.push([cos(th)*(b-R)*u,Y*t,sin(th)*(b-R)*u])
  }
  for(let j=1;j<=29;j++){
   let t=j/29,p=t*tau*1.29,l=R*(1-.89*t),u=b-l*cos(p)
   pts.push([u*cos(th),Y+l*sin(p),u*sin(th)])
  }
  cable(sprig,tendrilMat,pts,.011+.009*s,33,6)
 }
 const pod=group('Capsule_'+id,sprig,dx,h,dz)
 pod.scale.setScalar(length);pod.rotation.y=a
 const core=mesh(bulb,membrane,pod,'Luminous endosperm')
 core.castShadow=core.receiveShadow=false
 mesh(calyx,frameMat,pod,'Petalled shell').castShadow=false
 const halo=glow(0,0,0,3.86,0x0ebfff,.39)
 pod.add(halo)
 const near=glow(0,0,0,1.85,0x30eaff,.4)
 pod.add(near)
 capsules.push({id,sprig,pod,halo,near,length,phase})
}
fronds.flush(true,true)
const wells=[[-1.24,-4.65],[.56,-4.24],[2.36,-4.91],[2.14,-2.75]].map(([x,z])=>lamp(field,x,.86,z,0x0eccff,.68,2.76))
for(const c of capsules){
 const d=l=>hypot(c.sprig.position.x-l.position.x,c.sprig.position.z-l.position.z)
 c.well=wells.reduce((a,b)=>d(b)<d(a)?b:a)
}
const eye=vec()
onFrame.push(t=>{
 eye.copy(camera.position).sub(controls.target).normalize()
 for(let w of wells)w.intensity=0
 for(const {sprig,pod,halo,near,phase,well,length} of capsules){
  sprig.rotation.z=.028*sin(t*1.32+sprig.position.z)+.014*cos(t*2.08+phase)
  sprig.rotation.x=.023*cos(t*1.11+sprig.position.x)
  if(!pod.visible)continue
  let f=.79+.21*sin(t*1.77+phase)
  halo.material.opacity=.55*f;near.material.opacity=.45*f
  near.position.copy(eye).applyAxisAngle(vec(0,1,0),-pod.rotation.y).multiplyScalar(.47)
  well.intensity+=f*length*length*1.3
 }
})
