const camera=new T.OrthographicCamera(-8,8,8,-8,.1,90)
const controls=new OrbitControls(camera,renderer.domElement)
controls.target.set(0,0,0)
// Opening view: 40° above the ground plane (also the home that double-click restores).
camera.position.set(20,20*Math.SQRT2*Math.tan(40*Math.PI/180),20)
controls.enableDamping=true;controls.dampingFactor=.105
controls.minZoom=.64;controls.maxZoom=5.5;controls.minPolarAngle=.27;controls.maxPolarAngle=1.47
controls.zoomToCursor=true
controls.maxTargetRadius=5.5
controls.update();controls.saveState()
// The walk opens by default, with Holt (#capsule keeps the plain capsule). #gate*, #scene-* and #free keep the earlier free-orbit previews.
const walkPreview=()=>location.hash===''||['#','#tiles','#capsule'].includes(location.hash)
function home(){const d=controls.enableDamping;controls.enableDamping=false;controls.update();controls.reset();controls.enableDamping=d}
renderer.domElement.addEventListener('dblclick',e=>{if(!walkPreview())home()})
let pixelBudget=3000000
function fit(){
 const w=innerWidth,h=innerHeight,ratio=w/h,frustum=max(5.76,5.97/ratio)
 renderer.setPixelRatio(min(1.8,devicePixelRatio,Math.sqrt(pixelBudget/w/h)))
 renderer.setSize(w,h)
 Object.assign(camera,{left:-frustum*ratio,right:frustum*ratio,top:frustum,bottom:-frustum})
 camera.updateProjectionMatrix()
}
window.addEventListener('resize',fit);fit()
// A close study of the carving. Leave the normal scene camera intact.
function frameGate(){
 const study=/^#gate(?:-[abc])?$/i.test(location.hash)
 showSeal(location.hash)
 const tiles=walkPreview()
 veilStudy.value=study||tiles?1:0
 sprayStudy.value=study&&currentSeal!=='A'?.22:1
 home()
 document.title=tiles?'水簾遺跡 · 石門與刻文地磚 | Scene 09':'水簾遺跡 · 石門 '+currentSeal+' | Scene 09'
 if(tiles){
  // Frame the entrance at the far end of the upper path, where the capsule starts.
  controls.target.set(-1.6,1.82,-7.2)
  camera.position.copy(controls.target).add(new V(20,20*Math.SQRT2,20))
  camera.zoom=min(camera.top/5.39,camera.right/5.74)
  camera.updateProjectionMatrix();controls.update()
  return
 }
 if(!study)return
 controls.target.set(-.62,1.49,2.4)
 camera.position.copy(controls.target).add(new V(24,3.1,3.2))
 camera.zoom=min(camera.top/1.98,camera.right/1.69)
 camera.updateProjectionMatrix();controls.update()
}
window.addEventListener('hashchange',frameGate)
frameGate()
const clock=new T.Clock()
function render(){
 let dt=Math.min(.18,clock.getDelta())
 time.value+=dt
 for(const [o,x,y,z,p] of drift){
  let u=time.value*.52+p
  o.position.set(x+.15*sin(u),y+.125*cos(1.3*u),z+.11*sin(u*.74))
 }
 if(window.sceneAudio&&(!walkPreview()||window.objectEditor?.editing))pollPad()
 controls.update()
 window.sealPuzzle?.update(dt)
 for(const s of pointScale)s.value=renderer.domElement.height/(camera.top-camera.bottom)*camera.zoom
 renderer.render(scene,camera)
 requestAnimationFrame(render)
}
render()
window.terrain={camera,controls,renderer,scene,time,home}

