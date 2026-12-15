const clock=new T.Clock()
function render(){
 const dt=min(.12,clock.getDelta());time.value+=dt
 pollPad();controls.update()
 for(const f of onFrame)f(time.value,dt)
 renderer.render(scene,camera)
 requestAnimationFrame(render)
}
// Direct links for reviewing the spillway and the worn cliff. Home and angle presets still use
// the initial whole-island orbit saved in base.js.
function openBank(){
 const cliff=location.hash==='#cliff'
 if(!cliff&&location.hash!=='#pool')return
 home()
 if(cliff){
  controls.target.set(3.17,-.68,2.84)
  camera.position.copy(controls.target).add(vec(28,28*Math.SQRT2*Math.tan(40*pi/180),28))
  camera.zoom=min(camera.right/3.45,camera.top/3.04)
 }else{
  controls.target.set(5.42,-2.60,4.13)
  camera.position.copy(controls.target).add(vec(28,28*Math.SQRT2,28))
  camera.zoom=min(camera.right/4.75,camera.top/4.36)
 }
 camera.updateProjectionMatrix()
 controls.update()
}
window.addEventListener('hashchange',()=>['#pool','#cliff'].includes(location.hash)?openBank():home())
openBank()
render()
window.terrain={camera,controls,renderer,scene,time,home,capsules}
