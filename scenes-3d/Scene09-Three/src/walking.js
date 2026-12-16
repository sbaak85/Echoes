import {drawGamePointerCursor,drawGameTapEffect,drawGameHeldPointerIndicator,GAMEPAD_CURSOR_SPEED,
 POINTER_HOLD_INDICATOR_DELAY_SECONDS,POINTER_RETARGET_INTERVAL_SECONDS,TOUCH_EFFECT_DURATION_MS} from 'game-pointer'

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
 let enabled=false,held=null,path=[],lastTile=null,tap=null,over=false,walk=0,padA=false,navHeld=false
 const live=()=>enabled&&!window.objectEditor.editing
 function cancelDestination(){
  path=[];held=tap=null
 }
 function clear(){
  keys.clear();cancelDestination();over=false
  padA=navHeld=true
 }
 function reset(){
  // Start at the scene entrance: the far end of the upper path, above both stair flights.
  clear();lastTile=null;feet.set(-2,1.824,-8.3);body.position.y=.51
  foot.material.color.set(0x71faff)
 }
 function enable(on){
  enabled=actor.visible=on
  controls.mouseButtons=on?{LEFT:null,MIDDLE:T.MOUSE.PAN,RIGHT:T.MOUSE.ROTATE}:originalButtons
  controls.maxTargetRadius=on?13:5.5
  canvas.setAttribute('aria-label',on?'水簾遺跡。點地或按住行走，右鍵拖曳旋轉，滾輪縮放。手把左搖桿移動，右搖桿控制游標。':originalLabel)
  if(on)document.body.append(overlay)
  else{overlay.remove();canvas.style.cursor='';clear()}
 }
 function go(p,show=true){
  const goal=ground.pick(p.x,p.y)
  path=goal?ground.route(feet,goal):[]
  if(show)tap={x:p.x,y:p.y,goal,ok:path.length>0,age:0}
 }
 function start(p,id){
  held={p,id,age:0,retarget:0,x:p.x,y:p.y};go(p)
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
  const axis=i=>{
   const v=(pad&&pad.axes[i])||0
   return Math.sign(v)*clamp((abs(v)-.18)/.82)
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
   held.age+=dt;held.retarget+=dt
   if(held.retarget>=POINTER_RETARGET_INTERVAL_SECONDS){
    held.retarget=0
    const {p}=held
    if(Math.hypot(p.x-held.x,p.y-held.y)>4){
     if(document.elementFromPoint(p.x,p.y)===canvas)go(p,false)
     held.x=p.x;held.y=p.y
    }
   }
  }
  const fast=keys.has('shift')||down(6)||((pad&&pad.buttons[6]?.value)||0)>=.35
  const speed=2.05*(fast?1.4:1)
  if(!manual)return {speed}
  const right=new V(1,0,0).applyQuaternion(camera.quaternion)
  const downSlope=z/max(.24,cos(controls.getPolarAngle()))
  const f=speed*min(1,Math.hypot(x,z))/Math.hypot(x,downSlope)
  return {speed,vx:(x*right.x-downSlope*right.z)*f,vz:(x*right.z+downSlope*right.x)*f}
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
  const x=feet.x+vx*dt,z=feet.z+vz*dt
  const beforeX=feet.x,beforeZ=feet.z
  if(ground.fits(x,z)){feet.x=x;feet.z=z}
  else if(ground.fits(x,feet.z))feet.x=x
  else if(ground.fits(feet.x,z))feet.z=z
  if(beforeX===feet.x&&beforeZ===feet.z){path=[];return}
  walk+=Math.hypot(feet.x-beforeX,feet.z-beforeZ)
  const tile=ground.contact(feet.x,feet.z)
  if(tile!==lastTile){
   lastTile=tile
   if(tile)onStep(tile)
   foot.material.color.set(tile?(tile.pair.length?0xffd56d:0xff604b):0x71faff)
  }
 }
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
  for(let i=0;i<n;i++)advance(dt/n,input)
  const h=ground.floorAt(feet.x,feet.z).y
  feet.y=lastTile?lastTile.y+lastTile.tile.position.y:h
  body.position.y=.51+(walk>before ? .018*abs(sin(walk*6)) : 0)
  if(walk>before)follow()
  draw(dt)
 }
 return {reset,enable,update,cancelDestination}
}
