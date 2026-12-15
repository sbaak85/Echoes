// glTF snapshot with editable object hierarchies, exported from the same geometry as the standalone page.
const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),{chromium}=require('playwright')
async function snapshot(treeOnly){
 const {scene}=window.terrain
 const doc={asset:{version:'2.0',generator:'Echoes / Starfall'},scene:0,scenes:[{name:'Scene_3',nodes:[]}],nodes:[],meshes:[],materials:[],textures:[],images:[],samplers:[{wrapS:33648,wrapT:33648,magFilter:9729,minFilter:9987}],buffers:[{byteLength:0}],bufferViews:[],accessors:[]}
 let blocks=[],len=0
 const push=(arr,v)=>arr.push(v)-1
 function view(a,target){
  const byteOffset=len;blocks.push(a);len+=a.byteLength
  if(len%4){const pad=4-len%4;blocks.push(new Uint8Array(pad));len+=pad}
  return push(doc.bufferViews,{buffer:0,byteOffset,byteLength:a.byteLength,target})
 }
 function attr(a,w,bounds=false,index=false){
  const count=a.length/w
  const o={bufferView:view(a,index?34963:34962),componentType:a instanceof Float32Array?5126:a instanceof Uint32Array?5125:5123,count,type:w===1?'SCALAR':'VEC'+w}
  if(bounds){
   o.min=[Infinity,Infinity,Infinity];o.max=[-Infinity,-Infinity,-Infinity]
   for(let i=0;i<a.length;i++){let t=i%3;o.min[t]=Math.min(o.min[t],a[i]);o.max[t]=Math.max(o.max[t],a[i])}
  }
  return push(doc.accessors,o)
 }
 const maps=new Map(),mats=new Map(),prims=new Map(),geoms=new Map()
 function sampler(image){
  if(maps.has(image))return maps.get(image)
  const mimeType=image.width>1000?'image/jpeg':'image/png'
  const bytes=Uint8Array.from(atob(image.toDataURL(mimeType,.96).split(',')[1]),c=>c.charCodeAt(0))
  const id=push(doc.textures,{sampler:0,source:push(doc.images,{bufferView:view(bytes),mimeType})})
  maps.set(image,id);return id
 }
 function writeMesh(o){
  const mat=o.material,g=o.geometry,cache=g.uuid+mat.uuid
  if(prims.has(cache))return prims.get(cache)
  const sat=v=>Math.min(1,Math.max(0,v))
  let material=mats.get(mat)
  if(material===undefined){
   let m={name:o.name,doubleSided:mat.side===2,pbrMetallicRoughness:{baseColorFactor:[...mat.color.toArray().map(sat),mat.opacity],metallicFactor:mat.metalness||0,roughnessFactor:mat.roughness??.82}}
   if(mat.transparent)m.alphaMode='BLEND'
   if(mat.alphaTest){m.alphaMode='MASK';m.alphaCutoff=mat.alphaTest}
   if(mat.map)m.pbrMetallicRoughness.baseColorTexture={index:sampler(mat.map.image)}
   if(mat.emissiveMap)m.emissiveTexture={index:sampler(mat.emissiveMap.image)}
   if(mat.emissive)m.emissiveFactor=mat.emissive.toArray().map(v=>sat(v*mat.emissiveIntensity))
   if(mat.isMeshBasicMaterial&&!mat.map)m.emissiveFactor=mat.color.toArray().map(sat)
   material=push(doc.materials,m);mats.set(mat,material)
  }
  if(!geoms.has(g)){
   let a=g.attributes,attributes={POSITION:attr(a.position.array,3,true)}
   if(a.normal){
    const n=new Float32Array(a.normal.array)
    for(let i=0;i<n.length;i+=3){
     let l=Math.hypot(n[i],n[i+1],n[i+2])
     if(!l)n[i+1]=1
     else for(let j=0;j<3;j++)n[i+j]/=l
    }
    attributes.NORMAL=attr(n,3)
   }
   if(a.uv)attributes.TEXCOORD_0=attr(a.uv.array.map((v,i)=>i%2?1-v:v),2)
   if(a.color)attributes.COLOR_0=attr(a.color.array.map(sat),3)
   geoms.set(g,{attributes,indices:g.index?attr(g.index.array.subarray(g.drawRange.start,g.drawRange.start+g.drawRange.count),1,false,true):undefined})
  }
  const id=push(doc.meshes,{name:o.name,primitives:[{...geoms.get(g),material}]})
  prims.set(cache,id);return id
 }
 function walk(o){
  if(!o.visible||!o.isGroup&&!o.isMesh||o.name==='Atmosphere'||o.name==='Contact')return
  let children=o.children.map(walk).filter(n=>n!==undefined)
  if(!o.isMesh&&!children.length&&!o.userData.targetScene)return
  o.updateMatrix()
  let n={name:o.name,translation:o.position.toArray(),rotation:o.quaternion.toArray(),scale:o.scale.toArray()}
  if(o.isMesh)n.mesh=writeMesh(o)
  if(children.length)n.children=children
  if(o.userData.label||o.userData.fruit!==undefined||o.userData.targetScene)n.extras=o.userData
  return push(doc.nodes,n)
 }
 if(treeOnly){
  const id=walk(scene.getObjectByName('Starfruit'))
  doc.nodes[id].translation=[0,0,0]
  doc.nodes[id].scale=[1,1,1]
  doc.scenes[0]={name:'Starfruit',nodes:[id]}
 }else doc.scenes[0].nodes=scene.children.filter(o=>o.isGroup).map(walk).filter(n=>n!==undefined)
 doc.buffers[0].byteLength=len
 const json=new TextEncoder().encode(JSON.stringify(doc)),size=Math.ceil(json.length/4)*4,total=28+size+len
 const header=new Uint32Array([0x46546c67,2,total,size,0x4e4f534a]),bin=new Uint32Array([len,0x004e4942])
 const blob=new Blob([header,json,' '.repeat(size-json.length),bin,...blocks],{type:'model/gltf-binary'})
 const link=document.createElement('a');link.download=treeOnly?'Starfruit.glb':'Scene_3.glb';link.href=URL.createObjectURL(blob);link.click()
 return [total,doc.meshes.length,doc.nodes.length,doc.images.length]
}
;(async()=>{
 let b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
  let p=await b.newPage({acceptDownloads:true,viewport:{width:420,height:360}})
  await p.addInitScript(()=>{const raf=requestAnimationFrame;window.requestAnimationFrame=f=>f.name==='render'?0:raf(f)})
  await p.goto(pathToFileURL(path.resolve('Scene_3.html')).href,{timeout:80000})
  for(const treeOnly of process.argv.includes('--camp-only')?[false]:[true,false]){
  const name=treeOnly?'Starfruit.glb':'Scene_3.glb'
  let pending=p.waitForEvent('download',{timeout:120000})
  let report=await p.evaluate(snapshot,treeOnly)
  await (await pending).saveAs(path.resolve(name))
  const buffer=fs.readFileSync(name),j=buffer.readUInt32LE(12),doc=JSON.parse(buffer.subarray(20,20+j))
  if(buffer.readUInt32LE(8)!==buffer.length||buffer.length!==report[0]||doc.buffers[0].byteLength!==buffer.length-j-28)throw Error('Bad length')
  for(const v of doc.bufferViews)if(v.byteOffset%4||v.byteOffset+v.byteLength>doc.buffers[0].byteLength)throw Error('Bad offset')
  for(const a of doc.accessors)if(!Number.isInteger(a.count)||a.count===0||a.min?.some(v=>v===null))throw Error('Bad attribute')
  for(const im of doc.images)if(doc.bufferViews[im.bufferView].byteLength<120)throw Error('Empty image')
  if(doc.nodes.filter(n=>n.extras?.label).length!==(treeOnly?1:12)||doc.nodes.filter(n=>n.name.startsWith('Fruit_')).length!==5)throw Error('Missing nodes')
  const wood=doc.nodes.filter(n=>n.name.startsWith('Cambium'))
  if(wood.length!==1 || doc.nodes.filter(n=>n.name==='Fruit flesh').length!==5)throw Error('Tree hierarchy')
  if(treeOnly&&doc.nodes[doc.scenes[0].nodes[0]].translation.some(n=>n!==0))throw Error('Offset')
  console.log(name,'buffers, nodes and textures verified',report)
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(-800));process.exitCode=1})


