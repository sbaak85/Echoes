const fs=require("node:fs")
const read=f=>fs.readFileSync(f,'utf8')
const uri=(f,type)=>'data:'+type+';base64,'+fs.readFileSync(f).toString('base64')
const shared3d=require('../_shared/scene-data.cjs')
// Bundle the game's existing pointer renderer and timings into the self-contained preview.
const pointerSource=read('../../app/game-pointer-visuals.ts')
const ts=require('typescript')
const pointerJS=ts.transpile(pointerSource,{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ESNext})
const imports={'game-pointer':'data:text/javascript;base64,'+Buffer.from(pointerJS).toString('base64')}
for(const f of ['three-core','three','orbit'])imports[f]=uri('vendor/'+f+'.js','text/javascript')
const code='const scriptGlyphs='+JSON.stringify(JSON.parse(read('src/glyphs.json')))+';\n'+['scene','paving','stone','sanctuary','sanctuary-variants','plants','water','ambience','camera','preset-view','sound-control','object-editor','walk-floor','walking','seal-puzzle','capsule-walk','map-editor'].map(n=>n==='capsule-walk'?shared3d.walkModules('Scene_9',imports,{ownPointerImport:true,holt:true}):n==='sanctuary'?
 'function makeSealA(){\n'+read('src/sanctuary.js')+'\n}':read('src/'+n+'.js')).join('\n')
const html='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1"><title>迴聲 · 水簾遺跡 · 環境音 | Scene 09</title><style>html,body{margin:0;background:#041934;overflow:hidden}canvas{display:block;touch-action:none;outline:none;user-select:none;cursor:grab}canvas:active{cursor:grabbing}canvas:focus,canvas:focus-visible{box-shadow:none;outline:0}'+read('src/sound.css')+read('src/preset-view.css')+read('src/object-editor.css')+'</style><!--'+read('vendor/THREE-LICENSE.txt')+'--><script type=importmap>'+JSON.stringify({imports})+'</script><body><script type=module>\nconst sources='+JSON.stringify(['materials','leaves'].map(n=>uri('assets/'+n+'.png','image/png')))+';\n'+code+'\n</script></body></html>'
fs.writeFileSync('Scene09.html',html)
console.log('saved '+(html.length/1e6).toFixed(1)+' MB')
