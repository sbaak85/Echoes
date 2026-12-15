const camera=new T.OrthographicCamera(-8,8,8,-8,.1,90)
const controls=new OrbitControls(camera,renderer.domElement)
controls.target.set(0,0,0)
camera.position.set(20,Math.sqrt(2/3)*20,20)
controls.enableDamping=true;controls.dampingFactor=.105
controls.minZoom=.64;controls.maxZoom=5.5;controls.minPolarAngle=.27;controls.maxPolarAngle=1.47
controls.zoomToCursor=true
controls.maxTargetRadius=5.5
controls.update();controls.saveState()
function home(){const d=controls.enableDamping;controls.enableDamping=false;controls.update();controls.reset();controls.enableDamping=d}
renderer.domElement.addEventListener('dblclick',home)
let pixelBudget=3000000
function fit(){
 const w=innerWidth,h=innerHeight,ratio=w/h,frustum=max(5.76,5.97/ratio)
 renderer.setPixelRatio(min(1.8,devicePixelRatio,Math.sqrt(pixelBudget/w/h)))
 renderer.setSize(w,h)
 Object.assign(camera,{left:-frustum*ratio,right:frustum*ratio,top:frustum,bottom:-frustum})
 camera.updateProjectionMatrix()
}
window.addEventListener('resize',fit);fit()
const clock=new T.Clock()
function render(){
 let dt=Math.min(.18,clock.getDelta())
 time.value+=dt
 for(const [o,x,y,z,p] of drift){
  let u=time.value*.52+p
  o.position.set(x+.15*sin(u),y+.125*cos(1.3*u),z+.11*sin(u*.74))
 }
 if(window.sceneAudio)pollPad()
 controls.update()
 for(const s of pointScale)s.value=renderer.domElement.height/(camera.top-camera.bottom)*camera.zoom
 renderer.render(scene,camera)
 requestAnimationFrame(render)
}
render()
window.terrain={camera,controls,renderer,scene,time,home}

