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
//
// Hurt (setPosture, told by the story): InjuredIdle loops half lying down, InjuredIdle_to_Idle_b gets him up and
// ends on Idle_b frame 1. He cannot walk until he stands.
//
// How he moves is tunable: moveDefaults() holds the curves and numbers, scenes-3d/_shared/holt/Holt-move.json
// overrides them when it exists (built into every page with Holt) and scenes-3d/Holt_Field edits them live.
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

// ---- Movement curves -------------------------------------------------------------------
// A curve is {points:[[x,y],...],smooth}: straight lines between the points, or a rounded line that never
// swings past them. Outside the points the end values hold. Speeds in m/s, turning in degrees a second.
function moveDefaults([VW,VF,VJ]){
 const flat=(y,x)=>({points:[[0,y],[x,y]],smooth:false})
 return {version:1,
  stick:{points:[[0,.55],[.55,VW],[.8,VF],[1,VJ]],smooth:false},   // stick depth -> ground speed
  keyPush:.55,                                                       // keys and clicks have no depth: they walk as if pushed this far
  accel:flat(2.6,VJ),decel:flat(3.2,VJ),                             // at this speed: how fast the speed changes (m/s each second)
  turn:{points:[[VW,9*180/Math.PI],[VJ,5.5*180/Math.PI]],smooth:false},
  start:flat(1,1),stop:flat(1,1),                                    // how far into the start/stop clip -> how fast it plays
  fastSpeed:VJ,standTurn:10*180/Math.PI,startFade:.2,stopFade:.22,startSkip:0,stepWait:.4,deadZone:.18,
  // direct: 1 = no start or stop clips, no build-up: speed and facing are what the stick says, this very frame.
  // easeTime: seconds from standing to a jog; turnTime: seconds for half a turn; poseTime: how long only the pose takes to follow.
  // easeTime, turnTime, jogEase and jogTurn are the stick's; those with Key in the name the same for keys and clicks.
  // pivot, jogPivot: 0 = he runs on while he turns, an arc; 1 = he checks his stride, turns on the spot and sets off again, a corner.
  pivot:0,jogPivot:0,
  direct:0,easeTime:0,keyEase:0,turnTime:0,keyTurn:0,poseTime:.1,
  // Which loop he shows: 0 by speed, 1 walk, 2 fast walk, 3 jog, 4 by the two borders walkTo and fastTo (m/s).
  // gaitSync: 1 = the steps follow the ground speed, 0 = the clip's own tempo. The ...Play factors come on top.
  gaitMode:0,walkTo:(VW+VF)/2,fastTo:(VF+VJ)/2,gaitSync:1,walkPlay:1,fastPlay:1,jogPlay:1,
  // jogOnHold: 1 = he jogs only while L2 / Shift is held, by a stick curve and numbers of its own; without it never.
  jogOnHold:0,jogStick:{points:[[0,0],[.55,2.5],[.75,10.5/3.6],[1,12.5/3.6]],smooth:false},jogEase:0,jogKeyEase:0,jogTurn:0,jogKeyTurn:0,jogBlend:.15}
}
function curveAt({points:p,smooth},x){
 const n=p.length
 if(x<=p[0][0])return p[0][1]
 if(x>=p[n-1][0])return p[n-1][1]
 let i=0;while(x>p[i+1][0])i++
 const slope=k=>(p[k+1][1]-p[k][1])/((p[k+1][0]-p[k][0])||1e-6),w=(p[i+1][0]-p[i][0])||1e-6,u=(x-p[i][0])/w
 if(!smooth||n<3)return p[i][1]+(p[i+1][1]-p[i][1])*u
 const tangent=k=>{
  if(k===0)return slope(0)
  if(k===n-1)return slope(n-2)
  const a=slope(k-1),b=slope(k);return a*b<=0?0:2*a*b/(a+b)
 }
 const a=tangent(i)*w,b=tangent(i+1)*w,u2=u*u,u3=u2*u
 return p[i][1]*(2*u3-3*u2+1)+a*(u3-2*u2+u)+p[i+1][1]*(3*u2-2*u3)+b*(u3-u2)
}
// Whatever is missing or unusable in m keeps its default.
function moveFrom(m,speeds){
 const base=moveDefaults(speeds)
 for(const k in base){
  const d=base[k],v=m?.[k]
  if(typeof d==='number'){if(k!=='version'&&Number.isFinite(v)&&v>=0)base[k]=v}
  else if(Array.isArray(v?.points)){
   const pts=v.points.filter(q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite)).map(q=>[Math.max(0,q[0]),Math.max(0,q[1])]).sort((a,b)=>a[0]-b[0])
   if(pts.length>1)base[k]={points:pts,smooth:!!v.smooth}
  }
 }
 // Saved while one number served both.
 for(const [key,stick] of [['keyEase','easeTime'],['jogKeyEase','jogEase'],['keyTurn','turnTime'],['jogKeyTurn','jogTurn']])if(!Number.isFinite(m?.[key]))base[key]=base[stick]
 return base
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
 let move=moveFrom(meta.move,SPEED)
 const dur=n=>clips[n].duration
 const period=g=>clips[g].period/FPS
 // Every gait has right-foot contact on frame 4, so a shared phase keeps the three loops in step.
 const gaitTime=(g,p)=>(((clips[g].phase0Frame-1)/FPS+p*period(g))%period(g)+period(g))%period(g)
 const phaseOf=(g,frame)=>((((frame-clips[g].phase0Frame)/clips[g].period)%1)+1)%1
 // Footfalls: the frame on which the sole of each foot reaches the ground, measured on the mesh of Holt-game.glb.
 const LAND={Walk2:{right:3.75,left:16},Fast6_v3:{right:3.75,left:14.25},Jog8_v2:{right:4,left:12.5}}
 const landAt=(g,foot)=>(LAND[g][foot]-clips[g].phase0Frame)/clips[g].period
 let steps=0,planted='right',settled=true,drop=0   // steps so far; the foot that came down last; a stop already heard; seconds until a foot caught by a wall is down
 const leftAt=w=>mixOf(w,G.map(g=>landAt(g,'left')))
 function footfall(w){
  const l=leftAt(w)
  if(planted==='right'?phase>=l&&phase<l+.2:phase>=1+mixOf(w,G.map(g=>landAt(g,'right')))||phase<.2){planted=planted==='right'?'left':'right';steps++}
 }
 // Stopping in mid stride: the lifted foot still comes down, unless it had only just left the ground.
 const lifted=w=>(planted==='right'?phase>.9?0:phase:phase-leftAt(w))>=.25
 function setDown(){planted=planted==='right'?'left':'right';steps++}
 function speedAt(n,t){
  const s=clips[n].speed,f=Math.max(0,Math.min(s.length-1,t*FPS)),i=Math.floor(f),k=Math.min(s.length-1,i+1)
  return s[i]+(s[k]-s[i])*(f-i)
 }
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}

 // Stick magnitude -> target ground speed.
 function targetSpeed(d){
  if(!(d.mag>(move.direct?0:.04)))return 0
  if(d.fast&&move.jogOnHold)return Math.max(move.direct?0:.05,curveAt(move.jogStick,Math.min(1,d.mag)))
  if(move.direct)return d.fast?move.fastSpeed:curveAt(move.stick,Math.min(1,d.mag))
  return Math.max(.05,d.fast?move.fastSpeed:curveAt(move.stick,Math.min(1,d.mag)))
 }
 function gaitWeights(v){
  if(v<=VW)return [1,0,0]
  if(v<=VF){const w=(v-VW)/(VF-VW);return [1-w,w,0]}
  const w=Math.min(1,(v-VF)/(VJ-VF));return [0,1-w,w]
 }

 // The loops shown at this speed, as weights; near a border the two neighbours mix for a moment.
 let jogging=false,jogMix=0   // the button, and how far the pose has followed it
 function mixAt(v,jog=jogMix){
  if(!move.jogOnHold)return bySpeed(v)
  const w=bySpeed(v);return [w[0]*(1-jog),(w[1]+w[2])*(1-jog),jog]
 }
 let keyed=false   // keys or a click drive him; kept after they let go, for the way down to standing
 const easeKey=()=>jogging?(keyed?'jogKeyEase':'jogEase'):(keyed?'keyEase':'easeTime'),easing=()=>move[easeKey()]
 const turnKey=()=>jogging?(keyed?'jogKeyTurn':'jogTurn'):(keyed?'keyTurn':'turnTime'),turning=()=>move[turnKey()]
 function followButton(dt,d){
  if(d.mag>0||d.arrive)keyed=!!d.keys
  // While braking for a click target the button no longer counts: the stop was measured with it.
  if(!d.arrive)jogging=!!move.jogOnHold&&!!d.fast
  const to=jogging?1:0;jogMix=state==='idle'||!(move.jogBlend>0)?to:jogMix+Math.max(-dt/move.jogBlend,Math.min(dt/move.jogBlend,to-jogMix))
 }
 function bySpeed(v){
  const m=move.gaitMode;if(m>=1&&m<=3)return [+(m===1),+(m===2),+(m===3)]
  if(m!==4)return gaitWeights(v)
  const past=b=>smooth((v-b)/.12+.5),a=past(move.walkTo),b=past(Math.max(move.walkTo,move.fastTo));return [1-a,a-b,b]
 }
 const mixOf=(w,list)=>w[0]*list[0]+w[1]*list[1]+w[2]*list[2]
 const extra=w=>mixOf(w,[move.walkPlay,move.fastPlay,move.jogPlay])
 const runs=v=>move.jogOnHold?jogMix>.5:move.gaitMode?mixAt(v)[2]>.5:v>=VF+.2   // brakes and starts like a jog
 let tempo=0   // how fast the loop plays, 1 = as animated

 let state='idle',idleName='Idle_b',idleT=0,idleLoops=0
 let clip=null,clipT=0,clipRate=1,phase=0,v=0,yaw=0,fade=null,held=null,waitStop=false
 let shown=0   // direct: the speed the pose shows, a moment behind the real one
 const entries=()=>{
  if(state==='idle')return [[idleName,idleT,1]]
  if(state==='start'||state==='stop'||isDown())return [[clip,clipT,1]]
  if(state==='use')return [[clip,clip==='Use'?clipT%dur('Use'):clipT,1]]
  if(move.direct){
   // Below a walk the stride shrinks into the standing pose and the steps slow down together, so the feet keep up.
   const w=mixAt(shown),k=Math.min(1,Math.sqrt(shown/mixOf(w,SPEED)))
   return [[idleName,idleT,1-k],...G.map((g,i)=>[g,gaitTime(g,phase),w[i]*k])].filter(e=>e[2]>1e-4)
  }
  const w=mixAt(v)
  return G.map((g,i)=>[g,gaitTime(g,phase),w[i]]).filter(e=>e[2]>1e-4)
 }
 // Playback rate for a start/stop clip; a zero reference speed plays it at full rate. Only a jog set
 // faster than the clips plays them faster.
 const clipRateFor=(a,b,lo)=>b>1e-3?Math.max(lo,Math.min(Math.max(1,a/VJ),a/b)):1
 // The body travels as fast as the clip plays, so a hurried start or stop still does not slide.
 // The start ends and the stop begins at the clip's own pace, or the speed would jump.
 // Never past the gait a start leads to, and never faster than he was when the stop began.
 const ceiling=()=>state==='start'?SPEED[G.indexOf(clips[clip].props.to_action)]*clipRate:v
 const pace=()=>{
  const u=clipT/dur(clip),starting=state==='start',k=Math.max(.1,curveAt(starting?move.start:move.stop,u)),edge=smooth((starting?1-u:u)/.15)
  const at=speedAt(clip,clipT)
  return Math.min(clipRate*(1+(k-1)*edge),Math.max(clipRate,at>1e-3?ceiling()/at:Infinity))
 }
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

 // ---- Hurt ----
 const isDown=()=>state==='injured'||state==='rise'
 // 'injured' lies him down at once (the picture is black then), 'rise' gets him up, 'stand' has him up at once.
 // Nothing: the story has let go of him; a rise goes on to its end.
 function setPosture(p){
  if(p==='injured'){
   if(state==='injured'||!clips.InjuredIdle||!clips.InjuredIdle_to_Idle_b)return
   stand();state='injured';clip='InjuredIdle';clipT=0;apply()
  }else if(p==='rise'){
   if(state==='injured'){startFade(.3);state='rise';clip='InjuredIdle_to_Idle_b';clipT=0}   // from any point of the breath
  }else if(state==='injured'||p==='stand'&&state==='rise')stand()
 }
 function downStep(dt){
  clipT+=dt
  if(state==='injured')clipT%=dur(clip)
  else if(clipT>=dur(clip)){idleT=Math.min(clipT-dur(clip),.1);state='idle';idleName='Idle_b';idleLoops=0}
 }

 let stride=1   // how much of the speed is left while he turns
 function pivotStep(dt,off){
  const k=Math.min(1,jogging?move.jogPivot:move.pivot),open=smooth((Math.cos(off)-.26)/.56),to=1-k*(1-open)   // 75 degrees off or more: nothing; under 35: all of it
  stride=state==='move'&&to<stride?Math.max(to,stride-dt/.08):to
 }
 function directStep(dt,d){
  const on=d.mag>0
  if(held&&(!on||d.dirX*held[0]+d.dirZ*held[1]<.8))held=null
  if(state!=='move'){if(state!=='idle')startFade(.1);shown=state==='idle'?0:v;state=state==='idle'?'idle':'move';waitStop=false}
  const vt=held?0:targetSpeed(d),ease=easing(),step=ease>0?VJ/ease*dt:Infinity
  v=vt>v?Math.min(vt,v+step):Math.max(vt,v-step)
  if(on&&!held){
   const want=Math.atan2(d.dirX,d.dirZ),diff=((want-yaw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI,time=turning(),turn=time>0?Math.PI/time*dt:Infinity
   const step=Math.max(-turn,Math.min(turn,diff));yaw+=step
   pivotStep(dt,diff-step)
  }
  if(state==='idle'&&v>0){state='move';phase=.2;planted='right'}   // from the passing pose, the nearest to standing
  if(state==='move'){
   const legs=v*(.5+.5*stride)   // turning on the spot he keeps stepping
   shown=move.poseTime>0?shown+(legs-shown)*(1-Math.exp(-dt*3/move.poseTime)):legs
   const w=mixAt(shown),own=mixOf(w,SPEED),r=legs/own
   tempo=(v>0?move.gaitSync?r<1?Math.sqrt(r):r:1:0)*extra(w)
   phase=(phase+dt*tempo/mixOf(w,G.map(period)))%1
   footfall(w)
   if(v>0){settled=false;drop=0}
   else if(!settled&&shown<.09*own){settled=true;if(lifted(w))setDown()}   // the stride has shrunk to a third: that foot is down
   if(v===0&&shown<.03){state='idle';idleName='Idle_b';idleT=0;idleLoops=0;shown=0}
  }
  idleT=(idleT+dt)%dur(idleName)
  apply()
  return {speed:v*stride,dirX:Math.sin(yaw),dirZ:Math.cos(yaw),state}
 }

 function update(dt,d){
  if(fade){fade.t+=dt;if(fade.t>=fade.d)fade=null}
  if(drop>0&&(drop-=dt)<=0)setDown()
  if(use){
   v=0;useStep(dt);apply()
   return {speed:0,dirX:Math.sin(yaw),dirZ:Math.cos(yaw),state}
  }
  if(isDown()){
   v=0;downStep(dt);apply()
   return {speed:0,dirX:Math.sin(yaw),dirZ:Math.cos(yaw),state}
  }
  followButton(dt,d)
  if(move.direct)return directStep(dt,d)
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
    clip=runs(vt)?'Idle_b_to_Jog8_v2':'Idle_b_to_Walk2'
    startFade(idleName==='Idle_b'&&idleT<.05?Math.min(.05,move.startFade):move.startFade)
    // A gentle push plays the start slower (and travels slower), so it does not overshoot.
    clipRate=Math.min(1,clipRateFor(vt,SPEED[G.indexOf(clips[clip].props.to_action)],.65))
    state='start';clipT=Math.min(move.startSkip,dur(clip)*.6)
   }
  }else if(state==='start'){
   const rate=pace()
   clipT+=dt*rate
   v=Math.min(speedAt(clip,clipT)*rate,Math.max(speedAt(clip,clipT)*clipRate,ceiling()))
   if(vt===0&&clipT<dur(clip)*.4){startFade(.25);state='idle';idleName='Idle_b';idleT=0;v=0}
   else if(clipT>=dur(clip)){
    const p=clips[clip].props,g=p.to_action
    phase=phaseOf(g,p.to_frame);planted='right';v=SPEED[G.indexOf(g)]*clipRate
    if(move.gaitMode||move.jogOnHold)startFade(.2)   // the chosen loop may not be the one this start leads to
    state='move'
   }
  }else if(state==='move'){
   if(vt>0){
    waitStop=false
    const rate=Math.max(.1,curveAt(vt>v?move.accel:move.decel,v))
    v=vt>v?Math.min(vt,v+rate*dt):Math.max(vt,v-rate*dt)
   }else{
    // Brake on the next right-foot contact if it is near, otherwise right away.
    const run=runs(v),stop=run?'Jog8_v2_to_Idle_b':'Walk2_to_Idle_b'
    const ahead=1-phase
    // A click-to-walk arrival brakes at once so it lands on the target.
    if(!waitStop&&(ahead>move.stepWait||d.arrive))waitStop='now'
    else if(!waitStop)waitStop='contact'
    if(waitStop==='now'||phase<.08){
     startFade(waitStop==='now'?move.stopFade:Math.min(.1,move.stopFade));clip=stop;clipT=waitStop==='now'?0:phase*period(run?'Jog8_v2':'Walk2');state='stop';waitStop=false
     clipRate=clipRateFor(v,speedAt(clip,clipT),.6)
    }
   }
   if(state==='move'){
    const w=mixAt(v),cycle=mixOf(w,G.map(period))
    const rate=(!move.gaitSync?1:move.gaitMode||move.jogOnHold?Math.max(.42,v/mixOf(w,SPEED)):v<VW?Math.max(.42,v/VW):Math.max(1,v/VJ))*extra(w)
    tempo=rate
    const before=phase
    phase=(phase+dt*rate/cycle)%1
    footfall(w)
    if(waitStop==='contact'&&phase<before){
     startFade(Math.min(.1,move.stopFade));clip=runs(v)?'Jog8_v2_to_Idle_b':'Walk2_to_Idle_b';clipT=0;state='stop';waitStop=false
     clipRate=clipRateFor(v,speedAt(clip,0),.6)
    }
   }
  }else if(state==='stop'){
   const rate=pace()
   clipT+=dt*rate
   v=Math.min(speedAt(clip,clipT)*rate,Math.max(speedAt(clip,clipT)*clipRate,ceiling()))
   if(vt>0&&clipT<dur(clip)*.7){startFade(.22);state='move';phase=0;planted='left';v=Math.max(v,.6)}
   else if(clipT>=dur(clip)){state='idle';idleName='Idle_b';idleT=0;idleLoops=0;v=0}
  }
  // Face the stick. Turn faster when slow, slower at a jog so the arc stays readable.
  if(d.mag>.04&&!held){
   const want=Math.atan2(d.dirX,d.dirZ)
   let diff=((want-yaw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI
   const turn=(state==='idle'||state==='start'?move.standTurn:curveAt(move.turn,v))*Math.PI/180*dt
   yaw+=Math.max(-turn,Math.min(turn,diff))
  }
  apply()
  return {speed:v,dirX:Math.sin(yaw),dirZ:Math.cos(yaw),state}
 }
 // Walking into a wall: settle into the idle until the stick is released or turned.
 function blocked(){
  if(state==='idle'||isDown())return
  if(state==='move'&&!settled&&lifted(mixAt(move.direct?shown:v)))drop=.15
  settled=true
  startFade(.25);state='idle';idleName='Idle_b';idleT=0;v=0;held=[Math.sin(yaw),Math.cos(yaw)]
 }
 function stopDistance(){
  if(move.direct)return v*stride*Math.max(.02,easing()*v/VJ/2)
  if(state==='stop')return 0
  const run=runs(v)
  // Playing a stop slower also moves slower, so the distance it covers stays the same.
  return clips[run?'Jog8_v2_to_Idle_b':'Walk2_to_Idle_b'].distance
 }
 function setYaw(y){yaw=y}
 // Moved somewhere else at once: stand still there, whatever he was doing. A Use cut short still ends.
 function stand(){
  const done=use?.onDone
  use=null;fade=null;held=null;waitStop=false;settled=true;drop=0;state='idle';idleName='Idle_b';idleT=0;idleLoops=0;v=shown=0
  apply();done?.()
 }
 apply()
 return {update,blocked,stopDistance,setYaw,stand,setPosture,get down(){return isDown()},startUse,get busy(){return !!use},get state(){return state},get speed(){return move.direct?v*stride:v},get yaw(){return yaw},get steps(){return steps},mixer,speeds:{VW,VF,VJ},
  get move(){return move},get using(){return move.direct&&state==='move'?[easeKey(),turnKey()]:[]},   // the numbers that count right now
  setMove(m){move=moveFrom(m,SPEED)},targetSpeed,mixAt,
  // The loop on show: weights of walk, fast walk, jog, its tempo, and how much ground the feet cover for each metre he moves.
  get playing(){
   if(state!=='move'||!(v>0))return null
   const w=mixAt(move.direct?shown:v),own=mixOf(w,SPEED),k=move.direct?Math.min(1,Math.sqrt(shown/own)):1
   return {w,tempo,grip:own*k*tempo/v}
  },
  // How far into the start or stop clip he is, 0 to 1; null while in neither.
  get progress(){return state==='start'||state==='stop'?Math.min(1,clipT/dur(clip)):null}}
}
