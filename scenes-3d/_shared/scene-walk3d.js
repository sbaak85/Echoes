// Capsule walking plus the 3D layout (scene-layout3d.js) in one call, for scenes without a camp
// editor of their own. Takes the installCapsuleWalk settings; SCENE3D comes from the build.
function installSceneWalk(cfg){
 const objects=[...window.objectEditor?.objects||[],...sceneObjects()]
 for(const o of objects){o.userData.id??=o.name;o.userData.label??=o.name}
 const layout=installSceneLayout({sceneId:SCENE3D.id,data:SCENE3D.data,spawn:cfg.spawn,objects,pickObject:e=>pickSceneObject(e,objects),characters:cfg.characters})
 const walker=installCapsuleWalk({...cfg,spawn:()=>layout.spawn(),zones:()=>layout.zones(),blockers:()=>layout.blockers(),guides:()=>layout.guides(),
  hooks:{...cfg.hooks,editing:()=>!!cfg.hooks.editing?.()||layout.editing,locked:()=>layout.locked}})
 layout.attach(walker)
 const step=walker.update
 walker.update=dt=>{step(dt);layout.update(performance.now()/1000)}
 return walker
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
