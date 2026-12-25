// The editor operates on scene roots; ordinary orbit and fruit picking are available with the panel closed.
const hud=document.createElement('div')
hud.id='hud'
hud.innerHTML=`<div id="tray">
<button id="resetView"></button>
<button id="audio" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4"/></svg><span>環境音</span></button>
<button id="edit" aria-expanded="false" aria-controls="inspector"><svg viewBox="0 0 24 24"><path d="m12 2 9 5v10l-9 5-9-5V7l9-5ZM3 7l9 5 9-5M12 12v10m-5-17 9 5"/></svg><span>調整物件</span></button>
</div>
<section id="inspector" hidden aria-label="物件調整"><header><small>SCENE　03</small><span>星墜營地</span></header>
<div id="switch"><button id="prev" aria-label="上一件">‹</button><strong></strong><button id="next" aria-label="下一件">›</button></div>
<div id="coords"></div>
<div id="scale"><button id="smaller">−</button><span aria-live="polite"></span><button id="larger">＋</button></div>
<p id="help">拖曳物件移動，拖曳空地旋轉視角。</p>
<div class="row"><button id="undo">復原</button><button id="origin">物件歸位</button></div>
<div class="row"><button id="restoreFruit">恢復果實</button><button id="save">匯出配置</button></div>
<small id="stored">配置自動儲存在此裝置</small></section>`
document.body.append(hud)
let statusText=document.createElement('output');statusText.setAttribute('aria-live','polite');document.body.append(statusText)
const el=id=>document.getElementById(id)
let timeout
function notice(text){clearTimeout(timeout);statusText.textContent=text;statusText.classList.add('show');timeout=setTimeout(()=>statusText.classList.remove('show'),2150)}
const originalLabel='Echoes.Scene_3.v1'
let selected=ship,editing=false,historyList=[],drag=null,press=null
// Relative degrees keep the authored crate orientations intact for v1 saves.
const restYaw=new Map(objects.map(o=>[o,o.rotation.y]))
const wrapYaw=deg=>((deg%360)+360)%360
const heading=o=>wrapYaw(Math.round((o.rotation.y-restYaw.get(o))*1800/pi)/10)
function layout(){
 return {scene:'Scene_3',version:1,objects:objects.map(o=>{
  const row={id:o.name,x:+o.position.x.toFixed(4),z:+o.position.z.toFixed(4),scale:+o.scale.x.toFixed(3)}
  if(heading(o))row.yaw=+heading(o).toFixed(1)
  return row
 }),fruit:fruits.map(f=>f.visible)}
}
const minScale=.4,maxScale=1.55
function setObjectScale(o,value){
 if(Number.isFinite(value))o.scale.setScalar(max(minScale,min(maxScale,value)))
}
function applyRow(o,data){
 if(!data||!Number.isFinite(data.x)||!Number.isFinite(data.z))return
 o.position.set(data.x,0,data.z)
 o.rotation.y=restYaw.get(o)+(Number.isFinite(data.yaw)?wrapYaw(data.yaw)*pi/180:0)
 setObjectScale(o,data.scale)
}
function loadLayout(data){
 if(data?.scene!=='Scene_3'||!Array.isArray(data.objects)||!Array.isArray(data.fruit))return
 for(let o of objects)applyRow(o,data.objects.find(row=>row.id===o.name))
 fruits.forEach((f,i)=>f.visible=data.fruit[i]!==false)
 renderer.shadowMap.needsUpdate=true
}
// Capture the camp defaults before applying any browser-specific edits.
for(const row of /*CAMP_DEFAULTS*/[])applyRow(objects.find(o=>o.name===row.id),row)
const original=layout()
try{loadLayout(JSON.parse(localStorage.getItem(originalLabel)))}catch{el('stored').textContent='瀏覽器無法讀取上次配置'}
function save(){
 try{localStorage.setItem(originalLabel,JSON.stringify(layout()))}catch{el('stored').textContent='無法自動儲存，請匯出配置'}
 renderer.shadowMap.needsUpdate=true;refresh()
}
function commit(before){
 if(JSON.stringify(before)===JSON.stringify(layout()))return
 historyList.push(before);if(historyList.length>64)historyList.shift()
 save()
}
function undo(){
 let item=historyList.pop()
 if(item){loadLayout(item);save();notice('已復原上一步')}
}
const focusRing=part(air,new T.RingGeometry(.981,1,112),flat(0xa1f7ef,{transparent:true,opacity:.85,side:T.DoubleSide,depthWrite:false}),0,.036,0)
focusRing.rotation.x=-pi/2;focusRing.castShadow=false;focusRing.visible=false
const dims=[[2.06,5.24],[1.07,.97],[1.55,.98],[.61,.55],[.69,.6],[.94,1.37],[.9,.94],[1.37,1.09],[.62,.62],[1.35,1.35],[.91,.91],[1.23,1.12]]
function refresh(){
 const count=fruits.filter(f=>f.visible).length
 const i=objects.indexOf(selected),{x,z}=selected.position
 const label=selected.userData.label,size=selected.scale.x
 el('switch').querySelector('strong').textContent=label
 el('scale').querySelector('span').textContent='大小　'+Math.round(100*size)+'%'
 el('smaller').setAttribute('aria-label','縮小'+label)
 el('larger').setAttribute('aria-label','放大'+label)
 el('smaller').disabled=size<=minScale;el('larger').disabled=size>=maxScale
 el('coords').textContent='X '+x.toFixed(2)+'   Z '+z.toFixed(2)+'   '+heading(selected).toFixed(1)+'°'
 el('restoreFruit').textContent='補回果實 '+count+'/5';el('restoreFruit').disabled=count===5
 el('undo').disabled=!historyList.length
 el('help').textContent=(selected===tree?'點果實可摘取，拖曳樹幹可移植。':'拖曳物件移動，拖曳空地旋轉視角。')+'按住 Ctrl 左右拖曳，旋轉所選物件。'
 focusRing.visible=editing
 focusRing.scale.set(dims[i][0]*selected.scale.x,dims[i][1]*selected.scale.x,1)
 focusRing.rotation.set(-pi/2,selected.rotation.y,0,'YXZ');focusRing.position.set(x,.036,z)
 if(typeof syncNav==='function')syncNav()
}
const raycaster=new T.Raycaster(),pointer=new T.Vector2()
function ray(x,y){
 const b=view.getBoundingClientRect()
 pointer.set((x-b.left)/b.width*2-1,1-(y-b.top)/b.height*2)
 raycaster.setFromCamera(pointer,camera)
 return raycaster
}
function hitAt(e){
 const probe=ray(e.clientX,e.clientY)
 const hits=probe.intersectObjects(objects,true)
 for(let h of hits){
  if(!h.object.isMesh||h.object.material===shadeMat||['Contact','Root soil • feathered','Conduit'].includes(h.object.name))continue
  let p=h.object,fruit=null
  while(p&&p!==dynamic){
   if(!p.visible)break
   if(p.userData.fruit!==undefined)fruit=p
   if(p.parent===dynamic)return {root:p,fruit}
   p=p.parent
  }
 }
 return {}
}
const floorPlane=new T.Plane(vec(0,1,0),0)
function floorPoint(e){return ray(e.clientX,e.clientY).ray.intersectPlane(floorPlane,new V())}
function stopDrag(cancel){
 if(drag){
  const {before,pid}=drag;drag=null
  if(cancel)loadLayout(before)
  else commit(before)
  controls.enabled=true;delete view.dataset.moving
  if(view.hasPointerCapture(pid))view.releasePointerCapture(pid)
  refresh()
 }
 press=null
}
function select(obj){selected=obj;refresh()}
function place(o,x,z){
 if(!Number.isFinite(x)||!Number.isFinite(z))return false
 o.position.set(x,0,z);refresh();renderer.shadowMap.needsUpdate=true;return true
}
function pickFruit(f){
 if(!f||!f.visible)return
 const before=layout();f.visible=false;commit(before)
 notice('已摘下果實　'+fruits.filter(o=>!o.visible).length+' / 5')
}
view.addEventListener('pointerdown',e=>{
 if(e.button!==0||drag)return
 if(editing&&e.ctrlKey){
  e.stopImmediatePropagation();controls.enabled=false;press=null
  drag={pid:e.pointerId,root:selected,before:layout(),x:e.clientX,y:e.clientY,yaw:heading(selected)}
  view.setPointerCapture(e.pointerId);view.dataset.moving='true'
  return
 }
 const {root,fruit}=hitAt(e)
 if(fruit)press={x:e.clientX,y:e.clientY,pid:e.pointerId,fruit}
 if(editing&&root){
  e.stopImmediatePropagation();controls.enabled=false;select(root)
  const p=floorPoint(e)
  drag={pid:e.pointerId,offset:p.sub(root.position),root,before:layout(),x:e.clientX,y:e.clientY}
  view.setPointerCapture(e.pointerId);view.dataset.moving='true'
 }
},true)
view.addEventListener('pointermove',e=>{
 if(press&&hypot(e.clientX-press.x,e.clientY-press.y)>5)press=null
 if(!drag||e.pointerId!==drag.pid)return
 if(drag.yaw!==undefined){
  const dx=e.clientX-drag.x
  drag.root.rotation.y=restYaw.get(drag.root)+wrapYaw(drag.yaw+dx*.5)*pi/180
  refresh();renderer.shadowMap.needsUpdate=true
  return
 }
 if(hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return
 let q=floorPoint(e).sub(drag.offset)
 place(drag.root,q.x,q.z)
},true)
view.addEventListener('pointerup',e=>{
 if(press?.pid===e.pointerId&&hypot(e.clientX-press.x,e.clientY-press.y)<5){const f=press.fruit;press=null;stopDrag(false);pickFruit(f)}
 press=null
 if(drag?.pid===e.pointerId)stopDrag(false)
},true)
view.addEventListener('lostpointercapture',e=>{if(drag?.pid===e.pointerId)stopDrag(true)})
view.addEventListener('pointercancel',()=>stopDrag(true))
view.addEventListener('dblclick',e=>{if(!(editing&&e.ctrlKey)&&!hitAt(e).root)home()})
function cycle(d){select(objects[(objects.indexOf(selected)+d+objects.length)%objects.length])}
function changeScale(d){
 const before=layout()
 setObjectScale(selected,Math.round((selected.scale.x+d)*100)/100)
 commit(before)
}
function moveBy(dx,dz){
 const before=layout()
 if(place(selected,selected.position.x+dx,selected.position.z+dz))commit(before)
}
function toggleEdit(){
 stopDrag(true);editing=!editing;el('inspector').hidden=!editing
 el('edit').setAttribute('aria-expanded',String(editing))
 el('edit').querySelector('span').textContent=editing?'完成調整':'調整物件'
 refresh()
}
el('edit').onclick=toggleEdit;installPresetView(el('resetView'))
el('prev').onclick=()=>cycle(-1);el('next').onclick=()=>cycle(1)
el('undo').onclick=undo
el('origin').onclick=()=>{const before=layout();applyRow(selected,original.objects.find(o=>o.id===selected.name));commit(before)}
el('restoreFruit').onclick=()=>{const before=layout();fruits.forEach(f=>f.visible=true);commit(before)}
el('smaller').onclick=()=>changeScale(-.01);el('larger').onclick=()=>changeScale(.01)
el('save').onclick=()=>{
 const a=document.createElement('a');a.download='Scene_3-layout.json'
 a.href=URL.createObjectURL(new Blob([JSON.stringify(layout(),null,2)],{type:'application/json'}));a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),1500)
}
window.addEventListener('dragover',e=>e.preventDefault())
window.addEventListener('drop',async e=>{
 e.preventDefault()
 const f=e.dataTransfer?.files[0]
 if(!f||f.size>16384||!f.name.endsWith('.json'))return
 try{
  const before=layout(),data=JSON.parse(await f.text())
  if(data.scene!=='Scene_3'||!Array.isArray(data.fruit)||!Array.isArray(data.objects))throw Error()
  loadLayout(data);commit(before);notice('已載入物件配置')
 }catch{notice('請使用 Scene_3 的配置檔')}
})
let ctx,mix,active=false
el('audio').onclick=async()=>{
 if(!ctx)ctx=new AudioContext()
 if(ctx.state!=='running')await ctx.resume()
 if(!mix){mix=canopyMix(ctx);mix.place(camera,controls.target,true);mix.start()}
 active=!active;if(active)mix.place(camera,controls.target,true)
 mix.fade(active);el('audio').setAttribute('aria-pressed',String(active))
}
window.sceneAudio={get active(){return active},set:async on=>{if(on!==active)await el('audio').onclick()}}
let lastFire=''
onFrame.push(()=>{
 if(!active)return
 const key=[hearth.position.x,hearth.position.z,hearth.scale.x].join('/')
 if(lastFire!==key){lastFire=key;mix.place(camera,controls.target)}
})
controls.addEventListener('change',()=>{if(active)mix.place(camera,controls.target)})
document.addEventListener('visibilitychange',()=>mix?.fade(active&&!document.hidden))

// Keyboard, direct touch, pointer and pad share one navigation owner.
let owner='mouse',navTarget=el('edit'),held=false,axisLatch=true,padTime=0,mouseXY=null
function enabled(){return [...hud.querySelectorAll('button')].filter(o=>!o.disabled&&o.offsetWidth)}
function syncNav(){
 const all=enabled()
 if(editing&&navTarget.disabled&&navTarget.parentElement===el('scale')){
  navTarget=navTarget===el('smaller')?el('larger'):el('smaller')
  if(owner==='keyboard')navTarget.focus({preventScroll:true})
 }
 if(!all.includes(navTarget))navTarget=el('edit')
 for(let b of hud.querySelectorAll('button'))b.classList.toggle('selected',b===navTarget&&['keyboard','pad'].includes(owner))
}
function claim(next){
 if(next===owner)return
 stopDrag(true);owner=next;document.body.dataset.owner=owner
 if(next!=='keyboard')document.activeElement?.blur()
 syncNav()
}
function step(d){
 const all=enabled()
 navTarget=all[(all.indexOf(navTarget)+d+all.length)%all.length]
 if(owner==='keyboard')navTarget.focus({preventScroll:true})
 syncNav()
}
document.body.dataset.owner=owner
window.addEventListener('pointerdown',e=>{
 claim(e.pointerType==='touch'?'touch':'mouse')
 const b=e.target.closest('button');if(b)navTarget=b
},true)
window.addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse')return
 const last=mouseXY;mouseXY=[e.clientX,e.clientY]
 if(!last&&e.isTrusted||abs(e.movementX)+abs(e.movementY)>2||last&&hypot(e.clientX-last[0],e.clientY-last[1])>2)claim('mouse')
},true)
function nudge(horizontal,vertical,amount){
 let v=vec(horizontal,0,vertical).applyAxisAngle(vec(0,1,0),controls.getAzimuthalAngle()).multiplyScalar(amount)
 moveBy(v.x,v.z)
}
window.addEventListener('keydown',e=>{
 if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing||e.repeat&&e.code==='KeyR')return
 const k=e.key
 if(!['Tab',' ','Enter','Escape','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','-','+','=','[',']','e','E','z','Z','m','M','r','R'].includes(k))return
 if(!editing&&window.capsuleWalk?.live()&&k.startsWith('Arrow'))return
 e.preventDefault();claim('keyboard')
 if(k.toLowerCase()==='r'){if(!e.repeat){navTarget=el('resetView');navTarget.focus({preventScroll:true});syncNav();navTarget.click()}return}
 if(k==='Tab')return step(e.shiftKey?-1:1)
 if(k.startsWith('Arrow')){
  const dx=(k==='ArrowRight')-(k==='ArrowLeft'),dz=(k==='ArrowDown')-(k==='ArrowUp')
  if(!editing)return step(dx+dz)
  nudge(dx,dz,e.shiftKey?.16:.033);return
 }
 if(editing&&['-','+','='].includes(k))return changeScale(k==='-'?-.01:.01)
 if(e.repeat)return
 if(k===' '||k==='Enter')navTarget.click()
 if(k==='Escape'&&editing||k.toLowerCase()==='e')toggleEdit()
 if(k.toLowerCase()==='z')undo()
 if(k.toLowerCase()==='m')el('audio').click()
 if(editing&&['[',']'].includes(k))cycle(k==='['?-1:1)
})
function blur(){
 claim('idle');stopDrag(true);axisLatch=true;held=true;mouseXY=null;syncNav()
}
window.addEventListener('blur',blur);window.addEventListener('gamepaddisconnected',blur)
onFrame.push(t=>{
 if(!navigator.getGamepads||!document.hasFocus())return
 if(window.capsuleWalk?.live()||window.layout3d?.active)return
 const gp=Array.from(navigator.getGamepads()).find(Boolean);if(!gp)return
 const b=i=>gp.buttons[i]?.pressed||false
 let x=gp.axes[0]+b(15)-b(14),z=gp.axes[1]+b(13)-b(12)
 let nav=abs(x)>abs(z)?x:z
 let action=b(0)||b(1)||b(2)||b(3)
 if(abs(nav)<.35){axisLatch=false;padTime=0}
 if(abs(nav)>.58&&(!axisLatch||owner==='pad'&&padTime&&t>padTime)){
  claim('pad');step(Math.sign(nav));padTime=t+(axisLatch?.21:.45);axisLatch=true
 }
 if(action&&!held){
  claim('pad')
  if(b(0))navTarget.click()
  else if(b(1)&&editing)toggleEdit()
  else if(b(2)&&editing)cycle(1)
  else if(b(3)&&editing)undo()
 }
 held=action
})
refresh()
window.campEditor={layout,loadLayout,original,select,undo,pickFruit,changeScale,place,save,get owner(){return owner},get active(){return active},get editing(){return editing},get selected(){return selected},get audio(){return ctx}}

