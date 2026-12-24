// Placement (stories, exits, walk zones): scenes-3d/_shared/scene-layout3d.js, edited in MapEditor's 3D mode.
// Placeholder capsule walking (scenes-3d/_shared/capsule-walk.js), same as Scene_1/2/3/6/09.
// Spawn: the south rim notch where the spiral ledge begins.
// Add #free to the address for the original free-orbit preview.
const capsuleWalker=installSceneWalk({
 label:'墜星坑',spawn:(()=>{const [x,y,z]=ledgePoint(.01);return [x,y,z]})(),water:/rain pool/i,
 hooks:{owner:()=>toolOwner,claim:m=>claim(m),step:()=>claim('pad'),press:()=>presetButton.click(),editing:()=>false}
})
onFrame.push((t,dt)=>capsuleWalker.update(dt))
