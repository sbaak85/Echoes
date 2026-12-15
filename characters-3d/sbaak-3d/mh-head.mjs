// 把素模（MakeHuman）的頭換到 Sbaak 身上。
// 頭部資料由 ../hero-3d/export-head.mjs 匯出成 mh-head.json。
// 頸部下段套合到 Sbaak 原本的脖子表面，讓兩者在衣領內無縫相接。
import * as T from './vendor/three.core.js';
import {readFileSync} from 'node:fs';
import {rawMesh,materialPositions,materialIndex,weights} from './mh-mesh.mjs';
import {point} from './rig.mjs';
import {mhHair,anglesOf,inHair} from './mh-hair.mjs';
import {jaw,headLength,unit} from './leg-fit.mjs';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=x=>Math.max(0,Math.min(1,x)),lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};

export function mhHead(){
  const D=JSON.parse(readFileSync(new URL('./mh-head.json',import.meta.url),'utf8'));
  const chinW=jaw*unit,skullW=(403-226)*headLength/192*unit;
  const s=skullW/(D.skullTop-D.chin);

  // ── Sbaak 脖子的截面表（世界座標）──
  const np=materialPositions(materialIndex('Sbaak • neck'));
  const byY=new Map();
  for(let i=0;i<np.length;i+=3){const k=Math.round(np[i+1]*1e5);if(!byY.has(k))byY.set(k,[]);byY.get(k).push([np[i],np[i+2]])}
  const rings=[...byY.entries()].map(([k,pts])=>{
    let cx=0,cz=0;for(const [x,z] of pts){cx+=x;cz+=z}cx/=pts.length;cz/=pts.length;
    const smp=pts.map(([x,z])=>[Math.atan2(x-cx,z-cz),Math.hypot(x-cx,z-cz)]).sort((a,b)=>a[0]-b[0]);
    let zmin=Infinity,zmax=-Infinity;for(const [x,z] of pts){zmin=Math.min(zmin,z);zmax=Math.max(zmax,z)}
    return {y:k/1e5,cx,cz,smp,zmid:(zmin+zmax)/2};
  }).sort((a,b)=>a.y-b.y);
  const radiusAt=(ring,th)=>{
    const S=ring.smp,n=S.length;
    for(let i=0;i<n;i++){const a=S[i],b=S[(i+1)%n];let ta=a[0],tb=b[0];if(i===n-1)tb+=Math.PI*2;
      let t=th;if(t<ta)t+=Math.PI*2;if(t>=ta&&t<=tb)return lerp(a[1],b[1],(t-ta)/Math.max(tb-ta,1e-9))}
    return S[0][1];
  };
  const neckAt=(y,th)=>{
    if(y<rings[0].y||y>rings.at(-1).y)return null;
    let i=0;while(rings[i+1].y<y)i++;
    const A=rings[i],B=rings[i+1],t=(y-A.y)/(B.y-A.y);
    return {cx:lerp(A.cx,B.cx,t),cz:lerp(A.cz,B.cz,t),zmid:lerp(A.zmid,B.zmid,t),R:lerp(radiusAt(A,th),radiusAt(B,th),t)};
  };

  // ── 對齊：下巴對下巴、頭長相同；前後以下巴下 3 公分的脖子中心對齊 ──
  const body=D.parts.find(p=>p.kind==='body'),eye=D.parts.find(p=>p.kind==='eye');
  let zmin=Infinity,zmax=-Infinity;
  for(let i=0;i<body.pos.length;i+=3){const [x,y,z]=body.pos.slice(i,i+3);if(y<D.chin-.02&&y>D.chin-.045){zmin=Math.min(zmin,z);zmax=Math.max(zmax,z)}}
  const ref=neckAt(chinW-.032*s,0);
  const dz=ref.zmid-(zmin+zmax)/2*s;
  const tf=(x,y,z)=>V(x*s,chinW+(y-D.chin)*s,z*s+dz);

  // ── 頸部套合：越往下越貼近 Sbaak 的脖子（前面低、後面高，配合衣領）──
  const band=th=>{const fr=Math.pow((1+Math.cos(th))/2,1.3);const full=chinW+lerp(-.004,-.050,fr);return {full,start:full+.025,cut:full-.014}};
  const N=body.pos.length/3,P=[],keepV=new Uint8Array(N);
  for(let i=0;i<N;i++){
    const q=tf(body.pos[i*3],body.pos[i*3+1],body.pos[i*3+2]);
    const nk=neckAt(q.y,0);
    if(nk){
      const th=Math.atan2(q.x-nk.cx,q.z-nk.cz),b=band(th),wIn=smooth(b.start,b.full,q.y);
      // 往外撐：素模脖子比 Sbaak 細，下巴以下就撐到 Sbaak 脖子的粗細（只撐不縮，下顎保持原形）
      const wOut=smooth(chinW+.015,chinW-.012,q.y);
      const f=neckAt(q.y,th),d=V(q.x-f.cx,0,q.z-f.cz),r=d.length();
      // 衣領兩側：素模斜方肌比脖子寬很多的頂點直接收進脖子裡，避免從衣領露出尖角
      const wTrap=r>f.R+.005?smooth(chinW+.006,chinW-.008,q.y):0;
      const w=r<f.R+.0008?Math.max(wIn,wOut):Math.max(wIn,wTrap);
      if(w>0&&r>1e-6){const nr=lerp(r,f.R+.0008,w);q.x=f.cx+d.x/r*nr;q.z=f.cz+d.z/r*nr}
      keepV[i]=q.y>b.cut?1:0;
    }else keepV[i]=q.y>chinW?1:0;
    P.push(q);
  }
  const tris=[];for(let f=0;f<body.idx.length;f+=3){const v=body.idx.slice(f,f+3);if(v.every(x=>keepV[x]))tris.push(...v)}
  // 法線用整顆頭一起算，切成皮膚／頭髮兩個材質後接縫才不會出現折痕
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P.flatMap(p=>p.toArray()),3));g.setIndex(tris);g.computeVertexNormals();
  const NR=g.attributes.normal.array;

  // 骨架權重：沿用 Sbaak 脖子的綁定（以美術座標高度換算）
  const artY=y=>{let lo=150,hi=480;for(let k=0;k<40;k++){const m=(lo+hi)/2;if(point(0,m,0,'Neck').y>y)lo=m;else hi=m}return (lo+hi)/2};
  const boneOf=y=>weights(artY(y),['Head',[329,27,'Neck'],[388,30,'Chest']]);
  // 顏色是線性空間：頭髮偏紅棕（r>b），素模工作服偏藍（b>r）→ 工作服當成皮膚（藏在衣領內）
  // 頭皮：三個頂點都在新髮型的髮際線內才算頭皮（深色），邊緣一律是皮膚、交給髮束蓋住
  const scalp=v=>v.every(i=>{const [a,b]=anglesOf(body.pos[i*3],body.pos[i*3+1],body.pos[i*3+2]);return inHair(a,b,1)});
  for(const [name,want] of [['MH • skin',false],['MH • hair',true]]){
    const map=new Map(),pos=[],nrm=[],idx=[],bone=[];
    for(let f=0;f<tris.length;f+=3){
      const v=tris.slice(f,f+3),hair=scalp(v);
      if(hair!==want)continue;
      for(const x of v){
        if(!map.has(x)){map.set(x,pos.length/3);pos.push(...P[x].toArray());nrm.push(NR[x*3],NR[x*3+1],NR[x*3+2]);bone.push(boneOf(P[x].y))}
        idx.push(map.get(x));
      }
    }
    rawMesh(materialIndex(name),pos,nrm,idx,i=>bone[i]);
  }
  // 眼球
  const ep=[],ec=[];for(let i=0;i<eye.pos.length;i+=3)ep.push(...tf(eye.pos[i],eye.pos[i+1],eye.pos[i+2]).toArray());
  const eg=new T.BufferGeometry();eg.setAttribute('position',new T.Float32BufferAttribute(ep,3));eg.setIndex(eye.idx);eg.computeVertexNormals();
  rawMesh(materialIndex('MH • eye'),ep,[...eg.attributes.normal.array],eye.idx,()=>'Head',eye.col);
  const hairTris=mhHair({pos:body.pos,idx:body.idx,tf,boneOf});
  console.log('MH head',{scale:+s.toFixed(4),dz:+dz.toFixed(4),tris:tris.length/3,eyeTris:eye.idx.length/3,hairTris});
}
