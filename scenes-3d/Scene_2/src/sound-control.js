const soundButton=document.createElement('button')
soundButton.type='button'
soundButton.id='ambience'
soundButton.innerHTML='<i aria-hidden="true"><b></b><b></b><b></b><b></b><b></b></i><span></span>'
const previewTools=document.createElement('div'),presetButton=document.createElement('button')
previewTools.id='previewTools'
presetButton.id='resetView'
previewTools.append(presetButton,soundButton)
document.body.append(previewTools)
installPresetView(presetButton)
let audioCtx,mix,active=false,chosen=false,navButton=presetButton,buttonEdge=false,stickEdge=false,owner='mouse',lastPointer
function describeSound(){
 soundButton.setAttribute('aria-pressed',String(active))
 soundButton.setAttribute('aria-label','環境音')
 soundButton.title=active?'關閉環境音':'開啟環境音'
 soundButton.querySelector('span').textContent=active?'環境音':'開啟環境音'
}
describeSound()
function updateSound(){if(mix&&active)mix.place(camera,controls.target)}
controls.addEventListener('change',updateSound)
async function setSound(on){
 chosen=true
 if(on){
  try{
   if(!audioCtx)audioCtx=new AudioContext({latencyHint:'playback'})
   if(audioCtx.state!=='running')await audioCtx.resume()
   if(!mix){
    mix=gorgeMix(audioCtx)
    mix.place(camera,controls.target,true);mix.start()
   }
  }catch(err){
   console.warn('環境音未啟用',err);describeSound();return
  }
 }
 active=on;updateSound();describeSound()
 mix?.fade(on&&!document.hidden)
}
function toggleSound(){setSound(!active)}
const tools=[presetButton,soundButton]
function claim(mode,target=navButton){
 if(target.disabled||target.hidden)target=presetButton
 if(mode!=='keyboard'&&tools.includes(document.activeElement))document.activeElement.blur()
 owner=mode;navButton=target
 document.body.dataset.mode=mode
 for(const b of tools)b.classList.toggle('selected',(mode==='keyboard'||mode==='pad')&&b===target)
 if(mode==='keyboard')target.focus({preventScroll:true})
}
function stepTool(mode,direction){
 const list=tools.filter(b=>!b.hidden&&!b.disabled),current=list.indexOf(navButton)
 const index=owner===mode&&current!==-1?(current+direction+list.length)%list.length:direction>0?0:list.length-1
 claim(mode,list[index])
}
window.addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse')return
 if(Math.abs(e.movementX)+Math.abs(e.movementY)>1||lastPointer&&Math.hypot(e.clientX-lastPointer.x,e.clientY-lastPointer.y)>2)claim('mouse')
 lastPointer={x:e.clientX,y:e.clientY}
})
window.addEventListener('pointerdown',e=>{
 const b=e.target.closest('button')
 claim(e.pointerType==='touch'?'touch':'mouse',tools.includes(b)?b:navButton)
},true)
window.addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return
 if(window.capsuleWalk?.live()&&e.code.startsWith('Arrow'))return
 if(!['Tab','Enter','Space','KeyM','KeyR','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))return
 e.preventDefault()
 if(e.repeat)return
 if(e.code==='Tab'||e.code.startsWith('Arrow')){
  stepTool('keyboard',e.shiftKey||e.code==='ArrowLeft'||e.code==='ArrowUp'?-1:1)
  return
 }
 claim('keyboard',e.code==='KeyM'?soundButton:e.code==='KeyR'?presetButton:navButton)
 navButton.click()
})
document.body.dataset.mode=owner

soundButton.addEventListener('click',toggleSound)
document.body.dataset.mode=owner
document.addEventListener('visibilitychange',async()=>{
 if(!audioCtx||!active)return
 if(document.hidden)mix.fade(false)
 else{if(audioCtx.state==='suspended')await audioCtx.resume();mix.fade(true)}
})
function clearSelection(){
 buttonEdge=true;stickEdge=true;lastPointer=null;claim('idle')
}
window.addEventListener('blur',clearSelection)
window.addEventListener('gamepaddisconnected',clearSelection)
function pollPad(){
 if(window.capsuleWalk?.live())return
 if(!document.hasFocus()||!navigator.getGamepads)return
 const pad=Array.from(navigator.getGamepads()).find(Boolean)
 if(!pad)return
 const down=i=>!!pad.buttons[i]?.pressed
 const x=(pad.axes[0]||0)+down(15)-down(14),y=(pad.axes[1]||0)+down(13)-down(12)
 const axis=Math.abs(x)>Math.abs(y)?x:y
 if(Math.abs(axis)<.34)stickEdge=false
 if(Math.abs(axis)>.56&&!stickEdge){stepTool('pad',Math.sign(axis));stickEdge=true}
 if(down(0)&&!buttonEdge){claim('pad');navButton.click()}
 buttonEdge=down(0)
}

window.sceneAudio={set:setSound,get active(){return active},get context(){return audioCtx},get mix(){return mix}}

