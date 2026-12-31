// A 3D scene as the map of the 2D game (chapter menu, 3D tab; app/world3d.ts talks to this).
// The game, app/movement-lab.tsx, plays the chapter: its screens, items, quests and saves. It keeps counting in
// the pixels of its own map (x right, y down): the scene is seen from the same direction, so every spot of it has
// a place there. The game hands in what is pushed and where its camera is; the page moves everybody, draws one
// picture and says where he stands.
//
// hostScene(o) installs window.world3d and tells the game once everything has been drawn.
//  sceneId, walker, layout3d    of this page
//  frame     {metre,origin:[x,y]}: pixels of the map per metre, and the map point where `middle` shows
//  middle, right, up, view      the picture's centre and axes in the scene; view points at the viewer
//  heights   floor heights to look on when a map point has to become a spot of the scene
//  director  what the layout asks instead of its own story: {story,busy,...} (sceneDirector below)
//  tick(dt)  walks everybody one frame;  draw(dt) draws the picture, the camera already stands right
//  front(p)  how near the viewer whatever shows at p is, along view from middle
//  within(p,feet)  p is ground he can get to from where he stands, close enough to throw things to
//  size, groundMask, fire       optional, see World3dPage
//  usable(node)                optional: ground he can ever stand on, not the top of a crate
//  ready()   the scene and the player are there;  pause() stops the page's own drawing
const embeddedInGame=()=>new URLSearchParams(location.search).has('embed')&&parent!==window

// Inside the game: the placement as MapEditor last saved it, not as it was when this page was built.
// data is what the build put in (sceneData in scene-data.cjs); it stays when the files cannot be read.
async function savedPlacement(map,data){
 if(!data||!embeddedInGame())return data
 try{
  const [scene,layout]=await Promise.all(['scene','scene3d'].map(async kind=>{
   const r=await fetch('../../maps/'+map+'.'+kind+'.json',{cache:'no-cache'})
   if(!r.ok)throw Error(map+'.'+kind+'.json '+r.status)
   return r.json()
  }))
  const {stories,...placed}=layout
  return {...data,layout:placed,records:Object.fromEntries(Object.keys(data.records).map(k=>[k,[...scene[k]||[],...stories?.[k]||[]]]))}
 }catch(e){console.warn('Saved placement not read, the one from the build stays:',e.message);return data}
}

// For scenes without a chapter of their own: the game decides everything.
function sceneDirector(){
 const d={active:true,quiet:true,busy:false,hosted:true,drops:[],story:{},arrived:()=>{},
  offer:()=>false,touch(){},pickup(){},use:ids=>d.arrived(ids),blockers:()=>[],
  get frozen(){return !!d.story.paused},
  // While the page is loading everybody is drawn once, so that nobody has to be prepared when he comes in.
  present:id=>d.story.npcs?d.story.npcs[id]?.present??false:true,spot:id=>d.story.npcs?.[id]?.spot??null,opacity:id=>d.story.npcs?.[id]?.opacity??1}
 return d
}

function hostScene(o){
 const {walker,frame,middle,right,up,view,director}=o,K=1/frame.metre,[X0,Y0]=frame.origin,p1=new T.Vector3(),deg=180/Math.PI
 const DIRS=['S','SE','E','NE','N','NW','W','SW'],YAW=Math.PI/4   // S looks at the viewer
 const facingOf=yaw=>DIRS[((Math.round((yaw-YAW)/(Math.PI/4))%8)+8)%8],yawOf=f=>YAW+Math.max(0,DIRS.indexOf(f))*Math.PI/4
 const toMap=p=>{p1.copy(p).sub(middle);return {x:X0+p1.dot(right)/K,y:Y0-p1.dot(up)/K}}
 // The spot of the scene under a map point, at a height.
 const at=(m,y)=>{const u=K*(m.x-X0),v=K*(Y0-m.y),t=(y-middle.y-up.y*v)/view.y;return {x:middle.x+right.x*u+up.x*v+view.x*t,y,z:middle.z+right.z*u+up.z*v+view.z*t}}
 function fromMap(m){
  for(const y0 of [walker.feet.y,...o.heights]){
   let p=at(m,y0);for(let i=0;i<4;i++){const y=walker.groundAt(p.x,p.z,p.y);if(Math.abs(y-p.y)<.004)break;p=at(m,y)}
   const node=walker.nodeAt(p.x,p.z,p.y);if(node>=0&&(!o.usable||o.usable(node)))return {...p,node}
  }
  return null
 }
 const layout=o.layout3d.layout,npcs=o.layout3d.npcs,defOf=new Map()
 const exitId=id=>'exit:'+id   // as the game calls an exit that is used by hand
 for(const it of layout.interactables)for(const id of it.storyIds)defOf.set(id,it.id)
 for(const it of layout.connections)for(const id of it.storyIds)defOf.set(exitId(id),it.id)
 for(const it of layout.npcs)for(const id of npcs.talks(it))defOf.set(id,it.id)
 const placedDef=id=>walker.interactables.find(d=>d.id===id),def=id=>placedDef(defOf.get(id))
 // The outline of a thing on the screen: its footprint, at the floor and at its top.
 function hull(points){
  const ps=[...points].sort((a,b)=>a.x-b.x||a.y-b.y),turn=(o,a,b)=>(a.x-o.x)*(b.y-o.y)-(a.y-o.y)*(b.x-o.x)
  const half=list=>{const h=[];for(const p of list){while(h.length>1&&turn(h[h.length-2],h[h.length-1],p)<=0)h.pop();h.push(p)}h.pop();return h}
  return [...half(ps),...half(ps.reverse())]
 }
 function zone(d){
  const poly=d.polygon(),[y0,y1]=d.height(),hint=d.hint()
  return {points:poly.map(toMap),body:hull(poly.flatMap(p=>[toMap({...p,y:y0}),toMap({...p,y:y1})])),hint:hint&&toMap(hint)}
 }
 const spotOf=(it,id)=>({...toMap(it),facing:facingOf((it.yaw||0)/deg),id})
 const byStory=(list,make)=>Object.fromEntries(list.flatMap(it=>it.storyIds.map(id=>[id,make(it,id)])))
 // Known places keep their exact spot and direction; anywhere else is worked out from the map.
 const known=[...layout.teleportPoints,...layout.entryPoints,...(layout.playerSpawn?[layout.playerSpawn]:[])].map(it=>({it,m:toMap(it)}))
 const away=(poly,x,z)=>{   // from a spot to a footprint
  if(walker.inside(poly,x,z))return 0
  let d=Infinity;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[j],b=poly[i],X=b.x-a.x,Z=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*X+(z-a.z)*Z)/(X*X+Z*Z||1)));d=Math.min(d,Math.hypot(a.x+X*t-x,a.z+Z*t-z))}
  return d
 }
 let speaker=null
 const world={
  sceneId:o.sceneId,canvas:renderer.domElement,under:o.under,size:o.size||null,
  // What the game's records need from here, in map pixels.
  scene(){
   return {spawn:layout.playerSpawn&&spotOf(layout.playerSpawn),
    zones:byStory(layout.interactables.filter(it=>placedDef(it.id)),it=>zone(placedDef(it.id))),
    triggers:byStory(layout.storyTriggers,it=>({points:it.polygon.map(toMap)})),
    exits:byStory(layout.connections,it=>zone(placedDef(it.id))),
    teleports:byStory(layout.teleportPoints,spotOf),entries:byStory(layout.entryPoints,spotOf),items:byStory(layout.itemPoints,it=>toMap(it)),
    npcs:Object.fromEntries(layout.npcs.filter(it=>it.storyIds?.[0]).map(it=>[it.storyIds[0],spotOf(it)]))}
  },
  groundMask:o.groundMask?(columns,rows)=>o.groundMask(columns,rows,toMap):null,
  // Someone can walk about, so his outline is asked for whenever it is needed.
  npcZone(id){const it=npcs.placed(id),d=it&&placedDef(it.id);return d?zone(d):null},
  // A thing lying there shows: nothing of the scene stands in front of it.
  inSight(m){
   const p=fromMap(m);if(!p)return false
   return [[0,0],[.16,0],[-.16,0],[0,.22]].every(([x,y])=>{p1.set(p.x,p.y+y,p.z).addScaledVector(right,x);return o.front(p1)<p1.sub(middle).dot(view)+.35})
  },
  /** Standing at it, near enough to use it. */
  touching(id){
   const d=def(id);if(!d)return false
   const f=walker.feet,[y0]=d.height();if(Math.abs(y0-f.y)>1.2)return false
   return away(d.polygon(),f.x,f.z)<=(d.loose?.85:.45)||!d.loose&&d.points().some(p=>Math.hypot(p.x-f.x,p.z-f.z)<=.55)
  },
  /** Standing in the area of a story trigger or an exit, on its own storey. */
  standingIn:id=>o.layout3d.standingIn(id),
  walkable:m=>!!fromMap(m),
  reachable(m){const p=fromMap(m);return !!p&&o.within(p,walker.feet)},
  place(m,facing){
   const k=known.find(k=>Math.hypot(k.m.x-m.x,k.m.y-m.y)<1.5),p=k?.it||fromMap(m)||at(m,walker.feet.y)
   return walker.place(p.x,p.z,p.y,facing?k&&facing===facingOf((p.yaw||0)/deg)?p.yaw/deg:yawOf(facing):undefined)
  },
  face(facing){walker.avatar?.locomotion.setYaw(yawOf(facing))},
  /** A press at a spot of the picture (CSS pixels): walk there, use the thing of a record, or fetch what lies at a map point. */
  press(p,{id,spot}={}){
   const d=id&&def(id);if(id&&!d)return false
   const s=spot&&fromMap(spot);if(spot&&!s)return false
   return walker.press(p,d||null,s||null)
  },
  hold:p=>walker.hold(p),
  approach(id){const d=def(id);return !!d&&walker.interact(d.id)},
  halt(){walker.halt()},
  get going(){return walker.pending||walker.busy},
  get busy(){return walker.busy},
  get walking(){return walker.ahead>0},
  // Whom he talks to; he turns to him meanwhile.
  speak(id){
   if(id===speaker)return
   const turn=(id,on)=>{const it=id&&npcs.placed(id);if(it)npcs.listen(it,on)}
   turn(speaker,false);speaker=id;turn(id,true)
  },
  // The people of the story: where one is and what he is doing, and what a cutscene asks of him.
  npcAt(id){
   const it=npcs.placed(id),a=it&&npcs.at(it);if(!a?.body)return null
   return {...toMap(a),facing:facingOf(a.body.locomotion.yaw),opacity:a.own??1,started:a.started,walking:a.started&&!['done','gone'].includes(a.stage),route:npcs.nodesOf(it).length>0}
  },
  command:(type,step,done)=>npcs.command(type,step,done),
  settle:(type,step)=>npcs.settle(type,step),
  resetNpc:id=>npcs.restart(id),
  onArrive:null,
  step(dt,input){
   director.busy=input.blocked;walker.host=input;const before=walker.walked,steps=walker.avatar?.locomotion.steps??0;walker.avatar?.locomotion.setPosture?.(input.posture);o.tick(dt)
   return {...toMap(walker.feet),facing:facingOf(walker.avatar?.locomotion.yaw??0),metres:walker.walked-before,steps:(walker.avatar?.locomotion.steps??0)-steps}
  },
  /** cam: the map point in the middle of the picture; w, h: how much of the map it shows. */
  draw(dt,cam,w,h,story){
   director.story=story
   controls.target.copy(middle).addScaledVector(right,K*(cam.x-X0)).addScaledVector(up,K*(Y0-cam.y))
   camera.position.copy(controls.target).addScaledVector(view,60);camera.lookAt(controls.target)
   Object.assign(camera,{left:-w*K/2,right:w*K/2,top:h*K/2,bottom:-h*K/2,zoom:1});camera.updateProjectionMatrix();camera.updateMatrixWorld()
   o.draw(dt)
  },
  fit:o.fit,fire:o.fire||{onBoom:null,onLineIgnite:null,triggerLine(){},reset(){}},toMap,fromMap,metre:frame.metre
 }
 director.arrived=ids=>world.onArrive?.(ids)
 // Loaded behind the menu or the prologue: once everything has been drawn it stands still, and the game steps it.
 let calmFrames=0
 const wait=()=>{if(o.ready()&&++calmFrames>10){o.pause();walker.host={};window.world3d=world;parent.postMessage({source:'echoes-3d',type:'ready'},location.origin)}else requestAnimationFrame(wait)}
 wait()
 return world
}

// ---- For scenes drawn live, out of doors: the camera of the game, things on the ground, what stands in front
function hostLiveScene({sceneId,frame,walker,layout3d,director,tick,frames,characters,fit,ready,pause}){
 const el=40*Math.PI/180,s=Math.SQRT1_2,view=new T.Vector3(Math.cos(el)*s,Math.sin(el),Math.cos(el)*s),right=new T.Vector3(s,0,-s),up=view.clone().cross(right),middle=new T.Vector3()
 // The game draws what lies about on this canvas; it goes over the ground and under everybody.
 const under=document.createElement('canvas'),picture=new T.CanvasTexture(under)
 Object.assign(picture,{colorSpace:T.NoColorSpace,generateMipmaps:false,minFilter:T.LinearFilter,premultiplyAlpha:true})
 // Not `transparent`, although it blends: so it is drawn among the solid things, by its place in the order.
 const things=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:{map:{value:picture}},depthTest:false,depthWrite:false,fog:false,
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
  vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D map;varying vec2 at;void main(){gl_FragColor=texture2D(map,at);}'}))
 things.name='Things on the ground';things.frustumCulled=false;things.renderOrder=1;things.visible=false;things.userData.capsule=true;scene.add(things)
 const people=()=>[characters(),...scene.children.filter(o=>/^NPC /.test(o.name))]
 // Which ground belongs to the way he can go: from the place he starts at, the ways in and wherever a story puts him
 // (the foot of a cliff that is only reached by rope).
 let open=null
 function reachableGround(){
  if(open?.grid===walker.grid)return open.seen
  const q=walker.grid,L=walker.LAYERS,seen=new Uint8Array(q.ok.length),{entryPoints,teleportPoints}=layout3d.layout,stack=[]
  for(const [x,z,y] of [layout3d.spawn(),...[...entryPoints,...teleportPoints].map(p=>[p.x,p.z,p.y])]){const n=walker.nearest(x,z,y,4);if(n>=0&&!seen[n]){seen[n]=1;stack.push(n)}}
  while(stack.length){
   const n=stack.pop(),c=Math.floor(n/L),i=c%q.w,j=(c-i)/q.w,h=q.H[n]
   for(const [a,b] of [[i-1,j],[i+1,j],[i,j-1],[i,j+1]]){
    if(a<0||b<0||a>=q.w||b>=q.h)continue
    for(let k=0;k<L;k++){const m=(b*q.w+a)*L+k,v=q.H[m];if(Number.isNaN(v))break;if(q.ok[m]&&!seen[m]&&Math.abs(v-h)<=walker.maxStep){seen[m]=1;stack.push(m)}}
   }
  }
  open={grid:q,seen};return seen
 }
 function groundMask(columns,rows,toMap){
  const mask=new Uint8Array(columns*rows),seen=reachableGround()
  for(let n=0;n<seen.length;n++)if(seen[n]){
   const p=toMap(walker.centre(n)),i=Math.floor(p.x/frame.width*columns),j=Math.floor(p.y/frame.height*rows)
   if(i>=0&&j>=0&&i<columns&&j<rows)mask[j*columns+i]=1
  }
  return mask
 }
 // How near things are, drawn small and only when it is asked for; it holds until he has moved on.
 const W=480,H=270,p2=new T.Vector3()
 let depth=null,depthOf=-1,step=0
 function lookAhead(){
  depth??={target:new T.WebGLRenderTarget(W,H,{type:T.FloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter}),data:new Float32Array(W*H*4),
   material:new T.ShaderMaterial({side:T.DoubleSide,fragmentShader:'varying float d;void main(){gl_FragColor=vec4(d,0.,0.,1.);}',
    vertexShader:'varying float d;void main(){vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\nvec4 v=viewMatrix*modelMatrix*p;d=-v.z;gl_Position=projectionMatrix*v;}'})}
  const hidden=[],hide=o=>{if(o.visible){o.visible=false;hidden.push(o)}}
  for(const o of [things,...people()])hide(o)
  scene.traverseVisible(o=>{const m=Array.isArray(o.material)?o.material[0]:o.material;if(m&&(!o.isMesh||m.transparent||!m.depthWrite))hidden.push(o)})
  for(const o of hidden)o.visible=false
  const sky=scene.background,old=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha(),shadows=renderer.shadowMap.needsUpdate
  scene.background=null;scene.overrideMaterial=depth.material;renderer.shadowMap.needsUpdate=false
  renderer.setRenderTarget(depth.target);renderer.setClearColor(0,0);renderer.clear();renderer.render(scene,camera)
  renderer.readRenderTargetPixels(depth.target,0,0,W,H,depth.data)
  renderer.setRenderTarget(null);renderer.setClearColor(old,alpha);scene.overrideMaterial=null;scene.background=sky;renderer.shadowMap.needsUpdate=shadows
  for(const o of hidden)o.visible=true
  depthOf=step
 }
 function front(p){
  if(depthOf!==step)lookAhead()
  p2.copy(p).project(camera)
  const i=Math.floor((p2.x*.5+.5)*W),j=Math.floor((p2.y*.5+.5)*H);if(i<0||j<0||i>=W||j>=H)return Infinity
  const k=(j*W+i)*4;return depth.data[k+3]?p2.copy(camera.position).sub(middle).dot(view)-depth.data[k]:-Infinity
 }
 function draw(dt){
  frames(dt)
  const used=!!under.dataset.used&&under.width>0;things.visible=used
  if(used){const s=under.width+'x'+under.height;if(picture.userData.size!==s){picture.dispose();picture.userData.size=s}picture.needsUpdate=true}
  for(const o of people())if(o.userData.dressedWith!==o.children.length){o.userData.dressedWith=o.children.length;o.traverse(m=>{if(m.isMesh)m.renderOrder=2})}
  renderer.render(scene,camera)
 }
 const heights=[];{const seen=walker.grid?walker.grid.H:[];let lo=Infinity,hi=-Infinity;for(let i=0;i<seen.length;i+=walker.LAYERS)if(!Number.isNaN(seen[i])){lo=Math.min(lo,seen[i]);hi=Math.max(hi,seen[i])}for(let y=hi;y>=lo;y-=.25)heights.push(y)}
 return hostScene({sceneId,frame,walker,layout3d,director,middle,right,up,view,heights,front,draw,fit,ready,pause,under,groundMask,usable:n=>!!reachableGround()[n],size:{width:frame.width,height:frame.height},
  tick:dt=>{step++;tick(dt)},within:(p,f)=>Math.abs(p.y-f.y)<=1.2&&Math.hypot(p.x-f.x,p.z-f.z)<5&&!!reachableGround()[p.node]})
}
