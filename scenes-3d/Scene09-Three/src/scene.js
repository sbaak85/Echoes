import * as T from 'three'
import {OrbitControls} from 'orbit'
const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false})
document.body.append(renderer.domElement)
renderer.domElement.setAttribute('aria-label','水簾遺跡 3D 地形。拖曳旋轉，滾輪縮放，雙擊回到原視角。')
const scene=new T.Scene(), V=T.Vector3, C=T.Color
const time={value:0},pi=Math.PI,tau=2*pi,{sin,cos,abs,sqrt,floor,min,max,pow}=Math
let seed=97239
function r(a=0,b=1){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return a+(b-a)*seed/4294967296}
const pick=a=>a[floor(r()*a.length)]
const clamp=x=>Math.min(1,Math.max(0,x))
const group=name=>{let g=new T.Group();g.name=name;scene.add(g);return g}
const ruins=group('Terraces'),jungle=group('Canopy'),river=group('Cascades'),relic=group('Sanctuary'),air=group('Spray'),background=group('Gorge')
const [slabs,botany,approachSoil,approachRelief]=await Promise.all(sources.map(async src=>{let im=new Image();im.src=src;await im.decode();return im}))
function tex(im,x,y,w,h){
 const cv=document.createElement('canvas');cv.width=w;cv.height=h
 cv.getContext('2d').drawImage(im,x,y,w,h,0,0,w,h)
 const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.MirroredRepeatWrapping;t.anisotropy=4;return t
}
const stoneMaps=[0,1,2,3].map(i=>tex(slabs,(i%2)*627+7,floor(i/2)*627+7,613,613))
const leafMaps=[0,1,2,3].map(i=>tex(botany,[0,315,630,942][i],43,[309,309,305,312][i],1168))
const mesh=(g,m,parent=ruins,name='')=>{let o=new T.Mesh(g,m);o.name=name;parent.add(o);return o}
const std=(color,p={})=>new T.MeshStandardMaterial({color,roughness:.85,...p})
scene.background=new C(0x052247)
scene.fog=new T.FogExp2(0x0a3e7d,.0041)
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
scene.add(new T.HemisphereLight(0xb6dcff,0x336d9e,1.26))
const sun=new T.DirectionalLight(0xffecbf,3.37)
sun.position.set(-.49,15,6.8);sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-11,right:11,top:18,bottom:-11,near:.5,far:38})
sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.011;sun.shadow.bias=-.0002;sun.shadow.radius=3
scene.add(sun)
const rim=new T.DirectionalLight(0x50adff,1.35);rim.position.set(-6,4,-6);scene.add(rim)
function lamp(x,y,z,c,i,d){let l=new T.PointLight(c,i,d,1.8);l.position.set(x,y,z);scene.add(l)}
lamp(-.18,.86,1.95,0x54ccff,7,5.2);lamp(-1.22,5.05,2.2,0x6aeaff,4,3.8)
lamp(.3,-.48,4.85,0x329eff,4.4,5)
const commonShader=(m,wind=false)=>{
 m.customProgramCacheKey=()=>wind?'breeze':'patina'
 m.onBeforeCompile=s=>{
  s.uniforms.tScene=time
  s.vertexShader='varying vec3 posW;uniform float tScene;'+(wind?'attribute float bend;':'')+'\n'+s.vertexShader
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+(wind?'transformed.xz+=vec2(sin(tScene*1.23+position.z*1.51+position.x*.6)+.35*sin(tScene*2.1+position.y*1.7),cos(tScene*1.38+position.x+position.z*.65))*bend;':'')+'posW=(modelMatrix * vec4(transformed,1.0)).xyz;')
  s.fragmentShader='varying vec3 posW;'+'\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   float haze=1.-smoothstep(-5.0,.06,posW.y);
   float dst=length(posW.xz);
   // Keep the Scene 6 landing in the foreground and the gorge behind it in fog.
   vec2 off=max(vec2(0.),abs(posW.xz-vec2(-1.98,-13.))-vec2(4.4,4.3));
   float peripheral=smoothstep(7.8,15.2,mix(dst,min(dst,8.),1.-smoothstep(.2,1.7,length(off))));
   float lightness=sin(2.7*posW.x+posW.z)*sin(3.12*posW.z-.75*posW.x);
   float veil=sin(posW.x*2.+posW.z*3.1+sin(posW.z*1.15))*sin(posW.z*4.8-posW.x*3.6);
   float dapple=sin(dot(posW.xz,vec2(8.5,6.3))+veil*4.)*sin(posW.x*4.-posW.z*10.51);
   outgoingLight*=1.+.27*lightness+.135*veil+.06*dapple;
   outgoingLight*=mix(vec3(.98,1.025,1.04),vec3(1.24,1.15,1.055),smoothstep(.18,.56,lightness));
   outgoingLight=mix(outgoingLight,outgoingLight*vec3(.40,.79,1.24)+vec3(.0015,.009,.022),1.-smoothstep(.02,.19,max(outgoingLight.g,outgoingLight.r)));
   vec3 mistColor=mix(vec3(.0008,.012,.056),vec3(.002,.074,.259),.39+.24*sin(posW.z*.72+posW.y)*sin(posW.x*1.7+posW.z*.5)+.17*lightness);
   outgoingLight=mix(outgoingLight,mistColor,clamp(haze*.92+peripheral*.73,0.,1.));
   #include <opaque_fragment>`)
 }
 return m
}
// Material batches stay in world coordinates. Each triangle keeps its own painted edge lighting.
class Batch{
 constructor(m,parent,name){Object.assign(this,{m,parent,name,p:[],u:[],c:[],ind:[],w:[]})}
 v(p,uv,c,w=0){let i=this.p.length/3;this.p.push(...p);this.u.push(...uv);this.c.push(c.r,c.g,c.b);this.w.push(w);return i}
 tri(a,b,c){this.ind.push(a,b,c)}
 quad(a,b,c,d){this.ind.push(a,b,d,b,c,d)}
 flush(shadow=true,wind=false){
  if(!this.p.length)return
  let g=new T.BufferGeometry()
  for(let [n,a,k] of [['position',this.p,3],['uv',this.u,2],['color',this.c,3]])g.setAttribute(n,new T.Float32BufferAttribute(a,k))
  if(wind)g.setAttribute('bend',new T.Float32BufferAttribute(this.w,1))
  g.setIndex(this.ind);g.computeVertexNormals()
  let o=mesh(g,this.m,this.parent,this.name);o.castShadow=shadow;o.receiveShadow=true
  this.p=this.u=this.c=this.ind=this.w=null
  return o
 }
}
