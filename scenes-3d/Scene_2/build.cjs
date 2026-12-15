const fs=require("node:fs")
const read=f=>fs.readFileSync(f,'utf8')
const uri=(f,type)=>'data:'+type+';base64,'+fs.readFileSync(f).toString('base64')
const imports={}
for(const f of ['three-core','three','orbit'])imports[f]=uri('vendor/'+f+'.js','text/javascript')
const bake=require('./heartwood.cjs')()
const code='const layout='+JSON.stringify(require('./layout.cjs'))+';\n'+['base','batch','wear','basalt','basin','ground','roots','canopy','grass','moon','lantern','pods','pond','spill','ambience','preset-view','sound-control','object-editor','harvest','main'].map(n=>read('src/'+n+'.js').replace('/*WOOD*/',()=>JSON.stringify(bake))).join('\n')
const html='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1"><title>迴聲 · 月露原野 | Scene 02</title><style>html,body{margin:0;background:#041934;overflow:hidden}canvas{display:block;touch-action:none;outline:none;user-select:none;cursor:grab}canvas:active{cursor:grabbing}canvas:focus,canvas:focus-visible{box-shadow:none;outline:0}'+read('src/sound.css')+read('src/preset-view.css')+read('src/object-editor.css')+'</style><!--'+read('vendor/THREE-LICENSE.txt')+'--><script type=importmap>'+JSON.stringify({imports})+'</script><body><script type=module>\nconst sources='+JSON.stringify(['materials.png','leaves.png','meadow.jpg','ground-relief.jpg','stratus.jpg'].map(n=>uri('assets/'+n,n.endsWith('png')?'image/png':'image/jpeg')))+';\n'+code+'\n</script></body></html>'
fs.writeFileSync('Scene_2.html',html)
console.log('saved '+(html.length/1e6).toFixed(1)+' MB')



