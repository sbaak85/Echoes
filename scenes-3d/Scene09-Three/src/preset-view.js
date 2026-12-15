// Elevation is measured above the ground plane. Use each preview's saved
// orbit (including the fruit portrait), never the user's current orbit.
function installPresetView(button){
 const angles=[35,40,45,50]
 // The page opens at 40°, so the first press continues to 45°.
 let next=2
 button.type='button'
 button.setAttribute('aria-keyshortcuts','R')
 button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/><circle cx="12" cy="12" r="2"/></svg><span>固定視角</span><b></b>'
 const label=button.querySelector('b')
 function refreshAngle(){
  const angle=90-T.MathUtils.radToDeg(controls.getPolarAngle())
  const text=Number(angle.toFixed(1))+'°'
  if(label.textContent!==text)label.textContent=text
 }
 function describe(){
  button.setAttribute('aria-label','固定視角，重設並切換至 '+angles[next]+' 度')
 }
 function cycleAngle(){
  const angle=T.MathUtils.degToRad(angles[next])
  next=(next+1)%angles.length
  // home drains residual pan/rotation and restores the original zoom and target.
  home()
  const offset=controls.position0.clone().sub(controls.target0)
  const radius=offset.length()
  offset.y=0
  offset.setLength(radius*Math.cos(angle))
  offset.y=radius*Math.sin(angle)
  camera.position.copy(controls.target).add(offset)
  controls.update()
  describe()
 }
 button.addEventListener('click',cycleAngle)
 controls.addEventListener('change',refreshAngle)
 describe()
 refreshAngle()
}
