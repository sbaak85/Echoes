import {drawGamePointerCursor,drawGameTapEffect,drawGameHeldPointerIndicator,GAMEPAD_CURSOR_SPEED,
 POINTER_HOLD_INDICATOR_DELAY_SECONDS,TOUCH_EFFECT_DURATION_MS} from 'game-pointer'

let tileWalker=null
function createWalker(onStep){
 const ground=walkFloor(),canvas=renderer.domElement
 const actor=group('Walking capsule'),feet=actor.position
 const body=mesh(new T.CapsuleGeometry(.188,.62,10,24),std(0xe5f5ff,{roughness:.38,metalness:.18}),actor)
 body.position.y=.51
 const band=mesh(new T.CylinderGeometry(.191,.191,.145,32),std(0x093445,{metalness:.45}),body)
 band.position.y=.18
 mesh(new T.CylinderGeometry(.193,.193,.03,32),new T.MeshBasicMaterial({color:0x52faff}),band)
 const foot=mesh(new T.RingGeometry(ground.radius-.024,ground.radius,40),new T.MeshBasicMaterial({color:0x71faff,side:T.DoubleSide}),actor)
 foot.rotation.x=-pi/2;foot.position.y=.035
 const shade=mesh(new T.CircleGeometry(.26,40),new T.MeshBasicMaterial({color:0x001221,transparent:true,opacity:.47,depthWrite:false}),actor)
 shade.rotation.x=-pi/2;shade.position.y=.025
 const overlay=document.createElement('canvas'),ctx=overlay.getContext('2d')
 overlay.setAttribute('aria-hidden','true')
 overlay.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:30;width:100%;height:100%'
 const keys=new Set(),mouse={x:0,y:0},virtual={x:innerWidth/2,y:innerHeight/2}
 const originalButtons={...controls.mouseButtons},originalLabel=canvas.getAttribute('aria-label')
 let avatar=null,auto=false,arriving=false,landed=false
 const keyPush=()=>avatar?.locomotion.move?.keyPush??.55
 let enabled=false,held=null,path=[],lastTile=null,tap=null,over=false,walk=0,padA=false,navHeld=false
 const live=()=>enabled&&!window.objectEditor.editing
 function cancelDestination(){
  // A wrong tile ends a click route at once: Holt settles there instead of braking onto the next tile.
  if(avatar&&auto)avatar.locomotion.blocked()
  path=[];held=tap=null;auto=arriving=false
 }
 function clear(){
  keys.clear();cancelDestination();over=false
  padA=navHeld=true
 }
 function reset(){
  // Start at the scene entrance: the far end of the upper path, above both stair flights.
  clear();lastTile=null;feet.set(-2,1.824,-8.3);body.position.y=.51
  foot.material.color.set(0x71faff)
  avatar?.locomotion.stand();avatar?.locomotion.setYaw(0)
 }
 function enable(on){
  enabled=actor.visible=on
  controls.mouseButtons=on?{LEFT:null,MIDDLE:T.MOUSE.PAN,RIGHT:T.MOUSE.ROTATE}:originalButtons
  controls.maxTargetRadius=on?13:5.5
  canvas.setAttribute('aria-label',on?'水簾遺跡。點地或按住行走，連點兩下慢跑過去，右鍵拖曳旋轉，滾輪縮放。手把左搖桿移動，右搖桿控制游標。':originalLabel)
  if(on)document.body.append(overlay)
  else{overlay.remove();canvas.style.cursor='';clear()}
 }
 function go(p,show=true){
  const goal=ground.pick(p.x,p.y)
  path=goal?ground.route(feet,goal):[];arriving=false
  if(show)tap={x:p.x,y:p.y,goal,ok:path.length>0,age:0}
 }
 // Kept pressed: follow the ground under the pointer. The view travels along, so that ground changes
 // even while the pointer rests (same rule as the 2D game). Off the ground, the last spot stays.
 function goHeld(){
  const {p}=held
  if(held.age<POINTER_HOLD_INDICATOR_DELAY_SECONDS||document.elementFromPoint(p.x,p.y)!==canvas)return
  const goal=ground.pick(p.x,p.y),apart=(a,b)=>b?distance(a,b)+abs(a.y-b.y):Infinity
  if(!goal||apart(goal,held.goal)<.005)return
  // Braking for the spot under the pointer: only a real move of it sets him off again.
  if(arriving&&apart(goal,held.brake??=held.goal||path[path.length-1])<.12)return
  if(!path.length&&distance(goal,feet)<.12)return
  const next=ground.route(feet,goal)
  if(next.length){held.goal=goal;held.brake=null;path=next;arriving=false}
 }
 // The heading while the button is kept down: eased, so corners and quick drags are round too.
 let aim=null
 function eased(dirX,dirZ,yaw,dt){
  const want=Math.atan2(dirX,dirZ);aim??=yaw
  aim+=(((want-aim+pi)%tau+tau)%tau-pi)*(1-Math.exp(-dt/.08))
  return [sin(aim),cos(aim)]
 }
 // Pressed twice on one spot (mouse, touch or the pad's cursor): jog there, as with L2 or Shift held.
 // Already jogging, he keeps it up after a new press until a second one can no longer come; otherwise
 // the first half of a double click would drop him to a walk for a moment.
 let dash=false,lastPress=null,dashEnds=Infinity
 function pressedTwice(p){
  const now=performance.now(),twice=!!lastPress&&now-lastPress.t<400&&Math.hypot(p.x-lastPress.x,p.y-lastPress.y)<24
  lastPress={x:p.x,y:p.y,t:now,twice};dashEnds=twice?Infinity:now+400;return twice
 }
 function start(p,id){
  dash=pressedTwice(p)||dash;aim=null
  held={p,id,age:0,x:p.x,y:p.y};go(p)
 }
 function movePointer(e){
  mouse.x=e.clientX;mouse.y=e.clientY;over=true
 }
 canvas.addEventListener('pointerdown',e=>{
  if(!live()||e.button!==0||!e.isPrimary)return
  movePointer(e)
  canvas.setPointerCapture(e.pointerId)
  start(mouse,e.pointerId)
 })
 canvas.addEventListener('pointermove',e=>{if(live())movePointer(e)})
 canvas.addEventListener('pointerleave',()=>{over=false})
 function release(e){if(held?.id===e.pointerId)held=null}
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,release)
 window.addEventListener('blur',clear)
 window.addEventListener('gamepaddisconnected',clear)
 window.addEventListener('keydown',e=>{
  if(!live()||e.ctrlKey||e.altKey||e.metaKey||!['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift'].includes(e.key.toLowerCase()))return
  e.preventDefault();keys.add(e.key.toLowerCase())
  if(!e.repeat)claim('walk')
 })
 window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
 function readInput(dt){
  const pad=document.hasFocus()&&navigator.getGamepads&&Array.from(navigator.getGamepads()).find(Boolean)
  const down=i=>!!(pad&&pad.buttons[i]?.pressed)
  // Same left stick as the other scenes (_shared/capsule-walk.js): its dead zone belongs to the movement curves.
  const dead=avatar?.locomotion.move?.deadZone??.18,push=pad?Math.hypot(pad.axes[0]||0,pad.axes[1]||0):0
  const resting=push<(owner==='walk'?.02:.12)
  const axis=i=>{
   const v=(pad&&pad.axes[i])||0,zone=i<2?dead:.18
   return i<2&&resting?0:Math.sign(v)*clamp((abs(v)-zone)/(1-zone))
  }
  const dx=axis(2),dy=axis(3),length=Math.hypot(dx,dy)
  const dir=Number(down(15)||down(13))-Number(down(14)||down(12))
  const pressed=(a,b)=>Number(keys.has(a)||keys.has(b))
  const x=axis(0)+pressed('d','arrowright')-pressed('a','arrowleft')
  const z=axis(1)+pressed('s','arrowdown')-pressed('w','arrowup')
  const manual=Math.hypot(x,z)>.001
  if(manual){
   if(owner!=='walk')claim('walk')
   path=[];held=null
  }else if(dir&&!navHeld){
   stepTool('pad',dir)
  }else if(length>(owner==='virtual'?0:.45)){
   if(owner!=='virtual')claim('virtual')
   virtual.x=max(16,min(innerWidth-16,virtual.x+dx*GAMEPAD_CURSOR_SPEED*dt))
   virtual.y=max(16,min(innerHeight-16,virtual.y+dy*GAMEPAD_CURSOR_SPEED*dt))
  }
  navHeld=!!dir
  if(down(0)&&!padA){
   if(owner==='virtual'){
    const hit=document.elementFromPoint(virtual.x,virtual.y)
    if(hit===canvas)start(virtual,'pad')
    else hit?.closest('button')?.click()
   }else if(owner==='pad')navButton.click()
  }
  padA=down(0)
  if(held&&(held.id==='pad'?(!padA||owner!=='virtual'):!['touch','mouse'].includes(owner)))held=null
  if(held){
   held.age+=dt
   goHeld()
  }
  const fast=keys.has('shift')||down(6)||((pad&&pad.buttons[6]?.value)||0)>=.35
  const speed=2.05*(fast?1.4:1)
  // Holt reads the stick depth for walk -> fast walk -> jog. Keys walk, or jog with Shift.
  const kb=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].some(k=>keys.has(k))
  const mag=kb?(fast?1:keyPush()):min(1,Math.hypot(axis(0),axis(1)))
  if(!manual)return {speed,fast,mag:0}
  const right=new V(1,0,0).applyQuaternion(camera.quaternion)
  const downSlope=z/max(.24,cos(controls.getPolarAngle()))
  const f=speed*min(1,Math.hypot(x,z))/Math.hypot(x,downSlope)
  return {speed,fast,mag,keys:kb,vx:(x*right.x-downSlope*right.z)*f,vz:(x*right.z+downSlope*right.x)*f}
 }
 function advance(dt,input){
  let {vx,vz,speed}=input
  const target=path[0]
  if(target){
   const dx=target.x-feet.x,dz=target.z-feet.z,dist=Math.hypot(dx,dz)
   if(dist<.001){path.shift();return}
   const factor=min(speed/dist,1/dt)
   vx=dx*factor;vz=dz*factor
   if(dist<=speed*dt)path.shift()
  }
  if(vx===undefined)return
  moveBy(vx*dt,vz*dt)
 }
 // Shared by the capsule and Holt: slide along the edges and report the tile underfoot.
 function moveBy(dx,dz){
  const x=feet.x+dx,z=feet.z+dz
  const beforeX=feet.x,beforeZ=feet.z
  if(ground.fits(x,z)){feet.x=x;feet.z=z}
  else if(ground.fits(x,feet.z))feet.x=x
  else if(ground.fits(feet.x,z))feet.z=z
  if(beforeX===feet.x&&beforeZ===feet.z){path=[];return false}
  walk+=Math.hypot(feet.x-beforeX,feet.z-beforeZ)
  const tile=ground.contact(feet.x,feet.z)
  if(tile!==lastTile){
   lastTile=tile
   if(tile)onStep(tile)
   foot.material.color.set(tile?(tile.pair.length?0xffd56d:0xff604b):0x71faff)
  }
  return true
 }
 // ---- Holt (scenes-3d/_shared/holt-avatar.js) ----
 function setAvatar(a){
  avatar=a
  body.visible=foot.visible=false
  shade.scale.setScalar(.82);shade.material.opacity=.3
  a.locomotion.setYaw(0);actor.add(a.root)
 }
 // The locomotion sets speed and pose. On a click route the feet keep to the planned line and end
 // exactly on the target, because half a step aside can be a different letter.
 function avatarStep(dt,input){
  const gait=avatar.locomotion
  let dirX=0,dirZ=0,mag=0,arrive=false,hop=false   // hop: too near to jog there
  auto=input.vx===undefined&&path.length>0
  if(!auto&&!held||performance.now()>dashEnds)dash=false
  const fast=input.fast||dash
  if(input.vx!==undefined){
   const l=Math.hypot(input.vx,input.vz)
   if(l>1e-4){dirX=input.vx/l;dirZ=input.vz/l;mag=input.mag}
   landed=false
  }else if(auto){
   landed=false
   let left=0,from=feet
   for(const p of path){left+=distance(from,p);from=p}
   const d=distance(feet,path[0])
   if(d>1e-4){dirX=(path[0].x-feet.x)/d;dirZ=(path[0].z-feet.z)/d}
   // Brake only from a full stride; a hop shorter than the braking distance is one small step.
   arrive=arriving=arriving||gait.state==='move'&&left<=gait.stopDistance()
   hop=!(fast&&left>1);mag=arrive?0:hop?keyPush():1
   if(held&&held.age>=POINTER_HOLD_INDICATOR_DELAY_SECONDS&&!arrive&&(dirX||dirZ))[dirX,dirZ]=eased(dirX,dirZ,gait.yaw,dt)
   else aim=null
  }
  const m=gait.update(dt,{dirX,dirZ,mag,fast:fast&&(!hop||arrive),arrive,keys:input.vx===undefined||!!input.keys})
  avatar.root.rotation.y=gait.yaw
  if(arrive&&gait.state==='idle'){path=[];auto=arriving=false}
  // On the target already: the rest of the braking step is played on the spot.
  if(!(m.speed>0)||landed)return
  const n=Math.ceil(dt/.012)
  const step=m.speed*dt/n
  let moved=false
  for(let i=0;i<n;i++){
   if(auto){
    const target=path[0]
    if(!target)break
    const dx=target.x-feet.x,dz=target.z-feet.z,d=Math.hypot(dx,dz),s=min(1,step/max(d,1e-6))
    if(s===1)path.shift()
    const ok=d<1e-6||moveBy(dx*s,dz*s)
    moved=moved||ok
    if(!auto)return // the tile underfoot ended the route
    if(!path.length){landed=true;arriving=auto=false;if(gait.state==='start'||gait.state==='move'||!ok)gait.blocked();break}
   }else if(moveBy(m.dirX*step,m.dirZ*step))moved=true
   else break
  }
  if(!moved)gait.blocked()
 }
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
 function follow(){
  const pos=feet.clone();pos.y+=.55;pos.project(camera)
  const dx=pos.x-max(-.75,min(.75,pos.x)),dy=pos.y-max(-.68,min(.68,pos.y))
  if(!dx&&!dy)return
  const shift=new V(dx*camera.right/camera.zoom,dy*camera.top/camera.zoom,0).applyQuaternion(camera.quaternion)
  controls.target.add(shift);camera.position.add(shift);camera.updateMatrixWorld()
 }
 function draw(dt){
  const ratio=renderer.getPixelRatio()
  if(overlay.width!==canvas.width||overlay.height!==canvas.height){
   overlay.width=canvas.width;overlay.height=canvas.height
  }
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,innerWidth,innerHeight)
  const pointer=owner==='virtual'?virtual:owner==='mouse'&&over?mouse:null
  const now=performance.now()
  if(tap){
   tap.age+=dt
   const screen=tap.goal?new V(tap.goal.x,tap.goal.y,tap.goal.z).project(camera):null
   const progress=tap.age*1000/TOUCH_EFFECT_DURATION_MS
   if(progress>=1)tap=null
   else drawGameTapEffect(ctx,screen?(1+screen.x)*innerWidth/2:tap.x,screen?(1-screen.y)*innerHeight/2:tap.y,progress,tap.ok)
  }
  if(held&&held.age>=POINTER_HOLD_INDICATOR_DELAY_SECONDS)drawGameHeldPointerIndicator(ctx,held.p.x,held.p.y,now)
  if(pointer)drawGamePointerCursor(ctx,pointer.x,pointer.y,now)
 }
 function update(dt){
  if(!live()||document.hidden){
   clear();canvas.style.cursor=''
   ctx.clearRect(0,0,overlay.width,overlay.height);return
  }
  dt=min(dt,.08)
  const input=readInput(dt),before=walk
  canvas.style.cursor=owner==='mouse'&&!over?'':'none'
  // Substeps prevent missing a footprint between rendered frames.
  const n=Math.ceil(dt/.012)
  if(avatar)avatarStep(dt,input)
  else for(let i=0;i<n;i++)advance(dt/n,input)
  const h=ground.floorAt(feet.x,feet.z).y
  const y=lastTile?lastTile.y+lastTile.tile.position.y:h
  feet.y=avatar?feet.y+(y-feet.y)*min(1,dt*22):y
  body.position.y=.51+(walk>before ? .018*abs(sin(walk*6)) : 0)
  if(walk>before)follow()
  // Scene shadows are rendered once; keep his up to date. The fixed sun already covers the whole walk.
  if(avatar)renderer.shadowMap.needsUpdate=true
  draw(dt)
 }
 return tileWalker={reset,enable,update,cancelDestination,setAvatar,live,feet,walkTo:(x,z)=>{const y=ground.floorAt(x,z)?.y;path=ground.route(feet,{x,y,z});arriving=false;return path.length},get avatar(){return avatar},get tile(){return lastTile}}
}
