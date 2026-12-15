// 調整物件：與 Scene_3 相同的面板。可調整的物件放進 editableObjects（每個物件需要唯一的 name 與 userData.label）。
// 目前這個場景還沒有可調整的物件，所以清單留空，面板的按鈕都會停用。
const editorScene={id:'Scene09',code:'SCENE　09',name:'水簾遺跡'}
const editableObjects=[]
{
 const canvas=renderer.domElement
 const editButton=document.createElement('button')
 editButton.type='button';editButton.id='objectEdit'
 editButton.setAttribute('aria-expanded','false');editButton.setAttribute('aria-controls','objectInspector');editButton.setAttribute('aria-keyshortcuts','E')
 editButton.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m12 2 9 5v10l-9 5-9-5V7l9-5ZM3 7l9 5 9-5M12 12v10m-5-17 9 5"/></svg><span>調整物件</span>'
 previewTools.append(editButton)
 const panel=document.createElement('section')
 panel.id='objectInspector';panel.hidden=true;panel.setAttribute('aria-label','物件調整')
 panel.innerHTML=`<header><small>${editorScene.code}</small><span>${editorScene.name}</span></header>
<div class="oe-switch"><button type="button" data-act="prev" aria-label="上一件">‹</button><strong></strong><button type="button" data-act="next" aria-label="下一件">›</button></div>
<div class="oe-coords"></div>
<div class="oe-scale"><button type="button" data-act="smaller">−</button><span aria-live="polite"></span><button type="button" data-act="larger">＋</button></div>
<p class="oe-help"></p>
<div class="oe-row"><button type="button" data-act="undo">復原</button><button type="button" data-act="origin">物件歸位</button></div>
<div class="oe-row"><button type="button" data-act="save">匯出配置</button></div>
<small class="oe-stored"></small>`
 document.body.append(panel)
 const q=s=>panel.querySelector(s),act=name=>q(`[data-act="${name}"]`)
 const panelButtons=[...panel.querySelectorAll('button')]
 tools.push(editButton,...panelButtons)
 const status=document.createElement('output');status.className='oe-notice';status.setAttribute('aria-live','polite');document.body.append(status)
 let noticeTimer
 function notice(text){clearTimeout(noticeTimer);status.textContent=text;status.classList.add('show');noticeTimer=setTimeout(()=>status.classList.remove('show'),2150)}

 const storeKey='Echoes.'+editorScene.id+'.v1',minScale=.4,maxScale=1.55
 const restYaw=new Map(editableObjects.map(o=>[o,o.rotation.y]))
 const wrapYaw=deg=>((deg%360)+360)%360
 const heading=o=>wrapYaw(Math.round((o.rotation.y-restYaw.get(o))*1800/Math.PI)/10)
 let selected=editableObjects[0]||null,editing=false,historyList=[],drag=null
 function layout(){
  return {scene:editorScene.id,version:1,objects:editableObjects.map(o=>{
   const row={id:o.name,x:+o.position.x.toFixed(4),y:+o.position.y.toFixed(4),z:+o.position.z.toFixed(4),scale:+o.scale.x.toFixed(3)}
   if(heading(o))row.yaw=+heading(o).toFixed(1)
   return row
  })}
 }
 function applyRow(o,row){
  if(!o||!row||!Number.isFinite(row.x)||!Number.isFinite(row.z))return
  o.position.set(row.x,Number.isFinite(row.y)?row.y:o.position.y,row.z)
  o.rotation.y=restYaw.get(o)+(Number.isFinite(row.yaw)?wrapYaw(row.yaw)*Math.PI/180:0)
  if(Number.isFinite(row.scale))o.scale.setScalar(Math.max(minScale,Math.min(maxScale,row.scale)))
 }
 function loadLayout(data){
  if(data?.scene!==editorScene.id||!Array.isArray(data.objects))return false
  for(const o of editableObjects)applyRow(o,data.objects.find(r=>r.id===o.name))
  if(renderer.shadowMap)renderer.shadowMap.needsUpdate=true
  return true
 }
 const original=layout()
 try{loadLayout(JSON.parse(localStorage.getItem(storeKey)))}catch{}
 function save(){
  if(editableObjects.length)try{localStorage.setItem(storeKey,JSON.stringify(layout()))}catch{q('.oe-stored').textContent='無法自動儲存，請匯出配置'}
  if(renderer.shadowMap)renderer.shadowMap.needsUpdate=true
  refresh()
 }
 function commit(before){
  if(JSON.stringify(before)===JSON.stringify(layout()))return
  historyList.push(before);if(historyList.length>64)historyList.shift()
  save()
 }
 function undo(){const item=historyList.pop();if(item){loadLayout(item);save();notice('已復原上一步')}}
 function cycle(d){if(!editableObjects.length)return;selected=editableObjects[(editableObjects.indexOf(selected)+d+editableObjects.length)%editableObjects.length];refresh()}
 function changeScale(d){
  if(!selected)return
  const before=layout()
  selected.scale.setScalar(Math.max(minScale,Math.min(maxScale,Math.round((selected.scale.x+d)*100)/100)))
  commit(before)
 }
 function refresh(){
  const has=!!selected
  q('.oe-switch strong').textContent=has?(selected.userData.label||selected.name):''
  q('.oe-coords').textContent=has?'X '+selected.position.x.toFixed(2)+'   Z '+selected.position.z.toFixed(2)+'   '+heading(selected).toFixed(1)+'°':''
  q('.oe-scale span').textContent=has?'大小　'+Math.round(100*selected.scale.x)+'%':''
  q('.oe-help').textContent=has?'拖曳物件移動，拖曳空地旋轉視角。按住 Ctrl 左右拖曳，旋轉所選物件。':''
  q('.oe-stored').textContent=has?'配置自動儲存在此裝置':''
  const off=!editing
  act('prev').disabled=act('next').disabled=off||editableObjects.length<2
  act('smaller').disabled=off||!has||selected.scale.x<=minScale
  act('larger').disabled=off||!has||selected.scale.x>=maxScale
  act('undo').disabled=off||!historyList.length
  act('origin').disabled=off||!has
  act('save').disabled=off||!editableObjects.length
  if(navButton.disabled||panel.hidden&&panelButtons.includes(navButton))claim(owner,editButton)
  else claim(owner,navButton)
 }
 function toggleEdit(){
  stopDrag(true);editing=!editing;panel.hidden=!editing
  editButton.setAttribute('aria-expanded',String(editing))
  editButton.querySelector('span').textContent=editing?'完成調整':'調整物件'
  refresh()
 }
 // 拖曳：在物件目前高度的水平面上移動；Ctrl＋左右拖曳旋轉
 const raycaster=new T.Raycaster(),pointer=new T.Vector2()
 function rayAt(e){const b=canvas.getBoundingClientRect();pointer.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);raycaster.setFromCamera(pointer,camera);return raycaster}
 function rootOf(obj){while(obj&&!editableObjects.includes(obj))obj=obj.parent;return obj||null}
 function planePoint(e,y){return rayAt(e).ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-y),new T.Vector3())}
 function stopDrag(cancel){
  if(!drag)return
  const {before,pid}=drag;drag=null
  if(cancel)loadLayout(before);else commit(before)
  controls.enabled=true
  if(canvas.hasPointerCapture(pid))canvas.releasePointerCapture(pid)
  refresh()
 }
 canvas.addEventListener('pointerdown',e=>{
  if(!editing||e.button!==0||drag||!editableObjects.length)return
  if(e.ctrlKey&&selected){
   e.stopImmediatePropagation();controls.enabled=false
   drag={pid:e.pointerId,before:layout(),x:e.clientX,yaw:heading(selected)};canvas.setPointerCapture(e.pointerId);return
  }
  const hit=rayAt(e).intersectObjects(editableObjects,true).find(h=>h.object.visible&&rootOf(h.object))
  if(!hit)return
  e.stopImmediatePropagation();controls.enabled=false;selected=rootOf(hit.object);refresh()
  const p=planePoint(e,selected.position.y)
  if(!p){controls.enabled=true;return}
  drag={pid:e.pointerId,before:layout(),offset:p.sub(selected.position),x:e.clientX,y:e.clientY}
  canvas.setPointerCapture(e.pointerId)
 },true)
 canvas.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.pid)return
  if(drag.yaw!==undefined){selected.rotation.y=restYaw.get(selected)+wrapYaw(drag.yaw+(e.clientX-drag.x)*.5)*Math.PI/180;refresh();return}
  if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return
  const p=planePoint(e,selected.position.y)
  if(p){selected.position.set(p.x-drag.offset.x,selected.position.y,p.z-drag.offset.z);refresh()}
 },true)
 canvas.addEventListener('pointerup',e=>{if(drag?.pid===e.pointerId)stopDrag(false)},true)
 canvas.addEventListener('lostpointercapture',e=>{if(drag?.pid===e.pointerId)stopDrag(true)})
 canvas.addEventListener('pointercancel',()=>stopDrag(true))

 editButton.addEventListener('click',toggleEdit)
 act('prev').onclick=()=>cycle(-1);act('next').onclick=()=>cycle(1)
 act('smaller').onclick=()=>changeScale(-.01);act('larger').onclick=()=>changeScale(.01)
 act('undo').onclick=undo
 act('origin').onclick=()=>{if(!selected)return;const before=layout();applyRow(selected,original.objects.find(r=>r.id===selected.name));commit(before)}
 act('save').onclick=()=>{
  if(!editableObjects.length)return
  const a=document.createElement('a');a.download=editorScene.id+'-layout.json'
  a.href=URL.createObjectURL(new Blob([JSON.stringify(layout(),null,2)],{type:'application/json'}));a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1500)
 }
 window.addEventListener('dragover',e=>e.preventDefault())
 window.addEventListener('drop',async e=>{
  e.preventDefault()
  const f=e.dataTransfer?.files[0]
  if(!f||f.size>65536||!f.name.endsWith('.json'))return
  try{const before=layout();if(!loadLayout(JSON.parse(await f.text())))throw Error();commit(before);notice('已載入物件配置')}
  catch{notice('請使用 '+editorScene.id+' 的配置檔')}
 })
 // 鍵盤：E 開關面板、Esc 關閉、[ ] 切換物件、− ＋ 調整大小、Z 復原（方向鍵與 Tab 沿用原本的按鈕巡覽）
 window.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing||e.repeat)return
  const k=e.key.toLowerCase()
  if(k==='e'||k==='escape'&&editing){e.preventDefault();claim('keyboard',editButton);toggleEdit();return}
  if(!editing)return
  if(k==='['||k===']'){e.preventDefault();claim('keyboard');cycle(k==='['?-1:1)}
  else if(k==='-'||k==='+'||k==='='){e.preventDefault();claim('keyboard');changeScale(k==='-'?-.01:.01)}
  else if(k==='z'){e.preventDefault();claim('keyboard');undo()}
 })
 // 手把：B 關閉面板（左搖桿／十字鍵巡覽與 A 確認沿用原本的 pollPad）
 let padB=true
 window.addEventListener('blur',()=>{padB=true;stopDrag(true)})
 ;(function padLoop(){
  const pad=document.hasFocus()&&navigator.getGamepads?Array.from(navigator.getGamepads()).find(Boolean):null
  const b=!!pad?.buttons[1]?.pressed
  if(b&&!padB&&editing){claim('pad',editButton);toggleEdit()}
  padB=b
  requestAnimationFrame(padLoop)
 })()
 refresh()
 window.objectEditor={layout,loadLayout,original,undo,cycle,changeScale,toggleEdit,get editing(){return editing},get selected(){return selected},objects:editableObjects}
}
