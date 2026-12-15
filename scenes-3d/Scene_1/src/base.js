import * as T from 'three'
import {OrbitControls} from 'orbit'
const V=T.Vector3,C=T.Color,pi=Math.PI,tau=pi*2, {cos,sin,pow,sqrt,min,max,floor,abs,exp,hypot}=Math
let seed=271818
const r=(a=0,b=1)=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0,a+(b-a)*seed/4294967296)
const pick=a=>a[floor(r()*a.length)],clamp=x=>min(1,max(0,x)),vec=(x,y,z)=>new V(x,y,z)
const time={value:0},scene=new T.Scene(),renderer=new T.WebGLRenderer({powerPreference:'high-performance',antialias:true})
const view=renderer.domElement
view.setAttribute('aria-label','星眠樹巢 3D 地形，拖曳旋轉，滾輪縮放，雙擊重設視角。')
document.body.prepend(view)
function group(name,parent=scene,x=0,y=0,z=0){const g=new T.Group();g.name=name;parent.add(g);g.position.set(x,y,z);return g}
const ruins=group('01 • Island | 島體'),jungle=group('02 • Forest | 樹林'),air=group('Atmosphere'),river=group('03 • Starlit hollow'),relic=group('04 • Roots')
function mesh(g,m,parent=ruins,name=''){let o=new T.Mesh(g,m);o.name=name;parent.add(o);o.castShadow=o.receiveShadow=true;return o}
const std=(color,p={})=>new T.MeshStandardMaterial({color,roughness:.85,...p})
const flat=(color,p={})=>new T.MeshBasicMaterial({color,...p})
const [slabs,botany,grass,relief,clouds]=await Promise.all(sources.map(async src=>{let im=new Image();im.src=src;await im.decode();return im}))
function tex(im,x=0,y=0,w=im.width,h=im.height,raw=false){
 const cv=document.createElement('canvas');cv.width=w;cv.height=h
 cv.getContext('2d').drawImage(im,x,y,w,h,0,0,w,h)
 const t=new T.CanvasTexture(cv)
 if(!raw)t.colorSpace=T.SRGBColorSpace
 t.wrapS=t.wrapT=T.MirroredRepeatWrapping;t.anisotropy=6;return t
}
const stoneMaps=[0,1,2,3].map(i=>tex(slabs,(i%2)*627+7,floor(i/2)*627+7,613,613))
const leafMaps=[0,1,2,3].map(i=>tex(botany,[0,315,630,942][i],43,[309,309,305,312][i],1168))

scene.background=tex(clouds)
scene.fog=new T.FogExp2(0x0a397a,.0025)
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
const skyLight=new T.HemisphereLight(0xbbe4ff,0x235187,1.26)
scene.add(skyLight)
const sun=new T.DirectionalLight(0xffe7bc,3.83)
sun.position.set(-9,22,12);sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-19,right:24,top:19,bottom:-19,near:.5,far:65})
sun.shadow.mapSize.set(4096,4096);sun.shadow.normalBias=.014;sun.shadow.bias=-.000132;sun.shadow.radius=3
scene.add(sun)
const rim=new T.DirectionalLight(0x489aff,1.34);rim.position.set(-6,5,-9);scene.add(rim)
function lamp(parent,x,y,z,c,i,d){let l=new T.PointLight(c,i,d,1.85);l.position.set(x,y,z);parent.add(l);return l}
// Skyline reflection texture used for hull glazing and metal. No network dependencies.
{
 const cv=document.createElement('canvas');cv.width=512;cv.height=256
 let ctx=cv.getContext('2d'),g=ctx.createLinearGradient(0,0,0,256)
 for(const [p,c] of [[0,'#bad8ff'],[.32,'#527eae'],[.43,'#b2d8ff'],[.48,'#182339'],[.54,'#0a1220'],[1,'#394031']])g.addColorStop(p,c)
 ctx.fillStyle=g;ctx.fillRect(0,0,512,256)
 for(let i=0;i<35;i++){ctx.fillStyle=pick(['#283048','#0c203a','#263442']);ctx.fillRect(r(0,512),r(97,126),r(3,25),r(32,48))}
 ctx.fillStyle='#fff8d7';ctx.fillRect(275,50,65,57);ctx.fillStyle='#b5e3ff';ctx.fillRect(78,57,36,79)
 const env=new T.CanvasTexture(cv);env.colorSpace=T.SRGBColorSpace;env.mapping=T.EquirectangularReflectionMapping
 scene.environment=env;scene.environmentIntensity=.25
}
const commonShader=(m,wind=false,distant=false)=>{
 m.customProgramCacheKey=()=>wind?'wind':distant?'distant':'cliff'
 m.onBeforeCompile=s=>{
  s.uniforms.tScene=time
  s.uniforms.cloudVeil={value:scene.background}
  s.uniforms.viewportPx={value:renderer.getDrawingBufferSize(new T.Vector2())}
  if(!m.userData.viewport)m.userData.viewport=[]
  m.userData.viewport.push(s.uniforms.viewportPx.value)
  s.vertexShader='varying vec3 posW;uniform float tScene;'+(wind?'attribute float bend;':'')+'\n'+s.vertexShader
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+(wind?'transformed.xz+=vec2(sin(tScene*1.31+position.z*1.25+position.x*.72)+.45*sin(tScene*2.17+position.y*1.5),cos(tScene*1.41+position.x+position.z*.5))*bend;':'')+'posW=(modelMatrix * vec4(transformed,1.)).xyz;')
  s.fragmentShader='varying vec3 posW;uniform sampler2D cloudVeil;uniform vec2 viewportPx;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 p=posW;
   float d=sin(p.z*1.17+p.x*2.21)*cos(p.x*1.34-p.z*.53+p.y);
   float a=.45*sin(.67*p.z+1.8*p.x+.33*p.y)+.3*sin(p.x*.9-p.z*2.88+d*1.3)+.18*cos(p.x*6.7-p.z*5.1+3.*d);
   float gap=1.-smoothstep(-7.3,-1.78,p.y+.61*d);
   float edge=smoothstep(18.8,25.,length(p.xz));
   float blue=smoothstep(15.,24.,-p.x-p.z);
   float shaft=sin(2.3*p.x+.9*p.z+.74*d)*sin(2.68*p.z-.97*p.x);
   float wide=.52+.33*shaft+.37*a;
   float branch=sin(p.x*2.+p.z*3.1+sin(p.z*1.15))*sin(p.z*4.8-p.x*3.6);
   float spot=sin(dot(p.xz,vec2(8.5,6.3))+branch*4.)*sin(p.x*4.-p.z*10.51);
   outgoingLight*=mix(vec3(.63,.73,.86),vec3(1.29,1.22,1.04),smoothstep(-.17,1.12,wide))*(1.+.078*branch+.055*spot);
   float cool=1.-smoothstep(.015,.21,max(outgoingLight.r,outgoingLight.g));
   outgoingLight=mix(outgoingLight,outgoingLight*vec3(.46,.81,1.18)+vec3(.0003,.004,.015),cool*.91);
   // Broad shadow of the forest falls over the rear bank. Short grass and
   // overhanging fronds retain a narrow cool highlight on their upper margins.
   float canopy=smoothstep(11.2,17.3,-p.z+.41*max(-p.x,0.)+.52*a)*smoothstep(-.68,1.24,p.y+1.);
   outgoingLight*=mix(vec3(1.),vec3(.22,.34,.52),canopy)*(1.-.61*edge);
   outgoingLight*=mix(vec3(.77,.85,.96),vec3(1.04,1.01,1.),smoothstep(-.28,.85,wide));
   float crown=smoothstep(-.07,.14,p.y)*smoothstep(.3,1.,d+spot*.23);
   outgoingLight+=vec3(.012,.015,.009)*crown*(1.-edge);
   // Dappled warm skylight touches moss and the landings, fading below the coping.
   float pathLight=exp(-abs(p.x+4.)*1.2-abs(p.z+2.8)*.5)+.63*exp(-abs(p.x+.2)*.55-abs(p.z-1.9)*.52);
   float up=max(0.,dot(normal, normalize(viewMatrix[1].xyz)));
   outgoingLight+=vec3(.143,.095,.034)*pathLight*(.7+.6*wide)*up;
   float goldGlint=pow(smoothstep(-.26,1.,wide),4.)*up;
   outgoingLight+=vec3(.081,.05,.009)*goldGlint;
   vec3 vapor=mix(vec3(.00035,.007,.041),vec3(.003,.12,.51),.48+.25*a+.14*d);
   outgoingLight=mix(outgoingLight,vapor,clamp(.67*gap+.135*edge+.059*blue,0.,1.));
   float skyline=smoothstep(22.,28.,length(p.xz))*smoothstep(0.,1.,-p.y);
   outgoingLight=mix(outgoingLight,vec3(.002,.047,.204)+vapor*.25,skyline*.58);
   float lifted=step(3.13,p.x)*step(p.x,11.94)*step(p.z,-3.12)*${distant?'0.':'1.'};
   float low=1.-smoothstep(-9.15,-3.1,p.y+.44*a-lifted*4.68);
   if(lifted>0.)outgoingLight=mix(outgoingLight,vapor,.82*(1.-smoothstep(-2.4,1.65,p.y+.35*a)));
   outgoingLight+=vec3(.005,.02,.071)*smoothstep(.1,.92,wide)*(.9-.8*gap)*(1.-smoothstep(-.3,.1,p.y));
   vec3 sky=texture2D(cloudVeil,gl_FragCoord.xy/viewportPx).rgb;
   outgoingLight=mix(outgoingLight,sky,low);
   #include <opaque_fragment>`)
 };return m
}
const camera=new T.OrthographicCamera(-9,9,9,-9,.1,165)
const controls=new OrbitControls(camera,view)
camera.position.set(28,28*sqrt(2)*Math.tan(40*pi/180),28)
controls.enableDamping=true;controls.dampingFactor=.135;controls.minZoom=.56;controls.maxZoom=6.6
controls.minPolarAngle=.185;controls.maxPolarAngle=1.415;controls.zoomToCursor=true;controls.maxTargetRadius=19
controls.target.set(-1.4,2.4,-.2);camera.position.add(controls.target);controls.update();controls.saveState()
const onFrame=[]
function home(){controls.enableDamping=false;controls.update();controls.reset();controls.enableDamping=true}
function fit(){
 let w=innerWidth,h=innerHeight,aspect=w/h,f=max(13.9,17.2/aspect)
 renderer.setPixelRatio(min(2,max(1.28,devicePixelRatio),sqrt(4350000/(w*h))))
 renderer.setSize(w,h)
 scene.traverse(o=>{for(let v of o.material?.userData?.viewport||[])renderer.getDrawingBufferSize(v)})
 Object.assign(camera,{left:-f*aspect,right:f*aspect,top:f,bottom:-f})
 camera.updateProjectionMatrix()
}
window.addEventListener('resize',fit);fit()


