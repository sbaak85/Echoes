// Builds Sunken_Sanctum.html: a single offline page with Three.js and textures inlined.
const fs=require('node:fs')
const read=f=>fs.readFileSync(f,'utf8')
const uri=(f,type)=>'data:'+type+';base64,'+fs.readFileSync(f).toString('base64')
const imports={}
for(const f of ['three-core','three','orbit'])imports[f]=uri('vendor/'+f+'.js','text/javascript')
const names=['sanctum-wall','sanctum-floor','sanctum-rock','sanctum-frieze','sanctum-moss']
const sources={}
for(const n of names){
 for(const ext of ['.jpg','.png']){
  const f='assets/'+n+ext
  if(fs.existsSync(f)){sources[n]=uri(f,ext==='.png'?'image/png':'image/jpeg');break}
 }
}
const order=['core','geo','shapes','basin','structures','water','light','flora','people','main']
const code=order.map(n=>read('src/'+n+'.js')).join('\n')
const html='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1"><title>迴聲 · 沉水聖殿 | Dungeon</title><style>'+read('src/ui.css')+'</style><!--'+read('vendor/THREE-LICENSE.txt')+'--><script type=importmap>'+JSON.stringify({imports})+'</script><body><script type=module>\nconst sources='+JSON.stringify(sources)+';\n'+code+'\n</script></body></html>'
fs.writeFileSync('Sunken_Sanctum.html',html)
console.log('saved '+(html.length/1e6).toFixed(1)+' MB, textures: '+Object.keys(sources).join(', '))
