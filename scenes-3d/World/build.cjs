// The page that joins the 3D scenes. It only holds the switching; the scenes are loaded from their
// own pages, so build those first (node build.cjs in each folder).
const fs=require('node:fs'),path=require('node:path')
process.chdir(__dirname)
// Scenes that can be walked to. A scene needs its exits and entry points placed in MapEditor's 3D mode.
// The ship has no exits yet: it is opened by address, ?scene=ship_interior.
const OPEN=['Scene_2','Scene_3','Scene_6','ship_interior']
const all=JSON.parse(fs.readFileSync('../editor-scenes.json','utf8')),map=id=>path.resolve(__dirname,'../../public/maps',all[id].map)
const read=f=>fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'')):{}
const scenes=Object.fromEntries(OPEN.map(id=>{
 const exits=[...read(map(id)+'.scene.json').connections||[],...read(map(id)+'.scene3d.json').stories?.connections||[]]
 if(!fs.existsSync(path.resolve('..',all[id].page)))console.log('missing page, build it first:',id)
 return [id,{name:all[id].name,cell:all[id].cell,page:'../'+all[id].page,near:[...new Set(exits.map(e=>e.targetSceneId))].filter(t=>t!==id&&OPEN.includes(t))}]
}))
const html=`<!doctype html><html lang="zh-Hant"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>遠星迴聲 · 3D 世界</title>
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}
iframe{position:fixed;inset:0;width:100%;height:100%;border:0;outline:0}
#veil{position:fixed;inset:0;z-index:2;display:grid;place-items:center;background:#000;opacity:1;pointer-events:none;transition:opacity 300ms linear}
#text{margin:0;color:#b9d6e4;font:500 16px/1.8 "Microsoft JhengHei",sans-serif;letter-spacing:.12em}</style>
<body><div id="veil"><p id="text" role="status"></p></div><script>
const SCENES=${JSON.stringify(scenes)}
${fs.readFileSync('src/world.js','utf8')}
</script></body></html>`
fs.writeFileSync('World.html',html);console.log('saved World.html',Object.entries(scenes).map(([id,s])=>id+'→'+s.near.join('+')).join('  '))
