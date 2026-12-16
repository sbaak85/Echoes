// Placeholder capsule walking (scenes-3d/_shared/capsule-walk.js). Spawn: end of the
// south-west road, the way in from Scene_2. Add #free to the address for the free-orbit preview.
// The Starfruit portrait build turns this off.
if(/*CAPSULE*/true){
 const capsuleWalker=installCapsuleWalk({
  label:'星墜營地',spawn:[2.75,16.1],
  hooks:{owner:()=>owner,claim:m=>claim(m),step:d=>{claim('pad');step(d)},press:()=>navTarget.click(),editing:()=>editing}
 })
 onFrame.push((t,dt)=>capsuleWalker.update(dt))
}
