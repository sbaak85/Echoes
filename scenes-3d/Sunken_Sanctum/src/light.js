// Lighting: a single warm shaft from the open sky, cool cave ambience, water
// bounce, the relic's cyan beam, glowing doorways and drifting motes.
{
 const cv=document.createElement('canvas');cv.width=8;cv.height=256
 const x=cv.getContext('2d'),g=x.createLinearGradient(0,0,0,256)
 for(const [k,c] of [[0,'#0b1a22'],[.45,'#071116'],[1,'#030708']])g.addColorStop(k,c)
 x.fillStyle=g;x.fillRect(0,0,8,256);const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;scene.background=t
}
scene.add(new T.HemisphereLight(0xa9cfd6,0x16343a,1.25))
const bounce=new T.DirectionalLight(0x3fb3b8,.55);bounce.position.set(4,-20,6);scene.add(bounce)
const moon=new T.DirectionalLight(0xa9cbe6,.7);moon.position.set(30,60,-10);scene.add(moon)
const SHAFT=new V(-.3,.9,.24).normalize(),ALTAR=new V(0,12.6,0)
const sun=new T.SpotLight(0xfff0d2,14,0,.105,.75,0)
sun.position.copy(ALTAR).addScaledVector(SHAFT,90);sun.target.position.copy(ALTAR).add(new V(-1,0,1.5))
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.near=50;sun.shadow.camera.far=130;sun.shadow.bias=-.0002;sun.shadow.normalBias=.02
scene.add(sun,sun.target)
// broad, weak skylight so the upper walls read under the crest
const sky=new T.DirectionalLight(0xd6e8ff,.9);sky.position.copy(SHAFT).multiplyScalar(60);sky.castShadow=true
Object.assign(sky.shadow.camera,{left:-34,right:34,top:34,bottom:-34,near:10,far:160});sky.shadow.mapSize.set(4096,4096);sky.shadow.bias=-.0003;sky.shadow.normalBias=.03
scene.add(sky)

// ---------------------------------------------------------------- god rays (camera-facing ribbons)
const rayMat=(color,k)=>new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
 uniforms:{tScene:time,viewDir,A:{value:new V()},B:{value:new V()},w0:{value:1},w1:{value:1},col:{value:new C(color)},k:{value:k}},
 vertexShader:`uniform vec3 A,B,viewDir;uniform float w0,w1;varying vec2 vUv;
 void main(){vUv=uv;float t=uv.y,s=uv.x*2.-1.;vec3 ax=normalize(B-A);vec3 rt=normalize(cross(ax,viewDir));
  vec3 p=mix(A,B,t)+rt*s*mix(w0,w1,t);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:`varying vec2 vUv;uniform float tScene,k;uniform vec3 col;${noiseGLSL}
 void main(){float s=vUv.x*2.-1.,t=vUv.y;
  float core=pow(max(1.-s*s,0.),1.6);
  float prof=smoothstep(0.,.35,t)*smoothstep(1.,.9,t)*(.55+.45*t);
  float n=.55+.45*fbm(vec2(s*2.5+t*.5,t*5.-tScene*.12));
  gl_FragColor=vec4(col*core*prof*n*k,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>}`})
function ray(hit,len,w0,w1,color,k,tilt=new V(),dirOverride){
 const m=new T.Mesh(new T.PlaneGeometry(1,1,1,40),rayMat(color,k));m.frustumCulled=false
 const dir=dirOverride||SHAFT.clone().add(tilt).normalize()
 m.material.uniforms.A.value.copy(hit).addScaledVector(dir,len);m.material.uniforms.B.value.copy(hit)
 m.material.uniforms.w0.value=w0;m.material.uniforms.w1.value=w1;m.renderOrder=8;G.light.add(m);return m
}
ray(ALTAR,62,2.2,3.4,0xffe7c0,.26)
ray(new V(-6.5,.1,7.5),78,.8,1.3,0xffe2b8,.11,new V(.03,0,-.02))
ray(new V(-11.5,.1,12.5),82,.6,1,0xffe2b8,.08,new V(.05,.02,-.05))
reflectors.push({pos:new V(-6.5,0,7.5),color:new C(.9,.78,.55),size:2.2,k:.55},{pos:new V(-11.5,0,12.5),color:new C(.9,.78,.55),size:1.6,k:.45})

// ---------------------------------------------------------------- motes: dust in the shafts and drifting spores
function motes(n,spawn,color,size,rise){
 const P=new Float32Array(n*3),S=new Float32Array(n)
 for(let i=0;i<n;i++){const p=spawn();P.set([p.x,p.y,p.z],i*3);S[i]=r(.4,1)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('aS',new T.BufferAttribute(S,1))
 const m=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  uniforms:{tScene:time,zoom:{value:1},col:{value:new C(color)},size:{value:size},rise:{value:rise}},
  vertexShader:`attribute float aS;uniform float tScene,zoom,size,rise;varying float vA;
  void main(){vec3 p=position;float ph=aS*40.;p+=vec3(sin(tScene*.21+ph)*.5,mod(tScene*rise*aS+ph,6.)-3.,cos(tScene*.17+ph*1.3)*.5)*vec3(1.,rise>0.?1.:0.,1.);
   vA=(.35+.65*sin(tScene*1.3+ph*2.))*aS;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);gl_PointSize=size*aS*zoom;}`,
  fragmentShader:`uniform vec3 col;varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(col*smoothstep(.5,0.,d)*max(vA,0.),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>}`}))
 m.frustumCulled=false;m.renderOrder=9;G.light.add(m)
 onFrame.push(()=>{m.material.uniforms.zoom.value=camera.zoom*renderer.getPixelRatio()})
 return m
}
motes(700,()=>{const t=r(.05,.95),hit=pick([ALTAR,new V(-6.5,.1,7.5)]);return hit.clone().addScaledVector(SHAFT,t*55).add(new V(r(-2,2),r(-1,1),r(-2,2)))},0xffe8c4,5,.05)
motes(380,()=>new V(r(-19,19),r(.5,40),r(-19,19)),0x8ff0ee,4,.12)

// ---------------------------------------------------------------- the relic
const relic=new T.Group();relic.name='Relic';relic.position.set(0,19,0);G.light.add(relic)
{
 const crystal=new T.Mesh(new T.OctahedronGeometry(.95,0),new T.MeshStandardMaterial({color:0xcffcff,emissive:0x52e6f2,emissiveIntensity:1.6,roughness:.15,metalness:.1,flatShading:true}))
 crystal.scale.set(.75,1.35,.75);relic.add(crystal)
 const ringM=new T.MeshBasicMaterial({color:0xbdfcff,transparent:true,opacity:.7,blending:T.AdditiveBlending,depthWrite:false})
 const r1=new T.Mesh(new T.TorusGeometry(1.9,.025,6,96),ringM),r2=new T.Mesh(new T.TorusGeometry(2.5,.02,6,96),ringM)
 r1.rotation.x=1.2;r2.rotation.x=1.9;r2.rotation.y=.4;relic.add(r1,r2)
 const glowA=puff(0,0,19,7,0x5fe8f2,.55,G.light),glowB=puff(0,0,19,2.6,0xe6ffff,.8,G.light)
 const pl=new T.PointLight(0x7ff1f6,60,30,1.6);relic.add(pl)
 ray(new V(0,19.8,0),45,.28,.42,0x9ff6ff,.5,undefined,new V(0,1,0))
 ray(new V(0,13,0),6,.9,.6,0x9ff6ff,.3,undefined,new V(0,1,0))
 reflectors.push({pos:new V(0,19,0),color:new C(.35,.85,.9),size:2.6,k:.7})
 onFrame.push(t=>{
  const b=sin(t*.8)*.25;relic.position.y=19+b;glowA.position.y=glowB.position.y=19+b
  crystal.rotation.y=t*.45;r1.rotation.z=t*.3;r2.rotation.z=-t*.22
  glowA.material.opacity=.45+.1*sin(t*1.7);pl.intensity=55+8*sin(t*1.7)
 })
}
// gold ring inlay and rune ticks on the altar
{
 const gold=new T.MeshBasicMaterial({color:0xffd98a,transparent:true,opacity:.85,blending:T.AdditiveBlending,depthWrite:false})
 for(const [a,b] of [[3.05,3.2],[3.7,3.82]]){const m=new T.Mesh(new T.RingGeometry(a,b,96).rotateX(-pi/2),gold);m.position.y=L1+.865;G.light.add(m)}
 for(let i=0;i<24;i++){const a=i/24*tau,m=new T.Mesh(new T.PlaneGeometry(.06,.45).rotateX(-pi/2),gold);m.position.set(3.45*cos(a),L1+.866,3.45*sin(a));m.rotation.y=-a+pi/2;G.light.add(m)}
 const ag=new T.PointLight(0xffd27a,8,9,1.8);ag.position.set(0,L1+1.4,0);G.light.add(ag)
}
// crystal lamps on the four altar pillars, the kiosk and the lift top
for(const [x,y,z] of [...PILLARS.map(([x,y])=>[x,y,L1+6.1]),[-17,-17,L3+1.4],[8,-10,L2+1.3]]){
 const c=new T.Mesh(new T.OctahedronGeometry(.28,0),new T.MeshStandardMaterial({color:0xcffcff,emissive:0x5fe8f2,emissiveIntensity:2,flatShading:true}))
 c.position.copy(W(x,y,z));c.scale.y=1.5;G.light.add(c)
 const g=puff(x,y,z,2.4,0x5fe8f2,.4,G.light)
 onFrame.push(t=>{c.rotation.y=t*.6+x;g.material.opacity=.32+.08*sin(t*2+x)})
}

// ---------------------------------------------------------------- glowing doorways
function doorway(x,y,z,w,h,rotY,color,lightK,refl){
 const cv=document.createElement('canvas');cv.width=64;cv.height=128;const c=cv.getContext('2d')
 const g=c.createRadialGradient(32,96,4,32,80,90);g.addColorStop(0,'#fff');g.addColorStop(.5,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)')
 c.fillStyle=g;c.fillRect(0,0,64,128)
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),color,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
 m.position.copy(W(x,y,z+h/2));m.rotation.y=rotY;m.renderOrder=5;G.light.add(m)
 puff(x,y,z+h*.4,max(w,h)*1.8,color,.35,G.light)
 if(lightK){const l=new T.PointLight(color,lightK,14,1.7);l.position.copy(W(x,y,z+h*.5));G.light.add(l)}
 if(refl)reflectors.push({pos:W(x,y,z+h*.4),color:new C(color),size:refl,k:.6})
}
doorway(0,-22.6,L2,3.8,3,0,0xffd98a,22)       // sealed upper hall
doorway(0,-22.6,L1,3.2,4.4,0,0x6fe6ea,16,2)    // portico door
doorway(-22.6,-8,L2,2.8,3.2,pi/2,0xffb46a,26)  // entrance tunnel, warm
doorway(18.1,-22.6,.8,2.4,2.4,0,0x6fe6ea,14,2) // grotto behind the falls
doorway(0,-19.4,-.3,4.4,3,0,0x5fdde0,10,2.4)    // temple water gate
doorway(-19.4,0,-.3,3,2.6,pi/2,0x5fdde0,0,1.6)  // bastion water gate
// emblem above the sealed door
{
 const gold=new T.MeshBasicMaterial({color:0xffd98a,transparent:true,opacity:.8,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})
 const e=new T.Mesh(new T.RingGeometry(.75,.9,64),gold);e.position.copy(W(0,-19.42,30.2));G.light.add(e)
 const d=new T.Mesh(new T.CircleGeometry(.26,32),gold);d.position.copy(W(0,-19.41,30.2));G.light.add(d)
 const gl=puff(0,-19.2,30.2,3,0xffd98a,.35,G.light)
 onFrame.push(t=>{gl.material.opacity=.28+.1*sin(t*1.1)})
}
// will-o-wisps drifting over the lake
for(let i=0;i<9;i++){
 const p=[r(-16,16),r(-16,16)];if(hypot(...p)<10){p[0]*=1.8;p[1]*=1.8}
 const s=puff(p[0],p[1],r(.8,2.4),r(.9,1.4),0x8ff6f0,.5,G.light),ph=r(0,tau),base=s.position.clone()
 onFrame.push(t=>{s.position.set(base.x+sin(t*.13+ph)*1.6,base.y+sin(t*.7+ph)*.35,base.z+cos(t*.11+ph)*1.6);s.material.opacity=.35+.15*sin(t*1.9+ph)})
}
