// MapEditor's 3D mode (?mapeditor=1#walk) walks with the shared capsule. The puzzle preview above keeps
// its own walker, floor rectangles and stepping stones, so nothing here runs without that address.
if(!new URLSearchParams(location.search).has('mapeditor')){
 // The puzzle walk itself: Holt takes the capsule's place. Loaded here because the walker is made before SCENE3D.
 if(SCENE3D.holt&&location.hash!=='#capsule')loadHolt(SCENE3D.holt.glb,SCENE3D.holt.meta)
  .then(holt=>{tileWalker.setAvatar(holt);window.holt=holt}).catch(e=>console.error('Holt',e))
}else{
 const walker=installSceneWalk({
  label:'水簾遺跡',spawn:[-2,-8.3,1.824],
  hooks:{owner:()=>owner,claim:m=>claim(m),step:d=>stepTool('pad',d),press:()=>navButton.click(),editing:()=>window.objectEditor?.editing}
 })
 const clock=new T.Clock(),frame=()=>{walker.update(Math.min(.1,clock.getDelta()));requestAnimationFrame(frame)}
 frame()
}
