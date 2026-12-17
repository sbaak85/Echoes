// Static glTF 2.0 snapshot, adapted from Scene_5_Lagoon. All resources are embedded.
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url')
const runtime=path.join(require('node:os').homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
const {chromium}=require(require.resolve('playwright',{paths:[__dirname,runtime]}))
async function snapshot(){
 const T=await import('three')
 const {scene,renderer}=window.terrain
 scene.updateMatrixWorld(true)
 const doc={asset:{version:'2.0',generator:'Scene 04 | Echoes'},scene:0,scenes:[{name:'沉水石庭 | The Drowned Court',nodes:[]}],nodes:[],meshes:[],materials:[],textures:[],images:[],samplers:[],buffers:[{byteLength:0}],bufferViews:[],accessors:[]}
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
 // Project the actual shoreline and submerged masonry into a depth map.
 // The caustics are static in GLB and independent of the angle of view.
 function bakeWater(o){
  const box=new T.Box3().setFromObject(o),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3())
  const res=46,w=Math.ceil(size.x*res),h=Math.ceil(size.z*res)
  const camera=new T.OrthographicCamera(-size.x/2,size.x/2,size.z/2,-size.z/2,.05,65)
  camera.position.set(center.x,22,center.z)
  camera.up.set(0,0,-1);camera.lookAt(center)
  const target=new T.WebGLRenderTarget(w,h)
  target.texture.colorSpace=T.SRGBColorSpace
  const stage=new T.Scene(),surface=o.clone()
  surface.matrix.copy(o.matrixWorld);surface.matrixAutoUpdate=false
  const data=new Uint8Array(w*h*4)
  const depth=new T.WebGLRenderTarget(w,h)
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
   blending:T.NoBlending,transparent:true,
   uniforms:{bed:{value:depth.texture}},
   vertexShader:'varying vec2 p;varying vec2 st;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xz;gl_Position=projectionMatrix*viewMatrix*w;st=gl_Position.xy*.5+.5;}',
   fragmentShader:`
     uniform sampler2D bed;
     varying vec2 p,st;
     // Freeze the refracted cell boundaries of the real time water.
     float caustics(vec2 q){
       q+=.17*sin(q.yx*2.4)+.08*cos(q.yx*4.3);
       vec2 grid=floor(q),f=fract(q),pair=vec2(6.);
       for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){
         vec2 o=vec2(float(i),float(j)),k=grid+o;
         vec2 phase=fract(sin(vec2(dot(k,vec2(48.1,15.7)),dot(k,vec2(27.3,41.2))))*4375.67);
         vec2 v=o+.5+.29*sin(phase*6.283)-f;
         float d=dot(v,v);
         pair=vec2(min(d,pair.x),min(max(d,pair.x),pair.y));
       }
       return exp((pair.x-pair.y)*17.);
     }
     void main(){
       float d=12.*(1.-texture2D(bed,st).r);
       float reef=exp(-d*.42);
       vec2 q=vec2(p.x-p.y,p.x+p.y)*vec2(3.,13.);
       q+=sin(q.yx*.75)*.44+cos(q.yx*.88)*.18;
       vec2 edge=abs(p-vec2(-10.,1.));
       float garden=1.-smoothstep(3.7,4.1,max(edge.x,edge.y));
       float caustic=caustics(p*2.1)*(1.-garden*.72);
       float fleck=pow(max(0.,sin(q.x*.41+q.y)*cos(q.x*1.7-q.y)),23.);
       vec3 c=mix(vec3(.002,.022,.064),vec3(.009,.56,.56),reef)-vec3(0.,.08,.18)*garden*reef;
       c+=vec3(0.,.36,.75)*exp(-dot(edge,edge)*.74);
       c+=caustic*reef*vec3(.77,1.,.8)+fleck*vec3(.4,.64,.75);
       gl_FragColor=vec4(c,clamp(.955-.61*reef+caustic*reef*.32+fleck*.24-.2*garden,.15,1.));
       #include <colorspace_fragment>
     }`
  })
  stage.add(surface);renderer.setRenderTarget(target);renderer.render(stage,camera)
  renderer.readRenderTargetPixels(target,0,0,w,h,data)
  renderer.setRenderTarget(null);target.dispose();surface.material.dispose();depth.dispose()
  const cv=document.createElement('canvas');cv.width=w;cv.height=h
  // Render targets start at the bottom row. Invert v once in the exported UVs.
  cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data.buffer),w,h),0,0)
  const uv=[],pos=o.geometry.attributes.position,p=new T.Vector3()
  for(let i=0;i<pos.count;i++){
   p.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld)
   uv.push((p.x-box.min.x)/size.x,(box.max.z-p.z)/size.z)
  }
  return {texture:{image:cv,hasAlpha:true},uv:new Float32Array(uv)}
 }
 // Keep the spirit luminous in viewers that cannot run the scene's animated shaders.
 // Latitude bands wrap without a seam and converge at the poles.
 function spiritSurface(){
  const cv=document.createElement('canvas');cv.width=512;cv.height=256
  const ctx=cv.getContext('2d'),im=ctx.createImageData(cv.width,cv.height)
  for(let y=0;y<cv.height;y++)for(let x=0;x<cv.width;x++){
   const phi=(x+.5)*Math.PI/256,lat=(y+.5)*Math.PI/256
   const u=Math.cos(lat),v=Math.sin(lat)*Math.cos(phi),w=Math.sin(lat)*Math.sin(phi)
   const vein=Math.sin(10*u+3.2*v+2.5*Math.sin(3*w-4*u))
   const core=Math.pow(1-Math.abs(vein),5)
   const light=.5+.5*Math.sin(3*u-4.1*v+1.3*w)
   im.data.set([40+115*core+77*light,166+70*core+47*light,255,255],(y*cv.width+x)*4)
  }
  ctx.putImageData(im,0,0)
  return {index:sampler({image:cv,wrapS:T.RepeatWrapping})}
 }
 function writeMesh(o){
  const mat=o.material,g=o.geometry,cache=g.uuid+mat.uuid
  if(prims.has(cache))return prims.get(cache)
  const baked=o.name.startsWith('Lagoon •')?bakeWater(o):null
  const key=baked?o:mat
  let material=mats.get(key)
  if(material===undefined){
   const color=c=>c.toArray().map(v=>Math.min(1,Math.max(0,v)))
   const m={name:o.name,doubleSided:!!baked||mat.side===T.DoubleSide,pbrMetallicRoughness:{
    baseColorFactor:baked?[1,1,1,1]:[...color(mat.color),mat.opacity],metallicFactor:mat.metalness||0,roughnessFactor:baked?.21:mat.roughness??.82}}
   if(mat.transparent||baked)m.alphaMode='BLEND'
   if(mat.alphaTest){m.alphaMode='MASK';m.alphaCutoff=mat.alphaTest}
   if(mat.map)m.pbrMetallicRoughness.baseColorTexture={index:sampler(mat.map)}
   if(mat.emissiveMap)m.emissiveTexture={index:sampler(mat.emissiveMap)}
   if(mat.emissive)m.emissiveFactor=color(mat.emissive.clone().multiplyScalar(mat.emissiveIntensity))
   if(baked){
    m.emissiveTexture=m.pbrMetallicRoughness.baseColorTexture={index:sampler(baked.texture)}
    m.emissiveFactor=[.15,.4,.56]
   }else if(o.name==='Spirit orb'){
    m.emissiveTexture=spiritSurface()
    m.emissiveFactor=[.74,1,1]
    m.pbrMetallicRoughness.baseColorFactor=[.005,.11,.24,1]
    m.alphaMode='OPAQUE'
   }else if(o.name==='Drowned mosaic'){
    m.emissiveTexture=m.pbrMetallicRoughness.baseColorTexture
    m.emissiveFactor=[.22,.29,.25]
   }else if(mat.isMeshBasicMaterial){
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
  if(baked)attributes.TEXCOORD_0=attr(baked.uv,2)
  else if(a.uv&&(mat.map||mat.emissiveMap||o.name==='Spirit orb')){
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
 let fish=0
 function writeNode(o,list){
  if(!o.visible||o.userData.capsule||o.name==='Atmosphere'||o.name==='Abyss'||o.isSprite||o.isPoints||o.isLine)return
  if(o.isMesh&&!o.name.startsWith('Lagoon •')&&(o.material.isShaderMaterial||o.material.blending===T.AdditiveBlending))return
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
 const link=document.createElement('a');link.download='Scene_4.glb';link.href=URL.createObjectURL(blob);link.click()
 return [total,doc.meshes.length,doc.nodes.length,doc.images.length,fish]
}
;(async()=>{
 const out=path.resolve(__dirname,'../../output/Scene_4_Grove')
 const errors=[]
 const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'
 const b=await chromium.launch({executablePath:fs.existsSync(chrome)?chrome:undefined,downloadsPath:out,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
  const page=await b.newPage({acceptDownloads:true,viewport:{width:512,height:512}})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-1300))})
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{const raf=requestAnimationFrame; window.requestAnimationFrame=f=>f.name==='render'?0:raf(f)})
  await page.goto(pathToFileURL(path.join(out,'Scene_4.html')).href+'#free',{timeout:120000})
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
  const wet=doc.materials.find(m=>m.name.startsWith('Lagoon •'))
  if(wet?.alphaMode!=='BLEND'||!wet.pbrMetallicRoughness.baseColorTexture)throw Error('Missing lagoon material')
  if(doc.nodes.some(n=>/Abyss|capsule|Atmosphere|Shaft|Dust/i.test(n.name)))throw Error('Editor-only nodes found')
  for(const n of doc.nodes)if(!n.matrix.every(Number.isFinite))throw Error('Invalid transform: '+n.name)
  for(const name of ['Drowned mosaic','Island • soil','Spirit orb']){
   const m=doc.materials.find(m=>m.name===name)
   if(!m||!(name==='Spirit orb'?m.emissiveTexture:m.pbrMetallicRoughness.baseColorTexture))throw Error('Missing material: '+name)
  }
  if(!report[4]||doc.nodes.filter(n=>/^Silver shoals \d+$/.test(n.name)).length!==report[4])throw Error('Missing fish')
  if(errors.length)throw Error(errors.join('\n'))
  fs.writeFileSync(path.join(out,'Scene_4.glb'),buffer)
  console.log('GLB verified [bytes, meshes, nodes, images, fish]',report)
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(-800));process.exitCode=1})
