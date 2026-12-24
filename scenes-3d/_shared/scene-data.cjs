// Data the 3D scenes share with the 2D game, read at build time so nothing is copied by hand:
// the map's story records, the 3D placement file, quest stages, the dialogue sections those
// records call, item names, and the game's own condition rules (app/interaction-flow.ts).
const fs=require('fs'),path=require('path'),ts=require('typescript')
const root=path.join(__dirname,'..','..'),app=path.join(root,'app')
const json=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''))
const KINDS=['interactables','storyTriggers','connections','entryPoints','teleportPoints','itemPoints','movementGuides','npcs']

const loaded=new Map()
function load(name){
 const file=path.join(app,name.replace(/^\.\//,'').replace(/\.ts$/,'')+'.ts')
 if(loaded.has(file))return loaded.get(file)
 const module={exports:{}};loaded.set(file,module.exports)
 const code=ts.transpile(fs.readFileSync(file,'utf8'),{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS})
 new Function('require','exports','module',code)(load,module.exports,module)
 loaded.set(file,module.exports)
 return module.exports
}
// The game's own cutscene scheduler and camera shake, for scene-cutscene3d.js.
const gameModule=name=>'data:text/javascript;base64,'+Buffer.from(ts.transpile(fs.readFileSync(path.join(app,name),'utf8'),{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ESNext})).toString('base64')
function gameModules(imports){
 imports['game-rules']=gameModule('interaction-flow.ts')
 imports['game-cutscene']=gameModule('cutscene.ts')
 imports['game-camera-shake']=gameModule('camera-shake.ts')
}

function sceneData(map){
 // Scenes without a 2D map keep every record in the 3D file.
 const base=path.join(root,'public','maps',map),scene=fs.existsSync(base+'.scene.json')?json(base+'.scene.json'):{}
 const layout=fs.existsSync(base+'.scene3d.json')?json(base+'.scene3d.json'):null
 const records=Object.fromEntries(KINDS.map(k=>[k,[...scene[k]||[],...layout?.stories?.[k]||[]]]))
 if(layout)delete layout.stories
 const ids=new Set(),walk=v=>{if(v&&typeof v==='object')for(const [k,x] of Object.entries(v)){if(/^(story)?dialogueId$/i.test(k)&&x)ids.add(x);walk(x)}}
 walk(records)
 const {STORY_DIALOGUES}=load('story-content'),{ITEM_DEFINITIONS}=load('item-database')
 const quests=json(path.join(root,'public','quests','quest-data.json')).quests
  .map(q=>({id:q.id,name:q.name,chapter:+(/\d+/.exec(q.chapterId)||[0])[0],
   stages:q.stages.map(s=>({id:s.id,name:s.name,objectives:s.objectives.map(o=>({id:o.id,text:o.displayText,targets:[o.targetId,...o.targetIds||[]].filter(Boolean)}))}))}))
 return {layout,records,quests,
  dialogues:Object.fromEntries([...ids].filter(id=>STORY_DIALOGUES[id]).map(id=>[id,STORY_DIALOGUES[id]])),
  items:Object.fromEntries(ITEM_DEFINITIONS.map(i=>[i.id,i.name]))}
}
// Everything a scene needs to walk and to be laid out: concatenate the result where the scene used
// to include capsule-walk.js and call installSceneWalk (scene-walk3d.js) instead of installCapsuleWalk.
// Pass the page's import map; the condition rules are added to it.
function walkModules(id,imports,{ownPointerImport=false}={}){
 const map=json(path.join(__dirname,'..','editor-scenes.json'))[id]?.map||id,shared=f=>fs.readFileSync(path.join(__dirname,f),'utf8')
 gameModules(imports)
 let walk=shared('capsule-walk.js')
 // A scene that already imports the pointer renderer cannot import the same names twice.
 if(ownPointerImport)walk=walk.replace(/^import \{[^}]*\} from 'game-pointer'\r?\n/m,'')
 return [walk,shared('scene-story3d.js'),shared('scene-npc3d.js'),shared('scene-cutscene3d.js'),shared('scene-layout3d.js'),
  'const SCENE3D={id:'+JSON.stringify(id)+',data:'+JSON.stringify(sceneData(map)).replace(/</g,'\\u003c')+'}',shared('scene-walk3d.js')].join('\n;\n')
}
module.exports={sceneData,gameModules,walkModules,load,KINDS}
