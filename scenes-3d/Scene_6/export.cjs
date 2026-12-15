// Static glTF 2.0 snapshot. Mesh buffers, texture sources and still water are taken directly from the scene.
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
async function snapshot(){
 const T=await import('three')
 const {scene,camera,renderer,time}=window.terrain
 const doc={asset:{version:'2.0',generator:'Scene 06 | Echoes'},scene:0,scenes:[{name:'Twin Falls',nodes:[]}],nodes:[],meshes:[],materials:[],textures:[],images:[],samplers:[{wrapS:33648,wrapT:33648,magFilter:9729,minFilter:9987}],buffers:[{byteLength:0}],bufferViews:[],accessors:[]}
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
  const o={bufferView:view(a,index?34963:34962),componentType:a instanceof Float32Array?5126:a instanceof Uint32Array?5125:5123,count,type:w===1?'SCALAR':'VEC'+w}
  if(bounds){
   o.min=[Infinity,Infinity,Infinity];o.max=[-Infinity,-Infinity,-Infinity]
   for(let i=0;i<a.length;i++){let t=i%3;o.min[t]=Math.min(o.min[t],a[i]);o.max[t]=Math.max(o.max[t],a[i])}
  }
  return push(doc.accessors,o)
 }
 const maps=new Map(),mats=new Map(),prims=new Map()
 function sampler(image){
  if(maps.has(image))return maps.get(image)
  const b=Uint8Array.from(atob(image.toDataURL(image.width>1600?'image/jpeg':'image/png',.97).split(',')[1]),c=>c.charCodeAt(0))
  const id=push(doc.textures,{sampler:0,source:push(doc.images,{bufferView:view(b),mimeType:image.width>1600?'image/jpeg':'image/png'})})
  maps.set(image,id);return id
 }
 function bake(o){
  let [nx,ny]=o.geometry.userData.dims
  const w=768,h=ny<80?384:1024
  let g=o.geometry.clone(),uv=[]
  for(let i=0;i<=ny;i++)for(let j=0;j<=nx;j++)uv.push(j/nx,i/ny)
  g.setAttribute('bakeUv',new T.Float32BufferAttribute(uv,2))
  let mat=o.material.clone()
  mat.vertexShader='attribute vec2 bakeUv;\n'+mat.vertexShader.replace('projectionMatrix*modelViewMatrix*vec4(pos,1.)','vec4(bakeUv*2.-1.,0.,1.)')
  mat.transparent=false;mat.blending=T.NoBlending
  let plane=new T.Mesh(g,mat),target=new T.WebGLRenderTarget(w,h)
  target.texture.colorSpace=T.SRGBColorSpace
  plane.frustumCulled=false
  let stage=new T.Scene();stage.add(plane)
  renderer.setRenderTarget(target);renderer.render(stage,camera)
  let data=new Uint8Array(w*h*4)
  renderer.readRenderTargetPixels(target,0,0,w,h,data)
  renderer.setRenderTarget(null);target.dispose();mat.dispose();g.dispose()
  let cv=document.createElement('canvas');cv.width=w;cv.height=h
  cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data.buffer),w,h),0,0)
  return {cv,uv:new Float32Array(uv)}
 }
 function writeMesh(o){
  const mat=o.material,g=o.geometry,cache=g.uuid+mat.uuid
  if(prims.has(cache))return prims.get(cache)
  const water=mat.isShaderMaterial?bake(o):null
  let material=mats.get(mat)
  if(material===undefined){
   let m=water?{name:o.name,doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.25,baseColorTexture:{index:sampler(water.cv)}},emissiveFactor:[.4,.5,.6],emissiveTexture:{index:sampler(water.cv)}}:
    {name:o.name,doubleSided:mat.side===T.DoubleSide,pbrMetallicRoughness:{baseColorFactor:[...mat.color.toArray(),1],metallicFactor:mat.metalness||0,roughnessFactor:mat.roughness??.82}}
   if(mat.transparent)m.alphaMode='BLEND'
   if(mat.alphaTest){m.alphaMode='MASK';m.alphaCutoff=mat.alphaTest}
   if(mat.map)m.pbrMetallicRoughness.baseColorTexture={index:sampler(mat.map.image)}
   if(mat.emissiveMap)m.emissiveTexture={index:sampler(mat.emissiveMap.image)}
   if(mat.emissive)m.emissiveFactor=mat.emissive.toArray().map(a=>Math.min(1,a*mat.emissiveIntensity))
   if(mat.isMeshBasicMaterial)m.emissiveFactor=mat.color.toArray()
   material=push(doc.materials,m);mats.set(mat,material)
  }
  const a=g.attributes
  let attributes={POSITION:attr(a.position.array,3,true)}
  if(a.normal){
   const n=new Float32Array(a.normal.array)
   for(let i=0;i<n.length;i+=3)if(!Math.hypot(n[i],n[i+1],n[i+2]))n[i+1]=1
   attributes.NORMAL=attr(n,3)
  }
  if(a.uv)attributes.TEXCOORD_0=attr(water?water.uv:a.uv.array.map((v,i)=>i%2?1-v:v),2)
  if(a.color)attributes.COLOR_0=attr(a.color.array.map(v=>Math.min(1,Math.max(0,v))),3)
  const id=push(doc.meshes,{name:o.name,primitives:[{attributes,indices:g.index?attr(g.index.array,1,false,true):undefined,material}]})
  prims.set(cache,id);return id
 }
 for(let o of scene.children){
  if(!o.isGroup||o.name==='Atmosphere')continue
  let children=[]
  for(let item of o.children)if(item.isMesh){
   item.updateMatrix()
   children.push(push(doc.nodes,{name:item.name,mesh:writeMesh(item),matrix:item.matrix.toArray()}))
  }
  if(children.length)doc.scenes[0].nodes.push(push(doc.nodes,{name:o.name,children}))
 }
 doc.buffers[0].byteLength=len
 const enc=new TextEncoder(),json=enc.encode(JSON.stringify(doc)),size=Math.ceil(json.length/4)*4,total=28+size+len
 const header=new Uint32Array([0x46546c67,2,total,size,0x4e4f534a]),bin=new Uint32Array([len,0x004e4942])
 const blob=new Blob([header,json,' '.repeat(size-json.length),bin,...blocks],{type:'model/gltf-binary'})
 const link=document.createElement('a');link.download='Scene_6.glb';link.href=URL.createObjectURL(blob);link.click()
 return [total,doc.meshes.length,doc.nodes.length,doc.images.length]
}
;(async()=>{
 const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
  const page=await b.newPage({acceptDownloads:true,viewport:{width:512,height:512}})
  page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(-1300))})
  await page.addInitScript(()=>{const raf=requestAnimationFrame; window.requestAnimationFrame=f=>f.name==='render'?0:raf(f)})
  await page.goto(pathToFileURL(path.resolve('Scene_6.html')).href,{timeout:120000})
  await page.waitForFunction(()=>window.terrain!==undefined,null,{timeout:80000})
  const pending=page.waitForEvent('download',{timeout:120000})
  const report=await page.evaluate(snapshot)
  await (await pending).saveAs(path.resolve('Scene_6.glb'))
  const buffer=fs.readFileSync('Scene_6.glb'),jsonLength=buffer.readUInt32LE(12),doc=JSON.parse(buffer.subarray(20,20+jsonLength))
  if(buffer.readUInt32LE(8)!==buffer.length||buffer.length!==report[0]||doc.buffers[0].byteLength!==buffer.length-jsonLength-28)throw Error('Bad length')
  for(const v of doc.bufferViews)if(v.byteOffset%4||v.byteOffset+v.byteLength>doc.buffers[0].byteLength)throw Error('Invalid alignment')
  for(const a of doc.accessors)if(!Number.isInteger(a.count)||a.count===0)throw Error('Bad count')
  for(const im of doc.images)if(doc.bufferViews[im.bufferView].byteLength<2000)throw Error('Empty image')
  console.log('GLB verified',report)
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(-800));process.exitCode=1})
