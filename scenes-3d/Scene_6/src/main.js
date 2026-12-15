view.addEventListener('dblclick',home)
const clock=new T.Clock()
function render(){
 const dt=min(.12,clock.getDelta());time.value+=dt
 controls.update()
 for(let [obj,x,y,z,p] of drift){
  let a=time.value*.48+p
  obj.position.set(x+.142*sin(a),y+.117*cos(1.3*a),z+.12*sin(.74*a))
 }
 for(const s of pointScale)s.value=view.height*camera.zoom/(camera.top-camera.bottom)
 for(const f of onFrame)f(time.value,dt)
 pollPad()
 renderer.render(scene,camera)
 requestAnimationFrame(render)
}
render()
window.terrain={scene,renderer,camera,controls,home,time}
