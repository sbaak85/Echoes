// Data the 3D scenes share with the 2D game, read at build time so nothing is copied by hand:
// the map's story records, the 3D placement file, quest stages, the dialogue sections those
// records call, item names, and the game's own condition rules (app/interaction-flow.ts).
const fs=require('fs'),path=require('path'),ts=require('typescript')
const root=path.join(__dirname,'..','..'),app=path.join(root,'app')
const json=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''))
const KINDS=['interactables','storyTriggers','connections','entryPoints','teleportPoints','itemPoints','movementGuides','npcs']

// How the pixels of the game's map lie over a scene that the game uses as its map (scene-hosted3d.js).
const worldFrame=id=>json(path.join(app,'world3d-frames.json'))[id]||null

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
// holt: the player is Holt (holt-avatar.js) instead of the capsule, when his game GLB is there.
// crew: character ids whose NPCs have a body of their own (crew-avatar.js; needs holt for the loader). The others stay plain figures.
function walkModules(id,imports,{ownPointerImport=false,holt=false,crew=[]}={}){
 const map=json(path.join(__dirname,'..','editor-scenes.json'))[id]?.map||id,shared=f=>fs.readFileSync(path.join(__dirname,f),'utf8')
 gameModules(imports)
 let walk=shared('capsule-walk.js')
 // A scene that already imports the pointer renderer cannot import the same names twice.
 if(ownPointerImport)walk=walk.replace(/^import \{[^}]*\} from 'game-pointer'\r?\n/m,'')
 const player=holt?holtPlayer(imports,shared):{},cast=player.code?crewCast(crew,shared):{}
 return [walk,shared('scene-story3d.js'),shared('scene-npc3d.js'),shared('scene-cutscene3d.js'),shared('scene-world3d.js'),shared('scene-layout3d.js'),shared('scene-hosted3d.js'),
  'const SCENE3D={id:'+JSON.stringify(id)+',frame:'+JSON.stringify(worldFrame(id))+',data:'+JSON.stringify(sceneData(map)).replace(/</g,'\\u003c')+(player.data||'')+(cast.data||'')+'}','SCENE3D.data=await savedPlacement('+JSON.stringify(map)+',SCENE3D.data)',...player.code||[],...cast.code||[],shared('scene-walk3d.js')].join('\n;\n')
}
// Holt's model and the loader it needs; a missing GLB leaves the capsule.
// Holt's clip data, with the movement tuned in Holt_Field; without that file he moves by the defaults in holt-avatar.js.
function holtMeta(){
 const tuned=path.join(__dirname,'holt','Holt-move.json'),data=json(path.join(__dirname,'holt','Holt-game.json'))
 if(fs.existsSync(tuned))data.move=json(tuned)
 return data
}
function holtPlayer(imports,shared){
 const glb=path.join(__dirname,'holt','Holt-game.glb'),meta=path.join(__dirname,'holt','Holt-game.json')
 if(!fs.existsSync(glb)||!fs.existsSync(meta)){console.log('Holt game GLB not found in scenes-3d/_shared/holt; the capsule stays');return {}}
 const js=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64')
 imports['gltf-utils']=js(shared('vendor/BufferGeometryUtils.js'))
 imports['gltf-loader']=js(shared('vendor/GLTFLoader.js').replace("'../utils/BufferGeometryUtils.js'","'gltf-utils'"))
 return {code:[shared('holt-avatar.js')],data:',holt:{glb:'+JSON.stringify('data:model/gltf-binary;base64,'+fs.readFileSync(glb).toString('base64'))+',meta:'+JSON.stringify(holtMeta())+'}'}
}
// The game GLBs of the crew, scenes-3d/_shared/<id>/<Id>-game.glb and .json; whoever has none stays a plain figure.
function crewCast(ids,shared){
 const found=ids.map(id=>[id,path.join(__dirname,id,id[0].toUpperCase()+id.slice(1)+'-game')]).filter(([id,f])=>fs.existsSync(f+'.glb')&&fs.existsSync(f+'.json')||void console.log('Game GLB of '+id+' not found; a plain figure stands in'))
 if(!found.length)return {}
 const data=Object.fromEntries(found.map(([id,f])=>[id,{glb:'data:model/gltf-binary;base64,'+fs.readFileSync(f+'.glb').toString('base64'),meta:json(f+'.json')}]))
 return {code:[shared('crew-avatar.js')],data:',crew:'+JSON.stringify(data)}
}
module.exports={sceneData,gameModules,walkModules,holtMeta,load,worldFrame,KINDS}
