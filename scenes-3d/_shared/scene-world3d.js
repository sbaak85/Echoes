// A 3D scene as one part of the world (scenes-3d/World). The world page shows the scenes in frames,
// draws the black between them and keeps what the player has done; this file walks Holt out of one
// scene and into the next. A page opened on its own never runs any of it.
//
// Messages from the scene:  ready | exit {to,entry,back,mode,state,after} | shown
//          to the scene:    enter {entry?,state?,after?,open:[scene ids]} | walkIn | sleep
// state: {quest:{id,stage,done,waiting}|null, used:[[record id,times]], taken:[item ids], supplied, view, sound}
const inWorld=window.parent!==window&&new URLSearchParams(location.search).has('world')
// A sleeping scene keeps everything it has but draws nothing: its frame callbacks wait here.
let worldAsleep=false
if(inWorld){
 // Asking for shader logs makes the page wait for the compiler, about a second per scene.
 renderer.debug.checkShaderErrors=false
 const next=window.requestAnimationFrame.bind(window),held=[]
 window.requestAnimationFrame=f=>worldAsleep?held.push(f):next(f)
 window.addEventListener('world-wake',()=>{for(const f of held.splice(0))next(f)})
}
function installSceneWorld({cfg,story,getLayout,getWalker,talk,arrived,recheck,notice}){
 if(!inWorld)return null
 const post=m=>window.parent.postMessage({echoes:true,scene:cfg.sceneId,...m},'*')
 const rad=d=>d*Math.PI/180,walker=()=>getWalker()
 let open=[],busy=true,entering=null
 const pointOf=id=>getLayout().entryPoints.find(p=>p.storyIds?.includes(id))
 const centre=it=>({x:it.polygon.reduce((s,p)=>s+p.x,0)/it.polygon.length,z:it.polygon.reduce((s,p)=>s+p.z,0)/it.polygon.length})
 // Which way is out: from the landing point beside an exit to the exit itself.
 function outward(exit){
  const c=centre(exit),entry=getLayout().entryPoints.map(p=>({p,d:Math.hypot(p.x-c.x,p.z-c.z)})).sort((a,b)=>a.d-b.d)[0]
  const from=entry&&entry.d<4&&entry.d>.2?entry.p:walker().feet,d=Math.hypot(c.x-from.x,c.z-from.z)||1
  return {x:(c.x-from.x)/d,z:(c.z-from.z)/d}
 }
 // The farthest spot straight ahead that can be walked to.
 function ahead(from,dir,reach){
  let best=null
  for(let s=.2;s<=reach+1e-6;s+=.1){
   const x=from.x+dir.x*s,z=from.z+dir.z*s,to=walker().straight(from,{x,z})
   if(to===null)break
   best={x,z,y:to,s}
  }
  return best
 }
 const sound=()=>!!window.sceneAudio?.active
 async function setSoundTo(on){if(sound()!==on)await window.sceneAudio?.set?.(on)}
 function state(){
  const c=camera.position.clone().sub(controls.target).normalize()
  return {...story.save(),view:{dir:c.toArray(),zoom:camera.zoom/walker().walkZoom},sound:sound()}
 }
 function look(v){
  if(!v)return
  const reach=camera.position.distanceTo(controls.target)
  camera.position.copy(controls.target).add(new T.Vector3(...v.dir).multiplyScalar(reach))
  camera.zoom=Math.max(controls.minZoom,Math.min(controls.maxZoom,walker().walkZoom*v.zoom));camera.updateProjectionMatrix();controls.update()
 }
 // Out: true when the world takes it from here.
 function leave(it,r){
  if(!open.includes(r.targetSceneId))return false
  busy=true
  const to=ahead(walker().feet,outward(it),3)
  if(to)walker().march(to.x,to.z,to.y)
  const c=centre(it),back=getLayout().entryPoints.map(p=>({p,d:Math.hypot(p.x-c.x,p.z-c.z)})).sort((a,b)=>a.d-b.d)[0]
  post({type:'exit',back:back?.p.storyIds?.[0],to:r.targetSceneId,entry:r.targetEntryPointId,mode:r.transitionMode,state:state(),
   after:(r.completionDialogue?.lines||[]).some(l=>l.text?.trim())?{title:r.label,lines:r.completionDialogue.lines}:null})
  return true
 }
 // In: stand in the way in, a step or two before the landing point, framed on that point.
 function enter(m){
  open=m.open||[];busy=true;worldAsleep=false;window.dispatchEvent(new Event('world-wake'))
  if(m.state)story.restore(m.state)
  const p=m.entry&&pointOf(m.entry),w=walker()
  if(m.entry&&!p)console.warn('[world] entry point not placed:',m.entry)
  if(p)w.place(p.x,p.z,p.y,rad(p.yaw||0));else w.reset(),w.recenter()
  look(m.state?.view);setSoundTo(!!m.state?.sound)
  entering=null
  if(p){
   const exit=getLayout().connections.map(it=>{const c=centre(it);return {it,d:Math.hypot(c.x-p.x,c.z-p.z)}}).sort((a,b)=>a.d-b.d)[0]
   const back=exit&&exit.d<4?ahead(p,outward(exit.it),1.6):null
   if(back&&back.s>=.5){w.place(back.x,back.z,back.y,Math.atan2(p.x-back.x,p.z-back.z),false);entering={p}}
  }
  entering={...entering,after:m.after}
  recheck()
  // Two frames, so that what the black uncovers is already the new place.
  requestAnimationFrame(()=>requestAnimationFrame(()=>post({type:'shown'})))
 }
 async function walkIn(){
  const {p,after}=entering||{};entering=null
  if(p){await walker().march(p.x,p.z,p.y);if(Number.isFinite(p.yaw))await walker().face(rad(p.yaw))}
  arrived();busy=false
  if(after)talk(after)
 }
 function sleep(){busy=true;walker().halt();setSoundTo(false);worldAsleep=true}
 window.addEventListener('message',e=>{
  if(e.source!==window.parent||!e.data?.echoes)return
  const m=e.data
  if(m.type==='enter')enter(m);if(m.type==='walkIn')walkIn();if(m.type==='sleep')sleep()
 })
 // Ready once there is ground to stand on and somebody to stand on it.
 const wait=setInterval(()=>{if(walker()?.grid&&(walker().avatar||location.hash==='#capsule')){clearInterval(wait);post({type:'ready',steps:story.steps.length})}},50)
 return {leave,get busy(){return busy}}
}
