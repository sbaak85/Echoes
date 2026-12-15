import {readFileSync,writeFileSync} from 'node:fs';
import {posix} from 'node:path';
import {SourceTextModule} from 'node:vm';
import assert from 'node:assert/strict';
const read=(file,enc='utf8')=>readFileSync(new URL(file,import.meta.url),enc);
const files=['gear-view.mjs','vendor/three.core.js','vendor/three.module.js','vendor/OrbitControls.js','vendor/utils/BufferGeometryUtils.js','vendor/loaders/GLTFLoader.js','clay.mjs','leg-fit.mjs','editor.mjs','proportions.mjs'];
const key=f=>'local-'+f;
const rewrite=file=>read(file==='editor.mjs' && import.meta.url.endsWith('/work-portable.mjs')===false ? 'editor-legacy.mjs' : file).replace(/(\bfrom\s*['"])(\.\.?\/[^'"]+)(['"])/g,(all,p,rel,q)=>{
  const path=posix.join(posix.dirname(file),rel);
  return files.includes(path)?p+key(path)+q:all;
});
const imports={};
for(const file of files)imports[key(file)]='data:text/javascript;base64,'+Buffer.from(rewrite(file)).toString('base64');
imports.three=imports[key('vendor/three.module.js')];
delete imports[key('vendor/three.module.js')];
const model=read('Sbaak-work.glb','base64');
const viewer=rewrite('work-viewer.mjs').replace('./Sbaak-work.glb','data:model/gltf-binary;base64,'+model);
const output=read('work.html')
  .replace('<link rel="stylesheet" href="./editor.css">',()=>'<style>'+read('editor.css')+'</style>')
  .replace(/<script type="importmap">.*?<\/script>/,()=>'<script type="importmap">'+JSON.stringify({imports})+'</script>')
  .replace('src="front.png"',()=> 'src="data:image/png;base64,'+read('front.png','base64')+'"')
  .replace('<script type="module" src="./work-viewer.mjs"></script>',()=>'<script type="module">'+viewer+'</script>')+'\n<!-- '+read('vendor/LICENSE')+' -->';
assert(output.includes(model));
assert(!output.includes('src="./'));
const modules=new Map(Object.entries(imports).map(([id,data])=>[id,new SourceTextModule(Buffer.from(data.split(',')[1],'base64').toString(),{identifier:id})]));
const entry=new SourceTextModule(viewer);
await entry.link(id=>{assert(modules.has(id),id);return modules.get(id)});
writeFileSync(new URL('Sbaak-workwear.html',import.meta.url),output);
console.log('Checked standalone modules',modules.size,'bytes',Buffer.byteLength(output));
