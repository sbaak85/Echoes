// NPCs of a 3D scene: who stands where, their actions, story walks and talking. Used by
// scene-layout3d.js. The record (character, presence, appearance action, face the player, what
// sets the walk off) is the 2D game's own; the 3D layout stores only the place and the route:
//  npcs {id,label,storyIds:[npc id],x,y,z,yaw,scale,path?}
//  replyAction?,replyLoops?   true: spoken to, he turns to the player and then plays Use, that many rounds (1)
//  path {pace,nodes:[{x,y,z,waitSeconds?,yaw?,speedMultiplier?,motion?,fadeInStart?,fadeInEnd?,fadeOutStart?,fadeOutEnd?}]}
//  npcRadius: how close the player's centre may come to an NPC's, metres; 0 lets him through
// Node settings mean the same as in the 2D game (docs/scene-format.md, walkPath).
//
// direct (optional): the chapter being played in this scene. present(npcId) false: gone; spot(npcId): the
//  teleport point he has been moved to, {x,y,z,yaw}, or null for his own place. Who is there and when he sets
//  off on his route is then the chapter's decision alone; opacity(npcId)? 0..1, on top of the route's own fading.
// models: {characterId:{load:()=>Promise<{root,locomotion}>}} with createEchoLocomotion's interface.
// A character without a 3D model is shown as a plain figure.
const NPC_RADIUS=.55,NPC_WALK=.42,NPC_RUN=1.15
function createSceneNpcs({story,getLayout,getWalker,models={},isPlaying,isFrozen,isHidden,skip,strict=false,direct=null}){
 const actors=new Map(),rad=d=>d*Math.PI/180,clamp=x=>Math.max(0,Math.min(1,x))
 const angle=a=>((a+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI
 const recordOf=it=>story.records.npcs.find(r=>r.id===it.storyIds?.[0])
 const radius=()=>getLayout().npcRadius??NPC_RADIUS
 const placed=id=>getLayout().npcs.find(it=>it.storyIds?.[0]===id)
 // The route ends where the NPC has faded out.
 const nodesOf=it=>{const all=it.path?.nodes||[],end=all.findIndex(n=>n.fadeOutEnd);return end<0?all:all.slice(0,end+1)}

 // ---- Bodies
 function standIn(){
  const root=new T.Group(),mat=new T.MeshStandardMaterial({color:0x8fa3b5,roughness:.75})
  const body=new T.Mesh(new T.CylinderGeometry(.2,.26,1.15,20),mat),head=new T.Mesh(new T.SphereGeometry(.17,20,14),mat),nose=new T.Mesh(new T.ConeGeometry(.06,.16,12),mat)
  body.position.y=.575;head.position.y=1.38;nose.position.set(0,1.38,.2);nose.rotation.x=Math.PI/2
  root.add(body,head,nose);root.traverse(o=>{o.castShadow=o.receiveShadow=true})
  let yaw=0,v=0,left=0,done=null
  const locomotion={
   update(dt,d={}){
    if(left>0&&(left-=dt)<=0){left=0;const f=done;done=null;f?.()}
    v=left>0?0:(d.speed||0)
    if(Number.isFinite(d.yaw)&&!left){const a=angle(d.yaw-yaw),s=5*dt;yaw+=Math.max(-s,Math.min(s,a))}
    return v
   },
   startUse(o={}){if(left)return false;left=o.loops===Infinity?1e9:1.5;done=o.onDone;return true},
   endUse(){if(left)left=1e-6},lookTurn(f){left=1;done=()=>{yaw+=rad(135);f?.()};return true},
   setYaw(y){yaw=y},reset(y=yaw){yaw=y;v=left=0;done=null},halt(){v=0},
   get yaw(){return yaw},get speed(){return v},get busy(){return left>0}}
  return {root,locomotion}
 }
 function drop(a){scene.remove(a.holder);actors.delete(a.id)}
 function actorFor(it){
  const key=recordOf(it)?.characterId||'',old=actors.get(it.id)
  if(old?.key===key)return old
  if(old)drop(old)
  const a={id:it.id,key,holder:new T.Group(),body:null,opacity:1}
  a.holder.name='NPC '+it.id;a.holder.visible=false;a.holder.userData.capsule=true;scene.add(a.holder);actors.set(it.id,a)
  const wear=b=>{if(actors.get(it.id)!==a)return;a.body=b;b.root.traverse(o=>{o.userData.capsule=true});a.holder.add(b.root);b.locomotion.reset(a.home)}
  if(models[key])models[key].load().then(wear).catch(e=>{console.error('NPC',key,e);wear(standIn())});else wear(standIn())
  rest(a,it);return a
 }
 const directed=()=>!!direct?.active&&isPlaying()
 // Back to the place it was given, with nothing done yet.
 function rest(a,it){
  const p=directed()&&direct.spot(it.storyIds?.[0])||it
  Object.assign(a,{x:p.x,y:p.y,z:p.z,home:rad(p.yaw||0),post:p,stage:'idle',started:false,greeted:false,walk:null,action:null,queue:[],listening:false,reply:false,forced:false,removed:false,fade:null})
  a.body?.locomotion.reset(a.home)
 }
 // Fading shows only the outer surface: the body is first drawn into the depth buffer alone.
 function setOpacity(a,o){
  if(a.opacity===o||!a.body)return
  a.opacity=o
  const meshes=[];a.body.root.traverse(m=>{if(m.isMesh&&!m.userData.depthOnly)meshes.push(m)})
  if(o<1&&!a.depth){
   a.depth=meshes.map(m=>{
    const d=m.clone();d.material=new T.MeshBasicMaterial({colorWrite:false,...m.material.alphaTest?{map:m.material.map,alphaTest:m.material.alphaTest,side:m.material.side}:{}});if(m.morphTargetInfluences)d.morphTargetInfluences=m.morphTargetInfluences;d.castShadow=d.receiveShadow=false;d.frustumCulled=m.frustumCulled
    d.userData={capsule:true,depthOnly:true};m.parent.add(d);return d
   })
  }
  for(const d of a.depth||[])d.visible=o<1
  for(const m of meshes){
   m.castShadow=o>.5
   for(const k of Array.isArray(m.material)?m.material:[m.material]){
    if(k.transparent!==o<1){k.transparent=o<1;k.depthWrite=o>=1;k.needsUpdate=true}
    if(k.alphaTest){k.userData.cut??=k.alphaTest;k.alphaTest=k.userData.cut*Math.max(.02,o)}   // cut-out strands keep their shape while they fade
    k.opacity=o
   }
  }
 }

 // ---- On stage?
 const starting=it=>nodesOf(it).some(n=>n.fadeInEnd)
 function onStage(it){
  const a=actors.get(it.id),r=recordOf(it)
  if(!a||!r||a.stage==='gone'||a.removed||directed()&&!direct.present(r.id))return false
  return a.forced||directed()||story.holds(r.presence,!isPlaying()||!strict)
 }
 const seen=a=>a.holder.visible&&a.opacity>.5
 // For the story rules: an NPC that is not placed in 3D does not hold its stories back.
 function here(id){const it=placed(id),a=it&&actors.get(it.id);return !it||!!a&&onStage(it)&&seen(a)}

 // ---- Actions (ids of the 2D character catalogue)
 function perform(a,job){
  const L=a.body.locomotion,done=()=>{a.action=null;a.home=L.yaw;job.done?.()}
  a.action=job
  if(job.id==='rummage')L.startUse({yaw:L.yaw,loops:job.loop?Infinity:2,onDone:done})
  else if(job.id==='look-turn')L.lookTurn(done)
  else{a.action=null;job.done?.()}
 }
 // A looping action ends with the round being played.
 const release=a=>{if(a.action?.loop){a.action.loop=false;a.body.locomotion.endUse()}}
 function depart(a,done){a.started=true;release(a);a.queue=a.queue.filter(j=>!j.loop);a.queue.push({walk:true,done})}
 // What a cutscene step asks for. done is called when it has finished; false: nothing to do.
 function command(type,step,done){
  const it=placed(step.npcId),a=it&&actors.get(it.id)
  if(!a?.body||type!=='npcVisible'&&!onStage(it))return false
  if(type==='npcAction'){
   // interrupt: cut the action being played short instead of letting its round finish.
   if(step.interrupt&&a.action){const cut=a.action;a.action=null;a.body.locomotion.reset();cut.done?.()}
   release(a);a.queue.push({id:step.actionId,loop:!!step.loop,done});return true}
  if(type==='npcWalk'){if(!nodesOf(it).length||a.started)return false;depart(a,done);return true}
  if(type==='npcFace'){const at=facingYaw(step.facing);if(at!==undefined)a.home=at;done?.();return true}
  if(type==='npcVisible'){
   if(step.visible)a.removed=false
   a.fade={from:step.visible?0:1,to:step.visible?1:0,t:0,d:Math.max(.01,step.durationSeconds||0),done};return true
  }
  return false
 }
 // The outcome of a cutscene step at once (skipping).
 function settle(type,step){
  const it=placed(step.npcId),a=it&&actors.get(it.id)
  if(!a?.body)return
  const L=a.body.locomotion
  if(type==='npcVisible'){a.fade=null;a.removed=step.visible===false}
  else if(type==='npcFace')command(type,step)
  else if(type==='npcAction'){
   if(step.loop){a.queue=[{id:step.actionId,loop:true}];return}
   a.queue=a.queue.filter(j=>j.id!==step.actionId)
   if(step.actionId==='look-turn'&&!a.walk&&a.stage==='idle')a.home+=rad(135)
   a.action=null;L.reset(a.home)
  }else if(type==='npcWalk'){
   const nodes=nodesOf(it),last=nodes[nodes.length-1]
   if(!last||a.stage==='done'||a.stage==='gone')return
   const before=nodes[nodes.length-2]||{x:a.x,z:a.z}
   a.started=a.greeted=true;a.queue=[];a.walk=a.action=null;a.x=last.x;a.y=last.y;a.z=last.z
   a.home=Number.isFinite(last.yaw)?rad(last.yaw):Math.atan2(last.x-before.x,last.z-before.z)
   a.stage=last.fadeOutEnd?'gone':'done';L.reset(a.home)
  }
 }
 // 2D facings are directions on the screen; "S" looks at the viewer.
 const FACING={N:180,NE:135,E:90,SE:45,S:0,SW:-45,W:-90,NW:-135},facingYaw=f=>f in FACING?rad(FACING[f])+viewYaw():undefined
 const viewYaw=()=>{const d=camera.position.clone().sub(controls.target);return Math.atan2(d.x,d.z)}

 // ---- Walking the route
 const arrive=left=>left>.38?.47+(left-.38)*2.8:.3+left*.45
 function route(a,node){
  const w=getWalker(),n=w.nearest(node.x,node.z,node.y,.4),path=n<0?[]:w.route({x:a.x,z:a.z,y:a.y},n,true)
  if(path.length){path[path.length-1]={x:node.x,y:node.y,z:node.z};return path}
  // No way over the ground: straight ahead, as in 2D.
  return [{x:node.x,y:node.y,z:node.z,straight:true}]
 }
 function leave(k,nodes,i){
  // Settings of a node hold from there on.
  const n=nodes[i]
  if(n.speedMultiplier)k.boost=n.speedMultiplier
  if(n.motion)k.motion=n.motion
  const span=end=>{let l=0;for(let j=i;j<end;j++)l+=Math.hypot(nodes[j+1].x-nodes[j].x,nodes[j+1].z-nodes[j].z);return Math.max(.05,l)}
  const inEnd=nodes.findIndex(n=>n.fadeInEnd),outEnd=nodes.findIndex(n=>n.fadeOutEnd)
  if(n.fadeInStart&&inEnd>i)k.appear={len:span(inEnd),done:0}
  if(outEnd>i&&(n.fadeOutStart||i===outEnd-1&&!k.vanish&&!nodes.some(n=>n.fadeOutStart)))k.vanish={len:span(outEnd),done:0}
  k.i=i+1
 }
 function startWalk(a,it,done){
  const nodes=nodesOf(it),k={nodes,i:0,path:null,wait:0,boost:1,motion:'walk',done,appear:null,vanish:null}
  const inEnd=nodes.findIndex(n=>n.fadeInEnd),first=Math.hypot(nodes[0].x-a.x,nodes[0].z-a.z)
  const reach=end=>{let l=first;for(let j=0;j<end;j++)l+=Math.hypot(nodes[j+1].x-nodes[j].x,nodes[j+1].z-nodes[j].z);return Math.max(.05,l)}
  if(inEnd>=0&&!nodes.slice(0,inEnd).some(n=>n.fadeInStart))k.appear={len:reach(inEnd),done:0}
  if(nodes[0].fadeOutEnd)k.vanish={len:reach(0),done:0}
  a.walk=k;a.stage='walk'
 }
 function finishWalk(a,it){
  const k=a.walk,last=k.nodes[k.nodes.length-1],L=a.body.locomotion
  a.walk=null;a.stage=last.fadeOutEnd?'gone':'done'
  a.home=Number.isFinite(last.yaw)?rad(last.yaw):L.yaw
  k.done?.()
 }
 function walkStep(a,it,dt,hold){
  const w=getWalker(),k=a.walk,L=a.body.locomotion
  if(k.wait>0){
   if(!hold)k.wait-=dt
   L.update(dt,{yaw:k.face,speed:0})
   if(k.wait<=0)leave(k,k.nodes,k.i)
   return
  }
  const node=k.nodes[k.i];k.path??=route(a,node)
  while(k.path.length>1){
   const near=Math.hypot(k.path[0].x-a.x,k.path[0].z-a.z)
   if(near<.02||near<.14&&w.visible({x:a.x,z:a.z,y:a.y},k.path[1],true))k.path.shift();else break
  }
  const p=k.path[0],dx=p.x-a.x,dz=p.z-a.z,d=Math.hypot(dx,dz),last=k.i===k.nodes.length-1
  let left=d;for(let i=1;i<k.path.length;i++)left+=Math.hypot(k.path[i].x-k.path[i-1].x,k.path[i].z-k.path[i-1].z)
  const want=d>.02?Math.atan2(dx,dz):undefined,running=k.motion==='run',pace=(it.path.pace||1)*k.boost
  let speed=running?Math.min(3,NPC_RUN*pace):Math.min(.74,NPC_WALK*pace)
  if((last&&!node.fadeOutEnd)||node.waitSeconds>0)speed=Math.min(speed,arrive(left))
  if(want!==undefined){
   const off=Math.abs(angle(want-L.yaw))
   // Turn round on the spot first, take ordinary corners walking.
   speed=off>.9&&L.speed<.1?0:speed*Math.max(.15,Math.cos(Math.min(1.5,off)))
  }
  // Wait while the player stands in the way.
  const f=w.feet,px=f.x-a.x,pz=f.z-a.z,gap=Math.hypot(px,pz)
  if(hold||gap<radius()+.25&&Math.abs(f.y-a.y)<1.2&&(px*dx+pz*dz)>.3*gap*d&&radius()>0)speed=0
  let go=L.update(dt,{yaw:want,speed,gait:running?'run':'walk'})*dt,moved=0
  while(go>0&&k.path.length){
   const q=k.path[0],x=q.x-a.x,z=q.z-a.z,l=Math.hypot(x,z),s=Math.min(go,l)
   if(l>1e-6){a.x+=x/l*s;a.z+=z/l*s;const y=q.straight?a.y+(q.y-a.y)*s/l:w.groundAt(a.x,a.z,a.y);a.y+=(y-a.y)*Math.min(1,dt*18)}
   moved+=s;go-=s
   if(l-s>.004)break
   k.path.shift()
  }
  for(const e of [k.appear,k.vanish])if(e)e.done+=moved
  if(k.path.length)return
  // At the node.
  if(node.fadeInEnd)k.appear={len:1,done:1}
  k.path=null
  if(last){if(node.waitSeconds>0){k.path=[];k.wait=node.waitSeconds;k.face=Number.isFinite(node.yaw)?rad(node.yaw):L.yaw;k.end=true;return}finishWalk(a,it);return}
  if(node.waitSeconds>0){k.wait=node.waitSeconds;k.face=Number.isFinite(node.yaw)?rad(node.yaw):L.yaw}
  else leave(k,k.nodes,k.i)
 }

 // ---- Every frame
 function step(a,it,dt){
  const r=recordOf(it),L=a.body.locomotion,frozen=isFrozen()
  if(!a.greeted){a.greeted=true;if(r.appearanceAction)a.queue.push({id:r.appearanceAction,loop:!!r.appearanceActionLoop})}
  const way=r.walkPath
  if(!a.started&&nodesOf(it).length&&!frozen&&(a.forced||!directed()&&!way?.startByCutscene&&story.holds(way?.start)))depart(a)
  // Spoken to: once he is done with what he was doing he turns to the player and operates.
  if(a.reply&&!L.busy){
   const f=getWalker().feet;a.reply=false
   L.startUse({yaw:r.facePlayer!==false?Math.atan2(f.x-a.x,f.z-a.z):L.yaw,loops:Math.max(1,it.replyLoops||1)})
  }
  if(!L.busy&&!a.walk&&!a.listening&&a.queue.length){
   const job=a.queue.shift()
   if(job.walk)startWalk(a,it,job.done);else perform(a,job)
  }
  if(a.walk&&a.walk.end&&a.walk.wait>0){L.update(dt,{yaw:a.walk.face,speed:0});if((a.walk.wait-=dt)<=0)finishWalk(a,it)}
  else if(a.walk)walkStep(a,it,dt,frozen||a.listening)
  else{
   const f=getWalker().feet
   L.update(dt,{speed:0,yaw:L.busy?undefined:a.listening&&r.facePlayer!==false?Math.atan2(f.x-a.x,f.z-a.z):a.home})
  }
  let o=1
  const k=a.walk
  if(k){
   if(k.nodes.some(n=>n.fadeInEnd))o=k.appear?clamp(k.appear.done/k.appear.len):0
   if(k.vanish)o*=1-clamp(k.vanish.done/k.vanish.len)
  }else if(starting(it)&&a.stage==='idle')o=0
  if(a.fade){
   const e=a.fade;e.t+=dt;const q=clamp(e.t/e.d);o*=e.from+(e.to-e.from)*q
   if(q>=1){a.fade=null;if(!e.to)a.removed=true;e.done?.()}
  }
  return a.stage==='gone'||a.removed?0:o
 }
 // ---- Laying out: a see-through, motionless figure at the place being dragged. An NPC is his own figure;
 // a teleport point borrows the character it is meant for, or the plain one when that is not known.
 const GUIDE=.65,guides=new Map()
 let lined=null
 // Teleport points of an NPC end with his id, as in MapEditor: bridge-captain belongs to npc-captain.
 const ownerOf=it=>story.records.npcs.filter(r=>it.storyIds?.some(id=>id.toLowerCase().endsWith('-'+r.id.toLowerCase().replace(/^npc-/,'')))).sort((a,b)=>b.id.length-a.id.length)[0]
 // it: the placed NPC or teleport point; null when it is let go
 function lineUp(it){lined=it}
 function guide(){
  const it=!isPlaying()&&lined&&!getLayout().npcs.includes(lined)?lined:null,r=it&&ownerOf(it),key=it&&(models[r?.characterId]?r.characterId:'')
  for(const [k,a] of guides)a.holder.visible=!!it&&k===key&&!!a.body
  if(!it)return
  let a=guides.get(key)
  if(!a){
   guides.set(key,a={holder:new T.Group(),body:null,opacity:1})
   a.holder.name='NPC guide '+key;a.holder.visible=false;a.holder.userData.capsule=true;scene.add(a.holder)
   const wear=b=>{a.body=b;b.root.traverse(o=>{o.userData.capsule=true});a.holder.add(b.root)}
   if(key)models[key].load().then(wear).catch(e=>{console.error('NPC',key,e);wear(standIn())});else wear(standIn())
  }
  if(!a.body)return
  a.body.locomotion.reset(rad(it.yaw||0));a.body.locomotion.update(0,{})
  a.body.root.scale.setScalar(r&&placed(r.id)?.scale||1);a.body.root.rotation.y=a.body.locomotion.yaw
  setOpacity(a,GUIDE);a.holder.position.set(it.x,it.y,it.z);a.holder.visible=true
 }
 function update(dt){
  const w=getWalker(),list=getLayout().npcs,without=skip?.()
  if(!w?.grid)return
  dt=Math.min(dt,.08);guide()
  for(const a of [...actors.values()])if(!list.some(it=>it.id===a.id))drop(a)
  for(const it of list){
   const a=actorFor(it)
   if(!a.body)continue
   a.body.root.scale.setScalar(it.scale||1)
   let o=1
   if(!isPlaying()){
    // Laying out: always shown, standing at its place.
    if(a.started||a.greeted||a.x!==it.x||a.z!==it.z||a.y!==it.y||a.home!==rad(it.yaw||0))rest(a,it)
    if(lined===it)o=GUIDE
    a.body.locomotion.update(o<1?0:dt,{});a.holder.visible=!isHidden()
   }else{
    const post=directed()&&direct.spot(it.storyIds?.[0])||it
    if(a.post!==post)rest(a,it)
    a.holder.visible=onStage(it)&&!(without&&without===a.key)
    if(!a.holder.visible){if(a.stage==='idle'&&a.greeted&&!a.removed)rest(a,it);continue}
    o=a.own=step(a,it,dt)
    if(directed()&&direct.opacity)o*=direct.opacity(it.storyIds?.[0])
    if(o<=0)a.holder.visible=false
   }
   setOpacity(a,o)
   a.holder.position.set(a.x,a.y,a.z);a.body.root.rotation.y=a.body.locomotion.yaw
  }
 }

 // ---- For the walker: whom to walk round, whom to talk to
 function blockers(){
  const r=radius(),list=[]
  if(r>0&&isPlaying())for(const a of actors.values())if(seen(a))list.push({id:a.id,x:a.x,y:a.y,z:a.z,r})
  return list
 }
 const talks=it=>{const id=it.storyIds?.[0];return id?story.records.interactables.filter(r=>r.npcId===id).map(r=>r.id):[]}
 // One interaction per placed NPC with a story bound to it: he is walked up to, wherever he is.
 function talkZone(it){
  const at=()=>actors.get(it.id)||{x:it.x,y:it.y,z:it.z},s=it.scale||1
  const ring=(r,n)=>{const a=at();return Array.from({length:n},(_,i)=>({x:a.x+r*Math.sin(i*2*Math.PI/n),y:a.y,z:a.z+r*Math.cos(i*2*Math.PI/n)}))}
  return {polygon:()=>ring(.45*s,8),height:()=>{const a=at();return [a.y,a.y+1.45*s]},
   points:()=>{const w=getWalker(),all=ring(radius()+.45,12);return all.filter(p=>w.nodeAt(p.x,p.z,p.y)>=0)},
   lookAt:()=>at(),hint:()=>{const a=at();return {x:a.x,y:a.y+1.62*s,z:a.z}}}
 }
 const listen=(it,on)=>{
  const a=actors.get(it.id);if(!a?.body)return
  a.listening=on;a.reply=on&&!!it.replyAction
  const r=recordOf(it)
  if(on){a.again=a.action?.loop?a.action.id:null;if(r?.facePlayer!==false)release(a)}
  else if(a.again&&!a.started){if(!a.action?.loop)a.queue.push({id:a.again,loop:true});a.again=null}
 }
 // Where an NPC is, by the id of its record.
 const where=id=>{const it=placed(id);return it&&(actors.get(it.id)||it)}
 const present=id=>{const it=placed(id);return !!it&&onStage(it)}
 return {update,lineUp,blockers,talks,talkZone,listen,command,settle,where,present,facingYaw,here,onStage,recordOf,nodesOf,placed,
  shown:it=>{const a=actors.get(it.id);return !!a&&seen(a)},
  reset(){for(const it of getLayout().npcs){const a=actors.get(it.id);if(a)rest(a,it)}},
  // Watch one route on its own, whatever the quests say.
  preview(it){const a=actorFor(it);rest(a,it);a.forced=true;return a},
  at:it=>actors.get(it.id),
  // Everybody's body has been loaded.
  ready:()=>getLayout().npcs.every(it=>!!actors.get(it.id)?.body),
  // Back to his place, with his route still before him.
  restart(id){const it=placed(id),a=it&&actors.get(it.id);if(a)rest(a,it)},
  hasModel:key=>!!models[key]}
}
