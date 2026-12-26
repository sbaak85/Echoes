// The world page: every scene is its own page in a frame (?world=1), and this one shows them in
// turn. Leaving a scene draws the black, puts the next scene in front and lets Holt walk in; the
// scene left behind stays loaded but asleep, so going back is immediate. The other half is
// scenes-3d/_shared/scene-world3d.js, which also lists the messages.
const params=new URLSearchParams(location.search)
const start=SCENES[params.get('scene')]?params.get('scene'):'Scene_3'
// Which moment of the story: an objective ID, or the last one, where every way is open.
const moment=params.get('objective')?'objective:'+params.get('objective'):'last'
const veil=document.getElementById('veil'),text=document.getElementById('text')
const frames=new Map(),log=[]
let current=null,switching=true
const wait=ms=>new Promise(done=>setTimeout(done,ms))
const twoDigits=n=>String(n).padStart(2,'0')
const nameOf=id=>(SCENES[id].cell?twoDigits(SCENES[id].cell)+'　':'')+SCENES[id].name
const send=(id,m)=>frames.get(id).el.contentWindow.postMessage({echoes:true,...m},'*')

function load(id){
 let f=frames.get(id)
 if(f)return f.ready
 const el=document.createElement('iframe')
 el.title=SCENES[id].name;el.src=SCENES[id].page+'?world=1'
 // Underneath, not hidden: browsers slow hidden frames down, and the scene must know its real size.
 el.setAttribute('allow','autoplay *; gamepad *; fullscreen *')
 f={el,waiting:new Map()};frames.set(id,f)
 f.ready=new Promise((done,fail)=>{
  const late=setTimeout(()=>{frames.delete(id);el.remove();fail(Error(id+' did not get ready'))},90000)
  f.waiting.set('ready',()=>{clearTimeout(late);if(id!==current)send(id,{type:'sleep'});done()})
 })
 document.body.insertBefore(el,veil)
 return f.ready
}
const next=(id,type)=>new Promise(done=>frames.get(id).waiting.set(type,done))
window.addEventListener('message',e=>{
 const m=e.data;if(!m?.echoes)return
 const [id,f]=[...frames].find(([,f])=>f.el.contentWindow===e.source)||[]
 if(!f)return
 const done=f.waiting.get(m.type)
 if(done){f.waiting.delete(m.type);done(m)}
 else if(m.type==='exit'&&id===current&&!switching)travel(m)
})
function fade(to,ms){
 veil.style.transitionDuration=ms+'ms';void veil.offsetWidth;veil.style.opacity=to
 return wait(ms)
}
async function show(id,m){
 const from=current;current=id
 if(from&&from!==id){send(from,{type:'sleep'});frames.get(from).el.style.zIndex=0}
 const {el}=frames.get(id)
 el.style.zIndex=1;el.contentWindow.focus()
 const shown=next(id,'shown')
 send(id,{type:'enter',open:Object.keys(SCENES),...m});await shown
}
async function travel(m){
 switching=true
 const from=current,t=performance.now(),ms=m.mode==='blackout'?300:220
 // A moment of him walking off before it gets dark.
 await wait(260);await fade(1,ms)
 const note=setTimeout(()=>{text.textContent='正在前往　'+nameOf(m.to)},500)
 let failed=false
 try{await load(m.to)}catch(error){console.error('[world]',error);failed=true}
 clearTimeout(note)
 if(failed){
  text.textContent='無法載入「'+nameOf(m.to)+'」，請確認已在該場景資料夾執行 node build.cjs'
  await wait(2600);await show(from,{entry:m.back,state:m.state})
 }else await show(m.to,{entry:m.entry,state:m.state,after:m.after})
 text.textContent='';send(current,{type:'walkIn'})
 log.push({from,to:current,entry:m.entry,mode:m.mode,black:Math.round(performance.now()-t)})
 await fade(0,ms);switching=false
}
// First the scene to start in, then its neighbours, all behind the loading text: loading a scene
// takes seconds of work that would otherwise be felt while walking.
async function begin(){
 const list=[start,...SCENES[start].near]
 for(const [i,id] of list.entries()){
  text.textContent='正在載入　'+nameOf(id)+'（'+(i+1)+' / '+list.length+'）'
  try{await load(id)}catch(error){console.error('[world]',error);if(!i){text.textContent='無法載入「'+nameOf(id)+'」，請確認已在該場景資料夾執行 node build.cjs';return}}
 }
 await show(start,{state:{quest:moment}})
 text.textContent='';send(start,{type:'walkIn'});await fade(0,600);switching=false
}
window.world={get current(){return current},get switching(){return switching},log,frames}
begin()
