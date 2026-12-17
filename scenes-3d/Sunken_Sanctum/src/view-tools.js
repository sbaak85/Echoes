// 固定視角按鈕：與 Scene_1、Scene_2、Scene_3、Scene_6、Scene09 相同的 35°→40°→45°→50° 循環。
// 俯角以地面為基準；每次按下都先回到預設視角（清掉平移、旋轉與縮放），再套用下一個俯角。
function installPresetView(button){
 const angles=[35,40,45,50]
 // 從預設俯角之後的下一檔開始，第一次按下就有明顯變化。
 let next=angles.findIndex(a=>a>HOME_ANGLE+.5);if(next<0)next=0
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
const previewTools=document.createElement('div'),presetButton=document.createElement('button')
previewTools.id='previewTools'
presetButton.id='resetView'
previewTools.append(presetButton)
document.body.append(previewTools)
installPresetView(presetButton)
// 輸入擁有者：滑鼠、觸控、鍵盤、手把同一時間只顯示一種回饋（見 browser-ui-focus-visuals）。
let toolOwner='mouse',padButtonEdge=false,padStickEdge=false,lastPointer
function claim(mode){
 if(mode!=='keyboard'&&document.activeElement===presetButton)presetButton.blur()
 toolOwner=mode
 document.body.dataset.mode=mode
 presetButton.classList.toggle('selected',mode==='keyboard'||mode==='pad')
 if(mode==='keyboard')presetButton.focus({preventScroll:true})
}
addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse')return
 if(Math.abs(e.movementX)+Math.abs(e.movementY)>1||lastPointer&&Math.hypot(e.clientX-lastPointer.x,e.clientY-lastPointer.y)>2)claim('mouse')
 lastPointer={x:e.clientX,y:e.clientY}
})
addEventListener('pointerdown',e=>claim(e.pointerType==='touch'?'touch':'mouse'),true)
addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return
 // 膠囊行走時方向鍵交給行走，手把也由行走模組讀取。
 if(window.capsuleWalk?.live()&&e.code.startsWith('Arrow'))return
 if(!['Tab','Enter','Space','KeyR','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))return
 e.preventDefault()
 if(e.repeat)return
 claim('keyboard')
 if(e.code==='Enter'||e.code==='Space'||e.code==='KeyR')presetButton.click()
})
function clearSelection(){padButtonEdge=true;padStickEdge=true;lastPointer=null;claim('idle')}
addEventListener('blur',clearSelection)
addEventListener('gamepaddisconnected',clearSelection)
claim('mouse')
function pollPad(){
 if(window.capsuleWalk?.live())return
 if(!document.hasFocus()||!navigator.getGamepads)return
 let pad
 try{pad=Array.from(navigator.getGamepads()).find(Boolean)}catch{return}
 if(!pad)return
 const down=i=>!!pad.buttons[i]?.pressed
 const x=(pad.axes[0]||0)+down(15)-down(14),y=(pad.axes[1]||0)+down(13)-down(12)
 const axis=Math.abs(x)>Math.abs(y)?x:y
 if(Math.abs(axis)<.34)padStickEdge=false
 if(Math.abs(axis)>.56&&!padStickEdge){claim('pad');padStickEdge=true}
 if(down(0)&&!padButtonEdge){claim('pad');presetButton.click()}
 padButtonEdge=down(0)
}
