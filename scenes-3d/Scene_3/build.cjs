const fs=require('node:fs'),path=require('node:path')
process.chdir(__dirname)
const read=f=>fs.readFileSync(f,'utf8')
const uri=(f,type)=>'data:'+type+';base64,'+fs.readFileSync(f).toString('base64')
const imports={}
for(const f of ['three-core','three','orbit'])imports[f]=uri('vendor/'+f+'.js','text/javascript')
// Placeholder capsule walking reuses the game's pointer renderer (scenes-3d/_shared/capsule-walk.js).
const ts=require('typescript')
const pointerJS=ts.transpile(read('../../app/game-pointer-visuals.ts'),{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ESNext})
imports['game-pointer']='data:text/javascript;base64,'+Buffer.from(pointerJS).toString('base64')
// Holt, the 3D player character (scenes-3d/_shared/holt-avatar.js), loads with three's GLTFLoader.
imports['gltf-utils']=uri('../_shared/vendor/BufferGeometryUtils.js','text/javascript')
imports['gltf-loader']='data:text/javascript;base64,'+Buffer.from(read('../_shared/vendor/GLTFLoader.js').replace("'../utils/BufferGeometryUtils.js'","'gltf-utils'")).toString('base64')
const holtGLB='../_shared/holt/Holt-game.glb',holtMeta='../_shared/holt/Holt-game.json'
const holt=fs.existsSync(holtGLB)&&fs.existsSync(holtMeta)
if(!holt)console.log('Holt game GLB not found in scenes-3d/_shared/holt; the capsule stays')
const echoGLB='../_shared/echo/Echo-game.glb',echoMeta='../_shared/echo/Echo-game.json'
const echo=holt&&fs.existsSync(echoGLB)&&fs.existsSync(echoMeta)
if(!echo)console.log('Echo game GLB not found in scenes-3d/_shared/echo; Holt walks alone')
const shared3d=require('../_shared/scene-data.cjs')
shared3d.gameModules(imports)
const files=['base','batch','basalt','ground','canopy','library','ithaca','equipment','grove','starfruit','embers','distant','audio','preset-view','editor','capsule-walk','scene-story3d','scene-npc3d','scene-cutscene3d','scene-world3d','scene-layout3d','scene-hosted3d','holt-avatar','echo-avatar','duo','capsule','main']
const shared=new Set(['capsule-walk','scene-story3d','scene-npc3d','scene-cutscene3d','scene-world3d','scene-layout3d','scene-hosted3d','holt-avatar','echo-avatar'])
const treeBake=require('./src/heartwood.cjs')()
const src=files.map(n=>(shared.has(n)?read('../_shared/'+n+'.js'):read('src/'+n+'.js')).replace('/*HEARTWOOD_DATA*/',()=>JSON.stringify(treeBake))).join('\n')
const images=['materials.png','leaves.png','meadow.jpg','ground-relief.jpg','ceramic.jpg','stratus.jpg'].map(f=>uri('assets/'+f,f.endsWith('.png')?'image/png':'image/jpeg'))
const page='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>迴聲 · 星墜營地 | Scene_3</title><style>'+read('src/view.css')+read('src/preset-view.css')+'</style><!--'+read('vendor/THREE-LICENSE.txt')+'--><script type=importmap>'+JSON.stringify({imports})+'</script><body><script type=module>\nconst sources='+JSON.stringify(images)+';\n'+src+'\n</script></body></html>'
const defaults=require('./src/default-objects.json')
let camp=page.replace('/*CAMP_DEFAULTS*/[]',()=>JSON.stringify(defaults))
// 3D placement (MapEditor's 3D mode) and the story data it shares with the 2D game.
camp=camp.replace('/*SCENE3D_DATA*/null',()=>JSON.stringify(shared3d.sceneData('map_test01')).replace(/</g,'\\u003c'))
camp=camp.replace('/*WORLD3D_FRAME*/null',()=>JSON.stringify(shared3d.worldFrame('Scene_3')))
if(holt)camp=camp.replace('/*HOLT_GLB*/null',()=>JSON.stringify(uri(holtGLB,'model/gltf-binary'))).replace('/*HOLT_META*/null',()=>JSON.stringify(shared3d.holtMeta()))
if(echo)camp=camp.replace('/*ECHO_GLB*/null',()=>JSON.stringify(uri(echoGLB,'model/gltf-binary'))).replace('/*ECHO_META*/null',()=>read(echoMeta))
fs.writeFileSync('Scene_3.html',camp);console.log('saved '+(camp.length/1e6).toFixed(1)+' MB')
// The portrait uses the same geometry and interactions, with its own save slot.
const portrait=page.replace('迴聲 · 星墜營地 | Scene_3','迴聲 · 外星果樹 | Scene_3')
 .replace("'Echoes.Scene_3.v1'","'Echoes.Scene_3.Starfruit.preview'")
 .replace('/*CAPSULE*/true','false')
 .replace('const clock=new T.Clock()',`
 controls.target.copy(tree.position);controls.target.y=1.658
 camera.position.copy(controls.target).add(vec(28,19,28));camera.zoom=3.69
 camera.updateProjectionMatrix();controls.update();controls.saveState();select(tree)
 const clock=new T.Clock()`)
fs.writeFileSync('Starfruit.html',portrait)

