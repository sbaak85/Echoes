// Placement (stories, exits, walk zones): scenes-3d/_shared/scene-layout3d.js, edited in MapEditor's 3D mode.
// Placeholder capsule walking (scenes-3d/_shared/capsule-walk.js), same as Scene_1/2/3/6/09.
// Spawn: north upper floor beside the rope ladder, the way in from the plateau.
// Add #free to the address for the original free-orbit preview.
const capsuleWalker=installSceneWalk({
 label:'迴聲峽谷',spawn:(()=>{const p=WW(cx(CLIFF_Y-3),CLIFF_Y-3,UP);return [p.x,p.z,p.y]})(),water:/seep pool/i,
 hooks:{owner:()=>toolOwner,claim:m=>claim(m),step:()=>claim('pad'),press:()=>presetButton.click(),editing:()=>false}
})
onFrame.push((t,dt)=>capsuleWalker.update(dt))
