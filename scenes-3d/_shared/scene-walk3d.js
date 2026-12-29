// Capsule walking plus the 3D layout (scene-layout3d.js) in one call, for scenes without a camp
// editor of their own. Takes the installCapsuleWalk settings, and floorAt(x,z) where the baked height is not the
// true floor beside the walkable ground; SCENE3D comes from the build.
// game: {run(dt),rest()} lets the 2D game have the scene as its map (scene-hosted3d.js): run is one frame of
// everything that moves in it, rest stops the page's own drawing. It needs SCENE3D.frame (app/world3d-frames.json).
function installSceneWalk(cfg){
 const hosted=!!cfg.game&&!!SCENE3D.frame&&embeddedInGame()
 if(hosted)cfg={...cfg,director:sceneDirector()}
 const objects=[...window.objectEditor?.objects||[],...sceneObjects()]
 for(const o of objects){o.userData.id??=o.name;o.userData.label??=o.name}
 const layout=installSceneLayout({sceneId:SCENE3D.id,data:SCENE3D.data,spawn:cfg.spawn,objects,pickObject:e=>pickSceneObject(e,objects),characters:SCENE3D.crew?{...crewModels(SCENE3D.crew),...cfg.characters}:cfg.characters,director:cfg.director,floorAt:cfg.floorAt})
 const walker=installCapsuleWalk({...cfg,spawn:()=>layout.spawn(),zones:()=>layout.zones(),blockers:()=>layout.blockers(),guides:()=>layout.guides(),
  hooks:{...cfg.hooks,editing:()=>!!cfg.hooks.editing?.()||layout.editing,locked:()=>layout.locked}})
 layout.attach(walker)
 const step=walker.update
 let follow=null
 walker.update=dt=>{step(dt);follow?.();layout.update(performance.now()/1000)}
 // Holt replaces the capsule when the build includes him (walkModules, holt:true). Add #capsule to keep the capsule.
 if(SCENE3D.holt&&location.hash!=='#capsule')loadHolt(SCENE3D.holt.glb,SCENE3D.holt.meta).then(async holt=>{
  await renderer.compileAsync(holt.root,camera,scene)
  walker.setAvatar(holt);follow=sunFollower(walker);window.holt=holt
  if(!hosted)return
  let frames=0;onFrame.push(()=>{frames++})
  hostLiveScene({sceneId:SCENE3D.id,frame:SCENE3D.frame,walker,layout3d:layout,director:cfg.director,characters:()=>holt.root.parent,fit,
   tick:walker.update,frames:cfg.game.run,ready:()=>frames>3&&layout.npcs.ready(),pause:cfg.game.rest})
 }).catch(e=>console.error('Holt',e))
 return walker
}
// Scene shadows are rendered once; refresh them every frame so the player's shadow follows him.
// The sun's shadow camera tracks him to keep the shadow sharp wherever he walks.
// The free view and the editors get the scene's own fixed sun back.
function sunFollower(walker){
 const home=sun.target.position.clone(),offset=sun.position.clone().sub(home);let on=false
 const aim=p=>{sun.target.position.copy(p);sun.position.copy(p).add(offset);sun.target.updateMatrixWorld();renderer.shadowMap.needsUpdate=true}
 return ()=>{
  if(walker.live()){on=true;aim(walker.feet)}
  else if(on){on=false;aim(home)}
 }
}
// Separate, named, prop-sized things that can be made interactive. Terrain and foliage are merged
// into large meshes and are left out; ids count same-named parts in build order.
function sceneObjects(){
 const own=window.objectEditor?.objects||[],found=new Set(),sizes=new Map(),count=new Map(),size=new T.Vector3()
 const fits=o=>{
  if(!sizes.has(o)){const b=new T.Box3().setFromObject(o);b.getSize(size);sizes.set(o,!b.isEmpty()&&Math.max(size.x,size.z)<=8&&Math.max(size.x,size.y,size.z)>=.25&&size.y<=12)}
  return sizes.get(o)
 }
 scene.updateMatrixWorld(true)
 scene.traverseVisible(o=>{
  if(!o.isMesh||o.isInstancedMesh||o.userData.capsule)return
  const m=Array.isArray(o.material)?o.material[0]:o.material
  if(!m||m.transparent||m.visible===false||!fits(o))return
  let root=o
  for(let p=o.parent;p&&p!==scene&&fits(p);p=p.parent){if(own.includes(p))return;root=p}
  if(root.name||root.userData.label)found.add(root)
 })
 return [...found].map(o=>{
  const n=(count.get(o.name)||0)+1;count.set(o.name,n)
  o.userData.id=o.name+'#'+n;o.userData.label??=o.name+(n>1?' '+n:'');return o
 })
}
const objectRay=new T.Raycaster()
function pickSceneObject(e,objects){
 const r=renderer.domElement.getBoundingClientRect()
 objectRay.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera)
 for(const hit of objectRay.intersectObjects(objects,true))for(let o=hit.object;o;o=o.parent)if(objects.includes(o))return o
 return null
}
