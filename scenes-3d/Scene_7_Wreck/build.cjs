// Standalone build. Reuses Scene_6's atlases and foliage; everything else is generated here.
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript')
const shared3d=require('../_shared/scene-data.cjs')
const read=f=>fs.readFileSync(path.resolve(__dirname,f),'utf8')
const six=f=>read('../Scene_6/src/'+f),local=f=>read('src/'+f+'.js')
const uri=(data,mime='text/javascript')=>'data:'+mime+';base64,'+Buffer.from(data).toString('base64')
const asset=(f,mime)=>uri(fs.readFileSync(path.join(__dirname,f)),mime)
// A ground picture may be replaced by a PNG, JPG or WebP of the same name.
function picture(name){
 const found=fs.readdirSync(path.join(__dirname,'assets')).filter(f=>/\.(png|jpe?g|webp)$/i.test(f)&&path.parse(f).name===name)
 if(found.length!==1)throw Error(found.length?`assets 裡有多張 ${name}，請只留一張：${found.join('、')}`:`assets 裡找不到 ${name}（可用 png、jpg、webp）`)
 return asset('assets/'+found[0],{png:'image/png',webp:'image/webp'}[path.extname(found[0]).slice(1).toLowerCase()]||'image/jpeg')
}
const imports={}
for(const n of ['three-core','three','orbit'])imports[n]=uri(read('../Scene_6/vendor/'+n+'.js'))
imports['game-pointer']=uri(ts.transpile(read('../../app/game-pointer-visuals.ts'),{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ESNext}))
const sources=[asset('../Scene_6/assets/materials.png','image/png'),asset('../Scene_5/assets/crater-regolith.jpg','image/jpeg'),asset('../Scene_6/assets/leaves.png','image/png'),
 ...['sand-color','sand-height','waste-color','waste-height'].map(picture)]
const code=['const sources='+JSON.stringify(sources),local('base'),six('batch.js'),local('lake'),local('haze'),local('ground'),six('basalt.js').replace('commonShader(','blockStone('),local('field'),local('rocks'),local('flora'),
 read('../Scene_5_Lagoon/src/canopy.js'),local('planting'),local('relics'),local('shore'),local('wreck'),read('../Scene_7/src/wind.js'),six('preset-view.js'),six('sound-control.js'),
 shared3d.walkModules('Scene_7_Wreck',imports,{holt:true}),local('main')].join('\n;\n')
const html=`<!doctype html><html lang="zh-Hant"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>遠星迴聲 · 墜箱柱林 | Scene 07</title>
<style>html,body{margin:0;background:#8f8bb5;overflow:hidden}
canvas{display:block;touch-action:none;outline:none;user-select:none;cursor:grab}canvas:active{cursor:grabbing}
${six('sound.css')}${six('preset-view.css')}
body[data-mode=virtual] *,body[data-mode=walk] *{cursor:none!important}</style>
<!--${read('../Scene_6/vendor/THREE-LICENSE.txt')}-->
<script type="importmap">${JSON.stringify({imports})}</script><body><script type="module">
${code}
</script></body></html>`
const dest=path.resolve(__dirname,'../../output/Scene_7_Wreck')
fs.mkdirSync(dest,{recursive:true})
fs.writeFileSync(path.join(dest,'Scene_7_Wreck.html'),html)
console.log(dest,(html.length/1e6).toFixed(1)+' MB')
