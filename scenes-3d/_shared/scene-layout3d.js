// 3D scene layout: where the story lives in a 3D scene. Shared by the scene previews and by
// MapEditor's 3D mode, which hosts the same page in a WebView (address ends in ?mapeditor=1).
//
// Data: public/maps/<map>.scene3d.json, metres, scene axes (y up). It only stores placement.
// Dialogue, conditions and effects stay in <map>.scene.json and are referenced by storyIds,
// so the 2D and the 3D version of a scene share one copy (rules: scene-story3d.js). See docs/scene-format.md.
//  playerSpawn    {x,y,z,yaw}                          yaw in degrees, 0 faces +z
//  interactables  {id,label,storyIds,objectId?,polygon,height,points,lookAt,hint,
//                  arriveRadius,useRadius,useAction?,loops?}  with objectId every position is in that
//                                                      object's own space and follows it
//                  useAction                           true: he plays Use there, `loops` rounds (1). Absent, he only
//                                                      turns to it; a `loops` without useAction means nothing
//                  minimap?                            true, or {x,y,z} for a place of its own; false = not
//                                                      marked; absent = as the linked 2D records say
//  storyTriggers  {id,label,storyIds,polygon,height}   entered with the feet
//  connections    {id,label,storyIds,polygon,height,points,hint}  scene exits
//  entryPoints, teleportPoints, itemPoints {id,label,storyIds,x,y,z,yaw?}
//  movementGuides {id,label,storyIds,objectId?,line,width}
//  npcs {id,label,storyIds,x,y,z,yaw,scale,useAction?,loops?,replyAction?,replyLoops?,path?}, npcRadius   see scene-npc3d.js
//  cameraPoints {id,label,x,y,z,zoom,seconds,hold,lines,need?}   what a cutscene or a dialogue line
//               turns the camera to; 3D only, no 2D record. need: a quest condition as in useRequirements
//  noWalk, walkable {id,label,objectId?,polygon,height}
// Exits, points, guides and NPCs have exactly one storyId: the record with their target, blackout, item...
// A polygon corner carries its own ground height; the zone reaches from .35 m under the lowest
// corner to `height` above the highest, so a bridge and the path under it stay separate.

// cfg.director (optional): a page that plays its chapter for real, instead of one step at a time. While
// director.active: offer/use(storyIds,clicked), touch(storyIds) for the zones he stands in, drops
// [{id,label,from,at,born}] and pickup(id), blockers(), busy, quiet (true: zones do nothing), and present/spot/opacity for the
// NPCs (scene-npc3d.js), frozen (they stop on their way). hosted: the 2D game runs the page (scene-hosted3d.js);
// it lays out the items and leads through the exits itself.
function installSceneLayout(cfg){
 const chapter=()=>cfg.director?.active?cfg.director:null
 const canvas=renderer.domElement,host=window.chrome?.webview
 const active=!!host||new URLSearchParams(location.search).has('mapeditor')
 const LISTS=['interactables','storyTriggers','connections','entryPoints','teleportPoints','itemPoints','movementGuides','npcs','cameraPoints','noWalk','walkable']
 const empty=()=>({schemaVersion:1,sceneId:cfg.sceneId,playerSpawn:null,...Object.fromEntries(LISTS.map(k=>[k,[]]))})
 const fill=o=>({...empty(),...JSON.parse(JSON.stringify(o||{}))})
 const story=createSceneStory(cfg.data||{}),stories=story.records
 let layout=fill(cfg.data?.layout),walker=null
 let play=!active
 const V=(x,y,z)=>new T.Vector3(x,y,z)
 const npcs=createSceneNpcs({story,getLayout:()=>layout,getWalker:()=>walker,models:cfg.characters,skip:cfg.withoutNpc,
  isPlaying:()=>play,strict:!active,isFrozen:()=>(!!open||moving||!!chapter()?.frozen)&&!cutscene.active,isHidden:()=>active&&hidden.has('npcs'),
  direct:cfg.director&&{get active(){return cfg.director.active},present:id=>cfg.director.present(id),opacity:id=>cfg.director.opacity?.(id)??1,spot:id=>{const p=cfg.director.spot(id);return p&&pointFor('teleportPoints',p)||null}}})
 story.setOnStage(npcs.here)
 const objectOf=it=>it.objectId?cfg.objects.find(o=>o.userData.id===it.objectId):null
 const toWorld=(it,p)=>{const o=objectOf(it);if(!o)return {x:p.x,y:p.y,z:p.z};o.updateWorldMatrix(true,false);const v=o.localToWorld(V(p.x,p.y,p.z));return {x:v.x,y:v.y,z:v.z}}
 const toLocal=(it,p)=>{const o=objectOf(it),v=V(p.x,p.y,p.z);if(o){o.updateWorldMatrix(true,false);o.worldToLocal(v)}return round(v)}
 const round=p=>({x:+p.x.toFixed(3),y:+p.y.toFixed(3),z:+p.z.toFixed(3)})
 const scaleOf=it=>objectOf(it)?.scale.y||1
 const rad=d=>d*Math.PI/180
 function range(it){
  const ys=it.polygon.map(p=>toWorld(it,p).y)
  return [Math.min(...ys)-.35,Math.max(...ys)+it.height*scaleOf(it)]
 }
 // Ground height inside a zone, blended from its corners.
 function yAt(polygon,x,z){
  let sum=0,weight=0
  for(const p of polygon){const w=1/((p.x-x)**2+(p.z-z)**2+1e-4);sum+=p.y*w;weight+=w}
  return sum/weight
 }
 // ---- Runtime ---------------------------------------------------------------------------
 const registered=[],touching=new Set(),fired=new Set()
 const recordOf=(kind,it)=>stories[kind].find(r=>r.id===it.storyIds?.[0])
 const points=it=>it.points.map(p=>({...toWorld(it,p),...(Number.isFinite(p.yaw)&&{yaw:rad(p.yaw)+(objectOf(it)?.rotation.y||0)})}))
 // Minimap marker of an interaction: on the object itself, or a point of its own for a drawn area.
 // Until it is set here, the 2D records' showOnMinimap decides.
 const marked=it=>it.minimap===undefined?it.storyIds.some(id=>stories.interactables.find(r=>r.id===id)?.showOnMinimap===true):!!it.minimap
 function markerOf(it){
  if(!marked(it)||it.objectId&&!objectOf(it))return null
  if(!it.objectId&&it.minimap?.x!==undefined)return toWorld(it,it.minimap)
  const ps=it.polygon.map(p=>toWorld(it,p)),mean=k=>ps.reduce((sum,p)=>sum+p[k],0)/ps.length
  return {x:mean('x'),y:mean('y'),z:mean('z')}
 }
 const area=it=>({polygon:()=>it.polygon.map(p=>toWorld(it,p)),height:()=>{const [low,top]=range(it);return [low+.35,top]},
  points:()=>points(it),lookAt:()=>it.lookAt?toWorld(it,it.lookAt):null,hint:()=>it.hint?toWorld(it,it.hint):null})
 // Rounds of Use he plays there; none unless it was ticked for this placement.
 const useLoops=it=>it.useAction?Math.max(1,it.loops||1):0
 function register(){
  for(const def of registered.splice(0))walker.removeInteractable(def)
  const put=def=>registered.push(walker.addInteractable(def))
  for(const it of layout.interactables){
   if(it.objectId&&!objectOf(it))continue
   put({id:it.id,label:it.label,reach:it.arriveRadius??.3,useRadius:it.useRadius??2,loops:useLoops(it),...area(it),
    // With quest progress chosen, only what the game would offer now can be used.
    get enabled(){const c=chapter();return c?c.offer(it.storyIds,false):!story.step||!!story.interaction(it.storyIds,false)},
    onUse:(_,clicked)=>{const c=chapter();if(c)c.use(it.storyIds,clicked);else interact(it,clicked)},onDone:()=>console.info('[interaction] done',it.id)})
  }
  for(const it of layout.connections)put({id:it.id,label:it.label,reach:.4,useRadius:2,loops:0,loose:true,...area(it),
   get enabled(){const r=recordOf('connections',it);return r?.triggerMode==='manual'&&story.exitReady(r)},onUse:()=>{const c=chapter();if(c?.hosted)c.use(it.storyIds.map(id=>'exit:'+id));else leave(it)}})
  for(const it of layout.itemPoints)put({id:it.id,label:it.label,reach:.45,useRadius:1.6,loops:0,loose:true,
   get enabled(){return itemShown(it)},polygon:()=>[[-.3,-.3],[.3,-.3],[.3,.3],[-.3,.3]].map(([x,z])=>({x:it.x+x,y:it.y,z:it.z+z})),
   height:()=>[it.y-.1,it.y+.6],points:()=>[{x:it.x,y:it.y,z:it.z}],lookAt:()=>({x:it.x,z:it.z}),hint:()=>({x:it.x,y:it.y+.75,z:it.z}),
   onUse:()=>{const r=recordOf('itemPoints',it);story.take(r);console.info('[item]',it.id,r.itemId,r.quantity);notice('取得 '+story.itemName(r.itemId)+' ×'+r.quantity)}})
  // Whoever has a story bound to him can be talked to where he stands.
  for(const it of layout.npcs)put({id:it.id,label:it.label,reach:.35,useRadius:1.8,loops:useLoops(it),loose:true,...npcs.talkZone(it),
   get enabled(){const ids=npcs.talks(it);return ids.length>0&&npcs.shown(it)&&!cutscene.active&&(chapter()?chapter().offer(ids,false):!!story.interaction(ids,false))},
   onUse:(_,clicked)=>{if(chapter()){chapter().use(npcs.talks(it),clicked);return}npcs.listen(it,true);interact({id:it.id,label:it.label,storyIds:npcs.talks(it)},clicked,()=>npcs.listen(it,false))}})
 }
 function interact(it,clicked,after){
  const r=story.interaction(it.storyIds,clicked)
  console.info('[interaction] use',it.id,r?.id||'')
  if(!r){notice(it.label+'｜'+(it.storyIds.length?'目前沒有可用的劇情':'尚未連結劇情'));after?.();return}
  const result=story.play(r)
  if(!story.step&&it.storyIds.length>1)notice('未選任務進度，播放「'+r.label+'」；這裡共有 '+it.storyIds.length+' 段劇情')
  // A story told by someone standing elsewhere: he turns to the player as well.
  const teller=!after&&r.npcId&&npcs.placed(r.npcId);if(teller)npcs.listen(teller,true)
  talk({title:r.label,lines:result.lines,choice:result.choice,done:()=>{
   after?.();if(teller)npcs.listen(teller,false)
   // completionTeleportPoint3dId: a point only the 3D scene has, instead of the one the 2D game uses.
   const to=r.completionTeleportPoint3dId||r.completionTeleportPointId
   if(result.ok&&to)setTimeout(()=>teleport(to),1000*(r.completionTeleportDelaySeconds||0))
  }})
 }

 // ---- Exits, entry and teleport points
 let fadeLayer=null,moving=false
 async function blackout(seconds,hold,middle){
  if(!fadeLayer){fadeLayer=document.createElement('div');fadeLayer.dataset.me='';fadeLayer.style.cssText='position:fixed;inset:0;z-index:45;background:#000;opacity:0;pointer-events:none';document.body.append(fadeLayer)}
  const wait=ms=>new Promise(done=>setTimeout(done,ms)),s=Math.max(.05,seconds)
  moving=true
  try{fadeLayer.style.transition='opacity '+s+'s';fadeLayer.style.opacity=1;await wait(s*1000);middle();await wait(hold*1000);fadeLayer.style.opacity=0;await wait(s*1000)}
  finally{fadeLayer.style.transition='none';fadeLayer.style.opacity=0;moving=false}
 }
 function arrive(p){
  if(!walker.place(p.x,p.z,p.y,rad(p.yaw||0)))return false
  arrived();return true
 }
 // Arriving inside an exit does not set it off; the player has to leave and come back.
 function arrived(){fired.clear();for(const it of layout.connections)if(within(it))fired.add(it.id)}
 const pointFor=(kind,id)=>layout[kind].find(p=>p.storyIds?.includes(id))
 function teleport(id){
  const p=pointFor('teleportPoints',id),r=stories.teleportPoints.find(r=>r.id===id)
  console.info('[teleport]',id,p?'':'not placed')
  if(!p){notice('傳送點 '+id+' 還沒有放到 3D 場景');return}
  if(r?.blackoutEnabled)blackout(r.blackoutFadeSeconds,r.blackoutHoldSeconds||0,()=>arrive(p));else arrive(p)
 }
 function leave(it){
  const r=recordOf('connections',it);if(!r)return
  const go=()=>{
   const here=r.targetSceneId===cfg.sceneId&&pointFor('entryPoints',r.targetEntryPointId)
   console.info('[exit]',it.id,r.targetSceneId,r.targetEntryPointId)
   if(cfg.onExit?.(r)||world?.leave(it,r))return
   const finish=()=>{if(here)arrive(here);else notice('離開場景 → '+r.targetSceneId+'（落點 '+r.targetEntryPointId+'）。試走時留在原場景')}
   if(r.transitionMode==='blackout')blackout(.5,.2,finish);else finish()
  }
  const lines=(r.dialogue?.lines||[]).filter(l=>l.text?.trim()&&l.text.trim()!=='...')
  // As in the 2D game, both the prompt on entering and a manual exit ask first, with "stay" selected.
  const ask=()=>r.triggerMode==='auto'?go():talk({title:r.label,lines:[{text:'要「'+r.label+'」嗎？'}],pick:1,choice:{options:[{label:'前往'},{label:'取消',action:'cancel'}]},done:o=>{if(o&&o.action!=='cancel')go()}})
  if(r.skipSuccessDialogue||!lines.length)ask()
  else talk({title:r.label,lines,done:ask})
 }

 // ---- Part of the world page (scene-world3d.js); null when this page is open on its own
 const world=installSceneWorld({cfg,story,getLayout:()=>layout,getWalker:()=>walker,talk:o=>talk(o),arrived,recheck:()=>recheck(),notice:t=>notice(t)})
 // ---- Cutscenes (scene-cutscene3d.js)
 const sameId=(a,b)=>a.trim().toLowerCase()===b.trim().toLowerCase()
 const cutscene=createSceneCutscene({story,npcs,getWalker:()=>walker,talk,notice,viewYaw:f=>npcs.facingYaw(f),
  findPoint:id=>pointFor('teleportPoints',id),findCamera:id=>layout.cameraPoints.find(p=>sameId(p.id,id)),
  lineCamera:id=>layout.cameraPoints.find(p=>p.lines?.some(l=>sameId(l,id))&&story.holds(p.need)),hush:()=>{if(open){open.done=null;endTalk()}}})
 window.addEventListener('blur',()=>cutscene.letGo())
 window.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||!cutscene.active||open)return
  e.stopImmediatePropagation();e.preventDefault();if(!e.repeat)cutscene.press('key')
 },true)
 window.addEventListener('keyup',e=>{
  // A short press still ends the editor's test run.
  if(e.key==='Escape'&&cutscene.active&&cutscene.letGo('key')&&active&&play)setPlay(false)
 },true)
 window.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&cutscene.active&&!open)cutscene.press('touch')},true)
 for(const k of ['pointerup','pointercancel'])window.addEventListener(k,e=>{if(e.pointerType==='touch')cutscene.letGo('touch')},true)

 // ---- Item points: a small supply box stands in for every item
 const boxes=new Map(),dropped=new Map()
 const itemShown=it=>{const r=recordOf('itemPoints',it);return play&&!chapter()?.hosted&&!!r&&story.itemReady(r)}
 function crate(name){
  const b=new T.Group();b.name=name
  const mesh=(g,c,y,glow=0)=>{const m=new T.Mesh(g,new T.MeshStandardMaterial({color:c,roughness:.5,metalness:.35,emissive:glow,emissiveIntensity:1.4}));m.position.y=y;m.castShadow=true;b.add(m)}
  mesh(new T.BoxGeometry(.3,.2,.22),0x5a6672,.1);mesh(new T.BoxGeometry(.31,.03,.23),0x78e8dc,.13,0x2aa79c)
  b.traverse(o=>{o.userData.capsule=true});scene.add(b);return b
 }
 // What the chapter puts on the floor: thrown from the player's hands to its place, then picked up by hand.
 function updateDrops(t){
  const list=chapter()?.drops||[]
  for(const [id,d] of dropped)if(!list.some(i=>i.id===id)){scene.remove(d.box);walker.removeInteractable(d.def);dropped.delete(id)}
  for(const it of list){
   let d=dropped.get(it.id)
   if(!d){
    const {x,y,z}=it.at
    d={box:crate('Item '+it.id),def:walker.addInteractable({id:it.id,label:'拾取 '+it.label,reach:.45,useRadius:1.6,loops:0,loose:true,enabled:true,polygon:()=>[[-.3,-.3],[.3,-.3],[.3,.3],[-.3,.3]].map(([a,b])=>({x:x+a,y,z:z+b})),
     height:()=>[y-.1,y+.6],points:()=>[{x,y,z}],lookAt:()=>({x,z}),hint:()=>({x,y:y+.75,z}),onUse:()=>chapter()?.pickup(it.id)})};dropped.set(it.id,d)
   }
   const k=Math.min(1,(performance.now()-it.born)/650),mix=q=>it.from[q]+(it.at[q]-it.from[q])*k
   d.box.position.set(mix('x'),mix('y')+(1-k)*.9+Math.sin(k*Math.PI)*.35+(k<1?0:.02+.02*Math.sin(t*2)),mix('z'))
  }
 }
 function updateItems(t){
  for(const [id,b] of boxes)if(!layout.itemPoints.some(i=>i.id===id)){scene.remove(b);boxes.delete(id)}
  for(const it of layout.itemPoints){
   let b=boxes.get(it.id)
   if(!b){
    if(!itemShown(it))continue
    b=crate('Item '+it.id);boxes.set(it.id,b)
   }
   b.visible=itemShown(it);b.position.set(it.x,it.y+.02+.02*Math.sin(t*2),it.z)
  }
 }

 // ---- Dialogue. Click, Space, Enter, E or gamepad A continues; the player stands still meanwhile.
 let talkBox=null,open=null,padWas=true
 function talk({title,lines,choice,pick=0,done}){
  const options=choice?.options?.length?choice.options:null
  if(!lines.length&&!options){done?.();return}
  if(!talkBox){
   talkBox=document.createElement('div');talkBox.id='sceneTalk';talkBox.setAttribute('role','dialog');talkBox.setAttribute('aria-live','polite')
   const css=document.createElement('style')
   css.textContent=`#sceneTalk{position:fixed;left:50%;bottom:7vh;transform:translateX(-50%);z-index:42;width:min(720px,84vw);box-sizing:border-box;padding:16px 22px;border-radius:14px;border:1px solid #9bdef255;background:#071c2df2;color:#eaf4fa;font:16px/1.75 "Microsoft JhengHei",sans-serif;letter-spacing:.03em}
#sceneTalk[hidden]{display:none}#sceneTalk header{display:flex;justify-content:space-between;padding:0 0 6px;border:0;color:#8fd9e6;font-size:13px}
#sceneTalk p{margin:0;min-height:1.75em;white-space:pre-line}#sceneTalk .opts{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
#sceneTalk button{border:1px solid #3c6b80;border-radius:9px;background:#103145;padding:6px 16px}
#sceneTalk button.on{border-color:#6cc9d2;background:#245268;color:#fff}`
   document.head.append(css);document.body.append(talkBox)
  }
  open={title,lines:[...lines],at:0,options,pick,done,speaker:'',opened:performance.now()};showLine()
 }
 function showLine(){
  const l=open.lines[open.at],last=open.at>=open.lines.length-1
  if(l?.speaker)open.speaker=l.speaker
  talkBox.hidden=false;talkBox.replaceChildren()
  const head=document.createElement('header'),who=document.createElement('span'),count=document.createElement('span'),text=document.createElement('p')
  who.textContent=open.speaker||open.title;count.textContent=open.lines.length>1?(open.at+1)+' / '+open.lines.length:'';text.textContent=l?.text||''
  head.append(who,count);talkBox.append(head,text)
  open.choosing=last&&!!open.options
  if(open.choosing){
   const row=document.createElement('div');row.className='opts'
   open.options.forEach((o,i)=>{const b=document.createElement('button');b.type='button';b.textContent=o.label;b.className=i===open.pick?'on':'';b.dataset.i=i;row.append(b)})
   talkBox.append(row)
  }
  cutscene.lineRead(l?.lineId)
 }
 function next(pick){
  // The press that opened the dialogue must not also skip its first line.
  if(performance.now()-open.opened<120)return
  if(!open.choosing){if(++open.at<open.lines.length)showLine();else endTalk();return}
  const o=open.options[pick??open.pick],reply=(o.replyLines||[]).filter(l=>l.text?.trim())
  open.options=null;open.picked=o;open.choosing=false
  if(reply.length){open.lines=reply;open.at=0;showLine()}else endTalk()
 }
 function endTalk(){const {done,picked}=open;open=null;talkBox.hidden=true;padWas=true;cutscene.lineDone();done?.(picked)}
 const stepPick=d=>{if(open.choosing){open.pick=(open.pick+d+open.options.length)%open.options.length;showLine()}}
 window.addEventListener('keydown',e=>{
  if(!open||e.ctrlKey||e.altKey||e.metaKey||e.target.closest?.('input,select'))return
  e.stopImmediatePropagation();e.preventDefault()
  if(['ArrowLeft','ArrowUp'].includes(e.key))stepPick(-1)
  else if(['ArrowRight','ArrowDown','Tab'].includes(e.key))stepPick(1)
  else if(!e.repeat&&[' ','Enter','e','E'].includes(e.key))next()
  else if(e.key==='Escape'&&!e.repeat){open.picked=open.options?.find(o=>o.action==='cancel');endTalk()}
 },true)
 window.addEventListener('pointerdown',e=>{
  if(!open||e.target.closest?.('.me-ui'))return
  e.stopImmediatePropagation();e.preventDefault()
  if(e.button!==0)return
  const b=e.target.closest?.('#sceneTalk button')
  if(b)next(+b.dataset.i);else if(!open.choosing)next()
 },true)
 function talkPad(){
  const pad=document.hasFocus()&&navigator.getGamepads&&Array.from(navigator.getGamepads()).find(Boolean)
  if(!open||!pad){padWas=true;return}
  const d=i=>!!pad.buttons[i]?.pressed,x=(pad.axes[0]||0)+d(15)-d(14)+d(13)-d(12),now=d(0)||Math.abs(x)>.6
  if(now&&!padWas){if(d(0))next();else stepPick(Math.sign(x))}
  padWas=now
 }
 function guides(){return layout.movementGuides.filter(it=>!it.objectId||objectOf(it)).map(it=>({id:it.id,line:it.line.map(p=>toWorld(it,p)),width:it.width,bidirectional:recordOf('movementGuides',it)?.bidirectional}))}
 function attach(w){walker=w;register()}
 function zones(){
  const box=it=>{const [y0,y1]=range(it),polygon=it.polygon.map(p=>toWorld(it,p));return {polygon,y0,y1,yAt:(x,z)=>yAt(polygon,x,z)}},real=it=>!it.objectId||objectOf(it)
  return {noWalk:layout.noWalk.filter(real).map(box),walkable:layout.walkable.filter(real).map(box)}
 }
 function spawn(){
  const s=layout.playerSpawn
  return s?[s.x,s.z,s.y,rad(s.yaw||0)]:typeof cfg.spawn==='function'?cfg.spawn():cfg.spawn
 }
 const within=it=>{const f=walker.feet,[y0,y1]=range(it);return f.y>=y0&&f.y<=y1&&walker.inside(it.polygon,f.x,f.z)}
 // Zones are tested on entering, and again if the quest progress changes meanwhile (as in 2D).
 let settled=false,lastT=null
 function recheck(){touching.clear();fired.clear()}
 function update(t=0){
  if(!walker?.grid)return
  if(active)editorFrame()
  const dt=lastT===null?0:Math.min(.08,Math.max(0,t-lastT));lastT=t
  talkPad();updateItems(t);updateDrops(t);npcs.update(dt);cutscene.update(dt)
  if(open&&chapter()){open.done=null;endTalk()}   // words from before the chapter was started
  if(!settled){settled=true;arrived()}
  if(!play||open||moving||world?.busy||cutscene.active||cfg.quiet?.()||cfg.director?.quiet)return
  for(const it of layout.connections){
   if(!within(it)){fired.delete(it.id);continue}
   const r=recordOf('connections',it)
   if(!r||fired.has(it.id)||r.triggerMode==='manual'||!story.exitReady(r))continue
   fired.add(it.id);leave(it);return
  }
  // The chapter decides itself whether a zone counts; it is asked as long as he stands in it.
  if(chapter()){if(!chapter().busy)for(const it of layout.storyTriggers)if(it.storyIds.length&&within(it))chapter().touch(it.storyIds);return}
  for(const it of layout.storyTriggers){
   const hit=within(it)
   if(hit===touching.has(it.id))continue
   if(!hit){touching.delete(it.id);continue}
   touching.add(it.id)
   if(!it.storyIds.length){notice(it.label+'｜尚未連結劇情');continue}
   const result=story.trigger(it.storyIds)
   if(!result)continue
   console.info('[trigger] enter',it.id,result.record.id)
   const run=()=>{
    // Set off with a delay: too late once a cutscene is on or the test run is over.
    if(!play||cutscene.active)return
    // As in 2D: the timeline first, then the zone's own dialogue.
    if(cutscene.play(result.record,()=>talk({title:result.record.label,lines:result.own})))return
    talk({title:result.record.label,lines:result.lines})
    if(!result.lines.length)notice('劇情觸發：'+result.record.label+'（'+(result.record.dialogueId||'沒有對話')+'）')
   }
   if(result.record.triggerDelaySeconds)setTimeout(run,1000*result.record.triggerDelaySeconds);else run()
   return
  }
 }
 let toast=null,toastTimer=0
 function notice(text){
  if(!toast){
   toast=document.createElement('div');toast.setAttribute('role','status');toast.dataset.me=''
   toast.style.cssText='position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:40;max-width:min(680px,80vw);padding:10px 18px;border-radius:12px;border:1px solid #9bdef246;background:#071c2dee;color:#e6f3ff;font:14px/1.6 "Microsoft JhengHei",sans-serif;pointer-events:none;transition:opacity .25s;opacity:0'
   document.body.append(toast)
  }
  toast.textContent=text;toast.style.opacity=1;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{toast.style.opacity=0},4200)
 }
 const api={active,attach,zones,guides,standingIn:id=>[...layout.storyTriggers,...layout.connections].some(it=>it.storyIds.includes(id)&&within(it)),markers:()=>layout.interactables.flatMap(it=>{const p=markerOf(it);return p?[{id:it.id,storyIds:it.storyIds,...p}]:[]}),spawn,update,notice,teleport,story,npcs,blockers:()=>[...npcs.blockers(),...chapter()?.blockers()||[]],cutscene,get locked(){return !!open||moving||!!world?.busy||cutscene.locked||!!cfg.director?.busy},get talking(){return open&&{title:open.title,line:open.lines[open.at]?.text}},get editing(){return active&&!play},objectCount:cfg.objects.length,get layout(){return layout}}
 window.layout3d=api
 // A page of its own judges no conditions, but an NPC that has one stays away, and so does the
 // cutscene he plays in. ?objective=<id> shows the scene as it is once that objective is available.
 const moment=new URLSearchParams(location.search).get('objective')
 if(!active&&moment)story.setStep(story.stepOf(moment))
 if(!active)return api

 // ---- Editor (MapEditor's 3D mode) --------------------------------------------------------
 const KINDS={
  interactables:{name:'互動',rgb:'255,220,90'},storyTriggers:{name:'劇情觸發區',rgb:'190,150,255'},
  connections:{name:'出入口',rgb:'255,105,185'},entryPoints:{name:'Entry Point',rgb:'150,220,255'},teleportPoints:{name:'傳送點',rgb:'120,165,255'},
  itemPoints:{name:'物品點',rgb:'245,205,140'},movementGuides:{name:'引導線',rgb:'110,235,200'},npcs:{name:'NPC',rgb:'255,170,120'},cameraPoints:{name:'鏡頭點',rgb:'190,235,110'},
  noWalk:{name:'禁行區',rgb:'255,110,110'},walkable:{name:'允許區',rgb:'110,230,140'},spawn:{name:'出生點',rgb:'90,230,255'}}
 const TOOLS=[['select','選取','點選項目；拖曳頂點、互動點或整個範圍。右鍵點邊線可插入頂點，Delete 刪除'],
  ['object','互動物件','點一個 3D 物件，把它設成可互動，自動產生範圍、互動點與提示點'],
  ['interactables','地面互動區','在地面逐點圈出互動範圍；雙擊、右鍵或 Enter 完成，Esc 取消'],
  ['storyTriggers','劇情觸發區','在地面逐點圈出走進去就觸發的範圍；雙擊、右鍵或 Enter 完成'],
  ['connections','出入口','在地面逐點圈出切換場景的範圍；雙擊、右鍵或 Enter 完成'],
  ['entryPoints','Entry Point','點地面放置從其他場景進來的落點'],
  ['teleportPoints','傳送點','點地面放置劇情、任務可指定的傳送落點'],
  ['itemPoints','物品點','點地面放置會生成道具的位置'],
  ['movementGuides','引導線','在地面逐點鋪設移動引導線；雙擊、右鍵或 Enter 完成（至少 2 點）'],
  ['npcs','NPC','點地面放置角色；在右側連結 2D 的 NPC 或新增設定，再調整面向、大小與移動路線'],
  ['cameraPoints','鏡頭點','點畫面放置鏡頭要對準的位置，可以是地面、岩壁或物件；拖曳移動，按住 Shift 拖曳調高度'],
  ['noWalk','禁行區','在地面逐點圈出不能走的範圍；雙擊、右鍵或 Enter 完成'],
  ['walkable','允許區','在地面逐點圈出強制可走的範圍；與禁行區重疊時禁行優先'],
  ['spawn','出生點','點地面設定出生位置；在右側調整面向']]
 // Started from the NPC's panel, not from the bar.
 const NPC_PATH='點地面依序加入路線節點；右鍵、Enter 或 Esc 結束。節點之間會自動繞開障礙'
 let tool='select',sel=null,part=null,draft=[],hoverPoint=null,hoverObject=null,drag=null,press=null
 let only3D={}   // ids of the records that only the 3D file has, by kind
 let watch=null,undoStack=[],redoStack=[],showWalk=false,walkMesh=null,walkTimer=0,spaceDown=false
 const hidden=new Set()
 const SPOTS=['entryPoints','teleportPoints','itemPoints','npcs','cameraPoints'],isSpot=kind=>kind==='spawn'||SPOTS.includes(kind)
 const corners=it=>it.polygon||it.line,least=it=>it.polygon?3:2

 document.body.classList.add('me3');document.body.dataset.owner??='mouse'
 const css=document.createElement('style')
 css.textContent=`
.me3>*:not(canvas):not(.me-ui):not(#sceneTalk):not([data-me]){display:none!important}
.me3 .me-ui{position:fixed;z-index:50;box-sizing:border-box;font:13px/1.45 "Microsoft JhengHei UI","Microsoft JhengHei",sans-serif;letter-spacing:0;color:#e2e6ea;background:#1b1e25f5;border:1px solid #30353e;user-select:none}
.me3 .me-ui *{box-sizing:border-box;letter-spacing:0}
#meBar{left:0;top:0;right:340px;display:flex;flex-wrap:wrap;gap:4px;padding:6px 8px;border-width:0 0 1px}
#meSide{right:0;top:0;bottom:0;width:340px;padding:12px;overflow:auto;border-width:0 0 0 1px}
#meGo button{display:flex;align-items:center;gap:8px;min-height:36px;padding:4px 14px;border:1px solid #3a414c;border-radius:9px;background:#1b1e25e6;color:#e2e6ea;cursor:pointer}
body[data-owner=mouse] #meGo button:enabled:hover,#meGo button.pad{background:#35414f;border-color:#6cc9d2}
#meGo button:disabled{opacity:.45;cursor:default}#meGo b{color:#81ded3;font-size:15px}
#meGo [data-side=up]{top:calc(var(--bar,44px) + 10px);left:calc(50% - 170px);transform:translateX(-50%)}
#meGo [data-side=down]{bottom:42px;left:calc(50% - 170px);transform:translateX(-50%)}
#meGo [data-side=left]{left:10px;top:50%;transform:translateY(-50%)}#meGo [data-side=right]{right:350px;top:50%;transform:translateY(-50%)}
.me3.play #meGo{display:none!important}
#meStatus{left:0;right:340px;bottom:0;padding:5px 12px;border-width:1px 0 0;color:#b8c2cd;font-size:12px}
.me3.play #meSide{display:none}.me3.play #meBar,.me3.play #meStatus{right:0}
.me3.play #meBar button:not([data-play]),.me3.play #meBar i,.me3:not(.play) #meBar [data-only-play]{display:none}
#meBar label{display:flex;align-items:center;gap:6px;margin-left:8px}#meBar select{max-width:280px}
.me3 .me-ui{color-scheme:dark}
.me-ui button{min-height:30px;min-width:0;padding:4px 10px;border-radius:5px;border:1px solid #3a414c;background:#262b34;color:#e2e6ea;font:inherit;gap:4px}
body[data-owner=mouse].me3 .me-ui button:enabled:hover,.me-ui button.pad{background:#35414f;border-color:#6cc9d2;color:#fff}
.me-ui button[aria-pressed=true]{background:#1f5560;border-color:#81ded3;color:#dffaf5}
.me-ui button:disabled{opacity:.4}
.me-ui i{width:1px;margin:3px 4px;background:#3a414c}
.me-ui h3{margin:14px 0 6px;font-size:12px;font-weight:600;color:#9ba6b0}
.me-ui h3:first-child{margin-top:0}
#meList{height:190px;overflow:auto;border:1px solid #30353e;background:#14171d}
#meList div{padding:3px 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer;border-left:3px solid rgb(var(--c))}
#meList div.on{background:#1f5560}
#meList .none{border:0;color:#7d8894;cursor:default}
.me-kinds{display:flex;flex-wrap:wrap;gap:4px 10px;margin:7px 0}
.me-kinds label{display:flex;align-items:center;gap:4px;color:rgb(var(--c));font-size:12px;cursor:pointer}
.me-field{display:flex;align-items:center;gap:8px;margin:6px 0}
.me-field>span{flex:0 0 104px;color:#9ba6b0}
.me-field input:not([type=checkbox]),.me-ui select{flex:1;min-width:0;height:28px;padding:2px 7px;border:1px solid #3a414c;border-radius:4px;background:#14171d;color:#e2e6ea;font:inherit;user-select:text}
.me-ui input.pad{box-shadow:0 0 0 2px #6cc9d2}
.me-field em{font-style:normal;color:#7d8894}
.me-row{display:flex;gap:6px;margin:6px 0}.me-row>*{flex:1}
.me-story{display:flex;align-items:center;gap:5px;margin:4px 0;padding:5px 6px 5px 8px;border:1px solid #30353e;border-radius:5px;background:#14171d}
.me-story span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.me-story button{min-height:26px;padding:2px 8px}
.me-note{color:#8d98a4;font-size:12px;margin:6px 0}
.me3 .me-ui :focus,.me3 .me-ui :focus-visible{outline:0;box-shadow:none}`
 document.head.append(css)
 const make=(id,tag='div')=>{const e=document.createElement(tag);e.id=id;e.className='me-ui';document.body.append(e);return e}
 const bar=make('meBar'),side=make('meSide'),status=make('meStatus'),over=document.createElement('canvas'),g=over.getContext('2d')
 over.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:35;pointer-events:none';over.setAttribute('aria-hidden','true');document.body.append(over)
 status.setAttribute('role','status')
 bar.innerHTML=TOOLS.map(([id,name,tip])=>`<button data-tool="${id}" title="${tip}">${name}</button>`).join('')
  +'<i></i><button data-act="undo">復原</button><button data-act="redo">重做</button><button data-act="remove">刪除</button><i></i>'
  +'<button data-act="walk" aria-pressed="false">顯示可行走範圍</button><button data-act="view" data-play>固定視角</button><button data-act="play" data-play aria-pressed="false">試走</button>'
  +'<label data-only-play>起點 <select data-start></select></label><label data-only-play>任務進度 <select data-progress></select></label><label data-only-play title="取消後，需要道具或電力的互動會播放失敗對話"><input type="checkbox" data-supplied checked>道具與電力足夠</label>'
 const post=m=>host?.postMessage(m)
 const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))
 const say=t=>{status.textContent=t}
 const list=kind=>kind==='spawn'?(layout.playerSpawn?[layout.playerSpawn]:[]):layout[kind]
 const item=()=>sel&&(sel.kind==='spawn'?layout.playerSpawn:layout[sel.kind].find(i=>i.id===sel.id))
 const nextId=(prefix,taken)=>{let n=1;while(taken.some(i=>i.id===prefix+'-'+String(n).padStart(3,'0')))n++;return prefix+'-'+String(n).padStart(3,'0')}

 // Changes: mutate, then commit(before). MapEditor receives the whole layout and saves it.
 const snap=()=>JSON.stringify(layout)
 function commit(before){
  if(before===snap())return false
  undoStack.push(before);if(undoStack.length>100)undoStack.shift();redoStack=[]
  changed();return true
 }
 function edit(fn){const before=snap();fn();return commit(before)}
 function changed(){
  register();post({type:'change',layout});refresh()
  if(showWalk){clearTimeout(walkTimer);walkTimer=setTimeout(rebuildWalk,250)}
 }
 let lastUndo=0
 function travel(from,to){
  // The host's menu shortcut and the page can both see one Ctrl+Z.
  if(!from.length||performance.now()-lastUndo<40)return
  lastUndo=performance.now()
  to.push(snap());layout=fill(JSON.parse(from.pop()));part=null
  if(!item())sel=null
  changed()
 }
 // A record was deleted (to: null) or got a new ID in one of MapEditor's windows, which the undo steps here
 // know nothing about. They are corrected too, so undo cannot bring back a link to nothing.
 function relink(kind,from,to){
  const fix=o=>{for(const it of o[kind]||[])if(it.storyIds)it.storyIds=it.storyIds.flatMap(id=>!sameId(id,from)?[id]:to?[to]:[]);return o}
  const before=snap();fix(layout)
  const steps=s=>s.map(t=>JSON.stringify(fix(JSON.parse(t)))).filter((t,i,all)=>t!==(all[i+1]??snap()))
  undoStack=steps(undoStack);redoStack=steps(redoStack)
  if(before===snap())refresh();else changed()
 }
 const undo=()=>travel(undoStack,redoStack),redo=()=>travel(redoStack,undoStack)

 // ---- Making items
 const PREFIX={interactables:'interact3d',storyTriggers:'trigger3d',connections:'exit3d',entryPoints:'entry3d',teleportPoints:'teleport3d',itemPoints:'item3d',movementGuides:'guide3d',npcs:'npc3d',cameraPoints:'camera3d',noWalk:'nowalk3d',walkable:'walkable3d'}
 function add(kind,data){
  const it={id:nextId(PREFIX[kind],layout[kind]),label:'',...data}
  if(!it.label)it.label=KINDS[kind].name+' '+(layout[kind].length+1)
  layout[kind].push(it);sel={kind,id:it.id};part=null;hidden.delete(kind)
  return it
 }
 const centreOf=ps=>({x:ps.reduce((s,p)=>s+p.x,0)/ps.length,y:ps.reduce((s,p)=>s+p.y,0)/ps.length,z:ps.reduce((s,p)=>s+p.z,0)/ps.length})
 function finishDraft(){
  const ps=draft.filter((p,i)=>!i||Math.hypot(p.x-draft[i-1].x,p.z-draft[i-1].z)>.06).map(round),kind=tool
  const need=kind==='movementGuides'?2:3
  if(ps.length<need){say('至少需要 '+need+' 個點才能完成');return}
  draft=[]
  edit(()=>{
   if(kind==='interactables'){
    const c=centreOf(ps),node=walker.nearest(c.x,c.z,c.y,3),spot=node<0?c:walker.centre(node)
    add(kind,{storyIds:[],polygon:ps,height:2,points:[round(spot)],lookAt:round({...c,y:c.y+1}),hint:round({...c,y:c.y+1.2}),arriveRadius:.3,useRadius:2})
   }else if(kind==='connections'){
    const c=centreOf(ps),node=walker.nearest(c.x,c.z,c.y,3),spot=node<0?c:walker.centre(node)
    add(kind,{storyIds:[],polygon:ps,height:2,points:[round(spot)],hint:round({...c,y:c.y+1.2})})
   }else if(kind==='movementGuides')add(kind,{storyIds:[],line:ps,width:.9})
   else if(kind==='storyTriggers')add(kind,{storyIds:[],polygon:ps,height:2})
   else add(kind,{polygon:ps,height:2})
  })
  setTool('select')
 }
 // Footprint, reachable standing point, look target and prompt dot from an object's own shape.
 function shapeOf(o){
  o.updateWorldMatrix(true,true)
  const inverse=o.matrixWorld.clone().invert(),m=new T.Matrix4(),v=V(0,0,0),s=o.scale.y||1
  const b={x0:1/0,x1:-1/0,z0:1/0,z1:-1/0,top:-1/0,base:1/0,outline:[]},near=[],rows=[]
  o.traverse(c=>{
   if(!c.isMesh||c.isInstancedMesh||!c.visible||c.userData.capsule)return
   const mat=Array.isArray(c.material)?c.material[0]:c.material
   if(mat?.transparent||/contact|soil|conduit|shadow/i.test(c.name))return
   m.multiplyMatrices(inverse,c.matrixWorld)
   const a=c.geometry.attributes.position
   for(let i=0,n=Math.max(1,Math.floor(a.count/6000));i<a.count;i+=n){
    v.fromBufferAttribute(a,i).applyMatrix4(m)
    b.top=Math.max(b.top,v.y);b.base=Math.min(b.base,v.y);rows.push([v.x,v.y,v.z])
   }
  })
  // Most props stand on their own origin; others are built in place, anywhere in the scene.
  if(Math.abs(b.base)<.3/s)b.base=0
  for(const [x,y0,z] of rows){
   const y=y0-b.base
   if(y<.03/s||y>1.6/s)continue
   b.x0=Math.min(b.x0,x);b.x1=Math.max(b.x1,x);b.z0=Math.min(b.z0,z);b.z1=Math.max(b.z1,z)
   if(y>.08/s&&y<1.1/s)near.push([x,z])
  }
  if(!Number.isFinite(b.x0))return null
  b.outline=outline(near.length>2?near:[[b.x0,b.z0],[b.x1,b.z0],[b.x1,b.z1],[b.x0,b.z1]],.07/s).map(p=>({...p,y:b.base}))
  return b
 }
 // Convex outline of a footprint with few corners, a little outside the shape itself.
 function outline(points,margin){
  points=[...points].sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  const turn=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),half=list=>{const h=[];for(const p of list){while(h.length>1&&turn(h[h.length-2],h[h.length-1],p)<=0)h.pop();h.push(p)}h.pop();return h}
  let hull=[...half(points),...half([...points].reverse())]
  const total=hull.reduce((sum,p,i)=>{const q=hull[(i+1)%hull.length];return sum+p[0]*q[1]-q[0]*p[1]},0)
  while(hull.length>4){
   const loss=hull.map((p,i)=>Math.abs(turn(hull[(i+hull.length-1)%hull.length],p,hull[(i+1)%hull.length]))),least=Math.min(...loss)
   if(hull.length<=8&&least>total*.03)break
   hull.splice(loss.indexOf(least),1)
  }
  const cx=hull.reduce((sum,p)=>sum+p[0],0)/hull.length,cz=hull.reduce((sum,p)=>sum+p[1],0)/hull.length
  return hull.map(([x,z])=>{const l=Math.hypot(x-cx,z-cz)||1;return {x:x+(x-cx)/l*margin*1.4,y:0,z:z+(z-cz)/l*margin*1.4}})
 }
 function objectSetup(o){
  const b=shapeOf(o),it={objectId:o.userData.id},s=o.scale.y||1
  if(!b)return null
  const cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2,top=Math.min(b.top-b.base,2.4/s),look={x:cx,y:b.base+Math.min(top*.8,1.2/s),z:cz},out=.38/s
  let best=null
  const cam=camera.position.clone().sub(controls.target).setY(0).normalize()
  for(const [x,z] of [[b.x1+out,cz],[b.x0-out,cz],[cx,b.z1+out],[cx,b.z0-out]]){
   const p=toWorld(it,{x,y:b.base,z}),node=walker.nearest(p.x,p.z,p.y,.9)
   if(node<0)continue
   const at=walker.centre(node),mid=toWorld(it,{x:cx,y:b.base,z:cz})
   const cost=Math.hypot(at.x-p.x,at.z-p.z)-.25*V(p.x-mid.x,0,p.z-mid.z).normalize().dot(cam)
   if(!best||cost<best.cost)best={cost,at}
  }
  const point=best?toLocal(it,best.at):round({x:b.x1+out,y:b.base,z:cz})
  return {objectId:o.userData.id,polygon:b.outline.map(round),
   height:+top.toFixed(2),points:[point],lookAt:round(look),hint:round({x:cx,y:b.base+top+.3/s,z:cz}),reached:!!best}
 }
 function useObject(o){
  const old=layout.interactables.find(i=>i.objectId===o.userData.id)
  if(old){sel={kind:'interactables',id:old.id};setTool('select');say(o.userData.label+' 已經是互動物件');return}
  const made=objectSetup(o)
  if(!made){say('這個物件沒有可用的外形');return}
  const {reached,...data}=made
  edit(()=>add('interactables',{label:o.userData.label,storyIds:[],...data,arriveRadius:.3,useRadius:2}))
  setTool('select')
  say(reached?'已將「'+o.userData.label+'」設為互動物件；可拖曳黃點調整站位':'已設為互動物件，但周圍找不到可走的位置，請拖曳黃點到可走的地面')
 }
 // Tick or clear the minimap marker. A drawn area gets a point to drag, an object carries its own.
 function mark(it,on){
  delete it.minimap
  if(on){if(!it.objectId)it.minimap=round((it.minimap=true,markerOf(it)));else if(!marked(it))it.minimap=true}
  else if(marked(it))it.minimap=false
 }
 function remove(){
  const it=item()
  if(!it||sel.kind==='spawn')return
  edit(()=>{
   if(part?.type==='minimap')mark(it,false)
   else if(part?.type==='node'){it.path.nodes.splice(part.i,1);if(!it.path.nodes.length)delete it.path}
   else if(part?.type==='vertex'&&corners(it).length>least(it))corners(it).splice(part.i,1)
   else if(part?.type==='point'&&it.points.length>1)it.points.splice(part.i,1)
   else{layout[sel.kind]=layout[sel.kind].filter(i=>i!==it);sel=null}
   part=null
  })
 }

 // ---- Walkable area
 // Cells the player can reach from the spawn; crate tops and roofs are level but out of reach.
 function reachable(q,L){
  const seen=new Uint8Array(q.ok.length),[x,z,y]=spawn(),start=walker.nearest(x,z,y,4),stack=start<0?[]:[start]
  if(start>=0)seen[start]=1
  while(stack.length){
   const n=stack.pop(),c=Math.floor(n/L),i=c%q.w,j=(c-i)/q.w,h=q.H[n]
   for(const [a,b] of [[i-1,j],[i+1,j],[i,j-1],[i,j+1]]){
    if(a<0||b<0||a>=q.w||b>=q.h)continue
    for(let k=0;k<L;k++){
     const m=(b*q.w+a)*L+k,v=q.H[m]
     if(Number.isNaN(v))break
     if(q.ok[m]&&!seen[m]&&Math.abs(v-h)<=walker.maxStep){seen[m]=1;stack.push(m)}
    }
   }
  }
  return seen
 }
 function dropWalk(){if(walkMesh){scene.remove(walkMesh);walkMesh.geometry.dispose();walkMesh.material.dispose();walkMesh=null}}
 function rebuildWalk(){
  clearTimeout(walkTimer);walker.rebake();dropWalk()
  if(!showWalk)return
  const q=walker.grid,L=walker.LAYERS,step=Math.max(1,Math.round(.14/q.cell)),size=q.cell*step*.43,pos=[],open=reachable(q,L)
  for(let j=0;j<q.h;j+=step)for(let i=0;i<q.w;i+=step)for(let k=0;k<L;k++){
   const n=(j*q.w+i)*L+k
   if(!open[n])continue
   const c=walker.centre(n),y=c.y+.03,a=c.x-size,b=c.x+size,d=c.z-size,e=c.z+size
   pos.push(a,y,d,a,y,e,b,y,e,a,y,d,b,y,e,b,y,d)
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  walkMesh=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x57f0a0,transparent:true,opacity:.42,depthWrite:false}))
  walkMesh.userData.capsule=true;walkMesh.name='Walkable overlay';walkMesh.frustumCulled=false;walkMesh.renderOrder=8;scene.add(walkMesh)
 }
 function toggleWalk(on=!showWalk){
  showWalk=on;bar.querySelector('[data-act=walk]').setAttribute('aria-pressed',String(on))
  if(on)rebuildWalk();else dropWalk()
 }

 // ---- Screen helpers
 const project=p=>{const v=V(p.x,p.y,p.z).project(camera);return {x:(1+v.x)*innerWidth/2,y:(1-v.y)*innerHeight/2}}
 const caster=new T.Raycaster(),mouseNdc=new T.Vector2()
 const viewRay=e=>{mouseNdc.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);caster.setFromCamera(mouseNdc,camera);return caster.ray}
 const onPlane=(e,y)=>{const r=viewRay(e),t=(y-r.origin.y)/r.direction.y;return {x:r.origin.x+r.direction.x*t,y,z:r.origin.z+r.direction.z*t}}
 const onGround=e=>walker.surface(e.clientX,e.clientY)
 // Past a cliff edge the pointer is on something far below, or on nothing: stay level with `y`.
 const onLedge=(e,y)=>{const p=onGround(e);return y===undefined?p:p&&Math.abs(p.y-y)<1.5?p:onPlane(e,y)}
 // NPCs and teleport points may stand off the walkable ground, with a warning; everything else may not.
 const FREE=['npcs','teleportPoints']
 function pickSpot(kind,e){
  const p=walker.pick(e.clientX,e.clientY),s=FREE.includes(kind)&&onGround(e)
  // walker.pick moves a point beside the walkable ground onto it: keep the pointer's own place.
  if(!s||p&&Math.hypot(p.x-s.x,p.z-s.z)<=walker.grid.cell)return p
  return cfg.floorAt?onPlane(e,cfg.floorAt(s.x,s.z)):s
 }
 const isOff=(kind,it)=>FREE.includes(kind)&&!!walker?.grid&&walker.nodeAt(it.x,it.z,it.y)<0
 // What standing there means for the game; '' on walkable ground.
 function offText(kind,it){
  if(!isOff(kind,it))return ''
  const r=(layout.npcRadius??NPC_RADIUS)+.45,near=Array.from({length:12},(_,i)=>i*Math.PI/6).some(a=>walker.nodeAt(it.x+r*Math.sin(a),it.z+r*Math.cos(a),it.y)>=0)
  return '在可行走範圍外。'+(kind==='teleportPoints'?walker.nearest(it.x,it.z,it.y,4)<0?'主角無法傳送到這裡；':'主角傳送到這裡時會落在最近的可走位置；':'')
   +(near?'NPC 會照這個位置站':'周圍也沒有可走的位置，主角無法和站在這裡的 NPC 對話')
   +(it.path?.nodes?.length?'；出發時會直線走向第一個節點，不會繞開障礙':'')
 }
 const inside2=(ps,x,y)=>walker.inside(ps.map(p=>({x:p.x,z:p.y})),x,y)
 const segment=(p,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy)}
 // Handles of the selected item first, then any item's area.
 const PIN=26 // the marker's head, pixels above its place
 function handleAt(x,y){
  const it=item();if(!it||hidden.has(sel.kind))return null
  const nodes=sel.kind==='npcs'&&it.path?.nodes||[]
  for(let i=nodes.length-1;i>=0;i--){const p=project(nodes[i]);if(Math.hypot(p.x-x,p.y-y)<11)return {type:'node',i}}
  if(isSpot(sel.kind)){const p=project(it);return Math.hypot(p.x-x,p.y-y)<14?{type:sel.kind==='cameraPoints'?'aim':'spawn'}:null}
  const near=(p,r)=>{const q=project(toWorld(it,p));return Math.hypot(q.x-x,q.y-y)<r}
  for(let i=0;i<(it.points?.length||0);i++)if(near(it.points[i],11))return {type:'point',i}
  const pin=sel.kind==='interactables'&&!it.objectId&&markerOf(it)
  if(pin){const q=project(pin);if(Math.hypot(q.x-x,q.y-PIN-y)<11)return {type:'minimap'}}
  if(it.hint&&near(it.hint,10))return {type:'hint'}
  if(it.lookAt&&near(it.lookAt,10))return {type:'lookAt'}
  for(let i=0;i<corners(it).length;i++)if(near(corners(it)[i],9))return {type:'vertex',i}
  return null
 }
 function itemAt(x,y){
  const hits=[]
  if(layout.playerSpawn&&!hidden.has('spawn')){const p=project(layout.playerSpawn);if(Math.hypot(p.x-x,p.y-y)<16)hits.push({kind:'spawn',area:0})}
  for(const kind of Object.keys(PREFIX)){
   if(hidden.has(kind))continue
   for(const it of layout[kind]){
    if(it.objectId&&!objectOf(it))continue
    if(kind==='npcs'){
     // The figure itself, or its route.
     const line=[it,...it.path?.nodes||[]].map(project)
     if(segment({x,y},project(it),project({...it,y:it.y+1.3*(it.scale||1)}))<16||line.some((p,i)=>i&&segment({x,y},line[i-1],p)<7))hits.push({kind,id:it.id,area:1});continue
    }
    if(isSpot(kind)){const p=project(it);if(Math.hypot(p.x-x,p.y-y)<15)hits.push({kind,id:it.id,area:1});continue}
    if(it.line){const ps=it.line.map(p=>project(toWorld(it,p)));if(ps.some((p,i)=>i&&segment({x,y},ps[i-1],p)<9))hits.push({kind,id:it.id,area:2});continue}
    const low=it.polygon.map(p=>project(toWorld(it,p))),lift=kind==='interactables'?it.height:0
    const top=lift?it.polygon.map(p=>project(toWorld(it,{...p,y:p.y+lift}))):null
    if(inside2(low,x,y)||top&&inside2(top,x,y)){
     let area=0;low.forEach((p,i)=>{const q=low[(i+1)%low.length];area+=p.x*q.y-q.x*p.y})
     hits.push({kind,id:it.id,area:Math.abs(area)})
    }
   }
  }
  return hits.sort((a,b)=>a.area-b.area)
 }

 // ---- Pointer. In edit mode the left button belongs to the editor, middle pans, right orbits.
 const mine=e=>!play&&e.target===canvas
 const eat=e=>{e.stopImmediatePropagation();if(e.cancelable)e.preventDefault()}
 function moveTo(e){
  const it=item(),t=drag.part.type
  if(t==='spawn'){const p=pickSpot(sel.kind,e);if(p)Object.assign(it,round(p));return}
  if(t==='node'){const p=walker.pick(e.clientX,e.clientY);if(p)Object.assign(it.path.nodes[drag.part.i],round(p));return}
  if(t==='vertex'){const p=onLedge(e,toWorld(it,drag.from).y);if(p)corners(it)[drag.part.i]=toLocal(it,it.objectId?{...p,y:toWorld(it,drag.from).y}:p);return}
  if(t==='point'){
   const p=walker.pick(e.clientX,e.clientY)||onGround(e)
   if(p)it.points[drag.part.i]={...it.points[drag.part.i],...toLocal(it,p)}
   return
  }
  if(t==='minimap'){
   const w=drag.from,a=onPlane({clientX:drag.x,clientY:drag.y},w.y),b=onPlane(e,w.y),x=w.x+b.x-a.x,z=w.z+b.z-a.z
   it.minimap=round({x,y:walker.groundAt(x,z,w.y),z});return
  }
  if(t==='aim'){
   const w=drag.from
   if(e.shiftKey)it.y=+(w.y+(drag.y-e.clientY)/(project(w).y-project({...w,y:w.y+1}).y)).toFixed(3)
   else{const a=onPlane({clientX:drag.x,clientY:drag.y},w.y),b=onPlane(e,w.y);Object.assign(it,round({x:w.x+b.x-a.x,y:it.y,z:w.z+b.z-a.z}))}
   return
  }
  if(t==='hint'||t==='lookAt'){
   const w=toWorld(it,drag.from)
   if(e.shiftKey){
    // One metre of height in screen pixels.
    const px=project(w).y-project({...w,y:w.y+1}).y
    it[t]=toLocal(it,{...w,y:Math.max(0,w.y+(drag.y-e.clientY)/px)})
   }else{const a=onPlane({clientX:drag.x,clientY:drag.y},w.y),b=onPlane(e,w.y);it[t]=toLocal(it,{x:w.x+b.x-a.x,y:w.y,z:w.z+b.z-a.z})}
   return
  }
  // Whole zone: keep every corner on the ground.
  const y=drag.from[0].y,a=onPlane({clientX:drag.x,clientY:drag.y},y),b=onPlane(e,y),dx=b.x-a.x,dz=b.z-a.z
  const shift=p=>{const x=p.x+dx,z=p.z+dz;return round({x,y:walker.groundAt(x,z,p.y),z})}
  it[it.polygon?'polygon':'line']=drag.from.map(shift)
  if(drag.points)it.points=drag.points.map(p=>({...p,...shift(p)}))
  for(const k of ['lookAt','hint'])if(drag[k])it[k]=round({...drag[k],x:drag[k].x+dx,z:drag[k].z+dz})
  if(drag.minimap?.x!==undefined)it.minimap={...drag.minimap,...shift(drag.minimap)}
 }
 window.addEventListener('pointerdown',e=>{
  if(!mine(e))return
  document.activeElement?.blur?.()
  if(e.button===2){press={x:e.clientX,y:e.clientY};return}
  if(e.button!==0||spaceDown)return
  eat(e)
  if(tool!=='select'){
   if(tool==='npcPath'){
    const p=walker.pick(e.clientX,e.clientY),it=item()
    if(!p){say('節點要放在可走的地面上');return}
    const end=it.path?.nodes.at(-1);if(end&&Math.hypot(end.x-p.x,end.z-p.z)<.1)return
    edit(()=>{it.path??={pace:1,nodes:[]};it.path.nodes.push({...round(p)});part={type:'node',i:it.path.nodes.length-1}})
    say('已放 '+it.path.nodes.length+' 個節點；右鍵、Enter 或 Esc 結束');return
   }
   if(tool==='object'){const o=cfg.pickObject(e);if(o)useObject(o);else say(cfg.objects.length?'這裡沒有可設定的物件，請點箱子、工作台這類獨立物件':'這個場景的東西都合併成一整塊，沒有可單獨指定的物件；請改用「地面互動區」');return}
   if(tool==='spawn'){
    const p=walker.pick(e.clientX,e.clientY)
    if(!p){say('出生點要放在可走的地面上');return}
    edit(()=>{layout.playerSpawn={yaw:layout.playerSpawn?.yaw??45,...round(p)};sel={kind:'spawn'};part=null});setTool('select');return
   }
   if(tool==='cameraPoints'){
    // Anywhere: on what is under the pointer, or level with the spawn over an abyss.
    const p=onGround(e)||onPlane(e,spawn()[2]||0)
    edit(()=>add('cameraPoints',{...round({...p,y:p.y+.5}),zoom:1,seconds:1,hold:'line',lines:[]}));setTool('select');return
   }
   if(SPOTS.includes(tool)){
    const p=pickSpot(tool,e),kind=tool
    if(!p){say(FREE.includes(kind)?'這裡沒有地面可以放':'要放在可走的地面上');return}
    edit(()=>add(kind,{storyIds:[],...round(p),...(kind!=='itemPoints'&&{yaw:45}),...(kind==='npcs'&&{scale:1})}));setTool('select');warnOff();return
   }
   if(e.detail>1&&draft.length>=(tool==='movementGuides'?2:3)){finishDraft();return}
   const p=onLedge(e,draft[draft.length-1]?.y);if(p){draft.push(p);say('已放 '+draft.length+' 個點；雙擊、右鍵或 Enter 完成，Backspace 退回一點，Esc 取消')}
   return
  }
  const handle=handleAt(e.clientX,e.clientY)
  if(!handle){
   const hits=itemAt(e.clientX,e.clientY)
   if(!hits.length){sel=part=null;refresh();return}
   // Alt cycles through overlapping items.
   const at=hits.findIndex(h=>sel&&h.kind===sel.kind&&h.id===sel.id)
   const hit=e.altKey?hits[(at+1)%hits.length]:at>=0?hits[at]:hits[0]
   sel={kind:hit.kind,id:hit.id};part=null
  }else part=['spawn','aim'].includes(handle.type)?null:handle
  const it=item(),p=handle||(isSpot(sel.kind)?{type:sel.kind==='cameraPoints'?'aim':'spawn'}:it.objectId?null:{type:'body'})
  refresh()
  if(!p)return
  const copy=v=>v&&JSON.parse(JSON.stringify(v))
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,before:snap(),part:p,moved:false,
   from:copy(p.type==='vertex'?corners(it)[p.i]:p.type==='point'?it.points[p.i]:p.type==='node'?it.path.nodes[p.i]:p.type==='body'?corners(it):p.type==='minimap'?markerOf(it):p.type==='aim'?it:it[p.type]),
   ...(p.type==='body'&&{points:copy(it.points),lookAt:copy(it.lookAt),hint:copy(it.hint),minimap:copy(it.minimap)})}
  try{canvas.setPointerCapture(e.pointerId)}catch{}
 },true)
 window.addEventListener('pointermove',e=>{
  if(play)return
  if(drag&&e.pointerId===drag.id){
   eat(e)
   if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return
   drag.moved=true;moveTo(e);if(drag.part.type==='spawn'&&FREE.includes(sel.kind))npcs.lineUp(item());return
  }
  if(!mine(e))return
  hoverObject=tool==='object'?cfg.pickObject(e):null
  hoverPoint=tool==='npcPath'?walker.pick(e.clientX,e.clientY):PREFIX[tool]?tool==='cameraPoints'?onGround(e):SPOTS.includes(tool)?pickSpot(tool,e):onLedge(e,draft[draft.length-1]?.y):null
 },true)
 function endDrag(cancel){
  if(!drag)return
  const d=drag;drag=null;npcs.lineUp(null)
  if(canvas.hasPointerCapture?.(d.id))canvas.releasePointerCapture(d.id)
  if(cancel){layout=fill(JSON.parse(d.before));register();refresh()}else if(commit(d.before)&&d.part.type==='spawn'&&FREE.includes(sel?.kind)&&!warnOff())say('位置在可行走範圍內')
 }
 // The bar below keeps the warning only while it is true of what is selected (see refresh).
 let warned=false
 function warnOff(){const it=item(),text=it&&offText(sel.kind,it);if(text)say('⚠ '+text);return warned=!!text}
 window.addEventListener('pointerup',e=>{
  if(drag&&e.pointerId===drag.id){eat(e);endDrag(false);return}
  if(play||e.button!==2||!press)return
  const still=Math.hypot(e.clientX-press.x,e.clientY-press.y)<4;press=null
  if(!still)return
  if(draft.length){finishDraft();return}
  if(tool==='npcPath'){setTool('select');return}
  const it=item()
  if(tool==='select'&&sel?.kind==='npcs'&&it?.path){
   // On the route: a new node there.
   const ps=[it,...it.path.nodes].map(project),d=ps.map((p,i)=>i?segment({x:e.clientX,y:e.clientY},ps[i-1],p):Infinity),i=d.indexOf(Math.min(...d)),p=walker.pick(e.clientX,e.clientY)
   if(d[i]<=10&&p)edit(()=>{it.path.nodes.splice(i-1,0,{...round(p)});part={type:'node',i:i-1}})
   return
  }
  if(tool!=='select'||!it||isSpot(sel.kind))return
  const list=corners(it),ps=list.map(p=>project(toWorld(it,p))),d=ps.map((p,i)=>it.line&&i===ps.length-1?Infinity:segment({x:e.clientX,y:e.clientY},p,ps[(i+1)%ps.length])),i=d.indexOf(Math.min(...d))
  if(d[i]>10)return
  const a=toWorld(it,list[i]),b=toWorld(it,list[(i+1)%ps.length]),w=onPlane(e,(a.y+b.y)/2)
  edit(()=>{list.splice(i+1,0,toLocal(it,it.objectId?w:{...w,y:walker.groundAt(w.x,w.z,w.y)}));part={type:'vertex',i:i+1}})
 },true)
 window.addEventListener('pointercancel',()=>endDrag(true),true)
 window.addEventListener('blur',()=>{endDrag(true);spaceDown=false;press=null})
 window.addEventListener('dblclick',e=>{if(mine(e))eat(e)},true)
 window.addEventListener('contextmenu',e=>{if(!e.target.closest?.('input'))e.preventDefault()},true)
 const WALK_KEYS=['w','a','s','d','shift','arrowup','arrowdown','arrowleft','arrowright']
 window.addEventListener('keydown',e=>{
  const k=e.key.toLowerCase(),field=e.target.closest?.('input,select')
  if((e.ctrlKey||e.metaKey)&&k==='s'){eat(e);field?.blur();post({type:'save'});return}
  if(play){
   if(field)return e.stopImmediatePropagation()
   if(k==='escape'){eat(e);setPlay(false)}
   else if(!WALK_KEYS.includes(k))e.stopImmediatePropagation()
   return
  }
  e.stopImmediatePropagation()
  if(field){if(k==='enter'||k==='escape')field.blur();return}
  if(e.ctrlKey||e.metaKey){
   if(k==='z'){e.preventDefault();e.shiftKey?redo():undo()}
   if(k==='y'){e.preventDefault();redo()}
   return
  }
  if(k===' '){e.preventDefault();spaceDown=true}
  if(k==='enter'&&draft.length){e.preventDefault();finishDraft()}
  else if(k==='enter'&&tool==='npcPath')setTool('select')
  if(k==='backspace'&&draft.length)draft.pop()
  if(k==='escape'){if(draft.length)draft=[];else if(tool!=='select')setTool('select');else{sel=part=null;refresh()}}
  if(k==='delete')remove()
 },true)
 window.addEventListener('keyup',e=>{if(e.key===' ')spaceDown=false},true)

 // ---- Panel
 // Arrows to the neighbouring scenes of the world grid, sent by MapEditor. The host asks about unsaved work.
 const SIDES={up:['▲','上方'],right:['▶','右方'],down:['▼','下方'],left:['◀','左方']}
 const go=document.createElement('div');go.id='meGo';document.body.append(go);go.dataset.me=''
 function setPages(list=[]){
  go.innerHTML=list.map(p=>{const [mark,side]=SIDES[p.direction],no=String(p.cell).padStart(2,'0')
   return `<button class="me-ui" data-side="${p.direction}" data-page="${esc(p.id||'')}" ${p.id?'':'disabled'} aria-label="${side}：${no} ${esc(p.name||'還沒有場景')}"><b>${mark}</b><span>${no}　${esc(p.name||'還沒有場景')}</span></button>`}).join('')
 }
 go.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;b.blur();if(b.dataset.page)post({type:'goPage',id:b.dataset.page})})
 new ResizeObserver(()=>document.body.style.setProperty('--bar',bar.offsetHeight+'px')).observe(bar)
 function setTool(next){
  tool=next;draft=[];hoverPoint=hoverObject=null;warned=false
  for(const b of bar.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',String(b.dataset.tool===tool))
  say(tool==='npcPath'?NPC_PATH:TOOLS.find(t=>t[0]===tool)[2]);refresh()
 }
 function setPlay(on){
  endDrag(true);draft=[]
  watch=null;cutscene.stop();npcs.reset()
  if(open){open.done=null;endTalk()}
  if(on){dropWalk();story.reset();recheck();fillPlay()}
  play=on;document.body.classList.toggle('play',on)
  const b=bar.querySelector('[data-act=play]');b.setAttribute('aria-pressed',String(on));b.textContent=on?'結束試走':'試走'
  // Leaving edit mode re-bakes the walkable grid (capsule-walk.js), then start at the spawn.
  if(on){walker.rebake();begin();say('試走中：點地面或 WASD 行走，點物件互動，走進劇情區會觸發。Esc 結束')}
  else{setTool(tool);if(showWalk)rebuildWalk()}
 }
 // Plays one NPC's walk from the start, with the camera on it.
 function watchWalk(it){
  setPlay(true);const a=npcs.preview(it);watch={it,a}
  say('試播「'+it.label+'」的走位，不管任務與出發條件。Esc 結束')
 }
 function watchFrame(){
  if(!watch||!play)return
  const a=watch.a,to=V(a.x,a.y+.6,a.z).sub(controls.target).multiplyScalar(.12)
  controls.target.add(to);camera.position.add(to);camera.updateMatrixWorld()
  if(a.stage==='gone'||a.stage==='done'){say('「'+watch.it.label+'」已走完。Esc 回到鋪設');watch=null}
 }
 // Test run: where to start, and how far the quests have come.
 let startAt=''
 function begin(){
  const p=[...layout.entryPoints,...layout.teleportPoints].find(p=>p.id===startAt)
  if(p)arrive(p);else{walker.reset();walker.recenter();arrived()}
 }
 function fillPlay(){
  const at=bar.querySelector('[data-start]'),spots=[...layout.entryPoints,...layout.teleportPoints]
  if(!spots.some(p=>p.id===startAt))startAt=''
  at.innerHTML='<option value="">出生點</option>'+spots.map(p=>`<option value="${esc(p.id)}">${esc(p.label)}</option>`).join('');at.value=startAt
 }
 bar.querySelector('[data-progress]').innerHTML='<option value="-1">不判斷任務條件</option>'+story.quests.map(q=>`<optgroup label="第${q.chapter}章　${esc(q.name)}">`+story.steps.map((s,i)=>s.quest!==q?'':`<option value="${i}">${s.waiting?'（前一個任務剛完成，尚未開始）':esc(q.stages[s.stage].name||q.stages[s.stage].id)}${s.done?'（完成 '+s.done+'／'+q.stages[s.stage].objectives.length+'）':''}</option>`).join('')+'</optgroup>').join('')
 bar.addEventListener('change',e=>{
  const t=e.target;t.blur()
  if(t.dataset.progress!==undefined){story.setStep(+t.value);recheck();npcs.reset()}
  if(t.dataset.supplied!==undefined){story.setSupplied(t.checked);recheck()}
  if(t.dataset.start!==undefined){startAt=t.value;touching.clear();begin()}
 })
 function run(act){
  if(act==='undo')undo();if(act==='redo')redo();if(act==='remove')remove()
  if(act==='walk')toggleWalk()
  if(act==='view')document.getElementById('resetView')?.click()
  if(act==='play')setPlay(!play)
 }
 bar.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;b.blur();b.dataset.tool?setTool(b.dataset.tool):run(b.dataset.act)})
 const num=(key,name,value,unit,min,max,step)=>`<label class="me-field"><span>${name}</span><input type="number" data-num="${key}" value="${value??''}" min="${min}" max="${max}" step="${step}"><em>${unit}</em></label>`
 function storyBlock(kind,it){
  const used=new Set(layout[kind].flatMap(i=>i.storyIds||[])),free=stories[kind].filter(s=>!it.storyIds.includes(s.id)),many=['interactables','storyTriggers'].includes(kind)
  const find=id=>stories[kind].find(s=>s.id===id),word=many?'劇情':'設定'
  return `<h3>${many?'劇情內容':KINDS[kind].name+'內容'}（與 2D 共用）</h3>`
   +it.storyIds.map((id,i)=>{const s=find(id);return `<div class="me-story"><span title="${esc(id)}　${esc(s?.dialogue?.lines?.[0]?.text||'')}">${esc(s?s.label+(s.dialogue?.lines?.[0]?.text?'｜'+s.dialogue.lines[0].text:''):'找不到：'+id)}</span><button data-story-edit="${esc(id)}" ${s&&host?'':'disabled'}>編輯…</button><button data-story-drop="${i}" title="只取消連結，不刪除劇情">取消連結</button><button data-story-delete="${esc(id)}" title="從場景檔刪除這段內容，會先詢問" ${s&&host?'':'disabled'}>刪除…</button></div>`}).join('')
   +(!many&&it.storyIds.length?'':`<div class="me-row"><select data-story-add><option value="">連結現有${word}…</option>${free.map(s=>`<option value="${esc(s.id)}">${used.has(s.id)?'':'（未擺放）'}${esc(s.label)}　${esc(s.id)}</option>`).join('')}</select></div><div class="me-row"><button data-act="newStory" ${host?'':'disabled'}>新增${word}…</button></div>`)
 }
 // An NPC's route and the ring players walk round. What sets the walk off belongs to the record.
 const check=(key,name,on)=>`<label class="me-field"><span>${name}</span><input type="checkbox" data-node-check="${key}" ${on?'checked':''}></label>`
 const nodeNum=(key,name,value,unit,min,max,step,hint)=>`<label class="me-field"><span>${name}</span><input type="number" data-node="${key}" value="${value??''}" placeholder="${hint||''}" min="${min}" max="${max}" step="${step}"><em>${unit}</em></label>`
 // The operating animation, for a thing as for someone he talks to.
 const useRow=(key,rounds,name,it)=>`<label class="me-field"><span>${name}</span><input type="checkbox" data-use-action="${key}" ${it[key]?'checked':''}></label>`+(it[key]?num(rounds,'動作次數',it[rounds]||1,'次',1,10,1):'')
 const useBlock=it=>useRow('useAction','loops','主角做操作動作',it)+(it.useAction?'':'<p class="me-note">未勾選：主角只轉向目標，不做動作</p>')
 const replyBlock=it=>useRow('replyAction','replyLoops','NPC 做操作動作',it)+`<p class="me-note">${it.replyAction?npcs.recordOf(it)?.facePlayer===false?'NPC 不轉向主角，直接做動作':'NPC 轉向主角之後做動作':'未勾選：NPC 不做動作'}</p>`
 function npcBlock(it){
  const r=npcs.recordOf(it),way=r?.walkPath,nodes=it.path?.nodes||[],bound=r?npcs.talks(it).map(id=>stories.interactables.find(s=>s.id===id)?.label):[]
  let html=''
  if(r){
   html+=`<p class="me-note">角色：${esc(r.characterId)}${npcs.hasModel(r.characterId)?'':'（這個場景沒有他的 3D 模型，先用替身顯示）'}<br>出場：${r.presence?'依任務條件':'一直在場'}　對話時${r.facePlayer===false?'不轉向':'轉向主角'}<br>對話：${bound.length?esc(bound.join('、')):'還沒有（在互動的內容視窗指定「對話對象」）'}</p>`
  }
  html+='<h3>互動時的操作動作</h3>'+useBlock(it)+replyBlock(it)
  html+=`<h3>移動路線${nodes.length?'（'+nodes.length+' 個節點）':''}</h3>`
  if(nodes.length)html+=`<p class="me-note">出發：${way?.startByCutscene?'由劇情演出出發':way?.start?'依任務條件':'出場就出發'}（在內容視窗設定）</p><label class="me-field"><span>步伐倍率</span><input type="number" data-pace value="${it.path.pace??1}" min=".25" max="4" step=".25"><em>倍</em></label>`
  html+=`<div class="me-row"><button data-act="npcPath" aria-pressed="${tool==='npcPath'}">${nodes.length?'加入節點':'鋪設節點'}</button>${nodes.length?'<button data-act="npcWatch">試播走位</button><button data-act="npcClear">清除路線</button>':''}</div>`
  if(part?.type==='node'&&nodes[part.i]){
   const n=nodes[part.i]
   html+=`<h3>節點 ${part.i+1}</h3>`+nodeNum('waitSeconds','停留',n.waitSeconds,'秒',0,600,.5,'0')+nodeNum('yaw','停留時面向',n.yaw,'度',-360,360,15,'不變')
    +nodeNum('speedMultiplier','之後加速',n.speedMultiplier,'倍',1,2,.1,'沿用')
    +`<label class="me-field"><span>之後動作</span><select data-node-motion>${[['','沿用前段'],['walk','走路'],['run','奔跑']].map(([v,t])=>`<option value="${v}" ${(n.motion||'')===v?'selected':''}>${t}</option>`).join('')}</select></label>`
    +check('fadeInStart','淡入開始',n.fadeInStart)+check('fadeInEnd','淡入完畢',n.fadeInEnd)+check('fadeOutStart','淡出開始',n.fadeOutStart)+check('fadeOutEnd','淡出完畢・退場',n.fadeOutEnd)
    +'<div class="me-row"><button data-act="nodeRemove">刪除節點</button></div>'
  }else if(nodes.length)html+='<p class="me-note">點節點可設定停留、加速、動作與淡入淡出；右鍵點路線可插入節點</p>'
  const out=nodes.findIndex(n=>n.fadeOutEnd)
  if(out>=0&&out<nodes.length-1)html+=`<p class="me-note">⚠ 節點 ${out+1} 已淡出退場，之後的節點不會走</p>`
  if(nodes.some(n=>n.fadeOutStart)&&out<0||nodes.some(n=>n.fadeInStart)&&!nodes.some(n=>n.fadeInEnd))html+='<p class="me-note">⚠ 有「開始」但沒有「完畢」，不會淡入淡出</p>'
  return html+`<h3>擋路範圍（這個場景的 NPC 共用）</h3><label class="me-field"><span>半徑</span><input type="number" data-npc-radius value="${layout.npcRadius??NPC_RADIUS}" min="0" max="3" step=".05"><em>公尺</em></label><p class="me-note">主角會繞開這個範圍；0＝不擋路</p>`
 }
 // ---- Camera points
 // Every line that can be read in this scene, by the story it belongs to.
 function lineGroups(){
  const groups=[],seen=new Set(),said=(d,out)=>{
   for(const l of [...d?.lines||[],...(d?.choice?.options||[]).flatMap(o=>o.replyLines||[])])if(l.lineId&&l.text?.trim()&&!seen.has(l.lineId.toLowerCase())){seen.add(l.lineId.toLowerCase());out.push(l)}
  }
  for(const kind of ['storyTriggers','interactables','connections'])for(const r of stories[kind]){
   const out=[]
   for(const s of r.cutscene?.steps||[])if(s.type==='dialogue'&&s.dialogueId)said(story.section(s.dialogueId),out)
   for(const id of [r.dialogueId,r.storyDialogueId])if(id)said(story.section(id),out)
   for(const k of ['dialogue','completionDialogue','failureDialogue','survivalFailureDialogue'])said(r[k],out)
   if(out.length)groups.push({label:r.label,lines:out})
  }
  return groups
 }
 const cameraUses=id=>stories.storyTriggers.flatMap(r=>(r.cutscene?.steps||[]).flatMap((s,i)=>s.point3dId&&sameId(s.point3dId,id)?[r.label+' 第 '+(i+1)+' 步']:[]))
 function needText(n){
  const at=(q,s,o)=>{const quest=story.quests.find(x=>x.id===q),stage=quest?.stages.find(x=>x.id===s),goal=stage?.objectives.find(x=>x.id===o);return [quest?.name||q,stage?(stage.name||stage.id):s,o&&(goal?.text||o)].filter(Boolean).join('・')}
  return at(n.questId,n.stageId,n.objectiveId)+(n.stageMode==='CurrentStageOnly'?'（只在這個階段）':'（到達後啟用）')
   +(n.disableStageId?'；到「'+at(n.disableQuestId,n.disableStageId,n.disableObjectiveId)+'」關閉':'')
 }
 function cameraBlock(it){
  const groups=lineGroups(),all=groups.flatMap(g=>g.lines),uses=cameraUses(it.id),short=t=>{t=t.replace(/\s+/g,' ').trim();return t.length>26?t.slice(0,26)+'…':t}
  const say1=l=>(l.speaker?l.speaker+'：':'')+short(l.text)
  return `<label class="me-field"><span>編號</span><input data-camera-id value="${esc(it.id)}" spellcheck="false"></label>`
   +num('y','對準高度',it.y,'公尺',-60,60,.1)+num('zoom','縮放',it.zoom??1,'倍',.5,3,.05)+num('seconds','移動時間',it.seconds??1,'秒',0,20,.1)
   +'<div class="me-row"><button data-act="cameraLook">預覽鏡頭</button></div>'
   +`<h3>啟用條件</h3><p class="me-note">${it.need?esc(needText(it.need)):'不限，隨時可用'}</p><div class="me-row"><button data-act="cameraNeed" ${host?'':'disabled'}>設定條件…</button>${it.need?'<button data-act="cameraNeedClear">清除條件</button>':''}</div>`
   +'<h3>讀到台詞時對準</h3>'
   +(it.lines||[]).map((id,i)=>{const l=all.find(l=>sameId(l.lineId,id));return `<div class="me-story"><span title="${esc(id)}">${esc(l?say1(l):id+'（這個場景沒有這句）')}</span><button data-line-drop="${i}">移除</button></div>`}).join('')
   +`<div class="me-row"><select data-line-add><option value="">選擇台詞…</option>${groups.map(g=>`<optgroup label="${esc(g.label)}">${g.lines.filter(l=>!it.lines?.some(id=>sameId(id,l.lineId))).map(l=>`<option value="${esc(l.lineId)}">${esc(say1(l))}</option>`).join('')}</optgroup>`).join('')}</select></div>`
   +'<label class="me-field"><span>或輸入 Line ID</span><input data-line-text placeholder="貼上後按 Enter" spellcheck="false"></label>'
   +(it.lines?.length?`<label class="me-field"><span>對準到</span><select data-camera-hold><option value="line">這句結束</option><option value="talk" ${it.hold==='talk'?'selected':''}>整段對話結束</option></select></label>`:'')
   +`<h3>演出時間軸</h3><p class="me-note">${uses.length?'使用中：'+esc(uses.join('、')):'還沒使用。在劇情觸發區的「演出時間軸」新增「鏡頭移動／取景」，對準選「標記點」，就能選這個鏡頭點'}</p>`
 }
 function refresh(){
  const it=item(),rows=[]
  if(warned&&!warnOff())say(TOOLS.find(t=>t[0]==='select')[2])
  for(const kind of ['spawn',...Object.keys(PREFIX)])for(const i of list(kind)){
   const on=sel&&sel.kind===kind&&(kind==='spawn'||sel.id===i.id)
   const flag=(kind==='interactables'&&marked(i)?'　◉ 小地圖':'')+(i.useAction||i.replyAction?'　▶ 操作動作'+(kind==='npcs'?'（'+[i.useAction&&'主角',i.replyAction&&'NPC'].filter(Boolean).join('、')+'）':''):'')+(i.storyIds&&!i.storyIds.length?'　⚠ 未連結':'')+(isOff(kind,i)?'　⚠ 不可走':'')
   rows.push(`<div style="--c:${KINDS[kind].rgb}" class="${on?'on':''}" data-kind="${kind}" data-id="${esc(i.id||'')}">[${KINDS[kind].name}${i.objectId?'・物件':''}] ${esc(kind==='spawn'?'玩家出生點':i.label)}${flag}</div>`)
  }
  let html=`<h3>3D 圖層</h3><div id="meList">${rows.join('')||'<div class="none">尚未鋪設，從上方選工具開始</div>'}</div><div class="me-kinds">`
   +Object.entries(KINDS).map(([k,v])=>`<label style="--c:${v.rgb}"><input type="checkbox" data-kind-show="${k}" ${hidden.has(k)?'':'checked'}>${v.name}</label>`).join('')+'</div>'
  // Stories told by a placed NPC need no place of their own.
  const waiting=kind=>{const used=new Set(layout[kind].flatMap(i=>i.storyIds||[]));return stories[kind].filter(s=>!used.has(s.id)&&!(s.npcId&&npcs.placed(s.npcId))).length}
  const left=LISTS.filter(k=>stories[k]).map(k=>[k,waiting(k)]).filter(([,n])=>n)
  const idle=Object.keys(only3D).flatMap(k=>{const used=new Set(layout[k].flatMap(i=>i.storyIds||[]));return stories[k].filter(s=>only3D[k].includes(s.id)&&!used.has(s.id)&&!(s.npcId&&npcs.placed(s.npcId))).map(s=>({k,s}))})
  html+=`<p class="me-note">${left.length?'2D 已有、3D 尚未擺放：'+left.map(([k,n])=>KINDS[k].name+' '+n).join('，'):'2D 的項目都已擺放'}</p>`
  if(idle.length)html+='<h3>只存在 3D、沒有使用的內容</h3>'+idle.map(({k,s})=>`<div class="me-story"><span title="${esc(s.id)}">[${KINDS[k].name}] ${esc(s.label)}</span><button data-story-kind="${k}" data-story-edit="${esc(s.id)}" ${host?'':'disabled'}>編輯…</button><button data-story-kind="${k}" data-story-delete="${esc(s.id)}" ${host?'':'disabled'}>刪除…</button></div>`).join('')
  if(it&&sel.kind==='spawn')html+='<h3>出生點</h3>'+num('yaw','面向',it.yaw,'度',-360,360,15)+`<p class="me-note">X ${it.x.toFixed(2)}　Y ${it.y.toFixed(2)}　Z ${it.z.toFixed(2)}</p>`
  else if(it){
   html+=`<h3>${KINDS[sel.kind].name}設定</h3><label class="me-field"><span>名稱</span><input data-text="label" value="${esc(it.label)}"></label><p class="me-note">${esc(it.id)}${it.objectId?'　綁定物件：'+esc(objectOf(it)?.userData.label||it.objectId+'（找不到）'):''}</p>`
   if(isSpot(sel.kind)){
    if(!['itemPoints','cameraPoints'].includes(sel.kind))html+=num('yaw','面向',it.yaw,'度',-360,360,15)
    if(sel.kind==='npcs')html+=num('scale','大小',Math.round((it.scale||1)*100),'%',10,500,5)
    html+=`<p class="me-note">X ${it.x.toFixed(2)}　Y ${it.y.toFixed(2)}　Z ${it.z.toFixed(2)}</p>`
    if(isOff(sel.kind,it))html+=`<p class="me-note" data-off style="color:#ffd166">⚠ ${offText(sel.kind,it)}</p>`
    if(sel.kind==='npcs')html+=npcBlock(it)
    if(sel.kind==='cameraPoints')html+=cameraBlock(it)
   }else html+=it.line?num('width','寬度',it.width,'公尺',.2,8,.1):num('height','高度',it.height,'公尺',.1,20,.1)
   if(sel.kind==='interactables'){
    html+=num('arriveRadius','抵達半徑',it.arriveRadius,'公尺',.1,2,.05)+num('useRadius','可互動半徑',it.useRadius,'公尺',.3,10,.1)+useBlock(it)
    if(part?.type==='point')html+=num('pointYaw','互動點 '+(part.i+1)+' 面向',it.points[part.i].yaw,'度',-360,360,15)+'<p class="me-note">留空時面向注視點</p>'
    html+=`<div class="me-row"><button data-act="addPoint">新增互動點</button>${it.objectId?'<button data-act="reshape">依外形重算</button>':''}</div>`
    html+='<p class="me-note">黃點：站位　藍點：注視點　白點：提示點<br>注視點與提示點按住 Shift 拖曳可調高度</p>'
   }
   if(sel.kind==='interactables')html+=`<h3>小地圖</h3><label class="me-field"><span>在小地圖標記</span><input type="checkbox" data-minimap ${marked(it)?'checked':''}></label>`
    +(marked(it)?`<p class="me-note">${it.objectId?'標記就在這個物件上，物件移動時會跟著走':'拖曳圖釘的圓頭，可把標記移到想要的位置'}${it.minimap===undefined?'<br>目前沿用 2D 的勾選，在這裡更改只影響 3D':''}</p>`:'')
   if(it.storyIds)html+=storyBlock(sel.kind,it)
  }
  const keep=side.scrollTop,scroll=side.querySelector('#meList')?.scrollTop||0
  side.innerHTML=html;side.scrollTop=keep;side.querySelector('#meList').scrollTop=scroll
  bar.querySelector('[data-act=undo]').disabled=!undoStack.length
  bar.querySelector('[data-act=redo]').disabled=!redoStack.length
  bar.querySelector('[data-act=remove]').disabled=!it||sel.kind==='spawn'
 }
 // Bring a list selection into view.
 function reveal(){
  const it=item();if(!it)return
  const c=isSpot(sel.kind)?it:centreOf(corners(it).map(p=>toWorld(it,p))),s=project(c)
  if(s.x>30&&s.x<innerWidth-370&&s.y>60&&s.y<innerHeight-50)return
  const shift=V(c.x,c.y,c.z).sub(controls.target);controls.target.add(shift);camera.position.add(shift);controls.update()
 }
 side.addEventListener('click',e=>{
  const row=e.target.closest('[data-kind]'),b=e.target.closest('button'),it=item()
  if(row&&tool==='npcPath')setTool('select')
  if(row){sel={kind:row.dataset.kind,id:row.dataset.id};part=null;hidden.delete(sel.kind);refresh();reveal();return}
  if(!b)return
  b.blur()
  const story=b.dataset.storyEdit||b.dataset.storyDelete
  if(story){post({type:b.dataset.storyEdit?'editStory':'deleteStory',kind:b.dataset.storyKind||sel.kind,id:story});return}
  if(!it)return
  if(b.dataset.storyDrop)edit(()=>it.storyIds.splice(+b.dataset.storyDrop,1))
  else if(b.dataset.act==='cameraLook')cutscene.look(it)
  else if(b.dataset.act==='cameraNeed')post({type:'askNeed',id:it.id,label:it.label,need:it.need||null})
  else if(b.dataset.act==='cameraNeedClear')edit(()=>{delete it.need})
  else if(b.dataset.lineDrop)edit(()=>it.lines.splice(+b.dataset.lineDrop,1))
  else if(b.dataset.act==='npcPath')setTool(tool==='npcPath'?'select':'npcPath')
  else if(b.dataset.act==='npcClear'){edit(()=>{delete it.path;part=null});say('已清除路線；Ctrl+Z 可復原')}
  else if(b.dataset.act==='npcWatch')watchWalk(it)
  else if(b.dataset.act==='nodeRemove')remove()
  else if(b.dataset.act==='newStory')post({type:'newStory',kind:sel.kind,label:it.label,placementId:it.id})
  else if(b.dataset.act==='addPoint')edit(()=>{
   const c=centreOf(it.polygon.map(p=>toWorld(it,p))),n=walker.nearest(c.x+.8*Math.cos(it.points.length*2),c.z+.8*Math.sin(it.points.length*2),c.y,3)
   it.points.push(toLocal(it,n<0?c:walker.centre(n)));part={type:'point',i:it.points.length-1}
  })
  else if(b.dataset.act==='reshape')edit(()=>{const {reached,...data}=objectSetup(objectOf(it))||{};Object.assign(it,data);part=null})
 })
 side.addEventListener('change',e=>{
  const t=e.target,it=item()
  if(t.dataset.kindShow){t.checked?hidden.delete(t.dataset.kindShow):hidden.add(t.dataset.kindShow);t.blur();return}
  if(!it)return
  if(t.dataset.cameraId!==undefined){
   const id=t.value.trim(),uses=cameraUses(it.id)
   if(id===it.id)return
   if(!/^[\w-]{1,60}$/.test(id))say('編號只能用英文、數字、- 和 _')
   else if(layout.cameraPoints.some(p=>p!==it&&sameId(p.id,id)))say('編號 '+id+' 已經有人用了')
   else if(uses.length)say('演出時間軸正在使用這個編號（'+uses.join('、')+'），請先改選別的鏡頭點')
   else edit(()=>{it.id=sel.id=id})
   refresh();return
  }
  if(t.dataset.cameraHold!==undefined){edit(()=>{it.hold=t.value});refresh();return}
  if(t.dataset.lineAdd!==undefined||t.dataset.lineText!==undefined){
   const id=t.value.trim()
   if(id&&!it.lines?.some(l=>sameId(l,id)))edit(()=>{(it.lines??=[]).push(id)})
   refresh();return
  }
  if(t.dataset.useAction!==undefined){const key=t.dataset.useAction,rounds=key==='replyAction'?'replyLoops':'loops';edit(()=>{if(t.checked){it[key]=true;it[rounds]=Math.max(1,it[rounds]||1)}else{delete it[key];delete it[rounds]}});refresh();return}
  if(t.dataset.minimap!==undefined){part=null;edit(()=>mark(it,t.checked));refresh();return}
  const limit=v=>Math.max(+t.min,Math.min(+t.max,v))
  if(t.dataset.npcRadius!==undefined){edit(()=>{if(t.value==='')delete layout.npcRadius;else layout.npcRadius=limit(+t.value)});refresh();return}
  if(t.dataset.pace!==undefined){edit(()=>{it.path.pace=t.value===''?1:limit(+t.value)});refresh();return}
  const node=part?.type==='node'&&it.path?.nodes[part.i]
  if(t.dataset.node&&node){edit(()=>{const v=t.value===''?NaN:limit(+t.value);if(!Number.isFinite(v)||t.dataset.node==='waitSeconds'&&!v)delete node[t.dataset.node];else node[t.dataset.node]=v});refresh();return}
  if(t.dataset.nodeMotion!==undefined&&node){edit(()=>{if(t.value)node.motion=t.value;else delete node.motion});refresh();return}
  if(t.dataset.nodeCheck&&node){
   // One node of each kind on a route.
   edit(()=>{const k=t.dataset.nodeCheck;for(const n of it.path.nodes)delete n[k];if(t.checked)node[k]=true});refresh();return
  }
  if(t.dataset.text!==undefined){const v=t.value.trim();if(v)edit(()=>{it[t.dataset.text]=v});refresh()}
  if(t.dataset.num){
   const key=t.dataset.num,v=t.value===''?NaN:Math.max(+t.min,Math.min(+t.max,+t.value))
   edit(()=>{
    if(key==='pointYaw'){if(Number.isFinite(v))it.points[part.i].yaw=v;else delete it.points[part.i].yaw}
    else if(Number.isFinite(v))it[key]=key==='loops'||key==='replyLoops'?Math.round(v):key==='scale'?v/100:v
   });refresh()
  }
  if(t.dataset.storyAdd!==undefined&&t.value)edit(()=>{
   it.storyIds.push(t.value)
   if(sel.kind==='npcs'&&/^NPC \d+$/.test(it.label))it.label=stories.npcs.find(s=>s.id===t.value)?.label||it.label
  })
 })

 // ---- Zones painted on the terrain: they follow slopes and steps, stop at cliff edges and are
 // hidden behind objects. Object footprints get an outline only.
 const paints=new Map()
 let reach=null,reachGrid=null
 function paintZone(kind,it){
  const world=it.polygon.map(p=>toWorld(it,p)),on=sel?.kind===kind&&sel.id===it.id,key=JSON.stringify([world.map(round),it.height,on]),id=kind+'/'+it.id,old=paints.get(id)
  if(old&&old.key===key&&old.grid===walker.grid){old.mesh.visible=true;return}
  if(old)dropPaint(id)
  const q=walker.grid,L=walker.LAYERS,[y0,y1]=range(it),pos=[],col=[],rgb=KINDS[kind].rgb.split(',').map(v=>(v/255)**2.2)
  if(reachGrid!==q){reach=reachable(q,L);reachGrid=q}
  const quad=(a,b,c,d,alpha)=>{for(const p of [a,b,c,a,c,d]){pos.push(p[0],p[1],p[2]);col.push(...rgb,alpha)}}
  if(!it.objectId){
   const xs=world.map(p=>p.x),zs=world.map(p=>p.z),h=q.cell/2
   const i0=Math.max(0,Math.floor((Math.min(...xs)-q.x1)/q.cell)),i1=Math.min(q.w-1,Math.ceil((Math.max(...xs)-q.x1)/q.cell))
   const j0=Math.max(0,Math.floor((q.z2-Math.max(...zs))/q.cell)),j1=Math.min(q.h-1,Math.ceil((q.z2-Math.min(...zs))/q.cell))
   for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
    const x=q.x1+(i+.5)*q.cell,z=q.z2-(j+.5)*q.cell
    if(!walker.inside(world,x,z))continue
    for(let k=0;k<L;k++){
     const n=(j*q.w+i)*L+k,v=q.H[n]
     if(Number.isNaN(v))break
     if(v<y0||v>y1||(kind==='noWalk'?Math.abs(v-yAt(world,x,z))>.4:!reach[n]))continue
     quad([x-h,v+.03,z-h],[x-h,v+.03,z+h],[x+h,v+.03,z+h],[x+h,v+.03,z-h],on?.36:.2);break
    }
   }
  }
  const wide=on?.05:.032
  world.forEach((a,i)=>{
   const b=world[(i+1)%world.length],l=Math.hypot(b.x-a.x,b.z-a.z)||1,n=Math.max(1,Math.ceil(l/.12)),nx=-(b.z-a.z)/l*wide,nz=(b.x-a.x)/l*wide
   let last=null
   for(let t=0;t<=n;t++){
    const x=a.x+(b.x-a.x)*t/n,z=a.z+(b.z-a.z)*t/n,want=a.y+(b.y-a.y)*t/n,y=it.objectId?want:walker.groundAt(x,z,want)
    const now=Math.abs(y-want)<.5?[x,y+.04,z]:null
    if(last&&now)quad([last[0]+nx,last[1],last[2]+nz],[last[0]-nx,last[1],last[2]-nz],[now[0]-nx,now[1],now[2]-nz],[now[0]+nx,now[1],now[2]+nz],.95)
    last=now
   }
  })
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(col,4))
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false}))
  mesh.userData.capsule=true;mesh.name='Zone '+id;mesh.frustumCulled=false;mesh.renderOrder=7;scene.add(mesh)
  paints.set(id,{mesh,key,grid:q})
 }
 function dropPaint(id){const p=paints.get(id);scene.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose();paints.delete(id)}
 function paintAll(){
  const live=new Set()
  if(!play)for(const kind of ['walkable','noWalk','connections','storyTriggers','interactables'])if(!hidden.has(kind))for(const it of layout[kind]){
   if(it.objectId&&!objectOf(it))continue
   live.add(kind+'/'+it.id);paintZone(kind,it)
  }
  for(const id of [...paints.keys()])if(!live.has(id))dropPaint(id)
 }

 // ---- Drawing
 const rgba=(kind,a)=>`rgba(${KINDS[kind].rgb},${a})`
 const trace=ps=>{g.beginPath();ps.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y))}
 function prism(low,top,kind,strong){
  trace(low);g.closePath();g.lineWidth=strong?1.6:1.4;g.strokeStyle=rgba(kind,strong?.9:.75);g.stroke()
  if(!top)return
  g.lineWidth=1;g.strokeStyle=rgba(kind,strong?.65:.28);trace(top);g.closePath();g.stroke()
  low.forEach((p,i)=>{g.beginPath();g.moveTo(p.x,p.y);g.lineTo(top[i].x,top[i].y);g.stroke()})
 }
 const dot=(p,r,color,ring)=>{g.beginPath();g.arc(p.x,p.y,r,0,7);g.fillStyle=color;g.fill();g.lineWidth=ring?3:1.5;g.strokeStyle=ring?'#fff':'#0a1420';g.stroke()}
 // Map pin: the tip is the marked place, the head is the handle.
 function pin(p,on,ring){
  const y=p.y-PIN,r=on?9:6.5
  g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.x-r*.8,y+r*.6);g.arc(p.x,y,r,Math.PI*.8,Math.PI*.2);g.closePath()
  g.fillStyle='#ff7ab8';g.fill();g.lineWidth=ring?3:1.5;g.strokeStyle=ring?'#fff':'#0a1420';g.stroke()
  g.beginPath();g.arc(p.x,y,r*.38,0,7);g.fillStyle='#fff';g.fill()
 }
 function circle(c,r,color,dash){
  g.beginPath()
  for(let a=0;a<=48;a++){const p=project({x:c.x+r*Math.cos(a*Math.PI/24),y:c.y+.02,z:c.z+r*Math.sin(a*Math.PI/24)});a?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y)}
  g.setLineDash(dash?[6,5]:[]);g.lineWidth=1.6;g.strokeStyle=color;g.stroke();g.setLineDash([])
 }
 // Labels are placed after everything else, moved down until they no longer cover each other.
 let tags=[]
 const tag=(p,text,kind,on)=>tags.push({x:p.x,y:p.y,text,kind,on})
 function drawTags(){
  const placed=[];g.font='12px "Microsoft JhengHei",sans-serif';g.textAlign='center';g.textBaseline='middle'
  for(const t of tags.sort((a,b)=>a.y-b.y)){
   const w=g.measureText(t.text).width+12
   for(let hit=true,i=0;hit&&i<12;i++){hit=false;for(const o of placed)if(Math.abs(o.x-t.x)<(o.w+w)/2+2&&Math.abs(o.y-t.y)<20){t.y=o.y+20.5;hit=true}}
   placed.push({x:t.x,y:t.y,w})
   g.fillStyle=t.on?'rgba(31,85,96,.95)':'rgba(12,16,22,.8)';g.fillRect(t.x-w/2,t.y-9,w,18);g.fillStyle=rgba(t.kind,1);g.fillText(t.text,t.x,t.y+.5)
  }
  tags=[]
 }
 // A camera point: the aim itself, and a line down to the ground so its height can be read.
 function aimMark(it,on){
  const c=project(it),low=project({x:it.x,y:walker.groundAt(it.x,it.z,it.y),z:it.z}),color=rgba('cameraPoints',1),r=on?11:8
  trace([c,low]);g.setLineDash([4,4]);g.lineWidth=1.5;g.strokeStyle=color;g.stroke();g.setLineDash([])
  g.beginPath();g.ellipse(low.x,low.y,6,3.5,0,0,7);g.stroke()
  g.beginPath();g.arc(c.x,c.y,r,0,7);g.fillStyle='rgba(12,18,10,.72)';g.fill();g.lineWidth=on?2.5:1.8;g.stroke()
  for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]]){g.beginPath();g.moveTo(c.x+x*(r-4),c.y+y*(r-4));g.lineTo(c.x+x*(r+4),c.y+y*(r+4));g.stroke()}
  dot(c,on?3:2.4,color)
 }
 function drawEditor(){
  for(const kind of ['walkable','noWalk','connections','storyTriggers','interactables']){
   if(hidden.has(kind))continue
   for(const it of layout[kind]){
    if(it.objectId&&!objectOf(it))continue
    const on=sel?.kind===kind&&sel.id===it.id,world=it.polygon.map(p=>toWorld(it,p)),low=world.map(project)
    if(on)prism(low,world.map(p=>project({...p,y:p.y+it.height*scaleOf(it)})),kind,on)
    const mid=project(centreOf(world))
    if(it.points)it.points.forEach((p,i)=>{
     const w=toWorld(it,p)
     if(on&&it.arriveRadius){circle(w,it.arriveRadius,'#ffe14d');circle(w,it.useRadius,'rgba(255,225,77,.55)',true)}
     dot(project(w),on?6:3.5,'#ffe14d',on&&part?.type==='point'&&part.i===i)
    })
    if(on){
     if(it.lookAt)dot(project(toWorld(it,it.lookAt)),5.5,'#5cb8ff',part?.type==='lookAt')
     if(it.hint)dot(project(toWorld(it,it.hint)),5.5,'#ffffff',part?.type==='hint')
     low.forEach((p,i)=>dot(p,4.5,rgba(kind,1),part?.type==='vertex'&&part.i===i))
    }
    if(kind==='interactables'){const w=markerOf(it);if(w)pin(project(w),on,on&&part?.type==='minimap')}
    if(on||it.storyIds)tag({x:mid.x,y:mid.y+(it.points?22:0)},it.label,kind,on)
   }
  }
  if(!hidden.has('movementGuides'))for(const it of layout.movementGuides){
   if(it.objectId&&!objectOf(it))continue
   const on=sel?.kind==='movementGuides'&&sel.id===it.id,w=it.line.map(p=>toWorld(it,p)),ps=w.map(project)
   for(let i=1;i<w.length;i++){
    const a=w[i-1],b=w[i],l=Math.hypot(b.x-a.x,b.z-a.z)||1,nx=-(b.z-a.z)/l*it.width/2,nz=(b.x-a.x)/l*it.width/2
    trace([[a,1],[b,1],[b,-1],[a,-1]].map(([p,k])=>project({x:p.x+nx*k,y:p.y,z:p.z+nz*k})));g.closePath();g.fillStyle=rgba('movementGuides',on?.3:.16);g.fill()
   }
   trace(ps);g.lineWidth=on?3:2;g.strokeStyle=rgba('movementGuides',1);g.stroke()
   for(const [tip,from] of [[ps[0],ps[1]],[ps[ps.length-1],ps[ps.length-2]]]){
    const a=Math.atan2(tip.y-from.y,tip.x-from.x),wing=k=>({x:tip.x-Math.cos(a+k)*10,y:tip.y-Math.sin(a+k)*10})
    trace([wing(.5),tip,wing(-.5)]);g.stroke()
   }
   if(on)ps.forEach((p,i)=>dot(p,4.5,rgba('movementGuides',1),part?.type==='vertex'&&part.i===i))
   const m=project(centreOf(w));tag({x:m.x,y:m.y+18},it.label,'movementGuides')
  }
  const heading=(s,kind,on)=>{
   const c=project(s),a=rad(s.yaw||0);circle(s,.25,rgba(kind,1))
   if(kind!=='itemPoints'){const tip=project({x:s.x+.8*Math.sin(a),y:s.y,z:s.z+.8*Math.cos(a)});g.beginPath();g.moveTo(c.x,c.y);g.lineTo(tip.x,tip.y);g.lineWidth=3;g.strokeStyle=rgba(kind,1);g.stroke();dot(tip,4,rgba(kind,1))}
   dot(c,on?7:5,rgba(kind,1),on)
  }
  if(!hidden.has('npcs'))for(const it of layout.npcs){
   const on=sel?.kind==='npcs'&&sel.id===it.id,nodes=it.path?.nodes||[],r=layout.npcRadius??NPC_RADIUS
   if(r>0)circle(it,r,rgba('npcs',.55),true)
   if(!nodes.length)continue
   const all=[it,...nodes],ps=all.map(project),end=nodes.findIndex(n=>n.fadeOutEnd)
   for(let i=1;i<all.length;i++){
    // Dashed: something is in the way, he will go round it.
    const key=[all[i-1].x,all[i-1].z,all[i].x,all[i].z].join();if(sightGrid!==walker.grid){sight.clear();sightGrid=walker.grid}
    if(!sight.has(key))sight.set(key,walker.visible(all[i-1],all[i],true))
    trace([ps[i-1],ps[i]]);g.setLineDash(sight.get(key)?[]:[7,5]);g.lineWidth=on?3:2;g.strokeStyle=rgba('npcs',end>=0&&i>end+1?.3:on?1:.6);g.stroke();g.setLineDash([])
   }
   if(!on){dot(ps[ps.length-1],3.5,rgba('npcs',1));continue}
   nodes.forEach((n,i)=>{
    dot(ps[i+1],6,rgba('npcs',1),part?.type==='node'&&part.i===i)
    const more=[n.waitSeconds?'停 '+n.waitSeconds+' 秒':'',n.speedMultiplier?'×'+n.speedMultiplier:'',n.motion==='run'?'奔跑':n.motion==='walk'?'走路':'',n.fadeInStart?'淡入開始':'',n.fadeInEnd?'淡入完畢':'',n.fadeOutStart?'淡出開始':'',n.fadeOutEnd?'退場':''].filter(Boolean).join('・')
    tag({x:ps[i+1].x,y:ps[i+1].y+18},(i+1)+(more?'　'+more:''),'npcs',part?.type==='node'&&part.i===i)
   })
  }
  for(const kind of SPOTS)if(!hidden.has(kind))for(const it of layout[kind]){const on=sel?.kind===kind&&sel.id===it.id;if(kind==='cameraPoints')aimMark(it,on);else heading(it,kind,on);const c=project(it);tag({x:c.x,y:c.y-20},(isOff(kind,it)?'⚠ ':'')+it.label,kind)}
  const s=layout.playerSpawn
  if(s&&!hidden.has('spawn')){
   heading(s,'spawn',sel?.kind==='spawn')
  }
  if(draft.length){
   const ps=draft.map(project);if(hoverPoint)ps.push(project(hoverPoint))
   trace(ps);if(ps.length>2){g.fillStyle=rgba(tool,.2);g.fill()}g.lineWidth=2;g.strokeStyle=rgba(tool,1);g.stroke();for(const p of ps)dot(p,4.5,rgba(tool,1))
  }else if(hoverPoint){
   if(tool==='npcPath'&&item()){const last=item().path?.nodes.at(-1)||item();trace([project(last),project(hoverPoint)]);g.lineWidth=2;g.strokeStyle=rgba('npcs',.7);g.stroke()}
   dot(project(hoverPoint),4,rgba(tool==='npcPath'?'npcs':tool,1))
  }
  if(hoverObject){
   const b=shapeCache(hoverObject),it={objectId:hoverObject.userData.id}
   if(b){const low=b.outline.map(p=>project(toWorld(it,p)));prism(low,b.outline.map(p=>project(toWorld(it,{...p,y:Math.min(b.top,b.base+2.4)}))),'interactables',true);tag(project(toWorld(it,{x:(b.x0+b.x1)/2,y:Math.min(b.top,b.base+2.4)+.3,z:(b.z0+b.z1)/2})),hoverObject.userData.label,'interactables')}
  }
  drawTags()
 }
 const sight=new Map();let sightGrid=null
 const shapes=new Map(),shapeCache=o=>{if(!shapes.has(o))shapes.set(o,shapeOf(o));return shapes.get(o)}

 // Gamepad: left stick or D-pad steps through the panel buttons, A presses, B leaves.
 let padIndex=-1,padLatch=true,padButton=true
 const padTargets=()=>[...bar.querySelectorAll('button'),...go.querySelectorAll('button'),...side.querySelectorAll('button,[data-minimap]')].filter(b=>!b.disabled&&b.offsetWidth)
 function padSelect(i){for(const b of document.querySelectorAll('.me-ui .pad'))b.classList.remove('pad');padIndex=i;const b=padTargets()[i];if(b){b.classList.add('pad');b.scrollIntoView({block:'nearest'})}}
 window.addEventListener('pointermove',e=>{if(padIndex>=0&&e.pointerType==='mouse'&&Math.abs(e.movementX)+Math.abs(e.movementY)>2){padSelect(-1);document.body.dataset.owner='mouse'}},true)
 function padFrame(){
  const pad=!play&&document.hasFocus()&&navigator.getGamepads&&Array.from(navigator.getGamepads()).find(Boolean)
  if(!pad){padLatch=padButton=true;return}
  const down=i=>!!pad.buttons[i]?.pressed,x=pad.axes[0]+down(15)-down(14),y=pad.axes[1]+down(13)-down(12),d=Math.abs(x)>Math.abs(y)?x:y
  if(Math.abs(d)<.35)padLatch=false
  if(Math.abs(d)>.58&&!padLatch){const n=padTargets().length;padLatch=true;document.body.dataset.owner='pad';padSelect(((padIndex<0&&d<0?0:padIndex)+Math.sign(d)+n)%n)}
  const a=down(0),b=down(1)
  if((a||b)&&!padButton){if(b)padSelect(-1);else if(padIndex>=0){const keep=padIndex;padTargets()[keep]?.click();if(!play)padSelect(Math.min(keep,padTargets().length-1))}}
  padButton=a||b
 }

 let listedGrid=null
 function editorFrame(){
  const r=renderer.getPixelRatio(),w=Math.round(innerWidth*r),h=Math.round(innerHeight*r)
  if(over.width!==w||over.height!==h){over.width=w;over.height=h}
  g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,innerWidth,innerHeight);padFrame()
  paintAll()
  if(play){watchFrame();return}
  controls.enabled=true
  controls.mouseButtons={LEFT:spaceDown?T.MOUSE.PAN:null,MIDDLE:T.MOUSE.PAN,RIGHT:T.MOUSE.ROTATE}
  canvas.style.cursor=drag?'grabbing':spaceDown?'grab':tool==='select'?'default':'crosshair'
  // The walkable ground was worked out anew: so are the warnings.
  if(walker.grid!==listedGrid&&!side.contains(document.activeElement)){listedGrid=walker.grid;refresh()}
  drawEditor()
 }

 // ---- MapEditor bridge
 function receive(m){
  if(m.type==='load'){
   setPages(m.pages);only3D=m.only3D||{}
   cutscene.stop();story.setRecords(m.stories);layout=fill(m.layout);undoStack=[];redoStack=[];sel=part=null;draft=[]
   register();refresh();if(walker?.grid)walker.rebake()
  }
  if(m.type==='stories'){
   story.setRecords(m.stories);only3D=m.only3D||{}
   const it=m.created&&layout[m.kind]?.find(i=>i.id===m.placementId)
   if(it)edit(()=>it.storyIds.push(m.created));else refresh()
  }
  if(m.type==='relink'){story.setRecords(m.stories);only3D=m.only3D||{};relink(m.kind,m.from,m.to)}
  if(m.type==='need'){const it=layout.cameraPoints.find(p=>p.id===m.id);if(it)edit(()=>{it.need=m.need})}
  if(m.type==='command')run(m.name)
  if(m.type==='notice')say(m.text)
 }
 host?.addEventListener('message',e=>receive(e.data))
 Object.assign(api,{setPages,objectSetup,shapeOf,toWorld,toLocal,setTool,setPlay,toggleWalk,undo,redo,receive,select:(kind,id)=>{sel={kind,id};part=null;refresh()}})
 Object.defineProperties(api,{selection:{get:()=>sel},tool:{get:()=>tool}})
 setTool('select')
 const ready=setInterval(()=>{if(walker?.grid){clearInterval(ready);post({type:'ready'})}},100)
 return api
}
