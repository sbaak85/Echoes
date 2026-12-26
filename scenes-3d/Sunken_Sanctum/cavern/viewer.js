import * as T from 'three'
import {OrbitControls} from 'orbit'
import {GLTFLoader} from 'gltf'

const scene=new T.Scene(),camera=new T.OrthographicCamera(-18,18,18,-18,.1,215)
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
const canvas=renderer.domElement
canvas.setAttribute('aria-label','沉水聖殿岩洞。拖曳旋轉，滾輪縮放，雙擊重設視角。')
document.body.prepend(canvas)
const controls=new OrbitControls(camera,canvas)
const V=T.Vector3,rad=T.MathUtils.degToRad,time={value:0}
scene.background=new T.Color(0x03080b)
scene.fog=new T.FogExp2(0x0b1d21,.0022)
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.12
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false
const HOME_ANGLE=42
controls.enableDamping=true
controls.dampingFactor=.15
controls.minZoom=.78
controls.maxZoom=10
controls.minPolarAngle=.12
controls.maxPolarAngle=1.42
controls.zoomToCursor=true
controls.maxTargetRadius=33
function setView(x,y,z,span,degree,yaw){
 const a=rad(degree),b=rad(yaw)
 controls.target.set(x,y,z)
 camera.position.set(Math.sin(b)*Math.cos(a),Math.sin(a),Math.cos(b)*Math.cos(a)).multiplyScalar(86).add(controls.target)
 camera.zoom=span?2*camera.top/span:1
 camera.updateProjectionMatrix()
 controls.update()
}
function resize(){
 const aspect=innerWidth/innerHeight
 const f=Math.max(18.68,13/aspect)
 Object.assign(camera,{left:-f*aspect,right:f*aspect,top:f,bottom:-f})
 camera.updateProjectionMatrix()
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.8,Math.sqrt(3300000/(innerWidth*innerHeight))))
 renderer.setSize(innerWidth,innerHeight)
}
addEventListener('resize',resize)
resize()
setView(0,5.02,-.29,0,HOME_ANGLE,5)
controls.saveState()
function home(){
 controls.enableDamping=false
 controls.update()
 controls.reset()
 controls.enableDamping=true
}
async function loadCavern(){
const packed=document.querySelector('#model')
const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(packed.textContent):Uint8Array.from(atob(packed.textContent),c=>c.charCodeAt(0))
packed.remove()
const raw=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
return (await new GLTFLoader().parseAsync(raw,'')).scene
}
const world=await loadCavern()
scene.add(world)

const noise=`
float hash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*.1031);
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float valueNoise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float pools(vec2 p,float t){
 vec2 q=p+vec2(.27*sin(p.y*2.1+t),.28*cos(p.x*1.42-t));
 q+=.11*sin(q.yx*5.+t*.6);
 float f=abs(sin(q.x*3.3+q.y*.53+t*.23)+sin(q.y*3.45-q.x*.21+t*.3));
 return pow(max(0.,1.-f*.88),9.);
}`
const wPos='varying vec3 vRock; uniform float riverTime;\n'
function patina(m,leaves){
 m.onBeforeCompile=s=>{
  s.uniforms.riverTime=time
  s.vertexShader=wPos+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRock=position;'+(leaves?
    'transformed.x+=.017*sin(position.z*1.66+position.y+riverTime*1.23)*sin(position.y*4.3+riverTime*.79);':''))
  s.fragmentShader=wPos+noise+'\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    float edge=smoothstep(7.9,14.1,abs(vRock.x));
    float inside=smoothstep(-20.,-11.,vRock.z);
    float shade=(1.-edge*.85)*(.64+.36*inside)*(1.-smoothstep(12.8,18.1,vRock.z)*.85);
    outgoingLight=outgoingLight*shade+vec3(.006,.010,.015)*(.16+.84*shade);
    if(vRock.y<.75&&abs(vRock.x)<11.&&abs(vRock.z)<17.){
      float wet=1.-smoothstep(-.05,.67,vRock.y+.18*sin(vRock.z*5.));
      outgoingLight=mix(outgoingLight,outgoingLight*vec3(.24,.55,.53)+vec3(.002,.031,.029),wet);
      if(vRock.y<0.){
        float c=pools(vRock.xz+vRock.y*.21,riverTime*.56);
        outgoingLight+=vec3(.024,.31,.225)*(.21+.84*c)*smoothstep(0.,1.,-vRock.y)*(1.-smoothstep(8.,10.,abs(vRock.x)))*(1.-smoothstep(14.,16.5,abs(vRock.z)));
      }
    }
    float haze=.114*exp(-max(vRock.y,0.)*.35)*exp(-.025*dot(vRock.xz-vec2(-1.9,-6.),vRock.xz-vec2(-1.9,-6.)));
    outgoingLight+=vec3(.21,.64,.83)*haze;
    float cleft=smoothstep(10.35,12.7,-vRock.z)*(1.-smoothstep(2.3,2.8,vRock.y))*smoothstep(.0,.3,vRock.x)*(1.-smoothstep(5.,5.6,vRock.x));
    outgoingLight*=1.-.5*cleft;
    outgoingLight=mix(outgoingLight,vec3(.0012,.0025,.0031),max(smoothstep(13.,17.,abs(vRock.x)),smoothstep(16.,19.,vRock.z)));
    #include <opaque_fragment>`)
 }
 m.customProgramCacheKey=()=>leaves?'frond':'stone'
}
const water=[],spark=[]
let lake
const processed=new Set()
world.traverse(o=>{
 if(!o.isMesh)return
 const m=o.material,key=o.userData.surface
 o.frustumCulled=true
 if(key==='Lake'){lake=o;water.push(o);return}
 if(['Ripple','Falls','Spume'].includes(key)){water.push(o);return}
 const leaves=key==='Fern'||key==='Forest'
 const tiny=leaves||['Tendril','Sprigs','Petals','Crust','Moss','Pad'].includes(key)
 o.castShadow=!tiny&&key!=='Lumen'
 o.receiveShadow=true
 if(processed.has(m))return
 processed.add(m)
 if(m.map)m.map.anisotropy=4
 if(leaves){m.transparent=false;m.alphaTest=.41;m.depthWrite=true}
 if(m.map&&!leaves){
  m.bumpMap=m.map
  m.bumpScale=['Schist','Ochre','Shale'].includes(key)?.165:.058
 }
 // Flat wet facets otherwise mirror a spotlight as one hard-edged pale patch.
 if(key==='Drowned')m.roughness=Math.max(m.roughness,.74)
 patina(m,leaves)
})
scene.add(new T.HemisphereLight(0xd7edff,0x40585a,1.1))
const sky=new T.DirectionalLight(0xd0edff,1.42)
sky.position.set(-8,32,6)
sky.castShadow=true
sky.shadow.mapSize.set(3072,3072)
Object.assign(sky.shadow.camera,{left:-21,right:21,bottom:-25,top:25,near:.1,far:57})
sky.shadow.normalBias=.028
sky.shadow.bias=-.00007
scene.add(sky)
function spot(color,I,pos,at,angle){
 const o=new T.SpotLight(color,I,0,angle,.77,2)
 o.position.set(...pos)
 o.target.position.set(...at)
 scene.add(o,o.target)
}
spot(0xffdd9c,2050,[-4,15,6],[-.65,0,8.05],.34)
spot(0xffdb95,1510,[1,17,3],[8,6,-1.5],.36)
spot(0x98e1ff,1600,[-4,17,-6],[-1.8,4,-9.4],.43)
spot(0xffcf8a,950,[4,19,-7],[8.2,11.2,-14],.36)
spot(0xa6d6f4,1080,[-2,19,-7],[-1.7,12.79,-14],.64)
spot(0xe5e4bb,1080,[-2,14,3],[-7.8,4,.4],.5)
spot(0xffd999,860,[4,10,7],[7.85,1.8,9.3],.49)
spot(0x8bd2ea,1100,[-3,10,9],[-6.62,1.3,13.3],.37)
function bounce(color,I,x,y,z,range){
 const o=new T.PointLight(color,I,range,2)
 o.position.set(x,y,z)
 scene.add(o)
 return o
}
bounce(0x6febff,15,-1.85,1.2,-7.15,7)
bounce(0x6fc6b7,21,-.2,1,2,9)
bounce(0xff983d,26,8,12.4,-17.2,5)
// Faint teal bounce inside the flooded cleft.
bounce(0x58d8c8,19,1.6,1.1,-13.3,3.1)
// A trace of cool light round the bend, at the far end of the passage.
bounce(0x6fb4cc,17,9.6,12.9,-23.9,7.5)
bounce(0xff9a4a,11,8.25,12.9,-20,5.5)
for(const [x,y,z] of [...stage.lamps,[.57,-10.99,.96],[-1.87,-10.99,.96]]){
 const light=bounce(0xff9c43,5.4,x,z+1.31,-y,3.5)
 spark.push(light)
}
// The free camera can reveal the edges of the cut-away; fade the exterior into shade.
renderer.shadowMap.needsUpdate=true
const mirror=new T.WebGLRenderTarget(800,800,{type:T.HalfFloatType,depthBuffer:true})
const reflected=camera.clone()
const projection={value:new T.Matrix4()}
let moved=true
controls.addEventListener('change',()=>{moved=true})
addEventListener('resize',()=>{moved=true})
const plane=new T.Plane(new V(0,1,0),-.01)
function reflect(){
 if(!moved)return
 reflected.copy(camera)
 reflected.position.y*=-1
 reflected.up.set(0,-1,0)
 reflected.lookAt(controls.target.x,-controls.target.y,controls.target.z)
 reflected.updateMatrixWorld()
 projection.value.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse)
 const w=renderer.domElement.width,h=renderer.domElement.height
 const f=Math.min(1,1080/Math.max(w,h))
 mirror.setSize(Math.ceil(w*f),Math.ceil(h*f))
 renderer.clippingPlanes=[plane]
 lake.visible=false
 renderer.setRenderTarget(mirror)
 renderer.render(scene,reflected)
 renderer.setRenderTarget(null)
 renderer.clippingPlanes=[]
 lake.visible=true
 moved=false
}
const tail=`
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
for(const mesh of water){
 let key=mesh.userData.surface
 let body
 if(key==='Lake')body=`
  vec2 p=vP.xz;
  if(abs(p.x)>13.4||p.y>17.8||p.y<-17.)discard;
  vec2 c=p-vec2(-1.82,-7.29);
  float d=length(c);
  vec2 a=p*vec2(2.6,5.6);
  float q=valueNoise(a*.38+vec2(t*.15,0.));
  vec2 r=vec2(valueNoise(a+q*2.+t*.43),valueNoise(a*2.-t*.42))-.5;
  r+=.41*(vec2(valueNoise(a*4.+t),valueNoise(a*4.-t*.74))-.5);
  r+=.23*normalize(c)*sin(d*16.-t*4.)*exp(-d*.43);
  vec4 xy=reflection*vec4(vP,1.);
  vec3 refl=texture2D(image,xy.xy/xy.w*.5+.5+r*.023).rgb;
  float g=smoothstep(.43,.67,r.y+r.x*.34)*smoothstep(.3,.9,q);
  float deep=1.-smoothstep(.2,4.6,abs(p.x+sin(p.y)*.69));
  vec3 pool=mix(vec3(.013,.163,.113),vec3(.008,.059,.061),deep);
  float lens=exp(-.28*pow(abs(p.x-.45+r.x*2.),2.)-.051*pow(abs(p.y-1.-q*2.),2.));
  vec3 skyColor=vec3(.51,.8,.83)*(pow(q,4.)+g*1.8+.036);
  pool+=skyColor*lens;
  pool+=vec3(.019,.212,.224)*exp(-d*d*.19);
  pool+=vec3(.105,.21,.19)*smoothstep(.72,.94,valueNoise(a*vec2(.47,2.4)+r+t*.26))*q;
  pool=mix(pool,refl*.77,.28+.23*q)+g*.075;
  float foam=1.-smoothstep(.46,1.46,d+r.x*.44+r.y*.56);
  pool+=vec3(.34,.69,.85)*foam*(.16+q*.8);
  float cleft=smoothstep(10.2,12.3,-p.y)*smoothstep(-.2,.2,p.x);
  pool*=1.-.8*cleft;
  gl_FragColor=vec4(pool,.63+deep*.18+.12*cleft);
 `
 if(key==='Ripple')body=`
    float d=length(vP.xz-vec2(-1.82,-7.29));
    float wave=.5+.5*sin(d*5.4-t*2.91);
    gl_FragColor=vec4(.62,.93,1.,.013+.15*wave*wave);
 `
 if(key==='Falls'||key==='Spume')body=`
    vec2 p=vec2(vP.x*15.+vP.z*.6,vP.y*2.22+t*7.);
    float a=valueNoise(p), b=valueNoise(p*vec2(2.7,.91)+t*2.5);
    vec3 c=mix(vec3(.1,.33,.37),vec3(.87,1.27,1.46),a*b+.38*b);
    float alpha=${key==='Falls'?'.18+.66*a*b':'.12+.41*b'};
    gl_FragColor=vec4(c,alpha);
 `
 mesh.renderOrder=key==='Lake'?1:key==='Ripple'?2:3
 mesh.material=new T.ShaderMaterial({
    uniforms:{t:time,image:{value:mirror.texture},reflection:projection},transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`varying vec3 vP;uniform float t;
    void main(){
      vP=position;
      ${key==='Spume'?'vP.y+=.095*sin(t*7.+position.x*13.+position.z*11.);vP.x+=.053*cos(t*7.+vP.z*22.);':''}
      ${key==='Falls'?'vP.x+=.055*sin(t*6.+position.y*3.21+position.x*2.);':''}
      gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);
    }`,
    fragmentShader:`varying vec3 vP;uniform float t;uniform sampler2D image;uniform mat4 reflection;
      ${noise}
      void main(){${body}${tail}`
 })
}
const hazeTexture=(()=>{
 const cv=document.createElement('canvas')
 cv.width=cv.height=96
 const g=cv.getContext('2d'),fade=g.createRadialGradient(48,48,0,48,48,48)
 for(const [i,a] of [[0,1],[.15,.54],[.44,.18],[1,0]])fade.addColorStop(i,'rgba(255,255,255,'+a+')')
 g.fillStyle=fade;g.fillRect(0,0,96,96)
 return new T.CanvasTexture(cv)
})()
function halo(p,c,w,h,a){
 const m=new T.SpriteMaterial({color:c,map:hazeTexture,transparent:true,depthWrite:false,opacity:a,blending:T.AdditiveBlending})
 const s=new T.Sprite(m)
 s.position.copy(p);s.scale.set(w,h,1);s.renderOrder=5;scene.add(s)
}
for(const s of spark)halo(s.position.clone().add(new V(0,-.15,0)),0xff9a3c,1.83,1.83,.29)
halo(new V(-1.83,.51,-7.38),0xa9eaff,5.8,2.3,.23)
halo(new V(-1.83,3.5,-8.97),0xabedff,4,1.8,.18)
halo(new V(-1.5,3,-7.2),0x81dcff,12,11,.092)

// Parallel shafts of daylight from the cleft: landing point, width, strength.
for(const [i,[x,y,z,width,power]] of [
 [-4.7,0.05,1.2,0.9,0.75],
 [-2.7,0.05,4.1,1.6,0.95],
 [-0.8,0.5,7.8,2.5,1],
 [1.1,0.05,3.2,0.8,0.85],
 [2.5,0.05,6.1,1.25,0.8],
 [0.9,0.05,-1.9,1.1,0.65]].entries()){
 const mat=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  uniforms:{t:time,seed:{value:i*3.7+1},foot:{value:new V(x,y,z)},size:{value:width},power:{value:power},eye:{value:camera.position}},
  vertexShader:`varying vec2 st;uniform vec3 foot,eye;uniform float size;
  void main(){
    st=uv;
    vec3 ray=vec3(-6.5,18.,-7.);
    vec3 right=normalize(cross(ray,eye));
    vec3 pos=foot+ray*uv.y+right*(uv.x-.5)*size*(1.3-.5*uv.y);
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
  }`,
  fragmentShader:noise+`varying vec2 st;uniform float t,seed,power;
    void main(){
      float f=max(0.,1.-abs(st.x*2.-1.));
      f=f*f*(3.-2.*f);
      // Strongest in mid-air, still reaching the water; the head melts into the vault.
      float fade=smoothstep(0.,.12,st.y)*(1.-smoothstep(.3,.92,st.y));
      // Fine parallel streaks from the ragged cleft, and dust drifting through them.
      float streak=.5+valueNoise(vec2(st.x*6.+seed*11.,st.y*.7+t*.05));
      float dust=.82+.36*valueNoise(vec2(st.x*13.+t*.11,st.y*34.-t*.16+seed));
      float a=fade*f*streak*dust*power*(0.370+.022*cos(t*.25+seed));
      gl_FragColor=vec4(.98,.92,.72,a);
    }`})
 const beam=new T.Mesh(new T.PlaneGeometry(1,1),mat)
 beam.frustumCulled=false;beam.renderOrder=4;scene.add(beam)
}

