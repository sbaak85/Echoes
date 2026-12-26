makeField()
buildDecks()
buildStairs()
buildEdges()
buildDrifts()
buildSpires()
const relicKit=buildRelics()
buildShore()
plantScene()
buildWreck(relicKit)
buildMist()
buildFogBanks()
soil.flush(true,true);mass.flush()
for(const s of surfaces)s.flush()
bakeLightField()
// The offline file opens on the complete composition. #walk plays as Holt, #capsule with the plain capsule.
if(!location.hash)location.hash="free"
view.addEventListener('dblclick',home)
const capsuleWalker=installSceneWalk({
 label:'墜箱柱林',spawn:[.6,-19.6,.3],// The water surface is skipped, or it would cut the stepping stones apart at their joints. The bed
 // lies more than one step (.34 m) below every stone and bank, so nobody can wade in.
 water:/^no water$/,alsoSkip:/Lagoon water|Spire|Bone|Dead wood|Scree|Cracks|Mist|Thicket|Palm|fern|ivy|leaves|lilies|Trailers|Spiral|Nectar|cascade|cables|shards|Beacon/i,
 hooks:{owner:()=>owner,claim:m=>claim(m),step:d=>stepTool('pad',d),press:()=>navButton.click(),editing:()=>false}
})
const clock=new T.Clock()
function render(){
 const dt=min(.1,clock.getDelta());time.value+=dt
 controls.update()
 if(location.hash!=='#free'||capsuleWalker.grid)capsuleWalker.update(dt)
 for(const f of onFrame)f(time.value,dt)
 pollPad()
 renderer.render(scene,camera)
 requestAnimationFrame(render)
}
window.terrain={scene,renderer,camera,controls,home,time,pillars,lane,levels,crash,cells,stairs}
render()
