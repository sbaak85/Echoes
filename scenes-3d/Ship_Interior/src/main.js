// ---- Pictures ---------------------------------------------------------------------------
async function picture(src,{mips=false,nearest=false}={}){
 const im=new Image();im.src=src;await im.decode()
 const t=new T.Texture(im);t.colorSpace=T.NoColorSpace;t.generateMipmaps=mips
 t.minFilter=nearest?T.NearestFilter:mips?T.LinearMipmapLinearFilter:T.LinearFilter;t.magFilter=nearest?T.NearestFilter:T.LinearFilter;t.needsUpdate=true;return t
}
const ROOM={}
const [ship,shipDepth,tone]=await Promise.all([picture(PICTURES.ship,{mips:true}),picture(PICTURES.shipDepth,{nearest:true}),picture(PICTURES.tone),
 ...Object.keys(VIEW.rooms).map(async n=>{const [open,depth]=await Promise.all([picture(PICTURES.rooms[n][0],{mips:true}),picture(PICTURES.rooms[n][1],{nearest:true})]);ROOM[n]={...VIEW.rooms[n],open,calm:open,depth,rect:new T.Vector4(...VIEW.rooms[n].rect)}})])
for(const t of [ship,shipDepth,...Object.values(ROOM).flatMap(r=>[r.open,r.depth])])renderer.initTexture(t)

// The red alarm of chapter 2: the same pictures under its light. Unpacked while the calm part is played, and
// put in the place of the calm ones behind a black screen; only one set is on the graphics card.
let alarm=null,alarmed=false
const alarmPictures=()=>alarm??=Promise.all([picture(PICTURES.alertShip,{mips:true}),...Object.keys(ROOM).map(async n=>{ROOM[n].red=await picture(PICTURES.rooms[n][2],{mips:true})})]).then(([t])=>{alarm.ship=t})
function setAlarm(on){
 if(on===alarmed)return
 if(on&&!alarm?.ship){alarmPictures();return}
 alarmed=on
 for(const r of Object.values(ROOM)){const old=r.open;r.open=on?r.red:r.calm;if(old!==r.open){old.dispose();renderer.initTexture(r.open)}}
 const old=look.uniforms.tShip.value;look.uniforms.tShip.value=on?alarm.ship:ship;old.dispose();renderer.initTexture(look.uniforms.tShip.value)
 if(before){look.uniforms.tOpenA.value=ROOM[before].open;look.uniforms.tOpenB.value=ROOM[now].open}
}

// Lamps, measured light and the film look: src/light.js, shared with Holt_Field.
const {story:tale,roomAt,lightAt,litBy,lit,slots,key,rim,probe,calm}=shipLight(scene,VIEW)

// ---- Camera: Blender's own angle; it only moves sideways ----------------------------------
const el=40*PI/180,view=vec(cos(el)*Math.SQRT1_2,sin(el),cos(el)*Math.SQRT1_2),right=vec(Math.SQRT1_2,0,-Math.SQRT1_2),up=view.clone().cross(right),middle=vec(...VIEW.target)
const camera=new T.OrthographicCamera(-9,9,9,-9,.1,120),controls=new OrbitControls(camera,canvas)
controls.target.copy(middle);camera.position.copy(middle).addScaledVector(view,60)
Object.assign(controls,{enableRotate:false,enableDamping:true,dampingFactor:.14,zoomToCursor:false,minZoom:1.05,maxZoom:2.4})
const laying=!!window.chrome?.webview||new URLSearchParams(location.search).has('mapeditor')
if(laying)controls.minZoom=.42   // the whole ship in view while laying things out
function fit(){
 const w=innerWidth,h=innerHeight,a=w/h,half=max(5.4,4.4/a)
 renderer.setPixelRatio(min(2,devicePixelRatio,sqrt(5e6/(w*h))));renderer.setSize(w,h)
 Object.assign(camera,{left:-half*a,right:half*a,top:half,bottom:-half});camera.updateProjectionMatrix()
 const s=renderer.getDrawingBufferSize(new T.Vector2());actorTarget.setSize(s.x,s.y);look.uniforms.uPixel.value.set(1/s.x,1/s.y)
}
// The pictures only fit this one direction, whatever another scene or a cutscene asks for.
// Dragging the picture away stops at the ship's ends.
const rel=new T.Vector3(),steady=new T.Vector3()
function keepOnShip(){
 rel.copy(camera.position).sub(middle);const r=rel.dot(right),u=rel.dot(up),dr=max(-10.5,min(10.5,r))-r,du=max(-7.5,min(7.5,u))-u
 if(dr||du){rel.copy(right).multiplyScalar(dr).addScaledVector(up,du);camera.position.add(rel);controls.target.add(rel)}
 camera.position.copy(controls.target).addScaledVector(view,60);camera.lookAt(controls.target)
}

// ---- Chapter 2 (src/chapter02.tsx) and everything that moves around the ship ------------------
// Inside the game (embed) the game plays the chapter and this page is its map: src/hosted.ts, src/hosted.js.
const asked=new URLSearchParams(location.search),embedded=asked.has('embed')&&parent!==window
let walker=null
const host={arrived(){}}
const chapter=embedded?window.Chapter02.hosted({feet:()=>walker.feet,arrived:ids=>host.arrived(ids)}):window.Chapter02.create({
 canvas,feet:()=>walker?.feet||{x:-6.2,y:.02,z:1.9},
 // Beside him, where he can walk to.
 freeSpot(p){for(const r of [.75,.55,1,.35])for(let i=0;i<12;i++){const a=PI*.25+i*PI/6,x=p.x+r*sin(a),z=p.z+r*cos(a),n=walker.nodeAt(x,z,p.y);if(n>=0&&walker.visible(p,{x,y:p.y,z}))return {x,y:walker.groundAt(x,z,p.y),z}}return {...p}},
 start(at){const s=at?[at.x,at.z,at.y,PI*.75]:window.layout3d.spawn();walker.halt();walker.place(...s);window.layout3d.npcs.reset();walker.recenter()},
 listen(id,on){const it=window.layout3d.npcs.placed(id);if(it)window.layout3d.npcs.listen(it,on)},
 notice:t=>window.layout3d.notice(t),
 // The red pictures have to be there before the curtain rises.
 async prepare(red){await alarmPictures();if(red)setAlarm(true)}
},{mount:!laying&&!asked.has('objective')&&!asked.has('world')})
const FX=chapter.effects,canvasPicture=c=>{const t=new T.CanvasTexture(c);t.colorSpace=T.NoColorSpace;t.premultiplyAlpha=true;t.generateMipmaps=false;t.minFilter=t.magFilter=T.LinearFilter;return t}
const fxPictures={tSky:canvasPicture(FX.sky),tFront:canvasPicture(FX.front),tGlow:canvasPicture(FX.add),tSoot:canvasPicture(FX.over)}
// Things lying on the floor, drawn by the game (hosted.js) and covered by whoever stands before them.
const under=document.createElement('canvas').getContext('2d');under.canvas.width=under.canvas.height=2
const underPicture=canvasPicture(under.canvas)
// How near the burning things are, all over the view: a coarse map, blended from the sources around each spot.
// Kept on the corners of the grid the picture is drawn on: a pixel may look at sixteen pictures, no more.
const FX_W=48,FX_H=27,fxGrid=new T.PlaneGeometry(2,2,FX_W-1,FX_H-1),fxNear=new Float32Array(FX_W*FX_H),fxDepth=new T.BufferAttribute(fxNear,1);fxDepth.setUsage(T.DynamicDrawUsage);fxGrid.setAttribute('fire',fxDepth)
function mapFire(c,h){
 for(let j=0,k=0;j<FX_H;j++)for(let i=0;i<FX_W;i++,k++){
  const u=c.x+(i/(FX_W-1)*2-1)*h.x,v=c.y+(1-j/(FX_H-1)*2)*h.y;let sum=0,s=0
  // flames, smoke and sparks rise: what is below a spot counts as nearer than what is above it
  for(const q of FX.sources){const dv=v-q.v,d=((u-q.u)**2+(dv*(dv>0?.55:1.6))**2)/(q.reach*q.reach);const w=1/(d*d+.02);sum+=w;s+=w*(q.s+(q.reach>2?1.2:0))}
  fxNear[k]=s/sum
 }
 fxDepth.needsUpdate=true
}

// ---- Putting it together ------------------------------------------------------------------
const actorTarget=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:4,depthTexture:new T.DepthTexture(4,4,T.UnsignedIntType)})
const look=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{
 tSky:{value:fxPictures.tSky},tFront:{value:fxPictures.tFront},tGlow:{value:fxPictures.tGlow},tSoot:{value:fxPictures.tSoot},tUnder:{value:underPicture},uUnder:{value:0},uFire:{value:0},uLanding:{value:0},uPulse:{value:1},uLights:{value:Array.from({length:10},()=>new T.Vector4())},
 tShip:{value:ship},tShipD:{value:shipDepth},tOpenA:{value:null},tOpenAD:{value:null},tOpenB:{value:null},tOpenBD:{value:null},uRectA:{value:null},uRectB:{value:null},uMix:{value:1},
 tTone:{value:tone},tActor:{value:actorTarget.texture},tActorD:{value:actorTarget.depthTexture},
 uPixel:{value:new T.Vector2()},uTexel:{value:new T.Vector2(1/shipDepth.image.width,1/shipDepth.image.height)},uCentre:{value:new T.Vector2()},uHalf:{value:new T.Vector2()},uSize:{value:new T.Vector2(VIEW.width,VIEW.height)},
 uDepth:{value:new T.Vector3(...VIEW.depth)},uClip:{value:new T.Vector3()},uMiddle:{value:middle},uRight:{value:right},uUp:{value:up},uView:{value:view},
 uFeet:{value:vec(0,0,0)},uHole:{value:new T.Vector4()},uOpen:{value:1},tShadow0:{value:null},tShadow1:{value:null},uShadow:{value:[new T.Matrix4(),new T.Matrix4()]},uLamp:{value:[vec(0,0,0),vec(0,0,0)]},uAim:{value:[vec(0,-1,0),vec(0,-1,0)]},uCone:{value:[vec(1,1,0),vec(1,1,0)]},uActor:{value:0},uStand:{value:Array.from({length:8},()=>new T.Vector4())}},
 vertexShader:'attribute float fire;varying vec2 vUv;varying float vFire;void main(){vUv=uv;vFire=fire;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`#include <common>
#include <packing>
varying vec2 vUv;varying float vFire;
uniform sampler2D tSky,tFront,tGlow,tSoot,tUnder,tShip,tShipD,tOpenA,tOpenAD,tOpenB,tOpenBD,tTone,tActor,tActorD,tShadow0,tShadow1;uniform float uFire,uPulse,uLanding,uUnder;uniform vec4 uLights[10];
uniform vec2 uTexel,uPixel,uCentre,uHalf,uSize;uniform vec4 uRectA,uRectB,uHole;uniform vec3 uDepth,uClip,uMiddle,uRight,uUp,uView,uFeet,uLamp[2],uAim[2],uCone[2];uniform mat4 uShadow[2];uniform float uOpen,uActor,uMix;uniform vec4 uStand[8];
// How much of a pixel is ship; the rest is open space. Kept with the depth, so it is smoothed here by hand.
float solid(sampler2D t,vec2 c,vec2 size){vec2 q=c*size-.5,f=fract(q);q=(floor(q)+.5)/size;vec2 e=1./size;
 return mix(mix(texture2D(t,q).b,texture2D(t,q+vec2(e.x,0.)).b,f.x),mix(texture2D(t,q+vec2(0.,e.y)).b,texture2D(t,q+e).b,f.x),f.y);}
// Firelight on what the pictures show.
vec3 warm(vec3 p){float s=0.;for(int i=0;i<10;i++){if(uLights[i].w<=0.)break;vec3 d=uLights[i].xyz-p;s+=uLights[i].w/(.5+dot(d,d))*exp(-dot(d,d)*.16);}return vec3(1.)+vec3(1.1,.45,.12)*min(s,4.)*.38;}
float near(sampler2D t,vec2 c){vec3 p=texture2D(t,c).rgb;return uDepth.x+(uDepth.y-uDepth.x)*(p.r*65280.+p.g*255.)/65535./uDepth.z;}
float within(vec2 c){vec2 e=step(vec2(0.),c)*step(c,vec2(1.));return e.x*e.y;}
${FILM_GLSL}
float hidden(sampler2D map,mat4 m,vec3 lamp,vec3 aim,vec3 cone,vec3 p){
 if(cone.z<=0.)return 0.;
 vec4 q=m*vec4(p,1.);vec3 c=q.xyz/q.w;if(q.w<=0.||c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.)return 0.;
 float lit=smoothstep(cone.x,cone.y,dot(normalize(p-lamp),aim))*cone.z;if(lit<=0.)return 0.;
 float turn=rand(gl_FragCoord.xy)*6.2832,sum=0.,wide=.004+.016*clamp((lamp.y-p.y-1.5)/1.8,0.,1.);
 for(int i=0;i<16;i++){float a=turn+float(i)*2.39996,r=wide*sqrt((float(i)+.5)/16.);sum+=step(unpackRGBAToDepth(texture2D(map,c.xy+vec2(cos(a),sin(a))*r)),c.z-.004);}
 return sum/16.*lit;
}
// how much of the light his body takes away from a spot
float shade(vec3 p){
 float others=1.;   // everybody else only darkens the floor he stands on
 for(int i=0;i<8;i++){vec3 d=p-uStand[i].xyz;float q=dot(d.xz,d.xz);if(uStand[i].w>0.&&q<2.)others*=1.-uStand[i].w*(.52*exp(-q/.07)+.36*exp(-q/.30))*exp(-max(0.,abs(d.y)-.02)/.16);}
 others=pow(others,.7);
 vec3 d=p-uFeet;if(uActor<.5||dot(d.xz,d.xz)>9.)return others;
 float s=max(hidden(tShadow0,uShadow[0],uLamp[0],uAim[0],uCone[0],p),hidden(tShadow1,uShadow[1],uLamp[1],uAim[1],uCone[1],p));
 float q=dot(d.xz,d.xz),contact=(.52*exp(-q/.07)+.36*exp(-q/.30))*exp(-max(0.,abs(d.y)-.02)/.16);
 return others*pow((1.-.85*s)*(1.-contact),.7);
}
void main(){
 vec2 at=uCentre+(vUv*2.-1.)*uHalf,uv=at/uSize+.5,a=(uv-uRectA.xy)/(uRectA.zw-uRectA.xy),b=(uv-uRectB.xy)/(uRectB.zw-uRectB.xy);
 vec3 space=texture2D(tSky,vUv).rgb,full=space,base=uMiddle+uRight*at.x+uUp*at.y,col=space;
 vec2 off=at-uHole.xy;
 if(within(uv)>.5){
  full=mix(space,texture2D(tShip,uv).rgb*uPulse,solid(tShipD,uv,1./uTexel));
  vec3 openA=mix(space,texture2D(tOpenA,a).rgb*uPulse,solid(tOpenAD,a,(uRectA.zw-uRectA.xy)/uTexel)),openB=mix(space,texture2D(tOpenB,b).rgb*uPulse,solid(tOpenBD,b,(uRectB.zw-uRectB.xy)/uTexel));
  float inA=within(a),inB=within(b),s0=near(tShipD,uv),sA=inA>.5?near(tOpenAD,a):s0,sB=inB>.5?near(tOpenBD,b):s0;
  vec2 px=max(uHalf*2.*uPixel/uSize,uTexel)*1.5;   // at an edge the nearest neighbour counts: its colour is mixed into this pixel
  float front=max(s0,max(max(near(tShipD,uv+px),near(tShipD,uv-px)),max(near(tShipD,uv+px*vec2(1.,-1.)),near(tShipD,uv+px*vec2(-1.,1.)))));
  float body=dot(uFeet-uMiddle,uView)+max(0.,off.y+.63)*.839;   // how near he is at this height; only what stands in front of him opens
  float h=uOpen*(1.-smoothstep(.45,1.,length(off/uHole.zw)))*smoothstep(-.25,.25,front-body);
  col=full*shade(base+uView*s0);
  if(h>0.)col=mix(col,mix(mix(full,openA,inA)*shade(base+uView*sA),mix(full,openB,inB)*shade(base+uView*sB),uMix),h);
  // The stars painted into the bridge's windows give way to the sky of the landing.
  if(uLanding>0.){vec3 w=base+uView*s0;vec2 side=vec2(w.x+13.925,abs(w.z)-1.75);   // one pane ahead, one on each side
   float pane=max(step(abs(w.x+14.4),.2)*step(abs(w.z),.75),step(abs(dot(side,vec2(.911,-.412))),.2)*step(abs(dot(side,vec2(.412,.911))),1.12));
   col=mix(col,space*.8+.04,uLanding*pane*step(1.,w.y)*step(w.y,2.3)*smoothstep(.02,.1,col.b-col.r));}
  float front0=mix(s0,mix(sA,sB,uMix),h);
  if(uFire>.5)col=min(col*warm(base+uView*front0),vec3(1.2));
  if(uUnder>.5){   // each pixel as far away as the deck beneath it
   vec4 lies=texture2D(tUnder,vUv);float s=-.33/.6428-at.y*1.1918+.45;
   lies*=mix(step(s0,s),mix(step(sA,s),step(sB,s),uMix),h);col=col*(1.-lies.a)+lies.rgb;
  }
  vec4 actor=texture2D(tActor,vUv);
  if(actor.a>.003){
   float z=1.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)z=min(z,texture2D(tActorD,vUv+vec2(i,j)*uPixel).r);
   float s=uClip.z-(uClip.x+z*(uClip.y-uClip.x))+.03;
   if(uFire>.5)front0=max(front0,mix(front0,s,step(.5,actor.a)*step(front0,s)));
   float seen=mix(step(s0,s),mix(step(sA,s),step(sB,s),uMix),h);
   // a single pixel far brighter than all around it is a glint on a seam, not something to see
   vec3 most=vec3(0.);for(int i=0;i<4;i++){vec4 q=texture2D(tActor,vUv+vec2(i==0?1.:i==1?-1.:0.,i==2?1.:i==3?-1.:0.)*uPixel);if(q.a>.5)most=max(most,q.rgb/q.a);}
   vec3 own=actor.rgb/actor.a;if(max(most.r,max(most.g,most.b))>0.)own=min(own,most*1.1+.01);
   col=mix(col,film(own),actor.a*seen);
  }
  if(uFire>.5){
   // Smoke covers, light is added; both stay behind the walls that stand in front of them.
   float free=mix(.1,1.,smoothstep(-1.3,-.1,vFire+.45-front0));vec4 soot=texture2D(tSoot,vUv);
   col=col*(1.-soot.a*free)+soot.rgb*free;vec3 glow=texture2D(tGlow,vUv).rgb;glow.b+=pow(min(glow.r,glow.g),3.)*.55;col=1.-(1.-min(col,1.))*(1.-min(glow*free,1.));
  }
 }
 vec4 streak=texture2D(tFront,vUv);col=col*(1.-streak.a)+streak.rgb;
 gl_FragColor=vec4(col+(rand(gl_FragCoord.xy)-.5)/255.,1.);
}`})
const screen=new T.Scene();screen.add(new T.Mesh(fxGrid,look));screen.children[0].frustumCulled=false
const flat=new T.Camera()
addEventListener('resize',fit);fit()

// ---- MapEditor's zones and walkable area: drawn over the finished picture, faint where the ship hides them ----
const PAINT=5,hiddenBy={tShipD:look.uniforms.tShipD,uCentre:look.uniforms.uCentre,uHalf:look.uniforms.uHalf,uSize:look.uniforms.uSize,uPixel:look.uniforms.uPixel,uDepth:look.uniforms.uDepth,uClip:look.uniforms.uClip}
function paint(o){
 if(o.userData.painted)return
 o.userData.painted=true;o.layers.set(PAINT)
 o.material.onBeforeCompile=s=>{
  Object.assign(s.uniforms,hiddenBy)
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying float vAway;').replace('#include <project_vertex>','#include <project_vertex>\nvAway=-mvPosition.z;')
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying float vAway;uniform sampler2D tShipD;uniform vec2 uCentre,uHalf,uSize,uPixel;uniform vec3 uDepth,uClip;`).replace('#include <opaque_fragment>',`#include <opaque_fragment>
 {vec3 p=texture2D(tShipD,(uCentre+(gl_FragCoord.xy*uPixel*2.-1.)*uHalf)/uSize+.5).rgb;float front=uDepth.x+(uDepth.y-uDepth.x)*(p.r*65280.+p.g*255.)/65535./uDepth.z;if(uClip.z-vAway<front-.12)gl_FragColor.a*=.45;}`)
 }
 o.material.needsUpdate=true
}

// ---- The furniture is part of the pictures. These unseen blocks let MapEditor point at it (src/props.json:
// name, x from/to, z from/to, height, floor). They are never drawn and nobody walks on them. ----
window.objectEditor={objects:PROPS.map(([label,x0,x1,z0,z1,h,floor=.02],i)=>{
 const o=new T.Group(),block=new T.Mesh(new T.BoxGeometry(x1-x0,h,z1-z0,1,8,1).translate(0,h/2,0),new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}));block.name='ship-prop block';o.add(block)
 o.name='ship-prop-'+String(i+1).padStart(2,'0');o.userData.id=o.name;o.userData.label=label;o.position.set((x0+x1)/2,floor,(z0+z1)/2);scene.add(o);return o
})}

// ---- Where one can walk: floor heights measured in Blender (blender/walk.py). The camera never sees them ----
let floorAt=null   // the floor itself, under furniture too, without the slopes below
{
 const im=new Image();im.src=PICTURES.walk;await im.decode();const {nx,nz,cell,x:x0,z:z0}=WALK,c=document.createElement('canvas');c.width=nx;c.height=nz
 const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);const px=g.getImageData(0,0,nx,nz).data,pos=new Float32Array(nx*nz*12),idx=new Uint32Array(nx*nz*6)
 for(let j=0,k=0;j<nz;j++)for(let i=0;i<nx;i++,k++){
  // furniture and walls get a slope too steep to stand on
  const y=px[k*4]/100-1,x=x0+i*cell,z=z0+j*cell,s=px[k*4+1]>127?0:.15;pos.set([x,y,z,x+cell,y+s,z,x+cell,y+s,z+cell,x,y,z+cell],k*12);idx.set([0,2,1,0,3,2].map(v=>v+k*4),k*6)
 }
 floorAt=(x,z)=>px[(max(0,min(nz-1,Math.floor((z-z0)/cell)))*nx+max(0,min(nx-1,Math.floor((x-x0)/cell))))*4]/100-1
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setIndex(new T.BufferAttribute(idx,1))
 const m=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}));m.name='Decks';m.layers.set(6);scene.add(m)
}

// ---- Who is steering, as in the other scenes ------------------------------------------------
let owner='mouse';const claim=m=>{owner=m;document.body.dataset.mode=m}
for(const n of ['pointermove','pointerdown'])addEventListener(n,e=>{if(n==='pointerdown'||e.movementX||e.movementY)claim(e.pointerType==='touch'?'touch':'mouse')},true)
const sun=new T.DirectionalLight()   // the shared code moves a scene's sun along with him; this one lights nothing
walker=installSceneWalk({floorAt,director:laying?null:chapter,label:'伊薩卡號艦內',spawn:[-6.2,1.9,.02,PI*.75],half:4.3,extent:20,alsoSkip:/^ship-prop/,hooks:{owner:()=>owner,claim,step(){},press(){},editing:()=>false}})
canvas.setAttribute('aria-label','伊薩卡號艦內')
const body=scene.getObjectByName('Walking capsule')
function meetHolt(){
 if(!window.holt||body.userData.dressed)return
 body.userData.dressed=true;window.holt.root.traverse(calm);for(const c of body.children)if(c!==window.holt.root)c.visible=false;document.body.dataset.ready='1'
}
// Laying out: the walls open around the pointer instead of around Holt, so the rooms can be worked in.
const spy={x:-1,y:-1,at:null,on:true}
if(laying){
 addEventListener('pointermove',e=>{if(e.target===canvas){spy.x=e.clientX;spy.y=e.clientY}},true)
 const b=document.createElement('button');b.type='button';b.textContent='掀開牆面';b.title='滑鼠經過的地方，擋在前面的牆會透開';b.setAttribute('aria-pressed','true')
 b.addEventListener('click',()=>{spy.on=!spy.on;b.setAttribute('aria-pressed',String(spy.on))})
 document.querySelector('#meBar [data-act=walk]').after(b)
}
function spyAt(dt){
 if(spy.x<0)return null
 const p=walker.surface(spy.x,spy.y);if(!p)return spy.at
 if(roomAt(p.x,p.z)==='bridge')return spy.at=null   // its floor is in full view; behind its hull there is nothing but the dark
 if(!spy.at||spy.at.distanceToSquared(p)>9)spy.at=vec(p.x,p.y,p.z);else spy.at.lerp(p,min(1,dt*14));return spy.at
}
const clock=new T.Clock(),head=new T.Vector3(),sign=document.getElementById('room');let now=null,before=null,blend=1
function frame(){
 const dt=min(.1,clock.getDelta())
 if(!window.ship.paused){controls.update();walker.update(dt);draw(dt)}   // paused: a recorder steps the page itself
 requestAnimationFrame(frame)
}
const others=()=>scene.children.filter(o=>/^(NPC|Item) /.test(o.name)&&o.visible)
const onView=p=>{head.copy(p);head.y+=.8;head.project(camera);return abs(head.x)<1.25&&abs(head.y)<1.4}
function draw(dt=1/60){
 meetHolt();if(!walker.host)keepOnShip()
 const u0=look.uniforms;rel.copy(camera.position).sub(middle);const time=performance.now()
 // The picture shakes in map pixels, as in 2D; the camera is put back after drawing.
 const cu=rel.dot(right),cv=rel.dot(up),hu=camera.right/camera.zoom,hv=camera.top/camera.zoom,shake=chapter.frame(time,dt,{u:cu,v:cv,halfU:hu,halfV:hv,width:innerWidth,height:innerHeight})
 const shaken=shake.x||shake.y;if(shaken){steady.copy(camera.position);camera.position.addScaledVector(right,shake.x*.0131).addScaledVector(up,-shake.y*.0131)}
 for(const [k,t] of Object.entries(fxPictures)){
  if(!FX.burning&&(k==='tGlow'||k==='tSoot'))continue
  const c=t.image,s=c.width+'x'+c.height;if(t.userData.size!==s){t.dispose();t.userData.size=s}
  t.needsUpdate=true
 }
 u0.uUnder.value=under.canvas.dataset.used?1:0
 if(u0.uUnder.value){const s=under.canvas.width+'x'+under.canvas.height;if(underPicture.userData.size!==s){underPicture.dispose();underPicture.userData.size=s}underPicture.needsUpdate=true}
 u0.uFire.value=FX.burning?1:0;u0.uLanding.value=FX.landing
 if(FX.burning)mapFire({x:cu,y:cv},{x:hu,y:hv})
 const p0=walker.feet,near=FX.burning?[...FX.lights].sort((a,b)=>(a.power>3?-99:0)-(b.power>3?-99:0)||(a.x-p0.x)**2+(a.z-p0.z)**2-(b.x-p0.x)**2-(b.z-p0.z)**2):[]
 u0.uLights.value.forEach((v,i)=>{const l=near[i];if(l)v.set(l.x,l.y,l.z,l.power);else v.w=0})
 if(chapter.active&&!alarm&&!laying)alarmPictures()
 setAlarm(chapter.alert);tale.alarm=alarmed?1:0;tale.fires=near;tale.pulse=alarmed?.72+.28*Math.pow(.5+.5*sin(time/1000*2*PI/1.6),1.6):1;u0.uPulse.value=tale.pulse
 camera.updateMatrixWorld()
 const live=walker.live(),spot=live?walker.feet:laying&&spy.on?spyAt(dt):null
 const u=look.uniforms,p=spot||walker.feet,room=spot?roomAt(p.x,p.z):now||roomAt(p.x,p.z)
 if(room!==now){
  // going back through the door halfway: turn the change around instead of starting again
  if(room===before){[before,now]=[now,room];blend=1-blend}else{before=blend<.5?before:now;now=room;blend=before?0:1}
  before??=now;const A=ROOM[before],B=ROOM[now];u.tOpenA.value=A.open;u.tOpenAD.value=A.depth;u.uRectA.value=A.rect;u.tOpenB.value=B.open;u.tOpenBD.value=B.depth;u.uRectB.value=B.rect;sign.textContent=B.name
 }
 u.uOpen.value=max(0,min(1,u.uOpen.value+(spot?dt:-dt)*5))
 blend=min(1,blend+dt*4);u.uMix.value=blend*blend*(3-2*blend)
 // everybody in turn, each in the light of the place he stands in; Holt last, for his shadows on the floor
 for(const o of scene.children)if(/^(Zone |Walkable overlay)/.test(o.name))paint(o)
 const all=others(),seen=all.filter(o=>onView(o.position)),holt=body.visible
 renderer.setRenderTarget(actorTarget);renderer.setClearColor(0,0);renderer.clear()
 for(const o of all)o.visible=false
 body.visible=false
 for(const o of seen){o.traverse(calm);lightAt(o.position,dt,o.name);o.visible=true;renderer.render(scene,camera);o.visible=false}
 body.visible=holt;lightAt(walker.feet,dt);renderer.render(scene,camera)
 for(const o of all)o.visible=true
 for(const id of lit.keys())if(id!=='player'&&!scene.children.some(o=>o.name===id))lit.delete(id)
 u.uStand.value.forEach((v,i)=>{const o=seen[i];if(o)v.set(o.position.x,o.position.y,o.position.z,opacityOf(o));else v.w=0})
 u.uActor.value=holt&&body.userData.dressed?1:0
 rel.copy(camera.position).sub(middle);u.uCentre.value.set(rel.dot(right),rel.dot(up));u.uHalf.value.set(camera.right/camera.zoom,camera.top/camera.zoom)
 u.uClip.value.set(camera.near,camera.far,rel.dot(view));u.uFeet.value.copy(p)
 head.copy(p).sub(middle);head.y+=.82;if(live)u.uHole.value.set(head.dot(right),head.dot(up),1.2,1.65);else u.uHole.value.set(head.dot(right),head.dot(up)-.3,2.6,2.4)
 slots.forEach(({light:l},i)=>{const {lamp,on}=litBy('player').spots[i];u['tShadow'+i].value=l.shadow.map?.texture||null;u.uShadow.value[i].copy(l.shadow.matrix);u.uLamp.value[i].copy(l.position);u.uAim.value[i].copy(l.target.position).sub(l.position).normalize();u.uCone.value[i].set(cos(l.angle),cos(l.angle*(1-l.penumbra*.8)),lamp?on:0)})
 renderer.setRenderTarget(null);renderer.render(screen,flat)
 if(laying){camera.layers.set(PAINT);renderer.shadowMap.autoUpdate=false;renderer.render(scene,camera);renderer.shadowMap.autoUpdate=true;camera.layers.set(0)}
 if(shaken){camera.position.copy(steady);camera.updateMatrixWorld()}
}
function opacityOf(o){let a=1;o.traverse(m=>{if(m.isMesh&&!m.userData.depthOnly&&m.material.opacity!==undefined)a=min(a,m.material.opacity)});return a}
window.ship={chapter,setAlarm,scene,camera,controls,renderer,walker,look,draw,slots,key,rim,probe,lit,spy,roomAt,ROOM,get room(){return now}}
frame()
