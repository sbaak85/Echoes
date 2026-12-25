// Placement (stories, exits, walk zones): scenes-3d/_shared/scene-layout3d.js, edited in MapEditor's 3D mode.
// Walking (scenes-3d/_shared/capsule-walk.js) with Holt as the player; add #capsule to the address for the plain capsule. Spawn: east bridge landing, the track from Scene_2.
// Add #free to the address for the original free-orbit preview.
const capsuleWalker=installSceneWalk({
 label:'星眠樹巢',spawn:[21,-2.2],
 hooks:{owner:()=>owner,claim:m=>claim(m),step:d=>stepTool('pad',d),press:()=>navButton.click(),editing:()=>window.objectEditor?.editing}
})
onFrame.push((t,dt)=>capsuleWalker.update(dt))
