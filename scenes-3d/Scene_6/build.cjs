const fs=require("node:fs")
const read=f=>fs.readFileSync(f,'utf8')
const uri=(f,type)=>'data:'+type+';base64,'+fs.readFileSync(f).toString('base64')
const imports={}
for(const f of ['three-core','three','orbit'])imports[f]=uri('vendor/'+f+'.js','text/javascript')
const shared3d=require('../_shared/scene-data.cjs')
// Placeholder capsule walking reuses the game's pointer renderer (scenes-3d/_shared/capsule-walk.js).
const ts=require('typescript')
const pointerJS=ts.transpile(read('../../app/game-pointer-visuals.ts'),{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ESNext})
imports['game-pointer']='data:text/javascript;base64,'+Buffer.from(pointerJS).toString('base64')
const bake=require('./heartwood.cjs')()
const code='const layout='+JSON.stringify(require('./layout.cjs'))+';\n'+['base','batch','basalt','ground','roots','camp-approach','edges','canopy','grass','water','brook','ambience','preset-view','sound-control','object-editor','capsule-walk','capsule','main'].map(n=>(n==='capsule-walk'?shared3d.walkModules('Scene_6',imports,{holt:true}):read('src/'+n+'.js')).replace('/*WOOD*/',()=>JSON.stringify(bake))).join('\n')
const html='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1"><title>迴聲 · 雙瀑古道 | Scene 06</title><style>html,body{margin:0;background:#041934;overflow:hidden}canvas{display:block;touch-action:none;outline:none;user-select:none;cursor:grab}canvas:active{cursor:grabbing}canvas:focus,canvas:focus-visible{box-shadow:none;outline:0}'+read('src/sound.css')+read('src/preset-view.css')+read('src/object-editor.css')+'</style><!--'+read('vendor/THREE-LICENSE.txt')+'--><script type=importmap>'+JSON.stringify({imports})+'</script><body><script type=module>\nconst sources='+JSON.stringify(['materials.png','leaves.png','meadow.jpg','ground-relief.jpg','stratus.jpg','../../Scene_3/assets/meadow.jpg','../../Scene_3/assets/ground-relief.jpg'].map(n=>uri('assets/'+n,n.endsWith('png')?'image/png':'image/jpeg')))+';\n'+code+'\n</script></body></html>'
fs.writeFileSync('Scene_6.html',html)
console.log('saved '+(html.length/1e6).toFixed(1)+' MB')



