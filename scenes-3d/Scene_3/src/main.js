// Optional inspection views. Keep OrbitControls' saved home and layout intact.
function inspectCamp(){
 const mode=location.hash
 home()
 if(mode==='#hatch'){
  controls.target.copy(ship.position).add(vec(1.53,1.04,1.33).multiplyScalar(ship.scale.x).applyQuaternion(ship.quaternion))
  camera.position.copy(controls.target).add(vec(28,23,24).applyQuaternion(ship.quaternion))
  camera.zoom=min(6.6,4.3*1.2/ship.scale.x)
 }else if(mode==='#wall'){
  controls.target.set(3.35,3.32,-11.95)
  camera.position.copy(controls.target).add(vec(28,32,28))
  camera.zoom=1.44
 }else if(mode==='#ridge'){
  controls.target.set(-.6,0,-7.6)
  camera.position.copy(controls.target).add(vec(28,32,28))
  camera.zoom=.96
 }else if(mode==='#link'){
  controls.target.set(11.72,-.85,5.69)
  camera.position.copy(controls.target).addScalar(28)
  camera.zoom=1.58
 }else if(mode==='#overview'){
  controls.target.set(2,0,2)
  camera.position.copy(controls.target).add(vec(28,31.7,28))
  camera.zoom=.74
 }else return
 camera.updateProjectionMatrix()
 controls.update()
}
if(location.hash)inspectCamp()
window.addEventListener('hashchange',inspectCamp)
const clock=new T.Clock()
function render(){
 const dt=min(.1,clock.getDelta())
 if(!framesPaused){controls.update();runFrames(dt);renderer.render(scene,camera)}
 requestAnimationFrame(render)
}
// All shaders at once: one after the other they take the browser half a minute the first time.
renderer.debug.checkShaderErrors=false
await renderer.compileAsync(scene,camera)
render()
window.terrain={camera,controls,renderer,scene,time,home,objects,fruits,ship,iso}

