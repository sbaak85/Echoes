// 以 MakeHuman 基礎網格（CC0）為身體，依體表長出深藍連身工作服、配件、靴子與短髮。
// 拉桿 → MakeHuman 體型變形；配件以射線貼在服裝表面上，所以會跟著體型走。
import * as T from 'three';
import {Builder,curve,clamp,lerp,smooth,sgnpow,gauss,V,frameOn} from './geometry.mjs';

export const BONES=['Hips','Spine','Chest','Neck','Head','LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand','LeftUpLeg','LeftLeg','LeftFoot','RightUpLeg','RightLeg','RightFoot'];
const PARENT=[-1,0,1,2,3,2,5,6,2,8,9,0,11,12,0,14,15];
const bi=Object.fromEntries(BONES.map((n,i)=>[n,i]));
const S=side=>side>0?'Left':'Right';

// 100% = 依參考圖整理的英雄體型（約 8 頭身、寬肩窄腰）
export const SLIDERS=[
  ['height','身高','整體',70,130],
  ['head','頭部大小','整體',60,150],
  ['muscle','肌肉量','整體',0,200],
  ['neck','頸粗','上半身',40,180],
  ['shoulders','肩寬','上半身',50,160],
  ['chest','胸厚','上半身',50,170],
  ['vshape','倒三角','上半身',20,180],
  ['waist','腰圍','上半身',40,170],
  ['torsoLen','軀幹長','上半身',70,130],
  ['armLength','手臂長','手臂',70,130],
  ['arm','手臂粗','手臂',40,180],
  ['wrist','手腕寬度','手臂',40,180],
  ['hips','臀寬','下半身',50,160],
  ['legLength','腿長','下半身',70,130],
  ['thigh','大腿粗','下半身',40,180],
  ['knee','膝蓋寬度','下半身',40,180],
  ['calf','小腿粗','下半身',40,180],
  ['sleeve','袖子寬鬆','服裝',0,200],
  ['pants','褲管寬鬆','服裝',0,200],
  ['belt','腰帶寬度','服裝',40,200],
  ['feet','靴子大小','服裝',60,150],
];
export const defaults=()=>Object.fromEntries(SLIDERS.map(s=>[s[0],100]));
// 一般成年男性（頭較大、肩較窄、腰較粗、腿較短），對照用
export const AVERAGE={height:95,head:112,muscle:70,neck:95,shoulders:86,chest:94,vshape:75,waist:122,torsoLen:104,armLength:100,arm:90,hips:104,legLength:93,thigh:96,calf:96,feet:100};

// ───────── 資料載入 ─────────
let D=null;
const unb64=(s,Type)=>{const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new Type(u.buffer)};
export async function loadHero(src='./mh/hero-mh.json'){
  const j=typeof src==='string'?await (await fetch(src)).json():src;
  const tris=unb64(j.tris,Uint16Array);
  // 只保留三角面用到的頂點，並建立鄰接表（平滑布料用）
  const used=new Int32Array(j.nv).fill(-1),list=[];
  for(const v of tris)if(used[v]<0){used[v]=list.length;list.push(v)}
  const ct=new Uint32Array(tris.length);for(let i=0;i<tris.length;i++)ct[i]=used[tris[i]];
  const nb=Array.from({length:list.length},()=>new Set());
  for(let i=0;i<ct.length;i+=3)for(let k=0;k<3;k++){const a=ct[i+k],b=ct[i+(k+1)%3];nb[a].add(b);nb[b].add(a)}
  D={nv:j.nv,unit:j.unit,base:unb64(j.positions,Float32Array),wi:unb64(j.weightIdx,Uint8Array),wv:unb64(j.weightVal,Float32Array),
    joints:j.joints,eyes:j.eyes,list:Int32Array.from(list),tris:ct,nbr:nb.map(s=>Int32Array.from(s)),
    targets:Object.fromEntries(Object.entries(j.targets).map(([k,t])=>[k,{i:unb64(t.i,Uint16Array),d:unb64(t.d,Float32Array)}]))};
  return D;
}

// ───────── 拉桿 → 體型變形權重 ─────────
function targetWeights(shape){
  const d=k=>((shape[k]??100)-100)/100,w={},pairs={};
  const add=(n,x)=>w[n]=(w[n]||0)+x, pair=(n,x)=>pairs[n]=(pairs[n]||0)+x;
  add('caucasian-male-young',1);
  add('male-young-averagemuscle-averageweight-idealproportions',1);
  add('universal-male-young-maxmuscle-averageweight',clamp(.55+d('muscle')*1.1,0,1.7));
  add('universal-male-young-averagemuscle-minweight',clamp(.3-d('muscle')*.3,0,.8));
  add('male-young-averagemuscle-averageweight-maxheight',.35);
  pair('measure-shoulder-dist',.15+d('shoulders')*2.6);
  pair('torso-vshape',.35+d('vshape')*2.2);
  pair('measure-waist-circ',-.5+d('waist')*2.6);
  pair('measure-bust-circ',.15+d('chest')*2.4);pair('torso-muscle-pectoral',.2+d('chest')*1.5);pair('torso-scale-depth',d('chest')*1.2);
  pair('measure-napetowaist-dist',d('torsoLen')*3.2);
  for(const a of ['horiz','vert','depth'])pair('head-scale-'+a,.07+d('head')*2.2);
  pair('measure-neck-circ',.15+d('neck')*2.6);pair('neck-scale-horiz',d('neck')*1.4);pair('neck-scale-depth',d('neck')*1.4);
  pair('measure-upperarm-length',d('armLength')*3.2);pair('measure-lowerarm-length',d('armLength')*3.2);
  pair('measure-upperarm-circ',.15+d('arm')*3);
  pair('measure-hips-circ',-.1+d('hips')*2.6);
  pair('measure-upperleg-height',.3+d('legLength')*3.2);pair('measure-lowerleg-height',.15+d('legLength')*3.2);
  pair('measure-thigh-circ',d('thigh')*3);pair('measure-knee-circ',d('knee')*3);pair('measure-wrist-circ',d('wrist')*3);pair('measure-calf-circ',d('calf')*3);
  for(const [n,x] of Object.entries(pairs)){const t=x>=0?n+'-incr':n+'-decr';add(t,Math.min(Math.abs(x),3.4))}
  return w;
}

const C=hex=>new T.Color(hex);
const COL={suit:C(0x24324f),suitDark:C(0x1c2840),web:C(0x4b3c2d),webDark:C(0x3a2e23),metal:C(0x6b5a40),zip:C(0x15181d),
  skin:C(0xc28e6e),hair:C(0x231912),sclera:C(0xe9e4dc),iris:C(0x4a3423),pupil:C(0x0b0806),boot:C(0x1d2638),bootDark:C(0x151b28),sole:C(0x1a1a1c),lace:C(0x2a2f3a),patch:C(0x161c2b),patchRing:C(0x5b6478)};

export function buildHero(shape){
  if(!D)throw new Error('loadHero() 尚未完成');
  const s=k=>(shape[k]??100)/100;
  const {nv,base,wi,wv,list,tris,nbr}=D,n=list.length;

  // ───────── 1. 體型變形 ─────────
  const P=Float32Array.from(base);
  for(const [name,w] of Object.entries(targetWeights(shape))){
    const t=D.targets[name];if(!t||!w)continue;
    for(let k=0;k<t.i.length;k++){const o=t.i[k]*3;P[o]+=w*t.d[k*3];P[o+1]+=w*t.d[k*3+1];P[o+2]+=w*t.d[k*3+2]}
  }
  // 換成公尺、腳底貼地（靴底另外墊高）
  let minY=Infinity,maxY=-Infinity;for(let i=0;i<13380;i++){const y=P[i*3+1];if(y<minY)minY=y;if(y>maxY)maxY=y}
  const soleT=.024*s('height');
  const sc=(1.85*s('height')-soleT)/(maxY-minY);
  for(let i=0;i<nv;i++){P[i*3]*=sc;P[i*3+1]=(P[i*3+1]-minY)*sc+soleT;P[i*3+2]*=sc}
  const k=s('height');
  const vAt=i=>V(P[i*3],P[i*3+1],P[i*3+2]);
  const J={};for(const [name,groups] of Object.entries(D.joints)){
    const c=V();for(const ids of groups){const g=V();for(const i of ids)g.add(vAt(i));c.add(g.divideScalar(ids.length))}
    J[name]=c.divideScalar(groups.length);
  }

  // ───────── 2. 手臂由 A 字姿勢放下 ─────────
  // 依權重比例旋轉「角度」而不是平均位置，肩頭才不會塌陷（避免線性蒙皮的體積流失）
  const armRot={};
  for(const side of [1,-1]){
    const n0=S(side),sh=J[n0+'Arm'],wr=J[n0+'Hand'],dir=wr.clone().sub(sh);
    const alpha=Math.atan2(Math.abs(dir.x),-dir.y),beta=.17,ang1=-side*(alpha-beta),axis1=V(0,0,1);
    const q=new T.Quaternion().setFromAxisAngle(axis1,ang1);
    for(const jn of [n0+'ForeArm',n0+'Hand',n0+'Finger'])J[jn].sub(sh).applyQuaternion(q).add(sh);
    const el=J[n0+'ForeArm'],cur=J[n0+'Hand'].clone().sub(el).normalize(),want=V(side*.07,-1,.16).normalize();
    const axis2=cur.clone().cross(want).normalize(),ang2=Math.acos(clamp(cur.dot(want),-1,1));
    const q2=new T.Quaternion().setFromAxisAngle(axis2,ang2);
    for(const jn of [n0+'Hand',n0+'Finger'])J[jn].sub(el).applyQuaternion(q2).add(el);
    armRot[side]={pivot:sh.clone(),axis1,ang1,elbow:el.clone(),axis2,ang2,bones:[bi[n0+'Arm'],bi[n0+'ForeArm'],bi[n0+'Hand']],fore:[bi[n0+'ForeArm'],bi[n0+'Hand']]};
  }
  const qa=new T.Quaternion();
  for(let i=0;i<13380;i++){
    let wl=0,wr=0;
    for(let m=0;m<4;m++){const b=wi[i*4+m],w=wv[i*4+m];if(armRot[1].bones.includes(b))wl+=w;else if(armRot[-1].bones.includes(b))wr+=w}
    const side=wl>=wr?1:-1,w=Math.max(wl,wr);if(w<1e-4)continue;
    const r=armRot[side];let wf=0;for(let m=0;m<4;m++)if(r.fore.includes(wi[i*4+m]))wf+=wv[i*4+m];
    const p=vAt(i).sub(r.pivot).applyQuaternion(qa.setFromAxisAngle(r.axis1,r.ang1*w)).add(r.pivot);
    if(wf>0)p.sub(r.elbow).applyQuaternion(qa.setFromAxisAngle(r.axis2,r.ang2*wf)).add(r.elbow);
    P[i*3]=p.x;P[i*3+1]=p.y;P[i*3+2]=p.z;
  }
  // ───────── 3. 取出用到的頂點、計算法線 ─────────
  const p=new Float32Array(n*3),bw=[];
  for(let a=0;a<n;a++){const i=list[a];p[a*3]=P[i*3];p[a*3+1]=P[i*3+1];p[a*3+2]=P[i*3+2]}
  const boneW=a=>{const i=list[a],o=new Float32Array(17);for(let m=0;m<4;m++)o[wi[i*4+m]]+=wv[i*4+m];return o};
  for(let a=0;a<n;a++)bw.push(boneW(a));
  const normals=pos=>{
    const N=new Float32Array(n*3);
    for(let f=0;f<tris.length;f+=3){
      const [a,b,c]=[tris[f],tris[f+1],tris[f+2]];
      const ux=pos[b*3]-pos[a*3],uy=pos[b*3+1]-pos[a*3+1],uz=pos[b*3+2]-pos[a*3+2];
      const vx=pos[c*3]-pos[a*3],vy=pos[c*3+1]-pos[a*3+1],vz=pos[c*3+2]-pos[a*3+2];
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
      for(const v of [a,b,c]){N[v*3]+=nx;N[v*3+1]+=ny;N[v*3+2]+=nz}
    }
    for(let v=0;v<n;v++){const l=Math.hypot(N[v*3],N[v*3+1],N[v*3+2])||1;N[v*3]/=l;N[v*3+1]/=l;N[v*3+2]/=l}
    return N;
  };
  let N=normals(p);
  const pv=a=>V(p[a*3],p[a*3+1],p[a*3+2]);

  // 身體地標
  const headTop=J.HeadTop,neckJ=J.Neck,headJ=J.Head;
  let chin=Infinity,crotch=Infinity;
  for(let a=0;a<n;a++){
    const x=p[a*3],y=p[a*3+1],z=p[a*3+2],w=bw[a];
    if(Math.abs(x)<.012&&w[bi.Head]>.6&&z>headJ.z)chin=Math.min(chin,y);
    if(Math.abs(x)<.012&&y>J.LeftLeg.y+.1&&y<J.Hips.y+.05&&w[bi.Head]<.1)crotch=Math.min(crotch,y);
  }
  const Hc=chin,yc=crotch,Y=f=>yc+(Hc-yc)*f;
  const headLen=Math.max(headTop.y,0)-Hc;
  const knee=(J.LeftLeg.y+J.RightLeg.y)/2,ankle=(J.LeftFoot.y+J.RightFoot.y)/2;
  // 舊版以 yc 比例描述的腿部高度 → 對應到實際的腳踝／膝蓋／胯下
  const LY=f=>f<.095?ankle*f/.095:f<.6?lerp(ankle,knee,(f-.095)/.505):lerp(knee,yc,(f-.6)/.4);
  const bootTop=ankle+.10*k;

  // ───────── 4. 區域：皮膚、頭髮、服裝 ─────────
  const SKIN=0,SUIT=1,HAIR=2;
  const region=new Uint8Array(n).fill(SUIT);
  const hairT=new Float32Array(n);
  let skullTop=-Infinity;for(let a=0;a<n;a++)if(bw[a][bi.Head]>.6)skullTop=Math.max(skullTop,p[a*3+1]);
  const collarAt=(x,z,lift=0)=>{const th=Math.atan2(x-neckJ.x,z-neckJ.z);return neckJ.y+lerp(-.022,.032,(1-Math.cos(th))/2)*k+lift*k};
  const hairline=curve([0,.6,1.05,1.35,1.6,1.95,2.4,Math.PI],[.80,.78,.71,.69,.68,.52,.32,.24]);
  for(let a=0;a<n;a++){
    const w=bw[a],q=pv(a);
    if(w[bi.Head]+w[bi.Neck]>.3&&q.y>collarAt(q.x,q.z)){
      region[a]=SKIN;
      if(w[bi.Head]>.5){
        const hy=(q.y-Hc)/(skullTop-Hc),phi=Math.abs(Math.atan2(q.x-headJ.x,q.z-headJ.z-.02*k));
        const hl=hairline(phi);
        if(hy>hl){region[a]=HAIR;hairT[a]=lerp(.004,.017,smooth(hl,hl+.2,hy))*k}
      }
    }
    for(const side of [1,-1]){
      const n0=S(side),E=J[n0+'ForeArm'],Wr=J[n0+'Hand'],d=Wr.clone().sub(E).normalize();
      if(w[bi[n0+'Hand']]+w[bi[n0+'ForeArm']]>.5&&q.clone().sub(Wr).dot(d)>-.032*k)region[a]=SKIN;
    }
  }
  // 服裝係數：在邊界處平滑過渡，避免布料與皮膚之間出現階梯
  let suitF=new Float32Array(n);for(let a=0;a<n;a++)suitF[a]=region[a]===SUIT?1:0;
  for(let it=0;it<2;it++){const nf=suitF.slice();for(let a=0;a<n;a++){if(region[a]!==SUIT)continue;let s2=0;for(const b of nbr[a])s2+=suitF[b];nf[a]=Math.min(suitF[a],(suitF[a]+s2/nbr[a].length)/2)}suitF=nf}
  // 布料：Taubin 平滑去掉腹肌、胸肌的線條，再往外推出布料厚度
  for(let it=0;it<10;it++){
    for(const lam of [.5,-.53]){
      const q=p.slice();
      for(let a=0;a<n;a++){
        const f=suitF[a]*(bw[a][bi.LeftHand]+bw[a][bi.RightHand]>.3?.3:1);if(!f)continue;
        let x=0,y=0,z=0;for(const b of nbr[a]){x+=q[b*3];y+=q[b*3+1];z+=q[b*3+2]}
        const m=nbr[a].length;
        p[a*3]+=lam*f*(x/m-q[a*3]);p[a*3+1]+=lam*f*(y/m-q[a*3+1]);p[a*3+2]+=lam*f*(z/m-q[a*3+2]);
      }
    }
  }
  N=normals(p);
  for(let a=0;a<n;a++){
    const w=bw[a],y=p[a*3+1];
    const leg=w[bi.LeftUpLeg]+w[bi.LeftLeg]+w[bi.RightUpLeg]+w[bi.RightLeg]+w[bi.LeftFoot]+w[bi.RightFoot];
    const hipArea=w[bi.Hips]+w[bi.LeftUpLeg]+w[bi.RightUpLeg];
    let off=suitF[a]*(lerp(.006,.009,clamp(leg))+.004*clamp(hipArea))*k;
    // 褲管在靴口處蓬起，蓋住靴筒上緣
    off+=suitF[a]*.011*k*smooth(bootTop-.035*k,bootTop-.005*k,y)*smooth(bootTop+.075*k,bootTop+.02*k,y)*clamp(leg);
    off+=hairT[a];
    p[a*3]+=N[a*3]*off;p[a*3+1]+=N[a*3+1]*off;p[a*3+2]+=N[a*3+2]*off;
  }
  // ───────── 寬鬆袖子與褲管：把布料撐成直筒，不再貼著肌肉 ─────────
  const p0=p.slice(); // 撐開前的形狀（靴筒量測用）
  const SL=s('sleeve'),PL=s('pants');
  const segProj=(q,A,B)=>{const ab=B.clone().sub(A),t=clamp(q.clone().sub(A).dot(ab)/ab.lengthSq()),c=A.clone().addScaledVector(ab,t);return {t,c,d:q.distanceTo(c),dir:ab.normalize()}};
  const legAx=(side,y)=>{const n0=S(side),H=J[n0+'UpLeg'],K=J[n0+'Leg'],A=J[n0+'Foot'];return (y>K.y?K.clone().lerp(H,clamp((y-K.y)/(H.y-K.y))):A.clone().lerp(K,clamp((y-A.y)/(K.y-A.y)))).setY(y)};
  const legLooseR=(.068+.024*PL)*k;
  // 褲口：腳踝切口的邊界頂點拉齊到同一高度
  const edgeN=new Map();for(let f=0;f<tris.length;f+=3)for(let m=0;m<3;m++){const x=tris[f+m],y2=tris[f+(m+1)%3],key=x<y2?x*n+y2:y2*n+x;edgeN.set(key,(edgeN.get(key)||0)+1)}
  const hemV={1:new Set(),[-1]:new Set()};
  for(const [key,c] of edgeN)if(c===1){const x=Math.floor(key/n),y2=key%n;for(const v of [x,y2])if(p[v*3+1]<knee)hemV[p[v*3]>0?1:-1].add(v)}
  const hemY={};
  for(const side of [1,-1]){let m=0;for(const v of hemV[side])m+=p[v*3+1];hemY[side]=hemV[side].size?m/hemV[side].size:ankle+.05*k;for(const v of hemV[side])p[v*3+1]=hemY[side]}
  for(let a=0;a<n;a++){
    const f=suitF[a];if(!f&&!hemV[1].has(a)&&!hemV[-1].has(a))continue;
    const w=bw[a],q=pv(a);
    for(const side of [1,-1]){
      const n0=S(side);
      const armM=w[bi[n0+'Arm']]+w[bi[n0+'ForeArm']]+w[bi[n0+'Hand']];
      if(armM>.5&&SL>0){
        const Jp=J[n0+'Arm'],E=J[n0+'ForeArm'],Wr=J[n0+'Hand'];
        const u1=segProj(q,Jp,E),u2=segProj(q,E,Wr),pr=u1.d<u2.d?{...u1,a:u1.t}:{...u2,a:1+u2.t};
        const rad=q.clone().sub(pr.c);rad.addScaledVector(pr.dir,-rad.dot(pr.dir));const r=rad.length();
        const fl=E.distanceTo(Wr),cuffA=2-.030*k/fl;
        let T=(lerp(.050,.046,clamp((pr.a-.3)/1.5))+.016*SL)*k;
        T=lerp(T,(.036+.005*SL)*k,smooth(cuffA-.20,cuffA-.03,pr.a));
        const bl=f*smooth(.04,.62,pr.a)*clamp((armM-.5)/.3);
        if(r>1e-5&&r<T){const nr=lerp(r,T,bl);q.copy(pr.c).addScaledVector(rad,nr/r)}
      }
      const legM=w[bi[n0+'UpLeg']]+w[bi[n0+'Leg']]+w[bi[n0+'Foot']];
      if(legM>.5&&PL>0&&(q.x>0)===(side>0)){
        const c=legAx(side,q.y),rad=q.clone().sub(c).setY(0),r=rad.length();
        const th=Math.atan2(rad.x*side,rad.z),T=legLooseR*(1+.05*Math.max(0,-Math.cos(th)));
        const bl=Math.max(f,hemV[side].has(a)?1:0)*smooth(yc-.03*k,yc-.18*k,q.y)*clamp((legM-.5)/.3);
        if(r>1e-5&&r<T){const nr=lerp(r,T,bl);q.copy(c).setY(q.y).addScaledVector(rad,nr/r)}
      }
    }
    p[a*3]=q.x;p[a*3+1]=q.y;p[a*3+2]=q.z;
  }
  N=normals(p);

  // 面的材質與部位
  const nt=tris.length/3,faceMat=new Uint8Array(nt),faceReg=new Uint8Array(nt);
  const PART=w=>{const t=w[bi.Hips]+w[bi.Spine]+w[bi.Chest],ne=w[bi.Neck],h=w[bi.Head];
    const al=w[bi.LeftArm]+w[bi.LeftForeArm]+w[bi.LeftHand],ar=w[bi.RightArm]+w[bi.RightForeArm]+w[bi.RightHand];
    const ll=w[bi.LeftUpLeg]+w[bi.LeftLeg]+w[bi.LeftFoot],lr=w[bi.RightUpLeg]+w[bi.RightLeg]+w[bi.RightFoot];
    const arr=[t,ne,h,al,ar,ll,lr];return arr.indexOf(Math.max(...arr))};
  for(let f=0;f<nt;f++){
    const vs=[tris[f*3],tris[f*3+1],tris[f*3+2]],cnt=[0,0,0];vs.forEach(v=>cnt[region[v]]++);
    faceMat[f]=cnt[HAIR]>=2?HAIR:cnt[SKIN]>=2?SKIN:SUIT;
    const w=new Float32Array(17);vs.forEach(v=>bw[v].forEach((x,b)=>w[b]+=x));faceReg[f]=PART(w);
  }
  const R={torso:0,neck:1,head:2,armL:3,armR:4,legL:5,legR:6};

  // ───────── 5. 服裝表面取樣（射線）─────────
  const binS=.01,binMin=-.05,bins=[];
  for(let f=0;f<nt;f++){
    let lo=Infinity,hi=-Infinity;for(let m=0;m<3;m++){const y=p[tris[f*3+m]*3+1];lo=Math.min(lo,y);hi=Math.max(hi,y)}
    for(let b=Math.floor((lo-binMin)/binS);b<=Math.floor((hi-binMin)/binS);b++)(bins[b]??=[]).push(f);
  }
  const stamp=new Uint32Array(nt);let stampN=0;
  function cast(O,d,allow,maxLen=.45){
    const y0=O.y,y1=O.y+d.y*maxLen;stampN++;
    let best=null,any=null;
    for(let b=Math.floor((Math.min(y0,y1)-binMin)/binS);b<=Math.floor((Math.max(y0,y1)-binMin)/binS);b++){
      for(const f of bins[b]??[]){
        if(stamp[f]===stampN)continue;stamp[f]=stampN;
        const ia=tris[f*3]*3,ib=tris[f*3+1]*3,ic=tris[f*3+2]*3;
        const e1x=p[ib]-p[ia],e1y=p[ib+1]-p[ia+1],e1z=p[ib+2]-p[ia+2],e2x=p[ic]-p[ia],e2y=p[ic+1]-p[ia+1],e2z=p[ic+2]-p[ia+2];
        const hx=d.y*e2z-d.z*e2y,hy=d.z*e2x-d.x*e2z,hz=d.x*e2y-d.y*e2x,det=e1x*hx+e1y*hy+e1z*hz;
        if(Math.abs(det)<1e-12)continue;
        const inv=1/det,sx=O.x-p[ia],sy=O.y-p[ia+1],sz=O.z-p[ia+2],u=(sx*hx+sy*hy+sz*hz)*inv;if(u<0||u>1)continue;
        const qx=sy*e1z-sz*e1y,qy=sz*e1x-sx*e1z,qz=sx*e1y-sy*e1x,v=(d.x*qx+d.y*qy+d.z*qz)*inv;if(v<0||u+v>1)continue;
        const t=(e2x*qx+e2y*qy+e2z*qz)*inv;if(t<0||t>maxLen)continue;
        const hit={t,f,u,v};
        if(allow.includes(faceReg[f])){if(!best||t>best.t)best=hit}else if(!any||t>any.t)any=hit;
      }
    }
    return best??any;
  }
  const hitW=h=>{const w=new Float32Array(17);if(!h)return [[bi.Chest,1]];
    const bc=[1-h.u-h.v,h.u,h.v];for(let m=0;m<3;m++)bw[tris[h.f*3+m]].forEach((x,b)=>w[b]+=x*bc[m]);
    return [...w].map((x,b)=>[b,x]).filter(x=>x[1]>.01)};
  function surface(origin,dir,allow){
    const cache=new Map();
    const at=(u,v)=>{const key=u.toFixed(5)+','+v.toFixed(5);let r=cache.get(key);if(!r){const O=origin(u,v),d=dir(u,v);const h=cast(O,d,allow);r={p:h?O.clone().addScaledVector(d,h.t):O.clone().addScaledVector(d,.05),h};cache.set(key,r)}return r};
    return {point:(u,v)=>at(u,v).p.clone(),center:(u,v)=>origin(u,v),w:(u,v)=>hitW(at(u,v).h)};
  }
  // 軀幹：每個高度的截面中心與寬深，方向用超橢圓角度（與舊版參數一致）
  const sect=[];
  for(let a=0;a<n;a++){if(faceRegOfV(a)!==R.torso)continue;const b=Math.round((p[a*3+1]-binMin)/.02);(sect[b]??=[]).push(a)}
  function faceRegOfV(a){return PART(bw[a])}
  const sectAt=y=>{
    let b=Math.round((y-binMin)/.02);
    for(let d2=0;d2<6&&!sect[b];d2++)b+=y>Y(.5)?-1:1;
    const vs=sect[b]??[];let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
    for(const a of vs){x0=Math.min(x0,p[a*3]);x1=Math.max(x1,p[a*3]);z0=Math.min(z0,p[a*3+2]);z1=Math.max(z1,p[a*3+2])}
    return vs.length?{cx:(x0+x1)/2,cz:(z0+z1)/2,hw:(x1-x0)/2,hd:(z1-z0)/2}:{cx:0,cz:0,hw:.15,hd:.1};
  };
  const sectCache=new Map(),sectY=y=>{const key=Math.round(y*500);let r=sectCache.get(key);if(!r){r=sectAt(y);sectCache.set(key,r)}return r};
  const torsoSurf=surface((u,y)=>{const c=sectY(y);return V(0,y,c.cz)},(u,y)=>{const c=sectY(y);return V(c.hw*sgnpow(Math.sin(u),.85),0,c.hd*sgnpow(Math.cos(u),.85)).normalize()},[R.torso]);
  const legAxis=(side,y)=>{const n0=S(side),H=J[n0+'UpLeg'],K=J[n0+'Leg'],A=J[n0+'Foot'];
    return y>K.y?K.clone().lerp(H,clamp((y-K.y)/(H.y-K.y))):A.clone().lerp(K,clamp((y-A.y)/(K.y-A.y))).setY(y)};
  const legSurf=side=>surface((th,y)=>legAxis(side,y).setY(y),th=>V(side*Math.sin(th),0,Math.cos(th)),[side>0?R.legL:R.legR]);
  function armFrame(side,a){
    const n0=S(side),Jp=J[n0+'Arm'],E=J[n0+'ForeArm'],Wr=J[n0+'Hand'];
    const P0=a<1?Jp.clone().lerp(E,a):E.clone().lerp(Wr,a-1);
    const t=(a<1?E.clone().sub(Jp):Wr.clone().sub(E)).normalize();
    const out=t.clone().cross(V(0,0,1)).normalize().multiplyScalar(-side),fwd=t.clone().cross(out).multiplyScalar(side).normalize();
    return {P:P0,t,out,fwd};
  }
  const armSurf=side=>surface((th,a)=>armFrame(side,a).P,(th,a)=>{const f=armFrame(side,a);return f.out.clone().multiplyScalar(Math.sin(th)).addScaledVector(f.fwd,Math.cos(th)).normalize()},[side>0?R.armL:R.armR]);
  // 肩膀頂部：從正上方往下打射線，u = 離身體中線的距離，v = 前後偏移
  const shoulderSurf=side=>{const n0=S(side),z0=lerp(neckJ.z,J[n0+'Arm'].z,.5)-.006*k,top=skullTop+.1;const cache=new Map();
    const at=(u,v)=>{const key=u.toFixed(5)+','+v.toFixed(5);let r=cache.get(key);if(!r){const O=V(neckJ.x+side*u,top,z0+v),h=cast(O,V(0,-1,0),[R.torso,R.neck,side>0?R.armL:R.armR],.6);r={p:h?O.clone().setY(top-h.t):O.clone().setY(J[n0+'Arm'].y+.05),h};cache.set(key,r)}return r};
    return {point:(u,v)=>at(u,v).p.clone(),center:(u,v)=>at(u,v).p.clone().add(V(0,-.2,0)),w:(u,v)=>hitW(at(u,v).h)}};
  const neckC=y=>V(neckJ.x,y,lerp(neckJ.z,headJ.z,clamp((y-neckJ.y)/(headJ.y-neckJ.y)))+.004*k);
  const neckSurf=surface((th,y)=>neckC(y),th=>V(Math.sin(th),0,Math.cos(th)),[R.neck,R.torso]);

  // ───────── 6. 配件 ─────────
  const b=new Builder();
  function patch(mat,surf,u0,u1,v0,v1,nu,nv,thick,color,o={}){
    nu=Math.max(nu,4);nv=Math.max(nv,4);
    const ed=o.edge??.08,puff=o.puff??0,w=surf.w((u0+u1)/2,(v0+v1)/2);
    const grid=m=>{const a=[0,ed];for(let i=1;i<m-3;i++)a.push(ed+(1-2*ed)*i/(m-3));a.push(1-ed,1);return a};
    const gu=grid(nu),gv=grid(nv);
    const mid=frameOn(surf,lerp(u0,u1,.5),lerp(v0,v1,.5));
    b.grid(mat,nu,nv,(uu,vv,i,j)=>{
      const su=gu[j],sv=gv[i],f=frameOn(surf,lerp(u0,u1,su),lerp(v0,v1,sv));
      const border=i===0||j===0||i===nv-1||j===nu-1;
      const off=border?-.0015:thick+puff*Math.sin(Math.PI*su)*Math.sin(Math.PI*sv);
      return {p:f.p.addScaledVector(f.n,off),c:color,w};
    },{inside:mid.p.addScaledVector(mid.n,-.2)});
  }
  function dome(mat,c,nrm,r,color,w,seg=6){/* 6×2 段 */
    const t1=Math.abs(nrm.y)<.9?V(0,1,0).cross(nrm).normalize():V(1,0,0).cross(nrm).normalize(),t2=nrm.clone().cross(t1);
    b.grid(mat,seg,2,(u,v)=>{const a=u*Math.PI*2,ph=v*Math.PI/2*.85;
      return {p:c.clone().addScaledVector(t1,Math.cos(a)*Math.cos(ph)*r).addScaledVector(t2,Math.sin(a)*Math.cos(ph)*r).addScaledVector(nrm,Math.sin(ph)*r*.55),c:color,w}},{closedU:true,inside:c.clone().addScaledVector(nrm,-r)});
  }
  const onSurf=(surf,u,v,off=0)=>{const f=frameOn(surf,u,v);return {p:f.p.addScaledVector(f.n,off),n:f.n,du:f.du,dv:f.dv,w:surf.w(u,v)}};
  function rbox(mat,c,ax,ay,az,hx,hy,hz,color,w,res=[8,5],e=.35){
    b.grid(mat,res[0],res[1],(u,v)=>{const th=u*Math.PI*2,ph=lerp(-Math.PI/2,Math.PI/2,v),cp=Math.cos(ph);
      return {p:c.clone().addScaledVector(ax,hx*sgnpow(cp,e)*sgnpow(Math.cos(th),e)).addScaledVector(ay,hy*sgnpow(Math.sin(ph),e)).addScaledVector(az,hz*sgnpow(cp,e)*sgnpow(Math.sin(th),e)),c:color,w}},{closedU:true,inside:c});
  }
  function ringMesh(mat,c,ax,ay,rx,ry,r,color,w,seg=7,side=3,dShape=true){
    const az=ax.clone().cross(ay).normalize();
    b.grid(mat,seg,side,(u,v)=>{const a=u*Math.PI*2,bb=v*Math.PI*2;let cx=Math.cos(a)*rx,cy=Math.sin(a)*ry;if(dShape&&cy>0)cy=Math.min(cy,ry*.35);
      return {p:c.clone().addScaledVector(ax,cx+Math.cos(a)*Math.cos(bb)*r).addScaledVector(ay,cy+Math.sin(a)*Math.cos(bb)*r).addScaledVector(az,Math.sin(bb)*r),c:color,w}},{closedU:true,closedV:true});
  }
  function band(mat,surf,v,h,nu,color,inOff=.002,outOff=.008){
    const prof=[[-h/2,inOff],[-h/2,outOff],[h/2,outOff],[h/2,inOff]];
    b.grid(mat,nu,4,(u,vv,i)=>{const th=u*Math.PI*2,[dv,off]=prof[i],f=frameOn(surf,th,v+dv);
      return {p:f.p.addScaledVector(f.n,off),c:color,w:surf.w(th,v)}},{closedU:true,closedV:true,inside:surf.center(0,v)});
  }
  function strap(mat,surf,path,segs,width,thick,color){
    const idx=path.map((_,i)=>i),cu=curve(idx,path.map(q=>q[0])),cv=curve(idx,path.map(q=>q[1]));
    const at=t=>[cu(t*(path.length-1)),cv(t*(path.length-1))];
    const prof=[[-.5,.0015],[.5,.0015],[.5,thick],[-.5,thick]];
    b.grid(mat,4,segs,(u,v,i,j)=>{
      const [pu,pv]=at(v),f=frameOn(surf,pu,pv);
      const [qu,qv]=at(Math.min(1,v+.01)),[ru,rv]=at(Math.max(0,v-.01));
      const t=surf.point(qu,qv).sub(surf.point(ru,rv)).normalize(),lat=f.n.clone().cross(t).normalize();
      const [a,off]=prof[j];
      return {p:f.p.addScaledVector(lat,a*width).addScaledVector(f.n,off),c:color,w:surf.w(pu,pv)};
    },{closedU:true,capStart:true,capEnd:true});
  }
  const snap=(surf,u,v,off)=>{const f=onSurf(surf,u,v,off);dome('metal',f.p,f.n,.0055*k,COL.metal,f.w)};

  // 立領（前低後高，蓋住服裝與頸部的交界）
  {
    const prof=[[0,.001],[0,.008],[1,.011],[1,.003]];
    const ring=(th,t)=>{const dir=V(Math.sin(th),0,Math.cos(th));const y=lerp(collarAt(neckJ.x+dir.x,neckJ.z+dir.z,-.028),collarAt(neckJ.x+dir.x,neckJ.z+dir.z,.012),t);return y};
    b.grid('suit',20,4,(u,vv,i)=>{
      const th=u*Math.PI*2,[t,off]=prof[i],y=ring(th,t),c=neckC(y),q=neckSurf.point(th,y);
      const d=q.clone().sub(c).setY(0);const r=Math.min(d.length(),.075*k);d.normalize();
      return {p:c.clone().addScaledVector(d,r+off*k).setY(y),c:i>1?COL.suitDark:COL.suit,w:neckSurf.w(th,y)};
    },{closedU:true,closedV:true,inside:neckC(neckJ.y)});
    const y=ring(0,.75),c=neckC(y),q=neckSurf.point(0,y);dome('metal',c.clone().add(V(0,0,Math.min(q.distanceTo(c),.075*k)+.011*k)).setY(y),V(0,0,1),.0055*k,COL.metal,[[bi.Neck,1]]);
  }  // 中央拉鍊：領口到胯下
  patch('metal',torsoSurf,-.02,.02,Y(.03),neckJ.y-.005*k,4,10,.0022,COL.zip,{edge:.2});
  for(const side of [1,-1]){
    const sg=th=>side*th;
    // 上排胸袋 + 袋蓋 + 按扣
    patch('suit',torsoSurf,sg(.13),sg(.58),Y(.66),Y(.745),5,4,.006,COL.suit,{puff:.002});
    patch('suit',torsoSurf,sg(.115),sg(.595),Y(.73),Y(.775),5,3,.0095,COL.suitDark);
    snap(torsoSurf,sg(.355),Y(.742),.011);
    // 下排兩個小口袋 + 調整片
    for(const [a0,a1] of [[.10,.31],[.335,.56]]){
      patch('suit',torsoSurf,sg(a0),sg(a1),Y(.53),Y(.615),4,4,.007,COL.suit,{puff:.002});
      patch('suit',torsoSurf,sg(a0-.012),sg(a1+.012),Y(.60),Y(.645),4,3,.0105,COL.suitDark);
      const am=(a0+a1)/2;
      snap(torsoSurf,sg(am),Y(.615),.012);
      patch('web',torsoSurf,sg(am-.025),sg(am+.025),Y(.555),Y(.60),4,4,.009,COL.web,{edge:.15});
    }
    // 吊帶：前胸往上越過肩膀，再沿背後往下
    const strapPath=[[.74,Y(.62)],[.72,Y(.74)],[.80,Y(.86)],[Math.PI/2,Y(.93)],[Math.PI-.80,Y(.86)],[Math.PI-.72,Y(.70)],[Math.PI-.70,Y(.42)]].map(([th,y])=>[side*th,y]);
    strap('web',torsoSurf,strapPath,16,.040*k,.0065,COL.web);
    const fb=onSurf(torsoSurf,side*.74,Y(.665),.009);
    rbox('metal',fb.p,fb.du.clone().multiplyScalar(side),fb.dv,fb.n,.026*k,.012*k,.004*k,COL.metal,fb.w,[6,3],.25);
    const fd=onSurf(torsoSurf,side*.74,Y(.62),.010);
    ringMesh('metal',fd.p.clone().addScaledVector(fd.dv,-.012*k),fd.du,fd.dv,.016*k,.014*k,.0028*k,COL.metal,fd.w);
    // 肩章：平躺在肩膀頂部，從領口延伸到肩頭
    const ss=shoulderSurf(side),u0=Math.abs(neckJ.x)+.075*k,u1=Math.abs(J[S(side)+'Arm'].x)+.035*k;
    strap('suit',ss,[[u0,0],[lerp(u0,u1,.5),0],[u1,0]],6,.036*k,.005,COL.suitDark);
    const ep=onSurf(ss,u0+.012*k,0,.007);dome('metal',ep.p,ep.n,.0055*k,COL.metal,ep.w);
  }
  // 腰帶 + 方扣 + 兩側 D 環
  const beltY=Y(.31),BW=s('belt'),BS=BW**.6;
  band('web',torsoSurf,beltY,.044*k*BW,20,COL.web,.0015,.0085);
  {const f=onSurf(torsoSurf,0,beltY,.012);
    rbox('metal',f.p,f.du,f.dv,f.n,.034*k*BS,.026*k*BS,.005*k,COL.metal,f.w,[8,4],.2);
    rbox('web',f.p.clone().addScaledVector(f.n,.002),f.du,f.dv,f.n,.022*k*BS,.016*k*BS,.0045*k,COL.webDark,f.w,[6,3],.3);
    for(const side of [1,-1]){const d=onSurf(torsoSurf,side*.62,beltY-(.008+.022*BW)*k,.010);ringMesh('metal',d.p,d.du,d.dv,.015*k*BS,.017*k*BS,.0028*k,COL.metal,d.w)}}

  // 手臂配件
  for(const side of [1,-1]){
    const as=armSurf(side);
    patch('suit',as,1.15,2.0,.30,.52,4,4,.0065,COL.suit,{puff:.002});
    patch('suit',as,1.10,2.05,.27,.33,4,3,.0095,COL.suitDark);
    snap(as,1.57,.31,.011);
    band('web',as,.58,.030*k/J.LeftArm.distanceTo(J.LeftForeArm),10,COL.web,.002,.0075);
    const ab=onSurf(as,Math.PI/2,.58,.009);rbox('metal',ab.p,ab.dv,ab.du,ab.n,.016*k,.013*k,.004*k,COL.metal,ab.w,[6,3],.25);
    patch('quilt',as,Math.PI-1.05,Math.PI+1.05,.82,1.16,5,5,.006,COL.suit,{puff:.004,edge:.06});
    // 袖口（蓋住服裝與手的交界）＋調整片
    const n0=S(side),fl=J[n0+'ForeArm'].distanceTo(J[n0+'Hand']),cuffA=2-.030*k/fl;
    band('suit',as,cuffA,.036*k/fl,12,COL.suitDark,.001,.007);
    patch('suit',as,1.0,2.1,cuffA-.10,cuffA+.005,3,4,.0085,COL.suitDark,{edge:.2});
    if(side>0){
      const pc=onSurf(as,Math.PI/2,.12,.006),ul=J.LeftArm.distanceTo(J.LeftForeArm);
      b.grid('suit',10,3,(u,v,i)=>{const a=u*Math.PI*2,r=[0,.022,.034][i]*k;
        const f=frameOn(as,Math.PI/2+Math.sin(a)*r/(.06*k),.12+Math.cos(a)*r/ul);
        return {p:f.p.addScaledVector(f.n,i===2?-.001:.0045),c:i===1?COL.patchRing:COL.patch,w:pc.w}},{closedU:true,inside:pc.p.clone().addScaledVector(pc.n,-.1)});
    }
  }
  // 腿部配件
  for(const side of [1,-1]){
    const ls=legSurf(side);
    patch('suit',ls,.30,1.55,LY(.74),LY(.92),5,5,.009,COL.suit,{puff:.004});
    patch('suit',ls,.26,1.59,LY(.895),LY(.955),5,3,.012,COL.suitDark);
    snap(ls,.92,LY(.915),.014);
    patch('web',ls,.86,.98,LY(.84),LY(.905),3,4,.013,COL.web,{edge:.15});
    for(const y of [LY(.705),LY(.655)]){
      band('web',ls,y,.027*k,11,COL.web,.0025,.0085);
      const f=onSurf(ls,1.1,y,.011);rbox('metal',f.p,f.du,f.dv,f.n,.016*k,.014*k,.004*k,COL.metal,f.w,[6,3],.25);
    }
    patch('quilt',ls,-1.0,1.0,knee-.05*k,knee+.08*k,6,6,.008,COL.suit,{puff:.006,edge:.06});
    for(const y of [LY(.45),LY(.38)])patch('web',ls,1.35,1.8,y-.012*k,y+.012*k,3,3,.006,COL.web,{edge:.2});
    // 褲口反摺邊（有厚度，蓋住靴筒）
    band('suit',ls,hemY[side]+.011*k,.022*k,16,COL.suitDark,-.004,.004);
  }

  // ───────── 7. 靴子 ─────────
  const FE=s('feet'),sole=[];
  for(const side of [1,-1]){
    const n0=S(side),leg=bi[n0+'Leg'],foot=bi[n0+'Foot'],A=J[n0+'Foot'];
    // 量測原本腳掌的範圍
    let heelZ=Infinity,toeZ=-Infinity,minX=Infinity,maxX=-Infinity;
    for(let i=0;i<13380;i++){const w=wv[i*4]&&wi[i*4]===foot?wv[i*4]:0;if(w<.5)continue;const z=P[i*3+2],x=P[i*3];heelZ=Math.min(heelZ,z);toeZ=Math.max(toeZ,z);minX=Math.min(minX,x);maxX=Math.max(maxX,x)}
    const cx=(minX+maxX)/2;
    const len=(toeZ-heelZ+.035*k)*FE,heel=heelZ-.012*k*FE,toe=heel+len,L30=len/.30;
    const ax=z=>lerp(A.x,cx,clamp((z-heel)/len));
    const bw2=y=>{const t=smooth(A.y+.06*k,A.y-.01*k,y);return [[leg,1-t],[foot,t]]};
    // 靴筒（被褲管蓋住）：半徑依小腿實際粗細
    const ls=legSurf(side);
    // 靴筒半徑用撐開前的小腿粗細量測（褲管寬鬆不影響靴子）
    const shaftR=y=>{let r=0;const c=legAxis(side,y);for(let a=0;a<n;a++){const yy=p0[a*3+1];if(Math.abs(yy-y)>.02*k||(p0[a*3]>0)!==(side>0))continue;const w=bw[a],lm=w[bi[S(side)+'Leg']]+w[bi[S(side)+'Foot']]+w[bi[S(side)+'UpLeg']];if(lm<.5)continue;r=Math.max(r,Math.hypot(p0[a*3]-c.x,p0[a*3+2]-c.z))}return r||.05*k};
    const rTop=shaftR(bootTop-.045*k)+.002*k,rLow=Math.max(shaftR(A.y+.03*k),.045*k)+.003*k;
    // 靴子：一條連續的放樣曲面，靴筒往下、在腳跟轉彎、再往前到腳尖
    const bodyT=[[0,.032,.100],[.04,.046,.122],[.16,.051,.134],[.32,.052,.128],[.46,.053,.110],[.62,.055,.092],[.78,.054,.082],[.92,.047,.074],[1,.030,.058]];
    const bwC=curve(bodyT.map(r=>r[0]),bodyT.map(r=>r[1])),bhC=curve(bodyT.map(r=>r[0]),bodyT.map(r=>r[2]));
    const zS=A.z-.004*k,yK=A.y+.03*k,Rb=yK-(soleT+.042*k*L30**.3);
    const L1=bootTop-yK,L2=Math.PI/2*Rb,L3=Math.max(.02,toe-.012*k-(zS+Rb)),Ltot=L1+L2+L3;
    // 路徑：回傳中心點與切線
    const path=q=>{
      if(q<=L1)return {c:V(0,bootTop-q,zS),t:V(0,-1,0)};
      if(q<=L1+L2){const a=(q-L1)/Rb;return {c:V(0,yK-Math.sin(a)*Rb,zS+Rb-Math.cos(a)*Rb),t:V(0,-Math.cos(a),Math.sin(a))}}
      return {c:V(0,yK-Rb,zS+Rb+(q-L1-L2)),t:V(0,0,1)};
    };
    const yF=yK-Rb;
    const footAt=z=>{const f=clamp((z-heel)/len);return {w:bwC(f)*L30*FE**.2,up:Math.max(.016*k,bhC(f)*L30-yF),down:yF-soleT+.003*k}};
    const heelPt=V(0,soleT+.03*k,heel+.012*k);
    const rows=15;
    b.grid('boot',12,rows,(u,v)=>{
      const q=v*Ltot,{c,t}=path(q),X=V(1,0,0),Nn=X.clone().cross(t).normalize(); // +N：靴筒段朝後、腳掌段朝下
      const th=u*Math.PI*2;
      let a,bp,bn,xc;
      const fs=footAt(c.z);
      if(q<=L1){
        const y=c.y,top=legAxis(side,y);
        a=lerp(rTop,rLow,clamp((bootTop-y)/(bootTop-yK)));bp=a*1.08;bn=a;xc=top.x;
        const g=smooth(L1-.05*k,L1,q);a=lerp(a,Math.max(a,fs.w),g);
      }else if(q<=L1+L2){
        const s2=(q-L1)/L2,w0=lerp(rLow,fs.w,s2);
        a=lerp(w0,Math.max(w0,fs.w),s2);
        const heelD=c.clone().setX(0).distanceTo(heelPt);
        bp=lerp(rLow*1.08,fs.down,s2)+heelD*Math.sin(Math.PI*s2)*.55;
        bn=lerp(rLow,fs.up,smooth(0,1,s2));xc=lerp(legAxis(side,yK).x,ax(c.z),s2);
      }else{a=fs.w;bp=fs.down;bn=fs.up;xc=ax(c.z)}
      // 腳尖收圓
      const tip=smooth(Ltot-.05*k,Ltot,q);a*=1-.55*tip*tip;bn*=1-.25*tip;
      const ct=Math.cos(th),flat=q>L1+L2*.5&&ct>0?.55:.9;
      const p=c.clone().setX(xc).addScaledVector(X,side*a*sgnpow(Math.sin(th),.9)).addScaledVector(Nn,(ct>0?bp:bn)*sgnpow(ct,flat));
      p.y=Math.max(p.y,soleT-.002*k);
      return {p,c:q>L1+L2+L3*.75?COL.bootDark:COL.boot,w:q<L1?bw2(c.y):[[foot,1]]};
    },{closedU:true,capEnd:true});    const soleW=curve([0,.1,.35,.55,.72,.9,1],[.034,.046,.045,.05,.059,.054,.03]);
    b.grid('sole',8,6,(u,v)=>{
      const th=u*Math.PI*2,f=lerp(-.01,1.01,v),w=soleW(clamp(f))*L30*FE**.2+.0015*k,z=lerp(heel-.006*k,toe+.006*k,f);
      const thick=(f<.3?soleT*1.1:soleT*.92)+(f>.92?.004*k:0),y=thick/2+thick/2*sgnpow(Math.cos(th),.4)+(f>.9?.006*k*(f-.9)/.1:0);
      return {p:V(ax(z)+side*w*sgnpow(Math.sin(th),.4),Math.max(0,y),z),c:COL.sole,w:[[foot,1]]};
    },{closedU:true,capStart:true,capEnd:true});
    sole.push([foot,V(A.x,0,heel),V(A.x,0,toe-.03*k)]);
    for(let i=0;i<4;i++){
      const f=.36+i*.09,h=bhC(f)*L30,c=V(ax(lerp(heel,toe,f)),h+.0035*k,lerp(heel,toe,f));
      for(const s2 of [1,-1]){const ax2=V(1,0,s2*.55).normalize();rbox('boot',c,ax2,V(0,1,0),V(0,0,1).cross(ax2).normalize(),.020*k,.0035*k,.0045*k,COL.lace,[[foot,1]],[4,2],.4)}
    }
  }

  // ───────── 8. 眼球 ─────────
  for(const [side,ids] of [[1,D.eyes.L],[-1,D.eyes.R]]){
    const c=V();ids.forEach(i=>c.add(vAt(i)));c.divideScalar(ids.length);
    let r=0;ids.forEach(i=>r+=vAt(i).distanceTo(c));r/=ids.length;
    b.grid('eye',8,6,(u,v)=>{const a=u*Math.PI*2,ph=v*Math.PI,d=V(Math.sin(ph)*Math.sin(a),Math.sin(ph)*Math.cos(a),Math.cos(ph));
      return {p:c.clone().addScaledVector(d,r*.98),c:d.z>.97?COL.pupil:d.z>.86?COL.iris:COL.sclera,w:[[bi.Head,1]]}},{closedU:true,inside:c});
  }

  // ───────── 9. 身體網格 ─────────
  const body=new T.BufferGeometry();
  body.setAttribute('position',new T.BufferAttribute(p,3));
  body.setAttribute('normal',new T.BufferAttribute(N,3));
  const si=new Uint16Array(n*4),sw=new Float32Array(n*4),col=new Float32Array(n*3);
  for(let a=0;a<n;a++){
    const i=list[a];for(let m=0;m<4;m++){si[a*4+m]=wi[i*4+m];sw[a*4+m]=wv[i*4+m]}
    const c=region[a]===SUIT?COL.suit:region[a]===HAIR?COL.hair:COL.skin;col[a*3]=c.r;col[a*3+1]=c.g;col[a*3+2]=c.b;
  }
  body.setAttribute('skinIndex',new T.BufferAttribute(si,4));
  body.setAttribute('skinWeight',new T.BufferAttribute(sw,4));
  body.setAttribute('color',new T.BufferAttribute(col,3));
  // 依材質排序三角面並建立群組（之後上貼圖用）
  const order=[SUIT,SKIN,HAIR],idx=[];
  order.forEach((m,gi)=>{const start=idx.length;for(let f=0;f<nt;f++)if(faceMat[f]===m)idx.push(tris[f*3],tris[f*3+1],tris[f*3+2]);body.addGroup(start,idx.length-start,gi)});
  body.setIndex(idx);

  // ───────── 10. 骨架 ─────────
  const rest=BONES.map(nm=>J[nm].clone());
  rest[bi.Hips].x=0;
  const bones=BONES.map(name=>{const bone=new T.Bone();bone.name=name;return bone});
  bones.forEach((bone,i)=>{const pi=PARENT[i];bone.position.copy(pi<0?rest[i]:rest[i].clone().sub(rest[pi]));if(pi>=0)bones[pi].add(bone)});
  const contacts=sole.flatMap(([foot,h,t])=>[[foot,h.clone().sub(rest[foot])],[foot,t.clone().sub(rest[foot])]]);

  const geos={body,...b.geometries()};
  let triCount=0;for(const g of Object.values(geos))triCount+=g.index.count/3;
  // 肩寬：上臂外緣；腰寬：腰帶高度的截面
  let sh=0;for(let a=0;a<n;a++)if(Math.abs(p[a*3+1]-J.LeftArm.y)<.05*k)sh=Math.max(sh,Math.abs(p[a*3]));
  const height=Math.max(headTop.y,...Array.from({length:n},(_,a)=>p[a*3+1]));
  return {geos,bones,rest,contacts,stats:{faces:triCount,tris:triCount,heads:height/(skullTop-Hc),height,shoulder:2*sh/(skullTop-Hc),waist:2*sectY(beltY).hw/(skullTop-Hc),bodyTris:nt,accessoryTris:triCount-nt,chin:Hc,skullTop}};
}
