// Echo (迴聲), Holt's four-legged companion, for the scene previews (scenes-3d/_shared/echo-avatar.js).
// Loads the game GLB exported by characters-3d/echo-blender/scripts/echo_game_export.py.
// Animation only: Echo walks beside the player on the same baked grid (capsule-walk.js) and can
// play the rummaging take. Nothing here triggers interactions or story.
//
// Clips are in place. Walk belongs to 0.23 m/s and Run to 1.6 m/s; each plays at the rate that
// matches the ground speed, so the feet do not slide. The pair start_use -> use_loop -> End_use
// meets idle_loop exactly; the other joins are cross-faded because no transition takes exist yet.
// Setting off: Idle, about one step of Walk, then Run. Stopping: Run, a short step of Walk, Idle.
// Standing: Idle loops, and after 8 to 12 rounds (10 on average) one round of Idle2, the head
// scratch, takes its place. Both share the first and last pose, so they swap without a fade.
// LookTurn: the head looks back over the left shoulder, blinks twice, the body steps round after it.
// Its last pose is Walk's first one, turned by clips.LookTurn.turn degrees.
async function loadEcho(glbUrl,meta){
 const buffer=await (await fetch(glbUrl)).arrayBuffer()
 const gltf=await new GLTFLoader().parseAsync(buffer,'')
 const root=new T.Group(),model=gltf.scene
 root.name='Echo';root.add(model)
 root.traverse(o=>{
  o.userData.capsule=true
  if(!o.isMesh)return
  o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false
  if(o.material.emissiveMap)o.material.emissiveIntensity=5
 })
 return {root,model,gltf,meta,locomotion:createEchoLocomotion(model,gltf.animations,meta)}
}

function createEchoLocomotion(model,animations,meta){
 const clips=meta.clips,mixer=new T.AnimationMixer(model),act={}
 for(const clip of animations){
  const a=mixer.clipAction(clip)
  a.setLoop(T.LoopRepeat,Infinity);a.timeScale=0;a.setEffectiveWeight(0);a.play();act[clip.name]=a
 }
 const WALK=clips.Walk.speed,RUN=clips.Run.speed,TROT=.5,dur=n=>clips[n].duration
 // PACE: fastest walk. FIRST / HURRY: seconds walked before Run may start.
 // LAST: seconds walked after Run before standing.
 const PACE=.48,FIRST=.45,HURRY=.12,LAST=.4,stride={Walk:WALK*dur('Walk'),Run:RUN*dur('Run')},gait=n=>n in stride
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
 const angle=a=>((a+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI
 let clip='Idle',t=0,v=0,yaw=0,mix=new Map([['Idle',[0,1]]]),fade=null,use=null,look=null,rounds=0,until=8+Math.floor(Math.random()*5),first=0,last=0
 const still=n=>n==='Idle'||n==='Idle2'||n==='idle_loop'
 // Walk moves one paw after another, Run the front pair and then the hind pair, so equal progress
 // means different paws. meet[a][i] is the moment of the other gait whose paws are nearest to a's.
 const meet=(()=>{
  const N=26,paws=['PawForeL','PawForeR','PawHindL','PawHindR'].map(n=>model.getObjectByName(n)),out={Walk:[],Run:[]}
  if(paws.some(p=>!p))return null
  const at=n=>Array.from({length:N},(_,i)=>{
   for(const k in act)act[k].setEffectiveWeight(k===n?1:0)
   act[n].time=i/N*dur(n);mixer.update(0);model.updateMatrixWorld(true)
   return paws.map(p=>model.worldToLocal(p.getWorldPosition(new T.Vector3())))
  })
  const pose={Walk:at('Walk'),Run:at('Run')}
  for(const [a,b] of [['Walk','Run'],['Run','Walk']])for(const p of pose[a]){
   const cost=pose[b].map(q=>q.reduce((sum,v,i)=>sum+v.distanceToSquared(p[i]),0))
   out[a].push(cost.indexOf(Math.min(...cost))/N)
  }
  return out
 })()
 // The outgoing pose is frozen as it was; the incoming clip plays on underneath. Between Walk and
 // Run both keep stepping in time with each other.
 function play(name,seconds,at=0){
  fade={from:new Map([...mix].map(([n,e])=>[n,[...e]])),t:0,d:seconds,both:gait(name)&&gait(clip)};clip=name;t=at
 }
 // Cycles per second for the ground speed: the stride grows or shrinks along with the fade.
 function cadence(){
  let long=stride[clip]
  if(fade?.both){const f=smooth(fade.t/fade.d);long=0;let w=0
   for(const [n,[,k]] of fade.from)if(gait(n)){long+=stride[n]*k*(1-f);w+=k*(1-f)}
   long=(long+stride[clip]*f)/(w+f)
  }
  return Math.max(clip==='Walk'?.5:.65,Math.min(3.2,v/long))
 }
 function apply(dt){
  mix=new Map()
  if(fade){
   fade.t+=dt;const f=smooth(fade.t/fade.d)
   for(const [n,[at,w]] of fade.from)if(n!==clip)mix.set(n,[at,w*(1-f)])
   const same=fade.from.get(clip);mix.set(clip,[t,f+(same?same[1]*(1-f):0)])
   if(f>=1)fade=null
  }else mix.set(clip,[t,1])
  for(const n in act){
   const e=mix.get(n)
   act[n].setEffectiveWeight(e?e[1]:0)
   if(e)act[n].time=Math.min(e[0],dur(n)-1e-4)
  }
  mixer.update(0)
 }
 function turn(want,rate,dt){
  const d=angle(want-yaw),s=Math.min(1,Math.abs(d)/.5)*rate*dt+.002
  yaw+=Math.max(-s,Math.min(s,d));return Math.abs(d)
 }
 // d: {yaw (heading wanted), speed (m/s), hurry, gait ('walk' never breaks into a run)}
 function update(dt,d={}){
  if(look){
   v=0;t+=dt
   if(t<dur('LookTurn')){apply(dt);return v}
   // Now the heading itself is turned and the walk begins at its first pose.
   t-=dur('LookTurn');clip='Walk';fade=null;yaw=angle(yaw+clips.LookTurn.turn*Math.PI/180);first=FIRST;last=0
   const done=look.onDone;look=null;done?.();apply(0);return v
  }
  if(use){
   v=0;t+=dt
   if(use.phase==='turn'){
    t%=dur(clip)
    if(turn(use.yaw,5,dt)<.03){yaw=use.yaw;use.phase='play';play('start_use',.25);use.onStart?.()}
   }else if(clip==='start_use'&&t>=dur(clip)){t-=dur(clip);clip='use_loop'}
   else if(clip==='use_loop'&&t>=dur(clip)*use.loops){t-=dur(clip)*use.loops;clip='End_use'}
   else if(clip==='End_use'&&t>=dur(clip)){
    t-=dur(clip);clip='idle_loop';const done=use.onDone;use=null;done?.()
   }
   const at=t;if(clip==='use_loop')t%=dur(clip)
   apply(dt);t=at
   return v
  }
  const want=d.speed||0
  // d.hurry: out of the way or far behind, so hardly any walking first.
  if(still(clip))first=FIRST
  first=Math.min(first-(clip==='Walk'?dt:0),d.hurry?HURRY:FIRST)
  last=clip==='Walk'?last-dt:0
  const top=last>0?Math.max(want,.38):clip!=='Run'&&first>0&&d.gait!=='walk'?Math.min(want,PACE):want
  v=top>v?Math.min(top,v+(clip==='Run'||d.hurry?3.2:2)*dt):Math.max(top,v-(clip==='Walk'?1.6:4)*dt)
  if(Number.isFinite(d.yaw))turn(d.yaw,v>.05?6.5:3.6,dt)
  const next=v<.03&&want<.03?(still(clip)?clip:'Idle'):d.gait==='walk'||v<(clip!=='Run'?TROT:want<PACE?PACE:TROT*.7)?'Walk':'Run'
  if(next!==clip){
   const both=gait(next)&&gait(clip),i=Math.floor(t/dur(clip)*26)%26
   play(next,both?.3:next==='Idle'?.3:clip==='Idle2'?.34:.22,both&&meet?meet[clip][i]*dur(next):0)
   if(both&&next==='Walk')last=LAST
  }
  const beat=gait(clip)?cadence()*dt:0
  if(fade?.both)for(const [n,e] of fade.from)if(gait(n))e[0]=(e[0]+beat*dur(n))%dur(n)
  t+=gait(clip)?beat*dur(clip):dt
  if(t>=dur(clip)){
   t%=dur(clip)
   if(clip==='idle_loop')play('Idle',.5)
   else if(clip==='Idle2'){clip='Idle';rounds=0;until=8+Math.floor(Math.random()*5)}
   else if(clip==='Idle'&&act.Idle2&&++rounds>=until)clip='Idle2'
  }
  apply(dt)
  return v
 }
 // o: {yaw, loops, onStart, onDone}
 function startUse(o={}){
  if(use||look)return false
  use={phase:'turn',yaw:Number.isFinite(o.yaw)?o.yaw:yaw,loops:Math.max(1,o.loops===Infinity?o.loops:Math.round(o.loops||2)),onStart:o.onStart,onDone:o.onDone}
  return true
 }
 // Leave an endless Use at the end of the round being played.
 function endUse(){
  if(use?.phase==='turn')use=null
  else if(use&&clip!=='End_use')use.loops=Math.min(use.loops,clip==='use_loop'?Math.max(1,Math.ceil(t/dur(clip))):1)
 }
 function reset(y=yaw){use=look=fade=null;clip='Idle';t=v=0;yaw=y;apply(0)}
 // Look back over the left shoulder and turn round. onDone is called when Echo is ready to walk
 // off that way: give a speed from then on, or it settles into Idle.
 function lookTurn(onDone){
  if(use||look||!act.LookTurn)return false
  look={onDone};play('LookTurn',clip==='Idle'&&t<.02?.01:.2);return true
 }
 apply(0)
 return {update,startUse,endUse,lookTurn,reset,scratch(){until=0},setYaw(y){yaw=y},halt(){v=last=0},get yaw(){return yaw},get speed(){return v},get busy(){return !!(use||look)},get clip(){return clip},mixer}
}

// Keeps Echo beside the walker's avatar. send(x,z,yaw) goes to a spot instead and stays there
// until follow() is called.
function installEchoCompanion(walker,echo){
 const actor=new T.Group(),feet=actor.position,L=echo.locomotion
 actor.name='Echo companion';actor.userData.capsule=true;actor.add(echo.root);actor.visible=false;scene.add(actor)
 const GAP=.95 // closest the two bodies come, centre to centre
 let ground=0,placed=false,path=[],goal=null,task=null,plan=0,side=1,going=false,last=null,lead=0,around=0,stuck=0,wait=0
 const angle=a=>((a+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI
 // Speed on the way to a standing spot: the last stretch is walked.
 const arrive=left=>Math.min(1.5,left>.38?.47+(left-.38)*2.8:.3+left*.45)
 function put(x,z,y,yaw){
  const node=walker.nearest(x,z,y,3)
  if(node<0)return false
  const p=walker.centre(node);feet.set(p.x,p.y,p.z);ground=p.y;path=[];placed=actor.visible=true
  if(Number.isFinite(yaw))L.setYaw(yaw)
  return true
 }
 // Beside and a little behind the player; the other side when that one is blocked.
 function slot(){
  const h=walker.feet,a=walker.avatar.locomotion.yaw,fx=Math.sin(a),fz=Math.cos(a);let far=null
  for(const s of [side,-side])for(const [b,w] of [[.45,1.05],[1.25,.45]]){
   const x=h.x-fx*b+fz*w*s,z=h.z-fz*b-fx*w*s,node=walker.nodeAt(x,z,h.y)
   if(node>=0){side=s;return {x,z,y:walker.grid.H[node]}}
  }
  return far||{x:h.x-fx*1.2,z:h.z-fz*1.2,y:h.y}
 }
 function reroute(){
  const node=walker.nearest(goal.x,goal.z,goal.y??ground,.8)
  path=node<0?[]:walker.route({x:feet.x,z:feet.z,y:ground},node)
 }
 function step(x,z){
  const node=walker.nodeAt(x,z,ground)
  if(node<0)return false
  const h=walker.feet,now=Math.hypot(feet.x-h.x,feet.z-h.z),then=Math.hypot(x-h.x,z-h.z)
  if(then<GAP&&then<now)return false
  feet.x=x;feet.z=z;ground=walker.grid.H[node];return true
 }
 // Round the player when he stands in the way, keeping to the side first chosen.
 function skirt(want,s){
  const h=walker.feet,rx=feet.x-h.x,rz=feet.z-h.z,d=Math.hypot(rx,rz)
  if(d>GAP+.08){around=0;return false}
  if(!around)around=Math.sign(-rz*Math.sin(want)+rx*Math.cos(want))||1
  for(const a of [around,-around])if(step(feet.x-rz/d*a*s+rx/d*s*.1,feet.z+rx/d*a*s+rz/d*s*.1)){around=a;return true}
  return false
 }
 function update(dt){
  if(!walker.grid||!walker.avatar)return
  if(!walker.live()){actor.visible=placed&&location.hash!=='#free';return}
  actor.visible=placed
  dt=Math.min(dt,.08)
  const h=walker.feet
  if(!placed){const s=slot();if(!put(s.x,s.z,s.y,walker.avatar.locomotion.yaw))return}
  // The player was moved somewhere else at once: go along.
  if(last&&Math.hypot(h.x-last.x,h.z-last.z)>1.5&&!task){const s=slot();put(s.x,s.z,s.y)}
  last={x:h.x,z:h.z}
  const hv=walker.avatar.locomotion.speed;lead+=(hv-lead)*Math.min(1,dt*4)
  if(L.busy){L.update(dt)}
  else{
   goal=task||slot()
   const off=Math.hypot(goal.x-feet.x,goal.z-feet.z)
   if(task){if(off<.06)going=false}
   else if(going?hv<.05&&(off<.06||off<.35&&Math.cos(Math.atan2(goal.x-feet.x,goal.z-feet.z)-L.yaw)<.3):off>(hv>.05?.3:1.1))going=!going
   if((plan-=dt)<=0&&going){plan=.3;reroute()}
   // Between two plans the end of the route moves along with the goal, for a straight, even run.
   if(going&&path.length){
    const from=path.length>1?path[path.length-2]:{x:feet.x,z:feet.z,y:ground},to={x:goal.x,z:goal.z,y:goal.y??ground}
    if(walker.nodeAt(to.x,to.z,to.y)>=0&&walker.visible(from,to))path[path.length-1]=to
   }
   let speed=0,want,hurry=false
   wait-=dt
   if(wait<=0&&going&&path.length){
    // Cut a corner only when the next stretch is really open from here.
    while(path.length>1){
     const near=Math.hypot(path[0].x-feet.x,path[0].z-feet.z)
     if(near<.02||near<.14&&walker.visible({x:feet.x,z:feet.z,y:ground},path[1]))path.shift();else break
    }
    const p=path[0],dx=p.x-feet.x,dz=p.z-feet.z,d=Math.hypot(dx,dz)
    let left=d;for(let i=1;i<path.length;i++)left+=Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z)
    want=d>.02?Math.atan2(dx,dz):undefined
    // Match the player's pace, a little faster when left behind; ease into a standing spot.
    speed=task?arrive(left):Math.max(0,Math.min(2.3,lead+Math.min(left>1.2?1:.35,(left-.15)*1.1)))
    if(hv<.05&&!task)speed=arrive(left)
    // A small move is walked all the way.
    if((hv<.05||task||walker.ahead>0)&&left+walker.ahead<.8&&L.clip!=='Run')speed=Math.min(speed,.48)
    hurry=left>2&&!task
    if(want!==undefined)speed*=Math.max(.15,Math.cos(Math.min(1.5,Math.abs(angle(want-L.yaw)))))
    if(task&&left<.06){going=false;path=[]}
   }else if(task&&Number.isFinite(task.yaw))want=task.yaw
   // The player walks straight at Echo: step aside, off his line.
   const rx=feet.x-h.x,rz=feet.z-h.z,gap=Math.hypot(rx,rz)
   let aside=false
   if(!task&&gap<GAP-.05&&hv>.3){
    const a=walker.avatar.locomotion.yaw,fx=Math.sin(a),fz=Math.cos(a)
    if(rx*fx+rz*fz>-.1){
     // To the nearer side, a little forward; else the other side, else straight on. Cornered: stand.
     const k=Math.sign(rx*fz-rz*fx)||1
     want=undefined;speed=0;aside=hurry=true
     for(const [j,on] of [[k,.35],[k,1.6],[-k,.35],[-k,1.6],[0,1]]){
      const x=fz*j+fx*on,z=-fx*j+fz*on,l=Math.hypot(x,z)*3.3
      if([.25,.6,1].every(q=>walker.nodeAt(feet.x+x/l*q,feet.z+z/l*q,ground)>=0)&&Math.hypot(rx+x/l*.25,rz+z/l*.25)>=gap){want=Math.atan2(x,z);speed=1.9;break}
     }
     if(want===undefined)L.halt()
    }
   }
   const v=L.update(dt,{yaw:want,speed,hurry})
   if(aside&&want!==undefined){const s=Math.max(v,1.1)*dt;step(feet.x+Math.sin(want)*s,feet.z+Math.cos(want)*s)||L.halt()}
   // Slowing down after the last point: the body rolls on with the steps.
   if(!aside&&!going&&v>0)step(feet.x+Math.sin(L.yaw)*v*dt,feet.z+Math.cos(L.yaw)*v*dt)||L.halt()
   if(!aside&&v>0&&want!==undefined&&going&&path.length){
    const bx=feet.x,bz=feet.z
    const n=Math.ceil(dt/.012),s=Math.min(v*dt,Math.hypot(path[0].x-feet.x,path[0].z-feet.z)+.01)/n
    for(let i=0;i<n;i++){
     // Move the way the body points while it can, else along the route, else slide.
     const near=Math.abs(angle(want-L.yaw))<.9,a=near&&!(task&&path.length<2)?L.yaw:want,x=Math.sin(a)*s,z=Math.cos(a)*s
     step(feet.x+x,feet.z+z)||step(feet.x+Math.sin(want)*s,feet.z+Math.cos(want)*s)||skirt(want,s)||step(feet.x+x,feet.z)||step(feet.x,feet.z+z)
    }
    // No way through: stand and look for another way in a moment, never run on the spot.
    stuck=Math.hypot(feet.x-bx,feet.z-bz)<v*dt*.3?stuck+dt:0
    if(stuck>.12){stuck=0;L.halt();wait=.7;plan=0;around=0;if(!task&&hv<.05&&off<.5)going=false}
   }
   if(task&&!going&&L.speed<.02&&(!Number.isFinite(task.yaw)||Math.abs(angle(task.yaw-L.yaw))<.05)){const done=task.done;task.done=null;done?.()}
  }
  feet.y+=(ground-feet.y)*Math.min(1,dt*18)
  echo.root.rotation.y=L.yaw
 }
 function join(){const s=slot();return put(s.x,s.z,s.y,walker.avatar.locomotion.yaw)}
 return {update,put,join,feet,root:actor,locomotion:L,
  send(x,z,yaw,done){task={x,z,y:ground,yaw,done};going=true;plan=0},
  follow(){task=null;plan=0},
  use(o){return L.startUse(o)},
  get placed(){return placed}}
}
