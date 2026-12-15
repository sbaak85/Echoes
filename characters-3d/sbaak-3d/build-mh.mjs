// Sbaak「素模頭」版本：以目前的 work-*.mjs 為基礎，只把頭換成素模（MakeHuman）的頭。
// 不修改 work-* 原始檔；輸出 mh-*.mjs、Sbaak-mh.glb、mh.html。
// 用法（在 output/sbaak-3d 下）：node build-mh.mjs
import {readFileSync,writeFileSync} from 'node:fs';
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
const write=(f,s)=>writeFileSync(new URL(f,import.meta.url),s);
const must=(s,a,b)=>{if(!s.includes(a))throw Error('找不到：'+a.slice(0,60));return s.replace(a,b)};

const SKIN='#b08670',HAIR='#2b1f17';
let m=read('work-mesh.mjs');
// 脖子改成與素模頭相同的純色皮膚（保留名稱，比例調整會依名稱辨識脖子）
m=must(m,"['Sbaak • neck',3]",`['Sbaak • neck','${SKIN}']`);
m=must(m,"['Sbaak • hair',7]",`['Sbaak • hair',7],['MH • skin','${SKIN}'],['MH • hair','${HAIR}'],['MH • eye','#ffffff']`);
m=must(m,'Sbaak-work.glb','Sbaak-mh.glb');
m=must(m,'export function writeModel() {',`export const materialIndex=name=>{const i=materials.findIndex(x=>x[0]===name);if(i<0)throw Error(name);return i};
export const materialPositions=id=>buffers.get(':'+id)?.positions??[];
export function rawMesh(material,pos,nrm,idx,boneAt,rgb){
  const data=getData(material),first=data.positions.length/3;
  for(let i=0;i<pos.length/3;i++){
    const p={position:new T.Vector3(pos[i*3],pos[i*3+1],pos[i*3+2]),bone:boneAt(i)};
    vertex(data,p,[nrm[i*3],nrm[i*3+1],nrm[i*3+2]],[material,0,0]);
    if(rgb)data.colors.splice(data.colors.length-4,3,rgb[i*3],rgb[i*3+1],rgb[i*3+2]);
  }
  for(const x of idx)data.indices.push(x+first);
}
export function writeModel() {`);
// 純色皮膚／頭髮補上與手繪貼圖相近的自發光；脖子去掉原本配合貼圖的烘焙陰影
m=must(m,'  for (const [key,data] of buffers) {',`  for(const mat of gltf.materials)if(['Sbaak • neck','MH • skin','MH • hair'].includes(mat.name)){
    const c=mat.pbrMetallicRoughness.baseColorFactor;mat.emissiveFactor=c.slice(0,3).map(v=>v*.30);mat.pbrMetallicRoughness.roughnessFactor=.8;
  }
  gltf.materials[materialIndex('Sbaak • hair')].doubleSided=true;
  buffers.get(':'+materialIndex('Sbaak • neck')).colors.forEach((c,i,a)=>{if(i%4!==3)a[i]=1});
  for (const [key,data] of buffers) {`);
write('mh-mesh.mjs',m);

let l=must(read('work-limbs.mjs'),"'./work-mesh.mjs'","'./mh-mesh.mjs'");
write('mh-limbs.mjs',l);

let b=read('work-body.mjs');
b=must(b,"'./work-mesh.mjs'","'./mh-mesh.mjs'");
b=must(b,"'./work-limbs.mjs'","'./mh-limbs.mjs'");
b=must(b,'\nhead();\n','\nmhHead();\n');
write('mh-body.mjs',"import {mhHead} from './mh-head.mjs';\n"+b);

await import('./mh-body.mjs');
// 單檔可攜版（內嵌模型）
let port=read('work-portable.mjs');
for(const [a,z] of [['Sbaak-work.glb','Sbaak-mh.glb'],["rewrite('work-viewer.mjs')","rewrite('mh-viewer.mjs')"],["'./Sbaak-work.glb'","'./Sbaak-mh.glb'"],["read('work.html')","read('mh.html')"],['src="./work-viewer.mjs"','src="./mh-viewer.mjs"'],['Sbaak-workwear.html','Sbaak-mh-head.html']])port=port.split(a).join(z);
write('mh-portable.mjs',port);
// 之後執行：node --experimental-vm-modules mh-portable.mjs
