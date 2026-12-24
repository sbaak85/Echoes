// Standalone build. Reuse the existing scene's atlases and geometry generators.
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript')
const shared3d=require('../_shared/scene-data.cjs')
const read=f=>fs.readFileSync(path.resolve(__dirname,f),'utf8')
const six=f=>read('../Scene_6/src/'+f)
const local=f=>read('src/'+f+'.js')
const uri=(data,mime='text/javascript')=>'data:'+mime+';base64,'+Buffer.from(data).toString('base64')
const imports={}
for(const n of ['three-core','three','orbit']) imports[n]=uri(read('../Scene_6/vendor/'+n+'.js'))
imports['game-pointer']=uri(ts.transpile(read('../../app/game-pointer-visuals.ts'),{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ESNext}))
const sources=['basalt-cliff.jpg','crater-regolith.jpg'].map(n=>uri(fs.readFileSync(path.join(__dirname,'../Scene_5/assets',n)),'image/jpeg'))
sources.push(uri(fs.readFileSync(path.join(__dirname,'../Scene_6/assets/leaves.png')),'image/png'))
const code=[
 'const sources='+JSON.stringify(sources),
 local('base'),six('batch.js'),local('rocks'),local('flora'),read('../Scene_5_Lagoon/src/canopy.js'),local('life'),local('mist'),local('wind'),six('preset-view.js'),six('sound-control.js'),
 shared3d.walkModules('Scene_7',imports),local('main')
].join('\n;\n')
const html=`<!doctype html><html lang="zh-Hant"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>遠星迴聲 · 霧骨柱林 | Scene 07</title>
<style>html,body{margin:0;background:#031b34;overflow:hidden}
canvas{display:block;touch-action:none;outline:none;user-select:none;cursor:grab}canvas:active{cursor:grabbing}
${six('sound.css')}${six('preset-view.css')}
body[data-mode=virtual] *,body[data-mode=walk] *{cursor:none!important}</style>
<!--${read('../Scene_6/vendor/THREE-LICENSE.txt')}-->
<script type="importmap">${JSON.stringify({imports})}</script><body><script type="module">
${code}
</script></body></html>`
const dest=path.resolve(__dirname,'../../output/Scene_7')
fs.mkdirSync(dest,{recursive:true})
fs.writeFileSync(path.join(dest,'Scene_7.html'),html)
console.log(dest,Buffer.byteLength(html))

