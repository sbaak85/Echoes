// Placeholder capsule walking (scenes-3d/_shared/capsule-walk.js), same as Scene_1/2/3/6/09.
// Spawn: inside the west entrance tunnel on the upper level (L2), the way in.
// Add #free to the address for the original free-orbit preview.
const capsuleWalker=installCapsuleWalk({
 label:'沉水聖殿',layers:14,spawn:[-19.5,-8,L2],water:/lake surface|basin pool|fall|ripple/i,
 hooks:{owner:()=>toolOwner,claim:m=>claim(m),step:()=>claim('pad'),press:()=>presetButton.click(),editing:()=>false}
})
onFrame.push((t,dt)=>capsuleWalker.update(dt))
