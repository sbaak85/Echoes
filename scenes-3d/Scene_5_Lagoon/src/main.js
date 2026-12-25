terraces()
causeway()
columns()
buildTower()
garden()
lip()
margins()
outcrops()
buildAquatic()
populateBank(foliage,trails)
for(const g of [...leaves,stems])g.flush(true,true)
for(const s of surfaces)s.flush()
buildLagoon()

// The offline file opens on the complete composition. #walk plays as Holt, #capsule with the plain capsule.
if(!location.hash)location.hash="free"
view.addEventListener('dblclick',home)
const capsuleWalker=installSceneWalk({
 label:'沉水古城',spawn:[4.5,-10,2.4],water:/Lagoon •/,alsoSkip:/Abyss|Silver shoals|Boughs|Lily pads|High cornice|trunk and buttresses/i,
 hooks:{owner:()=>owner,claim:m=>claim(m),step:d=>stepTool('pad',d),press:()=>navButton.click(),editing:()=>false}
})
const clock=new T.Clock()
function render(){
 const dt=min(.1,clock.getDelta());time.value+=dt
 controls.update()
 // No surface peeling is needed for an orbit-only preview. Once
 // walking has started, keep updating to handle changing modes.
 if(location.hash!=='#free'||capsuleWalker.grid)capsuleWalker.update(dt)
 for(const f of onFrame)f(time.value,dt)
 pollPad()
 renderer.render(scene,camera)
 requestAnimationFrame(render)
}
window.terrain={scene,renderer,camera,controls,home,time}
render()
