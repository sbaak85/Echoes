// ---- The ship as the map of the 2D game (app/world3d.ts talks to this) ---------------------------
// The game keeps counting in the pixels of its own map: the ship is seen from the same direction, so every spot of
// the 3D scene has a place there (x right, y down). It hands in what is pushed and where its camera is; this page
// moves everybody, draws one picture and says where he stands.
if(embedded){
 const K=.0131029,U0=-15.92256,V0=15.41623,p1=vec(0,0,0),deg=180/PI   // fitted over the furniture both versions share
 const DIRS=['S','SE','E','NE','N','NW','W','SW'],YAW=PI/4   // S looks at the viewer
 const facingOf=yaw=>DIRS[((Math.round((yaw-YAW)/(PI/4))%8)+8)%8],yawOf=f=>YAW+Math.max(0,DIRS.indexOf(f))*PI/4
 const toMap=p=>{p1.copy(p).sub(middle);return {x:(p1.dot(right)-U0)/K,y:(V0-p1.dot(up))/K}}
 // The spot of the scene under a map point, on the floor (the bridge lies lower than the rest).
 const at=(m,y)=>{const u=U0+K*m.x,v=V0-K*m.y,t=(y-middle.y-up.y*v)/view.y;return {x:middle.x+right.x*u+up.x*v+view.x*t,y,z:middle.z+right.z*u+up.z*v+view.z*t}}
 function fromMap(m){
  for(const y0 of [walker.feet.y,.02,-.455]){
   let p=at(m,y0);for(let i=0;i<4;i++){const y=walker.groundAt(p.x,p.z,p.y);if(abs(y-p.y)<.004)break;p=at(m,y)}
   const node=walker.nodeAt(p.x,p.z,p.y);if(node>=0)return {...p,node}
  }
  return null
 }
 const layout=window.layout3d.layout,npcs=window.layout3d.npcs,defOf=new Map()
 for(const it of layout.interactables)for(const id of it.storyIds)defOf.set(id,it.id)
 for(const it of layout.npcs)for(const id of npcs.talks(it))defOf.set(id,it.id)
 const def=id=>walker.interactables.find(d=>d.id===defOf.get(id))
 // How near the ship is where a spot of the scene shows, from its depth pictures.
 const look1=document.createElement('canvas').getContext('2d',{willReadFrequently:true});look1.canvas.width=look1.canvas.height=1
 function front(p){
  const dx=p.x-middle.x,dy=p.y-middle.y,dz=p.z-middle.z,u=dx*right.x+dy*right.y+dz*right.z,v=dx*up.x+dy*up.y+dz*up.z,L=look.uniforms,q=L.uHole.value
  // around him the walls are cut away: there the room's own picture shows
  let x=u/VIEW.width+.5,y=v/VIEW.height+.5,im=shipDepth.image
  const r1=L.uRectB.value,x1=(x-r1.x)/(r1.z-r1.x),y1=(y-r1.y)/(r1.w-r1.y)
  if(Math.hypot((u-q.x)/q.z,(v-q.y)/q.w)<.6&&x1>=0&&x1<=1&&y1>=0&&y1<=1){x=x1;y=y1;im=L.tOpenBD.value.image}
  look1.drawImage(im,Math.floor(x*im.width),Math.floor((1-y)*im.height),1,1,0,0,1,1)
  const [r,g]=look1.getImageData(0,0,1,1).data;return VIEW.depth[0]+(VIEW.depth[1]-VIEW.depth[0])*(r*256+g)/65535/VIEW.depth[2]
 }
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
 // Known places keep their exact spot and direction; anywhere else is worked out from the map.
 const known=[...layout.teleportPoints.map(it=>({it,m:toMap(it)})),...(layout.playerSpawn?[{it:layout.playerSpawn,m:toMap(layout.playerSpawn)}]:[])]
 const away=(poly,x,z)=>{   // from a spot to a footprint
  if(walker.inside(poly,x,z))return 0
  let d=Infinity;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[j],b=poly[i],X=b.x-a.x,Z=b.z-a.z,t=max(0,min(1,((x-a.x)*X+(z-a.z)*Z)/(X*X+Z*Z||1)));d=min(d,Math.hypot(a.x+X*t-x,a.z+Z*t-z))}
  return d
 }
 let speaker=null
 const world={
  sceneId:'ship_interior',canvas,under:under.canvas,
  // What the game's records need from here, in map pixels.
  scene(){
   const zones={};for(const it of layout.interactables){const z=zone(walker.interactables.find(d=>d.id===it.id));for(const id of it.storyIds)zones[id]=z}
   return {spawn:layout.playerSpawn&&spotOf(layout.playerSpawn),zones,
    triggers:Object.fromEntries(layout.storyTriggers.flatMap(it=>it.storyIds.map(id=>[id,{points:it.polygon.map(toMap)}]))),
    teleports:Object.fromEntries(layout.teleportPoints.flatMap(it=>it.storyIds.map(id=>[id,spotOf(it)]))),
    npcs:Object.fromEntries(layout.npcs.filter(it=>it.storyIds?.[0]).map(it=>[it.storyIds[0],spotOf(it)]))}
  },
  // Someone can walk about, so his outline is asked for whenever it is needed.
  npcZone(id){const it=npcs.placed(id),d=it&&walker.interactables.find(d=>d.id===it.id);return d?zone(d):null},
  // A thing lying there shows: nothing of the ship stands in front of it.
  inSight(m){
   const p=fromMap(m);if(!p)return false
   return [[0,0],[.16,0],[-.16,0],[0,.22]].every(([x,y])=>{p1.set(p.x,p.y+y,p.z).addScaledVector(right,x);return front(p1)<p1.sub(middle).dot(view)+.35})
  },
  /** Standing at it, near enough to use it. */
  touching(id){
   const d=def(id);if(!d)return false
   const f=walker.feet,[y0]=d.height();if(abs(y0-f.y)>1.2)return false
   return away(d.polygon(),f.x,f.z)<=(d.loops===0?.85:.45)||d.loops!==0&&d.points().some(p=>Math.hypot(p.x-f.x,p.z-f.z)<=.55)
  },
  walkable:m=>!!fromMap(m),
  reachable(m){const p=fromMap(m),f=walker.feet;return !!p&&roomAt(p.x,p.z)===roomAt(f.x,f.z)},
  place(m,facing){
   const k=known.find(k=>Math.hypot(k.m.x-m.x,k.m.y-m.y)<1.5),p=k?.it||fromMap(m);if(!p)return false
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
  onArrive:null,
  step(dt,input){
   chapter.busy=input.blocked;walker.host=input;const before=walker.walked;walker.update(dt)
   return {...toMap(walker.feet),facing:facingOf(walker.avatar?.locomotion.yaw??0),metres:walker.walked-before}
  },
  /** cam: the map point in the middle of the picture; w, h: how much of the map it shows. */
  draw(dt,cam,w,h,story){
   chapter.story=story
   controls.target.copy(middle).addScaledVector(right,U0+K*cam.x).addScaledVector(up,V0-K*cam.y)
   camera.position.copy(controls.target).addScaledVector(view,60);camera.lookAt(controls.target)
   Object.assign(camera,{left:-w*K/2,right:w*K/2,top:h*K/2,bottom:-h*K/2,zoom:1});camera.updateProjectionMatrix()
   draw(dt)
  },
  fit(){fit()},
  fire:chapter.effects,toMap,fromMap,metre:1/K
 }
 host.arrived=ids=>world.onArrive?.(ids)
 // Loaded behind the menu or the prologue: once everything has been drawn it stands still, and the game steps it.
 const walkable=()=>{try{return document.body.dataset.ready==='1'&&walker.nodeAt(-6.2,1.9,.02)>=0}catch{return false}}
 let calmFrames=0
 const wait=()=>{if(walkable()&&++calmFrames>10){window.ship.paused=true;walker.host={};window.world3d=world;parent.postMessage({source:'echoes-3d',type:'ready'},location.origin)}else requestAnimationFrame(wait)}
 wait()
}
