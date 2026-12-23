// Placeholder capsule walking shared by the 3D scene previews. This is not the game's
// collision or path finding: it only lets a stand-in body move through each scene.
// The walkable surface is baked from the scene itself. A top-down orthographic camera
// renders world height into float targets and peels up to LAYERS surfaces per texel, so
// bridges, overhanging roots and branches keep the ground beneath them walkable.
import {drawGamePointerCursor,drawGameTapEffect,drawGameHeldPointerIndicator,GAMEPAD_CURSOR_SPEED,
 POINTER_HOLD_INDICATOR_DELAY_SECONDS,POINTER_RETARGET_INTERVAL_SECONDS,TOUCH_EFFECT_DURATION_MS} from 'game-pointer'

function installCapsuleWalk(cfg){
 // cfg.layers: surfaces peeled per texel. Multi-storey scenes (floors, ceilings, roofs) need more than 6.
 const LAYERS=cfg.layers||6,BAKE_LAYER=7
 const radius=.19,maxStep=.34,clearance=1.15,slopeCos=Math.cos(52*Math.PI/180),footTol=.45
 const canvas=renderer.domElement,hooks=cfg.hooks
 // Water is tested first: a pond or spillway is never ground, even when transparent.
 const waterNames=cfg.water||/pool|pond|spring|moonwell|water|overflow|brook|stream|spill|cascade|rill|plunge/i
 const skipNames=cfg.skip||/cloud|grass|sedge|saxifrage|moss|trailer|tendril|pearl|raceme|nectar|lamp|silk|lumen|^light$|flame|ember|moon|petal|filament|endosperm|receptacle|calyx|fruit flesh|leaf|leaves|fern|ivy|flower|frond|reed|spray|mist|glow|halo/i
 const clamp01=v=>Math.max(0,Math.min(1,v)),api={}

 // ---- Bake -------------------------------------------------------------------------
 const vertexShader=`varying vec3 vW;
void main(){
 vec4 p=vec4(position,1.);
 #ifdef USE_INSTANCING
 p=instanceMatrix*p;
 #endif
 vec4 w=modelMatrix*p;vW=w.xyz;
 gl_Position=projectionMatrix*viewMatrix*w;
}`
 const fragmentShader=`uniform sampler2D uPrev;uniform float uPeel,uWater;uniform vec2 uSize;
varying vec3 vW;
void main(){
 if(uPeel>.5){
  vec4 a=texture2D(uPrev,gl_FragCoord.xy/uSize);
  if(a.a<.5||vW.y>=a.r-.02)discard;
 }
 vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));
 gl_FragColor=vec4(vW.y,uWater,abs(n.y),1.);
}`
 const bakeMaterial=w=>new T.ShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide,
  uniforms:{uPrev:{value:null},uPeel:{value:0},uWater:{value:w},uSize:{value:new T.Vector2()}}})
 const groundMat=bakeMaterial(0),waterMat=bakeMaterial(1)
 let grid=null
 function classify(o){
  if(!o.isMesh||o.userData.capsule)return null
  const m=Array.isArray(o.material)?o.material[0]:o.material
  if(!m||m.visible===false)return null
  const name=o.name||''
  if(waterNames.test(name))return 'water'
  if(m.transparent||m.alphaTest>0||m.depthWrite===false||m.side===T.BackSide)return null
  if(skipNames.test(name)||cfg.alsoSkip?.test(name))return null
  return 'ground'
 }
 function worldBox(o){
  const box=new T.Box3()
  if(o.isInstancedMesh){if(!o.boundingBox)o.computeBoundingBox();box.copy(o.boundingBox)}
  else{if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();box.copy(o.geometry.boundingBox)}
  return box.applyMatrix4(o.matrixWorld)
 }
 function bake(){
  scene.updateMatrixWorld(true)
  const picked=[],bounds=new T.Box3(),size=new T.Vector3()
  scene.traverseVisible(o=>{
   const kind=classify(o)
   if(!kind)return
   const box=worldBox(o)
   if(box.isEmpty()||box.getSize(size).length()>220)return
   picked.push([o,kind]);bounds.union(box)
  })
  if(!picked.length)return null
  const limit=cfg.extent||48
  const x1=Math.max(bounds.min.x,-limit)-.5,z1=Math.max(bounds.min.z,-limit)-.5
  const X2=Math.min(bounds.max.x,limit)+.5,Z2=Math.min(bounds.max.z,limit)+.5
  const cell=Math.max(.08,Math.max(X2-x1,Z2-z1)/720)
  const w=Math.ceil((X2-x1)/cell),h=Math.ceil((Z2-z1)/cell),x2=x1+w*cell,z2=z1+h*cell
  const top=bounds.max.y+5,bottom=bounds.min.y-5
  const cam=new T.OrthographicCamera(-w*cell/2,w*cell/2,h*cell/2,-h*cell/2,.1,top-bottom+1)
  cam.up.set(0,0,-1);cam.position.set((x1+x2)/2,top,(z1+z2)/2);cam.lookAt((x1+x2)/2,bottom,(z1+z2)/2)
  cam.layers.set(BAKE_LAYER);cam.updateMatrixWorld()
  const opts={type:T.FloatType,format:T.RGBAFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:true}
  const targets=[new T.WebGLRenderTarget(w,h,opts),new T.WebGLRenderTarget(w,h,opts)]
  const saved=picked.map(([o,kind])=>{
   const m=o.material
   o.material=kind==='water'?waterMat:groundMat;o.layers.enable(BAKE_LAYER)
   return m
  })
  const background=scene.background,clear=new T.Color(),alpha=renderer.getClearAlpha()
  const shadow=[renderer.shadowMap.autoUpdate,renderer.shadowMap.needsUpdate],target=renderer.getRenderTarget()
  renderer.getClearColor(clear)
  scene.background=null;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false
  renderer.setClearColor(0x000000,0)
  const n=w*h,H=new Float32Array(n*LAYERS).fill(NaN),wet=new Uint8Array(n*LAYERS),flat=new Float32Array(n*LAYERS)
  const pixels=new Float32Array(n*4),coverage=[]
  try{
   for(let k=0;k<LAYERS;k++){
    for(const m of [groundMat,waterMat]){
     m.uniforms.uPeel.value=k?1:0
     m.uniforms.uPrev.value=targets[(k+1)%2].texture
     m.uniforms.uSize.value.set(w,h)
    }
    renderer.setRenderTarget(targets[k%2]);renderer.clear();renderer.render(scene,cam)
    renderer.readRenderTargetPixels(targets[k%2],0,0,w,h,pixels)
    let any=0
    for(let i=0;i<n;i++){
     if(pixels[i*4+3]<.5)continue
     any++
     H[i*LAYERS+k]=pixels[i*4];wet[i*LAYERS+k]=pixels[i*4+1]>.5?1:0;flat[i*LAYERS+k]=pixels[i*4+2]
    }
    coverage.push(any)
    if(!any)break
   }
  }finally{
   picked.forEach(([o],i)=>{o.material=saved[i];o.layers.disable(BAKE_LAYER)})
   scene.background=background;renderer.setClearColor(clear,alpha)
   renderer.shadowMap.autoUpdate=shadow[0];renderer.shadowMap.needsUpdate=shadow[1]
   renderer.setRenderTarget(target)
   for(const t of targets)t.dispose()
  }
  // A surface is standable when it is level enough, dry, nothing wet lies above it and
  // the next surface overhead leaves room for the capsule.
  const stand=new Uint8Array(n*LAYERS)
  for(let i=0;i<n;i++){
   let above=Infinity,wetAbove=false
   for(let k=0;k<LAYERS;k++){
    const y=H[i*LAYERS+k]
    if(Number.isNaN(y))break
    stand[i*LAYERS+k]=!wetAbove&&!wet[i*LAYERS+k]&&flat[i*LAYERS+k]>=slopeCos&&above-y>=clearance?1:0
    if(wet[i*LAYERS+k])wetAbove=true
    above=y
   }
  }
  // Bridge slats, cobbles and rope decks leave hairline gaps. Bridge a gap of up to two
  // texels when standable surfaces at a matching height lie on both sides of it.
  const span=Math.max(1,Math.round(.16/cell)),fills=[]
  const standAt=(a,b,y)=>{
   if(a<0||b<0||a>=w||b>=h)return NaN
   for(let q=0;q<LAYERS;q++){const s=(b*w+a)*LAYERS+q;if(Number.isNaN(H[s]))break;if(stand[s]&&(y===undefined||Math.abs(H[s]-y)<=.2))return H[s]}
   return NaN
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   for(const [u,v] of [[1,0],[0,1],[1,1],[1,-1]]){
    let side=NaN,other=NaN
    for(let d=1;d<=span&&Number.isNaN(side);d++)side=standAt(i-u*d,j-v*d)
    if(Number.isNaN(side))continue
    for(let d=1;d<=span&&Number.isNaN(other);d++)other=standAt(i+u*d,j+v*d,side)
    if(Number.isNaN(other))continue
    const y=(side+other)/2
    if(!Number.isNaN(standAt(i,j,y)))break
    let blocked=false,slot=LAYERS-1
    for(let q=0;q<LAYERS;q++){
     const s=(j*w+i)*LAYERS+q
     if(Number.isNaN(H[s])){slot=q;break}
     if(H[s]>y+.12&&H[s]<y+clearance||wet[s]&&H[s]>y-.3)blocked=true
    }
    if(!blocked)fills.push((j*w+i)*LAYERS+slot,y)
    break
   }
  }
  for(let f=0;f<fills.length;f+=2){H[fills[f]]=fills[f+1];stand[fills[f]]=1;wet[fills[f]]=0;flat[fills[f]]=1}
  // The whole footprint must rest on surfaces near the centre height: walls, ledges,
  // trunks and water edges keep the capsule out.
  const ring=Array.from({length:12},(_,a)=>[Math.round(radius*Math.cos(a*Math.PI/6)/cell),Math.round(radius*Math.sin(a*Math.PI/6)/cell)])
  const ok=new Uint8Array(n*LAYERS)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)for(let k=0;k<LAYERS;k++){
   const node=(j*w+i)*LAYERS+k
   if(!stand[node])continue
   const y=H[node]
   let fine=true
   for(const [di,dj] of ring){
    const a=i+di,b=j-dj
    if(a<0||b<0||a>=w||b>=h){fine=false;break}
    let near=false
    for(let q=0;q<LAYERS;q++){
     const s=(b*w+a)*LAYERS+q
     if(Number.isNaN(H[s]))break
     if(stand[s]&&Math.abs(H[s]-y)<=footTol){near=true;break}
    }
    if(!near){fine=false;break}
   }
   ok[node]=fine?1:0
  }
  let count=0
  for(let i=0;i<ok.length;i++)count+=ok[i]
  api.lastBake={meshes:picked.length,w,h,cell,coverage,count}
  return count?{x1,z1,x2,z2,w,h,cell,H,ok,stand,wet,flat,count,cost:new Float64Array(n*LAYERS),from:new Int32Array(n*LAYERS),seen:new Uint32Array(n*LAYERS),stamp:0}:null
 }

 // ---- Queries on the baked grid --------------------------------------------------------
 function cellAt(x,z){
  const i=Math.floor((x-grid.x1)/grid.cell),j=Math.floor((grid.z2-z)/grid.cell)
  return i<0||j<0||i>=grid.w||j>=grid.h?-1:j*grid.w+i
 }
 function layerNear(c,y,limit=maxStep){
  let best=-1,gap=limit
  for(let k=0;k<LAYERS;k++){
   const node=c*LAYERS+k,v=grid.H[node]
   if(Number.isNaN(v))break
   if(grid.ok[node]&&Math.abs(v-y)<=gap){gap=Math.abs(v-y);best=node}
  }
  return best
 }
 function nodeAt(x,z,y){
  const c=cellAt(x,z)
  return c<0?-1:layerNear(c,y)
 }
 function centre(node){
  const c=Math.floor(node/LAYERS),i=c%grid.w,j=Math.floor(c/grid.w)
  return {x:grid.x1+(i+.5)*grid.cell,z:grid.z2-(j+.5)*grid.cell,y:grid.H[node]}
 }
 function nearest(x,z,y,reach){
  const r=Math.ceil(reach/grid.cell),c0=cellAt(Math.max(grid.x1,Math.min(grid.x2-1e-3,x)),Math.max(grid.z1+1e-3,Math.min(grid.z2,z)))
  if(c0<0)return -1
  const i0=c0%grid.w,j0=Math.floor(c0/grid.w)
  let best=-1,score=Infinity
  for(let j=Math.max(0,j0-r);j<=Math.min(grid.h-1,j0+r);j++)for(let i=Math.max(0,i0-r);i<=Math.min(grid.w-1,i0+r);i++){
   const d=Math.hypot(i-i0,j-j0)*grid.cell
   if(d>reach)continue
   for(let k=0;k<LAYERS;k++){
    const node=(j*grid.w+i)*LAYERS+k,v=grid.H[node]
    if(Number.isNaN(v))break
    if(!grid.ok[node])continue
    const s=d+(y===undefined?-v*.01:Math.abs(v-y)*2)
    if(s<score){score=s;best=node}
   }
  }
  return best
 }
 // Straight walk test with the same stepping rule as movement.
 function visible(a,b){
  const len=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.ceil(len/(grid.cell*.5)))
  let y=a.y
  for(let s=1;s<=n;s++){
   const node=nodeAt(a.x+(b.x-a.x)*s/n,a.z+(b.z-a.z)*s/n,y)
   if(node<0)return false
   y=grid.H[node]
  }
  return true
 }
 function route(from,goal){
  const start=nodeAt(from.x,from.z,from.y)
  if(start<0||goal<0)return []
  const end=centre(goal)
  if(visible(from,end))return [end]
  const {w,h,H,ok,cost,from:prev,seen}=grid
  const stamp=++grid.stamp
  const heap=[],push=(f,node)=>{
   heap.push([f,node]);let i=heap.length-1
   while(i){const p=(i-1)>>1;if(heap[p][0]<=heap[i][0])break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p}
  }
  const pop=()=>{
   const top=heap[0],last=heap.pop()
   if(heap.length){
    heap[0]=last;let i=0
    for(;;){const l=i*2+1,r=l+1;let m=i
     if(l<heap.length&&heap[l][0]<heap[m][0])m=l
     if(r<heap.length&&heap[r][0]<heap[m][0])m=r
     if(m===i)break;[heap[m],heap[i]]=[heap[i],heap[m]];i=m}
   }
   return top
  }
  const gc=Math.floor(goal/LAYERS),gi=gc%w,gj=Math.floor(gc/w)
  const guess=(i,j)=>{const dx=Math.abs(i-gi),dy=Math.abs(j-gj);return Math.max(dx,dy)+.414*Math.min(dx,dy)}
  seen[start]=stamp;cost[start]=0;prev[start]=-1
  const sc=Math.floor(start/LAYERS);push(guess(sc%w,Math.floor(sc/w)),start)
  const step=(c,y)=>{
   for(let k=0;k<LAYERS;k++){const node=c*LAYERS+k,v=H[node];if(Number.isNaN(v))break;if(ok[node]&&Math.abs(v-y)<=maxStep)return node}
   return -1
  }
  let found=false,budget=600000
  while(heap.length&&budget--){
   const [f,node]=pop()
   if(node===goal){found=true;break}
   const c=Math.floor(node/LAYERS),i=c%w,j=Math.floor(c/w),y=H[node],g=cost[node]
   if(f>g+guess(i,j)+1e-3)continue
   for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){
    if(!di&&!dj)continue
    const a=i+di,b=j+dj
    if(a<0||b<0||a>=w||b>=h)continue
    const next=step(b*w+a,y)
    if(next<0)continue
    if(di&&dj&&(step(j*w+a,y)<0||step(b*w+i,y)<0))continue
    const d=g+(di&&dj?1.414:1)+Math.abs(H[next]-y)*2
    if(seen[next]===stamp&&cost[next]<=d+1e-3)continue
    seen[next]=stamp;cost[next]=d;prev[next]=node
    push(d+guess(a,b),next)
   }
  }
  api.lastRoute={found,pops:600000-budget,heap:heap.length}
  if(!found)return []
  const chain=[]
  for(let node=goal;node!==start&&node>=0;node=prev[node])chain.push(centre(node))
  chain.reverse()
  // Pull the string: keep only the turns a straight walk cannot skip.
  const path=[]
  let at={x:from.x,z:from.z,y:H[start]},i=0
  while(i<chain.length){
   let j=chain.length-1
   while(j>i&&!visible(at,chain[j]))j--
   path.push(chain[j]);at=chain[j];i=j+1
  }
  return path
 }
 const ray=new T.Raycaster(),ndc=new T.Vector2()
 function pick(clientX,clientY){
  const rect=canvas.getBoundingClientRect()
  ndc.set((clientX-rect.left)/rect.width*2-1,1-(clientY-rect.top)/rect.height*2)
  ray.setFromCamera(ndc,camera)
  const {origin,direction}=ray.ray
  if(direction.y>-.02)return null
  // March down the view ray; the first baked surface it pierces is what the pointer is on.
  let top=-Infinity,low=Infinity
  for(let i=0;i<grid.H.length;i+=LAYERS*7){const v=grid.H[i];if(!Number.isNaN(v)){top=Math.max(top,v);low=Math.min(low,v)}}
  const t0=(top+2-origin.y)/direction.y,t1=(low-2-origin.y)/direction.y,stride=grid.cell*.4
  for(let t=Math.max(0,t0);t<=t1;t+=stride){
   const x=origin.x+direction.x*t,y=origin.y+direction.y*t,z=origin.z+direction.z*t
   const c=cellAt(x,z)
   if(c<0)continue
   for(let k=0;k<LAYERS;k++){
    const node=c*LAYERS+k,v=grid.H[node]
    if(Number.isNaN(v))break
    if(y>v||y<v-.3)continue
    if(grid.ok[node])return {x,z,y:v,node}
    const near=nearest(x,z,v,.55)
    return near<0?null:{...centre(near),node:near}
   }
  }
  return null
 }

 // ---- Capsule ----------------------------------------------------------------------------
 const actor=new T.Group(),feet=actor.position
 actor.name='Walking capsule'
 const body=new T.Mesh(new T.CapsuleGeometry(.188,.62,10,24),new T.MeshStandardMaterial({color:0xe5f5ff,roughness:.38,metalness:.18,emissive:0x0d2432}))
 body.position.y=.51;actor.add(body)
 const band=new T.Mesh(new T.CylinderGeometry(.191,.191,.145,32),new T.MeshStandardMaterial({color:0x093445,metalness:.45}))
 band.position.y=.18;body.add(band)
 band.add(new T.Mesh(new T.CylinderGeometry(.193,.193,.03,32),new T.MeshBasicMaterial({color:0x52faff})))
 const foot=new T.Mesh(new T.RingGeometry(radius-.024,radius,40),new T.MeshBasicMaterial({color:0x71faff,side:T.DoubleSide}))
 foot.rotation.x=-Math.PI/2;foot.position.y=.035;actor.add(foot)
 const shade=new T.Mesh(new T.CircleGeometry(.26,40),new T.MeshBasicMaterial({color:0x001221,transparent:true,opacity:.47,depthWrite:false}))
 shade.rotation.x=-Math.PI/2;shade.position.y=.025;actor.add(shade)
 actor.traverse(o=>{o.userData.capsule=true;o.castShadow=o===body})
 actor.visible=false;scene.add(actor)

 const overlay=document.createElement('canvas'),ctx=overlay.getContext('2d')
 overlay.setAttribute('aria-hidden','true')
 overlay.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:30;width:100%;height:100%'
 const keys=new Set(),mouse={x:0,y:0},virtual={x:innerWidth/2,y:innerHeight/2}
 const originalButtons={...controls.mouseButtons},originalTouches={...controls.touches}
 const originalRadius=controls.maxTargetRadius,originalLabel=canvas.getAttribute('aria-label')
 let enabled=location.hash!=='#free',applied=false,held=null,path=[],tap=null,over=false,walk=0,padA=false,navHeld=false
 let ground=0,wasEditing=false,started=false
 // ---- Interactions ----------------------------------------------------------------------
 // Like the 2D game's interaction polygons: clicking (or tapping, or A with the virtual cursor)
 // inside an interactable's footprint walks to its nearest interaction point; A / E while
 // walking with the stick (or cfg.interactKey, like the 2D game's E) picks the nearest one in reach. On arrival the avatar turns
 // to the target and plays Use; it cannot move again until Use has finished.
 // def: {id, label, polygon:[{x,z}], height:[y0,y1], points:[{x,z,y?,yaw?}], lookAt:{x,z},
 //       reach (m, default .3), loops (Use loops, default 1), onUse(def), onDone(def)}.
 // polygon, points and lookAt may be functions, so they follow an object the editor moves.
 const interactables=[]
 // cfg.interactKey: keyboard key for the nearest interaction; null turns it off (default 'e').
 const interactKey=cfg.interactKey===undefined?'e':cfg.interactKey&&cfg.interactKey.toLowerCase()
 let pending=null,busy=false
 const val=v=>typeof v==='function'?v():v
 function inside(poly,x,z){
  let hit=false
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
   const a=poly[i],b=poly[j]
   if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)hit=!hit
  }
  return hit
 }
 // The first interactable footprint the view ray passes through, between its floor and top.
 function pickInteractable(clientX,clientY){
  const rect=canvas.getBoundingClientRect()
  ndc.set((clientX-rect.left)/rect.width*2-1,1-(clientY-rect.top)/rect.height*2)
  ray.setFromCamera(ndc,camera)
  const {origin,direction}=ray.ray
  if(direction.y>-.02)return null
  let best=null,bestT=Infinity
  for(const it of interactables){
   if(it.enabled===false)continue
   const poly=val(it.polygon),[y0,y1]=val(it.height)||[0,2]
   const ta=(y1-origin.y)/direction.y,tb=(y0-origin.y)/direction.y
   for(let k=0;k<=48;k++){
    const t=ta+(tb-ta)*k/48
    if(t>=bestT)break
    if(inside(poly,origin.x+direction.x*t,origin.z+direction.z*t)){best=it;bestT=t;break}
   }
  }
  return best
 }
 function nearestPoint(it){
  let best=null,d=Infinity
  for(const p of val(it.points)){const e=Math.hypot(p.x-feet.x,p.z-feet.z);if(e<d){d=e;best=p}}
  return best
 }
 // Walk to the interactable's nearest point; false if it cannot be reached.
 function approach(it,screen){
  const pt=nearestPoint(it)
  if(!pt)return false
  arriving=false;pending=null
  const reach=it.reach??.3
  let ok=Math.hypot(pt.x-feet.x,pt.z-feet.z)<=reach
  path=[]
  if(!ok){
   const node=nearest(pt.x,pt.z,pt.y??ground,.6)
   path=node<0?[]:route({x:feet.x,z:feet.z,y:ground},node)
   if(path.length)path[path.length-1]={x:pt.x,z:pt.z,y:grid.H[node]}
   ok=path.length>0
  }
  if(ok)pending={it,pt}
  const goal={x:pt.x,y:pt.y??ground,z:pt.z}
  if(screen)tap={x:screen.x,y:screen.y,goal,ok,age:0}
  return ok
 }
 function interactNearby(){
  let best=null,d=2
  for(const it of interactables){
   if(it.enabled===false)continue
   const p=nearestPoint(it),e=p?Math.hypot(p.x-feet.x,p.z-feet.z):Infinity
   if(e<d){d=e;best=it}
  }
  if(best)approach(best,null)
 }
 // Arrived (and settled into the idle): face the target and play Use.
 function arriveAt(){
  const {it,pt}=pending;pending=null
  if(Math.hypot(pt.x-feet.x,pt.z-feet.z)>(it.reach??.3)+.05)return
  const look=val(it.lookAt)
  const yaw=Number.isFinite(pt.yaw)?pt.yaw:look?Math.atan2(look.x-feet.x,look.z-feet.z):undefined
  if(!avatar){it.onUse?.(it);it.onDone?.(it);return}
  busy=true
  avatar.locomotion.startUse({yaw,loops:it.loops,onStart:()=>it.onUse?.(it),onDone:()=>{busy=false;it.onDone?.(it)}})
 }
 function addInteractable(def){interactables.push(def);return def}
 const editing=()=>!!hooks.editing?.()
 const live=()=>enabled&&!!grid&&!editing()
 function cancelDestination(){path=[];held=tap=null;pending=null}
 function clear(){keys.clear();cancelDestination();over=false;padA=navHeld=true}
 function settle(x,z,y){
  const node=nearest(x,z,y,4)
  if(node<0)return false
  const p=centre(node)
  feet.set(p.x,p.y,p.z);ground=p.y
  return true
 }
 function reset(){
  clear()
  const [x,z,y]=cfg.spawn
  settle(x,z,y)
 }
 // Keep the camera's direction; centre on the capsule at a walking scale.
 function recenter(){
  if(!live())return
  const shift=feet.clone().setY(feet.y+.5).sub(controls.target)
  controls.target.add(shift);camera.position.add(shift)
  camera.zoom=Math.max(controls.minZoom,Math.min(controls.maxZoom,camera.top/(cfg.half||5.4)))
  camera.updateProjectionMatrix();controls.update()
 }
 function apply(on){
  if(applied===on)return
  applied=on
  controls.mouseButtons=on?{LEFT:null,MIDDLE:T.MOUSE.PAN,RIGHT:T.MOUSE.ROTATE}:originalButtons
  controls.touches=on?{ONE:null,TWO:T.TOUCH.DOLLY_ROTATE}:originalTouches
  controls.maxTargetRadius=on?Infinity:originalRadius
  canvas.setAttribute('aria-label',on?cfg.label+'。點地或按住行走，WASD 或方向鍵移動，右鍵拖曳旋轉，中鍵平移，滾輪縮放。手把左搖桿移動，右搖桿控制游標，A 確認。':originalLabel||'')
  if(on)document.body.append(overlay)
  else{overlay.remove();canvas.style.cursor='';clear()}
 }
 function go(p,show=true){
  if(busy)return
  const it=pickInteractable(p.x,p.y)
  if(it){approach(it,show?p:null);return}
  pending=null
  const goal=pick(p.x,p.y)
  path=goal?route({x:feet.x,z:feet.z,y:ground},goal.node):[]
  arriving=false
  if(path.length&&goal)path[path.length-1]={x:goal.x,z:goal.z,y:goal.y}
  if(show)tap={x:p.x,y:p.y,goal,ok:path.length>0,age:0}
 }
 function start(p,id){if(busy)return;held={p,id,age:0,retarget:0,x:p.x,y:p.y};go(p)}
 function movePointer(e){mouse.x=e.clientX;mouse.y=e.clientY;over=true}
 canvas.addEventListener('pointerdown',e=>{
  if(!live()||e.button!==0||!e.isPrimary)return
  movePointer(e)
  try{canvas.setPointerCapture(e.pointerId)}catch{}
  start(mouse,e.pointerId)
 })
 canvas.addEventListener('pointermove',e=>{if(live())movePointer(e)})
 canvas.addEventListener('pointerleave',()=>{over=false})
 function release(e){if(held?.id===e.pointerId)held=null}
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,release)
 canvas.addEventListener('dblclick',()=>setTimeout(recenter,0))
 document.getElementById('resetView')?.addEventListener('click',()=>setTimeout(recenter,0))
 window.addEventListener('blur',clear)
 window.addEventListener('gamepaddisconnected',clear)
 window.addEventListener('keydown',e=>{
  if(!live()||e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return
  const k=e.key.toLowerCase()
  if(interactKey&&k===interactKey){if(!e.repeat&&!busy)interactNearby();return}
  if(!['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift'].includes(k))return
  e.preventDefault();keys.add(k)
  if(!e.repeat)hooks.claim('walk')
 })
 window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
 window.addEventListener('hashchange',()=>{
  const next=location.hash!=='#free'
  if(next===enabled)return
  enabled=next;actor.visible=enabled&&!!grid
  if(!enabled)apply(false)
 })
 function readInput(dt){
  const pad=document.hasFocus()&&navigator.getGamepads&&Array.from(navigator.getGamepads()).find(Boolean)
  const down=i=>!!(pad&&pad.buttons[i]?.pressed)
  const axis=i=>{
   const v=(pad&&pad.axes[i])||0
   return Math.sign(v)*clamp01((Math.abs(v)-.18)/.82)
  }
  const dx=axis(2),dy=axis(3),length=Math.hypot(dx,dy)
  const dir=Number(down(15)||down(13))-Number(down(14)||down(12))
  const pressed=(a,b)=>Number(keys.has(a)||keys.has(b))
  const x=axis(0)+pressed('d','arrowright')-pressed('a','arrowleft')
  const z=axis(1)+pressed('s','arrowdown')-pressed('w','arrowup')
  const manual=!busy&&Math.hypot(x,z)>.001,owner=hooks.owner()
  if(busy){
   held=null
  }else if(manual){
   if(owner!=='walk')hooks.claim('walk')
   path=[];held=null;pending=null
  }else if(dir&&!navHeld){
   hooks.step(dir)
  }else if(length>(owner==='virtual'?0:.45)){
   if(owner!=='virtual')hooks.claim('virtual')
   virtual.x=Math.max(16,Math.min(innerWidth-16,virtual.x+dx*GAMEPAD_CURSOR_SPEED*dt))
   virtual.y=Math.max(16,Math.min(innerHeight-16,virtual.y+dy*GAMEPAD_CURSOR_SPEED*dt))
  }
  navHeld=!!dir
  if(down(0)&&!padA){
   if(hooks.owner()==='virtual'){
    const hit=document.elementFromPoint(virtual.x,virtual.y)
    if(hit===canvas)start(virtual,'pad')
    else hit?.closest('button')?.click()
   }else if(hooks.owner()==='pad')hooks.press()
   else if(hooks.owner()==='walk'&&!busy)interactNearby()
  }
  padA=down(0)
  const now=hooks.owner()
  if(held&&(held.id==='pad'?(!padA||now!=='virtual'):!['touch','mouse'].includes(now)))held=null
  if(held){
   held.age+=dt;held.retarget+=dt
   if(held.retarget>=POINTER_RETARGET_INTERVAL_SECONDS){
    held.retarget=0
    const {p}=held
    if(Math.hypot(p.x-held.x,p.y-held.y)>4){
     if(document.elementFromPoint(p.x,p.y)===canvas)go(p,false)
     held.x=p.x;held.y=p.y
    }
   }
  }
  const fast=keys.has('shift')||down(6)||((pad&&pad.buttons[6]?.value)||0)>=.35
  const speed=2.05*(fast?1.4:1)
  // An avatar reads the stick depth (mag) for walk -> fast walk -> jog. Keys are digital: walk,
  // or jog with Shift.
  const kb=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].some(k=>keys.has(k))
  const mag=kb?(fast?1:.55):Math.min(1,Math.hypot(axis(0),axis(1)))
  if(!manual)return {speed,fast,mag:0}
  const right=new T.Vector3(1,0,0).applyQuaternion(camera.quaternion)
  const downSlope=z/Math.max(.24,Math.cos(controls.getPolarAngle()))
  const f=speed*Math.min(1,Math.hypot(x,z))/Math.hypot(x,downSlope)
  return {speed,fast,mag,vx:(x*right.x-downSlope*right.z)*f,vz:(x*right.z+downSlope*right.x)*f}
 }
 function tryMove(x,z){
  const node=nodeAt(x,z,ground)
  if(node<0)return false
  feet.x=x;feet.z=z;ground=grid.H[node]
  return true
 }
 function advance(dt,input){
  let {vx,vz,speed}=input
  const target=path[0]
  if(target){
   const dx=target.x-feet.x,dz=target.z-feet.z,dist=Math.hypot(dx,dz)
   if(dist<.001){path.shift();return}
   const factor=Math.min(speed/dist,1/dt)
   vx=dx*factor;vz=dz*factor
   if(dist<=speed*dt)path.shift()
  }
  if(vx===undefined)return
  const bx=feet.x,bz=feet.z
  if(!tryMove(bx+vx*dt,bz+vz*dt)&&!tryMove(bx+vx*dt,bz))tryMove(bx,bz+vz*dt)
  if(bx===feet.x&&bz===feet.z){path=[];return}
  walk+=Math.hypot(feet.x-bx,feet.z-bz)
 }
 // ---- Avatar (holt-avatar.js) -----------------------------------------------------------
 // The avatar's locomotion sets the ground speed and facing; the grid still decides where the
 // feet may go. Click-to-walk paths start braking when the remaining distance equals the stop.
 let avatar=null,arriving=false
 function setAvatar(a){
  avatar=a
  body.visible=foot.visible=false
  shade.scale.setScalar(.82);shade.material.opacity=.3
  a.root.traverse(o=>{o.userData.capsule=true})
  actor.add(a.root)
 }
 function avatarStep(dt,input){
  let dirX=0,dirZ=0,mag=0,arrive=false
  if(input.vx!==undefined){
   const l=Math.hypot(input.vx,input.vz)
   if(l>1e-4){dirX=input.vx/l;dirZ=input.vz/l;mag=input.mag}
  }else if(path.length){
   while(path.length>1&&Math.hypot(path[0].x-feet.x,path[0].z-feet.z)<.12)path.shift()
   const t=path[0],dx=t.x-feet.x,dz=t.z-feet.z,d=Math.hypot(dx,dz)
   let left=d
   for(let i=1;i<path.length;i++)left+=Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z)
   if(left<.05)path=[]
   else{
    dirX=dx/d;dirZ=dz/d
    // Once braking for the target, stay braking until a new destination is given.
    arrive=arriving=arriving||left<=avatar.locomotion.stopDistance()
    mag=arrive?0:input.fast?1:.55
   }
  }
  const m=avatar.locomotion.update(dt,{dirX,dirZ,mag,fast:input.fast,arrive})
  avatar.root.rotation.y=avatar.locomotion.yaw
  if(pending&&!path.length&&avatar.locomotion.state==='idle')arriveAt()
  if(!(m.speed>0))return false
  const bx=feet.x,bz=feet.z,n=Math.ceil(dt/.012),step=m.speed*dt/n
  for(let i=0;i<n;i++){
   const x=feet.x+m.dirX*step,z=feet.z+m.dirZ*step
   if(!tryMove(x,z)&&!tryMove(x,feet.z))tryMove(feet.x,z)
  }
  const moved=Math.hypot(feet.x-bx,feet.z-bz)
  if(m.speed>.2&&moved<m.speed*dt*.2){avatar.locomotion.blocked();path=[]}
  walk+=moved
  return moved>0
 }
 function follow(){
  const pos=feet.clone();pos.y+=.55;pos.project(camera)
  const dx=pos.x-Math.max(-.6,Math.min(.6,pos.x)),dy=pos.y-Math.max(-.55,Math.min(.55,pos.y))
  if(!dx&&!dy)return
  const shift=new T.Vector3(dx*camera.right/camera.zoom,dy*camera.top/camera.zoom,0).applyQuaternion(camera.quaternion)
  controls.target.add(shift);camera.position.add(shift);camera.updateMatrixWorld()
 }
 function draw(dt){
  const ratio=renderer.getPixelRatio()
  if(overlay.width!==canvas.width||overlay.height!==canvas.height){overlay.width=canvas.width;overlay.height=canvas.height}
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,innerWidth,innerHeight)
  const owner=hooks.owner(),pointer=owner==='virtual'?virtual:owner==='mouse'&&over?mouse:null
  const now=performance.now()
  if(tap){
   tap.age+=dt
   const screen=tap.goal?new T.Vector3(tap.goal.x,tap.goal.y,tap.goal.z).project(camera):null
   const progress=tap.age*1000/TOUCH_EFFECT_DURATION_MS
   if(progress>=1)tap=null
   else drawGameTapEffect(ctx,screen?(1+screen.x)*innerWidth/2:tap.x,screen?(1-screen.y)*innerHeight/2:tap.y,progress,tap.ok)
  }
  if(held&&held.age>=POINTER_HOLD_INDICATOR_DELAY_SECONDS)drawGameHeldPointerIndicator(ctx,held.p.x,held.p.y,now)
  if(pointer)drawGamePointerCursor(ctx,pointer.x,pointer.y,now)
 }
 function rebake(){
  const next=bake()
  if(!next)return false
  grid=next
  if(!started){
   started=true;reset()
   if(!location.hash||location.hash==='#free')recenter()
  }else if(nodeAt(feet.x,feet.z,ground)<0)settle(feet.x,feet.z,ground)
  actor.visible=enabled
  return true
 }
 let frames=0
 function update(dt){
  // Geometry and textures settle over the first frames; retry until the spawn rests on ground.
  if(!grid){if(++frames%15===3)rebake();return}
  const edit=editing()
  if(wasEditing&&!edit)rebake()
  wasEditing=edit
  apply(live())
  if(!live()||document.hidden){
   if(applied)clear()
   ctx.clearRect(0,0,overlay.width,overlay.height);return
  }
  dt=Math.min(dt,.08)
  const input=readInput(dt),before=walk
  canvas.style.cursor=hooks.owner()==='mouse'&&!over?'':'none'
  if(avatar)avatarStep(dt,input)
  else{
   const n=Math.ceil(dt/.012)
   for(let i=0;i<n;i++)advance(dt/n,input)
   if(pending&&!path.length)arriveAt()
  }
  feet.y+=(ground-feet.y)*Math.min(1,dt*22)
  if(!avatar)body.position.y=.51+(walk>before?.018*Math.abs(Math.sin(walk*6)):0)
  if(walk>before)follow()
  draw(dt)
 }
 // Debug view of the baked walkable area (green, brighter is higher) for tuning.
 function debugImage(){
  if(!grid)return null
  const c=document.createElement('canvas');c.width=grid.w;c.height=grid.h
  const g=c.getContext('2d'),img=g.createImageData(grid.w,grid.h)
  let lo=Infinity,hi=-Infinity
  for(const v of grid.H)if(!Number.isNaN(v)){lo=Math.min(lo,v);hi=Math.max(hi,v)}
  for(let j=0;j<grid.h;j++)for(let i=0;i<grid.w;i++){
   const c0=j*grid.w+i,p=(j*grid.w+i)*4
   let best=-1
   for(let k=0;k<LAYERS;k++)if(grid.ok[c0*LAYERS+k]){best=c0*LAYERS+k;break}
   const top=grid.H[c0*LAYERS],shade=Number.isNaN(top)?0:(top-lo)/(hi-lo+1e-6)
   if(best>=0){const s=(grid.H[best]-lo)/(hi-lo+1e-6);img.data.set([40,90+165*s,60,255],p)}
   else img.data.set(Number.isNaN(top)?[0,0,0,255]:[70+120*shade,30,40+60*shade,255],p)
  }
  g.putImageData(img,0,0)
  const s=(x,z)=>[(x-grid.x1)/grid.cell,(grid.z2-z)/grid.cell]
  g.fillStyle='#ffe14d';const [sx,sz]=s(feet.x,feet.z);g.fillRect(sx-3,sz-3,7,7)
  return c.toDataURL()
 }
 Object.assign(api,{live,reset,rebake,recenter,update,debugImage,nodeAt,pick,route,feet,setAvatar,addInteractable,interactables,
  interact:id=>{const it=interactables.find(i=>i.id===id);return !!it&&!busy&&approach(it,null)}})
 Object.defineProperty(api,'busy',{get:()=>busy})
 Object.defineProperty(api,'avatar',{get:()=>avatar})
 Object.defineProperty(api,'grid',{get:()=>grid})
 window.capsuleWalk=api
 return api
}
