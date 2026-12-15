// MakeHuman 基礎網格前處理（Node 執行，一次性）
// 1. 解析 base.obj 的 body 群組、骨架關節、權重、體型變形
// 2. 移除會被靴子蓋住的腳掌
// 3. 以 QEM 半邊收縮減面（保留原頂點，體型變形可直接套用），臉部權重較低
// 輸出 hero-mh.json
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here=path.dirname(fileURLToPath(import.meta.url)), raw=path.join(here,'raw');
const TARGET_TRIS=+(process.argv[2]??8400);

// ───────── 讀取網格 ─────────
const P=[];const quads=[];let g='';
const eyeV={L:new Set(),R:new Set()};
for(const l of fs.readFileSync(path.join(raw,'base.obj'),'utf8').split('\n')){
  if(l.startsWith('v ')){const a=l.trim().split(/\s+/);P.push(+a[1],+a[2],+a[3]);}
  else if(l.startsWith('g '))g=l.slice(2).trim();
  else if(l.startsWith('f ')){
    const idx=l.trim().split(/\s+/).slice(1).map(s=>parseInt(s)-1);
    if(g==='body')quads.push(idx);
    else if(g==='helper-l-eye')idx.forEach(i=>eyeV.L.add(i));
    else if(g==='helper-r-eye')idx.forEach(i=>eyeV.R.add(i));
  }
}
const NV=P.length/3;
const pos=i=>[P[i*3],P[i*3+1],P[i*3+2]];

// ───────── 骨架與權重（163 根對應到 17 根）─────────
export const BONES=['Hips','Spine','Chest','Neck','Head','LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand','LeftUpLeg','LeftLeg','LeftFoot','RightUpLeg','RightLeg','RightFoot'];
const bi=Object.fromEntries(BONES.map((n,i)=>[n,i]));
function mapBone(n){
  const s=n.endsWith('.L')?'Left':n.endsWith('.R')?'Right':'';
  if(/^(root|pelvis|spine05)/.test(n))return 'Hips';
  if(/^spine0[34]/.test(n))return 'Spine';
  if(/^(spine0[12]|breast|clavicle)/.test(n))return 'Chest';
  if(/^neck/.test(n))return 'Neck';
  if(/^(shoulder01|upperarm)/.test(n))return s+'Arm';
  if(/^lowerarm/.test(n))return s+'ForeArm';
  if(/^(wrist|metacarpal|finger)/.test(n))return s+'Hand';
  if(/^upperleg/.test(n))return s+'UpLeg';
  if(/^lowerleg/.test(n))return s+'Leg';
  if(/^(foot|toe)/.test(n))return s+'Foot';
  return 'Head';
}
const sk=JSON.parse(fs.readFileSync(path.join(raw,'default.mhskel'),'utf8'));
const mhw=JSON.parse(fs.readFileSync(path.join(raw,'default_weights.mhw'),'utf8')).weights;
const W=Array.from({length:NV},()=>new Float32Array(17));
for(const [bone,list] of Object.entries(mhw)){const b=bi[mapBone(bone)];for(const [i,w] of list)if(i<NV)W[i][b]+=w;}
const joint=name=>{const ids=sk.joints[name];const c=[0,0,0];for(const i of ids){const p=pos(i);c[0]+=p[0];c[1]+=p[1];c[2]+=p[2]}return c.map(v=>v/ids.length)};
const JOINTS={
  Hips:['upperleg01.L____head','upperleg01.R____head'],Spine:['spine04____head'],Chest:['spine02____head'],Neck:['neck01____head'],Head:['head____head'],
  LeftArm:['upperarm01.L____head'],LeftForeArm:['lowerarm01.L____head'],LeftHand:['wrist.L____head'],
  RightArm:['upperarm01.R____head'],RightForeArm:['lowerarm01.R____head'],RightHand:['wrist.R____head'],
  LeftUpLeg:['upperleg01.L____head'],LeftLeg:['lowerleg01.L____head'],LeftFoot:['foot.L____head'],
  RightUpLeg:['upperleg01.R____head'],RightLeg:['lowerleg01.R____head'],RightFoot:['foot.R____head'],
  LeftToe:['toe3-1.L____head'],RightToe:['toe3-1.R____head'],LeftFinger:['finger3-1.L____head'],RightFinger:['finger3-1.R____head'],
  HeadTop:['head____tail'],
};
const jointIdx={};for(const [k,names] of Object.entries(JOINTS))jointIdx[k]=names.map(n=>sk.joints[n]);
const J=k=>{const cs=JOINTS[k].map(joint);return cs[0].map((_,a)=>cs.reduce((s,c)=>s+c[a],0)/cs.length)};

// ───────── 三角化並移除靴內腳掌 ─────────
const bodyMinY=Math.min(...quads.flat().map(i=>P[i*3+1])), bodyMaxY=Math.max(...quads.flat().map(i=>P[i*3+1]));
const unit=(bodyMaxY-bodyMinY)/1.85;           // 1 公尺在原始單位中的長度
const ankleY=(J('LeftFoot')[1]+J('RightFoot')[1])/2;
const cutY=ankleY+.055*unit;
const dist=(a,b)=>Math.hypot(P[a*3]-P[b*3],P[a*3+1]-P[b*3+1],P[a*3+2]-P[b*3+2]);
let tris=[];
for(const q of quads){
  const t=q.length===4?(dist(q[0],q[2])<dist(q[1],q[3])?[[q[0],q[1],q[2]],[q[0],q[2],q[3]]]:[[q[0],q[1],q[3]],[q[1],q[2],q[3]]]):[q];
  for(const f of t){if(f.every(i=>P[i*3+1]<cutY))continue;tris.push(f)}
}
const before=tris.length;

// ───────── 區域權重：臉部可以減更多 ─────────
const headJ=J('Head'),hips=J('Hips');
const regionCost=new Float32Array(NV).fill(1);
for(let i=0;i<NV;i++){
  const w=W[i],head=w[bi.Head],hand=w[bi.LeftHand]+w[bi.RightHand];
  const front=P[i*3+2]>headJ[2]+.02*unit;
  if(head>.5)regionCost[i]=front?+(process.argv[3]??9):2;
  else if(hand>.5)regionCost[i]=.9;
}

// ───────── QEM 半邊收縮 ─────────
function decimate(tris,target){
  const F=tris.map(t=>t.slice()),alive=new Uint8Array(F.length).fill(1);
  const vf=Array.from({length:NV},()=>new Set());
  F.forEach((t,fi)=>t.forEach(v=>vf[v].add(fi)));
  const Q=Array.from({length:NV},()=>new Float64Array(10));
  const plane=t=>{const [a,b,c]=t.map(pos);const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
    let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const L=Math.hypot(...n)||1e-12;n=n.map(x=>x/L);return [n,-(n[0]*a[0]+n[1]*a[1]+n[2]*a[2]),L/2]};
  const addQ=(q,n,d,w)=>{const [a,b,c]=n;q[0]+=w*a*a;q[1]+=w*a*b;q[2]+=w*a*c;q[3]+=w*a*d;q[4]+=w*b*b;q[5]+=w*b*c;q[6]+=w*b*d;q[7]+=w*c*c;q[8]+=w*c*d;q[9]+=w*d*d};
  F.forEach(t=>{const [n,d,A]=plane(t);t.forEach(v=>addQ(Q[v],n,d,A))});
  // 邊界邊（腳踝切口、眼眶）加上垂直平面，避免邊界被吃掉
  const edgeCount=new Map(),key=(a,b)=>a<b?a*NV+b:b*NV+a;
  F.forEach(t=>{for(let k=0;k<3;k++){const e=key(t[k],t[(k+1)%3]);edgeCount.set(e,(edgeCount.get(e)||0)+1)}});
  const border=new Uint8Array(NV);
  F.forEach(t=>{const [n]=plane(t);for(let k=0;k<3;k++){const a=t[k],b=t[(k+1)%3];if(edgeCount.get(key(a,b))===1){border[a]=border[b]=1;
    const pa=pos(a),pb=pos(b),e=[pb[0]-pa[0],pb[1]-pa[1],pb[2]-pa[2]];let m=[e[1]*n[2]-e[2]*n[1],e[2]*n[0]-e[0]*n[2],e[0]*n[1]-e[1]*n[0]];const L=Math.hypot(...m)||1e-12;m=m.map(x=>x/L);
    const d=-(m[0]*pa[0]+m[1]*pa[1]+m[2]*pa[2]);addQ(Q[a],m,d,1e3*L*L);addQ(Q[b],m,d,1e3*L*L)}}});
  const qerr=(q,p)=>{const [x,y,z]=p;return q[0]*x*x+2*q[1]*x*y+2*q[2]*x*z+2*q[3]*x+q[4]*y*y+2*q[5]*y*z+2*q[6]*y+q[7]*z*z+2*q[8]*z+q[9]};
  const nbr=v=>{const s=new Set();for(const f of vf[v])for(const u of F[f])if(u!==v)s.add(u);return s};
  const ver=new Uint32Array(NV),gone=new Uint8Array(NV);
  // 二元堆積
  const heap=[];const push=e=>{heap.push(e);let i=heap.length-1;while(i>0){const p=(i-1)>>1;if(heap[p][0]<=heap[i][0])break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p}};
  const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let i=0;for(;;){const l=2*i+1,r=l+1;let m=i;if(l<heap.length&&heap[l][0]<heap[m][0])m=l;if(r<heap.length&&heap[r][0]<heap[m][0])m=r;if(m===i)break;[heap[m],heap[i]]=[heap[i],heap[m]];i=m}}return top};
  const avgEdge=(()=>{let s=0,n=0;F.forEach(t=>{s+=dist(t[0],t[1]);n++});return s/n})();
  function best(u){
    if(gone[u]||border[u])return;
    let bc=Infinity,bv=-1;const q=new Float64Array(10);
    for(const v of nbr(u)){
      for(let k=0;k<10;k++)q[k]=Q[u][k]+Q[v][k];
      const e=dist(u,v)/avgEdge;
      const c=(qerr(q,pos(v))+1e-4*e*e*unit*unit*.0001)*(regionCost[u]+regionCost[v])/2;
      if(c<bc){bc=c;bv=v}
    }
    if(bv>=0)push([bc,u,bv,ver[u]]);
  }
  for(let v=0;v<NV;v++)if(vf[v].size)best(v);
  let count=F.length;
  const norm=(t,sub,rep)=>{const [a,b,c]=t.map(x=>pos(x===sub?rep:x));const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const L=Math.hypot(...n);return L<1e-14?null:n.map(x=>x/L)};
  while(count>target&&heap.length){
    const [,u,v,vv]=pop();
    if(gone[u]||gone[v]||vv!==ver[u])continue;
    const nu=nbr(u);if(!nu.has(v)){best(u);continue}
    // 連結條件：共同鄰點恰為 2 個（共用兩個三角形）
    const nv=nbr(v);let common=0;for(const x of nu)if(nv.has(x))common++;
    if(common!==2){ver[u]++;continue}
    // 翻面檢查
    let ok=true;
    for(const f of vf[u]){const t=F[f];if(t.includes(v))continue;const n0=norm(t,-1,-1),n1=norm(t,u,v);if(!n1||!n0||n0[0]*n1[0]+n0[1]*n1[1]+n0[2]*n1[2]<.35){ok=false;break}}
    if(!ok){ver[u]++;continue}
    for(const f of [...vf[u]]){
      const t=F[f];
      if(t.includes(v)){alive[f]=0;count--;for(const x of t)vf[x].delete(f);continue}
      t[t.indexOf(u)]=v;vf[v].add(f);
    }
    vf[u].clear();gone[u]=1;
    for(let k=0;k<10;k++)Q[v][k]+=Q[u][k];
    for(const x of [v,...nbr(v)]){ver[x]++;best(x)}
  }
  return F.filter((_,i)=>alive[i]);
}
const faceTri=t=>t.filter(f=>f.every(v=>W[v][bi.Head]>.5&&P[v*3+2]>headJ[2]+.02*unit)).length;
const t0=Date.now();
const out=decimate(tris,TARGET_TRIS);
console.log(`body tris ${before} -> ${out.length} (${Date.now()-t0} ms)  face ${faceTri(tris)} -> ${faceTri(out)}`);

// ───────── 體型變形 ─────────
const keepIdx=i=>i<15329||(i>=18003&&i<18723);   // 去掉 tights/hair 輔助頂點
const targets={};
for(const f of fs.readdirSync(raw).filter(f=>f.endsWith('.target'))){
  const ids=[],ds=[];
  for(const l of fs.readFileSync(path.join(raw,f),'utf8').split('\n')){
    if(!l||l[0]==='#')continue;const a=l.trim().split(/\s+/);if(a.length<4)continue;
    const i=+a[0];if(!keepIdx(i))continue;ids.push(i);ds.push(+a[1],+a[2],+a[3]);
  }
  targets[f.replace('.target','')]={i:b64(new Uint16Array(ids)),d:b64(new Float32Array(ds))};
}
function b64(ta){return Buffer.from(ta.buffer,ta.byteOffset,ta.byteLength).toString('base64')}

// 每頂點 4 個最大權重
const wi=new Uint8Array(NV*4),wv=new Float32Array(NV*4);
for(let i=0;i<NV;i++){
  const o=[...W[i]].map((w,b)=>[w,b]).sort((a,b)=>b[0]-a[0]).slice(0,4);
  let s=o.reduce((a,x)=>a+x[0],0);
  if(s<1e-6){o[0]=[1,bi.Head];s=1}
  o.forEach(([w,b],k)=>{wi[i*4+k]=b;wv[i*4+k]=w/s});
}
const usedV=new Uint8Array(NV);out.forEach(t=>t.forEach(v=>usedV[v]=1));
const data={
  source:'MakeHuman 1.x base mesh, default skeleton & targets (CC0, makehumancommunity/makehuman)',
  nv:NV,unit,positions:b64(new Float32Array(P)),tris:b64(new Uint16Array(out.flat())),
  weightIdx:b64(wi),weightVal:b64(wv),joints:jointIdx,eyes:{L:[...eyeV.L],R:[...eyeV.R]},targets,
  stats:{quads:quads.length,trisBeforeDecimation:before,tris:out.length,usedVerts:usedV.reduce((a,b)=>a+b,0)},
};
fs.writeFileSync(path.join(here,'hero-mh.json'),JSON.stringify(data));
console.log('written',(fs.statSync(path.join(here,'hero-mh.json')).size/1e6).toFixed(2),'MB',data.stats);
