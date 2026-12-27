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
 // Its own low-latency context: the ambience runs on a slow one and has its own switch.
 // Browsers only start sound after a click or key, which the walk needs anyway.
 let voiceCtx=null,voice=null
 function wakeVoice(){
  if(!activeStudy)return
  try{
   voiceCtx??=new AudioContext({latencyHint:'interactive'})
   voice??=eventSounds(voiceCtx,audioEvents)
   if(voiceCtx.state==='suspended')voiceCtx.resume().catch(()=>{})
  }catch(err){console.warn('踩磚音效未啟用',err)}
 }
 for(const type of ['pointerdown','pointerup','keydown'])window.addEventListener(type,wakeVoice,true)
 function say(event,n){if(voiceCtx?.state==='running')voice(event,n)}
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
 // Inner passage revealed when the seal opens: a short landing behind the
 // doors, then a stair descending into the cliff (-X). A pair of sconces lights
 // the doorway; a shader fade takes every surface to black with depth.
 const passageLights=[]
 function createThreshold(){
  const root=group('Inner passage'),X0=-.72,Z0=1.5,Z1=3.3,ZC=2.4
  const landing=.62,run=.34,rise=.15,steps=11,end=X0-landing-steps*run-1.1
  const floorAt=x=>{const d=X0-landing-x;return d<=0?0:-rise*min(steps,Math.ceil(d/run))}
  // Own copy of the sandstone with full anisotropic filtering: the side walls are
  // seen at a grazing angle, where the shared map would smear into streaks.
  const wallMap=stoneMaps[0].clone();wallMap.anisotropy=renderer.capabilities.getMaxAnisotropy();wallMap.needsUpdate=true
  const mat=std(0xb9c3c8,{fog:false,vertexColors:true,map:wallMap,bumpMap:wallMap,bumpScale:.02,roughness:.95})
  const tread=std(0xffffff,{fog:false,vertexColors:true,map:stoneMaps[0],bumpMap:stoneMaps[0],bumpScale:.016,roughness:.88})
  // Darken the final shaded colour (diffuse, specular and environment) with depth.
  for(const m of [mat,tread]){
   m.customProgramCacheKey=()=>'passage-depth'
   m.onBeforeCompile=sh=>{
    sh.vertexShader='varying float depthX;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ndepthX=(modelMatrix*vec4(transformed,1.)).x;')
    sh.fragmentShader='varying float depthX;\n'+sh.fragmentShader.replace('#include <opaque_fragment>','outgoingLight*=exp(-max(0.,'+X0.toFixed(2)+'-depthX)*1.0);\n#include <opaque_fragment>')
   }
  }
  function block(x0,x1,y0,y1,z0,z1,m=mat,tint=0x9fb4bd){
   const w=x1-x0,geo=new T.BoxGeometry(w,y1-y0,z1-z0,max(1,Math.ceil(w/.25)),1,1)
   geo.translate((x0+x1)/2,(y0+y1)/2,(z0+z1)/2)
   // World-space UVs: every face tiles at the same scale, so nothing stretches.
   {const P=geo.attributes.position,N=geo.attributes.normal,U=geo.attributes.uv,k=.38
    for(let i=0;i<P.count;i++){
     const nx=abs(N.getX(i)),ny=abs(N.getY(i)),x=P.getX(i),y=P.getY(i),z=P.getZ(i)
     if(nx>.5)U.setXY(i,z*k,y*k);else if(ny>.5)U.setXY(i,x*k,z*k);else U.setXY(i,x*k,y*k)
    }}
   const p=geo.attributes.position,col=[],base=new C(tint)
   for(let i=0;i<p.count;i++)col.push(base.r,base.g,base.b)
   geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
   const o=mesh(geo,m,root,'Passage stone');o.castShadow=false;return o
  }
  const bottom=-rise*steps-.6
  // Landing and treads, each a solid block down to a common base.
  block(X0-landing,X0+.02,bottom,0,Z0,Z1,tread,0xb7c2c4)
  for(let i=0;i<steps;i++){
   const xa=X0-landing-(i+1)*run,xb=X0-landing-i*run,y=-rise*(i+1)
   block(xa,xb+.01,bottom,y,Z0,Z1,tread,0xb7c2c4)
   block(xa+.02,xb-.02,y,y+.012,Z0+.04,Z1-.04,tread,0x7d8b8e) // worn nosing
  }
  block(end,X0-landing-steps*run,bottom,-rise*steps,Z0,Z1,tread,0xb7c2c4)
  // Side walls, stepped ceiling and the closing wall far in the dark.
  const seg=.3
  for(let x=X0;x>end;x-=seg){
   const xa=max(end,x-seg),f=floorAt(xa+seg/2)
   block(xa,x,f+2.62,f+2.95,Z0-.22,Z1+.22,mat,0x7f949c)
  }
  // Each side wall is one continuous slab, so no seams show on its face.
  for(const [za,zb] of [[Z0-.22,Z0],[Z1,Z1+.22]])block(end,X0,bottom-1,2.95,za,zb)
  block(end-.25,end,bottom-1,1,Z0-.22,Z1+.22,mat,0x000000)
  // Ribs every few steps, slightly proud of the wall.
  for(let i=0;i<3;i++){
   const x=X0-.55-i*1.2,f=floorAt(x)
   for(const z of [Z0+.05,Z1-.05])block(x-.09,x+.09,f,f+2.62,z-.05,z+.05,mat,0x8aa0a6)
   block(x-.09,x+.09,f+2.5,f+2.62,Z0,Z1,mat,0x8aa0a6)
  }
  // Sconces just inside the doorway.
  const flame=new T.MeshBasicMaterial({color:0xbdf3ff})
  for(const z of [Z0+.09,Z1-.09]){
   block(X0-.42,X0-.24,1.42,1.5,z-.07,z+.07,mat,0x6f7f84)
   const f=mesh(new T.SphereGeometry(.05,12,8),flame,root,'Sconce glow');f.position.set(X0-.33,1.58,z);f.scale.y=1.4
  }
  for(const z of [Z0+.25,Z1-.25]){
   const l=new T.PointLight(0x8fe6ff,0,3.2,1.6);l.position.set(X0-.4,1.65,z);root.add(l);passageLights.push(l)
  }
  // Soft haze in the doorway, fading inward.
  const hc=document.createElement('canvas');hc.width=hc.height=128
  const hg=hc.getContext('2d'),grad=hg.createRadialGradient(64,64,0,64,64,64)
  grad.addColorStop(0,'#7fe4ff55');grad.addColorStop(1,'#00000000');hg.fillStyle=grad;hg.fillRect(0,0,128,128)
  const haze=mesh(new T.PlaneGeometry(1.7,2.4),new T.MeshBasicMaterial({map:new T.CanvasTexture(hc),transparent:true,depthWrite:false,blending:T.AdditiveBlending}),root,'Doorway haze')
  haze.rotation.y=pi/2;haze.position.set(X0-.5,1.2,ZC)
  // Hollow the cliff mass where the passage runs. Only fragments inside the
  // corridor box are cut, so the facade and everything outside stay intact.
  const hollow=[new T.Plane(new V(1,0,0),-(X0-.02)),new T.Plane(new V(-1,0,0),end-.3),
   new T.Plane(new V(0,0,-1),Z0-.2),new T.Plane(new V(0,0,1),-(Z1+.2)),
   new T.Plane(new V(0,1,0),-3),new T.Plane(new V(0,-1,0),bottom-1)]
  const cliffParts=new Set(['Basalt pillars','Ivy','Moss cushions','Split leaves','Tree ferns'])
  scene.traverse(o=>{
   if(!o.isMesh||!cliffParts.has(o.name)||o.material.clippingPlanes)return
   o.material.clippingPlanes=hollow;o.material.clipIntersection=true;o.material.needsUpdate=true
  })
 relic.add(root);root.visible=false
  return root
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
  for(const l of passageLights)l.intensity=2.2*amount
  const recess=relic.getObjectByName('Recess behind the seal')
  if(recess)recess.visible=amount<=0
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
   say('runePuzzleWrong')
   clearMarks()
   walker.cancelDestination()
   a.age=0
   return
  }
  a.age=0
  say('runePuzzleCorrect',lit.size)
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
 window.sealPuzzle={update,get voiceContext(){return voiceCtx}}
}
