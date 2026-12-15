const fs=require("node:fs")
const read=f=>fs.readFileSync(f,'utf8')
const uri=(f,type)=>'data:'+type+';base64,'+fs.readFileSync(f).toString('base64')
const imports={}
for(const f of ['three-core','three','orbit'])imports[f]=uri('vendor/'+f+'.js','text/javascript')
const code=['scene','stone','plants','water','ambience','camera','preset-view','sound-control'].map(n=>read('src/'+n+'.js')).join('\n')
const html='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1"><title>迴聲 · 水簾遺跡 · 環境音 | Scene 09</title><style>html,body{margin:0;background:#041934;overflow:hidden}canvas{display:block;touch-action:none;outline:none;user-select:none;cursor:grab}canvas:active{cursor:grabbing}canvas:focus,canvas:focus-visible{box-shadow:none;outline:0}'+read('src/sound.css')+read('src/preset-view.css')+'</style><!--'+read('vendor/THREE-LICENSE.txt')+'--><script type=importmap>'+JSON.stringify({imports})+'</script><body><script type=module>\nconst sources='+JSON.stringify(['materials','leaves'].map(n=>uri('assets/'+n+'.png','image/png')))+';\n'+code+'\n</script></body></html>'
fs.writeFileSync('Scene09.html',html)
console.log('saved '+(html.length/1e6).toFixed(1)+' MB')


