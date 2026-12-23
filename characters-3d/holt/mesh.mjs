import * as T from '../sbaak-3d/vendor/three.core.js'
import {bones,joints,clips} from '../sbaak-3d/rig.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {deflateSync,crc32} from 'node:zlib'
export const V=(...p)=>new T.Vector3(...p),pi=Math.PI,tau=2*pi,cl=x=>Math.min(1,Math.max(0,x)),mix=(a,b,t)=>a+(b-a)*t
const scale=.950
let seed=34256
export const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const buffers=new Map()
const palette={
 Profile:[0xf8f6f6,3,.68],Blend:[0xfffaff,0,.66],Face:[0xfffaff,0,.66],Mouth:[0x321216,null,.98],Iris:[0xffffff,0,.32],Skin:[0xc58e72],Hair:[0xded8d4,2,.79],Ash:[0x978c85],Espresso:[0x271c1a],Glint:[0xfff9df],
 Shell:[0xf7f6f4,1,.78,0,0],Cargo:[0xfffbf7,1,.86,0,1],Leather:[0xe2d9d4,1,.52,0,2],Canvas:[0xd5cfc9,1,.83,0,3],Shirt:[0xb0aebb,1,.82,0,1],Boot:[0xaba7a7,1,.54,0,2],
 Strap:[0xa69d92,1,.77,0,3],Rubber:[0x211c1d],Webbing:[0x3d3430],Seam:[0x312621],Thread:[0x988163],Edge:[0x6b584a],Alloy:[0x847768,null,.35,.62],Rivet:[0xb3a387,null,.3,.65],Insignia:[0xc3ab81],Black:[0x151214]
}
export function bind(y,chain){
 let name=chain[0]
 for(const [h,r,b] of chain.slice(1)){
  if(y>=h+r)return name
  if(y>h-r)return [name,b,(h+r-y)/(2*r)]
  name=b
 }
 return name
}
export const torso=y=>bind(y,['Chest',[1420,76,'Spine1'],[1260,80,'Spine'],[1100,65,'Hips']])
// Fit the whole head in bind space, including the eye shells, UV overlay and hair.
// Give the jaw and temples more breadth without spreading the eyes as much.
function cranialFit(x,y,z){
 const ease=t=>cl(t)**2*(3-2*cl(t))
 const neck=ease((y-1570)/84),skull=ease((y-1640)/77)
 const side=ease((Math.abs(x)-30)/39)
 const jaw=ease((y-1648)/40)*(1-ease((y-1715)/54))
 const width=.055*neck+.06*skull*side+jaw*(.017+.023*side)
 const depth=neck*(.021+.031*ease((48-z)/86))
 return [x*(1+width),y+.013*Math.max(0,y-1655),z+(z-21)*depth]
}
// Holt's resting arm. Coordinates are in final millimetres, after the coat
// slope and character scale. Apply the same fit to the mesh and bind pivots.
const armPart=/^(Left|Right)(Arm|ForeArm|Hand|Thumb|Index|Middle|Ring|Pinky)/
function fitArm(p,n){
 const s=Math.sign(p.x),y=p.y
 let dx=0,dy=0
 // Ease the ends of each segment, leaving the joint folds and watch rigid.
 function lengthen(top,bottom,down,out){
  const t=cl((top-y)/(top-bottom)),edge=.14
  const v=Math.min(t,1-t,edge)/edge
  const u=(t<edge?t*v/2:t>1-edge?1-edge-(1-t)*v/2:t-edge/2)/(1-edge)
  const slope=v/((1-edge)*(top-bottom))
  p.x+=s*out*u
  p.y-=down*u
  dx-=s*out*slope
  dy+=down*slope
 }
 lengthen(1450,1205,40,4)
 lengthen(1180,1012,40,8)
 lengthen(963,820,10,0)
 // Inverse transpose for the Y stretch and the lateral shear over the pouch.
 if(n && (dy||dx)){
  n.y=(n.y-dx*n.x)/(1+dy)
  n.normalize()
 }
 return p
}
export function emit(name,bone,p,idx,uv=[],colors=[],normals){
 const b=buffers.get(name)||{p:[],n:[],uv:[],col:[],j:[],w:[],indices:[]}
 buffers.set(name,b)
 const q=palette[name][4]
 if(!normals){
  let geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(idx);geo.computeVertexNormals()
  normals=geo.attributes.normal.array
 }
 const ids=[...new Set(idx)],remap=new Map()
 for(const i of ids){
  remap.set(i,b.p.length/3)
  let [x,y,z]=p.slice(3*i,3*i+3)
  const w=typeof bone==='function'?bone(y,x,z):bone
  let [a,d,t]=typeof w==='string'?[w,'Root',0]:w
  let n=V().fromArray(normals,3*i).normalize()
  if(a==='Head'||a==='Neck'||d==='Neck'){
   const [X,Y,Z]=cranialFit(x,y,z)
   // Inverse transpose of the local deformation to keep the shading continuous.
   const h=.05,[dx]=cranialFit(x+h,y,z),[yx,dy,yz]=cranialFit(x,y+h,z)
   const dz=cranialFit(x,y,z+h)[2]
   n.x*=h/(dx-X);n.z*=h/(dz-Z)
   n.y=(h*n.y-(yx-X)*n.x-(yz-Z)*n.z)/(dy-Y)
   n.normalize()
   x=X;y=Y;z=Z
  }
  const shoulder=cl((y-1240)/278)*cl((1680-y)/88)*cl((Math.abs(x)-87)/167)*(1-.94*cl((z-99)/52)*cl((1510-y)/58))
  const slope=shoulder*(41+5*Math.sign(x))
  if(shoulder>0&&Math.abs(x)<254){
   n.x+=Math.sign(x)*n.y*cl(shoulder*4)*.23
   n.normalize()
  }
  const point=V(x*(1-.049*shoulder)*scale,(y-slope-13*cl((y-1632)/70))*scale,(z+9*shoulder)*scale)
  if(armPart.test(a))fitArm(point,n)
  b.p.push(point.x*.001,point.y*.001,point.z*.001)
  if(n.lengthSq()<.1)n.y=1
  b.n.push(...n.toArray())
  let u=uv[i*2]||0,v=uv[i*2+1]||0
  if(q!=null){u=.016+.466*u+.5*(q%2);v=.016+.466*v+.5*Math.floor(q/2)}
  b.uv.push(u,v)
  let c=colors[i]??1;b.col.push(...(Array.isArray(c)?c:[c,c,c]).map(cl))
  if(joints[a]==null||joints[d]==null)throw Error('Joint '+a)
  b.j.push(joints[a],joints[d],0,0);b.w.push(1-t,t,0,0)
 }
 for(let i of idx)b.indices.push(remap.get(i))
}
export function grid(mat,bone,n,m,point,flip=false){
 const p=[],idx=[],uv=[],co=[]
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  const u=i/n,v=j/m,[x,y,z,a=u,b=1-v,c=1]=point(u,v,i,j)
  p.push(x,y,z);uv.push(a,b);co.push(c)
  let k=j*(n+1)+i
  if(i&&j)idx.push(...(flip?[k-n-2,k-1,k,k-n-2,k,k-n-1]:[k-n-2,k-n-1,k,k-n-2,k,k-1]))
 }
 emit(mat,bone,p,idx,uv,co)
}
export function geo(mat,bone,g){
 emit(mat,bone,Array.from(g.attributes.position.array),g.index?g.index.array:Array.from({length:g.attributes.position.count},(_,i)=>i),g.attributes.uv.array,[],g.attributes.normal.array)
}
export function oval(mat,bone,x,y,z,a,b,c,rz=0){
 geo(mat,bone,new T.SphereGeometry(1,a<8?10:20,a<8?7:14).scale(a,b,c).rotateZ(rz).translate(x,y,z))
}
export function tube(mat,bone,pts,r=1.5,seg=7){
 const path=new T.CatmullRomCurve3(pts.map(p=>V(...p)))
 geo(mat,bone,new T.TubeGeometry(path,Math.max(5,pts.length*3),r,seg,false))
}
// Linear glTF roughness (green). Coordinates match the front projection
// atlas. Bake at export so other renderers see the same finish as the viewer.
function faceFinish(){
 const size=512,stride=size*3+1,rows=Buffer.alloc(size*stride)
 const soft=t=>cl(t)**2*(3-2*cl(t))
 const bell=t=>Math.exp(-t*t)
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const x=(i+.5)*1254/size-652,y=(j+.5)*1254/size
  const d=y-931+4*bell((Math.abs(x)-49)/35)
  const lips=soft((127-Math.abs(x))/44)
  const beard=soft((y-795)/100)
  const nose=bell(x/69)*bell((y-741)/82)
  const crease=bell(d/6)
  const r=.66+.095*beard-.09*nose+lips*(.22*crease-.24*bell((d-21)/16)-.15*bell((d+14)/11))
  const p=j*stride+1+i*3
  rows[p]=255;rows[p+1]=Math.round(255*cl(r))
 }
 const uint=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
 function chunk(name,data){
  const bytes=Buffer.concat([Buffer.from(name),data])
  return Buffer.concat([uint(data.length),bytes,uint(crc32(bytes))])
 }
 const header=Buffer.concat([uint(size),uint(size),Buffer.from([8,2,0,0,0])])
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
   chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))])
}
export function writeModel() {
  const gltf={asset:{version:'2.0',generator:'Echoes Beyond • Holt rig study / Three.js'},
    scene:0,scenes:[{name:'Holt',nodes:[0,bones.length]}],nodes:[],meshes:[{name:'Holt • Field scout',primitives:[]}],
    skins:[],animations:[],materials:[],images:[],textures:[],bufferViews:[],accessors:[],buffers:[]};
  const chunks=[];
  let offset=0;
  function view(bytes,target) {
    const index=gltf.bufferViews.length;
    gltf.bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.byteLength,target});
    const pad=(4-bytes.byteLength%4)%4;
    chunks.push(bytes,Buffer.alloc(pad));
    offset+=bytes.byteLength+pad;
    return index;
  }
  function add(values,type,componentType=5126,range=false,target) {
    const ctor=componentType===5126?Float32Array:componentType===5123?Uint16Array:Uint32Array;
    const array=new ctor(values);
    const size=({SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16})[type];
    if (array.length%size || !array.every(Number.isFinite)) throw Error('Malformed '+type);
    const accessor={bufferView:view(Buffer.from(array.buffer),target),componentType,type,count:array.length/size};
    if (range) {
      accessor.min=Array(size).fill(Infinity);
      accessor.max=Array(size).fill(-Infinity);
      for (let i=0;i<array.length;i++) {
        const axis=i%size;
        accessor.min[axis]=Math.min(accessor.min[axis],array[i]);
        accessor.max[axis]=Math.max(accessor.max[axis],array[i]);
      }
    }
    gltf.accessors.push(accessor);
    return gltf.accessors.length-1;
  }
  for(const p of ['face-v7.png','cloth.png','../sbaak-3d/sbaak-hair-v3.png','profile.png']){
    gltf.textures.push({source:gltf.images.length})
    gltf.images.push({bufferView:view(readFileSync(new URL(p,import.meta.url))),mimeType:'image/png'})
  }
  const finish=gltf.textures.length
  gltf.textures.push({source:gltf.images.length})
  gltf.images.push({name:'Face roughness',bufferView:view(faceFinish()),mimeType:'image/png'})
  for(const [name,b] of buffers){
    const [hex,atlas,roughnessFactor=.8,metallicFactor=0]=palette[name]
    const pbr={baseColorFactor:[...new T.Color(hex).toArray(),1],roughnessFactor,metallicFactor}
    if(atlas!=null)pbr.baseColorTexture={index:atlas}
    if(name==='Face'||name==='Blend'){
      pbr.roughnessFactor=1
      pbr.metallicRoughnessTexture={index:finish}
    }
    const material=gltf.materials.push({name,doubleSided:true,pbrMetallicRoughness:pbr,...(name==='Blend'?{alphaMode:'BLEND'}:{})})-1
    const attributes={}
    for (const [key,field,type] of [['POSITION','p','VEC3'],['NORMAL','n','VEC3'],['TEXCOORD_0','uv','VEC2'],['COLOR_0','col',name==='Blend'?'VEC4':'VEC3'],['JOINTS_0','j','VEC4'],['WEIGHTS_0','w','VEC4']])
      attributes[key]=add(b[field],type,key==='JOINTS_0'?5123:5126,key==='POSITION',34962)
    if(b.indices.some(i=>i<0||i>=b.p.length/3)) throw Error(name)
    const indices=add(b.indices,'SCALAR',b.p.length/3>65535?5125:5123,false,34963)
    gltf.meshes[0].primitives.push({attributes,indices,material})
  }
  const inverseBind=[];
  // Retain the original scale for the clip generator's foot contact solve.
  // Fit only the exported bind pivots, leaving motion data independent.
  for(const b of bones)b.position.multiplyScalar(scale);
  const rest=bones.map(b=>{
    const p=b.position.clone()
    return armPart.test(b.name)?fitArm(p.multiplyScalar(1000)).multiplyScalar(.001):p
  })
  for (const [i,b] of bones.entries()) {
    const position=rest[i].clone();
    if (b.parent) position.sub(rest[joints[b.parent]]);
    const children=bones.filter(c=>c.parent===b.name).map(c=>joints[c.name]);
    gltf.nodes.push({name:b.name,translation:position.toArray(),children:children.length?children:undefined});
    inverseBind.push(...new T.Matrix4().makeTranslation(rest[i].clone().negate()).toArray());
  }
  gltf.skins.push({name:'Holt armature',joints:bones.map((_,i)=>i),skeleton:0,inverseBindMatrices:add(inverseBind,'MAT4')});
  gltf.nodes.push({name:'Holt_mesh',mesh:0,skin:0});
  for (const clip of clips().filter(c=>c.name==="Idle")) {
    const input=add(clip.times,'SCALAR',5126,true);
    const samplers=[],channels=[];
    for (const {node,path,values} of clip.channels) {
      const output=add(path==='translation'?values.map(x=>x*scale):values,path==='rotation'?'VEC4':'VEC3');
      channels.push({sampler:samplers.length,target:{node,path}});
      samplers.push({input,output,interpolation:'LINEAR'});
    }
    gltf.animations.push({name:clip.name,channels,samplers});
  }
  gltf.buffers=[{byteLength:offset}];
  let json=Buffer.from(JSON.stringify(gltf));
  json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
  const u32=val=>Buffer.from(new Uint32Array([val]).buffer);
  const glb=Buffer.concat([Buffer.from('glTF'),u32(2),u32(28+offset+json.length),u32(json.length),
    Buffer.from('JSON'),json,u32(offset),u32(0x004e4942),...chunks]);
  writeFileSync(new URL('../../output/characters-3d/holt/Holt.glb',import.meta.url),glb);
  console.log({bytes:glb.length,joints:bones.length,triangles:[...buffers.values()].reduce((sum,b)=>sum+b.indices.length/3,0),animations:gltf.animations.map(a=>a.name)});
}




