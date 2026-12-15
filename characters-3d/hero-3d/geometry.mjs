// 程式建模用的基礎工具：參數曲面網格、平滑曲線表、骨架權重、面數統計。
import * as T from 'three';

export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const lerp=(a,b,t)=>a+(b-a)*t;
// 由 a 走到 b 時從 0 平滑升到 1（a 可以大於 b）
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export const sgnpow=(v,e)=>Math.sign(v)*Math.pow(Math.abs(v),e);
export const gauss=(x,s)=>Math.exp(-(x*x)/(2*s*s));
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

// 單調三次插值（Fritsch–Carlson），避免輪廓在控制點之間鼓出或凹陷。
export function curve(xs,ys){
  const n=xs.length,d=[],m=new Array(n);
  for(let i=0;i<n-1;i++)d.push((ys[i+1]-ys[i])/(xs[i+1]-xs[i]));
  m[0]=d[0];m[n-1]=d[n-2];
  for(let i=1;i<n-1;i++)m[i]=d[i-1]*d[i]<=0?0:(d[i-1]+d[i])/2;
  for(let i=0;i<n-1;i++){
    if(d[i]===0){m[i]=m[i+1]=0;continue}
    const a=m[i]/d[i],b=m[i+1]/d[i],s=a*a+b*b;
    if(s>9){const t=3/Math.sqrt(s);m[i]=t*a*d[i];m[i+1]=t*b*d[i]}
  }
  return x=>{
    if(x<=xs[0])return ys[0];
    if(x>=xs[n-1])return ys[n-1];
    let i=0;while(x>xs[i+1])i++;
    const h=xs[i+1]-xs[i],t=(x-xs[i])/h,t2=t*t,t3=t2*t;
    return (2*t3-3*t2+1)*ys[i]+(t3-2*t2+t)*h*m[i]+(-2*t3+3*t2)*ys[i+1]+(t3-t2)*h*m[i+1];
  };
}
// keys: [[x, v0, v1, ...], ...]，x 需遞增
export function table(keys){
  const xs=keys.map(k=>k[0]);
  const cs=keys[0].slice(1).map((_,j)=>curve(xs,keys.map(k=>k[j+1])));
  return x=>cs.map(c=>c(x));
}

// 依材質分組累積頂點。每個頂點帶顏色、UV（公尺）、最多四根骨頭的權重。
export class Builder{
  constructor(){this.parts={};this.faces=0}
  part(mat){return this.parts[mat]??={pos:[],col:[],uv:[],si:[],sw:[],idx:[],seams:[]}}
  vert(mat,p,c,uv,w){
    const P=this.part(mat),i=P.pos.length/3;
    P.pos.push(p.x,p.y,p.z);P.col.push(c.r,c.g,c.b);P.uv.push(uv[0],uv[1]);
    const ws=w.filter(x=>x[1]>1e-4).sort((a,b)=>b[1]-a[1]).slice(0,4);
    const s=ws.reduce((a,x)=>a+x[1],0)||1;
    for(let k=0;k<4;k++){P.si.push(ws[k]?ws[k][0]:0);P.sw.push(ws[k]?ws[k][1]/s:0)}
    return i;
  }
  // 參數曲面：f(u,v) 回傳 {p, c, w}；u 繞圈、v 沿長。inside 用來判斷朝外方向。
  // closedU / closedV 會複製接縫並在之後平均法線，讓 UV 連續又沒有明暗接縫。
  grid(mat,nu,nv,f,o={}){
    const {closedU=false,closedV=false,capStart=false,capEnd=false,inside=null,uvScale=1}=o;
    const cu=closedU?nu+1:nu, rv=closedV?nv+1:nv;
    const pts=[];
    for(let i=0;i<rv;i++){
      const row=[];
      const v=closedV?(i%nv)/nv:i/(nv-1);
      for(let j=0;j<cu;j++){
        const u=closedU?(j%nu)/nu:j/(nu-1);
        row.push(f(closedU&&j===nu?0:u,closedV&&i===nv?0:v,i%nv,j%nu));
      }
      pts.push(row);
    }
    // 以累積長度當 UV，布紋貼圖在各部位密度一致
    const U=pts.map(row=>{let s=0;return row.map((q,j)=>j?(s+=q.p.distanceTo(row[j-1].p)):0)});
    const Vv=pts.map((row,i)=>row.map(()=>0));
    for(let j=0;j<cu;j++){let s=0;for(let i=1;i<rv;i++){s+=pts[i][j].p.distanceTo(pts[i-1][j].p);Vv[i][j]=s}}
    const ids=pts.map((row,i)=>row.map((q,j)=>this.vert(mat,q.p,q.c,[U[i][j]*uvScale,Vv[i][j]*uvScale],q.w)));
    const P=this.part(mat);
    if(closedU)for(let i=0;i<rv;i++)P.seams.push([ids[i][0],ids[i][nu]]);
    if(closedV)for(let j=0;j<cu;j++)P.seams.push([ids[0][j],ids[nv][j]]);
    const center=inside??(()=>{const c=V();let n=0;for(const r of pts)for(const q of r){c.add(q.p);n++}return c.divideScalar(n)})();
    const tris=[];
    for(let i=0;i<rv-1;i++)for(let j=0;j<cu-1;j++){
      const a=ids[i][j],b=ids[i][j+1],c=ids[i+1][j],d=ids[i+1][j+1];
      tris.push([a,b,c],[b,d,c]);
    }
    this.faces+=(rv-1)*(cu-1);
    this.emit(mat,tris,center);
    for(const [on,i] of [[capStart,0],[capEnd,rv-1]]){
      if(!on)continue;
      const ring=pts[i].slice(0,closedU?nu:cu),c=V(),col=ring[0].c;
      ring.forEach(q=>c.add(q.p));c.divideScalar(ring.length);
      const mid=this.vert(mat,c,col,[0,0],ring[0].w);
      const fan=[];
      for(let j=0;j<ring.length;j++)fan.push([mid,ids[i][j],ids[i][(j+1)%ring.length]]);
      this.faces+=fan.length;
      this.emit(mat,fan,center);
    }
    return ids;
  }
  // 依整組三角形的平均朝向決定繞序，確保法線朝外
  emit(mat,tris,center){
    const P=this.part(mat),q=P.pos,at=k=>V(q[3*k],q[3*k+1],q[3*k+2]);
    let score=0;
    for(const [a,b,c] of tris){
      const A=at(a),B=at(b),C=at(c);
      const n=B.clone().sub(A).cross(C.clone().sub(A));
      score+=n.dot(A.add(B).add(C).divideScalar(3).sub(center));
    }
    for(const [a,b,c] of tris)score>=0?P.idx.push(a,b,c):P.idx.push(a,c,b);
  }
  geometries(){
    const out={};
    for(const [mat,P] of Object.entries(this.parts)){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(P.pos,3));
      g.setAttribute('color',new T.Float32BufferAttribute(P.col,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(P.uv,2));
      g.setAttribute('skinIndex',new T.Uint16BufferAttribute(P.si,4));
      g.setAttribute('skinWeight',new T.Float32BufferAttribute(P.sw,4));
      g.setIndex(P.idx);
      g.computeVertexNormals();
      const n=g.attributes.normal;
      for(const [a,b] of P.seams){
        const x=n.getX(a)+n.getX(b),y=n.getY(a)+n.getY(b),z=n.getZ(a)+n.getZ(b),l=Math.hypot(x,y,z)||1;
        n.setXYZ(a,x/l,y/l,z/l);n.setXYZ(b,x/l,y/l,z/l);
      }
      out[mat]=g;
    }
    return out;
  }
}

// 曲面上的點與朝外法線（有限差分）。surf: {point(u,v), center(u,v)}
export function frameOn(surf,u,v,e=1e-3){
  const p=surf.point(u,v);
  const du=surf.point(u+e,v).sub(surf.point(u-e,v));
  const dv=surf.point(u,v+e).sub(surf.point(u,v-e));
  const n=du.clone().cross(dv).normalize();
  if(n.dot(p.clone().sub(surf.center(u,v)))<0)n.negate();
  return {p,n,du:du.normalize(),dv:dv.normalize()};
}
