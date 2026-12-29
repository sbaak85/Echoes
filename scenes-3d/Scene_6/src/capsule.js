// Placement (stories, exits, walk zones): scenes-3d/_shared/scene-layout3d.js, edited in MapEditor's 3D mode.
// Walking (scenes-3d/_shared/capsule-walk.js) with Holt as the player; add #capsule to the address for the plain capsule. Spawn: top of the camp approach stair from Scene_3.
// Add #free to the address for the original free-orbit preview.
const capsuleWalker=installSceneWalk({
 label:'雙瀑古道',spawn:[-4.6,-17.5],
 hooks:{owner:()=>owner,claim:m=>claim(m),step:d=>stepTool('pad',d),press:()=>navButton.click(),editing:()=>window.objectEditor?.editing},
 game:{run:dt=>runFrames(dt),rest(){framesPaused=true}}
})
onFrame.push((t,dt)=>{if(!framesPaused)capsuleWalker.update(dt)})
