// A staged stroll for the preview (open Scene_3.html#duo): Holt and Echo wander through the camp,
// go to a crate and both play their Use. Animation only: no interaction and no story is triggered.
// Any click or movement key hands the controls back.
function installDuo(walker,companion){
 const CRATE='Cargo',STROLL=[[1.35,2.9],[3.0,-1.9],[1.55,-2.1],[-.75,-.55]]
 const HALF=2.35 // half the view height in metres
 let run=null
 const api={start,stop,update,get running(){return !!run},get stage(){return run?.stage}}
 // A spot beside the crate, in the crate's own directions, facing it.
 function beside(dx,dz){
  const o=objects.find(o=>o.userData.id===CRATE),box=new T.Box3().setFromObject(o),c=box.getCenter(new T.Vector3()),s=box.getSize(new T.Vector3())
  const x=c.x+dx*(s.x/2)+Math.sign(dx)*(dx?run.gap:0),z=c.z+dz*(s.z/2)+Math.sign(dz)*(dz?run.gap:0)
  return {x,z,yaw:Math.atan2(c.x-x,c.z-z)}
 }
 function start(){
  walker.place(-1.0,5.4,0,2.2);companion.follow()
  companion.join()
  run={stage:'ready',wait:1.0,leg:0,gap:.5,focus:null};camera.zoom=camera.top/HALF;camera.updateProjectionMatrix()
 }
 function stop(){run=null;companion.follow()}
 function look(dt){
  const h=walker.feet,e=companion.feet,p=vec((h.x+e.x)/2,(h.y+e.y)/2+.75,(h.z+e.z)/2)
  if(!run.focus)run.focus=p;else run.focus.lerp(p,1-Math.exp(-dt*2.6))
  const shift=run.focus.clone().sub(controls.target)
  controls.target.add(shift);camera.position.add(shift);camera.updateMatrixWorld()
 }
 function update(dt){
  if(!run)return
  dt=Math.min(dt,.08);run.wait-=dt
  if(run.stage==='ready'&&run.wait<=0){run.stage='stroll';walker.walkTo(...STROLL[0])}
  else if(run.stage==='stroll'){
   // Head for the next corner before reaching this one, so he keeps walking.
   const [x,z]=STROLL[run.leg],near=Math.hypot(x-walker.feet.x,z-walker.feet.z)
   if(near<1.15&&run.leg<STROLL.length-1){run.leg++;walker.walkTo(...STROLL[run.leg])}
   else if(near<1.15){
    run.stage='crate';run.gap=.10;run.holt=beside(-1,0)
    run.gap=.50;run.echo=beside(0,-1)
    // Round the crate first: a straight last stretch lets him brake exactly on the spot.
    run.turn={x:run.holt.x-.05,z:run.holt.z-1.55};walker.walkTo(run.turn.x,run.turn.z)
    companion.send(run.echo.x,run.echo.z,run.echo.yaw,()=>{run.echoThere=true})
   }
  }else if(run.stage==='crate'){
   if(run.echoThere&&!run.echoDone&&!run.echoBusy){run.echoBusy=true;companion.use({yaw:run.echo.yaw,loops:5,onDone:()=>{if(run)run.echoDone=true}})}
   if(run.turn&&Math.hypot(run.turn.x-walker.feet.x,run.turn.z-walker.feet.z)<.75){run.turn=null;walker.walkTo(run.holt.x,run.holt.z)}
   if(!run.turn&&!walker.moving&&!run.holtBusy){run.holtBusy=true;walker.playUse({yaw:run.holt.yaw,loops:1,onDone:()=>{if(run)run.holtDone=true}})}
   if(run.echoDone&&run.holtDone){run.stage='end';run.wait=1.2}
  }else if(run.stage==='end'&&run.wait<=0){stop();return}
  look(dt)
 }
 renderer.domElement.addEventListener('pointerdown',()=>{if(run)stop()})
 window.addEventListener('keydown',e=>{if(run&&['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(e.key.toLowerCase()))stop()})
 window.addEventListener('hashchange',()=>{if(location.hash==='#duo')start();else if(run)stop()})
 return api
}
