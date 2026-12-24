// Builds Scene_4.html: a single offline page with Three.js and textures inlined.
const fs=require('node:fs')
const read=f=>fs.readFileSync(f,'utf8')
const uri=(f,type)=>'data:'+type+';base64,'+fs.readFileSync(f).toString('base64')
const imports={}
for(const f of ['three-core','three','orbit'])imports[f]=uri('vendor/'+f+'.js','text/javascript')
const shared3d=require('../_shared/scene-data.cjs')
// Placeholder capsule walking reuses the game's pointer renderer (scenes-3d/_shared/capsule-walk.js).
const ts=require('typescript')
const pointerJS=ts.transpile(read('../../app/game-pointer-visuals.ts'),{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ESNext})
imports['game-pointer']='data:text/javascript;base64,'+Buffer.from(pointerJS).toString('base64')
const names=['canyon-strata','canyon-ground','basalt-cliff','glow-lichen']
const sources={}
for(const n of names)for(const ext of ['.jpg','.png']){
 const f='assets/'+n+ext
 if(fs.existsSync(f)){sources[n]=uri(f,ext==='.png'?'image/png':'image/jpeg');break}
}
const order=['core','noise','terrain','rocks','props','water','flora','light','people','view-tools','capsule-walk','capsule','main']
const code=order.map(n=>n==='capsule-walk'?shared3d.walkModules('Scene_4',imports):read('src/'+n+'.js')).join('\n')
const html='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1"><title>迴聲 · 迴聲峽谷 | Scene_4</title><style>'+read('src/ui.css')+read('src/view-tools.css')+'</style><!--'+read('vendor/THREE-LICENSE.txt')+'--><script type=importmap>'+JSON.stringify({imports})+'</script><body><script type=module>\nconst sources='+JSON.stringify(sources)+';\n'+code+'\n</script></body></html>'
fs.writeFileSync('Scene_4.html',html)
console.log('saved '+(html.length/1e6).toFixed(1)+' MB, textures: '+(Object.keys(sources).join(', ')||'(procedural)'))
