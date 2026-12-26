// Cutscenes of story triggers in a 3D scene. The timeline is the 2D game's own: the same record
// (storyTriggers[].cutscene), scheduled by the same code (app/cutscene.ts, imported as
// game-cutscene). This file is only the host: it moves the 3D camera, draws bars, black, flash and
// subtitles, and passes NPC steps on to scene-npc3d.js.
//
// Camera: keeps its direction and travels; zoom multiplies the scale it had when the cutscene
// began. Distances given in 2D pixels (shake) are converted by the height of a person.
// A cameraMove may name a camera point of the 3D scene (point3dId, ignored by the 2D game). The same
// points are also turned to by themselves while a dialogue line they list is on screen.
// Sound, flags and quests are not carried out: the previews have neither audio events nor a save.
import {CutsceneRunner,normalizeCutscene,easeCutsceneCamera,getCutsceneStepDefaultDuration} from 'game-cutscene'
import {ScriptedCameraShake} from 'game-camera-shake'

function createSceneCutscene({story,npcs,getWalker,talk,hush,findPoint,findCamera=()=>null,lineCamera=()=>null,notice,viewYaw}){
 const runner=new CutsceneRunner(),METRES=.012,LIFT=.5
 const shaker=new ScriptedCameraShake({amplitudeX:6,amplitudeY:6,durationSeconds:.6,count:6},.4)
 let view=null,shift=null,clock=0,timers=[],current=null,aborted=false,source=[],glance=null,looking=false
 const V=(x,y,z)=>new T.Vector3(x,y,z)

 // ---- Screen layers
 let screen=null
 function layers(){
  if(screen)return screen
  const css=document.createElement('style')
  css.textContent=`#cutscene{position:fixed;inset:0;z-index:41;pointer-events:none;overflow:hidden;font-family:"Microsoft JhengHei",sans-serif}
#cutscene>.bar{position:absolute;left:0;right:0;height:11vh;background:#000;transition:transform var(--ms,500ms) cubic-bezier(.33,0,.2,1)}
#cutscene>.bar.top{top:0;transform:translateY(-101%)}#cutscene>.bar.low{bottom:0;transform:translateY(101%)}
#cutscene.bars>.bar{transform:none}
#cutscene>.black,#cutscene>.flash{position:absolute;inset:0;opacity:0;background:#000}#cutscene>.flash{background:#fff}
#cutscene>p{position:absolute;left:8%;right:8%;top:50%;margin:0;transform:translateY(-50%);text-align:center;color:#fff;font-size:clamp(20px,2.6vw,34px);line-height:1.8;letter-spacing:.08em;white-space:pre-line;opacity:0;text-shadow:0 2px 14px #000c}
#cutscene>.skip{position:absolute;right:clamp(24px,4vw,72px);bottom:clamp(26px,5vh,58px);width:min(310px,60vw);color:#ffffffeb;font-size:13px;font-weight:800;letter-spacing:.24em}
#cutscene>.skip[hidden]{display:none}#cutscene>.skip i{display:block;height:5px;margin-top:8px;border:1px solid #ffffff8c;border-radius:999px;background:#ffffff1f;overflow:hidden}
#cutscene>.skip b{display:block;height:100%;background:linear-gradient(90deg,#7be0d4,#fff);transform-origin:left;transform:scaleX(0)}
.staging .me-ui{opacity:0!important;pointer-events:none!important}.staging canvas[aria-hidden]{visibility:hidden}`
  document.head.append(css)
  const root=document.createElement('div');root.id='cutscene';root.dataset.me=''
  root.innerHTML='<div class="black"></div><div class="flash"></div><p role="status"></p><div class="bar top"></div><div class="bar low"></div><div class="skip" role="status" aria-label="正在跳過劇情" hidden><span>SKIP</span><i><b></b></i></div>'
  document.body.append(root)
  const q=s=>root.querySelector(s)
  return screen={root,black:q('.black'),flash:q('.flash'),text:q('p'),skip:q('.skip'),fill:q('.skip b')}
 }
 function bars(on,ms){const s=layers();s.root.style.setProperty('--ms',ms+'ms');s.root.classList.toggle('bars',on)}
 // Values that run over time, on the scene's own clock.
 const runs=new Map()
 function tween(key,seconds,draw,end){runs.set(key,{t:0,d:Math.max(0,seconds),draw,end})}
 let darkness=0
 const dark=v=>{darkness=v;layers().black.style.opacity=v}
 const fade=(to,seconds)=>{const from=darkness;tween('black',seconds,k=>dark(from+(to-from)*k))}

 // ---- Camera
 const focusOf=p=>p&&V(p.x,p.y+LIFT,p.z),player=()=>focusOf(getWalker().feet)
 function aim(focus,seconds,zoom,releasing){
  return new Promise(resolve=>{
   if(!view)view={base:camera.zoom,factor:1,enabled:controls.enabled}
   view.move?.done?.()
   view.move={focus,from:controls.target.clone(),last:null,t:0,d:Math.max(0,seconds),zoomFrom:view.factor,zoomTo:zoom,releasing,done:resolve}
  })
 }
 function release(){
  if(!view)return
  view.move?.done?.();camera.zoom=view.base;camera.updateProjectionMatrix();controls.enabled=view.enabled;view=null
 }
 const spot=p=>()=>V(p.x,p.y,p.z)
 // ---- Dialogue lines. The camera goes to the point that lists the line, and afterwards back to what
 // it showed before: the cutscene's own framing, or the place beside the player.
 function lineRead(id){
  const p=id?lineCamera(id):null
  if(!p){if(glance&&glance.point.hold!=='talk')lineDone();return}
  if(glance?.point===p)return
  if(!glance){
   const m=view?.move
   if(m)glance={focus:m.focus,zoom:m.releasing?1:m.zoomTo,release:!!m.releasing}
   else{const at=controls.target.clone(),feet=getWalker().feet.clone();glance={focus:()=>at.clone().add(getWalker().feet).sub(feet),zoom:1,release:true}}
  }
  glance.point=p;aim(spot(p),p.seconds??1,p.zoom??1,false)
 }
 function lineDone(){
  if(!glance)return
  const g=glance;glance=null;aim(g.focus,g.point.seconds??1,g.zoom,g.release)
 }
 // The editor's look through one point, at the scale the game walks with.
 async function look(p){
  if(looking||current||glance)return
  looking=true
  const at=controls.target.clone()
  await aim(spot(p),p.seconds??1,(p.zoom??1)*getWalker().walkZoom/camera.zoom,false);await wait(1.6)
  await aim(()=>at.clone(),p.seconds??1,1,true);looking=false
 }
 function frameCamera(dt){
  // Take last frame's shake off before moving on.
  if(shift){controls.target.sub(shift);camera.position.sub(shift);shift=null}
  const m=view?.move
  if(view)controls.enabled=false
  if(m){
   m.t+=dt
   const k=m.d>0?Math.min(1,m.t/m.d):1,e=easeCutsceneCamera(k),to=m.focus()||m.last||controls.target.clone()
   m.last=to
   const at=k<1?m.from.clone().lerp(to,e):to,move=at.clone().sub(controls.target)
   controls.target.add(move);camera.position.add(move)
   view.factor=m.zoomFrom+(m.zoomTo-m.zoomFrom)*e;camera.zoom=view.base*view.factor;camera.updateProjectionMatrix()
   if(k>=1){const done=m.done;m.done=null;done?.();if(m.releasing&&view?.move===m)release()}
  }
  const s=shaker.offset(clock*1000)
  if(s.active){
   shift=V(s.x*METRES,-s.y*METRES,0).applyQuaternion(camera.quaternion)
   controls.target.add(shift);camera.position.add(shift)
  }
  if(m||shift)camera.updateMatrixWorld()
 }

 // ---- Steps
 const wait=s=>new Promise(r=>{if(s<=0)r();else timers.push({left:s,r})})
 const ask=(step,instant)=>{
  if(instant){npcs.settle(step.type,step);return}
  return new Promise(r=>{if(!npcs.command(step.type,step,r))r();else if(step.type==='npcAction'&&step.loop)r()})
 }
 async function execute(step,{instant,index}){
  if(aborted)return
  const seconds=step.durationSeconds??getCutsceneStepDefaultDuration(step.type)
  switch(step.type){
   case 'wait':if(!instant)await wait(seconds);return
   case 'dialogue':{
    const lines=instant||!step.dialogueId?[]:story.read(step.dialogueId)
    if(lines.length)await new Promise(done=>talk({title:'',lines,done}));return
   }
   case 'cameraMove':{
    if(instant)return
    glance=null
    const zoom=step.zoom??1,own=source[index]?.point3dId
    if(step.target==='point'&&own){
     const p=findCamera(own),mark=!p&&findPoint(own)
     if(mark){const to=focusOf(mark);return aim(()=>to.clone(),seconds,zoom,false)}   // a teleport point that only the 3D scene has
     if(!p){notice('演出：鏡頭點 '+own+' 沒有放到 3D 場景，鏡頭略過');return}
     if(!story.holds(p.need)){console.info('[cutscene] camera point not enabled:',own);return}
     return aim(spot(p),seconds,zoom,false)
    }
    if(step.target==='npc'){
     const fixed=focusOf(npcs.where(step.npcId))
     if(!fixed){notice('演出：NPC 還沒有放到 3D 場景，鏡頭略過');return}
     return aim(()=>step.follow?npcs.present(step.npcId)?focusOf(npcs.where(step.npcId)):null:fixed.clone(),seconds,zoom,false)
    }
    if(step.target==='point'){
     // x and y are places on the 2D map; only named points exist on both.
     const at=step.pointId&&findPoint(step.pointId)
     if(!at){notice('演出：鏡頭標記點 '+(step.pointId||'（只有 2D 座標，請改選鏡頭點）')+' 沒有放到 3D 場景，鏡頭略過');return}
     const to=focusOf(at);return aim(()=>to.clone(),seconds,zoom,false)
    }
    return aim(player,seconds,zoom,false)
   }
   case 'cameraReturn':glance=null;if(!instant)await aim(player,seconds,1,true);return
   case 'cameraShake':
    if(instant)return
    shaker.requestWith({amplitudeX:step.amplitude??6,amplitudeY:step.amplitude??6,durationSeconds:Math.max(.05,seconds),count:step.count??Math.max(1,Math.round(seconds*10))})
    await wait(seconds);return
   case 'npcAction':case 'npcWalk':case 'npcFace':case 'npcVisible':if(step.npcId)await ask({...step,durationSeconds:seconds},instant);return
   case 'playerFace':{const at=viewYaw(step.facing);if(at!==undefined)getWalker().avatar?.locomotion.setYaw(at);return}
   case 'fadeToBlack':case 'fadeFromBlack':if(instant)return;fade(step.type==='fadeToBlack'?1:0,seconds);await wait(seconds);return
   case 'flashWhite':if(instant)return;tween('flash',seconds,k=>{layers().flash.style.opacity=k<.15?k/.15*.92:k<1?.92*(1-(k-.15)/.85)**2:0});await wait(seconds);return
   case 'letterbox':bars(step.visible!==false,instant?0:seconds*1000);if(!instant)await wait(seconds);return
   case 'subtitle':{
    if(instant||!step.text)return
    const hold=step.holdSeconds??2,total=seconds*2+hold,p=layers().text;p.textContent=step.text
    tween('text',total,k=>{const t=k*total;p.style.opacity=seconds?Math.max(0,Math.min(1,t/seconds,(total-t)/seconds)):k<1?1:0})
    await wait(total);return
   }
   default:console.info('[cutscene] not carried out in the preview:',step.type)
  }
 }

 // ---- Hold to skip, as in the game: Esc, gamepad B or a finger; one second, then a two-second bar.
 let hold=null,skipping=false
 function press(source){if(current?.skippable&&!skipping&&!hold)hold={source,t:0}}
 function letGo(source){if(!hold||source&&hold.source!==source)return false;const shown=hold.t>=1;hold=null;layers().skip.hidden=true;return !shown}
 function skipFrame(dt){
  const pad=document.hasFocus()&&navigator.getGamepads&&Array.from(navigator.getGamepads()).find(Boolean),b=!!(pad&&pad.buttons[1]?.pressed)
  if(b)press('pad');else if(hold?.source==='pad')letGo('pad')
  if(!hold)return
  hold.t+=dt
  const s=layers();s.skip.hidden=hold.t<1;s.fill.style.transform='scaleX('+Math.min(1,Math.max(0,(hold.t-1)/2))+')'
  if(hold.t<3)return
  letGo();skipping=true
  // Everything still to come is settled behind black.
  fade(1,.25);wait(.3).then(()=>{hush();runner.skip()})
 }

 // ---- Run
 function play(record,after){
  const scene=normalizeCutscene(record.cutscene)
  if(!scene||runner.isRunning)return false
  // The normalised steps drop what only 3D knows; keep the raw ones in the same order.
  source=record.cutscene.steps.filter(s=>normalizeCutscene({steps:[s]}))
  current=scene;aborted=skipping=false;document.body.classList.add('staging')
  if(scene.letterbox)bars(true,500);else layers()
  runner.run(scene,{wait,execute,
   settle:step=>{if(!aborted&&step.npcId)npcs.settle(step.type,step)},
   finish:(_,skipped)=>{
    current=null;document.body.classList.remove('staging');letGo()
    if(aborted)return
    bars(false,skipped?0:500);runs.delete('text');layers().text.style.opacity=0
    if(skipped){glance=null;release();const p=getWalker();p.recenter();fade(0,1);skipping=false}
    else{if(darkness)fade(0,.5);if(view&&!view.move?.releasing)aim(player,.8,1,true)}
   }}).then(()=>{if(!aborted)after()})
  return true
 }
 // Leave at once, for instance when the test run ends.
 function stop(){
  aborted=true;current=null;hold=null;skipping=looking=false;glance=null;timers=[];runs.clear()
  if(runner.isRunning)runner.skip()
  document.body.classList.remove('staging');shaker.cancel();frameCamera(0);release()
  if(screen){bars(false,0);dark(0);screen.flash.style.opacity=screen.text.style.opacity=0;screen.skip.hidden=true}
 }
 function update(dt){
  clock+=dt
  if(current&&!skipping)skipFrame(dt)
  for(const t of [...timers])if((t.left-=dt)<=0){timers.splice(timers.indexOf(t),1);t.r()}
  for(const [key,r] of [...runs]){r.t+=dt;const k=r.d>0?Math.min(1,r.t/r.d):1;r.draw(k);if(k>=1&&runs.get(key)===r)runs.delete(key)}
  frameCamera(dt)
 }
 return {play,stop,update,press,letGo,lineRead,lineDone,look,
  get active(){return !!current||skipping},get locked(){return !!current?.lockInput||skipping},
  get camera(){return view&&{factor:view.factor,target:controls.target.clone()}}}
}
