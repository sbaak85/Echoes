// Static glTF 2.0 snapshot, adapted from Scene_5_Lagoon. All resources are embedded.
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url')
const runtime=path.join(require('node:os').homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {chromium}=require(require.resolve('playwright',{paths:[__dirname,runtime]}))
async function snapshot(){
 const T=await import('three')
 const {scene,renderer}=window.terrain
 scene.updateMatrixWorld(true)
 const doc={asset:{version:'2.0',generator:'Scene 07 | Echoes'},scene:0,scenes:[{name:'霧骨柱林 | Violet Reaches',nodes:[]}],nodes:[],meshes:[],materials:[],textures:[],images:[],samplers:[],buffers:[{byteLength:0}],bufferViews:[],accessors:[]}
 let blocks=[],len=0
 const push=(arr,v)=>arr.push(v)-1
 function view(a,target){
  const byteOffset=len
  blocks.push(a)
  len+=a.byteLength
  if(len%4){const pad=4-len%4;blocks.push(new Uint8Array(pad));len+=pad}
  return push(doc.bufferViews,{buffer:0,byteOffset,byteLength:a.byteLength,target})
 }
 function attr(a,w,bounds=false,index=false){
  const count=a.length/w
  const componentType=a instanceof Float32Array?5126:a instanceof Uint32Array?5125:a instanceof Uint8Array?5121:5123
  const o={bufferView:view(a,index?34963:34962),componentType,count,type:w===1?'SCALAR':'VEC'+w}
  if(componentType===5121&&!index)o.normalized=true
  if(bounds){
   o.min=[Infinity,Infinity,Infinity];o.max=[-Infinity,-Infinity,-Infinity]
   for(let i=0;i<a.length;i++){let t=i%3;o.min[t]=Math.min(o.min[t],a[i]);o.max[t]=Math.max(o.max[t],a[i])}
  }
  return push(doc.accessors,o)
 }
 const maps=new Map(),mats=new Map(),prims=new Map()
 function sampler(texture){
  if(maps.has(texture))return maps.get(texture)
  const image=texture.image
  const wrap=x=>x===T.MirroredRepeatWrapping?33648:x===T.RepeatWrapping?10497:33071
  const wrapS=wrap(texture.wrapS),wrapT=wrap(texture.wrapT)
  let s=doc.samplers.findIndex(v=>v.wrapS===wrapS&&v.wrapT===wrapT)
  if(s<0)s=push(doc.samplers,{wrapS,wrapT,magFilter:9729,minFilter:9987})
  const mimeType=image.width>1600&&!texture.hasAlpha?'image/jpeg':'image/png'
  let cv=image
  if(!image.toDataURL){
   cv=document.createElement('canvas')
   cv.width=image.width;cv.height=image.height
   cv.getContext('2d').drawImage(image,0,0)
  }
  const b=Uint8Array.from(atob(cv.toDataURL(mimeType,.97).split(',')[1]),c=>c.charCodeAt(0))
  const id=push(doc.textures,{sampler:s,source:push(doc.images,{bufferView:view(b),mimeType})})
  maps.set(texture,id);return id
 }
 function writeMesh(o){
  const mat=o.material,g=o.geometry,cache=g.uuid+mat.uuid
  if(prims.has(cache))return prims.get(cache)
  const key=mat
  let material=mats.get(key)
  if(material===undefined){
   const color=c=>c.toArray().map(v=>Math.min(1,Math.max(0,v)))
   const m={name:o.name,doubleSided:mat.side===T.DoubleSide,pbrMetallicRoughness:{
    baseColorFactor:[...color(mat.color),mat.opacity],metallicFactor:mat.metalness||0,roughnessFactor:mat.roughness??.82}}
   if(mat.transparent)m.alphaMode='BLEND'
   if(mat.alphaTest){m.alphaMode='MASK';m.alphaCutoff=mat.alphaTest}
   if(mat.map)m.pbrMetallicRoughness.baseColorTexture={index:sampler(mat.map)}
   if(mat.emissiveMap)m.emissiveTexture={index:sampler(mat.emissiveMap)}
   if(mat.emissive)m.emissiveFactor=color(mat.emissive.clone().multiplyScalar(mat.emissiveIntensity))
   if(mat.isMeshBasicMaterial){
    m.emissiveFactor=color(mat.color)
    m.emissiveTexture=m.pbrMetallicRoughness.baseColorTexture
   }
   material=push(doc.materials,m);mats.set(key,material)
  }
  const a=g.attributes
  let attributes={POSITION:attr(a.position.array,3,true)}
  if(a.normal){
   const n=new Float32Array(a.normal.array)
   for(let i=0;i<n.length;i+=3)if(!Math.hypot(n[i],n[i+1],n[i+2]))n[i+1]=1
   attributes.NORMAL=attr(n,3)
  }
  if(a.uv&&mat.map){
   const uv=new Float32Array(a.uv.array),texture=mat.map||mat.emissiveMap
   if(texture?.matrixAutoUpdate)texture.updateMatrix()
   const point=new T.Vector2()
   for(let i=0;i<uv.length;i+=2){
    point.fromArray(uv,i)
    if(texture)point.applyMatrix3(texture.matrix)
    uv[i]=point.x;uv[i+1]=texture?.flipY===false?point.y:1-point.y
   }
   attributes.TEXCOORD_0=attr(uv,2)
  }
  // glTF requires vertex colors in [0,1]. Four normalized bytes keep the
  // dense leaf batches aligned and reduce memory use in editors.
  if(a.color&&mat.vertexColors){
   const tint=new Uint8Array(a.color.count*4).fill(255)
   for(let i=0;i<a.color.count;i++)for(let j=0;j<a.color.itemSize;j++){
    const v=a.color.array[i*a.color.itemSize+j]
    if(!Number.isFinite(v))throw Error('Nonfinite color: '+o.name)
    tint[i*4+j]=Math.round(Math.min(1,Math.max(0,v))*255)
   }
   attributes.COLOR_0=attr(tint,4)
  }
  const id=push(doc.meshes,{name:o.name,primitives:[{attributes,indices:g.index?attr(g.index.array,1,false,true):undefined,material}]})
  prims.set(cache,id);return id
 }
 // Preserve the visible hierarchy and all shoal transforms. Instances share
 // one mesh in glTF rather than depending on the GPU instancing extension.
 function writeNode(o,list){
  if(!o.visible||o.userData.capsule||o.name==='Atmosphere'||o.name==='Abyss'||o.isSprite||o.isPoints||o.isLine)return
  if(o.isMesh&&(o.material.isShaderMaterial||o.material.blending===T.AdditiveBlending))return
  const node={name:o.name,matrix:o.matrix.toArray()},children=[]
  if(o.isInstancedMesh){
   const instance=new T.Matrix4(),mesh=writeMesh(o)
   for(let i=0;i<o.count;i++){
    o.getMatrixAt(i,instance)
    children.push(push(doc.nodes,{name:o.name+' '+(i+1),mesh,matrix:instance.toArray()}))
   }
  }else if(o.isMesh)node.mesh=writeMesh(o)
  for(const child of o.children)writeNode(child,children)
  if(children.length)node.children=children
  if(children.length||node.mesh!==undefined)list.push(push(doc.nodes,node))
 }
 for(const child of scene.children)writeNode(child,doc.scenes[0].nodes)
 doc.buffers[0].byteLength=len
 const enc=new TextEncoder(),json=enc.encode(JSON.stringify(doc)),size=Math.ceil(json.length/4)*4,total=28+size+len
 const header=new Uint32Array([0x46546c67,2,total,size,0x4e4f534a]),bin=new Uint32Array([len,0x004e4942])
 const blob=new Blob([header,json,' '.repeat(size-json.length),bin,...blocks],{type:'model/gltf-binary'})
 const link=document.createElement('a');link.download='Scene_7.glb';link.href=URL.createObjectURL(blob);link.click()
 return [total,doc.meshes.length,doc.nodes.length,doc.images.length]
}
;(async()=>{
 const out=path.resolve(__dirname,'../../output/Scene_7')
 const errors=[]
 const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'
 const b=await chromium.launch({executablePath:fs.existsSync(chrome)?chrome:undefined,downloadsPath:out,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
  const page=await b.newPage({acceptDownloads:true,viewport:{width:512,height:512}})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-1300))})
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{const raf=requestAnimationFrame; window.requestAnimationFrame=f=>f.name==='render'?0:raf(f)})
  await page.goto(pathToFileURL(path.join(out,'Scene_7.html')).href+'#free',{timeout:120000})
  if(errors.length)throw Error(errors.join('\n'))
  await page.waitForFunction(()=>window.terrain!==undefined,null,{timeout:80000})
  const [downloaded,report]=await Promise.all([page.waitForEvent('download',{timeout:150000}),page.evaluate(snapshot)])
  const buffer=fs.readFileSync(await downloaded.path()),jsonLength=buffer.readUInt32LE(12),doc=JSON.parse(buffer.subarray(20,20+jsonLength))
  await downloaded.delete()
  if(buffer.readUInt32LE(8)!==buffer.length||buffer.length!==report[0]||doc.buffers[0].byteLength!==buffer.length-jsonLength-28)throw Error('Bad length')
  for(const v of doc.bufferViews)if(v.byteOffset%4||v.byteOffset+v.byteLength>doc.buffers[0].byteLength)throw Error('Invalid alignment')
  for(const a of doc.accessors)if(!Number.isInteger(a.count)||a.count===0)throw Error('Bad count')
  for(const im of doc.images){
   const view=doc.bufferViews[im.bufferView],start=buffer.byteOffset+jsonLength+28+view.byteOffset
   const magic=new Uint8Array(buffer.buffer,start,2)
   if(view.byteLength<64||(im.mimeType==='image/png'?(magic[0]!==137||magic[1]!==80):(magic[0]!==255||magic[1]!==216)))throw Error('Invalid image')
  }
  if(buffer.readUInt32LE(0)!==0x46546c67||buffer.readUInt32LE(4)!==2)throw Error('Invalid GLB header')
  for(const m of doc.meshes){
   const p=m.primitives[0],count=doc.accessors[p.attributes.POSITION].count
   for(const [semantic,index] of Object.entries(p.attributes)){
    const a=doc.accessors[index],v=doc.bufferViews[a.bufferView]
    if(semantic==='COLOR_0'&&a.count===count&&a.componentType===5121&&a.normalized&&a.type==='VEC4')continue
    if(a.count!==count||a.componentType!==5126)throw Error('Invalid vertex attributes: '+m.name)
    const values=new Float32Array(buffer.buffer,buffer.byteOffset+jsonLength+28+v.byteOffset,v.byteLength/4)
    if(!values.every(Number.isFinite))throw Error('Nonfinite attribute: '+m.name)
   }
   if(p.indices!==undefined){
    const a=doc.accessors[p.indices],v=doc.bufferViews[a.bufferView]
    const ArrayType=a.componentType===5125?Uint32Array:Uint16Array
    const indices=new ArrayType(buffer.buffer,buffer.byteOffset+jsonLength+28+v.byteOffset,a.count)
    if(a.count%3||indices.some(i=>i>=count))throw Error('Invalid indices: '+m.name)
   }
  }
  if(doc.nodes.some(n=>/Abyss|capsule|Atmosphere|Shaft|Dust/i.test(n.name)))throw Error('Editor-only nodes found')
  for(const n of doc.nodes)if(!n.matrix.every(Number.isFinite))throw Error('Invalid transform: '+n.name)
  for(const name of ['Crown trail','Spire basalt','Thorn wood','Bones | dusk runners','Veins']){
   if(!doc.meshes.some(m=>m.name===name))throw Error('Missing mesh '+name)
  }
  if(errors.length)throw Error(errors.join('\n'))
  fs.writeFileSync(path.join(out,'Scene_7.glb'),buffer)
  console.log('GLB verified [bytes, meshes, nodes, images]',report)
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(-800));process.exitCode=1})

