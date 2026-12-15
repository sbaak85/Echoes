import * as T from 'three'
import {OrbitControls} from 'orbit'
// Design coordinates follow the blueprint: x east, y south, z up (1 unit = 1 m).
// Three.js space: X = x, Y = z, Z = y.  W() converts.
const V=T.Vector3,C=T.Color,pi=Math.PI,tau=pi*2,{cos,sin,pow,sqrt,min,max,floor,abs,hypot,atan2}=Math
let seed=20261216
const r=(a=0,b=1)=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0,a+(b-a)*seed/4294967296)
const pick=a=>a[floor(r()*a.length)]
const W=(x,y,z)=>new V(x,z,y)
const R=20,TH=3,H=43,L1=12,L2=24,L3=36,FLOOR=-6.5
const time={value:0},onFrame=[]
const scene=new T.Scene()
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
const view=renderer.domElement
view.setAttribute('aria-label','沉水聖殿 3D 地城，拖曳旋轉，右鍵平移，滾輪縮放，雙擊重設視角。')
document.body.prepend(view)
function group(name,parent=scene){const g=new T.Group();g.name=name;parent.add(g);return g}
const G={stone:group('01 • Stonework'),water:group('02 • Water'),light:group('03 • Light'),flora:group('04 • Flora'),people:group('05 • Scale figures')}

// ---------------------------------------------------------------- textures
const images={}
await Promise.all(Object.entries(sources).map(async([k,src])=>{const im=new Image();im.src=src;await im.decode();images[k]=im}))
function canvasOf(im,size=1024){const cv=document.createElement('canvas');cv.width=cv.height=size;const c=cv.getContext('2d');c.drawImage(im,0,0,size,size);return cv}
// Procedural stand-in used only when a generated texture is missing.
function fallback(kind){
 const cv=document.createElement('canvas');cv.width=cv.height=512;const c=cv.getContext('2d')
 const base={wall:'#a8a291',floor:'#b2ab98',rock:'#4c5552',frieze:'#b9b19c',moss:'#3f6b34'}[kind]||'#999'
 c.fillStyle=base;c.fillRect(0,0,512,512)
 for(let i=0;i<2600;i++){c.fillStyle=`rgba(${r()<.5?0:255},${r()<.5?0:255},${r()<.5?0:255},${r(.02,.07)})`;const s=r(2,26);c.fillRect(r(0,512),r(0,512),s,s)}
 if(kind==='wall'||kind==='floor'){c.strokeStyle='rgba(30,30,25,.55)';c.lineWidth=3;for(let y=0;y<512;y+=128){c.beginPath();c.moveTo(0,y);c.lineTo(512,y);c.stroke();for(let x=(y/128%2)*96;x<512;x+=192){c.beginPath();c.moveTo(x,y);c.lineTo(x,y+128);c.stroke()}}}
 return cv
}
function heightToNormal(cv,strength=2.2){
 const w=cv.width,h=cv.height,src=cv.getContext('2d').getImageData(0,0,w,h).data
 const out=document.createElement('canvas');out.width=w;out.height=h
 const ctx=out.getContext('2d'),img=ctx.createImageData(w,h),L=new Float32Array(w*h)
 for(let i=0;i<w*h;i++)L[i]=(src[i*4]*.3+src[i*4+1]*.59+src[i*4+2]*.11)/255
 const at=(x,y)=>L[((y+h)%h)*w+((x+w)%w)]
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const dx=(at(x+1,y-1)+2*at(x+1,y)+at(x+1,y+1))-(at(x-1,y-1)+2*at(x-1,y)+at(x-1,y+1))
  const dy=(at(x-1,y+1)+2*at(x,y+1)+at(x+1,y+1))-(at(x-1,y-1)+2*at(x,y-1)+at(x+1,y-1))
  let nx=-dx*strength,ny=-dy*strength,nz=1,l=hypot(nx,ny,nz)
  const k=(y*w+x)*4;img.data[k]=(nx/l*.5+.5)*255;img.data[k+1]=(ny/l*.5+.5)*255;img.data[k+2]=(nz/l*.5+.5)*255;img.data[k+3]=255
 }
 ctx.putImageData(img,0,0);return out
}
function texPair(kind,strength,crop){
 const im=images['sanctum-'+kind]
 let cv=im?canvasOf(im):fallback(kind)
 if(im&&crop){const c2=document.createElement('canvas');c2.width=1024;c2.height=crop[1];c2.getContext('2d').drawImage(cv,0,crop[0],1024,crop[1],0,0,1024,crop[1]);cv=c2}
 const half=document.createElement('canvas');half.width=cv.width/2;half.height=cv.height/2;half.getContext('2d').drawImage(cv,0,0,half.width,half.height)
 const map=new T.CanvasTexture(cv),nrm=new T.CanvasTexture(heightToNormal(half,strength*.6))
 map.colorSpace=T.SRGBColorSpace
 for(const t of [map,nrm]){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8}
 return {map,normalMap:nrm}
}
const TX={wall:texPair('wall',2.4),floor:texPair('floor',2),rock:texPair('rock',3),frieze:texPair('frieze',3,[60,360]),moss:texPair('moss',1.5)}

// ---------------------------------------------------------------- stone shading
// Shared injection: wet darkening near the waterline, algae band, underwater
// tint by depth, animated caustics on submerged surfaces and the lower walls.
const causticGLSL=`
float sh21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float snoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sh21(i),sh21(i+vec2(1,0)),f.x),mix(sh21(i+vec2(0,1)),sh21(i+vec2(1,1)),f.x),f.y);}
float caustic(vec2 p,float t){
 vec2 q=p*.62;float c=0.;
 for(int i=0;i<3;i++){q+=vec2(sin(q.y*1.9+t*.55+float(i)),cos(q.x*1.7-t*.47+float(i)*1.3))*.42;c+=abs(sin(q.x*2.3)*sin(q.y*2.1));}
 return pow(clamp(1.15-c*.62,0.,1.),3.);
}`
function wetStone(m,{waterline=true}={}){
 m.onBeforeCompile=s=>{
  s.uniforms.tScene=time
  s.vertexShader='varying vec3 posW;varying vec3 nW;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nposW=(modelMatrix*vec4(transformed,1.)).xyz;nW=normalize(mat3(modelMatrix)*objectNormal);')
  s.fragmentShader='varying vec3 posW;varying vec3 nW;uniform float tScene;\n'+causticGLSL+'\n'+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
   {
    float y=posW.y;
    float wet=1.-smoothstep(.0,1.6,y);
    diffuseColor.rgb*=mix(1.,.62,wet);
    // moss and water staining: vertical drip streaks on walls, patches on tops
    vec2 sp=vec2((posW.x+posW.z)*1.1,posW.y*.11);
    float drip=snoise(sp)*.65+snoise(sp*vec2(3.1,1.7))*.35;
    float band=snoise(vec2((posW.x-posW.z)*.18,posW.y*.05));
    float vmask=(1.-abs(nW.y))*smoothstep(.45,.8,drip*(.55+.7*band));
    float tmask=step(.6,nW.y)*smoothstep(.5,.78,snoise(posW.xz*.45)*.7+snoise(posW.xz*1.7)*.3);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.42,.52,.36),vmask*.75);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.27,.12),tmask*.65);
    diffuseColor.rgb*=.82+.25*snoise(vec2(posW.x+posW.z,posW.y)*.07);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.55,.78,.62),${waterline?'smoothstep(-.6,0.,y)*(1.-smoothstep(.05,.55,y))*.85':'0.'});
    float deep=clamp(-y/6.5,0.,1.);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.32,.62,.66),step(y,0.)*(.45+.4*deep));
   }`)
   .replace('#include <opaque_fragment>',`
   {
    float y=posW.y;
    float inside=step(posW.x,19.9)*step(posW.z,19.9)*step(-6.6,y);
    float under=step(y,0.)*(1.-clamp(-y/9.,0.,.7))*inside;
    float above=(1.-smoothstep(.2,3.4,y))*step(0.,y)*.45;
    vec2 cp=abs(nW.y)>.5?posW.xz:vec2(posW.x+posW.z,posW.y*1.4);float k=caustic(cp,tScene);
    outgoingLight+=vec3(.32,.72,.78)*k*(under+above)*.55;
    outgoingLight=mix(outgoingLight,vec3(.004,.045,.055),step(y,0.)*clamp(-y/7.,0.,1.)*.55);
   }
   #include <opaque_fragment>`)
 }
 m.customProgramCacheKey=()=>'wet'+waterline
 return m
}
// Mottled, softened stone for the colossi: the floor texture blurred and desaturated.
function smoothStone(){
 const src=images['sanctum-floor'],c=document.createElement('canvas');c.width=c.height=512
 const x=c.getContext('2d');x.filter='blur(14px) saturate(.3) contrast(1.35) brightness(1.15)'
 if(src)x.drawImage(src,-16,-16,544,544);else{x.fillStyle='#bbb';x.fillRect(0,0,512,512)}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;return t
}
const MAT={
 wall:wetStone(new T.MeshStandardMaterial({...TX.wall,vertexColors:true,roughness:.92,normalScale:new T.Vector2(.9,.9)})),
 floor:wetStone(new T.MeshStandardMaterial({...TX.floor,vertexColors:true,roughness:.86,normalScale:new T.Vector2(.7,.7)})),
 rock:wetStone(new T.MeshStandardMaterial({...TX.rock,vertexColors:true,roughness:.95,normalScale:new T.Vector2(1.1,1.1)})),
 frieze:wetStone(new T.MeshStandardMaterial({...TX.frieze,vertexColors:true,roughness:.9,normalScale:new T.Vector2(1.2,1.2)})),
 moss:wetStone(new T.MeshStandardMaterial({...TX.moss,vertexColors:true,roughness:1})),
 statue:wetStone(new T.MeshStandardMaterial({color:0xd8cfba,map:smoothStone(),normalMap:TX.rock.normalMap,normalScale:new T.Vector2(.55,.55),vertexColors:true,roughness:.78})),
 dark:new T.MeshStandardMaterial({color:0x05090b,roughness:1}),
}

// ---------------------------------------------------------------- camera
const camera=new T.OrthographicCamera(-30,30,30,-30,.1,400)
const controls=new OrbitControls(camera,view)
const HOME_ANGLE=36
controls.target.set(-1,18,-1)
camera.position.copy(controls.target).add(new V(70,70*sqrt(2)*Math.tan(HOME_ANGLE*pi/180),70))
controls.enableDamping=true;controls.dampingFactor=.12;controls.minZoom=.6;controls.maxZoom=9
controls.minPolarAngle=.2;controls.maxPolarAngle=1.5;controls.zoomToCursor=true;controls.maxTargetRadius=40
controls.update();controls.saveState()
function home(){controls.enableDamping=false;controls.update();controls.reset();controls.enableDamping=true}
function fit(){
 const w=innerWidth,h=innerHeight,aspect=w/h,f=max(37,47/aspect)
 renderer.setPixelRatio(min(2,max(1,devicePixelRatio),sqrt(4400000/(w*h))))
 renderer.setSize(w,h)
 Object.assign(camera,{left:-f*aspect,right:f*aspect,top:f,bottom:-f});camera.updateProjectionMatrix()
}
addEventListener('resize',fit);fit()
view.addEventListener('dblclick',home)
