const enamel=hullMat(0x5a7189,.42,.4)
const caution=hullMat(0xf2ae46,.49,.51)
const alloy=hullMat(0xcedeef,.29,.72)
function crate(id,label,x,z,w,h,d,rot,main){
 // Refined hard cases: lacquered paint with clear coat, polished trim, dents, scratches and chipped edges.
 const g=prop(id,label,x,z);g.rotation.y=rot
 let ls=[...id].reduce((s,c)=>Math.imul(s^c.charCodeAt(0),16777619)>>>0,2166136261)
 const rr=(a=0,b=1)=>(ls=(Math.imul(ls,1664525)+1013904223)>>>0,a+(b-a)*ls/4294967296)
 const paintHex='#'+main.color.getHexString()

 // Paint layer baked into the colour map: scuffs, scratches, chipped edges showing bare metal, a little rust.
 const wear=ct(512,512,(ctx,W,H)=>{
  ctx.fillStyle=paintHex;ctx.fillRect(0,0,W,H)
  for(let i=0;i<40;i++){ctx.fillStyle=`rgba(255,255,255,${rr(.015,.04)})`;ctx.beginPath();ctx.arc(rr(0,W),rr(0,H),rr(20,90),0,Math.PI*2);ctx.fill()}
  for(let i=0;i<26;i++){ctx.fillStyle=`rgba(0,0,0,${rr(.03,.08)})`;ctx.beginPath();ctx.arc(rr(0,W),rr(0,H),rr(12,60),0,Math.PI*2);ctx.fill()}
  ctx.lineCap='round'
  for(let i=0;i<70;i++){
   ctx.strokeStyle=rr()<.7?`rgba(205,212,218,${rr(.25,.6)})`:`rgba(20,20,20,${rr(.2,.4)})`
   ctx.lineWidth=rr(.6,1.8);ctx.beginPath();let px=rr(0,W),py=rr(0,H);ctx.moveTo(px,py)
   const a=rr(0,Math.PI*2),len=rr(15,90);ctx.lineTo(px+Math.cos(a)*len,py+Math.sin(a)*len);ctx.stroke()
  }
  for(let i=0;i<34;i++){
   const edge=rr()<.5,px=edge?(rr()<.5?rr(0,18):W-rr(0,18)):rr(0,W),py=edge?rr(0,H):(rr()<.5?rr(0,18):H-rr(0,18))
   ctx.fillStyle='#b9c0c6';ctx.beginPath()
   for(let k=0;k<7;k++){const a=k/7*Math.PI*2,rad=rr(3,11);k?ctx.lineTo(px+Math.cos(a)*rad,py+Math.sin(a)*rad):ctx.moveTo(px+Math.cos(a)*rad,py+Math.sin(a)*rad)}
   ctx.fill()
   if(rr()<.35){ctx.fillStyle='rgba(122,62,28,.55)';ctx.beginPath();ctx.arc(px+rr(-4,4),py+rr(-4,4),rr(2,6),0,Math.PI*2);ctx.fill()}
  }
 })
 const paint=new T.MeshPhysicalMaterial({color:0xffffff,map:wear,metalness:.5,roughness:.34,clearcoat:.85,clearcoatRoughness:.14,envMapIntensity:2.4,bumpMap:metalMap,bumpScale:.0015})
 const gloss=(c,metal=.6,rough=.3,env=2.2)=>new T.MeshPhysicalMaterial({color:c,metalness:metal,roughness:rough,clearcoat:.6,clearcoatRoughness:.2,envMapIntensity:env,map:metalMap})
 const trimBlack=gloss(0x14181e,.55,.32),trimIron=gloss(0x4b5868,.75,.28,2.4),trimDark=gloss(0x222932,.6,.3)
 const steel=gloss(0xc4ccd2,.92,.2,2.8),latchBrass=gloss(0xb07a4a,.85,.24,2.6),markGold=gloss(0xe0a050,.85,.25,2.6)
 const gasket=std(0x0d0f12,{roughness:.9})

 // Box with rounded edges and soft dents pressed into chosen faces.
 function dentedBox(m,cx,cy,cz,bw,bh,bd,q,dents){
  q=min(q,bw*.47,bd*.47,bh*.47)
  const geo=new T.BoxGeometry(bw,bh,bd,20,10,20),p=geo.attributes.position
  const k=vec(bw/2-q,bh/2-q,bd/2-q),half={x:bw/2,y:bh/2,z:bd/2}
  for(let i=0;i<p.count;i++){
   const v=new V().fromBufferAttribute(p,i)
   for(let a of ['x','y','z'])if(v[a]&&abs(v[a])<k[a]+1e-5)v[a]=Math.sign(v[a])*k[a]
   const center=v.clone().clamp(k.clone().negate(),k),dv=v.sub(center).normalize()
   center.addScaledVector(dv,q)
   for(const dn of dents){
    if(abs(center[dn.axis]-dn.sign*half[dn.axis])>q*.6)continue
    const [u1,u2]=['x','y','z'].filter(a=>a!==dn.axis)
    const du=Math.hypot(center[u1]-dn.c[u1],center[u2]-dn.c[u2])
    if(du<dn.r){const f=(1+Math.cos(Math.PI*du/dn.r))/2;center[dn.axis]-=dn.sign*dn.depth*f}
   }
   p.setXYZ(i,center.x,center.y,center.z)
  }
  geo.computeVertexNormals()
  return part(g,geo,m,cx,cy,cz,'Dented shell')
 }
 const dents=[]
 const nDents=2+Math.floor(rr(0,3))
 for(let i=0;i<nDents;i++){
  const onSide=rr()<.5,axis=onSide?'x':'z',sign=rr()<.5?-1:1
  const c={x:rr(-w*.3,w*.3),y:rr(-h*.25,h*.2),z:rr(-d*.3,d*.3)}
  dents.push({axis,sign,c,r:rr(.07,.14)*Math.min(1,w),depth:rr(.006,.016)})
 }
 const lidDents=[{axis:'y',sign:1,c:{x:rr(-w*.25,w*.25),y:0,z:rr(-d*.25,d*.25)},r:rr(.08,.13),depth:rr(.004,.009)}]

 // ---------- Shell ----------
 box(g,trimBlack,0,h*.49,0,w*.98,h*.9,d*.98,.081)
 dentedBox(paint,0,h*.52,0,w,h*.77,d,.073,dents)
 box(g,gasket,0,h*.803,0,w+.02,.044,d+.025,.019)
 dentedBox(paint,0,h*.926,0,w+.017,h*.187,d+.018,.046,lidDents)
 box(g,trimIron,0,h*1.015,0,w*.65,.034,d*.71,.016)
 box(g,paint,0,h*1.035,0,w*.611,.024,d*.65,.01)
 // Stacking lugs on the lid.
 for(let sx of [-1,1])for(let sz of [-1,1])box(g,trimDark,sx*w*.36,h*1.04,sz*d*.36,.05,.016,.05,.006)

 // Which corner guard got knocked, and which latch sprang open.
 const bentS=rr()<.5?-1:1,bentA=rr()<.5?-1:1,openS=rr()<.5?-1:1,openA=rr()<.5?-1:1
 for(let s of [-1,1]){
  box(g,trimIron,s*w*.419,h*.528,0,.132,h*1.04,d+.043,.038)
  box(g,steel,s*w*.419,h*1.05,0,.111,.02,d-.11,.009)
  box(g,trimBlack,s*(w/2+.004),h*.49,0,.024,h*.325,d*.47,.011)
  // Fold-down handle in a recessed well.
  box(g,steel,s*(w/2+.026),h*.588,0,.049,.057,d*.36,.017)
  for(let a of [-1,1])cyl(g,steel,s*(w/2+.03),h*.588,a*d*.19,.014,.03,'x',10)
  // D-ring tie-down.
  hoop(g,steel,s*(w/2+.012),h*.3,0,.028,.006,'x')
  for(let a of [-1,1]){
   const post=box(g,trimDark,s*w*.427,h*.445,a*d*.457,.148,h*.78,.16,.033)
   if(s===bentS&&a===bentA){post.rotation.z=s*.06;post.rotation.x=-a*.05;post.position.x+=s*.008}
   const latch=box(g,latchBrass,s*w*.427,h*.716,a*(d*.5+.039),.089,.143,.032,.012)
   if(s===openS&&a===openA){latch.rotation.x=a*.55;latch.position.y-=.03;latch.position.z+=a*.03}
   box(g,steel,s*w*.427,h*.714,a*(d*.5+.058),.053,.073,.018)
   box(g,trimIron,s*w*.453,.063,a*d*.419,.164,.101,.192,.025)
   box(g,markGold,s*w*.244,h*1.034,a*d*.419,.112,.018,.026)
   cyl(g,steel,s*w*.372,h*1.049,a*d*.425,.017,.018)
  }
  box(g,trimDark,.003,h*.56,s*d*.503,w*.472,h*.271,.02,.01)
  for(let i=0;i<4;i++)box(g,i===0?markGold:trimIron,(i-1.5)*w*.086,h*.557,s*(d*.504+.014),w*.06,.022,.011)
 }
 // Hinge knuckles along the back seam, purge valve and ID plate on the front.
 for(let i=0;i<3;i++)cyl(g,steel,(i-1)*w*.3,h*.81,-(d/2+.012),.014,w*.16,'x',12)
 cyl(g,trimBlack,w*.3,h*.5,d/2+.012,.026,.018,'z',16);cyl(g,steel,w*.3,h*.5,d/2+.024,.012,.01,'z',10)
 const plate=ct(256,96,(ctx,W,H)=>{
  ctx.fillStyle='#c9ced2';ctx.fillRect(0,0,W,H);ctx.strokeStyle='#5a6168';ctx.lineWidth=4;ctx.strokeRect(3,3,W-6,H-6)
  ctx.fillStyle='#22272c';ctx.font='800 30px Consolas, monospace';ctx.fillText('E7-'+id.substring(0,3).toUpperCase()+'-0'+(2+id.length%7),14,40)
  ctx.font='600 18px Consolas, monospace';ctx.fillText('ITHACA  ·  LOT '+(1000+id.length*137),14,74)
  ctx.fillStyle='#2227';for(let i=0;i<40;i++)ctx.fillRect(rr(0,W),rr(0,H),rr(1,10),1)
 })
 const idPlate=part(g,new T.PlaneGeometry(w*.18,w*.0675),new T.MeshPhysicalMaterial({map:plate,metalness:.8,roughness:.3,envMapIntensity:2.4}),-w*.1,h*.645,d*.503+.0115,'ID plate')
 idPlate.castShadow=false
 for(let sx of [-1,1])cyl(g,steel,-w*.1+sx*w*.082,h*.645,d*.503+.013,.004,.004,'z',6)

 // Stencil on the lid, reused from the original.
 const stamp=ct(512,256,(ctx,W,H)=>{
  ctx.fillStyle='#d6dfdbb8';ctx.font='900 50px monospace';ctx.fillText('E7 / '+id.substring(0,3).toUpperCase(),27,82)
  for(let i=0;i<30;i++)ctx.fillRect(30+7*i,110,rr(2,5),43)
  ctx.fillStyle='#fdb04ad4'
  for(let i=0;i<3;i++){
   ctx.beginPath();ctx.moveTo(408,107+i*33);ctx.lineTo(444,87+i*33);ctx.lineTo(481,107+i*33);ctx.lineTo(481,125+i*33);ctx.lineTo(444,105+i*33);ctx.lineTo(408,125+i*33);ctx.fill()
  }
  ctx.globalCompositeOperation='destination-out'
  for(let j=0;j<420;j++)ctx.fillRect(rr(0,W),rr(0,H),rr(1,13),rr(1,5))
 })
 let cap=part(g,new T.PlaneGeometry(w*.52,d*.53),std(0xffffff,{map:stamp,transparent:true,depthWrite:false}),0,h*1.035+.014,0,'Supply markings')
 cap.rotation.x=-pi/2;cap.castShadow=false
 for(let side of [-1,1]){
  box(g,steel,0,h+.006,side*(d*.5+.009),w*.702,.016,.02)
  box(g,latchBrass,0,h*1.038,side*d*.342,w*.64,.015,.015)
  for(let sign of [-1,1]){
   const cx=sign*w*.416,cz=side*d*.435
   box(g,trimDark,cx,h*.99,cz,w*.15,.099,d*.164,.026)
   box(g,paint,cx,h*1.052,cz,w*.129,.03,d*.132,.01)
   box(g,caution,cx,h*1.055,cz,w*.042,.037,d*.133)
   box(g,steel,cx,h*.357,side*(d*.5+.036),.132,.039,.024)
   box(g,latchBrass,sign*(w*.5+.012),h*.884,cz,.031,.055,d*.15)
   for(let k=0;k<3;k++)box(g,k===0?caution:trimIron,sign*(w*.494+.024),h*.289,cz*.46+side*k*.052,.017,.043,.032)
  }
 }
 // Wear uses local randomness. The original stencil restored seed, leaving the shared stream untouched.
 shade(g,0,0,w*1.75,d*1.85,.76);weld(g);return g
}
crate('Cargo','貨櫃箱',-1.48,.37,1.35,.77,1.02,.047,bluePlate)
crate('Spares','零件貨箱',5.13,1.1,1.94,.687,1.087,1.554,iron)
crate('Tools','工具箱',3.78,-5.87,.664,.438,.54,.068,brass)
crate('Survey','工具貨箱',-4.74,-5.08,.77,.49,.63,-.172,iron)
const panelBlue=std(0x106299,{metalness:.35,roughness:.22,emissive:0x002462})
function terminal(){
 // Improvised field workbench, rebuilt after the crash (1 unit = 1 m).
 // The operator stands on +X; +Z is the operator's left.
 const savedSeed=seed
 let ls=0x5eed1e7
 const rr=(a=0,b=1)=>(ls=(Math.imul(ls,1664525)+1013904223)>>>0,a+(b-a)*ls/4294967296)
 const g=prop('Workbench','工作桌',.56,-6.48)

 // ---------- Materials ----------
 const plateMat=hullMat(0x5b6570,.66,.5),plateDark=hullMat(0x3a424b,.7,.45)
 const shell=hullMat(0x3d434a,.6,.55),shellDark=hullMat(0x262b31,.64,.5)
 const rubber=std(0x15181c,{roughness:.94,metalness:0}),keyMat=std(0x1c2025,{roughness:.8,metalness:.04})
 const deck=hullMat(0x31363d,.68,.45),glass=std(0x04080d,{roughness:.1,metalness:.25})
 const olive=hullMat(0x4b5338,.72,.28),oliveDark=hullMat(0x343a27,.76,.25),tan=hullMat(0x8a7f62,.78,.2)
 const caseBlack=hullMat(0x1d2126,.7,.3),instrument=hullMat(0x8d8c83,.62,.35),instrumentDark=hullMat(0x2c2f33,.6,.4)
 const webbing=std(0x50573b,{roughness:.95,metalness:0}),cardboard=std(0x8a6a43,{roughness:.96,metalness:0})
 const steel=hullMat(0x9aa3aa,.38,.75),redPlastic=std(0xa3221c,{roughness:.55}),yellowRubber=std(0xd9a21f,{roughness:.8})
 const enamel=std(0xdfe6e8,{roughness:.35,metalness:.1}),enamelRim=std(0x24476b,{roughness:.4})
 const ledGreen=flat(0x5dff9a),ledAmber=flat(0xffb340),ledRed=flat(0xff4b3a)

 // ---------- Small helpers ----------
 function flatDecal(parent,map,x,y,z,w,d,yaw=0,name='Decal',extra={}){
  const o=part(parent,new T.PlaneGeometry(w,d),std(0xffffff,{map,transparent:true,depthWrite:false,roughness:.92,...extra}),x,y,z,name)
  o.rotation.order='YXZ';o.rotation.set(-pi/2,pi/2+yaw,0);o.castShadow=false;return o
 }
 function paper(parent,map,x,y,z,w,d,yaw,name='Document'){
  const o=part(parent,new T.PlaneGeometry(w,d),std(0xffffff,{map,roughness:.95,metalness:0}),x,y,z,name)
  o.rotation.order='YXZ';o.rotation.set(-pi/2,pi/2+yaw,0);o.castShadow=false;o.receiveShadow=true;return o
 }
 function screenPanel(parent,map,x,y,z,w,h,name){
  const o=part(parent,new T.PlaneGeometry(w,h),flat(0xffffff,{map}),x,y,z,name);o.rotation.y=pi/2;o.castShadow=false;return o
 }
 function coil(parent,m,a,b,turns,radius,wire){
  const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],len=Math.hypot(...d),n=d.map(v=>v/len)
  let ref=Math.abs(n[1])>.9?[1,0,0]:[0,1,0]
  let u=[n[1]*ref[2]-n[2]*ref[1],n[2]*ref[0]-n[0]*ref[2],n[0]*ref[1]-n[1]*ref[0]],ul=Math.hypot(...u);u=u.map(v=>v/ul)
  const v=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]]
  const pts=[],N=Math.round(turns*12)
  for(let i=0;i<=N;i++){
   const t=i/N,ang=t*turns*Math.PI*2,c=Math.cos(ang)*radius,s=Math.sin(ang)*radius
   pts.push([0,1,2].map(k=>a[k]+d[k]*t+u[k]*c+v[k]*s))
  }
  return tube(parent,m,pts,wire,N*3,6)
 }
 // Paper textures: aged sheets with typed text, sketches and stamps.
 function sheet(kind){
  return ct(512,724,(ctx,w,h)=>{
   ctx.fillStyle=['#ece6d4','#e4dcc6','#efeadb','#ddd5bd'][kind%4];ctx.fillRect(0,0,w,h)
   for(let i=0;i<5;i++){ctx.fillStyle=`rgba(120,92,50,${rr(.04,.1)})`;ctx.beginPath();ctx.arc(rr(0,w),rr(0,h),rr(30,110),0,Math.PI*2);ctx.fill()}
   ctx.fillStyle='#2b2b2b';ctx.font='700 26px Consolas, monospace'
   const titles=['POWER RESTORATION','E7 SYSTEMS CHECK','SIGNAL LOG  D1-D3','HULL DAMAGE / E7','WATER PLAN','RELAY ALIGNMENT']
   ctx.fillText(titles[kind%titles.length],30,52)
   ctx.fillRect(30,64,w-60,3)
   if(kind%3===0){
    // Schematic.
    ctx.strokeStyle='#2f3b4a';ctx.lineWidth=3
    for(let i=0;i<5;i++){const x=70+i*85;ctx.strokeRect(x,120,52,36);ctx.beginPath();ctx.moveTo(x+52,138);ctx.lineTo(x+85,138);ctx.stroke()}
    ctx.beginPath();ctx.arc(256,260,60,0,Math.PI*2);ctx.stroke()
    ctx.beginPath();ctx.moveTo(256,200);ctx.lineTo(256,156);ctx.moveTo(196,260);ctx.lineTo(90,260);ctx.lineTo(90,156);ctx.stroke()
    ctx.font='600 18px Consolas, monospace';ctx.fillStyle='#2f3b4a';ctx.fillText('RES-1',230,266);ctx.fillText('BUS A',60,300)
   }else if(kind%3===1){
    // Checklist.
    ctx.font='20px Consolas, monospace'
    for(let i=0;i<14;i++){
     const y=110+i*36;ctx.strokeStyle='#333';ctx.lineWidth=2;ctx.strokeRect(30,y-16,18,18)
     if(rr()<.55){ctx.strokeStyle='#1f4fa0';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(32,y-7);ctx.lineTo(38,y);ctx.lineTo(50,y-20);ctx.stroke()}
     ctx.fillStyle='#3a3a3a';ctx.fillRect(62,y-12,rr(170,380),9)
    }
   }else{
    // Typed log with handwritten notes.
    ctx.fillStyle='#3a3a3a'
    for(let i=0;i<22;i++)ctx.fillRect(30,100+i*24,rr(260,450),8)
    ctx.strokeStyle='#1f4fa0';ctx.lineWidth=2.5
    for(let k=0;k<3;k++){ctx.beginPath();let x=40,y=h-170+k*40;ctx.moveTo(x,y);for(let i=0;i<26;i++){x+=rr(8,16);ctx.lineTo(x,y+rr(-9,9))}ctx.stroke()}
   }
   if(kind%2===0){ctx.save();ctx.translate(w-130,h-110);ctx.rotate(-.25);ctx.strokeStyle='#b3302a';ctx.lineWidth=5;ctx.strokeRect(-80,-30,160,60);ctx.fillStyle='#b3302a';ctx.font='800 28px Consolas, monospace';ctx.fillText('PRIORITY',-68,10);ctx.restore()}
   ctx.fillStyle='rgba(60,40,20,.12)';ctx.beginPath();ctx.arc(rr(120,400),rr(400,650),46,0,Math.PI*2);ctx.lineWidth=9;ctx.strokeStyle='rgba(90,60,30,.25)';ctx.stroke()
  })
 }

 // ---------- Desk: a salvaged hull plate on cases and a pipe trestle ----------
 const TOP=.8
 box(g,plateMat,0,.785,0,1.06,.03,1.62,.006,'Salvaged hull plate')
 box(g,plateDark,.536,.762,0,.014,.06,1.58,.004)
 box(g,plateDark,-.536,.772,.1,.012,.04,1.2,.004)
 for(let s of [-1,1])for(let i=0;i<9;i++)cyl(g,steel,s*.5,TOP+.002,-.72+i*.18,.009,.006,'y',10)
 const hazard=ct(256,256,(ctx,w,h)=>{ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(w/2,h/2);ctx.rotate(-.78)
  for(let i=-8;i<8;i++){ctx.fillStyle=i%2?'#1a1a1a':'#e0a52a';ctx.fillRect(i*30,-200,30,400)}ctx.restore()
  ctx.globalCompositeOperation='destination-out';for(let i=0;i<260;i++)ctx.fillRect(rr(0,w),rr(0,h),rr(2,18),rr(2,7))
  ctx.globalCompositeOperation='destination-in';const gr=ctx.createRadialGradient(0,h,10,0,h,w*1.1);gr.addColorStop(0,'#000');gr.addColorStop(1,'#0000');ctx.fillStyle=gr;ctx.fillRect(0,0,w,h)})
 flatDecal(g,hazard,.38,TOP+.0008,.66,.26,.26,0,'Hazard stripe remnant')
 const scorch=ct(256,256,(ctx,w,h)=>{const gr=ctx.createRadialGradient(w/2,h/2,8,w/2,h/2,w/2);gr.addColorStop(0,'rgba(10,8,6,.75)');gr.addColorStop(.6,'rgba(20,14,8,.35)');gr.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=gr;ctx.fillRect(0,0,w,h)})
 flatDecal(g,scorch,-.3,TOP+.0006,-.12,.42,.34,.4,'Scorch mark')

 // -Z support: two stacked hard cases shimmed with rubber and cardboard.
 box(g,olive,0,.2,-.6,.62,.4,.38,.02,'Lower case')
 for(let s of [-1,1]){box(g,oliveDark,s*.312,.2,-.6,.012,.33,.3,.004);box(g,steel,.312,.3,-.6+s*.1,.02,.04,.05,.006)}
 box(g,oliveDark,0,.402,-.6,.6,.012,.36,.003)
 const upper=group('Upper case',g,.03,0,-.6);upper.rotation.y=.05
 box(upper,caseBlack,0,.575,0,.56,.35,.34,.02)
 for(let s of [-1,1])box(upper,steel,.282,.66,s*.1,.02,.04,.05,.006)
 box(upper,caseBlack,.29,.58,0,.02,.03,.18,.008)
 box(g,rubber,.18,.761,-.6,.1,.022,.3,.004,'Rubber shim')
 box(g,cardboard,-.2,.758,-.58,.14,.016,.22,.002,'Cardboard shim')
 // +Z support: welded pipe A-frame lashed to the plate.
 for(let s of [-1,1]){
  rod(g,steel,[s*.42,.02,.6],[s*.3,.765,.6],.017)
  box(g,plateDark,s*.42,.008,.6,.1,.016,.08,.003)
 }
 rod(g,steel,[-.37,.33,.6],[.37,.33,.6],.013)
 rod(g,steel,[-.36,.36,.6],[.33,.72,.6],.011)
 box(g,plateDark,0,.757,.6,.72,.026,.05,.004,'Cross beam')
 for(let s of [-1,1]){
  box(g,webbing,s*.12,TOP+.003,.6,.04,.004,.12)
  box(g,webbing,s*.12,.74,.6,.04,.08,.07)
 }
 box(g,steel,.12,TOP+.012,.6,.05,.018,.06,.004,'Ratchet buckle')
 // Under the desk: power cell, ammo can and spare cable.
 box(g,caseBlack,-.16,.12,.12,.34,.24,.22,.02,'Power cell')
 box(g,olive,-.16,.245,.12,.3,.012,.18,.003)
 for(let s of [-1,1]){cyl(g,s>0?redPlastic:black,-.16,.262,.12+s*.06,.016,.024)}
 for(let i=0;i<4;i++)box(g,i<3?ledGreen:ledAmber,-.0,.18,.05+i*.025,.002,.006,.01)
 box(g,olive,.24,.1,.26,.3,.19,.13,.012,'Ammo can')
 box(g,oliveDark,.24,.2,.26,.31,.02,.14,.004)
 rod(g,steel,[.16,.215,.26],[.32,.215,.26],.006)
 hoop(g,black,.22,.03,-.16,.09,.012,'y');hoop(g,black,.22,.055,-.16,.085,.012,'y')

 // ---------- Rugged laptop, about 19.5 inches ----------
 const L=group('C • Rugged laptop',g,.06,TOP,-.03)
 L.rotation.y=.1;L.scale.setScalar(1.4)
 const BD=.286,BW=.356,BH=.044,FEET=.006,Y=FEET+BH
 for(let sx of [-1,1])for(let sz of [-1,1])box(L,rubber,sx*(BD/2-.03),FEET/2,sz*(BW/2-.035),.03,FEET,.03,.002)
 box(L,shell,0,FEET+BH/2,0,BD,BH,BW,.01)
 box(L,shellDark,0,FEET+BH*.32,0,BD+.002,.004,BW+.002,.001)
 box(L,deck,.004,Y-.0005,0,BD-.03,.003,BW-.03,.0012)
 for(let sx of [-1,1])for(let sz of [-1,1])box(L,rubber,sx*(BD/2-.014),FEET+BH/2,sz*(BW/2-.014),.046,BH+.008,.046,.012)
 const KX0=-.077,PITCH=.0188,KW=.3,U=KW/15,GAP=.0036,KH=.0042
 box(L,shellDark,KX0+PITCH*2.5,Y+.0002,0,PITCH*6+.008,.002,KW+.01,.0008)
 const rows=[
  [[1,'Esc'],[1,'F1'],[1,'F2'],[1,'F3'],[1,'F4'],[1,'F5'],[1,'F6'],[1,'F7'],[1,'F8'],[1,'F9'],[1,'F10'],[1,'F11'],[1,'F12'],[1,'Ins'],[1,'Del']],
  [[1,'`'],[1,'1'],[1,'2'],[1,'3'],[1,'4'],[1,'5'],[1,'6'],[1,'7'],[1,'8'],[1,'9'],[1,'0'],[1,'-'],[1,'='],[2,'Bksp']],
  [[1.5,'Tab'],[1,'Q'],[1,'W'],[1,'E'],[1,'R'],[1,'T'],[1,'Y'],[1,'U'],[1,'I'],[1,'O'],[1,'P'],[1,'['],[1,']'],[1.5,'\\']],
  [[1.75,'Caps'],[1,'A'],[1,'S'],[1,'D'],[1,'F'],[1,'G'],[1,'H'],[1,'J'],[1,'K'],[1,'L'],[1,';'],[1,"'"],[2.25,'Enter']],
  [[2.25,'Shift'],[1,'Z'],[1,'X'],[1,'C'],[1,'V'],[1,'B'],[1,'N'],[1,'M'],[1,','],[1,'.'],[1,'/'],[2.75,'Shift']],
  [[1.25,'Ctrl'],[1,'Fn'],[1,'◆'],[1.25,'Alt'],[5.5,''],[1,'Alt'],[1,'Ctrl'],[1,'◀'],[1,'▲▼'],[1,'▶']],
 ]
 const legends=[]
 rows.forEach((row,ri)=>{
  const x=KX0+ri*PITCH,depth=ri===0?.0112:.0154
  let u=0
  for(const [w,label] of row){
   const zc=KW/2-(u+w/2)*U
   box(L,keyMat,x,Y+.0014+KH/2,zc,depth,KH,w*U-GAP,.0014)
   if(label)legends.push({x,z:zc,label,small:ri===0||label.length>2})
   u+=w
  }
 })
 const LEG_D=PITCH*6,legendTex=ct(1536,480,(ctx,w,h)=>{
  ctx.clearRect(0,0,w,h);ctx.textAlign='center';ctx.textBaseline='middle'
  for(const k of legends){
   const px=(KW/2-k.z)/KW*w,py=(k.x-(KX0-PITCH/2))/LEG_D*h
   ctx.shadowColor='#7fd6ff';ctx.shadowBlur=6
   ctx.fillStyle=k.label==='Fn'?'#ffc35cff':'#eef6f2ff'
   ctx.font=(k.small?'700 20px ':'700 29px ')+'Consolas, monospace'
   ctx.fillText(k.label,px,py)
  }
 })
 const legend=part(L,new T.PlaneGeometry(KW,LEG_D),flat(0xffffff,{map:legendTex,transparent:true,depthWrite:false,opacity:.9}),KX0+PITCH*2.5,Y+.0014+KH+.0004,0,'Key legends')
 legend.rotation.order='YXZ';legend.rotation.set(-pi/2,pi/2,0);legend.castShadow=false
 const PX=.101
 box(L,shellDark,PX,Y+.0006,0,.056,.0016,.09,.001)
 box(L,keyMat,PX,Y+.0012,0,.05,.0012,.084,.0008)
 for(let s of [-1,1])box(L,keyMat,PX+.036,Y+.0016,s*.022,.011,.0026,.041,.001)
 ;[ledGreen,ledGreen,ledAmber,icy].forEach((m,i)=>box(L,m,.118,Y+.0012,-.115-i*.011,.004,.0012,.006))
 const stencil=ct(512,128,(ctx,w,h)=>{
  ctx.clearRect(0,0,w,h);ctx.fillStyle='#c9cfc4c4';ctx.font='700 40px Consolas, monospace';ctx.fillText('E7-TAC  19',8,46)
  ctx.font='600 24px Consolas, monospace';ctx.fillStyle='#9aa39bb0';ctx.fillText('MIL-STD-810H  ·  IP65',8,92)
 })
 const tag=part(L,new T.PlaneGeometry(.068,.017),std(0xffffff,{map:stencil,transparent:true,depthWrite:false}),.104,Y+.0011,-.115,'Palm stencil')
 tag.rotation.order='YXZ';tag.rotation.set(-pi/2,pi/2,0);tag.castShadow=false
 for(let s of [-1,1])box(L,shellDark,BD/2+.007,FEET+BH*.55,s*.118,.026,.024,.03,.006)
 rod(L,rubber,[BD/2+.028,FEET+BH*.5,-.104],[BD/2+.028,FEET+BH*.5,.104],.0085)
 for(let s of [-1,1])rod(L,shellDark,[BD/2+.012,FEET+BH*.55,s*.112],[BD/2+.028,FEET+BH*.5,s*.104],.006)
 for(let s of [-1,1])for(let i=0;i<3;i++){
  const x=-.08+i*.062
  box(L,rubber,x,FEET+BH*.52,s*(BW/2+.0015),.05,.024,.005,.002)
  box(L,edgeMetal,x+.019,FEET+BH*.52,s*(BW/2+.0045),.007,.01,.003,.001)
 }
 for(let i=0;i<9;i++)box(L,black,.05+i*.009,FEET+BH*.55,BW/2+.0005,.005,.018,.002)
 for(let s of [-1,1])cyl(L,shellDark,-BD/2+.012,Y+.006,s*.12,.0095,.075,'z',14)
 cyl(L,black,-BD/2+.012,Y+.006,0,.007,.14,'z',12)
 const lid=group('Lid',L,-BD/2+.012,Y+.006,0)
 lid.rotation.z=.26
 const LH=.262,LT=.024
 box(lid,shell,-LT/2,LH/2,0,LT,LH,BW,.009)
 box(lid,rubber,-.0005,LH/2,0,.004,LH-.014,BW-.016,.002)
 box(lid,glass,.0012,LH/2+.008,0,.002,.19,.322,.001)
 for(let s of [-1,1]){
  box(lid,rubber,-LT/2,LH-.02,s*(BW/2-.016),.036,.046,.046,.012)
  box(lid,rubber,-LT/2,.016,s*(BW/2-.016),.034,.034,.046,.01)
 }
 for(let z of [-.11,0,.11])box(lid,shellDark,-LT-.0015,LH/2,z,.004,LH-.07,.024,.0015)
 box(lid,edgeMetal,-LT-.003,LH*.62,.11,.002,.03,.05,.001)
 box(lid,shellDark,-LT/2,LH+.005,0,.02,.012,.07,.004)
 cyl(lid,black,.002,LH-.006,0,.0035,.002,'x',10)
 box(lid,ledGreen,.002,LH-.006,.012,.001,.002,.002)
 const hud=ct(1024,576,(ctx,w,h)=>{
  ctx.fillStyle='#08121a';ctx.fillRect(0,0,w,h)
  ctx.fillStyle='#0f2230';ctx.fillRect(0,0,w,34)
  ctx.fillStyle='#9fe6ff';ctx.font='600 20px Consolas, monospace';ctx.fillText('E7-TAC  //  CAMP NET',14,23)
  ctx.textAlign='right';ctx.fillText('D3  06:12  ▮▮▮▯',w-14,23);ctx.textAlign='left'
  const mx=14,my=46,mw=620,mh=440
  ctx.fillStyle='#0b1a24';ctx.fillRect(mx,my,mw,mh)
  ctx.strokeStyle='#18394a';ctx.lineWidth=1
  for(let i=0;i<=12;i++){ctx.beginPath();ctx.moveTo(mx+i*mw/12,my);ctx.lineTo(mx+i*mw/12,my+mh);ctx.stroke()}
  for(let i=0;i<=9;i++){ctx.beginPath();ctx.moveTo(mx,my+i*mh/9);ctx.lineTo(mx+mw,my+i*mh/9);ctx.stroke()}
  ctx.lineWidth=1.6
  for(let k=0;k<9;k++){
   ctx.strokeStyle=k%3===0?'#3f8fa8':'#25607a';ctx.beginPath()
   const cx=mx+mw*.48,cy=my+mh*.52,base=30+k*27
   for(let a=0;a<=64;a++){
    const t=a/64*Math.PI*2,wob=1+.16*Math.sin(t*3+k*.7)+.08*Math.sin(t*5+k)
    const px=cx+Math.cos(t)*base*1.35*wob,py=cy+Math.sin(t)*base*wob
    a?ctx.lineTo(px,py):ctx.moveTo(px,py)
   }
   ctx.stroke()
  }
  ctx.strokeStyle='#e8b65a';ctx.lineWidth=2.5;ctx.setLineDash([10,7])
  ctx.beginPath();ctx.moveTo(mx+mw*.48,my+mh*.52);ctx.lineTo(mx+mw*.3,my+mh*.86);ctx.moveTo(mx+mw*.48,my+mh*.52);ctx.lineTo(mx+mw*.74,my+mh*.9);ctx.stroke();ctx.setLineDash([])
  ctx.fillStyle='#ffcf6a';ctx.beginPath();ctx.arc(mx+mw*.48,my+mh*.52,7,0,Math.PI*2);ctx.fill()
  ctx.strokeStyle='#ffcf6a';ctx.lineWidth=2;ctx.beginPath();ctx.arc(mx+mw*.48,my+mh*.52,16,0,Math.PI*2);ctx.stroke()
  ctx.fillStyle='#9fe6ff';ctx.font='600 16px Consolas, monospace'
  ctx.fillText('CAMP · ITHACA',mx+mw*.48+22,my+mh*.52-10)
  ctx.fillText('S-TRAIL',mx+mw*.3-30,my+mh*.86+24);ctx.fillText('E-STEPS',mx+mw*.74-20,my+mh*.9+24)
  ctx.fillStyle='#5fb7d4';ctx.fillText('GRID 34S  ·  1:2500',mx+10,my+mh-12)
  const sx=650,sw=w-sx-14
  ctx.fillStyle='#0b1a24';ctx.fillRect(sx,46,sw,250)
  ctx.fillStyle='#9fe6ff';ctx.font='600 18px Consolas, monospace';ctx.fillText('SYSTEMS',sx+12,72)
  ;[['POWER  RES-1',.72,'#5dff9a'],['WATER  CND',.46,'#7fd6ff'],['RELAY  LINK',.31,'#ffb340'],['HULL   E7',.58,'#cfd8d3']].forEach(([name,v,c],i)=>{
   const y=100+i*48
   ctx.fillStyle='#8fb3c2';ctx.font='15px Consolas, monospace';ctx.fillText(name,sx+12,y)
   ctx.fillStyle='#16303e';ctx.fillRect(sx+12,y+8,sw-24,12)
   ctx.fillStyle=c;ctx.fillRect(sx+12,y+8,(sw-24)*v,12)
   ctx.fillStyle='#cfe9f2';ctx.textAlign='right';ctx.fillText(Math.round(v*100)+'%',sx+sw-12,y);ctx.textAlign='left'
  })
  ctx.fillStyle='#0b1a24';ctx.fillRect(sx,306,sw,180)
  ctx.fillStyle='#9fe6ff';ctx.font='600 18px Consolas, monospace';ctx.fillText('SIGNAL  1420 MHz',sx+12,332)
  ctx.strokeStyle='#5dff9a';ctx.lineWidth=2;ctx.beginPath()
  for(let i=0;i<=120;i++){
   const px=sx+12+i*(sw-24)/120,py=420+Math.sin(i*.33)*18*Math.exp(-((i-70)**2)/700)+rr(-4,4)
   i?ctx.lineTo(px,py):ctx.moveTo(px,py)
  }
  ctx.stroke()
  ctx.fillStyle='#0b1a24';ctx.fillRect(14,494,w-28,68)
  ctx.font='15px Consolas, monospace';ctx.fillStyle='#7fa9b8'
  ctx.fillText('06:09  RES-1 output stable · 4.2 kW',24,516)
  ctx.fillText('06:11  CND filter cycle 3/5 · 18.6 L',24,538)
  ctx.fillStyle='#ffb340';ctx.fillText('06:12  RELAY: weak carrier detected — bearing 214°',24,558)
 })
 screenPanel(lid,hud,.0025,LH/2+.008,0,.31,.176,'Rugged display')
 lamp(lid,.09,LH*.55,0,0x7fd6ff,.26,.85);aura(lid,.006,LH/2+.008,0,.48,0x6fd0ff,.16)

 // ---------- Field radio with whip antenna and handset ----------
 const R=group('Field radio',g,-.26,TOP,.45);R.rotation.y=-.18
 box(R,olive,0,.072,0,.2,.144,.3,.014)
 box(R,oliveDark,-.07,.072,0,.07,.15,.31,.012,'Battery box')
 box(R,oliveDark,.101,.075,0,.004,.12,.27,.002)
 for(let s of [-1,1])rod(R,steel,[.108,.02,s*.152],[.108,.135,s*.152],.006)
 const radioLcd=ct(256,96,(ctx,w,h)=>{ctx.fillStyle='#1b2a12';ctx.fillRect(0,0,w,h);ctx.fillStyle='#b6ff6a';ctx.font='700 34px Consolas, monospace';ctx.fillText('243.000',14,44);ctx.font='600 20px Consolas, monospace';ctx.fillText('CH07  PT  ▮▮▯',14,80)})
 box(R,glass,.104,.108,.05,.002,.035,.09,.001)
 screenPanel(R,radioLcd,.106,.108,.05,.086,.032,'Radio display')
 cyl(R,black,.112,.06,-.08,.022,.018,'x',18);cyl(R,steel,.122,.06,-.08,.006,.004,'x',8)
 for(let i=0;i<3;i++)cyl(R,black,.11,.045,.0+i*.04,.012,.014,'x',14)
 for(let i=0;i<4;i++)box(R,rubber,.105,.03,.03+i*.025,.004,.014,.018,.002)
 box(R,ledRed,.104,.135,-.11,.002,.006,.006)
 cyl(R,steel,-.02,.152,-.11,.014,.018);cyl(R,black,-.02,.165,-.11,.008,.012)
 cyl(R,oliveDark,.04,.152,.1,.016,.016);cyl(R,black,.04,.164,.1,.012,.01)
 tube(R,black,[[-.02,.17,-.11],[-.025,.45,-.115],[-.035,.78,-.11],[-.06,1.06,-.09],[-.1,1.25,-.06]],.0035,24,5)
 for(let y of [.24,.5])cyl(R,olive,-.023+(y-.17)*-.01,y,-.112,.006,.025,'y',8)
 // Handset resting on the desk, with a coiled cord back to the audio port.
 const H=group('Handset',g,.02,TOP,.6);H.rotation.y=.5
 box(H,black,0,.017,0,.05,.03,.2,.012)
 cyl(H,black,0,.026,-.088,.028,.026,'y',16);cyl(H,black,0,.026,.088,.024,.026,'y',16)
 box(H,rubber,.026,.024,0,.004,.014,.04,.002,'PTT switch')
 coil(g,black,[-.18,TOP+.164,.4],[.0,TOP+.03,.52],9,.012,.0028)

 // ---------- Spectrum analyser with probe lead ----------
 const A=group('Spectrum analyser',g,-.27,TOP,-.5);A.rotation.y=.08
 for(let sx of [-1,1])for(let sz of [-1,1])box(A,rubber,sx*.1,.006,sz*.13,.03,.012,.03,.003)
 box(A,instrument,0,.092,0,.24,.16,.32,.012)
 box(A,instrumentDark,.121,.092,0,.004,.15,.31,.004)
 const scope=ct(512,320,(ctx,w,h)=>{
  ctx.fillStyle='#061008';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#1d3a22';ctx.lineWidth=1
  for(let i=0;i<=10;i++){ctx.beginPath();ctx.moveTo(i*w/10,0);ctx.lineTo(i*w/10,h);ctx.stroke()}
  for(let i=0;i<=8;i++){ctx.beginPath();ctx.moveTo(0,i*h/8);ctx.lineTo(w,i*h/8);ctx.stroke()}
  ctx.strokeStyle='#6bff8e';ctx.lineWidth=2.4;ctx.beginPath()
  for(let i=0;i<=256;i++){const x=i/256*w,peak=Math.exp(-((i-150)**2)/40)*170+Math.exp(-((i-60)**2)/90)*40;const y=h-30-peak-rr(0,14);i?ctx.lineTo(x,y):ctx.moveTo(x,y)}
  ctx.stroke();ctx.fillStyle='#9cffb0';ctx.font='600 20px Consolas, monospace';ctx.fillText('1420.4 MHz  −71 dBm',14,26)
 })
 box(A,glass,.123,.11,.045,.002,.1,.15,.001)
 screenPanel(A,scope,.1245,.11,.045,.142,.094,'Analyser display')
 for(let r2=0;r2<3;r2++)for(let c=0;c<2;c++)cyl(A,black,.13,.15-r2*.03,-.07-c*.035,.009,.014,'x',12)
 cyl(A,steel,.13,.035,-.1,.008,.016,'x',10);cyl(A,steel,.13,.035,-.06,.008,.016,'x',10)
 for(let i=0;i<4;i++)box(A,i===0?ledGreen:instrumentDark,.124,.035,.03+i*.03,.002,.012,.02)
 tube(A,instrumentDark,[[-.06,.172,-.13],[-.06,.21,-.06],[-.06,.21,.06],[-.06,.172,.13]],.008,16,8)
 tube(g,black,[[-.13,TOP+.035,-.55],[-.02,TOP+.012,-.5],[-.1,TOP+.008,-.25],[-.2,TOP+.01,.05],[-.18,TOP+.02,.3]],.004,40)

 // ---------- Lantern ----------
 const lantern=group('Camp lantern',g,-.4,TOP,.74)
 cyl(lantern,oliveDark,0,.02,0,.05,.04,'y',18)
 cyl(lantern,std(0xfff0c0,{emissive:0xffb455,emissiveIntensity:1.4,roughness:.3,transparent:true,opacity:.85}),0,.085,0,.036,.09,'y',18)
 for(let i=0;i<4;i++){const a=i*pi/2+.4;rod(lantern,oliveDark,[Math.cos(a)*.045,.04,Math.sin(a)*.045],[Math.cos(a)*.045,.13,Math.sin(a)*.045],.004)}
 cyl(lantern,oliveDark,0,.138,0,.042,.014,'y',18)
 tube(lantern,steel,[[-.03,.145,0],[-.02,.19,0],[.02,.19,0],[.03,.145,0]],.003,12,6)
 lamp(lantern,0,.1,0,0xffb86b,.9,2.2);aura(lantern,0,.09,0,.5,0xffb45a,.35)

 // ---------- Paperwork ----------
 const docs=[[.33,-.42,.22],[.27,-.58,-.35],[.4,-.66,.1],[.18,-.35,-.6],[.35,-.24,.9],[.2,.24,-.15]]
 docs.forEach(([x,z,yaw],i)=>paper(g,sheet(i),x,TOP+.0012+i*.0009,z,.21,.297,yaw,'Document '+(i+1)))
 box(g,cardboard,.34,TOP+.003,.48,.24,.005,.33,.002,'Clipboard')
 paper(g,sheet(7),.33,TOP+.0062,.47,.21,.297,.02,'Clipboard sheet')
 box(g,steel,.2,TOP+.009,.47,.035,.01,.08,.003,'Clip')
 cyl(g,yellowRubber,.32,TOP+.009,.33,.004,.16,'z',6)
 // Folded map tented across the corner.
 const mapTex=ct(512,512,(ctx,w,h)=>{ctx.fillStyle='#d9cfa8';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#7c8f5a';ctx.lineWidth=2
  for(let k=0;k<10;k++){ctx.beginPath();for(let a=0;a<=60;a++){const t=a/60*Math.PI*2,rad=40+k*22+Math.sin(t*4+k)*10;const x=w*.45+Math.cos(t)*rad*1.3,y=h*.5+Math.sin(t)*rad;a?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke()}
  ctx.strokeStyle='#b3302a';ctx.lineWidth=4;ctx.setLineDash([12,8]);ctx.beginPath();ctx.moveTo(60,440);ctx.lineTo(230,260);ctx.lineTo(420,120);ctx.stroke();ctx.setLineDash([])
  ctx.fillStyle='#b3302a';ctx.beginPath();ctx.arc(230,260,9,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#6d6450';ctx.lineWidth=2;ctx.strokeRect(1,1,w-2,h-2)})
 for(let s of [-1,1]){
  const o=part(g,new T.PlaneGeometry(.2,.26),std(0xffffff,{map:mapTex,roughness:.95,side:T.DoubleSide}),-.06+s*.045,TOP+.022,.66,'Folded map')
  o.rotation.order='YXZ';o.rotation.set(-pi/2+s*.0,.3,s*.32);o.castShadow=false
 }

 // ---------- Tools and small things ----------
 const M=group('Multimeter',g,.41,TOP,-.24);M.rotation.y=-.35
 box(M,yellowRubber,0,.016,0,.09,.032,.17,.012)
 box(M,black,.001,.033,0,.07,.004,.15,.004)
 const dmm=ct(192,96,(ctx,w,h)=>{ctx.fillStyle='#a9b39a';ctx.fillRect(0,0,w,h);ctx.fillStyle='#1d2318';ctx.font='700 52px Consolas, monospace';ctx.fillText('12.6',22,68);ctx.font='600 18px Consolas, monospace';ctx.fillText('VDC',140,86)})
 flatDecal(M,dmm,0,.0356,-.035,.055,.028,0,'Multimeter display',{transparent:false,depthWrite:true})
 cyl(M,black,0,.037,.025,.022,.006,'y',20);box(M,steel,0,.041,.025,.004,.002,.03)
 tube(g,redPlastic,[[.38,TOP+.02,-.17],[.42,TOP+.01,-.06],[.46,TOP+.006,-.02],[.44,TOP+.006,-.34]],.0028,20,5)
 tube(g,black,[[.4,TOP+.02,-.17],[.47,TOP+.008,-.12],[.48,TOP+.006,-.3],[.42,TOP+.006,-.4]],.0028,20,5)
 cyl(g,redPlastic,.44,TOP+.008,-.37,.006,.07,'z',10);cyl(g,black,.4,TOP+.008,-.43,.006,.07,'x',10)
 // Wrench and screwdriver.
 const W=group('Wrench',g,.3,TOP+.004,-.52);W.rotation.y=.7
 box(W,steel,0,.004,0,.022,.007,.18,.003);hoop(W,steel,0,.004,.1,.018,.006,'y')
 box(W,steel,0,.004,-.105,.04,.007,.032,.004)
 const S=group('Screwdriver',g,.43,TOP,.12);S.rotation.y=-.3
 cyl(S,redPlastic,0,.012,0,.012,.1,'z',10);cyl(S,steel,0,.012,-.1,.003,.11,'z',8)
 // Enamel mug, duct tape, parts tray and spare batteries.
 cyl(g,enamel,.38,TOP+.045,.31,.04,.09,'y',20,.042);cyl(g,enamelRim,.38,TOP+.09,.31,.043,.004,'y',20)
 cyl(g,std(0x1f140c,{roughness:.2}),.38,TOP+.086,.31,.036,.002,'y',20)
 hoop(g,enamel,.38,TOP+.05,.36,.024,.006,'x')
 hoop(g,std(0x8f9496,{roughness:.6}),-.06,TOP+.02,.74,.045,.02,'y')
 box(g,instrumentDark,.05,TOP+.012,-.7,.16,.024,.12,.004,'Parts tray')
 for(let i=0;i<14;i++)cyl(g,i%3?steel:brass,.05+rr(-.06,.06),TOP+.02,-.7+rr(-.04,.04),.0035,.014,i%2?'x':'z',6)
 for(let i=0;i<3;i++){cyl(g,olive,-.38+i*.05,TOP+.032,.62,.02,.064,'y',14);cyl(g,black,-.38+i*.05,TOP+.066,.62,.012,.006,'y',12)}

 // ---------- Power leads from the cell under the desk ----------
 tube(g,black,[[-.16,.27,.06],[-.3,.45,.05],[-.5,.7,.0],[-.52,TOP+.02,-.06],[-.24,TOP+.012,-.12],[-.12,TOP+.03,-.11]],.006,40)
 tube(g,black,[[-.16,.27,.18],[-.42,.5,.3],[-.53,.76,.42],[-.42,TOP+.015,.47],[-.33,TOP+.05,.45]],.006,40)
 box(g,black,-.5,TOP+.012,-.2,.07,.024,.12,.006,'Power brick')

 shade(g,0,0,1.71,2.41,.74);weld(g)

 // The original display texture drew 22 shared random numbers; keep the rest of the camp identical.
 seed=savedSeed
 for(let i=0;i<22;i++)r()
}
terminal()
{
 // Resonance generator, refined: skid frame, louvred side panels, a visible resonance core,
 // control panel with gauges and E-stop, top exhaust fan, insulator terminals and rear radiator.
 const g=prop('Resonator','共振發電機',.77,-8.6)
 const copper=hullMat(0xb8693c,.38,.78),ceramic=std(0xe9e4d6,{roughness:.35,metalness:0})
 const glass=std(0xbfe8ff,{transparent:true,opacity:.22,roughness:.04,metalness:.1,depthWrite:false})
 const coreGlow=std(0x9ff0ff,{emissive:0x2fc8ff,emissiveIntensity:2.2,roughness:.2})
 const redBtn=std(0xd2261c,{roughness:.35,metalness:.1}),yellowRing=std(0xf2c230,{roughness:.5})
 const ledG=flat(0x5dff9a),ledA=flat(0xffb23a),ledB=flat(0x58c8ff),earth=std(0x3d9b3a,{roughness:.6})
 const paintDark=new T.MeshPhysicalMaterial({color:0x2e3540,metalness:.55,roughness:.38,clearcoat:.5,clearcoatRoughness:.25,envMapIntensity:1.8,map:metalMap})

 // ---------- Skid with forklift pockets ----------
 box(g,charcoal,0,.141,0,.938,.197,.971,.046)
 for(let z of [-.36,.36])box(g,iron,0,.04,z,1.0,.08,.09,.012,'Skid runner')
 for(let x of [-.24,.24])for(let s of [-1,1])box(g,black,x,.12,s*.487,.16,.08,.012,.008)
 for(let s of [-1,1])for(let k=0;k<5;k++)cyl(g,edgeMetal,-.4+k*.2,.243,s*.47,.012,.01,'y',8)

 // ---------- Main cabinet with corner posts and belt bands ----------
 box(g,paintDark,0,.776,0,.786,1.226,.877,.095)
 for(let sx of [-1,1])for(let sz of [-1,1])box(g,edgeMetal,sx*.38,.8,sz*.43,.06,1.2,.06,.02,'Corner post')
 for(let y of [.36,1.2])box(g,iron,0,y,0,.81,.035,.9,.01)

 // ---------- Side panels: brass frames, louvres, access hatch, lifting eyes ----------
 for(let s of [-1,1]){
  const z=.402*s
  box(g,brass,.012,.862,z,.855,1.222,.136,.048)
  box(g,edgeMetal,.032,1.472,z,.721,.081,.099,.036)
  // Louvre bank: recessed black well with angled slats.
  box(g,black,-.12,.75,z*1.19,.36,.6,.092,.03)
  for(let i=0;i<9;i++){const sl=box(g,iron,-.12,.49+i*.065,z*1.27,.33,.012,.05);sl.rotation.x=s*.55}
  // Bolted access hatch beside the louvres.
  box(g,paintDark,.2,.78,z*1.19,.2,.4,.04,.012,'Access hatch')
  for(let a of [-1,1])for(let b of [-1,1])cyl(g,edgeMetal,.2+a*.08,.78+b*.17,z*1.19+s*.022,.009,.006,'z',8)
  box(g,steelBar(),.2,.86,z*1.19+s*.03,.025,.08,.02,.006)
  // Rating plate.
  const plate=ct(256,128,(ctx,W,H)=>{ctx.fillStyle='#c8ccd0';ctx.fillRect(0,0,W,H);ctx.strokeStyle='#555';ctx.lineWidth=4;ctx.strokeRect(3,3,W-6,H-6)
   ctx.fillStyle='#1d2228';ctx.font='800 26px Consolas, monospace';ctx.fillText('RESONATOR R-4',14,36)
   ctx.font='600 18px Consolas, monospace';ctx.fillText('OUT  48 V DC / 6.2 kW',14,66);ctx.fillText('FREQ 412 Hz   IP54',14,92);ctx.fillText('S/N E7-0419',14,116)})
  const rp=part(g,new T.PlaneGeometry(.16,.08),new T.MeshPhysicalMaterial({map:plate,metalness:.7,roughness:.35,envMapIntensity:1.8}),.2,1.08,z*1.19+s*.021,'Rating plate')
  if(s<0)rp.rotation.y=pi;rp.castShadow=false
  // Lifting eyes on the top corners.
  for(let x of [-.3,.3])hoop(g,steelBar(),x,1.55,z*1.05,.035,.009,'z')
 }

 // ---------- Front (+X): resonance core window over the control panel ----------
 box(g,black,.381,.833,0,.183,1.103,.652,.078)
 box(g,bluePlate,.47,.833,0,.08,1.04,.58,.03)
 // Core window frame.
 box(g,edgeMetal,.515,1.08,0,.03,.46,.42,.02,'Core frame')
 box(g,black,.505,1.08,0,.03,.4,.36,.01)
 cyl(g,coreGlow,.49,1.08,0,.04,.36,'y',16)
 for(let i=0;i<7;i++)cyl(g,copper,.49,.93+i*.05,0,.07,.022,'y',20)
 for(let s of [-1,1])cyl(g,edgeMetal,.49,1.08,s*.12,.012,.38,'y',8)
 const win=part(g,new T.PlaneGeometry(.36,.4),glass,.532,1.08,0,'Core glass');win.rotation.y=pi/2;win.castShadow=false
 for(let a of [-1,1])for(let b of [-1,1])cyl(g,edgeMetal,.533,1.08+b*.2,a*.19,.01,.008,'x',8)
 aura(g,.56,1.08,0,.4,0x47d4ff,.55)
 // Control panel.
 box(g,paintDark,.52,.6,0,.04,.36,.5,.012,'Control panel')
 const dial=(label,v)=>ct(192,192,(ctx,W,H)=>{ctx.fillStyle='#eeeadf';ctx.beginPath();ctx.arc(96,96,90,0,Math.PI*2);ctx.fill()
  ctx.strokeStyle='#222';ctx.lineWidth=3;for(let k=0;k<=10;k++){const a=Math.PI*.75+k*Math.PI*.15;ctx.beginPath();ctx.moveTo(96+Math.cos(a)*68,96+Math.sin(a)*68);ctx.lineTo(96+Math.cos(a)*82,96+Math.sin(a)*82);ctx.stroke()}
  ctx.strokeStyle='#c0392b';ctx.lineWidth=7;ctx.beginPath();ctx.arc(96,96,74,Math.PI*1.95,Math.PI*2.25);ctx.stroke()
  ctx.fillStyle='#222';ctx.font='700 22px Consolas, monospace';ctx.textAlign='center';ctx.fillText(label,96,140)
  const a=Math.PI*.75+Math.PI*1.5*v;ctx.lineWidth=5;ctx.strokeStyle='#111';ctx.beginPath();ctx.moveTo(96,96);ctx.lineTo(96+Math.cos(a)*66,96+Math.sin(a)*66);ctx.stroke()
  ctx.fillStyle='#111';ctx.beginPath();ctx.arc(96,96,8,0,Math.PI*2);ctx.fill()})
 ;[['V',.62,-.13],['Hz',.48,.0]].forEach(([l,v,z])=>{
  cyl(g,edgeMetal,.545,.7,z,.055,.02,'x',24)
  const f=part(g,new T.CircleGeometry(.047,28),std(0xffffff,{map:dial(l,v),roughness:.4}),.556,.7,z,'Gauge');f.rotation.y=pi/2;f.castShadow=false
 })
 const lcd=ct(256,96,(ctx,W,H)=>{ctx.fillStyle='#0c2a20';ctx.fillRect(0,0,W,H);ctx.fillStyle='#7dffb4';ctx.font='700 30px Consolas, monospace';ctx.fillText('412.0 Hz',14,40);ctx.font='600 22px Consolas, monospace';ctx.fillText('LOAD 63%  SYNC',14,78)})
 const lc=part(g,new T.PlaneGeometry(.13,.05),std(0xffffff,{map:lcd,emissive:0xffffff,emissiveMap:lcd,emissiveIntensity:.8}),.542,.7,.15,'Status LCD');lc.rotation.y=pi/2;lc.castShadow=false
 box(g,black,.538,.7,.15,.008,.06,.145,.004)
 for(let i=0;i<5;i++){
  cyl(g,edgeMetal,.545,.56,-.16+i*.07,.012,.014,'x',10)
  const sw=rod(g,steelBar(),[.552,.56,-.16+i*.07],[.585,.575+(i%2?-.03:0),-.16+i*.07],.005)
  box(g,[ledG,ledG,ledA,ledG,ledB][i],.542,.6,-.16+i*.07,.006,.012,.012)
 }
 // Emergency stop.
 cyl(g,yellowRing,.545,.47,.17,.05,.012,'x',24)
 cyl(g,redBtn,.565,.47,.17,.035,.035,'x',20)
 cyl(g,black,.548,.47,-.1,.03,.02,'x',16);rod(g,edgeMetal,[.558,.47,-.1],[.558,.49,-.1],.006)
 const hv=ct(160,140,(ctx,W,H)=>{ctx.fillStyle='#f2c230';ctx.beginPath();ctx.moveTo(80,6);ctx.lineTo(154,134);ctx.lineTo(6,134);ctx.closePath();ctx.fill();ctx.strokeStyle='#111';ctx.lineWidth=6;ctx.stroke()
  ctx.fillStyle='#111';ctx.beginPath();ctx.moveTo(88,40);ctx.lineTo(62,92);ctx.lineTo(80,92);ctx.lineTo(70,124);ctx.lineTo(100,76);ctx.lineTo(82,76);ctx.closePath();ctx.fill()})
 const hl=part(g,new T.PlaneGeometry(.09,.08),std(0xffffff,{map:hv,transparent:true,depthWrite:false}),.537,1.38,.2,'HV label');hl.rotation.y=pi/2;hl.castShadow=false
 for(let s of [-1,1]){
  box(g,caution,.435,.221,.436*s,.065,.079,.155)
  cyl(g,brass,.475,.278,.264*s,.071,.102,'x',12)
  cyl(g,black,.545,.278,.264*s,.049,.058,'x',12)
  box(g,edgeMetal,.445,.788,.41*s,.036,.471,.038)
  box(g,caution,.446,.592,.412*s,.038,.045,.041)
  // Hazard striping along the kick plate.
  for(let k=0;k<4;k++){const st=box(g,k%2?black:caution,.49,.29,s*(.05+k*.04),.01,.06,.035);st.rotation.x=.6}
 }

 // ---------- Top: exhaust fan, insulator terminals, bus bars ----------
 cyl(g,iron,-.08,1.5,0,.2,.06,'y',28)
 cyl(g,black,-.08,1.52,0,.18,.03,'y',28)
 for(let k=0;k<5;k++){const b=box(g,edgeMetal,-.08,1.525,0,.32,.004,.05,.002);b.rotation.y=k*pi/5;b.rotation.x=.35}
 for(let k=0;k<4;k++)hoop(g,steelBar(),-.08,1.55,0,.05+k*.045,.004,'y')
 for(let k=0;k<4;k++){const a=k*pi/4;rod(g,steelBar(),[-.08-cos(a)*.19,1.55,-sin(a)*.19],[-.08+cos(a)*.19,1.55,sin(a)*.19],.004)}
 cyl(g,edgeMetal,-.08,1.555,0,.03,.02,'y',12)
 for(let s of [-1,1]){
  const x=.24,z=.2*s
  for(let k=0;k<4;k++)cyl(g,ceramic,x,1.43+k*.04,z,.042-k*.003,.026,'y',18)
  cyl(g,brass,x,1.6,z,.016,.05,'y',10)
  cyl(g,brass,x,1.6,z,.028,.012,'y',10)
 }
 box(g,copper,.24,1.615,0,.02,.012,.42,.003,'Bus bar')
 tube(g,black,[[.24,1.61,.2],[.32,1.6,.32],[.42,1.3,.44],[.47,.9,.46]],.014,20,7)
 for(let k=0;k<7;k++)box(g,k%4===0?brass:alloy,.127,1.392,.083*k-.244,.32,.056,.038)

 // ---------- Rear (-X): finned radiator and coolant loops ----------
 box(g,black,-.43,.8,0,.05,.7,.6,.01,'Radiator')
 for(let i=0;i<14;i++)box(g,edgeMetal,-.46,.8,-.27+i*.0415,.03,.66,.006)
 for(let y of [.47,1.13])cyl(g,iron,-.465,y,0,.03,.62,'z',12)
 for(let j=0;j<2;j++){
  const s=j*2-1
  tube(g,edgeMetal,[[.41,.173,.33*s],[.487,.36,.343*s],[.486,1.15,.34*s],[.382,1.413,.347*s],[.006,1.467,.345*s]],.038)
  box(g,alloy,.008,1.464,.177*s,.391,.021,.069)
  tube(g,copper,[[-.465,1.13,.31*s],[-.52,1.13,.38*s],[-.52,.47,.38*s],[-.465,.47,.31*s]],.016,20,8)
  hoop(g,alloy,-.52,.8,.38*s,.022,.005,'y')
 }

 // ---------- Cabling: gland, wound cable reel, ground stake ----------
 cyl(g,brass,.25,.3,-.44,.035,.05,'z',14)
 tube(g,black,[[.21,.277,-.423],[.343,.082,-.652],[.628,.038,-.808],[.899,.029,-.411],[.468,.041,-.321]],.044)
 for(let i=0;i<2;i++){
  const p=[]
  for(let j=0;j<=32;j++){
   const a=j*tau/32+i*.26
   p.push([.576+(.294+.048*i)*cos(a),.042+.046*i+.008*sin(a*3),-.51+.359*sin(a)])
  }
  tube(g,black,p,.029,36)
 }
 tube(g,charcoal,[[.574,.278,-.264],[.654,.244,-.257],[.729,.067,-.304],[.859,.067,-.42],[.892,.069,-.59]],.028)
 box(g,brass,.691,.07,-.829,.071,.103,.136,.011).rotation.y=.41
 // Ground stake with green/yellow earth lead.
 cyl(g,copper,-.6,.1,.5,.012,.24,'y',8)
 tube(g,earth,[[-.39,.3,.44],[-.47,.2,.5],[-.56,.08,.52],[-.6,.18,.5]],.008,16,6)
 cyl(g,brass,-.6,.2,.5,.02,.02,'y',8)

 shade(g,.609,-.513,1.166,1.062,.41)
 aura(g,.603,.941,.017,.69,0x009aff,.51,1.43);shade(g,0,0,1.69,1.71,.77);weld(g)

 function steelBar(){return hullMat(0xc4ccd2,.25,.9)}
}
{
 // Water condenser, refined: hand-assembled plumbing, a three-stage filter bank and a collection jug.
 let ls=0xc0de42
 const rr=(a=0,b=1)=>(ls=(Math.imul(ls,1664525)+1013904223)>>>0,a+(b-a)*ls/4294967296)
 const g=prop('Condenser','濾水器',6.056,-2.297)

 const copper=hullMat(0xb5653a,.42,.72),pvc=std(0xb8bdb7,{roughness:.6,metalness:.05}),hose=std(0x1b1e21,{roughness:.9,metalness:0})
 const tapeSilver=hullMat(0xaab0b4,.45,.65),duct=std(0x7f878c,{roughness:.8}),redValve=std(0xb52a20,{roughness:.5,metalness:.2})
 const clearPlastic=std(0xd6edf5,{transparent:true,opacity:.32,roughness:.08,metalness:0,depthWrite:false})
 const water=std(0x3f93d4,{transparent:true,opacity:.62,roughness:.05,metalness:0})
 const cartridge=std(0xd8c9a4,{roughness:.9}),carbon=std(0x2a2a2a,{roughness:.9}),wood=std(0x6b4d30,{roughness:.92})
 const zip=std(0xeeeeea,{roughness:.6}),uvGlow=std(0x8fe3ff,{emissive:0x3fb6ff,emissiveIntensity:1.2,roughness:.3})

 // Straight pipe runs with elbow balls and coupling collars at every joint.
 function pipeRun(m,pts,rad,collar=brass){
  for(let i=0;i<pts.length-1;i++)rod(g,m,pts[i],pts[i+1],rad,rad,12)
  for(let i=1;i<pts.length-1;i++)ball(g,collar,...pts[i],rad*1.45)
  for(let i=0;i<pts.length-1;i++){
   const a=pts[i],b=pts[i+1],d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d)
   if(l<.12)continue
   for(const t of [.05/l,1-.05/l]){
    const c=a.map((v,k)=>v+d[k]*t),e=a.map((v,k)=>v+d[k]*(t+.025/l))
    rod(g,collar,c,e,rad*1.3,rad*1.3,12)
   }
  }
 }
 function clampAt(p,axis,rad,m=alloy){hoop(g,m,...p,rad,rad*.18,axis);box(g,m,p[0]+(axis==='x'?0:.0),p[1]+rad+.004,p[2],.008,.008,.012)}
 function tag(text,sub,x,y,z,yaw=0){
  const t=ct(256,128,(ctx,w,h)=>{ctx.fillStyle='#e9e1c8';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#8d7b55';ctx.lineWidth=4;ctx.strokeRect(2,2,w-4,h-4)
   ctx.fillStyle='#1f3f8f';ctx.font='700 40px "Segoe Print", "Comic Sans MS", cursive';ctx.fillText(text,16,58);ctx.font='600 24px "Segoe Print", cursive';ctx.fillStyle='#a3271f';ctx.fillText(sub,16,100)})
  const o=part(g,new T.PlaneGeometry(.11,.055),std(0xffffff,{map:t,roughness:.95,side:T.DoubleSide}),x,y,z,'Hand tag')
  o.rotation.y=pi/2+yaw;o.rotation.z=.12;o.castShadow=false
  rod(g,zip,[x,y+.028,z],[x-.01,y+.06,z],.0012,.0012,4)
 }

 // ---------- Base skid ----------
 box(g,black,0,.107,0,1.624,.177,1.139,.043)
 box(g,bluePlate,0,.23,0,1.504,.161,1.044,.034)
 for(let x of [-.732,.732])for(let z of [-.5,.5])box(g,brass,x,.213,z,.105,.388,.125,.027)
 for(let s of [-1,1])for(let i=0;i<8;i++)cyl(g,edgeMetal,-.66+i*.19,.312,s*.5,.011,.008,'y',8)
 for(let s of [-1,1])for(let i=0;i<5;i++)cyl(g,edgeMetal,s*.74,.312,-.36+i*.18,.011,.008,'y',8)
 for(let s of [-1,1]){
  box(g,alloy,0,.214,.555*s,1.436,.023,.033)
  cyl(g,iron,s*.674,.162,.493,.074,.245)
 }
 const stencil=ct(512,128,(ctx,w,h)=>{ctx.clearRect(0,0,w,h);ctx.fillStyle='#e6e1d2c0';ctx.font='800 54px Consolas, monospace';ctx.fillText('H2O  CND-2',14,70);ctx.font='600 28px Consolas, monospace';ctx.fillText('18 L / DAY',18,112)
  ctx.globalCompositeOperation='destination-out';for(let i=0;i<200;i++)ctx.fillRect(rr(0,w),rr(0,h),rr(1,8),rr(1,4))})
 const st=part(g,new T.PlaneGeometry(.42,.105),std(0xffffff,{map:stencil,transparent:true,depthWrite:false}),-.35,.23,.5725,'Stencil');st.castShadow=false

 // ---------- Solar collector with cell texture, junction box and braced legs ----------
 const solar=group('Solar collector',g,-.302,.99,-.037)
 solar.rotation.x=-.441
 box(solar,charcoal,0,0,0,1.003,1.242,.13,.03)
 for(let i=0;i<4;i++)for(let j=0;j<5;j++){
  box(solar,edgeMetal,(i-1.5)*.218,(j-2)*.225,.073,.22,.227,.026)
  box(solar,panelBlue,(i-1.5)*.218,(j-2)*.225,.091,.205,.217,.019)
 }
 const cells=ct(512,640,(ctx,w,h)=>{
  ctx.clearRect(0,0,w,h)
  for(let i=0;i<4;i++)for(let j=0;j<5;j++){
   const x0=i*w/4+8,y0=j*h/5+8,cw=w/4-16,chh=h/5-16
   ctx.strokeStyle='rgba(210,225,240,.35)';ctx.lineWidth=1
   for(let k=1;k<12;k++){ctx.beginPath();ctx.moveTo(x0,y0+k*chh/12);ctx.lineTo(x0+cw,y0+k*chh/12);ctx.stroke()}
   ctx.strokeStyle='rgba(225,232,240,.75)';ctx.lineWidth=3
   for(let k=1;k<3;k++){ctx.beginPath();ctx.moveTo(x0+k*cw/3,y0);ctx.lineTo(x0+k*cw/3,y0+chh);ctx.stroke()}
  }
  ctx.strokeStyle='rgba(240,248,255,.85)';ctx.lineWidth=2
  let x=w*.62,y=h*.43;ctx.beginPath();ctx.moveTo(x,y);for(let k=0;k<7;k++){x+=rr(-22,22);y+=rr(-20,20);ctx.lineTo(x,y)}ctx.stroke()
  x=w*.62;y=h*.43;ctx.beginPath();ctx.moveTo(x,y);for(let k=0;k<5;k++){x+=rr(-20,20);y+=rr(-22,22);ctx.lineTo(x,y)}ctx.stroke()
 })
 const cellPlane=part(solar,new T.PlaneGeometry(.872,1.125),std(0xffffff,{map:cells,transparent:true,depthWrite:false,roughness:.2,metalness:.3}),0,0,.1015,'Cell busbars');cellPlane.castShadow=false
 for(let x of [-.51,.51])cyl(solar,brass,x,0,0,.049,1.471)
 for(let y of [-.608,.608])cyl(solar,gold,0,y,0,.043,1.104,'x')
 for(let x of [-.532,.532]){
  cyl(solar,brass,x,.063,0,.057,1.47)
  for(let y of [-.626,.68])cyl(solar,alloy,x,y,0,.068,.062)
 }
 for(let i=-1;i<=1;i++){
  box(solar,edgeMetal,.218*i,0,.103,.004,1.133,.004)
  for(let j=0;j<3;j++)box(solar,iron,.218*i,-.448+.448*j,.108,.026,.015,.01)
 }
 box(solar,black,0,.2,-.09,.16,.1,.045,.008,'Junction box')
 for(let s of [-1,1])cyl(solar,black,s*.05,.14,-.09,.012,.03,'y',8)
 for(let s of [-1,1]){
  rod(g,iron,[-.302+s*.425,.32,-.362],[-.302+s*.425,1.281,-.131],.036)
  hoop(g,alloy,-.302+s*.425,.62,-.29,.045,.008,'y')
  box(g,alloy,-.302+s*.425+.045,.62,-.29,.02,.03,.012)
 }
 rod(g,iron,[-.727,.42,-.34],[.123,1.0,-.19],.013)
 rod(g,iron,[.123,.42,-.34],[-.727,1.0,-.19],.013)
 ball(g,edgeMetal,-.302,.71,-.265,.022)
 // Cable from the junction box down to the pump, held with zip ties.
 const cable=[[-.302,1.12,-.2],[-.25,.9,-.33],[-.1,.58,-.45],[.06,.38,-.47],[.13,.34,-.45]]
 tube(g,black,cable,.009,36,6)
 for(const p of [[-.27,.98,-.29],[-.17,.72,-.41],[-.02,.47,-.47]])cyl(g,zip,...p,.012,.012,'y',8)

 // ---------- Condensation tank with gauge, valve and taped insulation ----------
 cyl(g,charcoal,.52,.381,.038,.254,.25)
 cyl(g,panelBlue,.52,.822,.038,.197,.782,'y',32)
 for(let y of [.504,1.169,1.308])cyl(g,iron,.52,y,.038,.239,.083,'y',32)
 cyl(g,brass,.52,1.23,.038,.202,.068)
 for(let i of [-1,1])cyl(g,brass,.52+i*.174,.841,.18,.022,.791)
 box(g,icy,.538,.851,.237,.023,.495,.018)
 for(let y of [.58,1.09])hoop(g,alloy,.52,y,.038,.197,.017,'y')
 for(let i=0;i<9;i++)box(g,alloy,.576,.651+i*.048,.235,.025+.014*(i%4===0),.006,.013)
 cyl(g,tapeSilver,.52,.74,.038,.203,.11,'y',32)
 for(let k=0;k<3;k++)cyl(g,duct,.52,.7+k*.035,.038,.2045,.004,'y',32)
 for(let j=0;j<6;j++){const b=j*1.14;cyl(g,alloy,.52+.189*cos(b),1.36,.038+.189*sin(b),.019,.028,'y',8)}
 // Pressure gauge on a short stem.
 rod(g,brass,[.69,1.0,.12],[.78,1.0,.18],.012)
 const dial=ct(256,256,(ctx,w,h)=>{ctx.fillStyle='#f0ede2';ctx.beginPath();ctx.arc(w/2,h/2,120,0,Math.PI*2);ctx.fill()
  ctx.strokeStyle='#222';ctx.lineWidth=3;for(let k=0;k<=10;k++){const a=Math.PI*.75+k*Math.PI*1.5/10;ctx.beginPath();ctx.moveTo(w/2+Math.cos(a)*92,h/2+Math.sin(a)*92);ctx.lineTo(w/2+Math.cos(a)*110,h/2+Math.sin(a)*110);ctx.stroke()}
  ctx.strokeStyle='#c0392b';ctx.lineWidth=8;ctx.beginPath();ctx.arc(w/2,h/2,100,Math.PI*1.95,Math.PI*2.25);ctx.stroke()
  ctx.fillStyle='#222';ctx.font='700 26px Consolas, monospace';ctx.textAlign='center';ctx.fillText('kPa',w/2,h*.72)
  const a=Math.PI*.75+Math.PI*1.5*.42;ctx.strokeStyle='#111';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(w/2,h/2);ctx.lineTo(w/2+Math.cos(a)*88,h/2+Math.sin(a)*88);ctx.stroke()
  ctx.fillStyle='#111';ctx.beginPath();ctx.arc(w/2,h/2,10,0,Math.PI*2);ctx.fill()})
 const gauge=group('Pressure gauge',g,.8,1.0,.195);gauge.rotation.y=.6
 cyl(gauge,edgeMetal,0,0,0,.065,.035,'z',28)
 const face=part(gauge,new T.CircleGeometry(.056,32),std(0xffffff,{map:dial,roughness:.4}),0,0,.0185,'Gauge face');face.castShadow=false
 cyl(gauge,std(0xffffff,{transparent:true,opacity:.18,roughness:.05,depthWrite:false}),0,0,.02,.057,.004,'z',28)

 // ---------- Original overhead lines, kept and patched ----------
 tube(g,brass,[[.52,1.325,.04],[.519,1.535,.02],[.382,1.63,-.23],[-.006,1.63,-.28]],.042)
 tube(g,brass,[[-.74,.36,.422],[-.82,.519,.267],[-.823,1.43,-.239],[-.82,1.63,-.319],[-.12,1.63,-.319],[.039,1.63,-.279]],.032)
 cyl(g,duct,-.823,1.0,-.06,.05,.1,'y',14)
 rod(g,wood,[-.92,0,-.06],[-.92,1.05,-.06],.025,.025,6)
 box(g,alloy,-.87,1.0,-.06,.08,.016,.03,.004,'Strap bracket')
 tube(g,iron,[[.52,.425,.212],[.714,.425,.488],[.836,.074,.585],[.944,.058,.32],[.801,.158,.007]],.036)
 cyl(g,black,-.348,.431,.35,.13,.74,'x')
 for(let x of [-.675,-.32,.013])cyl(g,brass,x,.431,.35,.153,.053,'x')
 for(let s of [-1,1]){
  cyl(g,iron,.222,.44,.248*s,.068,.284)
  for(let y of [.32,.53])cyl(g,brass,.222,y,.248*s,.074,.04)
 }
 cyl(g,brass,-.492,.431,.526,.099,.061,'z',18)
 cyl(g,black,-.492,.431,.561,.083,.023,'z',18)
 cyl(g,edgeMetal,-.492,.431,.576,.068,.009,'z',18)
 rod(g,rust,[-.492,.431,.583],[-.465,.476,.583],.008,.004)

 // ---------- Outlet: copper run, red handwheel valve, filter bank ----------
 pipeRun(copper,[[.72,.46,.038],[.9,.46,.038],[.9,.62,.038],[.9,.62,.74],[.65,.62,.74],[.65,.53,.74]],.017)
 ball(g,brass,.83,.46,.038,.034)
 cyl(g,brass,.83,.5,.038,.01,.05)
 hoop(g,redValve,.83,.53,.038,.04,.006,'y')
 for(let k=0;k<3;k++){const a=k*pi*2/3;rod(g,redValve,[.83,.53,.038],[.83+cos(a)*.04,.53,.038+sin(a)*.04],.004)}
 box(g,alloy,.84,.316,.04,.16,.012,.16,.003,'Drip tray')
 tag('POTABLE','→ jug',.92,.5,.3,.0)
 // Scrap-plank bracket on two pipe legs, in front of the skid.
 const FZ=.74,SX=[.62,.4,.18]
 box(g,wood,.4,.13,FZ,.66,.03,.16,.004,'Plank bracket')
 for(let x of [.12,.68]){rod(g,iron,[x,0,FZ],[x,.115,FZ],.014);box(g,iron,x,.006,FZ,.08,.012,.08,.003)}
 rod(g,iron,[.4,.13,.66],[.4,.2,.575],.012)
 const stageY=.145,inners=[cartridge,carbon,uvGlow]
 SX.forEach((x,i)=>{
  cyl(g,iron,x,stageY+.01,FZ,.07,.02,'y',20)
  cyl(g,clearPlastic,x,stageY+.17,FZ,.06,.3,'y',24)
  cyl(g,inners[i],x,stageY+.17,FZ,.036,.26,'y',16)
  if(i===0)for(let k=0;k<6;k++)cyl(g,std(0xb9a77d),x,stageY+.06+k*.045,FZ,.038,.006,'y',16)
  cyl(g,water,x,stageY+.09,FZ,.057,.14-i*.02,'y',20)
  cyl(g,pvc,x,stageY+.335,FZ,.068,.04,'y',20)
  cyl(g,edgeMetal,x,stageY+.36,FZ,.012,.014,'y',8)
  hoop(g,alloy,x,stageY+.2,FZ,.063,.006,'y')
  box(g,alloy,x,stageY+.2,FZ+.063,.02,.02,.012,.003)
 })
 aura(g,SX[2],stageY+.17,FZ,.22,0x55c8ff,.35)
 // Flexible hose hops between stages, clamped at each barb.
 for(let i=0;i<2;i++){
  const a=SX[i],b=SX[i+1]
  tube(g,hose,[[a-.03,.52,FZ],[a-.06,.6,FZ+.08],[b+.06,.6,FZ+.08],[b+.03,.52,FZ]],.011,18,7)
  clampAt([a-.03,.52,FZ],'y',.016);clampAt([b+.03,.52,FZ],'y',.016)
 }
 // Final hose to the collection jug.
 tube(g,hose,[[SX[2]-.03,.52,FZ],[.1,.58,.84],[.04,.5,.95],[.02,.36,.99]],.011,22,7)
 clampAt([SX[2]-.03,.52,FZ],'y',.016)
 cyl(g,clearPlastic,.02,.15,.99,.1,.3,'y',24)
 cyl(g,water,.02,.1,.99,.095,.19,'y',24)
 cyl(g,pvc,.02,.315,.99,.035,.03,'y',16)
 hoop(g,pvc,-.06,.26,.99,.04,.008,'z')
 // Water stain where the jug overflowed.
 const puddle=ct(256,256,(ctx,w,h)=>{const gr=ctx.createRadialGradient(w*.45,h*.55,10,w/2,h/2,w/2);gr.addColorStop(0,'rgba(40,70,90,.55)');gr.addColorStop(.7,'rgba(30,55,70,.25)');gr.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=gr;ctx.fillRect(0,0,w,h)})
 const pd=part(g,new T.PlaneGeometry(.5,.38),std(0xffffff,{map:puddle,transparent:true,depthWrite:false,roughness:.05,metalness:.2}),.05,.004,1.06,'Water stain');pd.rotation.x=-pi/2;pd.castShadow=false
 tag('RAW','DO NOT DRINK',.3,.6,-.42,-.5)

 // ---------- Retrofit pump and PVC feed line ----------
 const P=group('Pump',g,.16,.31,-.45)
 box(P,instrumentDarkCND(),0,.05,0,.14,.1,.12,.01)
 cyl(P,iron,-.11,.055,0,.045,.11,'x',16)
 for(let k=0;k<5;k++)cyl(P,iron,-.11-.04+k*.02,.055,0,.048,.004,'x',16)
 for(let s of [-1,1])box(P,iron,0,.004,s*.07,.18,.008,.02,.002)
 pipeRun(pvc,[[.23,.36,-.45],[.42,.36,-.45],[.42,.36,-.32],[.42,.62,-.32],[.42,.62,-.17]],.021,pvc)
 cyl(g,duct,.42,.49,-.32,.03,.07,'y',12)
 box(g,wood,.42,.33,-.32,.08,.05,.08,.004,'Support block')
 hoop(g,alloy,.42,.36,-.4,.026,.005,'x')

 // ---------- Condensate drip line to a tin can ----------
 tube(g,copper,[[-.72,.43,.35],[-.86,.43,.43],[-.9,.24,.5],[-.92,.17,.56]],.008,20,6)
 cyl(g,rust,-.92,.06,.56,.07,.12,'y',18)
 cyl(g,water,-.92,.1,.56,.066,.004,'y',18)

 aura(g,.546,.835,.247,.39,0x00abff,.46,1.75)
 shade(g,0,.2,2.69,2.45,.78);weld(g)

 function instrumentDarkCND(){return hullMat(0x2c3a33,.6,.4)}
}
{
 // Field relay mast: lattice lower section, guyed, with Yagi, dish, dipole and an equipment box.
 let g=prop('Relay','通訊天線',3.27,-7.381)
 const steelR=new T.MeshPhysicalMaterial({color:0xb8c0c6,metalness:.9,roughness:.25,clearcoat:.3,envMapIntensity:2.2,map:metalMap})
 const olive=hullMat(0x4b5338,.7,.3),oliveDark=hullMat(0x343a27,.74,.25),cable=std(0x15181b,{roughness:.85})
 const zip=std(0xe8e8e2,{roughness:.6}),sand=std(0x8a7a55,{roughness:.98}),dishMat=std(0xd9dcd6,{roughness:.45,metalness:.3,side:T.DoubleSide})
 const ledG=flat(0x5dff9a),ledR=flat(0xff4b3a)
 // Safety-orange paint, chipped and weathered down to grey primer and bare steel.
 let ls=0x7a11
 const rr=(x=0,y=1)=>(ls=(Math.imul(ls,1664525)+1013904223)>>>0,x+(y-x)*ls/4294967296)
 const wornOrange=ct(256,256,(ctx,W,H)=>{
  ctx.fillStyle='#ee5a14';ctx.fillRect(0,0,W,H)
  for(let i=0;i<60;i++){ctx.fillStyle=`rgba(${rr()<.5?'255,190,120':'120,40,10'},${rr(.05,.14)})`;ctx.fillRect(rr(0,W),rr(0,H),rr(10,60),rr(3,14))}
  for(let i=0;i<70;i++){
   const x=rr(0,W),y=rr(0,H),rad=rr(2,9)
   ctx.fillStyle=rr()<.45?'#8d9296':'#5d6266';ctx.beginPath()
   for(let k=0;k<6;k++){const a=k/6*Math.PI*2,q=rad*rr(.5,1.2);k?ctx.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q):ctx.moveTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}
   ctx.fill()
   if(rr()<.3){ctx.fillStyle='rgba(110,52,22,.6)';ctx.fillRect(x-1,y,rr(1.5,3),rr(6,22))}
  }
  for(let i=0;i<40;i++){ctx.strokeStyle=`rgba(200,205,210,${rr(.3,.6)})`;ctx.lineWidth=rr(.6,1.4);ctx.beginPath();const x=rr(0,W),y=rr(0,H);ctx.moveTo(x,y);ctx.lineTo(x+rr(-20,20),y+rr(-20,20));ctx.stroke()}
 })
 wornOrange.wrapS=wornOrange.wrapT=T.RepeatWrapping
 const towerPaint=new T.MeshPhysicalMaterial({color:0xffffff,map:wornOrange,metalness:.35,roughness:.48,clearcoat:.35,clearcoatRoughness:.35,envMapIntensity:1.8})

 // Tripod feet kept from the original, now weighted with sandbags.
 for(let i=0;i<3;i++){
  let a=tau*i/3
  rod(g,towerPaint,[0,.682,0],[cos(a)*.44,.06,sin(a)*.44],.047)
  box(g,iron,cos(a)*.44,.046,sin(a)*.44,.167,.086,.167,.013)
  for(let k=0;k<2;k++)ball(g,sand,cos(a)*(.44+.13)+cos(a+pi/2)*(k-.5)*.16,.05+k*.0,sin(a)*(.44+.13)+sin(a+pi/2)*(k-.5)*.16,.1,.05,.07)
 }
 // Triangular lattice from 0.1 m to 2.05 m, slightly tapered.
 const R0=.13,R1=.075,Y0=.1,Y1=2.05,levels=8
 const corner=(i,y)=>{const t=(y-Y0)/(Y1-Y0),r=R0+(R1-R0)*t,a=tau*i/3+pi/6;return [cos(a)*r,y,sin(a)*r]}
 for(let i=0;i<3;i++)rod(g,towerPaint,corner(i,Y0),corner(i,Y1),.016)
 for(let l=0;l<=levels;l++){
  const y=Y0+(Y1-Y0)*l/levels
  for(let i=0;i<3;i++)rod(g,towerPaint,corner(i,y),corner((i+1)%3,y),.007)
  if(l<levels){const y2=Y0+(Y1-Y0)*(l+1)/levels;for(let i=0;i<3;i++)rod(g,towerPaint,corner(i,y),corner((i+1)%3,y2),.006)}
 }
 cyl(g,towerPaint,0,1.023,0,.03,2.062)
 for(let i=0;i<3;i++)cyl(g,brass,0,.75+i*.64,0,.054,.078)
 box(g,towerPaint,0,Y1+.01,0,.2,.02,.2,.004,'Top plate')
 // Upper mast and beacon.
 cyl(g,towerPaint,0,2.66,0,.017,1.379)
 for(let y of [2.3,2.75,3.15])cyl(g,steelR,0,y,0,.026,.03,'y',12)
 ball(g,amber,0,3.37,0,.027);aura(g,0,3.37,0,.177,0xff8337,.62)
 cyl(g,steelR,0,3.34,0,.02,.02,'y',12)

 // Yagi on a side arm, pointing along +X.
 rod(g,steelR,[0,2.42,0],[.12,2.42,0],.01)
 rod(g,steelR,[.12,2.42,0],[.78,2.42,0],.008)
 ;[.3,.27,.25,.23,.21,.2,.19].forEach((len,i)=>{const x=.16+i*.095;rod(g,steelR,[x,2.42,-len/2],[x,2.42,len/2],.0035,.0035,6);ball(g,black,x,2.42,0,.008)})
 box(g,black,.17,2.4,0,.04,.03,.03,.004,'Balun')
 // Dish on a short boom, facing +Z and slightly up.
 const dish=group('Dish',g,0,1.62,.0);dish.rotation.y=.5
 rod(dish,steelR,[0,0,0],[0,0,.18],.012)
 const bowl=part(dish,new T.SphereGeometry(.24,28,10,0,tau,0,.62),dishMat,0,0,.42,'Dish reflector')
 bowl.rotation.x=-pi/2-.25;bowl.scale.set(1,.55,1)
 for(let k=0;k<3;k++){const a=tau*k/3;rod(dish,steelR,[cos(a)*.16,sin(a)*.16-.04,.36],[0,-.03,.6],.004,.004,6)}
 cyl(dish,black,0,-.03,.6,.022,.05,'z',12)
 cyl(dish,steelR,0,0,.2,.03,.05,'z',12)
 // Dipole crossbar near the top.
 rod(g,steelR,[-.32,3.0,0],[.32,3.0,0],.008)
 for(let s of [-1,1]){rod(g,edgeMetal,[s*.32,3.0,0],[s*.32,3.42,0],.004,.003,6);rod(g,edgeMetal,[s*.32,3.0,0],[s*.32,2.75,0],.004,.003,6);cyl(g,black,s*.32,3.0,0,.012,.03,'y',10)}

 // Equipment box strapped to the lattice, with a small charging panel above it.
 const E=group('Relay box',g,-.02,1.05,.18);E.rotation.y=-.2
 box(E,olive,0,0,0,.22,.3,.12,.01)
 box(E,oliveDark,0,0,.061,.2,.28,.004,.002)
 for(let s of [-1,1])cyl(E,steelR,s*.09,.11,.065,.006,.01,'z',8)
 for(let i=0;i<3;i++)box(E,i===2?ledR:ledG,-.07+i*.025,.11,.065,.012,.006,.002)
 for(let i=0;i<3;i++)cyl(E,black,-.06+i*.06,-.155,0,.012,.03,'y',10)
 const warn=ct(128,128,(ctx,w,h)=>{ctx.fillStyle='#e8b12a';ctx.beginPath();ctx.moveTo(64,8);ctx.lineTo(122,116);ctx.lineTo(6,116);ctx.closePath();ctx.fill();ctx.fillStyle='#111';ctx.font='900 70px sans-serif';ctx.textAlign='center';ctx.fillText('⚡',64,104)})
 const wl=part(E,new T.PlaneGeometry(.06,.06),std(0xffffff,{map:warn,transparent:true,depthWrite:false}),.05,-.05,.064,'Warning label');wl.castShadow=false
 for(let y of [.12,-.12])hoop(g,webbingR(),0,1.05+y,0,.12,.008,'y')
 const SP=group('Charge panel',g,.05,1.5,.2);SP.rotation.set(-.7,-.2,0)
 box(SP,charcoal,0,0,0,.3,.22,.02,.006)
 box(SP,panelBlue,0,0,.011,.28,.2,.004,.001)
 for(let i=1;i<4;i++)box(SP,edgeMetal,-.14+i*.07,0,.0135,.002,.2,.001)
 rod(g,steelR,[.02,1.38,.12],[.05,1.46,.17],.006)

 // Cables run up the lattice to each antenna, tied every 30 cm.
 tube(g,cable,[[-.05,.9,.13],[-.07,1.3,.1],[-.06,1.8,.08],[-.04,2.2,.04],[.06,2.42,.02],[.17,2.42,.0]],.007,40,6)
 tube(g,cable,[[.03,.9,.14],[.05,1.3,.12],[.06,1.55,.12],[.04,1.62,.15],[.06,1.6,.24]],.006,30,6)
 tube(g,cable,[[-.02,1.2,.1],[-.05,1.7,.09],[-.03,2.3,.05],[0,2.8,.03],[0,2.98,.02]],.0055,36,6)
 for(let y of [1.35,1.65,1.95,2.25])cyl(g,zip,-.055,y,.085,.014,.008,'y',8)
 tube(g,cable,[[-.02,.9,.12],[-.1,.5,.25],[-.25,.08,.45],[-.4,.02,.6]],.008,30,6)

 shade(g,0,0,1.25,1.25);weld(g)

 function webbingR(){return std(0x50573b,{roughness:.95,metalness:0})}
}


