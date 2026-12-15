import * as T from 'three'
import {OrbitControls} from 'orbit'
// Design coordinates: x east, y south, z up (1 unit = 1 m). Three.js: X=x, Y=z, Z=y.
const V=T.Vector3,C=T.Color,pi=Math.PI,tau=pi*2,{cos,sin,pow,sqrt,min,max,floor,abs,hypot,atan2,exp}=Math
let seed=20261216
const r=(a=0,b=1)=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0,a+(b-a)*seed/4294967296)
const W=(x,y,z)=>new V(x,z,y)
const lerp=(a,b,t)=>a+(b-a)*t,clamp=(v,a=0,b=1)=>min(b,max(a,v))
const sstep=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
const R=20,BASE=-5
const time={value:0},onFrame=[]
const scene=new T.Scene()
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
const view=renderer.domElement
view.setAttribute('aria-label','迴聲峽谷 3D 場景，拖曳旋轉，右鍵平移，滾輪縮放，雙擊重設視角。')
document.body.prepend(view)
function group(name,parent=scene){const g=new T.Group();g.name=name;parent.add(g);return g}
// Everything is authored in canyon coordinates (the canyon runs along +y) and
// hung in FRAME, turned 45° so the canyon runs diagonally through the diorama,
// along the isometric line of sight.
const THETA=pi/3,FRAME=group('Canyon frame');FRAME.rotation.y=THETA
const toCanyon=(xw,yw)=>[xw*cos(THETA)-yw*sin(THETA),xw*sin(THETA)+yw*cos(THETA)]
const inBox=(x,y,m=.3)=>{const xw=x*cos(THETA)+y*sin(THETA),yw=-x*sin(THETA)+y*cos(THETA);return abs(xw)<R-m&&abs(yw)<R-m}
const WW=(x,y,z)=>W(x,y,z).applyAxisAngle(new V(0,1,0),THETA)
function randPoint(m=.3){for(;;){const x=r(-28,28),y=r(-28,28);if(inBox(x,y,m))return [x,y]}}
const G={terrain:group('01 • Terrain',FRAME),rocks:group('02 • Rocks',FRAME),props:group('03 • Props',FRAME),water:group('04 • Water',FRAME),flora:group('05 • Flora',FRAME),light:group('06 • Light',FRAME),people:group('07 • Scale figures',FRAME)}

// ---------------------------------------------------------------- textures
const images={}
await Promise.all(Object.entries(sources).map(async([k,src])=>{const im=new Image();im.src=src;await im.decode();images[k]=im}))
// Procedural stand-ins, used only when a generated texture is missing.
function fallback(kind){
 const cv=document.createElement('canvas');cv.width=cv.height=512;const c=cv.getContext('2d')
 if(kind==='canyon-strata'){
  for(let y=0;y<512;){const h=r(6,40),t=r();c.fillStyle=`hsl(${18+t*14},${40+t*25}%,${38+r(0,26)}%)`;c.fillRect(0,y,512,h+1);y+=h}
 }else{
  c.fillStyle={'canyon-ground':'#9b6e4f','basalt-cliff':'#3d4448','glow-lichen':'#101615'}[kind]||'#888';c.fillRect(0,0,512,512)
 }
 for(let i=0;i<3000;i++){c.fillStyle=`rgba(${r()<.5?0:255},${r()<.5?0:255},${r()<.5?0:255},${r(.02,.07)})`;const s=r(1,14);c.fillRect(r(0,512),r(0,512),s*(kind==='canyon-strata'?3:1),s)}
 if(kind==='glow-lichen')for(let i=0;i<260;i++){c.fillStyle=`rgba(80,255,${r(190,240)},${r(.2,.7)})`;c.beginPath();c.arc(r(0,512),r(0,512),r(2,9),0,tau);c.fill()}
 return cv
}
function heightToNormal(cv,strength){
 const w=cv.width,h=cv.height,src=cv.getContext('2d').getImageData(0,0,w,h).data
 const out=document.createElement('canvas');out.width=w;out.height=h
 const ctx=out.getContext('2d'),img=ctx.createImageData(w,h),L=new Float32Array(w*h)
 for(let i=0;i<w*h;i++)L[i]=(src[i*4]*.3+src[i*4+1]*.59+src[i*4+2]*.11)/255
 const at=(x,y)=>L[((y+h)%h)*w+((x+w)%w)]
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const dx=(at(x+1,y-1)+2*at(x+1,y)+at(x+1,y+1))-(at(x-1,y-1)+2*at(x-1,y)+at(x-1,y+1))
  const dy=(at(x-1,y+1)+2*at(x,y+1)+at(x+1,y+1))-(at(x-1,y-1)+2*at(x,y-1)+at(x+1,y-1))
  const nx=-dx*strength,ny=-dy*strength,l=hypot(nx,ny,1)
  const k=(y*w+x)*4;img.data[k]=(nx/l*.5+.5)*255;img.data[k+1]=(ny/l*.5+.5)*255;img.data[k+2]=(1/l*.5+.5)*255;img.data[k+3]=255
 }
 ctx.putImageData(img,0,0);return out
}
function tex(name,strength=2){
 const im=images[name]
 let cv
 if(im){cv=document.createElement('canvas');cv.width=cv.height=1024;cv.getContext('2d').drawImage(im,0,0,1024,1024)}else cv=fallback(name)
 const half=document.createElement('canvas');half.width=cv.width/2;half.height=cv.height/2;half.getContext('2d').drawImage(cv,0,0,half.width,half.height)
 const map=new T.CanvasTexture(cv),normalMap=new T.CanvasTexture(heightToNormal(half,strength))
 map.colorSpace=T.SRGBColorSpace
 for(const t of [map,normalMap]){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8}
 return {map,normalMap,real:!!im}
}
const TX={strata:tex('canyon-strata',2.2),ground:tex('canyon-ground',1.6),basalt:tex('basalt-cliff',2.4),lichen:tex('glow-lichen',1)}

// ---------------------------------------------------------------- camera
const camera=new T.OrthographicCamera(-30,30,30,-30,.1,400)
const controls=new OrbitControls(camera,view)
const HOME_ANGLE=36
controls.target.set(0,3,0)
camera.position.copy(controls.target).add(new V(70,70*sqrt(2)*Math.tan(HOME_ANGLE*pi/180),70))
controls.enableDamping=true;controls.dampingFactor=.12;controls.minZoom=.6;controls.maxZoom=9
controls.minPolarAngle=.2;controls.maxPolarAngle=1.5;controls.zoomToCursor=true;controls.maxTargetRadius=40
controls.update();controls.saveState()
function home(){controls.enableDamping=false;controls.update();controls.reset();controls.enableDamping=true}
function fit(){
 const w=innerWidth,h=innerHeight,aspect=w/h,f=max(31,40/aspect)
 renderer.setPixelRatio(min(2,max(1,devicePixelRatio),sqrt(4400000/(w*h))))
 renderer.setSize(w,h)
 Object.assign(camera,{left:-f*aspect,right:f*aspect,top:f,bottom:-f});camera.updateProjectionMatrix()
}
addEventListener('resize',fit);fit()
view.addEventListener('dblclick',home)
