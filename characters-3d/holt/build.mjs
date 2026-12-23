import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {head} from './head.mjs'
import {writeModel} from './mesh.mjs'
import {gear} from './gear.mjs'
const url=s=>new URL(s,import.meta.url),out='../../output/characters-3d/holt/'
mkdirSync(url(out),{recursive:true})
head();gear();writeModel()
const read=s=>readFileSync(url(s),'utf8')
const imports={}
for(const [id,file] of Object.entries({'three/core':'three.core','three':'three.module','orbit':'OrbitControls','loader':'loaders/GLTFLoader','util':'utils/BufferGeometryUtils'})){
 const src=read('../sbaak-3d/vendor/'+file+'.js').replaceAll('./three.core.js','three/core').replaceAll('../utils/BufferGeometryUtils.js','util')
 imports[id]='data:text/javascript;base64,'+Buffer.from(src).toString('base64')
}
const html=read('viewer.html').replace('IMPORTS',()=>JSON.stringify({imports})).replace('LICENSE',()=>read('../sbaak-3d/vendor/LICENSE')).replace('MODEL',()=>readFileSync(url(out+'Holt.glb')).toString('base64'))
writeFileSync(url(out+'Holt.html'),html)