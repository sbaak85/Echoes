// Static glTF 2.0 snapshot. Mesh buffers, texture sources and still water are taken directly from the scene.
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
async function snapshot(){
 const T=await import('three')
 const {scene,renderer}=window.terrain
 scene.updateMatrixWorld(true)
 const doc={asset:{version:'2.0',generator:'Scene 05 | Echoes'},scene:0,scenes:[{name:'Sunken Lagoon',nodes:[]}],nodes:[],meshes:[],materials:[],textures:[],images:[],samplers:[{wrapS:33648,wrapT:33648,magFilter:9729,minFilter:9987}],buffers:[{byteLength:0}],bufferViews:[],accessors:[]}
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
  const b=Uint8Array.from(atob(image.toDataURL(image.width>1600&&!image.hasAlpha?'image/jpeg':'image/png',.97).split(',')[1]),c=>c.charCodeAt(0))
  const id=push(doc.textures,{sampler:0,source:push(doc.images,{bufferView:view(b),mimeType:image.width>1600&&!image.hasAlpha?'image/jpeg':'image/png'})})
  maps.set(image,id);return id
 }
 // Freeze the animated paths and water into world-aligned textures. Skipping
 // the camera-dependent planar reflection lets editors rotate the model.
 function bake(o,water){
  const box=new T.Box3().setFromObject(o),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3())
  const res=water?46:94,w=Math.ceil(size.x*res),h=Math.ceil(size.z*res)
  const camera=new T.OrthographicCamera(-size.x/2,size.x/2,size.z/2,-size.z/2,.05,65)
  camera.position.set(center.x,22,center.z)
  camera.up.set(0,0,-1);camera.lookAt(center)
  const target=new T.WebGLRenderTarget(w,h)
  target.texture.colorSpace=T.SRGBColorSpace
  const stage=new T.Scene(),surface=o.clone()
  surface.matrix.copy(o.matrixWorld);surface.matrixAutoUpdate=false
  const data=new Uint8Array(w*h*4)
  let depth
  if(water){
   // Measure the actual distance to submerged stone below the surface.
   // Geometry above water, the avatar, fish and billboard sprites are excluded.
   depth=new T.WebGLRenderTarget(w,h)
   const bed=new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:'varying float y; void main(){vec4 p=modelMatrix*vec4(position,1.);y=p.y;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:'varying float y; void main(){if(y>0.)discard;gl_FragColor=vec4(1.+y/12.,0.,0.,1.);}'
   })
   const bottom=new T.Scene()
   scene.traverseVisible(item=>{
    if(!item.isMesh||item.userData.capsule||item.isInstancedMesh||item.material.transparent||item.material.alphaTest||item.material.isShaderMaterial||item.geometry.attributes.bend)return
    const p=new T.Mesh(item.geometry,bed);p.matrix.copy(item.matrixWorld);p.matrixAutoUpdate=false;bottom.add(p)
   })
   renderer.setRenderTarget(depth);renderer.setClearColor(0,1)
   renderer.render(bottom,camera);bed.dispose()
   surface.material=new T.ShaderMaterial({
    uniforms:{bed:{value:depth.texture}},
    vertexShader:'varying vec2 p;varying vec2 st;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xz;gl_Position=projectionMatrix*viewMatrix*w;st=gl_Position.xy*.5+.5;}',
    fragmentShader:`
      uniform sampler2D bed;
      varying vec2 p,st;
      void main(){
        float d=12.*(1.-texture2D(bed,st).r);
        float reef=exp(-d*.42);
        vec2 q=p*vec2(6.,9.);
        q+=sin(q.yx*.75)*.44+cos(q.yx*.88)*.18;
        float caustic=pow(max(0.,1.-abs(sin(q.x)+cos(q.y))),8.);
        float fleck=pow(max(0.,sin(q.x*.41+q.y)*cos(q.x*1.7-q.y)),23.);
        vec3 c=mix(vec3(.002,.022,.064),vec3(.009,.54,.62),reef);
        c+=caustic*reef*vec3(.77,1.,.8)+fleck*vec3(.4,.64,.75);
        gl_FragColor=vec4(c,clamp(.932-.61*reef+caustic*reef*.32+fleck*.24,.22,1.));
        #include <colorspace_fragment>
      }`
   })
  }else{
   surface.material=o.material.clone()
   surface.material.onBeforeCompile=o.material.onBeforeCompile
   surface.material.blending=T.NoBlending
   stage.add(new T.HemisphereLight(0xffffff,0xffffff,Math.PI))
  }
  stage.add(surface);renderer.setRenderTarget(target);renderer.render(stage,camera)
  renderer.readRenderTargetPixels(target,0,0,w,h,data)
  renderer.setRenderTarget(null);target.dispose();surface.material.dispose();depth?.dispose()
  const cv=document.createElement('canvas');cv.width=w;cv.height=h
  // Render targets start at the bottom row. Invert v once in the exported UVs.
  cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data.buffer),w,h),0,0)
  const uv=[],pos=o.geometry.attributes.position,p=new T.Vector3()
  for(let i=0;i<pos.count;i++){
   p.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld)
   uv.push((p.x-box.min.x)/size.x,(box.max.z-p.z)/size.z)
  }
  return {cv,uv:new Float32Array(uv)}
 }
 function writeMesh(o){
  const mat=o.material,g=o.geometry,cache=g.uuid+mat.uuid
  if(prims.has(cache))return prims.get(cache)
  const water=o.name.startsWith("Lagoon •"),baked=water||o.name==="Windblown soil"?bake(o,water):null
  const key=baked?o:mat
  if(baked)baked.cv.hasAlpha=true
  let material=mats.get(key)
  if(material===undefined){
   let m=baked?{name:o.name,doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:water?.21:.88,baseColorTexture:{index:sampler(baked.cv)}},emissiveFactor:water?[.14,.32,.4]:[0,0,0],emissiveTexture:water?{index:sampler(baked.cv)}:undefined}:
    {name:o.name,doubleSided:mat.side===T.DoubleSide,pbrMetallicRoughness:{baseColorFactor:[...mat.color.toArray(),1],metallicFactor:mat.metalness||0,roughnessFactor:mat.roughness??.82}}
   if(mat.transparent)m.alphaMode='BLEND'
   if(mat.alphaTest){m.alphaMode='MASK';m.alphaCutoff=mat.alphaTest}
   if(!baked&&mat.map)m.pbrMetallicRoughness.baseColorTexture={index:sampler(mat.map.image)}
   if(mat.emissiveMap)m.emissiveTexture={index:sampler(mat.emissiveMap.image)}
   if(!baked&&mat.emissive)m.emissiveFactor=mat.emissive.toArray().map(a=>Math.min(1,a*mat.emissiveIntensity))
   if(mat.isMeshBasicMaterial)m.emissiveFactor=mat.color.toArray()
   material=push(doc.materials,m);mats.set(key,material)
  }
  const a=g.attributes
  let attributes={POSITION:attr(a.position.array,3,true)}
  if(a.normal){
   const n=new Float32Array(a.normal.array)
   for(let i=0;i<n.length;i+=3)if(!Math.hypot(n[i],n[i+1],n[i+2]))n[i+1]=1
   attributes.NORMAL=attr(n,3)
  }
  if(a.uv)attributes.TEXCOORD_0=attr(baked?baked.uv:a.uv.array.map((v,i)=>i%2?1-v:v),2)
  if(a.color)attributes.COLOR_0=attr(a.color.array.map(v=>Math.min(1,Math.max(0,v))),3)
  const id=push(doc.meshes,{name:o.name,primitives:[{attributes,indices:g.index?attr(g.index.array,1,false,true):undefined,material}]})
  prims.set(cache,id);return id
 }
 // Preserve the visible hierarchy and all shoal transforms. Instances share
 // one mesh in glTF rather than depending on the GPU instancing extension.
 let fish=0
 function writeNode(o,list){
  if(!o.visible||o.userData.capsule||o.name==='Atmosphere'||o.name==='Abyss'||o.isSprite)return
  const node={name:o.name,matrix:o.matrix.toArray()},children=[]
  if(o.isInstancedMesh){
   const instance=new T.Matrix4(),mesh=writeMesh(o)
   for(let i=0;i<o.count;i++){
    o.getMatrixAt(i,instance)
    children.push(push(doc.nodes,{name:o.name+' '+(i+1),mesh,matrix:instance.toArray()}))
   }
   if(o.name==='Silver shoals')fish+=o.count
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
 const link=document.createElement('a');link.download='Scene_5.glb';link.href=URL.createObjectURL(blob);link.click()
 return [total,doc.meshes.length,doc.nodes.length,doc.images.length,fish]
}
;(async()=>{
 const out=path.resolve(__dirname,'../../output/Scene_5_Lagoon')
 const errors=[]
 const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'
 const b=await chromium.launch({executablePath:fs.existsSync(chrome)?chrome:undefined,downloadsPath:out,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
  const page=await b.newPage({acceptDownloads:true,viewport:{width:512,height:512}})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-1300))})
  await page.addInitScript(()=>{const raf=requestAnimationFrame; window.requestAnimationFrame=f=>f.name==='render'?0:raf(f)})
  await page.goto(pathToFileURL(path.join(out,'Scene_5.html')).href+'#free',{timeout:120000})
  await page.waitForFunction(()=>window.terrain!==undefined,null,{timeout:80000})
  const pending=page.waitForEvent('download',{timeout:120000})
  const report=await page.evaluate(snapshot)
  const downloaded=await pending
  const buffer=fs.readFileSync(await downloaded.path()),jsonLength=buffer.readUInt32LE(12),doc=JSON.parse(buffer.subarray(20,20+jsonLength))
  await downloaded.delete()
  if(buffer.readUInt32LE(8)!==buffer.length||buffer.length!==report[0]||doc.buffers[0].byteLength!==buffer.length-jsonLength-28)throw Error('Bad length')
  for(const v of doc.bufferViews)if(v.byteOffset%4||v.byteOffset+v.byteLength>doc.buffers[0].byteLength)throw Error('Invalid alignment')
  for(const a of doc.accessors)if(!Number.isInteger(a.count)||a.count===0)throw Error('Bad count')
  for(const im of doc.images)if(doc.bufferViews[im.bufferView].byteLength<2000)throw Error('Empty image')
  if(buffer.readUInt32LE(0)!==0x46546c67||buffer.readUInt32LE(4)!==2)throw Error('Invalid GLB header')
  for(const m of doc.meshes){
   const p=m.primitives[0],count=doc.accessors[p.attributes.POSITION].count
   for(const index of Object.values(p.attributes)){
    const a=doc.accessors[index],v=doc.bufferViews[a.bufferView]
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
  const wet=doc.materials.find(m=>m.name.startsWith('Lagoon •'))
  if(wet?.alphaMode!=='BLEND'||!wet.pbrMetallicRoughness.baseColorTexture)throw Error('Missing lagoon material')
  if(doc.nodes.some(n=>/Abyss|capsule/i.test(n.name)))throw Error('Editor-only nodes found')
  if(!report[4]||doc.nodes.filter(n=>/^Silver shoals \d+$/.test(n.name)).length!==report[4])throw Error('Missing fish')
  if(errors.length)throw Error(errors.join('\n'))
  fs.writeFileSync(path.join(out,'Scene_5.glb'),buffer)
  console.log('GLB verified [bytes, meshes, nodes, images, fish]',report)
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(-800));process.exitCode=1})
