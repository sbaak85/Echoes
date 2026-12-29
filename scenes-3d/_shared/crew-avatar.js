// The crew of the 伊薩卡號 as NPCs with a real body (scenes-3d/_shared/crew-avatar.js).
// Loads a game GLB exported by characters-3d/crew-blender/crew_game_export.py and gives it the
// locomotion interface scene-npc3d.js expects. Needs GLTFLoader, which holt-avatar.js imports.
//
// Clips are in place. Walk belongs to 1.33 m/s and Jog to 2.22 m/s. NPCs walk slower than that, so the
// stride shrinks into the standing pose and the steps slow down together: the feet cover the ground he moves.
// Turning on the spot shuffles the feet a little instead of sliding them round.
async function loadCrew({glb,meta}){
 const gltf=await new GLTFLoader().parseAsync(await (await fetch(glb)).arrayBuffer(),''),root=new T.Group(),model=gltf.scene
 root.name=meta.who;root.add(model)
 model.traverse(o=>{
  if(!o.isMesh)return
  o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false
  // Strands are cut out instead of blended, so they sort correctly and cast clean shadows.
  if(o.material.transparent&&o.material.map)Object.assign(o.material,{transparent:false,alphaTest:.5,depthWrite:true,needsUpdate:true})
 })
 return {root,model,gltf,meta,locomotion:createCrewLocomotion(model,gltf.animations,meta)}
}
// {characterId:{load}} for scene-npc3d.js, from what the build put in SCENE3D.crew
const crewModels=crew=>Object.fromEntries(Object.entries(crew).map(([id,files])=>[id,{load:()=>loadCrew(files)}]))

function createCrewLocomotion(model,animations,meta){
 const clips=meta.clips,mixer=new T.AnimationMixer(model),act={},dur=n=>clips[n].duration
 for(const clip of animations){
  const a=mixer.clipAction(clip);a.setLoop(T.LoopRepeat,Infinity);a.timeScale=0;a.setEffectiveWeight(0);a.play();act[clip.name]=a
 }
 const WALK=clips.Walk.speed,JOG=clips.Jog.speed,TURN=5
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)},angle=a=>((a+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI
 let idle='Idle_b',idleT=0,rounds=0,until=2+Math.floor(Math.random()*3)   // the hand-lifting idle now and then
 let v=0,yaw=0,phase=0,step=0,run=0,use=null,look=null,fade=0,mix=[]
 const clear=()=>{use=look=null;fade=0;v=step=run=0}
 // Standing: which idle, how far. Both share the first and last pose, so they swap without a fade.
 function stand(dt){
  idleT+=dt
  if(idleT<dur(idle))return
  idleT%=dur(idle)
  if(idle==='Idle_a'){idle='Idle_b';rounds=0;until=2+Math.floor(Math.random()*3)}else if(++rounds>=until)idle='Idle_a'
 }
 function apply(){
  const now=new Map(),add=(n,t,w)=>{if(w>1e-4){const e=now.get(n);now.set(n,[t,w+(e?e[1]:0)])}}
  const busy=use&&use.clip?1-smooth(fade):0   // the entry into Use fades; its clips meet exactly
  if(use?.clip)add(use.clip,use.t%dur(use.clip),1-busy)
  const left=use?.clip?busy:1
  add(idle,idleT,left*(1-step));add('Walk',phase*dur('Walk'),left*step*(1-run));add('Jog',phase*dur('Jog'),left*step*run)
  for(const n in act){const e=now.get(n);act[n].setEffectiveWeight(e?e[1]:0);if(e)act[n].time=Math.min(e[0],dur(n)-1e-4)}
  mixer.update(0);mix=now
 }
 function turn(want,rate,dt){
  const d=angle(want-yaw),s=Math.min(1,Math.abs(d)/.5)*rate*dt+.002
  yaw+=Math.max(-s,Math.min(s,d));return Math.abs(d)
 }
 // How much of a stride he shows and the beat of the steps, for this ground speed or this turn.
 function legs(dt,turning){
  run+=Math.max(-dt*4,Math.min(dt*4,(v>1.6?1:0)-run))
  const own=WALK+(JOG-WALK)*run,goal=Math.max(Math.min(1,Math.sqrt(v/own)),turning?.3:0)
  step+=Math.max(-dt*4,Math.min(dt*5,goal-step));if(goal===0&&step<.02)step=0
  const beat=v>.02?v/(own*Math.max(.25,step)):step>0?.8:0
  phase=step>0?(phase+dt*Math.min(1.6,beat)/(dur('Walk')+(dur('Jog')-dur('Walk'))*run))%1:0
 }
 // d: {yaw (heading wanted), speed (m/s)}
 function update(dt,d={}){
  if(look){
   v=0;stand(dt);const far=turn(look.yaw,3,dt);legs(dt,far>.1)
   if(far<.03){yaw=look.yaw;const done=look.done;look=null;done?.()}
   apply();return 0
  }
  if(use){
   v=0
   if(!use.clip){
    stand(dt);const far=turn(use.yaw,TURN,dt);legs(dt,far>.1)
    if(far<.03&&step<.05){yaw=use.yaw;Object.assign(use,{clip:'Idle_to_Use',t:0});fade=0;step=0;use.onStart?.()}
   }else{
    use.t+=dt;fade=Math.min(1,fade+dt/.3)
    if(use.clip==='Idle_to_Use'&&use.t>=dur(use.clip)){use.t-=dur(use.clip);use.clip='Use'}
    if(use.clip==='Use'&&use.t>=dur('Use')*use.loops){use.t-=dur('Use')*use.loops;use.clip='Use_to_Idle'}
    if(use.clip==='Use_to_Idle'&&use.t>=dur(use.clip)){idle='Idle_b';idleT=Math.min(.1,use.t-dur(use.clip));const done=use.onDone;use=null;done?.()}
   }
   apply();return 0
  }
  const want=d.speed||0;v=want>v?Math.min(want,v+2.4*dt):Math.max(want,v-3*dt)
  const far=Number.isFinite(d.yaw)?turn(d.yaw,v>.05?6.5:TURN,dt):0
  stand(dt);legs(dt,far>.1);apply();return v
 }
 apply()
 return {update,
  // o: {yaw, loops (Infinity: until endUse), onStart, onDone}
  startUse(o={}){if(use||look)return false;use={yaw:Number.isFinite(o.yaw)?o.yaw:yaw,loops:Math.max(1,o.loops||1),onStart:o.onStart,onDone:o.onDone,clip:null,t:0};return true},
  // Leave an endless Use at the end of the round being played.
  endUse(){if(use&&!use.clip)use=null;else if(use&&use.clip!=='Use_to_Idle')use.loops=Math.min(use.loops,use.clip==='Use'?Math.max(1,Math.ceil(use.t/dur('Use'))):1)},
  lookTurn(done){if(use||look)return false;look={yaw:angle(yaw+Math.PI*.75),done};return true},
  reset(y=yaw){clear();yaw=y;idle='Idle_b';idleT=0;apply()},setYaw(y){yaw=y},halt(){v=0},
  get yaw(){return yaw},get speed(){return v},get busy(){return !!(use||look)},get playing(){return Object.fromEntries([...mix].map(([n,[t,w]])=>[n,[+t.toFixed(2),+w.toFixed(2)]]))}}
}
