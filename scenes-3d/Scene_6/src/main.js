view.addEventListener('dblclick',home)
const clock=new T.Clock()
function runFrames(dt){
 time.value+=dt
 for(let [obj,x,y,z,p] of drift){
  let a=time.value*.48+p
  obj.position.set(x+.142*sin(a),y+.117*cos(1.3*a),z+.12*sin(.74*a))
 }
 for(const s of pointScale)s.value=view.height*camera.zoom/(camera.top-camera.bottom)
 for(const f of onFrame)f(time.value,dt)
}
function render(){
 const dt=min(.12,clock.getDelta())
 if(!framesPaused){controls.update();runFrames(dt);pollPad();renderer.render(scene,camera)}
 requestAnimationFrame(render)
}
// All shaders at once: one after the other they take the browser half a minute the first time.
renderer.debug.checkShaderErrors=false
await renderer.compileAsync(scene,camera)
render()
window.terrain={scene,renderer,camera,controls,home,time}
