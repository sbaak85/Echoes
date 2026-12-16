// Interactive study of seal A. Only the capsule walk (default page or #tiles) owns the puzzle.
{
 const canvas=renderer.domElement
 const alphabet=scriptGlyphs.glyphs.filter(g=>g.valid)
 const lit=new Set(),textures=new Map(),keys=new Map()
 const planes=[new T.Plane(new V(0,0,1),-1.50),new T.Plane(new V(0,0,-1),3.30)]
 const hud=document.createElement('div'),retry=document.createElement('button')
 const caption=document.createElement('output')
 hud.style.cssText='position:fixed;left:18px;top:18px;display:flex;align-items:center;gap:13px;padding:5px 6px 5px 17px;border-radius:24px;border:1px solid #91ccd962;background:#021523df;color:#d8eff4;font:500 13px "Microsoft JhengHei",sans-serif;letter-spacing:.08em;user-select:none'
 caption.setAttribute('aria-live','polite')
 retry.type='button';retry.textContent='重新挑戰'
 retry.setAttribute('aria-keyshortcuts','R')
 retry.title='重新挑戰 (R)'
 retry.style.cssText='border:1px solid #7bd5de55;border-radius:19px;color:#c1f2fd;padding:7px 13px;font:inherit;cursor:pointer;outline:none;box-shadow:none;-webkit-tap-highlight-color:transparent'
 hud.append(caption,retry)
 tools.push(retry)
 let activeStudy=false,doors=[],passage,opening=null,overReset=false
 function status(label='石門刻印'){
  caption.innerHTML=label+'　<b style="color:#ffd895;font:600 14px Consolas,monospace">'+lit.size+' / '+alphabet.length+'</b>'
 }
 // Derive the light from the very same strokes as the cut, with a soft mineral halo.
 function lightMap(id,seal){
  const key=id+(seal?'gate':'floor')
  if(textures.has(key))return textures.get(key)
  const c=document.createElement('canvas');c.width=c.height=256
  const ctx=c.getContext('2d'),path=new Path2D(paverAlphabet.get(id))
  ctx.setTransform(2,0,0,2,128,128)
  ctx.lineJoin=scriptGlyphs.lineJoin;ctx.lineCap=scriptGlyphs.lineCap
  const strokes=seal
   ? [[18,'#ff920093',14],[11,'#ffb521be',4],[10,'#ffec97',0]]
   : [[23,'#ff9000a0',20],[13,'#ffad22de',7],[8,'#fff3ae',0]]
  for(const [w,color,blur] of strokes){
   ctx.filter=blur?'blur('+blur+'px)':'none'
   ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke(path)
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  textures.set(key,map)
  return map
 }
 function mark(parent,id,seal=false){
  const size=128*(seal ? .893/512 : .0071)
  const m=new T.MeshBasicMaterial({map:lightMap(id,seal),transparent:true,depthWrite:false,
   blending:T.AdditiveBlending,clippingPlanes:seal?planes:null,opacity:0})
  const glow=mesh(new T.PlaneGeometry(size,size),m,parent,'Resonance '+id)
  glow.visible=false
  return glow
 }
 // A recessed, receding threshold against the existing solid cliff backing.
 function createThreshold(){
  const c=document.createElement('canvas');c.width=512;c.height=768
  const g=c.getContext('2d'),stone=stoneMaps[1].image
  g.fillStyle='#020711';g.fillRect(0,0,512,768)
  function arch(k){
   const left=320*(1-k),right=320+192*k,top=467*(1-k),bottom=467+301*k
   g.beginPath();g.moveTo(left,bottom);g.lineTo(left,top+86*k);g.lineTo(left+86*k,top)
   g.lineTo(right-86*k,top);g.lineTo(right,top+86*k);g.lineTo(right,bottom)
  }
  for(let n=0;n<8;n++){
   const k=.77**n
   arch(k);g.lineWidth=42*k;g.strokeStyle='rgba(18,42,54,'+k+')';g.stroke()
   g.lineWidth=5*k;g.strokeStyle='rgba(67,132,153,'+k+')';g.stroke()
   for(const x of [320-320*k,320+192*k]){
    g.shadowBlur=28*k;g.shadowColor='#35baff';g.fillStyle='#a0edff'
    g.fillRect(x-4*k,467-174*k,8*k,43*k);g.shadowBlur=0
   }
   const y=467+301*k
   g.fillStyle='rgba(32,74,87,'+k+')';g.fillRect(320-320*k,y-14*k,512*k,14*k)
   g.fillStyle='rgba(105,181,190,'+k+')';g.fillRect(320-320*k,y-14*k,512*k,2*k)
  }
  g.globalCompositeOperation='multiply';g.globalAlpha=.5;g.drawImage(stone,0,0,512,768)
  g.globalCompositeOperation='source-over';g.globalAlpha=1
  const haze=g.createRadialGradient(320,467,0,320,467,286)
  haze.addColorStop(0,'#59eaffaa');haze.addColorStop(.23,'#0a77ad73');haze.addColorStop(1,'#00294c00')
  g.fillStyle=haze;g.fillRect(0,0,512,768)
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
  const o=mesh(new T.PlaneGeometry(1.8,2.7),new T.MeshBasicMaterial({map:tex}),relic,'Inner threshold')
  o.rotation.y=pi/2;o.position.set(-.704,1.233,2.4);o.visible=false
  return o
 }
 function prepareGate(){
  doors=relic.children.filter(o=>o.userData.side)
  passage=createThreshold()
  for(const door of doors){
   const side=door.userData.side
   door.material.clippingPlanes=planes
   door.material.needsUpdate=true
   alphabet.forEach(({id},i)=>{
    const t=pi*(i+.5)/alphabet.length,glow=mark(door,id,true)
    glow.position.set(side*(358*sin(t)-256)*.893/512,358*cos(t)*2.7/1536,.046)
    glow.rotation.z=-side*t;glow.scale.x=side
    keys.get(id).pair.push(glow)
   })
  }
 }
 function setOpening(amount){
  passage.visible=amount>0
  for(const d of doors){
   d.position.z=2.4-d.userData.side*(.454+.904*amount)
   d.visible=amount<1
  }
 }
 function clearMarks(){
  lit.clear()
  for(const a of carvedTiles){
   a.age=null;a.tile.position.y=0;a.glow.visible=false
   for(const g of a.pair)g.visible=false
  }
  status()
 }
 function reset(){
  opening=null;walker.reset()
  clearMarks()
  if(passage)setOpening(0)
 }
 function step(a){
  if(!activeStudy||window.objectEditor.editing||opening!==null||lit.has(a.id))return
  if(!a.pair.length){
   clearMarks()
   walker.cancelDestination()
   a.age=0
   return
  }
  a.age=0
  lit.add(a.id)
  if(lit.size===alphabet.length){
   opening=0;status('石門開啟中')
  }else status()
 }
 for(const a of carvedTiles){
  const {tile,id,x,y,z}=a
  a.pair=[];a.age=null
  a.glow=mark(tile,id)
  a.glow.rotation.x=-pi/2;a.glow.position.set(x,y+.003,z)
  if(alphabet.some(g=>g.id===id))keys.set(id,a)
 }
 const walker=createWalker(step)
 retry.onpointerenter=()=>overReset=true
 retry.onpointerleave=()=>overReset=false
 retry.onclick=()=>{reset();frameGate()}
 function syncPreview(){
  if(activeStudy)reset()
  activeStudy=walkPreview()
  retry.disabled=!activeStudy
  if(activeStudy)presetButton.removeAttribute('aria-keyshortcuts')
  else presetButton.setAttribute('aria-keyshortcuts','R')
  walker.enable(activeStudy)
  if(!activeStudy){
   hud.remove()
   if(hud.contains(navButton))claim(owner,presetButton)
   return
  }
  renderer.localClippingEnabled=true
  if(passage?.parent!==relic){
   for(const a of carvedTiles)a.pair=[]
   // The variant switch disposed the previous gate maps. Floor maps remain live.
   for(const {id} of alphabet)textures.delete(id+'gate')
   prepareGate()
  }
  document.body.append(hud);reset()
 }
 window.addEventListener('hashchange',syncPreview)
 syncPreview()
 function update(dt){
  if(!activeStudy)return
  walker.update(dt)
  const mouse=owner==='mouse'
  const selectedReset=retry.classList.contains('selected')||mouse&&overReset
  if(retry.dataset.highlight!==String(selectedReset)){
   retry.dataset.highlight=String(selectedReset)
   retry.style.background=selectedReset?'#146479':'#103647'
  }
  if(opening!==null&&opening<2.5){
   opening=min(2.5,opening+dt)
   const t=clamp((opening-.8)/1.7)
   setOpening(t*t*(3-2*t))
   if(opening===2.5)status('石門已開啟')
  }
  for(const a of carvedTiles){
   const {glow,tile}=a
   if(a.age!==null)a.age+=dt
   const on=lit.has(a.id),age=a.age??99,wrong=!on&&age<.62
   tile.position.y=age<.36?-.017*sin(pi*age/.36):0
   const flash=on?max(0,1-age/.9):0
   glow.visible=on||wrong
   if(glow.visible){
    glow.material.color.set(wrong?0xff2718:0xffffff)
    glow.material.opacity=wrong?1.7*clamp((.62-age)/.41):.87+.95*flash
   }
   for(const g of a.pair){
    g.visible=on
    g.material.opacity=1.07+1.75*flash+(opening!==null ? .8*max(0,1-opening):0)
   }
  }
 }
 window.sealPuzzle={update}
}
