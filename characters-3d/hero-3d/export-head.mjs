// 把素模的頭（含頸部上段、頭髮、眼球）匯出成 JSON，給 Sbaak 的建模管線使用。
// 用法：node export-head.mjs  → ../sbaak-3d/mh-head.json
import {registerHooks} from 'node:module';
import fs from 'node:fs';
registerHooks({resolve(s,c,n){return s==='three'?{url:new URL('./vendor/three.module.js',import.meta.url).href,shortCircuit:true}:n(s,c)}});
globalThis.self=globalThis;
const {loadHero,buildHero,BONES}=await import('./hero.mjs');
await loadHero(JSON.parse(fs.readFileSync(new URL('./mh/hero-mh.json',import.meta.url),'utf8')));

// 使用者在素模頁面上的設定（2026-12-14）
const shape=JSON.parse(fs.readFileSync(new URL('./presets/export-head.json',import.meta.url),'utf8'));
const r=buildHero(shape);
const H=BONES.indexOf('Head'),Nk=BONES.indexOf('Neck');
const {chin,skullTop}=r.stats;
const out={chin,skullTop,headJoint:r.rest[H].toArray(),neckJoint:r.rest[Nk].toArray(),parts:[]};

function take(geo,keep,kind){
  const P=geo.attributes.position.array,C=geo.attributes.color.array,I=geo.index.array,si=geo.attributes.skinIndex.array,sw=geo.attributes.skinWeight.array;
  const ok=new Uint8Array(P.length/3);
  for(let a=0;a<ok.length;a++)ok[a]=keep(a,P,si,sw)?1:0;
  const map=new Map(),pos=[],col=[],idx=[];
  for(let f=0;f<I.length;f+=3){
    const v=[I[f],I[f+1],I[f+2]];
    if(!v.every(x=>ok[x]))continue;
    for(const x of v){
      if(!map.has(x)){map.set(x,pos.length/3);pos.push(P[x*3],P[x*3+1],P[x*3+2]);col.push(C[x*3],C[x*3+1],C[x*3+2])}
      idx.push(map.get(x));
    }
  }
  out.parts.push({kind,pos:pos.map(v=>+v.toFixed(5)),col:col.map(v=>+v.toFixed(3)),idx});
  return idx.length/3;
}
// 頭與頸：頭／頸骨權重夠高、且在下巴以下 9 公分以內
const wHN=(a,si,sw)=>{let w=0;for(let m=0;m<4;m++)if(si[a*4+m]===H||si[a*4+m]===Nk)w+=sw[a*4+m];return w};
const nBody=take(r.geos.body,(a,P,si,sw)=>wHN(a,si,sw)>.25&&P[a*3+1]>chin-.09,'body');
const nEye=take(r.geos.eye,()=>true,'eye');
fs.writeFileSync(new URL('../sbaak-3d/mh-head.json',import.meta.url),JSON.stringify(out));
console.log({chin,skullTop,headLen:skullTop-chin,bodyTris:nBody,eyeTris:nEye});
