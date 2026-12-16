// Placeholder capsule walking (scenes-3d/_shared/capsule-walk.js). Spawn: east bridge landing, the track from Scene_2.
// Add #free to the address for the original free-orbit preview.
const capsuleWalker=installCapsuleWalk({
 label:'星眠樹巢',spawn:[21,-2.2],
 hooks:{owner:()=>owner,claim:m=>claim(m),step:d=>stepTool('pad',d),press:()=>navButton.click(),editing:()=>window.objectEditor?.editing}
})
onFrame.push((t,dt)=>capsuleWalker.update(dt))
