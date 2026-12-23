// Placeholder capsule walking (scenes-3d/_shared/capsule-walk.js). Spawn: end of the
// south-west road, the way in from Scene_2. Add #free to the address for the free-orbit preview.
// The Starfruit portrait build turns this off.
if(/*CAPSULE*/true){
 const capsuleWalker=installCapsuleWalk({
  label:'星墜營地',spawn:[2.75,16.1],
  // E already toggles the editor here, so there is no keyboard interaction key for now.
  interactKey:null,
  hooks:{owner:()=>owner,claim:m=>claim(m),step:d=>{claim('pad');step(d)},press:()=>navTarget.click(),editing:()=>editing}
 })
 onFrame.push((t,dt)=>capsuleWalker.update(dt))
 // Interaction prototype: the workbench. Click the desk (or A next to it) to walk to the
 // operator's side (+X, see terminal() in equipment.js), face the laptop and play Use.
 // The footprint and points follow the bench when the editor moves it.
 const bench=objects.find(o=>o.userData.id==='Workbench')
 if(bench){
  const at=(x,y,z)=>{bench.updateWorldMatrix(true,false);return bench.localToWorld(new T.Vector3(x,y,z))}
  capsuleWalker.addInteractable({
   id:'workbench',label:'工作桌',height:[0,1.25],reach:.3,loops:1,
   polygon:()=>[[.56,.84],[.56,-.84],[-.56,-.84],[-.56,.84]].map(([x,z])=>at(x,0,z)),
   points:()=>[at(.74,0,-.03)],
   lookAt:()=>at(.06,.8,-.03),
   onUse:it=>console.info('[interaction] use',it.id),
   onDone:it=>console.info('[interaction] done',it.id)
  })
 }
 // Holt replaces the capsule when build.cjs found the game GLB (scenes-3d/_shared/holt/,
 // exported by characters-3d/holt-blender/scripts/holt_game_export.py). Add #capsule to keep the capsule.
 const holtGLB=/*HOLT_GLB*/null,holtMeta=/*HOLT_META*/null
 if(holtGLB&&location.hash!=='#capsule'){
  loadHolt(holtGLB,holtMeta).then(holt=>{
   capsuleWalker.setAvatar(holt)
   // Scene shadows are rendered once; refresh them every frame so Holt's shadow follows him.
   // The sun's shadow camera tracks him to keep the shadow sharp wherever he walks.
   const offset=sun.position.clone().sub(sun.target.position)
   onFrame.push(()=>{
    const p=capsuleWalker.feet
    sun.target.position.set(p.x,p.y,p.z);sun.position.copy(p).add(offset)
    sun.target.updateMatrixWorld();renderer.shadowMap.needsUpdate=true
   })
   window.holt=holt
  }).catch(e=>console.error('Holt',e))
 }
}
