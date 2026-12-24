// MapEditor's 3D mode (?mapeditor=1#walk) walks with the shared capsule. The puzzle preview above keeps
// its own walker, floor rectangles and stepping stones, so nothing here runs without that address.
if(new URLSearchParams(location.search).has('mapeditor')){
 const walker=installSceneWalk({
  label:'水簾遺跡',spawn:[-2,-8.3,1.824],
  hooks:{owner:()=>owner,claim:m=>claim(m),step:d=>stepTool('pad',d),press:()=>navButton.click(),editing:()=>window.objectEditor?.editing}
 })
 const clock=new T.Clock(),frame=()=>{walker.update(Math.min(.1,clock.getDelta()));requestAnimationFrame(frame)}
 frame()
}
