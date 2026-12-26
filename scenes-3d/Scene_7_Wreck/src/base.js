import * as T from 'three'
import {OrbitControls} from 'orbit'
const V=T.Vector3,C=T.Color,pi=Math.PI,tau=pi*2, {cos,sin,pow,sqrt,min,max,floor,abs,exp,hypot}=Math
let seed=271818
const r=(a=0,b=1)=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0,a+(b-a)*seed/4294967296)
const pick=a=>a[floor(r()*a.length)],clamp=x=>min(1,max(0,x)),vec=(x,y,z)=>new V(x,y,z)
const time={value:0},scene=new T.Scene(),renderer=new T.WebGLRenderer({powerPreference:'high-performance',antialias:true})
const view=renderer.domElement
view.setAttribute('aria-label','墜箱柱林 3D 地形，拖曳旋轉，滾輪縮放，雙擊重設視角。')
document.body.prepend(view)
function group(name,parent=scene,x=0,y=0,z=0){const g=new T.Group();g.name=name;parent.add(g);g.position.set(x,y,z);return g}
const ruins=group('Pillars'),air=group('Atmosphere')
function mesh(g,m,parent=ruins,name=''){let o=new T.Mesh(g,m);o.name=name;parent.add(o);o.castShadow=o.receiveShadow=true;return o}
const std=(color,p={})=>new T.MeshStandardMaterial({color,roughness:.85,...p})
const flat=(color,p={})=>new T.MeshBasicMaterial({color,...p})
const [ash,botany,tideImage,riftImage,basaltImage,heathImage,enamelImage]=await Promise.all(sources.map(async src=>{let im=new Image();im.src=src;await im.decode();return im}))
function tex(im,x=0,y=0,w=im.width,h=im.height,raw=false){
 const cv=document.createElement('canvas');cv.width=w;cv.height=h
 cv.getContext('2d').drawImage(im,x,y,w,h,0,0,w,h)
 const t=new T.CanvasTexture(cv)
 if(!raw)t.colorSpace=T.SRGBColorSpace
 t.wrapS=t.wrapT=T.MirroredRepeatWrapping;t.anisotropy=6;return t
}
scene.background=new C(0x544862)
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
const skyLight=new T.HemisphereLight(0xd3dfff,0xa598cd,1.48)
scene.add(skyLight)
const sun=new T.DirectionalLight(0xffe9c9,6.65)
sun.position.set(16,27,-24);sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-32,right:32,top:30,bottom:-30,near:.5,far:80})
sun.shadow.mapSize.set(4096,4096);sun.shadow.normalBias=.026;sun.shadow.bias=-.000165
scene.add(sun)
const fill=new T.DirectionalLight(0xb4c4f6,1.01);fill.position.set(14,11,19);scene.add(fill)
const rim=new T.DirectionalLight(0xffcfac,1.85);rim.position.set(-14,5,5);scene.add(rim)
function lamp(parent,x,y,z,c,i,d){let l=new T.PointLight(c,i,d,1.85);l.position.set(x,y,z);parent.add(l);return l}

const onFrame=[]
const camera=new T.OrthographicCamera(-9,9,9,-9,.1,180)
const controls=new OrbitControls(camera,view)
controls.target.set(0,0,0)
camera.position.copy(controls.target).add(vec(30,30*sqrt(2)*Math.tan(40*pi/180),30))
Object.assign(controls,{enableDamping:true,dampingFactor:.14,minZoom:.54,maxZoom:6.5,
 minPolarAngle:.14,maxPolarAngle:1.4,zoomToCursor:true,maxTargetRadius:26})
controls.update();controls.saveState()
function home(){controls.enableDamping=false;controls.update();controls.reset();controls.enableDamping=true}
function fit(){
 const w=innerWidth,h=innerHeight,a=w/h,f=max(14.1,20.6/a)
 renderer.setPixelRatio(min(2,max(1.2,devicePixelRatio),sqrt(3650000/(w*h))))
 renderer.setSize(w,h)
 Object.assign(camera,{left:-f*a,right:f*a,top:f,bottom:-f})
 camera.updateProjectionMatrix()
}
addEventListener('resize',fit);fit()
