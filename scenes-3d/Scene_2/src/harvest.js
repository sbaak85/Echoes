// Use the same projected positions as the renderer even when zoomed or
// tilted. Soft pick radii allow for touch without selecting a neighbour.
const saveKey='Echoes.Scene_2.moondew.v1'
let stored=[]
try{const record=JSON.parse(localStorage.getItem(saveKey)||'[]');if(Array.isArray(record))stored=record}catch{}
for(const c of capsules)c.pod.visible=!stored.includes(c.id)
const gather=document.createElement('button'),regrow=document.createElement('button')
gather.type=regrow.type='button'
gather.id='gather';regrow.id='regrow'
gather.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 2C9 6 5 8 5 13a7 7 0 0 0 14 0c0-5-4-7-7-11Z"/><path d="M12 2c-3 7-4 14 0 18 4-4 3-11 0-18Zm0 18v3"/></svg><span>摘取包囊</span><b aria-live="polite"></b>'
gather.title='點選發光包囊逐顆採摘，或按此摘取最靠近畫面中央的一顆'
regrow.textContent='補回包囊';regrow.title='讓所有已摘取的包囊重新生長'
previewTools.prepend(gather,regrow)
tools.unshift(gather,regrow)
function inventory(save=true){
 const taken=capsules.filter(c=>!c.pod.visible).map(c=>c.id)
 if(save)try{localStorage.setItem(saveKey,JSON.stringify(taken))}catch{}
 regrow.hidden=!taken.length;gather.disabled=taken.length===capsules.length
 gather.querySelector('b').textContent=taken.length+' / '+capsules.length
 gather.setAttribute('aria-label','摘取包囊，已摘 '+taken.length+' 顆，共 '+capsules.length+' 顆')
 if(navButton.disabled||navButton.hidden)claim(owner,gather.disabled?regrow:gather)
}
inventory(false)
const mark=vec()
function aim(x,y,loose=false,wide=false){
 let best=null,d=Infinity
 const px=view.clientHeight*camera.zoom/(camera.top-camera.bottom)
 for(const c of capsules){
  if(!c.pod.visible)continue
  c.pod.getWorldPosition(mark).project(camera)
  if(abs(mark.x)>1||abs(mark.y)>1||abs(mark.z)>1)continue
  const D=hypot((mark.x*.5+.5)*view.clientWidth-x, (.5-mark.y*.5)*view.clientHeight-y)
  if(D<d&&(loose||D<max(wide?17:10,c.length*px*.46))){d=D;best=c}
 }
 return best
}
let press=null,hover=null,lastHit=null
const linger=[]
function harvest(c){
 if(!c||!c.pod.visible)return
 const at=c.pod.getWorldPosition(vec())
 c.pod.visible=false
 lastHit=null
 const puff=glow(...at.toArray(),.41,0x8bf8ff,.85)
 linger.push({puff,y:at.y,t0:time.value})
 inventory()
 if(active&&audioCtx&&mix&&!document.hidden){
  const t=audioCtx.currentTime
  for(const m of [1,1.5,2.01]){
   const o=audioCtx.createOscillator(),g=audioCtx.createGain()
   o.frequency.value=[660,784,880,987.77,1174.66][Number(c.id)%5]*m
   g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.042/(m*m),t+.016)
   g.gain.exponentialRampToValueAtTime(.00005,t+.72)
   o.connect(g).connect(mix.master);o.start(t);o.stop(t+.73)
  }
 }
 view.style.cursor=''
}
gather.onclick=()=>{
 let c=aim(innerWidth*.5,innerHeight*.5,true)
 if(!c){home();camera.updateMatrixWorld();c=aim(innerWidth*.5,innerHeight*.5,true)}
 harvest(c)
}
regrow.onclick=()=>{
 for(let c of capsules)c.pod.visible=true
 inventory()
}
view.addEventListener('pointerdown',e=>{
 hover=null;view.style.cursor=''
 press=null
 if(!e.isPrimary||e.button!==0)return
 const x=e.clientX,y=e.clientY
 press={x,y,owner,id:e.pointerId,c:aim(x,y,false,e.pointerType==='touch')}
})
view.addEventListener('pointermove',e=>{
 if(press&&hypot(e.clientX-press.x,e.clientY-press.y)>5)press=null
 if(!e.buttons&&e.pointerType==='mouse')hover=[e.clientX,e.clientY]
})
view.addEventListener('pointerup',e=>{
 const p=press;press=null
 if(!p||!p.c||p.id!==e.pointerId||owner!==p.owner||hypot(p.x-e.clientX,p.y-e.clientY)>5)return
 harvest(p.c)
 lastHit={x:p.x,y:p.y,at:performance.now()}
})
view.addEventListener('pointerleave',()=>{hover=null;view.style.cursor=''})
for(let event of ['blur','pointercancel'])window.addEventListener(event,()=>{press=hover=null;view.style.cursor=''})
view.addEventListener('dblclick',e=>{
 if(lastHit&&performance.now()-lastHit.at<680&&hypot(e.clientX-lastHit.x,e.clientY-lastHit.y)<13)return
 if(!aim(e.clientX,e.clientY))home()
})
onFrame.push(t=>{
 for(let i=linger.length-1;i>=0;i--){
  const {puff,t0,y}=linger[i],u=(t-t0)*1.81
  puff.position.y=y+.31*u;puff.scale.setScalar(.34+u*.98);puff.material.opacity=.67*max(0,1-u)**2
  if(u>=1){puff.removeFromParent();puff.material.dispose();linger.splice(i,1)}
 }
 const c=owner==='mouse'&&hover&&!press?aim(...hover):null
 const cursor=c?'pointer':''
 if(view.style.cursor!==cursor)view.style.cursor=cursor
 if(owner!=='mouse')hover=null
})
