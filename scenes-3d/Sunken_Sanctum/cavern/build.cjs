// Package the exported Blender meshes with a local, dependency-free WebGL viewer.
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),zlib=require('node:zlib')
const at=f=>path.resolve(__dirname,f)
const read=f=>fs.readFileSync(at(f),'utf8')
const out=at('../../../output/Sanctum_Cavern')
const src=f=>read('../src/'+f)
const js=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64')
const imports={}
for(const n of ['three-core','three','orbit'])imports[n]=js(read('../vendor/'+n+'.js'))
imports['game-pointer']=js(ts.transpile(read('../../../app/game-pointer-visuals.ts'),{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ESNext}))
imports['utils']=js(read('../../_shared/vendor/BufferGeometryUtils.js'))
imports['gltf']=js(read('../../_shared/vendor/GLTFLoader.js').replace("'../utils/BufferGeometryUtils.js'","'utils'"))
// Walking plus the MapEditor 3D layout; still the capsule, not Holt.
const walking=require('../../_shared/scene-data.cjs').walkModules('Scene_8',imports)
const glb=fs.readFileSync(path.join(out,'Sanctum.glb'))
const packed=zlib.gzipSync(glb,{level:6}).toString('base64')
const page=`<!doctype html><html lang="zh-Hant"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>迴聲 · 沉水聖殿 ｜ 岩洞</title>
<style>${src('ui.css')}${src('view-tools.css')}
#boot{position:fixed;inset:0;display:grid;place-items:center;background:#06171b;color:#bdcec5;font:14px system-ui;letter-spacing:.2em;z-index:4;pointer-events:none}
</style>
<!--${read('../vendor/THREE-LICENSE.txt')}-->
<script type=importmap>${JSON.stringify({imports})}</script>
<body><div id="boot" role="status">沉水聖殿　·　載入岩洞</div>
<script type="application/octet-stream" id="model">${packed}</script>
<script type=module>
const stage=${read(path.join(out,'stage.json'))}
${read('viewer.js')}
${src('view-tools.js')}
${walking}
${read('main.js')}
</script></body></html>`
fs.writeFileSync(path.join(out,'Sanctum.html'),page)
console.log('Sanctum.html',Buffer.byteLength(page),'bytes')

