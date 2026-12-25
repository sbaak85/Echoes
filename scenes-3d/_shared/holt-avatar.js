// Holt, the 3D player character, for the scene previews (scenes-3d/_shared/holt-avatar.js).
// Loads the game GLB exported by characters-3d/holt-blender/scripts/holt_game_export.py and drives
// its in-place clips. The capsule walker (capsule-walk.js) still owns collision and path finding;
// this module decides how fast the body travels and which pose it shows.
//
// Speed comes from how far the stick is pushed: walk (4.8 km/h) -> fast walk (6) -> jog (8),
// blended continuously with the three loops kept in step. Holding L2 / Shift jogs at once:
// from a standstill it plays the run start instead of the walk start. The start and stop clips
// carry the ground speed measured from the planted sole, so the feet do not slide.
//
// Use (an interaction): turn to face the target, then Idle_to_Use -> Use (whole loops) -> Use_to_Idle.
// The clips meet exactly (Idle_b frame 1 = Idle_to_Use start, Use loop seam = both ends), so only
// the entry from the idle fades. Movement is locked until Use_to_Idle has finished.
import {GLTFLoader} from 'gltf-loader'

async function loadHolt(glbUrl,meta){
 const buffer=await (await fetch(glbUrl)).arrayBuffer()
 const gltf=await new GLTFLoader().parseAsync(buffer,'')
 const root=new T.Group(),model=gltf.scene
 root.name='Holt';root.add(model)
 model.traverse(o=>{
  if(!o.isMesh)return
  o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false
  for(const m of Array.isArray(o.material)?o.material:[o.material]){
   // Blender's hashed transparency arrives as blending; cut it out instead so the hair and
   // lashes sort correctly and cast clean shadows.
   if(m.transparent&&m.map){m.transparent=false;m.alphaTest=.5;m.depthWrite=true}
   m.needsUpdate=true
  }
 })
 return {root,model,gltf,locomotion:createLocomotion(model,gltf.animations,meta)}
}

function createLocomotion(model,animations,meta){
 const FPS=meta.fps||24,clips=meta.clips
 const mixer=new T.AnimationMixer(model),act={}
 for(const clip of animations){
  if(!clips[clip.name])continue
  const a=mixer.clipAction(clip)
  a.setLoop(T.LoopRepeat,Infinity);a.timeScale=0;a.enabled=true;a.setEffectiveWeight(0);a.play()
  act[clip.name]=a
 }
 const G=['Walk2','Fast6_v3','Jog8_v2'],SPEED=G.map(g=>clips[g].avgSpeed)
 const [VW,VF,VJ]=SPEED
 const dur=n=>clips[n].duration
 const period=g=>clips[g].period/FPS
 // Every gait has right-foot contact on frame 4, so a shared phase keeps the three loops in step.
 const gaitTime=(g,p)=>(((clips[g].phase0Frame-1)/FPS+p*period(g))%period(g)+period(g))%period(g)
 const phaseOf=(g,frame)=>((((frame-clips[g].phase0Frame)/clips[g].period)%1)+1)%1
 function speedAt(n,t){
  const s=clips[n].speed,f=Math.max(0,Math.min(s.length-1,t*FPS)),i=Math.floor(f),k=Math.min(s.length-1,i+1)
  return s[i]+(s[k]-s[i])*(f-i)
 }
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}

 // Stick magnitude -> target ground speed.
 function targetSpeed(d){
  if(!(d.mag>.04))return 0
  if(d.fast)return VJ
  const m=d.mag
  if(m<=.55)return .55+(VW-.55)*m/.55
  if(m<=.8)return VW+(VF-VW)*(m-.55)/.25
  return VF+(VJ-VF)*Math.min(1,(m-.8)/.2)
 }
 function gaitWeights(v){
  if(v<=VW)return [1,0,0]
  if(v<=VF){const w=(v-VW)/(VF-VW);return [1-w,w,0]}
  const w=Math.min(1,(v-VF)/(VJ-VF));return [0,1-w,w]
 }

 let state='idle',idleName='Idle_b',idleT=0,idleLoops=0
 let clip=null,clipT=0,clipRate=1,phase=0,v=0,yaw=0,fade=null,held=null,waitStop=false
 const entries=()=>{
  if(state==='idle')return [[idleName,idleT,1]]
  if(state==='start'||state==='stop')return [[clip,clipT,1]]
  if(state==='use')return [[clip,clip==='Use'?clipT%dur('Use'):clipT,1]]
  const w=gaitWeights(v)
  return G.map((g,i)=>[g,gaitTime(g,phase),w[i]]).filter(e=>e[2]>1e-4)
 }
 // Playback rate for a start/stop clip; a zero reference speed plays it at full rate.
 const clipRateFor=(a,b,lo)=>b>1e-3?Math.max(lo,Math.min(1,a/b)):1
 function startFade(seconds){fade={from:entries(),t:0,d:seconds}}
 function apply(){
  const now=entries(),use=new Map()
  let f=1
  if(fade){
   f=smooth(fade.t/fade.d)
   for(const [n,t,w] of fade.from)use.set(n,[t,w*(1-f)])
  }
  for(const [n,t,w] of now){
   const old=use.get(n)
   use.set(n,[t,w*f+(old?old[1]:0)])
  }
  for(const n in act){
   const e=use.get(n),a=act[n]
   if(e&&e[1]>1e-4){a.enabled=true;a.setEffectiveWeight(e[1]);a.time=Math.min(e[0],dur(n)-1e-4)}
   else{a.setEffectiveWeight(0)}
  }
  mixer.update(0)
 }

 // ---- Use ----
 let use=null
 // o: {yaw, loops (whole Use loops, default 1; 0 only turns), onStart, onDone}. Only from the idle.
 function startUse(o={}){
  if(use||state!=='idle')return false
  use={phase:'turn',yaw:Number.isFinite(o.yaw)?o.yaw:yaw,loops:Math.max(0,Math.round(o.loops??1)),onStart:o.onStart,onDone:o.onDone}
  return true
 }
 function useStep(dt){
  if(use.phase==='turn'){
   idleT=(idleT+dt)%dur(idleName)
   const diff=((use.yaw-yaw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI
   const turn=6*dt
   yaw+=Math.max(-turn,Math.min(turn,diff))
   if(Math.abs(diff)<=turn){
    yaw=use.yaw;use.phase='play'
    if(!use.loops){const {onStart,onDone}=use;use=null;onStart?.();onDone?.();return}
    startFade(.3);state='use';clip='Idle_to_Use';clipT=0
    use.onStart?.()
   }
   return
  }
  clipT+=dt
  if(clip==='Idle_to_Use'&&clipT>=dur(clip)){clipT-=dur(clip);clip='Use'}
  if(clip==='Use'&&clipT>=dur('Use')*use.loops){clipT-=dur('Use')*use.loops;clip='Use_to_Idle'}
  if(clip==='Use_to_Idle'&&clipT>=dur(clip)){
   state='idle';idleName='Idle_b';idleT=Math.min(clipT-dur(clip),.1);idleLoops=0
   const done=use.onDone;use=null;done?.()
  }
 }

 function update(dt,d){
  if(fade){fade.t+=dt;if(fade.t>=fade.d)fade=null}
  if(use){
   v=0;useStep(dt);apply()
   return {speed:0,dirX:Math.sin(yaw),dirZ:Math.cos(yaw),state}
  }
  // A wall stopped us: wait until the stick is released or turned away from it.
  if(held&&(!(d.mag>.04)||d.dirX*held[0]+d.dirZ*held[1]<.8))held=null
  const vt=held?0:targetSpeed(d)
  if(state==='idle'){
   idleT+=dt
   if(idleT>=dur(idleName)){
    idleT-=dur(idleName);idleLoops++
    // Mostly the still idle, now and then the one that lifts a hand (both share the loop pose).
    idleName=idleName==='Idle_b'&&idleLoops>=2&&Math.random()<.4?'Idle_a':'Idle_b'
    if(idleName==='Idle_a')idleLoops=0
   }
   v=0
   if(vt>0){
    clip=vt>=VF+.2?'Idle_b_to_Jog8_v2':'Idle_b_to_Walk2'
    startFade(idleName==='Idle_b'&&idleT<.05?.05:.2)
    // A gentle push plays the start slower (and travels slower), so it does not overshoot.
    clipRate=clipRateFor(vt,SPEED[G.indexOf(clips[clip].props.to_action)],.65)
    state='start';clipT=0
   }
  }else if(state==='start'){
   clipT+=dt*clipRate
   v=speedAt(clip,clipT)*clipRate
   if(vt===0&&clipT<dur(clip)*.4){startFade(.25);state='idle';idleName='Idle_b';idleT=0;v=0}
   else if(clipT>=dur(clip)){
    const p=clips[clip].props,g=p.to_action
    phase=phaseOf(g,p.to_frame);v=SPEED[G.indexOf(g)]*clipRate;state='move'
   }
  }else if(state==='move'){
   if(vt>0){
    waitStop=false
    const rate=vt>v?2.6:3.2
    v=vt>v?Math.min(vt,v+rate*dt):Math.max(vt,v-rate*dt)
   }else{
    // Brake on the next right-foot contact if it is near, otherwise right away.
    const run=v>=VF+.2,stop=run?'Jog8_v2_to_Idle_b':'Walk2_to_Idle_b'
    const ahead=1-phase
    // A click-to-walk arrival brakes at once so it lands on the target.
    if(!waitStop&&(ahead>.4||d.arrive))waitStop='now'
    else if(!waitStop)waitStop='contact'
    if(waitStop==='now'||phase<.08){
     startFade(waitStop==='now'?.22:.1);clip=stop;clipT=waitStop==='now'?0:phase*period(run?'Jog8_v2':'Walk2');state='stop';waitStop=false
     clipRate=clipRateFor(v,speedAt(clip,clipT),.6)
    }
   }
   if(state==='move'){
    const w=gaitWeights(v),cycle=w[0]*period('Walk2')+w[1]*period('Fast6_v3')+w[2]*period('Jog8_v2')
    const rate=v<VW?Math.max(.42,v/VW):1
    const before=phase
    phase=(phase+dt*rate/cycle)%1
    if(waitStop==='contact'&&phase<before){
     startFade(.1);clip=v>=VF+.2?'Jog8_v2_to_Idle_b':'Walk2_to_Idle_b';clipT=0;state='stop';waitStop=false
     clipRate=clipRateFor(v,speedAt(clip,0),.6)
    }
   }
  }else if(state==='stop'){
   clipT+=dt*clipRate
   v=speedAt(clip,clipT)*clipRate
   if(vt>0&&clipT<dur(clip)*.7){startFade(.22);state='move';phase=0;v=Math.max(v,.6)}
   else if(clipT>=dur(clip)){state='idle';idleName='Idle_b';idleT=0;idleLoops=0;v=0}
  }
  // Face the stick. Turn faster when slow, slower at a jog so the arc stays readable.
  if(d.mag>.04&&!held){
   const want=Math.atan2(d.dirX,d.dirZ)
   let diff=((want-yaw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI
   const turn=(state==='idle'||state==='start'?10:9-3.5*Math.min(1,Math.max(0,(v-VW)/(VJ-VW))))*dt
   yaw+=Math.max(-turn,Math.min(turn,diff))
  }
  apply()
  return {speed:v,dirX:Math.sin(yaw),dirZ:Math.cos(yaw),state}
 }
 // Walking into a wall: settle into the idle until the stick is released or turned.
 function blocked(){
  if(state==='idle')return
  startFade(.25);state='idle';idleName='Idle_b';idleT=0;v=0;held=[Math.sin(yaw),Math.cos(yaw)]
 }
 function stopDistance(){
  if(state==='stop')return 0
  const run=v>=VF+.2
  // Playing a stop slower also moves slower, so the distance it covers stays the same.
  return clips[run?'Jog8_v2_to_Idle_b':'Walk2_to_Idle_b'].distance
 }
 function setYaw(y){yaw=y}
 // Moved somewhere else at once: stand still there, whatever he was doing. A Use cut short still ends.
 function stand(){
  const done=use?.onDone
  use=null;fade=null;held=null;waitStop=false;state='idle';idleName='Idle_b';idleT=0;idleLoops=0;v=0
  apply();done?.()
 }
 apply()
 return {update,blocked,stopDistance,setYaw,stand,startUse,get busy(){return !!use},get state(){return state},get speed(){return v},get yaw(){return yaw},mixer,speeds:{VW,VF,VJ}}
}
