buildRocks()
buildLife()
plantTrail()
buildMist()
// The offline file opens on the complete composition. #walk enables the capsule.
if(!location.hash)location.hash="free"
view.addEventListener('dblclick',home)
const capsuleWalker=installCapsuleWalk({
 label:'霧骨柱林',spawn:[.72,-19.44,1.65],alsoSkip:/Night lilies|Spire|Bone|Thorn|Mist|Scree|Veins|Thicket|Wisp|Crack/i,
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
window.terrain={scene,renderer,camera,controls,home,time,pads,circuits,pitch,skylineCount:perches.length}
render()



