// Placeholder capsule walking (scenes-3d/_shared/capsule-walk.js). Spawn: end of the
// south-west road, the way in from Scene_2. Add #free to the address for the free-orbit preview.
// The Starfruit portrait build turns this off.
if(/*CAPSULE*/true){
 // Interactions, story triggers, walk zones and the spawn come from
 // public/maps/map_test01.scene3d.json (scenes-3d/_shared/scene-layout3d.js); edit them in MapEditor's 3D mode.
 const echoGLB=/*ECHO_GLB*/null,echoMeta=/*ECHO_META*/null
 // Echo is an NPC of the layout. #follow (walks beside Holt) and #duo (the staged stroll) bring back
 // the companion instead.
 const companionWanted=()=>['#follow','#duo'].includes(location.hash)
 const sceneLayout=installSceneLayout({
  characters:echoGLB?{echo:{load:()=>loadEcho(echoGLB,echoMeta)}}:{},withoutNpc:()=>window.echo?.placed?'echo':null,
  sceneId:'Scene_3',spawn:[2.75,16.1],objects,data:/*SCENE3D_DATA*/null,
  pickObject:e=>hitAt(e).root||null,quiet:()=>!!duo?.running
 })
 let duo=null
 const capsuleWalker=installCapsuleWalk({
  label:'星墜營地',spawn:()=>sceneLayout.spawn(),zones:()=>sceneLayout.zones(),blockers:()=>sceneLayout.blockers(),guides:()=>sceneLayout.guides(),
  // E already toggles the editor here, so there is no keyboard interaction key for now.
  interactKey:null,
  hooks:{owner:()=>owner,claim:m=>claim(m),step:d=>{claim('pad');step(d)},press:()=>navTarget.click(),editing:()=>editing||sceneLayout.editing,locked:()=>sceneLayout.locked}
 })
 onFrame.push((t,dt)=>capsuleWalker.update(dt))
 sceneLayout.attach(capsuleWalker);onFrame.push(t=>sceneLayout.update(t))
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
   // The companion (echo-avatar.js), when build.cjs found scenes-3d/_shared/echo/Echo-game.glb.
   let called=false
   const bring=()=>{if(!echoGLB||called||!companionWanted())return;called=true;return loadEcho(echoGLB,echoMeta).then(echo=>{
    const companion=installEchoCompanion(capsuleWalker,echo)
    onFrame.push((t,dt)=>companion.update(dt))
    window.echo=companion
    duo=installDuo(capsuleWalker,companion);onFrame.push((t,dt)=>duo.update(dt))
    if(location.hash==='#duo')duo.start()
    window.duo=duo
   })}
   window.addEventListener('hashchange',bring);return bring()
  }).catch(e=>console.error('Holt',e))
 }
}
