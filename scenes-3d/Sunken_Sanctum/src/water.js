// Lake surface, cut-away water faces, waterfalls, ripple rings, low mist.
const viewDir={value:new V(0,-1,0)}
const reflectors=[] // glowing sources mirrored on the lake: {pos:V(three), color:C, size}
const reflectU={value:Array.from({length:8},()=>new T.Vector4())},reflectC={value:Array.from({length:8},()=>new T.Vector3())}
const noiseGLSL=`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vnoise(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}`
const lake=new T.Mesh(new T.PlaneGeometry(40,40,1,1).rotateX(-pi/2),new T.ShaderMaterial({
 transparent:true,depthWrite:false,
 uniforms:{tScene:time,viewDir,refl:reflectU,reflC:reflectC,lightDir:{value:new V(-.3,.9,.24).normalize()}},
 vertexShader:`varying vec3 posW;void main(){vec4 w=modelMatrix*vec4(position,1.);posW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`varying vec3 posW;uniform float tScene;uniform vec3 viewDir,lightDir;uniform vec4 refl[8];uniform vec3 reflC[8];
 ${noiseGLSL}
 vec2 grad(vec2 p,float t){
  vec2 g=vec2(0.);
  g+=vec2(.8,.3)*cos(dot(p,vec2(.8,.3))*1.1+t*.9)*.05;
  g+=vec2(-.4,.9)*cos(dot(p,vec2(-.4,.9))*1.7+t*1.2)*.035;
  g+=vec2(.6,-.7)*cos(dot(p,vec2(.6,-.7))*2.9+t*1.6)*.02;
  float e=.15,n0=fbm(p*.55+t*.06);
  g+=vec2(fbm(p*.55+vec2(e,0)+t*.06)-n0,fbm(p*.55+vec2(0,e)+t*.06)-n0)/e*.06;
  return g;
 }
 void main(){
  vec2 p=posW.xz;
  vec2 g=grad(p,tScene);
  vec3 n=normalize(vec3(-g.x,1.,-g.y));
  vec3 v=-normalize(viewDir);
  float fres=.03+.97*pow(1.-max(dot(n,v),0.),5.);
  float shade=fbm(p*.18+tScene*.015);
  vec3 deep=vec3(.004,.05,.058),shallow=vec3(.03,.22,.22);
  vec3 col=mix(deep,shallow,.35+.4*shade);
  // reflected cave: dark stone with a faint teal sheen
  vec3 r=reflect(-v,n);
  vec3 sky=mix(vec3(.02,.07,.08),vec3(.12,.2,.2),smoothstep(-.2,.9,r.y));
  col=mix(col,sky,fres*.85);
  // shaft sun glint
  col+=vec3(1.,.9,.72)*pow(max(dot(r,lightDir),0.),160.)*1.4;
  // mirrored glows (relic, doors, falls); distorted by ripples
  for(int i=0;i<8;i++){
   vec4 q=refl[i];if(q.w<=0.)continue;
   vec2 d=p+g*6.-q.xy;
   float k=exp(-dot(d,d)/(q.z*q.z));
   float streak=exp(-pow(abs(dot(d,normalize(vec2(1.,1.)))),2.)/(q.z*q.z*.15))*exp(-dot(d,d)/(q.z*q.z*9.));
   col+=reflC[i]*(k*.9+streak*.6)*q.w*(.6+.8*fbm(p*2.+tScene*.4));
  }
  // fine sparkle
  float sp=pow(vnoise(p*9.+g*40.+tScene*.8),24.)*2.;
  col+=vec3(.6,.85,.9)*sp*.35;
  gl_FragColor=vec4(col,.8+fres*.15);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`
}))
lake.name='Lake surface';lake.renderOrder=2;G.water.add(lake)

// cut-away faces showing the water volume (south and east)
function waterFace(cx,cz,w,rotY){
 const m=new T.Mesh(new T.PlaneGeometry(w,-FLOOR),new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{tScene:time},
  vertexShader:`varying vec2 vUv;varying vec3 posW;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);posW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`varying vec2 vUv;varying vec3 posW;uniform float tScene;${noiseGLSL}
  void main(){
   float y=vUv.y;
   vec3 col=mix(vec3(.0,.03,.045),vec3(.03,.24,.25),pow(y,1.6));
   float rays=vnoise(vec2((posW.x+posW.z)*.35+tScene*.03,1.));
   col+=vec3(.03,.12,.12)*rays*y*y;
   col+=vec3(.5,.9,.9)*smoothstep(.985,1.,y)*.6;
   gl_FragColor=vec4(col,.78);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`}))
 m.position.set(cx,FLOOR/2,cz);m.rotation.y=rotY;m.renderOrder=1;G.water.add(m)
}
waterFace(0,20,40,0);waterFace(20,0,40,pi/2)

// ---------------------------------------------------------------- waterfalls
const fallMat=new T.ShaderMaterial({
 transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{tScene:time},
 vertexShader:`attribute float aLen;varying vec2 vUv;varying float vLen;void main(){vUv=uv;vLen=aLen;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 vUv;varying float vLen;uniform float tScene;${noiseGLSL}
 void main(){
  float x=vUv.x,y=vUv.y*vLen;
  float edge=smoothstep(0.,.12,x)*smoothstep(1.,.88,x);
  float s1=vnoise(vec2(x*28.,y*.35+tScene*3.2)),s2=vnoise(vec2(x*61.,y*.8+tScene*4.6));
  float streak=smoothstep(.35,.95,s1*.6+s2*.5);
  float body=.35+.65*streak;
  float foamTop=smoothstep(.93,1.,vUv.y)*.4;
  float a=edge*(.28+.6*streak)+foamTop;
  vec3 col=mix(vec3(.55,.8,.82),vec3(.95,1.,1.),body);
  gl_FragColor=vec4(col*1.1,a*.85);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`
})
// A ribbon from top to bottom following a lip curve: pts are design points along the fall's centre.
function fall(path,width,name,alongY=false){
 const segs=path.length-1,g=new T.BufferGeometry(),P=[],U=[],Lb=[],I=[]
 let len=0;const acc=[0];for(let i=1;i<path.length;i++){len+=hypot(path[i][1]-path[i-1][1],path[i][2]-path[i-1][2]);acc.push(len)}
 path.forEach(([x,y,z],i)=>{for(const s of [-1,1]){const w=width*(1+.18*(acc[i]/len));P.push(alongY?x:x+s*w/2,z,alongY?y+s*w/2:y);U.push(s<0?0:1,1-acc[i]/len);Lb.push(len)}})
 for(let i=0;i<segs;i++){const a=i*2;I.push(a,a+2,a+1,a+1,a+2,a+3)}
 g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setAttribute('aLen',new T.Float32BufferAttribute(Lb,1));g.setIndex(I)
 const m=new T.Mesh(g,fallMat);m.name=name;m.renderOrder=4;G.water.add(m);return m
}
// stage 1: from the cliff crest down the north wall into the L2 basin
fall(Array.from({length:24},(_,i)=>{const t=i/23;return [18.5,-19.75+.6*t*t,H+.5-(H+.5-22.3)*t]}),2.2,'Fall • upper')
// stage 2: over the basin lip, arcing out, down to the lake in front of the grotto
fall(Array.from({length:30},(_,i)=>{const t=i/29;return [18.2,-16.7+1.1*sqrt(t)-.2*t,22.4-22.4*t*t*(.6+.4*t)]}),2.8,'Fall • lower')
// thin veil on the west wall
fall(Array.from({length:24},(_,i)=>{const t=i/23;return [-19.75+.35*t,18.65,H-H*t]}),1.4,'Fall • west veil',true)
// L2 basin water
{const m=new T.Mesh(new T.PlaneGeometry(3.6,3.2).rotateX(-pi/2),lake.material);m.name='Basin pool';m.position.set(18.2,22.35,-18.4);m.renderOrder=2;G.water.add(m)}

// ---------------------------------------------------------------- ripple rings
const ripplePts=[]
const addRipple=(x,y,s=1,speed=1)=>ripplePts.push([x,y,s,speed])
const ringMat=new T.ShaderMaterial({
 transparent:true,depthWrite:false,uniforms:{tScene:time},
 vertexShader:`attribute vec2 aPhase;varying vec2 vUv;varying vec2 vPh;void main(){vUv=uv*2.-1.;vPh=aPhase;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 vUv;varying vec2 vPh;uniform float tScene;
 void main(){
  float d=length(vUv),a=0.;
  for(int i=0;i<3;i++){float t=fract(tScene*.22*vPh.y+vPh.x+float(i)/3.);a+=smoothstep(.05,0.,abs(d-t))*(1.-t)*(1.-t);}
  gl_FragColor=vec4(vec3(.75,.95,.95),a*.45*smoothstep(1.,.85,d));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`
})
function flushRipples(){
 const geo=new T.PlaneGeometry(2,2).rotateX(-pi/2),n=ripplePts.length
 const im=new T.InstancedMesh(geo,ringMat,n),ph=new Float32Array(n*2),M=new T.Matrix4()
 ripplePts.forEach(([x,y,s,sp],i)=>{M.compose(new V(x,.03,y),new T.Quaternion(),new V(s,1,s));im.setMatrixAt(i,M);ph[i*2]=r();ph[i*2+1]=sp*r(.8,1.2)})
 geo.setAttribute('aPhase',new T.InstancedBufferAttribute(ph,2))
 im.renderOrder=3;im.name='Ripple rings';G.water.add(im)
}
for(const [x,y] of STONES)addRipple(x,y,1.1)
for(const x of [-15.5,-12,-8.5,-5,4.5,8,11.5])addRipple(x,11.5,1.4)
for(const y of [-16,-12.2,-8.9])addRipple(0,y,2.2,.8)
for(const x of [-16,-12.2,-8.9])addRipple(x,0,2.2,.8)
addRipple(-8,-10,1.6);addRipple(9.5,-2.5,1.6);addRipple(8,-10,2.2)
for(const x of [-13.5,13])addRipple(x,-17.4,2.6,.7)
addRipple(18.2,-15.4,3.6,2.4);addRipple(18.2,-15.2,2.4,3);addRipple(-19.3,18.65,1.8,2.2)
for(let a=0;a<12;a++)addRipple(9.4*cos(a/12*tau),9.4*sin(a/12*tau),1.5,.7)

// ---------------------------------------------------------------- impact foam and spray
const softTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64)
 for(const [k,v] of [[0,1],[.25,.55],[.6,.15],[1,0]])g.addColorStop(k,'rgba(255,255,255,'+v+')');x.fillStyle=g;x.fillRect(0,0,128,128);return new T.CanvasTexture(c)})()
function puff(x,y,z,s,color,op,parent=G.water,additive=true){
 const sp=new T.Sprite(new T.SpriteMaterial({map:softTex,color,transparent:true,opacity:op,depthWrite:false,blending:additive?T.AdditiveBlending:T.NormalBlending}))
 sp.position.copy(W(x,y,z));sp.scale.set(s,s,1);sp.renderOrder=6;parent.add(sp);return sp
}
const spray=[]
for(let i=0;i<14;i++)spray.push([puff(18.2+r(-1.6,1.6),-15.6+r(-.8,.8),r(.2,2.2),r(1.6,3.2),0xcfeff0,.16,G.water,false),r(0,tau)])
for(let i=0;i<6;i++)spray.push([puff(18.4+r(-1,1),-18.6+r(-.6,.6),22.6+r(0,1.2),r(1,2),0xcfeff0,.14,G.water,false),r(0,tau)])
for(let i=0;i<5;i++)spray.push([puff(-19.2,18.65+r(-.6,.6),r(.2,1.6),r(1.2,2.2),0xcfeff0,.12,G.water,false),r(0,tau)])
onFrame.push(t=>{for(const [s,p] of spray){s.material.opacity=.1+.06*sin(t*1.7+p);s.scale.setScalar(s.userData.s0||(s.userData.s0=s.scale.x));s.scale.multiplyScalar(1+.08*sin(t*1.3+p))}})

// ---------------------------------------------------------------- low mist drifting over the lake
const mistMat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{tScene:time},
 vertexShader:`varying vec3 posW;void main(){vec4 w=modelMatrix*vec4(position,1.);posW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`varying vec3 posW;uniform float tScene;${noiseGLSL}
 void main(){float n=fbm(posW.xz*.09+vec2(tScene*.02,tScene*.013));float edge=smoothstep(20.,14.,max(abs(posW.x),abs(posW.z)));
  gl_FragColor=vec4(vec3(.55,.75,.78),smoothstep(.45,.85,n)*.16*edge);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>}`})
for(const h of [.5,1.3]){const m=new T.Mesh(new T.PlaneGeometry(40,40).rotateX(-pi/2),mistMat);m.position.y=h;m.renderOrder=7;G.water.add(m)}

// per-frame: view direction and mirrored glow positions
onFrame.push(()=>{
 camera.getWorldDirection(viewDir.value)
 const v=viewDir.value
 reflectors.forEach((s,i)=>{if(i>7)return
  const h=s.pos.y,t=v.y<-.01?h/v.y:0
  reflectU.value[i].set(s.pos.x+t*v.x,s.pos.z+t*v.z,s.size,s.k??1);reflectC.value[i].set(s.color.r,s.color.g,s.color.b)
 })
})
