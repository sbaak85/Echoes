// 素模頭上的新髮型：保留 Sbaak 原本「往後梳、前額微微立起」的造型，
// 但整體貼近頭皮、髮束較細，取代原本厚重的整塊頭髮。
// 座標：以頭部中心 HC 為原點，α＝矢狀面角度（0 前、90 頭頂、180 後腦），
// β＝左右角度（0 正中、±90 耳朵方向）。同一個 β 的線就是往後梳的方向。
import * as T from './vendor/three.core.js';
import {surface} from './mh-mesh.mjs';

const clamp=x=>Math.max(0,Math.min(1,x)),lerp=(a,b,t)=>a+(b-a)*t;
const sm=x=>{x=clamp(x);return x*x*(3-2*x)};
const bell=(x,c,w)=>Math.exp(-(((x-c)/w)**2));
const R2=Math.PI/180;
const HC=new T.Vector3(0,1.715,.045);
const dirAB=(a,b)=>new T.Vector3(Math.sin(b*R2),Math.cos(b*R2)*Math.sin(a*R2),Math.cos(b*R2)*Math.cos(a*R2));
export function anglesOf(x,y,z){
  const X=x-HC.x,Y=y-HC.y,Z=z-HC.z,r=Math.hypot(X,Y,Z);
  let a=Math.atan2(Y,Z)/R2;if(a<-60)a+=360;
  return [a,Math.asin(X/r)/R2];
}
const table=(rows,x)=>{
  if(x<=rows[0][0])return rows[0][1];
  for(let i=1;i<rows.length;i++)if(x<=rows[i][0]){const [x0,y0]=rows[i-1],[x1,y1]=rows[i];return lerp(y0,y1,sm((x-x0)/(x1-x0)))}
  return rows.at(-1)[1];
};
// 髮際線：前額 → 太陽穴微退 → 耳上；後面到後頸
export const hairFront=b=>table([[0,27],[18,28],[32,31],[45,37],[55,46],[63,55],[71,64],[78,73],[84,85],[86,96]],Math.abs(b));
export const hairBack=b=>table([[0,236],[40,233],[70,229],[86,225]],Math.abs(b));
const BMAX=85;
export const inHair=(a,b,margin=0)=>Math.abs(b)<=BMAX-margin&&a>=hairFront(b)+margin&&a<=hairBack(b)-margin;

// 髮量外形（離頭皮的高度，公尺）：前額上方最高約 1.6 公分，兩側與後腦貼頭
function envelope(a,b){
  const B=Math.abs(b),f=a-hairFront(b),g=hairBack(b)-a;
  const top=1-.86*sm((B-6)/38);
  const side=1-.70*sm((B-24)/34);
  // 前額：從髮際線斜斜往上梳到最高點，再往後慢慢收
  const lift=f<21?sm(f/21):Math.exp(-(((f-21)/38)**2));
  const quiff=.0175*lift*top;
  const base=.0044*side*(.12+.88*sm(g/40))*sm(f/7);
  return (base+quiff)*sm((BMAX-B)/7);
}
// 靠近髮際線、側邊與後頸時，髮束要收回貼住頭皮
// 淡出區很窄：太寬的話髮面和低面數頭皮幾乎重疊，交界會變成鋸齒
const edgeFade=(a,b)=>Math.min(sm((a-hairFront(b)+.4)/2.2),sm((hairBack(b)-a+.6)/3),sm((BMAX-Math.abs(b)+.4)/2.2));

export function mhHair({pos,idx,tf,boneOf}){
  // 頭皮半徑表：從頭部中心往外打射線
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));mesh.updateMatrixWorld();
  const rc=new T.Raycaster(),A0=10,A1=260,B0=-90,STEP=2;
  const NA=(A1-A0)/STEP+1,NB=(90-B0)/STEP+1,grid=new Float32Array(NA*NB);
  for(let i=0;i<NA;i++)for(let j=0;j<NB;j++){
    rc.set(HC,dirAB(A0+i*STEP,B0+j*STEP));
    grid[i*NB+j]=rc.intersectObject(mesh)[0]?.distance??NaN;
  }
  // 補洞（射線落空的地方用鄰居平均）
  for(let pass=0;pass<4;pass++)for(let i=0;i<NA;i++)for(let j=0;j<NB;j++)if(Number.isNaN(grid[i*NB+j])){
    let s=0,n=0;for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const v=grid[Math.min(NA-1,Math.max(0,i+di))*NB+Math.min(NB-1,Math.max(0,j+dj))];if(!Number.isNaN(v)){s+=v;n++}}
    if(n)grid[i*NB+j]=s/n;
  }
  const radius=(a,b)=>{
    const fi=clamp((a-A0)/(A1-A0))*(NA-1),fj=clamp((b-B0)/(90-B0))*(NB-1);
    const i=Math.min(NA-2,Math.floor(fi)),j=Math.min(NB-2,Math.floor(fj)),u=fi-i,v=fj-j;
    return lerp(lerp(grid[i*NB+j],grid[i*NB+j+1],v),lerp(grid[(i+1)*NB+j],grid[(i+1)*NB+j+1],v),u);
  };
  const place=(a,b,h)=>{const d=dirAB(a,b),r=radius(a,b)+h;return tf(HC.x+d.x*r,HC.y+d.y*r,HC.z+d.z*r)};
  let tris=0;
  const sheet=(rows)=>{
    const R=rows.map(row=>row.map(p=>{const position=place(p.a,p.b,p.h);return {position,bone:boneOf(position.y),shade:p.shade,u:p.u,v:p.v}}));
    surface(R,p=>[19,p.u,p.v],()=>0,false,true);
    tris+=(rows.length-1)*(rows[0].length-1)*2;
  };

  // ── 底層：薄薄一層貼頭皮的髮，負責填滿髮束之間的縫（顏色最深）──
  {
    const NT=64,NB2=60,rows=[];
    for(let i=0;i<=NT;i++){const t=i/NT,row=[];
      for(let j=0;j<=NB2;j++){
        const b=BMAX+1.5-(2*BMAX+3)*j/NB2;   // 由 +β 到 −β，讓正面朝外
        const a0=hairFront(b)-1.2,a1=hairBack(b)+1.2,a=lerp(a0,a1,t);
        const edge=edgeFade(a,b);
        const e=envelope(a,b);
        row.push({a,b,h:e*.70+.0006*edge-.0030*(1-edge),shade:.40+.10*edge,u:(b+90)/180*5,v:t*3.2});
      }
      rows.push(row);
    }
    sheet(rows);
  }

  let seed=20261215;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // 一束頭髮：沿 α 往後梳，中間微拱、髮尾收尖並收進下層
  function lock({b0,a0,len,w,layer,hide,nt=18,na=4,tint=1}){
    const phase=rnd()*6.28,tex=rnd(),wave=.8+rnd()*1.4,rows=[];
    // 每束高低略有不同，髮束之間才分得出層次
    const puff=.86+rnd()*.28,arch=na>2?.0016:.0010;
    for(let i=0;i<=nt;i++){const t=i/nt,row=[];
      const a1=a0+len*t;
      const bc=b0+t*(Math.sin(t*4.6+phase)*wave+Math.sin(t*10.5+phase*2)*.35*wave);
      const taper=(.55+.45*sm(t/.16))*Math.pow(1-.985*t,.62);
      for(let j=0;j<=na;j++){
        const k=1-2*j/na,b=Math.max(-BMAX,Math.min(BMAX,bc+k*w/2*taper));
        // 髮根沿著髮際線排，不會浮在額頭的皮膚上
        const a=Math.min(Math.max(a1,hairFront(b)-.3),hairBack(b)+1);
        const e=envelope(a,b)*puff,body=1-k*k,m=edgeFade(a,b);
        let h=e*(.84+.06*layer)+(.0008+.0004*layer+arch*body*taper)*m-.0028*(1-m);
        if(hide)h=lerp(e*.6,h,sm(t/.18));
        h-=(e*.24+.0013)*sm((t-.72)/.28);
        const shade=tint*(.52+.48*sm(t/.22))*(.56+.44*body)*(1-.10*sm((t-.8)/.2));
        row.push({a,b,h,shade,u:tex+k*.0075*w*taper,v:phase/6.28+t*len/80});
      }
      rows.push(row);
    }
    sheet(rows);
  }
  // ① 中後段：從頭頂到後頸，錯開長短，填滿後腦與兩側
  for(let n=0;n<118;n++){
    const b0=(rnd()*2-1)*(BMAX-3),front=hairFront(b0),back=hairBack(b0);
    const a0=lerp(Math.max(front+18,72),168,rnd());
    if(a0>back-20)continue;
    lock({b0,a0,len:Math.min(back+2.5-a0,52+rnd()*48),w:7+rnd()*5,layer:rnd()*.9,hide:true,tint:.86+rnd()*.24});
  }
  // ② 前額起梳的主髮束：從髮際線立起、往後梳過頭頂
  for(let n=0,N=30;n<N;n++){
    const b0=((n+.5)/N*2-1)*(BMAX-4)+(rnd()-.5)*3;
    const a0=hairFront(b0)-.6;
    lock({b0,a0,len:Math.min(hairBack(b0)-a0-25,72+rnd()*30),w:9+rnd()*4,layer:1.25+rnd()*.3,hide:false,nt:22,tint:.92+rnd()*.22});
  }
  // ③ 表層細髮束：讓髮流分明、有亮暗層次
  for(let n=0;n<78;n++){
    const b0=(rnd()*2-1)*(BMAX-5),front=hairFront(b0),back=hairBack(b0);
    const atLine=rnd()<.32,a0=atLine?front-.4:lerp(front+6,back-35,rnd());
    lock({b0,a0,len:Math.min(back+1-a0,36+rnd()*46),w:3+rnd()*3,layer:1.7+rnd()*.6,hide:!atLine,nt:14,na:2,tint:1+rnd()*.32});
  }
  return tris;
}
