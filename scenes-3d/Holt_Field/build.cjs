// Holt 移動測試場: one offline page with the shared walking modules, an empty field and the tuning panel.
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript')
const read=f=>fs.readFileSync(path.resolve(__dirname,f),'utf8')
const uri=data=>'data:text/javascript;base64,'+Buffer.from(data).toString('base64')
const imports={}
for(const n of ['three-core','three','orbit'])imports[n]=uri(read('../Scene_6/vendor/'+n+'.js'))
imports['game-pointer']=uri(ts.transpile(read('../../app/game-pointer-visuals.ts'),{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ESNext}))
// Settings saved from this page come back as buttons.
const saves=path.resolve(__dirname,'../../public/characters/speed'),kept={}
if(fs.existsSync(saves))for(const f of fs.readdirSync(saves).filter(f=>/\.json$/i.test(f)))try{const m=JSON.parse(fs.readFileSync(path.join(saves,f),'utf8'));if(m.stick)kept[f.replace(/\.json$/i,'')]=m}catch{console.log('略過讀不懂的',f)}
// The ship's light: its lamps, the light measured in its rooms and Blender's film look.
const light=['const VIEW='+read('../Ship_Interior/assets/view.json'),'const TONE='+JSON.stringify('data:image/png;base64,'+fs.readFileSync(path.resolve(__dirname,'../Ship_Interior/assets/tone.png')).toString('base64')),read('../Ship_Interior/src/light.js')]
const code=['const SAVED='+JSON.stringify(kept),...light,read('src/field.js'),require('../_shared/scene-data.cjs').walkModules('Holt_Field',imports,{holt:true}),read('src/curve-editor.js'),read('src/recorder.js'),read('src/main.js'),read('src/look.js'),'frame()'].join('\n;\n')
const html=`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>遠星迴聲 · Holt 移動測試場</title><style>${read('src/panel.css')}</style>
<!--${read('../Scene_6/vendor/THREE-LICENSE.txt')}-->
<script type="importmap">${JSON.stringify({imports})}</script><body>${read('src/panel.html')}<script type="module">
${code}
</script></body></html>`
const dest=path.resolve(__dirname,'../../output/Holt_Field')
fs.mkdirSync(dest,{recursive:true});fs.writeFileSync(path.join(dest,'Holt_Field.html'),html)
console.log(path.join(dest,'Holt_Field.html'),(html.length/1e6).toFixed(1)+' MB')
