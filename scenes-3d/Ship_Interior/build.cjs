// Builds the walkable ship: node build.cjs  ->  output/ship-interior/Ship_Interior.html (offline, one file)
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript')
const at=(...p)=>path.join(__dirname,...p),read=f=>fs.readFileSync(at(f),'utf8')
const uri=(data,mime='text/javascript')=>'data:'+mime+';base64,'+Buffer.from(data).toString('base64'),asset=(f,mime)=>uri(fs.readFileSync(at(f)),mime)
const imports={},{bundle,copyAssets}=require('./chapter02-build.cjs')
for(const n of ['three-core','three','orbit'])imports[n]=uri(read('../Scene_6/vendor/'+n+'.js'))
imports['game-pointer']=uri(ts.transpile(read('../../app/game-pointer-visuals.ts'),{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ESNext}))
const VIEW=JSON.parse(read('assets/view.json')),webp=f=>asset('assets/'+f+'.webp','image/webp')
bundle().then(chapter=>{
const code=['const PICTURES='+JSON.stringify({ship:webp('ship'),shipDepth:webp('depth-full'),alertShip:webp('alert-ship'),rooms:Object.fromEntries(Object.keys(VIEW.rooms).map(n=>[n,[webp('room-'+n),webp('depth-'+n),webp('alert-'+n)]])),tone:asset('assets/tone.png','image/png'),walk:asset('assets/walk.png','image/png')}),
 'const VIEW='+JSON.stringify(VIEW),'const WALK='+read('assets/walk.json'),
 'const PROPS='+read('src/props.json'),
 read('src/stage.js'),   // the shared modules expect the renderer to be there already
 require('../_shared/scene-data.cjs').walkModules('ship_interior',imports,{holt:true,crew:['captain','ian','owen','rena']}),read('src/light.js'),read('src/main.js'),read('src/hosted.js')].join('\n;\n')
const html=`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>遠星迴聲 · 伊薩卡號艦內</title>
<style>${chapter.css}</style>
<style>html,body{margin:0;background:#03050a;overflow:hidden}canvas{display:block;touch-action:none;outline:none;user-select:none}
#name{position:fixed;left:20px;top:16px;z-index:5;pointer-events:none;font:600 20px/1.4 "Microsoft JhengHei","Noto Sans TC",sans-serif;color:#e8f2fa;text-shadow:0 1px 6px #000}#room{margin-left:.7em;padding-left:.7em;border-left:2px solid #e8f2fa88}
${read('src/chapter02.css')}</style>
<!--${read('../Scene_6/vendor/THREE-LICENSE.txt')}-->
<script type="importmap">${JSON.stringify({imports})}</script><body><button id="resetView" type="button" hidden></button><div id="name">伊薩卡號 艦內<span id="room"></span></div><script>${chapter.code.replace(/<\/script/gi,"<\\/script")}</script><script type="module">
${code}
</script></body></html>`
const dest=at('../../output/ship-interior');fs.mkdirSync(dest,{recursive:true});fs.writeFileSync(path.join(dest,'Ship_Interior.html'),html);console.log('Ship_Interior.html',(html.length/1e6).toFixed(1)+' MB');copyAssets(dest,chapter)
}).catch(e=>{console.error(e);process.exit(1)})
