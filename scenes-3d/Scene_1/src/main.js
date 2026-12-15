view.addEventListener('dblclick',home)
const clock=new T.Clock()
function render(){
 const dt=min(.12,clock.getDelta());time.value+=dt
 controls.update();pollPad()
 for(const f of onFrame)f(time.value,dt)
 renderer.render(scene,camera)
 requestAnimationFrame(render)
}
const bookmarks={tree:[-7.4,6,3,9.5,28],pool:[-.5,-1.46,8,4.15,47],bridge:[8,-.2,1.5,5.1,30],watch:[-4,3.6,-6.5,4.1,40]}
function focusLandmark(){
 home()
 const key=location.hash.slice(1),spot=Object.hasOwn(bookmarks,key)?bookmarks[key]:null
 if(!spot)return
 let [x,y,z,span,angle]=spot
 controls.target.set(x,y,z)
 camera.position.copy(controls.target).add(vec(28,28*sqrt(2)*Math.tan(angle*pi/180),28))
 camera.zoom=min(camera.right/span,camera.top/(span*.76),controls.maxZoom)
 camera.updateProjectionMatrix();controls.update()
}
window.addEventListener('hashchange',focusLandmark)
focusLandmark()
render()
window.terrain={scene,renderer,camera,controls,home,time}
