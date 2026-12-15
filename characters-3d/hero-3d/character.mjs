// 以程式從零建出整個角色：身體、深藍連身工作服、配件、靴子、頭部與骨架。
// 所有尺寸都由身形參數推導，拉桿改動時直接重建網格。
import * as T from 'three';
import {Builder,table,curve,clamp,lerp,smooth,sgnpow,gauss,V,frameOn} from './geometry.mjs';

// 100% = 依參考圖整理的英雄體型（約 8 頭身、寬肩窄腰）
export const SLIDERS=[
  ['height','身高','整體',85,115],
  ['head','頭部大小','整體',80,125],
  ['neck','頸粗','上半身',70,140],
  ['shoulders','肩寬','上半身',75,130],
  ['chest','胸厚','上半身',75,135],
  ['waist','腰圍','上半身',70,135],
  ['armLength','手臂長','手臂',85,115],
  ['arm','手臂粗','手臂',70,140],
  ['hips','臀寬','下半身',75,130],
  ['legLength','腿長','下半身',88,112],
  ['thigh','大腿粗','下半身',70,140],
  ['calf','小腿粗','下半身',70,140],
  ['feet','靴子大小','下半身',80,125],
];
export const defaults=()=>Object.fromEntries(SLIDERS.map(s=>[s[0],100]));
// 一般成年男性（約 7.3 頭身、肩較窄、腰較粗），對照用
export const AVERAGE={height:95,head:109,neck:88,shoulders:85,chest:90,waist:114,armLength:99,arm:84,hips:104,legLength:96,thigh:92,calf:94,feet:100};

export const BONES=['Hips','Spine','Chest','Neck','Head','LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand','LeftUpLeg','LeftLeg','LeftFoot','RightUpLeg','RightLeg','RightFoot'];
const PARENT=[-1,0,1,2,3,2,5,6,2,8,9,0,11,12,0,14,15];
const bi=Object.fromEntries(BONES.map((n,i)=>[n,i]));
const S=side=>side>0?'Left':'Right';

const C=hex=>new T.Color(hex);
const COL={
  suit:C(0x24324f),suitDark:C(0x1c2840),seam:C(0x18223a),web:C(0x4b3c2d),webDark:C(0x3a2e23),
  metal:C(0x6b5a40),zip:C(0x15181d),skin:C(0xc28e6e),lip:C(0x9e6455),stubble:C(0x5a4a40),
  hair:C(0x231912),brow:C(0x1f1610),sclera:C(0xe9e4dc),iris:C(0x4a3423),pupil:C(0x0b0806),
  boot:C(0x1d2638),bootDark:C(0x151b28),sole:C(0x1a1a1c),lace:C(0x2a2f3a),patch:C(0x161c2b),patchRing:C(0x5b6478),
};
const mix=(a,b,t)=>a.clone().lerp(b,clamp(t));

export function buildCharacter(shape){
  const s=key=>(shape[key]??100)/100;
  const b=new Builder();
  const H=1.85*s('height'), k=H/1.85;
  const L0=H/7.9, Hc=H-L0, L=L0*s('head');
  const yc=Hc*.544*s('legLength'), span=Hc-yc;
  const Y=f=>yc+span*f;
  const SH=s('shoulders'),CH=s('chest'),WA=s('waist'),HI=s('hips'),NE=s('neck'),AR=s('arm'),AL=s('armLength'),TH=s('thigh'),CA=s('calf'),FE=s('feet');
  const W=(...a)=>{const o=[];for(let i=0;i<a.length;i+=2)o.push([bi[a[i]],a[i+1]]);return o};

  // ───────── 軀幹（連身服上半與褲頭）─────────
  // [高度, 半寬, 前深, 後深, 前後偏移, 方度]
  const torsoT=table([
    [Y(-.02),.050*HI,.030,.034,-.006,2.2],
    [Y(.05), .135*HI,.072,.082,-.009,2.2],
    [Y(.12), .186*HI,.094,.114,-.012,2.3],
    [Y(.20), .180*lerp(HI,WA,.4),.098,.110,-.011,2.3],
    [Y(.30), .168*lerp(HI,WA,.7),.100,.098,-.008,2.3],
    [Y(.364),.160*WA,.101*lerp(1,WA,.5),.092,-.005,2.3],
    [Y(.465),.168*lerp(WA,SH,.45),.112*CH,.098,.003,2.4],
    [Y(.616),.183*lerp(1,SH,.6),.128*CH,.108*lerp(1,CH,.5),.012,2.6],
    [Y(.69), .190*SH,.122*CH,.108,.010,2.7],
    [Y(.80), .204*SH,.094*lerp(1,CH,.4),.094,.002,3.0],
    [Y(.864),.188*SH,.068,.076,-.004,3.0],
    [Y(.905),.112*lerp(SH,NE,.5),.058,.068,-.011,2.4],
    [Y(.94), .066*NE,.056*NE,.058*NE,-.016,2.0],
  ]);
  const torsoAt=y=>torsoT(y).map((v,i)=>i<4?v*k:i===4?v*k:v);
  function torsoPoint(th,y){
    const [hw,df,db,zc,n]=torsoAt(y),e=2/n;
    const sx=Math.sin(th),cz=Math.cos(th);
    let x=hw*sgnpow(sx,e), z=(cz>=0?df:db)*sgnpow(cz,e)+zc;
    // 胸肌與肩胛的起伏
    z+=cz>0?.010*k*CH*gauss(y-Y(.62),.05*k)*gauss(Math.abs(x)-.075*k,.05*k)*cz:0;
    z-=cz<0?.006*k*gauss(y-Y(.66),.06*k)*gauss(Math.abs(x)-.09*k,.04*k)*cz:0;
    // 腰帶上方布料微微蓬起（連身服的特徵）
    const blouse=.005*k*gauss(y-Y(.40),.025*k)*(1+.35*Math.sin(th*9));
    x+=Math.sign(x)*blouse*Math.abs(sx);z+=blouse*cz;
    return V(x,y,z);
  }
  const torsoSurf={point:torsoPoint,center:(u,y)=>V(0,y,torsoAt(y)[3])};
  function torsoW(p){
    const y=p.y,a=smooth(Y(.18),Y(.42),y),c=smooth(Y(.45),Y(.70),y);
    let wh=1-a,ws=a*(1-c),wc=a*c;
    const side=p.x>0?1:-1,ax=Math.abs(p.x);
    const sb=smooth(.12*k,.2*k,ax)*smooth(Y(.70),Y(.80),y)*.45;
    const lb=smooth(Y(.12),Y(-.04),y)*smooth(.03*k,.13*k,ax)*.35;
    const nb=smooth(Y(.93),Y(.99),y)*.5;
    return [[bi.Hips,wh*(1-lb)],[bi[S(side)+'UpLeg'],wh*lb],[bi.Spine,ws],[bi.Chest,wc*(1-sb)*(1-nb)],[bi[S(side)+'Arm'],wc*sb],[bi.Neck,wc*nb]];
  }
  const suitColor=(p,th)=>mix(COL.suit,COL.suitDark,.25+.25*Math.cos(th)*0-.1*Math.sin(p.y*40));
  b.grid('suit',24,20,(u,v)=>{
    const th=u*Math.PI*2,y=lerp(Y(-.02),Y(.95),v),p=torsoPoint(th,y);
    return {p,c:COL.suit,w:torsoW(p)};
  },{closedU:true,capStart:true});

  // ───────── 腿 ─────────
  const knee=yc*.60, ankle=yc*.095;
  const legT=table([
    [yc*.13,     .066,.070,.073],
    [yc*.22,     .056*lerp(1,CA,.4),.058,.062],
    [yc*.32,     .057*CA,.060*CA,.066*CA],
    [yc*.44,     .060*CA,.063*CA,.074*CA],
    [knee-.02*k, .061*lerp(TH,CA,.5),.070,.062],
    [yc*.70,     .071*lerp(TH,CA,.3),.074,.074],
    [yc*.85,     .082*TH,.083*TH,.086*TH],
    [yc,         .097*TH,.092*TH,.112*TH],
    [Y(.12),     .100*lerp(HI,TH,.5),.092,.118],
    [Y(.20),     .080*lerp(HI,TH,.5),.076,.092],
  ]);
  function legAxis(side,y){
    const hx=side*.092*k*lerp(1,HI,.6), kx=side*.088*k, ax=side*.100*k;
    const x=y>knee?lerp(kx,hx,(y-knee)/(Y(.10)-knee)):lerp(ax,kx,(y-ankle)/(knee-ankle));
    const z=y>knee?lerp(.012,-.006,(y-knee)/(Y(.10)-knee))*k:lerp(-.012,.012,(y-ankle)/(knee-ankle))*k;
    return V(x,y,z);
  }
  function legPoint(side,th,y){
    const [hw,df,db]=legT(y).map(v=>v*k),c=legAxis(side,y);
    const sx=Math.sin(th),cz=Math.cos(th),e=2/2.25;
    const inner=sx<0?.9:1;
    let r=1+.03*Math.sin(th*4+y*60)*smooth(yc*.30,yc*.12,y)+.018*Math.sin(y*90)*gauss(y-knee,.04*k)*Math.max(0,-cz);
    return V(c.x+side*hw*inner*sgnpow(sx,e)*r, y, c.z+(cz>=0?df:db)*sgnpow(cz,e)*r);
  }
  const legSurf=side=>({point:(th,y)=>legPoint(side,th,y),center:(th,y)=>legAxis(side,y)});
  function legW(side,y){
    const n=S(side),t=smooth(Y(.22),yc-.02*k,y),kn=smooth(knee+.06*k,knee-.05*k,y);
    return [[bi.Hips,1-t],[bi[n+'UpLeg'],t*(1-kn)],[bi[n+'Leg'],t*kn]];
  }
  for(const side of [1,-1]){
    b.grid('suit',14,18,(u,v)=>{
      const th=u*Math.PI*2,y=lerp(Y(.20),yc*.13,v);
      return {p:legPoint(side,th,y),c:COL.suit,w:legW(side,y)};
    },{closedU:true});
  }

  // ───────── 手臂 ─────────
  const ua=.186*H*AL, fa=.146*H*AL;
  function armJoints(side){
    const J=V(side*.196*k*SH,Y(.80),-.010*k);
    const E=J.clone().add(V(side*Math.sin(.075),-1,-.03).normalize().multiplyScalar(ua));
    const Wr=E.clone().add(V(side*.005,-1,.12).normalize().multiplyScalar(fa));
    return {J,E,W:Wr};
  }
  const armR=table([
    [-.35,.012,.012],[-.25,.046,.050],[-.10,.066,.066],[.05,.074*AR,.070*AR],[.25,.066*AR,.062*AR],
    [.45,.059*AR,.060*AR],[.75,.052*lerp(1,AR,.6),.052],[.95,.047,.047],[1.10,.051*AR,.049*AR],
    [1.40,.045*lerp(1,AR,.7),.041],[1.80,.037,.034],[1.94,.036,.033],[2.0,.041,.039],[2.07,.042,.040],
  ]);
  function armFrame(side,a){
    const {J,E,W:Wr}=armJoints(side);
    const capDir=V(-side*.35,1,0).normalize(),capLen=.06*k;
    let P,t;
    if(a<0){P=J.clone().addScaledVector(capDir,-a/.35*capLen);t=capDir.clone().negate()}
    else if(a<1){P=J.clone().lerp(E,a);t=E.clone().sub(J).normalize()}
    else {P=E.clone().lerp(Wr,(a-1));t=Wr.clone().sub(E).normalize()}
    // 肩頭到上臂、手肘處的方向平滑過渡
    if(a>-.1&&a<.12)t.lerp(capDir.clone().negate(),(.12-a)/.22*.5).normalize();
    const lateral=t.clone().cross(V(0,0,1)).normalize();
    const out=lateral.clone().multiplyScalar(-side), fwd=t.clone().cross(out).multiplyScalar(side).normalize();
    return {P,t,out,fwd};
  }
  function armPoint(side,th,a){
    const {P,out,fwd}=armFrame(side,a);
    let [rx,rz]=armR(a).map(v=>v*k);
    const e=2/2.1;
    const r=1+.04*Math.sin(a*42)*smooth(.82,.92,a)*smooth(1.18,1.08,a)*Math.max(0,-Math.cos(th))+.02*Math.sin(th*5)*smooth(1.86,2.0,a);
    const bump=.010*k*AR*gauss(a-.05,.12);
    return P.clone().addScaledVector(out,rx*sgnpow(Math.sin(th),e)*r+bump).addScaledVector(fwd,rz*sgnpow(Math.cos(th),e)*r);
  }
  const armSurf=side=>({point:(th,a)=>armPoint(side,th,a),center:(th,a)=>armFrame(side,a).P});
  function armW(side,a){
    const n=S(side),top=smooth(-.3,.12,a),el=smooth(.86,1.1,a),wr=smooth(1.96,2.08,a);
    const chest=(1-top)*.55,rest=1-chest;
    return [[bi.Chest,chest],[bi[n+'Arm'],rest*(1-el)],[bi[n+'ForeArm'],rest*el*(1-wr)],[bi[n+'Hand'],rest*el*wr]];
  }
  for(const side of [1,-1]){
    b.grid('suit',12,18,(u,v)=>{
      const th=u*Math.PI*2,a=lerp(-.35,2.07,v);
      const cuff=smooth(1.97,2.0,a);
      return {p:armPoint(side,th,a),c:mix(COL.suit,COL.suitDark,cuff*.5),w:armW(side,a)};
    },{closedU:true,capEnd:true});
  }

  // ───────── 配件工具 ─────────
  // 貼合曲面的口袋、袋蓋、護墊：邊緣壓進布料，內部凸起，邊牆很陡。
  function patch(mat,surf,u0,u1,v0,v1,nu,nv,thick,color,wfn,o={}){
    nu=Math.max(nu,4);nv=Math.max(nv,4);
    const ed=o.edge??.08,puff=o.puff??0;
    const grid=n=>{const a=[0,ed];for(let i=1;i<n-3;i++)a.push(ed+(1-2*ed)*i/(n-3));a.push(1-ed,1);return a};
    const gu=grid(nu),gv=grid(nv);
    b.grid(mat,nu,nv,(uu,vv,i,j)=>{
      const su=gu[j],sv=gv[i],u=lerp(u0,u1,su),v=lerp(v0,v1,sv);
      const f=frameOn(surf,u,v);
      const border=i===0||j===0||i===nv-1||j===nu-1;
      const dome=puff*Math.sin(Math.PI*su)*Math.sin(Math.PI*sv);
      const off=border?-.0015:thick+dome;
      return {p:f.p.addScaledVector(f.n,off),c:typeof color==='function'?color(su,sv):color,w:wfn(f.p)};
    },{inside:frameOn(surf,lerp(u0,u1,.5),lerp(v0,v1,.5)).p.addScaledVector(frameOn(surf,lerp(u0,u1,.5),lerp(v0,v1,.5)).n,-.2)});
  }
  function dome(mat,p,n,r,color,w,seg=5){
    const t1=Math.abs(n.y)<.9?V(0,1,0).cross(n).normalize():V(1,0,0).cross(n).normalize(),t2=n.clone().cross(t1);
    b.grid(mat,seg,2,(u,v)=>{
      const a=u*Math.PI*2,ph=v*Math.PI/2;
      const q=p.clone().addScaledVector(t1,Math.cos(a)*Math.cos(ph)*r).addScaledVector(t2,Math.sin(a)*Math.cos(ph)*r).addScaledVector(n,Math.sin(ph)*r*.55);
      return {p:q,c:color,w};
    },{closedU:true,inside:p.clone().addScaledVector(n,-r)});
  }
  function onSurf(surf,u,v,off=0){const f=frameOn(surf,u,v);return {p:f.p.addScaledVector(f.n,off),n:f.n,du:f.du,dv:f.dv}}
  // 圓角方塊（扣環、袋子）
  function rbox(mat,c,ax,ay,az,hx,hy,hz,color,w,res=[8,5],e=.35){
    b.grid(mat,res[0],res[1],(u,v)=>{
      const th=u*Math.PI*2,ph=lerp(-Math.PI/2,Math.PI/2,v);
      const cp=Math.cos(ph);
      return {p:c.clone().addScaledVector(ax,hx*sgnpow(cp,e)*sgnpow(Math.cos(th),e)).addScaledVector(ay,hy*sgnpow(Math.sin(ph),e)).addScaledVector(az,hz*sgnpow(cp,e)*sgnpow(Math.sin(th),e)),c:color,w};
    },{closedU:true,inside:c});
  }
  // 圓環／D 環
  function ringMesh(mat,c,ax,ay,rx,ry,r,color,w,seg=10,side=4,dShape=false){
    const az=ax.clone().cross(ay).normalize();
    b.grid(mat,seg,side,(u,v)=>{
      const a=u*Math.PI*2,bb=v*Math.PI*2;
      let cx=Math.cos(a)*rx,cy=Math.sin(a)*ry;
      if(dShape&&cy>0)cy=Math.min(cy,ry*.35);
      const dir=V(Math.cos(a),Math.sin(a),0);
      const q=c.clone().addScaledVector(ax,cx+dir.x*Math.cos(bb)*r).addScaledVector(ay,cy+dir.y*Math.cos(bb)*r).addScaledVector(az,Math.sin(bb)*r);
      return {p:q,c:color,w};
    },{closedU:true,closedV:true});
  }
  // 繞肢體／腰部一圈的織帶，可附扣環
  function band(mat,surf,v,h,nu,color,wfn,inOff=.002,outOff=.008){
    const prof=[[-h/2,inOff],[-h/2,outOff],[h/2,outOff],[h/2,inOff]];
    b.grid(mat,nu,4,(u,vv,i)=>{
      const th=u*Math.PI*2,[dv,off]=prof[i];
      const f=frameOn(surf,th,v+dv);
      return {p:f.p.addScaledVector(f.n,off),c:color,w:wfn(f.p)};
    },{closedU:true,closedV:true,inside:surf.center(0,v)});
  }
  // 沿曲面走的帶子（吊帶、肩章）。path: [[u,v],...]
  function strap(mat,surf,path,n,width,thick,color,wfn){
    const idx=path.map((_,i)=>i),cu=curve(idx,path.map(q=>q[0])),cv=curve(idx,path.map(q=>q[1]));
    const at=t=>[cu(t*(path.length-1)),cv(t*(path.length-1))];
    const prof=[[-.5,.0015],[.5,.0015],[.5,thick],[-.5,thick]];
    b.grid(mat,4,n,(u,v,i,j)=>{
      const [pu,pv]=at(v),f=frameOn(surf,pu,pv);
      const [qu,qv]=at(Math.min(1,v+.01)),[ru,rv]=at(Math.max(0,v-.01));
      const t=surf.point(qu,qv).sub(surf.point(ru,rv)).normalize();
      const lat=f.n.clone().cross(t).normalize();
      const [a,off]=prof[j];
      return {p:f.p.addScaledVector(lat,a*width).addScaledVector(f.n,off),c:color,w:wfn(f.p)};
    },{closedU:true,capStart:true,capEnd:true});
  }
  const snap=(surf,u,v,off,w)=>{const f=onSurf(surf,u,v,off);dome('metal',f.p,f.n,.0055*k,COL.metal,w)};

  // ───────── 連身服細節 ─────────
  const Wt=p=>torsoW(p);
  // 中央拉鍊：領口到胯下
  patch('metal',torsoSurf,-.02,.02,Y(.02),Y(.93),4,14,.0022,COL.zip,Wt,{edge:.2});
  for(const side of [1,-1]){
    const sg=th=>side*th;
    // 上排胸袋 + 袋蓋 + 按扣
    patch('suit',torsoSurf,sg(.13),sg(.56),Y(.66),Y(.745),5,4,.006,COL.suit,Wt,{puff:.002});
    patch('suit',torsoSurf,sg(.115),sg(.575),Y(.73),Y(.775),5,3,.0095,COL.suitDark,Wt);
    snap(torsoSurf,sg(.345),Y(.742),.011,Wt(torsoPoint(sg(.345),Y(.742))));
    // 下排兩個小口袋
    for(const [a0,a1] of [[.10,.31],[.335,.55]]){
      patch('suit',torsoSurf,sg(a0),sg(a1),Y(.53),Y(.615),4,4,.007,COL.suit,Wt,{puff:.002});
      patch('suit',torsoSurf,sg(a0-.012),sg(a1+.012),Y(.60),Y(.645),4,3,.0105,COL.suitDark,Wt);
      const am=(a0+a1)/2;
      snap(torsoSurf,sg(am),Y(.615),.012,Wt(torsoPoint(sg(am),Y(.615))));
      patch('web',torsoSurf,sg(am-.025),sg(am+.025),Y(.555),Y(.60),4,4,.009,COL.web,Wt,{edge:.15});
    }
    // 吊帶：前胸往上越過肩膀，再沿背後往下
    const strapPath=[[.74,Y(.62)],[.72,Y(.74)],[.80,Y(.86)],[Math.PI/2,Y(.905)],[Math.PI-.80,Y(.86)],[Math.PI-.72,Y(.70)],[Math.PI-.70,Y(.42)]].map(([th,y])=>[side*th,y]);
    strap('web',torsoSurf,strapPath,22,.040*k,.0065,COL.web,Wt);
    // 吊帶扣環與 D 環
    const fb=onSurf(torsoSurf,side*.74,Y(.665),.009);
    rbox('metal',fb.p,fb.du.clone().multiplyScalar(side),fb.dv,fb.n,.026*k,.012*k,.004*k,COL.metal,Wt(fb.p),[6,3],.25);
    const fd=onSurf(torsoSurf,side*.74,Y(.62),.010);
    ringMesh('metal',fd.p.clone().addScaledVector(fd.dv,-.012*k),fd.du,fd.dv,.016*k,.014*k,.0028*k,COL.metal,Wt(fd.p),8,3,true);
    // 肩章
    strap('suit',torsoSurf,[[side*Math.PI/2,Y(.915)],[side*Math.PI/2,Y(.885)],[side*Math.PI/2,Y(.835)]],5,.036*k,.005,COL.suitDark,Wt);
    const ep=onSurf(torsoSurf,side*Math.PI/2,Y(.905),.007);
    dome('metal',ep.p,ep.n,.0055*k,COL.metal,Wt(ep.p));
  }
  // 腰帶 + 方扣 + 兩側 D 環
  const beltY=Y(.33);
  band('web',torsoSurf,beltY,.044*k,24,COL.web,Wt,.0015,.0085);
  {const f=onSurf(torsoSurf,0,beltY,.012);
    rbox('metal',f.p,f.du,f.dv,f.n,.034*k,.026*k,.005*k,COL.metal,Wt(f.p),[10,5],.2);
    rbox('web',f.p.clone().addScaledVector(f.n,.002),f.du,f.dv,f.n,.022*k,.016*k,.0045*k,COL.webDark,Wt(f.p),[8,4],.3);
    for(const side of [1,-1]){
      const d=onSurf(torsoSurf,side*.62,beltY-.03*k,.010);
      ringMesh('metal',d.p,d.du,d.dv,.015*k,.017*k,.0028*k,COL.metal,Wt(d.p),8,3,true);
    }}
  // 立領
  const neckBot=Y(.86), neckTop=Hc+.04*k;
  const neckR=y=>{const t=smooth(neckBot,neckBot+.06*k,y);return [lerp(.068,.059,t)*NE*k,lerp(.062,.055,t)*NE*k,lerp(-.022,-.012,(y-neckBot)/(neckTop-neckBot))*k]};
  {
    const y0=Y(.90),y1=y0+.062*k;
    const prof=[[0,.004],[0,.012],[1,.017],[1,.007]];
    b.grid('suit',22,4,(u,v,i)=>{
      const th=u*Math.PI*2,[t,off]=prof[i],y=lerp(y0,y1,t),[rx,rz,cz]=neckR(y);
      const p=V(Math.sin(th)*(rx+off),y,cz+Math.cos(th)*(rz+off));
      return {p,c:i>1?COL.suitDark:COL.suit,w:[[bi.Chest,.6-.4*t],[bi.Neck,.4+.4*t]]};
    },{closedU:true,closedV:true,inside:V(0,(y0+y1)/2,-.012*k)});
    const [rx,rz,cz]=neckR(y1-.012*k);
    dome('metal',V(0,y1-.014*k,cz+rz+.018),V(0,0,1),.0055*k,COL.metal,[[bi.Neck,1]]);
  }

  // ───────── 手臂配件 ─────────
  for(const side of [1,-1]){
    const as=armSurf(side),Wa=a=>armW(side,a),wa=p=>null;
    const wAt=(a)=>()=>Wa(a);
    // 上臂口袋 + 袋蓋 + 按扣（外側）
    patch('suit',as,1.15,2.0,.30,.52,4,4,.0065,COL.suit,()=>Wa(.4),{puff:.002});
    patch('suit',as,1.10,2.05,.27,.33,4,3,.0095,COL.suitDark,()=>Wa(.3));
    snap(as,1.57,.31,.011,Wa(.31));
    // 臂帶
    band('web',as,.58,.030*k/ua,10,COL.web,()=>Wa(.58),.002,.0075);
    const ab=onSurf(as,Math.PI/2,.58,.009);
    rbox('metal',ab.p,ab.dv,ab.du,ab.n,.016*k,.013*k,.004*k,COL.metal,Wa(.58),[6,3],.25);
    // 手肘菱格護墊（後側）
    patch('quilt',as,Math.PI-1.05,Math.PI+1.05,.80,1.16,6,6,.006,COL.suit,()=>Wa(.98),{puff:.004,edge:.06});
    // 袖口調整片
    patch('suit',as,1.0,2.1,1.86,1.99,3,4,.0065,COL.suitDark,()=>Wa(1.92),{edge:.2});
    // 左臂圓形臂章
    if(side>0){
      const pc=onSurf(as,Math.PI/2,.12,.006);
      const t1=pc.dv.clone().negate(),t2=pc.n.clone().cross(t1).normalize();
      b.grid('suit',12,3,(u,v,i)=>{
        const a=u*Math.PI*2,r=[.0,.022,.034][i]*k;
        const f=frameOn(as,Math.PI/2+Math.sin(a)*r/(.075*k),.12+Math.cos(a)*r/(.186*H*AL)*1.0);
        return {p:f.p.addScaledVector(f.n,i===2?-.001:.0045),c:i===1?COL.patchRing:COL.patch,w:Wa(.12)};
      },{closedU:true,inside:pc.p.clone().addScaledVector(pc.n,-.1)});
    }
  }

  // ───────── 腿部配件 ─────────
  for(const side of [1,-1]){
    const ls=legSurf(side),Wl=p=>legW(side,p.y);
    const sg=th=>th;
    // 大腿側口袋
    patch('suit',ls,.30,1.55,yc*.74,yc*.92,5,5,.009,COL.suit,Wl,{puff:.004});
    patch('suit',ls,.26,1.59,yc*.895,yc*.955,5,3,.012,COL.suitDark,Wl);
    snap(ls,.92,yc*.915,.014,legW(side,yc*.915));
    patch('web',ls,.86,.98,yc*.84,yc*.905,3,4,.013,COL.web,Wl,{edge:.15});
    // 兩條腿帶 + 扣環
    for(const y of [yc*.705,yc*.655]){
      band('web',ls,y,.027*k,12,COL.web,Wl,.0025,.0085);
      const f=onSurf(ls,1.1,y,.011);
      rbox('metal',f.p,f.du,f.dv,f.n,.016*k,.014*k,.004*k,COL.metal,legW(side,y),[6,3],.25);
    }
    // 膝蓋菱格護墊
    patch('quilt',ls,-1.0,1.0,yc*.50,yc*.645,7,7,.008,COL.suit,Wl,{puff:.006,edge:.06});
    // 小腿外側調整片
    for(const y of [yc*.45,yc*.38]){
      patch('web',ls,1.35,1.8,y-.012*k,y+.012*k,3,3,.006,COL.web,Wl,{edge:.2});
    }
    // 腳踝綁帶
    band('web',ls,yc*.21,.024*k,12,COL.web,Wl,.002,.0075);
    const fa2=onSurf(ls,1.2,yc*.21,.011);
    rbox('metal',fa2.p,fa2.du,fa2.dv,fa2.n,.015*k,.013*k,.004*k,COL.metal,legW(side,yc*.21),[6,3],.25);
  }

  // ───────── 手 ─────────
  for(const side of [1,-1]){
    const {E,W:Wr}=armJoints(side);
    const down=Wr.clone().sub(E).normalize();
    const out=down.clone().cross(V(0,0,1)).normalize().multiplyScalar(-side);
    const fwd=down.clone().cross(out).multiplyScalar(side).normalize();
    const hand=bi[S(side)+'Hand'],hw=[[hand,1]];
    const at=(d,f,o)=>Wr.clone().addScaledVector(down,d*k).addScaledVector(fwd,f*k).addScaledVector(out,o*k);
    const palmT=table([[-.012,.054,.034],[.02,.062,.036],[.06,.078,.032],[.096,.082,.027]]);
    b.grid('skin',8,4,(u,v)=>{
      const th=u*Math.PI*2,d=lerp(-.012,.096,v),[w,t]=palmT(d);
      return {p:at(d,w/2*sgnpow(Math.cos(th),.8),t/2*sgnpow(Math.sin(th),.8)),c:COL.skin,w:hw};
    },{closedU:true,capEnd:true});
    // 四指（微彎向掌心）＋拇指
    const fingers=[[.029,[.042,.026,.022],.0098],[.010,[.046,.029,.024],.0102],[-.009,[.043,.027,.022],.0097],[-.027,[.034,.021,.019],.0086]];
    const curl=[.20,.32,.25];
    for(const [fo,lens,r0] of fingers){
      const pts=[at(.093,fo,-.002)];let ang=0,p=pts[0].clone();
      for(let j=0;j<3;j++){ang+=curl[j];const dir=down.clone().multiplyScalar(Math.cos(ang)).addScaledVector(out,-Math.sin(ang));p=p.clone().addScaledVector(dir,lens[j]*k);pts.push(p)}
      b.grid('skin',5,4,(u,v,i)=>{
        const th=u*Math.PI*2,c=pts[i],r=r0*k*(1-.22*i/3);
        const dir=(i<3?pts[i+1].clone().sub(c):c.clone().sub(pts[i-1])).normalize();
        const s1=fwd.clone(),s2=dir.clone().cross(s1).normalize();
        return {p:c.clone().addScaledVector(s1,Math.cos(th)*r).addScaledVector(s2,Math.sin(th)*r*.92),c:COL.skin,w:hw};
      },{closedU:true,capEnd:true,inside:pts[1]});
    }
    {
      const base=at(.022,.026,-.006),dir1=down.clone().add(fwd.clone().multiplyScalar(.85)).addScaledVector(out,-.3).normalize();
      const p1=base.clone().addScaledVector(dir1,.042*k),dir2=dir1.clone().add(down.clone().multiplyScalar(.5)).addScaledVector(out,-.35).normalize(),p2=p1.clone().addScaledVector(dir2,.034*k);
      const pts=[base,p1,p2,p2.clone().addScaledVector(dir2,.002*k)];
      b.grid('skin',5,4,(u,v,i)=>{
        const th=u*Math.PI*2,c=pts[i],r=[.0135,.0118,.0098,.008][i]*k;
        const dir=(i<3?pts[i+1].clone().sub(c):c.clone().sub(pts[i-1])).normalize();
        const s1=out.clone(),s2=dir.clone().cross(s1).normalize();
        return {p:c.clone().addScaledVector(s1,Math.cos(th)*r).addScaledVector(s2,Math.sin(th)*r),c:COL.skin,w:hw};
      },{closedU:true,capEnd:true,inside:pts[1]});
    }
  }

  // ───────── 靴子 ─────────
  const sole=[];
  for(const side of [1,-1]){
    const leg=bi[S(side)+'Leg'],foot=bi[S(side)+'Foot'];
    const A=V(side*.100*k,ankle,-.012*k);
    const bw=y=>{const t=smooth(ankle+.07*k,ankle-.01*k,y);return [[leg,1-t],[foot,t]]};
    const len=.30*k*FE, heel=A.z-.072*k*FE, toe=heel+len, soleT=.022*k;
    // 靴筒（被褲管蓋住，只露出下緣）
    const top=yc*.20;
    const shaftT=table([[ankle*.75,.046,.050,.056],[ankle*1.5,.048,.053,.058],[top,.052,.057,.062]]);
    b.grid('boot',12,4,(u,v)=>{
      const th=u*Math.PI*2,y=lerp(top,ankle*.75,v);
      const [hw,df,db]=shaftT(y).map(q=>q*k*lerp(1,CA,.3));
      return {p:V(A.x+side*hw*Math.sin(th),y,A.z+(Math.cos(th)>0?df:db)*Math.cos(th)),c:COL.boot,w:bw(y)};
    },{closedU:true});
    // 靴身：由腳跟沿腳尖方向放樣
    const bodyT=table([[0,.030,.085],[.04,.044,.105],[.16,.049,.116],[.32,.051,.118],[.50,.053,.104],[.66,.055,.090],[.80,.054,.082],[.92,.047,.075],[1,.024,.062]]);
    b.grid('boot',12,9,(u,v)=>{
      const th=u*Math.PI*2,f=v,[w,h]=bodyT(f).map(q=>q*k*FE**.4*(1));
      const ww=w*FE**.6,bot=soleT+(f>.9?.006*k*(f-.9)/.1:0),cy=(bot+h)/2,hh=(h-bot)/2;
      const z=lerp(heel,toe,f);
      const p=V(A.x+side*ww*sgnpow(Math.sin(th),.9),cy+hh*sgnpow(Math.cos(th),Math.cos(th)>0?1:.6),z);
      return {p,c:mix(COL.boot,COL.bootDark,f>.8?.6:0),w:[[foot,1]]};
    },{closedU:true});
    // 鞋底
    const soleW=table([[0,.034],[.1,.046],[.35,.045],[.55,.05],[.72,.059],[.9,.054],[1,.03]]);
    b.grid('sole',8,8,(u,v)=>{
      const th=u*Math.PI*2,f=lerp(-.01,1.01,v),w=soleW(clamp(f))*k*FE**.6+.0015*k;
      const thick=(f<.3?soleT*1.15:soleT*.9)+(f>.92?.004*k:0);
      const y=thick/2+thick/2*sgnpow(Math.cos(th),.4)+(f>.9?.006*k*(f-.9)/.1:0);
      return {p:V(A.x+side*w*sgnpow(Math.sin(th),.4),Math.max(0,y),lerp(heel-.006*k,toe+.006*k,f)),c:COL.sole,w:[[foot,1]]};
    },{closedU:true,capStart:true,capEnd:true});
    sole.push([foot,V(A.x,0,heel),V(A.x,0,toe-.03*k)]);
    // 鞋帶：腳背上交叉的帶子
    for(let i=0;i<4;i++){
      const f=.36+i*.09,[w,h]=bodyT(f).map(q=>q*k*FE**.4);
      const c=V(A.x,h+.0035*k,lerp(heel,toe,f));
      for(const s2 of [1,-1]){
        const ax=V(1,0,s2*.55).normalize();
        rbox('boot',c,ax,V(0,1,0),V(0,0,1).cross(ax).normalize(),.020*k,.0035*k,.0045*k,COL.lace,[[foot,1]],[4,2],.4);
      }
    }
  }

  // ───────── 頸部 ─────────
  b.grid('skin',14,5,(u,v)=>{
    const th=u*Math.PI*2,y=lerp(neckBot,neckTop,v),[rx,rz,cz]=neckR(y);
    const adam=.006*k*gauss(y-(Hc-.06*k),.015*k)*gauss(th,.3);
    const p=V(Math.sin(th)*rx,y,cz+Math.cos(th)*(rz+adam));
    const st=smooth(Hc-.07*k,Hc-.01*k,y)*Math.max(0,Math.cos(th));
    return {p,c:mix(COL.skin,COL.stubble,st*.35),w:[[bi.Neck,1-v*.6],[bi.Head,v*.6]]};
  },{closedU:true});

  // ───────── 頭部 ─────────
  const HC=V(0,Hc+L/2,.006*k);
  const xw=curve([-1,-.88,-.7,-.45,-.2,0,.2,.5,.8,1],[0,.17,.24,.29,.325,.335,.335,.31,.20,0]);
  const zf=curve([-1,-.94,-.82,-.6,-.3,0,.2,.5,.8,1],[0,.22,.30,.34,.39,.40,.40,.37,.25,0]);
  const zb=curve([-1,-.7,-.45,-.2,.15,.5,.8,1],[0,.18,.33,.43,.46,.42,.26,0]);
  function headPoint(th,ph){
    const yn=Math.cos(ph),e=.85;
    const sx=Math.sin(th),cz=Math.cos(th);
    let x=xw(yn)*L*sgnpow(sx,e), y=.5*L*yn, z=(cz>=0?zf(yn):zb(yn))*L*sgnpow(cz,e);
    // 下顎往前收窄
    x*=1-.18*smooth(-.5,-1,yn)*Math.max(0,cz);
    const X=x/L,Yn=y/L,front=smooth(.15,.65,cz),ax=Math.abs(X);
    let dz=0,dx=0;
    if(front>0){
      const np=curve([-.24,-.22,-.205,-.18,-.14,-.05,.03,.06],[0,.02,.07,.10,.085,.045,.025,0])(Yn);
      const nw=curve([-.24,-.18,-.14,.03],[.05,.055,.04,.028])(Yn);
      dz+=np*Math.exp(-(X*X)/(2*nw*nw));
      dz+=.032*gauss(ax-.055,.026)*gauss(Yn+.195,.022);
      dz+=.030*gauss(Yn-.065,.03)*gauss(ax-.11,.11);
      dz-=.034*gauss(ax-.135,.058)*gauss(Yn-.005,.046);
      dz+=.028*gauss(Yn+.265,.018)*gauss(X,.085);
      dz-=.014*gauss(Yn+.287,.007)*gauss(X,.095);
      dz+=.024*gauss(Yn+.307,.020)*gauss(X,.075);
      dz+=.032*gauss(Yn+.40,.045)*gauss(X,.09);
      dz*=front;
    }
    const cheek=gauss(ax-.21,.06)*gauss(Yn+.05,.06);
    dz+=.016*cheek*smooth(-.2,.6,cz);dx+=.014*cheek;
    dx-=.012*gauss(ax-.30,.05)*gauss(Yn-.12,.06);
    return V(x+Math.sign(x)*dx*L,y,z+dz*L).add(HC);
  }
  const headSurf={point:(th,ph)=>headPoint(th,ph),center:()=>HC};
  // 臉部區域的格線較密：前方欄位與眉毛到下巴之間的列
  const thOf=u=>2*Math.PI*u-.55*Math.sin(2*Math.PI*u);
  const phOf=curve([0,.18,.92,1],[0,.30*Math.PI,.95*Math.PI,Math.PI]);
  const headUV=(x,y)=>{const yn=clamp((y-HC.y)/(.5*L),-.999,.999),ph=Math.acos(yn);const w=xw(yn)*L||1e-6;return [Math.asin(clamp(sgnpow(clamp(x/w,-1,1),1/.85),-1,1)),ph]};
  b.grid('skin',30,26,(u,v)=>{
    const th=thOf(u),ph=phOf(v),p=headPoint(th,ph);
    const X=(p.x-HC.x)/L,Yn=(p.y-HC.y)/L,cz=Math.cos(th),front=smooth(0,.6,cz);
    const lips=gauss(Yn+.287,.028)*gauss(X,.075)*front;
    const stub=front*smooth(-.12,-.26,Yn)*(1-lips*1.6)+smooth(.5,-.2,cz)*smooth(-.1,-.3,Yn)*.6*(cz>-.2?1:0);
    const nostril=gauss(Math.abs(X)-.03,.012)*gauss(Yn+.212,.008)*front;
    const socket=gauss(Math.abs(X)-.135,.05)*gauss(Yn-.005,.035)*front;
    let c=mix(COL.skin,COL.stubble,clamp(stub)*.42);
    c=mix(c,COL.lip,clamp(lips*1.2));
    c=c.multiplyScalar(1-.28*nostril-.12*socket);
    return {p,c,w:[[bi.Head,1]]};
  },{closedU:true,inside:HC});
  // 眼睛 + 眼瞼
  for(const side of [1,-1]){
    const ec=V(side*.135*L,.005*L,.328*L).add(HC),r=.052*L;
    b.grid('eye',8,6,(u,v)=>{
      const a=u*Math.PI*2,ph=v*Math.PI;
      const d=V(Math.sin(ph)*Math.sin(a),Math.sin(ph)*Math.cos(a),Math.cos(ph));
      const fz=d.z;
      const c=fz>.97?COL.pupil:fz>.86?COL.iris:COL.sclera;
      return {p:ec.clone().addScaledVector(d,r),c,w:[[bi.Head,1]]};
    },{closedU:true,inside:ec});
    for(const [p0,p1] of [[.10,.37],[.68,.88]]){
      b.grid('skin',9,3,(u,v)=>{
        const a=lerp(-1.9,1.9,u),ph=lerp(p0,p1,v)*Math.PI;
        const d=V(Math.sin(ph)*Math.sin(a),Math.cos(ph),Math.sin(ph)*Math.cos(a));
        return {p:ec.clone().addScaledVector(d,r*1.09),c:COL.skin.clone().multiplyScalar(.92),w:[[bi.Head,1]]};
      },{inside:ec});
    }
    // 眉毛
    b.grid('hair',6,2,(u,v)=>{
      const X=side*lerp(.055,.235,u),Yc=curve([0,.4,1],[.083,.096,.078])(u),hh=lerp(.019,.008,u);
      const [th,ph]=headUV(HC.x+X*L,HC.y+(Yc+(v-.5)*2*hh)*L);
      const f=frameOn(headSurf,th,ph);
      return {p:f.p.addScaledVector(f.n,.0022*k*(1-Math.abs(v-.5))),c:COL.brow,w:[[bi.Head,1]]};
    },{inside:HC});
    // 耳朵
    const [eth,eph]=[side*Math.PI/2,Math.acos(-.14)];
    const ep=headPoint(eth,eph),ear=V(ep.x+side*.012*L,ep.y,ep.z-.035*L);
    const up=V(0,Math.cos(.2),-Math.sin(.2)),back=V(side*.12,Math.sin(.2),-Math.cos(.2)).normalize(),outA=(()=>{const o=up.clone().cross(back).normalize();return o.x*side<0?o.negate():o})();
    b.grid('skin',10,6,(u,v)=>{
      const a=u*Math.PI*2,ph=lerp(-Math.PI/2,Math.PI/2,v),cp=Math.cos(ph);
      let o=Math.sin(ph)*.055*L;
      const ra=cp,inner=Math.sin(ph)>0?1-.45*cp*cp*cp*cp:1;
      o*=inner;
      const p=ear.clone().addScaledVector(up,Math.cos(a)*ra*.135*L).addScaledVector(back,Math.sin(a)*ra*.085*L*(Math.sin(a)<0?.8:1)).addScaledVector(outA,o);
      return {p,c:mix(COL.skin,C(0xb87764),.25),w:[[bi.Head,1]]};
    },{closedU:true,inside:ear.clone().addScaledVector(outA,-.01)});
  }
  // 頭髮：短髮，頂部有份量，髮際線在額頭、鬢角、後頸
  const hairline=curve([0,.6,1.1,1.3,1.45,1.75,2.2,Math.PI],[.50,.44,.22,-.02,.10,.06,-.24,-.42]);
  b.grid('hair',28,9,(u,v)=>{
    const th=u*Math.PI*2-Math.PI,at=Math.abs(th);
    const yh=hairline(at),phMax=Math.acos(yh),ph=lerp(.03,phMax,v);
    const f=frameOn(headSurf,th,ph);
    const yn=Math.cos(ph),top=smooth(.1,.85,yn);
    let t=lerp(.004,.016,top)*k+.0025*k*Math.sin(th*7+yn*9)*top*smooth(.05,.4,ph);
    t=Math.max(.0013,t*(1-smooth(.72,1,v)));
    
    const p=f.p.addScaledVector(f.n,t);
    if(Math.cos(th)>.6&&v>.7&&v<.97)p.z+=.004*k;
    const shade=.85+.3*(.5+.5*Math.sin(th*13+yn*21));
    return {p,c:COL.hair.clone().multiplyScalar(shade),w:[[bi.Head,1]]};
  },{closedU:true,inside:HC});

  // ───────── 骨架 ─────────
  const rest=[];
  rest[bi.Hips]=V(0,Y(.10),-.01*k);
  rest[bi.Spine]=V(0,Y(.33),-.012*k);
  rest[bi.Chest]=V(0,Y(.62),0);
  rest[bi.Neck]=V(0,neckBot+.02*k,-.02*k);
  rest[bi.Head]=V(0,Hc+.02*k,-.01*k);
  for(const side of [1,-1]){
    const {J,E,W:Wr}=armJoints(side),n=S(side);
    rest[bi[n+'Arm']]=J;rest[bi[n+'ForeArm']]=E;rest[bi[n+'Hand']]=Wr;
    rest[bi[n+'UpLeg']]=legAxis(side,Y(.10));rest[bi[n+'Leg']]=legAxis(side,knee);rest[bi[n+'Foot']]=V(side*.100*k,ankle,-.012*k);
  }
  const bones=BONES.map((name,i)=>{const bone=new T.Bone();bone.name=name;return bone});
  bones.forEach((bone,i)=>{
    const p=PARENT[i];
    bone.position.copy(p<0?rest[i]:rest[i].clone().sub(rest[p]));
    if(p>=0)bones[p].add(bone);
  });
  // 鞋底接觸點（以腳骨為基準），讓動畫時腳踩在地上
  const contacts=sole.flatMap(([foot,h,t])=>[[foot,h.clone().sub(rest[foot])],[foot,t.clone().sub(rest[foot])]]);

  const geos=b.geometries();
  let tris=0;for(const g of Object.values(geos))tris+=g.index.count/3;
  const heads=(Hc+L)/L;
  return {geos,bones,rest,contacts,stats:{faces:b.faces,tris,heads,height:Hc+L,shoulder:2*(armJoints(1).J.x+.074*k*AR+.01*k*AR)/L,waist:2*torsoAt(Y(.364))[0]/L}};
}
