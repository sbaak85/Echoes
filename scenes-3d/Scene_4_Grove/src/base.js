import * as T from 'three'
import {OrbitControls} from 'orbit'
const V=T.Vector3,C=T.Color,pi=Math.PI,tau=pi*2, {cos,sin,pow,sqrt,min,max,floor,abs,exp,hypot}=Math
let seed=271818
const r=(a=0,b=1)=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0,a+(b-a)*seed/4294967296)
const pick=a=>a[floor(r()*a.length)],clamp=x=>min(1,max(0,x)),vec=(x,y,z)=>new V(x,y,z)
const time={value:0},scene=new T.Scene(),renderer=new T.WebGLRenderer({powerPreference:'high-performance',antialias:true})
const view=renderer.domElement
view.setAttribute('aria-label','沉水石庭 3D 地形，拖曳旋轉，滾輪縮放，雙擊重設視角。')
document.body.prepend(view)
function group(name,parent=scene,x=0,y=0,z=0){const g=new T.Group();g.name=name;parent.add(g);g.position.set(x,y,z);return g}
const ruins=group('01 • Island | 島體'),jungle=group('02 • Forest | 樹林'),air=group('Atmosphere'),river=group('03 • Lagoon'),relic=group('04 • Roots')
function mesh(g,m,parent=ruins,name=''){let o=new T.Mesh(g,m);o.name=name;parent.add(o);o.castShadow=o.receiveShadow=true;return o}
const std=(color,p={})=>new T.MeshStandardMaterial({color,roughness:.85,...p})
const flat=(color,p={})=>new T.MeshBasicMaterial({color,...p})
const [slabs,botany,clouds,grass,relief]=await Promise.all(sources.map(async src=>{let im=new Image();im.src=src;await im.decode();return im}))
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
scene.fog=new T.FogExp2(0x105886,.0023)
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
const skyLight=new T.HemisphereLight(0xb5d9ff,0x4e8195,1.24)
scene.add(skyLight)
const sun=new T.DirectionalLight(0xffe1a0,4.52)
sun.position.set(-6,23,7);sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:.5,far:49})
sun.shadow.mapSize.set(4096,4096);sun.shadow.normalBias=.014;sun.shadow.bias=-.000132;sun.shadow.radius=3
scene.add(sun)
const rim=new T.DirectionalLight(0x60cafa,1.06);rim.position.set(-6,5,-9);scene.add(rim)
function lamp(parent,x,y,z,c,i,d){let l=new T.PointLight(c,i,d,1.85);l.position.set(x,y,z);parent.add(l);return l}

const onFrame=[]
const camera=new T.OrthographicCamera(-9,9,9,-9,.1,180)
const controls=new OrbitControls(camera,view)
controls.target.set(-.55,.08,-.55)
camera.position.copy(controls.target).add(vec(30,30*sqrt(2)*Math.tan(40*pi/180),30))
Object.assign(controls,{enableDamping:true,dampingFactor:.14,minZoom:.54,maxZoom:6.5,
 minPolarAngle:.14,maxPolarAngle:1.4,zoomToCursor:true,maxTargetRadius:20})
controls.update();controls.saveState()
function home(){controls.enableDamping=false;controls.update();controls.reset();controls.enableDamping=true}
function fit(){
 const w=innerWidth,h=innerHeight,a=w/h,f=max(9.88,14.3/a)
 renderer.setPixelRatio(min(2,max(1.2,devicePixelRatio),sqrt(3650000/(w*h))))
 renderer.setSize(w,h)
 Object.assign(camera,{left:-f*a,right:f*a,top:f,bottom:-f})
 camera.updateProjectionMatrix()
}
addEventListener('resize',fit);fit()

// Keep stem bases fixed. Upper leaf vertices carry a displacement weight.
function commonShader(m,wind=false){
 if(!wind)return m
 m.customProgramCacheKey=()=>'breeze'
 m.onBeforeCompile=s=>{
  s.uniforms.tScene=time
  s.vertexShader='varying vec3 grovePos;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\ngrovePos=position;')
  s.fragmentShader='varying vec3 grovePos;\n'+s.fragmentShader.replace('#include <opaque_fragment>', `
   vec3 p=grovePos;
   float height=smoothstep(.55,5.8,p.y);
   float lit=.4+.23*sin(p.x*1.21+p.z*.52)+.17*cos(p.z*1.36-p.y)+.15*cos(p.x*3.4-p.z*1.82);
   outgoingLight*=mix(vec3(.26,.43,.51),vec3(1.15,1.08,.75),smoothstep(.28,1.24,lit*.92+height*.56));
   outgoingLight+=vec3(.002,.009,.017)*(1.-height);
   #include <opaque_fragment>`)
  s.vertexShader='attribute float bend; uniform float tScene;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float gust=sin(tScene*1.2+position.z*.85+position.x*.62);
   transformed.xz+=vec2(gust+.33*sin(tScene*2.1+position.y*1.5),cos(tScene*1.41+position.x*.8+position.z*.5))*bend;`)
 }
 return m
}
