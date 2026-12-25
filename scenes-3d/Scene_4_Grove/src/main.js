buildIsland()
const coastIndex=foliage.length
buildShrine()
buildFigs()
garden()
buildShafts()
buildAquatic()
populateBank(foliage.slice(0,coastIndex),[])
 // Six ivy clumps previously shared the random sequence with the island.
 for(let i=0;i<186;i++)r()
 populateBank(foliage.slice(coastIndex),trails)
 foliage.length=trails.length=0
 offshoreArches()
 populateBank(foliage,trails)
for(const g of [...leaves,stems])g.flush(true,true)
for(const s of surfaces)s.flush()
buildLagoon()

// The offline file opens on the complete composition. #walk plays as Holt, #capsule with the plain capsule.
if(!location.hash)location.hash="free"
view.addEventListener('dblclick',home)
const capsuleWalker=installSceneWalk({
 label:'沉水石庭',spawn:[7,0.5,.48],water:/Lagoon •/,alsoSkip:/Offshore arch|Abyss|Silver shoals|Boughs|Lily pads|Hero trunk|Roots|Spirit|Palm|Foliage|Shaft|Drowned mosaic|Canopy|Dust|grass|tendrils/i,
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
