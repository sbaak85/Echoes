// Which story a 3D placement plays, decided by the 2D game's own rules (app/interaction-flow.ts,
// imported as game-rules) from the shared records. The preview has no save game, so a chosen
// point in the quest line stands in for it; with none chosen, conditions are not checked.
import * as gameRules from 'game-rules'

function createSceneStory(data){
 const R=gameRules,records={},used=new Map(),taken=new Set()
 let step=null,supplied=true
 // Chapter order, not file order: chapter 2 was appended after chapter 4.
 const quests=(data.quests||[]).map((q,i)=>({...q,i})).sort((a,b)=>a.chapter-b.chapter||a.i-b.i)
 // One step per stage, then one per completed objective inside it. A quest that a story starts
 // also has a step before it: the previous one is done, this one still waits for that story.
 const started=new Set((data.records?.storyTriggers||[]).flatMap(r=>r.startQuestIds||[]))
 const steps=quests.flatMap(q=>[...started.has(q.id)?[{quest:q,stage:0,done:0,waiting:true}]:[],...q.stages.flatMap((s,si)=>Array.from({length:Math.max(1,s.objectives.length)},(_,done)=>({quest:q,stage:si,done})))])
 const setRecords=next=>{
  for(const k of ['interactables','storyTriggers','connections','entryPoints','teleportPoints','itemPoints','movementGuides','npcs'])records[k]=next?.[k]||[]
  for(const r of [...records.interactables,...records.connections])for(const [k,part] of [['dialogue','line'],['failureDialogue','failure-line'],['survivalFailureDialogue','survival-failure-line'],['completionDialogue','completion-line']])nameLines(r[k]?.lines,r.id+'-'+part)
 }
 // Older lines have no ID yet. They get the one MapEditor's dialogue window would give them
 // (DialogueEditorForm.EnsureLineIds), in this page's copy only, so camera points can name them.
 function nameLines(list,prefix){
  const taken=new Set((list||[]).map(l=>l.lineId?.trim().toLowerCase()).filter(Boolean)),kept=new Set();let n=1
  for(const l of list||[]){
   const id=l.lineId?.trim()
   if(id&&!kept.has(id.toLowerCase())){kept.add(id.toLowerCase());continue}
   let made;do made=prefix+'-'+String(n++).padStart(3,'0');while(taken.has(made.toLowerCase()))
   l.lineId=made;taken.add(made.toLowerCase());kept.add(made.toLowerCase())
  }
 }
 setRecords(data.records)
 const stageIndex=(q,id)=>q?q.stages.findIndex(s=>s.id===id):-1
 const place=id=>{const q=quests.find(q=>q.id===id);const order=q?quests.indexOf(q)-quests.indexOf(step.quest):1;return {q,order:order||(step.waiting?1:0)}}
 // Same meaning as QuestRuntimeManager: earlier quests are completed at their last stage.
 const atStage=(q,s)=>!step.waiting&&q===step.quest.id&&stageIndex(step.quest,s)===step.stage
 const reached=(id,s)=>{const {q,order}=place(id),i=stageIndex(q,s);return i>=0&&(order<0||order===0&&step.stage>=i)}
 const objective=(id,o,state)=>{
  const {q,order}=place(id);if(!q||order>0)return false
  const si=q.stages.findIndex(s=>s.objectives.some(x=>x.id===o));if(si<0)return false
  if(order<0||si<step.stage)return true
  if(si>step.stage)return false
  const i=q.stages[si].objectives.findIndex(x=>x.id===o)
  return state==='completed'?i<step.done:i<=step.done
 }
 const inState=(id,state)=>{const {q,order}=place(id);return !!q&&state===(order<0?'completed':order===0?'active':'locked')}
 function unmet(record,purpose){
  if(!step)return []
  const all=R.normalizeInteractionUseRequirements(record.useRequirements,id=>id)
  const list=purpose==='all'?all:R.filterInteractionRequirementsByPurpose(all,purpose)
  const bag=supplied?new Proxy({},{get:()=>99}):{}
  return R.getUnmetInteractionUseRequirements(list,bag,step.quest.chapter,id=>inState(id,'active'),
   r=>R.evaluateInteractionStageRequirement(r,atStage,reached,objective),inState,supplied?99:0,()=>true)
 }
 const retired=r=>!!step&&R.isInteractionRetired(R.normalizeInteractionUseRequirements(r.useRequirements,id=>id),reached,objective)
 const locked=r=>{
  const n=used.get(r.id)||0
  return !!step&&(r.interactionLimitMode==='once'||r.once?n>0:!!r.dailyInteractionLimit&&n>=r.dailyInteractionLimit)
 }
 // A one-time story behind the chosen point has already been played: it completed an objective
 // that is done, or it started a quest that has begun.
 function assumePast(){
  used.clear();taken.clear()
  if(!step)return
  const done=new Set()
  for(const q of quests)for(const s of q.stages)for(const o of s.objectives)if(objective(q.id,o.id,'completed'))for(const t of o.targets||[])done.add(t)
  for(const r of records.interactables)if(r.interactionLimitMode==='once'&&done.has(r.id))used.set(r.id,1)
  for(const r of records.storyTriggers)if((r.startQuestIds||[]).some(id=>place(id).order<=0))used.set(r.id,1)
 }
 const indexOfObjective=id=>steps.findIndex(s=>!s.waiting&&s.quest.stages[s.stage].objectives.findIndex(o=>o.id===id)===s.done)
 // Same rule as isSceneNpcPresent (app/scene-npcs.ts), also used for a walk's starting condition.
 // With no quest progress chosen there is nothing to judge by: `open` decides.
 const holds=(need,open=true)=>{
  if(!need)return true
  if(!step)return open
  return R.normalizeInteractionUseRequirements([need],id=>id).every(r=>r.kind!=='questStage'||
   R.evaluateInteractionStageRequirement(r,atStage,reached,objective)&&!R.isInteractionRetired([r],reached,objective))
 }
 // The layout tells whether the person a story is told to is on stage.
 let onStage=()=>true
 const linked=(kind,ids)=>records[kind].filter(r=>ids.includes(r.id))
 const open=r=>(!r.npcId||onStage(r.npcId))&&R.shouldExposeInteraction(unmet(r,'prompt').length>0,r.allowAttemptWhenRequirementsUnmet===true,retired(r))&&!locked(r)
 // The game takes the last matching area under a click and the first one the player touches.
 function interaction(ids,clicked){
  const list=linked('interactables',ids).filter(open)
  return R.selectPreferredInteractionTarget(clicked?list.reverse():list)
 }
 const section=id=>data.dialogues?.[id]
 const lines=d=>d?R.resolveWeightedDialogueLines(d.lines||[]).filter(l=>l.text?.trim()):[]
 // What the player reads for one interaction: success, or the failure text of an unmet need.
 function play(record){
  const missing=unmet(record,'interaction')
  if(missing.length)return {ok:false,lines:lines(R.selectInteractionDialogue(record,'failure')),missing}
  used.set(record.id,(used.get(record.id)||0)+1)
  const script=R.selectInteractionDialogue(record,'success')
  return {ok:true,lines:[...lines(script),...lines(record.storyDialogueId&&section(record.storyDialogueId)),...lines(R.selectInteractionDialogue(record,'completion'))],choice:script?.choice}
 }
 function trigger(ids){
  // A cutscene waits for its actors: someone placed here who is not on stage holds it back.
  const cast=r=>(r.cutscene?.steps||[]).every(s=>!s.npcId||!/^npc(Action|Walk|Face)$/.test(s.type)||onStage(s.npcId))
  const r=linked('storyTriggers',ids).find(r=>!unmet(r,'all').length&&!locked(r)&&cast(r))
  if(!r)return null
  used.set(r.id,(used.get(r.id)||0)+1)
  const scenes=(r.cutscene?.steps||[]).filter(s=>s.type==='dialogue'&&s.dialogueId).map(s=>s.dialogueId)
  return {record:r,own:r.dialogueId?lines(section(r.dialogueId)):[],lines:[...scenes,...(r.dialogueId?[r.dialogueId]:[])].flatMap(id=>lines(section(id))),steps:r.cutscene?.steps?.length||0}
 }
 function itemReady(r){
  if(taken.has(r.id))return false
  const q=r.spawnRequirement
  return !step||!q||(q.stageMode==='UnlockFromStage'?reached(q.questId,q.stageId):atStage(q.questId,q.stageId))
 }
 return {records,steps,quests,setRecords,holds,read:id=>lines(section(id)),setOnStage:f=>{onStage=f},linked,open,interaction,play,trigger,unmet,itemReady,section,
  take:r=>taken.add(r.id),reset:assumePast,
  // What the player has done, to carry into another scene (scene-world3d.js). Steps are named, not
  // numbered: which steps wait for a story differs from scene to scene.
  save:()=>({quest:step&&{id:step.quest.id,stage:step.stage,done:step.done,waiting:!!step.waiting},used:[...used],taken:[...taken],supplied}),
  restore:s=>{
   if(typeof s.quest==='string'){step=s.quest==='last'?steps[steps.length-1]:steps[indexOfObjective(s.quest.slice(10))]||null;assumePast();return}
   const q=s.quest,at=q&&steps.filter(x=>x.quest.id===q.id&&x.stage===q.stage&&x.done===q.done)
   step=at?(at.find(x=>!!x.waiting===!!q.waiting)||at[0]||null):null
   assumePast();supplied=s.supplied!==false
   for(const [id,n] of s.used||[])used.set(id,Math.max(n,used.get(id)||0));for(const id of s.taken||[])taken.add(id)
  },
  itemName:id=>data.items?.[id]||id,exitReady:r=>!unmet(r,'interaction').length,
  setStep:i=>{step=steps[i]||null;assumePast()},
  // The moment an objective has just become available.
  stepOf:indexOfObjective,setSupplied:v=>{supplied=v},
  get step(){return step},get supplied(){return supplied}}
}
