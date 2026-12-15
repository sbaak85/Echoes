// Rain pool around the probe: dark mirror of the night sky with the beacon,
// the moons and the lantern bulbs smeared across its ripples.
const viewDir={value:new V(0,-1,0)}
const MOON_DIR=new V(.45,.62,-.64).normalize() // toward the larger moon (world)
const WATER_Z=-.15
const glowU={value:Array.from({length:12},()=>new T.Vector4())},glowC={value:Array.from({length:12},()=>new T.Vector3())}
const GLOWS=[] // {pos:V, color:C, size, k:()=>strength}
const poolMat=new T.ShaderMaterial({
 transparent:true,depthWrite:false,
 uniforms:{tScene:time,viewDir,moonDir:{value:MOON_DIR},glw:glowU,glc:glowC},
 vertexShader:`varying vec3 posW;void main(){vec4 w=modelMatrix*vec4(position,1.);posW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`varying vec3 posW;uniform float tScene;uniform vec3 viewDir,moonDir;uniform vec4 glw[12];uniform vec3 glc[12];
 ${noiseGLSL}
 void main(){
  vec2 p=posW.xz;float t=tScene*.1,e=.12;
  float h0=fbm2(p*.8+t),hx=fbm2(p*.8+vec2(e,0)+t),hy=fbm2(p*.8+vec2(0,e)+t);
  vec2 g=vec2(hx-h0,hy-h0)/e*.1;
  // slow rings spreading from the probe hull
  float d=length(p-vec2(${PROBE.x.toFixed(2)},${PROBE.y.toFixed(2)}));
  g+=normalize(p-vec2(${PROBE.x.toFixed(2)},${PROBE.y.toFixed(2)})+1e-4)*sin(d*3.2-tScene*1.4)*.025*exp(-d*.25);
  vec3 n=normalize(vec3(-g.x,1.,-g.y));
  vec3 v=-normalize(viewDir);
  float fres=.04+.96*pow(1.-max(dot(n,v),0.),5.);
  vec3 r=reflect(-v,n);
  vec3 sky=mix(vec3(.02,.03,.07),vec3(.09,.12,.26),smoothstep(0.,.9,r.y));
  vec3 col=mix(vec3(.004,.012,.02),sky,.35+fres*.6);
  col+=vec3(.75,.82,1.)*pow(max(dot(r,moonDir),0.),300.)*2.;
  for(int i=0;i<12;i++){
   vec4 q=glw[i];if(q.w<=0.)continue;
   vec2 dd=p+g*5.-q.xy;
   float k=exp(-dot(dd,dd)/(q.z*q.z));
   float streak=exp(-pow(dot(dd,normalize(-viewDir.xz)),2.)/(q.z*q.z*6.))*exp(-pow(dot(dd,vec2(-viewDir.z,viewDir.x)/length(viewDir.xz)),2.)/(q.z*q.z*.12));
   col+=glc[i]*(k*.7+streak*.8)*q.w*(.7+.6*fbm2(p*2.5+tScene*.5));
  }
  float sp=pow(vn(p*10.+g*50.+tScene*.6),26.)*2.;
  col+=vec3(.6,.7,1.)*sp*.25;
  gl_FragColor=vec4(col,.86+fres*.12);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`
})
{
 const m=new T.Mesh(new T.CircleGeometry(POOL_R+1.6,64).rotateX(-pi/2),poolMat)
 m.position.y=WATER_Z;m.name='Rain pool';m.renderOrder=2;G.water.add(m)
}
onFrame.push(()=>{
 camera.getWorldDirection(viewDir.value)
 // a glow at height h mirrors to the point where the reflected view ray meets the water
 const vd=viewDir.value,k=vd.y<-.05?1/-vd.y:20
 GLOWS.slice(0,12).forEach((gl,i)=>{
  const h=gl.pos.y-WATER_Z,px=gl.pos.x-vd.x*h*k,pz=gl.pos.z-vd.z*h*k
  glowU.value[i].set(px,pz,gl.size,gl.k());glowC.value[i].set(gl.color.r,gl.color.g,gl.color.b)
 })
})
// faint mist lying on the pool
{
 const cv=document.createElement('canvas');cv.width=cv.height=128;const c=cv.getContext('2d')
 const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,128,128)
 const tex=new T.CanvasTexture(cv)
 for(let i=0;i<9;i++){
  const a=r(0,tau),rr=r(1.5,6.5),s=new T.Sprite(new T.SpriteMaterial({map:tex,color:0x8fa6d8,transparent:true,opacity:r(.08,.15),depthWrite:false}))
  s.position.copy(W(cos(a)*rr,sin(a)*rr,r(.3,.9)));s.scale.set(r(4,7),r(1.2,2),1);s.name='Pool mist';G.water.add(s)
  const ph=r(0,tau);onFrame.push(t=>{s.material.opacity=.06+.06*sin(t*.2+ph)+.04})
 }
}
