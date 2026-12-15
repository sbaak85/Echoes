import * as T from './vendor/three.core.js';
import { readFileSync,writeFileSync } from 'node:fs';
import { point,bones,joints,clips } from './rig.mjs';

export const sat = x => Math.max(0,Math.min(x,1));
export const mix = (a,b,k) => a + (b-a) * k;
const signedPow = (n,p) => Math.sign(n)*Math.pow(Math.abs(n),p);
export const tex = (mat,u,v) => [mat,u/1280,v/1616];
export const F = (u,v)=>tex(0,u,v), S = (u,v)=>tex(1,u,v), B = (u,v)=>tex(2,u,v);
export const swatch = (mat,u,v,w,h) => (p,area)=>tex(mat,u+w*(area===1?p.q:p.a),v+h*p.t);
export const solid = color => () => [color,0,0];
export function weights(y, chain) {
  let start = chain[0];
  for (const [center,radius,next] of chain.slice(1)) {
    if (y < center-radius) return start;
    if (y < center+radius) return [start,next,sat((y-center+radius)/(radius*2))];
    start = next;
  }
  return start;
}
const buffers = new Map();
const materials = [
  ['Sbaak • front',0],['Sbaak • profile',1],['Sbaak • back',2],
  ['Blackened brass','#ab8852',.54],['Waxed seam','#493629'],['Boot welt','#251d19'],
  ['Hair shadow','#21170f'],['Leather piping','#705238'],['Gunmetal','#71645a',.42],
  ['Glove leather','#392f29'],['Weathered canvas','#6a604f'],['Sbaak • neck',3],['Sbaak • portrait',6],['Ithaca twill',4],['Ithaca equipment',5],['Charcoal','#252b34'],['Orange piping','#e68430'],['Brushed steel','#87949e',.45],['Sbaak • face',6],['Sbaak • hair',7]
];
function vertex(data, p, normal, uv) {
  const i=data.positions.length/3;
  data.positions.push(...p.position.toArray());
  data.normal.push(...normal);
  data.uv.push(uv[1],uv[2]);
  const shade = p.shade ?? 1;
  data.colors.push(shade,shade,shade,p.alpha??1);
  const [a,b,k]=typeof p.bone==='string' ? [p.bone,'Root',0] : p.bone;
  if (joints[a]===undefined || joints[b]===undefined) throw new Error('Undefined joint '+[a,b]);
  data.joints.push(joints[a],joints[b],0,0);
  data.weights.push(1-k,k,0,0);
  return i;
}
let group='';
export function equipment(name){group=name}
function getData(material) {
  material=group+':'+material;
  if (!buffers.has(material)) buffers.set(material,{ positions:[],normal:[],uv:[],colors:[],joints:[],weights:[],indices:[] });
  return buffers.get(material);
}
// Keep the same vertex normals along UV and material seams.
export function surface(rows, uv, zones, closedRows=false,open=false) {
  const n=rows[0].length;
  const grid = rows.flat();
  const indices=[];
  const faces=[];
  for (let i=0;i<rows.length-(closedRows?0:1);i++) for (let j=0;j<n-(open?1:0);j++) {
    const next=(j+1)%n, below=(i+1)%rows.length*n;
    const a=i*n+j, b=i*n+next, c=below+j, d=below+next;
    const zone=zones(j,n);
    indices.push(a,c,b,b,c,d);
    faces.push([[a,c,b,b,c,d],zone]);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(grid.flatMap(p=>p.position.toArray()),3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const memo=new Map();
  for (const [corners,zone] of faces) for (const index of corners) {
    const key=zone*grid.length+index;
    if (!memo.has(key)) {
      const p=grid[index];
      const value=uv(p,zone);
      const data=getData(value[0]);
      const normal=new T.Vector3().fromBufferAttribute(geo.attributes.normal,index);
      if (!normal.lengthSq()) normal.set(0,1,0);
      memo.set(key,[data,vertex(data,p,normal.toArray(),value)]);
    }
    const [data,local]=memo.get(key);
    data.indices.push(local);
  }
}
// Each row is the location and pair of radii of a cross section in the drawing's pixel units.
export function loft(profiles,bone,uv,options={}) {
  const {n=24,power=1,sideAt=.65,shape,shade=1} = options;
  const rows=profiles.map(([y,x,z,rx,rz],i)=>{
    const t=(y-profiles[0][0])/(profiles.at(-1)[0]-profiles[0][0]);
    return Array.from({length:n},(_,j)=>{
      const angle=2*Math.PI*j/n;
      const a=signedPow(Math.sin(angle),power),q=signedPow(Math.cos(angle),power);
      const p={x:x+a*rx,y,z:z+rz*q,rx,rz,a,q,t,angle,i,shade};
      if (shape) shape(p);
      p.bone=typeof bone==='function'?bone(p):bone;
      const joint=Array.isArray(p.bone)?p.bone[0]:p.bone;
      p.position=point(p.x,p.y,p.z,options.space??joint);
      return p;
    });
  });
  const zone=(j,n)=>{
    if(options.seamSide)return j<n*(options.seamSide>0?.75:.25)?2:1;
    if (options.wrap) return j<n/2?0:1;
    const front=Math.cos((j+.5)*2*Math.PI/n);
    return front > sideAt ? 0 : front < -sideAt ? 2 : 1;
  };
  surface(rows,uv,zone);
}
export function box([x,y,z],[width,height,depth],bone,map,options={}) {
  const rx=width/2, rz=depth/2;
  const top=y-height/2, end=y+height/2;
  const bevel=Math.min(height*.16,rx*.38,rz*.65,7);
  const profiles=[[top,x,z,.1,.1],[top+.06,x,z,rx-bevel,rz-bevel],[top+bevel,x,z,rx,rz],
    [end-bevel,x,z,rx,rz],[end-.06,x,z,rx-bevel,rz-bevel],[end,x,z,.1,.1]];
  const [mat,u,v,w,h]=Array.isArray(map)?map:[];
  const uv=typeof map==='function'?map:(p,zone)=>tex(mat,u+(.5+(zone===1?p.q*.38:p.a*.49))*w,v+(.02+.96*p.t)*h);
  loft(profiles,bone,uv,{power:.34,n:16,...options});
}
export function oval([x,y,z],[rx,ry,rz],bone,uv,options={}) {
  const rows=Array.from({length:11},(_,i)=>{
    const a=(i/10-.5)*Math.PI*.998;
    return [y+ry*Math.sin(a),x,z,rx*Math.cos(a),rz*Math.cos(a)];
  });
  loft(rows,bone,uv,{n:16,...options});
}
export function cable(path,radius,bone,material,steps=12,closed=false) {
  const curve=new T.CatmullRomCurve3(path.map(([x,y,z])=>new T.Vector3(x,-y,z)),closed);
  const tube=new T.TubeGeometry(curve,steps,radius,7,closed);
  const data=getData(material);
  const first=data.positions.length/3;
  for (let i=0;i<tube.attributes.position.count;i++) {
    const {x,y,z}=new T.Vector3().fromBufferAttribute(tube.attributes.position,i);
    const p={x,y:-y,z};
    p.bone=typeof bone==='function'?bone(p):bone;
    p.position=point(p.x,p.y,p.z,Array.isArray(p.bone)?p.bone[0]:p.bone);
    const normal=new T.Vector3().fromBufferAttribute(tube.attributes.normal,i);
    vertex(data,p,normal.toArray(),[material,0,0]);
  }
  for (const index of tube.index.array) data.indices.push(index+first);
}

export function writeModel() {
  const gltf={asset:{version:'2.0',generator:'Echoes Beyond • Sbaak rig study / Three.js'},
    scene:0,scenes:[{name:'Sbaak',nodes:[0,bones.length]}],nodes:[],meshes:[{name:'Sbaak • Ithaca engineer',primitives:[]}],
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
  for (const file of ['05_S_Front','03_E_Right','01_N_Back','neck','workwear-v2','workgear','sbaak-face-v2','sbaak-hair-v3']) {
    const path=['neck','workwear-v2','workgear','sbaak-face-v2','sbaak-hair-v3'].includes(file)?'./'+file+'.png':'./reference/'+file+'.png';
    const bytes=readFileSync(new URL(path,import.meta.url));
    gltf.textures.push({source:gltf.images.length});
    gltf.images.push({bufferView:view(bytes),name:file,mimeType:'image/png'});
  }
  for (const [name,material,metallic=0] of materials) {
    const rgb=typeof material==='string'?new T.Color(material).toArray():null;
    const tint=material===4?[.95,1.12,1.14,1]:material===3?[.607,.70,.925,1]:[.7,.7,.7,1];
    const albedo=rgb?{baseColorFactor:[...rgb,1]}:{baseColorTexture:{index:material},baseColorFactor:tint};
    const emission=material===3?[.056,.073,.107]:[.29,.29,.29];
    gltf.materials.push({name,alphaMode:name==='Sbaak • portrait'?'BLEND':'OPAQUE',pbrMetallicRoughness:{...albedo,roughnessFactor:metallic?.55:.89,metallicFactor:metallic},
      ...(!rgb?{emissiveTexture:{index:material},emissiveFactor:emission}:{})});
  }
  for (const [key,data] of buffers) {
    const [piece,id]=key.split(':');
    let material=Number(id);
    if(piece){
      const mat=structuredClone(gltf.materials[material]);
      mat.name=piece+':'+mat.name;
      if(piece==='pack' && [13,14].includes(material)){
        const factor=material===13?[.65,.39,.215]:[.68,.73,.78];
        mat.pbrMetallicRoughness.baseColorFactor=[...factor,1];
        mat.emissiveFactor=factor.map(v=>v*.22);
      }
      material=gltf.materials.push(mat)-1;
    }
    const attributes={};
    for (const [key,field,type] of [['POSITION','positions','VEC3'],['NORMAL','normal','VEC3'],['TEXCOORD_0','uv','VEC2'],['COLOR_0','colors','VEC4'],['JOINTS_0','joints','VEC4'],['WEIGHTS_0','weights','VEC4']]) {
      attributes[key]=add(data[field],type,key==='JOINTS_0'?5123:5126,key==='POSITION',34962);
    }
    const indices=add(data.indices,'SCALAR',data.positions.length/3>65535?5125:5123,false,34963);
    gltf.meshes[0].primitives.push({attributes,indices,material});
  }
  const inverseBind=[];
  for (const b of bones) {
    const position=b.position.clone();
    if (b.parent) position.sub(bones[joints[b.parent]].position);
    const children=bones.filter(c=>c.parent===b.name).map(c=>joints[c.name]);
    gltf.nodes.push({name:b.name,translation:position.toArray(),children:children.length?children:undefined});
    inverseBind.push(...new T.Matrix4().makeTranslation(b.position.clone().negate()).toArray());
  }
  gltf.skins.push({name:'Sbaak armature',joints:bones.map((_,i)=>i),skeleton:0,inverseBindMatrices:add(inverseBind,'MAT4')});
  gltf.nodes.push({name:'Sbaak_mesh',mesh:0,skin:0});
  for (const clip of clips()) {
    const input=add(clip.times,'SCALAR',5126,true);
    const samplers=[],channels=[];
    for (const {node,path,values} of clip.channels) {
      const output=add(values,path==='rotation'?'VEC4':'VEC3');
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
  writeFileSync(new URL('./Sbaak-work.glb',import.meta.url),glb);
  console.log({bytes:glb.length,joints:bones.length,triangles:[...buffers.values()].reduce((sum,b)=>sum+b.indices.length/3,0),animations:gltf.animations.map(a=>a.name)});
}
